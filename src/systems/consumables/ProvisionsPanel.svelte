<script lang="ts">
  import CollectionSection, { type CollEntry, type TierChip } from '../../ui/components/CollectionSection.svelte';
  import Modal from '../../ui/components/Modal.svelte';
  import { send, viewOf } from '../../ui/game.svelte';
  import cooking, { cancelMeal, eat, eatButton } from '../cooking';
  import DishSlots from '../cooking/DishSlots.svelte';
  import { fmt } from '../items';
  import materials, {
    discardStackable,
    discardStackablesBatch,
    MATERIALS,
    QUALITY_TIER_LIST,
    QUALITY_TIERS,
    qualityRank,
    sellStackable,
    sellStackablesBatch,
    type QualityTier,
  } from '../materials';
  import meals from '../meals';
  import consumables, { useConsumable, type ConsumableRow } from './index';
  import { gradeWord, provisionLines } from './provisionText';
  import { ink } from '../../ui/ink';

  /**
   * Provisions: held consumables as a collection, best grade first. A tile
   * opens its window (what one does, at its grade; Eat or Use; Sell, Sell
   * all, Discard); a double click eats or uses one; the selection sells or
   * dumps a lot, and the grade chips select everything up to a grade. The
   * ingredients pouch (graded raw stock) opens from the header, with sell
   * and dump up to a grade. Port of the provisions and pouch parts of the
   * old `panels/EquipmentPanel.svelte`; flasks are in the Alchemy panel's
   * Satchel. Food is pressed through the kitchen's eat plan (decision 29):
   * eaten now, or queued for the end of the fight or the knockout.
   */
  const view = $derived(viewOf(consumables));
  const held = $derived(viewOf(materials));
  const plans = $derived(viewOf(cooking).plans);
  const active = $derived(viewOf(meals).active);

  let lastReason = $state<string | null>(null);
  function result(r: { ok: boolean; reason?: string }): boolean {
    lastReason = r.ok ? null : (r.reason ?? null);
    return r.ok;
  }

  const QUALITY_CHIPS: TierChip[] = QUALITY_TIER_LIST.map((t) => ({ rank: qualityRank(t.id), label: t.name, color: t.color }));
  const WARN: QualityTier = 'c';

  const keyOf = (r: { id: string; quality: string }) => `${r.id}|${r.quality}`;
  const refOf = (key: string): { id: string; quality: QualityTier } => {
    const [id, quality] = key.split('|');
    return { id, quality: quality as QualityTier };
  };

  /** What one unit sells for: the graded price of its grade, or the plain price. */
  function unitPrice(id: string, quality: QualityTier): number {
    const m = held.held.find((x) => x.id === id);
    if (!m) return 0;
    return m.grades.length ? (m.grades.find((g) => g.quality === quality)?.sell ?? 0) : m.sell;
  }

  const entries = $derived<CollEntry[]>(
    view.rows.map((r) => ({
      key: keyOf(r),
      icon: r.icon,
      label: `${gradeWord(r.id, r.quality)}${r.name} ×${fmt(r.qty)}`,
      qty: r.qty,
      value: unitPrice(r.id, r.quality) * r.qty,
      tierRank: qualityRank(r.quality),
      tint: r.color,
      dim: r.cooling > 0,
    })),
  );

  /** The eat plan's button of a food stack; null for a consumable that is used, not eaten. */
  function buttonOf(r: { id: string; quality: string }) {
    const plan = plans[`${r.id}:${r.quality}`];
    return plan ? eatButton(plan.id, plan.quality, plan, active, 0) : null;
  }

  /** What the press will do (the old button's card), or why a consumable cannot be used. */
  function tipLines(eating: ReturnType<typeof buttonOf>, r: ConsumableRow): readonly string[] {
    if (eating) return eating.tip;
    return r.blocked ? [r.blocked] : [];
  }

  function press(r: { id: string; quality: QualityTier }): void {
    const plan = plans[`${r.id}:${r.quality}`];
    if (!plan) result(send(useConsumable({ id: r.id, quality: r.quality })));
    else if (plan.queued) result(send(cancelMeal(undefined)));
    else result(send(eat({ id: r.id, quality: r.quality })));
  }

  // ---- the window ----

  let openKey = $state<string | null>(null);
  let armedDiscard = $state<string | null>(null);
  const openRow = $derived<ConsumableRow | null>(openKey ? ((view.rows.find((r) => keyOf(r) === openKey) as ConsumableRow | undefined) ?? null) : null);
  // Using, selling or dumping the last of a stack leaves nothing to show.
  $effect(() => {
    if (openKey && !openRow) openKey = null;
  });

  function close(): void {
    openKey = null;
    armedDiscard = null;
  }

  function discardOne(r: ConsumableRow): void {
    const key = keyOf(r);
    if (armedDiscard !== key) {
      armedDiscard = key;
      return;
    }
    armedDiscard = null;
    result(send(discardStackable({ id: r.id, quality: r.quality, qty: 1 })));
  }

  // ---- the ingredients pouch ----

  const ingredients = $derived(held.held.filter((m) => m.grades.length > 0 && !MATERIALS[m.id]?.consumable));
  let pouchOpen = $state(false);
  let keepGrade = $state<QualityTier | null>(null);
  /** Per action: the grade row or sweep waiting for a second press. */
  let pouchArmed = $state<string | null>(null);

  /** Grades in the pouch, worst to best. */
  const pouchGrades = $derived(QUALITY_TIER_LIST.map((t) => t.id).filter((q) => ingredients.some((ing) => ing.grades.some((g) => g.quality === q))));
  const matches = $derived.by(() => {
    if (!keepGrade) return [] as { id: string; quality: QualityTier; qty: number; sell: number }[];
    const cap = qualityRank(keepGrade);
    return ingredients.flatMap((ing) =>
      ing.grades.filter((g) => qualityRank(g.quality) <= cap).map((g) => ({ id: ing.id, quality: g.quality, qty: g.qty, sell: g.sell })),
    );
  });
  const matchUnits = $derived(matches.reduce((s, e) => s + e.qty, 0));
  const matchValue = $derived(matches.reduce((s, e) => s + e.sell * e.qty, 0));
  const reachesGood = $derived(!!keepGrade && qualityRank(keepGrade) > qualityRank(WARN));

  function closePouch(): void {
    pouchOpen = false;
    keepGrade = null;
    pouchArmed = null;
  }

  /** A sweep below the warn grade acts at once; reaching above it takes a second press. */
  function housekeep(action: 'sell' | 'dump'): void {
    if (!keepGrade || matches.length === 0) return;
    if (reachesGood && pouchArmed !== `sweep:${action}`) {
      pouchArmed = `sweep:${action}`;
      return;
    }
    pouchArmed = null;
    const refs = matches.map((e) => ({ id: e.id, quality: e.quality }));
    if (action === 'sell') result(send(sellStackablesBatch({ refs, noun: 'ingredient' })));
    else result(send(discardStackablesBatch({ refs, noun: 'ingredient' })));
  }

  function dumpGrade(id: string, quality: QualityTier, qty: number): void {
    const key = `dump:${id}|${quality}`;
    if (pouchArmed !== key) {
      pouchArmed = key;
      return;
    }
    pouchArmed = null;
    result(send(discardStackable({ id, quality, qty })));
  }

  const pouchQuestion = $derived.by(() => {
    if (!pouchArmed) return '';
    const upTo = keepGrade ? QUALITY_TIERS[keepGrade].name : '';
    if (pouchArmed === 'sweep:sell') return `Sell ${fmt(matchUnits)} ingredients up to ${upTo} grade for ${fmt(matchValue)} gold? Press again.`;
    if (pouchArmed === 'sweep:dump') return `Dump ${fmt(matchUnits)} ingredients up to ${upTo} grade? Gone for good, no gold. Press again.`;
    const { id, quality } = refOf(pouchArmed.slice('dump:'.length));
    const qty = ingredients.find((i) => i.id === id)?.grades.find((g) => g.quality === quality)?.qty ?? 0;
    return `Dump ${fmt(qty)}× ${QUALITY_TIERS[quality].name} ${MATERIALS[id]?.name ?? id}? Gone for good, no gold for it. Press Dump again.`;
  });
</script>

<section class="panel" aria-label="Provisions">
  <p class="card dim note">Dishes, salves, cards and offerings are used here. Dishes are eaten between fights; Eat in a fight queues the dish. Flasks are in the Satchel of the Alchemy panel.</p>
  <DishSlots />
  <CollectionSection
    title="🍽️ Provisions"
    {entries}
    noun="provision"
    empty="Food, potions and salves live here. Cook at a bench, or find them out in the world."
    hint="Open one to inspect or use it."
    tiers={QUALITY_CHIPS}
    warnRank={qualityRank(WARN)}
    testid="provisions"
    onOpen={(key) => ((openKey = key), (armedDiscard = null))}
    onPrimary={(key) => press(refOf(key))}
    onSell={(keys) => result(send(sellStackablesBatch({ refs: keys.map(refOf), noun: 'provision' })))}
    onDump={(keys) => result(send(discardStackablesBatch({ refs: keys.map(refOf), noun: 'provision' })))}
  >
    {#snippet headerExtra()}
      {#if ingredients.length > 0}
        <button type="button" class="tb" data-testid="pouch-open" onclick={() => (pouchOpen = true)}>🧺 Ingredients ({ingredients.length})</button>
      {/if}
    {/snippet}
  </CollectionSection>
  <div class="reason" role="status">{lastReason ?? ''}</div>
</section>

{#if openRow}
  {@const r = openRow}
  {@const eating = buttonOf(r)}
  {@const unit = unitPrice(r.id, r.quality)}
  <Modal onclose={close}>
    {#snippet title()}
      <div class="win-title" style:color={ink(r.color)}>{r.icon} {gradeWord(r.id, r.quality)}{r.name}</div>
      <div class="dim">×{fmt(r.qty)} held · {fmt(unit)} 🪙 each</div>
    {/snippet}
    <div class="win-section">
      {#each provisionLines(r.id, r.quality, r.cooling).slice(1) as line, i (i)}
        <div class:dim={line.startsWith('·')}>{line}</div>
      {/each}
    </div>
    <div class="win-buttons">
      <button
        type="button"
        class="btn"
        data-testid="provision-use"
        disabled={eating ? eating.disabled : r.blocked !== null}
        onclick={() => press(r)}>{eating?.label ?? r.verb}</button
      >
      <button type="button" class="btn" data-testid="provision-sell" onclick={() => result(send(sellStackable({ id: r.id, quality: r.quality, qty: 1 })))}>Sell ({fmt(unit)} 🪙)</button>
      {#if r.qty > 1}
        <button type="button" class="btn" data-testid="provision-sell-all" onclick={() => result(send(sellStackable({ id: r.id, quality: r.quality, qty: r.qty })))}>Sell all ×{fmt(r.qty)}</button>
      {/if}
      <button type="button" class="btn ghost" data-testid="provision-discard" onclick={() => discardOne(r)}>Discard</button>
    </div>
    {#each tipLines(eating, r) as line, i (i)}<div class="dim">{line}</div>{/each}
    {#if eating?.replaces}<div class="dim">{eating.replaces}.</div>{/if}
    <div class="armed" role="status">{armedDiscard === keyOf(r) ? `Discard one ${gradeWord(r.id, r.quality)}${r.name}? Gone for good, no gold for it. Press Discard again.` : ''}</div>
    <div class="reason" role="status">{lastReason ?? ''}</div>
  </Modal>
{/if}

{#if pouchOpen}
  <Modal wide onclose={closePouch}>
    {#snippet title()}
      <div class="win-title">🧺 Ingredients Pouch</div>
      <div class="dim">Raw stock for cooking and crafting, best grade first.</div>
    {/snippet}
    {#if ingredients.length === 0}
      <p class="dim">Empty. Forage, skin and gather to fill it.</p>
    {:else}
      <div class="housekeep" data-testid="pouch-sweep">
        <span class="dim">Everything up to</span>
        {#each pouchGrades as q (q)}
          <button type="button" class="chip" style:--rar={ink(QUALITY_TIERS[q].color)} aria-pressed={keepGrade === q} onclick={() => ((keepGrade = keepGrade === q ? null : q), (pouchArmed = null))}>
            {QUALITY_TIERS[q].name}
          </button>
        {/each}
        {#if keepGrade}
          <span class="num">{fmt(matchUnits)} · {fmt(matchValue)} 🪙{#if reachesGood}&ensp;<span class="warn">⚠ good stock</span>{/if}</span>
          <button type="button" class="tb" disabled={matchUnits === 0} data-testid="pouch-sell" onclick={() => housekeep('sell')}>Sell ≤ {QUALITY_TIERS[keepGrade].name}</button>
          <button type="button" class="tb ghost" disabled={matchUnits === 0} data-testid="pouch-dump" onclick={() => housekeep('dump')}>Dump ≤ {QUALITY_TIERS[keepGrade].name}</button>
        {/if}
      </div>
      <div class="armed" role="status">{pouchQuestion}</div>
      <div class="pouch-grid">
        {#each ingredients as ing (ing.id)}
          <div class="pouch-item">
            <div class="pouch-name">{ing.icon} {ing.name}</div>
            {#if MATERIALS[ing.id]?.desc}<div class="dim ellip">{MATERIALS[ing.id].desc}</div>{/if}
            {#each ing.grades as g (g.quality)}
              <div class="grade-row" style:--tint={ink(QUALITY_TIERS[g.quality].color)}>
                <span class="grade-name">{g.name}</span>
                <span class="dim num">×{fmt(g.qty)}</span>
                <span class="spacer"></span>
                <button type="button" class="tb" onclick={() => result(send(sellStackable({ id: ing.id, quality: g.quality, qty: g.qty })))}>Sell ({fmt(g.sell * g.qty)} 🪙)</button>
                <button type="button" class="tb ghost" onclick={() => dumpGrade(ing.id, g.quality, g.qty)}>Dump</button>
              </div>
            {/each}
          </div>
        {/each}
      </div>
    {/if}
    <div class="reason" role="status">{lastReason ?? ''}</div>
  </Modal>
{/if}

<style>
  .panel {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    max-width: 48rem;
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

  .dim {
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }

  .num {
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
  }

  .reason,
  .armed {
    min-height: 1.4em;
    color: var(--color-warn);
    font-size: var(--text-sm);
  }

  .warn {
    color: var(--color-warn);
  }

  .win-title {
    font-weight: 600;
  }

  .win-section {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin: var(--space-2) 0;
    font-size: var(--text-sm);
  }

  .win-buttons {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin: var(--space-2) 0;
  }

  .btn,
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

  .btn {
    padding: var(--space-1) var(--space-3);
  }

  .btn:disabled,
  .tb:disabled {
    border-style: dashed;
    border-color: var(--text-off);
    background: transparent;
    color: var(--text-off);
    cursor: not-allowed;
    filter: grayscale(1);
    opacity: 1;
  }

  .ghost {
    border-color: color-mix(in srgb, var(--color-danger) 50%, var(--edge));
    color: var(--color-danger);
  }

  .chip {
    border-color: var(--rar);
    border-radius: var(--radius-round);
  }

  .chip[aria-pressed='true'] {
    background: color-mix(in srgb, var(--rar) 22%, var(--color-surface-raised));
  }

  .housekeep {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1) var(--space-2);
    margin-bottom: var(--space-1);
  }

  .pouch-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr));
    gap: var(--space-2);
  }

  .pouch-item {
    padding: var(--space-2);
    border: var(--border);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
  }

  .pouch-name {
    font-weight: 600;
  }

  .ellip {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .grade-row {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin-top: var(--space-1);
    padding-left: var(--space-2);
    border-left: 3px solid var(--tint);
    font-size: var(--text-sm);
  }

  .spacer {
    flex: 1;
  }

  /* The focus ring (the old shared cue; docs/UI.md, U9b). */
  button:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }
</style>
