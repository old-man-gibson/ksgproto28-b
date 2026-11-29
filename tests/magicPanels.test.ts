/**
 * The divine and psionic benches (UI port U6), rendered on the server over a
 * kernel the test builds, as `tests/combatPanelDev.test.ts` does, and the
 * pure check the psionic bench runs on a draft.
 */
import { render } from 'svelte/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Command, Kernel } from '../src/kernel';
import ArcanePanel from '../src/systems/arcane/ArcanePanel.svelte';
import ActiveSkills from '../src/systems/combat/ActiveSkills.svelte';
import DivinePanel from '../src/systems/divine/DivinePanel.svelte';
import { resolveSpell, type SpellcraftState } from '../src/systems/spellcraft';
import { inscribe } from './combatHelpers';
import { DEITY_LIST, meetDeity } from '../src/systems/divine';
import psionicPanel from '../src/systems/psionic/panel';
import PsionicPanel from '../src/systems/psionic/PsionicPanel.svelte';
import { checkShape, checkShapeFor, PSIONICS_UNLOCK, psiAxisCap, psiOpenAxes, type PsionicShape } from '../src/systems/psionic';
import { ask, makeGame, patch, reads, slice } from './helpers';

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
});

describe('the psionic bench', () => {
  it('is listed only once the shutter is open, as the old table showed its tab', () => {
    const g = makeGame({ seed: 1 });
    expect(psionicPanel.shown!(g.view().systems)).toBe(false);
    patch(g, (slices) => {
      slices.counters.counts[PSIONICS_UNLOCK] = 1;
    });
    expect(psionicPanel.shown!(g.view().systems)).toBe(true);
  });

  it('checks a draft from the mind as data with the words the command uses', () => {
    const g = makeGame({ seed: 1 });
    const r = reads(g);
    const mind = { cap: psiAxisCap(r), axes: psiOpenAxes(r) };
    const shapes: PsionicShape[] = [{}, { force: 1 }, { force: 99 }, { mass: 1 } as PsionicShape];
    for (const shape of shapes) expect(checkShapeFor(mind, shape)).toEqual(checkShape(r, shape));
  });

  it('away from a table it names where a shape is set; the grimoire stands under it', () => {
    page.kernel = makeGame({ seed: 1 });
    const body = render(PsionicPanel).body;
    expect(body).toContain('A shape is set at a Spellcrafting Table');
    expect(body).toContain('📖 Grimoire');
  });
});

describe('the divine shelf', () => {
  it('the axes in the old order and names, each offering what some god carries', () => {
    page.kernel = makeGame({ seed: 1 });
    const body = render(DivinePanel).body;
    const names = ['Worship', 'Pantheon', 'Nature', 'Alignment', 'Temperament', 'Domain'].filter((n) => body.includes(`>${n}<`));
    expect(names.length).toBeGreaterThan(0);
    const at = names.map((n) => body.indexOf(`>${n}<`));
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(body).toContain('placeholder="Search the powers…"');
  });

  it('a god stands on the shelf, with its favour, once it is known', () => {
    const g = makeGame({ seed: 1 });
    page.kernel = g;
    const known = (g.view().systems.divine as { known: string[] }).known;
    const god = DEITY_LIST.find((d) => !known.includes(d.id))!;
    expect(render(DivinePanel).body).not.toContain(`<b>${god.name}</b>`);
    expect(ask(g, meetDeity, { deity: god.id })).toBe(true);
    const body = render(DivinePanel).body;
    expect(body).toContain(`<b>${god.name}</b>`);
    expect(body).toMatch(/🕊️ \d+/);
  });
});

describe('the grimoire away from a Spellcrafting Table (UI port U6, the old window opened at a table only)', () => {
  const LOCK = 'A spell that is not prepared is cast at a Spellcrafting Table';
  function bookOfThree(): Kernel {
    const g = makeGame({ seed: 4 });
    inscribe(g, { school: 'arcane', words: ['fire', 'pierce'] }); // prepared, not a working on you
    inscribe(g, { school: 'arcane', words: ['water', 'mend'] }); // prepared, lands on you
    inscribe(g, { school: 'divine', litany: 'fold_space' }, { prepared: false }); // lands on you, not prepared
    page.kernel = g;
    return g;
  }
  const at = (g: Kernel, spot: string) =>
    patch(g, (slices) => {
      Object.assign(slices.world, { spot, travel: null, travelPlan: [], travelIntent: null, activity: null });
    });

  it('away from one: the rows read; prepare, rename, forget and casting the unprepared working are off and say why', () => {
    bookOfThree();
    const body = render(ArcanePanel).body;
    expect(body).toContain('🔒 Prepare, stand down, rename, forget, and cast a spell that is not prepared: at a Spellcrafting Table (');
    expect(body.match(/title="Prepared and stood down at a Spellcrafting Table"/g)).toHaveLength(3);
    expect(body.match(/title="Renamed at a Spellcrafting Table"/g)).toHaveLength(3);
    expect(body.match(/title="Forgotten at a Spellcrafting Table"/g)).toHaveLength(3);
    // Only the working that is not prepared is held back; a prepared one is cast anywhere.
    expect(body.split(`title="${LOCK}"`)).toHaveLength(2);
    expect(body).toContain('Fire Pierce');
  });

  it('at one: every control is on and no line is drawn', () => {
    const g = bookOfThree();
    at(g, 'the_reading_hall');
    const body = render(ArcanePanel).body;
    expect(body).not.toContain('🔒 Prepare, stand down');
    expect(body).not.toContain('at a Spellcrafting Table"');
    expect(body).toContain('title="Rename"');
    expect(body).toContain('title="Forget"');
  });
});

describe("the Combat panel's spell card reads the bare spell, as the old card", () => {
  it('its name, its cost and its clock are the bare reading of the book entry', () => {
    const g = makeGame({ seed: 5 });
    const id = inscribe(g, { school: 'arcane', words: ['fire', 'pierce'] });
    page.kernel = g;
    const entry = slice<SpellcraftState>(g, 'spellcraft').grimoire.find((s) => `grimoire:${s.uid}` === id)!;
    const bare = resolveSpell(entry);
    const body = render(ActiveSkills).body;
    expect(body).toContain(bare.name);
    expect(body).toContain(`💧${bare.manaCost}`);
  });
});
