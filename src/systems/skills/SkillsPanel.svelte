<script lang="ts" module>
  /**
   * Which rows are open: module state, so the fold survives leaving the panel
   * (the old `ui.skillsOpen` and `ui.techOpen`). Skill ids, `attr_<id>` for
   * an attribute's training row, and technique ids.
   */
  const fold = $state<{ rows: string[]; techs: string[] }>({ rows: [], techs: [] });
</script>

<script lang="ts">
  import { SvelteSet } from 'svelte/reactivity';
  import type { DeepReadonly } from '../../kernel';
  import { send, viewOf } from '../../ui/game.svelte';
  import ArtIcon from '../../ui/icons/ArtIcon.svelte';
  import { viewReader } from '../../ui/viewReader';
  import { ink } from '../../ui/ink';
  import GoButton from '../atlas/GoButton.svelte';
  import { condText } from '../atlas';
  import attributes, { ATTRIBUTE_TRAINING } from '../attributes';
  import { EVENT_NAMES } from '../combat/rotationText';
  import counters, { conditionsMet, type Condition } from '../counters';
  import { RECIPES } from '../crafting';
  import { describeMod, fmt, sumMods } from '../items';
  import martial, {
    chooseFork,
    clearFork,
    debugSetTechnique,
    FORK_ARCHETYPES,
    homeSkillOf,
    POSITIONS,
    resetTechnique,
    setSlotted,
    TECHNIQUES,
    type ForkArchetypeDef,
    type TechniqueForm,
    type TechniqueRow,
  } from '../martial';
  import { modCondition } from '../combat/styleText';
  import prestige from '../prestige';
  import quests from '../quests';
  import stats, { type AttributeId } from '../stats';
  import world, { SPOTS, spotActivities, trainingSpotsFrom } from '../world';
  import skills, { manifestsByXp, REVEAL_FRACTION, SKILLS, skillXpNeeded, type SkillNodeView } from './index';
  import { talentBar, talentPct } from './talent';

  /**
   * The skill tree and the attributes' training, one thin row each; a click
   * opens the row's detail: effects at the level, milestones, where it
   * trains (the Wayfinding boon), the techniques that call the skill home and
   * the branches under it. Port of the old `panels/SkillsPanel.svelte`.
   *
   * Static words come from content; the views publish what changes. A row's
   * level, bar and figures sit in boxes of fixed width, so XP and levels
   * moving during a fight move nothing.
   */
  type Node = DeepReadonly<SkillNodeView>;

  const tree = $derived(viewOf(skills));
  const attrs = $derived(viewOf(attributes).attributes);
  const block = $derived(viewOf(stats));
  const legacy = $derived(viewOf(prestige));
  const mart = $derived(viewOf(martial));
  const discovered = $derived(viewOf(world).discovered);

  /** The grey of a flow pill that starts anywhere (old `ANY_POSITION_COLOR`). */
  const ANY_POSITION_COLOR = '#6b7280';

  const held = $derived.by(() => {
    const out = new Set<string>();
    const walk = (nodes: readonly Node[]) => {
      for (const n of nodes) {
        if (n.state === 'unlocked') out.add(n.id);
        walk(n.children);
      }
    };
    for (const c of tree.categories) walk(c.nodes);
    return out;
  });

  /** Known techniques by home skill, in registry order (old `techniquesUnderSkill`). */
  const techniquesBySkill = $derived.by(() => {
    const out = new Map<string, DeepReadonly<TechniqueRow>[]>();
    for (const row of mart.known) {
      const def = TECHNIQUES[row.id];
      if (!def) continue;
      const home = homeSkillOf(def, (id) => held.has(id));
      const list = out.get(home) ?? [];
      list.push(row);
      out.set(home, list);
    }
    return out;
  });
  const techniquesUnder = (id: string) => techniquesBySkill.get(id) ?? [];
  const slotsFull = $derived(mart.slots.used >= mart.slots.cap);

  const isOpen = (id: string) => fold.rows.includes(id);
  function toggle(id: string): void {
    const at = fold.rows.indexOf(id);
    if (at >= 0) fold.rows.splice(at, 1);
    else fold.rows.push(id);
  }
  const techOpen = (id: string) => fold.techs.includes(id);
  function toggleTech(id: string): void {
    const at = fold.techs.indexOf(id);
    if (at >= 0) fold.techs.splice(at, 1);
    else fold.techs.push(id);
  }

  /** Every held id of a subtree: what Expand all names. */
  function allIds(nodes: readonly Node[]): string[] {
    return nodes.flatMap((n) => (n.state === 'unlocked' ? [n.id, ...allIds(n.children)] : []));
  }

  function setSection(nodes: readonly Node[], open: boolean): void {
    const ids = allIds(nodes);
    if (open) {
      for (const id of ids) if (!fold.rows.includes(id)) fold.rows.push(id);
    } else {
      fold.rows = fold.rows.filter((id) => !ids.includes(id));
    }
  }

  function countNodes(nodes: readonly Node[]): { unlocked: number; total: number } {
    let unlocked = 0;
    let total = 0;
    for (const n of nodes) {
      total += 1;
      if (n.state === 'unlocked') unlocked += 1;
      const sub = countNodes(n.children);
      unlocked += sub.unlocked;
      total += sub.total;
    }
    return { unlocked, total };
  }

  /** What a folded row hides, so there is a reason to open it. */
  function foldedSummary(node: Node): string {
    const techs = techniquesUnder(node.id).length;
    const kids = node.children.length;
    const parts: string[] = [];
    if (techs) parts.push(`${techs} 🥋`);
    if (kids) parts.push(`${kids} branch${kids === 1 ? '' : 'es'}`);
    return parts.join(' · ');
  }

  const atCap = (node: Node) => node.cap !== null && node.level >= node.cap;
  const share = (xp: number, need: number) => (need > 0 ? Math.max(0, Math.min(1, xp / need)) : 0);

  /**
   * Rows that just took XP glow once (the old diff of the XP ledger). A rise
   * counts; a level-up resets XP towards zero and the bar shows it. The first
   * pass only records, so opening the panel lights nothing.
   */
  const gaining = new SvelteSet<string>();
  const lastXp = new Map<string, number>();
  $effect(() => {
    const walk = (nodes: readonly Node[]) => {
      for (const n of nodes) {
        if (n.state === 'unlocked') {
          const seen = lastXp.get(n.id);
          if (seen !== undefined && n.xp > seen) gaining.add(n.id);
          lastXp.set(n.id, n.xp);
        }
        walk(n.children);
      }
    };
    for (const c of tree.categories) walk(c.nodes);
  });

  // ---- milestones and where a skill trains ----

  type Milestone = { level: number; bonus: readonly Parameters<typeof describeMod>[0][] };

  /** The next milestone shows once close (90% of its level) or with Foresight. */
  function nextMilestone(list: readonly Milestone[], level: number): Milestone | null {
    const upcoming = list.find((m) => level < m.level);
    return upcoming && (legacy.foresight || level >= upcoming.level * REVEAL_FRACTION) ? upcoming : null;
  }

  /** A craft at a place trains only while its recipe is unlocked: tested on the published views. */
  const reader = $derived(
    viewReader({ skills: tree, stats: block, counters: viewOf(counters), prestige: legacy, quests: viewOf(quests) }),
  );
  function spotsFor(target: { skill: string } | { attr: AttributeId }) {
    return trainingSpotsFrom(discovered, target, (act) => {
      const recipe = act.recipe ? RECIPES[act.recipe] : undefined;
      return !!recipe && (!recipe.unlock || conditionsMet(reader, recipe.unlock as Condition[]));
    });
  }

  const activityName = (spot: string, activity: string) =>
    spotActivities(SPOTS[spot]).find((a) => a.id === activity)?.name ?? activity;

  // ---- techniques ----

  function entryColor(row: DeepReadonly<TechniqueRow>): string {
    return ink(row.from === 'any' ? ANY_POSITION_COLOR : (POSITIONS[row.from[0]]?.color ?? ANY_POSITION_COLOR));
  }
  const posColor = (id: string) => ink(POSITIONS[id]?.color ?? ANY_POSITION_COLOR);
  const anyColor = ink(ANY_POSITION_COLOR);

  function triggerText(id: string): string | null {
    const t = TECHNIQUES[id]?.trigger;
    if (!t?.event && !t?.conditions?.length) return null;
    if (t.event) return EVENT_NAMES[t.event] ?? t.event;
    return 'When its conditions are met';
  }

  /** What choosing an archetype does (the old `forkText`). */
  function forkText(arch: ForkArchetypeDef): string {
    const parts: string[] = [];
    if (arch.hits) parts.push(`${arch.hits} hits`);
    if (arch.damageMult) parts.push(`damage ×${arch.damageMult}`);
    if (arch.cooldownMult) parts.push(`cooldown ×${arch.cooldownMult}`);
    if (arch.splashAdd) parts.push(`+${Math.round(arch.splashAdd * 100)}% splash`);
    if (arch.durationMult) parts.push(`duration ×${arch.durationMult}`);
    if (arch.staminaMult) parts.push(`stamina ×${arch.staminaMult}`);
    if (arch.exitTo) parts.push(`exits ${POSITIONS[arch.exitTo]?.name ?? arch.exitTo}`);
    return parts.join(' · ');
  }

  let lastReason = $state<string | null>(null);
  function bench(row: DeepReadonly<TechniqueRow>): void {
    const result = send(setSlotted({ technique: row.id, on: !row.slotted }));
    lastReason = result.ok ? null : result.reason;
  }
  function pickFork(row: DeepReadonly<TechniqueRow>, fork: string): void {
    const result = send(chooseFork({ technique: row.id, fork }));
    lastReason = result.ok ? null : result.reason;
  }

  // ---- the overrides of a technique, a dev build only (UI port U11; the old Skills panel's 🐞 row) ----
  // A production build has no row: the block below is compiled out, and the commands refuse there too.
  const DEV = import.meta.env.DEV;
  let dbgReps = $state(1000);
  const FORMS: TechniqueForm[] = ['rough', 'canonical', 'syncretic'];
  function dbg(result: { ok: boolean; reason?: string }): void {
    lastReason = result.ok ? null : (result.reason ?? null);
  }

  const benchTitle = (row: DeepReadonly<TechniqueRow>) =>
    row.slotted
      ? 'Bench it. Frees a technique slot.'
      : slotsFull
        ? `All ${mart.slots.cap} technique slots are in use. Bench a technique first.`
        : 'Put it in a technique slot.';
</script>

{#snippet milestoneLine(list: readonly Milestone[], level: number)}
  {@const reached = list.filter((m) => level >= m.level)}
  {@const next = nextMilestone(list, level)}
  <div class="milestones">
    Milestones ({reached.length}/{list.length}):
    {sumMods(reached.flatMap((m) => m.bonus)) || 'none yet'}{#if next}&ensp;· next: {next.bonus.map((m) => describeMod(m)).join(', ')} at Lv {next.level}{/if}
  </div>
{/snippet}

{#snippet trainsAt(target: { skill: string } | { attr: AttributeId })}
  {#if legacy.wayfinding}
    {@const spots = spotsFor(target)}
    {#if spots.length}
      <div class="trains-at">
        <span class="dim">Trains at:</span>
        {#each spots.slice(0, 6) as t (t.spot + ':' + t.activity)}
          <span class="where">
            <span class="clip">{activityName(t.spot, t.activity)} <span class="dim">· {SPOTS[t.spot]?.name ?? t.spot}</span></span>
            <GoButton spot={t.spot} activity={t.activity} />
          </span>
        {/each}
        {#if spots.length > 6}<span class="dim">+{spots.length - 6} more</span>{/if}
      </div>
    {/if}
  {/if}
{/snippet}

<!-- A skill's bar is the skill colour, an attribute's the XP colour (old `--skill`, `--xp`). -->
{#snippet bars(fill: number, extra: number, extraColor: string | null, skill: boolean)}
  <span class="xp" role="presentation">
    <span class="bar"><span class="fill" class:skill style:transform="scaleX({fill})"></span></span>
    {#if extraColor}
      <span class="bar talent"><span class="fill" style:transform="scaleX({extra})" style:background={ink(extraColor)}></span></span>
    {/if}
  </span>
{/snippet}

{#snippet technique(row: DeepReadonly<TechniqueRow>)}
  {@const on = row.slotted}
  {@const open = techOpen(row.id)}
  {@const trig = triggerText(row.id)}
  {@const fork = row.pathId ? FORK_ARCHETYPES[row.pathId] : undefined}
  <div class="technique" class:benched={!on} style:--entry-c={entryColor(row)}>
    <div class="tech-head">
      <button type="button" class="tech-toggle" aria-expanded={open} onclick={() => toggleTech(row.id)}>
        <span class="chev">{open ? '▾' : '▸'}</span>
        <span class="s-icon">{row.icon}</span>
        <span class="tech-name clip">{row.name}</span>
        {#if !open}
          <span class="flow compact">
            {#if row.from === 'any'}
              <span class="pos-pill" style:--pc={anyColor}>✳</span>
            {:else}
              {#each row.from as p (p)}<span class="pos-pill" style:--pc={posColor(p)}>{POSITIONS[p]?.icon ?? p}</span>{/each}
            {/if}
            <span class="dim">→</span>
            <span class="pos-pill" style:--pc={posColor(row.to)}>{POSITIONS[row.to]?.icon ?? '?'}</span>
          </span>
        {:else}
          <span class="chip chip-tech">🥋 Technique</span>
        {/if}
      </button>
      <span class="tech-reps dim num">{fmt(row.executions)} reps{row.tierName ? ` · ${row.tierName}` : ''}{row.form === 'rough' ? ' · rough' : ''}</span>
      <button type="button" class="bench" class:on disabled={!on && slotsFull} title={benchTitle(row)} onclick={() => bench(row)}>
        {on ? '⚔️ In rotation' : 'Benched'}
      </button>
    </div>
    {#if open}
      <div class="tech-detail">
        {#if row.desc}<div class="dim">{row.desc}</div>{/if}
        <div class="tech-lines">
          <span class="flow">
            {#if row.from === 'any'}
              <span class="pos-pill" style:--pc={anyColor}>anywhere</span>
            {:else}
              {#each row.from as p (p)}<span class="pos-pill" style:--pc={posColor(p)}>{POSITIONS[p]?.icon} {POSITIONS[p]?.name ?? p}</span>{/each}
            {/if}
            <span class="dim">→</span>
            <span class="pos-pill" style:--pc={posColor(row.to)}>{POSITIONS[row.to]?.icon} {POSITIONS[row.to]?.name ?? row.to}</span>
          </span>
          {#if trig}<span>⚡ {trig}</span>{/if}
          <span class="tech-move">{row.move}</span>
        </div>
        {#if !on && slotsFull}<div class="dim">{benchTitle(row)}</div>{/if}
        {#if fork}
          <div class="fork-held">{fork.icon} {fork.name}: {fork.desc}</div>
        {:else if row.forkOpen}
          <div class="fork-choice">
            <span class="fork-head">✨ Honed: choose its form (permanent):</span>
            {#each row.forks as f (f.id)}
              {@const arch = FORK_ARCHETYPES[f.id]}
              <button type="button" class="fork-opt" title={`${f.desc}\n${arch ? forkText(arch) : ''}`} onclick={() => pickFork(row, f.id)}>
                {f.icon} {f.name} <span class="dim">({arch ? forkText(arch) : ''})</span>
              </button>
            {/each}
          </div>
        {/if}
        {#if DEV}
          <!-- 🐞 Overrides for testing the rungs, the fork and the forms. -->
          <div class="dbg" data-testid="technique-debug">
            <span class="dim">🐞</span>
            <input type="number" min="0" max="99999" bind:value={dbgReps} aria-label="Reps" />
            <button type="button" class="dbg-btn" onclick={() => dbg(send(debugSetTechnique({ technique: row.id, reps: Number(dbgReps) || 0 })))}>Set reps</button>
            {#each FORMS as f (f)}
              <button type="button" class="dbg-btn" aria-pressed={row.form === f} onclick={() => dbg(send(debugSetTechnique({ technique: row.id, form: f })))}>{f}</button>
            {/each}
            {#if row.path}
              <button type="button" class="dbg-btn" onclick={() => dbg(send(clearFork({ technique: row.id })))}>Clear fork</button>
            {/if}
            <button type="button" class="dbg-btn danger" onclick={() => dbg(send(resetTechnique({ technique: row.id })))}>Reset</button>
          </div>
        {/if}
      </div>
    {/if}
  </div>
{/snippet}

{#snippet skillNode(node: Node)}
  {@const def = SKILLS[node.id]}
  {#if node.state === 'unlocked'}
    {@const open = isOpen(node.id)}
    {@const folded = foldedSummary(node)}
    {@const talent = legacy.talents[node.id] ?? 0}
    {@const tbar = talentBar(talent)}
    <div class="skill-block">
      <button
        type="button"
        class="row"
        class:gaining={gaining.has(node.id)}
        aria-expanded={open}
        data-testid="skill-{node.id}"
        onanimationend={(e) => {
          if (e.target === e.currentTarget) gaining.delete(node.id);
        }}
        onclick={() => toggle(node.id)}
      >
        <span class="chev">{open ? '▾' : '▸'}</span>
        <span class="s-icon">{#if def?.category === 'resistance'}<ArtIcon of={{ icon: node.icon, art: def.art ?? null }} />{:else}{node.icon}{/if}</span>
        <span class="row-main">
          <span class="name">{node.name}</span>
          {#if node.tier}<span class="tier">「{node.tier}」</span>{/if}
          {#if def?.kind === 'active'}<span class="chip chip-active">Active</span>{/if}
          {#if !open && folded}<span class="folded dim">{folded}</span>{/if}
        </span>
        <span class="lvl num">Lv {node.level}</span>
        {#if atCap(node)}
          <span class="xp maxed" title="At its ceiling: further experience is lost. Some rewards raise it.">
            MAX
            {#if talent > 0}<span class="bar talent"><span class="fill" style:transform="scaleX({tbar.width / 100})" style:background={ink(tbar.color)}></span></span>{/if}
          </span>
        {:else}
          {@render bars(share(node.xp, node.xpNeeded), tbar.width / 100, talent > 0 ? tbar.color : null, true)}
        {/if}
      </button>
      {#if open}
        <div class="detail">
          <div class="byline">
            <span class="dim">{def?.desc ?? ''}</span>
            {#if legacy.count > 0}<span class="talent-line" style:color={ink(tbar.color)}>Talent: +{talentPct(talent)}% gain</span>{/if}
          </div>
          {#if atCap(node)}<div class="dim">At its ceiling: further experience is lost. Some rewards raise it.</div>{/if}
          {#if def?.effects?.length}
            <div class="effects">
              {#each def.effects as mod, i (i)}<div>{describeMod(mod, node.level)}{modCondition(mod)}</div>{/each}
            </div>
          {/if}
          {#if def?.milestones?.length}{@render milestoneLine(def.milestones, node.level)}{/if}
          {@render trainsAt({ skill: node.id })}
        </div>
        {#each techniquesUnder(node.id) as row (row.id)}{@render technique(row)}{/each}
        {#if node.children.length > 0}
          <div class="children">
            {#each node.children as child (child.id)}{@render skillNode(child)}{/each}
          </div>
        {/if}
      {/if}
    </div>
  {:else}
    <div class="skill-block">
      <div class="row hinted" data-testid="skill-{node.id}">
        <span class="chev"></span>
        <span class="s-icon">❓</span>
        <span class="name dim">???</span>
        <span class="reqs dim"
          >might manifest: {(def?.unlock ?? []).map((c) => condText(c)).join(', ')}{#if def && manifestsByXp(def)}; or by use, {Math.floor(node.latent)}/{skillXpNeeded(node.id, 1)} XP{/if}</span
        >
      </div>
      {#if node.children.length > 0}
        <div class="children">
          {#each node.children as child (child.id)}{@render skillNode(child)}{/each}
        </div>
      {/if}
    </div>
  {/if}
{/snippet}

<section class="panel" aria-label="Skills">
  <div class="reason" role="status">{lastReason ?? ''}</div>
  {#if tree.categories.length === 0}
    <p class="dim">No skills yet. They manifest through action: spar at the training grounds, or hunt something.</p>
  {/if}

  <div class="category">
    <h3>🏋️ Attributes <span class="dim small">trained like skills; the bonuses are in the Vitals box</span></h3>
    <div class="cat-body">
      {#each attrs as a (a.id)}
        {@const training = ATTRIBUTE_TRAINING[a.id]}
        {@const open = isOpen(`attr_${a.id}`)}
        {@const effVal = Math.round(block.effective[a.id])}
        {@const endowment = legacy.endowments[a.id] ?? 0}
        {@const ebar = talentBar(endowment)}
        {@const milestones = training.milestones ?? []}
        <div class="skill-block">
          <button type="button" class="row" aria-expanded={open} data-testid="attr-row-{a.id}" onclick={() => toggle(`attr_${a.id}`)}>
            <span class="chev">{open ? '▾' : '▸'}</span>
            <span class="s-icon">{a.icon}</span>
            <span class="row-main">
              <span class="name">{training.name}</span>
              {#if a.rank}<span class="tier">「{a.rank}」</span>{/if}
              <span class="chip">Training</span>
            </span>
            <span class="lvl num">Lv {a.level}</span>
            {@render bars(share(a.xp, a.xpNeeded), ebar.width / 100, endowment > 0 ? ebar.color : null, false)}
          </button>
          {#if open}
            <div class="detail">
              <div class="byline">
                <span class="dim">{training.desc}</span>
                {#if legacy.count > 0}<span class="talent-line" style:color={ink(ebar.color)}>Endowment: +{talentPct(endowment)}% gain</span>{/if}
              </div>
              <div class="effects">
                <div>Effective {a.name}: {effVal}{effVal !== a.level ? ` (trained ${a.level})` : ''}</div>
              </div>
              {#if milestones.length}{@render milestoneLine(milestones, a.level)}{/if}
              {@render trainsAt({ attr: a.id })}
              <div class="ranks">
                {#each training.tierNames as rank (rank.level)}
                  {@const reached = a.level >= rank.level}
                  <div class="rank" class:reached>
                    <span class="rank-name">{reached ? '✦' : '·'} {rank.name} <span class="dim">(Lv {rank.level})</span></span>
                    {#if rank.bonus?.length}<span class="rank-bonus" class:dim={!reached}>{rank.bonus.map((m) => describeMod(m)).join(', ')}</span>{/if}
                  </div>
                {/each}
              </div>
            </div>
          {/if}
        </div>
      {/each}
    </div>
  </div>

  {#each tree.categories as category (category.id)}
    {@const count = countNodes(category.nodes)}
    <div class="category">
      <h3>
        {category.icon}
        {category.name}
        <span class="dim small num">{count.unlocked}/{count.total}</span>
        <span class="fold-all">
          <button type="button" class="tiny" onclick={() => setSection(category.nodes, true)}>Expand all</button>
          <button type="button" class="tiny" onclick={() => setSection(category.nodes, false)}>Collapse all</button>
        </span>
      </h3>
      <div class="cat-body">
        {#each category.nodes as node (node.id)}{@render skillNode(node)}{/each}
      </div>
    </div>
  {/each}
</section>

<style>
  .panel {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  .reason {
    min-height: 1.4em;
    color: var(--color-warn);
    font-size: var(--text-sm);
  }

  .dim {
    color: var(--color-text-dim);
  }

  .small {
    font-size: var(--text-sm);
  }

  .num {
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
  }

  .clip {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .category {
    margin-bottom: var(--space-3);
  }

  .category h3 {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin: 0 0 var(--space-2);
    padding-bottom: var(--space-1);
    border-bottom: var(--border);
    font-size: var(--text-md);
  }

  .fold-all {
    display: flex;
    gap: var(--space-1);
    margin-left: auto;
    font-weight: 400;
  }

  /* Each category flows its root blocks into balanced columns; a whole tree
     stays in one column. */
  .cat-body {
    columns: 2 22rem;
    column-gap: var(--space-3);
  }

  .cat-body > .skill-block {
    break-inside: avoid;
    margin-bottom: var(--space-2);
  }

  .skill-block {
    margin-bottom: 1px;
  }

  /* A row: arrow, icon, name with its tags (takes the slack), then the level
     and the bars in boxes of fixed width. One line, a fixed height. */
  .row {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--space-2);
    box-sizing: border-box;
    width: 100%;
    height: 1.75rem;
    padding: 0 var(--space-2);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    font-size: var(--text-sm);
    text-align: left;
    cursor: pointer;
  }

  .row:focus-visible,
  .tech-toggle:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  /* A row that just took XP: a glow that fades. Opacity of a pseudo-element only: no layout. */
  .row.gaining::after {
    content: '';
    position: absolute;
    inset: -1px;
    border-radius: var(--radius);
    pointer-events: none;
    box-shadow: 0 0 8px 1px color-mix(in srgb, var(--pool-xp) 32%, transparent);
    animation: xp-glow 900ms ease-out forwards;
  }

  @keyframes xp-glow {
    from {
      opacity: 1;
    }
    to {
      opacity: 0;
    }
  }

  /* Still runs, at once, so animationend clears the class. */
  @media (prefers-reduced-motion: reduce) {
    .row.gaining::after {
      animation-duration: 1ms;
    }
  }

  .row.hinted {
    border-style: dashed;
    opacity: 0.65;
    cursor: default;
  }

  .chev {
    flex: none;
    width: 0.75rem;
    color: var(--color-text-dim);
  }

  .s-icon {
    flex: none;
  }

  .row-main {
    display: flex;
    flex: 1;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
  }

  .name {
    flex: none;
    font-weight: 600;
    white-space: nowrap;
  }

  .tier {
    min-width: 0;
    overflow: hidden;
    color: var(--color-accent);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .folded {
    white-space: nowrap;
  }

  .chip {
    flex: none;
    padding: 0 var(--space-2);
    border: var(--border);
    border-radius: var(--radius-round);
    color: var(--color-text-dim);
    font-size: 0.6875rem;
  }

  .chip-active {
    border-color: var(--color-accent);
    color: var(--color-accent);
  }

  /* "Lv 1" to "Lv 9999": a fixed box. */
  .lvl {
    flex: none;
    width: 4.5rem;
    color: var(--color-accent);
    text-align: right;
    white-space: nowrap;
  }

  .xp {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: 2px;
    width: 4rem;
  }

  .bar {
    display: block;
    height: 5px;
    border-radius: 3px;
    background: var(--color-bg);
    overflow: hidden;
  }

  .bar.talent {
    height: 3px;
  }

  /* Filled by a transform: a figure changing moves no box. */
  .fill {
    display: block;
    height: 100%;
    background: var(--pool-xp);
    transform-origin: left;
  }

  .fill.skill {
    background: var(--pool-skill);
  }

  .xp.maxed {
    color: var(--color-accent);
    font-size: 0.625rem;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-align: center;
  }

  .reqs {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-align: right;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .detail {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    padding: var(--space-1) var(--space-2) var(--space-2) var(--space-5);
    font-size: var(--text-sm);
  }

  .byline {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-3);
  }

  .talent-line {
    flex: none;
    white-space: nowrap;
  }

  .effects,
  .milestones {
    color: var(--pool-xp-ink);
  }

  .trains-at {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }

  .where {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .ranks {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin-top: var(--space-1);
  }

  .rank {
    display: flex;
    justify-content: space-between;
    gap: var(--space-3);
    opacity: 0.55;
  }

  .rank.reached {
    opacity: 1;
  }

  .rank.reached .rank-name {
    color: var(--color-accent);
  }

  .rank-bonus {
    color: var(--pool-xp-ink);
    text-align: right;
  }

  .children {
    margin: 1px 0 0 var(--space-3);
    padding-left: var(--space-2);
    border-left: 2px solid var(--color-border);
  }

  /* A technique under its home skill: part of the tree, a move and not a
     skill; the left edge wears its entry position's colour. */
  .technique {
    margin: 2px 0 2px var(--space-4);
    padding: 2px var(--space-2) var(--space-1);
    border: var(--border);
    border-left: 3px solid var(--entry-c);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    font-size: var(--text-sm);
  }

  .technique.benched {
    border-left-color: var(--color-border);
    opacity: 0.55;
  }

  .tech-head {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    height: 1.75rem;
  }

  .tech-toggle {
    display: flex;
    flex: 1;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
    padding: 0;
    border: none;
    background: none;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .tech-name {
    font-weight: 600;
  }

  /* Reps change with every execution: a box of fixed width. */
  .tech-reps {
    flex: none;
    width: 13rem;
    overflow: hidden;
    text-align: right;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .bench {
    flex: none;
    width: 7.5rem;
    padding: 1px var(--space-2);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface);
    color: var(--color-text);
    font: inherit;
    font-size: 0.6875rem;
    cursor: pointer;
  }

  .bench.on {
    border-color: var(--color-accent);
    background: color-mix(in srgb, var(--color-accent) 14%, var(--color-surface-raised));
  }

  .bench:disabled {
    border-style: dashed;
    border-color: var(--text-off);
    background: transparent;
    color: var(--text-off);
    cursor: not-allowed;
    filter: grayscale(1);
    opacity: 1;
  }

  .flow {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 3px;
  }

  .flow.compact {
    flex: none;
    flex-wrap: nowrap;
  }

  .pos-pill {
    display: inline-block;
    padding: 0 6px 1px;
    border: 1px solid var(--pc);
    border-radius: var(--radius-round);
    background: color-mix(in srgb, var(--pc) 18%, transparent);
    color: var(--color-text);
    font-size: 0.6875rem;
    line-height: 1.5;
    white-space: nowrap;
  }

  .flow.compact .pos-pill {
    padding: 0 4px 1px;
  }

  .chip-tech {
    border-color: var(--pool-stamina);
    color: var(--color-text);
  }

  .tech-detail {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 2px 2px 0 var(--space-5);
  }

  .tech-lines {
    display: flex;
    flex-wrap: wrap;
    gap: 2px var(--space-3);
    color: var(--pool-xp-ink);
  }

  .tech-move,
  .fork-held {
    color: var(--color-accent);
  }

  /* The dev build's overrides on an open technique (UI port U11). */
  .dbg {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1);
    margin-top: var(--space-1);
  }

  .dbg input {
    width: 4.5rem;
    font: inherit;
  }

  .dbg-btn {
    padding: 0 var(--space-2);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    cursor: pointer;
  }

  .dbg-btn[aria-pressed='true'] {
    border-color: var(--color-accent);
    color: var(--color-accent);
  }

  .dbg-btn.danger {
    color: var(--color-danger);
  }

  .dbg-btn:focus-visible,
  .dbg input:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  .fork-choice {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1) var(--space-2);
    margin-top: var(--space-1);
  }

  .fork-head {
    color: var(--pool-xp-ink);
    font-weight: 600;
  }

  .fork-opt,
  .tiny {
    padding: 1px var(--space-2);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    font-size: 0.6875rem;
    cursor: pointer;
  }

  .fork-opt {
    border-color: var(--color-accent);
  }

  /* The focus ring (the old shared cue; docs/UI.md, U9b). */
  button:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }
</style>
