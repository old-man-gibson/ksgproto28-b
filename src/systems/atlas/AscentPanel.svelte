<script module lang="ts">
  import type { TowerSection } from './stops';

  /**
   * The section the panel drew when the player last stood somewhere. The old
   * drew the ladder only while standing; a walk keeps its room, not drawn, so
   * the Location panel keeps its height from the first leg to the arrival (UI
   * port U9e). Page memory, not game state, kept while the panel is on
   * screen: a panel opened, or a page loaded, during a walk keeps no room.
   */
  let standingSection: TowerSection | null = null;
</script>

<script lang="ts">
  import { onMount } from 'svelte';
  import { viewOf } from '../../ui/game.svelte';
  import festival from '../festival';
  import ladder, { floorsInBand, type BandDef } from '../ladder';
  import world from '../world';
  import { bandIsOpen, mapRequest, setBandOpen } from './ladder.svelte';
  import { floorRange, MARK_ICON, regionOfTower, towerSection, type StopView } from './stops';

  /**
   * The ladder where it answers (the tower's hub, a band hub, a floor): every
   * band with its floors and their terms, the band's level step, the line past
   * the top rung. The rides start from the map's tower section, so this panel
   * prints terms only, with "Show in map" (the old wide layout). Port of the
   * old `ui/panels/AscentPanel.svelte`.
   */
  const view = $derived(viewOf(world));
  const sectionHere = $derived(
    view.tower
      ? towerSection(
          {
            ladder: viewOf(ladder),
            here: view.spot.id,
            towerHere: view.tower,
            verdicts: view.rideVerdicts,
            lockoutLeft: viewOf(festival).lockoutLeft,
          },
          view.tower,
          bandIsOpen,
        )
      : null,
  );

  /** Standing: the ladder here, if any. Walking (the view has no tower then): the one drawn where the walk began. */
  const kept = $derived.by(() => {
    if (!view.travel) standingSection = sectionHere;
    return standingSection;
  });
  const away = $derived(!!view.travel);
  // Off screen the panel draws nothing to keep: the memory ends with it.
  onMount(() => () => {
    standingSection = null;
  });

  /** The band header's second line: its floors, unless the name says it, and its order. */
  function bandSub(band: BandDef): string {
    const range = floorRange(band.id);
    const parts = range && range !== band.name ? [range] : [];
    if (band.order === 'any') parts.push('any order');
    return parts.join(' · ');
  }

  /** "monsters +5 levels": what the band's next floor will face. The ladder view's step, read for the band's first floor. */
  function stepLine(band: BandDef): string | null {
    if (!band.levelSteps?.length) return null;
    const rungs = viewOf(ladder).towers.flatMap((t) => t.rungs);
    const floors = floorsInBand(band.id);
    const cleared = floors.filter((f) => rungs.find((r) => r.id === f.id)?.status === 'cleared').length;
    return `monsters +${band.levelSteps[Math.min(cleared, band.levelSteps.length - 1)]} levels`;
  }

  /** Open the map on the tower's region. The map is above this panel: bring its top into view. */
  function showInMap() {
    const tower = kept?.tower;
    const region = tower ? regionOfTower(tower) : null;
    if (!region) return;
    mapRequest.region = region;
    queueMicrotask(() => document.querySelector('[data-testid="map"]')?.scrollIntoView({ block: 'start' }));
  }

</script>

{#snippet card(stop: StopView)}
  <div class="rung" class:current={stop.current} class:sealed={stop.mark === 'sealed'}>
    <div class="rung-name">
      <span class="mark">{stop.kind === 'foot' ? '' : MARK_ICON[stop.mark]}</span>
      <b>{stop.kind === 'floor' ? (stop.name ?? `Floor ${stop.number}`) : `${stop.icon} ${stop.name}`}</b>
    </div>
    <div class="sub dim">
      {stop.kind === 'floor' ? (stop.name ? `Floor ${stop.number}` : '') : stop.kind === 'bandHub' ? 'Hub' : ''}
      {#if stop.current}<span class="here">you are here</span>{/if}
    </div>
    {#each stop.terms as t, i (i)}
      <div class="term" class:dim={t.dim}>{t.icon ? `${t.icon} ` : ''}{t.text}</div>
    {/each}
  </div>
{/snippet}

<!-- Walking, the ladder of the place left keeps its room: laid out, not drawn, inert (UI port U9e). -->
{#if kept}
  {@const section = kept}
  <section class="ascent" class:away inert={away} aria-label={section.tower.name} data-testid="ascent-panel">
    <h2>{section.tower.icon} {section.tower.name}</h2>
    {#if section.tower.desc}<p class="dim">{section.tower.desc}</p>{/if}
    <p class="hint dim">
      Rides start from the tower section of the map.
      <button type="button" class="small" onclick={showInMap}>Show in map</button>
    </p>
    {#if section.inFestival}
      <p class="forfeit-note">
        🎪 Inside the festival, every climb but the one into the royale is a forfeit: you land outside the tower and floors 15 and 16 shut
        for three days or until the next prestige.
      </p>
    {/if}
    {#if section.end}<div class="dim">{section.end}</div>{/if}
    {#each section.groups as g (g.band.id)}
      {#if g.titleOnly}
        <div class="band-head title-only"><b>{g.band.name}</b></div>
      {:else}
        {@const step = stepLine(g.band)}
        <details class="band" class:fixed={!g.foldable} bind:open={() => g.open, (v) => setBandOpen(g.band.id, g.foldable, v)}>
          <summary
            class="band-head"
            onclick={(e) => {
              if (!g.foldable) e.preventDefault();
            }}
          >
            <b>{g.band.name}</b>
            {#if bandSub(g.band)}<span class="dim">{bandSub(g.band)}</span>{/if}
            <span class="dim">{g.cleared} of {g.total} cleared</span>
            {#if step && g.open}<span>⚖️ {step}</span>{/if}
          </summary>
          <div class="floors">
            {#each [...g.rows].reverse() as stop (stop.key)}
              {@render card(stop)}
            {/each}
          </div>
        </details>
      {/if}
    {/each}
    <div class="floors">{@render card(section.foot)}</div>
  </section>
{/if}

<style>
  .ascent {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  /* The old drew the ladder only while standing: walking, its room is kept, not drawn. */
  .ascent.away {
    visibility: hidden;
  }

  h2 {
    margin: var(--space-2) 0 0;
    font-size: var(--text-lg);
  }

  p {
    margin: 0;
  }

  .dim {
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }

  .hint {
    display: flex;
    align-items: center;
    gap: var(--space-2);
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
    cursor: pointer;
  }

  .forfeit-note {
    color: var(--color-danger);
    font-size: var(--text-sm);
  }

  .band-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--space-1) var(--space-3);
    padding-bottom: var(--space-1);
    border-bottom: var(--border);
    cursor: pointer;
  }

  .band.fixed > .band-head,
  .band-head.title-only {
    cursor: default;
  }

  .floors {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr));
    gap: var(--space-2);
    margin-top: var(--space-2);
  }

  .rung {
    padding: var(--space-2);
    border: var(--border);
    border-radius: var(--radius);
    background: var(--color-surface);
    font-size: var(--text-sm);
  }

  .rung.current {
    border-color: var(--map-here);
  }

  .rung.sealed {
    opacity: 0.7;
  }

  .rung-name {
    display: flex;
    gap: var(--space-1);
  }

  .here {
    margin-left: var(--space-2);
    color: var(--map-here);
  }

  /* The focus ring (the old shared cue; docs/UI.md, U9b). */
  button:focus-visible,
  summary:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }
</style>
