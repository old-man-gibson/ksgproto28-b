<script lang="ts">
  import gold from '../systems/gold';
  import world from '../systems/world';
  import Frame from './components/Frame.svelte';
  import Icon from './components/Icon.svelte';
  import MoonDisc from './components/MoonDisc.svelte';
  import { viewOf } from './game.svelte';
  import type { SkyReading } from './sky';
  import { theme, themeLabel } from './theme.svelte';

  interface Props {
    sky: SkyReading;
    /** The orrery is open. */
    open: boolean;
    onclock: () => void;
    /** The clock button, so the shell can return the focus to it. */
    button?: HTMLButtonElement;
  }

  let { sky, open, onclock, button = $bindable() }: Props = $props();

  // Layout rule: every box here has a fixed size. The clock button is one
  // width whatever it reads; the gold figure has room for eight digits; text
  // that outgrows its box is cut with an ellipsis, and the orrery holds the
  // full reading.
  const spot = $derived(viewOf(world).spot);
  const purse = $derived(viewOf(gold).gold);
</script>

<Frame tag="header" fill="chrome" aria-label="Status">
  <div class="inner">
    <div class="brand">
      <h1>ksgproto28-b</h1>
      <span class="theme">{themeLabel(theme.current)}</span>
    </div>

    <div class="place">
      <p class="where" data-testid="header-place">{spot.name}</p>
      <p class="floor">{spot.region} · {spot.area}</p>
    </div>

    <button
      bind:this={button}
      type="button"
      class="clock"
      class:open
      aria-haspopup="dialog"
      aria-expanded={open}
      data-testid="header-clock"
      onclick={onclock}
    >
      <span class="time">{sky.time}</span>
      <span class="weather">{sky.weather}</span>
      <span class="sky">
        {#each sky.moons as moon (moon.id)}
          <MoonDisc phase={moon.phase} size={16} />
        {/each}
        <span class="season">{sky.season ?? ''}</span>
      </span>
    </button>

    <div class="purse" data-testid="header-gold">
      <Icon name="coin" size={24} />
      <span class="amount">{purse.toLocaleString('en-US')}</span>
      <span class="unit">Gold</span>
    </div>
  </div>
</Frame>

<style>
  .inner {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    min-height: 3.25rem;
    padding: 0 var(--space-1);
  }

  .brand {
    flex: none;
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }

  h1 {
    margin: 0;
    font-family: var(--font-brand);
    font-size: var(--brand-size);
    font-weight: var(--brand-weight);
    line-height: 1.2;
    letter-spacing: 0.06em;
    color: var(--title-ink);
    white-space: nowrap;
  }

  .theme {
    font-size: 0.625rem;
    line-height: 0.75rem;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--color-text-dim);
    white-space: nowrap;
  }

  .place {
    flex: 1;
    min-width: 0;
  }

  .where,
  .floor {
    margin: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .where {
    font-family: var(--font-display);
    font-size: var(--text-lg);
    font-weight: 600;
    line-height: 1.6rem;
  }

  .floor {
    font-size: 0.6875rem;
    line-height: 1rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--color-text-dim);
  }

  .clock {
    flex: none;
    box-sizing: border-box;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    grid-template-rows: 1.6rem 1.1rem;
    column-gap: var(--space-2);
    align-items: center;
    width: 15rem;
    padding: 0 var(--space-2);
    border: 1px solid transparent;
    border-radius: var(--radius);
    background: transparent;
    color: var(--color-text);
    font: inherit;
    text-align: right;
    cursor: pointer;
  }

  .clock:hover,
  .clock.open {
    border-color: var(--color-border);
    background: var(--title-fill);
  }

  .clock:focus-visible {
    outline: 2px solid var(--color-accent);
    outline-offset: 2px;
  }

  .time {
    grid-column: 1;
    font-family: var(--font-mono);
    font-size: var(--text-lg);
    font-weight: 700;
    line-height: 1.6rem;
    text-align: left;
    white-space: nowrap;
  }

  .weather {
    grid-column: 2;
    overflow: hidden;
    font-size: 0.6875rem;
    color: var(--color-text-dim);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .sky {
    grid-column: 1 / -1;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: var(--space-1);
    height: 1.1rem;
  }

  .season {
    margin-left: var(--space-1);
    font-family: var(--font-display);
    font-size: 0.75rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--title-ink);
  }

  .purse {
    flex: none;
    display: flex;
    align-items: center;
    gap: var(--space-2);
    color: var(--title-ink);
  }

  .amount {
    min-width: 8ch;
    font-family: var(--font-mono);
    font-size: var(--text-xl);
    font-variant-numeric: tabular-nums;
    font-weight: 700;
    line-height: 1.2;
    text-align: right;
  }

  .unit {
    font-size: 0.6875rem;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: var(--color-text-dim);
  }

  /* Phone: two rows. Place and gold on the first, the clock on the second. */
  @media (max-width: 640px) {
    .inner {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: var(--space-1) var(--space-3);
      padding: 0;
    }

    .brand {
      display: none;
    }

    .place {
      grid-column: 1;
    }

    .purse {
      grid-column: 2;
    }

    .amount {
      min-width: 6ch;
      font-size: var(--text-lg);
    }

    .unit {
      display: none;
    }

    .clock {
      grid-column: 1 / -1;
      width: auto;
      min-height: 2.75rem;
    }
  }
</style>
