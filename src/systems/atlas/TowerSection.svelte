<script module lang="ts">
  /**
   * The right cell's texts at their widest: a ride's time (`ticksToTime`;
   * a ride of every floor takes 1m 30s at the base travel speed, the slot
   * holds up to 9m 59s), "here" and "forfeit". The cell is as wide as the
   * widest, so a row whose text changes (a ride starting, an arrival) keeps
   * its cells (UI port U11).
   */
  export const SIDE_WIDEST: readonly string[] = ['8m 88s', 'here', 'forfeit'];
</script>

<script lang="ts">
  import Figure from '../../ui/components/Figure.svelte';
  import { ticksToTime } from '../clock';
  import { setBandOpen } from './ladder.svelte';
  import { MARK_ICON, rideDuration, type StopView, type TowerSection } from './stops';

  /**
   * The tower as a column under the floor plan: one row per stop, highest
   * first, bands that fold by the Ascent panel's rules. A row click picks the
   * stop (`onpick`): the map shows its plan and the detail beside the column
   * its terms and ride button. A click never rides, and nothing opens on
   * hover. The column is `height` px tall and scrolls inside itself, so a fold
   * opening or a ride starting moves nothing outside it. Port of the old
   * `ui/TowerSection.svelte`.
   */
  let {
    section,
    height,
    shownKey,
    speed,
    onpick,
  }: { section: TowerSection; height: number; shownKey: string | null; speed: number; onpick: (row: StopView) => void } = $props();

  let scroller = $state<HTMLElement | null>(null);

  const hereKey = $derived([...section.groups.flatMap((g) => g.rows), section.foot].find((r) => r.current)?.key ?? null);

  // Arriving on a stop brings its row into view inside the column; the page does not move.
  $effect(() => {
    void hereKey;
    const box = scroller;
    const row = box?.querySelector<HTMLElement>('[aria-current="location"]');
    if (!box || !row) return;
    if (row.offsetTop < box.scrollTop || row.offsetTop + row.offsetHeight > box.scrollTop + box.clientHeight) {
      box.scrollTop = row.offsetTop - (box.clientHeight - row.offsetHeight) / 2;
    }
  });

  /** The right cell: where you are, the ride's time, or that the ride is a forfeit. */
  function side(row: StopView): string {
    if (row.current) return 'here';
    if (!row.action) return '';
    if (row.action.kind === 'forfeit') return 'forfeit';
    return ticksToTime(rideDuration(row.action, speed));
  }

  function rowLabel(row: StopView): string {
    const what = row.number !== null ? `Floor ${row.number}${row.name ? `, ${row.name}` : ''}` : (row.name ?? '');
    return `${what}: ${row.word}${row.current ? ', you are here' : ''}`;
  }
</script>

{#snippet stop(row: StopView)}
  <button
    type="button"
    class="row"
    class:picked={row.key === shownKey}
    class:here={row.current}
    class:locked={row.mark === 'gated' || row.mark === 'sealed' || row.mark === 'locked'}
    aria-current={row.current ? 'location' : undefined}
    aria-pressed={row.key === shownKey}
    aria-label={rowLabel(row)}
    data-testid={`stop-${row.key}`}
    onclick={() => onpick(row)}
  >
    <span class="mark">{row.kind === 'foot' ? row.icon : MARK_ICON[row.mark]}</span>
    <span class="name">
      {#if row.number !== null}<span class="num">{row.number}</span>{/if}
      {#if row.name}<span>{row.kind === 'bandHub' ? `${row.icon} ` : ''}{row.name}</span>{/if}
    </span>
    <span class="side" class:forfeit={row.action?.kind === 'forfeit'}><Figure text={side(row)} widest={SIDE_WIDEST} /></span>
  </button>
{/snippet}

<nav class="tower-section" style:height="{height}px" aria-label="{section.tower.name} floors" data-testid="tower-section" bind:this={scroller}>
  {#if section.end && section.tower.direction !== 'down'}<div class="end">{section.end}</div>{/if}
  {#each section.groups as g (g.band.id)}
    {#if g.titleOnly}
      <div class="band title-only">{g.band.name}</div>
    {:else}
      <details class="group" class:fixed={!g.foldable} bind:open={() => g.open, (v) => setBandOpen(g.band.id, g.foldable, v)}>
        <!-- A band that may not fold keeps its header as a label: the click does nothing. -->
        <summary
          class="band"
          onclick={(e) => {
            if (!g.foldable) e.preventDefault();
          }}
        >
          <span class="band-name">{g.band.name}</span>
          <span class="count">{g.cleared}/{g.total}</span>
        </summary>
        {#each g.rows as row (row.key)}
          {@render stop(row)}
        {/each}
      </details>
    {/if}
  {/each}
  {#if section.end && section.tower.direction === 'down'}<div class="end">{section.end}</div>{/if}
  <div class="foot">{@render stop(section.foot)}</div>
</nav>

<style>
  /* Positioned: a row's offsetTop is measured from the column, which scrolls to the row underfoot. */
  .tower-section {
    position: relative;
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    width: 100%;
    overflow-y: auto;
    border: var(--border);
    background: var(--color-surface);
    font-size: var(--text-sm);
  }

  .end {
    padding: var(--space-1) var(--space-2);
    color: var(--color-text-dim);
  }

  .band {
    display: flex;
    justify-content: space-between;
    gap: var(--space-2);
    padding: var(--space-1) var(--space-2);
    border-bottom: var(--border);
    background: var(--color-surface-raised);
    font-weight: 600;
    cursor: pointer;
  }

  .group.fixed > .band {
    cursor: default;
  }

  .band.title-only {
    color: var(--color-text-dim);
  }

  .band-name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .count {
    flex: none;
    color: var(--color-text-dim);
    font-weight: 400;
  }

  .row {
    display: grid;
    grid-template-columns: 1.5rem minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-1);
    box-sizing: border-box;
    width: 100%;
    height: 1.75rem;
    padding: 0 var(--space-2);
    border: none;
    border-bottom: var(--border);
    background: none;
    color: var(--color-text);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .row.locked .name {
    color: var(--color-text-dim);
  }

  .row.picked {
    background: var(--pressed-fill);
    color: var(--pressed-ink);
    box-shadow:
      inset 3px 0 0 var(--color-accent),
      var(--pressed-mark);
  }

  .row.here .name {
    font-weight: 600;
  }

  .name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .num {
    display: inline-block;
    min-width: 1.5rem;
    color: var(--color-text-dim);
  }

  .side {
    color: var(--color-text-dim);
  }

  .row.here .side {
    color: var(--map-here);
  }

  .side.forfeit {
    color: var(--color-danger);
  }

  .row.picked .side,
  .row.picked .num {
    color: var(--pressed-ink);
  }

  .foot {
    margin-top: auto;
    border-top: var(--border);
  }

  /* The column scrolls and clips, so the focus ring sits inside a row or a
     band head (the old rows did this; docs/UI.md, U9b). */
  .row:focus-visible,
  .band:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-inset);
  }

  /* A box that scrolls is a tab stop when it holds no control (Chromium): its
     focus ring sits inside it (docs/UI.md, U9b). */
  .tower-section:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-inset);
  }
</style>
