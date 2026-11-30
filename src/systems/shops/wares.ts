/**
 * A ware as the shop's card says it: the facts under the name, the count
 * held and whether ×5 stands beside Buy. Port of `wareFacts`, `heldOf` and
 * the ×5 condition of the old `panels/LocationPanel.svelte` (UI port U7c).
 * Reads content only; what the player holds comes from the items and
 * materials views, passed in.
 */
import type { DeepReadonly } from '../../kernel';
import { ITEMS, runeSlotRange, SLOT_NAMES } from '../items';
import { MATERIALS, QUALITY_TIERS, type MaterialRow } from '../materials';
import type { ShopLineView } from './index';

export interface WareFact {
  label: string;
  value: string;
}

type Line = DeepReadonly<Pick<ShopLineView, 'kind' | 'id' | 'quality'>>;

/** The rune slots an item can roll: "1–3", or "2" when it rolls one count. The old card and window. */
export function runeRangeText(itemId: string): string {
  const def = ITEMS[itemId];
  if (!def) return '0';
  const [lo, hi] = runeSlotRange(def);
  return lo === hi ? `${hi}` : `${lo}–${hi}`;
}

/**
 * What a card says under the name. An item: its slot, its quality ("—":
 * gear has no grades) and, while runecarving is open, its rune slots. A
 * graded material: the grade on sale. Nothing for a plain material. The old
 * `wareFacts`.
 */
export function wareFacts(line: Line, runesOpen: boolean): WareFact[] {
  if (line.kind === 'item') {
    const def = ITEMS[line.id];
    if (!def) return [];
    return [
      { label: 'slot', value: SLOT_NAMES[def.slot] },
      { label: 'quality', value: '—' },
      // Runes ride the runecarving shutter.
      ...(runesOpen ? [{ label: 'runes', value: runeRangeText(line.id) }] : []),
    ];
  }
  if (!MATERIALS[line.id]?.graded || !line.quality) return [];
  return [{ label: 'quality', value: QUALITY_TIERS[line.quality].name }];
}

/**
 * Whether a line offers ×5 beside Buy: a material that teaches no recipe.
 * Gear and a recipe card have Buy alone. The old card and window (old
 * `panels/LocationPanel.svelte` 540 and 672). The button only: `shops/buy`
 * takes any quantity.
 */
export function offersFive(line: Pick<Line, 'kind' | 'id'>): boolean {
  return line.kind === 'material' && !MATERIALS[line.id]?.consumable?.teaches;
}

/**
 * How many of a ware the player holds: an item, the copies in the pack; a
 * graded material, the grade on sale only; a plain material, the count. The
 * old `heldOf`.
 */
export function wareHeld(
  line: Line,
  pack: readonly DeepReadonly<{ defId: string }>[],
  materials: readonly DeepReadonly<MaterialRow>[],
): number {
  if (line.kind === 'item') return pack.filter((i) => i.defId === line.id).length;
  const row = materials.find((m) => m.id === line.id);
  if (!row) return 0;
  if (MATERIALS[line.id]?.graded) return row.grades.find((g) => g.quality === line.quality)?.qty ?? 0;
  return row.qty;
}
