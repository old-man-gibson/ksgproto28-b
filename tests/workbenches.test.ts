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
import LocationPanel from '../src/systems/world/LocationPanel.svelte';
import { travelTo } from '../src/systems/world';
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
import { patch } from './helpers';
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

/** The text of each bench button of the Workbenches list, whitespace folded. */
function benches(): string[] {
  const html = render(LocationPanel).body;
  const list = /data-testid="location-benches"[\s\S]*?<\/div>/.exec(html)?.[0] ?? '';
  return [...list.matchAll(/<button[^>]*>([\s\S]*?)<\/button>/g)].map((m) =>
    m[1].replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
  );
}

function at(spot: string, counters: Record<string, number> = {}): Kernel {
  const k = gameAt(3, spot);
  setCounters(k, counters);
  page.kernel = k;
  return k;
}

describe('the Workbenches list (old LocationPanel)', () => {
  it('the Granary Kitchens: the stove alone while the prep shutter is shut, with the discipline and the skill level', () => {
    at('granary_kitchens');
    expect(render(LocationPanel).body).toContain('🛠️ Workbenches');
    expect(benches()).toEqual(['🍳 Cooking Stove Cooking · Lv 0']);
  });

  it('the prep shutter open: the Cutting Board joins, under its own discipline at the cooking level', () => {
    const k = at('granary_kitchens', { 'flag:unlock_prep': 1 });
    patch(k, (slices) => {
      slices.skills.skills.cooking = { level: 7, xp: 0 };
    });
    expect(benches()).toEqual(['🍳 Cooking Stove Cooking · Lv 7', '🔪 Cutting Board Preparing · Lv 7']);
  });

  it('the Reading Hall: the spellcrafting table with its schools, Psionic once the psionics shutter is open', () => {
    at('the_reading_hall');
    expect(benches()).toEqual(['🔮 Spellcrafting Table Arcane · Divine']);
    at('the_reading_hall', { 'flag:unlock_psionics': 1 });
    expect(benches()).toEqual(['🔮 Spellcrafting Table Arcane · Divine · Psionic']);
  });

  it('a bench behind a shut shutter stays out of the room: no list at all where it stands alone', () => {
    at('the_long_bench');
    expect(render(LocationPanel).body).not.toContain('🛠️ Workbenches');
    at('the_long_bench', { 'flag:unlock_runecarving': 1 });
    expect(benches()).toEqual(['💎 Rune Table Runecarving · Lv 0']);
    const k = at('the_vivarium');
    expect(benches()).toEqual([]);
    patch(k, (slices) => {
      slices.mutagens.unlocked = true;
      slices.skills.skills.geneshaping = { level: 3, xp: 0 };
    });
    setCounters(k, { 'flag:unlock_genes': 1 });
    expect(benches()).toEqual(['🧫 Culture Bench Geneshaping · Lv 3']);
  });

  it('a room with two benches of two panels: the Alembics, the Alembic and the Cutting Board', () => {
    // The old alphalocks case: the Alembics show the Alembic alone while the prep shutter is shut.
    at('the_alembics');
    expect(benches()).toEqual(['⚗️ Alembic Alchemy · Lv 0']);
    at('the_alembics', { 'flag:unlock_prep': 1 });
    expect(benches()).toEqual(['⚗️ Alembic Alchemy · Lv 0', '🔪 Cutting Board Preparing · Lv 0']);
  });

  it('no bench here, and none drawn while walking (the old drew the room only while standing; UI port U9e keeps its room)', () => {
    at('granary_gate');
    expect(render(LocationPanel).body).not.toContain('🛠️ Workbenches');
    const k = at('granary_kitchens');
    expect(benches()).toEqual(['🍳 Cooking Stove Cooking · Lv 0']);
    expect(k.dispatch(travelTo({ to: 'granary_gate' })).ok).toBe(true);
    // Walking, the list of the place left keeps its room: laid out, not drawn, inert (tests/reservedBoxes.test.ts).
    const walking = render(LocationPanel).body.replace(/<!--[\s\S]*?-->/g, '');
    const tags = [/<h2[^>]*>(?=🛠️ Workbenches<\/h2>)/, /<div class="card benches[^>]*data-testid="location-benches"[^>]*>/].map((re) => re.exec(walking)?.[0] ?? '');
    for (const tag of tags) {
      expect(tag).toMatch(/class="[^"]*\baway\b/);
      expect(tag).toMatch(/\binert=""/);
    }
  });
});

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
    const panel = readFileSync('src/systems/world/LocationPanel.svelte', 'utf8');
    expect(panel).toContain('openPanelNow(BENCH_PANELS[b.bench], b.bench)');
  });
});
