/**
 * Theme switch. A theme is a value of the data-theme attribute on <html>;
 * tokens.css holds the tokens for each value. The choice is stored per build
 * mode, next to the save.
 */
import { storageKey } from '../kernel';
import { applyIronArt } from './art';
import { browserStorage, MODE } from './env';

export const THEMES = ['dark', 'light', 'parchment', 'iron'] as const;
export type ThemeName = (typeof THEMES)[number];

/** What the theme list shows. A name without an entry shows as itself. */
export const THEME_LABELS: Partial<Record<ThemeName, string>> = { iron: 'Iron Threshold' };

export const themeLabel = (name: ThemeName): string => THEME_LABELS[name] ?? name;

const KEY = storageKey(MODE, 'theme');
const storage = browserStorage();

class Theme {
  current = $state<ThemeName>('dark');
}

export const theme = new Theme();

function apply(name: ThemeName): void {
  theme.current = name;
  document.documentElement.dataset.theme = name;
  // The art is read only when the theme that uses it is on.
  if (name === 'iron') applyIronArt();
}

export function initTheme(): void {
  const stored = storage.getItem(KEY);
  apply(THEMES.includes(stored as ThemeName) ? (stored as ThemeName) : 'dark');
}

export function setTheme(name: ThemeName): void {
  apply(name);
  try {
    storage.setItem(KEY, name);
  } catch {
    // Storage is full or blocked. The theme still applies for this session.
  }
}
