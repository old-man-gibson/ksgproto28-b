<script module lang="ts">
  /**
   * The widest text fmt() writes for a rate under 1e15: four digits, a point
   * and one suffix letter. It writes six characters at a rounding edge
   * ("10.00K" from 9,995, "100.0K" from 99,950), one more than the old
   * `min-width: 5ch` held: the gold figure grew from its slot when such a rate
   * came in (UI port U9c's sampling, dark). One sizer per suffix, so the slot
   * holds the widest letter in each theme's face (UI port U9d).
   */
  export const RATE_WIDEST: readonly string[] = ['88.88K', '88.88M', '88.88B', '88.88T'];
</script>

<script lang="ts">
  import clock from '../systems/clock';
  import counters from '../systems/counters';
  import { GOLD_EARNED } from '../systems/gold';
  import { fmt } from '../systems/items';
  import prestige from '../systems/prestige';
  import Figure from './components/Figure.svelte';
  import Tip from './components/Tip.svelte';
  import { game, viewOf } from './game.svelte';
  import { RateMeter } from './rates.svelte';

  /**
   * The rate chip: gold earned and kills per minute over the last 600 game
   * ticks (`rates.svelte.ts`). Port of the rate half of the old
   * `ui/JobStrip.svelte`. The figures are the run's counters (`gold:earned`,
   * `kills`), so spending does not lower them. Floor 0 hides the chip
   * (Ticker.svelte, UI port U8) and it samples all the same, as the old
   * strip's meter did under `showRate={false}`.
   *
   * The chip is drawn before the first full window too ("–"), so it never
   * appears or vanishes. Each figure is a `Figure` as wide as RATE_WIDEST,
   * right-aligned, so the words after it stay put.
   */
  const meter = new RateMeter();
  $effect(() => {
    const counts = viewOf(counters).counts;
    meter.sample(viewOf(clock).totalTicks, counts[GOLD_EARNED] ?? 0, counts.kills ?? 0, viewOf(prestige).count, game.paused);
  });

  const ready = $derived(meter.gold !== null && meter.kills !== null);
</script>

<Tip block>
  <span class="chip" data-testid="rate-chip">
    <span class="n"><Figure text={meter.gold === null ? '–' : fmt(meter.gold)} widest={RATE_WIDEST} testid="rate-gold" /></span> gold/min ·
    <span class="n"><Figure text={meter.kills === null ? '–' : fmt(meter.kills)} widest={RATE_WIDEST} testid="rate-kills" /></span> kills/min
  </span>
  {#snippet tip()}
    {#if ready}
      <div>
        Rate: {fmt(meter.gold!)} gold and {fmt(meter.kills!)} kills per minute over the last 60 s of game time. Not saved.
      </div>
    {:else}
      <div>Rate: shown after 30 s of unpaused game time since load or prestige.</div>
    {/if}
  {/snippet}
</Tip>

<style>
  .chip {
    display: block;
    overflow: hidden;
    color: var(--color-text-dim);
    font-size: var(--text-sm);
    line-height: 1.25rem;
    white-space: nowrap;
  }

  /* The figures change every second: a slot as wide as RATE_WIDEST (Figure), right-aligned, tabular, so the words
     after them stay put. */
  .n {
    color: var(--color-text);
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
  }
</style>
