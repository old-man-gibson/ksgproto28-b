/**
 * The ladder's shared UI state: the player's fold choice per band, the
 * festival forfeit's first press, and the Ascent panel's request to show the
 * tower on the map. Module memory only: a reload starts from the defaults.
 * Port of the old `ui/lib/ladderFold.svelte.ts`, `ui/lib/rideArm.svelte.ts`
 * and `ui/lib/mapRequest.svelte.ts`.
 */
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
 * belongs to the spot it was made on and to standing still.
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

// ---------- "Show in map" ----------

/** A request to show a region on the map. The map reads it, switches to the region and clears it. */
export const mapRequest = $state<{ region: string | null }>({ region: null });
