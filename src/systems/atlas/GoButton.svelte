<script lang="ts">
  import type { Snippet } from 'svelte';
  import { send, viewOf } from '../../ui/game.svelte';
  import { ticksToTime } from '../clock';
  import combat from '../combat';
  import world, { goAndDoCommand, SPOTS, travelTo } from '../world';

  /**
   * A go link outside the map (the Quests panel): walk to `spot`, and with
   * `activity` start it on arrival. The same commands the map's card sends.
   * Disabled while walking, knocked out, in a fight with no way out, or with
   * no open route. The label carries the route time and the warning; nothing
   * opens on hover. Port of the old `ui/lib/GoButton.svelte`.
   */
  interface Props {
    spot: string;
    activity?: string;
    /** In place of the label (the Stations row): what the button names. The description stays. */
    children?: Snippet;
    /** The accent border of the newest station; a disabled button does not keep it. */
    mark?: boolean;
    /** Fill the box it stands in, the children laid out in a line (the Stations row's slots of one width, UI port U9f). */
    fill?: boolean;
    /**
     * Told the reason of a refused press (null when a press goes through), in
     * place of the note beside the button: the Stations row prints it where it
     * moves no station (UI port U9f).
     */
    onrefuse?: (reason: string | null) => void;
  }

  let { spot, activity, children, mark = false, fill = false, onrefuse }: Props = $props();

  const view = $derived(viewOf(world));
  const forced = $derived(viewOf(combat).forced);
  const at = $derived(view.chart.spots[spot] ?? null);
  const here = $derived(spot === view.spot.id && !view.chart.journey);
  const route = $derived(here ? null : (at?.route ?? null));
  const stuck = $derived(!!view.chart.journey || view.recovering || forced);
  const running = $derived(here && !!activity && view.activity?.id === activity);
  const name = $derived(at?.known ? SPOTS[spot].name : 'an unknown place');

  const label = $derived(
    here
      ? activity
        ? '▶ Start'
        : '📍 Here'
      : `${activity ? '🥾 Go & start' : '🥾 Go'}${route ? ` · ${ticksToTime(route.ticks)}` : ''}${at?.noExit ? ' ⚔️' : ''}${route?.oneWay ? ' ⤵' : ''}`,
  );
  const description = $derived(
    here
      ? `You are at ${name}`
      : !route
        ? `No open route to ${name}`
        : `${name}, ${ticksToTime(route.ticks)}${at?.noExit ? ', no retreat on arrival' : ''}${route.oneWay ? ', one-way road' : ''}`,
  );

  let refused = $state<string | null>(null);

  function go() {
    const result = send(activity ? goAndDoCommand({ spot, activity }) : travelTo({ to: spot }));
    const reason = result.ok ? null : (result.reason ?? 'refused');
    if (onrefuse) onrefuse(reason);
    else refused = reason;
  }
</script>

<span class="go-link" class:fill>
  <button
    type="button"
    class="go"
    class:mark
    class:fill
    aria-label={description}
    aria-pressed={running}
    disabled={running || (here && !activity) || (!here && (stuck || !route))}
    data-testid={`go-${spot}`}
    onclick={go}
  >
    {#if children}{@render children()}{:else}{label}{/if}
  </button>
  {#if refused}<span class="refused">Not done: {refused}.</span>{/if}
</span>

<style>
  .go-link {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
  }

  .go {
    flex: none;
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

  .go.mark:not(:disabled) {
    border-color: var(--color-accent);
  }

  /* Filling its box: the link takes the box's width and the button the link's, its children in a line. */
  .go-link.fill {
    display: flex;
    width: 100%;
  }

  .go.fill {
    display: flex;
    flex: 1 1 auto;
    align-items: center;
    min-width: 0;
  }

  .go:disabled {
    border-style: dashed;
    border-color: var(--text-off);
    background: transparent;
    color: var(--text-off);
    cursor: not-allowed;
    filter: grayscale(1);
    opacity: 1;
  }

  .refused {
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }

  /* The focus ring (the old shared cue; docs/UI.md, U9b). */
  .go:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }
</style>
