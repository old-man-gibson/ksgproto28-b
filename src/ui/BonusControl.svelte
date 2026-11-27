<script lang="ts">
  import { MS_PER_TICK } from '../kernel';
  import bonus, { setSpending } from '../systems/bonus';
  import Tip from './components/Tip.svelte';
  import { msToTime } from './format';
  import { send, viewOf } from './game.svelte';
  import GlyphText from './icons/GlyphText.svelte';

  /**
   * The double speed control: banked idle time, spent as a second tick for
   * each working tick while it is on (`bonus`, kernel decision 39). Port of
   * the bonus button of the old header (`App.svelte`) and dock. A click
   * toggles; the mark beside it opens the rule on a click, never on hover.
   *
   * Layout rule: the button is one width whatever it reads. The "2×" has a
   * slot of its own, laid out while off, and the time a column wide enough
   * for "8h 0m", so the bank counting up or down moves nothing.
   */
  const view = $derived(viewOf(bonus));
  const banked = $derived(msToTime(view.banked * MS_PER_TICK));
  const cap = msToTime(viewOf(bonus).cap * MS_PER_TICK);

  function toggle(): void {
    send(setSpending({ on: !view.spending }));
  }
</script>

<div class="bonus" data-testid="header-bonus">
  <button
    type="button"
    class="toggle"
    class:on={view.spending}
    aria-pressed={view.spending}
    aria-label="Bonus time {view.spending ? 'on, 2× speed' : 'off'}, {banked} banked"
    data-testid="header-bonus-toggle"
    onclick={toggle}
  >
    <span class="top">
      <span class="glyph"><GlyphText text="⏩" /></span>
      <span class="x2" class:shown={view.spending}>2×</span>
      <span class="time">{banked}</span>
    </span>
    <span class="label">{view.spending ? 'Bonus on' : 'Bonus off'}</span>
  </button>
  <Tip block>
    <span class="mark" aria-label="About bonus time" data-testid="header-bonus-about">?</span>
    {#snippet tip()}
      <div class="tip-head">Bonus time: {view.spending ? 'on, 2× speed' : 'off'}</div>
      <div>Banked 1:1 while nothing runs (no activity, travel, bench, fight). Cap {cap}.</div>
      <div>While on, every working tick runs twice and spends one banked tick.</div>
    {/snippet}
  </Tip>
</div>

<style>
  .bonus {
    flex: none;
    display: flex;
    align-items: center;
    gap: var(--space-1);
  }

  /* Two rows of fixed height in a box of fixed width, as the clock beside it. */
  .toggle {
    box-sizing: border-box;
    display: grid;
    grid-template-rows: 1.6rem 1.1rem;
    align-items: center;
    width: 8.5rem;
    padding: 0 var(--space-2);
    border: 1px solid var(--color-border);
    border-radius: var(--radius);
    background: transparent;
    color: var(--color-text);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .toggle:hover {
    background: var(--title-fill);
  }

  .toggle.on {
    border-color: var(--color-accent);
    background: var(--pressed-fill);
    color: var(--pressed-ink);
  }

  .toggle:focus-visible {
    outline: 2px solid var(--color-accent);
    outline-offset: 2px;
  }

  .top {
    display: grid;
    grid-template-columns: 1.25rem 2.25ch minmax(0, 1fr);
    align-items: center;
    gap: var(--space-1);
    overflow: hidden;
    font-family: var(--font-mono);
    font-size: var(--text-md);
    font-weight: 700;
    line-height: 1.6rem;
    white-space: nowrap;
  }

  .x2 {
    visibility: hidden;
  }

  .x2.shown {
    visibility: visible;
  }

  .time {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .label {
    overflow: hidden;
    font-size: 0.6875rem;
    line-height: 1.1rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    white-space: nowrap;
    color: var(--color-text-dim);
  }

  /* On the pressed fill the dim ink does not read: the label takes the pressed ink. */
  .toggle.on .label {
    color: inherit;
  }

  .mark {
    display: grid;
    place-items: center;
    box-sizing: border-box;
    width: 1.25rem;
    height: 1.25rem;
    border: 1px solid var(--color-border);
    border-radius: 50%;
    color: var(--color-text-dim);
    font-size: 0.75rem;
    font-weight: 700;
    cursor: pointer;
  }

  .tip-head {
    font-weight: 600;
  }
</style>
