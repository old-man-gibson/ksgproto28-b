<script lang="ts">
  import { untrack } from 'svelte';
  import Button from '../../ui/components/Button.svelte';
  import FoldedDesc from '../../ui/components/FoldedDesc.svelte';
  import GradeBadge from '../../ui/components/GradeBadge.svelte';
  import Tip from '../../ui/components/Tip.svelte';
  import { foodLines } from '../../ui/foodLines';
  import { onGameEvent, send, viewOf } from '../../ui/game.svelte';
  import { LAYER, pushOverlay } from '../../ui/overlays';
  import { benchAsked, takeBenchAsked } from '../../ui/panelRequest.svelte';
  import benches, {
    DISCIPLINES,
    recallLayout,
    rememberLayout,
    slotAccepts,
    slotConsumes,
    slotPicks,
    startBench,
    stopBench,
    type DisciplineDef,
    type GradedStack,
    type Placement,
    type SlotDef,
  } from '../benches';
  import CloneBenchButton from '../facet/CloneBenchButton.svelte';
  import { MATERIALS, QUALITY_TIERS, type MaterialsState, type QualityTier } from '../materials';
  import stats from '../stats';
  import CookBook from './CookBook.svelte';
  import GradeLedger from './GradeLedger.svelte';
  import HeatTrack from './HeatTrack.svelte';
  import PlateCard from './PlateCard.svelte';
  import { ink } from '../../ui/ink';
  import cooking, { bookFromView, cookLedger, exposureInfo, plateOf, PREP_LIST, PREPS, previewCook, UNIFORMITY } from './index';

  /**
   * The cooking benches: the dish benches (the stove, the grill, the oven, the
   * cold counter) and the cutting board. Port of the cooking half of the old
   * `panels/BenchPanel.svelte` and its window title (UI port U7): the bench's
   * name, the Cook's Book button and the bench's text; the recipes read; the
   * stove's cook length and its heat track (`HeatTrack.svelte`); the other
   * benches' slots around the slab; the picker well; the dish and its grade
   * ledger; the run; the plate card of the last cook here. A tab per bench at
   * the spot (the old Location panel listed each bench as its own window).
   *
   * A slot's click opens its picker; its card opens from the mark beside it
   * (the old opened it on hover). Nothing moves with the tick: the heat
   * track's playhead and the run's bar are the only moving parts.
   */
  const view = $derived(viewOf(cooking));
  const goldGain = $derived(viewOf(stats).stats.goldGain);
  const here = $derived(view.benches.filter((b) => b.here));
  /**
   * The bench whose tab is open. A bench button elsewhere (the Location
   * panel's Workbenches list, the map card's Open) opens the panel at its
   * bench, as the old opened that bench's window.
   */
  let chosen = $state<string | null>(takeBenchAsked('cooking'));
  // The same, asked for while the panel is already open (a Go & open that ends here).
  $effect(() => {
    if (benchAsked.panel !== 'cooking' || benchAsked.bench === null) return;
    untrack(() => {
      chosen = takeBenchAsked('cooking');
      picking = null;
    });
  });
  const benchId = $derived(here.find((b) => b.id === chosen)?.id ?? here[0]?.id ?? null);
  const disc = $derived<DisciplineDef | null>(benchId ? DISCIPLINES[benchId] : null);
  const benchView = $derived(view.benches.find((b) => b.id === benchId) ?? null);

  /** The run of the benches system at this bench, if any. */
  const job = $derived.by(() => {
    const j = viewOf(benches).job;
    return j && j.discipline === benchId ? j : null;
  });

  /** Per bench, the layout laid out and the cook length chosen (null: the bench's default). */
  let layouts = $state<Record<string, { placement: Placement; units: number | null }>>({});
  /** Which slot's picker is open, if any. */
  let picking = $state<string | null>(null);
  let bookOpen = $state(false);
  let ledgerOpen = $state(false);

  /**
   * An open picker is on the overlay stack (`src/ui/overlays.ts`), as the old
   * bench's picker: Escape puts it away. An open card, a window (the Cook's
   * Book) and the log drawer take the Escape first.
   */
  const pickerOpen = $derived(picking !== null);
  $effect(() => {
    if (pickerOpen) return pushOverlay(LAYER.page, () => (picking = null));
  });

  /**
   * What a bench opens with: the run underway there, if there is one, else the
   * layout last left at it this session (old `startingLayout`). Only slots
   * open now carry over, and a cook length only if the bench still offers it.
   */
  function startingLayout(d: DisciplineDef, openIds: readonly string[]): { placement: Placement; units: number | null } {
    const running = viewOf(benches).job;
    const from = running && running.discipline === d.id ? { placement: running.placement, units: running.duration } : recallLayout(d.id);
    const placement: Placement = {};
    if (!from) return { placement, units: null };
    for (const [slotId, stack] of Object.entries(from.placement)) {
      if (stack && openIds.includes(slotId)) placement[slotId] = { id: stack.id, quality: stack.quality };
    }
    const offered = from.units !== null && !!d.timeline?.options.some((o) => o.units === from.units);
    return { placement, units: offered ? from.units : null };
  }

  /** Read once per bench while the panel lives, as the old window read it once when it opened. */
  const starts = new Map<string, { placement: Placement; units: number | null }>();
  function startOf(d: DisciplineDef, openIds: readonly string[]): { placement: Placement; units: number | null } {
    let start = starts.get(d.id);
    if (!start) {
      start = startingLayout(d, openIds);
      starts.set(d.id, start);
    }
    return start;
  }

  const layout = $derived(benchId && disc && benchView ? (layouts[benchId] ?? startOf(disc, benchView.openSlots)) : { placement: {}, units: null });
  const bench = $derived(layout.placement);
  const units = $derived(disc?.timeline ? (layout.units ?? disc.timeline.default) : undefined);

  function setLayout(placement: Placement, u: number | null): void {
    if (!benchId) return;
    layouts = { ...layouts, [benchId]: { placement, units: u } };
    rememberLayout(benchId, placement, u);
  }

  /** Held stock by material and grade, as the view lists it. */
  const stock = $derived.by(() => {
    const out: MaterialsState['stock'] = {};
    for (const r of view.stock) out[r.id] = Object.fromEntries(r.grades.map((g) => [g.quality, g.qty]));
    return out;
  });
  const held = (id: string, q: QualityTier): number => stock[id]?.[q] ?? 0;
  const known = $derived(new Set(view.known));
  /** The stock the view lists, in the shape the bench check reads. */
  const reads = $derived({ level: view.level, materials: { counts: {}, stock } as MaterialsState, knowsRecipe: (id: string) => known.has(id) });
  const book = $derived(bookFromView(view.book));

  const open = $derived(disc && benchView ? disc.slots.filter((s) => benchView.openSlots.includes(s.id)) : []);
  const coming = $derived(disc && benchView?.next ? { name: disc.slots.find((s) => s.id === benchView.next!.slot)?.name ?? benchView.next.slot, level: benchView.next.level } : null);
  const check = $derived(disc ? previewCook(reads, bench, disc, units) : null);
  /** A bench that makes dishes has a plate card; the cutting board's cuts are not dishes. */
  const dishBench = $derived(!!disc && disc.skill === 'cooking' && disc.outcomes.some((o) => o.result.kind === 'material'));
  /** A timed dish bench with no picker open has nothing in the well: the heat track's hint says it. */
  const bare = $derived(dishBench && !!disc?.timeline && !picking);
  const ledger = $derived(disc && check?.ok && check.outcome?.result.kind === 'material' ? cookLedger(reads, bench, disc, units) : null);
  /** Recipe cards read for this bench: the combination each names, said back. */
  const recipesKnown = $derived(disc ? disc.outcomes.filter((o) => o.recipe && known.has(o.recipe)) : []);
  /** A bench whose outcome is a cut runs in batches. */
  const batches = $derived(!!disc && disc.outcomes.some((o) => o.result.kind === 'prepped' || o.result.kind === 'brewed'));
  const baseHeld = $derived.by(() => {
    const base = open.find((s) => s.role === 'base');
    const put = base ? bench[base.id] : undefined;
    return put ? held(put.id, put.quality) : 0;
  });

  /** Units into the cook the run at this bench has reached: the heat track's playhead. */
  const elapsed = $derived(job && disc?.timeline ? (1 - Math.max(0, job.ticksLeft) / job.ticksPer) * (job.duration ?? disc.timeline.default) : null);
  const single = $derived(!!job && job.done === 0 && job.remaining === 1);
  const runText = $derived(
    job
      ? `⏳ ${(Math.max(0, job.ticksLeft) / 10).toFixed(1)}s${
          single ? '' : ` · ${job.done}${job.remaining !== null ? ` / ${job.done + job.remaining}` : ''} done`
        }${job.batch > 1 ? ` · ×${job.batch} per pass` : ''}`
      : '',
  );

  // ---- the plate card: the last dish cooked here with this layout ----
  /** What is laid out, as one string: the card is about a cook of this layout, so a change clears it. */
  const layoutKey = $derived(
    JSON.stringify([
      benchId,
      Object.entries(bench)
        .filter(([, s]) => s)
        .map(([slot, s]) => [slot, s!.id, s!.quality])
        .sort(),
      units ?? null,
    ]),
  );
  /** Cooks heard at this bench since the layout last changed. */
  let cooks = $state(0);
  $effect(() => {
    void layoutKey;
    cooks = 0;
  });
  $effect(() =>
    onGameEvent((event) => {
      if (event.type === 'cooking/cooked' && (event.payload as { discipline: string }).discipline === benchId) cooks += 1;
    }),
  );
  const plate = $derived(dishBench && cooks > 0 && view.plate?.cooked.discipline === benchId ? plateOf(view.plate, book, cooks) : null);

  function put(slotId: string, stack: GradedStack | undefined): void {
    setLayout({ ...bench, [slotId]: stack }, layout.units);
    picking = null;
  }

  function clear(): void {
    setLayout({}, layout.units);
    picking = null;
  }

  function run(count: number | null): void {
    if (!benchId) return;
    send(startBench({ discipline: benchId, placement: bench, count, ...(units !== undefined ? { duration: units } : {}) }));
  }

  /** The base, and the other slots of the centre: one above it, two below. */
  const baseSlot = $derived(open.find((s) => s.role === 'base'));
  const cuts = $derived(open.filter((s) => s.station === 'centre' && s.role !== 'base'));
  const slotAt = (station: string, index = 0): SlotDef | undefined => open.filter((s) => s.station === station && slotPicks(s) !== 'design')[index];

  /** A tray's caption: the slot's own name, the ordinal dropped, lower case (old `stationName`). */
  const stationName = (slot: SlotDef): string => slot.name.replace(/^(First|Second|Third|Fourth)\s+/i, '').toLowerCase();

  function iconOf(slot: SlotDef, stack: GradedStack): string {
    if (slotPicks(slot) === 'design') return PREPS[stack.id]?.icon ?? '🔷';
    return MATERIALS[stack.id]?.icon ?? '📦';
  }

  function tintOf(slot: SlotDef, stack: GradedStack | undefined): string {
    if (!stack) return 'var(--edge)';
    if (slotPicks(slot) === 'design') return 'var(--color-accent)';
    return ink(QUALITY_TIERS[stack.quality].color);
  }

  /** How many of that grade are held, and whether that covers the layout (old `stockNote`). */
  function stockNote(slot: SlotDef, stack: GradedStack | undefined): { held: number; short: boolean } | null {
    if (!stack || slotPicks(slot) === 'design') return null;
    const have = held(stack.id, stack.quality);
    const need = open.filter((s) => slotConsumes(s) && bench[s.id]?.id === stack.id && bench[s.id]?.quality === stack.quality).length;
    return { held: have, short: have < Math.max(1, need) };
  }

  /** A placed piece's card: what it is, and what it puts into the dish (old `describePiece`, cooking). */
  function describePiece(d: DisciplineDef, slot: SlotDef, stack: GradedStack): { head: string; lines: string[] } {
    if (slotPicks(slot) === 'design') {
      const p = PREPS[stack.id];
      const lines = [p?.desc ?? ''].filter(Boolean);
      lines.push('Cut grade rolls from your skill, capped by the ingredient');
      return { head: `${p?.icon ?? '🔪'} ${p?.name ?? stack.id}`, lines };
    }
    const mat = MATERIALS[stack.id];
    const grade = QUALITY_TIERS[stack.quality];
    const lines = [`${grade.name} · ×${grade.mult} strength`];
    const tags = mat?.craftTags ?? [];
    // On a timed bench, when this slot enters decides what the heat does.
    const heat = exposureInfo(d, slot, stack.id, units);
    if (heat) {
      lines.push(
        heat.verdict === 'in its element'
          ? `${heat.exposure.toFixed(0)} units on the heat — in its element`
          : `${heat.exposure.toFixed(1)} units on the heat — ${heat.verdict} (×${heat.fit.toFixed(2)})`,
      );
    }
    if (slotPicks(slot) === 'tool') lines.push('Cookware counts in the dish’s grade like an ingredient, and is not used up');
    if (tags.includes('prepped')) {
      // For a cut, the grade is uniformity: how much of its worth arrives.
      const [lo, hi] = UNIFORMITY[stack.quality];
      lines.push(lo === hi ? 'Perfectly even — contributes its full worth' : `Cut evenness: contributes ${Math.round(lo * 100)}–${Math.round(hi * 100)}% of its worth`);
    }
    if (d.favoredPrep && tags.includes(d.favoredPrep)) lines.push(`The cut the ${d.benchName ?? d.name} favors: adds a cut bonus to the grade`);
    lines.push(`Tags: ${tags.join(', ')}`);
    if (mat?.consumable) lines.push('Already edible on its own');
    return { head: `${mat?.icon ?? '📦'} ${mat?.name ?? stack.id}`, lines };
  }

  interface Option {
    stack: GradedStack;
    icon: string;
    name: string;
    /** Border colour: the grade, or the accent for a design. */
    color: string;
    qty: number;
    note: string;
  }

  /** What a slot may take, whatever it draws from (old `optionsFor`). */
  function optionsFor(slot: SlotDef): Option[] {
    if (slotPicks(slot) === 'design') {
      return PREP_LIST.filter((p) => (p.minLevel ?? 0) <= view.level).map((p) => ({
        stack: { id: p.id, quality: 'c' as QualityTier },
        icon: p.icon,
        name: p.name,
        color: 'var(--color-accent)',
        qty: 0,
        note: p.desc ?? '',
      }));
    }
    return view.stock
      .filter((r) => slotAccepts(slot, r.id))
      .flatMap((r) =>
        r.grades.map((g) => ({
          stack: { id: r.id, quality: g.quality },
          icon: r.icon,
          name: r.name,
          color: QUALITY_TIERS[g.quality].color,
          qty: g.qty,
          note: QUALITY_TIERS[g.quality].name,
        })),
      );
  }

  /** An option's third line: what the grade does in this slot. The old build read a seasoning as a rune adornment ("inert"). */
  function optionLine(slot: SlotDef, opt: Option): string {
    if (slotPicks(slot) === 'design') return 'Cut grade rolls from your skill, capped by the ingredient';
    if (slot.role === 'adornment') return 'inert';
    return `×${QUALITY_TIERS[opt.stack.quality].mult} strength`;
  }
</script>

{#snippet cell(slot: SlotDef, big = false, track = false)}
  {@const stack = bench[slot.id]}
  {@const note = stockNote(slot, stack)}
  <button
    type="button"
    class="cell"
    class:big
    class:track
    class:filled={!!stack}
    class:open={picking === slot.id}
    style:--tint={tintOf(slot, stack)}
    aria-label={slot.name}
    aria-expanded={picking === slot.id}
    onclick={() => (picking = picking === slot.id ? null : slot.id)}
  >
    {#if stack}{iconOf(slot, stack)}{:else}<span class="plus">+</span>{/if}
    {#if stack && note}<GradeBadge tier={stack.quality} corner />{/if}
    {#if note}<span class="qty" class:short={note.short}>{note.held}</span>{/if}
  </button>
{/snippet}

{#snippet mark(slot: SlotDef)}
  {@const stack = bench[slot.id]}
  <span class="mark">
    <Tip>
      <span aria-label="About {slot.name}">ⓘ</span>
      {#snippet tip()}
        {#if stack && disc}
          {@const info = describePiece(disc, slot, stack)}
          <div class="tip-line base">{info.head}</div>
          <div class="tip-line sub">{slot.name}</div>
          {#each info.lines as line, i (i)}<div class="tip-line">{line}</div>{/each}
        {:else}
          <div class="tip-line base">{slot.name}</div>
          <div class="tip-line sub">{slot.optional ? 'Optional' : 'Required'} · select to fill</div>
          {#if disc?.timeline && slot.at != null && units}
            <div class="tip-line">
              Enters at unit {Math.round(slot.at * units * 10) / 10} · {Math.round((1 - slot.at) * units * 10) / 10} units on the heat
            </div>
          {/if}
        {/if}
      {/snippet}
    </Tip>
  </span>
{/snippet}

{#snippet trackCell(slot: SlotDef)}
  {@render cell(slot, false, true)}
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
      <!-- The caption is the slot's own name: the bench never needs to know a discipline's vocabulary. -->
      <span class="cap">{stationName(slots[0])}</span>
    {/if}
  </div>
{/snippet}

<section class="panel" aria-label="Kitchen">
  {#if disc && benchView && check}
    {#if here.length > 1}
      <div class="tabs" role="tablist">
        {#each here as b (b.id)}
          <button type="button" role="tab" class="tab" aria-selected={b.id === benchId} onclick={() => ((chosen = b.id), (picking = null))}>
            {b.icon} {b.benchName}
          </button>
        {/each}
      </div>
    {/if}

    <div class="win-head">
      <h2>{disc.icon} {disc.benchName ?? disc.name} <span class="dim num">{disc.name} · Lv {view.level}</span></h2>
      {#if disc.skill === 'cooking'}
        <button type="button" class="small-btn" onclick={() => (bookOpen = true)}>📒 Cook's Book</button>
      {/if}
      {#if disc.desc}<FoldedDesc text={disc.desc} />{/if}
    </div>

    {#if recipesKnown.length}
      <!-- A recipe card's whole point is the combination it names, so the bench says it back. -->
      <div class="ctx-row known-recipes">
        <span class="dim">Recipes known</span>
        {#each recipesKnown as r (r.id)}
          <span class="recipe-chip">{r.icon} {r.name}: {r.requires.map((q) => (q.count && q.count > 1 ? `${q.count}× ${q.tag}` : q.tag)).join(' + ')}</span>
        {/each}
      </div>
    {/if}

    {#if disc.timeline}
      <!-- The stove's other dial: how long the whole cook runs. -->
      <div class="ctx-row" aria-label="Cook length">
        <span class="dim">Cook for</span>
        {#each disc.timeline.options as opt (opt.units)}
          <button type="button" class="dur-btn" class:selected={units === opt.units} aria-pressed={units === opt.units} onclick={() => setLayout(bench, opt.units)}>
            {opt.name} <b>{opt.units}</b>
          </button>
        {/each}
      </div>
    {/if}

    {#if disc.timeline && units !== undefined}
      <!-- A timed bench is drawn on its time axis: one row per slot, in the order they enter the pot. -->
      <HeatTrack {disc} {bench} {reads} duration={units} {check} {elapsed} cell={trackCell} {mark} />
    {:else}
      <div class="bench">
        {@render tray('topLeft')}
        <!-- The base, with the other centre slots around it: one above, two below. -->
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
      <div class="locked dim">{coming ? `🔒 ${coming.name} at Cooking ${coming.level}` : ''}</div>
    {/if}

    <!--
      The picker's well. A dish bench with no picker open is one line (the stove:
      nothing, the heat track's hint says it), and a click on a slot opens it to its
      full height; slots are aimed at with the well shut, which is the same every time.
      The cutting board's well is always its full height.
    -->
    <div class="card well" class:idle={dishBench && !picking} class:bare>
      {#if picking}
        {@const slot = open.find((s) => s.id === picking)}
        {#if slot}
          {@const options = optionsFor(slot)}
          <div class="picker-head">
            <b>{slot.name}</b>
            <button type="button" class="tiny" onclick={() => put(slot.id, undefined)}>clear</button>
            <button type="button" class="tiny" aria-label="Close" onclick={() => (picking = null)}>✕</button>
          </div>
          {#if options.length}
            <ul class="opts">
              {#each options as opt (opt.stack.id + opt.stack.quality)}
                <li>
                  <button type="button" class="opt" style:--tint={ink(opt.color)} aria-label="{opt.name}{slotPicks(slot) === 'design' ? '' : `, ${opt.note}`}" onclick={() => put(slot.id, opt.stack)}>
                    <span class="glyph">{opt.icon}{#if slotPicks(slot) !== 'design'}<GradeBadge tier={opt.stack.quality} corner />{/if}</span>
                    <span class="ident">
                      <span class="clip">{opt.name}</span>
                      <span class="dim clip">{opt.note}{opt.qty ? ` · ${opt.qty} held` : ''}</span>
                      <span class="dim clip">{optionLine(slot, opt)}</span>
                    </span>
                  </button>
                </li>
              {/each}
            </ul>
          {:else}
            <div class="dim">Nothing you own belongs here.</div>
          {/if}
        {/if}
      {:else if !bare}
        <div class="picker-idle dim">Select a slot to fill it.</div>
      {/if}
    </div>

    <div class="result">
      {#if check.ok && check.quality}
        <!-- What comes out, and at what grade the basket earned. -->
        <div class="preview" style:--tint={ink(QUALITY_TIERS[check.quality].color)}>
          <span class="pv-name"><b>{check.outcome?.icon} {check.label}</b></span>
        </div>
        {#if ledger}
          <GradeLedger bind:open={ledgerOpen} {disc} {ledger} dish={check} level={view.level} {goldGain} {foodLines} duration={units} />
        {/if}
      {:else}
        <div class="dim">{check.reason ?? 'Lay something out to begin.'}</div>
      {/if}
    </div>

    <div class="actions">
      {#if job}
        <!-- Work underway: the bar is the craft in progress, the caption the run. -->
        <div class="run" aria-label="{benchView.benchName} at work">
          <div class="bar"><div class="fill" style:width="{(job.progress * 100).toFixed(1)}%"></div></div>
          <span class="dim num">{runText}</span>
        </div>
        <Button onclick={() => send(stopBench(undefined))}>⏹ Stop</Button>
      {:else}
        <Button variant="primary" disabled={!check.ok} onclick={() => run(1)}>{benchView.icon} {benchView.verb}</Button>
        {#if batches}
          <!-- Batch runs: the same cut, over and over, on the clock. -->
          <Button disabled={!check.ok || baseHeld < 2} onclick={() => run(Math.min(5, baseHeld))}>×{Math.min(5, Math.max(2, baseHeld))}</Button>
          <Button disabled={!check.ok || baseHeld < 2} onclick={() => run(baseHeld)}>All {baseHeld > 1 ? baseHeld : ''}</Button>
          <Button disabled={!check.ok} onclick={() => run(null)}>Keep going</Button>
        {/if}
        <Button onclick={clear}>Clear</Button>
      {/if}
    </div>
    <!-- Shadow Clone: a clone keeps working this layout from your stock (step 4 port F). -->
    {#if benchId}<CloneBenchButton discipline={benchId} placement={bench} ok={check.ok} duration={units} />{/if}

    {#if dishBench}
      <!-- Under the Cook button, not above it: nothing above Cook moves when a card appears, changes or clears. -->
      <div class="plate-slot" aria-label="Last dish">
        {#if plate}<PlateCard {plate} />{/if}
      </div>
    {/if}
  {:else}
    <h2>Kitchen <span class="dim num">Cooking · Lv {view.level}</span></h2>
    <p class="card dim note">
      Cooking needs a kitchen bench: {[...new Set(view.benches.flatMap((b) => b.spots))].join(', ') || 'none in reach'}.
    </p>
    <!-- The old Book opened from a cooking bench's window only. -->
    <button type="button" class="small-btn" disabled title="Opened at a cooking bench">🔒 📒 Cook's Book at a cooking bench</button>
  {/if}
</section>

{#if bookOpen}<CookBook {book} known={view.known} onclose={() => (bookOpen = false)} />{/if}

<style>
  .panel {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    max-width: 52rem;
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

  .tabs,
  .ctx-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }

  .tab,
  .dur-btn,
  .small-btn,
  .tiny {
    min-height: var(--tap);
    padding: 0 var(--space-3);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    cursor: pointer;
  }

  .tab[aria-selected='true'],
  .dur-btn.selected {
    border-color: var(--color-accent);
    box-shadow: inset 0 0 0 1px var(--color-accent);
  }

  .small-btn:disabled {
    border-style: dashed;
    border-color: var(--text-off);
    background: transparent;
    color: var(--text-off);
    cursor: not-allowed;
    filter: grayscale(1);
    opacity: 1;
  }

  .dur-btn b {
    margin-left: var(--space-1);
    font-family: var(--font-mono);
  }

  .recipe-chip {
    padding: 1px 6px;
    border: var(--border);
    border-radius: var(--radius);
    font-size: var(--text-sm);
  }

  /* Two rows of stations with the slab spanning both, down the middle. Each
     station has its own place, so a station that opens later moves nothing. */
  .bench {
    display: grid;
    grid-template-areas: 'tl slab tr' 'bl slab br';
    grid-template-columns: minmax(6rem, auto) auto minmax(6rem, auto);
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

  .cell.track {
    width: 40px;
    height: 40px;
    font-size: var(--text-lg);
  }

  .cell.filled {
    border-width: 2px;
  }

  .cell.open {
    outline: 2px solid var(--color-accent);
    outline-offset: 1px;
  }

  .plus {
    color: var(--color-text-dim);
    font-size: var(--text-lg);
  }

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

  .well.idle {
    height: auto;
    padding: var(--space-2) var(--space-3);
  }

  .well.bare {
    display: none;
  }

  .picker-head {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .picker-head b {
    flex: 1;
  }

  .opts {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr));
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
    width: 100%;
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

  .picker-idle {
    text-align: center;
  }

  .result {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    min-height: 2.6rem;
  }

  .preview {
    padding: var(--space-1) var(--space-2);
    border-left: 4px solid var(--tint);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    align-content: flex-start;
    gap: var(--space-2);
    min-height: var(--tap);
  }

  .run {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--space-1);
    min-width: 10rem;
  }

  .bar {
    height: 0.6rem;
    border: var(--border);
    border-radius: var(--radius);
    overflow: hidden;
  }

  .fill {
    height: 100%;
    background: var(--color-accent);
  }

  /* The card's usual height, reserved from the start: one row. */
  .plate-slot {
    min-height: 42px;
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

  /* The focus ring (the old shared cue; docs/UI.md, U9b). */
  button:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  /* A box that scrolls is a tab stop when it holds no control (Chromium): its
     focus ring sits inside it (docs/UI.md, U9b). */
  .well:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-inset);
  }
</style>
