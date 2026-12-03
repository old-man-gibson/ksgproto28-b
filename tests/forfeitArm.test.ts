/**
 * The festival forfeit's two presses and the life of the first: port of the
 * old `tests/towersection.test.ts`, "the forfeit asks twice, from either
 * place" and "an arm belongs to the moment it was made in", on
 * `src/systems/atlas/ladder.svelte.ts`.
 *
 * Leaving floors 15 and 16 during an attempt is a loss, so a forfeit button
 * asks twice. The first press belongs to the spot it was made on and to
 * standing still. The old cleared it once the player walked or rode
 * (`syncArm`, run by an effect root for the page's life). The rebuild hid it
 * away from its spot and kept it: back on the spot, standing, `armedKey`
 * read it armed again (in a browser on main: armed in floor 15's hall, a
 * walk to the stores and back, still held). No button showed it: arriving
 * on another spot drops the map's row picked, and picking a row drops the
 * arm (docs/UI.md section 6, row of branch `fix-forfeit-disarm`).
 *
 * A server render runs no effect: the page's watch (`watchArm`) is checked
 * in the source, and the walks below call `syncArm` after the command and
 * after every tick, as the watch does at every publish. The old 600 px
 * condition is not ported: the button is in the detail alone, and the
 * viewport state is U10's, skipped for now (docs/UI.md, U10).
 */
import { beforeEach, describe, expect, it } from 'vitest';
import type { Kernel } from '../src/kernel';
import { armedKey, disarmRide, pressRide, syncArm } from '../src/systems/atlas/ladder.svelte';
import { rideLabel, stopOf, towerSection, type LadderInput, type RideAction } from '../src/systems/atlas/stops';
import type { AttributesState } from '../src/systems/attributes';
import { DARK_FLOOR, type FestivalState } from '../src/systems/festival';
import { FLOORS, type LadderView } from '../src/systems/ladder';
import { ATTRIBUTE_IDS } from '../src/systems/stats';
import { climb, climbHub, travelTo, type WorldView } from '../src/systems/world';
import { playerStats, setHp } from './combatHelpers';
import { makeGame, patch, readText, slice } from './helpers';
import { setCounters, worldOf } from './worldHelpers';

const LADDER = 'src/systems/atlas/ladder.svelte.ts';
const DETAIL = 'src/systems/atlas/StopDetail.svelte';
const CARD = 'src/systems/atlas/MapCard.svelte';

const HALL = 'f15_hall';
const STORES = 'f15_stores';
const FOOT = 'ascent_foot';
const BELOW = Object.values(FLOORS)
  .filter((f) => f.bandId !== undefined && f.index < 15)
  .map((f) => f.id);

/** Standing on floor 14's landing with every floor below 15 cleared (old `inHall`'s start; tests/festivalHub.test.ts). */
function atFourteen(): Kernel {
  const k = makeGame({ seed: 0 });
  const values: Record<string, number> = {};
  for (const id of BELOW) for (const c of FLOORS[id].clear ?? []) if (c.type === 'stat') values[c.key] = c.value;
  setCounters(k, values);
  patch(k, (s) => {
    s.world.spot = FLOORS.ascent_f14.landing!;
    if (!s.world.discovered.includes(s.world.spot)) s.world.discovered.push(s.world.spot);
  });
  return k;
}

function tickUntil(k: Kernel, done: () => boolean, max = 200_000): void {
  for (let n = 0; n < max && !done(); n++) k.tick();
  expect(done(), 'condition never held').toBe(true);
}

const runOf = (k: Kernel) => slice<FestivalState>(k, 'festival').run;

/** A festival attempt with the dark room emptied, standing in the hall, in its preparation. */
function inHall(): Kernel {
  const k = atFourteen();
  patch(k, (s) => {
    for (const a of ATTRIBUTE_IDS) (s.attributes as AttributesState).attrs[a].level = 400;
  });
  setHp(k, playerStats(k).maxHp);
  expect(k.dispatch(climb({ floor: DARK_FLOOR })).ok).toBe(true);
  tickUntil(k, () => runOf(k)?.phase === 'prep');
  walkTo(k, HALL);
  return k;
}

/** What the section reads, from the published views (tests/towerSection.test.ts). */
function inputOf(k: Kernel): LadderInput {
  const views = k.view().systems as { world: WorldView; ladder: LadderView; festival: { lockoutLeft: number } };
  return { ladder: views.ladder, here: views.world.spot.id, towerHere: views.world.tower, verdicts: views.world.rideVerdicts, lockoutLeft: views.festival.lockoutLeft };
}

/** The ride button of a stop of the Ascent's section. */
function actionOf(k: Kernel, key: string): RideAction {
  const input = inputOf(k);
  const action = stopOf(input, towerSection(input, 'the_ascent', () => true)!, key)?.action;
  expect(action, key).toBeTruthy();
  return action!;
}

/** What the stop detail sends on a press that answers true. */
function send(k: Kernel, action: RideAction): boolean {
  const t = action.target;
  return k.dispatch('band' in t ? climbHub({ band: t.band }) : climb({ floor: t.floor })).ok;
}

/** The page's watch at a publish (`watchArm`). */
function watch(k: Kernel): void {
  const w = k.view().systems.world as WorldView;
  // The detail's press reads the walk off the chart (the card's `travelling`), the watch off the travel line: one state.
  expect(!!w.chart.journey, 'journey and travel').toBe(!!w.travel);
  syncArm(w.spot.id, !!w.travel);
}

/** Walk to a spot, the watch running after the command and after every tick. */
function walkTo(k: Kernel, spot: string): void {
  expect(k.dispatch(travelTo({ to: spot })).ok, `travel to ${spot}`).toBe(true);
  watch(k);
  for (let i = 0; i < 2000 && (worldOf(k).travel || worldOf(k).spot !== spot); i++) {
    k.tick();
    watch(k);
  }
  expect(worldOf(k).spot).toBe(spot);
  expect(worldOf(k).travel).toBeNull();
}

/** The label the detail draws for a stop's button standing at `spot`. */
const labelAt = (action: RideAction, spot: string) => rideLabel(action, armedKey(spot, false) === action.key, 1);

beforeEach(() => disarmRide());

describe('the forfeit asks twice', () => {
  it('the first press arms and sends nothing; the second sends the ride out of the attempt', () => {
    const k = inHall();
    const hub = actionOf(k, 'hub');
    expect(hub.kind).toBe('forfeit');
    expect(armedKey(HALL, false)).toBeNull();

    expect(pressRide(hub, HALL, false)).toBe(false);
    expect(armedKey(HALL, false)).toBe('hub');
    expect(labelAt(hub, HALL)).toBe('Confirm: forfeit the festival');
    expect(runOf(k)?.phase).toBe('prep');

    // Another stop's button does not inherit the press.
    const f14 = actionOf(k, 'ascent_f14');
    expect(f14.kind).toBe('forfeit');
    expect(labelAt(f14, HALL)).toBe('Forfeit · Descend');
    expect(pressRide(f14, HALL, false)).toBe(false);
    expect(armedKey(HALL, false)).toBe(f14.key);
    expect(runOf(k)?.phase).toBe('prep');

    expect(pressRide(f14, HALL, false)).toBe(true);
    expect(armedKey(HALL, false)).toBeNull();
    expect(send(k, f14)).toBe(true);
    // Ejected outside the tower, the attempt over.
    expect(worldOf(k).spot).toBe(FOOT);
    expect(runOf(k)).toBeNull();
  });

  it('a ride that is not a forfeit sends on the first press', () => {
    const k = atFourteen();
    const here = worldOf(k).spot;
    const f1 = actionOf(k, 'ascent_f1');
    expect(f1.kind).toBe('ride');
    expect(pressRide(f1, here, false)).toBe(true);
    expect(armedKey(here, false)).toBeNull();
    expect(send(k, f1)).toBe(true);
    expect(worldOf(k).travel?.to).toBe(FLOORS.ascent_f1.landing);
  });
});

describe('a first press belongs to the spot it was made on and to standing still', () => {
  it('arm in the hall, walk to the stores, press once: the attempt is still on', () => {
    const k = inHall();
    expect(pressRide(actionOf(k, 'hub'), HALL, false)).toBe(false);
    expect(armedKey(HALL, false)).toBe('hub');

    walkTo(k, STORES);
    // The press was made in the hall: here the button reads unarmed.
    expect(armedKey(STORES, false)).toBeNull();
    const here = actionOf(k, 'hub');
    expect(labelAt(here, STORES)).toBe('Forfeit · Leave the tower');

    // One press at the stores arms; it sends nothing.
    expect(pressRide(here, STORES, false)).toBe(false);
    expect(armedKey(STORES, false)).toBe('hub');
    expect(runOf(k)?.phase).toBe('prep');
    expect(worldOf(k).spot).toBe(STORES);
  });

  it('walking away and back does not bring the first press back', () => {
    const k = inHall();
    expect(pressRide(actionOf(k, 'hub'), HALL, false)).toBe(false);
    expect(armedKey(HALL, false)).toBe('hub');

    walkTo(k, STORES);
    walkTo(k, HALL);
    expect(armedKey(HALL, false)).toBeNull();
    const hub = actionOf(k, 'hub');
    expect(labelAt(hub, HALL)).toBe('Forfeit · Leave the tower');

    // One press arms again; the attempt is still on.
    expect(pressRide(hub, HALL, false)).toBe(false);
    expect(runOf(k)?.phase).toBe('prep');
    expect(worldOf(k).spot).toBe(HALL);
  });

  it('no press counts while a walk is under way', () => {
    const k = inHall();
    expect(pressRide(actionOf(k, 'hub'), HALL, false)).toBe(false);
    expect(k.dispatch(travelTo({ to: STORES })).ok).toBe(true);
    const w = k.view().systems.world as WorldView;
    expect(w.travel).not.toBeNull();
    expect(armedKey(w.spot.id, true)).toBeNull();
  });

  it('syncArm clears a first press made under other conditions and keeps one made under these', () => {
    const forfeit: RideAction = { key: 'hub', kind: 'forfeit', verb: 'Go', forfeitVerb: 'Leave the tower', baseTicks: 0, target: { floor: null } };
    expect(pressRide(forfeit, HALL, false)).toBe(false);
    syncArm(HALL, false);
    expect(armedKey(HALL, false)).toBe('hub');
    syncArm(STORES, false);
    expect(armedKey(HALL, false)).toBeNull();
    expect(pressRide(forfeit, HALL, false)).toBe(false);
    syncArm(HALL, true);
    expect(armedKey(HALL, false)).toBeNull();
  });
});

describe('the watch runs for the page’s life, the detail drawn or not', () => {
  it('at every publish it hands syncArm the world view’s spot and walk', () => {
    expect(readText(LADDER)).toContain(
      'export function watchArm(read: ViewOf): void {\n  $effect.root(() => {\n    $effect.pre(() => {\n      const w = read(world);\n      syncArm(w.spot.id, !!w.travel);\n    });\n  });\n}\n',
    );
  });

  it('the stop detail’s module script starts it once, at the page’s start', () => {
    const detail = readText(DETAIL);
    const head = /^<script module lang="ts">\n([\s\S]*?)\n<\/script>\n/.exec(detail);
    expect(head, 'module script').not.toBeNull();
    expect(head![1]).toContain("import { viewOf } from '../../ui/game.svelte';");
    expect(head![1]).toContain("import { watchArm } from './ladder.svelte';");
    expect(head![1]).toMatch(/\n {2}watchArm\(viewOf\);$/);
    expect(detail.match(/watchArm\(/g)).toHaveLength(1);
  });

  it('the press reads the spot and the walk off the same world view as the watch', () => {
    const card = readText(CARD);
    expect(card).toContain('const view = $derived(viewOf(world));');
    expect(card).toContain('const chart = $derived(view.chart);');
    expect(card).toContain('<StopDetail stop={shownStopView} here={view.spot.id} travelling={!!chart.journey} blocked={stuck}');
  });
});
