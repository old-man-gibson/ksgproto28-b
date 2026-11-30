<script lang="ts">
  import { viewOf } from '../../ui/game.svelte';
  import tutorial from '../tutorial';
  import weather from './index';
  import SkyReadout from './SkyReadout.svelte';

  // Mounted in the Location panel (docs/KERNEL.md decision 29). The old build
  // showed the forecast in the header weather chip's card, and floor 0 hid
  // that chip until the Foot (`{#if weather && !screen}`): the readout waits
  // with it while a tutorial step shows (UI port U8). It is drawn at phone
  // width only, where the header has no chip (`SkyReadout.svelte`, UI port
  // U8b). No control.
  const view = $derived(viewOf(weather));
  const during = $derived(viewOf(tutorial).step !== null);
</script>

<SkyReadout forecast={during ? null : view.forecast} />
