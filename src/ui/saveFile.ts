/**
 * The old Menu's file actions over the kernel and the save store (UI port
 * U8b): the save as a file, a file back into the game, a new game. Port of
 * the old `exportSave`, `importSave` and `hardReset` (`ui/state.svelte.ts`).
 *
 * Plain TypeScript with the kernel and the store as arguments, so a test
 * passes its own. `game.svelte.ts` holds the page's and adds what the page
 * needs after a new state: the publish, the pause, the frame clock.
 *
 * An import goes through the kernel's own load and migration path
 * (`docs/KERNEL.md` section 5): the JSON, the envelope, every slice brought
 * to this build's version. The kernel checks the envelope and the versions,
 * not what a slice holds, so the file is first loaded into a kernel of its
 * own and run there for one tick: a slice the systems cannot read throws in
 * that kernel and never reaches the running game. A refused import changes
 * nothing: not the running game, not the stored save.
 */
import { checkEnvelope, isRecord, type Kernel, type SaveEnvelope, type SaveStore, type WriteResult } from '../kernel';

/** The old `frontier-idle-save-<date>.json`, with this build's name. The date is the UTC date, as the old one was. */
export function exportFileName(now: Date): string {
  return `ksgproto28-b-save-${now.toISOString().slice(0, 10)}.json`;
}

/** A file's text: the envelope as the store writes it, so a file and the stored save are the same text. */
export function saveFileText(envelope: SaveEnvelope): string {
  return JSON.stringify(envelope);
}

export type FileRead = { ok: true; envelope: SaveEnvelope } | { ok: false; reason: string };

/**
 * A save file's text as an envelope, or the reason it is not one. A save of
 * the old build (a plain state with a `version` and no envelope) is named as
 * one: there is no importer for it (`CLAUDE.md`).
 */
export function readSaveFile(text: string): FileRead {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (err) {
    return { ok: false, reason: `save is not valid JSON: ${(err as Error).message}` };
  }
  if (isRecord(value) && !('format' in value) && !('slices' in value) && typeof value.version === 'number') {
    return {
      ok: false,
      reason: `this is a save of the old Frontier Idle build (save version ${value.version}); this build reads only its own saves`,
    };
  }
  const checked = checkEnvelope(value);
  return checked.ok ? { ok: true, envelope: checked.value } : { ok: false, reason: checked.error };
}

/**
 * Load the envelope into `trial`, a kernel of its own, build its view, run
 * one tick and build the view again. Answers null, or the reason the game
 * cannot run on the file. `trial` is thrown away after.
 */
export function trialRun(trial: Kernel, envelope: SaveEnvelope): string | null {
  const loaded = trial.load(envelope);
  if (!loaded.ok) return loaded.error;
  try {
    trial.view();
    trial.tick();
    trial.view();
  } catch (err) {
    return `the game cannot run on this save: ${(err as Error).message}`;
  }
  return null;
}

/** The running game, its store and a maker of trial kernels. */
export interface SaveDesk {
  kernel: Kernel;
  store: SaveStore;
  /** A new kernel over the same systems, for `trialRun`. */
  trial: () => Kernel;
}

/** What a new state did to the store. */
export interface Stored {
  /**
   * The stored save could not be loaded at boot (the store was locked): its
   * text was kept under this key before the new game was written over it.
   */
  backupKey: string | null;
  write: WriteResult;
}

export type ImportOutcome = ({ ok: true; warnings: string[] } & Stored) | { ok: false; reason: string };

/** Write the running game to the store at `now`. A locked store keeps its text under a backup key first. */
function store(desk: SaveDesk, now: number): Stored {
  // The kernel's only way out of a lock (`docs/KERNEL.md` section 5): the
  // text that would not load is copied to `<key>.broken.<now>`, then the
  // store takes writes again.
  const backupKey = desk.store.locked !== null ? desk.store.setAsideBroken(now) : null;
  return { backupKey, write: desk.store.write(desk.kernel.save(now)) };
}

/**
 * The old Import: replace the running game with a save file and save it.
 * `warnings` are the kernel's (a slice the file lacks starts new, a slice
 * with no system here is dropped).
 */
export function importSaveText(desk: SaveDesk, text: string, now: number): ImportOutcome {
  const read = readSaveFile(text);
  if (!read.ok) return read;
  const reason = trialRun(desk.trial(), read.envelope);
  if (reason !== null) return { ok: false, reason };
  const loaded = desk.kernel.load(read.envelope);
  if (!loaded.ok) return { ok: false, reason: loaded.error };
  return { ok: true, warnings: loaded.warnings, ...store(desk, now) };
}

/**
 * The old Reset after its question: a new game with `seed`, written over the
 * stored save (the old `clearStorage`, then the new state; here the new game
 * is the stored save at once).
 */
export function resetSave(desk: SaveDesk, seed: number, now: number): Stored {
  desk.kernel.reset(seed);
  return store(desk, now);
}

/** The old Reset's question, asked before anything is wiped. */
export const RESET_QUESTION = 'Wipe ALL progress and start over?';

/** The old log lines of an import, with the reason a file was refused. */
export function importLine(outcome: ImportOutcome): string {
  if (!outcome.ok) return `❌ Could not read that save file: ${outcome.reason}.`;
  const notes = outcome.warnings.length ? ` ${outcome.warnings.map((w) => `${w.charAt(0).toUpperCase()}${w.slice(1)}.`).join(' ')}` : '';
  const unsaved = outcome.write.ok ? '' : ` Not saved: ${outcome.write.reason}.`;
  return `💾 Save imported.${notes}${unsaved}`;
}
