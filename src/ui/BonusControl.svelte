<script lang="ts">
  import type { Snippet } from 'svelte';
  import { MS_PER_TICK } from '../kernel';
  import bonus, { setSpending } from '../systems/bonus';
  import Tip from './components/Tip.svelte';
  import { msToTime } from './format';
  import { send, viewOf } from './game.svelte';
  import GlyphText from './icons/GlyphText.svelte';

  /**
   * The double speed control: banked idle time, spent as a second tick for
   * each working tick while it is on (`bonus`, kernel decision 39). Port of
   * the bonus button of the old header (`App.svelte`) and dock: one row,
   * "⏩", "2×" while on, the bank; on and off are the pressed look and the
   * "2×". A click toggles; the mark beside it opens the rule on a click,
   * never on hover.
   *
   * Layout rule: the button is one width and one row whatever it reads. The
   * "2×" has a slot of its own, laid out while off, and the time a column
   * wide enough for "8h 0m", so the bank counting up or down moves nothing.
   * The header stacks the pause and step buttons under it (UI port U4b).
   */
  interface Props {
    /** More lines for the mark's card, after the rule: the header's pause rules and keys. */
    more?: Snippet;
  }

  let { more }: Props = $props();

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
    <span class="glyph"><GlyphText text="⏩" /></span>
    <span class="x2" class:shown={view.spending}>2×</span>
    <span class="time">{banked}</span>
  </button>
  <Tip block>
    <span class="mark" aria-label="About bonus time, pause and step" data-testid="header-bonus-about">?</span>
    {#snippet tip()}
      <div class="tip-head">Bonus time: {view.spending ? 'on, 2× speed' : 'off'}</div>
      <div>Banked 1:1 while nothing runs (no activity, travel, bench, fight). Cap {cap}.</div>
      <div>While on, every working tick runs twice and spends one banked tick.</div>
      {@render more?.()}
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

  /* One row of fixed height in a box of fixed width: the glyph, the "2×" slot
     and the time. */
  .toggle {
    box-sizing: border-box;
    display: grid;
    grid-template-columns: 1.25rem 2.25ch minmax(0, 1fr);
    align-items: center;
    gap: var(--space-1);
    width: 8.5rem;
    height: 1.5rem;
    padding: 0 var(--space-2);
    overflow: hidden;
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: transparent;
    color: var(--color-text);
    font-family: var(--font-mono);
    font-size: var(--text-md);
    font-weight: 700;
    line-height: 1.375rem;
    text-align: left;
    white-space: nowrap;
    cursor: pointer;
  }

  .toggle:hover {
    background: var(--title-fill);
  }

  .toggle.on {
    border-color: var(--color-accent);
    background: var(--pressed-fill);
    color: var(--pressed-ink);
    box-shadow: var(--pressed-mark);
  }

  .toggle:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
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

  .mark {
    display: grid;
    place-items: center;
    box-sizing: border-box;
    width: 1.25rem;
    height: 1.25rem;
    border: 1px solid var(--edge);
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
