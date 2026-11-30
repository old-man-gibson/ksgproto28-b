<script lang="ts">
  import { send, viewOf } from '../../ui/game.svelte';
  import { LAYER, pushOverlay } from '../../ui/overlays';
  import DareReadout from './DareReadout.svelte';
  import training from './index';

  // The keeper's dare over any panel, while a dare waits for its answer.
  const view = $derived(viewOf(training));

  // A window that holds play (old `DareModal`, `LAYER.hold` with no close):
  // while it is up, Escape closes nothing under it.
  const daring = $derived(!!view.dare);
  $effect(() => {
    if (daring) return pushOverlay(LAYER.hold, null);
  });
</script>

<DareReadout {view} onAction={(a) => send(a.command)} />
