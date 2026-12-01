<script lang="ts">
  /**
   * A figure in a slot as wide as the widest text it can show, in the theme's
   * own face: the old build's hidden sizer in a shared grid cell (its header
   * dark slot, its dock gold). The sizers are laid out and not drawn; the
   * figure fills the cell and aligns its text to the end, so its box keeps its
   * place and width when the number gains or loses a digit (docs/UI.md, U9b).
   * A sizer is a constant: the slot never depends on per-tick or per-fight
   * state.
   */
  interface Props {
    /** The text shown. */
    text: string;
    /** The widest texts the figure can show (one or more; the widest sets the slot). */
    widest: readonly string[];
    testid?: string;
  }

  let { text, widest, testid }: Props = $props();
</script>

<span class="slot">
  {#each widest as sizer (sizer)}<span class="sizer" aria-hidden="true">{sizer}</span>{/each}
  <span class="figure" data-testid={testid}>{text}</span>
</span>

<style>
  .slot {
    display: inline-grid;
  }

  .sizer,
  .figure {
    grid-area: 1 / 1;
    text-align: end;
    white-space: nowrap;
  }

  .sizer {
    visibility: hidden;
  }
</style>
