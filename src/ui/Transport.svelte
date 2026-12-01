<script lang="ts" module>
  import { KEY_LINES } from './keys';

  export { rules };
</script>

<script lang="ts">
  import { TPS } from '../kernel';
  import clock from '../systems/clock';
  import Icon from './components/Icon.svelte';
  import { game, stepTicks, stepToLine, togglePause, viewOf } from './game.svelte';

  /**
   * Pause and step (docs/KERNEL.md decision 40): Pause and Resume, +1 (one
   * tick), +1s (one second), Next (on to the fight's next line), and the
   * world clock's tick number while paused. Port of the old header's
   * transport buttons and its `tickno` (`App.svelte`). The pause stops the
   * whole world; a step pauses first. The keys are read in App.svelte, so
   * they work while the tutorial hides these buttons. The rules and the keys
   * open from the double speed control's mark: `rules`, below.
   *
   * Layout rule: one row under the double speed control and as wide as it,
   * so the header gives the place box what it gave before U4b. Each button
   * has a fixed width: Pause and Resume is one button whose icon changes.
   * The tick number has a slot of its own, laid out while the world runs.
   * Pausing and resuming move nothing.
   */
  const paused = $derived(game.paused);
  // Read only while paused: the clock view is new on every tick.
  const tick = $derived(game.paused ? viewOf(clock).totalTicks : 0);

  /** A pointer click gives the focus back, so Space toggles the pause again (the old `togglePause`). */
  function pause(ev: MouseEvent): void {
    togglePause();
    if (ev.detail > 0) (ev.currentTarget as HTMLButtonElement).blur();
  }
</script>

<!-- The pause rules and the keys, for the card of the double speed control's mark (Header.svelte). -->
{#snippet rules()}
  <div class="tip-head">Pause and step</div>
  <div>Pause stops the whole world: activities, benches, travel and fights. Commands still work.</div>
  <div>
    Time that passes while paused is dropped: it is not caught up later and not banked as bonus time. The pause is not
    saved: a reload runs.
  </div>
  <div>
    +1 runs one tick (100 ms), +1s one second, Next on to the fight's next line, 10 s at most. A step pauses first,
    spends no bonus time and does nothing while a question waits for an answer. While paused, t is the world clock's
    tick.
  </div>
  {#each KEY_LINES as line (line)}
    <div class="key">{line}</div>
  {/each}
{/snippet}

<div class="transport" role="group" aria-label="Pause and step" data-testid="header-transport">
  <button
    type="button"
    class="pause"
    class:on={paused}
    aria-pressed={paused}
    aria-label="Pause"
    data-testid="transport-pause"
    title={paused
      ? 'Resume (Space or P)'
      : 'Pause the whole world: activities, benches, travel and fights (Space or P)'}
    onclick={pause}
  >
    <Icon name={paused ? 'play' : 'pause'} />
  </button>
  <button
    type="button"
    data-testid="transport-tick"
    title="One tick, 100 ms; pauses first (right arrow)"
    onclick={() => stepTicks(1)}
  >
    +1
  </button>
  <button
    type="button"
    data-testid="transport-second"
    title="One second; pauses first (Shift and right arrow)"
    onclick={() => stepTicks(TPS)}
  >
    +1s
  </button>
  <button
    type="button"
    aria-label="Next"
    data-testid="transport-next"
    title="On to the fight's next line, 10 s at most; pauses first (N)"
    onclick={() => stepToLine()}
  >
    <Icon name="next" />
  </button>
  <span class="state" data-testid="transport-state">
    {#if paused}
      <span title="Paused at this tick of the world clock" data-testid="transport-tick-number">t{tick}</span>
    {/if}
  </span>
</div>

<style>
  /* One row of fixed columns, 10rem in all: the double speed control's width.
     The tick number's slot takes what the buttons leave: 50 px, "t" and eight
     digits. */
  .transport {
    display: grid;
    grid-template-columns: 1.5rem 1.5rem 1.875rem 1.5rem minmax(0, 1fr);
    align-items: center;
    gap: 2px;
    height: 1.5rem;
  }

  button {
    box-sizing: border-box;
    display: grid;
    place-items: center;
    height: 1.5rem;
    padding: 0;
    overflow: hidden;
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: transparent;
    color: var(--color-text-dim);
    font-family: var(--font-ui);
    font-size: 0.75rem;
    font-weight: 600;
    line-height: 1;
    white-space: nowrap;
    cursor: pointer;
  }

  button:hover {
    background: var(--title-fill);
  }

  button:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  .pause {
    color: var(--color-text);
  }

  .pause.on {
    border-color: var(--color-accent);
    background: var(--pressed-fill);
    color: var(--pressed-ink);
    box-shadow: var(--pressed-mark);
  }

  /* A fixed height: empty while the world runs, the slot is still the row's
     full box. */
  .state {
    height: 1.5rem;
    overflow: hidden;
    padding-left: 2px;
    color: var(--color-accent);
    font-family: var(--font-mono);
    font-size: 0.6875rem;
    font-variant-numeric: tabular-nums;
    font-weight: 700;
    line-height: 1.5rem;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .tip-head {
    margin-top: var(--space-2);
    font-weight: 600;
  }

  .key {
    color: var(--color-text-dim);
  }
</style>
