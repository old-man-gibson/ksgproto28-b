/**
 * The route line above the map, the click card's route text and the journey's
 * legs. Pure; reads the world view's `chart` and the content. Port of the
 * route half of the old `ui/lib/navigation.ts` (`legTime`, `routeSummary`,
 * `noRouteSummary`, `nextTrail`, `journeySpots`, `routeLegs`).
 */
import type { DeepReadonly } from '../../kernel';
import { FLOOR_BY_AREA, FLOORS, type FloorDef } from '../ladder';
import { edgesFrom, pathTicks, SPOTS, type ChartView } from '../world';
import type { RouteLeg } from './plan';

type Chart = DeepReadonly<ChartView>;

/** "5s", "1m 5s": whole seconds (old `ticksToTime`). */
export function ticksToTime(ticks: number): string {
  const s = ticks / 10;
  if (s < 60) return `${Math.round(s)}s`;
  const m = Math.floor(s / 60);
  return `${m}m ${Math.round(s % 60)}s`;
}

/** "1.2 s", "2 s", "18 s", "1m 5s": whole seconds from ten up, a tenth below. */
export function legTime(ticks: number): string {
  const s = ticks / 10;
  if (s >= 60) return ticksToTime(ticks);
  if (s >= 10) return `${Math.round(s)} s`;
  const tenths = Math.round(s * 10) / 10;
  return `${Number.isInteger(tenths) ? tenths : tenths.toFixed(1)} s`;
}

/** A place as the route line names it: an undiscovered place is never named. */
export function placeName(chart: Chart, spotId: string): string {
  return chart.spots[spotId]?.known ? (SPOTS[spotId]?.name ?? spotId) : 'Unknown place';
}

/** "Floor 4" for a landing the player has been to, else the place's own name. */
function rideTarget(chart: Chart, spotId: string): string {
  const floor = chart.spots[spotId]?.known ? Object.values(FLOORS).find((f) => f.landing === spotId) : undefined;
  return floor ? `Floor ${floor.index}` : placeName(chart, spotId);
}

/** The line above the map: what it is about, then the detail. Either may be empty. */
export interface RouteLine {
  head: string;
  rest: string;
}

export const NO_ROUTE_LINE: RouteLine = { head: '', rest: '' };

/**
 * "Route to The Woods Edge: 3 legs, 21 s." then "The Granary Gate → The Foot
 * 1.2 s → ride to Floor 4 18 s → The Woods Edge 2 s". `kind` is "Journey"
 * while the player is walking it.
 */
export function routeSummary(chart: Chart, kind: 'Route' | 'Journey', legs: readonly RouteLeg[]): RouteLine {
  if (!legs.length) return NO_ROUTE_LINE;
  const total = legs.reduce((sum, l) => sum + l.ticks, 0);
  const end = legs[legs.length - 1].to;
  const steps = legs.map((l) => `${l.ride ? `ride to ${rideTarget(chart, l.to)}` : placeName(chart, l.to)} ${legTime(l.ticks)}`);
  return {
    head: `${kind} to ${placeName(chart, end)}: ${legs.length} ${legs.length === 1 ? 'leg' : 'legs'}, ${legTime(total)}.`,
    rest: [placeName(chart, legs[0].from), ...steps].join(' → '),
  };
}

/**
 * The terms of a ride the ladder refuses, for a place on a ladder floor or a
 * band's hub, as the Ascent panel words them; null when the stop is one the
 * router may take, or the ladder names nothing there. `refusal` is supplied
 * by the caller from the ladder view.
 */
export type RideRefusal = (spotId: string) => string | null;

/**
 * The line for a place no route reaches: "No open route to X." then, by
 * cause, the shut road's terms ("Shut: ..."), a refused ride's terms, or
 * nothing (a hidden road, an uncleared forced place in the way).
 */
export function noRouteSummary(chart: Chart, toId: string, shutTerms: string | null, refusal: RideRefusal): RouteLine {
  return {
    head: `No open route to ${placeName(chart, toId)}.`,
    rest: shutTerms ? `Shut: ${shutTerms}` : (refusal(toId) ?? ''),
  };
}

/** The floor a place stands on, or undefined. */
export function floorOfPlace(spotId: string): FloorDef | undefined {
  const spot = SPOTS[spotId];
  return spot ? FLOOR_BY_AREA.get(spot.areaId) : undefined;
}

// ---------- The journey ----------

/**
 * The trail after one more look at the journey: empty when standing still,
 * unchanged on the same leg, longer when the next leg of the same journey has
 * begun, and a fresh pair for a new journey (or a save loaded mid-walk).
 */
export function nextTrail(trail: readonly string[], travel: { from: string; to: string } | null): string[] {
  if (!travel) return trail.length ? [] : (trail as string[]);
  const n = trail.length;
  if (n >= 2 && trail[n - 2] === travel.from && trail[n - 1] === travel.to) return trail as string[];
  if (n >= 1 && trail[n - 1] === travel.from) return [...trail, travel.to];
  return [travel.from, travel.to];
}

/** The spots of a journey in progress, origin first: the legs walked, the leg under way, the legs planned. */
export function journeySpots(trail: readonly string[], travel: { from: string; to: string } | null, plan: readonly string[]): string[] {
  return travel ? [...nextTrail(trail, travel), ...plan] : [];
}

/** The legs of a hop path that starts at `from`, priced at the travel speed. A hop with no road is a ride. */
export function routeLegs(from: string, path: readonly string[], speed: number): RouteLeg[] {
  const legs: RouteLeg[] = [];
  let at = from;
  for (const hop of path) {
    legs.push({ from: at, to: hop, ticks: Math.max(1, Math.round(pathTicks(at, [hop]) / speed)), ride: !edgesFrom(at).some((e) => e.to === hop) });
    at = hop;
  }
  return legs;
}
