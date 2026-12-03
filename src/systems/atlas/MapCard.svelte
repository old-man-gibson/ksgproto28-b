<script lang="ts">
  import { untrack } from 'svelte';
  import { tileSheetPresent } from '../../ui/licensed';
  import { portal } from '../../ui/portal';
  import { send, viewOf } from '../../ui/game.svelte';
  import clock, { ticksToTime } from '../clock';
  import combat from '../combat';
  import ladder, { FLOOR_BY_AREA } from '../ladder';
  import weather, { openSkyRegion } from '../weather';
  import world, {
    AREAS,
    cancelPlan,
    goAndDoCommand,
    REGIONS,
    selectActivity,
    setIntent,
    spotActivities,
    SPOTS,
    travelTo,
  } from '../world';
  import { DEFAULT_W, PLAN_HEIGHT } from './geom';
  import atlas, { BENCH_PANELS, condsText, nightAt } from './index';
  import { clearPanelRequest, openPanelNow, openPanelOnArrival, queuedOnArrival } from '../../ui/panelRequest.svelte';
  import { targetNow } from '../../ui/tutorialScreen';
  import tutorial from '../tutorial';
  import MapPlan from './MapPlan.svelte';
  import OfficeDirectory from './OfficeDirectory.svelte';
  import { buildPlan, buildRouteDraw, planThreats, shownFeatures, stableThreats, type RouteLeg } from './plan';
  import {
    journeySpots,
    legTime,
    nextTrail,
    NO_ROUTE_LINE,
    noRouteSummary,
    placeName,
    routeLegs,
    routeSummary,
    type RouteLine,
  } from './route';
  import { CARD_W, cardTab, placeCard, selectionStep, type Box, type CardFocus, type SelectEvent } from './select';
  import festival from '../festival';
  import { bandIsOpen, disarmRide, mapRequest } from './ladder.svelte';
  import StopDetail from './StopDetail.svelte';
  import {
    defaultStackArea,
    BESIDE_HEIGHT,
    DETAIL_GAP,
    stackAreas,
    stopKeyOfArea,
    stopOf,
    towerOfRegion,
    towerSection,
    type LadderInput,
    type StopView,
  } from './stops';
  import TileMap from './TileMap.svelte';
  import TowerSection from './TowerSection.svelte';
  import { sheetPath, TILEMAPS } from './tilemaps';

  /**
   * The map: the one travel control. Region tabs, the route line, the drawn
   * plan, the click card and the journey line. A click on a pin opens its card;
   * a second click on the same pin walks there; nothing opens on hover. Every
   * box has a fixed height: a route appearing, a walk starting or ending, a
   * fight and a ride move nothing. Port of the old `ui/MapCard.svelte`.
   *
   * In a tower region the tower section stands beside the plan and the
   * picked stop's detail under both; a row click shows that stop's plan and
   * terms, and the detail's button rides.
   */

  const view = $derived(viewOf(world));
  const chart = $derived(view.chart);
  const atlasView = $derived(viewOf(atlas));
  const forced = $derived(viewOf(combat).forced);
  const rungs = $derived(viewOf(ladder).towers.flatMap((t) => t.rungs));

  /**
   * Floor 0 (`systems/tutorial/focus.ts`, the old MapCard): the map stays
   * open, shows only the region underfoot with no tabs and no tower section,
   * and wears a beacon on the pin or exit the step names.
   */
  const during = $derived(viewOf(tutorial).step !== null);
  const target = $derived(targetNow());

  /**
   * The spot underfoot, a string of its own: an effect that reads it runs
   * again only when the player stands somewhere else. The world's view is a
   * new object at every publish while the world moves (a walk or a ride, the
   * royale field), and Svelte tracks the object read, not the field.
   */
  const hereId = $derived(view.spot.id);
  /** Where the journey under way ends, or null standing. */
  const endId = $derived(chart.journey ? (chart.journey.plan.at(-1) ?? chart.journey.to) : null);
  /** What the map is about: the end of the journey while walking (once known), else the spot underfoot. */
  const focusId = $derived(endId && chart.spots[endId]?.known ? endId : view.spot.id);
  const regionOfSpot = (id: string): string => AREAS[SPOTS[id].areaId].regionId;

  let foldedOpen = $state(true);
  /** The player's fold; floor 0 keeps the map open (its title is not a button there). */
  const mapOpen = $derived(foldedOpen || during);
  let regionOverride = $state<string | null>(null);
  const currentRegion = $derived(regionOfSpot(focusId));
  const shownRegion = $derived(regionOverride ?? currentRegion);
  /** The region of the tower whose ladder answers where the player stands: its tab shows before any floor of it is found. */
  const ladderRegion = $derived(view.tower ? (towerOfRegion(regionOfSpot(view.spot.id))?.id ? regionOfSpot(view.spot.id) : null) : null);
  const regionList = $derived.by(() => {
    const found = new Set(Object.values(chart.spots).filter((s) => s.known).map((s) => regionOfSpot(s.id)));
    const towerRegions = new Set<string>();
    if (view.tower) for (const r of Object.values(REGIONS)) if (towerOfRegion(r.id)?.id === view.tower) towerRegions.add(r.id);
    return Object.values(REGIONS).filter(
      (r) => r.id === shownRegion || r.id === currentRegion || r.id === ladderRegion || towerRegions.has(r.id) || found.has(r.id),
    );
  });

  // A tower's region is a stack: its floors are drawn one at a time.
  let areaOverride = $state<string | null>(null);
  let picked = $state<string | null>(null);
  const stackTower = $derived(during ? null : towerOfRegion(shownRegion));
  const stack = $derived(stackAreas(shownRegion));
  const shownArea = $derived.by((): string | null => {
    if (!stack.length) return null;
    if (areaOverride && stack.includes(areaOverride)) return areaOverride;
    return defaultStackArea(
      shownRegion,
      SPOTS[focusId].areaId,
      (area) => Object.values(chart.spots).some((s) => s.known && SPOTS[s.id].areaId === area),
      (floorId) => rungs.find((r) => r.id === floorId)?.status === 'open',
    );
  });
  /** The stop whose terms are on show: the row picked, else the stop of the plan on show. */
  const shownStop = $derived(picked ?? (shownArea ? stopKeyOfArea(shownArea) : null));

  // ---------- The tower section ----------

  const ladderInput = $derived<LadderInput>({
    ladder: viewOf(ladder),
    here: view.spot.id,
    towerHere: view.tower,
    verdicts: view.rideVerdicts,
    // The festival view changes on every tick; its lockout is read only while a floor is shut.
    lockoutLeft: rungs.some((r) => r.shut) ? viewOf(festival).lockoutLeft : 0,
  });
  const sectionView = $derived(stackTower ? towerSection(ladderInput, stackTower.id, bandIsOpen) : null);
  const shownStopView = $derived(sectionView ? stopOf(ladderInput, sectionView, shownStop) : null);

  // The first press of a forfeit means nothing once the attempt is over.
  $effect(() => {
    if (!sectionView?.inFestival) untrack(() => disarmRide());
  });

  function pickRow(row: StopView) {
    disarmRide();
    pickStop(row.key, row.areaId);
  }

  // The Ascent panel's "Show in map": switch to the region asked for.
  $effect(() => {
    const region = mapRequest.region;
    if (!region) return;
    mapRequest.region = null;
    untrack(() => {
      foldedOpen = true;
      picked = null;
      areaOverride = null;
      regionOverride = region === currentRegion ? null : region;
    });
  });

  /** What the title line calls the plan on show: a floor with no place found by its number only. */
  const areaTitle = $derived.by(() => {
    if (!shownArea) return '';
    const floor = FLOOR_BY_AREA.get(shownArea);
    const found = Object.values(chart.spots).some((s) => s.known && SPOTS[s.id].areaId === shownArea);
    if (floor && floor.bandId !== undefined && !found) return `Floor ${floor.index}`;
    return AREAS[shownArea].name;
  });

  /** A row of the tower section was picked: show that stop's plan and terms. It never rides. */
  function pickStop(key: string, areaId: string | null) {
    picked = key;
    if (!areaId) return;
    regionOverride = AREAS[areaId].regionId === currentRegion ? null : AREAS[areaId].regionId;
    areaOverride = areaId;
  }

  // Arriving on another stop shows its plan again. Keyed on the spot's id: keyed
  // on the view, the row picked was dropped at the next tick while the world
  // moved (found in UI port U9h; tests/mapPick.test.ts).
  $effect(() => {
    void hereId;
    untrack(() => {
      areaOverride = null;
      picked = null;
    });
  });
  // Setting out, retargeting or arriving puts the map back on the focus.
  $effect(() => {
    void endId;
    untrack(() => {
      regionOverride = null;
      areaOverride = null;
    });
  });

  /** Floor 1's office directory: standing in an office room, with that room's plan on show. */
  const office = $derived(
    view.office && shownRegion === currentRegion && (!shownArea || shownArea === SPOTS[view.spot.id].areaId) ? view.office : null,
  );

  // ---------- Tiles ----------

  const tilemap = $derived(TILEMAPS[shownRegion] ?? null);
  let drawFailed = $state<Record<string, boolean>>({});
  /** The sheets are known at once (the licensed folder's glob); the draw confirms. */
  const sheetsThere = (region: string): boolean =>
    (TILEMAPS[region]?.tilesets ?? []).some((t) => {
      const path = sheetPath(t.key);
      return path !== null && tileSheetPresent(path);
    });
  const tiled = $derived(!!tilemap && !(drawFailed[shownRegion] ?? !sheetsThere(shownRegion)));

  // ---------- The plan ----------

  let wrapW = $state(0);
  const width = $derived(wrapW || DEFAULT_W);

  /** Level ranges follow the hour and the sky: worked out on every view, kept while they read the same. */
  let threatCache: ReadonlyMap<string, string> = new Map();
  const threats = $derived.by(() => {
    const skies = viewOf(weather).skies;
    const skyOf = (id: string): string | null => {
      const region = openSkyRegion(id);
      return region ? (skies[region] ?? null) : null;
    };
    threatCache = stableThreats(threatCache, planThreats(chart, atlasView.levels, shownRegion, nightAt(viewOf(clock).totalTicks), skyOf));
    return threatCache;
  });

  // A diagram is as tall as the plan and the detail row once were: in a tower
  // region the section and the detail stand beside it (UI port U2), so every
  // diagram region has one height (BESIDE_HEIGHT) and a ride moves nothing.
  const planHeight = $derived(!tiled ? BESIDE_HEIGHT : PLAN_HEIGHT);
  /** The route line's height, px (`.route-line`). */
  const ROUTE_LINE_H = 22;
  /** The stop detail's height in the side column, px. */
  const SIDE_DETAIL_H = 232;

  const plan = $derived(
    buildPlan(
      { chart, features: atlasView.features, threats, here: view.spot.id },
      // A tower floor beside its section is under 560 px: every pin is named (tests/map.test.ts holds it to no overlap).
      { region: shownRegion, area: shownArea, width, height: planHeight, tiled, focus: focusId, target, everyName: !!stackTower },
    ),
  );

  /** Walking, knocked out or in a forced fight: no walk starts. */
  const stuck = $derived(!!chart.journey || view.recovering || forced);
  /** Legs remain after the one under way: Cancel journey is drawn (the journey line, UI port U9d). */
  const planned = $derived(!!chart.journey && chart.journey.plan.length > 0);

  /** The reason the last command was refused, shown on the journey line until the next command. */
  let refused = $state<string | null>(null);
  function run(command: Parameters<typeof send>[0]): boolean {
    const result = send(command);
    refused = result.ok ? null : (result.reason ?? 'refused');
    return result.ok;
  }

  function walkTo(id: string) {
    if (id === view.spot.id && !chart.journey) return;
    run(travelTo({ to: id }));
  }

  // ---------- The click card ----------

  let selected = $state<string | null>(null);
  let cardX = $state(0);
  let cardY = $state(0);
  let cardEl = $state<HTMLElement | null>(null);
  let anchor: Element | null = null;

  function apply(ev: SelectEvent) {
    const next = selectionStep(selected, ev);
    selected = next.selected;
    if (!next.selected) anchor = null;
    if (next.walk) walkTo(next.walk);
  }

  function exitBoxes(): Box[] {
    return [...document.querySelectorAll('svg.plan text.exit')].map((el) => {
      const r = el.getBoundingClientRect();
      return { left: r.left - 4, top: r.top - 4, right: r.right + 4, bottom: r.bottom + 4 };
    });
  }

  function stand(pin: Element, cardH: number, exits: Box[] = exitBoxes()) {
    const at = placeCard(pin.getBoundingClientRect(), { w: window.innerWidth, h: window.innerHeight }, { w: CARD_W, h: cardH }, exits);
    cardX = at.x;
    cardY = at.y;
  }

  function pick(id: string, pin: Element) {
    anchor = pin;
    apply({ type: 'pin', id, here: id === view.spot.id && !chart.journey });
    if (selected) stand(pin, 360);
  }

  function cardControls(): HTMLElement[] {
    return cardEl ? [...cardEl.querySelectorAll<HTMLElement>('button:not([disabled])')] : [];
  }

  // Escape closes the card; Tab moves between the pin and the card; a click outside the card and the pins closes it.
  $effect(() => {
    if (!selected) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        const pin = anchor as HTMLElement | SVGElement | null;
        const inCard = !!cardEl && cardEl.contains(document.activeElement);
        apply({ type: 'escape' });
        if (inCard) pin?.focus();
        return;
      }
      if (ev.key !== 'Tab') return;
      const controls = cardControls();
      const active = document.activeElement;
      const at: CardFocus = active === anchor ? 'pin' : controls.indexOf(active as HTMLElement);
      if (at === -1) return;
      const to = cardTab(at, controls.length, ev.shiftKey);
      if (to === null) return;
      ev.preventDefault();
      (to === 'pin' ? (anchor as HTMLElement | SVGElement | null) : controls[to])?.focus();
    };
    const onClick = (ev: MouseEvent) => {
      const inside = ev.composedPath().some((n) => n instanceof Element && n.matches('.map-card, g.node'));
      if (!inside) apply({ type: 'outside' });
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('click', onClick);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('click', onClick);
    };
  });

  // The card stays beside its pin, one frame at a time while open. A pin that
  // is gone, covered or out of reach of a click closes it.
  $effect(() => {
    if (!selected) return;
    let frame = 0;
    let last = '';
    const follow = () => {
      frame = requestAnimationFrame(follow);
      const pin = anchor;
      if (!pin || !pin.isConnected) return apply({ type: 'view' });
      const r = pin.getBoundingClientRect();
      const h = cardEl?.offsetHeight ?? 360;
      const exits = exitBoxes();
      const key = [r.left, r.top, r.right, r.bottom, window.innerWidth, window.innerHeight, h, ...exits.map((b) => [b.left, b.top])].join();
      if (key === last) return;
      last = key;
      const dot = pin.querySelector('.dot')?.getBoundingClientRect() ?? r;
      const hit = document.elementFromPoint(dot.left + dot.width / 2, dot.top + dot.height / 2);
      if (hit?.closest('g.node') !== pin) return apply({ type: 'view' });
      stand(pin, h, exits);
    };
    frame = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(frame);
  });

  // Switching region or floor, or folding the map, closes the card; so does the pin leaving the map.
  $effect(() => {
    void shownRegion;
    void shownArea;
    void mapOpen;
    untrack(() => apply({ type: 'view' }));
  });
  $effect(() => {
    const ids = new Set(plan.nodes.map((n) => n.id));
    untrack(() => apply({ type: 'present', ids }));
  });

  function cardWalk(id: string) {
    walkTo(id);
    apply({ type: 'done' });
  }

  const hidden = $derived(new Set(atlasView.hiddenRecipes));

  const card = $derived.by(() => {
    if (!selected || !chart.spots[selected]) return null;
    const spot = SPOTS[selected];
    const at = chart.spots[selected];
    const here = spot.id === view.spot.id && !chart.journey;
    const features = at.known ? shownFeatures({ chart, features: atlasView.features, here: view.spot.id }, spot.id) : [];
    const listed = new Set(features.map((f) => f.activity).filter(Boolean));
    return {
      spot,
      known: at.known,
      here,
      journeyEnds: endId === spot.id,
      route: at.route,
      noExit: at.noExit,
      shut: at.shut,
      features,
      activities: at.known
        ? spotActivities(spot).filter((a) => !listed.has(a.id) && !(a.kind === 'craft' && a.recipe && hidden.has(a.recipe)))
        : [],
    };
  });

  // ---------- The route line ----------

  let trail = $state<string[]>([]);
  $effect(() => {
    const travel = chart.journey ? { from: chart.journey.from, to: chart.journey.to } : null;
    const before = untrack(() => trail);
    const next = nextTrail(before, travel);
    if (next !== before) trail = next;
  });

  const journey = $derived.by(() => {
    const j = chart.journey;
    if (!j) return null;
    const travel = { from: j.from, to: j.to };
    const spots = journeySpots(trail, travel, j.plan);
    return { legs: routeLegs(spots[0], spots.slice(1), chart.speed), current: nextTrail(trail, travel).length - 2 };
  });

  const preview = $derived.by((): RouteLeg[] | null => {
    if (journey || !card || card.here || !card.route?.legs.length) return null;
    return card.route.legs.map((l) => ({ from: l.from, to: l.to, ticks: l.ticks, ride: l.ride }));
  });

  /** A ride the ladder refuses: the floor's terms, as the ladder words them, for a floor it names. */
  function refusal(toId: string): string | null {
    const floor = FLOOR_BY_AREA.get(SPOTS[toId]?.areaId ?? '');
    const rung = floor ? rungs.find((r) => r.id === floor.id) : undefined;
    if (!rung || !rung.reached || (rung.landing && chart.routable.includes(rung.landing))) return null;
    if (rung.status === 'open' || rung.status === 'cleared') return null;
    const terms = rung.status === 'sealed' ? ['The way up is not cleared.'] : rung.gate.filter((t) => !t.met).map((t) => t.text);
    return terms.length ? `Floor ${rung.index}: ${terms.join(' ')}` : null;
  }

  const routeLine = $derived.by((): RouteLine => {
    if (journey) return routeSummary(chart, 'Journey', journey.legs);
    if (!card || card.here) return NO_ROUTE_LINE;
    if (preview) return routeSummary(chart, 'Route', preview);
    return noRouteSummary(chart, card.spot.id, card.shut ? condsText(card.shut.conds) : null, refusal);
  });

  const routeDraw = $derived.by(() => {
    if (journey && chart.journey) {
      const j = chart.journey;
      return buildRouteDraw(plan, journey.legs, legTime, { current: journey.current, fraction: j.total > 0 ? 1 - j.ticksLeft / j.total : 0 });
    }
    return preview ? buildRouteDraw(plan, preview, legTime, null) : null;
  });

  /**
   * Open a bench's panel: now standing there, else on arrival after the walk
   * there starts. The old `goOpenBench`. The bench goes with the request, so
   * the Kitchen opens at the bench clicked (UI port U7c).
   */
  function openBench(spotId: string, bench: string, here: boolean) {
    const panel = BENCH_PANELS[bench];
    if (here) openPanelNow(panel, bench);
    else if (run(travelTo({ to: spotId }))) openPanelOnArrival(panel, spotId, `bench:${bench}`, bench);
    else return;
    apply({ type: 'done' });
  }

  /** The journey already ends at the bench: queue its panel for arrival, as activities queue with On arrival. */
  function toggleBenchOnArrival(spotId: string, bench: string) {
    if (queuedOnArrival(spotId, `bench:${bench}`)) clearPanelRequest();
    else openPanelOnArrival(BENCH_PANELS[bench], spotId, `bench:${bench}`, bench);
  }

  function goDo(spotId: string, activity: string) {
    if (endId === spotId) {
      run(setIntent({ activity: view.travel?.intent === activity ? null : activity }));
      return;
    }
    if (run(goAndDoCommand({ spot: spotId, activity }))) apply({ type: 'done' });
  }

  /** The roads out of here, for the folded map. */
  const roadsOut = $derived(
    chart.roads
      .flatMap((r) => (r.a === view.spot.id ? [r.b] : r.b === view.spot.id && !r.oneWay ? [r.a] : []))
      .concat(chart.exits.filter((e) => e.from === view.spot.id).map((e) => e.to)),
  );

  const stuckReason = $derived(chart.journey ? 'On the road.' : view.recovering ? 'Knocked out.' : forced ? 'In a fight with no way out.' : null);
</script>

<div class="mapcard" data-testid="map">
  <div class="topline">
    <span class="title-slot">
      {#if during}
        <!-- Floor 0: the map stays open and shows the region underfoot only (the old title, not a button). -->
        <span class="toggle title" data-testid="map-title">🗺️ Map: {REGIONS[shownRegion].name}</span>
      {:else}
        <button type="button" class="toggle" aria-expanded={mapOpen} onclick={() => (foldedOpen = !foldedOpen)}>
          {mapOpen ? '▾' : '▸'} Map: {REGIONS[shownRegion].name}{areaTitle && areaTitle !== REGIONS[shownRegion].name ? `: ${areaTitle}` : ''}
        </button>
      {/if}
    </span>
    {#if mapOpen && !during}
      <div class="regions" role="group" aria-label="Regions">
        {#each regionList as region (region.id)}
          <button
            type="button"
            class="tab"
            aria-pressed={shownRegion === region.id}
            data-testid={`map-region-${region.id}`}
            onclick={() => (regionOverride = region.id === currentRegion ? null : region.id)}
          >
            {region.name}
          </button>
        {/each}
      </div>
    {/if}
  </div>

  {#if mapOpen}
    <!-- In a tower region the section and the stop detail stand beside the plan (UI port U2). -->
    <div class="beside" class:tower={!!sectionView}>
    <div class="stackpane">
      <!-- One line, always there, so a route appearing never moves the map. -->
      <div class="route-line" role="status" data-testid="map-route">
        {#if routeLine.head}<span class="route-head">{routeLine.head}</span> {routeLine.rest}{:else}&nbsp;{/if}
      </div>
      {#if office}
        <!-- Standing in floor 1's office: the directory of its rooms in the plan's place, at the plan's height. -->
        <div class="map-wrap" style:height="{plan.frame.h + 2}px">
          <OfficeDirectory {office} busy={stuck} />
        </div>
      {:else}
      <div class="map-wrap" class:tiled bind:clientWidth={wrapW} style:height="{plan.frame.h + 2}px">
        {#if tilemap}
          {#key shownRegion}
            {@const region = shownRegion}
            <TileMap map={tilemap} onfallback={() => (drawFailed[region] = true)} onready={() => (drawFailed[region] = false)} />
          {/key}
        {/if}
        <MapPlan {plan} route={routeDraw} {stuck} {selected} onpick={pick} onexit={walkTo} />
        {#if stackTower && plan.nodes.length === 0}
          <div class="map-empty">Nothing on this floor is on the map yet.</div>
        {/if}
      </div>
      {/if}
    </div>
    {#if sectionView}
      <!-- The section over the picked stop's detail, as tall as the route line and the plan together. -->
      {@const sideH = ROUTE_LINE_H + plan.frame.h + 2}
      <div class="side" style:height="{sideH}px">
        <TowerSection section={sectionView} height={sideH - SIDE_DETAIL_H - DETAIL_GAP} shownKey={shownStop} speed={chart.speed} onpick={pickRow} />
        <div class="side-detail" style:height="{SIDE_DETAIL_H}px">
          <StopDetail stop={shownStopView} here={view.spot.id} travelling={!!chart.journey} blocked={stuck} speed={chart.speed} />
        </div>
      </div>
    {/if}
    </div>
  {:else}
    <!-- Folded map: the roads out of here stay one click away. -->
    <div class="roads">
      {#each roadsOut as to (to)}
        {@const at = chart.spots[to]}
        <button type="button" class="small" disabled={stuck || !at?.route} onclick={() => walkTo(to)}>
          {at?.known ? `${SPOTS[to].icon} ${SPOTS[to].name}` : '❓ Unknown place'}{at?.route ? ` · ${ticksToTime(at.route.ticks)}` : ''}{at?.route?.oneWay
            ? ' ⤵'
            : ''}{at?.noExit ? ' ⚔️' : ''}{at?.shut ? ' 🔒' : ''}
        </button>
      {/each}
    </div>
  {/if}

  <!-- The journey line is always there, empty while standing, so a walk starting or ending moves nothing below.
       Fixed columns (UI port U9d): the leg under way and its time in the first half, the rest of the journey in the
       second, Cancel journey at the end. No part follows another's text, so a leg's place or a digit of its time
       moves nothing on the line (the old parts each took their text's width, and Cancel moved up to 31 px). Cancel
       journey keeps its column in every state and is drawn only while legs remain to cancel, so the halves keep
       their width when the last leg starts. -->
  <div class="journey" data-testid="map-journey">
    {#if chart.journey}
      <span class="j-now">🥾 En route to {placeName(chart, chart.journey.to)}: {ticksToTime(chart.journey.ticksLeft)}</span>
      {#if chart.journey.plan.length > 0}
        <span class="j-then dim">then {chart.journey.plan.length} more {chart.journey.plan.length > 1 ? 'legs' : 'leg'} to {placeName(chart, chart.journey.plan.at(-1)!)}</span>
      {/if}
    {:else if refused}
      <span class="j-all dim">Not done: {refused}.</span>
    {:else}
      &nbsp;
    {/if}
    <button type="button" class="small j-cancel" class:unset={!planned} disabled={!planned} onclick={() => run(cancelPlan())}>Cancel journey</button>
  </div>
</div>

{#if card}
  {@const c = card}
  {@const r = c.route}
  <div
    class="map-card"
    use:portal
    style:left="{cardX}px"
    style:top="{cardY}px"
    style:width="{CARD_W}px"
    role="dialog"
    aria-label="{c.known ? c.spot.name : 'Unknown place'} details"
    tabindex="-1"
    data-testid="map-card"
    bind:this={cardEl}
  >
    <div class="card-head">
      <b>{c.known ? `${c.spot.icon} ${c.spot.name}` : '❓ Unknown place'}</b>
      {#if !c.known}<span class="dim">{REGIONS[regionOfSpot(c.spot.id)].name}</span>{/if}
    </div>

    {#if c.here}
      <div class="dim">You are here.</div>
    {:else}
      <div>
        {#if r && r.legs.length}
          {r.legs.length === 1 ? (r.label ?? 'Next door') : `${r.legs.length} legs`} · {ticksToTime(r.ticks)}
        {:else}
          <span class="dim">{stuckReason && chart.journey ? 'On the road: the route is drawn on arrival.' : `No open route from here${c.shut ? ` · ${ticksToTime(c.shut.ticks)}` : ''}`}</span>
        {/if}
      </div>
      {#if r?.oneWay}<div class="warn">⤵ One-way: no coming back this way</div>{/if}
      {#if c.noExit}<div class="danger">⚔️ No retreat: arriving starts a fight you win or are carried off from</div>{/if}
      {#if c.shut}<div class="dim">🔒 Shut: {condsText(c.shut.conds)}</div>{/if}
      {#if !c.journeyEnds}
        <button type="button" class="small walk" disabled={stuck || !r?.legs.length} onclick={() => cardWalk(c.spot.id)}>🥾 Walk here</button>
      {:else}
        <div class="dim">Your journey ends here.</div>
      {/if}
    {/if}

    {#if c.features.length}
      <div class="section">Here</div>
      {#each c.features as f (f.key)}
        <div class="row">
          <span>{f.icon} {f.label}</span>
          {#if f.bench && BENCH_PANELS[f.bench]}
            {@render benchButton(c.spot.id, f.bench, c.here, c.journeyEnds, !!r?.legs.length)}
          {:else if f.activity}
            {@render actButton(c.spot.id, f.activity, c.here, c.journeyEnds, !!r?.legs.length)}
          {:else if !c.here && !c.journeyEnds}
            <button type="button" class="small" disabled={stuck || !r?.legs.length} onclick={() => cardWalk(c.spot.id)}>Go</button>
          {/if}
        </div>
      {/each}
    {/if}

    {#if c.activities.length}
      <div class="section">Activities</div>
      {#each c.activities as act (act.id)}
        <div class="row">
          <span>{act.icon} {act.name}</span>
          {@render actButton(c.spot.id, act.id, c.here, c.journeyEnds, !!r?.legs.length)}
        </div>
      {/each}
    {/if}
  </div>
{/if}

<!-- A bench: Open here; Go & open elsewhere; On arrival (a toggle) where the journey already ends. -->
{#snippet benchButton(spotId: string, bench: string, here: boolean, ends: boolean, routed: boolean)}
  {#if here}
    <button type="button" class="small" onclick={() => openBench(spotId, bench, true)}>Open</button>
  {:else if ends}
    <button type="button" class="small" aria-pressed={queuedOnArrival(spotId, `bench:${bench}`)} onclick={() => toggleBenchOnArrival(spotId, bench)}>
      On arrival
    </button>
  {:else}
    <button type="button" class="small" disabled={stuck || !routed} onclick={() => openBench(spotId, bench, false)}>Go &amp; open</button>
  {/if}
{/snippet}

{#snippet actButton(spotId: string, activity: string, here: boolean, ends: boolean, routed: boolean)}
  {#if here}
    <button
      type="button"
      class="small"
      aria-pressed={view.activity?.id === activity}
      disabled={view.recovering || forced}
      onclick={() => run(selectActivity({ activity: view.activity?.id === activity ? null : activity }))}
    >
      {view.activity?.id === activity ? 'Stop' : 'Start'}
    </button>
  {:else if ends}
    <button type="button" class="small" aria-pressed={view.travel?.intent === activity} onclick={() => goDo(spotId, activity)}>
      On arrival
    </button>
  {:else}
    <button type="button" class="small" disabled={stuck || !routed} onclick={() => goDo(spotId, activity)}>Go & start</button>
  {/if}
{/snippet}

<style>
  .mapcard {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }

  .topline {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    height: 1.75rem;
    overflow: clip;
    /* The focus ring of what it holds paints past the clip (docs/UI.md, U9b). */
    overflow-clip-margin: var(--ring-reach);
  }

  /* The title's slot is one width at every place, the old title's widest (22rem), so the region tabs after it
     stand at one x when a ride or a walk changes the area's name (UI port U9g). The title is as wide as its text
     inside it, cut at the slot's end. */
  .title-slot {
    display: flex;
    flex: none;
    width: 22rem;
    max-width: 50%;
    min-width: 0;
  }

  .toggle {
    flex: none;
    max-width: 100%;
    overflow: hidden;
    padding: 0;
    border: none;
    background: none;
    color: var(--color-text);
    font: inherit;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
    cursor: pointer;
  }

  .toggle.title {
    cursor: default;
  }

  .regions {
    display: flex;
    flex: 1;
    gap: var(--space-1);
    min-width: 0;
    overflow: hidden;
  }

  .tab,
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

  .tab {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .tab[aria-pressed='true'],
  .small[aria-pressed='true'] {
    border-color: var(--color-accent);
    background: var(--pressed-fill);
    color: var(--pressed-ink);
    box-shadow: var(--pressed-mark);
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

  /* The route line and the plan; in a tower region the section column beside them. */
  .beside {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
  }

  .beside.tower {
    grid-template-columns: minmax(0, 1fr) 13rem;
    gap: var(--space-2);
  }

  .stackpane {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    min-width: 0;
  }

  .side {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
  }

  .side-detail {
    flex: none;
    min-height: 0;
  }

  /* One fixed height, whether it holds a route or nothing. A long route is cut; the whole of it is read out to a screen reader. */
  .route-line {
    height: 22px;
    min-width: 0;
    overflow: hidden;
    font-size: var(--text-sm);
    line-height: 22px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .route-head {
    color: var(--color-accent);
  }

  .map-wrap {
    position: relative;
    box-sizing: border-box;
    overflow: hidden;
    border: var(--border);
    background: var(--map-ground);
  }

  .map-wrap.tiled {
    width: min(100%, 562px);
  }

  .map-empty {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0 var(--space-4);
    color: var(--color-text-dim);
    font-size: var(--text-sm);
    text-align: center;
    pointer-events: none;
  }

  .roads {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
  }

  /* Fixed columns: the leg under way, the rest of the journey, Cancel journey. A text longer than its half ends in
     an ellipsis; at 1,440 px every place in content fits its half with a leg under 10 min. Every part is in the one
     row, so the hidden Cancel journey never takes a row of its own. */
  .journey {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto;
    grid-template-rows: 1.75rem;
    align-items: center;
    column-gap: var(--space-2);
    height: 1.75rem;
    font-size: var(--text-sm);
    white-space: nowrap;
  }

  .j-now,
  .j-then,
  .j-all {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .j-now {
    grid-area: 1 / 1;
  }

  .j-then {
    grid-area: 1 / 2;
  }

  .j-cancel {
    grid-area: 1 / 3;
  }

  /* No legs to cancel: the button keeps its column's width, not drawn, out of the tab order. */
  .j-cancel.unset {
    visibility: hidden;
  }

  .j-all {
    grid-area: 1 / 1 / 2 / -1;
  }

  .dim {
    color: var(--color-text-dim);
  }

  .map-card {
    position: fixed;
    z-index: 30;
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    box-sizing: border-box;
    max-height: calc(100vh - 16px);
    overflow-y: auto;
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--color-accent);
    border-radius: var(--radius);
    background: var(--color-surface);
    box-shadow: var(--shadow);
    color: var(--color-text);
    font-size: var(--text-sm);
  }

  .card-head {
    display: flex;
    flex-direction: column;
  }

  .section {
    margin-top: var(--space-1);
    color: var(--color-text-dim);
    font-size: var(--text-sm);
    text-transform: uppercase;
  }

  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
  }

  .walk {
    align-self: flex-start;
  }

  .warn {
    color: var(--color-warn);
  }

  .danger {
    color: var(--color-danger);
  }

  /* The focus ring (the old shared cue; docs/UI.md, U9b). */
  button:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  /* The region strip clips and scrolls a focused tab into view: the ring sits inside the tab. */
  .regions .tab:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-inset);
  }

  /* A box that scrolls is a tab stop when it holds no control (Chromium): its
     focus ring sits inside it (docs/UI.md, U9b). */
  .map-card:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-inset);
  }
</style>
