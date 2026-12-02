import type { DeepReadonly, SystemDef } from '../../kernel';
import festival from '../festival';
import ladder from '../ladder';
import world from '../world';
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
 * stood: the benches, and the ladder's reads (null where no ladder answers).
 * The old drew both only while standing; a walk keeps their room, laid out
 * and not drawn, from the first leg to the arrival (UI port U9e).
 */
export interface Standing {
  benches: readonly BenchFeature[];
  ladder: LadderInput | null;
}

let last: Standing = { benches: [], ladder: null };

/**
 * Note what the sections read while the player stands; nothing while walking.
 * Called on every publish by the record (`recordStanding`), and by the panels
 * when they draw (a server render runs no effect).
 */
export function noteStanding(read: ViewOf): void {
  const w = read(world);
  if (w.travel) return;
  last = {
    benches: benchesAt(read(atlas).features, w.spot.id),
    ladder: w.tower ? { ladder: read(ladder), here: w.spot.id, towerHere: w.tower, verdicts: w.rideVerdicts, lockoutLeft: read(festival).lockoutLeft } : null,
  };
}

/** Where the player last stood, as the sections read it. */
export function lastStanding(): Standing {
  return last;
}

/**
 * The record: on every publish, the panel on screen or not (UI port U9f), so
 * a panel opened during a walk keeps the room a panel open since the first
 * leg keeps. Started once, at the page's start, by the Location panel's
 * module script. Page memory, not game state: a page loaded during a walk has
 * none until the player stands, and the sections then come at the arrival.
 */
export function recordStanding(read: ViewOf): void {
  $effect.root(() => {
    $effect.pre(() => {
      noteStanding(read);
    });
  });
}
