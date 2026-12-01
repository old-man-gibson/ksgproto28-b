<script lang="ts">
  import type { DisciplineDef } from '../benches';
  import { gradedUnitPrice, MATERIALS, QUALITY_TIERS, type QualityTier } from '../materials';
  import { SKILLS } from '../skills';
  import { ink } from '../../ui/ink';
  import {
    COOKED_WORDS,
    exposureInfo,
    gapSentence,
    gradeText,
    JUDGEMENT_CAP,
    JUDGEMENT_WORDS,
    ledgerSummary,
    rulerBlocks,
    rulerPct,
    scoreText,
    tierFor,
    type CookCheck,
    type CookLedger,
  } from './index';

  /**
   * Where a dish's grade comes from. Port of old `ui/lib/GradeLedger.svelte`.
   * Closed it is one line, "Fine · 2.11 · Superb 0.39 short"; open it shows
   * the tier ruler with the score on it, what each part adds, the skill
   * bonus, the cut bonus, and what the dish does once eaten and sells for.
   * Every number is `cookLedger`'s: the grade the bench promises is `tierFor`
   * of this same score, so the two cannot differ.
   *
   * It reads no game state. What the old one read from the state comes in as
   * props: `level` (the skill level the ledger was worked at), `goldGain` (for
   * the sell price) and `foodLines` (what eating does at a grade).
   */
  interface Props {
    disc: DisciplineDef;
    ledger: CookLedger;
    /** The bench's preview (`previewCook`): the dish and its grade range. */
    dish: CookCheck;
    /** The bench's skill level, the one `cookLedger` was worked at. */
    level: number;
    /** The `goldGain` stat: the "Sells for" line is `gradedUnitPrice` at it. */
    goldGain: number;
    /** What the dish does once eaten at a grade, one line per effect. The old `foodLines`. */
    foodLines: (dishId: string, grade: QualityTier) => string[];
    /** A timed bench's chosen cook length. */
    duration?: number;
    open?: boolean;
  }

  let { disc, ledger, dish, level, goldGain, foodLines, duration, open = $bindable(false) }: Props = $props();

  const skill = $derived(SKILLS[disc.skill]?.name ?? disc.skill);
  const blocks = rulerBlocks();
  /** Columns before "adds": part and grade, and how it cooked on a timed bench. */
  const span = $derived(disc.timeline ? 3 : 2);

  const lowTier = $derived(tierFor(ledger.score[0]));
  const highTier = $derived(tierFor(ledger.score[1]));
  const sentence = $derived(gapSentence(ledger, level, skill, !!disc.timeline));

  const two = (n: number) => n.toFixed(2);
  const signed = (n: number) => `${n < 0 ? '−' : '+'}${two(Math.abs(n))}`;
  const range = (a: number, b: number) => (two(a) === two(b) ? two(a) : `${two(a)}–${two(b)}`);
  /** A grade as a CSS colour. Refuse's own colour is near-black and vanishes on the panel. */
  const tierInk = (tier: QualityTier) => (tier === 'f' ? 'var(--color-text-dim)' : ink(QUALITY_TIERS[tier].color));

  /** The dish this bench makes, when it makes a material (the cutting board does not). */
  const dishId = $derived(dish.outcome?.result.kind === 'material' ? dish.outcome.result.id : undefined);
  const grades = $derived<QualityTier[]>(
    dish.quality ? (dish.qualityHigh ? [dish.quality, dish.qualityHigh] : [dish.quality]) : [],
  );
  const eaten = $derived(dishId ? grades.map((g) => ({ grade: g, lines: foodLines(dishId, g) })) : []);
  const verb = $derived.by(() => {
    const used = dishId ? MATERIALS[dishId]?.consumable?.useVerb : undefined;
    return used === 'Drank' ? 'Drunk' : used === 'Ate' ? 'Eaten' : 'Used';
  });
  const prices = $derived(dishId ? grades.map((g) => gradedUnitPrice(dishId, g, goldGain)) : []);
  const sells = $derived(
    prices.length ? (prices[0] === prices[prices.length - 1] ? `${prices[0]}` : `${prices[0]}–${prices[prices.length - 1]}`) : '',
  );

  /** One row of the table: what is in the slot, how it cooked, what it adds. */
  const parts = $derived(
    ledger.rows.map((r) => {
      const slot = disc.slots.find((s) => s.id === r.slotId);
      const heat = slot ? exposureInfo(disc, slot, r.id, duration) : null;
      return { ...r, slotName: slot?.name ?? r.slotId, heat };
    }),
  );
</script>

{#snippet badge(tier: QualityTier)}
  <span class="badge" class:refuse={tier === 'f'} style:--tier={ink(QUALITY_TIERS[tier].color)} aria-hidden="true"
    >{tier.toUpperCase()}</span
  >
{/snippet}

<div class="ledger">
  <button type="button" class="toggle" aria-expanded={open} onclick={() => (open = !open)}>
    <span class="caret" aria-hidden="true">{open ? '▾' : '▸'}</span>
    {ledgerSummary(ledger)}
  </button>

  {#if open}
    <div class="body">
      <div class="ruler" aria-hidden="true">
        {#each blocks as b (b.tier)}
          <i
            class="block"
            class:on={b.tier === lowTier || b.tier === highTier}
            style="--c: {tierInk(b.tier)}; left: {b.left}%; width: {b.width}%"
            title={QUALITY_TIERS[b.tier].name}
          ></i>
          <span class="lbl" style="--c: {tierInk(b.tier)}; left: {b.left}%">{b.tier.toUpperCase()}</span>
          <span class="val" style="left: {b.left}%">{b.mult}</span>
        {/each}
        <i
          class="at"
          style="left: {rulerPct(ledger.score[0])}%; width: max(4px, {rulerPct(ledger.score[1]) - rulerPct(ledger.score[0])}%)"
        ></i>
      </div>
      {#if sentence}<p class="note">{sentence}</p>{/if}

      <div class="scroll">
        <table>
          <thead>
            <tr>
              <th>part</th>
              <th>grade</th>
              {#if disc.timeline}<th>cooked</th>{/if}
              <th class="num">adds</th>
            </tr>
          </thead>
          <tbody>
            {#each parts as p (p.slotId)}
              <tr>
                <td>
                  {MATERIALS[p.id]?.icon ?? ''}
                  {MATERIALS[p.id]?.name ?? p.id}
                  <small class="dim">{p.slotName.toLowerCase()}</small>
                  {#if p.tool}
                    <small class="dim own-line">Cookware counts in the grade like an ingredient.</small>
                  {/if}
                </td>
                <td class="nowrap">{@render badge(p.quality)} {QUALITY_TIERS[p.quality].name}</td>
                {#if disc.timeline}
                  <td class="nowrap">
                    {#if p.heat}
                      ×{two(p.fit)} <small class="dim">{COOKED_WORDS[p.heat.verdict]}</small>
                    {:else}
                      <span class="dim">—</span>
                    {/if}
                  </td>
                {/if}
                <td class="num">{range(p.lo, p.hi)}</td>
              </tr>
            {/each}
            <tr class="sum">
              <td colspan={span} class="dim">mean of {ledger.rows.length} part{ledger.rows.length === 1 ? '' : 's'}</td>
              <td class="num">{range(ledger.mean[0], ledger.mean[1])}</td>
            </tr>
            <tr>
              <td colspan={span}>
                + skill bonus
                <small class="dim">{skill} {level}: {JUDGEMENT_WORDS} (at most {two(JUDGEMENT_CAP)})</small>
              </td>
              <td class="num">{signed(ledger.judgement)}</td>
            </tr>
            {#if disc.favoredPrep}
              <tr>
                <td colspan={span}>
                  + cut bonus
                  <small class="dim">for ingredients cut {disc.favoredPrep}, the cut this bench favors</small>
                </td>
                <td class="num">{signed(ledger.benchFit)}</td>
              </tr>
            {/if}
            <tr class="sum score">
              <td colspan={span}>
                score
                {@render badge(lowTier)}
                {#if highTier !== lowTier}–{@render badge(highTier)}{/if}
                {gradeText(ledger)}
              </td>
              <td class="num">{scoreText(ledger)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {#each eaten as e (e.grade)}
        {#if e.lines.length}
          <p class="line">
            {verb} at {QUALITY_TIERS[e.grade].name}:
            {#each e.lines as text, i (i)}<span class="eat">{text}</span>{/each}
          </p>
        {/if}
      {/each}
      {#if sells}<p class="line dim">Sells for {sells} gold.</p>{/if}
    </div>
  {/if}
</div>

<style>
  .ledger {
    margin-top: var(--space-1);
    font-size: var(--text-sm);
  }

  /* A text line that opens, not a bar: the ledger stays out of the way until asked. */
  .toggle {
    display: block;
    width: 100%;
    height: 1.5rem;
    padding: 0;
    overflow: hidden;
    border: none;
    background: none;
    color: var(--color-text);
    font: inherit;
    line-height: 1.5rem;
    text-align: left;
    text-overflow: ellipsis;
    white-space: nowrap;
    cursor: pointer;
  }

  .toggle:hover {
    color: var(--color-accent);
  }

  .toggle:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  .caret {
    display: inline-block;
    width: 1em;
    color: var(--color-text-dim);
  }

  .body {
    margin: var(--space-1) 0 2px var(--space-1);
    padding: 2px 0 2px var(--space-3);
    border-left: 2px solid var(--color-border);
  }

  .dim {
    color: var(--color-text-dim);
  }

  .nowrap {
    white-space: nowrap;
  }

  .ruler {
    position: relative;
    height: 44px;
    margin: var(--space-1) 0 6px;
  }

  .block {
    position: absolute;
    top: 15px;
    height: 12px;
    box-sizing: border-box;
    border: 1px solid var(--c);
    background: color-mix(in srgb, var(--c) 22%, var(--color-bg));
    opacity: 0.55;
  }

  .block.on {
    opacity: 1;
    background: color-mix(in srgb, var(--c) 55%, var(--color-bg));
  }

  .lbl {
    position: absolute;
    top: 0;
    color: var(--c);
    font-size: 0.6875rem;
    font-weight: 700;
  }

  .val {
    position: absolute;
    top: 29px;
    color: var(--color-text-dim);
    font-family: var(--font-mono);
    font-size: 0.6875rem;
  }

  .at {
    position: absolute;
    top: 10px;
    z-index: 2;
    height: 22px;
    box-sizing: border-box;
    border: 1px solid var(--color-text);
    background: color-mix(in srgb, var(--color-text) 35%, transparent);
  }

  .note {
    margin: 0 0 6px;
  }

  .scroll {
    overflow-x: auto;
  }

  table {
    width: 100%;
    border-collapse: collapse;
  }

  th,
  td {
    padding: 3px var(--space-3) 3px 0;
    border-bottom: 1px solid color-mix(in srgb, var(--color-border) 60%, transparent);
    text-align: left;
    vertical-align: top;
  }

  th {
    color: var(--color-text-dim);
    font-size: 0.6875rem;
    font-weight: 400;
  }

  .num {
    padding-right: 0;
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
    text-align: right;
    white-space: nowrap;
  }

  th.num {
    font-family: inherit;
  }

  small {
    font-size: 0.6875rem;
  }

  .own-line {
    display: block;
  }

  .sum td {
    border-top: var(--border);
  }

  .score td {
    font-weight: 600;
  }

  .line {
    margin: 6px 0 0;
  }

  .eat {
    display: block;
    padding-left: 1em;
  }

  /* A grade as a letter on its tier colour. Decoration: the grade's name is beside it. */
  .badge {
    display: inline-block;
    min-width: 12px;
    padding: 0 2px;
    border: 1px solid color-mix(in srgb, var(--tier) 60%, var(--color-bg));
    background: var(--tier);
    color: var(--color-bg);
    font-size: 10px;
    font-weight: 700;
    line-height: 12px;
    text-align: center;
  }

  /* Refuse's colour is near-black; dark text on it would vanish. */
  .badge.refuse {
    border-color: var(--color-text-dim);
    color: var(--color-text);
  }

  /* A box that scrolls is a tab stop when it holds no control (Chromium): its
     focus ring sits inside it (docs/UI.md, U9b). */
  .scroll:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-inset);
  }
</style>
