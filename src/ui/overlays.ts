/**
 * The open overlays that Escape closes, bottom to top, so that one Escape
 * closes one thing: the topmost. Port of the old `ui/lib/overlays.ts` (UI
 * port U7c). Every overlay on the stack joins while it is open and leaves when
 * it closes; nothing reads the page to find out what is open.
 *
 * Order is the layer an overlay is drawn on, then arrival: of two on one
 * layer, the later one is on top.
 *
 * On the stack: a pick inside a panel (the pickers of the Alembic, the
 * Kitchen, the Rune Table, the Chromosome board's sockets and its culture
 * bench) on `page`, the log drawer on `drawer`, a window that holds play on
 * `hold`. Not on it, because each stops Escape before it reaches
 * the window, where this stack listens: a card (`Tip.svelte`, on the window's
 * capture phase), a tag picker's list (`TagPicker.svelte`, the same), a window
 * (`Modal.svelte` and the orrery, at the backdrop the focus is in). Each of
 * those therefore closes before anything here, as in the old order, where a
 * window, a card and a list's layer were above `page` and `drawer`.
 *
 * To join while open (the effect reads a boolean, so moving a pick from one
 * slot to another does not join again; a second join would put the entry above
 * a drawer opened since):
 *
 *   const pickerOpen = $derived(picking !== null);
 *   $effect(() => { if (pickerOpen) return pushOverlay(LAYER.page, () => (picking = null)); });
 *
 * `pushOverlay` returns the function that leaves. `close` must make the
 * overlay go away, or its entry stays and blocks everything under it. Pass
 * `null` for a window that holds play until it is answered: Escape then does
 * nothing while it is on top, and closes nothing under it.
 *
 * The phone's back button closed the same stack in the old build: UI port
 * U10.
 */

export const LAYER = {
  /** A pick inside a panel: a bench's picker, the socket picker. */
  page: 1,
  /** The log drawer. Play goes on behind it. */
  drawer: 9,
  /** A window that holds play until it is answered: the keeper's dare, the evolution pick, the prestige review. */
  hold: 30,
} as const;

interface Entry {
  layer: number;
  /** Null: Escape does nothing while this entry is on top, and closes nothing under it. */
  close: (() => void) | null;
}

const stack: Entry[] = [];
let listening = false;

/** The window's key handler: Escape closes the topmost overlay. Exported for tests. */
export function onOverlayKey(event: Pick<KeyboardEvent, 'key'>): void {
  if (event.key === 'Escape') closeTopOverlay();
}

/**
 * Escape is read once, here, for every overlay on the stack, on the window's
 * bubble phase. The listener goes on the first time anything joins, so a page
 * with no overlay has no handler.
 */
function listen(): void {
  if (listening || typeof window === 'undefined') return;
  listening = true;
  window.addEventListener('keydown', onOverlayKey);
}

// A hot reload makes a second copy of this module; the old copy's listener
// goes with it, or one Escape would close two overlays in dev.
import.meta.hot?.dispose(() => {
  if (listening) window.removeEventListener('keydown', onOverlayKey);
});

/** Join the stack. Returns the function that leaves it, safe to call twice. */
export function pushOverlay(layer: number, close: (() => void) | null): () => void {
  listen();
  const entry: Entry = { layer, close };
  let at = stack.length;
  while (at > 0 && stack[at - 1].layer > layer) at--;
  stack.splice(at, 0, entry);
  return () => {
    const i = stack.indexOf(entry);
    if (i >= 0) stack.splice(i, 1);
  };
}

/**
 * Close the topmost overlay, one press. True when there was one, a window
 * that holds play included (which does nothing): the press was spent on it.
 */
export function closeTopOverlay(): boolean {
  const top = stack[stack.length - 1];
  if (!top) return false;
  top.close?.();
  return true;
}

/** How many overlays are open. For tests. */
export function overlayCount(): number {
  return stack.length;
}
