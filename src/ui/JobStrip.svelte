<script lang="ts">
  import benches from '../systems/benches';
  import combat from '../systems/combat';
  import resources from '../systems/resources';
  import world from '../systems/world';
  import Tip from './components/Tip.svelte';
  import { game, viewOf } from './game.svelte';
  import { currentJob } from './job';

  /**
   * The job strip: what the character is doing, the progress of the current
   * cycle and the time left (`job.ts` says which states exist). Port of the
   * old `ui/JobStrip.svelte` (the strip half; the rate chip is
   * `RateChip.svelte`). A click opens the strip's card: the job and what the
   * bar measures. Nothing opens on hover.
   *
   * Width rule: nothing changes width with the job. The strip takes the width
   * of its grid cell; the icon, the bar and the detail have fixed slots and
   * keep them when the job has none; the name takes the rest and ends in an
   * ellipsis. A fight starting or ending moves nothing.
   *
   * The icon is the job's own emoji: an activity's icon is any emoji, and the
   * other jobs have no drawing.
   *
   * While the world is paused the name reads "Paused: <job>" in the accent
   * (the old strip's `job-paused`), cut by the same ellipsis.
   */
  const job = $derived(
    currentJob({ world: viewOf(world), combat: viewOf(combat), resources: viewOf(resources), benches: viewOf(benches) }),
  );
</script>

<Tip block>
  <span class="strip" data-testid="job-strip" data-kind={job.kind}>
    <span class="icon" aria-hidden="true">{job.icon}</span>
    <span class="name" class:paused={game.paused}>{game.paused ? 'Paused: ' : ''}{job.name}</span>
    <!-- Drawn in every state: a job without a bar hides it and keeps its slot. -->
    <span class="track" class:none={job.pct === null} role="presentation">
      <span class="fill" style:width="{(job.pct ?? 0) * 100}%"></span>
    </span>
    <span class="detail">{job.detail ?? ''}</span>
  </span>
  {#snippet tip()}
    <div class="tip-head">{job.icon} {job.name}</div>
    <div>{job.tip}</div>
  {/snippet}
</Tip>

<style>
  .strip {
    display: grid;
    grid-template-columns: 1.4em minmax(0, 1fr) 80px 6.5em;
    gap: var(--space-2);
    align-items: center;
    height: 1.25rem;
    min-width: 0;
  }

  /* Every cell has the row's height, empty or not: an empty span has no line box and would collapse. */
  .icon,
  .name,
  .detail {
    height: 1.25rem;
  }

  /* A fixed slot: emoji advance widths differ, and the name starts at one place in every job. */
  .icon {
    text-align: center;
    line-height: 1.25rem;
  }

  .name {
    overflow: hidden;
    font-size: var(--text-sm);
    line-height: 1.25rem;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* A paused world is plain from any panel. */
  .name.paused {
    color: var(--color-accent);
    font-weight: 600;
  }

  .track {
    position: relative;
    display: block;
    height: 9px;
    border: 1px solid var(--color-bg);
    background: var(--color-bg);
    box-shadow: 0 0 0 1px var(--color-border);
    overflow: hidden;
  }

  /* No bar for this job (idle, a hunt between fights): the slot stays. */
  .track.none {
    visibility: hidden;
  }

  /* Fills every tick: no easing, which would lag behind the reset at the end of a cycle. */
  .fill {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
    background: var(--color-accent);
  }

  /* Fixed width, wide enough for "Foe HP 100%", empty when the job has no detail. */
  .detail {
    overflow: hidden;
    font-family: var(--font-mono);
    font-size: var(--text-sm);
    font-variant-numeric: tabular-nums;
    line-height: 1.25rem;
    white-space: nowrap;
  }

  .tip-head {
    font-weight: 600;
  }
</style>
