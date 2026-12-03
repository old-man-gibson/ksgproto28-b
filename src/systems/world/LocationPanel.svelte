<script module lang="ts">
  import { viewOf } from '../../ui/game.svelte';
  import { recordStanding } from '../atlas/standing.svelte';

  // Where the player last stood (`standing.svelte.ts`): recorded at every publish from the page's start, the panel
  // on screen or not, so a panel opened during a walk keeps the room of the place's sections (UI port U9f). The page
  // loads this module at its start (`src/systems/panels.ts`).
  recordStanding(viewOf);
</script>

<script lang="ts">
  import { untrack } from 'svelte';
  import type { DeepReadonly } from '../../kernel';
  import Button from '../../ui/components/Button.svelte';
  import { send } from '../../ui/game.svelte';
  import { openPanelNow } from '../../ui/panelRequest.svelte';
  import { targetNow } from '../../ui/tutorialScreen';
  import atlas, { BENCH_PANELS } from '../atlas';
  import { DISCIPLINES } from '../benches';
  import combat from '../combat';
  import festival from '../festival';
  import psionic from '../psionic';
  import sea from '../sea';
  import skills, { type SkillNodeView } from '../skills';
  import RaidTrack from '../combat/RaidTrack.svelte';
  import CloneActivities from '../facet/CloneActivities.svelte';
  import FestivalPanel from '../festival/FestivalPanel.svelte';
  import SeaPanel from '../sea/SeaPanel.svelte';
  import SkyPanel from '../weather/SkyPanel.svelte';
  import AscentPanel from '../atlas/AscentPanel.svelte';
  import MapCard from '../atlas/MapCard.svelte';
  import { benchesAt, lastStanding, noteStanding, type BenchFeature } from '../atlas/standing.svelte';
  import StationsRow from '../stations/StationsRow.svelte';
  import world, { cancelPlan, getSpot, selectActivity, setIntent, SPOTS, spotActivities, towerAt } from './index';

  // The Location panel. Layout rule: nothing here changes size or position
  // with per-tick or per-fight state. The place line, the status line and the
  // progress bar are always present at fixed heights. The lists change only
  // when the character is somewhere else or the player picks a spot.
  const view = $derived(viewOf(world));
  const forcedFight = $derived(viewOf(combat).forced);

  let lastReason = $state<string | null>(null);

  /** Floor 0's pointer (`systems/tutorial/focus.ts`): `activity:<id>` lights that button. */
  const tutorialTarget = $derived(targetNow());

  /** Where the journey under way ends, and what can be set to start there on arrival (old destination preview). */
  const end = $derived(view.chart.journey ? (view.chart.journey.plan.at(-1) ?? view.chart.journey.to) : null);
  const endKnown = $derived(!!end && !!view.chart.spots[end]?.known);
  const endActivities = $derived(end && endKnown ? spotActivities(getSpot(end)) : []);

  /**
   * The Activities row standing (UI port U11): cells of one width, so no
   * button's place depends on the labels before it. The two activities many
   * places list, the hunt and the search of the place (`explore`), come first
   * in their own cells, so an arrival that finds one at both places leaves it
   * where it stood: the hunt in the first cell, the search in the second.
   * Where a place lists the search and no hunt, the first cell is kept empty.
   * The rest follow in the content's order.
   */
  const rowActs = $derived.by(() => {
    const hunt = view.activities.filter((a) => a.id === 'hunt');
    const search = view.activities.filter((a) => a.id === 'explore');
    const rest = view.activities.filter((a) => a.id !== 'hunt' && a.id !== 'explore');
    return { keepFirst: hunt.length === 0 && search.length > 0, list: [...hunt, ...search, ...rest] };
  });

  function run(result: { ok: boolean; reason?: string }) {
    lastReason = result.ok ? null : (result.reason ?? 'refused');
  }

  /** The benches at the spot the room shows (`benchesAt`). A button opens the bench's panel at the bench (UI port U7c). */
  const benchesHere = $derived(benchesAt(viewOf(atlas).features, view.spot.id));

  /**
   * Standing: the benches here. Walking: the ones where the player last stood
   * (`standing.svelte.ts`, recorded with the panel on screen or not; on a
   * page loaded during the walk, at the leg's start), whose room the section
   * keeps, not drawn (UI ports U9e, U9f, U9g).
   */
  const keptBenches = $derived.by(() => {
    noteStanding(viewOf);
    return view.travel ? lastStanding().benches : benchesHere;
  });

  /** The place the sections show is a ladder place (the tower's hub, a band hub, a floor): standing, here; walking, where the player last stood. */
  const keptLadder = $derived.by(() => {
    noteStanding(viewOf);
    return view.travel ? !!lastStanding().ladder : !!view.tower;
  });

  /**
   * The ladder places with benches in content: floor 15's Hall and Workshop,
   * Kystel's Anvil on floor 17. Their lists keep the Workbenches' room at
   * every ladder place (UI port U9i).
   */
  const LADDER_BENCH_SPOTS = Object.values(SPOTS)
    .filter((s) => (s.benches?.length ?? 0) > 0 && towerAt(s.id))
    .map((s) => s.id);

  /** Each ladder place's benches as the room shows them, for the kept room: laid out, not drawn. */
  const ladderRooms = $derived(LADDER_BENCH_SPOTS.map((id) => benchesAt(viewOf(atlas).features, id)).filter((list) => list.length > 0));

  // The Activities box (UI port U9e): two rows of buttons in every state. It scrolls only when its row is taller;
  // otherwise it clips nothing (floor 0's pointer draws its ring past the button). A new place starts at the top.
  let actsBox = $state<HTMLElement | null>(null);
  let actsRow = $state<HTMLElement | null>(null);
  let actsOver = $state(false);
  $effect(() => {
    const box = actsBox;
    const row = actsRow;
    if (!box || !row) return;
    const measure = () => {
      actsOver = box.scrollHeight > box.clientHeight + 1;
    };
    const watch = new ResizeObserver(measure);
    watch.observe(row);
    watch.observe(box);
    return () => watch.disconnect();
  });
  const actsPlace = $derived(`${view.spot.id}:${view.travel ? 'walk' : 'stand'}`);
  $effect(() => {
    void actsPlace;
    if (actsBox) actsBox.scrollTop = 0;
  });

  /**
   * The room the place's sections leave at a change of place (UI port U9f).
   * The place's last sections close the panel (the Ascent panel, the Sea,
   * Festival and Sky readouts; the Workbenches stand above the Ascent panel
   * since UI port U9i); when one leaves at an arrival, a frame scrolled to
   * the panel's end loses that much height, its scroll is pulled back, and
   * every box in view is drawn lower. Before a change of place
   * reaches the page the panel takes its height as its least height. The
   * room left empty at its end is given back once that cannot pull the
   * frame's scroll back: at once when the frame does not reach it, else when
   * the player scrolls up from it. Also at the two changes of a section with
   * no change of place (UI port U9g): the festival attempt's phase or its end
   * (a win ends it on the arena: its readout goes), and the harbor side
   * picked at a berth (the sign control goes).
   */
  const holdKey = $derived(`${actsPlace}|${viewOf(festival).attempt?.phase ?? ''}|${viewOf(sea).side?.id ?? ''}`);
  let panelEl = $state<HTMLElement | null>(null);
  $effect.pre(() => {
    void holdKey;
    untrack(() => {
      if (panelEl) panelEl.style.minHeight = `${panelEl.offsetHeight}px`;
    });
  });

  /** The box that scrolls the panel: its nearest ancestor that scrolls; null for the window. */
  function frameOf(el: HTMLElement): HTMLElement | null {
    for (let n = el.parentElement; n; n = n.parentElement) if (/(auto|scroll)/.test(getComputedStyle(n).overflowY)) return n;
    return null;
  }

  /** Give the held room back when the frame's scroll stays where it is without it. */
  function giveBack() {
    const panel = panelEl;
    if (!panel || !panel.style.minHeight) return;
    // The content's end: its last box laid out (a kept section is; the Sky readout at desktop width is not).
    let last = panel.lastElementChild;
    while (last && !last.getClientRects().length) last = last.previousElementSibling;
    const extra = last ? panel.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom : 0;
    const frame = frameOf(panel);
    const top = frame ? frame.scrollTop : scrollY;
    const height = frame ? frame.scrollHeight : document.documentElement.scrollHeight;
    const shown = frame ? frame.clientHeight : innerHeight;
    if (top > Math.max(0, height - extra - shown) + 0.5) return;
    panel.style.minHeight = '';
  }

  $effect(() => {
    void holdKey;
    untrack(giveBack);
  });
  $effect(() => {
    const panel = panelEl;
    if (!panel) return;
    const frame: HTMLElement | Window = frameOf(panel) ?? window;
    frame.addEventListener('scroll', giveBack, { passive: true });
    return () => frame.removeEventListener('scroll', giveBack);
  });

  /** A skill's level, 0 while it is not held (old `gs.skills[id]?.level ?? 0`). */
  function skillLevel(id: string): number {
    const walk = (nodes: readonly DeepReadonly<SkillNodeView>[]): number | null => {
      for (const n of nodes) {
        if (n.id === id) return n.state === 'unlocked' ? n.level : 0;
        const below = walk(n.children);
        if (below !== null) return below;
      }
      return null;
    };
    for (const c of viewOf(skills).categories) {
      const found = walk(c.nodes);
      if (found !== null) return found;
    }
    return 0;
  }

  /** The line under a bench's name: the discipline and the skill's level; the spellcrafting table's schools. */
  function benchLine(bench: string): string {
    if (bench === 'spelltable') return `Arcane · Divine${viewOf(psionic).unlocked ? ' · Psionic' : ''}`;
    const disc = DISCIPLINES[bench];
    return disc ? `${disc.name} · Lv ${skillLevel(disc.skill)}` : bench;
  }


  const status = $derived(
    lastReason
      ? `Not done: ${lastReason}.`
      : view.recovering
        ? 'Knocked out. Resting until recovered.'
        : view.travel
          ? `Travelling to ${view.travel.endName}: ${view.travel.secondsLeft} s, ${view.travel.legsLeft} ${view.travel.legsLeft === 1 ? 'leg' : 'legs'} left.`
          : forcedFight
            ? 'Forced fight. Travel and activities are refused until it ends.'
            : view.activity
              ? `Activity: ${view.activity.name}.`
              : 'Activity: none.',
  );

  // One bar: the leg under way, else the cycle of the activity, else the search of the spot.
  const bar = $derived(view.travel ? view.travel.progress : view.activity && view.activity.progress > 0 ? view.activity.progress : (view.explore?.progress ?? 0));
  const barLabel = $derived(
    view.travel ? 'Leg' : view.activity && view.activity.progress > 0 ? 'Cycle' : view.explore ? `Explored${view.explore.gate ? ' (stalled)' : ''}` : 'Idle',
  );

</script>

<section class="panel" aria-label="Location" bind:this={panelEl}>
  <div class="card head">
    <div class="place-row">
      <p class="place" data-testid="location-place">
        <span class="icon" aria-hidden="true">{view.spot.icon}</span>
        <strong>{view.spot.name}</strong>
        <span class="dim">{view.spot.region}, {view.spot.area}</span>
      </p>
      <!-- The spot's fight budget, as the old place banner showed it (UI port U4). -->
      <RaidTrack spot={view.spot.id} />
    </div>
    <p class="status" role="status" data-testid="location-status">{status}</p>
    <div class="bar" title={barLabel}>
      <div class="fill" style:width={`${Math.round(bar * 100)}%`}></div>
      <span class="barlabel">{barLabel}: {Math.round(bar * 100)}%</span>
    </div>
    <div class="row">
      <Button onclick={() => run(send(cancelPlan()))} disabled={!view.travel || view.travel.legsLeft < 2}>Stop at next halt</Button>
    </div>
  </div>

  <StationsRow />

  <MapCard />

  <h2>Activities</h2>
  <div class="card">
    <p class="desc">{view.spot.desc}</p>
    <!-- Two rows of buttons standing and walking, at every place: more scroll inside (UI port U9e). -->
    <div class="acts-box" class:over={actsOver} data-testid="location-activities-box" bind:this={actsBox}>
      <div class="acts" class:cells={rowActs.list.length > 0} data-testid="location-activities" bind:this={actsRow}>
        {#if rowActs.keepFirst}<span class="act-kept" aria-hidden="true"></span>{/if}
        {#each rowActs.list as a (a.id)}
          {@const pointed = tutorialTarget === `activity:${a.id}`}
          <!-- The wrapper is the button's size: the tutorial's outline and ring are drawn around it, never inside the row. -->
          <span class="act" class:tutorial-target={pointed} class:glow={pointed} data-testid="activity-{a.id}">
            <Button
              variant={view.activity?.id === a.id ? 'primary' : 'plain'}
              pressed={view.activity?.id === a.id}
              disabled={a.blocked !== null || view.recovering}
              title={a.blocked ?? a.kind}
              onclick={() => run(send(selectActivity({ activity: view.activity?.id === a.id ? null : a.id })))}
            >
              <span class="act-label">{a.icon} {a.name}</span>{#if a.detail}<span class="detail">{a.detail}</span>{/if}
            </Button>
          </span>
        {/each}
        {#if view.travel}
          {#if endKnown && end}
            <span class="dim">On arrival at {getSpot(end).name}:</span>
            {#each endActivities as a (a.id)}
              <Button
                pressed={view.travel.intent === a.id}
                onclick={() => run(send(setIntent({ activity: view.travel?.intent === a.id ? null : a.id })))}
              >
                {a.icon} {a.name}
              </Button>
            {/each}
            {#if endActivities.length === 0}<span class="dim">nothing to start there.</span>{/if}
          {:else}
            <span class="dim">On the road to an unknown place.</span>
          {/if}
        {:else if view.activities.length === 0}
          <span class="dim">No activity here.</span>
        {/if}
      </div>
    </div>
  </div>

  <!-- Shadow clones' row of the place's activities, under the Activities card (UI port U9g): one height at every place,
       drawn only while standing (the old drew the clone buttons in the standing strip), its room kept while walking. -->
  <CloneActivities />

  <!-- The benches standing here, as the old Location panel's 🛠️ Workbenches: furniture of the place, not drawn while
       walking. A walk keeps the room of the ones where the player last stood, laid out and not drawn (UI port U9e).
       Above the Ascent panel, as the old drew them (UI port U9i, the user's pick of 2026-12-02). At a ladder place
       their room is the tallest list of the ladder places with benches, laid out and not drawn where none stand, so
       the Ascent panel under them stands at one height at every ladder place. A city place keeps no room. -->
  {#if keptBenches.length || keptLadder}
    {@const away = !!view.travel}
    {@const none = keptBenches.length === 0}
    <h2 class:away class:off={none} inert={away || none}>🛠️ Workbenches</h2>
    <div class="bench-room">
      {#if keptLadder}
        {#each ladderRooms as room, i (i)}
          <div class="card benches off" aria-hidden="true" inert>
            {#each room as b (b.bench)}{@render bench(b, false)}{/each}
          </div>
        {/each}
      {/if}
      {#if !none}
        <div class="card benches" class:away inert={away} data-testid="location-benches">
          {#each keptBenches as b (b.bench)}{@render bench(b, true)}{/each}
        </div>
      {/if}
    </div>
  {/if}

  <!-- The place's ladder (UI port U9f): at every place of a floor, under the Workbenches' room (UI port U9i); the
       sections below it come and go with the place (the Sea readout on floor 11, the Festival readout). Nothing above it
       changes height at a change between ladder places; it does not get shorter while a section under it is laid out
       (UI port U9g). The old drew it at the panel's end. -->
  <AscentPanel />

  <SeaPanel />
  <FestivalPanel />
  <SkyPanel />
</section>

<!-- A bench's button. `live`: the list of the place shown; a copy that keeps the room has no test id. -->
{#snippet bench(b: BenchFeature, live: boolean)}
  <button type="button" class="bench" data-testid={live ? `bench-${b.bench}` : undefined} onclick={() => openPanelNow(BENCH_PANELS[b.bench], b.bench)}>
    <span class="bench-icon" aria-hidden="true">{b.icon}</span>
    <span class="bench-label">
      <b>{b.label}</b>
      <span class="dim">{benchLine(b.bench)}</span>
    </span>
  </button>
{/snippet}

<style>
  .panel {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    max-width: 48rem;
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

  /* The place line and, on a spot with a fight budget, its raid track at the right.
     The row reserves the track's height (combat/RaidTrack.svelte: a 12px line
     at the page's 1.4, 4px padding, a 1px border), so an arrival at a spot
     with or without a budget does not move the panel under the row. */
  .place-row {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
    min-height: calc(1.4 * 12px + 2 * 4px + 2px);
  }

  .place-row .place {
    flex: 1 1 auto;
    min-width: 0;
  }

  .dim {
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }

  /* One line each, always present: the text changes, the height does not. */
  .place,
  .status {
    height: 1.5rem;
    margin: 0;
    overflow: hidden;
    line-height: 1.5rem;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .status {
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }

  .icon {
    display: inline-block;
    width: 1.5rem;
  }

  .bar {
    position: relative;
    height: 1.25rem;
    overflow: hidden;
    border: var(--border);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
  }

  .fill {
    height: 100%;
    background: var(--color-accent);
    opacity: 0.45;
  }

  .barlabel {
    position: absolute;
    inset: 0;
    font-size: var(--text-sm);
    line-height: 1.25rem;
    text-align: center;
  }

  .row,
  .acts {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    align-items: center;
  }

  /* The Activities box keeps two rows of buttons in every state: standing at a place with one activity or eight,
     walking with "On arrival at" and the end's activities, on the road to an unknown place (UI port U9e). A button
     is its padding, one line and its border, and at least --tap (Button.svelte): in Iron Threshold 38 px against a
     --tap of 32 (UI port U8). A row taller than two (the Mountain Base, a place with crafts) scrolls inside the box,
     as the description above it. The box reaches past the card's content by a ring's reach on every side, with as
     much padding, so the buttons keep their place and a focus ring is not cut when it scrolls. */
  .acts-box {
    --act-h: max(var(--tap), calc(2 * var(--space-2) + 1.4em + 2px));
    display: flex;
    align-items: flex-start;
    box-sizing: content-box;
    height: calc(2 * var(--act-h) + var(--space-2));
    margin: calc(-1 * var(--ring-reach));
    padding: var(--ring-reach);
  }

  /* The row fills the box, its lines from the top: its own box changes only where it is taller and scrolls. Its width
     is the box's less a thin scrollbar's room (below). */
  .acts-box > .acts {
    flex: 1 1 0;
    min-width: 0;
    min-height: 100%;
    align-content: flex-start;
  }

  /* The row's first line is a button tall in every state (UI port U9g): a dim line alone ("No activity here.", "On
     the road to an unknown place.") stands centred where it stands beside buttons ("On arrival at" with the end's
     activities). Before, a walk from a place with no activity to one with some moved the line down by half a button.
     The strut takes no width: the gap after it is taken back. */
  .acts-box > .acts::before {
    content: '';
    height: var(--act-h);
    margin-inline-end: calc(-1 * var(--space-2));
  }

  /* Standing at a place with activities: three cells of one width a line (UI port U11). A button fills its cell and
     cuts a longer label with an ellipsis; a button's place depends on its index only. The strut is not needed: the
     first line holds buttons. */
  .acts-box > .acts.cells {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    align-content: start;
  }

  .acts-box > .acts.cells::before {
    content: none;
  }

  .acts-box.over {
    overflow-y: auto;
    /* Room for a focused button's ring when it is scrolled into view, and a pixel more: the scroll stops at a whole
       pixel, and in Iron Threshold a button is not a whole number of pixels tall (0.6 px of the ring was cut; UI
       port U9g). */
    scroll-padding-block: calc(var(--ring-reach) + 1px);
    scrollbar-width: thin;
  }

  /* A thin scrollbar's room at the box's end in every state (UI port U11). While the box does not scroll, an empty box
     that always has a thin scrollbar keeps the room, laid out and not drawn; while it scrolls, its own scrollbar takes
     it. The row keeps one width: before, where the browser draws scrollbars, the three cells narrowed by 3.3 px each
     at a place whose row scrolls and widened back at the next. Where scrollbars are drawn over the content, both are
     0 px wide. The box itself scrolls only while its row is taller: floor 0's pointer draws its ring past the button. */
  .acts-box::after {
    content: '';
    flex: none;
    align-self: stretch;
    overflow-y: scroll;
    scrollbar-width: thin;
    visibility: hidden;
  }

  .acts-box.over::after {
    content: none;
  }

  /* A box that scrolls is a tab stop when it holds no control (Chromium): its
     focus ring sits inside it (docs/UI.md, U9b). */
  .acts-box.over:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-inset);
  }

  /* A section the old drew only while standing, kept in its place while walking: laid out, not drawn, inert. */
  .away {
    visibility: hidden;
  }

  /* The Workbenches' room kept at a ladder place where none stand, and a ladder place's list that keeps it: laid out,
     not drawn (UI port U9i). */
  .off {
    visibility: hidden;
  }

  /* One cell for the list of the place shown and the ladder places' lists: the tallest sets its height (UI port U9i). */
  .bench-room {
    display: grid;
  }

  .bench-room > .benches {
    grid-area: 1 / 1;
  }

  .act {
    display: inline-flex;
    border-radius: var(--radius);
  }

  /* In a cell the button takes the cell's width (a track with no least width: the button may be narrower than its
     label, which is cut). */
  .cells > .act {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    min-width: 0;
  }

  .act-label {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* Floor 0's pointer (old `.tutorial-glow`): a steady accent outline and a
     ring that widens off it, visible in every frame. Outline and shadow take
     no room, so the row does not move. */
  .glow {
    outline: 2px solid var(--color-accent);
    outline-offset: 2px;
    animation: glow 1.4s ease-out infinite;
  }

  @keyframes glow {
    0% {
      box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-accent) 70%, transparent);
    }
    100% {
      box-shadow: 0 0 0 12px transparent;
    }
  }

  /* Four lines, whatever the text: a longer description scrolls inside. */
  .detail {
    display: block;
    overflow: hidden;
    color: var(--color-text-dim);
    font-size: var(--text-sm);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* One column width for every bench, so a longer name or a level gaining a digit moves no other button. */
  .benches {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr));
    gap: var(--space-2);
  }

  /* A bench reads as a piece of furniture in the room, not a menu item (old `.bench-open`). */
  .bench {
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
    min-height: var(--tap);
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    font-family: var(--font-ui);
    text-align: left;
    cursor: pointer;
  }

  .bench:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  /* One slot for every bench: the bench icons are emoji of different advance widths. */
  .bench-icon {
    flex: none;
    width: 1.4em;
    font-size: 1.25rem;
    text-align: center;
  }

  .bench-label {
    display: flex;
    flex-direction: column;
    min-width: 0;
    line-height: 1.25;
  }

  .bench-label b,
  .bench-label .dim {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .desc {
    height: 5rem;
    margin: 0 0 var(--space-2);
    overflow-y: auto;
    color: var(--color-text-dim);
    font-size: var(--text-sm);
    line-height: 1.25rem;
  }

  /* A box that scrolls is a tab stop when it holds no control (Chromium): its
     focus ring sits inside it (docs/UI.md, U9b). */
  .desc:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-inset);
  }
</style>
