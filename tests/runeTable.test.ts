/**
 * The Rune Table (UI port U7b): the carving bench of the old
 * `panels/BenchPanel.svelte` (the window the old Location panel opened at a
 * Rune Table), rendered on the server over a kernel the test builds, as
 * `tests/craftPanels.test.ts` does; the card lines of `runecarving/bench.ts`
 * (old `describePiece`, the option cards, `stockNote`, the preview card,
 * the carved pile's card, `startingLayout`); the view fields they read. The
 * navigation's shutter is in `tests/runecarving.test.ts`.
 */
import { render } from 'svelte/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Command, Kernel } from '../src/kernel';
import { forgetLayouts, openSlots, rememberLayout, type Placement, type SlotDef } from '../src/systems/benches';
import { fmt, pct } from '../src/systems/items';
import { MATERIALS, type QualityTier } from '../src/systems/materials';
import {
  adornmentEffectAt,
  benchReadsOf,
  carveRune,
  composeCarved,
  describeRuneEffect,
  patternEffectAt,
  previewCarve,
  RUNE_PATTERNS,
  RUNECARVING,
  RUNECARVING_UNLOCK,
  type RunecarvingView,
} from '../src/systems/runecarving';
import {
  carvedCard,
  emptyCard,
  pickOptions,
  pieceCard,
  previewCard,
  startingPlacement,
  stationName,
  stockNote,
} from '../src/systems/runecarving/bench';
import RunesPanel from '../src/systems/runecarving/RunesPanel.svelte';
import type { SkillsState } from '../src/systems/skills';
import { makeGame, patch, reads, slice } from './helpers';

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

const at = (id: string, quality: QualityTier) => ({ id, quality });
const view = (g: Kernel) => g.view().systems.runecarving as RunecarvingView;
const slotOf = (id: string): SlotDef => RUNECARVING.slots.find((s) => s.id === id)!;

/** The shutter open, standing at The Long Bench at Runecarving `level`, with stock for every station. */
function atTable(level = 1): Kernel {
  const g = makeGame({ seed: 5 });
  patch(g, (s) => {
    s.counters.counts[RUNECARVING_UNLOCK] = 1;
    s.world.spot = 'the_long_bench';
    s.skills.skills.runecarving = { level, xp: 0 };
    const stock = s.materials.stock;
    stock.runestone_blank = { c: 3, b: 1 };
    stock.warm_slime_gel = { c: 2 };
    stock.ochre_pigment = { d: 2 };
    stock.cut_garnet = { b: 2, c: 1 };
    stock.bronze_chisel = { c: 1 };
  });
  return g;
}

describe('the Rune Table panel (old BenchPanel, the carving bench)', () => {
  it('away from a Rune Table: the window title, the bench text and the spots that hold one', () => {
    const g = makeGame({ seed: 5 });
    patch(g, (s) => {
      s.counters.counts[RUNECARVING_UNLOCK] = 1;
    });
    page.kernel = g;
    const body = render(RunesPanel).body;
    expect(body).toContain('💎 Rune Table');
    expect(body).toContain(`Runecarving · Lv ${view(g).level}`);
    expect(body).toContain(RUNECARVING.desc!);
    expect(body).toContain('Stands at: The Long Bench');
    expect(body).not.toContain('Showing effects in a');
    expect(body).not.toContain('💎 Carve');
    // The step-3 shut line is gone: the navigation leaves the panel out instead.
    expect(body).not.toContain('unlock_runecarving');
  });

  it('at the table: the context switch, the slab and its stations, the next cut, the idle well, the reason, Carve and Clear', () => {
    page.kernel = atTable(1);
    const body = render(RunesPanel).body;
    expect(body).toContain('Showing effects in a');
    for (const label of ['⚔️ weapon', '🛡️ armor', '💍 accessory']) expect(body).toContain(label);
    // Weapon first: most runes end up in a weapon.
    expect(body.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(body).toMatch(/aria-pressed="true">(<!---->)?⚔️ weapon/);
    for (const name of ['First Rune', 'Rune Slab', 'Inlay', 'Color', 'Adornment', 'Second Adornment', 'Carving Tool']) {
      expect(body).toContain(`aria-label="${name}"`);
      expect(body).toContain(`aria-label="About ${name}"`);
    }
    expect(body).not.toContain('aria-label="Second Rune"');
    for (const cap of ['inlay', 'color', 'adornment', 'carving tool']) expect(body).toMatch(new RegExp(`class="cap[^"]*">${cap}<`));
    expect(body).toMatch(/class="slab-label[^"]*">Rune Slab</);
    expect(body).toContain('🔒 Second Rune at Runecarving 10');
    expect(body).toContain('Select a slot to fill it.');
    // Nothing laid out: the check's own reason, on the preview line and on the locked Carve.
    expect(body).toContain('No rune chosen to carve');
    expect(body).toContain('title="No rune chosen to carve"');
    expect(body).toContain('💎 Carve');
    expect(body).toMatch(/>\s*Clear\s*</);
    // Sale, discard and sockets are the Inventory panel's and the gear windows' (U5), as the old Equipment tab's.
    expect(body).not.toContain('Loose runes');
    expect(body).not.toContain('Rune slots');
    expect(body).not.toContain('Discard');
    expect(body).not.toContain('Carved and unsocketed');
  });

  it('the cuts open with the skill: the second at 10, the third at 25, then no locked line', () => {
    page.kernel = atTable(10);
    let body = render(RunesPanel).body;
    expect(body).toContain('aria-label="Second Rune"');
    expect(body).not.toContain('aria-label="Third Rune"');
    expect(body).toContain('🔒 Third Rune at Runecarving 25');
    page.kernel = atTable(25);
    body = render(RunesPanel).body;
    expect(body).toContain('aria-label="Third Rune"');
    expect(body).not.toContain('🔒');
  });

  it('a laid-out bench: the preview line with the split chance, no "known work"', () => {
    const g = atTable(1);
    page.kernel = g;
    const layout: Placement = {
      slab: at('runestone_blank', 'c'),
      rune1: at('pattern_might', 'c'),
      gem1: at('cut_garnet', 'b'),
      gem2: at('cut_garnet', 'b'),
      tool: at('bronze_chisel', 'c'),
    };
    rememberLayout(RUNECARVING.id, layout, null);
    const body = render(RunesPanel).body;
    const check = previewCarve(benchReadsOf(reads(g)), layout);
    expect(check.ok).toBe(true);
    const rune = composeCarved(check.preview!);
    expect(body).toContain(`${rune.icon} ${rune.name}`);
    // The old `pct`, one decimal: not rounded to a whole percent.
    expect(body).toContain(`💥 ${pct(check.failure!)}`);
    expect(body).not.toContain('known work');
    expect(body).not.toContain('title="No rune chosen to carve"');
  });

  it('a named work reads "known work"', () => {
    page.kernel = atTable(1);
    rememberLayout(RUNECARVING.id, { slab: at('runestone_blank', 'c'), rune1: at('pattern_warding', 'c'), inlay: at('warm_slime_gel', 'c') }, null);
    const body = render(RunesPanel).body;
    expect(body).toContain('🔥 Hearthward');
    expect(body).toContain('known work');
  });

  it('the carved pile: the old line and a square per carving, under the buttons', () => {
    const g = atTable(1);
    patch(g, (s) => {
      s.runecarving.carved = [{ patterns: ['pattern_might', 'pattern_warding'], stone: at('runestone_blank', 'b'), adornments: [] }];
    });
    page.kernel = g;
    const body = render(RunesPanel).body;
    expect(body).toContain('Carved and unsocketed: socket them from the Equipment or Inventory panel.');
    expect(body).toContain(`aria-label="${view(g).carved[0].name}"`);
    expect(body.indexOf('Carved and unsocketed')).toBeGreaterThan(body.indexOf('💎 Carve'));
  });
});

describe('what the bench opens with (old startingLayout)', () => {
  it('the layout last left, the open slots only', () => {
    const from: Placement = { slab: at('runestone_blank', 'c'), rune1: at('pattern_might', 'c'), rune2: at('pattern_warding', 'c') };
    expect(startingPlacement(from, view(atTable(1)).open)).toEqual({ slab: from.slab, rune1: from.rune1 });
    expect(startingPlacement(from, view(atTable(10)).open)).toEqual(from);
    expect(startingPlacement(undefined, view(atTable(1)).open)).toEqual({});
  });

  it('a closed slot left on the bench locks it: the bench check refuses the layout, and the panel draws no cell to empty', () => {
    // Step 3's panel opened with the recalled layout whole; a layout left at
    // Runecarving 10 and recalled below it (a prestige) could not be carved.
    const g = atTable(1);
    const kept: Placement = { slab: at('runestone_blank', 'c'), rune1: at('pattern_might', 'c') };
    const left: Placement = { ...kept, rune2: at('pattern_warding', 'c') };
    expect(previewCarve(benchReadsOf(reads(g)), left)).toEqual({ ok: false, reason: 'Slot locked' });
    expect(g.dispatch(carveRune({ placement: left })).ok).toBe(false);
    expect(previewCarve(benchReadsOf(reads(g)), startingPlacement(left, view(g).open)).ok).toBe(true);
    page.kernel = g;
    rememberLayout(RUNECARVING.id, left, null);
    const body = render(RunesPanel).body;
    expect(body).not.toContain('Slot locked');
    expect(body).toContain(composeCarved({ patterns: ['pattern_might'], stone: kept.slab!, adornments: [] }).name);
    expect(slice<SkillsState>(g, 'skills').skills.runecarving.xp).toBe(0);
  });
});

describe('the cards (old describePiece, the option cards, the preview card, the pile card)', () => {
  const open10 = openSlots(RUNECARVING, 10);

  it("a cut's card: its text, its worth on the slab under it in the context, and the repeat line", () => {
    const bench: Placement = { slab: at('runestone_blank', 'b'), rune1: at('pattern_might', 'c'), rune2: at('pattern_might', 'c') };
    const card = pieceCard(slotOf('rune1'), bench.rune1!, bench, open10, 'armor');
    const p = RUNE_PATTERNS.pattern_might;
    expect(card).toEqual({
      head: `${p.icon} ${p.name}`,
      sub: 'First Rune',
      lines: [p.desc, `On a Fine slab: ${describeRuneEffect(patternEffectAt('pattern_might', 'b', 'armor', 2))}`, 'Cut 2×: the copies add up, with a small bonus on top'],
    });
    // One copy, no slab: read on a Fair slab, no repeat line.
    const lone = pieceCard(slotOf('rune1'), at('pattern_might', 'c'), { rune1: at('pattern_might', 'c') }, open10, 'weapon');
    expect(lone.lines).toEqual([p.desc, `On a Fair slab: ${describeRuneEffect(patternEffectAt('pattern_might', 'c', 'weapon', 1))}`]);
  });

  it("a slab's, an adornment's and a tool's card; an empty slot's", () => {
    const bench: Placement = {};
    expect(pieceCard(slotOf('slab'), at('runestone_blank', 'c'), bench, open10, 'weapon')).toEqual({
      head: `${MATERIALS.runestone_blank.icon} ${MATERIALS.runestone_blank.name}`,
      sub: 'Rune Slab',
      lines: ['Fair · ×1 strength', 'Scales everything cut into it', MATERIALS.runestone_blank.desc],
    });
    expect(pieceCard(slotOf('gem2'), at('cut_garnet', 'b'), bench, open10, 'accessory').lines).toEqual([
      'Fine · ×1.6 strength',
      `Adds: ${describeRuneEffect(adornmentEffectAt('cut_garnet', 'b', 'accessory'))}`,
      MATERIALS.cut_garnet.desc,
    ]);
    expect(pieceCard(slotOf('tool'), at('bronze_chisel', 'c'), bench, open10, 'weapon').lines).toEqual([
      'Fair · ×1 strength',
      'Tool: needed for the cut, never used up',
      'A better tool lowers the chance the slab splits',
      MATERIALS.bronze_chisel.desc,
    ]);
    expect(emptyCard(slotOf('slab'))).toEqual({ head: 'Rune Slab', sub: 'Required · select to fill', lines: [] });
    expect(emptyCard(slotOf('inlay'))).toEqual({ head: 'Inlay', sub: 'Optional · select to fill', lines: [] });
  });

  it("a placed cell's count: held of that grade, short when the layout spends more (old stockNote)", () => {
    const held = (n: number) => (id: string, q: QualityTier) => (id === 'cut_garnet' && q === 'b' ? n : 0);
    const bench: Placement = { gem1: at('cut_garnet', 'b'), gem2: at('cut_garnet', 'b'), rune1: at('pattern_might', 'c') };
    expect(stockNote(slotOf('gem1'), bench.gem1, bench, open10, held(1))).toEqual({ held: 1, short: true });
    expect(stockNote(slotOf('gem1'), bench.gem1, bench, open10, held(2))).toEqual({ held: 2, short: false });
    // A cut is a design: no count. An empty cell: none.
    expect(stockNote(slotOf('rune1'), bench.rune1, bench, open10, held(2))).toBeNull();
    expect(stockNote(slotOf('inlay'), undefined, bench, open10, held(2))).toBeNull();
    // The tool is not spent, but one must be held.
    expect(stockNote(slotOf('tool'), at('bronze_chisel', 'c'), { tool: at('bronze_chisel', 'c') }, open10, () => 0)).toEqual({ held: 0, short: true });
  });

  it("a picker's options: the cuts open at the level with their text and worth; a material's held grades, best first", () => {
    const v = view(atTable(5));
    const cuts = pickOptions(slotOf('rune1'), v.stock, v.patterns, { slab: at('runestone_blank', 'b') }, 'weapon');
    expect(cuts.map((o) => o.stack.id)).toEqual(['pattern_might', 'pattern_warding', 'pattern_swiftness']);
    expect(cuts[0]).toEqual({
      stack: at('pattern_might', 'c'),
      icon: RUNE_PATTERNS.pattern_might.icon,
      name: RUNE_PATTERNS.pattern_might.name,
      grade: null,
      sub: RUNE_PATTERNS.pattern_might.desc,
      line: describeRuneEffect(patternEffectAt('pattern_might', 'b', 'weapon')),
    });
    const gems = pickOptions(slotOf('gem1'), v.stock, v.patterns, {}, 'armor');
    expect(gems.map((o) => `${o.stack.id}.${o.stack.quality}`)).toEqual(['cut_garnet.b', 'cut_garnet.c']);
    expect(gems[0]).toMatchObject({ grade: 'b', sub: 'Fine · 2 held', line: describeRuneEffect(adornmentEffectAt('cut_garnet', 'b', 'armor')) });
    const slabs = pickOptions(slotOf('slab'), v.stock, v.patterns, {}, 'armor');
    expect(slabs.map((o) => [o.sub, o.line])).toEqual([
      ['Fine · 1 held', '×1.6 strength'],
      ['Fair · 3 held', '×1 strength'],
    ]);
    expect(pickOptions(slotOf('tool'), v.stock, v.patterns, {}, 'weapon').map((o) => [o.stack.id, o.sub, o.line])).toEqual([['bronze_chisel', 'Fair · 1 held', '×1 strength']]);
    // Nothing held fits: no option.
    expect(pickOptions(slotOf('gem1'), [], v.patterns, {}, 'armor')).toEqual([]);
  });

  it('the preview card: the contexts the rune works in, the split sentence and the worth', () => {
    const rune = composeCarved({ patterns: ['pattern_edge'], stone: at('runestone_blank', 'c'), adornments: [] });
    const card = previewCard(rune, 0.264);
    expect(card.head).toBe(`${rune.icon} ${rune.name}`);
    expect(card.desc).toBe(RUNE_PATTERNS.pattern_edge.desc);
    // The Edge does nothing in armor: no armor head.
    expect(card.contexts.map((c) => c.head)).toEqual(['⚔️ In a weapon:', '💍 In an accessory:']);
    expect(card.contexts[0].text).toBe(describeRuneEffect(rune.effects.find((e) => e.context === 'weapon')));
    expect(card.split).toBe('💥 26.4% chance the slab splits');
    expect(card.worth).toBe(`Worth about ${fmt(rune.value)} gold`);
  });

  it("the pile card: the cuts and the slab, and a line per context the carving works in", () => {
    const g = atTable(1);
    patch(g, (s) => {
      s.runecarving.carved = [
        { patterns: ['pattern_edge', 'pattern_edge'], stone: at('runestone_blank', 'b'), adornments: [] },
        { patterns: ['pattern_might'], stone: at('runestone_blank', 'c'), adornments: [] },
      ];
    });
    const [edge, might] = view(g).carved;
    const card = carvedCard(edge);
    expect(card.head).toBe(`${edge.icon} ${edge.name}`);
    expect(card.sub).toBe('2 cuts · Fine slab');
    expect(card.lines).toEqual([`⚔️ ${edge.effects[0].text}`, `💍 ${edge.effects[2].text}`]);
    expect(carvedCard(might).sub).toBe('1 cut · Fair slab');
    expect(carvedCard(might).lines).toHaveLength(3);
  });

  it("a station's caption: the slot's name, ordinal dropped, lower case (old stationName)", () => {
    expect(['inlay', 'color', 'gem1', 'gem2', 'tool'].map((id) => stationName(slotOf(id)))).toEqual(['inlay', 'color', 'adornment', 'adornment', 'carving tool']);
  });
});

describe('the view the Rune Table reads', () => {
  it("a carving's grade and cuts, and which contexts a rune works in; no gear list", () => {
    const g = atTable(1);
    patch(g, (s) => {
      s.runecarving.carved = [{ patterns: ['pattern_edge', 'pattern_edge'], stone: at('runestone_blank', 'b'), adornments: [] }];
      s.items.runes.minor_rune_might = 2;
    });
    const v = view(g);
    expect(v.carved[0]).toMatchObject({ quality: 'b', cuts: 2, grade: 'Fine' });
    expect(v.carved[0].effects.find((l) => l.context === 'armor')).toEqual({ context: 'armor', text: 'inert', has: false });
    expect(v.carved[0].effects.find((l) => l.context === 'weapon')!.has).toBe(true);
    expect(v.pile[0]).toMatchObject({ ref: 'minor_rune_might', quality: null, cuts: 0, grade: null });
    // The socket list moved to the gear windows (U5): the view no longer builds one.
    expect('gear' in v).toBe(false);
    expect('goldGain' in v).toBe(false);
  });
});
