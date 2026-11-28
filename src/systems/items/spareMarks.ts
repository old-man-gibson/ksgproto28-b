/**
 * The spare marks of the published views (UI port U5): the input
 * `findSpares` reads, built from the items view and the martial view's
 * sheathed blade and loadout names, and the words the pack prints. Read by
 * the panels only.
 */
import type { DeepReadonly } from '../../kernel';
import { itemName, type ItemInstance, type SlotId } from './defs';
import type { ItemsView } from './index';
import type { SpareInput, SpareItem } from './spares';

/**
 * `findSpares`' input from the views. `named` is the martial view's
 * `loadoutUids`, every uid a saved loadout names (the old `loadoutUids`, UI
 * port U6). `runesOpen` is the counters view's flag (`runesOpenIn`).
 */
export function spareInputOf(
  view: DeepReadonly<ItemsView>,
  sheathed: DeepReadonly<ItemInstance> | null,
  runesOpen: boolean,
  named: readonly number[] = [],
): SpareInput {
  const worn: Partial<Record<SlotId, SpareItem>> = {};
  const lent = new Set<number>();
  for (const row of view.slots) {
    if (!row.item) continue;
    worn[row.slot] = row.item;
    if (row.item.lent) lent.add(row.item.uid);
  }
  for (const row of view.inventory) if (row.lent) lent.add(row.uid);
  return { pack: view.inventory, worn, sheathed, grants: new Set(view.grants), runesOpen, lent, named: new Set(named) };
}

/** Why a spare is spare, naming the item that beats it. The rune clauses hold while runecarving is open. */
export function spareNote(beater: SpareItem, runesOpen: boolean): string {
  const name = itemName(beater);
  return runesOpen
    ? `Spare: ${name} has every base stat and rune slot at least as high. Socketed runes return on sale.`
    : `Spare: ${name} has every base stat at least as high.`;
}

/** "Spare: 1,553 items in 49 of 63 stacks"; with stacking off a tile is one item. */
export function spareLine(tally: { items: number; stacks: number }, shown: number, grouped: boolean): string {
  const n = (v: number) => v.toLocaleString('en-US');
  return grouped ? `Spare: ${n(tally.items)} items in ${n(tally.stacks)} of ${n(shown)} stacks` : `Spare: ${n(tally.items)} of ${n(shown)} items`;
}
