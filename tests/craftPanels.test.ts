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
import type { QualityTier } from '../src/systems/materials';
import { makeGame, patch } from './helpers';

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
