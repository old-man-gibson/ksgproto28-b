<script lang="ts">
  import type { DeepReadonly } from '../../kernel';
  import ArtIcon from '../../ui/icons/ArtIcon.svelte';
  import type { ItemRow } from './index';
  import { isMaxRarity } from './inventory';
  import { rarityColor } from './itemUi';
  import { ink } from '../../ui/ink';

  /**
   * One tile of an item grid: the icon, the affix star (solid when it cannot
   * roll better), the stack count, the lock of unmet requirements, the rune
   * pips, and "n/m spare" on a stack partly spare. Port of the old `cell`
   * snippet of `panels/EquipmentPanel.svelte`.
   *
   * A click opens the item's window; a double click acts (equip, or take off
   * a worn piece): the first click waits a beat to see whether a second
   * comes. In selection mode (`mark` is not null) a click ticks the tile at
   * once. Every badge sits on the tile in a fixed corner: nothing moves the
   * tile when a figure changes.
   */
  interface Props {
    item: DeepReadonly<ItemRow>;
    count?: number;
    /** Requirements unmet: dimmed, a lock in the corner. */
    locked?: boolean;
    /** Null outside selection mode; whether the tile is ticked inside it. */
    mark?: boolean | null;
    /** How many of the stack are spare. All of them: the tile is dashed and dimmed. */
    spareN?: number;
    runesOpen: boolean;
    onopen: () => void;
    onact?: () => void;
    testid?: string;
  }

  let { item, count = 1, locked = false, mark = null, spareN = 0, runesOpen, onopen, onact, testid }: Props = $props();

  const peak = $derived(isMaxRarity(item));
  let pending: ReturnType<typeof setTimeout> | null = null;

  function click(): void {
    if (mark !== null) {
      onopen();
      return;
    }
    if (pending) return;
    pending = setTimeout(() => {
      pending = null;
      onopen();
    }, 260);
  }

  function dblclick(): void {
    if (mark !== null) return;
    if (pending) clearTimeout(pending);
    pending = null;
    onact?.();
  }
</script>

<button
  type="button"
  class="cell"
  class:locked
  class:peak
  class:spare={spareN > 0 && spareN >= count}
  class:marked={mark === true}
  style:--rar={ink(rarityColor(item))}
  aria-label="{item.name}{count > 1 ? ` ×${count}` : ''}"
  aria-pressed={mark ?? undefined}
  data-testid={testid}
  onclick={click}
  ondblclick={dblclick}
>
  <span class="icon"><ArtIcon of={item} size={32} /></span>
  {#if item.affix}<span class="star">{peak ? '★' : '✦'}</span>{/if}
  {#if mark}<span class="tick">✓</span>{:else if locked}<span class="lock">🔒</span>{/if}
  {#if count > 1}<span class="count">{count}</span>{/if}
  {#if spareN > 0 && spareN < count}<span class="spare-part">{spareN}/{count} spare</span>{/if}
  {#if runesOpen && item.slots > 0}
    <span class="pips">
      {#each { length: item.slots } as _, i (i)}<span class="pip" class:filled={i < item.runes.length}></span>{/each}
    </span>
  {/if}
</button>

<style>
  .cell {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    width: 100%;
    aspect-ratio: 1;
    padding: 0;
    border: 1px solid var(--rar, var(--edge));
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    cursor: pointer;
  }

  .cell:hover {
    background: color-mix(in srgb, var(--color-accent) 10%, var(--color-surface-raised));
  }

  .cell:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-inset);
  }

  .cell.locked {
    opacity: 0.65;
  }

  /* A stack spare whole: dashed and dimmed. */
  .cell.spare {
    border-style: dashed;
    opacity: 0.42;
  }

  .cell.spare:hover,
  .cell.spare.marked {
    opacity: 0.85;
  }

  .cell.marked {
    border-color: var(--color-accent);
    background: color-mix(in srgb, var(--color-accent) 18%, var(--color-surface-raised));
    box-shadow: inset 0 0 0 1px var(--color-accent);
  }

  .icon {
    line-height: 1;
  }

  .star {
    position: absolute;
    top: 1px;
    right: 3px;
    color: var(--color-accent);
    font-size: 9px;
  }

  .cell.peak .star {
    font-size: 11px;
    text-shadow: 0 0 5px var(--color-accent);
  }

  .tick,
  .lock {
    position: absolute;
    top: 1px;
    left: 3px;
    font-size: 9px;
  }

  .tick {
    color: var(--color-accent);
    font-size: 11px;
    font-weight: 700;
  }

  .count,
  .spare-part {
    position: absolute;
    padding: 1px 3px;
    border-radius: var(--radius);
    background: var(--color-bg);
    line-height: 1;
  }

  .count {
    right: 2px;
    bottom: 2px;
    font-size: 0.65rem;
    font-weight: 600;
  }

  /* Above the rune pips. */
  .spare-part {
    bottom: 12px;
    left: 2px;
    color: var(--color-text-dim);
    font-size: 9px;
  }

  .pips {
    position: absolute;
    bottom: 3px;
    left: 3px;
    display: flex;
    gap: 2px;
  }

  .pip {
    width: 5px;
    height: 5px;
    box-sizing: border-box;
    border: 1px solid var(--color-accent);
    border-radius: 50%;
  }

  .pip.filled {
    background: var(--color-accent);
  }
</style>
