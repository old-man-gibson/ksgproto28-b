<script lang="ts">
  import type { Snippet } from 'svelte';

  /**
   * A framed box: the 9-slice frame of a theme that has frame art, else a plain
   * border. Size and position come from the parent; the frame only draws.
   * Attributes the box needs (`aria-label`, `data-testid`, `style`) pass
   * through to the element.
   */
  interface Props {
    /** The element: `header`, `nav`, `section`, `aside`. Default `div`. */
    tag?: string;
    /** `chrome` for the header, the navigation and the ticker; `panel` for a body. */
    fill?: 'chrome' | 'panel';
    children: Snippet;
    [attribute: string]: unknown;
  }

  let { tag = 'div', fill = 'panel', children, ...rest }: Props = $props();
</script>

<svelte:element this={tag} class="frame {fill}" {...rest}>
  {@render children()}
</svelte:element>

<style>
  .frame {
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    /* `--frame-edge`: a caller's colour for the plain border (the header while paused). */
    border: var(--frame-width) solid var(--frame-edge, var(--color-border));
    /* The art is drawn 1:1 (16px) over a border that takes less layout (tokens.css). */
    border-image-source: var(--frame-image);
    border-image-slice: 16;
    border-image-width: var(--frame-image-width);
    border-image-repeat: stretch;
    background-clip: padding-box;
    image-rendering: var(--image-rendering);
    /* The gothic double frame; none in the other themes. */
    box-shadow: var(--frame-inset);
  }

  .panel {
    background-color: var(--frame-fill);
  }

  .chrome {
    background-color: var(--chrome-fill);
  }
</style>
