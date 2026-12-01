/**
 * `ink(color)`: an authored colour as it is drawn in the current theme. Port
 * of the old `ui/lib/ink.ts` (UI port U9).
 *
 * Authored colours (grade, rarity, status, position, psionic axis, talent lap)
 * come from content and are written for no particular ground. A theme sets
 * `--ink-lmin` and `--ink-lmax` (tokens.css; 0 and 1 give the authored
 * colour) and every authored colour is remapped in OKLCH:
 * `l' = lmin + l * (lmax - lmin)`, hue kept, chroma `c' = c * lmax`. A remap
 * keeps the order and the spacing of the colours; a clamp would merge the dark
 * ones. The chroma factor is 1 wherever lmax is 1. A theme that darkens (a
 * light pressed fill) lowers lmax: a bright colour darkened with its chroma
 * kept is outside the sRGB gamut, and the browser clips it channel by channel.
 * A pressed thing sets `--ink-lmin` / `--ink-lmax` to its `--sel-ink-*` pair,
 * so the colours inside it are re-inked for the pressed fill.
 *
 * The result is a CSS value for `color`, `background`, a custom property, an
 * SVG `fill` or a `color-mix()` argument. It uses relative colour syntax, so a
 * browser without it, and a test in node, gets the raw colour. Only a literal
 * hex colour is remapped; `var(--token)` and other values pass through,
 * because a theme token is already the theme's own colour.
 */

/** The remap, as a CSS `calc()` over the channel `l`. */
export const INK_LIGHTNESS = 'calc(var(--ink-lmin) + l * (var(--ink-lmax) - var(--ink-lmin)))';

/** The chroma factor, as a CSS `calc()` over the channel `c`: 1 where `--ink-lmax` is 1. */
export const INK_CHROMA = 'calc(c * var(--ink-lmax))';

const HEX = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

function relativeColorSupported(): boolean {
  try {
    return typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('color', 'oklch(from red l c h)');
  } catch {
    return false;
  }
}

let supported: boolean | undefined;

/** The remap of one colour as CSS, for a browser that has relative colour syntax. */
export function inkCss(color: string): string {
  return `oklch(from ${color} ${INK_LIGHTNESS} ${INK_CHROMA} h)`;
}

export function ink(color: string): string;
export function ink(color: string | null | undefined): string | undefined;
export function ink(color: string | null | undefined): string | undefined {
  if (!color) return color ?? undefined;
  if (!HEX.test(color)) return color;
  supported ??= relativeColorSupported();
  return supported ? inkCss(color) : color;
}
