<script lang="ts">
  import Modal from '../../ui/components/Modal.svelte';
  import { QUALITY_ORDER, QUALITY_TIERS } from '../materials';
  import { bookSections, bookSummary, squaresLabel, tierColour } from './bookView';
  import type { BookReads } from './cookbook';
  import { ink } from '../../ui/ink';

  /**
   * Every dish a cooking bench makes, one list: the grades it was made at, how
   * many were cooked, its cook time once learned, its Signature once earned.
   * Port of old `ui/lib/CookBook.svelte` (UI port U7). The rows and their
   * words are `bookView.ts`. A dish never made whose recipe card is unread is
   * a blank row, so the Book teaches no recipe the card has not.
   */
  interface Props {
    /** The Book's reads (`bookFromView` of the cooking view's `book`). */
    book: BookReads;
    /** Recipe ids read (the cooking view's `known`). */
    known: readonly string[];
    onclose: () => void;
  }

  let { book, known, onclose }: Props = $props();

  const sections = $derived(bookSections(book, known));
  const summary = $derived(bookSummary(book));
</script>

<Modal wide {onclose}>
  {#snippet title()}
    <div class="cb-head">
      <span class="cb-title">📒 Cook's Book</span>
      <span class="small dim">{summary.text}</span>
    </div>
  {/snippet}

  <p class="small dim cb-legend">
    Filled square: made at that grade. Dashed square: the next grade above your best. Counts reset when you prestige; the Cook's
    Notes boon keeps part of the Book.
  </p>

  <div class="cb-scroll">
    <table class="cb-table">
      <thead>
        <tr>
          <th scope="col">Dish</th>
          <th scope="col">
            <span class="cb-grades">
              {#each QUALITY_ORDER as tier (tier)}
                <span class="cb-letter" style:--c={ink(tierColour(tier))} title={QUALITY_TIERS[tier].name}>{tier.toUpperCase()}</span>
              {/each}
            </span>
          </th>
          <th scope="col" class="cb-num">Made</th>
          <th scope="col">Cook time</th>
          <th scope="col">Signature</th>
        </tr>
      </thead>
      <tbody>
        {#each sections as section (section.benchId)}
          <tr class="cb-bench">
            <th scope="colgroup" colspan="5">{section.label}</th>
          </tr>
          {#each section.rows as row (row.key)}
            <tr class:cb-blank={row.blank}>
              <td class="cb-name">
                {#if row.blank}
                  <i class="cb-sil" role="img" aria-label="Not yet made"></i>
                {:else}
                  {row.icon} {row.name}
                {/if}
              </td>
              <td title={squaresLabel(row.squares)}>
                <span class="cb-grades" role="img" aria-label={squaresLabel(row.squares)}>
                  {#each row.squares as sq (sq.tier)}
                    <i class="cb-square cb-{sq.state}" style:--c={ink(tierColour(sq.tier))}></i>
                  {/each}
                </span>
              </td>
              <td class="cb-num" class:dim={row.made === 0}>{row.made}</td>
              <td class:dim={row.cookTimeDim}>{row.cookTime}</td>
              <td class:dim={row.signatureDim}>{row.signature}</td>
            </tr>
          {/each}
        {/each}
      </tbody>
    </table>
  </div>
</Modal>

<style>
  .cb-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 var(--space-3);
  }

  .cb-title {
    font-weight: 600;
  }

  .cb-legend {
    margin: 0 0 8px;
  }

  .cb-scroll {
    overflow-x: auto;
  }

  .cb-table {
    width: 100%;
    min-width: 560px;
    border-collapse: collapse;
    font-size: 14px;
  }

  .cb-table th,
  .cb-table td {
    padding: 4px 12px 4px 0;
    border-bottom: 1px solid color-mix(in srgb, var(--color-border) 60%, transparent);
    text-align: left;
    vertical-align: middle;
    white-space: nowrap;
  }

  .cb-table thead th {
    color: var(--color-text-dim);
    font-size: 12px;
    font-weight: 400;
  }

  .cb-table .cb-num {
    padding-right: 16px;
    font-variant-numeric: tabular-nums;
    text-align: right;
  }

  /* A bench's name above its dishes: a label for the group, not a title. */
  .cb-bench th {
    padding-top: 14px;
    border-bottom-color: var(--color-border);
    color: var(--color-text-dim);
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  /* Seven grades, F to S: the header's letters and each row's squares share the grid. */
  .cb-grades {
    display: inline-grid;
    grid-template-columns: repeat(7, 14px);
    gap: 3px;
    vertical-align: middle;
  }

  .cb-letter {
    color: var(--c);
    font-size: 11px;
    font-weight: 700;
    line-height: 14px;
    text-align: center;
  }

  .cb-square {
    display: block;
    box-sizing: border-box;
    width: 14px;
    height: 14px;
    border: 1px solid var(--c);
  }

  .cb-made {
    background: var(--c);
  }

  .cb-next {
    border-style: dashed;
  }

  .cb-none {
    border-color: var(--color-border);
  }

  /* A dish the player has not learned of: where its name would be, a hatched bar. */
  .cb-sil {
    display: inline-block;
    width: 120px;
    height: 10px;
    border: 1px dashed var(--color-border);
    background: repeating-linear-gradient(135deg, transparent 0 3px, var(--color-surface-raised) 3px 6px);
    vertical-align: middle;
  }

  .small {
    font-size: var(--text-sm);
  }

  .dim {
    color: var(--color-text-dim);
  }

  /* A box that scrolls is a tab stop when it holds no control (Chromium): its
     focus ring sits inside it (docs/UI.md, U9b). */
  .cb-scroll:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-inset);
  }
</style>
