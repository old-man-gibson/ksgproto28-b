/**
 * The pause's steps over a kernel: +1, +1s and Next (docs/KERNEL.md decision
 * 40). Port of the old `Game.step` and `Game.stepToEvent`. Plain
 * TypeScript: `game.svelte.ts` calls these on the page's kernel, the tests
 * on theirs.
 *
 * Each step is `kernel.step`: one tick of the systems, never the second
 * tick, so a step spends no bonus time (an idle step banks one tick, as the
 * old `advance` did). While a play hold holds (the keeper's dare, an
 * evolution) nothing runs and nothing is banked: the old step buttons did
 * nothing at all then.
 */
import { TPS, type Kernel } from '../kernel';
import { feedAdded } from '../systems/log';

/** The most ticks Next runs: ten seconds of game time (the old `stepToEvent`'s `maxTicks`). */
export const NEXT_MAX_TICKS = 10 * TPS;

/** `ticks`: the ticks that ran. */
export type StepResult = { ok: true; ticks: number } | { ok: false; ticks: number; reason: string };

function held(kernel: Kernel, ticks: number): StepResult {
  // The kernel logged why when it stopped (decision 40).
  return { ok: false, ticks, reason: kernel.skips().at(-1)?.reason ?? 'play is held' };
}

/** +1 and +1s: step `ticks` ticks. */
export function stepTicks(kernel: Kernel, ticks: number): StepResult {
  const ran = kernel.step(ticks);
  return ran === ticks ? { ok: true, ticks } : held(kernel, ran);
}

/**
 * Next: step until the fight feed gains a line (`feedAdded`; a repeat
 * folded into the newest line is not one), at most `max` ticks. With no
 * fight, or a lull (a respawn timer, a bar mid-fill), it runs all `max`
 * ticks and the world moves on by them. Answers the ticks it ran: the game
 * time the line took.
 */
export function stepToLine(kernel: Kernel, max = NEXT_MAX_TICKS): StepResult {
  let said = false;
  const stop = kernel.onEvent((event) => {
    if (event.type === feedAdded.type) said = true;
  });
  try {
    for (let i = 0; i < max; i++) {
      if (kernel.step(1) === 0) return held(kernel, i);
      if (said) return { ok: true, ticks: i + 1 };
    }
    return { ok: true, ticks: max };
  } finally {
    stop();
  }
}
