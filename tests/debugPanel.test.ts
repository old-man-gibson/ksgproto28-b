/**
 * The debug panel (UI port U11): a dev build only. The footer's switch opens
 * it; a production build has neither (the built bundle is checked by hand,
 * docs/UI.md, U11). The panel carries every tool of the old
 * `panels/DebugPanel.svelte`.
 */
import { readFileSync } from 'node:fs';
import type { Component } from 'svelte';
import { render } from 'svelte/server';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

/** Loading the page and every panel module takes seconds, more under parallel workers. */
const LOAD_MS = 120_000;

const footerOf = (html: string): string => (/<footer[\s\S]*?<\/footer>/.exec(html)?.[0] ?? '').replace(/<!--[\s\S]*?-->/g, '');
const textOf = (html: string): string => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

/** The old panel's buttons, by their words (the old "Favor" is spelt "Favour" here). */
const OLD_TOOLS = [
  'One of every item',
  'Give',
  'Every material, every grade',
  'All',
  'Set level',
  '+1k gold',
  '+1M gold',
  '+100 level XP',
  '+1k level XP',
  'Record every creature',
  'Open locked systems',
  'Charge 0%',
  'Charge 25%',
  'Charge 50%',
  'Charge 100%',
  'HP to 15%',
  'Statues to 99',
  'Go',
  'Favour',
  'All deities',
  'Unlock every word',
  'Master every word',
  'Open all psi axes',
  'Tier 4',
  'Tier 8',
  'Tier 12',
  'Clear every floor below',
  'Set every attribute',
  'Festival clock +1 day',
  'Festival token',
  'Learn / set',
  'Reset',
  'Learn all (canonical)',
  'Reset all',
  '+1k counters',
  'Prime everything',
  'Wire every edge',
  'Give all at grade',
  'Every grade',
  'Biomatter',
  'Give every nuclease',
  'Fuse all pairings',
];

describe('the footer switch', () => {
  let App: Component;
  beforeAll(async () => {
    App = (await import('../src/ui/App.svelte')).default;
  }, LOAD_MS);
  afterEach(() => vi.unstubAllEnvs());

  it('is in a dev build, beside the Forge; the panel is shut until it is pressed', () => {
    const footer = footerOf(render(App).body);
    expect(footer).toMatch(/<button type="button" class="link debug[^"]*" aria-pressed="false" data-testid="debug-toggle"/);
    expect(footer.indexOf('debug-toggle')).toBeLessThan(footer.indexOf('>Forge<'));
    expect(render(App).body).not.toContain('data-testid="debug-panel"');
  });

  it('is not in a production build, nor the Forge', () => {
    vi.stubEnv('DEV', false);
    const html = render(App).body;
    expect(html).not.toContain('debug-toggle');
    expect(html).not.toContain('debug-panel');
    expect(footerOf(html)).not.toContain('>Forge<');
  });

  it('keeps its size pressed: no rule of the pressed switch changes a box', () => {
    const css = readFileSync('src/ui/App.svelte', 'utf8');
    const pressed = css.slice(css.indexOf("button.debug[aria-pressed='true'] {"));
    expect(pressed.slice(0, pressed.indexOf('}'))).toMatch(/\{\s*text-decoration: underline;\s*$/);
  });
});

describe('the panel', () => {
  let DebugPanel: Component<{ onclose: () => void }>;
  beforeAll(async () => {
    DebugPanel = (await import('../src/ui/DebugPanel.svelte')).default as Component<{ onclose: () => void }>;
  }, LOAD_MS);

  it('has every tool of the old panel', () => {
    const html = render(DebugPanel, { props: { onclose: () => {} } }).body;
    const buttons = [...html.matchAll(/<button[^>]*>([\s\S]*?)<\/button>/g)].map((m) => textOf(m[1]));
    for (const tool of OLD_TOOLS) expect(buttons, tool).toContain(tool);
    expect(html).toContain('Centromere swaps settle at once');
    expect(html).toContain('data-testid="debug-note"');
  });

  it('stands over the page, fixed, so opening it moves no box of the game', () => {
    const css = readFileSync('src/ui/DebugPanel.svelte', 'utf8');
    const rule = css.slice(css.indexOf('.debug {'), css.indexOf('}', css.indexOf('.debug {')));
    expect(rule).toContain('position: fixed;');
    expect(rule).toContain('overflow-y: auto;');
    expect(rule).toContain('scrollbar-gutter: stable;');
    // A control that Tab scrolls into view keeps its whole ring inside the scroll.
    expect(rule).toContain('scroll-padding-block: calc(var(--ring-reach) + 1px);');
  });

  it("sits above the dev log's button, a tap high, so the footer's switch stays in reach while it is open", () => {
    const css = readFileSync('src/ui/DebugPanel.svelte', 'utf8');
    const rule = css.slice(css.indexOf('.debug {'), css.indexOf('}', css.indexOf('.debug {')));
    expect(rule).toContain('bottom: calc(var(--space-3) + var(--tap) + var(--space-2));');
    const devLog = readFileSync('src/ui/DevLog.svelte', 'utf8');
    expect(devLog).toMatch(/\.dev-log \{[^}]*bottom: var\(--space-3\);/);
    expect(readFileSync('src/ui/components/Button.svelte', 'utf8')).toContain('min-height: var(--tap);');
  });

  it('writes no state: every tool sends a command', () => {
    const source = readFileSync('src/ui/DebugPanel.svelte', 'utf8');
    expect(source).not.toMatch(/\bgame\.view\b|\.state\.\w+\s*=[^=]|localStorage|sessionStorage/);
  });
});
