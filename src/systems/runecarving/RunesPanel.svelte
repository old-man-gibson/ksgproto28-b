<script lang="ts">
  import Button from '../../ui/components/Button.svelte';
  import FoldedDesc from '../../ui/components/FoldedDesc.svelte';
  import GradeBadge from '../../ui/components/GradeBadge.svelte';
  import Tip from '../../ui/components/Tip.svelte';
  import { send, viewOf } from '../../ui/game.svelte';
  import { LAYER, pushOverlay } from '../../ui/overlays';
  import { recallLayout, rememberLayout, slotConsumes, slotPicks, type GradedStack, type Placement, type SlotDef } from '../benches';
  import { pct, RUNE_CONTEXTS, type RuneContext } from '../items';
  import { MATERIALS, QUALITY_TIERS, type MaterialsState, type QualityTier } from '../materials';
  import { SKILLS } from '../skills';
  import {
    CONTEXT_BUTTON,
    carvedCard,
    cutsOf,
    emptyCard,
    pickOptions,
    pieceCard,
    previewCard,
    RISKY_SPLIT,
    startingPlacement,
    stationName,
    stockNote,
  } from './bench';
  import { ink } from '../../ui/ink';
  import runecarving, { carveRune, composeCarved, namedRuneFor, previewCarve, RUNE_PATTERNS, RUNECARVING } from './index';

  /**
   * The Rune Table. Port of the carving bench of the old
   * `panels/BenchPanel.svelte` (the window the old Location panel opened at
   * a Rune Table) and its window title (UI port U7b).
   *
   * The slab stands in the middle with its cuts around it, four stations at
   * the corners. A cell's click opens its picker in the well under the
   * bench, which keeps one height open or not; a second click, ✕ or Escape
   * closes it. A cell's card opens from the mark beside it (the old opened
   * it on hover; the cell's own click opens the picker). The preview's card
   * opens from a click on the preview. The well, the preview, the actions
   * and the locked line have fixed heights: nothing above the carved pile
   * moves with what is picked or carved.
   *
   * Loose runes are sold and thrown away on the Inventory panel and
   * socketed from a piece of gear's window, as the old Equipment tab did
   * (UI port U5); the carved pile here says so.
   */
  const view = $derived(viewOf(runecarving));

  /** The layout last left here this session, the open slots only. Read once, when the panel opens. */
  let bench = $state<Placement>(startingPlacement(recallLayout(RUNECARVING.id)?.placement, viewOf(runecarving).open));
  /** Which slot's picker is open, if any. */
  let picking = $state<string | null>(null);
  /** Which context the cards describe. Most runes end up in a weapon. */
  let context = $state<RuneContext>('weapon');

  $effect(() => rememberLayout(RUNECARVING.id, bench, null));

  const open = $derived(RUNECARVING.slots.filter((s) => view.open.includes(s.id)));
  /** The cuts around the slab: one above it, two below. */
  const cuts = $derived(cutsOf(open));
  const baseSlot = $derived(open.find((s) => s.role === 'base'));
  const skillName = SKILLS[RUNECARVING.skill]?.name ?? RUNECARVING.skill;

  /** A station's slots: the open non-cut slots drawn there, in bench order. */
  const slotAt = (station: string, index = 0): SlotDef | undefined => open.filter((s) => s.station === station && slotPicks(s) !== 'design')[index];

  /** Held stock by material and grade, as the view lists it. */
  const stock = $derived.by(() => {
    const out: MaterialsState['stock'] = {};
    for (const m of view.stock) out[m.id] = Object.fromEntries(m.grades.map((g) => [g.quality, g.qty]));
    return out;
  });
  const heldOf = (id: string, q: QualityTier): number => stock[id]?.[q] ?? 0;

  /** The stock the view lists, in the shape the bench check reads. */
  const reads = $derived({ level: view.level, materials: { counts: {}, stock } as MaterialsState, knowsRecipe: () => false });

  const check = $derived(previewCarve(reads, bench));
  const rune = $derived(check.ok && check.preview ? composeCarved(check.preview) : null);
  /** The layout is a named work: the preview says "known work". */
  const named = $derived(check.ok && check.preview ? !!namedRuneFor(check.preview) : false);
  const failure = $derived(check.failure ?? 0);

  const options = $derived.by(() => {
    const slot = open.find((s) => s.id === picking);
    return slot ? pickOptions(slot, view.stock, view.patterns, bench, context) : [];
  });

  function put(slotId: string, stack: GradedStack | undefined): void {
    bench = { ...bench, [slotId]: stack };
    picking = null;
  }

  function clear(): void {
    bench = {};
    picking = null;
  }

  function carve(): void {
    // A refusal is the preview's reason, logged by the command as "🔒 <reason>".
    if (!send(carveRune({ placement: bench })).ok) return;
    // What was spent leaves the bench, a split slab too; the cuts and the tool stay (old `clearConsumed`).
    const keep: Placement = {};
    for (const s of open) if (!slotConsumes(s) && bench[s.id]) keep[s.id] = bench[s.id];
    bench = keep;
  }

  /**
   * An open picker is on the overlay stack (`src/ui/overlays.ts`), as the old
   * bench's picker: Escape puts it away. An open card, a window and the log
   * drawer take the Escape first.
   */
  const pickerOpen = $derived(picking !== null);
  $effect(() => {
    if (pickerOpen) return pushOverlay(LAYER.page, () => (picking = null));
  });

  function iconOf(slot: SlotDef, held: GradedStack): string {
    if (slotPicks(slot) === 'design') return RUNE_PATTERNS[held.id]?.icon ?? '🔷';
    return MATERIALS[held.id]?.icon ?? '📦';
  }

  /** A cell's border: the grade's colour, the accent for a cut, the border when empty. */
  function tintOf(slot: SlotDef, held: GradedStack | undefined): string {
    if (!held) return 'var(--edge)';
    if (slotPicks(slot) === 'design') return 'var(--color-accent)';
    return ink(QUALITY_TIERS[held.quality].color);
  }
</script>

{#snippet cell(slot: SlotDef, big = false)}
  {@const held = bench[slot.id]}
  {@const note = stockNote(slot, held, bench, open, heldOf)}
  <button
    type="button"
    class="cell"
    class:big
    class:filled={!!held}
    class:open={picking === slot.id}
    style:--tint={tintOf(slot, held)}
    aria-label={slot.name}
    aria-expanded={picking === slot.id}
    onclick={() => (picking = picking === slot.id ? null : slot.id)}
  >
    {#if held}{iconOf(slot, held)}{:else}<span class="plus">+</span>{/if}
    {#if held && note}<GradeBadge tier={held.quality} corner />{/if}
    {#if note}<span class="qty" class:short={note.short}>{note.held}</span>{/if}
  </button>
{/snippet}

{#snippet mark(slot: SlotDef)}
  {@const held = bench[slot.id]}
  <span class="mark">
    <Tip>
      <span aria-label="About {slot.name}">ⓘ</span>
      {#snippet tip()}
        {@const info = held ? pieceCard(slot, held, bench, open, context) : emptyCard(slot)}
        <div class="tip-line base">{info.head}</div>
        <div class="tip-line sub">{info.sub}</div>
        {#each info.lines as line, i (i)}<div class="tip-line">{line}</div>{/each}
      {/snippet}
    </Tip>
  </span>
{/snippet}

{#snippet slotBox(slot: SlotDef | undefined, big = false)}
  {#if slot}
    <span class="slot-box">
      {@render cell(slot, big)}
      {@render mark(slot)}
    </span>
  {/if}
{/snippet}

{#snippet tray(station: string, count = 1)}
  {@const slots = Array.from({ length: count }, (_, i) => slotAt(station, i)).filter((s): s is SlotDef => !!s)}
  <div class="station st-{station}">
    {#if slots.length}
      <div class="cells">
        {#each slots as slot (slot.id)}{@render slotBox(slot)}{/each}
      </div>
      <!-- The caption is the slot's own name: several slots share the first one's. -->
      <span class="cap">{stationName(slots[0])}</span>
    {/if}
  </div>
{/snippet}

<section class="panel" aria-label="Runes">
  <div class="win-head">
    <h2>{RUNECARVING.icon} {RUNECARVING.benchName ?? RUNECARVING.name} <span class="dim num">{RUNECARVING.name} · Lv {view.level}</span></h2>
    {#if RUNECARVING.desc}<FoldedDesc text={RUNECARVING.desc} />{/if}
  </div>

  {#if !view.atTable}
    <p class="card dim note">Stands at: {view.tables.join(', ')}.</p>
  {:else}
    <div class="ctx-row" role="group" aria-label="Effects shown for">
      <span class="dim">Showing effects in a</span>
      {#each RUNE_CONTEXTS as c (c)}
        <Button pressed={context === c} onclick={() => (context = c)}>{CONTEXT_BUTTON[c]}</Button>
      {/each}
    </div>

    <!-- The slab in the middle with its cuts, one above and two below; a station at each corner. -->
    <div class="bench">
      {@render tray('topLeft')}
      <div class="slab">
        <div class="slab-label">{baseSlot?.name ?? ''}</div>
        {@render slotBox(cuts[0])}
        {@render slotBox(baseSlot, true)}
        <div class="lower-cuts">
          {@render slotBox(cuts[1])}
          {@render slotBox(cuts[2])}
        </div>
      </div>
      {@render tray('topRight')}
      {@render tray('bottomLeft', 2)}
      {@render tray('bottomRight')}
    </div>
    <div class="locked dim">{view.next ? `🔒 ${view.next.name} at ${skillName} ${view.next.level}` : ''}</div>

    <!-- The well: always present and always one height, so a click on a cell never moves the bench. -->
    <div class="card well">
      {#if picking}
        {@const slot = open.find((s) => s.id === picking)}
        <div class="picker-head">
          <b>{slot?.name}</b>
          <button type="button" class="tiny" onclick={() => put(picking!, undefined)}>clear</button>
          <button type="button" class="tiny" aria-label="Close" onclick={() => (picking = null)}>✕</button>
        </div>
        {#if options.length}
          <ul class="opts">
            {#each options as opt (opt.stack.id + opt.stack.quality)}
              <li>
                <button
                  type="button"
                  class="opt"
                  style:--tint={opt.grade ? ink(QUALITY_TIERS[opt.grade].color) : 'var(--color-accent)'}
                  aria-label={opt.grade ? `${opt.name}, ${QUALITY_TIERS[opt.grade].name}` : opt.name}
                  onclick={() => put(picking!, opt.stack)}
                >
                  <span class="glyph">{opt.icon}{#if opt.grade}<GradeBadge tier={opt.grade} corner />{/if}</span>
                  <span class="ident">
                    <span class="clip">{opt.name}</span>
                    {#if opt.sub}<span class="dim">{opt.sub}</span>{/if}
                    <span class="dim">{opt.line}</span>
                  </span>
                </button>
              </li>
            {/each}
          </ul>
        {:else}
          <div class="dim">Nothing you own belongs here.</div>
        {/if}
      {:else}
        <div class="dim">Select a slot to fill it.</div>
      {/if}
    </div>

    <!-- The preview: what would come out and the split chance; its card has the rest. -->
    <div class="result" aria-live="polite">
      {#if rune && check.ok}
        {@const pv = previewCard(rune, failure)}
        <Tip block>
          <div class="preview" class:named>
            <span class="pv-name"><b>{rune.icon} {rune.name}</b></span>
            {#if named}<span class="known">known work</span>{/if}
            <span class="odds num"><span class:risky={failure > RISKY_SPLIT}>💥 {pct(failure)}</span></span>
          </div>
          {#snippet tip()}
            <div class="tip-line base">{pv.head}</div>
            {#if pv.desc}<div class="tip-line">{pv.desc}</div>{/if}
            {#each pv.contexts as c (c.head)}
              <div class="tip-line sub">{c.head}</div>
              <div class="tip-line">{c.text}</div>
            {/each}
            <div class="tip-line sub">{pv.split}</div>
            <div class="tip-line total">{pv.worth}</div>
          {/snippet}
        </Tip>
      {:else}
        <div class="dim">{check.reason ?? 'Lay something out to begin.'}</div>
      {/if}
    </div>

    <div class="actions">
      <Button variant="primary" disabled={!check.ok} title={check.ok ? undefined : check.reason} onclick={carve}>
        {RUNECARVING.icon} {RUNECARVING.verb ?? 'Carve'}
      </Button>
      <Button onclick={clear}>Clear</Button>
    </div>

    {#if view.carved.length}
      <!-- The carved pile, as the old bench drew it under its buttons. -->
      <div class="carved">
        <div class="dim">Carved and unsocketed: socket them from the Equipment or Inventory panel.</div>
        <ul class="pile" aria-label="Carved runes">
          {#each view.carved as r (r.ref)}
            {@const info = carvedCard(r)}
            <li>
              <Tip block>
                <span class="cell static" style:--tint={r.quality ? ink(QUALITY_TIERS[r.quality].color) : 'var(--color-border)'} aria-label={r.name}>{r.icon}</span>
                {#snippet tip()}
                  <div class="tip-line base">{info.head}</div>
                  <div class="tip-line sub">{info.sub}</div>
                  {#each info.lines as line, i (i)}<div class="tip-line">{line}</div>{/each}
                {/snippet}
              </Tip>
            </li>
          {/each}
        </ul>
      </div>
    {/if}
  {/if}
</section>

<style>
  .panel {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    max-width: 48rem;
    min-width: 0;
  }

  .win-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--space-1) var(--space-3);
  }

  h2 {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    align-items: baseline;
    margin: var(--space-2) 0 0;
    font-size: var(--text-lg);
  }

  .card {
    box-sizing: border-box;
    padding: var(--space-3);
    border: var(--border);
    border-radius: var(--radius);
    background: var(--color-surface);
  }

  .note {
    margin: 0;
  }

  .ctx-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }

  /* Two rows of stations with the slab spanning both, down the middle. Each
     station has its own place, so a slot that opens later moves no other. */
  .bench {
    display: grid;
    grid-template-areas: 'tl slab tr' 'bl slab br';
    grid-template-columns: minmax(7rem, auto) auto minmax(7rem, auto);
    gap: var(--space-2) var(--space-5);
    align-items: center;
    justify-content: center;
    padding: var(--space-4);
    border: var(--border);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
  }

  .st-topLeft {
    grid-area: tl;
  }

  .st-topRight {
    grid-area: tr;
  }

  .st-bottomLeft {
    grid-area: bl;
  }

  .st-bottomRight {
    grid-area: br;
  }

  .slab {
    grid-area: slab;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-3) var(--space-5);
    border: var(--border);
    border-radius: 40% / 16%;
    background: var(--color-surface);
  }

  .slab-label {
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }

  .lower-cuts,
  .cells {
    display: flex;
    gap: var(--space-2);
  }

  /* The row under the slab keeps its height before the second cut opens. */
  .lower-cuts {
    min-height: var(--tap);
  }

  .station {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-1);
    min-height: calc(var(--tap) + 2em);
  }

  .cap {
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }

  .slot-box {
    display: inline-flex;
    align-items: flex-start;
    gap: 2px;
  }

  .cell {
    position: relative;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: center;
    width: var(--tap);
    height: var(--tap);
    border: 1px solid var(--tint, var(--edge));
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    font-size: var(--text-xl);
    cursor: pointer;
  }

  .cell.big {
    width: calc(var(--tap) + var(--space-4));
    height: calc(var(--tap) + var(--space-4));
  }

  .cell.filled {
    border-width: 2px;
  }

  .cell.open {
    outline: 2px solid var(--color-accent);
    outline-offset: 1px;
  }

  .cell.static {
    border-width: 2px;
    cursor: inherit;
  }

  .plus {
    color: var(--color-text-dim);
    font-size: var(--text-lg);
  }

  /* How many of that grade are held; short of the layout, in the danger colour. */
  .qty {
    position: absolute;
    right: 1px;
    bottom: 0;
    color: var(--color-text-dim);
    font-family: var(--font-mono);
    font-size: 10px;
    line-height: 1.1;
  }

  .qty.short {
    color: var(--color-danger);
    font-weight: 700;
  }

  .mark {
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }

  .locked {
    height: 1.4em;
    margin: 0;
  }

  .well {
    height: 14rem;
    overflow-y: auto;
  }

  .picker-head {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .picker-head b {
    flex: 1;
  }

  .tiny {
    min-width: var(--tap);
    min-height: var(--tap);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    cursor: pointer;
  }

  .opts {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(13rem, 1fr));
    gap: var(--space-2);
    margin: var(--space-2) 0 0;
    padding: 0;
    list-style: none;
  }

  .opt {
    display: grid;
    grid-template-columns: 2rem minmax(0, 1fr);
    align-items: center;
    gap: var(--space-2);
    box-sizing: border-box;
    width: 100%;
    height: 100%;
    min-height: var(--tap);
    padding: var(--space-1) var(--space-2);
    border: 1px solid var(--edge);
    border-left: 4px solid var(--tint);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .glyph {
    position: relative;
    font-size: var(--text-lg);
    text-align: center;
  }

  .ident {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  .clip {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* One height for the preview line or the reason, two lines at most. */
  .result {
    height: 3.4rem;
    overflow-y: auto;
  }

  /* One line, as the old: a long name ends in an ellipsis, so the line never changes height. */
  .preview {
    display: flex;
    align-items: baseline;
    gap: var(--space-3);
    padding: var(--space-1) var(--space-2);
    border: var(--border);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
  }

  .preview.named {
    border-color: var(--color-accent);
  }

  .pv-name {
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .known {
    flex: none;
  }

  .known {
    padding: 0 var(--space-1);
    border: 1px solid var(--color-accent);
    border-radius: var(--radius);
    color: var(--color-accent);
    font-size: var(--text-sm);
  }

  .odds {
    display: flex;
    gap: var(--space-3);
    color: var(--color-text-dim);
    font-size: var(--text-sm);
    white-space: nowrap;
  }

  .risky {
    color: var(--color-danger);
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    min-height: var(--tap);
  }

  .carved {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding-top: var(--space-2);
    border-top: var(--border);
  }

  .pile {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .pile li {
    width: var(--tap);
  }

  .num {
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
  }

  .dim {
    color: var(--color-text-dim);
    font-size: var(--text-sm);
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

  .tip-line.total {
    margin-top: 2px;
    font-weight: 600;
  }

  /* The focus ring (the old shared cue; docs/UI.md, U9b). */
  button:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  /* A box that scrolls is a tab stop when it holds no control (Chromium): its
     focus ring sits inside it (docs/UI.md, U9b). */
  .well:focus-visible,
  .result:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-inset);
  }
</style>
