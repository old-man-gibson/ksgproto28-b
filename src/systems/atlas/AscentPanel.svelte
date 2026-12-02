<script lang="ts">
  import { untrack } from 'svelte';
  import { viewOf } from '../../ui/game.svelte';
  import festival from '../festival';
  import ladder, { floorsInBand, type BandDef } from '../ladder';
  import world, { SPOTS } from '../world';
  import { bandIsOpen, mapRequest, setBandOpen } from './ladder.svelte';
  import { lastStanding, noteStanding } from './standing.svelte';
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

  /**
   * Standing: the ladder here, if any. Walking (the view has no tower then):
   * the ladder where the player last stood (`standing.svelte.ts`, recorded
   * with the panel on screen or not; on a page loaded during the walk, at
   * the leg's start), whose room the panel keeps, not drawn (UI ports U9e,
   * U9f, U9g).
   */
  const kept = $derived.by(() => {
    noteStanding(viewOf);
    if (!view.travel) return sectionHere;
    const at = lastStanding().ladder;
    return at?.towerHere ? towerSection(at, at.towerHere, bandIsOpen) : null;
  });
  const away = $derived(!!view.travel);

  /**
   * Least heights (UI port U9g). Before a change of the ladder reaches the
   * page, boxes take their height as their least height, so a term that
   * goes (the dark room's door opening, a floor cleared) leaves its room
   * empty and moves no box after it:
   * - each card and each band, while the ladder is drawn for one floor (a
   *   walk between two places of a floor keeps it): a band that folds by
   *   itself (its lockout's line gone) keeps its room too. The room goes
   *   back at a change of floor, the panel not drawn during the ride;
   * - the panel's box, while a section after it is laid out (a kept section
   *   is; the Sky readout at desktop width is not), so the Sea and Festival
   *   readouts and the Workbenches under it keep their place.
   * The player's own fold of a band is not held: the panel takes the band's
   * height at once. A box that grows still moves the boxes after it.
   */
  let box = $state<HTMLElement | null>(null);

  /** The floor (the area) of the place the ladder is drawn for: where the player stands, or the record's place walking. */
  function drawnFloor(): string {
    const spot = view.travel ? lastStanding().spot : view.spot.id;
    return SPOTS[spot]?.areaId ?? spot;
  }
  /** The floor the panel's cards were last drawn for. */
  let drawnFor: string | null = null;

  /** A section after the panel is laid out. */
  function laidOutAfter(el: HTMLElement): boolean {
    for (let n = el.nextElementSibling; n; n = n.nextElementSibling) if (n.getClientRects().length) return true;
    return false;
  }

  /** Every box gets its height as its least height: all read, then all written (one layout). */
  function holdAt(els: HTMLElement[]) {
    const heights = els.map((el) => el.getBoundingClientRect().height);
    els.forEach((el, i) => {
      const least = `${heights[i]}px`;
      if (el.style.minHeight !== least) el.style.minHeight = least;
    });
  }

  $effect.pre(() => {
    void kept;
    untrack(() => {
      if (!box) return;
      const parts = [...box.querySelectorAll<HTMLElement>('.rung, .band')];
      if (drawnFloor() === drawnFor) holdAt(parts);
      else for (const el of parts) el.style.minHeight = '';
      if (laidOutAfter(box)) holdAt([box]);
    });
  });
  $effect(() => {
    void kept;
    untrack(() => {
      drawnFor = drawnFloor();
      if (box?.style.minHeight && !laidOutAfter(box)) box.style.minHeight = '';
    });
  });

  /** A band's fold reported a toggle. The player's own fold is not held: the bands and the panel take their heights at once. */
  function fold(bandId: string, foldable: boolean, open: boolean) {
    if (box && open !== bandIsOpen(bandId, foldable)) {
      box.style.minHeight = '';
      for (const el of box.querySelectorAll<HTMLElement>('.band')) el.style.minHeight = '';
    }
    setBandOpen(bandId, foldable, open);
  }

  /**
   * The floor the forfeit note was drawn for (UI port U9g): a win ends the
   * attempt on the arena, and the note's room stays, not drawn, until a
   * change of floor, so the bands under it keep their place.
   */
  let noteFor = $state<string | null>(null);
  $effect(() => {
    if (kept?.inFestival) noteFor = drawnFloor();
  });
  const noteRoom = $derived.by(() => {
    void kept;
    return noteFor !== null && noteFor === drawnFloor();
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
  <section class="ascent" class:away inert={away} aria-label={section.tower.name} data-testid="ascent-panel" bind:this={box}>
    <h2>{section.tower.icon} {section.tower.name}</h2>
    {#if section.tower.desc}<p class="dim">{section.tower.desc}</p>{/if}
    <p class="hint dim">
      Rides start from the tower section of the map.
      <button type="button" class="small" onclick={showInMap}>Show in map</button>
    </p>
    {#if section.inFestival || noteRoom}
      <p class="forfeit-note" class:off={!section.inFestival}>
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
        <details class="band" class:fixed={!g.foldable} bind:open={() => g.open, (v) => fold(g.band.id, g.foldable, v)}>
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

  /* The attempt ended on this floor: the note's room, not drawn, until a change of floor. */
  .forfeit-note.off {
    visibility: hidden;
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

  /* Border box: a least height holds the whole card (UI port U9g). */
  .rung {
    box-sizing: border-box;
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
