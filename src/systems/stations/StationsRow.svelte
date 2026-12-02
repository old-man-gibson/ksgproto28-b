<script module lang="ts">
  import { SPOTS } from '../world';

  /**
   * Every label the return's button can show (`stayLabel`): "Stay here"
   * standing, "Stop at <place>" walking, for every place in content and one
   * not discovered. They are the hidden sizers of the label's one grid cell
   * (the old build's hidden sizer, as `Figure.svelte` and the hunt button),
   * so the button keeps one width while a walk names each leg's end and when
   * it stops, and what follows it in the row keeps its place (UI port U9d).
   */
  export const STAY_WIDEST: readonly string[] = [
    ...new Set(['Stay here', 'Stop at Unknown place', ...Object.values(SPOTS).map((spot) => `Stop at ${spot.name}`)]),
  ];

  /**
   * A station's time at its widest, digits as 8s, with both marks: every
   * route under 10 minutes (`legTime`: "8.6 s" below ten seconds, "18 s",
   * "1m 40s"), then " ⚔️" (no retreat on arrival) and " ⤵" (a one-way road).
   * The route runs from where the player stands, so the time and the marks
   * change at every place; the longest route in content is under two minutes.
   * The sizers of the time's slot, so a station's button keeps one width
   * wherever the player stands and the stations after it keep their place
   * (UI port U9e).
   */
  export const TIME_MARKS = ' ⚔️ ⤵';
  export const TIME_WIDEST: readonly string[] = [`8.8 s${TIME_MARKS}`, `8m 88s${TIME_MARKS}`];
</script>

<script lang="ts">
  import Figure from '../../ui/components/Figure.svelte';
  import { send, viewOf } from '../../ui/game.svelte';
  import tutorial from '../tutorial';
  import GoButton from '../atlas/GoButton.svelte';
  import { legTime } from '../atlas/route';
  import clock from '../clock';
  import { stayHere } from '../knockout';
  import weather from '../weather';
  import world from '../world';
  import ladder from '../ladder';
  import stations, { nightAt, returnLineText, stationRow, unlockedFloors } from './index';

  /**
   * The Stations row (old docs/NAVIGATION.md section 3.6): the places the
   * character has worked at, newest first. One click on a station walks (or
   * rides) there and starts the work on arrival (GoButton, so its disabled
   * rules apply). With a knockout return in flight the row starts with that
   * return as one line and the button that ends it, and does not offer the
   * return's target. Port of the old `ui/StationsRow.svelte`.
   *
   * One line of one fixed height in every state, so nothing below it moves
   * when a station appears, a return starts or a walk begins. A row too long
   * for the panel scrolls sideways inside itself; the scrollbar's room is
   * reserved under the buttons.
   *
   * Floor 0's tutorial hides what the row holds, as it hides the map's region
   * tabs and fold (old `StationsRow.svelte`, `tutorialScreen`): the screen
   * shows only what the step points at. The row keeps its place, so the map
   * under it does not move at the end of the tutorial (the old row was not
   * drawn and the map moved down at the Foot).
   */
  const during = $derived(viewOf(tutorial).step !== null);
  const view = $derived(viewOf(stations));
  const chart = $derived(viewOf(world).chart);
  // The reader's half of the rule (stationRow): the chart's routes, the
  // ladder's unlocked floors, the night flag and the skies. The night flag is a boolean, so the clock's ticks do
  // not run the list again.
  const night = $derived(nightAt(viewOf(clock).totalTicks));
  const unlocked = $derived(unlockedFloors(viewOf(ladder)));
  const list = $derived(stationRow(view, { chart, unlocked, night, skies: viewOf(weather).skies }));
  const returnLine = $derived(view.returning ? returnLineText(view.returning, viewOf(clock).totalTicks) : null);
  let refused = $state<string | null>(null);

  function stay() {
    const result = send(stayHere());
    refused = result.ok ? null : (result.reason ?? 'refused');
  }

  // What the row shows: a return, a walk, stations or nothing. When that
  // changes the row starts from its left end again.
  let scroller = $state<HTMLElement | null>(null);
  const mode = $derived(`${returnLine ? 'return' : ''}:${view.walking ? 'walk' : list.length ? 'list' : 'none'}`);
  $effect(() => {
    void mode;
    if (scroller) scroller.scrollLeft = 0;
  });

  // Keyboard focus shows the whole control and its ring (docs/UI.md, U9b):
  // the browser leaves a control that already shows in part where it is, cut
  // by the row. A pointer's focus moves nothing (the control under it stays).
  function reveal(e: FocusEvent) {
    const el = e.target as HTMLElement;
    if (el.matches(':focus-visible')) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
</script>

<div class="row" role="group" aria-label="Stations" aria-hidden={during ? 'true' : undefined} data-testid="stations-row">
  <div class="scroll" bind:this={scroller} onfocusin={reveal}>
    {#if !during}
    {#if returnLine}
      <div class="return">
        <span class="cap">Return</span>
        <span class="line" data-testid="stations-return">{returnLine}</span>
        <button type="button" class="stay" onclick={stay}>
          <span class="stay-label">
            {#each STAY_WIDEST as sizer (sizer)}<span class="stay-sizer" aria-hidden="true">{sizer}</span>{/each}
            <span class="stay-name" data-testid="stations-stay">{view.stayLabel}</span>
          </span>
        </button>
      </div>
    {/if}
    {#if view.walking}
      <span class="note">Stations open on arrival.</span>
    {:else if list.length}
      {#each list as st, i (st.spot)}
        <!-- The newest is "Back"; with a return in flight the row has no "Back", the return owns it. -->
        {#if i === 0 && !returnLine}
          <span class="cap">Back</span>
        {:else if i === (returnLine ? 0 : 1)}
          <span class="cap">Stations</span>
        {/if}
        {@const at = chart.spots[st.spot]}
        <span class="item" data-testid="station-{st.spot}">
          <GoButton spot={st.spot} activity={st.activity} mark={i === 0 && !returnLine}>
            <span class="what">{st.what} · {st.place}</span>
            <span class="time"
              ><Figure
                text={`${at?.route ? legTime(at.route.ticks) : ''}${at?.noExit ? ' ⚔️' : ''}${at?.route?.oneWay ? ' ⤵' : ''}`}
                widest={TIME_WIDEST}
                testid="station-time-{st.spot}"
              /></span
            >
          </GoButton>
        </span>
      {/each}
    {:else if !returnLine}
      <span class="note">No stations. A place where you start work is listed here once you leave it.</span>
    {/if}
    {#if refused}<span class="note">Not done: {refused}.</span>{/if}
    {/if}
  </div>
</div>

<style>
  .row {
    min-width: 0;
  }

  /* One line in every state. The buttons sit at the top and the room under
     them holds the scrollbar, whether it shows or not. */
  .scroll {
    display: flex;
    flex-wrap: nowrap;
    align-items: flex-start;
    gap: var(--space-2);
    height: 2.375rem;
    padding-top: var(--space-1);
    overflow-x: auto;
    /* Room for a focused control's ring when it is scrolled into view. */
    scroll-padding-inline: var(--ring-reach);
    /* The last control's ring at the row's end. */
    padding-inline-end: var(--ring-reach);
    overflow-y: hidden;
    scrollbar-width: thin;
  }

  .cap {
    flex: none;
    font-size: 0.6875rem;
    line-height: 1.625rem;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--color-text-dim);
  }

  /* The return: its caption, its line and its button as one cell, never shrunk for the stations after it. */
  .return {
    flex: none;
    max-width: 100%;
    display: flex;
    align-items: flex-start;
    gap: var(--space-2);
  }

  /* 34 em wide, so the wins and the minutes counting down never move what follows. */
  .line {
    flex: 0 1 auto;
    width: 34em;
    min-width: 10em;
    overflow: hidden;
    color: var(--color-accent);
    font-size: var(--text-sm);
    line-height: 1.625rem;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .stay {
    flex: none;
    box-sizing: border-box;
    height: 1.625rem;
    padding: 0 var(--space-2);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    font-size: var(--text-sm);
    cursor: pointer;
  }

  /* The label in a slot as wide as the widest it can show (the hidden sizers): one width standing and walking, at
     every leg (UI port U9d). The label is centred in the slot, as a button's label is. */
  .stay-label {
    display: inline-grid;
  }

  .stay-sizer,
  .stay-name {
    grid-area: 1 / 1;
    text-align: center;
    white-space: nowrap;
  }

  .stay-sizer {
    visibility: hidden;
  }

  .note {
    flex: none;
    color: var(--color-text-dim);
    font-size: var(--text-sm);
    line-height: 1.625rem;
    white-space: nowrap;
  }

  .item {
    flex: none;
  }

  .what {
    white-space: nowrap;
  }

  /* The time in a slot as wide as TIME_WIDEST, at the slot's end, in tabular figures: the route from where the
     player stands changes it at every place, and the button keeps its width (UI port U9e). */
  .time {
    margin-left: var(--space-2);
    color: var(--color-text-dim);
    font-variant-numeric: tabular-nums;
  }

  /* The focus ring (the old shared cue; docs/UI.md, U9b). */
  .stay:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  /* A box that scrolls is a tab stop when it holds no control (Chromium): its
     focus ring sits inside it (docs/UI.md, U9b). */
  .scroll:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-inset);
  }
</style>
