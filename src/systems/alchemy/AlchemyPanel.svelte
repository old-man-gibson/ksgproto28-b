<script lang="ts">
  import Button from '../../ui/components/Button.svelte';
  import FoldedDesc from '../../ui/components/FoldedDesc.svelte';
  import GradeBadge from '../../ui/components/GradeBadge.svelte';
  import Tip from '../../ui/components/Tip.svelte';
  import { send, viewOf } from '../../ui/game.svelte';
  import { LAYER, pushOverlay } from '../../ui/overlays';
  import benches, { recallLayout, rememberLayout, slotConsumes, startBench, stopBench, type GradedStack, type Placement, type SlotDef } from '../benches';
  import { fmt, pct } from '../items';
  import { MATERIALS, QUALITY_TIERS, type MaterialsState, type QualityTier } from '../materials';
  import { RESOURCES } from '../resources';
  import CloneBenchButton from '../facet/CloneBenchButton.svelte';
  import { STATUSES } from '../statuses';
  import { ink } from '../../ui/ink';
  import alchemy, { ALCHEMY, BREW_FORMS, brewGrade, checkBrew, composeBrew, REAGENTS, sequenceOf, useFlask } from './index';

  /**
   * The Alembic and the Satchel. Port of the ordered bench of the old
   * `panels/BenchPanel.svelte` (the window a Location panel opened at an
   * Alembic) and the Satchel of the old `panels/EquipmentPanel.svelte` (UI
   * port U7).
   *
   * The strip is read left to right; a step opens its picker in the well
   * under it, which keeps one height whether a picker, the reading or the
   * hint is in it. A step's card opens from the mark under it (the old opened
   * it on hover; the step's own click opens the picker). The preview, the run
   * line and the Satchel have fixed heights: nothing moves with the tick, a
   * brew or a fight.
   */
  const view = $derived(viewOf(alchemy));
  const job = $derived.by(() => {
    const j = viewOf(benches).job;
    return j && j.discipline === ALCHEMY.id ? j : null;
  });

  /**
   * What the bench opens with: the run underway here, if there is one, else
   * the layout last left here this session (old `startingLayout`). Only steps
   * open now carry over. Read once, when the panel opens.
   */
  function startingLayout(): Placement {
    const running = viewOf(benches).job;
    const from = running && running.discipline === ALCHEMY.id ? running.placement : recallLayout(ALCHEMY.id)?.placement;
    const openIds = new Set(viewOf(alchemy).steps.filter((s) => s.open).map((s) => s.id));
    const placement: Placement = {};
    for (const [slotId, stack] of Object.entries(from ?? {})) {
      if (stack && openIds.has(slotId)) placement[slotId] = { id: stack.id, quality: stack.quality };
    }
    return placement;
  }

  let bench = $state<Placement>(startingLayout());
  /** Which step's picker is open, if any. */
  let picking = $state<string | null>(null);

  /**
   * An open picker is on the overlay stack (`src/ui/overlays.ts`), as the old
   * bench's picker: Escape puts it away. An open card, a window and the log
   * drawer take the Escape first.
   */
  const pickerOpen = $derived(picking !== null);
  $effect(() => {
    if (pickerOpen) return pushOverlay(LAYER.page, () => (picking = null));
  });

  $effect(() => rememberLayout(ALCHEMY.id, bench, null));

  const open = $derived(view.steps.filter((s) => s.open));
  const coming = $derived(view.steps.find((s) => !s.open) ?? null);
  const slotDef = (id: string): SlotDef => ALCHEMY.slots.find((s) => s.id === id)!;

  /** Held stock by reagent and grade, as the view lists it. */
  const stock = $derived.by(() => {
    const out: MaterialsState['stock'] = {};
    for (const r of view.reagents) if (r.grades.length) out[r.id] = Object.fromEntries(r.grades.map((g) => [g.quality, g.qty]));
    return out;
  });
  const held = (id: string, q: QualityTier): number => stock[id]?.[q] ?? 0;

  /** The stock the view lists, in the shape the bench check reads. */
  const reads = $derived({ level: view.level, materials: { counts: {}, stock } as MaterialsState, knowsRecipe: () => false });

  const check = $derived(checkBrew(reads, bench));
  /** The sequence as it reads now, gaps closed. */
  const sequence = $derived(sequenceOf(bench));
  /** The reading of the strip, step by step, whether or not the brew is legal yet. */
  const reading = $derived(sequence.length ? composeBrew(sequence) : null);
  /** Empty steps still get a row, so the reading keeps its height as it fills. */
  const emptySteps = $derived(Math.max(0, open.length - sequence.length));
  /** Held copies of the laid-out first step, for the run buttons (old `baseHeld`). */
  const baseHeld = $derived.by(() => {
    const base = bench[open[0]?.id ?? ''];
    return base ? held(base.id, base.quality) : 0;
  });

  function put(slotId: string, stack: GradedStack | undefined): void {
    bench = { ...bench, [slotId]: stack };
    picking = null;
  }

  /** Swap a filled step with its filled neighbour: the fastest way to try an order. */
  function shift(slotId: string, dir: -1 | 1): void {
    const filled = open.filter((s) => bench[s.id]).map((s) => s.id);
    const at = filled.indexOf(slotId);
    const to = at + dir;
    if (at < 0 || to < 0 || to >= filled.length) return;
    const other = filled[to];
    bench = { ...bench, [slotId]: bench[other], [other]: bench[slotId] };
  }

  /** Which step of the sequence a slot is, 1-based, gaps closed. */
  function stepNumber(slotId: string): number {
    let n = 0;
    for (const s of ALCHEMY.slots) {
      if (bench[s.id]) n++;
      if (s.id === slotId) return n;
    }
    return n;
  }

  /**
   * What a placed cell says about stock: how many of that grade are held, and
   * whether that covers the layout. Steps that spend the same reagent at the
   * same grade draw on one stack (old `stockNote`).
   */
  function stockNote(stack: GradedStack): { held: number; short: boolean } {
    const have = held(stack.id, stack.quality);
    const need = open.filter((s) => slotConsumes(slotDef(s.id)) && bench[s.id]?.id === stack.id && bench[s.id]?.quality === stack.quality).length;
    return { held: have, short: have < Math.max(1, need) };
  }

  /** A placed reagent's card: what it is, then what it did at this step (old `describePiece`). */
  function pieceLines(slotId: string, stack: GradedStack): { head: string; lines: string[] } {
    const grade = QUALITY_TIERS[stack.quality];
    const mat = MATERIALS[stack.id];
    const lines = [`${grade.name} · ×${grade.mult} strength`];
    const desc = REAGENTS[stack.id]?.desc;
    if (desc) lines.push(desc);
    const n = stepNumber(slotId);
    const note = reading?.notes[n - 1];
    if (note) lines.push(`Step ${n}: ${note.slice(note.indexOf(': ') + 2)}`);
    return { head: `${mat?.icon ?? '📦'} ${mat?.name ?? stack.id}`, lines };
  }

  interface Option {
    stack: GradedStack;
    icon: string;
    name: string;
    qty: number;
  }

  /** What a step may take: every held material it accepts, best grade first (old `usableIn` and `gradesHeld`). */
  const options = $derived.by((): Option[] =>
    view.reagents.flatMap((r) =>
      r.grades.map((g) => ({ stack: { id: r.id, quality: g.quality as QualityTier }, icon: MATERIALS[r.id]?.icon ?? r.icon, name: r.name, qty: g.qty })),
    ),
  );

  function run(count: number | null): void {
    send(startBench({ discipline: ALCHEMY.id, placement: bench, count }));
  }

  /** The bar's share and the run's words (old bench actions). */
  const single = $derived(!!job && job.done === 0 && job.remaining === 1);
  const runText = $derived(
    job
      ? `⏳ ${(Math.max(0, job.ticksLeft) / 10).toFixed(1)}s${
          single ? '' : ` · ${job.done}${job.remaining !== null ? ` / ${job.done + job.remaining}` : ''} done`
        }${job.batch > 1 ? ` · ×${job.batch} per pass` : ''}`
      : '',
  );

  const power = (p: number) => (p < 10 ? p.toFixed(1) : String(Math.round(p)));
  const statusName = (id: string) => STATUSES[id]?.name ?? id;
  const resourceName = (id: string) => (RESOURCES as Record<string, { name: string } | undefined>)[id]?.name ?? id;
</script>

<section class="panel" aria-label="Alchemy">
  <div class="win-head">
    <h2>{ALCHEMY.icon} {ALCHEMY.benchName ?? ALCHEMY.name} <span class="dim num">{ALCHEMY.name} · Lv {view.level}</span></h2>
    {#if ALCHEMY.desc}<FoldedDesc text={ALCHEMY.desc} />{/if}
  </div>

  {#if view.atBench}
    <!-- The strip: read left to right exactly once, so it is a line with arrows on it. -->
    <ol class="strip" aria-label="Steps, read left to right">
      {#each view.steps as step, i (step.id)}
        {@const stack = step.open ? bench[step.id] : undefined}
        {@const note = stack ? stockNote(stack) : null}
        <li class="step">
          {#if i > 0}<span class="arrow" aria-hidden="true">→</span>{/if}
          {#if step.open}
            <button
              type="button"
              class="cell"
              class:filled={!!stack}
              class:picked={picking === step.id}
              style:--tint={stack ? ink(QUALITY_TIERS[stack.quality].color) : 'var(--edge)'}
              aria-label={step.name}
              aria-expanded={picking === step.id}
              onclick={() => (picking = picking === step.id ? null : step.id)}
            >
              {#if stack}{MATERIALS[stack.id]?.icon ?? '📦'}{:else}<span class="plus">+</span>{/if}
              {#if stack}<GradeBadge tier={stack.quality} corner />{/if}
              {#if note}<span class="qty" class:short={note.short}>{note.held}</span>{/if}
            </button>
            <span class="cap">
              <span class="cap-text">{stack ? `#${stepNumber(step.id)}` : step.name}</span>
              <span class="mark">
                <Tip>
                  <span aria-label="About {step.name}">ⓘ</span>
                  {#snippet tip()}
                    {#if stack}
                      {@const info = pieceLines(step.id, stack)}
                      <div class="tip-line base">{info.head}</div>
                      <div class="tip-line sub">{step.name}</div>
                      {#each info.lines as line, k (k)}<div class="tip-line">{line}</div>{/each}
                    {:else}
                      <div class="tip-line base">{step.name}</div>
                      <div class="tip-line sub">{slotDef(step.id).optional ? 'Optional' : 'Required'} · select to fill</div>
                    {/if}
                  {/snippet}
                </Tip>
              </span>
            </span>
            <span class="nudge" class:hidden={!stack}>
              <button type="button" class="tiny" aria-label="Earlier" disabled={!stack} onclick={() => shift(step.id, -1)}>◀</button>
              <button type="button" class="tiny" aria-label="Later" disabled={!stack} onclick={() => shift(step.id, 1)}>▶</button>
            </span>
          {:else}
            <!-- A step not yet open keeps its place on the strip. -->
            <span class="cell shut" aria-label="Locked">🔒</span>
            <span class="cap"></span>
            <span class="nudge hidden"></span>
          {/if}
        </li>
      {/each}
    </ol>
    <div class="locked dim">{coming ? `🔒 ${coming.name} at Alchemy ${coming.unlockLevel}` : ''}</div>

    <!-- The well: always present and always one height, so a click on a step never moves the strip. -->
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
              {@const grade = QUALITY_TIERS[opt.stack.quality]}
              <li>
                <button type="button" class="opt" style:--tint={ink(grade.color)} aria-label="{opt.name}, {grade.name}" onclick={() => put(picking!, opt.stack)}>
                  <span class="glyph">{opt.icon}<GradeBadge tier={opt.stack.quality} corner /></span>
                  <span class="ident">
                    <span class="clip">{opt.name}</span>
                    <span class="dim clip">{grade.name} · {opt.qty} held · ×{grade.mult} strength</span>
                  </span>
                </button>
              </li>
            {/each}
          </ul>
        {:else}
          <div class="dim">Nothing you own belongs here.</div>
        {/if}
      {:else if reading}
        <!-- The idle well holds the alembic's reading: one line per step, empty steps as dashes. -->
        <ol class="notes">
          {#each reading.notes as note, i (i)}<li>{note}</li>{/each}
          {#each { length: emptySteps } as _, i (i)}<li class="ghost">—</li>{/each}
        </ol>
      {:else}
        <div class="dim">Select a step to add a reagent. Steps are read left to right.</div>
      {/if}
    </div>

    <!-- The reading's result on the face: what comes out, what it does, then the summary. -->
    <div class="card result">
      {#if check.ok && check.spec}
        {@const spec = check.spec}
        {@const kind = BREW_FORMS[spec.form]}
        <div class="preview" class:named={!!check.formula} style:--tint={ink(QUALITY_TIERS[brewGrade(spec)].color)}>
          <span class="pv-name"><b>{spec.icon} {spec.name}</b> <span class="dim">{kind.name} · {kind.verb}</span></span>
          {#if check.formula}<span class="known">known formula</span>{/if}
          <span class="odds num">
            <span>Volatility {spec.volatility.toFixed(2)}</span>
            <span>Potency {spec.potency.toFixed(2)}</span>
          </span>
        </div>
        <ul class="fx">
          {#each spec.strikes as s, i (i)}
            <!-- An oil's numbers are per blow; a flask's are the whole burst. -->
            <li>
              💥 {power(s.power)} {s.type} damage{spec.form === 'oil' ? ` per blow, ${spec.blows} blows` : kind.thrown ? ' to the front enemy, half to the rest' : ''}{s.penetration ? ` · ${pct(s.penetration)} armour pierce` : ''}{#each s.inflicts ?? [] as inf, j (j)}, inflicts {statusName(inf.id)} ×{(inf.intensity ?? 1).toFixed(2)}{/each}
            </li>
          {/each}
          {#each spec.restore as r, i (i)}<li>💚 +{Math.round(r.amount * 10) / 10} {resourceName(r.resource)}</li>{/each}
          {#each spec.grants as g, i (i)}<li>✨ {statusName(g.id)} ×{(g.intensity ?? 1).toFixed(2)} for {((g.duration as number) / 10).toFixed(0)}s</li>{/each}
          {#each spec.inflicts as inf, i (i)}
            <li>
              ☠️ Inflicts {statusName(inf.id)} ×{(inf.intensity ?? 1).toFixed(2)}{inf.duration ? ` for ${((inf.duration as number) / 10).toFixed(0)}s` : ''}{spec.form === 'fume' ? ' on every enemy' : spec.form === 'oil' ? ' per blow' : ''}
            </li>
          {/each}
          {#each spec.cures as c (c)}<li>🩹 Clears {c}</li>{/each}
          {#if !spec.strikes.length && !spec.restore.length && !spec.grants.length && !spec.inflicts.length && !spec.cures.length}
            <li class="dim">No effect. See “Not used by” below.</li>
          {/if}
          <li class="dim">Worth about {fmt(spec.value)} gold</li>
        </ul>
      {:else}
        <div class="dim">{check.reason ?? 'Lay something out to begin.'}</div>
      {/if}
      {#if reading}
        <div class="sum">{#each reading.summary as line, i (i)}<div>{line}</div>{/each}</div>
      {/if}
    </div>

    <div class="actions">
      {#if job}
        <!-- Work underway: the bar is the craft in progress, the caption the run. -->
        <div class="run" aria-label="Brewing">
          <div class="bar"><div class="fill" style:width="{(job.progress * 100).toFixed(1)}%"></div></div>
          <span class="dim num">{runText}</span>
        </div>
        <Button onclick={() => send(stopBench(undefined))}>⏹ Stop</Button>
      {:else}
        <Button variant="primary" disabled={!check.ok} onclick={() => run(1)}>{ALCHEMY.icon} {ALCHEMY.verb}</Button>
        <!-- Batch runs: the same brew, over and over, on the clock. -->
        <Button disabled={!check.ok || baseHeld < 2} onclick={() => run(Math.min(5, baseHeld))}>×{Math.min(5, Math.max(2, baseHeld))}</Button>
        <Button disabled={!check.ok || baseHeld < 2} onclick={() => run(baseHeld)}>All {baseHeld > 1 ? baseHeld : ''}</Button>
        <Button disabled={!check.ok} onclick={() => run(null)}>Keep going</Button>
        <Button onclick={() => ((bench = {}), (picking = null))}>Clear</Button>
      {/if}
    </div>
    <!-- Shadow Clone: a clone keeps brewing this layout from your stock (step 4 port F). -->
    <CloneBenchButton discipline={ALCHEMY.id} placement={bench} ok={check.ok} />
  {:else}
    <p class="card dim note">Brewing needs an Alembic: {view.benchSpots.join(', ')}.</p>
  {/if}

  <!--
    The Satchel. A flask is not stackable stock: each remembers the sequence
    that made it, so identical sequences are grouped, not merged. Which button
    a flask has is the brew's: a bomb has no drink option.
  -->
  <h2>⚗️ Satchel</h2>
  <div class="card satchel">
    <div class="dim intro">
      Flasks and Fumes are thrown and need a fight. Elixirs, Draughts, Salves and Oils work anywhere. One shared cooldown.{view.cooldown > 0
        ? ` · ready in ${view.cooldown.toFixed(1)}s`
        : ''}
    </div>
    <!-- An oil lives on the blade and is measured in blows: a line of its own, laid out when empty. -->
    <div class="coated">
      {#if view.coating}🛢️ Weapon oil: <b>{view.coating.name}</b>, {view.coating.blowsLeft} blow{view.coating.blowsLeft === 1 ? '' : 's'} left{/if}
    </div>
    <ul class="flasks" aria-label="Flasks">
      {#each view.flasks as f (f.index + ':' + f.steps.join('>'))}
        <li class="flask" style:--tint={ink(f.color)}>
          <span class="flask-name">
            <Tip>
              <span class="clip">{f.icon} {f.name}{f.qty > 1 ? ` ×${f.qty}` : ''}</span>
              {#snippet tip()}
                <div class="tip-line base">{f.icon} {f.name}</div>
                <div class="tip-line sub">{f.steps.join(' → ')}</div>
                <div class="tip-line">{f.desc}</div>
                {#each f.lines as line, i (i)}<div class="tip-line">{line}</div>{/each}
                {#if f.blocked}<div class="tip-line sub">🔒 {f.blocked}</div>{/if}
              {/snippet}
            </Tip>
          </span>
          <!-- One width for every verb: a used flask moves the rows up, and no row's box may change with it. -->
          <button type="button" class="use" disabled={f.blocked !== null} title={f.blocked ?? undefined} onclick={() => send(useFlask({ index: f.index }))}>{f.verb}</button>
        </li>
      {:else}
        <li class="dim">No flasks. Brew them at an Alembic.</li>
      {/each}
    </ul>
  </div>
</section>

<style>
  .panel {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    max-width: 48rem;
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

  .strip {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: var(--space-4);
    margin: 0;
    padding: 0 var(--space-2);
    list-style: none;
  }

  .step {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-1);
    min-width: 0;
  }

  /* The arrow sits in the gap before the step, at the cell's middle. */
  .arrow {
    position: absolute;
    top: calc(var(--tap) / 2);
    left: calc(-1 * var(--space-4));
    width: var(--space-4);
    color: var(--color-text-dim);
    text-align: center;
    transform: translateY(-50%);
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

  .cell.filled {
    border-width: 2px;
  }

  .cell.picked {
    outline: 2px solid var(--color-accent);
    outline-offset: 1px;
  }

  .cell.shut {
    border-style: dashed;
    border-color: var(--color-border);
    color: var(--color-text-dim);
    font-size: var(--text-sm);
    cursor: default;
    opacity: 0.6;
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
    font-family: var(--font-mono);
    font-size: 10px;
    line-height: 1.1;
    color: var(--color-text-dim);
  }

  .qty.short {
    color: var(--color-danger);
    font-weight: 700;
  }

  .cap {
    display: flex;
    justify-content: center;
    gap: var(--space-1);
    width: 100%;
    height: 1.4em;
    color: var(--color-text-dim);
    font-size: var(--text-sm);
    white-space: nowrap;
  }

  .cap-text {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .mark {
    flex: none;
  }

  .nudge {
    display: flex;
    gap: var(--space-1);
    height: var(--tap);
  }

  .nudge.hidden {
    visibility: hidden;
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

  .notes {
    margin: 0;
    padding-left: 1.5em;
    font-size: var(--text-sm);
  }

  .ghost {
    color: var(--color-text-dim);
  }

  .result {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    height: 13rem;
    overflow-y: auto;
  }

  .preview {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--space-1) var(--space-3);
    padding: var(--space-1) var(--space-2);
    border-left: 4px solid var(--tint);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
  }

  .pv-name {
    flex: 1 1 auto;
    min-width: 0;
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
    font-size: var(--text-sm);
  }

  .fx {
    margin: 0;
    padding-left: 1.2em;
    font-size: var(--text-sm);
  }

  .sum {
    display: flex;
    flex-direction: column;
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    align-content: flex-start;
    gap: var(--space-2);
    min-height: calc(2 * var(--tap) + var(--space-2));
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

  .satchel {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  /* Two lines whether or not the clock is running: the line never wraps into a third at this width. */
  .intro {
    height: 2.8em;
    line-height: 1.4;
    overflow: hidden;
  }

  .coated {
    height: 1.4em;
    overflow: hidden;
    font-size: var(--text-sm);
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .flasks {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    height: 16rem;
    margin: 0;
    padding: 0;
    overflow-y: auto;
    list-style: none;
  }

  .flask {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    padding: var(--space-1) var(--space-2);
    border: var(--border);
    border-left: 4px solid var(--tint);
    border-radius: var(--radius);
  }

  .flask-name {
    flex: 1;
    min-width: 0;
  }

  .use {
    flex: none;
    box-sizing: border-box;
    width: 7rem;
    min-height: var(--tap);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    font-family: var(--font-ui);
    cursor: pointer;
  }

  .tiny:disabled,
  .use:disabled {
    border-style: dashed;
    border-color: var(--text-off);
    background: transparent;
    color: var(--text-off);
    cursor: not-allowed;
    filter: grayscale(1);
    opacity: 1;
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

  @media (max-width: 640px) {
    .strip {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }

  /* The focus ring (the old shared cue; docs/UI.md, U9b). */
  button:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  /* A box that scrolls is a tab stop when it holds no control (Chromium): its
     focus ring sits inside it (docs/UI.md, U9b). */
  .well:focus-visible,
  .result:focus-visible,
  .flasks:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-inset);
  }
</style>
