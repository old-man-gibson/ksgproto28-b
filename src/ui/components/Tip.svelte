<script lang="ts" module>
  /** One card at a time, across every Tip: opening one closes the last. */
  const current: { close: (() => void) | null } = { close: null };
</script>

<script lang="ts">
  import type { Snippet } from 'svelte';
  import { portal } from '../portal';
  import { cardLeft, cardTop } from '../tipPlace';

  /**
   * A target and the card that explains it. Port of old `ui/lib/Tip.svelte`.
   *
   * A click on the target, or Enter or Space while the target has the focus,
   * opens the card. A second click on the target, Escape, a press anywhere
   * else, or a scroll outside the card closes it. Nothing opens on hover.
   *
   * A control inside the target keeps its click and its keys: a button in a
   * bar still presses and does not open the card.
   *
   * The card is `position: fixed` and is moved to `<body>` (`portal.ts`), so
   * it takes no space in the page and no ancestor's transform or overflow
   * pins or clips it. It is placed under the target, or over it when it does not fit below,
   * and inside the window (`tipPlace.ts`). A card taller than the window
   * scrolls inside itself.
   *
   * The card's content is the caller's snippet and is styled by the caller.
   */
  interface Props {
    /** The target. */
    children: Snippet;
    /** The card's content. */
    tip: Snippet;
    /** The target wraps non-text content (a bar): a full-width block, no dotted underline. */
    block?: boolean;
    /**
     * The target is a control that keeps its own `title` for a mouse: no
     * dotted underline, no help cursor, and no click or key opens the card.
     * The old build opened it with a long press on a touch screen; that is not
     * ported (docs/UI.md D3).
     */
    touchOnly?: boolean;
    /** Told when the card opens or closes (the Chromosome panel lights a route while its card is open). */
    ontoggle?: (open: boolean) => void;
  }

  let { children, tip, block = false, touchOnly = false, ontoggle }: Props = $props();

  const uid = $props.id();
  const cardId = `${uid}-tip`;

  /** A press on one of these inside the target is the control's, not the card's. */
  const INTERACTIVE = 'button, a, input, select, textarea, label, [role="button"]';

  let open = $state(false);
  /** False until the card is measured and placed: it is hidden for that one frame. */
  let placed = $state(false);
  let x = $state(0);
  let y = $state(0);
  let target: HTMLElement | undefined = $state();
  let card: HTMLElement | undefined = $state();

  function show(): void {
    if (current.close && current.close !== hide) current.close();
    current.close = hide;
    placed = false;
    open = true;
    ontoggle?.(true);
  }

  function hide(): void {
    if (open) ontoggle?.(false);
    open = false;
    if (current.close === hide) current.close = null;
  }

  function onclick(event: MouseEvent): void {
    const hit = event.target instanceof Element ? event.target.closest(INTERACTIVE) : null;
    // The press landed on a control inside the target: it is that control's.
    if (hit && hit !== target && target?.contains(hit)) return;
    if (open) hide();
    else show();
  }

  function onkeydown(event: KeyboardEvent): void {
    // Keys typed into a control inside the target are that control's.
    if (event.target !== target) return;
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    if (open) hide();
    else show();
  }

  function place(): void {
    if (!card || !target) return;
    const rect = target.getBoundingClientRect();
    x = cardLeft(rect.left, card.offsetWidth, window.innerWidth);
    y = cardTop(rect.top, rect.bottom, card.offsetHeight, window.innerHeight);
    placed = true;
  }

  // Placed once the card is on the page and its size is known, and again when
  // its content changes its size.
  $effect(() => {
    const el = card;
    if (!el) return;
    const observer = new ResizeObserver(() => place());
    observer.observe(el);
    return () => observer.disconnect();
  });

  // While open: a press outside the target and the card, Escape, or a scroll
  // outside the card closes it. A resize places it again. Escape is read on
  // the window's capture phase and stopped there, so it closes the card and
  // not also the window the target sits in.
  $effect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => {
      const at = event.target instanceof Node ? event.target : null;
      if (at && (target?.contains(at) || card?.contains(at))) return;
      hide();
    };
    const key = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      hide();
    };
    const scrolled = (event: Event) => {
      if (card && event.target instanceof Node && card.contains(event.target)) return;
      hide();
    };
    const resized = () => place();
    window.addEventListener('pointerdown', away, true);
    window.addEventListener('keydown', key, true);
    window.addEventListener('scroll', scrolled, true);
    window.addEventListener('resize', resized);
    return () => {
      window.removeEventListener('pointerdown', away, true);
      window.removeEventListener('keydown', key, true);
      window.removeEventListener('scroll', scrolled, true);
      window.removeEventListener('resize', resized);
      if (current.close === hide) current.close = null;
    };
  });
</script>

{#if touchOnly}
  <span class="target touch-only" class:block>{@render children()}</span>
{:else}
  <span
    class="target"
    class:block
    role="button"
    tabindex="0"
    aria-expanded={open}
    aria-controls={open ? cardId : undefined}
    bind:this={target}
    {onclick}
    {onkeydown}>{@render children()}</span
  >
{/if}
{#if open}
  <div
    class="card"
    class:placed
    id={cardId}
    role="tooltip"
    style:left="{x}px"
    style:top="{y}px"
    bind:this={card}
    use:portal
  >
    {@render tip()}
  </div>
{/if}

<style>
  .target {
    cursor: help;
    border-bottom: 1px dotted color-mix(in srgb, var(--color-text-dim) 60%, transparent);
  }

  .target:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  .target.block {
    display: block;
    border-bottom: none;
  }

  .target.touch-only {
    cursor: inherit;
    border-bottom: none;
  }

  /* 16px: the card's margin (tipPlace.ts CARD_MARGIN) on each side. */
  .card {
    position: fixed;
    z-index: 100;
    box-sizing: border-box;
    min-width: min(200px, calc(100vw - 16px));
    max-width: min(310px, calc(100vw - 16px));
    max-height: calc(100vh - 16px);
    max-height: calc(100dvh - 16px);
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--color-accent);
    border-radius: var(--radius);
    background: var(--frame-fill);
    box-shadow: var(--shadow);
    color: var(--color-text);
    font-family: var(--font-body);
    font-size: var(--text-sm);
    line-height: 1.45;
    visibility: hidden;
  }

  .card.placed {
    visibility: visible;
  }

  /* A box that scrolls is a tab stop when it holds no control (Chromium): its
     focus ring sits inside it (docs/UI.md, U9b). */
  .card:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-inset);
  }
</style>
