/**
 * Words and marks the gear panels share (UI port U5): the Equipment panel's
 * slots and windows and the Inventory panel's pack. Port of the helpers of
 * the old `panels/EquipmentPanel.svelte`. Read by the panels only; nothing
 * on the kernel side imports this file.
 */
import type { DeepReadonly } from '../../kernel';
import { RARITIES } from '../monsters';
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

/** The row's option for a slot: where it may go, the fit note and the comparison with the worn piece. */
export function optionFor(item: Row, slot: SlotId): DeepReadonly<EquipOption> | undefined {
  return item.options.find((o) => o.slot === slot);
}

/** "Sturdy Leather Vest ×2 · 4 slots", with the hand fit note when the hand is not its own. */
export function pickLabel(item: Row, count: number, slot: SlotId, runesOpen: boolean): string {
  const many = count > 1 ? ` ×${count}` : '';
  const sockets = runesOpen && item.slots > 0 ? ` · ${slotText(item)}` : '';
  return `${item.name}${many}${sockets}${fitNote(item, slot)}`;
}
