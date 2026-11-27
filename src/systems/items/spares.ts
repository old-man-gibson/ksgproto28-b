/**
 * Spare marks (UI port U5): which pack items a held or worn item beats, and
 * what Sell spares sells. Port of `beats`, `findSpares`, `spareCount`,
 * `isSpareStack`, `tallySpares` and `spareLot` of the old
 * `ui/lib/gearCompare.ts`. Pure: it reads items as the items view publishes
 * them and writes nothing.
 *
 * `beats(a, b)` is strict dominance between two items of one base:
 * - the same `defId` and the same size (an absent size reads as medium);
 * - a's summed modifier terms, affix included, are at least b's on every
 *   (stat, op) key, the comparison flipped where a smaller value is better;
 * - a's rune slots are at least b's;
 * - a is better in one of those. Socketed runes are not compared.
 * Dominance is a strict partial order (no cycles, transitive), so selling
 * every beaten item keeps the best of each kind.
 *
 * Never compared, on either side: forged items, items with a conditional
 * modifier, and what the festival lends for an attempt (its issued weapon,
 * the royale's finds). An item a saved Loadout names beats and counts in the
 * hand budget but is never marked itself (the rebuild has no Loadouts yet:
 * UI port U6; the input carries the names).
 *
 * Hands: of a base that fits a hand, the best K copies stay. K is the arms
 * left after the hands holding another base (each at its arm cost), over this
 * base's arm cost, rounded down. While runecarving is shut, rune slots are
 * hidden, so a pair that differs in slots beats neither way.
 */
import type { DeepReadonly } from '../../kernel';
import { isConditional, lowerIsBetter } from './compare';
import { itemDefOf, sizeRank, type ItemDef, type ItemInstance, type SlotId } from './defs';
import { stackKey } from './inventory';
import { armCost, armsFrom, HAND_SLOTS } from './wield';

/** An item as the spare rule reads it: an item instance, or a row of the items view. */
export type SpareItem = DeepReadonly<Pick<ItemInstance, 'uid' | 'defId' | 'affix' | 'slots' | 'runes' | 'size' | 'forged'>>;

/** Numbers within this are equal: a summed 0.1 + 0.08 is not exactly 0.18. */
const EPS = 1e-9;

interface Term {
  stat: string;
  value: number;
}

interface Profile {
  /** Summed value per `stat|op` key. */
  terms: Map<string, Term>;
  slots: number;
}

/** The comparable shape of an item, or null when it is never compared. */
function profileOf(item: SpareItem, def: ItemDef): Profile | null {
  if (item.forged) return null;
  const terms = new Map<string, Term>();
  for (const mod of [...def.mods, ...(item.affix?.mods ?? [])]) {
    if (isConditional(mod)) return null;
    const key = `${mod.stat}|${mod.op}`;
    const held = terms.get(key);
    if (held) held.value += mod.value;
    else terms.set(key, { stat: mod.stat, value: mod.value });
  }
  return { terms, slots: item.slots ?? 0 };
}

function dominates(a: Profile, b: Profile, runesOpen: boolean): boolean {
  if (!runesOpen && a.slots !== b.slots) return false;
  if (a.slots < b.slots) return false;
  let better = a.slots > b.slots;
  for (const key of new Set([...a.terms.keys(), ...b.terms.keys()])) {
    const ta = a.terms.get(key);
    const tb = b.terms.get(key);
    const stat = (ta ?? tb)!.stat;
    const va = ta?.value ?? 0;
    const vb = tb?.value ?? 0;
    const gain = lowerIsBetter(stat) ? vb - va : va - vb;
    if (gain < -EPS) return false;
    if (gain > EPS) better = true;
  }
  return better;
}

/**
 * Whether `a` is at least as good as `b` in every compared respect and better
 * in one. The pairwise rule only: lent gear and Loadouts are `findSpares`'.
 */
export function beats(a: SpareItem, b: SpareItem, runesOpen = true): boolean {
  if (a.defId !== b.defId || sizeRank(a.size) !== sizeRank(b.size)) return false;
  if (a.forged || b.forged) return false;
  const defA = itemDefOf(a);
  const defB = itemDefOf(b);
  if (!defA || !defB) return false;
  const pa = profileOf(a, defA);
  const pb = profileOf(b, defB);
  return !!pa && !!pb && dominates(pa, pb, runesOpen);
}

type Place = 'pack' | 'hand' | 'worn' | 'sheathed';

/** The order a beater is named in: the piece in use first. */
const PLACE_RANK: Record<Place, number> = { hand: 0, worn: 1, sheathed: 2, pack: 3 };

interface Held {
  item: SpareItem;
  place: Place;
}

/** The items of one stack identity in one (base, size) group. */
interface Variant {
  profile: Profile | null;
  held: Held[];
  beaters: Variant[];
  /** Held items in the variants that beat this one. */
  beatenBy: number;
}

/** What `findSpares` reads. */
export interface SpareInput {
  /** The pack, in pack order. */
  pack: readonly SpareItem[];
  /** What is worn, by slot. */
  worn: Partial<Record<SlotId, SpareItem | null>>;
  /** The dagger carried concealed (martial), or null. */
  sheathed: SpareItem | null;
  /** The body's capability grants. */
  grants: ReadonlySet<string>;
  /** The runecarving shutter. */
  runesOpen: boolean;
  /** Uids the festival lends for an attempt: never marked, never used to mark. */
  lent?: ReadonlySet<number>;
  /** Uids a saved Loadout names: they beat and hold a hand, and are never marked. */
  named?: ReadonlySet<number>;
}

/** How many copies of `def` the hands could hold at once. */
function handBudget(input: SpareInput, arms: number, defId: string, def: ItemDef): number {
  let used = 0;
  for (const slot of HAND_SLOTS.slice(0, arms)) {
    const worn = input.worn[slot];
    if (!worn || worn.defId === defId) continue;
    const wornDef = itemDefOf(worn);
    used += wornDef ? armCost(input.grants, wornDef, slot) : 1;
  }
  return Math.floor(Math.max(0, arms - used) / armCost(input.grants, def));
}

/** The item a beaten variant is named against: the piece in use, then the oldest. */
function representative(variant: Variant): SpareItem {
  const sorted = [...variant.held].sort((x, y) => PLACE_RANK[x.place] - PLACE_RANK[y.place] || x.item.uid - y.item.uid);
  return sorted[0].item;
}

/**
 * The spare items in the pack: uid to a held or worn item that beats it. An
 * item is spare when a held or worn item beats it, it is not among the best
 * K copies of a base that fits a hand, and it is comparable at all. Worn gear
 * is never in the map; it is only compared against. By item, not by stack: a
 * stack can be partly spare when the hand budget keeps some of its copies.
 */
export function findSpares(input: SpareInput): Map<number, SpareItem> {
  const arms = armsFrom(input.grants);
  const lent = input.lent ?? new Set<number>();
  const named = input.named ?? new Set<number>();
  const groups = new Map<string, { defId: string; def: ItemDef; variants: Map<string, Variant> }>();

  const take = (item: SpareItem | null | undefined, place: Place) => {
    if (!item || item.forged || lent.has(item.uid)) return;
    const def = itemDefOf(item);
    if (!def) return;
    const groupKey = `${item.defId}|${sizeRank(item.size)}`;
    let group = groups.get(groupKey);
    if (!group) groups.set(groupKey, (group = { defId: item.defId, def, variants: new Map() }));
    const key = stackKey(item);
    let variant = group.variants.get(key);
    if (!variant) group.variants.set(key, (variant = { profile: profileOf(item, def), held: [], beaters: [], beatenBy: 0 }));
    variant.held.push({ item, place });
  };

  for (const item of input.pack) take(item, 'pack');
  for (const slot of Object.keys(input.worn) as SlotId[]) {
    const item = input.worn[slot];
    if (!item) continue;
    const hand = HAND_SLOTS.indexOf(slot);
    take(item, hand >= 0 && hand < arms ? 'hand' : 'worn');
  }
  take(input.sheathed, 'sheathed');

  const spare = new Map<number, SpareItem>();
  for (const { defId, def, variants } of groups.values()) {
    const list = [...variants.values()].filter((v) => v.profile);
    for (const a of list) {
      for (const b of list) if (a !== b && dominates(a.profile!, b.profile!, input.runesOpen)) b.beaters.push(a);
    }
    const beaten = list.filter((v) => v.beaters.length > 0);
    if (beaten.length === 0) continue;
    for (const v of beaten) v.beatenBy = v.beaters.reduce((n, w) => n + w.held.length, 0);

    // Hands: the best K copies stay. A copy beaten by more held items ranks
    // lower, and that order never puts a beaten copy above its beater.
    let keep: Set<number> | null = null;
    if (HAND_SLOTS.includes(def.slot)) {
      const budget = handBudget(input, arms, defId, def);
      const ranked = list
        .flatMap((v) => v.held.filter((h) => h.place === 'pack' || h.place === 'hand').map((h) => ({ h, v })))
        .sort((x, y) => x.v.beatenBy - y.v.beatenBy || PLACE_RANK[x.h.place] - PLACE_RANK[y.h.place] || x.h.item.uid - y.h.item.uid);
      keep = new Set(ranked.slice(0, budget).map((r) => r.h.item.uid));
    }

    for (const v of beaten) {
      const best = [...v.beaters].sort((x, y) => x.beatenBy - y.beatenBy)[0];
      const by = representative(best);
      for (const h of v.held) {
        // A Loadout's piece beats and holds a hand, but is never itself for sale.
        if (h.place !== 'pack' || named.has(h.item.uid) || keep?.has(h.item.uid)) continue;
        spare.set(h.item.uid, by);
      }
    }
  }
  return spare;
}

/** How many items of a display stack are spare. */
export function spareCount(stack: { readonly items: readonly { readonly uid: number }[] }, spare: ReadonlyMap<number, unknown>): number {
  let n = 0;
  for (const item of stack.items) if (spare.has(item.uid)) n += 1;
  return n;
}

/** A display stack is spare when every item in it is. */
export function isSpareStack(stack: { readonly items: readonly { readonly uid: number }[] }, spare: ReadonlyMap<number, unknown>): boolean {
  return stack.items.length > 0 && spareCount(stack, spare) === stack.items.length;
}

export interface SpareTally {
  /** Spare items: what Sell spares sells. */
  items: number;
  /** Display stacks holding a spare item. */
  stacks: number;
  /** Display stacks spare whole. */
  whole: number;
}

/** The toolbar's numbers. Counting by item gives the same `items` grouped or not. */
export function tallySpares(stacks: readonly { readonly items: readonly { readonly uid: number }[] }[], spare: ReadonlyMap<number, unknown>): SpareTally {
  const tally: SpareTally = { items: 0, stacks: 0, whole: 0 };
  for (const stack of stacks) {
    const n = spareCount(stack, spare);
    if (n === 0) continue;
    tally.items += n;
    tally.stacks += 1;
    if (n === stack.items.length) tally.whole += 1;
  }
  return tally;
}

/** The spare items of the pack, in pack order: the lot Sell spares sells. */
export function spareLot<T extends { readonly uid: number }>(pack: readonly T[], spare: ReadonlyMap<number, unknown>): T[] {
  return pack.filter((item) => spare.has(item.uid));
}
