<script module lang="ts">
  import type { DeepReadonly } from '../../kernel';
  import type { FeatureView } from '../atlas';

  /**
   * The benches the panel drew when the player last stood somewhere. The old
   * drew the place's sections only while standing; a walk keeps their room,
   * not drawn, so the panel keeps its height and what follows keeps its place
   * from the first leg to the arrival (UI port U9e). Page memory, not game
   * state, kept while the panel is on screen: a panel opened, or a page
   * loaded, during a walk keeps no room.
   */
  let standingBenches: readonly (DeepReadonly<FeatureView> & { bench: string })[] = [];
</script>

<script lang="ts">
  import { onMount } from 'svelte';
  import Button from '../../ui/components/Button.svelte';
  import { send, viewOf } from '../../ui/game.svelte';
  import { openPanelNow } from '../../ui/panelRequest.svelte';
  import { targetNow } from '../../ui/tutorialScreen';
  import atlas, { BENCH_PANELS } from '../atlas';
  import { DISCIPLINES } from '../benches';
  import combat from '../combat';
  import psionic from '../psionic';
  import skills, { type SkillNodeView } from '../skills';
  import RaidTrack from '../combat/RaidTrack.svelte';
  import CloneActivities from '../facet/CloneActivities.svelte';
  import FestivalPanel from '../festival/FestivalPanel.svelte';
  import SeaPanel from '../sea/SeaPanel.svelte';
  import SkyPanel from '../weather/SkyPanel.svelte';
  import AscentPanel from '../atlas/AscentPanel.svelte';
  import MapCard from '../atlas/MapCard.svelte';
  import StationsRow from '../stations/StationsRow.svelte';
  import world, { cancelPlan, getSpot, selectActivity, setIntent, spotActivities } from './index';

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

  function run(result: { ok: boolean; reason?: string }) {
    lastReason = result.ok ? null : (result.reason ?? 'refused');
  }

  /**
   * The benches at the spot the room shows (old `visibleBenches`: a bench
   * behind a shut shutter stays out), each with a panel that works it. A
   * button opens that panel at the bench (UI port U7c).
   */
  const benchesHere = $derived(
    (viewOf(atlas).features[view.spot.id] ?? []).filter(
      (f): f is typeof f & { bench: string } => f.kind === 'bench' && !!f.bench && !!BENCH_PANELS[f.bench],
    ),
  );

  /** Standing: the benches here. Walking: the ones drawn where the walk began, whose room the section keeps, not drawn. */
  const keptBenches = $derived.by(() => {
    if (!view.travel) standingBenches = benchesHere;
    return standingBenches;
  });
  // Off screen the panel draws nothing to keep: the memory ends with it.
  onMount(() => () => {
    standingBenches = [];
  });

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

<section class="panel" aria-label="Location">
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
      <div class="acts" data-testid="location-activities" bind:this={actsRow}>
        {#each view.activities as a (a.id)}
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
              {a.icon} {a.name}{#if a.detail}<span class="detail">{a.detail}</span>{/if}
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

  <!-- The benches standing here, as the old Location panel's 🛠️ Workbenches: furniture of the place, not drawn while
       walking. A walk keeps the room of the ones drawn where it began, laid out and not drawn (UI port U9e). -->
  {#if keptBenches.length}
    {@const away = !!view.travel}
    <h2 class:away inert={away}>🛠️ Workbenches</h2>
    <div class="card benches" class:away inert={away} data-testid="location-benches">
      {#each keptBenches as b (b.bench)}
        <button type="button" class="bench" data-testid="bench-{b.bench}" onclick={() => openPanelNow(BENCH_PANELS[b.bench], b.bench)}>
          <span class="bench-icon" aria-hidden="true">{b.icon}</span>
          <span class="bench-label">
            <b>{b.label}</b>
            <span class="dim">{benchLine(b.bench)}</span>
          </span>
        </button>
      {/each}
    </div>
  {/if}

  <CloneActivities />
  <SeaPanel />
  <FestivalPanel />
  <SkyPanel />

  <AscentPanel />
</section>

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
    box-sizing: content-box;
    height: calc(2 * var(--act-h) + var(--space-2));
    margin: calc(-1 * var(--ring-reach));
    padding: var(--ring-reach);
  }

  /* The row fills the box, its lines from the top: its own box changes only where it is taller and scrolls. */
  .acts-box > .acts {
    min-height: 100%;
    align-content: flex-start;
  }

  .acts-box.over {
    overflow-y: auto;
    /* Room for a focused button's ring when it is scrolled into view. */
    scroll-padding-block: var(--ring-reach);
    scrollbar-width: thin;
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

  .act {
    display: inline-flex;
    border-radius: var(--radius);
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
    color: var(--color-text-dim);
    font-size: var(--text-sm);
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
