<script lang="ts">
  import gold from '../systems/gold';
  import tutorial from '../systems/tutorial';
  import weather from '../systems/weather';
  import world from '../systems/world';
  import BonusControl from './BonusControl.svelte';
  import Frame from './components/Frame.svelte';
  import Icon from './components/Icon.svelte';
  import MoonDisc from './components/MoonDisc.svelte';
  import Tip from './components/Tip.svelte';
  import { game, viewOf } from './game.svelte';
  import GlyphText from './icons/GlyphText.svelte';
  import { darkLabel, darkLines, type SkyReading } from './sky';
  import { theme, themeLabel } from './theme.svelte';
  import Transport, { rules as pauseRules } from './Transport.svelte';
  import { screenNow } from './tutorialScreen';

  interface Props {
    sky: SkyReading;
    /** The orrery is open. */
    open: boolean;
    onclock: () => void;
    /** The clock button, so the shell can return the focus to it. */
    button?: HTMLButtonElement;
  }

  let { sky, open, onclock, button = $bindable() }: Props = $props();

  // Layout rule: every box here has a fixed size. The time controls are one
  // block of two rows, the double speed control over the pause and step
  // buttons, both rows laid out whether the buttons show or not. The clock
  // button is one width whatever it reads, and its time has a column of its
  // own width; the weather chip and the dark slot are as wide as their widest
  // text whether they show or not; the gold figure has room for nine digits
  // and their commas. Text that outgrows its box is cut with an ellipsis; the
  // orrery and the cards hold the full reading.
  const spot = $derived(viewOf(world).spot);
  const purse = $derived(viewOf(gold).gold);
  const wx = $derived(viewOf(weather));
  const chip = $derived(wx.chip);
  const forecast = $derived(wx.forecast);
  const dark = $derived(darkLabel(wx.dark.factor));
  // Floor 0 (`systems/tutorial/focus.ts`, the old `tutorialScreen`): the old
  // header showed its time group (the double speed control, pause and step),
  // the moons and the weather once the tutorial was over (`{#if !screen}`,
  // `tutorialScreen` null with no step), and the gold from the step after the
  // first kill. The keys work on floor 0 too. Each box keeps its place while
  // it waits, so nothing moves when it arrives.
  const stepping = $derived(viewOf(tutorial).step === null);
  const goldShown = $derived(screenNow()?.gold ?? true);

  const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
</script>

<!-- A paused world shows from any panel: the plain border takes the accent (the old `.layout.paused header`). -->
<Frame tag="header" fill="chrome" aria-label="Status" style={game.paused ? '--frame-edge: var(--color-accent)' : undefined}>
  <div class="inner">
    <div class="brand">
      <h1>ksgproto28-b</h1>
      <span class="theme">{themeLabel(theme.current)}</span>
    </div>

    <div class="place">
      <p class="where" data-testid="header-place">{spot.name}</p>
      <p class="floor">{spot.region} · {spot.area}</p>
    </div>

    <!-- The time controls, the old header's group, in one block as wide as the double speed control:
         that control on the first row, pause and step on the second. The mark's card holds both rules. -->
    <div class="controls" data-testid="header-time">
      {#if stepping}
        <BonusControl more={pauseRules} />
        <Transport />
      {/if}
    </div>

    <!-- The clock (the old time sense and moons) waits for the end of floor 0 in its place. -->
    <button
      bind:this={button}
      type="button"
      class="clock"
      class:open
      class:waits={!stepping}
      aria-hidden={stepping ? undefined : 'true'}
      aria-haspopup="dialog"
      aria-expanded={open}
      data-testid="header-clock"
      onclick={onclock}
    >
      <span class="time">{sky.time}</span>
      <span class="sky">
        {#each sky.moons as moon (moon.id)}
          <MoonDisc phase={moon.phase} size={16} />
        {/each}
        <span class="season">{sky.season ?? ''}</span>
      </span>
    </button>

    <!-- The weather chip: the sky over the spot, `still` under a roof (the weather view's `chip`).
         The slot is laid out with or without a sky, so a region with no pin moves nothing. -->
    <div class="wx" data-testid="header-weather">
      {#if chip && stepping}
        <Tip block>
          <span class="wx-chip">
            <span class="wx-temp"><GlyphText text={chip.icon} /> {chip.temp}°</span>
            <span class="wx-kind">{capital(chip.kind)}</span>
          </span>
          {#snippet tip()}
            <div class="tip-head"><GlyphText text="{chip.icon} {chip.kind} · feels {chip.band}" /></div>
            {#if forecast?.prognosis}
              <div class="tip-sub"><GlyphText text="🌦 Prognosis: {forecast.region}" /></div>
            {/if}
            {#each forecast?.rows ?? [] as row (row.label)}
              <div class="wx-row" class:rough={row.quality === 'rough'}>
                <span class="wx-when">{row.label}</span>
                <span><GlyphText text="{row.text}{row.quality === 'rough' ? ' (?)' : ''}" /></span>
              </div>
            {/each}
          {/snippet}
        </Tip>
      {/if}
    </div>

    <!-- The dark: a real combat penalty. The slot is laid out at every hour, empty by day,
         so nightfall moves nothing. -->
    <div class="dark-slot" data-testid="header-dark">
      {#if dark}
        <Tip block>
          <span class="dark"><GlyphText text="🌑" /> {dark}</span>
          {#snippet tip()}
            {#each darkLines(wx.dark) as line, i (i)}
              <div class:tip-head={i === 0}>{line}</div>
            {/each}
          {/snippet}
        </Tip>
      {/if}
    </div>

    <div class="purse" class:waits={!goldShown} aria-hidden={goldShown ? undefined : 'true'} data-testid="header-gold">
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

  /* Two rows of 1.5rem and the gap: 3.25rem, the row's own height, so the
     header is as tall as without the buttons. 10rem: the double speed control's
     width. */
  .controls {
    flex: none;
    display: grid;
    grid-template-rows: 1.5rem 1.5rem;
    row-gap: var(--space-1);
    width: 10rem;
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

  /* Two rows of fixed height in a box of fixed width: the time on the first,
     the moons and the season on the second. The time takes the whole first
     row, so its text never moves anything else. */
  .clock {
    flex: none;
    box-sizing: border-box;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: 1.6rem 1.1rem;
    align-items: center;
    width: 12rem;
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

  /* Floor 0: laid out, not drawn, not in the tab order. */
  .clock.waits,
  .purse.waits {
    visibility: hidden;
  }

  .time {
    overflow: hidden;
    font-family: var(--font-mono);
    font-size: var(--text-lg);
    font-weight: 700;
    line-height: 1.6rem;
    text-align: left;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .sky {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: var(--space-1);
    height: 1.1rem;
    overflow: hidden;
  }

  .season {
    margin-left: var(--space-1);
    font-family: var(--font-display);
    font-size: 0.75rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--title-ink);
    white-space: nowrap;
  }

  /* As wide as the widest chip ("🌫 -99°" over "Overcast"), present or not. */
  .wx {
    flex: none;
    width: 5.5rem;
    height: 2.7rem;
  }

  .wx-chip {
    display: grid;
    grid-template-rows: 1.6rem 1.1rem;
    align-items: center;
  }

  .wx-temp {
    overflow: hidden;
    font-family: var(--font-mono);
    font-size: var(--text-lg);
    font-weight: 700;
    line-height: 1.6rem;
    white-space: nowrap;
  }

  .wx-kind {
    overflow: hidden;
    font-size: 0.6875rem;
    line-height: 1.1rem;
    letter-spacing: 0.08em;
    text-overflow: ellipsis;
    text-transform: uppercase;
    white-space: nowrap;
    color: var(--color-text-dim);
  }

  /* As wide as "🌑 Blind dark", by day too. */
  .dark-slot {
    flex: none;
    width: 7.5rem;
    height: 1.5rem;
  }

  /* Reads as a warning, not a readout: it costs something. The text starts
     at the box's left edge, so the glyph stays put when the label changes at
     dusk and at dawn ("Gloom", "Dark", "Blind dark"). */
  .dark {
    display: block;
    box-sizing: border-box;
    overflow: hidden;
    padding: 1px var(--space-2);
    border: 1px solid var(--color-warn);
    border-radius: var(--radius);
    color: var(--color-warn);
    font-size: var(--text-sm);
    line-height: 1.25rem;
    text-align: left;
    white-space: nowrap;
  }

  .tip-head {
    font-weight: 600;
  }

  .tip-sub {
    margin-top: var(--space-1);
    color: var(--color-text-dim);
  }

  .wx-row {
    display: grid;
    grid-template-columns: 6.5em minmax(0, 1fr);
    gap: var(--space-2);
  }

  .wx-when {
    color: var(--color-text-dim);
    white-space: nowrap;
  }

  .wx-row.rough {
    color: var(--color-text-dim);
  }

  .purse {
    flex: none;
    display: flex;
    align-items: center;
    gap: var(--space-2);
    color: var(--title-ink);
  }

  .amount {
    min-width: 11ch;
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

  /* Under 1,400 px the brand gives its room to the place box; the browser tab
     keeps the name. The old header hid its title under 1,370 px while the
     transport showed. 1,400 here: in Iron Threshold the place box with the
     brand holds the widest band 1 name ("The Quartermaster’s Cage", 244 px)
     from 1,391 px up. */
  @media (max-width: 1399px) {
    .brand {
      display: none;
    }
  }

  /* Phone: two rows. Place and gold on the first, the clock on the second. */
  @media (max-width: 640px) {
    .inner {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: var(--space-1) var(--space-3);
      padding: 0;
    }

    .brand,
    .wx,
    .dark-slot {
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
