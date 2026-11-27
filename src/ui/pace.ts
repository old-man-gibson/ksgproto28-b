/**
 * The page's clock: what a frame owes, the pause, and the time a save
 * stamps. The frame half of the old `lib/pump.ts` as the rebuild keeps it
 * (docs/KERNEL.md decision 40). Plain TypeScript with the clocks as
 * arguments, so a test drives it; `game.svelte.ts` owns the one in the page.
 *
 * - Running: a frame's time goes to the tick accumulator (at most 30 ticks a
 *   frame); a gap over 3 seconds goes to catch-up instead (decision 11).
 * - Paused: a frame's time is dropped whatever its length. It is not ticked,
 *   not caught up and not banked as bonus time (the old pump: "the elapsed
 *   time is DROPPED, never accumulated"). The accumulator keeps the part of
 *   a tick it held, as the old one did.
 * - The stamp: a save writes the wall-clock time the state is simulated up
 *   to (decision 12). While paused that is the wall clock at the save: the
 *   old autosaves moved `lastSaved` forward through a pause, so the next
 *   boot credits the time the page was closed and never the time the world
 *   stood paused.
 */
import { MAX_TICKS_PER_FRAME, MS_PER_TICK, TickAccumulator } from '../kernel';

/** A gap longer than one frame may tick goes to catch-up. */
export const CATCH_UP_AFTER_MS = MAX_TICKS_PER_FRAME * MS_PER_TICK;

/** What a frame owes: ticks to run now, or a gap for catch-up. Both 0: nothing. */
export interface FrameDue {
  ticks: number;
  catchUpMs: number;
}

const NOTHING: FrameDue = { ticks: 0, catchUpMs: 0 };

export class Pace {
  private readonly acc = new TickAccumulator();
  /** Monotonic time of the last frame. */
  private last: number;
  /** Wall-clock time the state is simulated up to. */
  private at: number;
  private paused = false;

  constructor(now: number, wall: number) {
    this.last = now;
    this.at = wall;
  }

  get isPaused(): boolean {
    return this.paused;
  }

  /** A frame at monotonic time `now` and wall time `wall`. */
  frame(now: number, wall: number): FrameDue {
    const elapsed = now - this.last;
    this.last = now;
    if (this.paused) {
      this.at = wall;
      return NOTHING;
    }
    if (elapsed > CATCH_UP_AFTER_MS) return { ticks: 0, catchUpMs: elapsed };
    this.at = wall;
    return { ticks: this.acc.advance(elapsed), catchUpMs: 0 };
  }

  /** Pause or resume. The next frame counts from `now`: the time before it is not owed. */
  setPaused(on: boolean, now: number, wall: number): void {
    this.paused = on;
    this.last = now;
    this.at = wall;
  }

  /** After the boot or a catch-up: the state is simulated up to `wall`, and the next frame counts from `now`. */
  restart(now: number, wall: number): void {
    this.acc.reset();
    this.last = now;
    this.at = wall;
  }

  /** The `savedAt` of a save made at wall time `wall`. */
  stamp(wall: number): number {
    if (this.paused) this.at = wall;
    return this.at;
  }
}
