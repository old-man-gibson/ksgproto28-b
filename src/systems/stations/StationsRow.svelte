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
   * The sizers of the time's slot, at the end of the station's button, so
   * the time keeps its place in the button wherever the player stands (UI
   * ports U9e, U9f).
   */
  export const TIME_MARKS = ' ⚔️ ⤵';
  export const TIME_WIDEST: readonly string[] = [`8.8 s${TIME_MARKS}`, `8m 88s${TIME_MARKS}`];
</script>

<script lang="ts">
  import type { DeepReadonly } from '../../kernel';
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
  import { IdSlots, type Slot } from '../../ui/slots';
  import stations, { nightAt, returnLineText, stationRow, unlockedFloors, type StationView } from './index';

  /**
   * The Stations row (old docs/NAVIGATION.md section 3.6): the places the
   * character has worked at, the newest one "Back". One click on a station
   * walks (or rides) there and starts the work on arrival (GoButton, so its
   * disabled rules apply). With a knockout return in flight the row shows
   * that return as one line and the button that ends it, has no "Back", and
   * does not offer the return's target. Port of the old
   * `ui/StationsRow.svelte`.
   *
   * Two lines of fixed height in every state (UI port U9f), so nothing below
   * them moves. The first holds the return, else the caption; the second the
   * stations, so a return that starts or ends moves no station (the old row
   * put the return before the stations, and they moved by its width). Each
   * station has a slot of one width, half the line, its label cut at the
   * slot's end; it keeps its slot while it is listed, and one that leaves
   * the list leaves its slot empty until a new station takes it
   * (`src/ui/slots.ts`): the old order was newest first, and every change of
   * place moved the stations. While walking the slots keep their room, laid
   * out and not drawn, and a note says why. A line too long for the panel
   * scrolls sideways inside itself; the scrollbar's room is reserved under the
   * buttons, with a focus ring's reach between them (UI port U9g).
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

  /**
   * The stations' slots (`src/ui/slots.ts`). Walking, the list is empty and
   * the slots drawn last keep their room, not drawn. The page's memory: it
   * starts empty with the panel.
   */
  const memory = new IdSlots<DeepReadonly<StationView>>((s) => s.spot);
  let lastSlots: Slot<DeepReadonly<StationView>>[] = [];
  const slots = $derived.by(() => {
    if (!view.walking) lastSlots = memory.place(list);
    return lastSlots;
  });
  /** The newest station, "Back": the list's first. With a return in flight the row has no "Back", the return owns it. */
  const newest = $derived(returnLine ? null : (list[0]?.spot ?? null));
  const note = $derived(
    view.walking ? 'Stations open on arrival.' : list.length === 0 && !returnLine ? 'No stations. A place where you start work is listed here once you leave it.' : null,
  );

  // Keyboard focus shows the whole control and its ring (docs/UI.md, U9b):
  // the browser leaves a control that already shows in part where it is, cut
  // by the row. A pointer's focus moves nothing (the control under it stays).
  function reveal(e: FocusEvent) {
    const el = e.target as HTMLElement;
    if (el.matches(':focus-visible')) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
</script>

<div class="row" role="group" aria-label="Stations" aria-hidden={during ? 'true' : undefined} data-testid="stations-row">
  <!-- The first line: the return in flight, else the caption. -->
  <div class="head">
    {#if !during}
      {#if returnLine}
        <span class="cap">Return</span>
        <span class="line" data-testid="stations-return">{returnLine}</span>
        <button type="button" class="stay" onclick={stay}>
          <span class="stay-label">
            {#each STAY_WIDEST as sizer (sizer)}<span class="stay-sizer" aria-hidden="true">{sizer}</span>{/each}
            <span class="stay-name" data-testid="stations-stay">{view.stayLabel}</span>
          </span>
        </button>
      {:else}
        <span class="cap">Stations</span>
      {/if}
    {/if}
  </div>
  <!-- The second line: the stations in their slots; walking, their room, not drawn, under the note. -->
  <div class="body">
    <div class="scroll" onfocusin={reveal}>
      {#if !during}
        {@const away = view.walking}
        {#each slots as slot (slot.key)}
          {#if slot.item}
            {@const st = slot.item}
            {@const at = chart.spots[st.spot]}
            {@const back = st.spot === newest}
            <span class="item" class:away inert={away} data-testid="station-{st.spot}">
              <GoButton spot={st.spot} activity={st.activity} mark={back} fill onrefuse={(reason) => (refused = reason)}>
                <span class="what" title="{st.what} · {st.place}">{#if back}<span class="tag">Back</span>{/if}{st.what} · {st.place}</span>
                <span class="time"
                  ><Figure
                    text={`${at?.route ? legTime(at.route.ticks) : ''}${at?.noExit ? ' ⚔️' : ''}${at?.route?.oneWay ? ' ⤵' : ''}`}
                    widest={TIME_WIDEST}
                    testid="station-time-{st.spot}"
                  /></span
                >
              </GoButton>
            </span>
          {:else}
            <span class="item" aria-hidden="true"></span>
          {/if}
        {/each}
        {#if refused}<span class="note">Not done: {refused}.</span>{/if}
      {/if}
    </div>
    {#if !during && note}<span class="note over">{note}</span>{/if}
  </div>
</div>

<style>
  .row {
    min-width: 0;
  }

  /* The first line, of fixed height: the return in flight, else the caption. */
  .head {
    display: flex;
    align-items: flex-start;
    gap: var(--space-2);
    height: 1.625rem;
    min-width: 0;
  }

  /* The second line holds the note over the slots' room. */
  .body {
    position: relative;
  }

  /* One line in every state. The buttons sit at the top and the room under
     them holds the scrollbar, whether it shows or not: a button (1.625rem),
     then a focus ring's reach and a thin scrollbar (10 px in Edge on
     Windows), so a drawn scrollbar cuts no ring (UI port U9g). */
  .scroll {
    display: flex;
    flex-wrap: nowrap;
    align-items: flex-start;
    gap: var(--space-2);
    height: calc(1.625rem + var(--ring-reach) + 10px);
    padding-top: var(--space-1);
    overflow-x: auto;
    /* Room for a focused control's ring when it is scrolled into view. */
    scroll-padding-inline: var(--ring-reach);
    /* The first control's ring at the row's start (the box reaches past the
       row by as much, so the buttons keep their place; UI port U9g) and the
       last control's at its end. */
    margin-inline-start: calc(-1 * var(--ring-reach));
    padding-inline: var(--ring-reach);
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

  /* Walking: over the slots' room, at the line's start. */
  .note.over {
    position: absolute;
    top: var(--space-1);
    left: 0;
  }

  /* A station's slot, filled or empty: half the line, so two show and the rest scroll (UI port U9f). */
  .item {
    flex: none;
    width: calc((100% - var(--space-2)) / 2);
  }

  /* Walking: the slots keep their room, not drawn (inert). */
  .away {
    visibility: hidden;
  }

  /* What the station names, cut at the slot's end; the whole label is its title. */
  .what {
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
    text-align: start;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* The newest station's caption, inside its button. */
  .tag {
    margin-right: var(--space-1);
    font-size: 0.6875rem;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--color-text-dim);
  }

  /* The time in a slot as wide as TIME_WIDEST, at the button's end, in tabular figures: the route from where the
     player stands changes it at every place (UI ports U9e, U9f). */
  .time {
    flex: none;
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
