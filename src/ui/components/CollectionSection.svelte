<script lang="ts" module>
  /** One tile of a collection: a held stack, a rune, a material. */
  export interface CollEntry {
    key: string;
    icon: string;
    /** Pixel art key (the item and material icon table); the emoji shows without it. */
    art?: string | null;
    /** The tile's name for a screen reader. */
    label: string;
    qty: number;
    /** What the whole entry sells for (0 when it is not sold). */
    value: number;
    /** Grade rank for the sweep chips; absent for an ungraded entry. */
    tierRank?: number;
    /** Border tint (the grade's colour). */
    tint?: string;
    /** Dims the tile (a provision cooling down). */
    dim?: boolean;
  }

  export interface TierChip {
    rank: number;
    label: string;
    color: string;
  }
</script>

<script lang="ts">
  import type { Snippet } from 'svelte';
  import ArtIcon from '../icons/ArtIcon.svelte';
  import { fmt } from '../../systems/items';
  import { ink } from '../ink';

  /**
   * A grid of held things with a selection that sells or dumps a lot, and,
   * for graded stock, chips that select everything up to a grade. Port of
   * the old `lib/CollectionSection.svelte`.
   *
   * A click opens the entry's window (`onOpen`); a double click runs the
   * primary action (`onPrimary`); in selection mode a click ticks the tile.
   * A sale above the warn grade, a dump of a hand-picked lot and a dump above
   * the warn grade take a second press (the old build asked with a confirm
   * dialog). The grid has a fixed height and scrolls inside: an entry that
   * comes or goes moves nothing below the section.
   */
  interface Props {
    title: string;
    entries: readonly CollEntry[];
    empty: string;
    /** Singular noun for the counts ("provision", "rune", "material"). */
    noun: string;
    hint?: string;
    tiers?: readonly TierChip[];
    /** Reaching above this grade takes a second press. */
    warnRank?: number | null;
    canSell?: boolean;
    canDump?: boolean;
    headerExtra?: Snippet;
    onOpen: (key: string) => void;
    onPrimary?: (key: string) => void;
    onSell?: (keys: string[]) => void;
    onDump?: (keys: string[]) => void;
    testid?: string;
  }

  let {
    title,
    entries,
    empty,
    noun,
    hint = '',
    tiers = [],
    warnRank = null,
    canSell = true,
    canDump = true,
    headerExtra,
    onOpen,
    onPrimary,
    onSell,
    onDump,
    testid,
  }: Props = $props();

  let selecting = $state(false);
  let picked = $state(new Set<string>());
  /** The grade chip in force: everything at or below it is selected. */
  let tierFilter = $state<number | null>(null);
  /** The action waiting for its second press, and what the first press said. */
  let armed = $state<{ action: 'sell' | 'dump'; question: string } | null>(null);

  const byKey = $derived(new Map(entries.map((e) => [e.key, e])));
  const pickedEntries = $derived([...picked].map((k) => byKey.get(k)).filter((e): e is CollEntry => !!e));
  const pickedUnits = $derived(pickedEntries.reduce((s, e) => s + e.qty, 0));
  const pickedValue = $derived(pickedEntries.reduce((s, e) => s + e.value, 0));
  /** Grades held, worst to best, for the chips. */
  const tiersPresent = $derived(tiers.filter((t) => entries.some((e) => e.tierRank === t.rank)));
  const hiGrade = $derived(warnRank != null && pickedEntries.some((e) => e.tierRank != null && e.tierRank > warnRank));

  function clean(): void {
    picked = new Set();
    tierFilter = null;
    armed = null;
  }

  function setSelect(on: boolean): void {
    selecting = on;
    clean();
  }

  function toggleTier(rank: number): void {
    tierFilter = tierFilter === rank ? null : rank;
    armed = null;
    picked = tierFilter != null ? new Set(entries.filter((e) => e.tierRank != null && e.tierRank <= tierFilter!).map((e) => e.key)) : new Set();
  }

  function toggle(key: string): void {
    const next = new Set(picked);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    picked = next;
    tierFilter = null; // a hand edit no longer matches the chips
    armed = null;
  }

  function selectAll(): void {
    tierFilter = null;
    armed = null;
    picked = new Set(entries.map((e) => e.key));
  }

  let pending: ReturnType<typeof setTimeout> | null = null;
  function click(key: string): void {
    if (selecting) {
      toggle(key);
      return;
    }
    if (pending) return;
    pending = setTimeout(() => {
      pending = null;
      onOpen(key);
    }, 260);
  }

  function dbl(key: string): void {
    if (selecting) return;
    if (pending) clearTimeout(pending);
    pending = null;
    onPrimary?.(key);
  }

  const plural = (n: number) => `${fmt(n)} ${noun}${n === 1 ? '' : 's'}`;

  function doSell(): void {
    if (!onSell || picked.size === 0) return;
    if (hiGrade && armed?.action !== 'sell') {
      armed = { action: 'sell', question: `Sell ${plural(pickedUnits)} for ${fmt(pickedValue)} gold? Press Sell again.` };
      return;
    }
    onSell([...picked]);
    clean();
  }

  function doDump(): void {
    if (!onDump || picked.size === 0) return;
    // Quick only for a low-grade sweep; a hand-picked or high-grade dump destroys value for nothing.
    if ((hiGrade || tierFilter == null) && armed?.action !== 'dump') {
      armed = { action: 'dump', question: `Dump ${plural(pickedUnits)}? Gone for good, no gold for it. Press Dump again.` };
      return;
    }
    onDump([...picked]);
    clean();
  }
</script>

<section class="section" data-testid={testid}>
  <div class="head-row">
    <h3>{title} <span class="dim num">({entries.length})</span></h3>
    <div class="head-actions">
      {@render headerExtra?.()}
      {#if entries.length > 0}
        <button type="button" class="tb" aria-pressed={selecting} data-testid="{testid}-select" onclick={() => setSelect(!selecting)}>☑ Select</button>
      {/if}
    </div>
  </div>

  {#if entries.length === 0}
    <p class="dim">{empty}</p>
  {:else}
    {#if hint && !selecting}<p class="dim hint">{hint}</p>{/if}
    {#if selecting}
      <div class="toolbar select-bar">
        <span class="num" class:dim={picked.size === 0}>{fmt(pickedUnits)} selected{canSell ? ` · ${fmt(pickedValue)} 🪙` : ''}</span>
        <button type="button" class="tb" onclick={selectAll}>All</button>
        <button type="button" class="tb" disabled={picked.size === 0} onclick={clean}>Clear</button>
        {#if canSell}
          <button type="button" class="tb" disabled={picked.size === 0} data-testid="{testid}-sell" onclick={doSell}>Sell{hiGrade ? ' ⚠' : ''}</button>
        {/if}
        {#if canDump}
          <button type="button" class="tb ghost" disabled={picked.size === 0} data-testid="{testid}-dump" onclick={doDump}>Dump{hiGrade ? ' ⚠' : ''}</button>
        {/if}
        <button type="button" class="tb done" onclick={() => setSelect(false)}>Done</button>
      </div>
      {#if tiersPresent.length}
        <div class="toolbar">
          <span class="dim">Up to</span>
          {#each tiersPresent as t (t.rank)}
            <button type="button" class="chip" style:--rar={ink(t.color)} aria-pressed={tierFilter === t.rank} onclick={() => toggleTier(t.rank)}>{t.label}</button>
          {/each}
        </div>
      {/if}
      <div class="armed" role="status">{armed?.question ?? ''}</div>
    {/if}
    <div class="grid">
      {#each entries as e (e.key)}
        {@const marked = selecting && picked.has(e.key)}
        <button
          type="button"
          class="cell"
          class:marked
          class:dimmed={e.dim}
          style:--tint={ink(e.tint) ?? 'var(--color-border)'}
          aria-label={e.label}
          aria-pressed={selecting ? picked.has(e.key) : undefined}
          data-testid="{testid}-{e.key}"
          onclick={() => click(e.key)}
          ondblclick={() => dbl(e.key)}
        >
          <span class="icon"><ArtIcon of={e} size={32} /></span>
          {#if marked}<span class="tick">✓</span>{/if}
          {#if e.qty > 1}<span class="count">{fmt(e.qty)}</span>{/if}
        </button>
      {/each}
    </div>
  {/if}
</section>

<style>
  .section {
    margin-top: var(--space-3);
  }

  .head-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-1) var(--space-2);
    margin-bottom: var(--space-2);
  }

  h3 {
    margin: 0;
    font-size: var(--text-lg);
  }

  .head-actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
    margin-left: auto;
  }

  .dim {
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }

  .num {
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
  }

  .hint {
    margin: 0 0 var(--space-2);
  }

  .toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1);
    margin-bottom: var(--space-2);
    font-size: var(--text-sm);
  }

  .select-bar {
    padding: var(--space-1) var(--space-2);
    border: 1px solid var(--color-accent);
    border-radius: var(--radius);
    background: color-mix(in srgb, var(--color-accent) 7%, transparent);
  }

  .tb,
  .chip {
    padding: 2px var(--space-2);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    font-size: var(--text-sm);
    cursor: pointer;
  }

  .tb[aria-pressed='true'],
  .chip[aria-pressed='true'] {
    border-color: var(--color-accent);
    background: color-mix(in srgb, var(--rar, var(--color-accent)) 22%, var(--color-surface-raised));
  }

  .ghost {
    border-color: color-mix(in srgb, var(--color-danger) 50%, var(--edge));
    color: var(--color-danger);
  }

  /* The old shared cues (docs/UI.md, U9b): disabled is a dashed edge, no
     fill, the disabled ink, greyscale; the focus ring. */
  .tb:disabled {
    border-style: dashed;
    border-color: var(--text-off);
    background: transparent;
    color: var(--text-off);
    cursor: not-allowed;
    filter: grayscale(1);
    opacity: 1;
  }

  button:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  .done {
    margin-left: auto;
  }

  .chip {
    border-color: var(--rar);
    border-radius: var(--radius-round);
  }

  .armed {
    min-height: 1.4em;
    margin-bottom: var(--space-1);
    color: var(--color-warn);
    font-size: var(--text-sm);
  }

  /* A fixed height that scrolls inside. */
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(56px, 1fr));
    grid-auto-rows: max-content;
    align-content: start;
    gap: var(--space-2);
    height: 8.5rem;
    padding: 2px;
    overflow-y: auto;
  }

  .cell {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    width: 100%;
    aspect-ratio: 1;
    padding: 0;
    border: 1px solid var(--tint, var(--edge));
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    cursor: pointer;
  }

  /* The grid scrolls: the ring sits inside the cell, where it is not cut. */
  .cell:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-inset);
  }

  .cell.dimmed {
    opacity: 0.45;
  }

  .cell.marked {
    border-color: var(--color-accent);
    background: color-mix(in srgb, var(--color-accent) 18%, var(--color-surface-raised));
    box-shadow: inset 0 0 0 1px var(--color-accent);
  }

  .icon {
    line-height: 1;
  }

  .tick {
    position: absolute;
    top: 0;
    left: 3px;
    color: var(--color-accent);
    font-size: 11px;
    font-weight: 700;
  }

  .count {
    position: absolute;
    right: 2px;
    bottom: 2px;
    padding: 1px 3px;
    border-radius: var(--radius);
    background: var(--color-bg);
    font-size: 0.65rem;
    font-weight: 600;
    line-height: 1;
  }

  /* A box that scrolls is a tab stop when it holds no control (Chromium): its
     focus ring sits inside it (docs/UI.md, U9b). */
  .grid:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-inset);
  }
</style>
