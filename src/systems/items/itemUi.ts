/**
 * Words and marks the gear panels share (UI port U5): the Equipment panel's
 * slots and windows and the Inventory panel's pack. Port of the helpers of
 * the old `panels/EquipmentPanel.svelte`. Read by the panels only; nothing
 * on the kernel side imports this file.
 */
import type { DeepReadonly } from '../../kernel';
import { RARITIES } from '../monsters';
import { runeSlotLine } from './compare';
import { itemDefOf, SLOT_NAMES, type SlotId } from './defs';
import type { EquipOption, ItemRow } from './index';
import { wieldScale } from './wield';

type Row = DeepReadonly<ItemRow>;

/** The ghost glyph of an empty slot, when its pixel art is absent (`SLOT_ART` is the art). */
export const SLOT_ICONS: Record<SlotId, string> = {
  weapon: '⚔️',
  offhand: '🛡️',
  hand3: '🤚',
  hand4: '🤚',
  hand5: '🤚',
  hand6: '🤚',
  head: '🪖',
  chest: '🎽',
  hands: '🧤',
  legs: '👖',
  feet: '🥾',
  back: '🧥',
  accessory: '💍',
};

/** The border colour of an item's rarity (the monster rarity table, as the old build drew it). */
export function rarityColor(item: Pick<Row, 'rarity'>): string {
  return RARITIES[item.rarity as keyof typeof RARITIES]?.color ?? 'var(--color-border)';
}

/** "Uncommon"; the common rarity has no name and reads "Common". */
export function rarityName(item: Pick<Row, 'rarity'>): string {
  return RARITIES[item.rarity as keyof typeof RARITIES]?.name || 'Common';
}

/** "2 slots", "1 slot". */
export function slotText(item: { readonly slots?: number }): string {
  const n = item.slots ?? 0;
  return `${n} slot${n === 1 ? '' : 's'}`;
}

/** " (60%)" when a hand is not where the piece belongs; '' at full effect. */
export function fitNote(item: Pick<Row, 'defId' | 'forged'>, slot: SlotId): string {
  const def = itemDefOf(item);
  if (!def) return '';
  const scale = wieldScale(def, slot);
  return scale < 1 ? ` (${Math.round(scale * 100)}%)` : '';
}

/** A hand's name on a button: "main hand", "off hand", or the slot's name. */
export function handName(slot: SlotId): string {
  return slot === 'weapon' ? 'main hand' : slot === 'offhand' ? 'off hand' : SLOT_NAMES[slot];
}

/** The mark of an empty grip the mind holds; `FLOATING_SLOT_ART` is its art (UI port U5b). */
export const FLOATING_ICON = '🌀';

/**
 * What an empty grip the mind holds is, with the grip (`telekineticGrip`):
 * the old empty slot's card line.
 */
export function floatingSlotLine(grip: number): string {
  return `🌀 Floating weapon slot — a weapon here attacks on its own timer, and your action bar is free for something else. Wisdom sets the multiplier: ×${grip.toFixed(2)} on what it lands.`;
}

/** What a piece in a grip the mind holds does: the old item window's line. */
export function floatingWornLine(grip: number): string {
  return `🌀 Not held — it hangs in the air and strikes on its own. No guard, no footwork, no riposte; it rolls to hit, and its own edge, enchant and runes are what land, amplified ×${grip.toFixed(2)} by the mind holding it (Wisdom).`;
}

/** The row's option for a slot: where it may go, the fit note and the comparison with the worn piece. */
export function optionFor(item: Row, slot: SlotId): DeepReadonly<EquipOption> | undefined {
  return item.options.find((o) => o.slot === slot);
}

type Comparison = NonNullable<DeepReadonly<EquipOption>['compare']>;

/**
 * A comparison's lines as the panels list them: the view's, then the rune
 * slot difference while runecarving is open (`compareToWorn`'s last line;
 * the view leaves it to the reader, UI port U5b).
 */
export function compareLines(cmp: Comparison, item: Pick<Row, 'slots'>, worn: Pick<Row, 'slots'> | null, runesOpen: boolean): Comparison['lines'] {
  const line = runesOpen && worn ? runeSlotLine(item, worn) : null;
  return line ? [...cmp.lines, line] : cmp.lines;
}

/** "Sturdy Leather Vest ×2 · 4 slots", with the hand fit note when the hand is not its own. */
export function pickLabel(item: Row, count: number, slot: SlotId, runesOpen: boolean): string {
  const many = count > 1 ? ` ×${count}` : '';
  const sockets = runesOpen && item.slots > 0 ? ` · ${slotText(item)}` : '';
  return `${item.name}${many}${sockets}${fitNote(item, slot)}`;
}
