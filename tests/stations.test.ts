/**
 * The Stations row's list and line (`src/systems/stations`, UI port U2). Port
 * of the real-world cases of the old `tests/stations.test.ts`: the list, the
 * causes the real data has an example of, the knockout return's target, and
 * the line the row prints.
 *
 * What changed in the call shape:
 * - `stations(state, speed)` is the stations view's `list`; the route time is
 *   the world view's chart (`chart.spots[spot].route.ticks`), which the row
 *   reads beside the list;
 * - a state set by hand is a slice patched and loaded (`patch`);
 * - `stationBlock` and `returnLine` take a read context (`reads`).
 *
 * Not ported: the pocket world (a forced spot, a forced last road, no route,
 * an activity that cannot start), whose causes are the knockout return's own
 * `returnBlock` cases in `tests/knockoutReturn.test.ts`; "Stay here", tested
 * there as `knockout/stay-here`; the Wayfinding boon text (prestige).
 */
import { describe, expect, it } from 'vitest';
import { createKernel, TPS, type Kernel } from '../src/kernel';
import { systems } from '../src/systems';
import { festivalFloorOf } from '../src/systems/festival';
import { stayHere, type PendingReturn } from '../src/systems/knockout';
import ladder, { FLOORS, type LadderView } from '../src/systems/ladder';
import clock from '../src/systems/clock';
import stations, {
  nightAt,
  returnLine,
  STATION_MAX,
  stationBlock,
  stationRow,
  stationsOf,
  unlockedFloors,
  type RowReads,
  type StationsView,
  type StationView,
} from '../src/systems/stations';
import weather, { type WeatherView } from '../src/systems/weather';
import { skipTutorial } from '../src/systems/tutorial';
import world, { goAndDoCommand, selectActivity, spotActivities, SPOTS, type WorldView } from '../src/systems/world';
import { runJohn } from './john';
import { patch, reads } from './helpers';
import { makeGame } from './helpers';
import { patchWorld, sent, worldOf } from './worldHelpers';

/** A character past the tutorial with floors 1 to 6 cleared and floor 4 known, standing at the Granary Gate. The old `midgame`. */
function midgame(seed: number): Kernel {
  const k = makeGame({ seed });
  expect(sent(k, skipTutorial())).toBe(true);
  patch(k, (s) => {
    for (const id of ['ascent_f1', 'ascent_f2', 'ascent_f3', 'ascent_f4', 'ascent_f5', 'ascent_f6']) {
      for (const c of FLOORS[id].clear ?? []) if (c.type === 'stat') s.counters.counts[c.key] = Math.max(s.counters.counts[c.key] ?? 0, c.value);
    }
    for (const id of ['f4_treeline', 'f4_woods_edge', 'f4_deep_woods']) if (!s.world.discovered.includes(id)) s.world.discovered.push(id);
    s.world.spot = 'granary_gate';
  });
  return k;
}

/** Choose `activity` at `spot` through the player's command, as if standing there. */
function work(k: Kernel, spot: string, activity: string): void {
  patchWorld(k, (w) => {
    w.spot = spot;
    if (!w.discovered.includes(spot)) w.discovered.push(spot);
  });
  expect(sent(k, selectActivity({ activity })), `${activity} at ${spot}`).toBe(true);
  expect(worldOf(k).activity).toBe(activity);
}

/** Leave the work and stand at `spot` with nothing running. */
function standAt(k: Kernel, spot: string): void {
  patchWorld(k, (w) => {
    w.activity = null;
    w.spot = spot;
  });
}

const viewOf = (k: Kernel): StationsView => k.view().systems[stations.id] as StationsView;

/** What the reader brings: the chart, the unlocked floors, the night flag, the skies. */
function readsOf(k: Kernel): RowReads {
  const s = k.view().systems;
  return {
    chart: (s[world.id] as WorldView).chart,
    unlocked: unlockedFloors(s[ladder.id] as LadderView),
    night: nightAt((s[clock.id] as { totalTicks: number }).totalTicks),
    skies: (s[weather.id] as WeatherView).skies,
  };
}

/** The row as the reader builds it: the view's candidates through the chart, the night flag and the skies. */
function rowOf(k: Kernel): StationView[] {
  const s = k.view().systems;
  return stationRow(s[stations.id] as StationsView, readsOf(k));
}
const spotsOf = (k: Kernel): string[] => rowOf(k).map((s) => s.spot);

function walkUntilStill(k: Kernel, max = 5000): number {
  let n = 0;
  for (; n < max && (worldOf(k).travel || worldOf(k).travelPlan.length > 0); n++) k.tick();
  return n;
}

describe('the list', () => {
  it('is the worked spots, newest first, and "Back" is the newest', () => {
    const k = midgame(1);
    work(k, 'the_sand', 'train_dex_sand');
    work(k, 'the_forges', 'train_str_forges');
    work(k, 'f4_woods_edge', 'hunt');
    standAt(k, 'granary_gate');
    const list = rowOf(k);
    expect(list.map((s) => s.spot)).toEqual(['f4_woods_edge', 'the_forges', 'the_sand']);
    expect(list[0]).toMatchObject({ spot: 'f4_woods_edge', activity: 'hunt', place: 'The Woods Edge' });
    expect(list[0].what).toContain('Hunt the Edge');
  });

  it('lists at most 5 and keeps the 5 newest', () => {
    const k = midgame(2);
    const picks: [string, string][] = [
      ['the_sand', 'train_dex_sand'],
      ['the_forges', 'train_str_forges'],
      ['the_weighbridge', 'job_hauling'],
      ['granary_kitchens', 'job_pans'],
      ['the_alembics', 'job_retorts'],
      ['the_rolls', 'job_copying'],
      ['f4_woods_edge', 'hunt'],
    ];
    for (const [spot, act] of picks) work(k, spot, act);
    standAt(k, 'granary_gate');
    expect(Object.keys(worldOf(k).resumeActivity).length).toBeGreaterThanOrEqual(7);
    expect(spotsOf(k)).toEqual(['f4_woods_edge', 'the_rolls', 'the_alembics', 'granary_kitchens', 'the_weighbridge']);
    expect(spotsOf(k)).toHaveLength(STATION_MAX);
    expect(stationsOf(reads(k), 2)).toHaveLength(2);
  });

  it('never lists the spot the character stands at', () => {
    const k = midgame(3);
    work(k, 'the_sand', 'train_dex_sand');
    work(k, 'the_forges', 'train_str_forges');
    expect(spotsOf(k)).toEqual(['the_sand']); // standing at the forges, working
    standAt(k, 'the_sand');
    expect(spotsOf(k)).toEqual(['the_forges']);
  });

  it('forgets a spot the player stopped by hand', () => {
    const k = midgame(5);
    work(k, 'the_sand', 'train_dex_sand');
    work(k, 'the_forges', 'train_str_forges');
    sent(k, selectActivity({ activity: null }));
    standAt(k, 'granary_gate');
    expect(spotsOf(k)).toEqual(['the_sand']);
  });

  it('keeps its order through a save', () => {
    const k = midgame(6);
    work(k, 'the_sand', 'train_dex_sand');
    work(k, 'the_forges', 'train_str_forges');
    work(k, 'the_sand', 'spar_sand');
    standAt(k, 'granary_gate');
    const loaded = createKernel({ systems, seed: 1, validateContent: false });
    expect(loaded.load(JSON.parse(JSON.stringify(k.save(0)))).ok).toBe(true);
    expect(Object.keys(worldOf(loaded).resumeActivity)).toEqual(Object.keys(worldOf(k).resumeActivity));
    expect(spotsOf(loaded)).toEqual(['the_sand', 'the_forges']);
  });

  it('can rely on key order: no spot id is an integer index', () => {
    // Object.keys lists integer-like keys first, ascending, whatever their insertion order.
    expect(Object.keys(SPOTS).filter((id) => /^(0|[1-9]\d*)$/.test(id))).toEqual([]);
  });

  it('gives the route time the walk takes, rides included, and one click starts the work on arrival', () => {
    const k = midgame(7);
    work(k, 'f4_woods_edge', 'hunt');
    standAt(k, 'granary_gate');
    const [back] = rowOf(k);
    expect(back.spot).toBe('f4_woods_edge');
    const ticks = (k.view().systems[world.id] as WorldView).chart.spots[back.spot].route!.ticks;
    // The Granary Gate to the Foot 1.2 s, the ride to floor 4 18 s, the landing to the Woods Edge 2 s.
    expect(ticks).toBe(212);

    expect(sent(k, goAndDoCommand({ spot: back.spot, activity: back.activity }))).toBe(true);
    expect(viewOf(k).walking).toBe(true);
    expect(rowOf(k)).toEqual([]);
    const took = walkUntilStill(k);
    expect(worldOf(k).spot).toBe('f4_woods_edge');
    expect(worldOf(k).activity).toBe('hunt');
    expect(Math.abs(took - ticks)).toBeLessThanOrEqual(2);
  });

  it('never names a place the character has not found', () => {
    const k = midgame(9);
    work(k, 'f4_woods_edge', 'hunt');
    standAt(k, 'granary_gate');
    expect(spotsOf(k)).toContain('f4_woods_edge');
    patchWorld(k, (w) => (w.discovered = w.discovered.filter((id) => id !== 'f4_woods_edge')));
    expect(stationBlock(reads(k), { spot: 'f4_woods_edge', activity: 'hunt' })).toBe('undiscovered');
    expect(spotsOf(k)).not.toContain('f4_woods_edge');
    expect(JSON.stringify(viewOf(k))).not.toContain('Woods Edge');
  });
});

describe('never offered, in the real world', () => {
  /** A resume entry at `spot`, the character standing at the Granary Gate. */
  function withEntry(k: Kernel, spot: string, activity?: string): void {
    patchWorld(k, (w) => {
      if (!w.discovered.includes(spot)) w.discovered.push(spot);
      w.resumeActivity[spot] = activity ?? spotActivities(SPOTS[spot])[0].id;
      w.activity = null;
      w.spot = 'granary_gate';
    });
  }

  it('the stronghold wall', () => {
    const k = midgame(10);
    withEntry(k, 'f11_wall', 'hunt');
    expect(stationBlock(reads(k), { spot: 'f11_wall', activity: 'hunt' })).toBe('wall');
    expect(spotsOf(k)).not.toContain('f11_wall');
  });

  it('a festival floor', () => {
    const k = midgame(11);
    const spot = Object.values(SPOTS).find((s) => festivalFloorOf(s.id) && !s.forced && spotActivities(s).length)!;
    withEntry(k, spot.id);
    expect(stationBlock(reads(k), { spot: spot.id, activity: worldOf(k).resumeActivity[spot.id] })).toBe('festival');
    expect(spotsOf(k)).not.toContain(spot.id);
  });

  it('a floor that is not unlocked', () => {
    const k = makeGame({ seed: 12 });
    sent(k, skipTutorial()); // no floor cleared
    const spot = Object.values(SPOTS).find(
      (s) => s.areaId === FLOORS.ascent_f5.areaId && !s.forced && spotActivities(s).some((a) => a.kind === 'hunt'),
    )!;
    withEntry(k, spot.id, 'hunt');
    expect(stationBlock(reads(k), { spot: spot.id, activity: 'hunt' })).toBe('locked');
    expect(spotsOf(k)).not.toContain(spot.id);
  });

  it('a hunt whose fight budget is spent: offered at 5 of 6 fights, refused at 6', () => {
    const k = midgame(14);
    patchWorld(k, (w) => {
      for (const id of ['f1_landing', 'f1_storerooms']) if (!w.discovered.includes(id)) w.discovered.push(id);
    });
    work(k, 'f1_storerooms', 'hunt');
    expect(SPOTS.f1_storerooms.fightLimit).toBe(6);
    standAt(k, 'granary_gate');
    const goal = { spot: 'f1_storerooms', activity: 'hunt' };

    patch(k, (s) => (s.counters.counts['fights:f1_storerooms'] = 5));
    expect(stationBlock(reads(k), goal)).toBeNull();
    expect(spotsOf(k)).toContain('f1_storerooms');

    patch(k, (s) => (s.counters.counts['fights:f1_storerooms'] = 6));
    expect(stationBlock(reads(k), goal)).toBe('spent');
    expect(spotsOf(k)).not.toContain('f1_storerooms');
  });

  it('a hunt with no encounter eligible now', () => {
    const k = midgame(15);
    patchWorld(k, (w) => {
      for (const id of ['f1_landing', 'f1_storerooms']) if (!w.discovered.includes(id)) w.discovered.push(id);
    });
    work(k, 'f1_storerooms', 'hunt');
    standAt(k, 'granary_gate');
    const spot = SPOTS.f1_storerooms as { encounters?: unknown[] };
    const lines = spot.encounters;
    try {
      // Every line gated behind a counter that is not there.
      spot.encounters = (lines ?? []).map((e) => ({ ...(e as object), requires: [{ type: 'stat', key: 'never:station', value: 1 }] }));
      expect(stationBlock(reads(k), { spot: 'f1_storerooms', activity: 'hunt' })).toBe('empty');
      expect(stationsOf(reads(k)).map((s) => s.spot)).not.toContain('f1_storerooms');
    } finally {
      spot.encounters = lines;
    }
    expect(stationsOf(reads(k)).map((s) => s.spot)).toContain('f1_storerooms');
  });

  it('an undiscovered spot', () => {
    const k = midgame(13);
    patchWorld(k, (w) => {
      w.resumeActivity.the_sand = 'train_dex_sand';
      w.discovered = w.discovered.filter((id) => id !== 'the_sand');
    });
    standAt(k, 'granary_gate');
    expect(stationBlock(reads(k), { spot: 'the_sand', activity: 'train_dex_sand' })).toBe('undiscovered');
    expect(spotsOf(k)).not.toContain('the_sand');
  });
});

describe('with a knockout return in flight', () => {
  const base = (over: Partial<PendingReturn>): PendingReturn => ({
    target: { spot: 'f4_woods_edge', activity: 'hunt' },
    phase: 'return',
    wins: 0,
    probes: 0,
    ...over,
  });

  function withReturn(seed: number): Kernel {
    const k = midgame(seed);
    work(k, 'the_sand', 'train_dex_sand');
    work(k, 'the_forges', 'train_str_forges');
    work(k, 'f4_woods_edge', 'hunt');
    standAt(k, 'f4_treeline');
    patch(k, (s) => (s.knockout.pendingReturn = base({})));
    return k;
  }

  it("does not offer the return's target, and keeps the other stations", () => {
    const k = withReturn(30);
    expect(worldOf(k).resumeActivity.f4_woods_edge).toBe('hunt'); // still a worked spot
    expect(spotsOf(k)).toEqual(['the_forges', 'the_sand']);
  });

  it('offers the target again once the return is gone', () => {
    const k = withReturn(31);
    expect(sent(k, stayHere())).toBe(true);
    expect(viewOf(k).returning).toBeNull();
    expect(spotsOf(k)[0]).toBe('f4_woods_edge');
  });

  it('offers only the target of a fallback or a hold the return still owns', () => {
    const k = withReturn(32);
    const now = (k.snapshot().slices.clock as { totalTicks: number }).totalTicks;
    patch(k, (s) => (s.knockout.pendingReturn = base({ phase: 'hold', until: now + 600 })));
    expect(spotsOf(k)).not.toContain('f4_woods_edge');
    patch(k, (s) => (s.knockout.pendingReturn = base({ target: null, phase: 'fallback', fallback: { spot: 'the_sand', activity: 'train_dex_sand' } })));
    expect(spotsOf(k)).toContain('f4_woods_edge'); // no target to own
  });

  it('labels the button "Stay here" standing and "Stop at" the end of the leg walking', () => {
    const k = withReturn(33);
    expect(viewOf(k).stayLabel).toBe('Stay here');
    patchWorld(k, (w) => (w.travel = { from: 'f4_treeline', to: 'f4_woods_edge', ticksLeft: 5, total: 10 }));
    expect(viewOf(k).stayLabel).toBe('Stop at The Woods Edge');
    expect(viewOf(k).walking).toBe(true);
  });
});

describe('the line the row prints', () => {
  const base = (over: Partial<PendingReturn>): PendingReturn => ({
    target: { spot: 'f4_woods_edge', activity: 'hunt' },
    phase: 'return',
    wins: 0,
    probes: 0,
    ...over,
  });
  const lineWith = (k: Kernel, p: PendingReturn | null, world?: (w: Record<string, any>) => void): string | null => {
    patch(k, (s) => {
      s.knockout.pendingReturn = p;
      world?.(s.world);
    });
    return returnLine(reads(k));
  };
  const now = (k: Kernel): number => (k.snapshot().slices.clock as { totalTicks: number }).totalTicks;

  it('is null with no return', () => {
    expect(returnLine(reads(midgame(40)))).toBeNull();
  });

  it('says what the return does next, with the wait or the wins left', () => {
    const k = midgame(41);
    const t = now(k);
    expect(lineWith(k, base({}), (w) => (w.recovering = true))).toBe('Returning to The Woods Edge after recovery');
    expect(lineWith(k, base({}), (w) => (w.recovering = false))).toBe('Returning to The Woods Edge');
    expect(lineWith(k, base({ phase: 'hold', until: t + 10 * 60 * TPS, probes: 0 }))).toBe('Retrying The Woods Edge in 10 min');
    expect(lineWith(k, base({ phase: 'hold', until: t + 80 * 60 * TPS, probes: 3 }))).toBe('Retrying The Woods Edge in 1 h 20 min');
    const fallback = { spot: 'the_sand', activity: 'train_dex_sand' };
    expect(lineWith(k, base({ phase: 'fallback', fallback, wins: 0, until: t + 2 * 3600 * TPS }))).toBe(
      'Hunting The Sand for 200 wins or 2 h, then The Woods Edge',
    );
    expect(lineWith(k, base({ phase: 'fallback', fallback, wins: 13, until: t + 90 * 60 * TPS }))).toBe(
      'Hunting The Sand for 187 wins or 1 h 30 min, then The Woods Edge',
    );
    expect(lineWith(k, base({ target: null, phase: 'fallback', fallback, wins: 0, until: t + 3600 * TPS }))).toBe('Hunting The Sand for 200 wins or 1 h');
  });

  it('at a hunt target, says the return ends at the first win instead of "Returning to" the place it stands at', () => {
    const k = midgame(43);
    expect(lineWith(k, base({}), (w) => (w.spot = 'f4_woods_edge'))).toBe('At The Woods Edge: the return ends at the first win.');
    // Work with no fights ends the return on arrival: no claim about a win.
    expect(lineWith(k, base({ target: { spot: 'the_sand', activity: 'train_dex_sand' } }), (w) => (w.spot = 'the_sand'))).toBe('Returning to The Sand');
    // A hold and a fallback are about somewhere else, wherever the character stands.
    expect(lineWith(k, base({ phase: 'hold', until: now(k) + 10 * 60 * TPS }), (w) => (w.spot = 'f4_woods_edge'))).toBe('Retrying The Woods Edge in 10 min');
  });

  it('never names a place that is not discovered', () => {
    const k = midgame(42);
    expect(worldOf(k).discovered).not.toContain('f4_ravine_floor');
    expect(lineWith(k, base({ target: { spot: 'f4_ravine_floor', activity: 'hunt' } }))).toBe('Returning to Unknown place');
  });
});

describe('the two halves are the whole rule', () => {
  /** The old list where the row shows one: none while walking. */
  const whole = (k: Kernel): StationView[] => (viewOf(k).walking ? [] : stationsOf(reads(k)));

  it('the row is the old list at the close of every segment of John’s climb through floor 7, and through 600 ticks of play after floors 6 and 7', { timeout: 120_000 }, () => {
    let checked = 0;
    const later: string[] = [];
    runJohn({
      seed: 42,
      weapon: 'skip',
      through: 7,
      onRecord: (seg, _t, k) => {
        expect(rowOf(k), seg).toEqual(whole(k));
        checked++;
        if (seg === 'floor6' || seg === 'floor7') later.push(JSON.stringify(k.save(0)));
      },
    });
    expect(checked).toBeGreaterThan(8);
    let nonEmpty = 0;
    for (const json of later) {
      const k = createKernel({ systems, seed: 1, validateContent: false });
      expect(k.load(JSON.parse(json)).ok).toBe(true);
      for (let i = 0; i < 600; i++) {
        k.tick();
        if (i % 20 === 0) {
          const row = rowOf(k);
          expect(row, `tick ${i}`).toEqual(whole(k));
          if (row.length > 0) nonEmpty++;
        }
      }
    }
    expect(nonEmpty).toBeGreaterThan(10);
  });

  it('a hunt whose only lines wait for the night or a sky is offered when the reader says so', () => {
    const k = midgame(60);
    patchWorld(k, (w) => {
      for (const id of ['f1_landing', 'f1_storerooms']) if (!w.discovered.includes(id)) w.discovered.push(id);
    });
    work(k, 'f1_storerooms', 'hunt');
    standAt(k, 'granary_gate');
    const spot = SPOTS.f1_storerooms as { encounters?: unknown[] };
    const lines = spot.encounters;
    try {
      spot.encounters = (lines ?? []).map((e) => ({ ...(e as object), daypart: 'night' }));
      const s = k.view().systems;
      const view = s[stations.id] as StationsView;
      const at = (night: boolean): RowReads => ({ ...readsOf(k), night, skies: {} });
      expect(view.candidates.find((c) => c.spot === 'f1_storerooms')?.lines?.every((l) => l.daypart === 'night')).toBe(true);
      expect(stationRow(view, at(true)).map((r) => r.spot)).toContain('f1_storerooms');
      expect(stationRow(view, at(false)).map((r) => r.spot)).not.toContain('f1_storerooms');
      expect(spotsOf(k).includes('f1_storerooms')).toBe(whole(k).some((r) => r.spot === 'f1_storerooms'));
    } finally {
      spot.encounters = lines;
    }
  });
});

describe('the view', () => {
  it('is kept while nothing it reads changes, and is never stale', () => {
    const k = midgame(50);
    work(k, 'the_sand', 'train_dex_sand');
    work(k, 'f4_woods_edge', 'hunt');
    standAt(k, 'granary_gate');
    const first = viewOf(k);
    k.tick();
    expect(viewOf(k)).toBe(first);
    for (let i = 0; i < 50; i++) {
      k.tick();
      expect(k.staleViews()).toEqual([]);
    }
  });
});
