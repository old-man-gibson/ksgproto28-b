/**
 * Number formats the shell shares. Port of `poolText` and `msToTime` of the
 * old `ui/lib/format.ts`.
 */

/** "45s", "12m", "2h 5m". The old `msToTime`: whole seconds under a minute, whole minutes above. */
export function msToTime(ms: number): string {
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}

/**
 * A pool readout. Capacities are whole numbers, so a full pool reads "50 /
 * 50"; a partial one keeps two decimals, so slow regen is still visible. The
 * Vitals box and the status row both read the player's pools through this,
 * so they never round apart.
 */
export function poolText(current: number, max: number): string {
  const cur = Math.max(0, current);
  return cur >= max ? `${max} / ${max}` : `${cur.toFixed(2)} / ${max}`;
}
