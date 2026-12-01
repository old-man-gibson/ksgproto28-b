<script lang="ts">
  /**
   * A figure in a slot as wide as the widest text it can show, in the theme's
   * own face: the old build's hidden sizer in a shared grid cell (its header
   * dark slot, its dock gold). The sizers are laid out and not drawn; the
   * figure fills the cell and aligns its text to the end, so its box keeps its
   * place and width when the number gains or loses a digit (docs/UI.md, U9b).
   * A sizer is a constant: the slot never depends on per-tick or per-fight
   * state.
   *
   * `align="start"` puts the text at the slot's start instead: a count read
   * after a name ("▲ Aegis (12s)"), whose room sits after it (UI port U9d).
   */
  interface Props {
    /** The text shown. */
    text: string;
    /** The widest texts the figure can show (one or more; the widest sets the slot). */
    widest: readonly string[];
    testid?: string;
    /** Where the text sits in the slot: the end (the default) or the start. */
    align?: 'start' | 'end';
  }

  let { text, widest, testid, align = 'end' }: Props = $props();
</script>

<span class="slot" class:start={align === 'start'}>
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

  .start > .sizer,
  .start > .figure {
    text-align: start;
  }

  .sizer {
    visibility: hidden;
  }
</style>
