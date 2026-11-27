/**
 * Port of the old `tests/pause.test.ts`, with the paused cases of the old
 * `tests/pump.test.ts`: the pause and the steps (docs/KERNEL.md decision 40,
 * UI step port U4b).
 *
 * Call shape changes:
 * - The old `state.paused` was a flag the old `Game.tick` read. Here the
 *   pause is the page's (`src/ui/pace.ts`): a paused page runs no tick, so
 *   the old "freezes the whole world" cases are frames that owe nothing.
 * - The old `Game.step(n)` is `kernel.step(n)` (`src/ui/step.ts`
 *   `stepTicks`); the old `Game.stepToEvent()` is `stepToLine(kernel)`.
 * - The old `runOfflineProgress` against a paused world: a paused page asks
 *   no catch-up for any gap, and a reload is never paused.
 *
 * New here: the kernel's `step` with toy systems (no second tick; nothing
 * while a play hold holds, its `held` included), the save stamp while
 * paused, a step's bonus bank, Next on a folded line, and the keys.
 */
import { describe, expect, it } from 'vitest';
import {
  createKernel,
  defineCommand,
  defineSystem,
  handle,
  MS_PER_TICK,
  OK,
  TPS,
  type AnySystem,
  type Kernel,
} from '../src/kernel';
import { setSpending, type BonusState } from '../src/systems/bonus';
import { feedAdded, feedLine, feedRepeatLine, type LogState } from '../src/systems/log';
import { selectActivity } from '../src/systems/world';
import type { WorldState } from '../src/systems/world';
import { transportKey, type KeyPress } from '../src/ui/keys';
import { CATCH_UP_AFTER_MS, Pace } from '../src/ui/pace';
import { NEXT_MAX_TICKS, stepTicks, stepToLine } from '../src/ui/step';
import { emit, equip, makeGame, patch, slice } from './helpers';

// ---- toy systems for the kernel's step ----

interface Meter {
  ticks: number;
  asks: number;
  budget: number;
}
interface Latch {
  on: boolean;
  at: number;
  ticks: number;
  held: number;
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

const arm = defineCommand<{ at: number }>('latch/arm');
const latch = defineSystem<Latch>({
  id: 'latch',
  version: 1,
  initial: () => ({ on: false, at: -1, ticks: 0, held: 0 }),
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
  catchUpHold: { holds: (ctx) => ctx.state.on, held: () => {} },
});

function toys(list: AnySystem[] = [meter, latch]): Kernel {
  return createKernel({ systems: list, validateContent: false });
}
const toy = <T>(k: Kernel, id: string) => k.snapshot().slices[id] as T;

describe('kernel step (decision 40)', () => {
  it('runs the requested ticks, one tick of the systems each', () => {
    const k = toys();
    expect(k.step()).toBe(1);
    expect(k.step(TPS)).toBe(TPS);
    expect(k.tickCount).toBe(1 + TPS);
    expect(toy<Meter>(k, 'meter').ticks).toBe(1 + TPS);
  });

  it('asks no second tick: a step is the old `advance`, past the bonus', () => {
    const k = toys();
    expect(k.dispatch(fund({ budget: 50 })).ok).toBe(true);
    k.step(10);
    expect(k.tickCount).toBe(10);
    expect(toy<Meter>(k, 'meter')).toEqual({ ticks: 10, asks: 0, budget: 50 });
    // The same kernel ticked: the second tick runs.
    k.tick(10);
    expect(k.tickCount).toBe(30);
  });

  it('does nothing while a play hold holds: no tick, not the holder’s held either; the skip is logged', () => {
    const k = toys();
    expect(k.dispatch(arm({ at: 3 })).ok).toBe(true);
    // The hold starts at the end of the third tick: the step stops there.
    expect(k.step(10)).toBe(3);
    expect(k.tickCount).toBe(3);
    expect(k.step(5)).toBe(0);
    expect(toy<Latch>(k, 'latch')).toMatchObject({ on: true, ticks: 3, held: 0 });
    expect(k.skips().at(-1)).toMatchObject({ source: 'kernel', action: 'step', reason: 'play is held by "latch"' });
    // A tick while held runs the holder's held, as before.
    k.tick();
    expect(toy<Latch>(k, 'latch').held).toBe(1);
  });
});

// ---- the page's clock ----

describe('the pause in the page (Pace)', () => {
  it('a running page owes the frame’s ticks; a gap over 3 s is a catch-up', () => {
    const p = new Pace(0, 1_000_000);
    expect(p.frame(250, 1_000_250)).toEqual({ ticks: 2, catchUpMs: 0 });
    expect(p.frame(250 + CATCH_UP_AFTER_MS + 1, 1_003_251)).toEqual({ ticks: 0, catchUpMs: CATCH_UP_AFTER_MS + 1 });
  });

  it('freezes the whole world: a paused frame owes nothing, however long, and asks no catch-up', () => {
    const p = new Pace(0, 0);
    p.setPaused(true, 0, 0);
    expect(p.frame(16, 16)).toEqual({ ticks: 0, catchUpMs: 0 });
    // A hidden tab or a night: the gap is dropped, not caught up.
    expect(p.frame(8 * 3_600_000, 8 * 3_600_000)).toEqual({ ticks: 0, catchUpMs: 0 });
    expect(p.isPaused).toBe(true);
  });

  it('resumes where it left off: only what follows the resume counts', () => {
    const p = new Pace(0, 0);
    p.setPaused(true, 0, 0);
    p.frame(60_000, 60_000);
    p.setPaused(false, 120_000, 120_000);
    expect(p.frame(120_000 + MS_PER_TICK, 120_000 + MS_PER_TICK)).toEqual({ ticks: 1, catchUpMs: 0 });
  });

  it('keeps the part of a tick it held across a pause, as the old accumulator did', () => {
    const p = new Pace(0, 0);
    expect(p.frame(150, 150).ticks).toBe(1);
    p.setPaused(true, 150, 150);
    p.setPaused(false, 10_000, 10_000);
    expect(p.frame(10_050, 10_050).ticks).toBe(1);
  });

  it('a save while paused stamps the wall clock: paused time is not owed at the next boot', () => {
    const p = new Pace(0, 0);
    p.frame(16, 16);
    p.setPaused(true, 16, 16);
    // No frame runs in a hidden tab; the autosave and the hide still save.
    expect(p.stamp(3_600_000)).toBe(3_600_000);
    // Running, a hidden tab's save stamps the last frame: the gap is owed.
    const q = new Pace(0, 0);
    q.frame(16, 16);
    expect(q.stamp(3_600_000)).toBe(16);
  });

  it('is transient: a reload is never paused', () => {
    const p = new Pace(0, 0);
    p.setPaused(true, 0, 0);
    expect(new Pace(0, 0).isPaused).toBe(false);
  });
});

// ---- the steps over the game ----

/** A new character hunting at the Woods Edge of floor 4 (the old `huntingGame`). */
function hunting(seed: number): Kernel {
  const g = makeGame({ seed });
  equip(g, 1);
  patch(g, (slices) => {
    const w = slices.world as WorldState;
    w.spot = 'f4_woods_edge';
    w.discovered = ['ascent_foot', 'f4_treeline', 'f4_woods_edge'];
    w.safeSpots = { nearest: 'f4_treeline', unconditional: 'f4_treeline' };
  });
  expect(g.dispatch(selectActivity({ activity: 'hunt' })).ok).toBe(true);
  return g;
}

const feedOf = (g: Kernel) => slice<LogState>(g, 'log').combatFeed;
const bankOf = (g: Kernel) => slice<BonusState>(g, 'bonus').banked;
const inFight = (g: Kernel) => slice<{ fight: unknown }>(g, 'combat').fight !== null;

describe('stepping', () => {
  it('advances exactly the requested ticks', () => {
    const g = hunting(7);
    const start = g.tickCount;
    expect(stepTicks(g, 1)).toEqual({ ok: true, ticks: 1 });
    expect(g.tickCount).toBe(start + 1);
    expect(stepTicks(g, TPS)).toEqual({ ok: true, ticks: TPS });
    expect(g.tickCount).toBe(start + 1 + TPS);
  });

  it('a stepped tick does the same work a live tick would', () => {
    const live = hunting(11);
    const stepped = hunting(11);
    for (let i = 0; i < 400; i++) {
      live.tick();
      stepTicks(stepped, 1);
    }
    expect(stepped.snapshot()).toEqual(live.snapshot());
    expect(feedOf(stepped).length).toBeGreaterThan(0);
  });

  it('spends no bonus time and runs no second tick, where a live tick does', () => {
    const g = hunting(5);
    patch(g, (slices) => Object.assign(slices.bonus as BonusState, { banked: 100 }));
    expect(g.dispatch(setSpending({ on: true })).ok).toBe(true);
    const start = g.tickCount;
    stepTicks(g, 10);
    expect(g.tickCount).toBe(start + 10);
    expect(bankOf(g)).toBe(100);
    g.tick(10);
    expect(g.tickCount).toBe(start + 30);
    expect(bankOf(g)).toBe(90);
  });

  it('an idle step banks a tick, as the old advance did', () => {
    const g = makeGame({ seed: 3 });
    const banked = bankOf(g);
    stepTicks(g, 25);
    expect(bankOf(g)).toBe(banked + 25);
  });
});

describe('Next', () => {
  it('stops on the fight’s next line', () => {
    const g = hunting(7);
    for (let i = 0; i < 400 && !inFight(g); i++) stepTicks(g, 1);
    expect(inFight(g)).toBe(true);
    const feed = feedOf(g);
    const was = { length: feed.length, last: JSON.stringify(feed.at(-1)) };
    const took = stepToLine(g);
    expect(took.ok).toBe(true);
    expect(took.ticks).toBeGreaterThan(0);
    expect(took.ticks).toBeLessThan(NEXT_MAX_TICKS);
    const now = feedOf(g);
    expect(now.length !== was.length || JSON.stringify(now.at(-1)) !== was.last).toBe(true);
  });

  it('gives up on a lull instead of running away: ten seconds, and the world moves by them', () => {
    const g = makeGame({ seed: 5 });
    const start = g.tickCount;
    expect(stepToLine(g)).toEqual({ ok: true, ticks: NEXT_MAX_TICKS });
    expect(NEXT_MAX_TICKS).toBe(10 * TPS);
    expect(g.tickCount).toBe(start + NEXT_MAX_TICKS);
  });

  it('a repeat folded into the newest line is not a line: the log says feed-added for new lines only', () => {
    const g = makeGame({ seed: 5 });
    const heard: string[] = [];
    g.onEvent((e) => {
      if (e.type === feedAdded.type) heard.push(e.type);
    });
    emit(g, feedLine, { text: 'one' });
    const repeat = { group: 'concentrating', prefix: '🧘 You concentrate:', tally: [{ label: 'focus', qty: 1 }] };
    emit(g, feedRepeatLine, repeat);
    emit(g, feedRepeatLine, repeat);
    emit(g, feedRepeatLine, repeat);
    expect(heard).toHaveLength(2);
    expect(feedOf(g).map((e) => e.text)).toEqual(['one', '🧘 You concentrate: focus ×3']);
    // A full feed that drops its oldest line for a new one still gains a line.
    for (let i = 0; i < 60; i++) emit(g, feedLine, { text: `line ${i}` });
    expect(heard).toHaveLength(62);
  });
});

// ---- the keys ----

function press(over: Partial<KeyPress> & { target?: unknown } = {}): KeyPress {
  return {
    key: '',
    code: '',
    shiftKey: false,
    ctrlKey: false,
    altKey: false,
    metaKey: false,
    defaultPrevented: false,
    target: { tagName: 'BODY', getAttribute: () => null },
    ...over,
  };
}

describe('the keys (the old onKeydown)', () => {
  it('Space or P pauses, the right arrow steps a tick, with Shift a second, N runs to the next line', () => {
    expect(transportKey(press({ key: ' ', code: 'Space' }))).toBe('pause');
    expect(transportKey(press({ key: 'p', code: 'KeyP' }))).toBe('pause');
    expect(transportKey(press({ key: 'P', code: 'KeyP', shiftKey: true }))).toBe('pause');
    expect(transportKey(press({ key: 'ArrowRight', code: 'ArrowRight' }))).toBe('tick');
    expect(transportKey(press({ key: 'ArrowRight', code: 'ArrowRight', shiftKey: true }))).toBe('second');
    expect(transportKey(press({ key: 'n', code: 'KeyN' }))).toBe('next');
    expect(transportKey(press({ key: 'x', code: 'KeyX' }))).toBeNull();
  });

  it('typing wins: nothing while a text field, a select or an editable element has focus', () => {
    for (const tagName of ['INPUT', 'TEXTAREA', 'SELECT']) {
      expect(transportKey(press({ key: 'p', code: 'KeyP', target: { tagName } }))).toBeNull();
      expect(transportKey(press({ key: 'ArrowRight', code: 'ArrowRight', target: { tagName } }))).toBeNull();
    }
    expect(transportKey(press({ key: 'n', code: 'KeyN', target: { tagName: 'DIV', isContentEditable: true } }))).toBeNull();
  });

  it('Space and Enter stay with a focused button, link or control; P still pauses there', () => {
    const button = { tagName: 'BUTTON', getAttribute: () => null };
    const tip = { tagName: 'SPAN', getAttribute: (name: string) => (name === 'role' ? 'button' : null) };
    for (const target of [button, { tagName: 'A' }, tip]) {
      expect(transportKey(press({ key: ' ', code: 'Space', target }))).toBeNull();
      expect(transportKey(press({ key: 'p', code: 'KeyP', target }))).toBe('pause');
      expect(transportKey(press({ key: 'ArrowRight', code: 'ArrowRight', target }))).toBe('tick');
    }
  });

  it('leaves a key another handler used, and any key with Ctrl, Alt or meta', () => {
    expect(transportKey(press({ key: 'ArrowRight', code: 'ArrowRight', defaultPrevented: true }))).toBeNull();
    expect(transportKey(press({ key: 'p', code: 'KeyP', ctrlKey: true }))).toBeNull();
    expect(transportKey(press({ key: 'n', code: 'KeyN', altKey: true }))).toBeNull();
    expect(transportKey(press({ key: ' ', code: 'Space', metaKey: true }))).toBeNull();
  });
});
