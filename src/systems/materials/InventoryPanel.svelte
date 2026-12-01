<script lang="ts">
  import type { DeepReadonly } from '../../kernel';
  import CollectionSection, { type CollEntry, type TierChip } from '../../ui/components/CollectionSection.svelte';
  import Modal from '../../ui/components/Modal.svelte';
  import { send, viewOf } from '../../ui/game.svelte';
  import counters from '../counters';
  import gold from '../gold';
  import { fmt, runesOpenIn } from '../items';
  import Pack from '../items/Pack.svelte';
  import runecarving, { discardRune, discardRunesBatch, sellRune, sellRunesBatch, type HeldRuneView } from '../runecarving';
  import materials, { MATERIALS, QUALITY_TIER_LIST, qualityRank, sellStackable, sellStackablesBatch } from './index';

  /**
   * The inventory panel: gold, the pack (a component of the items system),
   * the runes held (while runecarving is open) and the plain materials, each
   * a collection with a selection that sells or dumps a lot. A tile opens its
   * window. Port of the inventory, rune and material parts of the old
   * `panels/EquipmentPanel.svelte`; the ingredients pouch and the provisions
   * are the Provisions panel's.
   */
  const purse = $derived(viewOf(gold));
  const held = $derived(viewOf(materials));
  /** The rune collection shows while runecarving is open: the counters view's flag. */
  const runesOpen = $derived(runesOpenIn(viewOf(counters)));
  const carving = $derived(viewOf(runecarving));

  let lastReason = $state<string | null>(null);
  function result(r: { ok: boolean; reason?: string }): boolean {
    lastReason = r.ok ? null : (r.reason ?? null);
    return r.ok;
  }

  /** The grade chips: quality ranks, worst to best. Reaching above Common takes a second press. */
  const QUALITY_CHIPS: TierChip[] = QUALITY_TIER_LIST.map((t) => ({ rank: qualityRank(t.id), label: t.name, color: t.color }));
  const QUALITY_WARN = qualityRank('c');

  // ---- runes ----

  /** Catalogue runes, then the carvings (the old socketable order). */
  const runes = $derived<DeepReadonly<HeldRuneView>[]>([...carving.pile, ...carving.carved]);
  /** A carving wears its stone's grade; a catalogue rune has none. */
  const rankOf = (r: DeepReadonly<HeldRuneView>): number | undefined => {
    if (r.grade === null) return undefined;
    const tier = QUALITY_TIER_LIST.find((t) => t.name === r.grade);
    return tier ? qualityRank(tier.id) : undefined;
  };
  const runeEntries = $derived<CollEntry[]>(
    runes.map((r) => {
      const rank = rankOf(r);
      return {
        key: r.ref,
        icon: r.icon,
        label: `${r.name}${r.qty > 1 ? ` ×${fmt(r.qty)}` : ''}`,
        qty: r.qty,
        value: r.sell * r.qty,
        tierRank: rank,
        tint: rank !== undefined ? QUALITY_TIER_LIST[rank].color : 'var(--color-accent)',
      };
    }),
  );

  // ---- materials (plain: graded stock is the ingredients pouch and the provisions) ----

  const plain = $derived(held.held.filter((m) => m.grades.length === 0));
  const materialEntries = $derived<CollEntry[]>(
    plain.map((m) => ({ key: m.id, icon: m.icon, label: `${m.name} ×${fmt(m.qty)}`, qty: m.qty, value: m.sell * m.qty })),
  );

  type Open = { kind: 'rune'; ref: string } | { kind: 'material'; id: string };
  let open = $state<Open | null>(null);
  /** A second press on Discard: the rune it is armed for. */
  let armedDiscard = $state<string | null>(null);

  const openRune = $derived(open?.kind === 'rune' ? (runes.find((r) => r.ref === (open as { ref: string }).ref) ?? null) : null);
  const openMaterial = $derived(open?.kind === 'material' ? (plain.find((m) => m.id === (open as { id: string }).id) ?? null) : null);

  // A rune sold or dumped down to nothing, or a material sold out, leaves nothing to show.
  $effect(() => {
    if (open?.kind === 'rune' && !openRune) open = null;
    if (open?.kind === 'material' && !openMaterial) open = null;
  });

  function close(): void {
    open = null;
    armedDiscard = null;
  }

  function discard(ref: string): void {
    if (armedDiscard !== ref) {
      armedDiscard = ref;
      return;
    }
    armedDiscard = null;
    result(send(discardRune({ ref })));
  }

  const lineOf = (r: DeepReadonly<HeldRuneView>, context: string) => r.effects.find((e) => e.context === context)?.text ?? 'inert';
</script>

<section class="panel" aria-label="Inventory">
  <div class="card row">
    <span class="title">Gold</span>
    <span class="num" data-testid="gold">{Math.floor(purse.gold).toLocaleString('en-US')}</span>
  </div>

  <Pack />

  {#if runesOpen}
    <CollectionSection
      title="🔮 Runes"
      entries={runeEntries}
      noun="rune"
      empty="Runes socket into equipment rune slots: the same rune grants different powers in a weapon, armor, or an accessory. Monsters occasionally drop them, and a carving bench makes your own."
      hint="Only your carvings carry a grade; catalogue runes have none."
      tiers={QUALITY_CHIPS}
      warnRank={QUALITY_WARN}
      testid="runes"
      onOpen={(key) => ((open = { kind: 'rune', ref: key }), (armedDiscard = null))}
      onSell={(keys) => result(send(sellRunesBatch({ refs: keys })))}
      onDump={(keys) => result(send(discardRunesBatch({ refs: keys })))}
    />
  {/if}

  <CollectionSection
    title="Materials"
    entries={materialEntries}
    noun="material"
    empty="Monster parts, herbs, lumber: anything you gather or skin piles up here."
    canDump={false}
    testid="materials"
    onOpen={(key) => (open = { kind: 'material', id: key })}
    onSell={(keys) => result(send(sellStackablesBatch({ refs: keys.map((id) => ({ id, quality: 'c' as const })), noun: 'material' })))}
  />
  <div class="reason" role="status">{lastReason ?? ''}</div>
</section>

{#if openRune}
  {@const r = openRune}
  <Modal onclose={close}>
    {#snippet title()}
      <div class="win-title">{r.icon} {r.name}</div>
      <div class="dim">{r.grade !== null ? 'carved by you' : `×${fmt(r.qty)} held`}</div>
    {/snippet}
    {#if r.desc}<p class="dim">{r.desc}</p>{/if}
    <div class="win-section">
      <div class="mod">⚔️ In a weapon: {lineOf(r, 'weapon')}</div>
      <div class="mod">🛡️ In armor: {lineOf(r, 'armor')}</div>
      <div class="mod">💍 In an accessory: {lineOf(r, 'accessory')}</div>
    </div>
    <p class="dim">Open a piece of gear with empty rune slots to socket this.</p>
    <div class="win-buttons">
      <button type="button" class="btn" data-testid="rune-sell" onclick={() => result(send(sellRune({ ref: r.ref })))}>Sell ({fmt(r.sell)} 🪙)</button>
      <button type="button" class="btn ghost" data-testid="rune-discard" onclick={() => discard(r.ref)}>Discard</button>
    </div>
    <div class="armed" role="status">{armedDiscard === r.ref ? `Discard ${r.name}? Gone for good, no gold for it. Press Discard again.` : ''}</div>
    <div class="reason" role="status">{lastReason ?? ''}</div>
  </Modal>
{:else if openMaterial}
  {@const m = openMaterial}
  <Modal onclose={close}>
    {#snippet title()}
      <div class="win-title">{m.icon} {m.name}</div>
      <div class="dim">×{fmt(m.qty)} · {fmt(m.sell)} 🪙 each</div>
    {/snippet}
    {#if MATERIALS[m.id]?.desc}<p class="dim">{MATERIALS[m.id].desc}</p>{/if}
    <div class="win-buttons">
      <button
        type="button"
        class="btn"
        data-testid="material-sell-all"
        onclick={() => {
          if (result(send(sellStackable({ id: m.id, quality: 'c', qty: m.qty })))) close();
        }}
      >
        Sell all ({fmt(m.sell * m.qty)} 🪙)
      </button>
    </div>
    <div class="reason" role="status">{lastReason ?? ''}</div>
  </Modal>
{/if}

<style>
  .panel {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    max-width: 40rem;
  }

  .card {
    padding: var(--space-3);
    border: var(--border);
    border-radius: var(--radius);
    background: var(--color-surface);
  }

  .row {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-3);
  }

  .title {
    font-size: var(--text-lg);
  }

  .num {
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
  }

  .dim {
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }

  .reason,
  .armed {
    min-height: 1.4em;
    color: var(--color-warn);
    font-size: var(--text-sm);
  }

  .win-title {
    font-weight: 600;
  }

  .win-section {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin: var(--space-2) 0;
  }

  .mod {
    color: var(--pool-xp-ink);
    font-size: var(--text-sm);
  }

  .win-buttons {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin-top: var(--space-2);
  }

  .btn {
    padding: var(--space-1) var(--space-3);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    cursor: pointer;
  }

  .ghost {
    border-color: color-mix(in srgb, var(--color-danger) 50%, var(--edge));
    color: var(--color-danger);
  }

  /* The focus ring (the old shared cue; docs/UI.md, U9b). */
  button:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }
</style>
