<script lang="ts">
  import items from '../systems/items';
  import Box from './components/Box.svelte';
  import { viewOf } from './game.svelte';
  import ArtIcon from './icons/ArtIcon.svelte';
  import { SLOT_ART } from './icons/slotArt';

  // The worn pieces as a 3 by 3 grid: weapon, head, off hand / hands, chest,
  // back / legs, feet, accessory. Slots past those nine (extra arms) follow.
  // Layout rule: every cell has one fixed height; a long name is cut.
  const slots = $derived(viewOf(items).slots);

  const ORDER = ['weapon', 'head', 'offhand', 'hands', 'chest', 'back', 'legs', 'feet', 'accessory'];
  const rank = (slot: string) => {
    const at = ORDER.indexOf(slot);
    return at < 0 ? ORDER.length : at;
  };
  const grid = $derived([...slots].sort((a, b) => rank(a.slot) - rank(b.slot)));
</script>

<Box title="Worn" data-testid="worn">
  <ul class="grid">
    {#each grid as row (row.slot)}
      <li class="cell" class:filled={row.item !== null} data-testid="worn-{row.slot}">
        <span class="slot">{row.name}</span>
        <span class="what">
          <!-- The piece's icon, or the slot's ghost when empty; nothing without the art files and no emoji. -->
          <ArtIcon of={row.item ?? { icon: '', art: SLOT_ART[row.slot] }} />
          <span class="item">{row.item?.name ?? (row.takenBy ? 'Held' : 'Empty')}</span>
        </span>
      </li>
    {/each}
  </ul>
</Box>

<style>
  .grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-1);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .cell {
    display: flex;
    flex-direction: column;
    gap: 2px;
    height: 3.25rem;
    padding: var(--space-1);
    overflow: hidden;
    border: var(--border);
    background: var(--color-surface);
    color: var(--color-text-dim);
  }

  .cell.filled {
    border-color: var(--color-accent);
    background: var(--color-surface-raised);
    color: var(--color-text);
  }

  .slot {
    font-size: 0.625rem;
    letter-spacing: 0.08em;
    line-height: 0.75rem;
    text-transform: uppercase;
    color: var(--color-text-dim);
  }

  .what {
    display: flex;
    align-items: flex-start;
    gap: var(--space-1);
    min-width: 0;
  }

  .item {
    display: -webkit-box;
    min-width: 0;
    overflow: hidden;
    font-size: var(--text-sm);
    line-height: 1rem;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow-wrap: anywhere;
  }
</style>
