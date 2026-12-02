<script lang="ts">
  import { send, viewOf } from '../../ui/game.svelte';
  import world from '../world';
  import sea from './index';
  import SeaReadout from './SeaReadout.svelte';

  // Mounted in the Location panel (docs/KERNEL.md decision 29), where the
  // old build showed the harbor readout. Each control sends the command its
  // action carries. Walking, the readout keeps its room, not drawn (the old
  // drew it in the standing branch; UI port U9g).
  const view = $derived(viewOf(sea));
  const away = $derived(!!viewOf(world).travel);
</script>

<SeaReadout {view} {away} onAction={(a) => send(a.command)} />
