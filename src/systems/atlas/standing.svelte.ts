import type { DeepReadonly, SystemDef } from '../../kernel';
import festival from '../festival';
import ladder from '../ladder';
import world, { towerAt } from '../world';
import atlas, { BENCH_PANELS, type AtlasView, type FeatureView } from './index';
import type { LadderInput } from './stops';

/** A bench standing at a place, with a panel that works it. */
export type BenchFeature = DeepReadonly<FeatureView> & { bench: string };

/**
 * A system's published view as the page reads it: the page's `viewOf`
 * (`src/ui/game.svelte.ts`), handed in. A system's `.ts` file does not import
 * the UI (`tests/structure.test.ts`).
 */
export type ViewOf = <V>(system: SystemDef<any, V>) => DeepReadonly<V>;

/**
 * The benches at a spot the Location panel draws (old `visibleBenches`: a
 * bench behind a shut shutter stays out), each with a panel that works it
 * (UI port U7c).
 */
export function benchesAt(features: DeepReadonly<AtlasView['features']>, spot: string): BenchFeature[] {
  return (features[spot] ?? []).filter((f): f is BenchFeature => f.kind === 'bench' && !!f.bench && !!BENCH_PANELS[f.bench]);
}

/**
 * What the Location panel's two place sections read where the player last
 * stood: the spot, the benches, and the ladder's reads (null where no ladder
 * answers). The old drew both only while standing; a walk keeps their room,
 * laid out and not drawn, from the first leg to the arrival (UI port U9e).
 */
export interface Standing {
  spot: string;
  benches: readonly BenchFeature[];
  ladder: LadderInput | null;
}

/**
 * The sections' reads at a spot, from the published views: standing, the
 * views' own (the world view's tower is the ladder at its spot); walking,
 * the spot is the leg's start, and its ride verdicts are the world view's
 * (they read the spot and the festival run).
 */
export function standingAt(read: ViewOf, spot: string): Standing {
  const towerHere = towerAt(spot)?.id ?? null;
  return {
    spot,
    benches: benchesAt(read(atlas).features, spot),
    ladder: towerHere ? { ladder: read(ladder), here: spot, towerHere, verdicts: read(world).rideVerdicts, lockoutLeft: read(festival).lockoutLeft } : null,
  };
}

let last: Standing = { spot: '', benches: [], ladder: null };
/** The last look was during a walk. */
let walking = false;

/**
 * Note what the sections read. Standing: where the player stands. A walk's
 * first look keeps that record when it is the first leg's start; otherwise
 * the page did not see the player stand there (loaded during the walk, or
 * a catch-up past the first leg) and the record is the leg's start, as the
 * views publish it (UI port U9g). Later looks during the walk keep it.
 * Called on every publish by the record (`recordStanding`), and by the
 * panels when they draw (a server render runs no effect).
 */
export function noteStanding(read: ViewOf): void {
  const w = read(world);
  if (!w.travel) {
    walking = false;
    last = standingAt(read, w.spot.id);
    return;
  }
  if (!walking && last.spot !== w.spot.id) last = standingAt(read, w.spot.id);
  walking = true;
}

/** Where the player last stood, as the sections read it. */
export function lastStanding(): Standing {
  return last;
}

/**
 * The record: on every publish, the panel on screen or not (UI port U9f), so
 * a panel opened during a walk keeps the room a panel open since the first
 * leg keeps. Started once, at the page's start, by the Location panel's
 * module script. Page memory, not game state: a page loaded during a walk
 * keeps the room of the leg under way's start (UI port U9g).
 */
export function recordStanding(read: ViewOf): void {
  $effect.root(() => {
    $effect.pre(() => {
      noteStanding(read);
    });
  });
}
