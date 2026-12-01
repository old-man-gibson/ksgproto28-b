<script lang="ts">
  import Button from '../../ui/components/Button.svelte';
  import Figure from '../../ui/components/Figure.svelte';
  import { send, viewOf } from '../../ui/game.svelte';
  import clock from '../clock';
  import levels from '../levels';
  import resources, { setExerting } from '../resources';
  import skills, { timeSenseAt } from '../skills';
  import TimeSenseReadout from '../skills/TimeSenseReadout.svelte';
  import StatusList from '../statuses/StatusList.svelte';
  import superattrs from '../superattrs';
  import FusionReadout from '../superattrs/FusionReadout.svelte';
  import attributes from './index';

  const attrs = $derived(viewOf(attributes));
  const level = $derived(viewOf(levels));
  const pools = $derived(viewOf(resources));
  const tree = $derived(viewOf(skills));
  const fusion = $derived(viewOf(superattrs));

  let lastReason = $state<string | null>(null);

  function toggleExertion() {
    const result = send(setExerting({ on: !pools.exerting }));
    lastReason = result.ok ? null : result.reason;
  }

  const share = (value: number, max: number) => (max > 0 ? Math.max(0, Math.min(1, value / max)) * 100 : 0);
  const one = (value: number) => value.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const whole = (value: number) => Math.floor(value).toLocaleString('en-US');

  /**
   * The widest text each right-aligned figure can show, so its box keeps its
   * place when the number gains a digit (UI port U9b; the old hidden sizer).
   * Constants far over a long run (level 44 on floor 17 needs 32,105 XP; the
   * pools are in the hundreds); a burned mana pool reads below zero.
   */
  const XP_WIDEST = ['888,888 / 888,888 XP'];
  const POOL_WIDEST = ['-88,888.8 / 88,888'];
  const ATTR_WIDEST = ['8,888.8'];
  const TRAINED_WIDEST = ['Trained 8,888'];
</script>

<section class="panel" aria-label="Character">
  <div class="card head">
    <div class="row">
      <span class="title">Level <span class="num" data-testid="character-level">{level.level}</span></span>
      <span class="dim num"><Figure text="{whole(level.levelXp)} / {whole(level.xpToNext)} XP" widest={XP_WIDEST} /></span>
    </div>
    <div class="bar" role="presentation">
      <div class="fill xp" style:width="{share(level.levelXp, level.xpToNext)}%"></div>
    </div>
    <TimeSenseReadout sense={timeSenseAt(tree.chronosense, viewOf(clock).totalTicks)} />
  </div>

  <h2>Pools</h2>
  <ul class="card list">
    {#each pools.pools as pool (pool.id)}
      <li>
        <div class="row">
          <span class="name">{pool.icon} {pool.name}</span>
          <span class="num"><Figure text="{one(pool.value)} / {whole(pool.max)}" widest={POOL_WIDEST} testid="pool-{pool.id}" /></span>
        </div>
        <div class="bar" role="presentation">
          <div class="fill {pool.id}" style:width="{share(pool.value, pool.max)}%"></div>
          {#if pool.reserve > 0}<div class="mark" style:margin-left="{pool.reserve * 100}%"></div>{/if}
        </div>
        <!-- One line is always reserved, so a lock appearing does not move the list. -->
        <div class="lock" role="status">{pool.lockName ?? ''}</div>
      </li>
    {/each}
  </ul>
  <div class="row actions">
    <Button pressed={pools.exerting} onclick={toggleExertion}>
      Exertion: {pools.exerting ? 'on' : 'off'}
    </Button>
    <span class="reason" role="status">{lastReason ?? ''}</span>
  </div>

  <StatusList />

  <h2>Attributes</h2>
  <FusionReadout fused={fusion.fused} />
  <ul class="card list">
    {#each attrs.attributes as attr (attr.id)}
      <li>
        <div class="row">
          <span class="name">{attr.icon} {attr.name}</span>
          <span class="num"><Figure text={one(attr.value)} widest={ATTR_WIDEST} testid="attr-{attr.id}" /></span>
        </div>
        <div class="row dim">
          <span class="clip">{attr.rank}</span>
          <span class="num"><Figure text="Trained {attr.level}" widest={TRAINED_WIDEST} /></span>
        </div>
        <div class="bar thin" role="presentation">
          <div class="fill xp" style:width="{share(attr.xp, attr.xpNeeded)}%"></div>
        </div>
      </li>
    {/each}
  </ul>
  <p class="dim">The skill tree and the attributes' training are in the Skills panel.</p>
</section>

<style>
  .panel {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    max-width: 36rem;
  }

  h2 {
    margin: var(--space-2) 0 0;
    font-size: var(--text-lg);
  }

  .card {
    padding: var(--space-3);
    border: var(--border);
    border-radius: var(--radius);
    background: var(--color-surface);
  }

  .head {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  .title {
    flex: 1 1 auto;
    font-size: var(--text-lg);
  }

  .list {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    margin: 0;
    list-style: none;
  }

  .row {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-3);
    min-width: 0;
  }

  .name,
  .clip {
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* Numbers that change every tick: fixed-width digits, never wrapping, so
     the text beside them does not move. */
  .num {
    flex: none;
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .dim {
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }

  /* A grid with one cell, so the fill and the reserve mark overlap without
     positioning. A positioned bar would paint over the shell's navigation. */
  .bar {
    display: grid;
    height: var(--space-2);
    margin-top: var(--space-1);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    overflow: hidden;
  }

  .bar.thin {
    height: var(--space-1);
  }

  .fill,
  .mark {
    grid-area: 1 / 1;
    height: 100%;
  }

  /* The pool colours are theme tokens (tokens.css, --pool-*). */
  .fill {
    background: var(--pool-mana);
  }

  .fill.hp {
    background: var(--pool-hp);
  }

  .fill.stamina {
    background: var(--pool-stamina);
  }

  .fill.spirit {
    background: var(--pool-spirit);
  }

  .fill.focus {
    background: var(--pool-focus);
  }

  .fill.xp {
    background: var(--pool-xp);
  }

  .mark {
    width: 1px;
    background: var(--color-text);
  }

  .lock {
    min-height: 1.4em;
    color: var(--color-warn);
    font-size: var(--text-sm);
  }

  .actions {
    align-items: center;
    justify-content: flex-start;
  }

  .reason {
    min-height: 1.4em;
    color: var(--color-warn);
    font-size: var(--text-sm);
  }

</style>
