/**
 * The shell's link to the kernel. The kernel and its state are plain objects
 * held in module variables; they never enter a Svelte proxy. What the UI
 * reads is `game.view`, a `$state.raw` field that is replaced by a new
 * published view after each batch of ticks and after each command.
 */
import {
  createKernel,
  MAX_TICKS_PER_FRAME,
  offlineTicks,
  SaveStore,
  type Command,
  type CommandResult,
  type DeepReadonly,
  type GameEvent,
  type PublishedView,
  type SystemDef,
} from '../kernel';
import { systems } from '../systems';
import { runCatchUp } from './catchup';
import { browserStorage, MODE } from './env';
import { offlineSummary, OFFLINE_MIN_MS, type OfflineSummary } from './offline';
import { Pace } from './pace';
import { stepTicks as stepKernel, stepToLine as stepKernelToLine, type StepResult } from './step';

const AUTOSAVE_MS = 10_000;
const EVENT_LOG_SIZE = 30;

function newSeed(): number {
  return (Date.now() ^ Math.floor(Math.random() * 0x100000000)) >>> 0;
}

const kernel = createKernel({ systems, seed: newSeed(), freezeViews: import.meta.env.DEV });
const store = new SaveStore(browserStorage(), MODE);
/** Frame time, the pause and the save stamp (docs/KERNEL.md decision 40). */
const pace = new Pace(performance.now(), Date.now());
const eventLog: GameEvent[] = [];
kernel.onEvent((event) => {
  eventLog.push(event);
  if (eventLog.length > EVENT_LOG_SIZE) eventLog.shift();
});

class Game {
  view = $state.raw<PublishedView>(kernel.view());
  events = $state.raw<readonly GameEvent[]>([]);
  /** Set when the stored save could not be read or loaded. Saving is locked while set. */
  loadError = $state<string | null>(null);
  /** Progress of a running catch-up and the time away it simulates, or null. */
  catchUp = $state.raw<{ done: number; total: number; awayMs: number } | null>(null);
  /** The summary of the last catch-up of a minute or more, until the player closes it. */
  offline = $state.raw<OfflineSummary | null>(null);
  /** The last problem with saving or catch-up, or null. */
  problem = $state<string | null>(null);
  savedAt = $state<number | null>(null);
  /**
   * The world is paused: the frame loop runs no tick and the time is dropped
   * (docs/KERNEL.md decision 40). Not saved: a reload runs.
   */
  paused = $state(false);
  readonly storageKey = store.key;
}

export const game = new Game();

let busy = false;
let started = false;

function publish(): void {
  game.view = kernel.view();
  game.events = [...eventLog];
}

/** Send a command to the kernel. The result carries the reason when it was skipped. */
export function send(command: Command): CommandResult {
  if (busy) return { ok: false, reason: 'catch-up is running' };
  const result = kernel.dispatch(command);
  publish();
  return result;
}

/** The player closed the offline summary. */
export function closeOffline(): void {
  game.offline = null;
}

/**
 * Pause or resume the whole world: activities, benches, travel, fights. The
 * old `setPaused`. Commands still run while paused.
 */
export function setPaused(on: boolean): void {
  if (game.paused === on) return;
  game.paused = on;
  pace.setPaused(on, performance.now(), Date.now());
}

/** The old `togglePause`. Answers the state it landed in. */
export function togglePause(): boolean {
  setPaused(!game.paused);
  return game.paused;
}

/**
 * +1 and +1s: pause, then step `ticks` ticks (the old `stepTicks`: a step
 * while running would be free time). Refused while a catch-up runs.
 */
export function stepTicks(ticks: number): StepResult {
  if (busy) return { ok: false, ticks: 0, reason: 'catch-up is running' };
  setPaused(true);
  const result = stepKernel(kernel, ticks);
  publish();
  return result;
}

/** Next: pause, then step until the fight's next line, ten seconds at most (the old `stepEvent`). */
export function stepToLine(): StepResult {
  if (busy) return { ok: false, ticks: 0, reason: 'catch-up is running' };
  setPaused(true);
  const result = stepKernelToLine(kernel);
  publish();
  return result;
}

/**
 * Hear the page kernel's events, after the systems have (`kernel.onEvent`):
 * for a reader that needs what happened between two publishes. Answers the
 * remover.
 */
export function onGameEvent(listener: (event: GameEvent) => void): () => void {
  return kernel.onEvent(listener);
}

/** The published view of one system, typed by its declaration. */
export function viewOf<V>(system: SystemDef<any, V>): DeepReadonly<V> {
  return game.view.systems[system.id] as DeepReadonly<V>;
}

export function save(): void {
  // During catch-up the kernel still holds the state from before the gap.
  if (busy || !started) return;
  // While paused the stamp is now: paused time is not owed at the next boot.
  const at = pace.stamp(Date.now());
  const result = store.write(kernel.save(at));
  if (result.ok) {
    game.savedAt = at;
    if (game.loadError === null) game.problem = null;
  } else {
    game.problem = result.reason;
  }
}

async function catchUpFor(elapsedMs: number): Promise<void> {
  const ticks = offlineTicks(elapsedMs);
  if (ticks <= 0) return;
  if (ticks <= MAX_TICKS_PER_FRAME) {
    kernel.tick(ticks);
    return;
  }
  busy = true;
  game.catchUp = { done: 0, total: ticks, awayMs: elapsedMs };
  // The state from before the gap under the catch-up window (at boot the
  // page still shows the new game the kernel started with), and the views
  // the summary compares with.
  publish();
  try {
    const before = elapsedMs >= OFFLINE_MIN_MS ? game.view.systems : null;
    const now = Date.now();
    const result = await runCatchUp({ envelope: kernel.save(now), ticks, now }, (done) => {
      game.catchUp = { done, total: ticks, awayMs: elapsedMs };
    });
    const loaded = kernel.load(result.envelope);
    if (!loaded.ok) throw new Error(loaded.error);
    if (before) {
      const summary = offlineSummary({ elapsedMs, asked: ticks, run: result, before, after: kernel.view().systems });
      if (summary) game.offline = summary;
    }
  } catch (err) {
    // The kernel state is unchanged: the gap is not simulated.
    game.problem = `catch-up failed: ${(err as Error).message}`;
  } finally {
    busy = false;
    game.catchUp = null;
    pace.restart(performance.now(), Date.now());
    publish();
  }
}

function frame(now: number): void {
  requestAnimationFrame(frame);
  if (busy) return;
  // Paused, the frame owes nothing, however long it was (decision 40).
  const due = pace.frame(now, Date.now());
  if (due.catchUpMs > 0) {
    // The tab was hidden or stalled. Same path as time away between sessions.
    void catchUpFor(due.catchUpMs);
    return;
  }
  if (due.ticks > 0) {
    kernel.tick(due.ticks);
    publish();
  }
}

/** Load the save, catch up on time away, start the frame loop. Call once. */
export async function boot(): Promise<void> {
  const read = store.read();
  if (!read.ok) {
    game.loadError = read.error;
  } else if (read.envelope) {
    const loaded = kernel.load(read.envelope);
    if (!loaded.ok) {
      store.lock(loaded.error);
      game.loadError = loaded.error;
    } else {
      game.savedAt = read.envelope.savedAt;
      await catchUpFor(Date.now() - read.envelope.savedAt);
    }
  }
  pace.restart(performance.now(), Date.now());
  started = true;
  publish();
  // Store the caught-up state now, so a second reload does not repeat the gap.
  if (game.loadError === null) save();
  requestAnimationFrame(frame);
  setInterval(save, AUTOSAVE_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) save();
  });
  window.addEventListener('pagehide', save);
}

/**
 * Leave a failed load behind: copy the stored text to a backup key, unlock
 * saving and carry on with the new game that is already running.
 */
export function setAsideBrokenSave(): string | null {
  const backupKey = store.setAsideBroken(Date.now());
  game.loadError = null;
  game.problem = null;
  save();
  return backupKey;
}
