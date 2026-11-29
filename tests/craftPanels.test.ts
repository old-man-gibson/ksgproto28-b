/**
 * The craft panels (UI port U7), rendered on the server over a kernel the
 * test builds, as `tests/magicPanels.test.ts` does: the Alembic and the
 * Satchel (old `panels/BenchPanel.svelte`, ordered bench, and the Satchel of
 * old `panels/EquipmentPanel.svelte`).
 */
import { render } from 'svelte/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Command, Kernel } from '../src/kernel';
import AlchemyPanel from '../src/systems/alchemy/AlchemyPanel.svelte';
import { composeBrew, effectLines, REAGENTS } from '../src/systems/alchemy';
import { forgetLayouts, rememberLayout, startBench, type Placement } from '../src/systems/benches';
import { bookFromView } from '../src/systems/cooking';
import CookBook from '../src/systems/cooking/CookBook.svelte';
import KitchenPanel from '../src/systems/cooking/KitchenPanel.svelte';
import ChromosomePanel from '../src/systems/mutagens/ChromosomePanel.svelte';
import { placeMutagen } from '../src/systems/mutagens';
import type { QualityTier } from '../src/systems/materials';
import { makeGame, patch, slice } from './helpers';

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
  forgetLayouts();
});

/** A game standing at The Alembics with every reagent stocked at Alchemy `level`. */
function atAlembic(level = 1): Kernel {
  const g = makeGame({ seed: 3 });
  patch(g, (slices) => {
    slices.world.spot = 'the_alembics';
    for (const id of Object.keys(REAGENTS)) slices.materials.stock[id] = { c: 3, a: 1 };
    slices.skills.skills.alchemy = { level, xp: 0 };
  });
  return g;
}

const lay = (...ids: string[]): Placement => Object.fromEntries(ids.map((id, i) => [`step${i + 1}`, { id, quality: 'c' as QualityTier }]));

describe('the Alembic (old BenchPanel, ordered bench)', () => {
  it('away from an Alembic it names the spots that have one, and the Satchel stands under it', () => {
    page.kernel = makeGame({ seed: 3 });
    const body = render(AlchemyPanel).body;
    expect(body).toContain('Brewing needs an Alembic: The Alembics');
    expect(body).toContain('⚗️ Satchel');
    expect(body).not.toContain('⚗️ Brew');
  });

  it('at an Alembic: the window title and text, the open steps, the next step and the idle well', () => {
    page.kernel = atAlembic(1);
    const body = render(AlchemyPanel).body;
    expect(body).toContain('⚗️ Alembic');
    expect(body).toContain('Alembic. Takes two to six reagents in order');
    expect(body).toContain('aria-label="First In"');
    expect(body).toContain('aria-label="Second"');
    // Steps three to six are not open at Alchemy 1: the old line names the next one.
    expect(body).toContain('🔒 Third at Alchemy 5');
    expect(body.match(/aria-label="Locked"/g)).toHaveLength(4);
    expect(body).toContain('Select a step to add a reagent. Steps are read left to right.');
    // Nothing laid out: the check's own reason, as the old preview printed it.
    expect(body).toContain('An alembic needs at least two reagents');
    expect(body).toContain('⚗️ Brew');
    expect(body).toContain('Keep going');
  });

  it('a laid-out sequence: the step numbers, held counts, the reading in the well, the preview lines', () => {
    page.kernel = atAlembic(1);
    rememberLayout('alchemy', lay('spring_water', 'mendroot'), null);
    const body = render(AlchemyPanel).body;
    expect(body).toContain('#1');
    expect(body).toContain('#2');
    const spec = composeBrew([
      { id: 'spring_water', quality: 'c' },
      { id: 'mendroot', quality: 'c' },
    ]);
    expect(body).toContain(`${spec.icon} ${spec.name}`);
    expect(body).toMatch(/Volatility \d\.\d\d/);
    expect(body).toMatch(/Potency \d\.\d\d/);
    expect(body).toContain('Worth about');
    for (const note of spec.notes) expect(body).toContain(note.replace(/&/g, '&amp;'));
  });

  it('a run underway: the bar, the clock, the count and Stop', () => {
    const g = atAlembic(1);
    page.kernel = g;
    rememberLayout('alchemy', lay('spring_water', 'mendroot'), null);
    expect(g.dispatch(startBench({ discipline: 'alchemy', placement: lay('spring_water', 'mendroot'), count: 3 })).ok).toBe(true);
    const body = render(AlchemyPanel).body;
    expect(body).toMatch(/⏳ \d+\.\ds · 0 \/ 3 done/);
    expect(body).toContain('⏹ Stop');
    expect(body).not.toContain('⚗️ Brew');
  });

  it('a single brew underway says only its clock', () => {
    const g = atAlembic(1);
    page.kernel = g;
    expect(g.dispatch(startBench({ discipline: 'alchemy', placement: lay('spring_water', 'mendroot'), count: 1 })).ok).toBe(true);
    const body = render(AlchemyPanel).body;
    expect(body).toMatch(/⏳ \d+\.\ds</);
    expect(body).not.toContain('done');
  });
});

describe('the Satchel (old EquipmentPanel)', () => {
  it("a flask's card lines are the old card's", () => {
    const spec = composeBrew([
      { id: 'spring_water', quality: 'c' },
      { id: 'mendroot', quality: 'c' },
    ]);
    const lines = effectLines(spec);
    for (const r of spec.restore) expect(lines).toContain(`💚 restores ${Math.round(r.amount)} ${r.resource}`);
    const bomb = composeBrew([
      { id: 'grain_spirit', quality: 'c' },
      { id: 'emberbloom', quality: 'c' },
      { id: 'emberbloom', quality: 'c' },
    ]);
    for (const s of bomb.strikes) expect(effectLines(bomb)).toContain(`💥 ${Math.round(s.power)} ${s.type}`);
  });

  it('lists the flasks with their use button, and the empty Satchel says so', () => {
    const g = atAlembic(1);
    page.kernel = g;
    expect(render(AlchemyPanel).body).toContain('No flasks. Brew them at an Alembic.');
    patch(g, (slices) => {
      slices.alchemy.flasks = [
        { steps: [{ id: 'spring_water', quality: 'c' }, { id: 'mendroot', quality: 'c' }] },
        { steps: [{ id: 'spring_water', quality: 'c' }, { id: 'mendroot', quality: 'c' }] },
      ];
    });
    const spec = composeBrew([
      { id: 'spring_water', quality: 'c' },
      { id: 'mendroot', quality: 'c' },
    ]);
    const body = render(AlchemyPanel).body;
    expect(body).toContain(`${spec.icon} ${spec.name} ×2`);
    expect(body).not.toContain('No flasks.');
  });
});

/** A game standing at the Granary Kitchens (the stove and the cutting board) with a pantry. */
function atKitchen(level = 1): Kernel {
  const g = makeGame({ seed: 5 });
  patch(g, (slices) => {
    slices.world.spot = 'granary_kitchens';
    for (const id of ['raw_meat', 'wild_onion', 'common_herb', 'cave_mushroom', 'rock_salt', 'iron_pot']) slices.materials.stock[id] = { c: 4, b: 1 };
    slices.skills.skills.cooking = { level, xp: 0 };
  });
  return g;
}

describe('the kitchen (old BenchPanel, cooking benches)', () => {
  it('away from a kitchen bench it names the spots, and the Book is a bench window', () => {
    page.kernel = makeGame({ seed: 5 });
    const body = render(KitchenPanel).body;
    expect(body).toContain('Cooking needs a kitchen bench:');
    expect(body).toContain('Granary Kitchens');
    expect(body).toContain("🔒 📒 Cook's Book at a cooking bench");
  });

  it('at the stove: the window title, the Book, the text, the cook length and the heat track', () => {
    page.kernel = atKitchen(1);
    const body = render(KitchenPanel).body;
    expect(body).toContain('🍳 Cooking Stove');
    expect(body).toContain("📒 Cook's Book");
    expect(body).toContain('Cooking Stove. Simmers two to four raw ingredients');
    expect(body).toContain('Cook for');
    for (const name of ['Quick simmer', 'Steady stew', 'Long braise']) expect(body).toContain(name);
    expect(body).toContain('Cook time, in units');
    expect(body).toContain('First Into the Pot');
    expect(body).toContain('enters at unit 0');
    expect(body).toContain('enters at unit 4');
    // A row the skill has not opened is drawn with its lock and its level.
    expect(body).toContain('opens at Cooking 8');
    expect(body).toContain('Outside time');
    expect(body).toContain('not cooked enough');
    expect(body).toContain('Click a row’s square to put an ingredient in it.');
    // A dish bench cooks one at a time: no batch buttons.
    expect(body).toContain('🍳 Cook');
    expect(body).not.toContain('Keep going');
  });

  it('a laid-out pot: the parts on the track, the dish and its grade ledger', () => {
    page.kernel = atKitchen(1);
    rememberLayout('cooking', { main: { id: 'raw_meat', quality: 'c' }, second: { id: 'wild_onion', quality: 'c' } }, null);
    patch(page.kernel!, (slices) => {
      slices.counters.counts['recipe:seared_stew'] = 1;
    });
    const body = render(KitchenPanel).body;
    expect(body).toMatch(/Fair Raw Meat|Fair [A-Z][a-z]+ Meat/);
    expect(body).toMatch(/×\d\.\d\d (cooked right|not cooked enough|overcooked)/);
    expect(body).toMatch(/units \(right: \d+(\.\d)?–\d+(\.\d)?\)/);
    expect(body).toContain('Meat cook time');
    // The ledger's closed line: the grade and the score.
    expect(body).toMatch(/aria-expanded="false"[^>]*>.*▸/s);
  });

  it('the cutting board: its well, its batch buttons and its verb', () => {
    const g = atKitchen(1);
    page.kernel = g;
    rememberLayout('preparing', {}, null);
    // The second tab: render picks the first bench here, so stand where the board is alone.
    patch(g, (slices) => {
      slices.world.spot = 'the_alembics';
    });
    const body = render(KitchenPanel).body;
    expect(body).toContain('🔪 Cutting Board');
    expect(body).toContain('Select a slot to fill it.');
    expect(body).toContain('🔪 Prepare');
    expect(body).toContain('Keep going');
    // The old window showed the Book at every bench of the cooking skill, the board included.
    expect(body).toContain("📒 Cook's Book</button>");
  });
});

describe("the Cook's Book (old lib/CookBook.svelte)", () => {
  it('a window with the summary, the legend, the grade letters and a section per bench', () => {
    const g = makeGame({ seed: 5 });
    page.kernel = g;
    const view = g.view().systems.cooking as { book: Parameters<typeof bookFromView>[0]; known: string[] };
    const body = render(CookBook, { props: { book: bookFromView(view.book), known: view.known, onclose: () => {} } }).body;
    expect(body).toContain("📒 Cook's Book");
    expect(body).toMatch(/\d+ of \d+ dishes made/);
    expect(body).toContain('Filled square: made at that grade.');
    for (const letter of ['F', 'E', 'D', 'C', 'B', 'A', 'S']) expect(body).toContain(`>${letter}</span>`);
    for (const bench of ['Cooking Stove', 'Open Grill', 'Clay Oven', 'Cold Counter']) expect(body).toContain(bench);
    // A dish whose card is unread and that was never made is a blank row.
    expect(body).toContain('aria-label="Not yet made"');
  });
});

describe('the Chromosome board (old ChromosomePanel) and the culture bench', () => {
  it('a bare body: the head, the capacity, the legend, the four arms in the old order, the bench away', () => {
    page.kernel = makeGame({ seed: 7 });
    const body = render(ChromosomePanel).body;
    expect(body).toContain('No main gene is slotted. Mutagens still route into this body.');
    expect(body).toMatch(/\d+\.\d \/ \d+\.\d capacity · gene \d+\.\d · mutagens \d+\.\d · cuts \d+\.\d/);
    expect(body).toContain('Select a socket to fill it, the centromere for a gene, a connection to establish · cut · restore.');
    const arms = ['✨ Special', '⚡ Active', '⚔️ Attacks', '🛡️ Defenses'].map((a) => body.indexOf(`>${a}</b>`));
    expect(arms.every((i) => i > 0)).toBe(true);
    expect([...arms].sort((x, y) => x - y)).toEqual(arms);
    expect(body).toContain('Nothing reaches this arm — no filled socket has a live path to its door.');
    expect(body).toContain('🧫 Culture Bench');
    expect(body).toContain('Stands at');
  });

  it("Vashkāra: the body's own capabilities as chips, and the volley's card lines", () => {
    const g = makeGame({ seed: 7 });
    patch(g, (s) => {
      s.mutagens.chromosome.main = { id: 'asurendra_vashkara', quality: 'c' };
    });
    page.kernel = g;
    const body = render(ChromosomePanel).body;
    expect(body).toContain('🤚 4 extra arms');
    expect(body).toContain('🌀 6 weapon slots attack by telekinesis instead of a hand');
    expect(body).not.toContain('· nothing reads this yet</span>');
    expect(body).toContain('⟳ every');
    expect(body).toContain('Your telekinetic weapons make');
    expect(body).toContain('No damage of its own: each strike is a normal hit from that weapon');
    expect(body).toContain('Fires from your combat rotation like any other active');
  });

  it('a routed mutagen: the route, its weight and what the arm delivers', () => {
    const g = makeGame({ seed: 7 });
    patch(g, (s) => {
      s.materials.stock.chill = { c: 2 };
    });
    // A new game opens the system with its starting kit (d and g to the centromere).
    expect(slice<{ unlocked: boolean }>(g, 'mutagens').unlocked).toBe(true);
    expect(g.dispatch(placeMutagen({ socket: 'd', id: 'chill', quality: 'c' })).ok).toBe(true);
    page.kernel = g;
    const body = render(ChromosomePanel).body;
    expect(body).toContain('Delivers');
    expect(body).toMatch(/1 route · ×\d\.\d\d/);
    expect(body).toContain('aria-label="socket d, Chill Mutation"');
    expect(body).toMatch(/Cold Res(istance|\.)?/);
  });

  it('at the Vivarium: the bench, its slot, the hint and the verb', () => {
    const g = makeGame({ seed: 7 });
    patch(g, (s) => {
      s.world.spot = 'the_vivarium';
    });
    page.kernel = g;
    const body = render(ChromosomePanel).body;
    expect(body).toContain('Culture Bench. Takes two copies of one gene or mutagen');
    expect(body).toContain('Put a gene or a mutagen on the bench.');
    expect(body).toContain('🧫 Refine');
    expect(body).not.toContain('Refine all');
  });
});
