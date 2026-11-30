/**
 * Bring an element to the middle of every box that scrolls around it: the
 * floor 0 tutorial's pointer (old App.svelte, `scrollIntoView` with `block:
 * 'center'` on `.tutorial-target`; UI port U8).
 *
 * Only a box whose `overflow-y` is `auto` or `scroll` and that has more
 * content than room moves, innermost first. A box that clips (`overflow:
 * hidden`, the shell's grid) and the page never move: `scrollIntoView` may
 * scroll a clipping box too, which would push the header out of the window.
 *
 * `scrollTarget` is the pure half: how far one box scrolls, from the rects,
 * the box's scroll position and its room.
 */

export interface ScrollBox {
  /** The box's top and height on the screen. */
  top: number;
  height: number;
  scrollTop: number;
  /** `scrollHeight - clientHeight`: how far the box can scroll. */
  room: number;
}

/**
 * The scroll change (pixels, down positive) that puts a target's middle at
 * the box's middle, held to what the box can scroll. `targetTop` and
 * `targetHeight` are the target's on the screen.
 */
export function scrollTarget(box: ScrollBox, targetTop: number, targetHeight: number): number {
  const want = targetTop + targetHeight / 2 - (box.top + box.height / 2);
  const next = Math.max(0, Math.min(box.room, box.scrollTop + want));
  return next - box.scrollTop;
}

export function reveal(el: Element, smooth = true): void {
  const rect = el.getBoundingClientRect();
  let top = rect.top;
  for (let box = el.parentElement; box; box = box.parentElement) {
    const overflow = getComputedStyle(box).overflowY;
    if (overflow !== 'auto' && overflow !== 'scroll') continue;
    const room = box.scrollHeight - box.clientHeight;
    if (room <= 0) continue;
    const frame = box.getBoundingClientRect();
    const by = scrollTarget({ top: frame.top, height: box.clientHeight, scrollTop: box.scrollTop, room }, top, rect.height);
    if (by === 0) continue;
    box.scrollTo({ top: box.scrollTop + by, behavior: smooth ? 'smooth' : 'auto' });
    // The outer boxes see the target where this scroll leaves it.
    top -= by;
  }
}
