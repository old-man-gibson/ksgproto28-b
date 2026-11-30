/**
 * A request to the shell to open a panel, now or on arrival at a spot (the
 * map card's Open and Go & open for benches, UI port U2; the Location panel's
 * Workbenches list, UI port U7c). Memory only.
 *
 * `App.svelte` watches it: with no `at`, it opens the panel at once; with
 * `at`, it waits while a walk is under way, opens the panel when the walk
 * ends at `at`, and drops the request when the character stands still
 * anywhere else (a cancelled or redirected journey). The old shell's
 * `ui.benchOnArrival`.
 *
 * `bench` names the bench asked for. The shell hands it to the panel it
 * opens (`benchAsked`), so a panel that works several benches opens at that
 * one: the Kitchen's tab. The old opened each bench as its own window.
 */
export const panelRequest = $state<{ panel: string | null; at: string | null; key: string | null; bench: string | null }>({
  panel: null,
  at: null,
  key: null,
  bench: null,
});

/** The bench the last request asked for, and the panel it opened. A panel takes it once (`takeBenchAsked`). */
export const benchAsked = $state<{ panel: string | null; bench: string | null }>({ panel: null, bench: null });

/** Open `panel` now, at `bench` if the panel works several. */
export function openPanelNow(panel: string, bench: string | null = null): void {
  panelRequest.panel = panel;
  panelRequest.at = null;
  panelRequest.key = null;
  panelRequest.bench = bench;
}

/** Open `panel` when the walk under way ends at `spot`. `key` names the request for a toggle ("bench:alchemy"). */
export function openPanelOnArrival(panel: string, spot: string, key: string, bench: string | null = null): void {
  panelRequest.panel = panel;
  panelRequest.at = spot;
  panelRequest.key = key;
  panelRequest.bench = bench;
}

/** Whether the request for `key` at `spot` is queued. */
export function queuedOnArrival(spot: string, key: string): boolean {
  return panelRequest.at === spot && panelRequest.key === key;
}

export function clearPanelRequest(): void {
  panelRequest.panel = null;
  panelRequest.at = null;
  panelRequest.key = null;
  panelRequest.bench = null;
}

/** The shell opened the panel asked for: hand the bench to it and clear the request. */
export function fulfilPanelRequest(): void {
  benchAsked.panel = panelRequest.panel;
  benchAsked.bench = panelRequest.bench;
  clearPanelRequest();
}

/** The bench asked for when `panel` was last opened by a request, once; null when none was, or another panel took the request. */
export function takeBenchAsked(panel: string): string | null {
  if (benchAsked.panel !== panel || benchAsked.bench === null) return null;
  const bench = benchAsked.bench;
  benchAsked.panel = null;
  benchAsked.bench = null;
  return bench;
}
