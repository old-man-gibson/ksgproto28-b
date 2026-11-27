/**
 * How the pack is shown (UI port U5): the sort, whether identical items
 * stack, and whether spare stacks are dimmed or hidden. Shared by the
 * Inventory panel's pack and the Equipment panel's slot picker, so both list
 * the stacks alike. The old `ui.invSort` and `ui.invGroup` lived while the
 * page did; the spare choice was stored in the browser beside the theme, and
 * is here too, per build mode. None of it is in the save.
 */
import { storageKey } from '../kernel';
import type { SortMode } from '../systems/items';
import { browserStorage, MODE } from './env';

export type SpareView = 'dim' | 'hide';

const KEY = storageKey(MODE, 'inv');
const storage = browserStorage();

function storedSpares(): SpareView {
  try {
    const parsed = JSON.parse(storage.getItem(KEY) ?? '{}') as { spares?: unknown };
    return parsed?.spares === 'hide' ? 'hide' : 'dim';
  } catch {
    return 'dim';
  }
}

class PackPrefs {
  sort = $state<SortMode>('newest');
  group = $state(true);
  spares = $state<SpareView>(storedSpares());
}

export const packPrefs = new PackPrefs();

export function setSpareView(view: SpareView): void {
  packPrefs.spares = view;
  try {
    storage.setItem(KEY, JSON.stringify({ spares: view }));
  } catch {
    // Storage refused: the choice holds while the page lives.
  }
}
