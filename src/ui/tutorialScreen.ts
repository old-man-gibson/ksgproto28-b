/**
 * The floor 0 screen now (`systems/tutorial/focus.ts`), read from the
 * published views. Call it inside a `$derived`: it reads the tutorial view,
 * and the world and combat views only while a step shows, so after the
 * tutorial a world or combat change does not run it again.
 *
 * Null outside the tutorial: everything is drawn.
 */
import combat from '../systems/combat';
import tutorial, { tutorialScreen, type TutorialScreen } from '../systems/tutorial';
import world from '../systems/world';
import { viewOf } from './game.svelte';

export function screenNow(): TutorialScreen | null {
  const step = viewOf(tutorial).step;
  if (!step) return null;
  const here = viewOf(world);
  return tutorialScreen(step.id, { spot: here.spot.id, activity: here.activity?.id ?? null, inFight: viewOf(combat).inFight });
}

/** The step's pointer now (`choice`, `spot:<id>`, `exit:<id>`, `activity:<id>`, `stage`), or null. */
export function targetNow(): string | null {
  return screenNow()?.target ?? null;
}
