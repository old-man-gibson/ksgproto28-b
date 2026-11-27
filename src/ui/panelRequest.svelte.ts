/**
 * A request to the shell to open a panel, now or on arrival at a spot (the
 * map card's Open and Go & open for benches, UI port U2). Memory only.
 *
 * `App.svelte` watches it: with no `at`, it opens the panel at once; with
 * `at`, it waits while a walk is under way, opens the panel when the walk
 * ends at `at`, and drops the request when the character stands still
 * anywhere else (a cancelled or redirected journey). The old shell's
 * `ui.benchOnArrival`.
 */
export const panelRequest = $state<{ panel: string | null; at: string | null; key: string | null }>({ panel: null, at: null, key: null });

/** Open `panel` now. */
export function openPanelNow(panel: string): void {
  panelRequest.panel = panel;
  panelRequest.at = null;
  panelRequest.key = null;
}

/** Open `panel` when the walk under way ends at `spot`. `key` names the request for a toggle ("bench:alchemy"). */
export function openPanelOnArrival(panel: string, spot: string, key: string): void {
  panelRequest.panel = panel;
  panelRequest.at = spot;
  panelRequest.key = key;
}

/** Whether the request for `key` at `spot` is queued. */
export function queuedOnArrival(spot: string, key: string): boolean {
  return panelRequest.at === spot && panelRequest.key === key;
}

export function clearPanelRequest(): void {
  panelRequest.panel = null;
  panelRequest.at = null;
  panelRequest.key = null;
}
