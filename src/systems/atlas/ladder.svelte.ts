/**
 * The ladder's shared UI state: the player's fold choice per band, the
 * festival forfeit's first press, and the Ascent panel's request to show the
 * tower on the map. Module memory only: a reload starts from the defaults.
 * Port of the old `ui/lib/ladderFold.svelte.ts`, `ui/lib/rideArm.svelte.ts`
 * and `ui/lib/mapRequest.svelte.ts`.
 */
import type { DeepReadonly, SystemDef } from '../../kernel';
import world from '../world';
import type { RideAction } from './stops';

// ---------- Folds ----------

const choices = $state<Record<string, boolean>>({});

/** Whether a band is drawn open: a band that may not fold always is; a foldable band is folded unless the player opened it. */
export function bandIsOpen(bandId: string, foldable: boolean): boolean {
  return !foldable || choices[bandId] === true;
}

/** A band's fold reported a toggle. A change the panel made itself is not a choice. */
export function setBandOpen(bandId: string, foldable: boolean, open: boolean): void {
  if (open === bandIsOpen(bandId, foldable)) return;
  choices[bandId] = open;
}

// ---------- The forfeit's first press ----------

/**
 * Leaving floors 15 and 16 during an attempt is a loss, so a forfeit button
 * asks twice: the first press arms it, the second runs it. One arm is shared
 * by the section's detail and anything else that draws a ride button. An arm
 * belongs to the spot it was made on and to standing still: `armedKey` reads
 * null at once on another spot or during a walk or ride, and `syncArm`, run by
 * the watch (`watchArm`), clears it, so walking away and back does not bring
 * it back.
 */
const arm = $state<{ at: { key: string; spot: string } | null }>({ at: null });

/** The key of the forfeit button waiting for its second press, or null. */
export function armedKey(spot: string, travelling: boolean): string | null {
  const at = arm.at;
  return at && at.spot === spot && !travelling ? at.key : null;
}

/** Drop the first press: another stop was picked, or the attempt ended. */
export function disarmRide(): void {
  arm.at = null;
}

/**
 * A press on a ride button. A forfeit not yet armed arms and answers false;
 * anything else drops the arm and answers true: the caller sends the ride.
 */
export function pressRide(action: RideAction, spot: string, travelling: boolean): boolean {
  if (action.kind === 'forfeit' && armedKey(spot, travelling) !== action.key) {
    arm.at = { key: action.key, spot };
    return false;
  }
  arm.at = null;
  return true;
}

/**
 * Clear an arm made under other conditions than these: another spot, or a
 * walk or ride under way. The old `syncArm` also cleared it when the window
 * crossed 600 px, where the old moved the button between the detail and the
 * Ascent panel. Here the button is in the detail alone; the viewport state
 * is U10's, skipped for now (docs/UI.md, U10).
 */
export function syncArm(spot: string, travelling: boolean): void {
  const at = arm.at;
  if (at && (at.spot !== spot || travelling)) arm.at = null;
}

/**
 * The page's `viewOf`, handed in, as `standing.svelte.ts` takes it: a
 * system's `.ts` file imports no Svelte file (`tests/structure.test.ts`).
 */
type ViewOf = <V>(system: SystemDef<any, V>) => DeepReadonly<V>;

/**
 * The watch on the arm's conditions: on every publish, for as long as the
 * page lives, the detail drawn or not (it is drawn with the map open and a
 * tower list on show). Started once, by the stop detail's module script.
 * Port of the effect root of the old `ui/lib/rideArm.svelte.ts`.
 */
export function watchArm(read: ViewOf): void {
  $effect.root(() => {
    $effect.pre(() => {
      const w = read(world);
      syncArm(w.spot.id, !!w.travel);
    });
  });
}

// ---------- "Show in map" ----------

/** A request to show a region on the map. The map reads it, switches to the region and clears it. */
export const mapRequest = $state<{ region: string | null }>({ region: null });
