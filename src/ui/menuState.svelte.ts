/**
 * The old Menu window's state and presses (old `ui/SystemMenu.svelte`, UI
 * port U8b): Save, Export, Import and Reset, the old words and the old
 * question before a reset. Apart from the page so a test presses it: the
 * actions come in as functions. `SystemMenu.svelte` draws it.
 *
 * Differences from the old window, each forced by the rebuild:
 * - The old Reset asked with the browser's confirm. Here the question is a
 *   second press, as every old confirm is in this rebuild (UI port U5): the
 *   first press of Reset shows the old question in the window's status line
 *   with Cancel; the second resets. Any other press, Cancel or closing the
 *   window drops the question.
 * - The old Import closed the window at once and said the outcome in the
 *   log. The log is game state here, and a refused import must leave the
 *   game as it was: the outcome is the window's status line, and the window
 *   stays open. The old words, with the reason a file was refused.
 */
import { importLine, RESET_QUESTION, type ImportOutcome } from './saveFile';
import { savedWord } from './saveWords';

type Done<T = object> = ({ ok: true } & T) | { ok: false; reason: string };

export interface MenuActions {
  save(): Done<{ at: number }>;
  exportFile(): Done;
  reset(): Done;
  /** The browser keeps site data (the old `storagePersists`). */
  persists: boolean;
  /** How often the game saves on its own, in milliseconds. */
  autosaveMs: number;
  /** A wall-clock time as the Save row prints it. */
  clock(at: number): string;
}

/** The rows' words, the old ones. The Save row's depends on the storage (`MenuState.saveRow`). */
export const MENU_ROWS = {
  export: 'Export: downloads the save as a JSON file.',
  import: 'Import: replaces the current game with a save file.',
  reset: 'Reset: deletes the save and starts a new game. Asks first.',
  theme: 'Theme: the colours and fonts of the game. Kept in this browser, not in the save.',
} as const;

/** The status line while Reset waits for its second press. */
export const RESET_ASKED = `${RESET_QUESTION} Press Reset again.`;

export class MenuState {
  open = $state(false);
  /** Reset was pressed once: the question shows, the next press of Reset resets. */
  armed = $state(false);
  /** Under the Save row: when the last press saved, or why it did not. Kept while the window is shut, as the old. */
  saved = $state<string | null>(null);
  /** The status line: the last import's outcome, or why an action was not done. Gone when the window shuts. */
  line = $state<string | null>(null);

  constructor(private readonly actions: MenuActions) {}

  /** The old Save row, by what the browser keeps. */
  get saveRow(): string {
    return this.actions.persists
      ? `Save: writes the game to this browser. Autosave runs every ${this.actions.autosaveMs / 1000} s.`
      : 'Save: this browser refuses site data, so a save lasts until the page closes and does not persist. Export writes a file.';
  }

  show(): void {
    this.open = true;
    this.armed = false;
    this.line = null;
  }

  close(): void {
    this.open = false;
    this.armed = false;
    this.line = null;
  }

  pressSave(): void {
    this.armed = false;
    this.line = null;
    const result = this.actions.save();
    this.saved = result.ok
      ? `${savedWord(this.actions.persists)} at ${this.actions.clock(result.at)}.`
      : `Not saved: ${result.reason}.`;
  }

  pressExport(): void {
    this.armed = false;
    const result = this.actions.exportFile();
    this.line = result.ok ? null : `Not done: ${result.reason}.`;
  }

  /** Import was pressed: the file picker opens (the window's input). */
  pressImport(): void {
    this.armed = false;
    this.line = null;
  }

  /** A picked file was imported or refused. */
  imported(outcome: ImportOutcome): void {
    this.line = importLine(outcome);
  }

  /** The first press asks; the second resets and the window closes (old `if (hardReset()) open = false`). */
  pressReset(): void {
    if (!this.armed) {
      this.armed = true;
      this.line = null;
      return;
    }
    this.armed = false;
    const result = this.actions.reset();
    if (result.ok) {
      this.saved = null;
      this.close();
    } else {
      this.line = `Not done: ${result.reason}.`;
    }
  }

  /** The old confirm's Cancel: nothing is wiped. */
  cancelReset(): void {
    this.armed = false;
  }
}
