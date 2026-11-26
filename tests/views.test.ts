/**
 * Kept views (kernel decision 38): `kernel.view()` hands out a system's last
 * view while nothing the view read has changed, and builds it again when
 * something has. `staleViews()` is the check, as `staleStats()` is for the
 * derived cache.
 *
 * The toy systems below each read one kind of input. The last cases run the
 * four speed states (John, seed 42, floors 1, 6 and 7 and the town) in live
 * play and check `staleViews()` between views.
 */
import { describe, expect, it } from 'vitest';
import { createKernel, defineCommand, defineSystem, handle, OK, type AnySystem, type Kernel } from '../src/kernel';
import { stopHunt } from '../src/systems/combat';
import { makeGame } from './helpers';
import { buildSpeedStates, liftFloorOneLimit, SPEED_STATES } from './speedStates';

const bump = defineCommand<{ by: number }>('a/bump');
const look = defineCommand<Record<string, never>>('a/look');
const setPower = defineCommand<{ value: number }>('s/set');
const touchOnly = defineCommand<Record<string, never>>('s/touch');

let builds: Record<string, number> = {};
const counted = <S, V>(id: string, view: (ctx: Parameters<NonNullable<AnySystem['view']>>[0] & { state: S }) => V) => (ctx: never) => {
  builds[id] = (builds[id] ?? 0) + 1;
  return view(ctx);
};

/** Its own slice. A command that reads the slice and writes nothing. */
const a = defineSystem<{ n: number }, { n: number }>({
  id: 'a',
  version: 1,
  initial: () => ({ n: 0 }),
  commands: [
    handle(bump, (ctx, { by }) => {
      ctx.state.n += by;
      return OK;
    }),
    handle(look, (ctx) => (ctx.state.n >= 0 ? OK : OK)),
  ],
  view: counted('a', (ctx) => ({ n: (ctx.state as { n: number }).n })),
});

/** Another system's slice. */
const b = defineSystem<Record<string, never>, { fromA: number }>({
  id: 'b',
  version: 1,
  initial: () => ({}),
  view: counted('b', (ctx) => ({ fromA: ctx.read(a).n })),
});

/** The tick. */
const t = defineSystem<Record<string, never>, { tick: number }>({
  id: 't',
  version: 1,
  initial: () => ({}),
  view: counted('t', (ctx) => ({ tick: ctx.tick })),
});

/** A player stat, and a stat of another entity. */
const s = defineSystem<{ power: number }, { power: number }>({
  id: 's',
  version: 1,
  initial: () => ({ power: 1 }),
  stats: { 's/power': { base: 0 } },
  modifiers: [{ id: 's/src', collect: ({ state }) => [{ stat: 's/power', kind: 'add', value: state.power }] }],
  commands: [
    handle(setPower, (ctx, { value }) => {
      ctx.state.power = value;
      ctx.touch('s/src');
      return OK;
    }),
    handle(touchOnly, (ctx) => {
      ctx.touch('s/src');
      return OK;
    }),
  ],
});

/** Reads the player's stat from another system. */
const p = defineSystem<Record<string, never>, { power: number }>({
  id: 'p',
  version: 1,
  initial: () => ({}),
  view: counted('p', (ctx) => ({ power: ctx.derived('s/power') })),
});

/** Reads the stat of another entity: built on every call. */
const e = defineSystem<Record<string, never>, { power: number }>({
  id: 'e',
  version: 1,
  initial: () => ({}),
  view: counted('e', (ctx) => ({ power: ctx.derived('s/power', 'monster-1') })),
});

/** Reads one stat of the player's table. */
const q = defineSystem<Record<string, never>, { has: boolean }>({
  id: 'q',
  version: 1,
  initial: () => ({}),
  view: counted('q', (ctx) => ({ has: ctx.stats().has('s/power') })),
});

function toyKernel(freezeViews = false): Kernel {
  builds = {};
  return createKernel({ systems: [a, b, t, s, p, e, q], seed: 1, freezeViews });
}

describe('kept views (kernel decision 38)', () => {
  it('hands out the same object while nothing the view read changed', () => {
    const k = toyKernel();
    const first = k.view().systems;
    const second = k.view().systems;
    expect(second.a).toBe(first.a);
    expect(second.b).toBe(first.b);
    expect(builds.a).toBe(1);
    expect(builds.b).toBe(1);
  });

  it('builds again after its own slice or a slice it reads changed', () => {
    const k = toyKernel();
    const first = k.view().systems;
    k.dispatch(bump({ by: 2 }));
    const second = k.view().systems;
    expect(second.a).not.toBe(first.a);
    expect(second.b).not.toBe(first.b);
    expect(second.b).toEqual({ fromA: 2 });
    // Untouched by the command: kept.
    expect(second.p).toBe(first.p);
  });

  it('keeps the view when a handler read the slice and wrote nothing', () => {
    const k = toyKernel();
    const first = k.view().systems;
    k.dispatch(look({}));
    expect(k.view().systems.a).toBe(first.a);
  });

  it('builds a view that read the tick on every tick, and keeps the others', () => {
    const k = toyKernel();
    const first = k.view().systems;
    k.tick();
    const second = k.view().systems;
    expect(second.t).not.toBe(first.t);
    expect(second.t).toEqual({ tick: 1 });
    expect(second.a).toBe(first.a);
  });

  it('builds again when a player stat it read changed, not when a touch left it equal', () => {
    const k = toyKernel();
    const first = k.view().systems;
    k.dispatch(touchOnly({}));
    const second = k.view().systems;
    expect(second.p).toBe(first.p);
    expect(second.q).toBe(first.q);
    k.dispatch(setPower({ value: 5 }));
    const third = k.view().systems;
    expect(third.p).not.toBe(second.p);
    expect(third.p).toEqual({ power: 5 });
    // `q` read only whether the table holds the stat: unchanged.
    expect(third.q).toBe(second.q);
  });

  it('builds a view that read another entity on every call', () => {
    const k = toyKernel();
    k.view();
    k.view();
    expect(builds.e).toBe(2);
  });

  it('forgets every kept view on a load and a reset', () => {
    const k = toyKernel();
    const first = k.view().systems;
    expect(k.load(k.save(0)).ok).toBe(true);
    const second = k.view().systems;
    expect(second.a).not.toBe(first.a);
    expect(second.a).toEqual(first.a);
    k.reset(2);
    expect(k.view().systems.a).not.toBe(second.a);
  });

  it('freezes a view once, when built, and hands out the frozen object', () => {
    const k = toyKernel(true);
    const first = k.view();
    expect(Object.isFrozen(first.systems.a)).toBe(true);
    expect(k.view().systems.a).toBe(first.systems.a);
  });

  it('a catch-up kernel keeps no view: its contexts do not mark slices, so it builds every view', () => {
    builds = {};
    const k = createKernel({ systems: [a, b], seed: 1, catchingUp: true });
    const first = k.view().systems;
    expect(k.view().systems.a).not.toBe(first.a);
    expect(builds.a).toBe(2);
    k.dispatch(bump({ by: 4 }));
    expect(k.view().systems.b).toEqual({ fromA: 4 });
    expect(k.staleViews()).toEqual([]);
  });

  it('finds a kept view that differs from a new build', () => {
    // A system that writes its slice outside its context breaks the rule the cache rests on.
    const sneaky = { n: 0 };
    const leak = defineSystem<{ n: number }, { n: number }>({
      id: 'leak',
      version: 1,
      initial: () => sneaky,
      view: (ctx) => ({ n: ctx.state.n }),
    });
    const k = createKernel({ systems: [leak], seed: 1 });
    k.view();
    expect(k.staleViews()).toEqual([]);
    sneaky.n = 3;
    expect(k.staleViews()).toEqual(['leak']);
  });
});

describe('kept views in the game', () => {
  it('a new game: no stale view across ticks and commands', () => {
    const k = makeGame({ seed: 7 });
    for (let i = 0; i < 300; i++) {
      k.tick();
      if (i % 3 === 0) {
        expect(k.staleViews(), `tick ${i}`).toEqual([]);
        k.view();
      }
    }
  });

  it('the four speed states in live play: no stale view', () => {
    const states = buildSpeedStates();
    const restore = liftFloorOneLimit();
    try {
      for (const name of SPEED_STATES) {
        const k = makeGame({ seed: 1 });
        expect(k.load(JSON.parse(states.json[name])).ok).toBe(true);
        k.view();
        for (let i = 0; i < 240; i++) {
          k.tick();
          if (i === 120) k.dispatch(stopHunt());
          if (i % 4 === 0) {
            expect(k.staleViews(), `${name}, tick ${i}`).toEqual([]);
            k.view();
          }
        }
      }
    } finally {
      restore();
    }
  }, 120_000);
});
