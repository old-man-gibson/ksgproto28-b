/**
 * What the shell says about where a save goes (UI port U8b). Where the
 * browser refuses site data (`env.ts` falls back to memory; `persists` in
 * `game.svelte.ts`) a save lasts until the page closes. The old build said so
 * once at boot, in the log, and in the Menu's Save row, and called such a
 * save "Kept in memory" (old `state.svelte.ts`, `SystemMenu.svelte`).
 */

/**
 * The old boot's log line where the browser refuses site data. The log is
 * game state here, so the shell shows it as a notice above the panel.
 */
export const STORAGE_REFUSED_LINE =
  '⚠️ Storage: this browser refuses site data. Saves are kept in memory until the page closes. Export (Menu) writes the save to a file.';

/** What a save is called: "Kept in memory" where it goes to memory (the old Menu's word). */
export function savedWord(persists: boolean): string {
  return persists ? 'Saved' : 'Kept in memory';
}

/** The footer's save line: why nothing is saved, or the word and the time of the last save. */
export function footerSaveLine(
  page: { loadError: string | null; savedAt: number | null },
  persists: boolean,
  clock: (at: number) => string,
): string {
  if (page.loadError) return 'Not saving';
  if (!page.savedAt) return 'Not saved yet';
  return `${savedWord(persists)} ${clock(page.savedAt)}`;
}
