/**
 * The Rune Table's cards (UI port U7b), rendered on the server with every
 * card drawn open (`tests/OpenTip.svelte`): a cell's card from its mark, the
 * preview's card and the carved pile's cards hold the old card lines.
 */
import { render } from 'svelte/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Command, Kernel } from '../src/kernel';
import { forgetLayouts, rememberLayout, type Placement } from '../src/systems/benches';
import { fmt, pct } from '../src/systems/items';
import type { QualityTier } from '../src/systems/materials';
import { benchReadsOf, composeCarved, previewCarve, RUNECARVING, RUNECARVING_UNLOCK, type RunecarvingView } from '../src/systems/runecarving';
import { makeGame, patch, reads } from './helpers';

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

const { default: RunesPanel } = await import('../src/systems/runecarving/RunesPanel.svelte');

afterEach(() => {
  page.kernel = null;
  forgetLayouts();
});

const at = (id: string, quality: QualityTier) => ({ id, quality });

function atTable(): Kernel {
  const g = makeGame({ seed: 6 });
  patch(g, (s) => {
    s.counters.counts[RUNECARVING_UNLOCK] = 1;
    s.world.spot = 'the_long_bench';
    s.skills.skills.runecarving = { level: 12, xp: 0 };
    s.materials.stock.runestone_blank = { b: 1 };
    s.materials.stock.bronze_chisel = { c: 1 };
    s.runecarving.carved = [{ patterns: ['pattern_edge'], stone: at('runestone_blank', 'c'), adornments: [] }];
  });
  return g;
}

/** The text of every open card, in page order, tags dropped. */
const cards = (body: string): string[] =>
  [...body.matchAll(/<span class="card[^"]*" role="tooltip">([\s\S]*?)<\/span>(?=<!--|\s|<\/|$)/g)].map((m) =>
    m[1]
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
  );

describe('the Rune Table cards', () => {
  it("a placed piece's card and an empty slot's, the preview's card and the pile card", () => {
    const g = atTable();
    page.kernel = g;
    const layout: Placement = { slab: at('runestone_blank', 'b'), rune1: at('pattern_edge', 'c'), tool: at('bronze_chisel', 'c') };
    rememberLayout(RUNECARVING.id, layout, null);
    const all = cards(render(RunesPanel).body);
    const text = all.join(' | ');
    // The slab's card from its mark.
    expect(text).toContain('Rune Slab Fine · ×1.6 strength Scales everything cut into it');
    // The tool's card.
    expect(text).toContain('Carving Tool Fair · ×1 strength Tool: needed for the cut, never used up A better tool lowers the chance the slab splits');
    // An empty station's card.
    expect(text).toContain('Inlay Optional · select to fill');
    // The cut's card reads the slab under it: Fine.
    expect(text).toContain('First Rune Carving pattern, Runecarving 12.');
    expect(text).toContain('On a Fine slab:');
    // The preview's card: the rune, the contexts it works in (the Edge does nothing in armor), the split sentence, its worth.
    const check = previewCarve(benchReadsOf(reads(g)), layout);
    const rune = composeCarved(check.preview!);
    const preview = all.find((c) => c.includes('Worth about'))!;
    expect(preview).toContain(`${rune.icon} ${rune.name}`);
    expect(preview).toContain('⚔️ In a weapon:');
    expect(preview).toContain('💍 In an accessory:');
    expect(preview).not.toContain('🛡️ In armor:');
    expect(preview).toContain(`💥 ${pct(check.failure!)} chance the slab splits`);
    expect(preview).toContain(`Worth about ${fmt(rune.value)} gold`);
    // The pile card of the carving held.
    const held = (g.view().systems.runecarving as RunecarvingView).carved[0];
    const pile = all.find((c) => c.includes('1 cut · Fair slab'))!;
    expect(pile.startsWith(`${held.icon} ${held.name}`)).toBe(true);
    expect(pile).toContain(`⚔️ ${held.effects[0].text}`);
    expect(pile).not.toContain('🛡️');
  });
});
