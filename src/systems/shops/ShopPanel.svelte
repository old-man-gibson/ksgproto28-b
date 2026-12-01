<script lang="ts">
  import { send, viewOf } from '../../ui/game.svelte';
  import GlyphText from '../../ui/icons/GlyphText.svelte';
  import counters from '../counters';
  import items, { runesOpenIn } from '../items';
  import materials from '../materials';
  import { talkTo } from '../npcs';
  import shops, { buy } from './index';
  import WareWindow from './WareWindow.svelte';
  import { offersFive, wareFacts, wareHeld } from './wares';

  /**
   * The shop panel: every counter at the spot the player stands on. Port of
   * the old Location panel's counter (old `panels/LocationPanel.svelte`, UI
   * port U7c): the head ("known customer" or "stranger prices", the gold on
   * you), a card per ware (the icon, the name, the count held, the facts,
   * the price, Buy, and ×5 on a material that teaches no recipe) and the
   * ware window a card's click opens
   * (`WareWindow.svelte`). Selling is on the Inventory panel (the goods sell
   * anywhere, as in the old build).
   *
   * Nothing moves with what the player holds: the "have" line keeps its
   * height when nothing is held, and a card's facts change only with the
   * runecarving shutter.
   */
  const view = $derived(viewOf(shops));
  const pack = $derived(viewOf(items).inventory);
  const stock = $derived(viewOf(materials).held);
  /** Rune slots are told while the runecarving shutter is open (old `subsystemUnlocked(gs, 'runecarving')`). */
  const runesOpen = $derived(runesOpenIn(viewOf(counters)));

  /** The ware whose card was clicked. The window reads the live shelf by counter and index. */
  let openWare = $state<{ npc: string; index: number } | null>(null);
  const wareCounter = $derived(openWare ? view.counters.find((c) => c.npc === openWare!.npc) : undefined);
  const wareLine = $derived(openWare ? wareCounter?.lines.find((l) => l.index === openWare!.index) : undefined);

  const gold = $derived(Math.floor(view.gold));

  function buyWare(npc: string, index: number, qty: number): void {
    send(buy({ npc, index, qty }));
  }
</script>

<section class="panel" aria-label="Shop">
  {#each view.counters as c (c.npc)}
    <div class="shop" data-testid="shop-{c.npc}">
      <div class="shop-head">
        <b class="shop-name"><GlyphText text="🪙" /> {c.name}</b>
        <span class="dim terms">
          {c.icon} {c.npcName} · {c.met ? 'known customer' : 'stranger prices — say hello'} · <span class="num">{gold}</span> gold on you
        </span>
        {#if !c.met}
          <button type="button" class="small" onclick={() => send(talkTo({ npc: c.npc }))}>🤝 Say hello</button>
        {/if}
      </div>
      <div class="ware-grid" role="list" aria-label="Shelf of {c.name}">
        {#each c.lines as line (line.index)}
          {@const held = wareHeld(line, pack, stock)}
          {@const facts = wareFacts(line, runesOpen)}
          {@const short = view.gold < line.price}
          {@const shortText = `${line.name} costs ${line.price} gold; ${gold} on you.`}
          <div class="ware-card" class:unaffordable={short} role="listitem" data-testid="line-{c.npc}-{line.id}">
            <button type="button" class="ware-open" aria-haspopup="dialog" onclick={() => (openWare = { npc: c.npc, index: line.index })}>
              <span class="ware-top">
                <span class="ware-icon" aria-hidden="true">{line.icon}</span>
                <span class="ware-title">
                  <b>{line.name}</b>
                  <!-- Kept when nothing is held, so buying the first one moves nothing. -->
                  <span class="dim have">{held > 0 ? `have ${held}` : ' '}</span>
                </span>
              </span>
              {#if facts.length}
                <span class="ware-facts">
                  {#each facts as f (f.label)}<span><span class="dim">{f.label}</span> {f.value}</span>{/each}
                </span>
              {/if}
            </button>
            <div class="ware-foot">
              <span class="ware-price num">{line.price} <GlyphText text="🪙" /></span>
              <span class="ware-btns">
                <button type="button" class="small" disabled={short} title={short ? shortText : undefined} onclick={() => buyWare(c.npc, line.index, 1)}>Buy</button>
                {#if offersFive(line)}
                  <button type="button" class="small" disabled={short} title={short ? shortText : undefined} onclick={() => buyWare(c.npc, line.index, 5)}>×5</button>
                {/if}
              </span>
            </div>
          </div>
        {/each}
      </div>
    </div>
  {:else}
    <p class="card dim">No counter here. Counters stand at the district gates of Threshold, at the Forges, the Granary Kitchens, the Alembics and in the Quartermaster's Cage on floor 2.</p>
  {/each}
</section>

{#if openWare && wareCounter && wareLine}
  <WareWindow
    counter={wareCounter}
    line={wareLine}
    gold={view.gold}
    held={wareHeld(wareLine, pack, stock)}
    {runesOpen}
    onbuy={(qty) => openWare && buyWare(openWare.npc, openWare.index, qty)}
    onclose={() => (openWare = null)}
  />
{/if}

<style>
  .panel {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    max-width: 48rem;
  }

  .card {
    padding: var(--space-3);
    border: var(--border);
    border-radius: var(--radius);
    background: var(--color-surface);
  }

  .shop {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  /*
    One line: the name, the terms and the gold (they take the rest of the
    line, so a gold count losing a digit moves nothing), Say hello at the end.
  */
  .shop-head {
    display: flex;
    align-items: baseline;
    gap: var(--space-3);
    min-width: 0;
  }

  .shop-name {
    flex: none;
    font-size: var(--text-lg);
  }

  .terms {
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .shop-head .small {
    flex: none;
  }

  .dim {
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }

  .num {
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  p {
    margin: 0;
  }

  /* One column width for every card: a card never sizes to its name. */
  .ware-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(9.5rem, 1fr));
    gap: var(--space-2);
  }

  .ware-card {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    min-width: 0;
    padding: var(--space-2);
    border: var(--border);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
  }

  .ware-card:hover {
    border-color: var(--color-text-dim);
  }

  .ware-card.unaffordable {
    opacity: 0.7;
  }

  /* The card's upper part opens the ware window. */
  .ware-open {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    min-width: 0;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    font-family: var(--font-ui);
    text-align: left;
    cursor: pointer;
  }

  .ware-open:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  .ware-top {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
  }

  .ware-icon {
    flex: none;
    font-size: 1.125rem;
  }

  /* The rest of the card's width: a count gaining a digit does not size it. */
  .ware-title {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-width: 0;
    line-height: 1.2;
  }

  .ware-title b {
    overflow-wrap: anywhere;
  }

  .have {
    white-space: pre;
  }

  .ware-facts {
    display: flex;
    flex-wrap: wrap;
    gap: 2px var(--space-2);
    font-size: var(--text-sm);
  }

  .ware-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-1);
    margin-top: auto;
  }

  /* The price takes the foot's free width: a price gaining a digit moves neither button. */
  .ware-price {
    flex: 1 1 auto;
    min-width: 0;
  }

  .ware-btns {
    display: flex;
    flex: none;
    gap: var(--space-1);
  }

  .small {
    box-sizing: border-box;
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
