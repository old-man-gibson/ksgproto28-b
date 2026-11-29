<script lang="ts">
  import type { Snippet } from 'svelte';

  /**
   * A stand-in for `src/ui/components/Tip.svelte` in server renders: the
   * target and its card, both drawn, so a test can read what a card says.
   * Mock the Tip with it (`vi.mock(<Tip path>, ...)`).
   */
  let { children, tip }: { children: Snippet; tip: Snippet; block?: boolean; touchOnly?: boolean; ontoggle?: (open: boolean) => void } = $props();
</script>

<span class="target">{@render children()}</span><span class="card" role="tooltip">{@render tip()}</span>
