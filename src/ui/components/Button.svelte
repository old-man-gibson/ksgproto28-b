<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    onclick?: () => void;
    disabled?: boolean;
    /** "primary" for the main action of a view, "plain" for the rest. */
    variant?: 'primary' | 'plain';
    /** Shown as pressed, for a toggle or the current navigation entry. */
    pressed?: boolean;
    title?: string;
    children: Snippet;
  }

  let { onclick, disabled = false, variant = 'plain', pressed, title, children }: Props = $props();
</script>

<button type="button" class={variant} {onclick} {disabled} {title} aria-pressed={pressed}>
  {@render children()}
</button>

<style>
  button {
    box-sizing: border-box;
    min-height: var(--tap);
    padding: var(--space-2) var(--space-4);
    /* The edge of anything clickable (docs/UI.md, U9b). */
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    font-family: var(--font-ui);
    cursor: pointer;
  }

  button.primary {
    background: var(--color-accent);
    border-color: var(--color-accent);
    color: var(--color-accent-text);
  }

  /* Authored colours inside are re-inked for the pressed fill (src/ui/ink.ts). */
  button[aria-pressed='true'] {
    --ink-lmin: var(--sel-ink-lmin);
    --ink-lmax: var(--sel-ink-lmax);
    border-color: var(--color-accent);
    background: var(--pressed-fill);
    color: var(--pressed-ink);
    box-shadow:
      inset 0 0 0 1px var(--color-accent),
      var(--pressed-mark);
  }

  /* The old shared cues (docs/UI.md, U9b). Disabled: a dashed edge, no fill,
     the disabled ink, greyscale on what the button holds, full opacity. The
     shape is the cue; nothing moves. */
  button:disabled {
    border-style: dashed;
    border-color: var(--text-off);
    background: transparent;
    color: var(--text-off);
    cursor: not-allowed;
    filter: grayscale(1);
    opacity: 1;
  }

  button:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }
</style>
