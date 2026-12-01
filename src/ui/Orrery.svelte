<script lang="ts">
  import { onMount } from 'svelte';
  import { SENSE_LEVELS } from '../systems/clock';
  import Box from './components/Box.svelte';
  import Icon from './components/Icon.svelte';
  import MoonDisc from './components/MoonDisc.svelte';
  import type { SkyReading } from './sky';

  /**
   * The three-moons orrery, opened from the header clock: the sun on the right,
   * the world in the middle, one ring per moon. A moon sits at its phase times
   * 360 degrees from the sun line, measured clockwise on screen. Everything it
   * shows comes from `readSky`, so it reads the same Chronosense gate as the
   * header: no ring before the season level, exact angles and the moonlight
   * numbers from the date level.
   */
  interface Props {
    sky: SkyReading;
    onclose: () => void;
  }

  let { sky, onclose }: Props = $props();

  const SIZE = 380;
  const C = SIZE / 2;
  const SUN_X = C + 172;
  /** Ring radii, innermost first. The moons are drawn by cycle length, shortest innermost. */
  const RADII = [64, 108, 152];

  const rings = $derived(
    [...sky.moons]
      .sort((a, b) => a.cycleDays - b.cycleDays)
      .map((moon, i) => {
        const radius = RADII[i] ?? RADII[RADII.length - 1] + 40 * (i - RADII.length + 1);
        const angle = moon.phase * 2 * Math.PI;
        return { moon, radius, x: C + radius * Math.cos(angle), y: C + radius * Math.sin(angle) };
      }),
  );

  let closeButton: HTMLButtonElement | undefined = $state();

  onMount(() => {
    closeButton?.focus();
  });

  function onkeydown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.stopPropagation();
      onclose();
    } else if (event.key === 'Tab') {
      // The close button is the only control: keep the focus inside the dialog.
      event.preventDefault();
      closeButton?.focus();
    }
  }

  const fixed = (value: number) => value.toFixed(2);
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="veil" onclick={(event) => event.target === event.currentTarget && onclose()} {onkeydown}>
  <div class="dialog" role="dialog" aria-modal="true" aria-label="Three-moons orrery" data-testid="orrery">
    <Box title="Three-Moons Orrery" flush>
      {#snippet bar()}
        <button bind:this={closeButton} type="button" class="close" data-testid="orrery-close" onclick={onclose}>
          <Icon name="close" size={12} /> Close
        </button>
      {/snippet}

      <div class="layout">
        <div class="orbit">
          <svg
            viewBox="0 0 {SIZE} {SIZE}"
            width={SIZE}
            height={SIZE}
            shape-rendering="crispEdges"
            role="img"
            aria-label="Orbits of the moons around the world, the sun on the right"
          >
            {#each rings as ring (ring.moon.id)}
              <circle cx={C} cy={C} r={ring.radius} fill="none" stroke="var(--color-border)" stroke-dasharray="2 4" />
              <text x={C} y={C - ring.radius - 3} text-anchor="middle" class="ring-label">
                {ring.moon.name}{sky.exact ? ` · ${ring.moon.cycleDays} d` : ''}
              </text>
            {/each}
            <line x1={C} y1={C} x2={SUN_X - 10} y2={C} stroke="var(--color-border)" />
            <circle cx={C} cy={C} r="18" fill="var(--color-surface-raised)" stroke="var(--color-text)" />
            <text x={C} y={C + 4} text-anchor="middle" class="body-label">World</text>
            <rect x={SUN_X - 8} y={C - 8} width="16" height="16" fill="var(--color-warn)" />
            <text x={SUN_X} y={C + 24} text-anchor="middle" class="body-label">Sun</text>
            {#each rings as ring (ring.moon.id)}
              <g transform="translate({ring.x - 11} {ring.y - 11})">
                <MoonDisc phase={ring.moon.phase} size={22} label="{ring.moon.name}: {ring.moon.phaseName}" />
              </g>
            {/each}
          </svg>
          {#if sky.moons.length === 0}
            <p class="note">The moons are read from Chronosense level {SENSE_LEVELS.season}.</p>
          {/if}
        </div>

        <div class="info">
          {#if sky.when}
            <p class="when" data-testid="orrery-when">{sky.when}</p>
          {:else}
            <p class="when dim" data-testid="orrery-when">Time: unknown until Chronosense manifests (one full day lived).</p>
          {/if}

          <dl class="facts">
            <dt>Time</dt>
            <dd>{sky.time}</dd>
            <dt>Season</dt>
            <dd>{sky.season ?? 'unread'}</dd>
            <dt>Sky</dt>
            <dd>{sky.weather}</dd>
            <dt>Moonlight above the clouds</dt>
            <dd class="num">{sky.moonlightAbove === null ? 'unread' : fixed(sky.moonlightAbove)}</dd>
            <dt>Moonlight at the ground</dt>
            <dd class="num">
              {sky.moonlightGround === null ? (sky.exact ? 'no open sky here' : 'unread') : fixed(sky.moonlightGround)}
            </dd>
          </dl>

          <ul class="moons">
            {#each sky.moons as moon (moon.id)}
              <li class="moon">
                <MoonDisc phase={moon.phase} size={32} />
                <span class="mn">{moon.name}</span>
                <span class="ph">{moon.phaseName}</span>
                <span class="age num">{moon.day === null ? '' : `day ${moon.day} / ${moon.cycleDays}`}</span>
              </li>
            {/each}
          </ul>
        </div>
      </div>
    </Box>
  </div>
</div>

<style>
  .veil {
    position: fixed;
    inset: 0;
    z-index: 20;
    display: grid;
    place-items: center;
    padding: var(--space-4);
    background: var(--color-overlay);
  }

  .dialog {
    display: grid;
    width: min(980px, 100%);
    height: min(640px, 100%);
    min-height: 0;
  }

  .close {
    margin-left: auto;
    display: flex;
    align-items: center;
    gap: var(--space-1);
    height: 1.25rem;
    padding: 0 var(--space-2);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface);
    color: var(--title-ink);
    font-family: var(--font-display);
    font-size: 0.6875rem;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    cursor: pointer;
  }

  .close:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  .layout {
    display: grid;
    grid-template-columns: 420px minmax(0, 1fr);
    height: 100%;
  }

  .orbit {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    border-right: var(--border);
    background: var(--color-surface);
  }

  svg {
    display: block;
    max-width: 100%;
  }

  .ring-label,
  .body-label {
    fill: var(--color-text-dim);
    font-family: var(--font-body);
    font-size: 10px;
  }

  .body-label {
    fill: var(--color-text);
  }

  .note {
    margin: 0;
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }

  .info {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    min-width: 0;
    padding: var(--space-3) var(--space-4);
    overflow-y: auto;
  }

  .when {
    margin: 0;
    font-family: var(--font-display);
    font-size: var(--text-lg);
    line-height: 1.3;
  }

  .dim {
    color: var(--color-text-dim);
  }

  .facts {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    margin: 0;
  }

  dt,
  dd {
    height: 1.5rem;
    margin: 0;
    border-bottom: 1px solid var(--color-surface-raised);
    line-height: 1.5rem;
    white-space: nowrap;
  }

  dt {
    padding-right: var(--space-4);
    color: var(--color-text-dim);
  }

  dd {
    overflow: hidden;
    text-align: right;
    text-overflow: ellipsis;
  }

  .num {
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
  }

  .moons {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .moon {
    display: grid;
    grid-template-columns: 32px minmax(0, 1fr) auto auto;
    gap: var(--space-3);
    align-items: center;
    height: 3rem;
    padding: 0 var(--space-2);
    border: var(--border);
    background: var(--color-surface);
  }

  .mn {
    font-family: var(--font-display);
    font-size: var(--text-md);
    font-weight: var(--display-weight);
  }

  .ph {
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }

  .age {
    min-width: 6.5rem;
    color: var(--title-ink);
    text-align: right;
    white-space: nowrap;
  }

  @media (max-width: 640px) {
    .layout {
      grid-template-columns: minmax(0, 1fr);
      overflow-y: auto;
    }

    .orbit {
      border-right: none;
      border-bottom: var(--border);
    }
  }

  /* A box that scrolls is a tab stop when it holds no control (Chromium): its
     focus ring sits inside it (docs/UI.md, U9b). */
  .info:focus-visible,
  .layout:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-inset);
  }
</style>
