/**
 * Kernel decision 39 (UI step port U3): a system's `secondTick`, asked after
 * each tick that ran the systems; true runs one more tick at once. The
 * second tick asks no play hold and no second tick. Catch-up asks the same.
 * `catchUpRun` reports the ticks run, the holder that stopped the run, and
 * what `atHold` read before the holder's `held` ran. The real asker is the
 * bonus bank (`tests/navigation.test.ts`, `tests/wards.test.ts`).
 */
import { describe, expect, it } from 'vitest';
import {
  catchUp,
  catchUpRun,
  createKernel,
  defineCommand,
  defineSystem,
  handle,
  OK,
  runHeadless,
  type AnySystem,
  type Kernel,
} from '../src/kernel';

interface Meter {
  ticks: number;
  asks: number;
  /** Second ticks left to grant. */
  budget: number;
}
interface Latch {
  on: boolean;
  /** Tick count of the latch's own tick at which it holds; -1 for never. */
  at: number;
  ticks: number;
  held: number;
  left: number;
}

const fund = defineCommand<{ budget: number }>('meter/fund');
const meter = defineSystem<Meter>({
  id: 'meter',
  version: 1,
  initial: () => ({ ticks: 0, asks: 0, budget: 0 }),
  tick: (ctx) => {
    ctx.state.ticks += 1;
  },
  secondTick: (ctx) => {
    ctx.state.asks += 1;
    if (ctx.state.budget < 1) return false;
    ctx.state.budget -= 1;
    return true;
  },
  commands: [
    handle(fund, (ctx, { budget }) => {
      ctx.state.budget = budget;
      return OK;
    }),
  ],
});

/** Another system that ticks: a second tick is a whole tick, every system. */
const other = defineSystem<{ ticks: number }>({
  id: 'other',
  version: 1,
  initial: () => ({ ticks: 0 }),
  tick: (ctx) => {
    ctx.state.ticks += 1;
  },
});

const arm = defineCommand<{ at: number }>('latch/arm');
const latch = defineSystem<Latch>({
  id: 'latch',
  version: 1,
  initial: () => ({ on: false, at: -1, ticks: 0, held: 0, left: -1 }),
  tick: (ctx) => {
    ctx.state.ticks += 1;
    if (ctx.state.ticks === ctx.state.at) {
      ctx.state.on = true;
      ctx.holdChanged();
    }
  },
  commands: [
    handle(arm, (ctx, { at }) => {
      ctx.state.at = at;
      return OK;
    }),
  ],
  playHold: {
    holds: (ctx) => ctx.state.on,
    held: (ctx) => {
      ctx.state.held += 1;
    },
  },
  catchUpHold: {
    holds: (ctx) => ctx.state.on,
    held: (ctx, left) => {
      ctx.state.left = left;
    },
  },
});

function kernelOf(list: AnySystem[] = [meter, other]): Kernel {
  return createKernel({ systems: list, validateContent: false });
}
const sliceOf = <T>(k: Kernel, id: string) => k.snapshot().slices[id] as T;

describe('a second tick', () => {
  it('runs one more whole tick when the answer is true, and the tick number moves by two', () => {
    const k = kernelOf();
    k.tick();
    expect(k.tickCount).toBe(1);
    expect(k.dispatch(fund({ budget: 2 })).ok).toBe(true);
    k.tick();
    expect(k.tickCount).toBe(3);
    expect(sliceOf<Meter>(k, 'meter')).toEqual({ ticks: 3, asks: 2, budget: 1 });
    expect(sliceOf<{ ticks: number }>(k, 'other').ticks).toBe(3);
  });

  it('asks no second tick of the second tick: one ask per tick asked', () => {
    const k = kernelOf();
    expect(k.dispatch(fund({ budget: 100 })).ok).toBe(true);
    k.tick(5);
    expect(k.tickCount).toBe(10);
    expect(sliceOf<Meter>(k, 'meter')).toEqual({ ticks: 10, asks: 5, budget: 95 });
  });

  it('is not asked on a held tick', () => {
    const k = kernelOf([meter, latch]);
    expect(k.dispatch(fund({ budget: 10 })).ok).toBe(true);
    expect(k.dispatch(arm({ at: 1 })).ok).toBe(true);
    k.tick(); // the latch holds from the end of this tick; the second tick still runs
    expect(k.tickCount).toBe(2);
    k.tick(3);
    expect(k.tickCount).toBe(2);
    expect(sliceOf<Meter>(k, 'meter')).toEqual({ ticks: 2, asks: 1, budget: 9 });
    expect(sliceOf<Latch>(k, 'latch').held).toBe(3);
  });

  it('runs whatever the first tick left the play hold at, as the old second advance did', () => {
    const k = kernelOf([meter, latch]);
    expect(k.dispatch(fund({ budget: 10 })).ok).toBe(true);
    expect(k.dispatch(arm({ at: 3 })).ok).toBe(true);
    k.tick(); // ticks 1 and 2
    k.tick(); // tick 3 sets the hold; tick 4 runs all the same
    expect(sliceOf<Latch>(k, 'latch')).toMatchObject({ on: true, ticks: 4, held: 0 });
    k.tick();
    expect(sliceOf<Latch>(k, 'latch')).toMatchObject({ ticks: 4, held: 1 });
  });

  it('doubles in catch-up as in play', () => {
    const live = kernelOf();
    expect(live.dispatch(fund({ budget: 4 })).ok).toBe(true);
    const envelope = live.save(0);
    const after = catchUp({ systems: [meter, other], envelope, ticks: 10, now: 0 });
    expect(after.slices.meter.data).toEqual({ ticks: 14, asks: 10, budget: 0 });
    expect((after.kernel.data as { tick: number }).tick).toBe(14);
    runHeadless(live, { ticks: 10 });
    expect(sliceOf<Meter>(live, 'meter')).toEqual({ ticks: 14, asks: 10, budget: 0 });
  });

  it('is declared by one system at most', () => {
    const twin = defineSystem<Record<string, never>>({
      id: 'twin',
      version: 1,
      initial: () => ({}),
      secondTick: () => false,
    });
    expect(() => kernelOf([meter, twin])).toThrow(/more than one system declares secondTick/);
  });
});

describe('catchUpRun', () => {
  it('reports the ticks run, the holder, and what stood before its held ran', () => {
    const k = kernelOf([meter, latch]);
    expect(k.dispatch(arm({ at: 4 })).ok).toBe(true);
    const seen: string[] = [];
    const result = catchUpRun({
      systems: [meter, latch],
      envelope: k.save(0),
      ticks: 50,
      now: 0,
      atHold: (kernel, heldBy) => {
        seen.push(heldBy);
        return (kernel.snapshot().slices.latch as Latch).left;
      },
    });
    expect(result.ticks).toBe(4);
    expect(result.heldBy).toBe('latch');
    expect(seen).toEqual(['latch']);
    // Before `held`: the ticks left were not handed over yet.
    expect(result.atHold).toBe(-1);
    expect((result.envelope.slices.latch.data as unknown as Latch).left).toBe(46);
  });

  it('reports no holder and no probe when nothing held', () => {
    const k = kernelOf([meter, latch]);
    const result = catchUpRun({ systems: [meter, latch], envelope: k.save(0), ticks: 20, now: 0, atHold: () => 1 });
    expect(result).toMatchObject({ ticks: 20, heldBy: null, atHold: null });
  });
});
