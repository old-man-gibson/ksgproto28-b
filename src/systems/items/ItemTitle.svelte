<script lang="ts">
  import type { DeepReadonly } from '../../kernel';
  import ArtIcon from '../../ui/icons/ArtIcon.svelte';
  import type { ItemRow } from './index';
  import { isMaxRarity } from './inventory';
  import { rarityColor, rarityName } from './itemUi';
  import { fmt } from './format';
  import { ink } from '../../ui/ink';

  /** An item window's title: the icon and name in the rarity's colour, then rarity, slot, price, and "★ maxed". The old `itemTitle` snippet. */
  let { item, count = 1 }: { item: DeepReadonly<ItemRow>; count?: number } = $props();
</script>

<div class="win-title" style:color={ink(rarityColor(item))}>
  <ArtIcon of={item} />
  {item.name}{count > 1 ? ` ×${count}` : ''}
</div>
<div class="sub">
  {rarityName(item)} · {item.slotName} · {fmt(item.sell)} 🪙{isMaxRarity(item) ? ' · ★ maxed' : ''}
</div>

<style>
  .win-title {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-weight: 600;
  }

  .sub {
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }
</style>
