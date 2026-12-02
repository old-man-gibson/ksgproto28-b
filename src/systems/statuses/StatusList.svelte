<script lang="ts">
  import type { DeepReadonly } from '../../kernel';
  import Figure from '../../ui/components/Figure.svelte';
  import { viewOf } from '../../ui/game.svelte';
  import { IdSlots } from '../../ui/slots';
  import statuses, { type StatusView } from './index';

  // The player's conditions. Mounted by the character panel
  // (src/systems/attributes/CharacterPanel.svelte).
  const view = $derived(viewOf(statuses));

  const dose = (value: number) => value.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 2 });

  /** The widest times and stack counts, so the right-aligned figures keep their box (UI port U9b). */
  const TIME_WIDEST = ['No timer', '888:88'];
  const STACKS_WIDEST = ['Stacks: 888'];

  function clock(seconds: number | null): string {
    if (seconds === null) return 'No timer';
    const whole = Math.max(0, Math.ceil(seconds));
    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
  }

  /**
   * A condition keeps its row while it lasts; one that ends leaves its row
   * empty until a new condition takes it (`src/ui/slots.ts`, UI port U9f).
   * The rows stand in that order, not the view's (strongest first). The
   * page's memory: it starts empty with the panel.
   */
  const memory = new IdSlots<DeepReadonly<StatusView>>((s) => s.id);
  const rows = $derived.by(() => memory.place(view.player));
</script>

<h2>Conditions <span class="dim num" data-testid="status-count">{view.player.length}</span></h2>
<!-- The box has a fixed height and scrolls inside, and each row has one fixed height: its facts are cut at two
     lines (the chip on the rail opens the whole card). A condition that comes or goes, or a fact that comes or
     goes, moves no other row and nothing below the box. -->
<ul class="card box" aria-label="Conditions">
  {#each rows as row (row.key)}
    {#if row.item}
      {@const status = row.item}
      <li class="cond" data-testid="status-{status.id}">
        <div class="row">
          <span class="name">{status.icon} {status.name}</span>
          <span class="num"><Figure text={clock(status.seconds)} widest={TIME_WIDEST} /></span>
        </div>
        <div class="row dim">
          <span class="clip">Dose: {dose(status.intensity)}{#if status.effective !== status.intensity}&nbsp;(now {dose(status.effective)}){/if}</span>
          <span class="num"><Figure text="Stacks: {status.stacks}" widest={STACKS_WIDEST} /></span>
        </div>
        <p class="facts">{#each status.facts as fact, i (i)}{#if i > 0}<br />{/if}{fact}{/each}</p>
      </li>
    {:else}
      <li class="cond" aria-hidden="true"></li>
    {/if}
  {:else}
    <li class="dim">None.</li>
  {/each}
</ul>

<style>
  h2 {
    margin: var(--space-2) 0 0;
    font-size: var(--text-lg);
  }

  .card {
    padding: var(--space-3);
    border: var(--border);
    border-radius: var(--radius);
    background: var(--color-surface);
  }

  /* The scrollbar's gutter is always kept, so a condition that makes the box
     scroll narrows no row. */
  .box {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    height: 14rem;
    margin: 0;
    overflow-y: auto;
    scrollbar-gutter: stable;
    list-style: none;
  }

  /* One height for every row, filled or empty: the name line, the dose line
     and two lines of facts, each of a fixed height. */
  .cond {
    flex: none;
    height: calc(1.5em + 4.4 * var(--text-sm) + var(--space-1));
    overflow: hidden;
  }

  .row {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-3);
    min-width: 0;
    height: 1.5em;
    line-height: 1.5em;
  }

  .name,
  .clip {
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .num {
    flex: none;
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .dim {
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }

  /* The facts, one to a line, cut after the second line with an ellipsis. */
  .facts {
    display: -webkit-box;
    height: 2.9em;
    margin: var(--space-1) 0 0;
    overflow: hidden;
    color: var(--color-text-dim);
    font-size: var(--text-sm);
    line-height: 1.45em;
    overflow-wrap: anywhere;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }

  /* A box that scrolls is a tab stop when it holds no control (Chromium): its
     focus ring sits inside it (docs/UI.md, U9b). */
  .box:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-inset);
  }
</style>
