<script lang="ts">
  import type { DeepReadonly } from '../../kernel';
  import Modal from '../../ui/components/Modal.svelte';
  import Tip from '../../ui/components/Tip.svelte';
  import { send, viewOf } from '../../ui/game.svelte';
  import { packPrefs, setSpareView } from '../../ui/packPrefs.svelte';
  import counters from '../counters';
  import martial from '../martial';
  import { RARITIES } from '../monsters';
  import items, {
    allowedSlots,
    arrangeInventory,
    categoriesPresent,
    equipItem,
    findSpares,
    fmt,
    isMaxRarity,
    isSpareStack,
    itemCategory,
    itemDefOf,
    itemRarity,
    rarityAtMost,
    RARITY_IDS,
    runesOpenIn,
    sellItems,
    SLOT_NAMES,
    SORT_LABELS,
    SORT_MODES,
    spareCount,
    spareLot,
    stackKey,
    tallySpares,
    type ItemRow,
    type ItemStack,
    type RarityId,
    type SlotId,
  } from './index';
  import ItemCell from './ItemCell.svelte';
  import ItemDetail from './ItemDetail.svelte';
  import ItemTitle from './ItemTitle.svelte';
  import { compareLines, fitNote, handName, optionFor, slotText } from './itemUi';
  import { spareInputOf, spareLine, spareNote } from './spareMarks';
  import { ink } from '../../ui/ink';

  /**
   * The pack as a grid of stacks: sort, stack identical items, select several
   * and sell them, filter the selection by kind and rarity. A tile opens the
   * stack's window: what it is, how it differs from the piece worn in its
   * slot, equip into each hand it fits, sell one or all. A double click
   * equips. Port of the inventory half of the old `panels/EquipmentPanel.svelte`;
   * mounted by the Inventory panel.
   *
   * A sale of gear that cannot roll better (an affix and every rune slot)
   * takes a second press: the old build asked with a confirm dialog.
   *
   * Spare marks (`spares.ts`): a stack whose every item a held or worn item
   * beats is dashed and dimmed, or hidden; a stack partly spare says how
   * many. Sell spares sells every spare item. The grid has a fixed height
   * and scrolls inside, and the spare bar's row is always laid out, so loot
   * that drops in a fight moves nothing below the pack.
   */
  type Row = DeepReadonly<ItemRow>;

  const view = $derived(viewOf(items));
  /** Rune slots show while runecarving is open: the counters view's flag (the items view does not carry it). */
  const runesOpen = $derived(runesOpenIn(viewOf(counters)));
  const stacks = $derived(arrangeInventory(view.inventory, packPrefs.sort, packPrefs.group));
  /** The same object while the blade is unchanged (the martial view keeps it): the marks rerun with the pack, not with every tick. */
  const sheathed = $derived(viewOf(martial).sheathedItem);
  /** Every uid a saved loadout names: never marked, it beats and holds a hand. The same array while the shelf is unchanged. */
  const named = $derived(viewOf(martial).loadoutUids);

  // ---- spare marks ----

  const spareMap = $derived(findSpares(spareInputOf(view, sheathed, runesOpen, named)));
  const tally = $derived(tallySpares(stacks, spareMap));
  const spareItems = $derived(spareLot(view.inventory, spareMap));
  const spareValue = $derived(spareItems.reduce((sum, i) => sum + i.sell, 0));
  const wholeSpare = $derived(stacks.filter((s) => isSpareStack(s, spareMap)));
  const wholeKeys = $derived(new Set(wholeSpare.map((s) => s.key)));
  const shownStacks = $derived(packPrefs.spares === 'hide' ? stacks.filter((s) => !wholeKeys.has(s.key)) : stacks);
  /** Items the grid is not drawing: select-all, the filters and Sell n skip them. */
  const hiddenUids = $derived(new Set<number>(packPrefs.spares === 'hide' ? wholeSpare.flatMap((s) => s.items.map((i) => i.uid)) : []));

  /** The item that beats a spare member of a stack. */
  function beaterOf(stack: ItemStack<Row>) {
    for (const item of stack.items) {
      const by = spareMap.get(item.uid);
      if (by) return by;
    }
    return null;
  }

  function toggleSpareView(): void {
    const next = packPrefs.spares === 'dim' ? 'hide' : 'dim';
    setSpareView(next);
    // Hidden stacks must not stay ticked.
    if (next === 'hide') {
      picked = new Set();
      filterCats = new Set();
      filterRarity = null;
    }
  }

  let lastReason = $state<string | null>(null);
  /** The sale waiting for its second press, and what the first press said. */
  let armed = $state<{ key: string; question: string } | null>(null);

  function result(r: { ok: boolean; reason?: string }): boolean {
    lastReason = r.ok ? null : (r.reason ?? null);
    return r.ok;
  }

  /** Sell a lot. Gear that cannot roll better is gone for good once sold: that takes a second press. */
  function sell(lot: readonly Row[], key: string): boolean {
    const peak = lot.filter((i) => isMaxRarity(i));
    if (peak.length > 0 && armed?.key !== key) {
      const what = peak.length === 1 ? peak[0].name : `${peak.length} items`;
      armed = { key, question: `${what}: max rune slots and a bonus, as good as it gets. Press again to sell anyway.` };
      return false;
    }
    armed = null;
    return result(send(sellItems({ uids: lot.map((i) => i.uid) })));
  }

  // ---- the open window ----

  /** The window follows the item it was opened on: a socket move puts it in another stack; a sale falls back to its twins. */
  let open = $state<{ uid: number; key: string } | null>(null);
  const openStack = $derived.by(() => {
    if (!open) return null;
    const { uid, key } = open;
    return stacks.find((s) => s.items.some((i) => i.uid === uid)) ?? stacks.find((s) => stackKey(s.item) === key) ?? null;
  });
  $effect(() => {
    if (open && !openStack) open = null;
  });

  function openOf(stack: ItemStack<Row>): void {
    armed = null;
    open = { uid: stack.item.uid, key: stackKey(stack.item) };
  }

  /** The hands and slots a piece may go into, best fit first. */
  const targets = (item: Row): SlotId[] => {
    const def = itemDefOf(item);
    return def ? allowedSlots(def, view.arms) : [];
  };

  function equip(stack: ItemStack<Row>, slot?: SlotId): void {
    if (!stack.item.canEquip) return;
    if (result(send(equipItem({ uid: stack.item.uid, ...(slot ? { slot } : {}) })))) open = null;
  }

  const wornIn = (slot: SlotId) => view.slots.find((s) => s.slot === slot)?.item ?? null;

  // ---- selection ----

  let selecting = $state(false);
  let picked = $state(new Set<number>());
  let filterCats = $state(new Set<string>());
  let filterRarity = $state<RarityId | null>(null);
  const filtersActive = $derived(filterCats.size > 0 || filterRarity !== null);

  // A ticked item whose stack the grid hides is not part of Sell n.
  const pickedItems = $derived(view.inventory.filter((i) => picked.has(i.uid) && !hiddenUids.has(i.uid)));
  const pickedValue = $derived(pickedItems.reduce((sum, i) => sum + i.sell, 0));
  const categories = $derived(categoriesPresent(view.inventory));
  const rarities = $derived(RARITY_IDS.filter((r) => view.inventory.some((i) => itemRarity(i) === r)));

  const stackPicked = (stack: ItemStack<Row>) => stack.items.every((i) => picked.has(i.uid));

  function togglePick(stack: ItemStack<Row>): void {
    const next = new Set(picked);
    const on = !stackPicked(stack);
    for (const item of stack.items) {
      if (on) next.add(item.uid);
      else next.delete(item.uid);
    }
    picked = next;
    // A hand edit no longer matches the chips.
    filterCats = new Set();
    filterRarity = null;
  }

  function setSelecting(on: boolean): void {
    selecting = on;
    picked = new Set();
    filterCats = new Set();
    filterRarity = null;
    armed = null;
    if (on) open = null;
  }

  function pickAll(): void {
    filterCats = new Set();
    filterRarity = null;
    picked = new Set(view.inventory.filter((i) => !hiddenUids.has(i.uid)).map((i) => i.uid));
  }

  function clearPicks(): void {
    filterCats = new Set();
    filterRarity = null;
    picked = new Set();
  }

  function matches(i: Row): boolean {
    if (hiddenUids.has(i.uid)) return false;
    if (filterCats.size && !filterCats.has(itemCategory(i).key)) return false;
    if (filterRarity && !rarityAtMost(i, filterRarity)) return false;
    return true;
  }

  /** The chips narrow together: kinds OR each other, AND the rarity ceiling. Any toggle recomputes the selection. */
  function syncFilters(): void {
    picked = filtersActive ? new Set(view.inventory.filter(matches).map((i) => i.uid)) : new Set();
  }

  function toggleCat(key: string): void {
    const next = new Set(filterCats);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    filterCats = next;
    syncFilters();
  }

  function toggleRarity(r: RarityId): void {
    filterRarity = filterRarity === r ? null : r;
    syncFilters();
  }

  function sellPicked(): void {
    if (sell(pickedItems, 'picked')) picked = new Set();
  }
</script>

<!-- How the piece differs from what is worn in `slot`; an empty slot says so. -->
{#snippet versusWorn(item: Row, slot: SlotId)}
  {@const worn = wornIn(slot)}
  {@const cmp = optionFor(item, slot)?.compare ?? null}
  {#if !worn}
    <div class="win-section dim">Slot empty: equips into {SLOT_NAMES[slot]}.</div>
  {:else if cmp}
    <div class="win-section" data-testid="versus-worn">
      <div class="dim">Worn: {worn.name}{runesOpen ? `, ${slotText(worn)}` : ''}</div>
      {#each compareLines(cmp, item, worn, runesOpen) as line, i (i)}
        <div class:better={line.better} class:worse={!line.better}>{line.text}</div>
      {:else}
        <div class="dim">Stats: same as worn</div>
      {/each}
      {#if cmp.conditional}<div class="dim">Conditional bonuses: not compared</div>{/if}
    </div>
  {/if}
{/snippet}

<div class="head">
  <h2>Pack <span class="dim num" data-testid="pack-count">({view.inventory.length})</span></h2>
</div>

{#if view.inventory.length === 0}
  <p class="dim">Nothing in the pack. Monsters drop equipment; exploring turns up the odd coin.</p>
{:else}
  <div class="toolbar">
    <span class="dim">Sort</span>
    {#each SORT_MODES as mode (mode)}
      <button type="button" class="tb" aria-pressed={packPrefs.sort === mode} onclick={() => (packPrefs.sort = mode)}>{SORT_LABELS[mode]}</button>
    {/each}
    <button type="button" class="tb group" aria-pressed={packPrefs.group} onclick={() => (packPrefs.group = !packPrefs.group)}>⧉ Group duplicates</button>
    <button type="button" class="tb" aria-pressed={selecting} data-testid="pack-select" onclick={() => setSelecting(!selecting)}>☑ Select</button>
  </div>
  <!-- Always laid out: a spare appearing in a fight moves nothing. Empty while nothing is spare. -->
  <div class="toolbar spare-bar" data-testid="spare-bar">
    {#if tally.items > 0}
      <Tip>
        <span class="num" data-testid="spare-line">{spareLine(tally, stacks.length, packPrefs.group)}</span>
        {#snippet tip()}
          <div>Spare: an item of the same base and size has every stat and rune slot at least as high.</div>
          <div>Sell spares: every spare item, at its normal price. Socketed runes return to the pack.</div>
        {/snippet}
      </Tip>
      <button type="button" class="tb spare-view" data-testid="spare-view" onclick={toggleSpareView}>Spares: {packPrefs.spares === 'dim' ? 'dimmed' : 'hidden'}</button>
      {#if !selecting}
        <button type="button" class="tb danger" data-testid="sell-spares" onclick={() => sell(spareItems, 'spares')}>Sell spares ({fmt(spareValue)} 🪙)</button>
      {/if}
    {/if}
  </div>
  <div class="armed" role="status">{armed?.key === 'spares' ? armed.question : ''}</div>
  {#if selecting}
    <div class="toolbar select-bar">
      <span class:dim={pickedItems.length === 0} class="num">{pickedItems.length} selected · {fmt(pickedValue)} 🪙</span>
      <button type="button" class="tb" onclick={pickAll}>All</button>
      <button type="button" class="tb" disabled={pickedItems.length === 0 && !filtersActive} onclick={clearPicks}>Clear</button>
      <button type="button" class="tb danger" disabled={pickedItems.length === 0} data-testid="sell-picked" onclick={sellPicked}>
        Sell {pickedItems.length} ({fmt(pickedValue)} 🪙)
      </button>
      <button type="button" class="tb done" onclick={() => setSelecting(false)}>Done</button>
    </div>
    <div class="toolbar chips">
      <span class="dim">Filter</span>
      {#each categories as cat (cat.key)}
        <button type="button" class="chip" aria-pressed={filterCats.has(cat.key)} onclick={() => toggleCat(cat.key)}>{cat.label}</button>
      {/each}
      {#if rarities.length}<span class="chip-sep"></span>{/if}
      {#each rarities as r (r)}
        <button type="button" class="chip" style:--rar={ink(RARITIES[r]?.color)} aria-pressed={filterRarity === r} onclick={() => toggleRarity(r)}>
          ≤ {RARITIES[r]?.name || 'Common'}
        </button>
      {/each}
    </div>
    <div class="armed" role="status">{armed?.key === 'picked' ? armed.question : ''}</div>
  {/if}
  <div class="grid" data-testid="pack-grid">
    {#each shownStacks as stack (stack.key)}
      <ItemCell
        item={stack.item}
        count={stack.items.length}
        locked={!stack.item.canEquip}
        mark={selecting ? stackPicked(stack) : null}
        spareN={spareCount(stack, spareMap)}
        {runesOpen}
        testid="pack-{stack.item.uid}"
        onopen={() => (selecting ? togglePick(stack) : openOf(stack))}
        onact={() => equip(stack)}
      />
    {/each}
  </div>
{/if}
<div class="reason" role="status">{lastReason ?? ''}</div>

{#if open && openStack}
  {@const stack = openStack}
  {@const item = stack.item}
  {@const def = itemDefOf(item)}
  {@const hands = targets(item)}
  <Modal onclose={() => ((open = null), (armed = null))}>
    {#snippet title()}<ItemTitle {item} count={stack.items.length} />{/snippet}
    <ItemDetail {item} {runesOpen} onreason={(r) => (lastReason = r)} />
    {#if def}{@render versusWorn(item, def.slot)}{/if}
    {@const spareN = spareCount(stack, spareMap)}
    {@const by = spareN > 0 ? beaterOf(stack) : null}
    {#if by}
      {#if spareN < stack.items.length}<div class="spare-note dim">Kept: {stack.items.length - spareN} of {stack.items.length}, for the hands or a Loadout.</div>{/if}
      <div class="spare-note dim" data-testid="spare-note">{spareNote(by, runesOpen)}</div>
    {/if}
    <div class="win-buttons">
      {#each hands as hand, i (hand)}
        <button type="button" class="btn" disabled={!item.canEquip} data-testid="equip-{hand}" onclick={() => equip(stack, hand)}>
          {i === 0 && hands.length === 1 ? 'Equip' : `Equip · ${handName(hand)}`}{fitNote(item, hand)}
        </button>
      {/each}
      <button type="button" class="btn" data-testid="sell-one" onclick={() => sell([item], `one:${item.uid}`)}>Sell ({fmt(item.sell)} 🪙)</button>
      {#if stack.items.length > 1}
        <button type="button" class="btn" data-testid="sell-all" onclick={() => sell(stack.items, `all:${item.uid}`)}>Sell all ×{stack.items.length}</button>
      {/if}
    </div>
    <div class="armed" role="status">{armed && armed.key !== 'picked' && armed.key !== 'spares' ? armed.question : ''}</div>
    <div class="reason" role="status">{lastReason ?? ''}</div>
  </Modal>
{/if}

<style>
  .head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-top: var(--space-2);
  }

  h2 {
    margin: 0;
    font-size: var(--text-lg);
  }

  .dim {
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }

  .num {
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
  }

  .toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1);
    font-size: var(--text-sm);
  }

  .tb,
  .chip,
  .btn {
    padding: 2px var(--space-2);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    cursor: pointer;
  }

  .tb[aria-pressed='true'],
  .chip[aria-pressed='true'] {
    border-color: var(--color-accent);
    background: color-mix(in srgb, var(--color-accent) 18%, var(--color-surface-raised));
  }

  .tb:disabled,
  .btn:disabled {
    border-style: dashed;
    border-color: var(--text-off);
    background: transparent;
    color: var(--text-off);
    cursor: not-allowed;
    filter: grayscale(1);
    opacity: 1;
  }

  .group {
    margin-left: auto;
  }

  .select-bar {
    padding: var(--space-1) var(--space-2);
    border: 1px solid var(--color-accent);
    border-radius: var(--radius);
    background: color-mix(in srgb, var(--color-accent) 7%, transparent);
  }

  .danger {
    border-color: color-mix(in srgb, var(--color-danger) 50%, var(--edge));
    color: var(--color-danger);
  }

  .done {
    margin-left: auto;
  }

  .chip {
    border-color: var(--rar, var(--edge));
    border-radius: var(--radius-round);
  }

  .chip-sep {
    width: 1px;
    height: 1rem;
    background: var(--color-border);
  }

  .armed,
  .reason {
    min-height: 1.4em;
    color: var(--color-warn);
    font-size: var(--text-sm);
  }

  /* A fixed height that scrolls inside: a stack that comes or goes moves nothing below. */
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(56px, 1fr));
    grid-auto-rows: max-content;
    align-content: start;
    gap: var(--space-2);
    height: 16rem;
    padding: 2px;
    overflow-y: auto;
  }

  .spare-bar {
    min-height: 1.75rem;
  }

  .spare-view {
    margin-left: auto;
  }

  .spare-note {
    margin-top: var(--space-1);
  }

  .win-section {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin: var(--space-2) 0;
    font-size: var(--text-sm);
  }

  .better {
    color: var(--color-ok);
  }

  .worse {
    color: var(--color-danger);
  }

  .win-buttons {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin-top: var(--space-3);
  }

  /* The focus ring (the old shared cue; docs/UI.md, U9b). */
  button:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  /* A box that scrolls is a tab stop when it holds no control (Chromium): its
     focus ring sits inside it (docs/UI.md, U9b). */
  .grid:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-inset);
  }
</style>
