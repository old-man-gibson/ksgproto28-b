/**
 * What the character is doing right now, for the job strip of the status row
 * (JobStrip.svelte). Port of the old `ui/lib/job.ts`. Pure: it reads the
 * published views and returns one description, so a test runs it without a
 * browser. The states are tested in this order:
 *
 *   travel, recovering, benchWork, combat, resting, activity, idle
 *
 * The first five name something that suppresses the rest (a fight beats the
 * hunt that started it; a knockout beats everything but the walk it ended).
 * The old order had `performance` after `recovering`: performances belong to
 * the music system (step 5, on hold), so that state does not exist here.
 */
import type { DeepReadonly } from '../kernel';
import { DISCIPLINES, type BenchesView } from '../systems/benches';
import { restTarget, type CombatView } from '../systems/combat';
import type { ResourcesView } from '../systems/resources';
import type { WorldView } from '../systems/world';

export type JobKind = 'travel' | 'recovering' | 'benchWork' | 'combat' | 'resting' | 'activity' | 'idle';

export interface Job {
  kind: JobKind;
  icon: string;
  name: string;
  /** Bar fill, 0 to 1. Null draws no bar (idle, a hunt between fights, an activity with no cycle). */
  pct: number | null;
  /** Ticks to the end of the cycle the bar shows; null when the state has no known end. */
  ticksLeft: number | null;
  /** The text at the end of the strip: the time left, or an HP share. Null = none. */
  detail: string | null;
  /** What the bar measures, as one fact. Shown in the strip's tip. */
  tip: string;
}

/** The published views the strip reads. */
export interface JobViews {
  world: DeepReadonly<WorldView>;
  combat: DeepReadonly<CombatView>;
  resources: DeepReadonly<ResourcesView>;
  benches: DeepReadonly<BenchesView>;
}

const clamp01 = (n: number): number => (Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0);
const pctText = (share: number): string => `${Math.round(clamp01(share) * 100)}%`;

/** "5s", "1m 5s": whole seconds (old `ticksToTime`). */
export function ticksToTime(ticks: number): string {
  const s = ticks / 10;
  if (s < 60) return `${Math.round(s)}s`;
  const m = Math.floor(s / 60);
  return `${m}m ${Math.round(s % 60)}s`;
}

/** The player's HP over the ceiling in force (old `hpFraction`). */
function hpShare(resources: JobViews['resources']): number {
  const hp = resources.pools.find((p) => p.id === 'hp');
  return hp && hp.max > 0 ? hp.value / hp.max : 0;
}

export function currentJob({ world, combat, resources, benches }: JobViews): Job {
  // The leg under way: the chart's journey carries its ticks (the old `gs.travel`).
  const leg = world.chart.journey;
  if (world.travel && leg) {
    const left = Math.max(0, leg.ticksLeft);
    return {
      kind: 'travel',
      icon: '🥾',
      name: 'Traveling',
      pct: leg.total > 0 ? clamp01(1 - left / leg.total) : 0,
      ticksLeft: left,
      detail: ticksToTime(left),
      tip: 'Bar: share of the walk done.',
    };
  }

  if (world.recovering) {
    const share = clamp01(hpShare(resources));
    return {
      kind: 'recovering',
      icon: '💫',
      name: 'Recovering',
      pct: share,
      ticksLeft: null,
      detail: `HP ${pctText(share)}`,
      tip: 'Bar: your HP. Work resumes when recovery ends.',
    };
  }

  if (benches.job) {
    const b = benches.job;
    const disc = DISCIPLINES[b.discipline];
    const left = Math.max(0, b.ticksLeft);
    return {
      kind: 'benchWork',
      icon: disc?.icon ?? '🔨',
      name: disc?.benchName ?? 'Bench work',
      pct: b.ticksPer > 0 ? clamp01(1 - left / b.ticksPer) : 0,
      ticksLeft: left,
      detail: ticksToTime(left),
      tip: 'Bar: share of the current craft done.',
    };
  }

  const act = world.activity;

  if (combat.inFight) {
    const front = combat.enemies[0] ?? null;
    const share = front ? clamp01(front.maxHp > 0 ? front.hp / front.maxHp : 0) : null;
    return {
      kind: 'combat',
      icon: act?.icon ?? '⚔️',
      name: act?.name ?? 'Fight',
      pct: share,
      ticksLeft: null,
      detail: share === null ? null : `Foe HP ${pctText(share)}`,
      tip: front ? `Bar: ${front.name}'s HP.` : 'No foe is up front.',
    };
  }

  if (act?.kind === 'hunt' && combat.resting) {
    const share = clamp01(hpShare(resources));
    const target = restTarget(combat.huntRest);
    return {
      kind: 'resting',
      icon: '🛌',
      name: 'Resting before the next fight',
      pct: target > 0 ? clamp01(share / target) : 0,
      ticksLeft: null,
      detail: `HP ${pctText(share)}`,
      tip: `Bar: your HP toward ${pctText(target)}. The next fight starts there.`,
    };
  }

  if (act) {
    if (act.cycle) {
      const left = act.ticksLeft;
      return {
        kind: 'activity',
        icon: act.icon,
        name: act.name,
        pct: clamp01(act.progress),
        ticksLeft: left,
        detail: left === null ? null : ticksToTime(left),
        tip: 'Bar: share of the current cycle done. Rewards land when it fills.',
      };
    }
    return {
      kind: 'activity',
      icon: act.icon,
      name: act.name,
      pct: null,
      ticksLeft: null,
      detail: null,
      tip: 'This activity has no cycle bar.',
    };
  }

  return {
    kind: 'idle',
    icon: '💤',
    name: 'Idle',
    pct: null,
    ticksLeft: null,
    detail: null,
    tip: 'Nothing is running. Idle time banks bonus time.',
  };
}
