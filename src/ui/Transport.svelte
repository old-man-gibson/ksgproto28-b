<script lang="ts">
  import { TPS } from '../kernel';
  import clock from '../systems/clock';
  import Tip from './components/Tip.svelte';
  import { game, stepTicks, stepToLine, togglePause, viewOf } from './game.svelte';
  import { KEY_LINES } from './keys';

  /**
   * Pause and step (docs/KERNEL.md decision 40): Pause and Resume, +1 (one
   * tick), +1s (one second), Next (on to the fight's next line). Port of the
   * old header's transport buttons (`App.svelte`). The pause stops the whole
   * world; a step pauses first. The keys are read in App.svelte, so they
   * work while the tutorial hides these buttons.
   *
   * Layout rule: each button is one width whatever it reads ("Resume" is the
   * widest), and the line under them is one height: the label changing and
   * the tick number showing move nothing. The line holds the keys while the
   * world runs, and the state and the world clock's tick number while it is
   * paused. The mark at its end opens the rules on a click.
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

<div class="transport" data-testid="header-transport">
  <div class="buttons" role="group" aria-label="Pause and step">
    <button
      type="button"
      class="pause"
      class:on={paused}
      aria-pressed={paused}
      data-testid="transport-pause"
      title="Pause the whole world: activities, benches, travel and fights (Space or P)"
      onclick={pause}
    >
      {paused ? 'Resume' : 'Pause'}
    </button>
    <button
      type="button"
      class="tick"
      data-testid="transport-tick"
      title="One tick, 100 ms; pauses first (right arrow)"
      onclick={() => stepTicks(1)}
    >
      +1
    </button>
    <button
      type="button"
      class="second"
      data-testid="transport-second"
      title="One second; pauses first (Shift and right arrow)"
      onclick={() => stepTicks(TPS)}
    >
      +1s
    </button>
    <button
      type="button"
      class="next"
      data-testid="transport-next"
      title="On to the fight's next line, 10 s at most; pauses first (N)"
      onclick={() => stepToLine()}
    >
      Next
    </button>
  </div>
  <div class="line">
    <span class="state" class:paused data-testid="transport-state">
      {#if paused}
        Paused · <span class="num" data-testid="transport-tick-number">t{tick}</span>
      {:else}
        Space · → · ⇧→ · N
      {/if}
    </span>
    <Tip block>
      <span class="mark" aria-label="About pause and step" data-testid="transport-about">?</span>
      {#snippet tip()}
        <div class="tip-head">Pause and step</div>
        <div>Pause stops the whole world: activities, benches, travel and fights. Commands still work.</div>
        <div>
          Time that passes while paused is dropped: it is not caught up later and not banked as bonus time. The pause is
          not saved: a reload runs.
        </div>
        <div>
          +1 runs one tick (100 ms), +1s one second, Next on to the fight's next line, 10 s at most. A step pauses first,
          spends no bonus time and does nothing while a question waits for an answer.
        </div>
        {#each KEY_LINES as line (line)}
          <div class="key">{line}</div>
        {/each}
      {/snippet}
    </Tip>
  </div>
</div>

<style>
  /* Two rows of fixed height, as the double speed control beside it. */
  .transport {
    flex: none;
    display: grid;
    grid-template-rows: 1.6rem 1.1rem;
    align-items: center;
  }

  .buttons {
    display: grid;
    /* Each as wide as its text and a few pixels: "Resume" is about 43 px at 12 px. */
    grid-template-columns: 3.5rem 1.625rem 2rem 2.5rem;
    gap: 2px;
    height: 1.6rem;
  }

  button {
    box-sizing: border-box;
    height: 1.6rem;
    padding: 0;
    overflow: hidden;
    border: 1px solid var(--color-border);
    border-radius: var(--radius);
    background: transparent;
    color: var(--color-text);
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
    outline: 2px solid var(--color-accent);
    outline-offset: 2px;
  }

  .tick,
  .second,
  .next {
    color: var(--color-text-dim);
  }

  .pause.on {
    border-color: var(--color-accent);
    background: var(--pressed-fill);
    color: var(--pressed-ink);
  }

  .line {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-1);
    height: 1.1rem;
  }

  .state {
    overflow: hidden;
    font-size: 0.6875rem;
    line-height: 1.1rem;
    letter-spacing: 0.08em;
    text-overflow: ellipsis;
    text-transform: uppercase;
    white-space: nowrap;
    color: var(--color-text-dim);
  }

  .state.paused {
    color: var(--color-accent);
    font-weight: 700;
  }

  .num {
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
    letter-spacing: 0;
    text-transform: none;
  }

  .mark {
    display: grid;
    place-items: center;
    box-sizing: border-box;
    width: 1rem;
    height: 1rem;
    border: 1px solid var(--color-border);
    border-radius: 50%;
    color: var(--color-text-dim);
    font-size: 0.625rem;
    font-weight: 700;
    cursor: pointer;
  }

  .tip-head {
    font-weight: 600;
  }

  .key {
    color: var(--color-text-dim);
  }
</style>
