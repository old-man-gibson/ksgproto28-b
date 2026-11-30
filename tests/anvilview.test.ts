/**
 * Port of old `tests/anvilview.test.ts`. Changed only in how it calls the code:
 * - imports: the view helpers are `src/systems/smithing/anvilView.ts`, the
 *   working layout `src/systems/smithing/layout.svelte.ts`; the registries,
 *   the resolver and `previewForge` come from `src/systems/smithing`,
 *   `benchPace` and `benchJobTicks` from `src/systems/benches`.
 * - a game state is a kernel (`makeGame`); `createInitialState(n)` is
 *   `makeGame()`. `previewForge(state, p)` is `previewForge(forgeReads(g), p)`
 *   (`forgeReadsOf(reads(g))`); `compareKinds(state, ...)` takes the reads and
 *   the class ids known on this save (`SmithingView.known`): `...readsOf(g)`.
 * - `state.stats['forged:sword'] = 1` is the counter set through
 *   `setCounters` (the event `counters/set`).
 * - `materialColor` returns colour tokens of `tokens.css`, which has no
 *   `--mat-*` tokens: iron `--color-text-dim`, bronze `--color-warn`, wood
 *   `--color-ok`, leather `--color-danger`, unknown `--color-text-dim`.
 * - the layout store is keyed by the smithing view's `runKey` string in place
 *   of `runKey(state)` (`createdAt` and the prestige count): `syncAnvil(key)`,
 *   `loadOnAnvil(key, p)`. The key is the sky's seed (this build's
 *   `createdAt`) and the prestige count, so another run is a kernel whose
 *   seed was set (`runOf`). The hard reset and import cases run the Menu's
 *   Reset and Import (`src/ui/saveFile.ts`, UI port U8b; they were `it.todo`
 *   before this build had them). The prestige case runs a real prestige
 *   (`prestigeNow`). The "in-place copy" case is a save and a load.
 * - the job time case: `benchJobTicks(FORGING, {}, craftSpeed, undefined,
 *   forgeTicks(p))` with the craft speed of `statBlockOf`, against
 *   `benchPace(view.craftSpeed, forgeTicks(p))` as the panel computes it.
 */
import { describe, expect, it } from 'vitest';
import { MemoryStorage, SaveStore, type Kernel } from '../src/kernel';
import { benchJobTicks, benchPace } from '../src/systems/benches';
import { FLOORS } from '../src/systems/ladder';
import { MATERIALS } from '../src/systems/materials';
import { prestigeNow } from '../src/systems/prestige';
import type { SkillsState } from '../src/systems/skills';
import {
  classifyPlacement,
  FORGING,
  forgeReadsOf,
  forgeStats,
  forgeTicks,
  ITEM_CLASSES,
  neighbours,
  PART_KINDS,
  placementKey,
  previewForge,
  type ForgeReads,
  type Placement,
  type SmithingView,
} from '../src/systems/smithing';
import {
  COMPARE_COLUMNS,
  PART_FAMILIES,
  adaptMaterials,
  cellsOfMaterial,
  chartEntries,
  classesForIndex,
  compareKinds,
  distinctNeighbours,
  familiesOf,
  familyOf,
  kindRowLabel,
  kindsOfFamily,
  materialColor,
  materialsFor,
  metalUnits,
  neighbourLabel,
  offeredMaterials,
  pairStatLines,
  partText,
  pickMaterial,
  pieceLines,
  placementText,
  sameShape,
  slotRole,
  statLines,
  withPart,
  type ChartSetup,
  type PartFamilyId,
} from '../src/systems/smithing/anvilView';
import { anvil, loadOnAnvil, resetAnvil, setLayout, syncAnvil } from '../src/systems/smithing/layout.svelte';
import { statBlockOf } from '../src/systems/stats';
import { importSaveText, resetSave, saveFileText, type SaveDesk } from '../src/ui/saveFile';
import { makeGame, patch, reads } from './helpers';
import { setCounters } from './worldHelpers';

/**
 * The anvil screens' pure half (src/systems/smithing/anvilView.ts): the stat
 * lines, the form chart's cells and the material choices. What a placement
 * resolves to and what it is worth are pinned in tests/assembly.test.ts;
 * this file is what the panels do with those numbers.
 */

const IRON = 'iron_ingot';
const BRONZE = 'bronze_ingot';
const WOOD = 'hardwood';
const LEATHER = 'leather';

const part = (kind: string, mat: string, qty?: number) => ({ kind, mat, ...(qty ? { qty } : {}) });
const sword: Placement = { head: part('long', IRON), haft: part('h3', WOOD) };
const NO_SETUP: ChartSetup = { guard: null, bind: null, count: 1 };

/** The smithing view of a kernel: what the panel reads. */
const smithingView = (g: Kernel): SmithingView => g.view().systems.smithing as SmithingView;
/** What `previewForge` reads. */
const forgeReads = (g: Kernel): ForgeReads => forgeReadsOf(reads(g));
/** The reads and the known class ids, the first two arguments of `compareKinds`. */
const readsOf = (g: Kernel) => [forgeReads(g), smithingView(g).known] as const;
/** The run key of a kernel. */
const runKeyOf = (g: Kernel): string => smithingView(g).runKey;
/**
 * A run of its own: the old `createInitialState(createdAt)`. The run key is
 * the sky's seed and the prestige count; the seed is this build's
 * `createdAt` (a draw of the generator on the first open-sky minute).
 */
function runOf(createdAt: number): Kernel {
  const g = makeGame();
  patch(g, (s) => (s.weather.seed = createdAt));
  return g;
}
/** The Menu's file actions over a kernel and a store of its own (`src/ui/saveFile.ts`). */
const deskOf = (g: Kernel): SaveDesk => ({
  kernel: g,
  store: new SaveStore(new MemoryStorage(), 'test'),
  trial: () => makeGame(),
});

describe('anvil view: materials', () => {
  it('offers a part the materials it accepts, in the order it lists its tags', () => {
    expect(materialsFor(PART_KINDS.h3).map((m) => m.id)).toEqual([WOOD, IRON, BRONZE]);
    expect(materialsFor(PART_KINDS.strap).map((m) => m.id)).toEqual([LEATHER]);
    // A metal-only part never offers wood or leather.
    expect(materialsFor(PART_KINDS.long).map((m) => m.id)).toEqual([IRON, BRONZE]);
  });

  it('shows what is held and what is already chosen, not a metal the player has never seen', () => {
    const held = { [IRON]: 4, [WOOD]: 2 };
    expect(offeredMaterials(PART_KINDS.h3, held).map((m) => m.id)).toEqual([WOOD, IRON]);
    // The slot's own material stays offered even at zero held: it can be switched away from.
    expect(offeredMaterials(PART_KINDS.h3, { [IRON]: 4 }, WOOD).map((m) => m.id)).toEqual([WOOD, IRON]);
  });

  it('never leaves a picker empty: with nothing held, one stand-in per accepted tag', () => {
    expect(offeredMaterials(PART_KINDS.h3, {}).map((m) => m.id)).toEqual([WOOD, IRON]);
    expect(offeredMaterials(PART_KINDS.long, {}).map((m) => m.id)).toEqual([IRON]);
  });

  it('adds the stand-in even when the slot holds a material the pack has none of', () => {
    // A bronze head with no bronze (and no iron) in the pack: iron is offered beside it, in canonical order.
    expect(offeredMaterials(PART_KINDS.long, {}, BRONZE).map((m) => m.id)).toEqual([IRON, BRONZE]);
    // A hardwood haft with nothing held: wood stays, iron is the metal stand-in.
    expect(offeredMaterials(PART_KINDS.h3, {}, WOOD).map((m) => m.id)).toEqual([WOOD, IRON]);
    // Once anything accepted is held the stand-in is not added: bronze held, no iron shown.
    expect(offeredMaterials(PART_KINDS.long, { [BRONZE]: 3 }, BRONZE).map((m) => m.id)).toEqual([BRONZE]);
  });

  it('gives a new part the first material it lists, or one it was asked to keep', () => {
    expect(pickMaterial(PART_KINDS.h3, [])).toBe(WOOD);
    expect(pickMaterial(PART_KINDS.h3, [IRON])).toBe(IRON);
    // A preference the part does not accept is skipped.
    expect(pickMaterial(PART_KINDS.strap, [IRON])).toBe(LEATHER);
    expect(pickMaterial(PART_KINDS.long, [WOOD, undefined, BRONZE])).toBe(BRONZE);
  });

  it('colours a material by its tag, with a token for every forgeable one', () => {
    expect(materialColor(IRON)).toBe('var(--color-text-dim)');
    expect(materialColor(BRONZE)).toBe('var(--color-warn)');
    expect(materialColor(WOOD)).toBe('var(--color-ok)');
    expect(materialColor(LEATHER)).toBe('var(--color-danger)');
    expect(materialColor('nothing_like_this')).toBe('var(--color-text-dim)');
    for (const m of Object.values(MATERIALS)) {
      if (m.smith) expect(materialColor(m.id), m.id).toMatch(/^var\(--color-/);
    }
  });
});

describe('anvil view: text', () => {
  it('writes a part as its kind, size, count and material', () => {
    expect(partText(part('long', IRON))).toBe('Long blade 2×6 (Iron)');
    expect(partText(part('ring', IRON, 8))).toBe('Metal ring 1×1 ×8 (Iron)');
    expect(placementText(sword)).toBe('Long blade 2×6 (Iron) + Short handle 1×3 (Hardwood)');
  });

  it('counts cells per material across slots and quantities', () => {
    const p: Placement = { head: part('ring', IRON, 8), haft: part('h4', IRON), bind: part('cord', LEATHER) };
    expect(cellsOfMaterial(p, IRON)).toBe(8 + 4);
    expect(cellsOfMaterial(p, LEATHER)).toBe(4);
    expect(cellsOfMaterial(p, WOOD)).toBe(0);
  });

  it('prints the kernel numbers of the calibration sword', () => {
    const stats = forgeStats(sword, 'c');
    const lines = Object.fromEntries(statLines(stats, []).map((l) => [l.label, l.value]));
    expect(lines['Damage']).toBe('+7');
    expect(lines['Crit chance']).toBe('+2.0%');
    expect(lines['Cells']).toBe('15');
    // A reference-weight sword has no attack speed line and no crit damage line.
    expect(lines['Attack speed']).toBeUndefined();
    expect(lines['Crit damage']).toBeUndefined();
  });

  it('says "none" for a piece with no base stats, and lists a material\'s own mods', () => {
    const ring: Placement = { head: part('ring', IRON) };
    const cls = classifyPlacement(ring);
    expect(cls.slot).toBe('accessory');
    const lines = statLines(forgeStats(ring, 'c'), []);
    expect(lines.find((l) => l.label === 'Base stats')?.value).toBe('none');
    const bronze: Placement = { head: part('short', BRONZE), haft: part('h3', WOOD) };
    const mods = MATERIALS[BRONZE].smith!.mods ?? [];
    expect(mods.length).toBeGreaterThan(0);
    const withMods = statLines(forgeStats(bronze, 'c'), mods);
    expect(withMods.filter((l) => l.label === 'Material')).toHaveLength(mods.length);
  });
});

describe('anvil view: one change away', () => {
  it('shows one change per product and none that touch a shut slot', () => {
    const all = neighbours(sword);
    const distinct = distinctNeighbours(all, {});
    expect(new Set(distinct.map((n) => n.to.id)).size).toBe(distinct.length);
    expect(distinct.length).toBeLessThan(all.length);
    // A guard on a thin blade makes a rapier; with the guard slot shut that is not offered.
    const estoc: Placement = { head: part('thin', IRON), haft: part('h3', WOOD) };
    const withGuard = distinctNeighbours(neighbours(estoc), {});
    expect(withGuard.some((n) => n.slot === 'guard' && n.to.id === 'rapier')).toBe(true);
    const shut = distinctNeighbours(neighbours(estoc), { guard: 5 });
    expect(shut.some((n) => n.slot === 'guard')).toBe(false);
  });

  it('labels a swap, an addition, a removal and a count', () => {
    const estoc: Placement = { head: part('thin', IRON), haft: part('h3', WOOD) };
    const find = (change: string, slot: string) => neighbours(estoc).find((n) => n.change === change && n.slot === slot)!;
    expect(neighbourLabel(find('remove', 'haft'), 'Haft')).toBe('no haft');
    expect(neighbourLabel(find('add', 'guard'), 'Guard')).toMatch(/^\+ guard: /);
    const swap = find('swap', 'head');
    expect(neighbourLabel(swap, 'Head')).toBe(`${PART_KINDS[swap.part!.kind].name} ${PART_KINDS[swap.part!.kind].w}×${PART_KINDS[swap.part!.kind].l}`);
    const rings: Placement = { head: part('ring', IRON, 4) };
    const more = neighbours(rings).find((n) => n.change === 'qty' && n.part?.qty === 8);
    // Stepping by one does not reach mail from four rings; five rings is still a coif.
    expect(more).toBeUndefined();
    const seven = neighbours({ head: part('ring', IRON, 7) }).find((n) => n.change === 'qty' && n.part?.qty === 8);
    expect(seven && neighbourLabel(seven, 'Head')).toBe('Metal ring ×8');
  });
});

describe('anvil view: form chart', () => {
  it('resolves a cell to the form its parts make', () => {
    const cell = chartEntries('long', 'h3', NO_SETUP);
    expect(cell.map((e) => e.cls.id)).toEqual(['sword']);
    expect(chartEntries('short', null, NO_SETUP).map((e) => e.cls.id)).toEqual(['bare_blade']);
    expect(chartEntries(null, 'club', NO_SETUP).map((e) => e.cls.id)).toEqual(['club']);
  });

  it('honours the guard, the binding and the head count', () => {
    expect(chartEntries('thin', 'h3', { ...NO_SETUP, guard: 'swept' }).map((e) => e.cls.id)).toEqual(['rapier']);
    expect(chartEntries('plate_w', null, { ...NO_SETUP, bind: 'strap' }).map((e) => e.cls.id)).toEqual(['breastplate']);
    expect(chartEntries('ring', null, { ...NO_SETUP, count: 8 }).map((e) => e.cls.id)).toEqual(['chain_mail']);
    expect(chartEntries('ring', null, { ...NO_SETUP, count: 4 }).map((e) => e.cls.id)).toEqual(['chain_coif']);
    // A head that takes one copy ignores the count.
    expect(chartEntries('long', 'h3', { ...NO_SETUP, count: 8 }).map((e) => e.cls.id)).toEqual(['sword']);
    // Bent pieces take two at most.
    expect(chartEntries('bent_s', null, { ...NO_SETUP, count: 8 })[0].placement.head?.qty).toBe(2);
  });

  it('shows both products when the head\'s material changes the form', () => {
    // A long bent piece with a cord and no haft is a bow in wood and a shin guard in metal.
    const ids = chartEntries('bent_l', null, { ...NO_SETUP, bind: 'cord' }).map((e) => e.cls.id);
    expect(ids.sort()).toEqual(['bow', 'shin_guard']);
  });

  it('has nothing to say about a cell with nothing in it', () => {
    expect(chartEntries(null, null, NO_SETUP)).toEqual([]);
    // With a guard chosen the cell is a real placement, and resolves to the last class.
    expect(chartEntries(null, null, { ...NO_SETUP, guard: 'boss' }).map((e) => e.cls.id)).toEqual(['paperweight']);
  });

  it('every placement a cell offers is valid and resolves to the class it names', () => {
    for (const head of [null, ...Object.values(PART_KINDS).filter((k) => k.role === 'head').map((k) => k.id)]) {
      for (const haft of [null, ...Object.values(PART_KINDS).filter((k) => k.role === 'haft').map((k) => k.id)]) {
        for (const e of chartEntries(head, haft, { guard: 'cross', bind: 'strap', count: 2 })) {
          expect(classifyPlacement(e.placement).id, `${head}/${haft}`).toBe(e.cls.id);
        }
      }
    }
  });

  it('reaches every form that does not need a second head', () => {
    const reached = new Set<string>();
    const heads = [null, ...Object.values(PART_KINDS).filter((k) => k.role === 'head').map((k) => k.id)];
    const hafts = [null, ...Object.values(PART_KINDS).filter((k) => k.role === 'haft').map((k) => k.id)];
    const guards = [null, ...Object.values(PART_KINDS).filter((k) => k.role === 'guard').map((k) => k.id)];
    const binds = [null, ...Object.values(PART_KINDS).filter((k) => k.role === 'bind').map((k) => k.id)];
    for (const guard of guards) {
      for (const bind of binds) {
        for (const count of [1, 2, 4, 8]) {
          for (const h of heads) {
            for (const f of hafts) {
              for (const e of chartEntries(h, f, { guard, bind, count })) reached.add(e.cls.id);
            }
          }
        }
      }
    }
    // The chart's footnote says forms using a second head are not on the grid. This is that list.
    const missing = Object.values(ITEM_CLASSES)
      .filter((c) => !reached.has(c.id))
      .map((c) => c.id)
      .sort();
    for (const id of missing) {
      expect(ITEM_CLASSES[id].exemplar.head2, `${id} is off the grid but needs no second head`).toBeDefined();
    }
  });

  it('dresses a chart placement in the anvil\'s materials unless that changes the form', () => {
    const chart = chartEntries('short', 'h3', NO_SETUP)[0].placement;
    const mine: Placement = { head: part('long', BRONZE), haft: part('h4', IRON) };
    const dressed = adaptMaterials(chart, mine);
    expect(dressed.head?.mat).toBe(BRONZE);
    // A haft keeps the anvil's haft material, not the head's.
    expect(dressed.haft?.mat).toBe(IRON);
    expect(classifyPlacement(dressed).id).toBe(classifyPlacement(chart).id);

    // The bow needs a wooden head: the anvil's metal head must not be forced on it.
    const bow = chartEntries('bent_l', null, { ...NO_SETUP, bind: 'cord' }).find((e) => e.cls.id === 'bow')!.placement;
    const adapted = adaptMaterials(bow, { head: part('long', IRON) });
    expect(classifyPlacement(adapted).id).toBe('bow');
  });

  it('compares layouts by kinds and counts, not materials', () => {
    expect(sameShape(sword, { head: part('long', BRONZE), haft: part('h3', IRON) })).toBe(true);
    expect(sameShape(sword, { head: part('long', IRON) })).toBe(false);
    expect(sameShape({ head: part('ring', IRON, 2) }, { head: part('ring', IRON, 3) })).toBe(false);
    expect(sameShape({}, {})).toBe(true);
  });

  it('lists every class once, weapons first', () => {
    const list = classesForIndex();
    expect(list).toHaveLength(Object.keys(ITEM_CLASSES).length);
    expect(new Set(list.map((c) => c.id)).size).toBe(list.length);
    const firstNonWeapon = list.findIndex((c) => c.slot !== 'weapon');
    expect(list.slice(0, firstNonWeapon).every((c) => c.slot === 'weapon')).toBe(true);
    expect(list.slice(firstNonWeapon).some((c) => c.slot === 'weapon')).toBe(false);
  });
});

describe('anvil view: the layout belongs to one run', () => {
  const swordKey = placementKey(sword);
  const bronzeDagger: Placement = { head: part('short', BRONZE), haft: part('h3', WOOD) };

  /** Dirty every field the store holds, the way a player would after a session at the anvil. */
  function dirty(key: string) {
    syncAnvil(key);
    anvil.placement = { ...bronzeDagger };
    anvil.view = 'chart';
    anvil.open = 'haft';
    anvil.family.head = 'axes';
    anvil.chart.guard = 'cross';
    anvil.chart.bind = 'strap';
    anvil.chart.count = 8;
  }

  /** The default layout, whole, and nothing in it or on the new save's anvil that names bronze. */
  function expectDefault(g: Kernel) {
    expect(placementKey(anvil.placement)).toBe(swordKey);
    expect(anvil.view).toBe('anvil');
    // The head's picker is the one open on a new run, and no family was picked by hand.
    expect(anvil.open).toBe('head');
    expect({ ...anvil.family }).toEqual({});
    expect({ ...anvil.chart }).toEqual({ guard: null, bind: null, count: 1 });
    expect(placementText(anvil.placement)).not.toMatch(/Bronze/);
    const preview = previewForge(forgeReads(g), anvil.placement);
    expect(preview.cost.map((c) => c.id)).not.toContain(BRONZE);
    expect(preview.reason ?? '').not.toMatch(/Bronze/);
    const head = anvil.placement.head!;
    const offered = offeredMaterials(PART_KINDS[head.kind], forgeReads(g).counts, head.mat).map((m) => m.id);
    expect(offered).not.toContain(BRONZE);
  }

  it('a hard reset, which starts a new game in the same kernel, clears it', () => {
    const g = runOf(1_000);
    dirty(runKeyOf(g));
    // The Menu's Reset after its question (`resetSave`): a new game, then the store.
    expect(resetSave(deskOf(g), 2_000, 0).write.ok).toBe(true);
    syncAnvil(runKeyOf(g));
    expectDefault(g);
  });

  it('an import, which loads the saved game in, clears it', () => {
    const g = runOf(3_000);
    dirty(runKeyOf(g));
    // The Menu's Import (`importSaveText`): another save's file.
    expect(importSaveText(deskOf(g), saveFileText(runOf(4_000).save(0)), 0).ok).toBe(true);
    syncAnvil(runKeyOf(g));
    expectDefault(g);
  });

  it('a prestige, which keeps createdAt (here: the sky), clears it', () => {
    const g = runOf(5_000);
    const values: Record<string, number> = {};
    for (const id of ['ascent_f1', 'ascent_f2', 'ascent_f3', 'ascent_f4', 'ascent_f5', 'ascent_f6']) {
      for (const c of FLOORS[id].clear ?? []) if (c.type === 'stat') values[c.key] = c.value;
    }
    setCounters(g, values);
    dirty(runKeyOf(g));
    const before = runKeyOf(g);
    expect(g.dispatch(prestigeNow()).ok).toBe(true);
    expect(runKeyOf(g)).not.toBe(before);
    syncAnvil(runKeyOf(g));
    expectDefault(g);
  });

  it('keeps the layout while the run is the same, including across an in-place copy of itself', () => {
    const g = runOf(7_000);
    dirty(runKeyOf(g));
    syncAnvil(runKeyOf(g));
    expect(placementKey(anvil.placement)).toBe(placementKey(bronzeDagger));
    // A save and a load of the same run.
    const loaded = g.load(g.save(0));
    expect(loaded.ok).toBe(true);
    syncAnvil(runKeyOf(g));
    expect(placementKey(anvil.placement)).toBe(placementKey(bronzeDagger));
    expect(anvil.view).toBe('chart');
    expect(anvil.chart.count).toBe(8);
  });

  it('loading a placement claims the store for the new run first', () => {
    dirty(runKeyOf(runOf(8_000)));
    const next = runOf(9_000);
    loadOnAnvil(runKeyOf(next), { head: part('spearhead', IRON), haft: part('h6', WOOD) });
    expect(placementKey(anvil.placement)).toBe(placementKey({ head: part('spearhead', IRON), haft: part('h6', WOOD) }));
    expect(anvil.view).toBe('anvil');
    // The old run's chart selectors did not come along.
    expect({ ...anvil.chart }).toEqual({ guard: null, bind: null, count: 1 });
  });

  it('replacing the whole layout drops the families picked by hand, and leaves the open slot alone', () => {
    dirty(runKeyOf(runOf(8_500)));
    setLayout(sword);
    expect(placementKey(anvil.placement)).toBe(swordKey);
    expect({ ...anvil.family }).toEqual({});
    expect(anvil.open).toBe('haft');
    // The layout is a copy: editing the caller's object afterwards does not reach the store.
    const mine: Placement = { head: part('long', IRON) };
    setLayout(mine);
    mine.head!.mat = BRONZE;
    expect(anvil.placement.head?.mat).toBe(IRON);
  });

  it('resets on request, with fresh objects each time', () => {
    const g = runOf(10_000);
    dirty(runKeyOf(g));
    resetAnvil();
    expectDefault(g);
    const first = anvil.placement;
    resetAnvil();
    expect(anvil.placement).not.toBe(first);
  });
});

describe('anvil view: the job time', () => {
  it('is the clock benchJobTicks gives an assembling bench, read from the shared craft speed', () => {
    for (const level of [0, 20, 60]) {
      const g = makeGame();
      patch(g, (s) => ((s.skills as SkillsState).skills.smithing = { level, xp: 0 } as never));
      for (const p of [sword, { head: part('ring', IRON, 8) }, { head: part('great', IRON), haft: part('h4', WOOD) }]) {
        expect(benchPace(smithingView(g).craftSpeed, forgeTicks(p)), `${level} ${placementKey(p)}`).toEqual(
          benchJobTicks(FORGING, {}, statBlockOf(reads(g)).craftSpeed, undefined, forgeTicks(p)),
        );
      }
    }
  });
});

describe('anvil view: part families', () => {
  const kinds = Object.values(PART_KINDS);
  const idsOf = (family: PartFamilyId) => kindsOfFamily(family).map((k) => k.id);

  it('puts every part kind in a family of its own role', () => {
    for (const kind of kinds) {
      const family = familyOf(kind);
      expect(family, kind.id).toBeDefined();
      expect(family.role, kind.id).toBe(kind.role);
    }
  });

  it('reads the family off shape and mount: an edge across the haft is an axe head, any other edge a blade', () => {
    expect(idsOf('blades')).toEqual(['thin', 'short', 'medium', 'long', 'great', 'curved', 'curved_l']);
    expect(idsOf('points')).toEqual(['spearhead']);
    expect(idsOf('axes')).toEqual(['axehead']);
    expect(idsOf('mauls')).toEqual(['maulhead']);
    expect(idsOf('plates')).toEqual(['plate_s', 'plate_m', 'plate_w', 'plate_t']);
    expect(idsOf('bent')).toEqual(['bent_s', 'bent_m', 'bent_l']);
    expect(idsOf('rings')).toEqual(['ring']);
    expect(idsOf('handles')).toEqual(['h3', 'h4', 'h6', 'pole', 'club']);
    expect(idsOf('guards')).toEqual(['cross', 'swept', 'boss']);
    expect(idsOf('bindings')).toEqual(['strap', 'cord']);
    // A curved blade is still a blade, and a cross-mounted mass is a maul, not an axe.
    expect(familyOf(PART_KINDS.curved).id).toBe('blades');
    expect(PART_KINDS.maulhead.cross).toBe(true);
    expect(familyOf(PART_KINDS.maulhead).id).toBe('mauls');
  });

  it('lists each kind in exactly one family, and no family is empty', () => {
    const listed = PART_FAMILIES.flatMap((f) => idsOf(f.id));
    expect(listed.sort()).toEqual(kinds.map((k) => k.id).sort());
    for (const f of PART_FAMILIES) expect(idsOf(f.id).length, f.id).toBeGreaterThan(0);
  });

  it('gives the head seven families, in order, and every other role one', () => {
    expect(familiesOf('head').map((f) => f.name)).toEqual([
      'Blades',
      'Points',
      'Axe heads',
      'Maul heads',
      'Plates',
      'Bent metal',
      'Rings',
    ]);
    expect(familiesOf('haft').map((f) => f.name)).toEqual(['Handles']);
    expect(familiesOf('guard').map((f) => f.name)).toEqual(['Guards']);
    expect(familiesOf('bind').map((f) => f.name)).toEqual(['Bindings']);
  });

  it('takes the second head for a head', () => {
    expect(slotRole('head2')).toBe('head');
    expect(slotRole('head')).toBe('head');
    expect(slotRole('guard')).toBe('guard');
    expect(slotRole('haft')).toBe('haft');
    expect(slotRole('bind')).toBe('bind');
  });
});

describe('anvil view: setting one part', () => {
  it("keeps the slot's material when the new kind accepts it, else takes the first it accepts", () => {
    const bronze: Placement = { head: part('long', BRONZE), haft: part('h3', WOOD) };
    expect(withPart(bronze, 'head', 'great')?.head).toEqual(part('great', BRONZE));
    // A wooden long bent piece swapped for a metal-only blade: wood is not accepted, iron is the first metal.
    const bow: Placement = { head: part('bent_l', WOOD) };
    expect(withPart(bow, 'head', 'long')?.head).toEqual(part('long', IRON));
    // A plate takes wood or metal: the material stays whichever it was.
    expect(withPart(bow, 'head', 'plate_m')?.head).toEqual(part('plate_m', WOOD));
  });

  it("gives a head the other head's material when the slot has none to keep", () => {
    const twin: Placement = { head: part('long', BRONZE), haft: part('h3', WOOD) };
    expect(withPart(twin, 'head2', 'short')?.head2).toEqual(part('short', BRONZE));
    expect(withPart({ head2: part('long', BRONZE) }, 'head', 'short')?.head).toEqual(part('short', BRONZE));
  });

  it("clamps the count to the new kind's maximum and drops it when that is one", () => {
    const mail: Placement = { head: part('ring', IRON, 8) };
    expect(withPart(mail, 'head', 'bent_m')?.head).toEqual(part('bent_m', IRON, 2));
    expect(withPart(mail, 'head', 'long')?.head).toEqual(part('long', IRON));
  });

  it('empties a slot, refuses a kind of the wrong role, and never edits the placement it was given', () => {
    const before = placementKey(sword);
    expect(withPart(sword, 'haft', null)).toEqual({ head: part('long', IRON) });
    expect(withPart(sword, 'haft', 'long')).toBeNull();
    expect(withPart(sword, 'guard', 'h3')).toBeNull();
    expect(withPart(sword, 'head', 'nothing_like_this')).toEqual({ haft: part('h3', WOOD) });
    expect(placementKey(sword)).toBe(before);
  });
});

describe('anvil view: comparing the kinds of a family', () => {
  const fresh = () => makeGame();
  const rowOf = (rows: ReturnType<typeof compareKinds>, id: string) => rows.find((r) => r.kind.id === id)!;

  it('has one row per kind of the family, in registry order, each placing only that kind in the slot', () => {
    const state = fresh();
    const rows = compareKinds(...readsOf(state), sword, 'head', 'blades');
    expect(rows.map((r) => r.kind.id)).toEqual(kindsOfFamily('blades').map((k) => k.id));
    for (const row of rows) {
      expect(row.placement.head?.kind).toBe(row.kind.id);
      expect(row.placement.haft).toEqual(sword.haft);
      expect(placementKey(row.placement)).toBe(placementKey(withPart(sword, 'head', row.kind.id)!));
    }
    // Every family of every slot yields a row per kind.
    for (const [slot, role] of [
      ['head', 'head'],
      ['head2', 'head'],
      ['guard', 'guard'],
      ['haft', 'haft'],
      ['bind', 'bind'],
    ] as const) {
      for (const family of familiesOf(role)) {
        expect(compareKinds(...readsOf(state), sword, slot, family.id), `${slot} ${family.id}`).toHaveLength(
          kindsOfFamily(family.id).length,
        );
      }
    }
  });

  it('marks the kind the slot holds, and shows no difference on it', () => {
    const rows = compareKinds(...readsOf(fresh()), sword, 'head', 'blades');
    expect(rows.filter((r) => r.current).map((r) => r.kind.id)).toEqual(['long']);
    const here = rowOf(rows, 'long');
    expect(placementKey(here.placement)).toBe(placementKey(sword));
    for (const col of COMPARE_COLUMNS) expect(here.cells[col.key], col.key).toMatchObject({ delta: '', tone: 'none' });
    // A family the held kind is not in has no marked row, but still differs from the piece as it stands.
    const axes = compareKinds(...readsOf(fresh()), sword, 'head', 'axes');
    expect(axes.some((r) => r.current)).toBe(false);
    expect(axes[0].cells.power.delta).not.toBe('');
  });

  it("prints each row's numbers from previewForge on the swapped placement", () => {
    const state = fresh();
    for (const row of compareKinds(...readsOf(state), sword, 'head', 'blades')) {
      const result = previewForge(forgeReads(state), row.placement);
      expect(row.cells.power.text, row.kind.id).toBe(String(result.stats.damage));
      expect(row.cells.crit.text, row.kind.id).toBe(`${(result.stats.crit! * 100).toFixed(1)}%`);
      expect(row.cells.str.text, row.kind.id).toBe(result.stats.str ? String(result.stats.str) : '–');
      expect(row.cells.metal.text, row.kind.id).toBe(String(metalUnits(result.cost)));
    }
  });

  it('writes the difference from the current piece, better or worse by which way is good', () => {
    const state = fresh();
    const base = previewForge(forgeReads(state), sword);
    const rows = compareKinds(...readsOf(state), sword, 'head', 'blades');
    const great = rowOf(rows, 'great');
    const wide = previewForge(forgeReads(state), great.placement);
    // More damage and crit are better; a higher STR need and more metal are worse; slower is worse.
    expect(wide.stats.damage!).toBeGreaterThan(base.stats.damage!);
    expect(great.cells.power).toEqual({
      text: String(wide.stats.damage),
      delta: `+${wide.stats.damage! - base.stats.damage!}`,
      tone: 'better',
    });
    expect(great.cells.crit.tone).toBe('better');
    expect(great.cells.speed.tone).toBe('worse');
    expect(great.cells.speed.text).toMatch(/^−\d+%$/);
    expect(great.cells.speed.delta).toMatch(/^−\d+%$/);
    expect(great.cells.str).toMatchObject({
      text: String(wide.stats.str),
      delta: `+${wide.stats.str - base.stats.str}`,
      tone: 'worse',
    });
    expect(great.cells.metal).toMatchObject({
      delta: `+${metalUnits(wide.cost) - metalUnits(base.cost)}`,
      tone: 'worse',
    });
    // The other way round: a short blade is lighter, cheaper and quicker, and hits for less.
    const short = rowOf(rows, 'short');
    expect(short.cells.power.tone).toBe('worse');
    expect(short.cells.power.delta).toMatch(/^−\d+$/);
    expect(short.cells.speed.tone).toBe('better');
    expect(short.cells.speed.delta).toMatch(/^\+\d+%$/);
    expect(short.cells.metal.tone).toBe('better');
  });

  it('shows a difference only against a figure the current piece has: none for armour against a weapon', () => {
    const state = fresh();
    const plate = rowOf(compareKinds(...readsOf(state), sword, 'head', 'plates'), 'plate_m');
    expect(previewForge(forgeReads(state), plate.placement).stats.armour).toBeGreaterThan(0);
    expect(plate.cells.power).toMatchObject({ delta: '', tone: 'none' });
    // The unit is named when it is not the current piece's, and left off when it is.
    expect(plate.cells.power.text).toMatch(/ armour$/);
    expect(plate.cells.crit).toMatchObject({ text: '–', delta: '' });
    expect(rowOf(compareKinds(...readsOf(state), sword, 'head', 'blades'), 'great').cells.power.text).not.toMatch(/[a-z]/);
  });

  it('compares nothing on an empty anvil', () => {
    const rows = compareKinds(...readsOf(fresh()), {}, 'head', 'blades');
    expect(rows).toHaveLength(kindsOfFamily('blades').length);
    expect(rows.some((r) => r.current)).toBe(false);
    for (const row of rows) {
      for (const col of COMPARE_COLUMNS) expect(row.cells[col.key].delta, `${row.kind.id} ${col.key}`).toBe('');
    }
  });

  it("keeps the slot's material across the rows, or takes the first accepted where it is not accepted", () => {
    const state = fresh();
    const bronze: Placement = { head: part('long', BRONZE), haft: part('h3', WOOD) };
    for (const row of compareKinds(...readsOf(state), bronze, 'head', 'blades')) {
      expect(row.placement.head?.mat, row.kind.id).toBe(BRONZE);
    }
    // The haft stays wooden through its own family.
    for (const row of compareKinds(...readsOf(state), bronze, 'haft', 'handles')) {
      expect(row.placement.haft?.mat, row.kind.id).toBe(WOOD);
    }
    // A wooden bow limb has no wooden blade to become: the blades are iron.
    const bow: Placement = { head: part('bent_l', WOOD), bind: part('cord', LEATHER) };
    for (const row of compareKinds(...readsOf(state), bow, 'head', 'blades')) {
      expect(row.placement.head?.mat, row.kind.id).toBe(IRON);
    }
  });

  it('masks a form the save has not made, and names it once it has', () => {
    const state = fresh();
    const before = compareKinds(...readsOf(state), sword, 'head', 'blades');
    for (const row of before) {
      expect(row.known, row.kind.id).toBe(false);
      expect(row.form, row.kind.id).toBe('?');
    }
    // The same rule as "one change away": the counter `forged:<class>` is what unmasks a class.
    setCounters(state, { 'forged:sword': 1 });
    const after = compareKinds(...readsOf(state), sword, 'head', 'blades');
    for (const row of after) {
      const cls = classifyPlacement(row.placement);
      expect(row.known, row.kind.id).toBe(cls.id === 'sword');
      expect(row.form, row.kind.id).toBe(cls.id === 'sword' ? cls.name : '?');
    }
    expect(rowOf(after, 'long').form).toBe(ITEM_CLASSES.sword.name);
    // The numbers are not masked.
    expect(rowOf(before, 'great').cells.power.text).toBe(rowOf(after, 'great').cells.power.text);
  });

  it('describes a row as one sentence for a screen reader', () => {
    const state = fresh();
    setCounters(state, { 'forged:sword': 1 });
    const rows = compareKinds(...readsOf(state), sword, 'head', 'blades');
    const label = kindRowLabel(rowOf(rows, 'long'));
    expect(label).toContain('Long blade 2×6');
    expect(label).toContain('in the slot');
    expect(label).toContain(`makes ${ITEM_CLASSES.sword.name}`);
    const great = kindRowLabel(rowOf(rows, 'great'));
    expect(great).toMatch(/damage \/ armour 12 \(\+5\)/);
    expect(great).not.toContain('in the slot');
  });

  it('counts the metal of a bill, whatever the metal', () => {
    const bill = [
      { id: IRON, qty: 2 },
      { id: BRONZE, qty: 1 },
      { id: WOOD, qty: 3 },
      { id: LEATHER, qty: 1 },
    ];
    expect(metalUnits(bill)).toBe(3);
    expect(metalUnits([])).toBe(0);
  });
});

describe('anvil view: a previewed piece against the current one', () => {
  const line = (label: string, value: string) => ({ label, value });

  it('carries the current value only on a line that changed', () => {
    const now = [line('Damage', '+7'), line('Weight', '13.2'), line('Cells', '15')];
    const next = [line('Damage', '+12'), line('Weight', '13.2'), line('Cells', '24')];
    expect(pairStatLines(now, next)).toEqual([
      { label: 'Damage', value: '+12', from: '+7' },
      { label: 'Weight', value: '13.2' },
      { label: 'Cells', value: '24', from: '15' },
    ]);
    // A piece set against itself pairs nothing.
    expect(pairStatLines(now, now).some((l) => l.from !== undefined)).toBe(false);
  });

  it('keeps a line only one of them has, with a dash on the missing side, in the order a piece prints them', () => {
    const now = [line('Damage', '+7'), line('Crit chance', '+2.0%'), line('Weight', '13.2')];
    const next = [line('Attack speed', '+4%'), line('Damage', '+6'), line('Weight', '10.2')];
    expect(pairStatLines(now, next)).toEqual([
      { label: 'Attack speed', value: '+4%', from: '—' },
      { label: 'Damage', value: '+6', from: '+7' },
      { label: 'Crit chance', value: '—', from: '+2.0%' },
      { label: 'Weight', value: '10.2', from: '13.2' },
    ]);
    // Lines left over at the end are kept too.
    expect(pairStatLines([line('Damage', '+7'), line('Value', '30 gold')], [line('Damage', '+7')])).toEqual([
      { label: 'Damage', value: '+7' },
      { label: 'Value', value: '—', from: '30 gold' },
    ]);
    expect(pairStatLines([], [line('Damage', '+7')])).toEqual([{ label: 'Damage', value: '+7', from: '—' }]);
    expect(pairStatLines([line('Damage', '+7')], [])).toEqual([{ label: 'Damage', value: '—', from: '+7' }]);
  });

  it('pairs the lines of two real pieces: damage drops, crit goes, speed arrives', () => {
    const state = makeGame();
    const sworded = previewForge(forgeReads(state), sword);
    const mauled = previewForge(forgeReads(state), { head: part('maulhead', IRON), haft: part('h3', WOOD) });
    const lines = pairStatLines(pieceLines(sworded.stats, sworded.def.mods), pieceLines(mauled.stats, mauled.def.mods));
    const byLabel = Object.fromEntries(lines.map((l) => [l.label, l]));
    expect(byLabel['Damage'].from).toBe('+7');
    expect(byLabel['Crit chance']).toMatchObject({ value: '—', from: '+2.0%' });
    expect(lines[lines.length - 1].label).toBe('Value');
  });

  it('lists the strength a piece needs and its value after the stat lines', () => {
    const state = makeGame();
    const great = previewForge(forgeReads(state), { head: part('great', IRON), haft: part('h4', WOOD) });
    expect(great.stats.str).toBeGreaterThan(0);
    const lines = pieceLines(great.stats, great.def.mods);
    expect(lines.slice(-2)).toEqual([
      { label: 'Requires', value: `STR ${great.stats.str}` },
      { label: 'Value', value: `${great.stats.value} gold` },
    ]);
    const light = previewForge(forgeReads(state), { head: part('short', IRON), haft: part('h3', WOOD) });
    expect(light.stats.str).toBe(0);
    expect(pieceLines(light.stats, light.def.mods).some((l) => l.label === 'Requires')).toBe(false);
  });
});
