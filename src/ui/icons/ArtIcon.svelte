<script lang="ts">
  import { iconUrl } from './iconArt';

  /**
   * One icon of a def (an item, a material, a skill): its pixel art when the
   * file is on disk (`iconArt.ts`), its emoji otherwise. Port of the old
   * `src/ui/lib/icons/Icon.svelte`; named apart from the shell's stroke icon
   * (`src/ui/components/Icon.svelte`).
   *
   * A fixed square box either way (width, height and line height are all
   * `size`), so a row never shifts when the art is missing. The art is drawn
   * on a 32 px grid: 16 and 32 are the clean sizes. `alt` is empty because
   * the name is printed beside the icon.
   */
  let { of, size = 16 }: { of: { icon: string; art?: string | null }; size?: 16 | 32 } = $props();

  const url = $derived(iconUrl(of));
</script>

{#if url}
  <img class="art" src={url} alt="" width={size} height={size} />
{:else}
  <span class="glyph" style:width="{size}px" style:height="{size}px" style:line-height="{size}px" style:font-size="{Math.round(size * 0.85)}px"
    >{of.icon}</span
  >
{/if}

<style>
  .art {
    display: inline-block;
    flex: none;
    image-rendering: pixelated;
    vertical-align: middle;
  }

  .glyph {
    display: inline-block;
    flex: none;
    overflow: hidden;
    text-align: center;
    vertical-align: middle;
  }
</style>
