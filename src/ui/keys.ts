/**
 * The transport keys (the old `App.svelte` `onKeydown`): Space or P pauses
 * and resumes, the right arrow steps a tick, Shift and the right arrow a
 * second, N runs to the fight's next line. They work on floor 0 too.
 *
 * Typing wins: nothing happens while a text field, a select or an editable
 * element has focus, and Space and Enter stay with a focused button, link or
 * other control. A key another handler has already used (its default
 * prevented: a Tip's Space, a map pin's Enter, the royale field's arrows)
 * is left alone, as is any key with Ctrl, Alt or the meta key. P is the
 * spare for a focused button: Space is the button's.
 */

export type TransportKey = 'pause' | 'tick' | 'second' | 'next';

/** What `transportKey` reads of the focused element. */
export interface KeyTarget {
  tagName?: string;
  isContentEditable?: boolean;
  getAttribute?(name: string): string | null;
}

/** What `transportKey` reads of a key press. */
export interface KeyPress {
  key: string;
  code: string;
  shiftKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  metaKey: boolean;
  defaultPrevented: boolean;
  target: unknown;
}

const TYPING = new Set(['INPUT', 'TEXTAREA', 'SELECT']);
const CONTROLS = new Set(['BUTTON', 'A', 'SUMMARY']);
const CONTROL_ROLES = new Set(['button', 'link', 'checkbox', 'radio', 'switch', 'tab', 'menuitem', 'option']);

function isControl(el: KeyTarget): boolean {
  if (CONTROLS.has(el.tagName ?? '')) return true;
  const role = el.getAttribute?.('role');
  return role != null && CONTROL_ROLES.has(role);
}

/** The transport action a key press asks for, or null. */
export function transportKey(ev: KeyPress): TransportKey | null {
  if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.defaultPrevented) return null;
  const el = (ev.target ?? null) as KeyTarget | null;
  if (el && (TYPING.has(el.tagName ?? '') || el.isContentEditable === true)) return null;
  const space = ev.code === 'Space' || ev.key === ' ';
  if ((space || ev.key === 'Enter') && el && isControl(el)) return null;
  if (space || ev.key === 'p' || ev.key === 'P') return 'pause';
  if (ev.key === 'ArrowRight') return ev.shiftKey ? 'second' : 'tick';
  if (ev.key === 'n' || ev.key === 'N') return 'next';
  return null;
}

/** The keys, one line each, for the transport's card (the old menu's key list). */
export const KEY_LINES = [
  'Space or P: pause or resume.',
  'Right arrow: one tick (100 ms). Pauses first.',
  'Shift and right arrow: one second. Pauses first.',
  "N: on to the fight's next line, 10 s at most. Pauses first.",
] as const;
