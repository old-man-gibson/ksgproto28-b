/**
 * Offline catch-up as the page runs it (`src/ui/game.svelte.ts`
 * `catchUpFor`): the views before, `catchUpRun` with the bank probe, the
 * envelope loaded back, the views after, the summary. The old
 * `runOfflineProgress(game, ms)`.
 */
import { catchUpRun, offlineTicks, type CatchUpResult, type Kernel } from '../src/kernel';
import { bankAtHold, offlineSummary, type OfflineSummary } from '../src/ui/offline';

export interface Away {
  summary: OfflineSummary | null;
  result: CatchUpResult;
}

/** Catch the kernel up on `elapsedMs` away, in place, over its own system list. */
export function awayFor(k: Kernel, elapsedMs: number): Away {
  const asked = offlineTicks(elapsedMs);
  const before = k.view().systems;
  const result = catchUpRun({ systems: k.systems, envelope: k.save(0), ticks: asked, now: 0, atHold: bankAtHold });
  const loaded = k.load(result.envelope);
  if (!loaded.ok) throw new Error(loaded.error);
  const summary = offlineSummary({ elapsedMs, asked, run: result, before, after: k.view().systems });
  return { summary, result };
}
