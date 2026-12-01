<script lang="ts">
  import FoldedDesc from '../../ui/components/FoldedDesc.svelte';
  import Tip from '../../ui/components/Tip.svelte';
  import { send, viewOf } from '../../ui/game.svelte';
  import { spellCardLines, spellStatBits } from '../../ui/spellLines';
  import { ink } from '../../ui/ink';
  import Grimoire from '../spellcraft/Grimoire.svelte';
  import type { SpellSpec } from '../spellcraft';
  import psionic, {
    PSI_AXIS_LIST,
    PSI_QUANTITY_LIST,
    checkShapeFor,
    deriveShape,
    forgetShape,
    memorize,
    recogniseShape,
    shape as shapeCommand,
    shapeKey,
    shapeSpec,
    shapeTotal,
    type PsiAxisId,
    type PsiQuantityId,
    type PsionicShape,
  } from './index';

  /**
   * The psionic bench of the Spellcrafting Table: the wheel. Port of the old
   * Spellcraft panel's Psionic tab (UI port U6). A click on a ring sets how
   * many points an axis holds; the dials beside each axis step one point.
   * The quantities under the wheel are what the resolver reads. An axis's
   * and a quantity's card open on a click (the old opened them on hover).
   * Every block has a fixed height, so a dial turned moves nothing below it.
   *
   * Not here: the long press that opened a held shape's card on a touch
   * screen (the phone, U10); a mouse reads the shape from the chip's title.
   */
  const view = $derived(viewOf(psionic));

  let shape = $state<PsionicShape>({});
  const spent = $derived(shapeTotal(shape));
  const open = (axis: string): boolean => view.axes.includes(axis);

  /** The command's own check, against what the view states. The old `checkShape`. */
  const check = $derived(checkShapeFor({ cap: view.cap, axes: view.axes }, shape));

  // The preview reads what the shaper wears; the grimoire lists the bare shape. As the old bench.
  const reading = $derived(deriveShape(shape, view.bias));
  const preview = $derived(spent > 0 ? shapeSpec(shape, view.tier, view.bias) : null);

  /** The name waiting one tier up: a mind that found a region it cannot yet hold is told what it reaches for. */
  const outOfReach = $derived.by(() => {
    if (spent === 0) return null;
    const full = recogniseShape(shape, 12, view.bias);
    return full && (full.tier ?? 0) > view.tier ? full : null;
  });

  /** A shape that costs more focus than the mind can ever hold. */
  const tooWide = $derived.by(() => {
    const cost = preview?.focusCost ?? 0;
    return cost > view.maxFocus ? { cost, ceiling: view.maxFocus } : null;
  });

  const key = $derived(shapeKey(shape));
  const alreadyHeld = $derived(view.memorized.some((m) => m.key === key));

  /** Each quantity's bar against the widest value this mind could reach. */
  const QUANTITY_MAX: Record<PsiQuantityId, (cap: number) => number> = {
    pressure: (cap) => cap * 2,
    momentum: (cap) => cap * cap,
    inertia: (cap) => cap,
    acuity: (cap) => cap,
    awareness: (cap) => cap * cap,
    coherence: () => 3,
    purchase: (cap) => cap,
    inward: () => 1,
  };

  /** Click ring r of an axis: r points; the held ring again clears it. */
  function setAxis(axis: PsiAxisId, ring: number): void {
    if (!open(axis)) return;
    shape = { ...shape, [axis]: (shape[axis] ?? 0) === ring ? 0 : ring };
  }

  /** One point more or fewer from the dial's own buttons: the same shape the rings reach. */
  function stepAxis(axis: PsiAxisId, delta: -1 | 1): void {
    const held = shape[axis] ?? 0;
    const next = Math.max(0, Math.min(view.cap, held + delta));
    if (next !== held) shape = { ...shape, [axis]: next };
  }

  // ---- the wheel: 8 wedges, one ring per point, the labels in a lane outside the rings ----
  const TAU = Math.PI * 2;
  const R0 = 8;
  const R1 = 38;
  const LABEL_R = 44;
  const N = PSI_AXIS_LIST.length;

  function labelAt(i: number): { x: number; y: number; anchor: 'start' | 'middle' | 'end' } {
    const mid = -TAU / 4 + ((i + 0.5) * TAU) / N;
    const cos = Math.cos(mid);
    return { x: 50 + LABEL_R * cos, y: 50 + LABEL_R * Math.sin(mid), anchor: cos > 0.3 ? 'start' : cos < -0.3 ? 'end' : 'middle' };
  }

  function arcPath(i: number, ring: number, rings: number): string {
    const gap = 0.035;
    const a0 = -TAU / 4 + (i * TAU) / N + gap;
    const a1 = -TAU / 4 + ((i + 1) * TAU) / N - gap;
    const step = (R1 - R0) / rings;
    const r0 = R0 + (ring - 1) * step + 0.5;
    const r1 = R0 + ring * step - 0.5;
    const p = (a: number, r: number) => `${(50 + r * Math.cos(a)).toFixed(2)} ${(50 + r * Math.sin(a)).toFixed(2)}`;
    return `M ${p(a0, r0)} L ${p(a0, r1)} A ${r1} ${r1} 0 0 1 ${p(a1, r1)} L ${p(a1, r0)} A ${r0} ${r0} 0 0 0 ${p(a0, r0)} Z`;
  }

  const rings = $derived(Array.from({ length: view.cap }, (_, r) => r + 1));
</script>

{#snippet spellStats(spec: SpellSpec)}
  <div class="stat-row small">
    {#each spellStatBits(spec) as bit, i (i)}<span>{bit}</span>{/each}
  </div>
  {#each spellCardLines(spec) as line, i (i)}
    <div class="small spec-line">{line}</div>
  {/each}
{/snippet}

<section class="panel" aria-label="Psionic">
  <div class="head">
    <h2>🔮 Spellcrafting Table</h2>
    <span class="dim">🧠 Psionic Lv {view.level}</span>
  </div>
  <FoldedDesc text="One table for every school of magic you have unlocked. Crafted spells are added to your grimoire." />

  {#if !view.atTable}
    <p class="note dim">A shape is set at a Spellcrafting Table: {view.tables.join(', ')}.</p>
  {:else}
    <div class="small dim">
      Psionic spells are shaped by spending points on axes. Click a ring to set how many points an axis holds. The axes are inputs, not
      the spell: what you shape is read off the QUANTITIES below them — for example, mass held still is a wall and the same mass in
      motion is a hammer. Vitality sets the aim of the whole spell: turned outward that hammer is thrown, turned inward it becomes your own
      speed. Some combinations have names. Locked axes need teachers.
    </div>
    <div class="favor">
      🧠 <b>{spent}</b> points · cap {view.cap}/axis · teacher tier {view.tier || 'none'}
      <span class="aim">
        {#if spent > 0}· aimed <b>{Math.round((1 - reading.inward) * 100)}%</b> outward / <b>{Math.round(reading.inward * 100)}%</b> inward{/if}
      </span>
    </div>

    <svg class="wheel" viewBox="-20 -3 140 108" role="group" aria-label="Psionic shaping wheel">
      {#each PSI_AXIS_LIST as axis, i (axis.id)}
        {#each rings as ring (ring)}
          <path
            d={arcPath(i, ring, view.cap)}
            class="seg"
            class:held={open(axis.id) && (shape[axis.id] ?? 0) >= ring}
            class:locked={!open(axis.id)}
            style:--axis={ink(axis.color)}
            role="button"
            tabindex={open(axis.id) ? 0 : -1}
            aria-label="{axis.name} {ring}"
            onclick={() => setAxis(axis.id, ring)}
            onkeydown={(e) => e.key === 'Enter' && setAxis(axis.id, ring)}
          />
        {/each}
      {/each}
      <!-- Each wedge says what it is on the rim, and the held count reads at a glance. -->
      {#each PSI_AXIS_LIST as axis, i (axis.id)}
        {@const at = labelAt(i)}
        <text class="axis-label" class:locked={!open(axis.id)} x={at.x} y={at.y} text-anchor={at.anchor} style:--axis={ink(axis.color)}>
          <tspan>{axis.icon}</tspan>
          <tspan class="axis-name" dx="0.8">{axis.name}</tspan>
          <tspan class="axis-count" dx="1">{open(axis.id) ? (shape[axis.id] ?? 0) : '🔒'}</tspan>
        </text>
      {/each}
    </svg>

    <div class="legend">
      {#each PSI_AXIS_LIST as axis (axis.id)}
        <Tip block>
          <span class="legend-item" class:dim={!open(axis.id)}>
            <button
              type="button"
              class="dial"
              disabled={!open(axis.id) || (shape[axis.id] ?? 0) <= 0}
              aria-label="Remove a point from {axis.name}"
              onclick={() => stepAxis(axis.id, -1)}>−</button
            >
            <span class="legend-name">
              <span class="dot" style:background={ink(axis.color)}></span>
              {axis.icon} {axis.name} <b class="count">{open(axis.id) ? (shape[axis.id] ?? 0) : '🔒'}</b>
            </span>
            <button
              type="button"
              class="dial"
              disabled={!open(axis.id) || (shape[axis.id] ?? 0) >= view.cap}
              aria-label="Add a point to {axis.name}"
              onclick={() => stepAxis(axis.id, 1)}>+</button
            >
          </span>
          {#snippet tip()}
            <div class="tip-line base">{axis.icon} {axis.name}</div>
            <div class="tip-line">{axis.desc}</div>
            {#if !open(axis.id)}<div class="tip-line sub">A teacher must open this axis.</div>{/if}
          {/snippet}
        </Tip>
      {/each}
    </div>

    <!-- What the resolver reads. These move as the dials turn; every part of the working below is a function of one of them. -->
    <div class="quantities">
      {#each PSI_QUANTITY_LIST as q (q.id)}
        {@const value = reading[q.id]}
        {@const fill = Math.min(1, value / QUANTITY_MAX[q.id](view.cap))}
        <Tip block>
          <div class="quantity" class:zero={value <= 0}>
            <div class="q-head">
              <span>{q.icon} {q.name}</span>
              <b class="num">{value.toFixed(q.decimals)}</b>
            </div>
            <div class="q-bar"><div class="q-fill" style:transform="scaleX({Math.max(0, fill)})"></div></div>
          </div>
          {#snippet tip()}
            <div class="tip-line base">{q.icon} {q.name}</div>
            <div class="tip-line sub">{q.formula}</div>
            <div class="tip-line">{q.desc}</div>
          {/snippet}
        </Tip>
      {/each}
    </div>

    <div class="result" aria-live="polite" data-testid="shape-result">
      {#if check.ok && preview}
        <div class="preview">
          <b>{preview.icon} {preview.name}</b>
          {#if preview.desc}<div class="small dim">{preview.desc}</div>{/if}
          {@render spellStats(preview)}
        </div>
      {:else}
        <div class="small dim">🔒 {check.reason}</div>
      {/if}
      {#if outOfReach}
        <div class="small dim out-of-reach">
          🔒 This shape matches <b>{outOfReach.icon} {outOfReach.name}</b>, which needs a teacher to raise you to tier {outOfReach.tier} before you
          can use it.
        </div>
      {/if}
      {#if tooWide}
        <div class="small out-of-reach too-wide">
          🧠 Costs <b>{tooWide.cost.toFixed(2)}</b> focus, and your maximum focus is <b>{tooWide.ceiling}</b>. You can shape it, but it will not
          cast until Charisma raises your maximum focus.
        </div>
      {/if}
    </div>

    <!-- Shapes held in mind: getting back to an allocation you already know must not mean re-dialling eight axes. -->
    <div class="memorized">
      <div class="small dim">
        🧠 Held in mind <span class="dim">{view.memorized.length}/{view.max}</span>
        {#if view.memorized.length === 0}— memorise an allocation to switch back to it in one click.{/if}
      </div>
      <div class="mem-row">
        {#each view.memorized as mem, i (mem.key)}
          <span class="mem-chip" class:active={mem.key === key}>
            <button type="button" class="mem-load" title={mem.summary} onclick={() => (shape = { ...mem.shape })}>{mem.name}</button>
            <button type="button" class="mem-drop" title="Forget this shape" aria-label="Forget {mem.name}" onclick={() => send(forgetShape({ index: i }))}
              >×</button
            >
          </span>
        {/each}
      </div>
    </div>

    <div class="bench-actions">
      <button type="button" class="act primary" disabled={!check.ok || !!outOfReach} onclick={() => send(shapeCommand({ shape: { ...shape } }))}>🧠 Shape</button>
      <button
        type="button"
        class="act"
        disabled={!check.ok || view.memorized.length >= view.max || alreadyHeld}
        title={alreadyHeld ? 'You already hold this allocation in mind' : 'Hold this allocation in mind'}
        onclick={() => send(memorize({ shape: { ...shape } }))}
      >
        📌 Memorise
      </button>
      <button type="button" class="act" disabled={spent === 0} onclick={() => (shape = {})}>Clear</button>
    </div>
  {/if}

  <Grimoire atTable={view.atTable} tables={view.tables} />
</section>

<style>
  .panel {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    max-width: 40rem;
  }

  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--space-3);
  }

  h2 {
    margin: var(--space-2) 0 0;
    font-size: var(--text-lg);
  }

  .note {
    margin: 0;
    padding: var(--space-3);
    border: var(--border);
    border-radius: var(--radius);
    background: var(--color-surface);
  }

  /* The aim's text has a slot of its own: dialling the first point moves nothing. */
  .favor {
    font-variant-numeric: tabular-nums;
  }

  .aim {
    display: inline-block;
    min-width: 17rem;
  }

  .wheel {
    align-self: center;
    width: 380px;
    max-width: 100%;
    aspect-ratio: 140 / 108;
  }

  .seg {
    fill: var(--color-surface-raised);
    stroke: var(--color-border);
    stroke-width: 0.3;
    cursor: pointer;
  }

  .seg:hover:not(.locked) {
    fill: color-mix(in srgb, var(--axis) 35%, var(--color-surface-raised));
  }

  .seg.held {
    fill: var(--axis);
    stroke: color-mix(in srgb, var(--axis) 60%, var(--color-bg));
  }

  .seg.locked {
    fill: var(--color-surface);
    cursor: default;
    opacity: 0.5;
  }

  .seg:focus:not(:focus-visible) {
    outline: none;
  }

  .axis-label {
    font-size: 4.2px;
    fill: var(--color-text);
    dominant-baseline: middle;
    pointer-events: none;
    user-select: none;
  }

  .axis-label.locked {
    opacity: 0.45;
  }

  .axis-name {
    fill: color-mix(in srgb, var(--axis) 75%, var(--color-text));
  }

  .axis-count {
    font-weight: 700;
    fill: var(--axis);
  }

  .legend {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(168px, 1fr));
    gap: 4px 10px;
  }

  .legend-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 5px;
    font-size: var(--text-sm);
  }

  .legend-name {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    min-width: 0;
  }

  .count {
    display: inline-block;
    min-width: 1.4em;
    font-variant-numeric: tabular-nums;
  }

  .dial {
    flex: 0 0 auto;
    min-width: 32px;
    padding: 0 10px;
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    font-size: 16px;
    line-height: 1.3;
    cursor: pointer;
  }

  .dial:disabled {
    border-style: dashed;
    border-color: var(--text-off);
    background: transparent;
    color: var(--text-off);
    cursor: not-allowed;
    filter: grayscale(1);
    opacity: 1;
  }

  .dot {
    display: inline-block;
    width: 9px;
    height: 9px;
    border-radius: 50%;
  }

  .quantities {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(132px, 1fr));
    gap: 6px 12px;
  }

  .quantity {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }

  .quantity.zero {
    opacity: 0.42;
  }

  .q-head {
    display: flex;
    justify-content: space-between;
    gap: var(--space-2);
    font-size: var(--text-sm);
    white-space: nowrap;
  }

  .q-bar {
    height: 3px;
    overflow: hidden;
    border-radius: 2px;
    background: var(--color-surface-raised);
  }

  /* The bar fills by transform: its box never changes size. */
  .q-fill {
    height: 100%;
    background: var(--pool-spirit);
    transform-origin: left;
  }

  .result {
    height: 9rem;
    overflow-y: auto;
  }

  .preview {
    display: flex;
    flex-direction: column;
    gap: 3px;
    padding: var(--space-2) var(--space-3);
    border: var(--border);
    border-left: 3px solid var(--color-accent);
    border-radius: var(--radius);
  }

  .stat-row {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 12px;
    color: var(--color-text-dim);
  }

  .out-of-reach {
    margin-top: 6px;
  }

  .too-wide {
    color: var(--color-warn);
  }

  .memorized {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }

  .mem-row {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    min-height: 1.9rem;
  }

  .mem-chip {
    display: inline-flex;
    align-items: stretch;
    overflow: hidden;
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
  }

  .mem-chip.active {
    border-color: var(--color-accent);
  }

  .mem-load,
  .mem-drop {
    padding: 3px 7px;
    border: none;
    background: none;
    color: var(--color-text);
    font: inherit;
    font-size: var(--text-sm);
    cursor: pointer;
  }

  .mem-load:hover {
    background: color-mix(in srgb, var(--color-accent) 22%, transparent);
  }

  .mem-drop {
    border-left: 1px solid var(--edge);
    color: var(--color-text-dim);
  }

  .mem-drop:hover {
    background: color-mix(in srgb, var(--color-danger) 30%, transparent);
    color: var(--color-text);
  }

  .bench-actions {
    display: flex;
    gap: var(--space-2);
  }

  .act {
    min-height: var(--tap);
    padding: var(--space-2) var(--space-4);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    cursor: pointer;
  }

  .act.primary {
    border-color: var(--color-accent);
    background: var(--color-accent);
    color: var(--color-accent-text);
  }

  .act:disabled {
    border-style: dashed;
    border-color: var(--text-off);
    background: transparent;
    color: var(--text-off);
    cursor: not-allowed;
    filter: grayscale(1);
    opacity: 1;
  }

  .num {
    font-variant-numeric: tabular-nums;
  }

  .small {
    font-size: var(--text-sm);
  }

  .dim {
    color: var(--color-text-dim);
  }

  .tip-line {
    font-size: var(--text-sm);
  }

  .tip-line.base {
    font-weight: 600;
  }

  .tip-line.sub {
    margin-top: 2px;
    color: var(--color-text-dim);
  }

  /* The focus ring (the old shared cue; docs/UI.md, U9b). */
  button:focus-visible,
  .seg:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  /* The chip clips its two buttons: their ring sits inside. */
  .mem-load:focus-visible,
  .mem-drop:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-inset);
  }

  /* A box that scrolls is a tab stop when it holds no control (Chromium): its
     focus ring sits inside it (docs/UI.md, U9b). */
  .result:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-inset);
  }
</style>
