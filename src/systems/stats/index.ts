/**
 * The stat block: derived stats and effective attributes of an entity. Port
 * of the pipeline in the old `systems/derived.ts` and of the attribute layer
 * in the old `systems/attributes.ts`. See README.md in this folder.
 *
 * This system holds no state and registers no modifier source. It is the
 * resolver of every target under `stats/`: other systems register sources
 * that emit modifiers and facts, and this system turns the collected list
 * into the block.
 */
import { defineSystem, type DerivedReads } from '../../kernel';
import { publishBreakdown, type PublishedBreakdown } from './breakdown';
import { ATTRIBUTE_IDS, STAT_KEYS, type AttributeId, type DerivedStats, type StatKey } from './keys';
import { STATS_PREFIX } from './mods';
import { computeBlock, tableOf } from './pipeline';
import { migrations } from './migrations';

export * from './breakdown';
export * from './keys';
export * from './mods';
export * from './monster';
export * from './pipeline';

type Reads = Pick<DerivedReads, 'derived' | 'stats' | 'resolved'>;

/** The kernel id of a derived stat. */
export function statId(key: StatKey): string {
  return STATS_PREFIX + key;
}

/** One derived stat of an entity. */
export function statOf(ctx: Reads, key: StatKey, entity?: string, variant?: string): number {
  return ctx.derived(STATS_PREFIX + key, entity, variant);
}

const BLOCKS = new WeakMap<Readonly<Record<string, number>>, DerivedStats>();
/** The kernel ids of the stat keys, in key order: built once, not per block. */
const STAT_IDS: readonly string[] = STAT_KEYS.map((key) => STATS_PREFIX + key);

/**
 * The whole stat block of an entity. The object is shared by every caller
 * until a modifier under `stats/` changes: read it, do not write to it.
 */
export function statBlockOf(ctx: Pick<DerivedReads, 'resolved'>, entity?: string, variant?: string): Readonly<DerivedStats> {
  // Keyed on the resolver's output, which the kernel keeps while the
  // modifiers under `stats/` are unchanged (kernel decision 32).
  const out = ctx.resolved(STATS_PREFIX, entity, variant);
  // The last output read and its block, before the weak map: most reads are
  // of the same output as the read before.
  if (out === lastOut) return lastBlock!;
  let block = BLOCKS.get(out);
  if (!block) {
    block = {} as DerivedStats;
    for (let i = 0; i < STAT_KEYS.length; i++) block[STAT_KEYS[i]] = out[STAT_IDS[i]];
    BLOCKS.set(out, block);
  }
  lastOut = out;
  lastBlock = block;
  return block;
}

/** `statBlockOf`'s last output and block. A block is a function of its output alone, so any kernel may share these. */
let lastOut: Readonly<Record<string, number>> | undefined;
let lastBlock: DerivedStats | undefined;

/**
 * An attribute as every check reads it: trained base plus every bonus, with
 * fused components read as their sum. Not held to the attribute ceiling.
 */
export function attrValue(ctx: Reads, attr: AttributeId, entity?: string): number {
  return ctx.derived(`${STATS_PREFIX}attr:${attr}`, entity);
}

/** An attribute's effective value: no fusion, no ceiling. */
export function effectiveAttr(ctx: Reads, attr: AttributeId, entity?: string): number {
  return ctx.derived(`${STATS_PREFIX}eff:${attr}`, entity);
}

/** An attribute as the stat formulas read it: fused, held to the attribute ceiling. */
export function formulaAttr(ctx: Reads, attr: AttributeId, entity?: string): number {
  return ctx.derived(`${STATS_PREFIX}formula:${attr}`, entity);
}

/** The six attributes at their real value (`attrValue`), as a new object. */
export function finalAttributes(ctx: Reads, entity?: string): Record<AttributeId, number> {
  const out = {} as Record<AttributeId, number>;
  for (const a of ATTRIBUTE_IDS) out[a] = attrValue(ctx, a, entity);
  return out;
}

/** What the body hits for with nothing in its hands: attributes alone. */
export function unarmedDamage(ctx: Reads, entity?: string): number {
  return ctx.derived(`${STATS_PREFIX}unarmedDamage`, entity);
}

/** Whether a worn or wielded item carries the tag. Bare hands carry `unarmed`. */
export function hasWieldTag(ctx: Reads, tag: string, entity?: string): boolean {
  return ctx.stats(entity).has(`${STATS_PREFIX}tag:${tag}`);
}

/** A named fact (`namedFact`), 0 when no source states it. */
export function factValue(ctx: Reads, name: string, entity?: string): number {
  return ctx.stats(entity).get(`${STATS_PREFIX}fact:${name}`) ?? 0;
}

/**
 * A resistance before the cap was applied. Equal to the stat when it did not
 * exceed the cap. Condition immunity reads this.
 */
export function uncappedResistance(ctx: Reads, key: StatKey, entity?: string): number {
  const table = ctx.stats(entity);
  return table.get(`${STATS_PREFIX}uncapped:${key}`) ?? table.get(STATS_PREFIX + key)!;
}

/**
 * The multiplier scoped modifiers give `stat` for work carrying `tags`. 1
 * when nothing matches. Every matching add first, then every matching mult.
 */
export function scopedMult(ctx: Reads, stat: StatKey, tags: readonly string[], entity?: string): number {
  if (tags.length === 0) return 1;
  const table = ctx.stats(entity);
  let add = 0;
  let mult = 1;
  let matched = false;
  for (const tag of new Set(tags)) {
    const a = table.get(`${STATS_PREFIX}scopedAdd:${stat}:${tag}`);
    if (a === undefined) continue;
    matched = true;
    add += a;
    mult *= table.get(`${STATS_PREFIX}scopedMult:${stat}:${tag}`)!;
  }
  return matched ? (1 + add) * mult : 1;
}

/** Combat attack fill per tick: speed scaled by the attack-speed multiplier. */
export function attackFillRate(stats: Pick<DerivedStats, 'speed' | 'attackSpeed'>): number {
  return stats.speed * stats.attackSpeed;
}

/** Estimated ticks for an action bar of `size` units to fill at `fillPerTick`. */
export function actionTicks(size: number, fillPerTick: number): number {
  return size / Math.max(0.001, fillPerTick);
}

export interface StatsView {
  stats: DerivedStats;
  /** Attributes as checks read them. */
  attrs: Record<AttributeId, number>;
  effective: Record<AttributeId, number>;
  /** Attributes as the stat formulas read them: fused, held to the attribute ceiling (`formulaAttr`). */
  formula: Record<AttributeId, number>;
  /** The tags of what is worn and wielded, `unarmed` with bare hands (`hasWieldTag`). */
  tags: string[];
  /** What the stat tooltips read beyond the block (UI port U5): `statBreakdownOf`, `attrBreakdownOf`. */
  breakdown: PublishedBreakdown;
}

/**
 * The view by the resolver output it was built from. Every value in it is a
 * function of the modifiers under `stats/`, and the output is the same object
 * while those are unchanged (kernel decision 32), so a build with a known
 * output hands back the view of the first build: the breakdown is computed
 * once per change of the stat modifiers, not once per change of any source.
 */
const VIEWS = new WeakMap<Readonly<Record<string, number>>, StatsView>();

const TAG_PREFIX = `${STATS_PREFIX}tag:`;

/** The wield tags of a resolver output, in key order. */
function tagsOf(out: Readonly<Record<string, number>>): string[] {
  const tags: string[] = [];
  for (const key in out) if (key.startsWith(TAG_PREFIX)) tags.push(key.slice(TAG_PREFIX.length));
  return tags;
}

export default defineSystem<Record<string, never>, StatsView>({
  id: 'stats',
  version: 1,
  migrations,
  initial: () => ({}),
  // `tableOf` reads no applied-modifier list; a monster block is built without one.
  resolve: ({ mods, variant }) => tableOf(computeBlock(mods, variant, false)),
  view: (ctx) => {
    const out = ctx.resolved(STATS_PREFIX);
    const kept = VIEWS.get(out);
    if (kept) return kept;
    const effective = {} as Record<AttributeId, number>;
    const formula = {} as Record<AttributeId, number>;
    for (const a of ATTRIBUTE_IDS) {
      effective[a] = effectiveAttr(ctx, a);
      formula[a] = formulaAttr(ctx, a);
    }
    const built: StatsView = {
      stats: { ...statBlockOf(ctx) },
      attrs: finalAttributes(ctx),
      effective,
      formula,
      tags: tagsOf(out),
      breakdown: publishBreakdown(ctx.modifiers()),
    };
    VIEWS.set(out, built);
    return built;
  },
});
