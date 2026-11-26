/**
 * Where the log sits: in its column on the right (the default), or folded
 * into one row under the open panel with the full log in a drawer. The
 * old build's Fold and Dock buttons. The choice is stored per build mode,
 * next to the save, as the theme is.
 */
import { storageKey } from '../kernel';
import { browserStorage, MODE } from './env';

const KEY = storageKey(MODE, 'log');
const storage = browserStorage();

class LogPlace {
  /** The log is folded into the row under the panel. */
  folded = $state(false);
  /** The drawer of the folded log is open. */
  drawer = $state(false);
}

export const logPlace = new LogPlace();

export function initLogPlace(): void {
  logPlace.folded = storage.getItem(KEY) === 'folded';
}

/** Fold the log into the row, or put it back in its column. Closes the drawer. */
export function setLogFolded(folded: boolean): void {
  logPlace.folded = folded;
  logPlace.drawer = false;
  try {
    storage.setItem(KEY, folded ? 'folded' : 'column');
  } catch {
    // Storage is full or blocked. The choice holds for this session.
  }
}
