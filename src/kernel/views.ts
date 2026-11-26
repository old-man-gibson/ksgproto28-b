/**
 * Kept views (decision 38). `kernel.view()` asks every system's `view`. A
 * view is a function of what it reads through its context: its own slice,
 * the slices it reads with `read`, the player's derived values, the tick and
 * the content. This cache keeps each system's last view with a record of
 * those reads, and builds the view again only when one of them differs.
 *
 * - A slice is compared by its JSON text. The text is taken again only for a
 *   slice whose system's context handed out its state since the last compare
 *   (`touched`): every write goes through that context (section 3).
 * - A player stat read with `derived` is compared by value. A table, a
 *   resolver output and a modifier list are compared by identity: the derived
 *   cache keeps the same object while its inputs are unchanged (section 6).
 * - A read of the tick ties the view to that tick.
 * - A read of another entity's derived values is not kept: the view is built
 *   every time. A check must not make a record for a monster that is gone.
 *
 * `stale()` builds every kept view that the cache would hand out and returns
 * the systems whose kept view differs from the new one. It is the check of
 * this cache, as `staleStats()` is the check of the derived cache.
 */
import type { ContentIndex } from './content';
import { PLAYER, type Derived } from './derived';
import { deepFreeze, type DeepReadonly } from './json';
import type { AnySystem, SystemDef, ViewCtx } from './system';

/** A player table handed to a view: the stats read from it, or that the whole table was read. */
interface TableRead {
  kind: 'table';
  variant: string;
  seen: ReadonlyMap<string, number>;
  /** Stat to the value read, `undefined` for a stat the table did not hold. */
  keys: Map<string, number | undefined>;
  /** Stat to whether the table held it, for a stat asked with `has` only. */
  present: Map<string, boolean>;
  /** The view iterated the table or read its size: compared by identity. */
  whole: boolean;
}

/** A player read of the derived cache, kept to compare. */
type DerivedRead =
  | { kind: 'value'; stat: string; variant: string; seen: number }
  | TableRead
  | { kind: 'resolved'; prefix: string; variant: string; seen: unknown }
  | { kind: 'modifiers'; seen: unknown };

/** The table a view reads, recording what it reads. */
class ReadTable implements ReadonlyMap<string, number> {
  constructor(private readonly read: TableRead) {}

  get(stat: string): number | undefined {
    const value = this.read.seen.get(stat);
    this.read.keys.set(stat, value);
    return value;
  }

  has(stat: string): boolean {
    const held = this.read.seen.get(stat) !== undefined;
    this.read.present.set(stat, held);
    return held;
  }

  get size(): number {
    this.read.whole = true;
    return this.read.seen.size;
  }

  keys(): MapIterator<string> {
    this.read.whole = true;
    return this.read.seen.keys();
  }

  values(): MapIterator<number> {
    this.read.whole = true;
    return this.read.seen.values();
  }

  entries(): MapIterator<[string, number]> {
    this.read.whole = true;
    return this.read.seen.entries();
  }

  forEach(fn: (value: number, key: string, map: ReadonlyMap<string, number>) => void, thisArg?: unknown): void {
    this.read.whole = true;
    this.read.seen.forEach((value, key) => fn.call(thisArg, value, key, this));
  }

  [Symbol.iterator](): MapIterator<[string, number]> {
    this.read.whole = true;
    return this.read.seen[Symbol.iterator]();
  }
}

interface Kept {
  out: unknown;
  /** Indexes of the slices read, own slice first, and the version of each the build saw. */
  slices: number[];
  versions: number[];
  /** The tick read, or -1 when the build did not read it. */
  tick: number;
  reads: DerivedRead[];
  /** The build read another entity's values: never handed out again. */
  once: boolean;
}

export interface ViewSource {
  slice(index: number): unknown;
  tick(): number;
  derived: Derived;
  content: ContentIndex;
  read<T>(system: SystemDef<T, any>): DeepReadonly<T>;
}

export class ViewCache {
  /** Set by the kernel when a system's context hands out its slice. Index = system index. */
  readonly touched: Uint8Array;
  private readonly kept: (Kept | null)[];
  private readonly indexOf = new Map<string, number>();
  private readonly text: (string | undefined)[];
  private readonly version: number[];
  /** Per slice: the call in which its version was last settled. */
  private readonly settledIn: number[];
  private call = 0;

  constructor(
    private readonly systems: readonly AnySystem[],
    private readonly source: ViewSource,
    private readonly freeze: boolean,
    /** False: keep nothing, build every view (a kernel whose contexts do not mark `touched`). */
    private readonly keep = true,
  ) {
    const n = systems.length;
    systems.forEach((s, i) => this.indexOf.set(s.id, i));
    this.touched = new Uint8Array(n).fill(1);
    this.kept = new Array(n).fill(null);
    this.text = new Array(n).fill(undefined);
    this.version = new Array(n).fill(0);
    this.settledIn = new Array(n).fill(0);
  }

  /** Every slice was replaced (a load, a reset, a new run): forget every kept view. */
  clear(): void {
    this.kept.fill(null);
    this.text.fill(undefined);
    this.touched.fill(1);
  }

  /** Every system's view, kept where its reads are unchanged. */
  views(): Record<string, unknown> {
    this.call++;
    const out: Record<string, unknown> = {};
    for (let i = 0; i < this.systems.length; i++) {
      const system = this.systems[i];
      if (!system.view) continue;
      let k = this.kept[i];
      if (k === null || !this.keep || !this.current(k)) k = this.kept[i] = this.build(i);
      out[system.id] = k.out;
    }
    return out;
  }

  /**
   * Systems whose kept view, as the cache would hand it out now, differs from
   * a view built now. Empty when sound. Changes nothing the cache hands out.
   */
  stale(): string[] {
    if (!this.keep) return [];
    this.call++;
    const stale: string[] = [];
    for (let i = 0; i < this.systems.length; i++) {
      const system = this.systems[i];
      const k = this.kept[i];
      if (!system.view || k === null || !this.current(k)) continue;
      if (!sameJson(k.out, system.view(this.plainCtx(i)))) stale.push(system.id);
    }
    return stale;
  }

  /** The version of a slice now: compared by text once per call, and only after its context handed it out. */
  private versionOf(i: number): number {
    if (this.settledIn[i] === this.call) return this.version[i];
    this.settledIn[i] = this.call;
    if (this.touched[i] === 0 && this.text[i] !== undefined) return this.version[i];
    this.touched[i] = 0;
    const text = JSON.stringify(this.source.slice(i)) ?? '';
    if (text !== this.text[i]) {
      this.text[i] = text;
      this.version[i]++;
    }
    return this.version[i];
  }

  /** Whether every read of a kept view gives what it gave the build. Cheap checks first, slice texts last. */
  private current(k: Kept): boolean {
    if (k.once) return false;
    if (k.tick !== -1 && k.tick !== this.source.tick()) return false;
    const d = this.source.derived;
    for (const r of k.reads) {
      switch (r.kind) {
        case 'value':
          if (!Object.is(d.get(r.stat, PLAYER, r.variant), r.seen)) return false;
          break;
        case 'table': {
          const table = d.table(PLAYER, r.variant);
          if (table === r.seen) break;
          if (r.whole) return false;
          for (const [stat, value] of r.keys) if (!Object.is(table.get(stat), value)) return false;
          for (const [stat, held] of r.present) if ((table.get(stat) !== undefined) !== held) return false;
          break;
        }
        case 'resolved':
          if (d.resolved(r.prefix, PLAYER, r.variant) !== r.seen) return false;
          break;
        case 'modifiers':
          if (d.modifiers(PLAYER) !== r.seen) return false;
          break;
      }
    }
    for (let j = 0; j < k.slices.length; j++) if (this.versionOf(k.slices[j]) !== k.versions[j]) return false;
    return true;
  }

  private build(i: number): Kept {
    const k: Kept = { out: undefined, slices: [i], versions: [], tick: -1, reads: [], once: false };
    const src = this.source;
    const d = src.derived;
    // One recording table per variant for the whole build.
    const tables = new Map<string, ReadTable>();
    const ctx: ViewCtx<unknown> = {
      state: src.slice(i) as DeepReadonly<unknown>,
      get tick() {
        k.tick = src.tick();
        return k.tick;
      },
      content: src.content,
      read: <T>(other: SystemDef<T, any>): DeepReadonly<T> => {
        const j = this.indexOf.get(other.id);
        if (j !== undefined && !k.slices.includes(j)) k.slices.push(j);
        return src.read(other);
      },
      derived: (stat: string, entity: string = PLAYER, variant = '') => {
        const seen = d.get(stat, entity, variant);
        if (entity !== PLAYER) k.once = true;
        else k.reads.push({ kind: 'value', stat, variant, seen });
        return seen;
      },
      stats: (entity: string = PLAYER, variant = '') => {
        if (entity !== PLAYER) {
          k.once = true;
          return d.table(entity, variant);
        }
        let table = tables.get(variant);
        if (!table) {
          const read: TableRead = {
            kind: 'table',
            variant,
            seen: d.table(PLAYER, variant),
            keys: new Map(),
            present: new Map(),
            whole: false,
          };
          k.reads.push(read);
          tables.set(variant, (table = new ReadTable(read)));
        }
        return table;
      },
      resolved: (prefix: string, entity: string = PLAYER, variant = '') => {
        const seen = d.resolved(prefix, entity, variant);
        if (entity !== PLAYER) k.once = true;
        else k.reads.push({ kind: 'resolved', prefix, variant, seen });
        return seen;
      },
      modifiers: (entity: string = PLAYER) => {
        const seen = d.modifiers(entity);
        if (entity !== PLAYER) k.once = true;
        else k.reads.push({ kind: 'modifiers', seen });
        return seen;
      },
    };
    const out = this.systems[i].view!(ctx);
    k.out = this.freeze ? deepFreeze(out) : out;
    k.versions = k.slices.map((j) => this.versionOf(j));
    return k;
  }

  /** A context that records nothing, for `stale`. */
  private plainCtx(i: number): ViewCtx<unknown> {
    const src = this.source;
    const d = src.derived;
    return {
      state: src.slice(i) as DeepReadonly<unknown>,
      tick: src.tick(),
      content: src.content,
      read: (other) => src.read(other),
      derived: (stat, entity = PLAYER, variant = '') => d.get(stat, entity, variant),
      stats: (entity = PLAYER, variant = '') => d.table(entity, variant),
      resolved: (prefix, entity = PLAYER, variant = '') => d.resolved(prefix, entity, variant),
      modifiers: (entity = PLAYER) => d.modifiers(entity),
    };
  }
}

/** Deep equality of plain data: objects, arrays, numbers by `Object.is`, the rest by identity. */
export function sameJson(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) {
    const bb = b as unknown[];
    if (a.length !== bb.length) return false;
    for (let i = 0; i < a.length; i++) if (!sameJson(a[i], bb[i])) return false;
    return true;
  }
  if (Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return false;
  if (a instanceof Map || a instanceof Set) return false;
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  for (const key of ka) {
    if (!Object.prototype.hasOwnProperty.call(b, key)) return false;
    if (!sameJson((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key])) return false;
  }
  return true;
}
