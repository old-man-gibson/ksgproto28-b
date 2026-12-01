<script lang="ts">
  import type { DeepReadonly } from '../../kernel';
  import Modal from '../../ui/components/Modal.svelte';
  import Tip from '../../ui/components/Tip.svelte';
  import { send, viewOf } from '../../ui/game.svelte';
  import ArtIcon from '../../ui/icons/ArtIcon.svelte';
  import { FLOATING_SLOT_ART, SLOT_ART } from '../../ui/icons/slotArt';
  import { packPrefs } from '../../ui/packPrefs.svelte';
  import counters from '../counters';
  import martial from '../martial';
  import stats from '../stats';
  import items, {
    allowedSlots,
    arrangeInventory,
    equipItem,
    findSpares,
    isSpareStack,
    itemDefOf,
    runesOpenIn,
    telekineticGrip,
    unequipSlot,
    type ItemRow,
    type SlotId,
  } from './index';
  import { spareInputOf } from './spareMarks';
  import ItemCell from './ItemCell.svelte';
  import ItemDetail from './ItemDetail.svelte';
  import ItemTitle from './ItemTitle.svelte';
  import { fitNote, FLOATING_ICON, floatingSlotLine, floatingWornLine, handName, SLOT_ICONS } from './itemUi';
  import SlotPicker from './SlotPicker.svelte';

  /**
   * The body's slots as a grid of tiles. A worn piece's tile opens its
   * window (take it off, swap it, move it to the other hand, its rune
   * slots); a double click takes it off. An empty slot opens the list of
   * pack pieces that fit, each with how it differs from what is worn. Port of
   * the equipment half of the old `panels/EquipmentPanel.svelte`; the pack is
   * the Inventory panel's (`Pack.svelte`).
   */
  type Row = DeepReadonly<ItemRow>;
  type Selection = { kind: 'equipped'; slot: SlotId } | { kind: 'picker'; slot: SlotId };

  const view = $derived(viewOf(items));
  /** Rune slots show while runecarving is open: the counters view's flag (the items view does not carry it). */
  const runesOpen = $derived(runesOpenIn(viewOf(counters)));
  const stacks = $derived(arrangeInventory(view.inventory, packPrefs.sort, packPrefs.group));
  const sheathed = $derived(viewOf(martial).sheathedItem);
  /** Every uid a saved loadout names: never marked, it beats and holds a hand. The same array while the shelf is unchanged. */
  const named = $derived(viewOf(martial).loadoutUids);
  /** The stacks spare whole, which the slot picker folds away: read while the picker is open only. */
  const spareKeys = $derived.by(() => {
    if (selected?.kind !== 'picker') return new Set<string>();
    const spare = findSpares(spareInputOf(view, sheathed, runesOpen, named));
    return new Set(stacks.filter((s) => isSpareStack(s, spare)).map((s) => s.key));
  });

  let selected = $state<Selection | null>(null);
  let lastReason = $state<string | null>(null);

  /** The mind's grip on a floating weapon, from the formula Wisdom (old `telekineticGrip(gs)`). */
  const grip = $derived(telekineticGrip(viewOf(stats).formula.wis));

  const slotRow = (slot: SlotId) => view.slots.find((s) => s.slot === slot) ?? null;
  const floats = (slot: SlotId) => slotRow(slot)?.floats ?? false;
  const openRow = $derived(selected?.kind === 'equipped' ? (slotRow(selected.slot)?.item ?? null) : null);
  /** Pack pieces that fit a slot. */
  const fits = (slot: SlotId) => stacks.filter((s) => s.item.options.some((o) => o.slot === slot)).length;

  // Taking off the piece in an open window leaves nothing to show.
  $effect(() => {
    if (selected?.kind === 'equipped' && !openRow) selected = null;
  });

  function result(r: { ok: boolean; reason?: string }): boolean {
    lastReason = r.ok ? null : (r.reason ?? null);
    return r.ok;
  }

  function takeOff(slot: SlotId): void {
    result(send(unequipSlot({ slot })));
  }

  function equipInto(item: Row, slot: SlotId): void {
    if (result(send(equipItem({ uid: item.uid, slot })))) selected = { kind: 'equipped', slot };
  }

  /** The other hands a worn piece could move to (the old `otherHands`): the slots it allows, but the one it is in. */
  function otherHands(item: Row, worn: SlotId): SlotId[] {
    const def = itemDefOf(item);
    return def ? allowedSlots(def, view.arms).filter((s) => s !== worn) : [];
  }

  /** Moving hands goes through the pack: take it off, then equip it in the other hand. */
  function moveHand(item: Row, from: SlotId, to: SlotId): void {
    if (!result(send(unequipSlot({ slot: from })))) return;
    if (result(send(equipItem({ uid: item.uid, slot: to })))) selected = { kind: 'equipped', slot: to };
  }
</script>

<section class="panel" aria-label="Equipment">
  <h2>Equipment <span class="dim num">{view.arms} arms</span></h2>
  <p class="dim hint">Open a slot to equip, swap or take off a piece. A double click takes a worn piece off.</p>
  <div class="grid" data-testid="equipment-grid">
    {#each view.slots as row (row.slot)}
      {#if row.item}
        <ItemCell
          item={row.item}
          {runesOpen}
          testid="slot-{row.slot}"
          onopen={() => (selected = { kind: 'equipped', slot: row.slot })}
          onact={() => takeOff(row.slot)}
        />
      {:else if row.takenBy}
        <Tip block>
          <span class="cell empty blocked" data-testid="slot-{row.slot}" aria-label="{row.name}: taken by {row.takenBy}">
            <span class="icon"><ArtIcon of={{ icon: '🚫' }} size={32} /></span>
          </span>
          {#snippet tip()}
            <div class="tip-head">{row.name}</div>
            <div>Taken by {row.takenBy}: it needs both hands.</div>
          {/snippet}
        </Tip>
      {:else}
        {@const n = fits(row.slot)}
        <!-- A grip the mind holds: a dotted accent border and the floating mark; its window says what it is. -->
        <button
          type="button"
          class="cell empty"
          class:floats={row.floats}
          aria-label="{row.name}: {row.floats ? 'floating weapon slot, ' : ''}empty, {n} piece{n === 1 ? '' : 's'} fit"
          data-testid="slot-{row.slot}"
          onclick={() => (selected = { kind: 'picker', slot: row.slot })}
        >
          <span class="icon">
            <ArtIcon
              of={row.floats ? { icon: FLOATING_ICON, art: FLOATING_SLOT_ART } : { icon: SLOT_ICONS[row.slot], art: SLOT_ART[row.slot] }}
              size={32}
            />
          </span>
          {#if n > 0}<span class="count">{n}</span>{/if}
        </button>
      {/if}
    {/each}
  </div>
  <div class="reason" role="status">{lastReason ?? ''}</div>
</section>

{#if selected?.kind === 'equipped' && openRow}
  {@const slot = selected.slot}
  {@const item = openRow}
  <Modal onclose={() => (selected = null)}>
    {#snippet title()}<ItemTitle {item} />{/snippet}
    <ItemDetail
      {item}
      worn={slot}
      {runesOpen}
      floating={floats(slot) ? floatingWornLine(grip) : null}
      onreason={(r) => (lastReason = r)}
    />
    <div class="win-buttons">
      <button type="button" class="btn" data-testid="unequip" onclick={() => takeOff(slot)}>Unequip</button>
      <button type="button" class="btn" data-testid="swap" disabled={fits(slot) === 0} onclick={() => (selected = { kind: 'picker', slot })}>Swap</button>
      {#each otherHands(item, slot) as hand (hand)}
        <button type="button" class="btn" data-testid="move-{hand}" onclick={() => moveHand(item, slot, hand)}>Move to {handName(hand)}{fitNote(item, hand)}</button>
      {/each}
    </div>
    {#if fits(slot) === 0}<div class="dim">Swap: nothing in the pack fits this slot.</div>{/if}
    <div class="reason" role="status">{lastReason ?? ''}</div>
  </Modal>
{:else if selected?.kind === 'picker'}
  <SlotPicker
    slot={selected.slot}
    {stacks}
    worn={slotRow(selected.slot)?.item ?? null}
    {runesOpen}
    spare={spareKeys}
    floating={floats(selected.slot) ? floatingSlotLine(grip) : null}
    onequip={equipInto}
    onclose={() => (selected = null)}
  />
{/if}

<style>
  .panel {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    max-width: 40rem;
  }

  h2 {
    margin: var(--space-2) 0 0;
    font-size: var(--text-lg);
  }

  .hint {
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

  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(56px, 1fr));
    gap: var(--space-2);
  }

  .cell {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    width: 100%;
    aspect-ratio: 1;
    padding: 0;
    border: 1px dashed var(--color-border);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    cursor: pointer;
  }

  .cell:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  .cell.empty .icon {
    opacity: 0.28;
    filter: grayscale(1);
  }

  .cell.blocked {
    opacity: 0.4;
    cursor: help;
  }

  .cell.empty.floats {
    border-style: dotted;
    border-color: var(--color-accent);
  }

  .count {
    position: absolute;
    right: 2px;
    bottom: 2px;
    padding: 1px 3px;
    border-radius: var(--radius);
    background: var(--color-bg);
    font-size: 0.65rem;
    font-weight: 600;
    line-height: 1;
  }

  .reason {
    min-height: 1.4em;
    color: var(--color-warn);
    font-size: var(--text-sm);
  }

  .win-buttons {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin-top: var(--space-3);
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

  .btn:disabled {
    border-style: dashed;
    border-color: var(--text-off);
    background: transparent;
    color: var(--text-off);
    cursor: not-allowed;
    filter: grayscale(1);
    opacity: 1;
  }

  .tip-head {
    font-weight: 600;
  }

  /* The focus ring (the old shared cue; docs/UI.md, U9b). */
  .btn:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }
</style>
