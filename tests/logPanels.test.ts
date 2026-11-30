/**
 * The player's log in the shell (UI port U0): the column, the folded row and
 * the drawer, rendered on the server. Port of the old `LogFeed.svelte`,
 * `LogTicker.svelte`, `LogDrawer.svelte` and `lib/logKinds.ts`. The log is
 * mounted in every build (`App.svelte`); the dev log stays dev-only.
 *
 * The shell parts read the page's kernel through `src/ui/game.svelte`; this
 * file replaces that module with one over a kernel the test builds.
 */
import { readFileSync } from 'node:fs';
import { render } from 'svelte/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Kernel } from '../src/kernel';
import type { LogEntry } from '../src/systems/log';
import LogDrawer from '../src/ui/LogDrawer.svelte';
import LogList from '../src/ui/LogList.svelte';
import LogRail from '../src/ui/LogRail.svelte';
import LogTicker from '../src/ui/LogTicker.svelte';
import { logColor, logGlyph } from '../src/ui/logKinds';
import { makeGame, patch } from './helpers';

const page = vi.hoisted(() => ({ kernel: null as Kernel | null }));

vi.mock('../src/ui/game.svelte', () => ({
  send: (command: never) => page.kernel!.dispatch(command),
  viewOf: (system: { id: string }) => page.kernel!.view().systems[system.id],
  game: {
    get view() {
      return page.kernel!.view();
    },
  },
}));

beforeEach(() => {
  page.kernel = null;
});

function withLog(lines: LogEntry[]): Kernel {
  const k = makeGame({ seed: 1 });
  patch(k, (slices) => {
    slices.log.log = lines;
  });
  page.kernel = k;
  return k;
}

const LINES: LogEntry[] = [
  { msg: 'Arrived at the Woods Edge.', kind: 'travel', t: 10 },
  { msg: 'Defeated a Forest Rat.', kind: 'combat', t: 20 },
  { msg: 'Loot: 📦 Herb x2, Bone x1, Pelt x1, Fang x1, Claw x1, Tail x1', kind: 'loot', t: 30, group: 'loot', prefix: 'Loot:', since: 25, window: 600, tally: [
    { label: 'Herb', qty: 2 },
    { label: 'Bone', qty: 1 },
    { label: 'Pelt', qty: 1 },
    { label: 'Fang', qty: 1 },
    { label: 'Claw', qty: 1 },
    { label: 'Tail', qty: 1 },
  ] },
];

describe('log kinds', () => {
  it('every kind has a colour token and a glyph; an unknown kind gets the body colour and the dot', () => {
    expect(logColor('combat')).toBe('var(--log-combat)');
    expect(logColor('item')).toBe('var(--log-loot)');
    expect(logGlyph('danger')).toBe('!');
    expect(logColor('nope')).toBe('var(--color-text)');
    expect(logGlyph('nope')).toBe('·');
  });
});

describe('the log list', () => {
  it('lists newest first, each line with its kind glyph and colour', () => {
    const html = render(LogList, { props: { entries: LINES.slice(0, 2) } }).body;
    expect(html.indexOf('Defeated a Forest Rat.')).toBeLessThan(html.indexOf('Arrived at the Woods Edge.'));
    expect(html).toContain('data-kind="combat"');
    expect(html).toContain('color: var(--log-combat)');
    expect(html).toContain('>×<');
    expect(html).toContain('>→<');
  });

  it('a time-boxed line that cut labels keeps them in a closed tip', () => {
    const html = render(LogList, { props: { entries: LINES } }).body;
    expect(html).toContain('Loot:');
    expect(html).not.toContain('Also in this line:');
  });

  it('says so when the log is empty', () => {
    expect(render(LogList, { props: { entries: [] } }).body).toContain('No log entries yet.');
  });

  it('two equal lines on one tick both show', () => {
    const twice: LogEntry[] = [
      { msg: 'Hit.', kind: 'combat', t: 5 },
      { msg: 'Hit.', kind: 'combat', t: 5 },
    ];
    expect(render(LogList, { props: { entries: twice } }).body.match(/Hit\./g)).toHaveLength(2);
  });
});

describe('the shell log parts', () => {
  it('the column lists the log and offers Fold', () => {
    withLog(LINES);
    const html = render(LogRail).body;
    expect(html).toContain('data-testid="log-rail"');
    expect(html).toContain('Defeated a Forest Rat.');
    expect(html).toContain('>Fold<');
  });

  it('the folded row shows the newest line and the Log button, closed', () => {
    withLog(LINES);
    const html = render(LogTicker).body;
    expect(html).toContain('data-testid="log-ticker"');
    expect(html).toContain('Loot:');
    expect(html).not.toContain('Arrived at the Woods Edge.');
    expect(html).toMatch(/data-log-toggle[^>]*aria-expanded="false"|aria-expanded="false"[^>]*data-log-toggle/);
  });

  it('the drawer lists the log and offers Dock and Close', () => {
    withLog(LINES);
    const html = render(LogDrawer).body;
    expect(html).toContain('data-testid="log-drawer"');
    expect(html).toContain('Arrived at the Woods Edge.');
    expect(html).toContain('>Dock<');
    expect(html).toContain('>Close<');
  });

  it('the shell mounts the log outside the dev-only block, and the dev log inside it', () => {
    const app = readFileSync('src/ui/App.svelte', 'utf8');
    const devBlock = app.slice(app.lastIndexOf('{#if DEV}'));
    expect(devBlock).toContain('<DevLog />');
    const outside = app.slice(0, app.lastIndexOf('{#if DEV}'));
    // The rail takes `fold` (floor 0 keeps the column and no Fold, UI port U8).
    expect(outside).toMatch(/<LogRail( fold=\{[^}]*\})? \/>/);
    expect(outside).toContain('<LogTicker />');
    expect(outside).toContain('<LogDrawer />');
  });
});
