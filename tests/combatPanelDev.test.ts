/**
 * Port U0 defect: the Combat panel's dev encounter picker (a monster list, a
 * level and Start) shipped in production builds. It is drawn only when
 * `import.meta.env.DEV` is true. Abandon stays in both builds.
 *
 * The panel reads the page's kernel through `src/ui/game.svelte`; this file
 * replaces that module with one over a kernel the test builds, as
 * `tests/desertPanels.test.ts` does.
 */
import { readFileSync } from 'node:fs';
import { render } from 'svelte/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Command, Kernel } from '../src/kernel';
import CombatPanel from '../src/systems/combat/CombatPanel.svelte';
import { makeGame } from './helpers';

const page = vi.hoisted(() => ({ kernel: null as Kernel | null }));

vi.mock('../src/ui/game.svelte', () => ({
  send: (command: Command) => page.kernel!.dispatch(command),
  viewOf: (system: { id: string }) => page.kernel!.view().systems[system.id],
  game: {
    get view() {
      return page.kernel!.view();
    },
  },
}));

afterEach(() => {
  vi.unstubAllEnvs();
  page.kernel = null;
});

function html(): string {
  page.kernel = makeGame({ seed: 1 });
  return render(CombatPanel).body;
}

describe('combat panel dev picker', () => {
  it('is drawn in a dev build', () => {
    vi.stubEnv('DEV', true);
    const body = html();
    expect(body).toContain('data-testid="combat-monster"');
    expect(body).toContain('data-testid="combat-level"');
    expect(body).toContain('>Start<');
    expect(body).toContain('>Abandon<');
  });

  it('is not drawn in a production build; Abandon is', () => {
    vi.stubEnv('DEV', false);
    const body = html();
    expect(body).not.toContain('combat-monster');
    expect(body).not.toContain('combat-level');
    expect(body).not.toContain('>Start<');
    expect(body).toContain('>Abandon<');
  });
});

describe('the hunt row (UI port U9, box sampling)', () => {
  it('lays out the hunt button’s line with no hunt at the place, one button tall', () => {
    // A new game stands on floor 0's first spot: no hunt there. The line is there all the same.
    const body = html();
    const row = body.slice(body.indexOf('data-testid="hunt-row"'));
    expect(row).toContain('data-testid="hunt-slot"');
    expect(row.indexOf('data-testid="hunt-slot"')).toBeLessThan(row.indexOf('hunt-rest-at'));
    const css = readFileSync('src/systems/combat/CombatPanel.svelte', 'utf8');
    const rule = css.slice(css.indexOf('.hunt-slot {'), css.indexOf('}', css.indexOf('.hunt-slot {')));
    expect(rule).toContain('flex: 0 0 100%;');
    expect(rule).toContain('min-height: max(var(--tap), calc(2 * var(--space-2) + 1.4em + 2px));');
  });
});
