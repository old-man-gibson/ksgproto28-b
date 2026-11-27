/**
 * The Stations row: the places the character has worked at, newest first,
 * and the knockout return in flight. A view-only system: no slice, no
 * commands, no tick. Port of the Stations half of the old
 * `ui/lib/navigation.ts` (`stations`, `stationBlock`, `returnLine`,
 * `stayLabel`; old docs/NAVIGATION.md section 3.6). See README.md in this
 * folder.
 *
 * The route time, the one-way mark and the no-exit mark of each station are
 * the world view's chart (`chart.spots[spot]`); the row reads them there.
 *
 * Reads (kernel decision 38): the world slice (where the character stands,
 * the worked spots), the knockout slice, the ladder, the counters, and what a
 * hunt's encounter lines ask. The clock only for a line with a daypart or a
 * sky, and for a hold's or a fallback's time left.
 */
import { defineSystem, type Ctx, type DeepReadonly, type DerivedReads, type SystemDef } from '../../kernel';
import clock, { totalTicksOf } from '../clock';
import { eligibleEncounters, type CombatState } from '../combat';
import knockout, { FALLBACK_WINS, returnBlock, type KnockoutState, type PendingReturn, type ReturnSpot } from '../knockout';
import { FLOOR_BY_AREA, floorUnlocked, ladderReader } from '../ladder';
import { TPS } from '../../kernel';
import world, { findPath, siteOf, spotActivities, spotCleared, SPOTS, type SpotDef, type WorldState } from '../world';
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

export interface StationsView {
  /** Newest first, at most `STATION_MAX`. Empty while walking: the stations open on arrival. */
  list: StationView[];
  /** The knockout return in flight as one line, or null. */
  returnLine: string | null;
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

/** The lines a spot can roll now, through a combat context that keeps the reads on the prototype (no spread: decision 38). */
function eligibleNow(ctx: ReadCtx, spot: SpotDef): number {
  if (!spot.encounters?.length) return 0;
  const asCombat = Object.assign(Object.create(ctx), { skip: () => {} }) as Ctx<CombatState>;
  return eligibleEncounters(asCombat, siteOf(ctx, spot)).length;
}

/**
 * Why `goal` is not offered from where the character stands, or null when one
 * click can send it there and put it to work. The knockout return's own list
 * (`returnBlock`) plus four the row adds: an undiscovered spot, a floor not
 * unlocked, and a hunt that cannot fight (`spent`: its fight budget is used
 * up; `empty`: no encounter is eligible now). The old `stationBlock`.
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
  if (spotActivities(spot).find((a) => a.id === goal.activity)?.kind === 'hunt') {
    if (spotCleared(ctx, spot)) return 'spent';
    if (eligibleNow(ctx, spot) === 0) return 'empty';
  }
  return goal.spot === w.spot || findPath(ctx, w, w.spot, goal.spot) ? null : 'route';
}

/**
 * The spots the character can go back to work at, newest first, at most
 * `max`. A station is a spot with a `resumeActivity` key (the key order is
 * recency), minus where the character stands, the target of a knockout return
 * in flight (the return owns it), and any spot `stationBlock` refuses. The
 * first is "Back". The old `stations`.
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

/**
 * The knockout return in flight as one line. Null with no return. The old
 * `returnLine`:
 * - `return`: "Returning to The Deep Woods", with " after recovery" while
 *   knocked out; standing at a hunt target, "At The Deep Woods: the return
 *   ends at the first win.";
 * - `fallback`: "Hunting The Treeline for 200 wins or 2 h, then The Deep
 *   Woods", the wins and the time left; no "then" with no target;
 * - `hold`: "Retrying The Deep Woods in 10 min".
 */
export function returnLine(ctx: ReadCtx): string | null {
  const p: DeepReadonly<PendingReturn> | null = ctx.read(knockout).pendingReturn;
  if (!p) return null;
  const w = ctx.read(world);
  const target = p.target ? placeName(w, p.target.spot) : null;
  const now = (): number => totalTicksOf(ctx.read(clock));
  if (p.phase === 'hold') return `Retrying ${target ?? 'the target'} in ${waitText((p.until ?? 0) - now())}`;
  if (p.phase === 'fallback' && p.fallback) {
    const wins = Math.max(0, FALLBACK_WINS - p.wins);
    const left = p.until === undefined ? '' : ` or ${waitText(p.until - now())}`;
    return `Hunting ${placeName(w, p.fallback.spot)} for ${wins} wins${left}${target ? `, then ${target}` : ''}`;
  }
  if (p.phase === 'return' && p.target && w.spot === p.target.spot && SPOTS[p.target.spot]) {
    const act = spotActivities(SPOTS[p.target.spot]).find((a) => a.id === p.target!.activity);
    if (act?.kind === 'hunt') return `At ${target}: the return ends at the first win.`;
  }
  return `Returning to ${target ?? 'the target'}${w.recovering ? ' after recovery' : ''}`;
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
      list: walking ? [] : stationsOf(ctx),
      returnLine: returnLine(ctx),
      stayLabel: stayLabel(w),
      walking,
    };
  },
});

export default stations;
