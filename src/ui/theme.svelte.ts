/**
 * Theme switch. A theme is a value of the data-theme attribute on <html>;
 * tokens.css holds the tokens for each value. The choice is a browser
 * preference, not game state: it is stored per build mode next to the save,
 * never in it, so no save carries it and a Reset keeps it.
 *
 * Only a pick is stored (`setTheme`). The boot applies the stored pick or
 * `DEFAULT_THEME` and stores nothing, so a browser that never picked one
 * follows `DEFAULT_THEME` (the old `lib/theme.ts`).
 */
import { storageKey } from '../kernel';
import { applyGothicArt, applyIronArt } from './art';
import { browserStorage, MODE } from './env';

/** The list the Menu's select shows, in order. Gothic and Iron Threshold are the ported themes (UI decision D4). */
export const THEMES = ['gothic', 'dark', 'light', 'parchment', 'iron'] as const;
export type ThemeName = (typeof THEMES)[number];

/** The theme of a browser with no stored pick: the old build's `DEFAULT_THEME`. */
export const DEFAULT_THEME: ThemeName = 'gothic';

/** What the theme list shows. A name without an entry shows as itself. */
export const THEME_LABELS: Partial<Record<ThemeName, string>> = { gothic: 'Gothic', iron: 'Iron Threshold' };

export const themeLabel = (name: ThemeName): string => THEME_LABELS[name] ?? name;

/** The theme for a stored value: a known pick, else the default. */
export function themeFor(stored: string | null): ThemeName {
  return THEMES.includes(stored as ThemeName) ? (stored as ThemeName) : DEFAULT_THEME;
}

const KEY = storageKey(MODE, 'theme');
const storage = browserStorage();

class Theme {
  current = $state<ThemeName>(DEFAULT_THEME);
}

export const theme = new Theme();

function apply(name: ThemeName): void {
  theme.current = name;
  document.documentElement.dataset.theme = name;
  // The art and the fonts are read only when the theme that uses them is on.
  if (name === 'iron') applyIronArt();
  if (name === 'gothic') applyGothicArt();
}

export function initTheme(): void {
  let stored: string | null = null;
  try {
    stored = storage.getItem(KEY);
  } catch {
    // Blocked storage: the default applies.
  }
  apply(themeFor(stored));
}

export function setTheme(name: ThemeName): void {
  apply(name);
  try {
    storage.setItem(KEY, name);
  } catch {
    // Storage is full or blocked. The theme still applies for this session.
  }
}
