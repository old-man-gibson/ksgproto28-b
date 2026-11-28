/**
 * The sentence strip of the Spellcrafting Table, as list rules: a tile moved
 * into a slot, a palette word put into a slot, two tiles of one word folded
 * into one, and one layer peeled off a folded word. Port of `moveItem`,
 * `insertItem`, `foldItem` of the old `ui/lib/reorder.ts` and of `mergeInto`
 * and `unstack` of the old `SpellcraftPanel.svelte` (UI port U6). Pure.
 *
 * A slot is a gap in a list of n items: 0 is before the first, n is after the
 * last. Moving an item into the gap it already borders is no move.
 */
import { ARCANE_WORDS } from './defs';
import { MAX_STACK, splitWordId } from './grammar';

/**
 * `items` with the one at `from` moved into `slot`, a copy. The list comes back
 * unchanged for a slot outside it or the item's own gap.
 */
export function moveItem<T>(items: readonly T[], from: number, slot: number): T[] {
  const next = [...items];
  if (from < 0 || from >= next.length) return next;
  if (!Number.isInteger(slot) || slot < 0 || slot > next.length) return next;
  if (slot === from || slot === from + 1) return next;
  const [item] = next.splice(from, 1);
  next.splice(slot > from ? slot - 1 : slot, 0, item);
  return next;
}

/**
 * `items` with `item` inserted into `slot`, a copy. The list comes back
 * unchanged when it already holds `cap` items or the slot is outside it.
 */
export function insertItem<T>(items: readonly T[], slot: number, item: T, cap = Infinity): T[] {
  const next = [...items];
  if (next.length >= cap || !Number.isInteger(slot) || slot < 0 || slot > next.length) return next;
  next.splice(slot, 0, item);
  return next;
}

/**
 * `items` with the one at `target` replaced by `merged` and the one at `source`
 * (a tile from the list itself; null for a word taken from the palette)
 * removed, a copy. The target is written before the source goes, so the
 * indices stay honest.
 */
export function foldItem<T>(items: readonly T[], target: number, merged: T, source: number | null): T[] {
  const next = [...items];
  if (target < 0 || target >= next.length) return next;
  if (source !== null && (source === target || source < 0 || source >= next.length)) return next;
  next[target] = merged;
  if (source !== null) next.splice(source, 1);
  return next;
}

/**
 * Whether the carried word would merge into the tile at `index` rather than
 * land beside it: the same word, tiers that still fit, and a mastery deep
 * enough to speak the sum as one word. `carried` is the strip index of a
 * dragged tile (null for a palette word); `dragged` is its token.
 * `mastered(id)` is the deepest tier earned. Merging frees a slot, which is
 * what the mastery ladder sells, so it is gated on mastery.
 */
export function mergeTarget(
  sentence: readonly string[],
  index: number,
  dragged: string | null,
  carried: number | null,
  mastered: (wordId: string) => number,
): { id: string; tier: number } | null {
  const target = sentence[index];
  if (!target || !dragged || carried === index) return null;
  const a = splitWordId(target);
  const b = splitWordId(dragged);
  if (a.id !== b.id) return null;
  // Addresses and conjunctions have no deeper form to become.
  if (!ARCANE_WORDS[a.id]?.stacked) return null;
  const tier = a.tier + b.tier;
  if (tier > MAX_STACK) return null;
  if (mastered(a.id) < tier) return null;
  return { id: a.id, tier };
}

/** The token of a word at a tier: `fire`, `fire:2`. */
export function tokenAt(id: string, tier: number): string {
  return tier > 1 ? `${id}:${tier}` : id;
}

/**
 * The sentence with one layer peeled off the tile at `index`: blaze to
 * flame, flame to fire, fire out. A copy; unchanged for a bad index.
 */
export function peelLayer(sentence: readonly string[], index: number): string[] {
  const tok = splitWordId(sentence[index] ?? '');
  if (!tok.id || index < 0 || index >= sentence.length) return [...sentence];
  if (tok.tier <= 1) return sentence.filter((_, i) => i !== index);
  const next = [...sentence];
  next[index] = tokenAt(tok.id, tok.tier - 1);
  return next;
}

/** A tile's word: the deep form's own name at tier 2 and 3, the plain word at 1. */
export function tokenLabel(token: string): string {
  const { id, tier } = splitWordId(token);
  const w = ARCANE_WORDS[id];
  if (!w) return token;
  return tier > 1 ? (w.stacked?.[tier - 2] ?? w.word) : w.word;
}
