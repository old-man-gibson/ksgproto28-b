/**
 * The map's tower section and its stop detail (UI port U1): a ride button is
 * offered exactly where `world/climb` and `world/climb-hub` take the ride, and
 * its price is the leg the ride starts. Port of the rule of the old
 * `tests/towersection.test.ts` ("a button is offered exactly where climbTo /
 * climbToHub take the ride ... and the price equals the ride's
 * travel.total"), on the published views.
 */
import { describe, expect, it } from 'vitest';
import type { Kernel } from '../src/kernel';
import { rideDuration, rideLabel, stopOf, towerSection, type LadderInput, type StopView } from '../src/systems/atlas/stops';
import { debugSkipWall, FLOORS, type LadderView } from '../src/systems/ladder';
import { climb, climbHub, SPOTS, type WorldView } from '../src/systems/world';
import { makeGame } from './helpers';
import { discover, gameAt, sent, worldOf } from './worldHelpers';

/** A game standing at `spot` with floors up to `cleared` cleared and every landing up to `found` discovered. */
function at(spot: string, cleared: number, found = cleared + 1): Kernel {
  const k = gameAt(3, spot);
  for (const floor of Object.values(FLOORS)) {
    if (floor.bandId === undefined) continue;
    if (floor.index <= cleared) expect(sent(k, debugSkipWall({ floor: floor.id })), floor.id).toBe(true);
    if (floor.index <= found && floor.landing) discover(k, floor.landing);
  }
  discover(k, 'ascent_foot', 'castle_court');
  return k;
}

function inputOf(k: Kernel): LadderInput {
  const views = k.view().systems as { world: WorldView; ladder: LadderView; festival: { lockoutLeft: number } };
  return {
    ladder: views.ladder,
    here: views.world.spot.id,
    towerHere: views.world.tower,
    verdicts: views.world.rideVerdicts,
    lockoutLeft: views.festival.lockoutLeft,
  };
}

/** Every stop of the Ascent's section, whether listed or not: each banded floor, each band hub, the foot. */
function stopsOf(k: Kernel): StopView[] {
  const input = inputOf(k);
  const section = towerSection(input, 'the_ascent', () => true)!;
  const keys = ['hub', ...Object.values(FLOORS).filter((f) => f.bandId !== undefined).map((f) => f.id), 'band:ascent_upper'];
  return keys.map((key) => stopOf(input, section, key)).filter((s): s is StopView => s !== null);
}

/** Whether the ride of a stop goes, tried on a copy of the game. The copy's leg, when it went. */
function rides(k: Kernel, stop: StopView): { ok: boolean; total: number | null } {
  const copy = makeGame();
  expect(copy.load(k.save(0)).ok).toBe(true);
  const command =
    stop.kind === 'bandHub' ? climbHub({ band: stop.key.slice('band:'.length) }) : climb({ floor: stop.kind === 'foot' ? null : stop.key });
  const ok = sent(copy, command);
  return { ok, total: worldOf(copy).travel?.total ?? null };
}

const STATES: { name: string; make: () => Kernel }[] = [
  { name: 'at the Foot, floors 1 to 3 cleared', make: () => at('ascent_foot', 3) },
  { name: 'on floor 2, floors 1 to 5 cleared', make: () => at(FLOORS.ascent_f2.landing!, 5) },
  { name: 'on floor 6, the city key not held', make: () => at(FLOORS.ascent_f6.landing!, 6) },
  { name: 'at the castle, floors 1 to 8 cleared', make: () => at('castle_court', 8) },
  { name: 'in the city, floors 1 to 3 cleared', make: () => at('lectory_steps', 3) },
  { name: 'a new game on floor 1', make: () => at(FLOORS.ascent_f1.landing!, 0) },
];

describe('the tower section offers a ride exactly where the ladder takes it', () => {
  for (const state of STATES) {
    it(state.name, () => {
      const k = state.make();
      const speed = (k.view().systems.world as WorldView).chart.speed;
      for (const stop of stopsOf(k)) {
        if (stop.current) continue;
        const got = rides(k, stop);
        expect(got.ok, `${stop.key}: offered ${!!stop.action}`).toBe(!!stop.action);
        if (stop.action && got.total !== null) expect(got.total, `${stop.key} price`).toBe(rideDuration(stop.action, speed));
      }
    });
  }

  it('says where rides start when the ladder does not answer here', () => {
    const k = at('lectory_steps', 3);
    const open = stopsOf(k).filter((s) => s.mark === 'open' || s.mark === 'cleared');
    expect(open.length).toBeGreaterThan(0);
    for (const stop of open) {
      expect(stop.action, stop.key).toBeNull();
      expect(stop.note, stop.key).toBe(`Rides start at ${SPOTS.ascent_foot.name} or on a floor of the tower.`);
    }
  });

  it('names a floor not reached by its number only', () => {
    const k = at('ascent_foot', 3);
    const f9 = stopsOf(k).find((s) => s.key === 'ascent_f9')!;
    expect(f9.name).toBeNull();
    expect(f9.number).toBe(9);
    expect(f9.mark).toBe('sealed');
  });

  it('words a festival verdict: a forfeit asks twice, the royale says so, a refusal offers no button', () => {
    const k = at('f15_hall', 15);
    const base = inputOf(k);
    const input: LadderInput = {
      ...base,
      verdicts: {
        '': { kind: 'forfeit', msg: 'Leaving forfeits the festival.' },
        ascent_f14: { kind: 'forfeit', msg: 'Leaving forfeits the festival.' },
        ascent_f16: { kind: 'enter', msg: '' },
        ascent_f13: { kind: 'refuse', msg: 'No ride.' },
      },
    };
    const section = towerSection(input, 'the_ascent', () => true)!;
    const f14 = stopOf(input, section, 'ascent_f14')!;
    expect(f14.action?.kind).toBe('forfeit');
    expect(rideLabel(f14.action!, false, 1)).toBe('Forfeit · Descend');
    expect(rideLabel(f14.action!, true, 1)).toBe('Confirm: forfeit the festival');
    expect(stopOf(input, section, 'hub')!.action?.kind).toBe('forfeit');
    expect(rideLabel(stopOf(input, section, 'hub')!.action!, false, 1)).toBe('Forfeit · Leave the tower');
    expect(stopOf(input, section, 'ascent_f13')!.action).toBeNull();
    // A cleared floor reads cleared; the refusal is its term (old `floorMark`, `rungTerms`).
    expect(stopOf(input, section, 'ascent_f13')!.mark).toBe('cleared');
    expect(stopOf(input, section, 'ascent_f13')!.terms).toEqual([{ icon: '🚪', text: 'No ride.', dim: true }]);
    expect(section.inFestival).toBe(true);
  });
});
