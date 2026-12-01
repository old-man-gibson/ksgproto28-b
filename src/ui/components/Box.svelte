<script lang="ts">
  import type { Snippet } from 'svelte';
  import Frame from './Frame.svelte';

  /**
   * A framed panel with a title bar. `bar` adds controls to the title bar,
   * after the title. With `scroll` the body scrolls inside the frame and the
   * title bar stays; without it the body takes what it needs.
   */
  interface Props {
    title: string;
    bar?: Snippet;
    scroll?: boolean;
    /** No padding: the content draws to the frame. */
    flush?: boolean;
    children: Snippet;
    [attribute: string]: unknown;
  }

  let { title, bar, scroll = false, flush = false, children, ...rest }: Props = $props();
</script>

<Frame tag="section" aria-label={title} {...rest}>
  <div class="titlebar">
    <h2>{title}</h2>
    {#if bar}{@render bar()}{/if}
  </div>
  <div class="body" class:scroll class:flush>
    {@render children()}
  </div>
</Frame>

<style>
  .titlebar {
    flex: none;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-3);
    min-height: 1.5rem;
    padding: 0 var(--space-2);
    border-bottom: var(--border);
    background: var(--title-fill);
    color: var(--title-ink);
  }

  h2 {
    margin: 0;
    font-family: var(--font-display);
    font-size: 0.6875rem;
    font-weight: var(--display-weight);
    letter-spacing: 0.14em;
    line-height: 1.5rem;
    text-transform: uppercase;
    white-space: nowrap;
  }

  .body {
    flex: 1;
    min-height: 0;
    padding: var(--space-2);
  }

  .body.flush {
    padding: 0;
  }

  .body.scroll {
    overflow-x: hidden;
    overflow-y: auto;
    /* Focus scrolls a control into view with room for its ring (docs/UI.md, U9b). */
    scroll-padding-block: var(--ring-reach);
  }

  /* A box that scrolls is a tab stop when it holds no control (Chromium): its
     focus ring sits inside it (docs/UI.md, U9b). */
  .body.scroll:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-inset);
  }
</style>
