/**
 * Number formats the shell shares. Port of `poolText` of the old
 * `ui/lib/format.ts`.
 */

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
