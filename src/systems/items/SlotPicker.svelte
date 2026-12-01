<script lang="ts">
  import type { DeepReadonly } from '../../kernel';
  import Modal from '../../ui/components/Modal.svelte';
  import ArtIcon from '../../ui/icons/ArtIcon.svelte';
  import { FLOATING_SLOT_ART, SLOT_ART } from '../../ui/icons/slotArt';
  import { itemDefOf, SLOT_NAMES, type SlotId } from './defs';
  import { describeMod } from './format';
  import type { ItemRow } from './index';
  import type { ItemStack } from './inventory';
  import { compareLines, FLOATING_ICON, optionFor, pickLabel, rarityColor, SLOT_ICONS, slotText } from './itemUi';
  import { ink } from '../../ui/ink';

  /**
   * Equip into one slot: every pack stack that fits it, listed with how it
   * differs from the piece worn there; a stack whose requirements are unmet
   * is listed and cannot be chosen. Spare stacks sit behind a Show control.
   * Port of the old slot picker window of `panels/EquipmentPanel.svelte`.
   */
  type Row = DeepReadonly<ItemRow>;

  interface Props {
    slot: SlotId;
    stacks: readonly ItemStack<Row>[];
    worn: Row | null;
    runesOpen: boolean;
    /** Keys of the stacks that are spare whole. */
    spare?: ReadonlySet<string>;
    /**
     * The slot is a grip the mind holds: what that means (`floatingSlotLine`).
     * The old empty slot's card said it; here the click that opens this
     * window shows it (UI port U5b).
     */
    floating?: string | null;
    onequip: (item: Row, slot: SlotId) => void;
    onclose: () => void;
  }

  let { slot, stacks, worn, runesOpen, spare = new Set(), floating = null, onequip, onclose }: Props = $props();

  const candidates = $derived(stacks.filter((s) => s.item.options.some((o) => o.slot === slot)));
  const kept = $derived(candidates.filter((s) => !spare.has(s.key)));
  const spareRows = $derived(candidates.filter((s) => spare.has(s.key)));
  let showSpares = $state(false);
</script>

{#snippet pickRow(s: ItemStack<Row>, isSpare: boolean)}
  {@const d = itemDefOf(s.item)}
  {@const cmp = optionFor(s.item, slot)?.compare ?? null}
  <button type="button" class="pick" class:spare={isSpare} disabled={!s.item.canEquip} data-testid="pick-{s.item.uid}" onclick={() => onequip(s.item, slot)}>
    <span class="icon" style:color={ink(rarityColor(s.item))}><ArtIcon of={s.item} /></span>
    <span class="pick-name">{pickLabel(s.item, s.items.length, slot, runesOpen)}</span>
    {#if !cmp}
      <span class="pick-mods dim">
        {#each (d?.mods ?? []).slice(0, 2) as mod, i (i)}{describeMod(mod)}&ensp;{/each}
        {#if s.item.affix}<span class="affix">✦{s.item.affix.name}</span>{/if}
      </span>
    {/if}
    {#if !s.item.canEquip}<span class="reqs">🔒</span>{/if}
    {#if cmp}
      <span class="pick-delta">
        {#each compareLines(cmp, s.item, worn, runesOpen) as line, i (i)}
          <span class:better={line.better} class:worse={!line.better}>{line.text}</span>
        {:else}
          <span class="dim">Stats: same as worn</span>
        {/each}
        {#if cmp.conditional}<span class="dim">Conditional bonuses: not compared</span>{/if}
      </span>
    {/if}
  </button>
{/snippet}

<Modal {onclose}>
  {#snippet title()}
    <div class="win-title">
      <ArtIcon of={floating ? { icon: FLOATING_ICON, art: FLOATING_SLOT_ART } : { icon: SLOT_ICONS[slot], art: SLOT_ART[slot] }} /> Equip — {SLOT_NAMES[slot]}
    </div>
    <div class="dim">
      {candidates.length === 0 ? 'Nothing in the pack fits here' : `${candidates.length} piece${candidates.length > 1 ? 's' : ''} fit`}
    </div>
    {#if worn}<div class="dim">Worn: {worn.name}{runesOpen ? `, ${slotText(worn)}` : ''}</div>{/if}
    {#if floating}<div class="floating" data-testid="floating-slot-line">{floating}</div>{/if}
  {/snippet}
  {#if candidates.length === 0}
    <p class="dim">Loot, buy or craft something for this slot.</p>
  {:else}
    <div class="pick-list" data-testid="slot-picker">
      {#each kept as s (s.key)}{@render pickRow(s, false)}{/each}
      {#if spareRows.length > 0}
        <div class="pick-fold dim">
          <span>{spareRows.length} spare stack{spareRows.length > 1 ? 's' : ''} {showSpares ? 'listed' : 'not listed'}.</span>
          <button type="button" class="small" onclick={() => (showSpares = !showSpares)}>{showSpares ? 'Hide' : 'Show'}</button>
        </div>
        {#if showSpares}
          {#each spareRows as s (s.key)}{@render pickRow(s, true)}{/each}
        {/if}
      {/if}
    </div>
  {/if}
</Modal>

<style>
  .win-title {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-weight: 600;
  }

  .dim {
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }

  .floating {
    margin-top: var(--space-1);
    color: var(--color-accent);
    font-size: var(--text-sm);
  }

  .pick-list {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }

  .pick {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    gap: 2px var(--space-2);
    align-items: center;
    padding: var(--space-1) var(--space-2);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    font-size: var(--text-sm);
    text-align: left;
    cursor: pointer;
  }

  .pick:disabled {
    border-style: dashed;
    border-color: var(--text-off);
    background: transparent;
    color: var(--text-off);
    cursor: not-allowed;
    filter: grayscale(1);
    opacity: 1;
  }

  .pick.spare {
    border-style: dashed;
    opacity: 0.6;
  }

  /* A spare row that cannot be equipped reads as disabled: no opacity on its text (the old rule). */
  .pick.spare:disabled {
    opacity: 1;
  }

  .pick-name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .pick-mods,
  .pick-delta {
    display: flex;
    flex-wrap: wrap;
    gap: 0 var(--space-3);
    grid-column: 2 / -1;
  }

  .affix {
    color: var(--color-accent);
  }

  .reqs {
    color: var(--color-danger);
  }

  .better {
    color: var(--color-ok);
  }

  .worse {
    color: var(--color-danger);
  }

  .pick-fold {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    margin-top: var(--space-1);
  }

  .small {
    padding: 2px var(--space-2);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    cursor: pointer;
  }

  /* The focus ring (the old shared cue; docs/UI.md, U9b). */
  button:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }
</style>
