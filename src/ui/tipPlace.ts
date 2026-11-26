/**
 * Where a tip card goes (`components/Tip.svelte`). Port of old
 * `ui/lib/tipPlace.ts`, with `cardLeft` added: the old desktop card followed
 * the pointer and the old touch card was full width, so neither needed a
 * horizontal place. The card's size is its content's, so its place is worked
 * out once it is on the page and measured.
 */

/** Space kept between the card and the window's edges, in px. */
export const CARD_MARGIN = 8;

/** Space between the card and the thing it is about, in px. */
export const CARD_GAP = 6;

/**
 * The card's top edge: under the target when the whole card fits there, else
 * over it, and in either case inside the window. A card taller than the window
 * (the stylesheet caps it at the window's height less two margins and scrolls
 * it) starts at the top margin.
 */
export function cardTop(targetTop: number, targetBottom: number, height: number, windowHeight: number): number {
  const below = targetBottom + CARD_GAP;
  const top = below + height <= windowHeight - CARD_MARGIN ? below : targetTop - height - CARD_GAP;
  return Math.max(CARD_MARGIN, Math.min(top, windowHeight - CARD_MARGIN - height));
}

/**
 * The card's left edge: level with the target's left edge, moved left as far
 * as it must to end inside the window, and never past the left margin.
 */
export function cardLeft(targetLeft: number, width: number, windowWidth: number): number {
  return Math.max(CARD_MARGIN, Math.min(targetLeft, windowWidth - CARD_MARGIN - width));
}
