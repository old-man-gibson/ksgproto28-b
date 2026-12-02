/**
 * Slots for a list whose items come and go (UI port U9f): the buff line, the
 * condition list and chips, a foe's condition icons. An item keeps the slot it
 * was given while it lasts. One that ends leaves its slot empty; a new item
 * takes the first empty slot, or a new slot at the end when none is empty.
 * Empty slots stay until the list empties, then the next item starts again at
 * the first slot. Nothing slides: an item's slot, and so its box, does not
 * change while it lasts, and the list's length does not shrink under a box
 * that scrolls.
 *
 * The order of the slots is not the order of the list: an item that fills a
 * gap stands before items that came earlier.
 *
 * Page memory, not game state: the caller keeps the slots of its last call.
 */
export type Slots<K extends string | number> = readonly (K | null)[];

/**
 * The slots after a change of the list, from the slots before it. `keys` are
 * the items' keys now, one per item and each once (a condition's id).
 */
export function keepSlots<K extends string | number>(prev: Slots<K>, keys: readonly K[]): (K | null)[] {
  if (keys.length === 0) return [];
  const live = new Set(keys);
  const out = prev.map((k) => (k !== null && live.has(k) ? k : null));
  const placed = new Set(out.filter((k): k is K => k !== null));
  for (const k of keys) {
    if (placed.has(k)) continue;
    const gap = out.indexOf(null);
    if (gap >= 0) out[gap] = k;
    else out.push(k);
    placed.add(k);
  }
  return out;
}

/** A slot as a list draws it: a key for the keyed block, and its item or null for an empty slot. */
export interface Slot<T> {
  key: string;
  item: T | null;
}

/** An item of a list that has no id: a buff on the player is a name and the ticks it has left. */
export interface Timed {
  readonly name: string;
  readonly ticksLeft: number;
}

/** An item and the key the page gave it. */
export interface Keyed<T> {
  key: number;
  item: T;
}

/**
 * Keys for the items of a list that grows only at its end and loses items in
 * place, keeping its order, every item counting down together (the fight's
 * buffs: pushed when cast, each tick all lose one and those at none are
 * filtered out; `combat/engine.ts`). Between two looks the items still there
 * stand first, in their order, each `elapsed` ticks lower, the same `elapsed`
 * for all; an item gone had no more than `elapsed` left; the rest are new.
 * The page does not know `elapsed`: it tries each a pair of one name could
 * give, smallest first, and takes the first that explains the whole list.
 * Each item still there keeps its key; a new one takes a key from `fresh`.
 *
 * `prev` is the list before, in its order, with its keys.
 */
export function carryKeys<T extends Timed>(prev: readonly Keyed<T>[], items: readonly T[], fresh: () => number): Keyed<T>[] {
  const tries = new Set<number>();
  for (const p of prev) for (const now of items) if (now.name === p.item.name && now.ticksLeft <= p.item.ticksLeft) tries.add(p.item.ticksLeft - now.ticksLeft);
  for (const elapsed of [...tries].sort((a, b) => a - b)) {
    const kept = carried(prev, items, elapsed);
    if (kept) return [...kept, ...items.slice(kept.length).map((item) => ({ key: fresh(), item }))];
  }
  // No one count explains a survivor: every item before has ended.
  return items.map((item) => ({ key: fresh(), item }));
}

/** The items still there after `elapsed` ticks, with their keys; null when `elapsed` does not explain the list. */
function carried<T extends Timed>(prev: readonly Keyed<T>[], items: readonly T[], elapsed: number): Keyed<T>[] | null {
  const out: Keyed<T>[] = [];
  for (const p of prev) {
    const now = items[out.length];
    if (now && now.name === p.item.name && p.item.ticksLeft - now.ticksLeft === elapsed) out.push({ key: p.key, item: now });
    else if (p.item.ticksLeft > elapsed) return null;
  }
  return out;
}

/** Slots drawn from keys: `k…` for a slot with an item, `g…` for an empty one. */
function drawn<K extends string | number, T>(slots: Slots<K>, itemOf: (key: K) => T | undefined): Slot<T>[] {
  return slots.map((k, i) => (k === null ? { key: `g${i}`, item: null } : { key: `k${String(k)}`, item: itemOf(k) ?? null }));
}

/** The slots of one list with ids (a condition's id), kept from call to call. */
export class IdSlots<T> {
  private slots: (string | null)[] = [];
  private readonly idOf: (item: T) => string;

  constructor(idOf: (item: T) => string) {
    this.idOf = idOf;
  }

  /** Each slot now: the item in it, or null for a slot left empty. */
  place(items: readonly T[]): Slot<T>[] {
    const byId = new Map(items.map((item) => [this.idOf(item), item]));
    this.slots = keepSlots(this.slots, [...byId.keys()]);
    return drawn(this.slots, (id) => byId.get(id));
  }
}

/** The slots of one list of timed items with no id (the buffs), kept from call to call. */
export class TimedSlots<T extends Timed> {
  private slots: (number | null)[] = [];
  private list: Keyed<T>[] = [];
  private next = 0;

  /** Each slot now: the item in it, or null for a slot left empty. */
  place(items: readonly T[]): Slot<T>[] {
    this.list = carryKeys(this.list, items, () => ++this.next);
    const byKey = new Map(this.list.map((e) => [e.key, e.item]));
    this.slots = keepSlots(
      this.slots,
      this.list.map((e) => e.key),
    );
    return drawn(this.slots, (key) => byKey.get(key));
  }
}
