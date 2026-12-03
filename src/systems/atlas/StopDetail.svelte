<script module lang="ts">
  import { viewOf } from '../../ui/game.svelte';
  import { watchArm } from './ladder.svelte';

  // A forfeit's first press belongs to the spot it was made on and to standing still (`ladder.svelte.ts`): the
  // watch clears it once the player walks or rides, at every publish from the page's start, the detail drawn or
  // not, so walking away and back does not bring it back. The page loads this module at its start (through the
  // Location panel's map card).
  watchArm(viewOf);
</script>

<script lang="ts">
  import { send } from '../../ui/game.svelte';
  import { climb, climbHub } from '../world';
  import { armedKey, pressRide } from './ladder.svelte';
  import { rideLabel, type StopView } from './stops';

  /**
   * What the tower section has picked, under the map: the stop's name and
   * status, its terms (the Ascent panel's lines) and its ride button. The slot
   * has one height whatever it holds, so picking another stop or a ride
   * starting moves nothing below it; the side column beside the plan sets
   * the height.
 * Port of the old `ui/StopDetail.svelte`.
   */
  let {
    stop,
    here,
    travelling,
    blocked,
    speed,
  }: {
    stop: StopView | null;
    /** The spot underfoot: an armed forfeit belongs to it. */
    here: string;
    travelling: boolean;
    /** Knocked out, in a forced fight or already riding: the button is held back. */
    blocked: boolean;
    speed: number;
  } = $props();

  let refused = $state<string | null>(null);

  function ride(s: StopView) {
    if (!s.action || !pressRide(s.action, here, travelling)) return;
    const target = s.action.target;
    const result = send('band' in target ? climbHub({ band: target.band }) : climb({ floor: target.floor }));
    refused = result.ok ? null : (result.reason ?? 'refused');
  }

  /**
   * The stop on show, a string of its own. `stop` is a new object at every
   * publish while the game runs: an effect that read `stop?.key` ran again at
   * every publish and dropped the refusal at the next tick
   * (tests/mapPick.test.ts).
   */
  const stopKey = $derived(stop?.key ?? null);
  // Another stop picked: its detail shows no refusal.
  $effect(() => {
    void stopKey;
    refused = null;
  });

  const title = $derived(!stop ? '' : stop.kind === 'floor' ? `Floor ${stop.number}${stop.name ? ` · ${stop.name}` : ''}` : `${stop.icon} ${stop.name}`);
</script>

<div class="stop-detail" data-testid="stop-detail">
  {#if stop}
    <b class="title">{title}</b>
    <div class="head">
      <span class="dim">{stop.word}</span>
      {#if stop.current}<span class="here">you are here</span>{/if}
      {#if stop.action}
        <button
          type="button"
          class="ride"
          class:forfeit={stop.action.kind === 'forfeit'}
          disabled={blocked}
          data-testid="stop-ride"
          onclick={() => ride(stop)}
        >
          {rideLabel(stop.action, armedKey(here, travelling) === stop.action.key, speed)}
        </button>
      {/if}
    </div>
    <div class="terms">
      <!-- The terms are the teaching: a shut door always says what opens it. -->
      {#each stop.terms as t, i (i)}
        <div class:dim={t.dim}>{t.icon ? `${t.icon} ` : ''}{t.text}</div>
      {/each}
      {#if stop.note}<div class="dim">{stop.note}</div>{/if}
      {#if refused}<div class="dim">Not done: {refused}.</div>{/if}
    </div>
  {:else}
    <div class="dim">Pick a floor in the list to see its terms.</div>
  {/if}
</div>

<style>
  .stop-detail {
    display: flex;
    height: 100%;
    min-width: 0;
    flex-direction: column;
    gap: var(--space-1);
    box-sizing: border-box;
    padding: var(--space-1) var(--space-2);
    overflow: hidden;
    border: var(--border);
    background: var(--color-surface);
    font-size: var(--text-sm);
  }

  .head {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    height: 1.75rem;
    flex: none;
    white-space: nowrap;
  }

  /* The title on its own line over the word, the mark and the ride: the
     detail stands in a narrow column beside the plan (UI port U2). */
  .title {
    flex: none;
    height: 1.25rem;
    overflow: hidden;
    line-height: 1.25rem;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* At the head's end, where the ride button stands for any other stop (a stop underfoot has no ride): the stop's word
     before it changes width with the stop's mark, and the mark keeps its place (UI port U11). */
  .here {
    margin-left: auto;
    color: var(--map-here);
  }

  .ride {
    box-sizing: border-box;
    height: 1.625rem;
    margin-left: auto;
    padding: 0 var(--space-2);
    border: 1px solid var(--color-accent);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    font-family: var(--font-ui);
    cursor: pointer;
  }

  .ride.forfeit {
    border-color: var(--color-danger);
    color: var(--color-danger);
  }

  .ride:disabled {
    border-style: dashed;
    border-color: var(--text-off);
    background: transparent;
    color: var(--text-off);
    cursor: not-allowed;
    filter: grayscale(1);
    opacity: 1;
  }

  .terms {
    min-height: 0;
    overflow-y: auto;
  }

  .dim {
    color: var(--color-text-dim);
  }

  /* The focus ring (the old shared cue; docs/UI.md, U9b). */
  .ride:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  /* A box that scrolls is a tab stop when it holds no control (Chromium): its
     focus ring sits inside it (docs/UI.md, U9b). */
  .terms:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-inset);
  }
</style>
