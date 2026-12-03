<script lang="ts">
  import { untrack } from 'svelte';
  import type { DeepReadonly } from '../../kernel';
  import { viewOf } from '../../ui/game.svelte';
  import festival, { FESTIVAL_BAND, LOCKOUT_TICKS, ROYALE_FLOOR } from '../festival';
  import ladder, { BANDS, endNotice, FLOOR_BY_AREA, FLOORS, floorsInBand, topRung, type BandDef, type RungView } from '../ladder';
  import world, { SPOTS } from '../world';
  import { mapRequest } from './ladder.svelte';
  import { lastStanding, noteStanding } from './standing.svelte';
  import {
    floorRange,
    hubStop,
    hubTerms,
    MARK_ICON,
    regionOfTower,
    rungStop,
    rungTerms,
    towerSection,
    type LadderInput,
    type RungTerm,
    type SectionGroup,
    type StopView,
  } from './stops';

  /**
   * The ladder where it answers (the tower's hub, a band hub, a floor): the
   * band the player stands in, in a slot of one height, every band on a line
   * of its own under it, the band's level step, the line past the top rung.
   * The rides start from the map's tower section, so this panel prints terms
   * only, with "Show in map" (the old wide layout). Port of the old
   * `ui/panels/AscentPanel.svelte`; the slot and the lines are the user's
   * pick of 2026-12-02 (UI port U9i).
   */
  const view = $derived(viewOf(world));

  /**
   * The ladder's reads. Standing: here, if a ladder answers. Walking (the
   * view has no tower then): where the player last stood
   * (`standing.svelte.ts`, recorded with the panel on screen or not; on a
   * page loaded during the walk, at the leg's start), whose room the panel
   * keeps, not drawn (UI ports U9e, U9f, U9g).
   */
  const input = $derived.by((): LadderInput | null => {
    noteStanding(viewOf);
    if (view.travel) return lastStanding().ladder;
    return view.tower
      ? { ladder: viewOf(ladder), here: view.spot.id, towerHere: view.tower, verdicts: view.rideVerdicts, lockoutLeft: viewOf(festival).lockoutLeft }
      : null;
  });
  // No band folds here (UI port U9i): a band is drawn in the slot or stands on its line.
  const kept = $derived(input?.towerHere ? towerSection(input, input.towerHere, () => true) : null);
  const away = $derived(!!view.travel);

  type Rung = DeepReadonly<RungView>;
  type Term = Rung['clear'][number];

  /** The festival's refusals of a ride to floor 16, the one floor it refuses (`festivalLadder`: the door shut, the royale closed). */
  const REFUSALS = ((festival.content?.festival_text?.data ?? []) as { id: string; text: string }[])
    .filter((r) => r.id === 'door_shut' || r.id === 'royale_closed')
    .map((r) => r.text);

  /** A term list at its widest figures: each count at its need, met where another term of the list can be unmet. */
  const widest = (terms: readonly Term[]): Term[] => terms.map((t) => ({ ...t, current: t.needed, met: terms.length > 1 }));

  /**
   * The term lists a floor's card can show later this run, besides its own
   * (UI port U9h): on floors 15 and 16 the lockout's line at its longest
   * wait; on floor 16 the festival's refusals; and the statuses still ahead
   * (a status only moves on within a run: sealed, gated, open, cleared), the
   * gate's terms and the clear terms at their widest figures. A prestige
   * starts a run at the Foot under its dialog: the panel is drawn anew.
   */
  function floorSets(at: LadderInput, rung: Rung): RungTerm[][] {
    const sets: RungTerm[][] = [];
    const plain: LadderInput = { ...at, verdicts: Object.fromEntries(Object.entries(at.verdicts).filter(([id]) => id !== rung.id)) };
    if (FLOORS[rung.id]?.bandId === FESTIVAL_BAND) sets.push(rungTerms({ ...at, lockoutLeft: LOCKOUT_TICKS }, { ...rung, shut: true }));
    if (rung.id === ROYALE_FLOOR) {
      for (const msg of REFUSALS) sets.push(rungTerms({ ...at, verdicts: { ...at.verdicts, [rung.id]: { kind: 'refuse', msg } } }, { ...rung, shut: false, status: 'open' }));
    }
    if (rung.status === 'sealed') sets.push(rungTerms(plain, { ...rung, shut: false }));
    if (rung.status === 'sealed' || rung.status === 'gated') sets.push(rungTerms(plain, { ...rung, shut: false, status: 'gated', gate: widest(rung.gate) }));
    if (rung.status !== 'cleared') sets.push(rungTerms(plain, { ...rung, shut: false, status: 'open', clear: widest(rung.clear) }));
    return sets;
  }

  /** A band hub's: its gate's terms at their widest while it is sealed or gated. */
  function hubSets(hub: NonNullable<Rung['hub']>): RungTerm[][] {
    return hub.status === 'open' ? [] : [hubTerms({ ...hub, status: 'gated', gate: widest(hub.gate) })];
  }

  /**
   * Each card's other term lists by its stop's key, laid out in the card's
   * terms cell with its own and not drawn: the cell is as tall as the longest,
   * so a term that comes (a floor opening, a lockout, a refusal) moves no box
   * (UI port U9h; the old card was as tall as its terms).
   */
  const termSets = $derived.by(() => {
    const out = new Map<string, RungTerm[][]>();
    if (!input || !kept) return out;
    for (const rung of input.ladder.towers.find((t) => t.id === kept.tower.id)?.rungs ?? []) {
      out.set(rung.id, floorSets(input, rung));
      if (rung.hub) out.set(`band:${rung.hub.band}`, hubSets(rung.hub));
    }
    return out;
  });

  /**
   * The line past the top rung, laid out and not drawn until the top rung is
   * cleared (UI port U9h): it comes at that clear above every band, and its
   * room kept from the panel's first draw moves no band then.
   */
  const endRoom = $derived.by(() => {
    if (!kept || kept.end) return null;
    const top = topRung(kept.tower.id);
    return top ? endNotice(top) : null;
  });

  /** A band as the slot lays it out. */
  interface BandRoom {
    band: BandDef;
    /** The band as the ladder lists it in full (old `ladderBands`); null for the next band, which the old named only, and every band above it. */
    group: SectionGroup | null;
    /** The next band: the old named it and drew nothing else. */
    titled: boolean;
    /** Every card the band can list this run, in the ladder's order; `drawn`: the ladder lists it now. */
    cards: { stop: StopView; drawn: boolean }[];
  }

  /**
   * Every band of the tower in the old's order (highest first for a tower
   * that climbs: "so climbing reads upward"), each with every card it can
   * list this run (UI port U9i). The slot lays them all out in one cell and
   * draws one: it is as tall as the tallest band, each card at the room U9h
   * keeps for it, so a band taking the slot or reached moves nothing.
   */
  const rooms = $derived.by((): BandRoom[] => {
    if (!input || !kept) return [];
    const towerView = input.ladder.towers.find((t) => t.id === kept.tower.id);
    if (!towerView) return [];
    const at = input;
    const rungOf = new Map(towerView.rungs.map((r) => [r.id, r]));
    const up = kept.tower.direction !== 'down';
    const out = Object.values(BANDS)
      .filter((b) => b.towerId === kept.tower.id)
      .sort((a, b) => a.index - b.index)
      .map((band): BandRoom => {
        const listed = kept.groups.find((g) => g.band.id === band.id);
        const group = listed && !listed.titleOnly ? listed : null;
        const floors = floorsInBand(band.id);
        // The band's hub rides on its first floor's rung (`towerSection`).
        const hub = band.hub && floors[0] ? rungOf.get(floors[0].id)?.hub : undefined;
        const stops = [...(hub ? [hubStop(at, hub)] : []), ...floors.flatMap((f) => (rungOf.has(f.id) ? [rungStop(at, rungOf.get(f.id)!)] : []))];
        const shown = new Set(group?.rows.map((r) => r.key));
        return { band, group, titled: !!listed?.titleOnly, cards: (up ? stops.reverse() : stops).map((stop) => ({ stop, drawn: shown.has(stop.key) })) };
      });
    return up ? out.reverse() : out;
  });

  /**
   * The player's band: the band of the floor underfoot or of the band hub
   * here (old `standingBandId`); at the tower's hub, the highest band listed
   * in full, where the climb goes on.
   */
  const ownBand = $derived.by((): string | null => {
    if (!input || !kept) return null;
    const standing = FLOOR_BY_AREA.get(SPOTS[input.here]?.areaId ?? '')?.bandId ?? Object.values(BANDS).find((b) => b.hub === input.here)?.id;
    if (standing) return standing;
    let top: SectionGroup | null = null;
    for (const g of kept.groups) if (!g.titleOnly && (!top || g.band.index > top.band.index)) top = g;
    return top?.band.id ?? null;
  });

  /**
   * The band a line's click put in the slot; null: the player's band. The
   * slot goes back to the player's band at the next arrival (a change of the
   * place shown, or of walking) and when the player clicks their own band's
   * line (UI port U9i).
   */
  let picked = $state<string | null>(null);
  const placeKey = $derived(`${input?.here ?? ''}|${away}`);
  $effect.pre(() => {
    void placeKey;
    picked = null;
  });
  const slotted = $derived(picked !== null && rooms.some((r) => r.group && r.band.id === picked) ? picked : ownBand);

  function pick(bandId: string) {
    picked = bandId === ownBand ? null : bandId;
  }

  /**
   * Least heights (UI port U9g). Before a change of the ladder reaches the
   * page, boxes take their height as their least height, so a term that
   * goes (the dark room's door opening, a floor cleared) leaves its room
   * empty and moves no box after it:
   * - each card and each band of the slot, while the panel is open: at a
   *   change of place and at a change of floor too (a ride draws the panel
   *   again on arrival, and giving the room back there moved the boxes
   *   under it). The panel opened again starts from the ladder's own
   *   heights;
   * - the panel's box, while a section after it is laid out (a kept section
   *   is; the Sky readout at desktop width is not), so the Sea and Festival
   *   readouts under it keep their place.
   * A box that grows still moves the boxes after it.
   */
  let box = $state<HTMLElement | null>(null);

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
      holdAt([...box.querySelectorAll<HTMLElement>('.rung, .band')]);
      if (laidOutAfter(box)) holdAt([box]);
    });
  });
  $effect(() => {
    void kept;
    untrack(() => {
      if (box?.style.minHeight && !laidOutAfter(box)) box.style.minHeight = '';
    });
  });

  /**
   * The tower the forfeit note was drawn in (UI port U9g): when the attempt
   * ends (a win on the arena, a forfeit, a knockout) the note's room stays
   * in that tower's ladder, not drawn, while the panel is open, so what
   * stands after it keeps its place.
   */
  let noteTower = $state<string | null>(null);
  $effect(() => {
    if (kept?.inFestival) noteTower = kept.tower.id;
  });
  const noteRoom = $derived(!!kept && noteTower === kept.tower.id);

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

{#snippet terms(list: RungTerm[])}
  {#each list as t, i (i)}
    <div class="term" class:dim={t.dim}>{t.icon ? `${t.icon} ` : ''}{t.text}</div>
  {/each}
{/snippet}

<!-- `named`: the band is listed in full. A card of a band the old did not list names nothing; its terms keep its room. -->
{#snippet card(stop: StopView, drawn: boolean, named: boolean)}
  <div class="rung" class:current={stop.current} class:sealed={stop.mark === 'sealed'} class:off={!drawn}>
    <div class="rung-name">
      <span class="mark">{stop.kind === 'foot' ? '' : MARK_ICON[stop.mark]}</span>
      <b>{named ? (stop.kind === 'floor' ? (stop.name ?? `Floor ${stop.number}`) : `${stop.icon} ${stop.name}`) : ''}</b>
    </div>
    <!-- One line at every state, empty or not: a floor reached or the player standing here adds no line (UI port U9h). -->
    <div class="sub dim">
      {named ? (stop.kind === 'floor' ? (stop.name ? `Floor ${stop.number}` : '') : stop.kind === 'bandHub' ? 'Hub' : '') : ''}
      {#if stop.current && named}<span class="here">you are here</span>{/if}
    </div>
    <!-- The card's terms, then every list it can show later this run, laid out and not drawn (UI port U9h). -->
    <div class="terms">
      <div class="set">{@render terms(stop.terms)}</div>
      {#each termSets.get(stop.key) ?? [] as set, j (j)}
        <div class="set off" aria-hidden="true">{@render terms(set)}</div>
      {/each}
    </div>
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
    {#if section.end}
      <div class="dim">{section.end}</div>
    {:else if endRoom}
      <div class="dim off" aria-hidden="true">{endRoom}</div>
    {/if}
    <!-- The slot (UI port U9i): every band laid out in one cell, the band in the slot drawn, the rest not drawn and inert.
         A band the old did not list names nothing here. -->
    <div class="slot" data-testid="ascent-slot">
      {#each rooms as room (room.band.id)}
        {@const shown = room.band.id === slotted}
        {@const step = stepLine(room.band)}
        <div class="band" class:off={!shown} aria-hidden={shown ? undefined : 'true'} inert={!shown} data-band={room.band.id}>
          <div class="band-head">
            <b>{room.group || room.titled ? room.band.name : ''}</b>
            {#if room.group}
              {#if bandSub(room.band)}<span class="dim">{bandSub(room.band)}</span>{/if}
              <span class="dim">{room.group.cleared} of {room.group.total} cleared</span>
              {#if step}<span>⚖️ {step}</span>{/if}
            {/if}
          </div>
          <div class="floors">
            {#each room.cards as c (c.stop.key)}
              {@render card(c.stop, c.drawn, !!room.group)}
            {/each}
          </div>
        </div>
      {/each}
    </div>
    <!-- One line per band in the old's order (UI port U9i): a click shows the band in the slot. The next band is named, as
         the old named it; a band above it keeps a blank line, laid out, not drawn, naming nothing. -->
    <div class="lines">
      {#each rooms as room (room.band.id)}
        {#if room.group}
          {@const g = room.group}
          <button
            type="button"
            class="line"
            aria-pressed={g.band.id === slotted}
            aria-current={g.band.id === ownBand ? 'location' : undefined}
            data-testid="band-line-{g.band.id}"
            onclick={() => pick(g.band.id)}
          >
            <b class="name">{g.band.name}</b>
            <span class="dim">{bandSub(g.band)}</span>
            <span class="dim count">{g.cleared} of {g.total} cleared</span>
          </button>
        {:else if room.titled}
          <div class="line title" data-testid="band-line-{room.band.id}"><span class="name">{room.band.name}</span></div>
        {:else}
          <div class="line off" aria-hidden="true"></div>
        {/if}
      {/each}
    </div>
    <div class="floors">{@render card(section.foot, true, true)}</div>
    <!-- At the panel's end (UI port U9h; the old drew it under the ride hint): the attempt starts on arrival on floor 15,
         and only the Festival readout, drawn from the same arrival, stands after it. -->
    {#if section.inFestival || noteRoom}
      <p class="forfeit-note" class:off={!section.inFestival}>
        🎪 Inside the festival, every climb but the one into the royale is a forfeit: you land outside the tower and floors 15 and 16 shut
        for three days or until the next prestige.
      </p>
    {/if}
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

  /* One cell for every band: the tallest sets its height (UI port U9i). */
  .slot {
    display: grid;
  }

  .slot > .band {
    grid-area: 1 / 1;
    align-self: start;
  }

  /* One line, whatever the band (UI port U9i): a band named or not, its level step or none, holds one height. */
  .band-head {
    display: flex;
    align-items: baseline;
    gap: var(--space-3);
    padding-bottom: var(--space-1);
    border-bottom: var(--border);
    overflow: hidden;
    white-space: nowrap;
  }

  .band-head > b {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .band-head > b::before {
    content: '\200b';
  }

  .band-head > span {
    flex: none;
  }

  .floors {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr));
    gap: var(--space-2);
    margin-top: var(--space-2);
  }

  /* One line per band, the gap a focus ring's reach: a ring never falls on the next line (UI port U9i). */
  .lines {
    display: flex;
    flex-direction: column;
    gap: var(--ring-reach);
  }

  .line {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    box-sizing: border-box;
    height: 1.75rem;
    padding: 0 var(--space-2);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface);
    color: var(--color-text);
    font: inherit;
    font-size: var(--text-sm);
    text-align: left;
    white-space: nowrap;
  }

  button.line {
    cursor: pointer;
  }

  /* The line whose band is in the slot. */
  .line[aria-pressed='true'] {
    background: var(--pressed-fill);
    color: var(--pressed-ink);
    box-shadow:
      inset 3px 0 0 var(--color-accent),
      var(--pressed-mark);
  }

  .line[aria-pressed='true'] .dim {
    color: var(--pressed-ink);
  }

  .line .name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .line > span {
    flex: none;
  }

  .line .count {
    margin-left: auto;
    font-variant-numeric: tabular-nums;
  }

  /* The next band, named only, as the old drew it: no edge, the name dimmed; not a control. */
  .line.title {
    border-color: transparent;
    background: none;
    color: var(--color-text-dim);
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

  /* One line: a floor's name in place of its number adds no line (UI port U9h). A name longer than the card is cut; a
     card that names nothing keeps the line (UI port U9i). */
  .rung-name b {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .rung-name b::before {
    content: '\200b';
  }

  /* One line, empty or not (UI port U9h): the zero-width space holds the line with no words in it. */
  .sub {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .sub::before {
    content: '\200b';
  }

  /* One cell for the card's terms and every list it can show later this run: the longest sets its height (UI port U9h). */
  .terms {
    display: grid;
  }

  .terms > .set {
    grid-area: 1 / 1;
  }

  /* Laid out, not drawn: a list the card does not show now; a band not in the slot; a blank line; the line past the
     top rung before its clear; the forfeit note after the attempt ended, while the panel is open. */
  .off {
    visibility: hidden;
  }

  /* A count's figures keep their width as it grows. */
  .term {
    font-variant-numeric: tabular-nums;
  }

  .here {
    margin-left: var(--space-2);
    color: var(--map-here);
  }

  /* The focus ring (the old shared cue; docs/UI.md, U9b). */
  button:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }
</style>
