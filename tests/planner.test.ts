/**
 * The position planner and the loadouts row (UI port U6), rendered on the
 * server over a kernel the test builds, as `tests/combatPanelDev.test.ts`
 * does. The old planner's tests were DOM tests of the overlay stack
 * (`plannerFold.dom.test.ts`) and the phone's pick path
 * (`touchPaths.dom.test.ts`): the overlay stack and the finger path are not
 * ported (the phone, U10).
 */
import { render } from 'svelte/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Command, Kernel } from '../src/kernel';
import CombatPanel from '../src/systems/combat/CombatPanel.svelte';
import { setRotation } from '../src/systems/combat';
import { MARTIAL_UNLOCK, saveLoadout, setSlotted } from '../src/systems/martial';
import LoadoutsRow from '../src/systems/martial/LoadoutsRow.svelte';
import MartialPlanner from '../src/systems/martial/MartialPlanner.svelte';
import { plannerPrefs } from '../src/systems/martial/plannerPrefs.svelte';
import { learn } from './combatHelpers';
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
  plannerPrefs.open = false;
  plannerPrefs.families = [];
});

function fighter(unlocked: boolean): Kernel {
  const g = makeGame({ seed: 3 });
  learn(g, 'gather');
  learn(g, 'heavy_blow');
  learn(g, 'sidestep');
  if (unlocked) {
    patch(g, (slices) => {
      slices.counters.counts[MARTIAL_UNLOCK] = 1;
    });
  }
  page.kernel = g;
  return g;
}

describe('the position planner', () => {
  it('stands on the Combat panel once the martial shutter is open, folded', () => {
    fighter(false);
    expect(render(CombatPanel).body).not.toContain('Position Planner');
    fighter(true);
    const body = render(CombatPanel).body;
    expect(body).toContain('🕸️ Position Planner');
    expect(body).not.toContain('In the plan');
  });

  it('unfolded: the graph, every known position, the plan in rotation order with its slots', () => {
    const g = fighter(true);
    g.dispatch(setRotation({ order: ['technique:sidestep', 'technique:gather', 'technique:heavy_blow'] }));
    plannerPrefs.open = true;
    const body = render(MartialPlanner).body;
    expect(body).toContain('data-testid="position-graph"');
    expect(body).toContain('In the plan');
    expect(body).toMatch(/3\/\d+ slots/);
    const order = ['Sidestep', 'Gather', 'Heavy Blow'].map((name) => body.indexOf(name, body.indexOf('data-testid="plan-list"')));
    expect(order.every((at) => at > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(body).toContain('Tap a move or a position on the graph, or a move in the plan, to read it.');
  });

  it('a benched move leaves the plan and stays on the graph', () => {
    const g = fighter(true);
    expect(g.dispatch(setSlotted({ technique: 'heavy_blow', on: false })).ok).toBe(true);
    plannerPrefs.open = true;
    const body = render(MartialPlanner).body;
    const list = body.slice(body.indexOf('data-testid="plan-list"'));
    expect(list).not.toContain('Heavy Blow');
    expect(body).toMatch(/class="edge benched/);
  });

  it('an unknown move of no family is on the graph as not yet learned; a group lens adds its own', () => {
    fighter(true);
    plannerPrefs.open = true;
    const plain = render(MartialPlanner).body;
    expect(plain).toMatch(/class="reflex locked/);
    expect(plain).toContain('<title>Weapon Drop: from anywhere → Off Balance</title>');
    plannerPrefs.families = ['unarmed'];
    const lens = render(MartialPlanner).body;
    expect((lens.match(/ locked /g) ?? []).length).toBeGreaterThanOrEqual((plain.match(/ locked /g) ?? []).length);
  });
});

describe('the loadouts row', () => {
  it('is drawn once the shutter is open, with a chip per saved plan', () => {
    const g = fighter(false);
    expect(render(LoadoutsRow).body).not.toContain('Loadouts:');
    fighter(true);
    expect(render(LoadoutsRow).body).toContain('Loadouts:');
    expect(page.kernel!.dispatch(saveLoadout({ name: 'duel' })).ok).toBe(true);
    const body = render(LoadoutsRow).body;
    expect(body).toContain('>duel<');
    expect(body).toContain('Save current');
    expect(g).toBeTruthy();
  });
});
