/**
 * The Stations row: the places the character has worked at, newest first,
 * and the knockout return in flight. A view-only system: no slice, no
 * commands, no tick. Port of the Stations half of the old
 * `ui/lib/navigation.ts` (`stations`, `stationBlock`, `returnLine`,
 * `stayLabel`; old docs/NAVIGATION.md section 3.6). See README.md in this
 * folder.
 *
 * The rule is the old `stationBlock`, kept here whole (`stationBlock`,
 * `stationsOf`). The view does the part that needs neither a path search
 * nor the clock (`candidatesOf`); the reader finishes it with `stationRow`
 * from the world view's chart (the route and its last road, the router's
 * own rule), the night flag of the clock view and the weather view's
 * `skies`. A test holds the two halves to the whole rule. Kernel decision
 * 38: the view reads the world slice, the knockout slice, the ladder, the
 * counters and what a hunt's lines ask, never the clock; the search the
 * chart already made is not made twice.
 */
import { defineSystem, TPS, type Ctx, type DeepReadonly, type DerivedReads, type SystemDef } from '../../kernel';
import clock, { clockOf, totalTicksOf } from '../clock';
import { eligibleEncounters, lineUnder, naturalDarkness, standingLines, type CombatState, type EncounterLine } from '../combat';
import { festivalFloorOf } from '../festival';
import knockout, { FALLBACK_WINS, NEVER_TARGET_SPOTS, returnBlock, type KnockoutState, type PendingReturn, type ReturnSpot } from '../knockout';
import { FLOOR_BY_AREA, floorUnlocked, ladderReader, type LadderView } from '../ladder';
import { openSkyRegion } from '../weather';
import world, {
  canStartActivity,
  edgesFrom,
  findPath,
  siteOf,
  spotActivities,
  spotCleared,
  SPOTS,
  type ChartView,
  type WorldState,
} from '../world';
import { migrations } from './migrations';

type ReadCtx = DerivedReads & { read<T>(system: SystemDef<T, any>): DeepReadonly<T> };

/** The row lists at most this many stations. */
export const STATION_MAX = 5;

/** Why a worked spot is not offered as a station. */
export type StationBlock = NonNullable<ReturnType<typeof returnBlock>> | 'undiscovered' | 'locked' | 'spent' | 'empty';

/** One button of the row: a worked spot and the work it remembers. */
export interface StationView {
  spot: string;
  activity: string;
  /** The place. Stations are discovered, so it is never "Unknown place". */
  place: string;
  /** The activity, "icon name". */
  what: string;
}

/**
 * A worked spot that passes every test of the rule but the route, its last
 * road and the clock and the sky. `lines`: for a hunt, the encounter lines
 * that stand before the clock and the sky are asked (`standingLines`), each
 * with its daypart and sky; null for other work.
 */
export interface StationCandidate extends StationView {
  /** The ladder floor of the spot, or null: the reader checks it is unlocked (the ladder view's `unlocked`). */
  floor: string | null;
  lines: { daypart: string | null; sky: string[] | null }[] | null;
}

/** The knockout return in flight, as the row's line needs it; the reader adds the time left (`returnLineText`). */
export interface ReturnView {
  phase: PendingReturn['phase'];
  /** The target's name, "Unknown place" when not discovered; null with no target. */
  target: string | null;
  fallback: string | null;
  /** Fallback wins still wanted. */
  winsLeft: number;
  /** The clock tick a hold or the fallback's time cap ends at; null with none. */
  until: number | null;
  recovering: boolean;
  /** Standing at a hunt target in the return phase: the return ends at the first win. */
  firstWin: boolean;
}

export interface StationsView {
  /** Newest first, every worked spot `candidatesOf` keeps. Empty while walking: the stations open on arrival. */
  candidates: StationCandidate[];
  /** The knockout return in flight, or null. */
  returning: ReturnView | null;
  /** The label of the button that ends the return. */
  stayLabel: string;
  /** A walk is under way. */
  walking: boolean;
}

export type StationsState = Record<string, never>;

/** The activity as the row names it: "icon name". The old `activityName`. */
export function activityName(spotId: string, activityId: string): string {
  const spot = SPOTS[spotId];
  const act = spot && spotActivities(spot).find((a) => a.id === activityId);
  return act ? `${act.icon} ${act.name}` : activityId;
}

/** A place as the row names it: an undiscovered place is never named. */
function placeName(w: DeepReadonly<WorldState>, spotId: string): string {
  return w.discovered.includes(spotId) && SPOTS[spotId] ? SPOTS[spotId].name : 'Unknown place';
}

/** A combat context over a read context that keeps the reads on the prototype (no spread: decision 38). */
const asCombat = (ctx: ReadCtx): Ctx<CombatState> => Object.assign(Object.create(ctx), { skip: () => {} }) as Ctx<CombatState>;

const isHunt = (goal: ReturnSpot): boolean => spotActivities(SPOTS[goal.spot]).find((a) => a.id === goal.activity)?.kind === 'hunt';

/**
 * Why `goal` is not offered from where the character stands, or null when one
 * click can send it there and put it to work. The knockout return's own list
 * (`returnBlock`) plus four the row adds: an undiscovered spot, a floor not
 * unlocked, and a hunt that cannot fight (`spent`: its fight budget is used
 * up; `empty`: no encounter is eligible now). The old `stationBlock`, whole.
 */
export function stationBlock(ctx: ReadCtx, goal: ReturnSpot): StationBlock | null {
  const w = ctx.read(world);
  const spot = SPOTS[goal.spot];
  if (!spot || !w.discovered.includes(goal.spot)) return 'undiscovered';
  // `returnBlock` reads only through `read` and the derived reads.
  const why = returnBlock(ctx as unknown as Ctx<KnockoutState>, goal);
  // A floor not unlocked has no ride to it, so `returnBlock` reads it as no
  // route; it is named here, and a floor the route reaches is checked too.
  if (!why || why === 'route') {
    const floor = FLOOR_BY_AREA.get(spot.areaId);
    if (floor && !floorUnlocked(ladderReader(ctx), floor)) return 'locked';
  }
  if (why) return why;
  // A hunt that cannot fight is not work: walking there starts a hunt that spawns nothing.
  if (isHunt(goal)) {
    if (spotCleared(ctx, spot)) return 'spent';
    if (eligibleEncounters(asCombat(ctx), siteOf(ctx, spot)).length === 0) return 'empty';
  }
  return goal.spot === w.spot || findPath(ctx, w, w.spot, goal.spot) ? null : 'route';
}

/**
 * The spots the character can go back to work at, newest first, at most
 * `max`. A station is a spot with a `resumeActivity` key (the key order is
 * recency), minus where the character stands, the target of a knockout return
 * in flight (the return owns it), and any spot `stationBlock` refuses. The
 * first is "Back". The old `stations`, whole: one search per spot. The row
 * uses `candidatesOf` and `stationRow`, which give the same list.
 */
export function stationsOf(ctx: ReadCtx, max = STATION_MAX): StationView[] {
  const w = ctx.read(world);
  const taken = ctx.read(knockout).pendingReturn?.target?.spot ?? null;
  const spots = Object.keys(w.resumeActivity);
  const out: StationView[] = [];
  for (let i = spots.length - 1; i >= 0 && out.length < max; i--) {
    const spot = spots[i];
    if (spot === w.spot || spot === taken) continue;
    const activity = w.resumeActivity[spot];
    if (stationBlock(ctx, { spot, activity })) continue;
    out.push({ spot, activity, place: SPOTS[spot].name, what: activityName(spot, activity) });
  }
  return out;
}

const NEVER_TARGET: ReadonlySet<string> = new Set(NEVER_TARGET_SPOTS);

/**
 * The worked spots, newest first, that pass every test of `stationBlock`
 * that needs no path search, no clock and no ladder: discovered, not the
 * wall, not a forced spot, not a festival floor, the work can start, a
 * hunt's budget is not spent and a line of it stands. A hunt carries its
 * standing lines, every spot its ladder floor. The tests are `returnBlock`'s
 * and `stationBlock`'s.
 */
export function candidatesOf(ctx: ReadCtx): StationCandidate[] {
  const w = ctx.read(world);
  const taken = ctx.read(knockout).pendingReturn?.target?.spot ?? null;
  const combat = asCombat(ctx);
  const spots = Object.keys(w.resumeActivity);
  const out: StationCandidate[] = [];
  for (let i = spots.length - 1; i >= 0; i--) {
    const id = spots[i];
    if (id === w.spot || id === taken) continue;
    const spot = SPOTS[id];
    if (!spot || !w.discovered.includes(id)) continue;
    const activity = w.resumeActivity[id];
    if (NEVER_TARGET.has(id) || spot.forced || festivalFloorOf(id) || !canStartActivity(ctx, id, activity)) continue;
    let lines: StationCandidate['lines'] = null;
    if (isHunt({ spot: id, activity })) {
      if (spotCleared(ctx, spot)) continue;
      // `standingLines` reads the site's id and lines only.
      const site = { id, name: spot.name, encounters: (spot.encounters ?? []) as EncounterLine[] };
      lines = standingLines(combat, site).map((e) => ({ daypart: e.daypart ?? null, sky: e.sky ? [...e.sky] : null }));
      if (lines.length === 0) continue;
    }
    const floor = FLOOR_BY_AREA.get(spot.areaId)?.id ?? null;
    out.push({ spot: id, activity, place: spot.name, what: activityName(id, activity), floor, lines });
  }
  return out;
}

/** The night flag of `eligibleEncounters` at a clock tick. */
export function nightAt(totalTicks: number): boolean {
  return naturalDarkness(clockOf(totalTicks).hour) >= 0.5;
}

/** What the reader brings to `stationRow`, each from a published view. */
export interface RowReads {
  /** The world view's chart. */
  chart: DeepReadonly<ChartView>;
  /** The ladder floors whose rung is `unlocked` in the ladder view. */
  unlocked: ReadonlySet<string>;
  /** `nightAt` of the clock view's ticks. */
  night: boolean;
  /** The weather view's `skies`. */
  skies: Readonly<Record<string, string | null>>;
}

/** The unlocked floors of the ladder view. */
export function unlockedFloors(ladderView: DeepReadonly<LadderView>): Set<string> {
  return new Set(ladderView.towers.flatMap((t) => t.rungs.filter((r) => r.unlocked).map((r) => r.id)));
}

/**
 * The row: the candidates on an unlocked floor (or none), that the chart
 * reaches from where the character stands by a route whose last road is not
 * forced (`returnBlock`'s route and its last hop; the chart's route is the
 * router's, `findPath`'s rule), whose hunt has a line under this hour and
 * this sky (`lineUnder`; the sky of a spot is the weather view's `skies`
 * entry of its region), at most `max`.
 */
export function stationRow(view: DeepReadonly<StationsView>, reads: RowReads, max = STATION_MAX): StationView[] {
  const { chart, unlocked, night, skies } = reads;
  const out: StationView[] = [];
  if (view.walking) return out;
  for (const c of view.candidates) {
    if (out.length >= max) break;
    if (c.floor !== null && !unlocked.has(c.floor)) continue;
    const route = chart.spots[c.spot]?.route;
    if (!route || route.legs.length === 0) continue;
    const last = route.legs[route.legs.length - 1];
    if (edgesFrom(last.from).find((e) => e.to === c.spot)?.forced) continue;
    if (c.lines) {
      const region = openSkyRegion(c.spot);
      const sky = region ? (skies[region] ?? null) : null;
      if (!c.lines.some((l) => lineUnder(l, night, sky))) continue;
    }
    out.push({ spot: c.spot, activity: c.activity, place: c.place, what: c.what });
  }
  return out;
}

/**
 * The label of the button that ends a knockout return. Standing still it is
 * "Stay here". Walking, the leg under way cannot be called off, so the button
 * stops the character where that leg ends and says where. The old `stayLabel`.
 */
export function stayLabel(w: DeepReadonly<WorldState>): string {
  return w.travel ? `Stop at ${placeName(w, w.travel.to)}` : 'Stay here';
}

/** "9 min", "2 h", "1 h 12 min": a wait in whole minutes, rounded up. */
export function waitText(ticks: number): string {
  const total = Math.max(1, Math.ceil(ticks / (60 * TPS)));
  if (total < 60) return `${total} min`;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** The knockout return in flight, as the row's line needs it. Null with none. Reads no clock. */
export function returnOf(ctx: ReadCtx): ReturnView | null {
  const p: DeepReadonly<PendingReturn> | null = ctx.read(knockout).pendingReturn;
  if (!p) return null;
  const w = ctx.read(world);
  const act = p.target && SPOTS[p.target.spot] ? spotActivities(SPOTS[p.target.spot]).find((a) => a.id === p.target!.activity) : undefined;
  return {
    phase: p.phase,
    target: p.target ? placeName(w, p.target.spot) : null,
    fallback: p.fallback ? placeName(w, p.fallback.spot) : null,
    winsLeft: Math.max(0, FALLBACK_WINS - p.wins),
    until: p.until ?? null,
    recovering: w.recovering,
    firstWin: p.phase === 'return' && !!p.target && w.spot === p.target.spot && act?.kind === 'hunt',
  };
}

/**
 * The knockout return as one line, at the clock tick `now`. The old
 * `returnLine`:
 * - `return`: "Returning to The Deep Woods", with " after recovery" while
 *   knocked out; standing at a hunt target, "At The Deep Woods: the return
 *   ends at the first win.";
 * - `fallback`: "Hunting The Treeline for 200 wins or 2 h, then The Deep
 *   Woods", the wins and the time left; no "then" with no target;
 * - `hold`: "Retrying The Deep Woods in 10 min".
 */
export function returnLineText(r: DeepReadonly<ReturnView>, now: number): string {
  if (r.phase === 'hold') return `Retrying ${r.target ?? 'the target'} in ${waitText((r.until ?? 0) - now)}`;
  if (r.phase === 'fallback' && r.fallback) {
    const left = r.until === null ? '' : ` or ${waitText(r.until - now)}`;
    return `Hunting ${r.fallback} for ${r.winsLeft} wins${left}${r.target ? `, then ${r.target}` : ''}`;
  }
  if (r.firstWin) return `At ${r.target}: the return ends at the first win.`;
  return `Returning to ${r.target ?? 'the target'}${r.recovering ? ' after recovery' : ''}`;
}

/** The return's line now, or null with none. The old `returnLine`, whole. */
export function returnLine(ctx: ReadCtx): string | null {
  const r = returnOf(ctx);
  return r ? returnLineText(r, totalTicksOf(ctx.read(clock))) : null;
}

const stations = defineSystem<StationsState, StationsView>({
  id: 'stations',
  version: 1,
  migrations,
  initial: () => ({}),

  view: (ctx) => {
    const w = ctx.read(world);
    const walking = w.travel !== null;
    return {
      candidates: walking ? [] : candidatesOf(ctx),
      returning: returnOf(ctx),
      stayLabel: stayLabel(w),
      walking,
    };
  },
});

export default stations;
