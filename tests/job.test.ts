/**
 * Port of the old `tests/job.test.ts`.
 *
 * The old file tested two pieces of the UI: `currentJob` (`ui/lib/job.ts`, the
 * job strip of the header) and `RateMeter` (`ui/lib/rates.svelte.ts`, the rate
 * chip). UI port U2 ported both: `src/ui/job.ts` reads the published views of
 * `world`, `combat`, `resources` and `benches`; `src/ui/rates.svelte.ts` is the
 * meter as it was.
 *
 * What changed in the call shape:
 * - `currentJob(state)` is `currentJob` of the published views; a state set by
 *   hand is a slice patched and loaded (`patch`);
 * - "agrees with the stats it is given" compares the job of the kept view with
 *   the job of a fresh kernel loaded from the same save, and the time left
 *   with the old formula over the stat block;
 * - the performance of the old "the walk, a knockout, a performance, bench
 *   work" belongs to the music system (step 5, on hold): that half is a todo.
 *
 * The old cases stood at the training area of the hold (a drill and a dummy
 * to hunt). Here: `the_sand` (`train_dex_sand` and `hunt`).
 */
import { describe, expect, it } from 'vitest';
import { createKernel, type Kernel } from '../src/kernel';
import { systems } from '../src/systems';
import { statBlockOf } from '../src/systems/stats';
import world, { activityCost, activityFillRate, currentActivity, selectActivity, SPOTS, type WorldView } from '../src/systems/world';
import { currentJob, type Job, type JobKind, type JobViews } from '../src/ui/job';
import { RATE_MIN_SPAN_TICKS, RATE_WINDOW_TICKS, RateMeter } from '../src/ui/rates.svelte';
import { patch, reads } from './helpers';
import { gameAt, patchWorld, sent, worldOf } from './worldHelpers';

const TPS = 10;
const DRILL = 'train_dex_sand';
const HUNT = 'hunt';

/** A game standing at the Sand (a drill and a hunt). */
const atTraining = (seed = 1): Kernel => gameAt(seed, 'the_sand');

const viewOf = (k: Kernel): WorldView => k.view().systems[world.id] as WorldView;

function jobOf(k: Kernel): Job {
  const s = k.view().systems;
  return currentJob({ world: s.world, combat: s.combat, resources: s.resources, benches: s.benches } as JobViews);
}

function expectBar(job: Job): void {
  if (job.pct !== null) {
    expect(job.pct, job.kind).toBeGreaterThanOrEqual(0);
    expect(job.pct, job.kind).toBeLessThanOrEqual(1);
    expect(Number.isFinite(job.pct), job.kind).toBe(true);
  }
  if (job.ticksLeft !== null) expect(job.ticksLeft, job.kind).toBeGreaterThanOrEqual(0);
  expect(job.name.length, job.kind).toBeGreaterThan(0);
  expect(job.tip.length, job.kind).toBeGreaterThan(0);
}

const maxHp = (k: Kernel): number => statBlockOf(reads(k)).maxHp;

function untilFight(k: Kernel): void {
  for (let i = 0; i < 5_000 && !(k.view().systems.combat as { inFight: boolean }).inFight; i++) k.tick();
  expect((k.view().systems.combat as { inFight: boolean }).inFight).toBe(true);
}

describe('currentJob', () => {
  it('reads idle with no bar when nothing runs', () => {
    const job = jobOf(atTraining());
    expect(job.kind).toBe('idle');
    expect(job.pct).toBeNull();
    expect(job.detail).toBeNull();
    expectBar(job);
  });

  it('shows an activity cycle: the share done and the time left', () => {
    const k = atTraining();
    expect(sent(k, selectActivity({ activity: DRILL }))).toBe(true);
    const start = jobOf(k);
    expect(start.kind).toBe('activity');
    expect(start.name).toBe(SPOTS.the_sand.activities.find((a) => a.id === DRILL)!.name);
    expect(start.pct).toBe(0);
    expect(start.ticksLeft).toBeGreaterThan(0);
    let highest = 0;
    for (let i = 0; i < 20; i++) {
      k.tick();
      const job = jobOf(k);
      expectBar(job);
      expect(job.kind).toBe('activity');
      highest = Math.max(highest, job.pct!);
    }
    expect(highest).toBeGreaterThan(0);
  });

  it('agrees with the stats it is given', () => {
    const k = atTraining();
    sent(k, selectActivity({ activity: DRILL }));
    k.tick();
    const fresh = createKernel({ systems, seed: 1, validateContent: false });
    expect(fresh.load(k.save(0)).ok).toBe(true);
    expect(jobOf(fresh)).toEqual(jobOf(k));
    // The time left, as the old strip computed it from the stat block.
    const act = currentActivity(worldOf(k))!;
    const stats = statBlockOf(reads(k));
    const left = (activityCost(act, stats) - worldOf(k).activityProgress) / activityFillRate(reads(k), act, stats);
    expect(jobOf(k).ticksLeft).toBeCloseTo(left, 9);
  });

  it('shows a hunt with no cycle bar between fights, then the front foe’s HP in a fight', () => {
    const k = atTraining();
    sent(k, selectActivity({ activity: HUNT }));
    const between = jobOf(k);
    expect(between.kind).toBe('activity');
    expect(between.pct).toBeNull();
    expectBar(between);

    untilFight(k);
    const fight = jobOf(k);
    expect(fight.kind).toBe('combat');
    expect(fight.name).toBe(SPOTS.the_sand.activities.find((a) => a.id === HUNT)!.name);
    expect(fight.pct).toBe(1);
    expectBar(fight);

    // Half the front foe's HP gone: the bar reads half.
    const full = (k.view().systems.combat as { enemies: ({ maxHp: number } | null)[] }).enemies[0]!.maxHp;
    patch(k, (s) => (s.combat.fight.enemies[0].hp = full / 2));
    expect(jobOf(k).pct).toBeCloseTo(0.5, 5);
    patch(k, (s) => (s.combat.fight.enemies[0].hp = 0));
    expect(jobOf(k).pct).toBe(0);
    // Overkill never reads below the bar.
    patch(k, (s) => (s.combat.fight.enemies[0].hp = -50));
    expect(jobOf(k).pct).toBe(0);
  });

  it('shows a combat bar of null when no foe is up front', () => {
    const k = atTraining();
    sent(k, selectActivity({ activity: HUNT }));
    untilFight(k);
    patch(k, (s) => (s.combat.fight.enemies[0] = null));
    const job = jobOf(k);
    expect(job.kind).toBe('combat');
    expect(job.pct).toBeNull();
    expectBar(job);
  });

  it('shows the walk, a knockout, a performance, bench work and rest-before-a-fight: the walk and bench work', () => {
    const cases: { kind: JobKind; set: (k: Kernel) => void; bar: number }[] = [
      {
        kind: 'travel',
        set: (k) =>
          patchWorld(k, (w) => {
            w.travel = { from: 'the_sand', to: 'ironyard_gate', ticksLeft: 25, total: 100 };
          }),
        bar: 0.75,
      },
      {
        kind: 'benchWork',
        set: (k) =>
          patch(k, (s) => {
            s.benches.job = { discipline: 'mutagens', spot: 'the_sand', placement: {}, remaining: null, ticksLeft: 10, ticksPer: 40, batch: 1, done: 0 };
          }),
        bar: 0.75,
      },
    ];
    for (const c of cases) {
      const k = atTraining();
      c.set(k);
      const job = jobOf(k);
      expect(job.kind).toBe(c.kind);
      expect(job.pct).toBeCloseTo(c.bar, 5);
      expect(job.ticksLeft).not.toBeNull();
      expectBar(job);
    }
  });

  it('shows the walk, a knockout, a performance, bench work and rest-before-a-fight: the knockout and the rest before a fight', () => {
    const down = atTraining();
    const max = maxHp(down);
    patch(down, (s) => {
      s.world.recovering = true;
      s.resources.values.hp = max * 0.25;
    });
    const knocked = jobOf(down);
    expect(knocked.kind).toBe('recovering');
    expect(knocked.pct).toBeCloseTo(0.25, 2);
    expectBar(knocked);

    const tired = atTraining();
    sent(tired, selectActivity({ activity: HUNT }));
    patch(tired, (s) => {
      s.combat.huntRest = { at: 0.8, toFull: true, active: true };
      s.resources.values.hp = maxHp(tired) * 0.5;
    });
    const resting = jobOf(tired);
    expect(resting.kind).toBe('resting');
    expect(resting.pct).toBeCloseTo(0.5, 2);
    expect(resting.name).toBe('Resting before the next fight');
    expectBar(resting);
  });
  it.todo('shows the walk, a knockout, a performance, bench work and rest-before-a-fight: a performance (step 5: music)');

  // 30 s limit since the alchemy port: 2.3 s alone, over 5 s under the full parallel run.
  it('keeps pct inside 0..1 or null across a long mixed run', { timeout: 30000 }, () => {
    const k = atTraining(5);
    patch(k, (slices) => {
      slices.levels.level = 30;
    });
    const picks = [DRILL, HUNT, null, HUNT, DRILL];
    for (const pick of picks) {
      k.dispatch(selectActivity({ activity: pick }));
      for (let i = 0; i < 400; i++) {
        k.tick();
        expectBar(jobOf(k));
        const view = viewOf(k);
        if (view.travel) expect(view.travel.progress).toBeLessThanOrEqual(1);
      }
    }
    expect(k.staleStats()).toEqual([]);
    expect(k.staleViews()).toEqual([]);
  });

  it('puts the walk before a knockout, a knockout before everything it interrupts', () => {
    const k = atTraining();
    sent(k, selectActivity({ activity: DRILL }));
    patchWorld(k, (w) => {
      w.recovering = true;
    });
    expect(jobOf(k).kind).toBe('recovering');
    patchWorld(k, (w) => {
      w.travel = { from: 'the_sand', to: 'ironyard_gate', ticksLeft: 5, total: 10 };
    });
    expect(jobOf(k).kind).toBe('travel');
  });
});

describe('the rate chip', () => {
  /** Feed the meter one sample a second for `seconds`, earning 10 gold and 1 kill per second. */
  function feed(m: RateMeter, from: number, seconds: number, prestige = 0): { tick: number; gold: number; kills: number } {
    let tick = from;
    let gold = (from / TPS) * 10;
    let kills = from / TPS;
    for (let i = 0; i < seconds; i++) {
      tick += TPS;
      gold += 10;
      kills += 1;
      m.sample(tick, gold, kills, prestige, false);
    }
    return { tick, gold, kills };
  }

  it('reads blank until the window spans enough game time', () => {
    const m = new RateMeter();
    feed(m, 0, 20);
    expect(m.gold).toBeNull();
    expect(m.kills).toBeNull();
    feed(m, 200, RATE_MIN_SPAN_TICKS / TPS);
    expect(m.gold).not.toBeNull();
  });

  it('reports per-minute figures over the last 600 ticks', () => {
    const m = new RateMeter();
    feed(m, 0, 120);
    // 10 gold and 1 kill per second: 600 gold and 60 kills per minute.
    expect(m.gold).toBeCloseTo(600, 5);
    expect(m.kills).toBeCloseTo(60, 5);
  });

  it('forgets what is older than the window', () => {
    const m = new RateMeter();
    const end = feed(m, 0, 120);
    // Earnings double from here on: after a full window the old rate is gone.
    let { tick, gold, kills } = end;
    for (let i = 0; i < RATE_WINDOW_TICKS / TPS + 5; i++) {
      tick += TPS;
      gold += 20;
      kills += 2;
      m.sample(tick, gold, kills, 0, false);
    }
    expect(m.gold).toBeCloseTo(1200, 0);
    expect(m.kills).toBeCloseTo(120, 0);
  });

  it('stays at its figure while paused, and stepping while paused keeps it', () => {
    const m = new RateMeter();
    const end = feed(m, 0, 120);
    const before = { gold: m.gold, kills: m.kills };
    expect(before.gold).not.toBeNull();

    // The player pauses and steps 25 ticks, 1 s at a time, with counters moving.
    let { tick, gold, kills } = end;
    for (let i = 0; i < 25; i++) {
      tick += TPS;
      gold += 500;
      kills += 9;
      m.sample(tick, gold, kills, 0, true);
    }
    expect({ gold: m.gold, kills: m.kills }).toEqual(before);

    // Resuming picks the window up where it stood; nothing was cleared.
    m.sample(tick + TPS, gold + 10, kills + 1, 0, false);
    expect(m.gold).not.toBeNull();
  });

  it('clears on a jump of more than 600 ticks', () => {
    const m = new RateMeter();
    const end = feed(m, 0, 120);
    expect(m.gold).not.toBeNull();
    // 5,000 ticks at once (an offline catch-up): the old window says nothing about now.
    m.sample(end.tick + 5_000, end.gold + 9_999, end.kills + 999, 0, false);
    expect(m.gold).toBeNull();
    expect(m.kills).toBeNull();
    // The sample that cleared it starts the new window.
    feed(m, end.tick + 5_000, 60);
    expect(m.gold).not.toBeNull();
  });

  it('keeps its figure across a jump of exactly 600 ticks', () => {
    const m = new RateMeter();
    const end = feed(m, 0, 120);
    m.sample(end.tick + RATE_WINDOW_TICKS, end.gold + 100, end.kills + 10, 0, false);
    expect(m.gold).not.toBeNull();
  });

  it('clears when the prestige count changes', () => {
    const m = new RateMeter();
    const end = feed(m, 0, 120);
    expect(m.gold).not.toBeNull();
    m.sample(end.tick + TPS, end.gold + 10, end.kills + 1, 1, false);
    expect(m.gold).toBeNull();
    expect(m.kills).toBeNull();
  });

  it('clears on a sample lower than the one before it, and never reads negative', () => {
    for (const lower of [
      (e: { gold: number; kills: number }) => [e.gold - 1, e.kills],
      (e: { gold: number; kills: number }) => [e.gold, e.kills - 1],
      () => [0, 0],
    ]) {
      const m = new RateMeter();
      const end = feed(m, 0, 120);
      const [gold, kills] = lower(end);
      m.sample(end.tick + TPS, gold, kills, 0, false);
      expect(m.gold).toBeNull();
      expect(m.kills).toBeNull();
    }
    // Climbing again from the lower sample reads from that sample on.
    const m = new RateMeter();
    const end = feed(m, 0, 120);
    m.sample(end.tick + TPS, 0, 0, 0, false);
    let tick = end.tick + TPS;
    let gold = 0;
    let kills = 0;
    for (let i = 0; i < 40; i++) {
      tick += TPS;
      gold += 10;
      kills += 1;
      m.sample(tick, gold, kills, 0, false);
    }
    expect(m.gold).toBeCloseTo(600, 5);
    expect(m.gold!).toBeGreaterThanOrEqual(0);
  });

  it('ignores samples closer than a second apart', () => {
    const m = new RateMeter();
    const end = feed(m, 0, 120);
    const before = m.gold;
    m.sample(end.tick + 1, end.gold + 5000, end.kills + 500, 0, false);
    expect(m.gold).toBe(before);
  });

  it('clear() empties the window', () => {
    const m = new RateMeter();
    feed(m, 0, 120);
    m.clear();
    expect(m.gold).toBeNull();
    expect(m.kills).toBeNull();
  });
});
