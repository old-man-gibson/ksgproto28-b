<script lang="ts">
  import { viewOf } from '../../ui/game.svelte';
  import counters from '../counters';
  import { SPOTS } from '../world';
  import { raidPips } from './stage';

  /**
   * A spot's fight budget (`fightLimit`) as a row of pips: the fights won,
   * the next one pulsing, and the whole row turning green once cleared. Port
   * of the old `lib/RaidTrack.svelte`. The wins are the counter
   * `fights:<spot>` of the counters view.
   *
   * The row's width is set by the limit, which is content: a win changes the
   * pips' colour and the label's text, inside a label box of a fixed width.
   */
  let { spot }: { spot: string } = $props();

  const limit = $derived(SPOTS[spot]?.fightLimit ?? 0);
  const track = $derived(raidPips(limit, viewOf(counters).counts[`fights:${spot}`] ?? 0));
</script>

{#if limit > 0}
  <div class="raid" class:cleared={track.cleared} title="{track.won}/{limit} fights won" data-testid="raid-track">
    <span class="pips">
      {#each track.pips as pip, i (i)}
        <span class="pip" class:won={pip === 'won'} class:next={pip === 'next'}></span>
      {/each}
    </span>
    <span class="label">{#if track.cleared}✔ Cleared{:else}{track.won}/{limit}{/if}</span>
  </div>
{/if}

<style>
  /* Painted-art colours (the old base theme's): the track reads the same on the stage and on a panel. */
  .raid {
    --stage-accent: #e8b84b;
    --stage-ok: #4caf7d;
    --stage-ok-text: #4caf7d;
    --art-ink: #d7dee8;
    --art-halo: #000000;

    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 4px 10px;
    border: 1px solid color-mix(in srgb, var(--stage-accent) 35%, transparent);
    border-radius: 999px;
    background: color-mix(in srgb, var(--art-halo) 55%, transparent);
    backdrop-filter: blur(3px);
    font-size: 12px;
    white-space: nowrap;
  }

  .raid.cleared {
    border-color: color-mix(in srgb, var(--stage-ok) 60%, transparent);
  }

  .pips {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }

  .pip {
    box-sizing: border-box;
    width: 10px;
    height: 10px;
    border: 1.5px solid color-mix(in srgb, var(--stage-accent) 60%, transparent);
    background: color-mix(in srgb, var(--art-halo) 40%, transparent);
    transform: rotate(45deg);
  }

  .pip.won {
    background: var(--stage-accent);
    box-shadow: 0 0 6px color-mix(in srgb, var(--stage-accent) 70%, transparent);
  }

  .cleared .pip.won {
    border-color: var(--stage-ok);
    background: var(--stage-ok);
    box-shadow: 0 0 6px color-mix(in srgb, var(--stage-ok) 70%, transparent);
  }

  .pip.next {
    animation: next 1.2s ease-in-out infinite;
  }

  @keyframes next {
    0%,
    100% {
      box-shadow: 0 0 0 0 color-mix(in srgb, var(--stage-accent) 60%, transparent);
    }
    50% {
      box-shadow: 0 0 0 4px color-mix(in srgb, var(--stage-accent) 0%, transparent);
    }
  }

  /* "12/12" and "✔ Cleared" fit one box: a win does not move the pips. */
  .label {
    display: inline-block;
    min-width: 5.2em;
    color: var(--art-ink);
    font-variant-numeric: tabular-nums;
    font-weight: 600;
    text-align: right;
  }

  .cleared .label {
    color: var(--stage-ok-text);
  }

  @media (prefers-reduced-motion: reduce) {
    .pip.next {
      animation: none;
    }
  }
</style>
