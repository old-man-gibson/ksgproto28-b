/**
 * The Active Skills card of the body's tool (UI port U7, a U4 and U5
 * defect): the old card printed `geneAbilityLines` and costed the card at
 * `geneAbilityLanded`; the rebuild's card priced every ability as a blow, so
 * a volley read "0 bludgeoning damage now". Rendered on the server with
 * every card drawn open (`tests/OpenTip.svelte`).
 */
import { render } from 'svelte/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Command, Kernel } from '../src/kernel';
import { fmt } from '../src/systems/items';
import { geneAbilityLanded, type GeneReads } from '../src/ui/geneLines';
import type { Chromosome } from '../src/systems/mutagens';
import { makeGame, patch } from './helpers';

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

vi.mock('../src/ui/components/Tip.svelte', async () => ({ default: (await import('./OpenTip.svelte')).default }));

const { default: ActiveSkills } = await import('../src/systems/combat/ActiveSkills.svelte');

afterEach(() => {
  page.kernel = null;
});

function wearing(id: string): Kernel {
  const g = makeGame({ seed: 4 });
  patch(g, (s) => {
    s.mutagens.chromosome.main = { id, quality: 'c' };
  });
  return g;
}

describe("the body's tool on its Active Skills card", () => {
  it('a volley says what it does instead of a price, and costs nothing', () => {
    page.kernel = wearing('asurendra_vashkara');
    const body = render(ActiveSkills).body;
    expect(body).toContain('Your telekinetic weapons make');
    expect(body).toContain('No damage of its own: each strike is a normal hit from that weapon');
    expect(body).not.toContain('damage now');
    // The card's mark carries no cost: the ability prices no blow (its own icon is a dagger).
    expect(body).toMatch(/class="mark dim[^"]*">🧬<\/span>/);
  });

  it('a priced blow reads its working and costs what it lands for', () => {
    const g = wearing('troll');
    page.kernel = g;
    const view = g.view().systems.mutagens as { stats: Record<string, number>; attrs: Record<string, number>; attrValues: Record<string, number>; state: { chromosome: Chromosome } };
    const r: GeneReads = { stats: view.stats, formulaAttr: (a) => view.attrs[a] ?? 0, attrValue: (a) => view.attrValues[a] ?? 0 };
    const landed = geneAbilityLanded(view.state.chromosome, r);
    const body = render(ActiveSkills).body;
    expect(landed).not.toBeNull();
    expect(body).toContain(`🗡️ ${fmt(landed!)}`);
    expect(body).toMatch(/\d\S* \w+ damage — /);
    expect(body).toContain('rewrite the centromere in the Chromosome panel to change it');
  });
});
