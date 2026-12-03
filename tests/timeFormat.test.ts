/**
 * The two time formats of the old build, one copy each in the clock system
 * (UI port U11b): `msToTime` ("45s", "12m", "2h 5m"; `ticksToSpan` for a tick
 * count) and `ticksToTime` ("5s", "1m 5s"). Each copy they replace is kept
 * below as it stood on main `2823365`, and every output must be the same
 * string.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TPS } from '../src/kernel';
import { legTime } from '../src/systems/atlas/route';
import { msToTime, ticksToSpan, ticksToTime } from '../src/systems/clock';
import { msToTime as shellMsToTime } from '../src/ui/format';

// ---- the copies of the old `msToTime`, as they were ----

/** `src/ui/format.ts`. */
function formatMsToTime(ms: number): string {
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}

/** `src/systems/atlas/stops.ts` `waitText`. */
function stopsWaitText(ticks: number): string {
  const s = Math.floor(ticks / 10);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

/** `src/systems/facet/index.ts` and `src/systems/training/index.ts` `ticksToTime` (the same text in both). */
function bankTicksToTime(ticks: number): string {
  const s = Math.floor(ticks / TPS);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}

// ---- the copies of the old `ticksToTime`, as they were ----

/** `src/systems/atlas/route.ts`, `src/systems/statuses/tipLines.ts`, `src/systems/smithing/anvilView.ts` and `src/ui/job.ts` (the same text in all four). */
function routeTicksToTime(ticks: number): string {
  const s = ticks / 10;
  if (s < 60) return `${Math.round(s)}s`;
  const m = Math.floor(s / 60);
  return `${m}m ${Math.round(s % 60)}s`;
}

/** `src/systems/combat/rotationText.ts` and `src/systems/combat/stage.ts` `ticksText`. */
function combatTicksText(ticks: number): string {
  const s = ticks / 10;
  if (s < 60) return `${Math.round(s)}s`;
  return `${Math.floor(s / 60)}m ${Math.round(s % 60)}s`;
}

/** `src/systems/martial/moveText.ts` `ticksText`. */
const martialTicksText = (ticks: number): string => {
  const s = ticks / 10;
  return s < 60 ? `${Math.round(s)}s` : `${Math.floor(s / 60)}m ${Math.round(s % 60)}s`;
};

// ---- inputs ----

/** A fixed pseudo-random sequence (no `Math.random`: a failure must repeat). */
function* lcg(seed: number, n: number): Generator<number> {
  let x = seed >>> 0;
  for (let i = 0; i < n; i++) {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    yield x / 2 ** 32;
  }
}

const SPECIAL = [NaN, Infinity, -Infinity, 0, -0, -1, -599, -600.5, Number.MIN_VALUE, Number.EPSILON, Number.MAX_SAFE_INTEGER, 1e21, 1e300];

/** Tick counts: every whole count to 12 hours and past it in steps, the rounding edges in twentieths, fractions, special values. */
function tickInputs(): number[] {
  const out: number[] = [...SPECIAL];
  for (let t = -50; t <= 432_000; t++) out.push(t);
  for (let t = 432_000; t <= 10_000_000; t += 997) out.push(t);
  for (const edge of [5, 595, 600, 605, 1195, 1200, 1205, 35_995, 36_000, 36_005]) for (let k = -40; k <= 40; k++) out.push(edge + k / 20);
  for (let k = 0; k <= 60_000; k++) out.push(k / 7, k * 0.1, k + 0.5);
  for (const r of lcg(11, 50_000)) out.push(r * 400_000);
  return out;
}

/** Milliseconds: whole counts in steps to 12 hours, every edge of a second, a minute and an hour, fractions, special values. */
function msInputs(): number[] {
  const out: number[] = [...SPECIAL];
  for (let ms = 0; ms <= 43_200_000; ms += 13) out.push(ms);
  for (const edge of [1000, 59_000, 60_000, 3_540_000, 3_600_000, 28_800_000, 43_200_000]) for (let k = -3; k <= 3; k++) out.push(edge + k, edge + k / 8);
  for (const r of lcg(29, 50_000)) out.push(r * 90_000_000);
  return out;
}

/** The inputs whose outputs differ: none expected; a few named on failure. */
function differences(inputs: number[], now: (n: number) => string, then: (n: number) => string): string[] {
  const out: string[] = [];
  for (const n of inputs) {
    const a = now(n);
    const b = then(n);
    if (a !== b && out.length < 5) out.push(`${n}: ${JSON.stringify(a)} against ${JSON.stringify(b)}`);
  }
  return out;
}

describe('the time formats: one copy each, every output as before (UI port U11b)', () => {
  const ticks = tickInputs();
  const ms = msInputs();

  it('msToTime gives what src/ui/format.ts gave for every count of milliseconds', () => {
    expect(differences(ms, msToTime, formatMsToTime)).toEqual([]);
  });

  it('ticksToSpan gives what the stops, facet and training copies gave for every tick count', () => {
    expect(differences(ticks, ticksToSpan, stopsWaitText)).toEqual([]);
    expect(differences(ticks, ticksToSpan, bankTicksToTime)).toEqual([]);
  });

  it('ticksToTime gives what the route, tip line, anvil, job strip, combat and martial copies gave for every tick count', () => {
    expect(differences(ticks, ticksToTime, routeTicksToTime)).toEqual([]);
    expect(differences(ticks, ticksToTime, combatTicksText)).toEqual([]);
    expect(differences(ticks, ticksToTime, martialTicksText)).toEqual([]);
  });

  it('the old shapes, and the old quirks kept: 59.5 s reads "60s", 119.5 s reads "1m 60s"', () => {
    expect([msToTime(45_999), msToTime(60_000), msToTime(725_000), msToTime(7_500_000)]).toEqual(['45s', '1m', '12m', '2h 5m']);
    expect([ticksToSpan(459), ticksToSpan(7_200), ticksToSpan(75_000)]).toEqual(['45s', '12m', '2h 5m']);
    expect([ticksToTime(50), ticksToTime(650), ticksToTime(595), ticksToTime(1_195)]).toEqual(['5s', '1m 5s', '60s', '1m 60s']);
  });

  it('the shell and the route line read the same functions', () => {
    expect(shellMsToTime).toBe(msToTime);
    for (let t = 600; t <= 7_200; t += 7) expect(legTime(t)).toBe(ticksToTime(t));
  });

  it('no other copy of either format is left under src/ (combat/feedText.ts writes tenths under a minute: another format)', () => {
    const files = (readdirSync('src', { recursive: true }) as string[])
      .map((f) => join('src', f).replace(/\\/g, '/'))
      .filter((f) => /\.(ts|svelte)$/.test(f));
    const holders = files.filter((f) => /\$\{m % 60\}m`|Math\.round\(s % 60\)\}s/.test(readFileSync(f, 'utf8')));
    expect(holders.sort()).toEqual(['src/systems/clock/index.ts', 'src/systems/combat/feedText.ts']);
    expect(readFileSync('src/systems/combat/feedText.ts', 'utf8')).toContain('${s.toFixed(1)}s');
  });

  it('the clock imports no other system, so every system and the UI can import the formats without an import cycle', () => {
    const source = readFileSync('src/systems/clock/index.ts', 'utf8');
    const from = [...source.matchAll(/from\s+'([^']+)'/g)].map((m) => m[1]);
    expect(from.length).toBeGreaterThan(0);
    expect(from.filter((p) => p !== '../../kernel' && !p.startsWith('./'))).toEqual([]);
  });
});
