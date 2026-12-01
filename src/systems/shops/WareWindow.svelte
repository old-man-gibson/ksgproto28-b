<script lang="ts">
  import type { DeepReadonly } from '../../kernel';
  import Modal from '../../ui/components/Modal.svelte';
  import { restoreText } from '../../ui/foodLines';
  import GlyphText from '../../ui/icons/GlyphText.svelte';
  import { ticksToTime } from '../../ui/job';
  import { grantLine } from '../../ui/spellLines';
  import { condsText, describeMod, fmt, ITEMS, SLOT_NAMES, WIELD_NAMES, wieldOf } from '../items';
  import { MATERIALS, QUALITY_TIERS } from '../materials';
  import { damageTypeName } from '../mutagens';
  import type { CounterView, ShopLineView } from './index';
  import { offersFive, runeRangeText } from './wares';

  /**
   * One ware, in full: the window a click on a ware card opens. Port of the
   * old `panels/LocationPanel.svelte` ware window (UI port U7c). The card
   * says what a buyer needs to decide; this says everything the ware knows
   * about itself: an item's slot, wield, quality, rune slots, stats, hands,
   * requirements and tags; a material's grade, what using it does and its
   * tags. The price line reads the live shelf, so a purchase updates the
   * count held without closing the window.
   */
  interface Props {
    counter: DeepReadonly<Pick<CounterView, 'name' | 'npcName'>>;
    line: DeepReadonly<ShopLineView>;
    gold: number;
    held: number;
    runesOpen: boolean;
    onbuy: (qty: number) => void;
    onclose: () => void;
  }

  let { counter, line, gold, held, runesOpen, onbuy, onclose }: Props = $props();

  const item = $derived(line.kind === 'item' ? ITEMS[line.id] : undefined);
  const material = $derived(line.kind === 'material' ? MATERIALS[line.id] : undefined);
  const short = $derived(gold < line.price);
  const shortText = $derived(`${line.name} costs ${line.price} gold; ${Math.floor(gold)} on you.`);
</script>

<Modal {onclose}>
  {#snippet title()}
    <div class="win-title">{line.icon} {line.name}</div>
    <div class="dim">{counter.name} · {counter.npcName}</div>
  {/snippet}
  <div class="ware-detail" data-testid="ware-window">
    {#if item}
      {#if item.desc}<p class="dim">{item.desc}</p>{/if}
      <div class="facts">
        <span><span class="dim">slot</span> {SLOT_NAMES[item.slot]}</span>
        {#if item.slot === 'weapon' || item.slot === 'offhand'}
          <span><span class="dim">wield</span> {WIELD_NAMES[wieldOf(item)]}</span>
        {/if}
        <span><span class="dim">quality</span> —</span>
        {#if runesOpen}
          <span><span class="dim">rune slots</span> {runeRangeText(item.id)} (rolled on purchase)</span>
        {/if}
      </div>
      <div class="section">Stats</div>
      {#if item.mods.length === 0 && !item.bonusDamage && !item.mainHand && !item.offHand}
        <div class="dim">No modifiers.</div>
      {/if}
      {#each item.mods as mod, i (i)}<div class="mod">{describeMod(mod)}</div>{/each}
      {#if item.bonusDamage}
        <div class="mod">on hit: +{fmt(item.bonusDamage.value)} {damageTypeName(item.bonusDamage.type)}</div>
      {/if}
      {#if item.mainHand}<div class="mod">🤜 Main hand — {item.mainHand.desc}</div>{/if}
      {#if item.offHand}<div class="mod">🤛 Off hand — {item.offHand.desc}</div>{/if}
      {#if item.requirements?.length}
        <div class="section">Requires</div>
        <div class="mod" class:unmet={!line.met}>{line.met ? '✔' : '🔒'} {condsText(item.requirements)}</div>
      {/if}
      {#if item.tags.length}
        <div class="section">Tags</div>
        <div class="tags">{#each item.tags as t, i (i)}<span class="tag">{t}</span>{/each}</div>
      {/if}
    {:else if material}
      {#if material.desc}<p class="dim">{material.desc}</p>{/if}
      {#if material.graded && line.quality}
        <div class="facts">
          <span><span class="dim">quality</span> {QUALITY_TIERS[line.quality].name} (sold at this grade only)</span>
        </div>
      {/if}
      {#if material.consumable}
        {@const c = material.consumable}
        <div class="section">On use</div>
        {#each c.restore ?? [] as r, i (i)}<div class="mod">{restoreText(r)}</div>{/each}
        {#each c.grants ?? [] as g, i (i)}<div class="mod">{grantLine(g)}</div>{/each}
        {#if c.cures?.length}<div class="mod">cures: {c.cures.join(', ')}</div>{/if}
        {#if c.cooldown}<div class="mod dim">cooldown {ticksToTime(c.cooldown)}</div>{/if}
      {/if}
      {#if material.craftTags?.length}
        <div class="section">Tags</div>
        <div class="tags">{#each material.craftTags as t, i (i)}<span class="tag">{t}</span>{/each}</div>
      {/if}
    {/if}
    <div class="ware-buy">
      <span class="price-line">
        <b class="num">{line.price} <GlyphText text="🪙" /></b>
        <span class="dim num">· {Math.floor(gold)} on you · have {held}</span>
      </span>
      <span class="ware-btns">
        <button type="button" class="small" disabled={short} title={short ? shortText : undefined} onclick={() => onbuy(1)}>Buy</button>
        {#if offersFive(line)}
          <button type="button" class="small" disabled={short} title={short ? shortText : undefined} onclick={() => onbuy(5)}>×5</button>
        {/if}
      </span>
    </div>
  </div>
</Modal>

<style>
  .win-title {
    font-weight: 600;
  }

  .dim {
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }

  p {
    margin: 0;
  }

  .ware-detail {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    min-width: 17.5rem;
  }

  .facts {
    display: flex;
    flex-wrap: wrap;
    gap: 2px var(--space-3);
    font-size: var(--text-sm);
  }

  .section {
    margin-top: var(--space-1);
    color: var(--color-text-dim);
    font-size: var(--text-sm);
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  .mod {
    padding-left: var(--space-2);
  }

  .mod.unmet {
    color: var(--color-danger);
  }

  .tags {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
  }

  .tag {
    padding: 1px 6px;
    border: var(--border);
    border-radius: var(--radius-pill);
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }

  .ware-buy {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    margin-top: var(--space-2);
    padding-top: var(--space-2);
    border-top: var(--border);
  }

  /* The free width of the line: the gold and the count changing move neither button. */
  .price-line {
    flex: 1 1 auto;
    min-width: 0;
  }

  .num {
    font-variant-numeric: tabular-nums;
  }

  .ware-btns {
    display: flex;
    flex: none;
    gap: var(--space-1);
  }

  .small {
    box-sizing: border-box;
    min-width: 3rem;
    height: 1.625rem;
    padding: 0 var(--space-2);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    font-family: var(--font-ui);
    font-size: var(--text-sm);
    white-space: nowrap;
    cursor: pointer;
  }

  .small:disabled {
    border-style: dashed;
    border-color: var(--text-off);
    background: transparent;
    color: var(--text-off);
    cursor: not-allowed;
    filter: grayscale(1);
    opacity: 1;
  }

  .small:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }
</style>
