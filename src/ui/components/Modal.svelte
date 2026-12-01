<script lang="ts">
  import type { Snippet } from 'svelte';
  import { portal } from '../portal';
  import Frame from './Frame.svelte';
  import Icon from './Icon.svelte';

  /**
   * A window over the page for one thing: a bench, an item, a book. Port of
   * old `ui/lib/Modal.svelte`.
   *
   * A press on the backdrop, the close control or Escape calls `onclose`. On
   * open the focus moves to the close control and Tab stays inside the
   * window; on close it goes back to the element that had it before.
   *
   * The backdrop is moved to `<body>` (`portal.ts`), so no transform or size
   * container above the caller pins it. Keys are read on the backdrop: the
   * focus is in the newest window, so one Escape closes that window only.
   *
   * The caller decides when it is open: mount it, or pass `open`.
   */
  interface Props {
    /** The title bar's content, left of the close control. */
    title: Snippet;
    onclose: () => void;
    children: Snippet;
    /** Default true: the caller mounts the window to open it. */
    open?: boolean;
    /** A workbench needs room; an item card does not. */
    wide?: boolean;
    /**
     * Most of the screen, at a fixed height. The body is a container named
     * `fill-body` and scrolls when its content is taller; the content asks
     * the container for its width (`@container fill-body (max-width: ...)`).
     */
    fill?: boolean;
  }

  let { title, onclose, children, open = true, wide = false, fill = false }: Props = $props();

  const uid = $props.id();
  const titleId = `${uid}-title`;

  const FOCUSABLE =
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  let dialog: HTMLElement | undefined = $state();
  /** The press started on the backdrop: a drag out of the window that ends there does not close it. */
  let pressedVeil = false;

  /**
   * Svelte action on the backdrop: move it to `<body>`, then move the focus
   * to the close control; on close, give the focus back to the opener. One
   * action, in that order: moving a node drops the focus inside it.
   */
  function present(node: HTMLElement): { destroy: () => void } {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const moved = portal(node);
    (node.querySelector<HTMLElement>('[data-modal-close]') ?? dialog ?? node).focus();
    return {
      destroy: () => {
        moved.destroy();
        if (opener?.isConnected) opener.focus();
      },
    };
  }

  /** Tab and Shift+Tab go round the window's controls and never leave it. */
  function trapTab(event: KeyboardEvent): void {
    if (!dialog) return;
    const items = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.getClientRects().length > 0);
    event.preventDefault();
    if (items.length === 0) {
      dialog.focus();
      return;
    }
    const at = items.indexOf(document.activeElement as HTMLElement);
    const step = event.shiftKey ? -1 : 1;
    const next = at < 0 ? (event.shiftKey ? items.length - 1 : 0) : (at + step + items.length) % items.length;
    items[next].focus();
  }

  function onkeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      // Stopped here: nothing under this window takes the same Escape.
      event.stopPropagation();
      onclose();
    } else if (event.key === 'Tab') {
      event.stopPropagation();
      trapTab(event);
    }
  }
</script>

{#if open}
  <div
    class="veil"
    role="presentation"
    onpointerdown={(event) => (pressedVeil = event.target === event.currentTarget)}
    onclick={(event) => {
      if (pressedVeil && event.target === event.currentTarget) onclose();
      pressedVeil = false;
    }}
    {onkeydown}
    use:present
  >
    <div
      class="dialog"
      class:wide
      class:fill
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabindex="-1"
      bind:this={dialog}
    >
      <Frame style="flex: 1 1 auto">
        <header>
          <div class="title" id={titleId}>{@render title()}</div>
          <button type="button" class="close" data-modal-close onclick={onclose}>
            <Icon name="close" size={12} /> Close
          </button>
        </header>
        <div class="body">{@render children()}</div>
      </Frame>
    </div>
  </div>
{/if}

<style>
  .veil {
    position: fixed;
    inset: 0;
    z-index: 20;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: var(--space-4);
    background: var(--color-overlay);
  }

  .dialog {
    display: flex;
    flex-direction: column;
    width: 340px;
    max-width: 100%;
    max-height: 80vh;
    min-height: 0;
    box-shadow: var(--shadow);
  }

  .dialog:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  .dialog.wide {
    width: 720px;
    max-height: 88vh;
  }

  .dialog.fill {
    width: 1400px;
    height: 92vh;
    max-height: 92vh;
  }

  header {
    flex: none;
    display: flex;
    align-items: flex-start;
    gap: var(--space-2);
    padding: var(--space-1) var(--space-2);
    border-bottom: var(--border);
    background: var(--title-fill);
    color: var(--title-ink);
  }

  .title {
    flex: 1;
    min-width: 0;
    font-family: var(--font-display);
    font-weight: var(--display-weight);
    line-height: 1.5rem;
  }

  .close {
    flex: none;
    display: flex;
    align-items: center;
    gap: var(--space-1);
    height: 1.5rem;
    padding: 0 var(--space-2);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface);
    color: var(--title-ink);
    font-family: var(--font-display);
    font-size: 0.6875rem;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    cursor: pointer;
  }

  .close:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  .body {
    flex: 0 1 auto;
    min-height: 0;
    padding: var(--space-2) var(--space-3) var(--space-3);
    overflow-x: hidden;
    overflow-y: auto;
  }

  .dialog.fill .body {
    flex: 1 1 auto;
    container: fill-body / inline-size;
  }

  /* A box that scrolls is a tab stop when it holds no control (Chromium): its
     focus ring sits inside it (docs/UI.md, U9b). */
  .body:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-inset);
  }
</style>
