<script lang="ts">
  import { onMount } from 'svelte';
  import log from '../systems/log';
  import Box from './components/Box.svelte';
  import { viewOf } from './game.svelte';
  import LogList from './LogList.svelte';
  import { logPlace, setLogFolded } from './logPlace.svelte';
  import { LAYER, pushOverlay } from './overlays';

  /**
   * The folded log's full view: a panel over the right side of the open
   * panel. Not a modal: the game keeps running and the rest of the page
   * stays usable. Escape, the Log button (LogTicker.svelte), Close or a
   * click outside closes it. Dock puts the log back in its column; it is
   * not offered on a window too narrow for the column. Port of the old
   * `LogDrawer.svelte` (desktop form).
   */
  const entries = $derived(viewOf(log).log);
  let drawer: HTMLElement | undefined = $state();

  const close = () => (logPlace.drawer = false);

  // Escape closes the topmost overlay (`overlays.ts`): this drawer only when no
  // card or window is open over it, and before a pick in the panel under it.
  onMount(() => pushOverlay(LAYER.drawer, close));

  function onPointerDown(event: PointerEvent): void {
    const target = event.target as Element | null;
    if (!target || drawer?.contains(target) || target.closest('[data-log-toggle]')) return;
    close();
  }
</script>

<svelte:window onpointerdown={onPointerDown} />

<div class="drawer" bind:this={drawer} role="region" aria-label="Full log">
  <Box title="Log" scroll data-testid="log-drawer">
    {#snippet bar()}
      <span class="actions">
        <button type="button" class="action dock" title="Put the log back in its column" onclick={() => setLogFolded(false)}>Dock</button>
        <button type="button" class="action" title="Close the full log" onclick={close}>Close</button>
      </span>
    {/snippet}
    <LogList {entries} />
  </Box>
</div>

<style>
  .drawer {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    z-index: 5;
    display: grid;
    width: min(22.5rem, 100%);
    box-shadow: var(--shadow);
  }

  .actions {
    display: flex;
    gap: var(--space-1);
    margin-left: auto;
  }

  .action {
    height: 1.25rem;
    padding: 0 var(--space-2);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: transparent;
    color: var(--color-text-dim);
    font-family: var(--font-ui);
    font-size: 0.75rem;
    cursor: pointer;
  }

  .action:hover {
    color: var(--color-text);
  }

  .action:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  /* No column to dock into below 1280px (App.svelte drops it there). */
  @media (max-width: 1279px) {
    .dock {
      display: none;
    }
  }
</style>
