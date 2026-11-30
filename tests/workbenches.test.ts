/**
 * The Location panel's Workbenches list (UI port U7c): the old
 * `panels/LocationPanel.svelte` "🛠️ Workbenches" (a button per bench the
 * room shows, its icon, its name and "<discipline> · Lv n"; the spellcrafting
 * table's schools) over the old `lib/navigation.ts` `visibleBenches`. Rendered
 * on the server over a kernel the test builds, as `tests/desertPanels.test.ts`
 * renders the Location panel. A button sends the shell a request for the
 * bench's panel at that bench; the Kitchen opens at the bench asked for, as
 * the old opened that bench's window.
 */
import { readFileSync } from 'node:fs';
import { render } from 'svelte/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Command, Kernel } from '../src/kernel';
import KitchenPanel from '../src/systems/cooking/KitchenPanel.svelte';
import {
  benchAsked,
  clearPanelRequest,
  fulfilPanelRequest,
  openPanelNow,
  openPanelOnArrival,
  panelRequest,
  queuedOnArrival,
  takeBenchAsked,
} from '../src/ui/panelRequest.svelte';
import { gameAt, setCounters } from './worldHelpers';

const page = vi.hoisted(() => ({ kernel: null as Kernel | null }));

vi.mock('../src/ui/game.svelte', () => ({
  send: (command: Command) => page.kernel!.dispatch(command),
  viewOf: (system: { id: string }) => page.kernel!.view().systems[system.id],
  onGameEvent: () => () => {},
  game: {
    get view() {
      return page.kernel!.view();
    },
  },
}));

afterEach(() => {
  page.kernel = null;
  clearPanelRequest();
  benchAsked.panel = null;
  benchAsked.bench = null;
});

function at(spot: string, counters: Record<string, number> = {}): Kernel {
  const k = gameAt(3, spot);
  setCounters(k, counters);
  page.kernel = k;
  return k;
}

describe('a bench button asks the shell for the bench at its panel', () => {
  it('now: the shell hands the bench to the panel it opens, once', () => {
    openPanelNow('cooking', 'preparing');
    expect(panelRequest).toMatchObject({ panel: 'cooking', at: null, bench: 'preparing' });
    fulfilPanelRequest();
    expect(panelRequest).toMatchObject({ panel: null, bench: null });
    expect(takeBenchAsked('alchemy')).toBeNull();
    expect(takeBenchAsked('cooking')).toBe('preparing');
    expect(takeBenchAsked('cooking')).toBeNull();
  });

  it('on arrival: the bench rides with the request; a dropped request drops it', () => {
    openPanelOnArrival('cooking', 'base_kitchen', 'bench:baking', 'baking');
    expect(queuedOnArrival('base_kitchen', 'bench:baking')).toBe(true);
    expect(panelRequest.bench).toBe('baking');
    clearPanelRequest();
    expect(panelRequest.bench).toBeNull();
    fulfilPanelRequest();
    expect(takeBenchAsked('cooking')).toBeNull();
  });

  it('the Kitchen opens at the bench asked for, else at the first bench of the room', () => {
    const k = at('granary_kitchens', { 'flag:unlock_prep': 1 });
    void k;
    const selected = () => /aria-selected="true"[^>]*>([\s\S]*?)<\/button>/.exec(render(KitchenPanel).body)?.[1].replace(/<!--[\s\S]*?-->/g, '').trim();
    expect(selected()).toBe('🍳 Cooking Stove');
    openPanelNow('cooking', 'preparing');
    fulfilPanelRequest();
    expect(selected()).toBe('🔪 Cutting Board');
  });

  it('the map card sends its bench with Open, Go & open and On arrival (U2 opened the Kitchen at its first tab)', () => {
    const card = readFileSync('src/systems/atlas/MapCard.svelte', 'utf8');
    expect(card).toContain('openPanelNow(panel, bench)');
    expect(card).toContain('openPanelOnArrival(panel, spotId, `bench:${bench}`, bench)');
    expect(card).toContain('openPanelOnArrival(BENCH_PANELS[bench], spotId, `bench:${bench}`, bench)');
  });
});
