<script lang="ts">
  import attributes from '../systems/attributes';
  import levels from '../systems/levels';
  import resources from '../systems/resources';
  import Box from './components/Box.svelte';
  import { viewOf } from './game.svelte';

  // The level, the five pools and the attributes, read from the published
  // views. Layout rule: every row has a fixed height and every value a fixed
  // width, so a pool changing never moves anything.
  const level = $derived(viewOf(levels));
  const pools = $derived(viewOf(resources).pools);
  const attrs = $derived(viewOf(attributes).attributes);

  /** The bar colour of each pool id (tokens.css, --pool-*). */
  const FILL: Record<string, string> = {
    hp: 'var(--pool-hp)',
    stamina: 'var(--pool-stamina)',
    mana: 'var(--pool-mana)',
    spirit: 'var(--pool-spirit)',
    focus: 'var(--pool-focus)',
  };
  /** Pools drawn in 6px segments. */
  const SEGMENTED = new Set(['hp', 'stamina']);

  const share = (value: number, max: number) => (max > 0 ? Math.max(0, Math.min(1, value / max)) * 100 : 0);
  const whole = (value: number) => Math.floor(value).toLocaleString('en-US');
</script>

<Box title="Vitals" data-testid="vitals">
  <div class="level">
    <span class="name">Level <b class="num" data-testid="vitals-level">{level.level}</b></span>
    <span class="num dim">{whole(level.levelXp)} / {whole(level.xpToNext)} XP</span>
  </div>

  <ul class="rows">
    <li class="row">
      <span class="label">XP</span>
      <span class="track" role="presentation">
        <span class="fill seg" style:width="{share(level.levelXp, level.xpToNext)}%" style:background={'var(--pool-xp)'}></span>
      </span>
      <span class="value"></span>
    </li>
    {#each pools as pool (pool.id)}
      <li class="row" data-testid="vitals-{pool.id}">
        <span class="label">{pool.name}</span>
        <span class="track" role="presentation">
          <span
            class="fill"
            class:seg={SEGMENTED.has(pool.id)}
            style:width="{share(pool.value, pool.max)}%"
            style:background={FILL[pool.id] ?? 'var(--color-accent)'}
          ></span>
        </span>
        <span class="value num">{whole(pool.value)} / {whole(pool.max)}</span>
      </li>
    {/each}
  </ul>

  <ul class="attrs">
    {#each attrs as attr (attr.id)}
      <li class="attr" data-testid="vitals-attr-{attr.id}">
        <span class="key">{attr.id}</span>
        <span class="n num">{Math.floor(attr.value)}</span>
      </li>
    {/each}
  </ul>
</Box>

<style>
  .level {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-2);
    height: 1.75rem;
    margin-bottom: var(--space-2);
  }

  .name {
    font-family: var(--font-display);
    font-size: var(--text-lg);
    white-space: nowrap;
  }

  .name b {
    margin-left: var(--space-1);
    color: var(--title-ink);
    font-size: var(--text-xl);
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

  /* The XP figures take the rest of the row and sit at its right edge: the box keeps its size whatever the numbers read. */
  .level > .num {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-align: right;
    text-overflow: ellipsis;
  }

  .rows,
  .attrs {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  /* label, bar, value: the number sits beside the bar, never on it. */
  .row {
    display: grid;
    grid-template-columns: 4.25rem minmax(0, 1fr) 4.5rem;
    gap: var(--space-2);
    align-items: center;
    height: 1.5rem;
  }

  .label {
    overflow: hidden;
    font-size: 0.625rem;
    letter-spacing: 0.1em;
    text-overflow: ellipsis;
    text-transform: uppercase;
    white-space: nowrap;
    color: var(--color-text-dim);
  }

  .track {
    position: relative;
    display: block;
    height: 11px;
    border: 1px solid var(--color-bg);
    background: var(--color-bg);
    box-shadow: 0 0 0 1px var(--color-border);
    overflow: hidden;
  }

  .fill {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
  }

  /* A 1px gap every 7px over the fill. A flat translucent stripe, no gradient. */
  .seg::after {
    content: '';
    position: absolute;
    inset: 0;
    background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='7' height='1'%3E%3Crect x='6' width='1' height='1' fill='%232e222f' fill-opacity='.7'/%3E%3C/svg%3E")
      repeat-x;
    background-size: 7px 100%;
    image-rendering: pixelated;
  }

  .value {
    text-align: right;
    font-size: 0.9375rem;
    font-weight: 600;
  }

  .attrs {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-1);
    margin-top: var(--space-3);
  }

  .attr {
    display: flex;
    flex-direction: column;
    align-items: center;
    height: 3.25rem;
    justify-content: center;
    border: var(--border);
    background: var(--color-surface);
  }

  .key {
    font-size: 0.625rem;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--color-text-dim);
  }

  .n {
    font-size: var(--text-xl);
    font-weight: 700;
    line-height: 1.1;
  }
</style>
