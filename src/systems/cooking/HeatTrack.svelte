<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { BenchReads, DisciplineDef, Placement, SlotDef } from '../benches';
  import { MATERIALS, QUALITY_TIERS, type QualityTier } from '../materials';
  import { SKILLS } from '../skills';
  import type { CookCheck } from './cook';
  import { COOKED_WORDS, axisMax, cookTimeRows, heatHint, outsideSlots, trackRows, windowWords, type CookWindow } from './heatTrack';

  /**
   * The stove's slots as rows on a time axis. Port of old
   * `ui/lib/HeatTrack.svelte` (UI port U7). A row is one entry point: its
   * square sits where the ingredient goes in, and the bar under it runs to the
   * end of the cook, split into not cooked enough, cooked right and
   * overcooked. Another cook length moves every square and bar with it.
   *
   * The rows, bars and hint come from `heatTrack.ts`; this draws them. The
   * squares are the bench's own (`cell`, a click opens the picker); a slot's
   * card opens from its mark beside the row's name (`mark`), since the
   * square's click is the picker's. The rows have fixed heights, so the
   * playhead of a cook is the only thing that moves.
   */
  interface Props {
    disc: DisciplineDef;
    bench: Placement;
    /** The bench's reads: the skill level and the recipes read. */
    reads: BenchReads;
    /** The chosen cook length, in units. */
    duration: number;
    /** What the bench would make now, for the hint. */
    check: CookCheck;
    /** Units into the cook a run at this bench has reached; null when none is running. */
    elapsed?: number | null;
    /** One bench square for a slot; clicking it opens the picker. */
    cell: Snippet<[SlotDef]>;
    /** The slot's card: the mark that opens it. */
    mark: Snippet<[SlotDef]>;
  }

  let { disc, bench, reads, duration, check, elapsed = null, cell, mark }: Props = $props();

  const max = $derived(axisMax(disc, duration));
  const rows = $derived(trackRows(reads, disc, bench, duration));
  const outside = $derived(outsideSlots(disc));
  const cook = $derived(cookTimeRows(reads, disc, bench, duration));
  const hint = $derived(heatHint(reads, disc, bench, duration, rows, cook, check));
  const skillName = $derived(SKILLS[disc.skill]?.name ?? disc.skill);

  /** Tick marks along the axis, every other unit. */
  const ticks = $derived(Array.from({ length: Math.floor(max / 2) + 1 }, (_, i) => i * 2));

  /** The lane's width in pixels, to tell which cook-time windows have room for their name. */
  let areaWidth = $state(320);
  const labelOf = (w: CookWindow) => w.outcome?.name ?? 'no dish';
  /** About 6.4 px a character at the window label's size, plus its padding. */
  const roomy = (w: CookWindow) => ((w.to - w.from) / max) * areaWidth >= labelOf(w).length * 6.4 + 12;

  const pct = (units: number) => `${((units / max) * 100).toFixed(2)}%`;
  const units1 = (n: number) => n.toFixed(1);
  const plain = (n: number) => String(Math.round(n * 10) / 10);

  /** A window's colour: shorter than the default dish, the default, or longer. */
  const windowColour: Record<CookWindow['side'], string> = {
    before: 'var(--pool-focus)',
    default: 'var(--color-accent)',
    after: 'var(--pool-hp)',
  };

  /** The same as text (the old `windowInk`): a pool fill read as text takes its -ink token. */
  const windowInk: Record<CookWindow['side'], string> = {
    before: 'var(--pool-focus-ink)',
    default: 'var(--color-accent)',
    after: 'var(--pool-hp-ink)',
  };

  const gradeName = (id: string, quality: QualityTier) => `${QUALITY_TIERS[quality].name} ${MATERIALS[id]?.name ?? id}`;
</script>

{#snippet playhead()}
  {#if elapsed !== null}
    <i class="ht-elapsed" style:width={pct(Math.min(elapsed, max))}></i>
    <i class="ht-playhead" style:left={pct(Math.min(elapsed, max))}></i>
  {/if}
{/snippet}

<div class="heat-track" style:--ht-steps={max / 2}>
  <div class="ht-row ht-axis">
    <span class="ht-name ht-dim">Cook time, in units</span>
    <div class="ht-area" bind:clientWidth={areaWidth}>
      <i class="ht-after" style:left={pct(duration)}></i>
      {#each ticks as t (t)}
        <b class="ht-tick" style:left={pct(t)}>{t}</b>
      {/each}
      {@render playhead()}
    </div>
    <span class="ht-tail"></span>
  </div>

  {#each rows as row (row.slot.id)}
    <div class="ht-row" class:ht-locked={row.locked}>
      <div class="ht-name">
        {#if row.part}
          <span class="ht-line"><span class="ht-clip">{gradeName(row.part.id, row.part.quality)}</span>{@render mark(row.slot)}</span>
          <small class="ht-dim">{row.slot.name} · unit {plain(row.entry)}</small>
        {:else}
          <span class="ht-line"
            ><span class="ht-clip" class:ht-dim={row.locked}>{row.slot.name}</span>{#if !row.locked}{@render mark(row.slot)}{/if}</span
          >
          <small class="ht-dim">enters at unit {plain(row.entry)}</small>
        {/if}
      </div>
      <div class="ht-area ht-grid">
        <i class="ht-after" style:left={pct(duration)}></i>
        {#each row.zones as z (z.kind + z.from)}
          <i class="ht-zone ht-{z.kind}" style:left={pct(z.from)} style:width={pct(z.to - z.from)}></i>
        {/each}
        {#if row.part}<i class="ht-end" style:left={pct(duration)}></i>{/if}
        {@render playhead()}
        <div class="ht-cell" style:left={pct(row.entry)}>
          {#if row.locked}
            <span class="ht-lock" aria-label="{row.slot.name}: locked">🔒</span>
          {:else}
            {@render cell(row.slot)}
          {/if}
        </div>
      </div>
      <div class="ht-tail">
        {#if row.locked}
          <span class="ht-dim">opens at {skillName} {row.slot.unlockLevel}</span>
        {:else if row.part && row.info}
          <span
            class:ht-right={row.info.verdict === 'in its element'}
            class:ht-over={row.info.verdict === 'overcooked'}
            class:ht-under={row.info.verdict === 'undercooked'}>×{row.info.fit.toFixed(2)} {COOKED_WORDS[row.info.verdict]}</span
          >
          <span class="ht-dim ht-nowrap">{units1(row.info.exposure)} units (right: {plain(row.info.band[0])}–{plain(row.info.band[1])})</span>
        {:else}
          <span class="ht-dim">empty</span>
        {/if}
      </div>
    </div>
  {/each}

  {#each cook as c (c.tag)}
    <div class="ht-row ht-cook">
      <div class="ht-name">
        <span>{c.tag.charAt(0).toUpperCase() + c.tag.slice(1)} cook time</span>
        <small class="ht-dim">decides the dish</small>
      </div>
      <div class="ht-area ht-windows" class:ht-capped={c.windows.some((w) => !roomy(w))}>
        <i class="ht-after" style:left={pct(duration)}></i>
        {#if c.mean === null}
          <span class="ht-dim ht-hold">Put {c.tag} in a row to see its cook time.</span>
        {:else}
          {#each c.windows as w (w.from)}
            <span
              class="ht-win"
              class:ht-on={w === c.here}
              style:--c={windowColour[w.side]}
              style:--c-ink={windowInk[w.side]}
              style:left={pct(w.from)}
              style:width="calc({pct(w.to - w.from)} - 2px)"
              title="{w.outcome?.name ?? 'No dish'}: {c.tag} {windowWords(w, max)}">{#if roomy(w)}{labelOf(w)}{/if}</span
            >
          {/each}
          <!-- A window too narrow for its name is named under the strip instead of cut off. -->
          {#each c.windows.filter((w) => !roomy(w)) as w (w.from)}
            <span class="ht-cap" style:--c-ink={windowInk[w.side]} style:right="calc(100% - {pct(w.to)})">
              {labelOf(w)}: {c.tag} {windowWords(w, max)}
            </span>
          {/each}
          <i class="ht-mark" style:left={pct(c.mean)}></i>
        {/if}
        {@render playhead()}
      </div>
      <div class="ht-tail">
        {#if c.mean !== null && c.here?.outcome}
          <span>{c.here.outcome.icon} <b>{c.here.outcome.name}</b></span>
          <span class="ht-dim ht-nowrap">{units1(c.mean)} units</span>
        {:else if c.mean !== null}
          <span class="ht-dim">no dish yet · {units1(c.mean)} units</span>
        {/if}
      </div>
    </div>
  {/each}

  {#if outside.length}
    <div class="ht-row ht-outside">
      <div class="ht-name">
        <span>Outside time</span>
        <small class="ht-dim">no cook time</small>
      </div>
      <div class="ht-items">
        {#each outside as slot (slot.id)}
          <span class="ht-item">
            {@render cell(slot)}
            <small class="ht-dim">{slot.name.toLowerCase()}</small>
            {@render mark(slot)}
          </span>
        {/each}
      </div>
      <!-- What the three kinds of bar mean. It sits in the row's spare room. -->
      <div class="ht-legend ht-dim">
        <span><i class="ht-swatch ht-raw"></i> not cooked enough</span>
        <span><i class="ht-swatch ht-ready"></i> cooked right</span>
        <span><i class="ht-swatch ht-burnt"></i> overcooked</span>
      </div>
    </div>
  {/if}
</div>
<div class="ht-hint" class:ht-fix={hint.kind === 'fix'} aria-live="polite">
  <span class="ht-arrow" aria-hidden="true">▸</span>
  {hint.text}
</div>

<style>
  .heat-track {
    container-type: inline-size;
    --ht-name: 150px;
    --ht-tail: 206px;
    --ht-row: 48px;
    padding: 6px 10px 8px;
    border: var(--border);
    background: var(--color-bg);
  }

  .ht-dim {
    color: var(--color-text-dim);
  }

  .ht-nowrap {
    white-space: nowrap;
  }

  .ht-row {
    display: grid;
    grid-template-columns: var(--ht-name) minmax(0, 1fr) var(--ht-tail);
    column-gap: 10px;
    align-items: center;
    min-height: var(--ht-row);
    border-top: 1px dashed color-mix(in srgb, var(--color-border) 70%, transparent);
  }

  .ht-axis {
    min-height: 20px;
    border-top: none;
  }

  .ht-axis .ht-name {
    font-size: 11.5px;
  }

  .ht-name,
  .ht-tail {
    display: flex;
    flex-direction: column;
    gap: 1px;
    min-width: 0;
    font-size: 13px;
    line-height: 1.2;
  }

  .ht-line {
    display: flex;
    gap: var(--space-1);
    min-width: 0;
  }

  .ht-clip {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .ht-name small {
    font-size: 11.5px;
  }

  .ht-tail {
    font-size: 12.5px;
  }

  /* The lane. Everything in it is placed by percentage of the longest cook, so
     the same unit is the same x in every row and every row's line joins up. */
  .ht-area {
    position: relative;
    align-self: stretch;
    min-height: 20px;
  }

  .ht-grid {
    background: repeating-linear-gradient(
      90deg,
      color-mix(in srgb, var(--color-border) 55%, transparent) 0 1px,
      transparent 1px calc(100% / var(--ht-steps))
    );
  }

  .ht-tick {
    position: absolute;
    top: 3px;
    color: var(--color-text-dim);
    font-weight: 400;
    transform: translateX(-50%);
  }

  /* Past the end of the chosen cook: nothing happens there. */
  .ht-after {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    background: color-mix(in srgb, var(--color-bg) 70%, transparent);
    pointer-events: none;
  }

  .ht-zone {
    position: absolute;
    top: calc(50% - 6px);
    box-sizing: border-box;
    height: 12px;
  }

  .ht-raw {
    border: 1px solid var(--color-text-dim);
    background: repeating-linear-gradient(135deg, var(--color-text-dim) 0 2px, transparent 2px 4px);
  }

  .ht-ready {
    border: 1px solid var(--color-accent);
    background: var(--color-accent);
  }

  .ht-burnt {
    border: 1px solid var(--color-danger);
    background: repeating-linear-gradient(135deg, var(--color-danger) 0 2px, var(--color-bg) 2px 4px);
  }

  .ht-end {
    position: absolute;
    top: calc(50% - 11px);
    width: 3px;
    height: 22px;
    margin-left: -3px;
    background: var(--color-text);
  }

  .ht-playhead {
    position: absolute;
    top: 0;
    bottom: 0;
    z-index: 3;
    width: 2px;
    margin-left: -1px;
    background: var(--color-text);
    box-shadow: 0 0 0 1px var(--color-bg);
    pointer-events: none;
  }

  .ht-elapsed {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
    background: color-mix(in srgb, var(--color-text) 8%, transparent);
    pointer-events: none;
  }

  .ht-cell {
    position: absolute;
    top: 50%;
    z-index: 2;
    display: flex;
    transform: translateY(-50%);
  }

  .ht-lock {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    border: 1px dashed var(--color-border);
    background: repeating-linear-gradient(135deg, transparent 0 3px, var(--color-surface-raised) 3px 6px);
    color: var(--color-text-dim);
    font-size: 13px;
  }

  .ht-locked .ht-name {
    opacity: 0.8;
  }

  .ht-right {
    color: var(--color-accent);
  }

  .ht-under {
    color: var(--pool-focus-ink);
  }

  .ht-over {
    color: var(--color-danger);
  }

  /* The cook-time row: which dish each stretch of the axis makes. */
  .ht-windows {
    min-height: 40px;
  }

  .ht-windows.ht-capped {
    min-height: 56px;
  }

  .ht-cap {
    position: absolute;
    top: 34px;
    color: var(--c-ink);
    font-size: 11.5px;
    white-space: nowrap;
  }

  .ht-hold {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    font-size: 12.5px;
  }

  .ht-win {
    position: absolute;
    top: 6px;
    box-sizing: border-box;
    height: 20px;
    padding: 0 5px;
    overflow: hidden;
    border: 1px solid var(--c);
    background: color-mix(in srgb, var(--c) 16%, var(--color-bg));
    color: var(--c-ink);
    font-size: 12px;
    line-height: 18px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .ht-win.ht-on {
    background: color-mix(in srgb, var(--c) 45%, var(--color-bg));
    color: var(--color-text);
  }

  .ht-mark {
    position: absolute;
    top: 2px;
    z-index: 2;
    width: 2px;
    height: 28px;
    margin-left: -1px;
    background: var(--color-text);
  }

  .ht-mark::after {
    content: '▲';
    position: absolute;
    top: 25px;
    left: -4px;
    color: var(--color-text);
    font-size: 9px;
    line-height: 1;
  }

  .ht-outside {
    grid-template-columns: var(--ht-name) auto minmax(0, 1fr);
    padding: 4px 0;
  }

  .ht-items {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 22px;
  }

  .ht-item {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .ht-legend {
    display: flex;
    flex-direction: column;
    gap: 1px;
    justify-self: end;
    font-size: 11.5px;
    line-height: 1.25;
  }

  .ht-swatch {
    display: inline-block;
    box-sizing: border-box;
    width: 16px;
    height: 9px;
    margin-right: 3px;
    vertical-align: -1px;
  }

  .ht-hint {
    min-height: 2.9em;
    margin-top: 6px;
    font-size: 13px;
    line-height: 1.4;
  }

  .ht-arrow {
    color: var(--color-text-dim);
  }

  .ht-fix .ht-arrow {
    color: var(--pool-focus-ink);
  }

  /* A narrow bench: the right-hand text drops under its row. */
  @container (max-width: 560px) {
    .ht-row {
      grid-template-columns: 7.6em minmax(0, 1fr);
    }

    .ht-row > .ht-tail {
      grid-column: 1 / -1;
      flex-direction: row;
      flex-wrap: wrap;
      gap: 2px 8px;
      padding-bottom: 4px;
    }

    .ht-axis > .ht-tail {
      display: none;
    }

    .ht-windows.ht-capped {
      min-height: 0;
      padding-top: 40px;
    }

    .ht-cap {
      position: static;
      display: block;
    }

    .ht-outside {
      grid-template-columns: 7.6em minmax(0, 1fr);
    }

    .ht-legend {
      grid-column: 1 / -1;
      flex-direction: row;
      flex-wrap: wrap;
      gap: 2px 14px;
      justify-self: start;
    }
  }
</style>
