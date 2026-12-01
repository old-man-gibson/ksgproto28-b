<script lang="ts">
  import Button from '../../ui/components/Button.svelte';
  import FoldedDesc from '../../ui/components/FoldedDesc.svelte';
  import GradeBadge from '../../ui/components/GradeBadge.svelte';
  import Tip from '../../ui/components/Tip.svelte';
  import { send, viewOf } from '../../ui/game.svelte';
  import { describeGrant, geneAbilityLines, geneArmNotes, geneModCondition, modEffective, mutagenLines, type GeneReads } from '../../ui/geneLines';
  import { ticksToTime } from '../../ui/job';
  import { LAYER, pushOverlay } from '../../ui/overlays';
  import { attrName } from '../attributes';
  import benches, { DISCIPLINES, slotAccepts, startBench, stopBench, type Placement } from '../benches';
  import CloneBenchButton from '../facet/CloneBenchButton.svelte';
  import { describeMod, fmt } from '../items';
  import { MATERIAL_LIST, QUALITY_ORDER, QUALITY_TIERS, type QualityTier } from '../materials';
  import { STAT_NAMES, type AttributeId, type ContentMod, type StatKey } from '../stats';
  import { STATUSES } from '../statuses';
  import { ink } from '../../ui/ink';
  import mutagens, {
    abilityCarries,
    armDelivery,
    capacityLimit,
    capacityUsed,
    bearerGrants,
    CENTROMERE,
    coefficientOf,
    contributionWeight,
    CULTURE_BENCH,
    cutEdge,
    damageTypeName,
    deliveredBy,
    edgeKey,
    establish,
    expressedMain,
    geneAbility,
    geneAbilityBase,
    histoneCost,
    isClamped,
    layoutOf,
    liveGrants,
    MAIN_GENES,
    MUTATIONS,
    mutagenApproach,
    nextGrade,
    placeMutagen,
    positionOf,
    previewRefine,
    pricesABlow,
    reaching,
    refineCost,
    REFINE_COPIES,
    removeMutagen,
    resolveChromosome,
    restoreEdge,
    settlingLeft,
    showsGrade,
    slotMain,
    swapBiomatterCost,
    unslotMain,
    type Chromosome,
    type MainGeneDef,
    type MutagenArm,
    type MutagenDef,
    type RoutedContribution,
  } from './index';

  /**
   * The chromosome, and the culture bench when standing at one. Port of the
   * old `panels/ChromosomePanel.svelte` and of the refining bench of the old
   * `panels/BenchPanel.svelte` (UI port U7). The panel never reports a bare
   * total: it draws the resolved route of every effect, names what each hop
   * did to it, and lights that path on the diagram when a route is clicked.
   * Every number is read from the functions the stat pipeline and the fight
   * read (`armDelivery`, `deliveredBy`, `priceGeneAbility`).
   *
   * A click opens what the old opened on hover: a route lights its path and
   * opens its card, an arm's route count opens its card, a picker row's ⓘ
   * opens what the thing does. The diagram's connections are the cut and
   * restore control, as in the old.
   */
  const view = $derived(viewOf(mutagens));
  const chromo = $derived(view.state.chromosome as Chromosome);
  const layout = $derived(layoutOf(chromo));
  const res = $derived(resolveChromosome(chromo));
  const used = $derived(capacityUsed(chromo));
  const limit = $derived(capacityLimit(view.reads));
  const biomatter = $derived(view.reads.counts.biomatter ?? 0);
  const histones = $derived(view.reads.counts.histone ?? 0);
  const geneReads = $derived<GeneReads>({
    stats: view.stats,
    formulaAttr: (a: AttributeId) => view.attrs[a] ?? 0,
  });

  /** What is open for picking: a socket, the centromere, or nothing. */
  let picking = $state<string | null>(null);
  /** The route clicked last, drawn lit on the diagram; a second click puts it out. */
  let lit = $state<RoutedContribution | null>(null);

  /**
   * An open socket picker is on the overlay stack (`src/ui/overlays.ts`), as
   * the old one: Escape puts it away. An open card, a window and the log
   * drawer take the Escape first.
   */
  const pickerOpen = $derived(picking !== null);
  $effect(() => {
    if (pickerOpen) return pushOverlay(LAYER.page, () => (picking = null));
  });

  /**
   * The centromere's four doors. None of these glyphs may be an icon a
   * mutagen also wears: they are drawn beside the sockets (old note).
   */
  const ARMS: { id: MutagenArm; name: string; icon: string }[] = [
    { id: 'special', name: 'Special', icon: '✨' },
    { id: 'active', name: 'Active', icon: '⚡' },
    { id: 'attacks', name: 'Attacks', icon: '⚔️' },
    { id: 'defenses', name: 'Defenses', icon: '🛡️' },
  ];

  const edgeState = (a: string, b: string): 'cut' | 'live' | 'open' => {
    const key = edgeKey(a, b);
    if (chromo.cut.includes(key)) return 'cut';
    return chromo.established.includes(key) ? 'live' : 'open';
  };

  const at = (node: string) => positionOf(layout, node) ?? { x: 50, y: 50 };

  /** Where a filled socket's letter badge sits: straight out from the centromere. */
  const badgeAt = (s: { x: number; y: number }) => {
    const dx = s.x - layout.centre.x;
    const dy = s.y - layout.centre.y;
    const len = Math.hypot(dx, dy) || 1;
    return { x: s.x + (dx / len) * 5.8, y: s.y + (dy / len) * 5.8 };
  };

  /** Each of the centromere's doors, just outside its circle along the edge, and the arm it opens onto. */
  const armDoors = $derived(
    layout.edges
      .filter((e) => e.arm && (e.a === CENTROMERE || e.b === CENTROMERE))
      .map((e) => {
        const outer = at(e.a === CENTROMERE ? e.b : e.a);
        const c = layout.centre;
        const dx = outer.x - c.x;
        const dy = outer.y - c.y;
        const len = Math.hypot(dx, dy) || 1;
        const OUT = 12.2;
        return {
          key: edgeKey(e.a, e.b),
          icon: ARMS.find((a) => a.id === e.arm)?.icon ?? '•',
          state: edgeState(e.a, e.b),
          x: c.x + (dx / len) * OUT,
          y: c.y + (dy / len) * OUT,
        };
      }),
  );

  /** Held stacks, one row per kind with its grades as chips, best grade first (old `held`). */
  function held(kind: 'gene' | 'mutagen'): { def: MainGeneDef | MutagenDef; grades: { quality: QualityTier; qty: number }[] }[] {
    const defs: (MainGeneDef | MutagenDef)[] = kind === 'gene' ? Object.values(MAIN_GENES) : Object.values(MUTATIONS);
    return defs
      .map((def) => {
        const stack = view.reads.stock[def.id] ?? {};
        const grades = [...QUALITY_ORDER]
          .reverse()
          .map((q) => ({ quality: q, qty: stack[q] ?? 0 }))
          .filter((g) => g.qty > 0);
        return { def, grades };
      })
      .filter((row) => row.grades.length > 0);
  }

  /** The edges one route crossed, so the diagram can light exactly that path. */
  function routeEdges(c: RoutedContribution): string[] {
    const path = [c.from, ...c.through, CENTROMERE];
    return path.slice(0, -1).map((n, i) => edgeKey(n, path[i + 1]));
  }
  const routeLit = $derived(lit ? new Set(routeEdges(lit)) : new Set<string>());
  const routeNodes = $derived(lit ? new Set([lit.from, ...lit.through]) : new Set<string>());
  const sameRoute = (a: RoutedContribution, b: RoutedContribution) => a.from === b.from && a.arm === b.arm && a.through.join('') === b.through.join('');

  /** Connections not yet paid for, with what each costs to coil. */
  const unpaid = $derived(
    layout.edges
      .filter((e) => edgeState(e.a, e.b) === 'open')
      .map((e) => ({ edge: e, key: edgeKey(e.a, e.b), cost: histoneCost(e) }))
      .sort((x, y) => x.cost - y.cost),
  );

  /** What a pickable thing does: a gene's own prose, a mutagen's lines from its record. */
  const pickerLines = (def: MainGeneDef | MutagenDef): string[] => ('genus' in def ? (def.desc ? [def.desc] : []) : mutagenLines(def as MutagenDef));

  function choose(id: string, quality: QualityTier): void {
    if (picking === CENTROMERE) send(slotMain({ id, quality }));
    else if (picking) send(placeMutagen({ socket: picking, id, quality }));
    picking = null;
  }

  function clear(socket: string): void {
    if (socket === CENTROMERE) send(unslotMain(undefined));
    else send(removeMutagen({ socket }));
    picking = null;
  }

  /** Cycle a connection: unpaid, then established, then cut, then live again. */
  function toggleEdge(a: string, b: string): void {
    const s = edgeState(a, b);
    if (s === 'open') send(establish({ a, b }));
    else if (s === 'live') send(cutEdge({ a, b }));
    else send(restoreEdge({ a, b }));
  }

  /** Ticks until the centromere can be touched again. */
  const settling = $derived(settlingLeft(view.reads));
  /** What the centromere expresses: bare when nothing is slotted, never nothing. */
  const expressed = $derived(expressedMain(chromo));
  const mainDef = $derived(MAIN_GENES[expressed.id]);
  const wearingBare = $derived(!chromo.main);
  const ability = $derived(geneAbility(chromo));
  const abilitySpec = $derived(ability?.spec.type === 'gene' ? ability.spec : null);

  /** Which stat governs the ability, and how: a resistance is amplifying, not pricing. */
  const abilityScaling = $derived.by(() => {
    const spec = ability?.spec;
    if (spec?.type !== 'gene') return null;
    if (spec.amplifiedBy) return { verb: 'Amplified by', stat: STAT_NAMES[spec.amplifiedBy as StatKey] };
    if (spec.fromStat) return { verb: 'Priced off', stat: STAT_NAMES[spec.fromStat as StatKey] };
    if (spec.fromAttr) return { verb: 'Priced off', stat: attrName(spec.fromAttr) };
    return null;
  });

  /** What the graph did to the ability: the resolved spec against the written one. */
  const abilityChanges = $derived.by(() => {
    const now = ability?.spec;
    const was = geneAbilityBase(chromo)?.spec;
    if (!now || !was || now.type !== 'gene' || was.type !== 'gene') return [];
    const out: string[] = [];
    if (now.damageType !== was.damageType) {
      const to = damageTypeName(now.damageType ?? 'bludgeoning').toLowerCase();
      out.push(was.damageType ? `re-typed to ${to} — it was ${damageTypeName(was.damageType).toLowerCase()}` : `now lands as ${to}`);
    }
    if (now.sure && !(was as { sure?: boolean }).sure) out.push('cannot be dodged');
    if (now.splashAll && !was.splashAll) out.push('carries into every flanker');
    const had = new Set((was.inflicts ?? []).map((a) => a.id));
    for (const app of now.inflicts ?? []) if (!had.has(app.id)) out.push(`now inflicts ${STATUSES[app.id]?.name ?? app.id}`);
    return out;
  });

  /** The gene's own words, split back into the arms they were written for. */
  const notes = $derived(geneArmNotes(mainDef.desc));

  /** What a nuclease rewrote: the species' prose is the species, this is yours. */
  const rekeyed = $derived.by(() => {
    const now = res.main;
    const written = MAIN_GENES[expressed.id];
    if (!now || now === written) return [];
    const out: string[] = [];
    for (const arm of ARMS) {
      const before = (written.base?.[arm.id] ?? []) as ContentMod[];
      const after = (now.base?.[arm.id] ?? []) as ContentMod[];
      for (let i = 0; i < before.length; i++) {
        if (after[i] && after[i].stat !== before[i].stat) out.push(`${describeMod(before[i])} → ${describeMod(after[i])}`);
      }
    }
    const douse = (def: MainGeneDef) => ((def.confers?.[0] as { removal?: { damageTypes?: string[] }[] } | undefined)?.removal?.[0]?.damageTypes ?? []) as string[];
    const wasDouse = douse(written);
    const nowDouse = douse(now);
    for (let i = 0; i < wasDouse.length; i++) {
      if (nowDouse[i] && nowDouse[i] !== wasDouse[i]) {
        out.push(`interrupted by ${damageTypeName(nowDouse[i] as never).toLowerCase()} instead of ${damageTypeName(wasDouse[i] as never).toLowerCase()}`);
      }
    }
    return out;
  });

  /** Capabilities in words, and whether the game reads them. */
  const live = $derived(liveGrants(chromo));
  const capabilities = $derived([...bearerGrants(chromo)].map((g) => ({ ...describeGrant(g), live: live.has(g) })));

  /** A modifier with its condition: "(while bone)". */
  const modText = (m: ContentMod) => `${describeMod(m)}${geneModCondition(m)}`;
  /** The base line, minus the zeroes: bare's six attributes are all 0 by design. */
  const liveBase = (mods: readonly ContentMod[] | undefined) => (mods ?? []).filter((m) => m.value !== 0);

  /** What the arm gives, off the function the stat pipeline reads. */
  function delivery(arm: MutagenArm) {
    const d = armDelivery(res, arm);
    // An arriving damage type is read in Active, where it re-types the ability, and nowhere else.
    const typesRead = arm === 'active' && !!abilitySpec && abilityCarries(abilitySpec).type;
    return {
      mods: d.mods,
      liveGrants: d.grants.map((g) => describeGrant(g, arm, abilitySpec)).filter((g) => g.live),
      inertGrants: d.grants.map((g) => describeGrant(g, arm, abilitySpec)).filter((g) => !g.live),
      liveTypes: typesRead ? d.types : [],
      inertTypes: typesRead ? [] : d.types,
      silent: d.silent,
    };
  }

  const routeMods = (c: RoutedContribution) => deliveredBy(c, res.ceiling);
  const weightOf = (c: RoutedContribution) => contributionWeight(c, res.ceiling);
  /** The whole path, centromere included. */
  const pathOf = (c: RoutedContribution) => [c.from, ...c.through, '◉'];

  // ---- the culture bench (old BenchPanel, a refining bench) ----
  const CULTURE = DISCIPLINES[CULTURE_BENCH];
  const SUBJECT = CULTURE.slots[0];
  const job = $derived.by(() => {
    const j = viewOf(benches).job;
    return j && j.discipline === CULTURE_BENCH ? j : null;
  });
  /** What the bench holds; read once from the run underway here, as the old bench opened. */
  function startingLayout(): Placement {
    const running = viewOf(benches).job;
    return running && running.discipline === CULTURE_BENCH ? { ...running.placement } : {};
  }
  let bench = $state<Placement>(startingLayout());
  let benchPicking = $state(false);
  // The culture bench's picker joins the stack as the old refining bench's did.
  $effect(() => {
    if (benchPicking) return pushOverlay(LAYER.page, () => (benchPicking = false));
  });
  const subject = $derived(bench.subject);
  const subjectDef = $derived(subject ? (MAIN_GENES[subject.id] ?? MUTATIONS[subject.id]) : undefined);
  const target = $derived(subject ? nextGrade(subject.quality) : null);
  const heldCopies = $derived(subject ? (view.reads.stock[subject.id]?.[subject.quality] ?? 0) : 0);
  /** The refine check of the rules, over the view's reads (old `previewRefine`). */
  const culture = $derived(view.atBench && subject ? previewRefine(view.reads, { subject }) : null);

  /** Every held gene and mutagen, best grade first (old `usableIn` for the subject slot). */
  const subjectOptions = $derived(
    MATERIAL_LIST.filter((m) => slotAccepts(SUBJECT, m.id)).flatMap((m) =>
      [...QUALITY_ORDER]
        .reverse()
        .map((q) => ({ stack: { id: m.id, quality: q }, qty: view.reads.stock[m.id]?.[q] ?? 0, name: m.name, icon: m.icon }))
        .filter((o) => o.qty > 0),
    ),
  );

  const single = $derived(!!job && job.done === 0 && job.remaining === 1);
  const runText = $derived(
    job
      ? `⏳ ${(Math.max(0, job.ticksLeft) / 10).toFixed(1)}s${
          single ? '' : ` · ${job.done}${job.remaining !== null ? ` / ${job.done + job.remaining}` : ''} done`
        }${job.batch > 1 ? ` · ×${job.batch} per pass` : ''}`
      : '',
  );
</script>

<section class="panel chromo" aria-label="Chromosome">
  <!-- Two bands: identity and capacity across the top, everything prose-shaped across the full width. -->
  <div class="head card">
    <div class="ident">
      <span class="big" class:dim={wearingBare}>{mainDef.icon}</span>
      <span class="titles">
        <b>{mainDef.name}</b>
        {#if showsGrade(expressed)}
          <span class="grade" style:color={ink(QUALITY_TIERS[expressed.quality].color)}>{QUALITY_TIERS[expressed.quality].name}</span>
        {/if}
        <div class="small dim">
          {#if wearingBare}
            No main gene is slotted. Mutagens still route into this body.
          {:else}
            Weapon coefficient ×{coefficientOf(expressed).toFixed(2)} · one route may be worth up to ×{res.ceiling.toFixed(1)} before this body stops carrying more
          {/if}
        </div>
      </span>
    </div>
    <div class="about">
      <!-- Only the unlabelled remainder: what a gene says about an arm is on that arm's card. -->
      {#if notes.rest}<div class="small gene-desc">{notes.rest}</div>{/if}
      {#if rekeyed.length}
        <div class="small changed">🧬 A nuclease rewrote you: {rekeyed.join(' · ')}</div>
      {/if}
      {#if mainDef.size || capabilities.length > 0}
        <div class="traits">
          {#if mainDef.size}
            <Tip>
              <span class="trait">📏 {mainDef.size}</span>
              {#snippet tip()}<div class="tip-line">Size decides what counts as smaller than you.</div>{/snippet}
            </Tip>
          {/if}
          {#each capabilities as cap (cap.text)}
            <span class="trait" class:cap-trait={cap.live} class:inert-trait={!cap.live}>{cap.text}{cap.live ? '' : ' · nothing reads this yet'}</span>
          {/each}
        </div>
      {/if}
      {#if ability}
        <!-- The body's tool, as the combat card states it, and how often it comes round. -->
        <div class="ability">
          <div class="ability-head">
            <b>{ability.icon} {ability.name}</b>
            <span class="small dim">⟳ every {ticksToTime(ability.spec.cooldown)}</span>
          </div>
          {#each geneAbilityLines(chromo, geneReads) as line, i (i)}<div class="small">{line}</div>{/each}
          <div class="small dim">Fires from your combat rotation like any other active — order it, condition it or switch it off in the Combat panel.</div>
          {#if abilityChanges.length}
            <div class="small changed">🧬 Your graph rewrote it: {abilityChanges.join(' · ')}</div>
          {/if}
          {#if abilityScaling}
            <div class="small reach">
              {abilityScaling.verb} your <b>{abilityScaling.stat}</b>, so anything raising that stat strengthens it, from any arm. Route a <b>type</b> into
              <b>Active</b> to re-type it, or a <b>condition</b> to make it inflict one; magnitudes routed there land as stats instead.
            </div>
          {/if}
        </div>
      {/if}
    </div>
    <div class="cap">
      <div class="cap-bar" class:over={used.total > limit}>
        <div class="cap-fill" style:width="{Math.min(100, (used.total / limit) * 100)}%"></div>
      </div>
      <div class="small num" class:dim={used.total <= limit} class:over-text={used.total > limit}>
        {used.total.toFixed(1)} / {limit.toFixed(1)} capacity · gene {used.main.toFixed(1)} · mutagens {used.mutations.toFixed(1)} · cuts {used.cuts.toFixed(1)}
      </div>
      {#if used.total > limit}
        <div class="small over-text">Over budget by {(used.total - limit).toFixed(1)}. Take something out before you can change anything else.</div>
      {/if}
    </div>
  </div>

  <div class="body">
    <div class="card diagram">
      <!-- Padded past the layout's 0-100 coordinates so the outermost sockets have room for their badges. -->
      <svg viewBox="-5 -5 110 110" role="img" aria-label="Chromosome">
        {#each layout.edges as e (edgeKey(e.a, e.b))}
          {@const s = edgeState(e.a, e.b)}
          {@const p = at(e.a)}
          {@const q = at(e.b)}
          {@const key = edgeKey(e.a, e.b)}
          <g
            class="edge-btn"
            role="button"
            tabindex="0"
            aria-label="connection {e.a} to {e.b}, {s}"
            onclick={() => toggleEdge(e.a, e.b)}
            onkeydown={(ev) => ev.key === 'Enter' && toggleEdge(e.a, e.b)}
          >
            <line class="edge-hit" x1={p.x} y1={p.y} x2={q.x} y2={q.y} />
            <line class="edge {s}" class:lit={routeLit.has(key)} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke-width={1 + e.length / 6} />
          </g>
        {/each}

        <!-- Which arm each door is: an effect lands in the arm of the edge it arrives on. -->
        {#each armDoors as door (door.key)}
          <circle class="door-disc" class:door-dim={door.state !== 'live'} cx={door.x} cy={door.y} r="3.2" />
          <text x={door.x} y={door.y} text-anchor="middle" dominant-baseline="central" font-size="4.6" class="door" class:door-dim={door.state !== 'live'}
            >{door.icon}</text
          >
        {/each}

        {#each layout.sockets as s (s.id)}
          {@const gene = chromo.placed[s.id]}
          {@const def = gene ? MUTATIONS[gene.id] : null}
          <g
            class="socket"
            class:filled={!!def}
            class:picking={picking === s.id}
            class:on-route={routeNodes.has(s.id)}
            role="button"
            tabindex="0"
            aria-label="socket {s.id}{def ? `, ${def.name}` : ', empty'}"
            onclick={() => (picking = picking === s.id ? null : s.id)}
            onkeydown={(ev) => ev.key === 'Enter' && (picking = picking === s.id ? null : s.id)}
          >
            <ellipse class="socket-hit" cx={s.x} cy={s.y} rx="5.4" ry="5.4" />
            <circle cx={s.x} cy={s.y} r="5.4" />
            {#if def}
              {@const badge = badgeAt(s)}
              <text x={s.x} y={s.y + 2} text-anchor="middle" font-size="5.5">{def.icon}</text>
              <!-- The socket's name on a filled socket too: every route is written "b → a → ◉". -->
              <circle class="tag-disc" cx={badge.x} cy={badge.y} r="2.6" />
              <text x={badge.x} y={badge.y} text-anchor="middle" dominant-baseline="central" font-size="3.2" class="tag">{s.id}</text>
            {:else}
              <text x={s.x} y={s.y + 1.8} text-anchor="middle" font-size="4" class="tag">{s.id}</text>
            {/if}
          </g>
        {/each}

        <g
          class="socket centre"
          class:filled={!wearingBare}
          class:picking={picking === CENTROMERE}
          role="button"
          tabindex="0"
          aria-label="centromere"
          onclick={() => (picking = picking === CENTROMERE ? null : CENTROMERE)}
          onkeydown={(ev) => ev.key === 'Enter' && (picking = picking === CENTROMERE ? null : CENTROMERE)}
        >
          <circle cx={layout.centre.x} cy={layout.centre.y} r="8" />
          <text x={layout.centre.x} y={layout.centre.y + 2.6} text-anchor="middle" font-size="7">{mainDef.icon}</text>
        </g>
      </svg>

      <div class="legend small dim">
        <div>
          Select a socket to fill it, the centromere for a gene, a connection to establish · cut · restore. Thicker lines are longer: a longer path
          carries more magnitude, and each socket passed through can change the effect.
        </div>
        <div>
          The four glyphs around the centromere are its <b>doors</b>: an effect lands in whichever arm it arrives through, so {ARMS.map((a) => a.icon).join(' · ')}
          mark where each connection delivers.
        </div>
      </div>
      {#if unpaid.length}
        <div class="small unpaid-row">
          <span class="dim">🧵 {fmt(histones)} histones ·</span>
          {#each unpaid as u (u.key)}
            <button type="button" class="unpaid" class:afford={histones >= u.cost} onclick={() => send(establish({ a: u.edge.a, b: u.edge.b }))}
              >{u.edge.a}–{u.edge.b} {u.cost}</button
            >
          {/each}
        </div>
      {/if}
    </div>

    <div class="side">
      {#if picking}
        {@const centre = picking === CENTROMERE}
        <div class="card picker">
          <div class="row-head">
            <b>{centre ? 'Main gene' : `Socket ${picking}`}</b>
            <!-- Emptying sits in the header: taking a mutagen back out is the most repeated action here. -->
            {#if centre ? !!chromo.main : !!chromo.placed[picking]}
              <button type="button" class="small-btn" disabled={centre && settling > 0} onclick={() => clear(picking!)}>
                {centre ? '↩ Own sequence' : '✕ Empty it'}
              </button>
            {/if}
            <button type="button" class="small-btn" onclick={() => (picking = null)}>Close</button>
          </div>
          {#if centre}
            <div class="small dim">
              {#if settling > 0}
                Settling: {(settling / 10).toFixed(0)}s left. The main gene cannot be changed again until this ends.
              {:else}
                Changing the main gene spends biomatter, then needs time to settle. You hold {fmt(biomatter)}.
              {/if}
            </div>
          {/if}
          {#each held(centre ? 'gene' : 'mutagen') as row (row.def.id)}
            <div class="opt-row">
              <span class="opt-name">
                <span class="clip">{row.def.icon} {row.def.name}</span>
                <span class="mark">
                  <Tip>
                    <span aria-label="About {row.def.name}">ⓘ</span>
                    {#snippet tip()}
                      <div class="tip-line base">{row.def.icon} {row.def.name}</div>
                      <!-- What the thing does: a gene in its own prose, a mutagen from its effect and transform. -->
                      {#each pickerLines(row.def) as line, i (i)}<div class="tip-line">{line}</div>{/each}
                      {#each row.grades as g (g.quality)}
                        {@const cost = centre ? swapBiomatterCost({ id: row.def.id, quality: g.quality }) : 0}
                        <div class="tip-line sub">
                          {QUALITY_TIERS[g.quality].name}: {fmt(g.qty)} held{cost ? ` · 🩸 ${fmt(cost)} biomatter to write` : ''}
                        </div>
                      {/each}
                    {/snippet}
                  </Tip>
                </span>
              </span>
              <span class="grades">
                {#each row.grades as g (g.quality)}
                  {@const cost = centre ? swapBiomatterCost({ id: row.def.id, quality: g.quality }) : 0}
                  {@const name = QUALITY_TIERS[g.quality].name}
                  <button
                    type="button"
                    class="grade-chip"
                    style:--tier={ink(QUALITY_TIERS[g.quality].color)}
                    disabled={centre && (settling > 0 || biomatter < cost)}
                    title="{row.def.name} — {name} · {fmt(g.qty)} held{cost ? ` · ${fmt(cost)} biomatter to write` : ''}"
                    aria-label="{row.def.name}, {name}"
                    onclick={() => choose(row.def.id, g.quality)}>{name.slice(0, 2)}<span class="qty">{g.qty}</span></button
                  >
                {/each}
              </span>
            </div>
          {:else}
            <div class="dim small">Nothing held that fits here.</div>
          {/each}
        </div>
      {/if}

      {#each ARMS as arm (arm.id)}
        {@const a = res.arms[arm.id]}
        {@const routes = reaching(res, arm.id)}
        {@const got = delivery(arm.id)}
        {@const base = liveBase(a.base)}
        <div class="card arm">
          <div class="row-head">
            <b>{arm.icon} {arm.name}</b>
            <span class="count">
              <Tip>
                <span class="small dim num">{routes.length} route{routes.length === 1 ? '' : 's'} · ×{a.weight.toFixed(2)}</span>
                {#snippet tip()}
                  <div class="tip-line base">How much is arriving here</div>
                  <div class="tip-line">
                    Every route's strength added together — distance travelled, divided evenly where paths tie, capped at the gene's ceiling of ×{res.ceiling.toFixed(1)}.
                  </div>
                  <div class="tip-line sub">It is a gauge, not a multiplier: what it does to any particular number is on the "Delivers" line below.</div>
                {/snippet}
              </Tip>
            </span>
          </div>
          <!-- What the gene says about this arm; the Active sentence is skipped when the ability above prices a blow. -->
          {#if notes.arms[arm.id] && !(arm.id === 'active' && abilitySpec && pricesABlow(abilitySpec))}
            <div class="small arm-note">{notes.arms[arm.id]}</div>
          {/if}
          {#if base.length}
            <div class="small line-base">
              <span class="label">The body itself</span>
              {#each base as m, i (i)}
                {@const now = modEffective(view.stats, m)}
                <span class="chip">{modText(m)}{#if now}<span class="now">→ {now}</span>{/if}</span>
              {/each}
            </div>
          {/if}

          {#if routes.length}
            <div class="small delivers">
              <span class="label">Delivers</span>
              {#if got.mods.length}
                {#each got.mods as m, i (i)}
                  {@const now = modEffective(view.stats, m)}
                  <span class="chip strong">{modText(m)}{#if now}<span class="now">→ {now}</span>{/if}</span>
                {/each}
              {:else}
                <span class="dim">no stat at all — {got.silent === 1 ? 'the route below carries' : `all ${got.silent} routes below carry`} only what is listed here</span>
              {/if}
            </div>
            {#if got.liveGrants.length || got.liveTypes.length}
              <div class="small grants">
                {[...got.liveTypes.map((t) => `🩸 ${damageTypeName(t).toLowerCase()} arrives — the heaviest route re-types the ability`), ...got.liveGrants.map((g) => g.text)].join(' · ')}
              </div>
            {/if}
            {#if got.inertGrants.length || got.inertTypes.length}
              <div class="small pending">
                also arriving:
                {[...got.inertGrants.map((g) => g.text.replace(/^[^ ]+ /, '')), ...got.inertTypes.map((t) => `${damageTypeName(t).toLowerCase()} damage type`)].join(' · ')}
                — carried faithfully, read by nothing {arm.id === 'active' ? 'yet' : 'in this arm'}
              </div>
            {/if}
          {/if}

          {#each routes as c (c.from + c.arm + c.through.join(''))}
            {@const path = pathOf(c)}
            {@const mods = routeMods(c)}
            <!-- The route and what it delivered are one click: it lights the path and opens the route's card. -->
            <Tip block ontoggle={(on) => (lit = on ? c : lit && sameRoute(lit, c) ? null : lit)}>
              <div class="route-block" class:lit={!!lit && sameRoute(lit, c)}>
                <div class="route">
                  <span class="path">
                    <span class="gicon">{c.gene.icon}</span>
                    {#each path as n, i (i)}{#if i > 0}<span class="hop">→</span>{/if}<span class="node" class:from={i === 0} class:centre-node={i === path.length - 1}>{n}</span>{/each}
                  </span>
                  <span class="small nums">
                    {#if c.gain !== 1}<span class="split amp">×{c.gain.toFixed(2)} amp</span>{/if}
                    {#if c.share < 1}<span class="split">half</span>{/if}
                    {#if isClamped(c, res.ceiling)}<span class="split capped">capped</span>{/if}
                    <b>×{weightOf(c).toFixed(2)}</b>
                  </span>
                </div>
                {#if mods.length}
                  <div class="small route-gives">{mods.map((m) => modText(m)).join(' · ')}</div>
                {:else}
                  <div class="small route-gives dim">carries no stat — only what is listed above</div>
                {/if}
              </div>
              {#snippet tip()}
                <div class="tip-line base">
                  {c.gene.icon} {c.gene.name} <span style:color={ink(QUALITY_TIERS[c.quality].color)}>{QUALITY_TIERS[c.quality].name}</span>
                </div>
                {#each c.notes as note, i (i)}<div class="tip-line">{note}</div>{/each}
                <div class="tip-line total">
                  ×{c.intensity.toFixed(2)} travelled{#if c.gain !== 1}&nbsp;× {c.gain.toFixed(2)} amplified{/if}{#if isClamped(c, res.ceiling)}, held to the gene's ceiling of ×{res.ceiling.toFixed(2)}{/if}{#if c.share < 1}&nbsp;× {Math.round(c.share * 100)}% of the split{/if}
                  = <b>×{weightOf(c).toFixed(2)}</b> on everything it carries
                </div>
                <div class="tip-line sub">{QUALITY_TIERS[c.quality].name} works at {Math.round(mutagenApproach(c.quality) * 100)}% strength — grade is a mutagen's only power axis.</div>
                {#each mods as m, i (i)}<div class="tip-line">{modText(m)}</div>{/each}
                {#if c.arrived.type}
                  <div class="tip-line sub">arrives as <b>{damageTypeName(c.arrived.type).toLowerCase()}</b> — nothing reads an arriving damage type yet</div>
                {/if}
                {#each c.arrived.grants ?? [] as g (g)}
                  {@const shown = describeGrant(g)}
                  <div class="tip-line">{shown.text}{shown.live ? '' : ' — nothing reads this yet'}</div>
                {/each}
                <div class="tip-line sub">{c.distance}μm over {c.hops} edge{c.hops === 1 ? '' : 's'}</div>
              {/snippet}
            </Tip>
          {:else}
            <div class="dim small">Nothing reaches this arm — no filled socket has a live path to its door.</div>
          {/each}
        </div>
      {/each}

      {#if res.stranded.length}
        <div class="card small dim">Stranded, with no live route to the centromere: {res.stranded.join(', ')}</div>
      {/if}
    </div>
  </div>

  <!-- The culture bench: the old refining bench's window, under the board. -->
  <div class="card bench">
    <div class="win-head">
      <h3>{CULTURE.icon} {CULTURE.benchName ?? CULTURE.name}</h3>
      {#if CULTURE.desc}<FoldedDesc text={CULTURE.desc} />{/if}
    </div>
    {#if !view.atBench}
      <p class="dim small note">Stands at {view.benches.length ? view.benches.map((b) => b.name).join(', ') : 'the Vivarium (not yet found)'}.</p>
    {:else}
      <div class="slab">
        <div class="slab-label">{SUBJECT.name}</div>
        <span class="slot-box">
          <button
            type="button"
            class="cell big"
            class:filled={!!subject}
            class:open={benchPicking}
            style:--tint={subject ? ink(QUALITY_TIERS[subject.quality].color) : 'var(--edge)'}
            aria-label={SUBJECT.name}
            aria-expanded={benchPicking}
            onclick={() => (benchPicking = !benchPicking)}
          >
            {#if subject && subjectDef}{subjectDef.icon}<GradeBadge tier={subject.quality} corner /><span class="cell-qty" class:short={heldCopies < 1}>{heldCopies}</span>{:else}<span class="plus">+</span>{/if}
          </button>
        </span>
      </div>

      <!-- The picker's well: one height, open or not. -->
      <div class="well">
        {#if benchPicking}
          <div class="row-head">
            <b>{SUBJECT.name}</b>
            <button type="button" class="small-btn" onclick={() => ((bench = {}), (benchPicking = false))}>clear</button>
            <button type="button" class="small-btn" aria-label="Close" onclick={() => (benchPicking = false)}>✕</button>
          </div>
          {#if subjectOptions.length}
            <ul class="opts">
              {#each subjectOptions as opt (opt.stack.id + opt.stack.quality)}
                {@const grade = QUALITY_TIERS[opt.stack.quality]}
                <li>
                  <button
                    type="button"
                    class="opt"
                    style:--tint={ink(grade.color)}
                    aria-label="{opt.name}, {grade.name}"
                    onclick={() => ((bench = { subject: opt.stack }), (benchPicking = false))}
                  >
                    <span class="glyph">{opt.icon}<GradeBadge tier={opt.stack.quality} corner /></span>
                    <span class="opt-ident"
                      ><span class="clip">{opt.name}</span><span class="dim clip">{grade.name} · {opt.qty} held · ×{grade.mult} strength</span></span
                    >
                  </button>
                </li>
              {/each}
            </ul>
          {:else}
            <div class="dim small">Nothing you own belongs here.</div>
          {/if}
        {:else}
          <div class="dim small picker-idle">Select a slot to fill it.</div>
        {/if}
      </div>

      <!-- The preview is the ladder: what is on the bench, the grade it would reach, and the two costs. -->
      <div class="result">
        {#if subject && subjectDef && target}
          {@const cost = refineCost(target)}
          <Tip block>
            <div class="preview" style:--tint={ink(QUALITY_TIERS[target].color)}>
              <span class="pv-name"><b>{subjectDef.icon} {subjectDef.name}</b> <span class="dim">{QUALITY_TIERS[subject.quality].name} → {QUALITY_TIERS[target].name}</span></span>
              <span class="odds small num">
                <span class:risky={heldCopies < REFINE_COPIES}>🧬 {heldCopies}/{REFINE_COPIES}</span>
                <span class:risky={biomatter < cost}>🩸 {fmt(cost)}</span>
              </span>
            </div>
            {#snippet tip()}
              <div class="tip-line base">{subjectDef.icon} {subjectDef.name}</div>
              <div class="tip-line sub">{REFINE_COPIES} copies of one grade become 1 copy of the next grade.</div>
              <div class="tip-line">🧬 spends {REFINE_COPIES} × {QUALITY_TIERS[subject.quality].name} — you hold {heldCopies}</div>
              <div class="tip-line">🩸 burns {fmt(cost)} biomatter — you have {fmt(biomatter)}</div>
              <div class="tip-line sub">Tier never changes; refining raises the grade only.</div>
            {/snippet}
          </Tip>
        {:else if subject && !target}
          <div class="dim small">Nothing refines past Divine.</div>
        {:else}
          <div class="dim small">Put a gene or a mutagen on the bench.</div>
        {/if}
      </div>

      <div class="actions">
        {#if job}
          <div class="run" aria-label="Refining">
            <div class="bar"><div class="fill" style:width="{(job.progress * 100).toFixed(1)}%"></div></div>
            <span class="dim small num">{runText}</span>
          </div>
          <Button onclick={() => send(stopBench(undefined))}>⏹ Stop</Button>
        {:else}
          <Button
            variant="primary"
            disabled={!culture?.ok}
            title={culture && !culture.ok ? culture.reason : undefined}
            onclick={() => send(startBench({ discipline: CULTURE_BENCH, placement: bench, count: 1 }))}>{CULTURE.icon} {CULTURE.verb}</Button
          >
          <Button onclick={() => ((bench = {}), (benchPicking = false))}>Clear</Button>
        {/if}
      </div>
      <!-- Shadow Clone: a clone keeps refining this grade from your stock (step 4 port F). -->
      <CloneBenchButton discipline={CULTURE_BENCH} placement={bench} ok={!!culture?.ok} />
    {/if}
  </div>
</section>

<style>
  .panel {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    max-width: 60rem;
  }

  .card {
    box-sizing: border-box;
    min-width: 0;
    padding: var(--space-3);
    border: var(--border);
    border-radius: var(--radius);
    background: var(--color-surface);
  }

  h3 {
    margin: 0;
    font-size: var(--text-md);
  }

  .win-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--space-1) var(--space-3);
  }

  .note {
    margin: var(--space-2) 0 0;
  }

  .small {
    font-size: var(--text-sm);
  }

  .dim {
    color: var(--color-text-dim);
  }

  .num {
    font-variant-numeric: tabular-nums;
  }

  /* Two bands: identity and capacity side by side, then the prose across the width. */
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 6px 16px;
  }

  .ident {
    display: flex;
    flex: 1 1 240px;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  .about {
    flex: 1 1 100%;
    min-width: 0;
  }

  .titles {
    min-width: 0;
  }

  .big {
    font-size: 26px;
  }

  .grade {
    margin-left: 6px;
    font-size: 11px;
  }

  .cap {
    flex: 1 1 220px;
    min-width: 0;
  }

  .cap-bar {
    height: 7px;
    overflow: hidden;
    border-radius: 4px;
    background: var(--color-bg);
  }

  .cap-fill {
    height: 100%;
    background: var(--color-accent);
  }

  .cap-bar.over .cap-fill {
    background: var(--color-danger);
  }

  .over-text {
    color: var(--color-danger);
  }

  .body {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 10px;
  }

  .diagram {
    flex: 1 1 340px;
    min-width: min(300px, 100%);
  }

  .diagram svg {
    display: block;
    width: 100%;
    height: auto;
  }

  .side {
    display: flex;
    flex: 1 1 320px;
    flex-direction: column;
    gap: 8px;
    min-width: min(280px, 100%);
  }

  .edge-btn {
    cursor: pointer;
  }

  .edge-hit {
    stroke: transparent;
    stroke-width: 4;
    pointer-events: stroke;
  }

  .socket-hit {
    fill: transparent;
    stroke: none;
  }

  .edge {
    stroke: var(--color-text-dim);
  }

  .edge.open {
    opacity: 0.28;
    stroke-dasharray: 2 2;
  }

  .edge.live {
    opacity: 0.85;
  }

  .edge.cut {
    opacity: 0.7;
    stroke: var(--color-danger);
    stroke-dasharray: 3 2;
  }

  .edge.lit {
    opacity: 1;
    stroke: var(--color-accent);
  }

  .edge-btn:hover .edge {
    stroke: var(--color-accent);
  }

  .socket circle {
    fill: var(--color-surface);
    stroke: var(--color-text-dim);
    stroke-width: 0.7;
    cursor: pointer;
  }

  .socket.filled circle {
    stroke: var(--color-accent);
    stroke-width: 1.1;
  }

  /* The old --xp and --xp-ink: the picking ring, the capped mark, the centromere node, the live grants. */
  .socket.picking circle {
    stroke: var(--color-xp);
    stroke-width: 1.4;
  }

  .socket:hover circle {
    stroke: var(--color-accent);
  }

  .socket.on-route circle {
    stroke: var(--color-accent);
    stroke-width: 1.6;
  }

  /* A press leaves no box around a socket or a connection; the keyboard's focus shows on the stroke. */
  .socket:focus,
  .edge-btn:focus {
    outline: none;
  }

  .socket:focus-visible circle {
    stroke: var(--ring);
    stroke-width: 1.6;
  }

  .edge-btn:focus-visible .edge {
    opacity: 1;
    stroke: var(--ring);
  }

  .socket .tag {
    fill: var(--color-text-dim);
    font-weight: 600;
  }

  .socket.on-route .tag {
    fill: var(--color-accent);
  }

  .socket circle.tag-disc {
    fill: var(--color-bg);
    stroke: var(--color-text-dim);
    stroke-width: 0.4;
  }

  .socket.filled circle.tag-disc {
    stroke: var(--color-accent);
  }

  /* Pointer-transparent so a glyph never takes a click from the edge it labels. */
  .door,
  .door-disc,
  .tag-disc,
  .socket text {
    pointer-events: none;
  }

  .door-disc {
    opacity: 0.95;
    fill: var(--color-surface);
    stroke: var(--color-accent);
    stroke-width: 0.5;
  }

  .door-disc.door-dim {
    opacity: 0.5;
    stroke: var(--color-text-dim);
  }

  .door-dim {
    opacity: 0.4;
  }

  .centre circle {
    stroke-width: 1.2;
  }

  .legend {
    display: flex;
    flex-direction: column;
    gap: 3px;
    line-height: 1.4;
  }

  .unpaid-row {
    margin-top: var(--space-1);
  }

  .unpaid {
    min-height: 2em;
    margin: 2px 3px 0 0;
    padding: 1px 6px;
    border: 1px dashed var(--color-text-dim);
    border-radius: 4px;
    background: none;
    color: var(--color-text-dim);
    font: inherit;
    font-size: 11px;
    cursor: pointer;
  }

  .unpaid.afford {
    border-style: solid;
    border-color: var(--color-accent);
    color: var(--color-accent);
  }

  .gene-desc {
    max-width: 82ch;
    color: var(--color-text-dim);
    line-height: 1.35;
  }

  .arm-note {
    margin: 1px 0 3px;
    color: var(--color-text-dim);
    line-height: 1.3;
  }

  .traits {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    margin-top: 4px;
  }

  .trait {
    padding: 0 6px;
    border: 1px solid var(--color-text-dim);
    border-radius: 4px;
    color: var(--color-text-dim);
    font-size: 11px;
    line-height: 18px;
  }

  .cap-trait {
    border-color: var(--color-xp);
    color: var(--color-xp-ink);
  }

  /* A capability nothing reads yet is shown, but not in the colour of a working one. */
  .inert-trait {
    opacity: 0.65;
    border-style: dashed;
  }

  .ability {
    margin-top: 6px;
    padding: 6px 9px;
    border: 1px solid color-mix(in srgb, var(--color-accent) 35%, transparent);
    border-radius: var(--radius);
    background: color-mix(in srgb, var(--color-accent) 7%, transparent);
  }

  .ability-head {
    display: flex;
    align-items: baseline;
    gap: 8px;
  }

  .ability-head .dim {
    margin-left: auto;
  }

  .reach {
    margin-top: 3px;
    color: var(--color-text-dim);
    line-height: 1.35;
  }

  .row-head {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .row-head > b {
    flex: 1;
  }

  .count {
    margin-left: auto;
  }

  .line-base,
  .delivers {
    margin: 2px 0;
    line-height: 1.5;
  }

  .line-base {
    color: var(--color-text-dim);
  }

  .label {
    display: inline-block;
    margin-right: 6px;
    opacity: 0.75;
    font-size: 10px;
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }

  .delivers .label {
    opacity: 1;
    color: var(--color-accent);
  }

  .chip {
    white-space: nowrap;
  }

  .chip.strong {
    color: var(--color-text);
  }

  .chip + .chip::before {
    content: '·';
    margin: 0 5px;
    opacity: 0.55;
  }

  .now {
    margin-left: 5px;
    opacity: 0.7;
    font-style: italic;
  }

  .pending {
    margin: 2px 0;
    padding-left: 6px;
    border-left: 2px dashed var(--color-text-dim);
    opacity: 0.72;
    line-height: 1.4;
  }

  .route-block {
    padding: 2px 0 3px;
    border-radius: var(--radius);
    cursor: pointer;
  }

  .route-block:hover,
  .route-block.lit {
    background: color-mix(in srgb, var(--color-accent) 14%, transparent);
  }

  .route {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    padding: 1px 5px 0;
    box-sizing: border-box;
  }

  .nums {
    display: flex;
    align-items: center;
    gap: 5px;
    margin-left: auto;
    white-space: nowrap;
  }

  .split {
    padding: 0 4px;
    border: 1px solid var(--color-text-dim);
    border-radius: 3px;
    color: var(--color-text-dim);
    font-size: 10px;
  }

  .split.capped {
    border-color: var(--color-xp);
    color: var(--color-xp-ink);
  }

  .split.amp {
    border-color: var(--color-accent);
    color: var(--color-accent);
  }

  .changed {
    margin-top: 3px;
    color: var(--color-accent);
    line-height: 1.35;
  }

  .route-gives {
    padding: 0 5px 4px 22px;
    color: var(--color-text-dim);
    line-height: 1.35;
  }

  .gicon {
    display: inline-block;
    width: 16px;
  }

  .node {
    display: inline-block;
    min-width: 12px;
    font-family: var(--font-mono);
    font-weight: 600;
    text-align: center;
  }

  .node.from {
    color: var(--color-accent);
  }

  .centre-node {
    color: var(--color-xp-ink);
  }

  .hop {
    display: inline-block;
    width: 13px;
    opacity: 0.5;
    text-align: center;
  }

  .grants {
    margin: 2px 0;
    color: var(--color-xp-ink);
  }

  .picker {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }

  /* One row per kind with its grades as chips. */
  .opt-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 2px 8px;
    padding: 2px 5px;
  }

  .opt-name {
    display: flex;
    flex: 1 1 8em;
    gap: var(--space-1);
    min-width: 0;
  }

  .grades {
    display: flex;
    flex-wrap: wrap;
    gap: 3px;
    margin-left: auto;
  }

  .grade-chip {
    min-height: 2em;
    padding: 0 5px;
    border: 1px solid var(--tier);
    border-radius: 4px;
    background: none;
    color: var(--tier);
    font: inherit;
    font-size: 11px;
    line-height: 18px;
    cursor: pointer;
  }

  .grade-chip:hover:not(:disabled) {
    background: color-mix(in srgb, currentColor 20%, transparent);
  }

  .grade-chip:disabled {
    border-style: dashed;
    border-color: var(--text-off);
    background: transparent;
    color: var(--text-off);
    cursor: not-allowed;
    filter: grayscale(1);
    opacity: 1;
  }

  .grade-chip .qty {
    margin-left: 3px;
    opacity: 0.7;
  }

  .mark {
    flex: none;
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }

  .small-btn {
    min-height: var(--tap);
    padding: 0 var(--space-3);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    font-size: var(--text-sm);
    cursor: pointer;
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

  /* ---- the culture bench ---- */
  .bench {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }

  .slab {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-2);
    align-self: center;
    padding: var(--space-3) var(--space-6);
    border: var(--border);
    border-radius: 40% / 16%;
    background: var(--color-surface-raised);
  }

  .slab-label {
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }

  .slot-box {
    display: inline-flex;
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
    background: var(--color-surface);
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

  .plus {
    color: var(--color-text-dim);
    font-size: var(--text-lg);
  }

  .cell-qty {
    position: absolute;
    right: 1px;
    bottom: 0;
    color: var(--color-text-dim);
    font-family: var(--font-mono);
    font-size: 10px;
    line-height: 1.1;
  }

  .cell-qty.short {
    color: var(--color-danger);
    font-weight: 700;
  }

  .well {
    box-sizing: border-box;
    height: 11rem;
    padding: var(--space-2);
    overflow-y: auto;
    border: 1px dashed var(--color-border);
    border-radius: var(--radius);
  }

  .picker-idle {
    text-align: center;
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

  .opt-ident {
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

  .result {
    min-height: 2.6rem;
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
  }

  .odds {
    display: flex;
    gap: var(--space-3);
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

  .run {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--space-1);
    min-width: 10rem;
  }

  .bar {
    height: 0.6rem;
    overflow: hidden;
    border: var(--border);
    border-radius: var(--radius);
  }

  .fill {
    height: 100%;
    background: var(--color-accent);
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
