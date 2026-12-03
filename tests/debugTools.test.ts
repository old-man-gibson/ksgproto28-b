/**
 * The debug panel's commands (UI port U11): each tool of the old
 * `panels/DebugPanel.svelte` and of the old Skills panel's dev row is a
 * command of the system that owns the state. Each does what the old tool
 * wrote, and each is refused in a production build.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Command, Kernel } from '../src/kernel';
import { ARCANE_WORDS, masteredTier, sentenceNoveltyKey } from '../src/systems/arcane';
import { debugSetAttrLevels, type AttributesState } from '../src/systems/attributes';
import { debugRecordKills, type BestiaryState } from '../src/systems/bestiary';
import { counterValue, debugWriteCounters, type CountersState } from '../src/systems/counters';
import { DEITY_LIST, debugGrantFavor, type DivineState } from '../src/systems/divine';
import { DARK_FLOOR, debugFestivalDay, debugGiveToken, type FestivalState } from '../src/systems/festival';
import { debugGiveGold, GOLD_EARNED, type GoldState } from '../src/systems/gold';
import { AFFIXES, debugGiveItems, debugGiveRunes, ITEM_LIST, ITEMS, RUNE_LIST, type ItemsState } from '../src/systems/items';
import { debugClearBelow, FLOORS } from '../src/systems/ladder';
import { debugGrantLevelXp, type LevelsState } from '../src/systems/levels';
import {
  clearFork,
  debugLearnTechniques,
  debugResetAllTechniques,
  debugSetTechnique,
  resetTechnique,
  TECHNIQUE_LIST,
  type MartialState,
} from '../src/systems/martial';
import { debugGiveMaterials, MATERIAL_LIST, QUALITY_ORDER, type MaterialsState } from '../src/systems/materials';
import { MONSTER_LIST } from '../src/systems/monsters';
import { BASELINE_LAYOUT, debugClearSettling, debugFuseAll, debugWireAll, edgeKey, MUTATIONS, NUCLEASES, type MutagensState } from '../src/systems/mutagens';
import { debugHoldStronghold, STRONGHOLD_KEY, type PrestigeState } from '../src/systems/prestige';
import { debugSetPoolShare, type ResourcesState } from '../src/systems/resources';
import { debugSeedNovelty, debugSetSkillLevel, type SkillsState } from '../src/systems/skills';
import { ATTRIBUTE_IDS } from '../src/systems/stats';
import { ADJACENCY, climb, debugTeleport, travelTo, type WorldState } from '../src/systems/world';
import { TICKS_PER_DAY } from '../src/systems/clock';
import { playerStats } from './combatHelpers';
import { makeGame, patch, reads, slice } from './helpers';

const game = (): Kernel => makeGame({ seed: 7 });
const state = <T>(k: Kernel, id: string): T => slice<T>(k, id);

function done(k: Kernel, command: Command): void {
  const result = k.dispatch(command);
  expect(result.ok, `${command.type}: ${result.ok ? '' : result.reason}`).toBe(true);
}

function refused(k: Kernel, command: Command): string {
  const result = k.dispatch(command);
  expect(result.ok, `${command.type} should be refused`).toBe(false);
  return result.ok ? '' : (result.reason ?? '');
}

describe('items, materials and runes', () => {
  it('one of every item: minted as a grant mints it, a forged class stub as its exemplar', () => {
    const k = game();
    const before = state<ItemsState>(k, 'items').inventory.length;
    const ids = Object.keys(ITEMS);
    done(k, debugGiveItems({ defIds: ids, qty: 1, affix: null, slots: null }));
    const pack = state<ItemsState>(k, 'items').inventory.slice(before);
    expect(pack.map((i) => i.defId)).toEqual(ids);
    expect(pack.every((i) => !i.affix)).toBe(true);
    const forged = pack.filter((i) => i.defId.startsWith('forged:'));
    expect(forged.length).toBeGreaterThan(0);
    expect(forged.every((i) => i.forged && i.slots === 0)).toBe(true);
    expect(new Set(pack.map((i) => i.uid)).size).toBe(pack.length);
  });

  it('a chosen item: the count, a prefix by id or drawn, and the rune slots set', () => {
    const k = game();
    const def = ITEM_LIST.find((d) => d.slot === 'weapon' && !d.id.startsWith('forged:'))!;
    const affix = Object.keys(AFFIXES)[0];
    const before = state<ItemsState>(k, 'items').inventory.length;
    done(k, debugGiveItems({ defIds: [def.id], qty: 3, affix, slots: 2 }));
    let pack = state<ItemsState>(k, 'items').inventory.slice(before);
    expect(pack.map((i) => i.defId)).toEqual([def.id, def.id, def.id]);
    expect(pack.every((i) => i.affix?.name === AFFIXES[affix].name && i.slots === 2 && (i.runes ?? []).length === 0)).toBe(true);
    done(k, debugGiveItems({ defIds: [def.id], qty: 1, affix: 'roll', slots: 4 }));
    pack = state<ItemsState>(k, 'items').inventory.slice(before);
    expect(pack[3].affix).toBeTruthy();
    expect(pack[3].slots).toBe(4);
    expect(refused(k, debugGiveItems({ defIds: ['no_such_item'], qty: 1, affix: null, slots: null }))).toContain('no item has the id');
    expect(refused(k, debugGiveItems({ defIds: [def.id], qty: 1, affix: 'no_such_affix', slots: null }))).toContain('no affix');
    expect(refused(k, debugGiveItems({ defIds: [def.id], qty: 0, affix: null, slots: null }))).toContain('whole number');
  });

  it('runes onto the pile; materials as counts, graded ones at each grade asked', () => {
    const k = game();
    const rune = RUNE_LIST[0].id;
    done(k, debugGiveRunes({ ids: [rune], qty: 2, silent: false }));
    done(k, debugGiveRunes({ ids: RUNE_LIST.map((r) => r.id), qty: 3, silent: true }));
    expect(state<ItemsState>(k, 'items').runes[rune]).toBe(5);
    expect(refused(k, debugGiveRunes({ ids: ['no_such_rune'], qty: 1, silent: true }))).toContain('no rune');

    const plain = MATERIAL_LIST.find((m) => !m.graded)!.id;
    const graded = MATERIAL_LIST.find((m) => m.graded)!.id;
    done(k, debugGiveMaterials({ ids: [plain, graded], qty: 20, grades: [...QUALITY_ORDER] }));
    const store = state<MaterialsState>(k, 'materials');
    expect(store.counts[plain]).toBe(20);
    for (const q of QUALITY_ORDER) expect(store.stock[graded]?.[q]).toBe(20);
    done(k, debugGiveMaterials({ ids: [graded], qty: 1 }));
    expect(state<MaterialsState>(k, 'materials').stock[graded]?.c).toBe(21);
    expect(refused(k, debugGiveMaterials({ ids: ['no_such_material'], qty: 1 }))).toContain('no material');
  });
});

describe('skills, gold, levels, the book, the counters', () => {
  it('a skill at a level with no XP; the novelty ledger seeded as the old "Master every word"', () => {
    const k = game();
    done(k, debugSetSkillLevel({ id: 'runecarving', level: 25 }));
    expect(state<SkillsState>(k, 'skills').skills.runecarving).toEqual({ level: 25, xp: 0 });
    const word = Object.values(ARCANE_WORDS).find((w) => w.stacked)!;
    expect(masteredTier(reads(k), word.id)).toBe(1);
    const keys = Object.values(ARCANE_WORDS).flatMap((w) => Array.from({ length: 20 }, (_, i) => sentenceNoveltyKey(`${w.id},debugseed${i}`)));
    done(k, debugSeedNovelty({ domain: 'arcana', keys }));
    expect(masteredTier(reads(k), word.id)).toBe(3);
    expect(refused(k, debugSetSkillLevel({ id: 'no_such_skill', level: 1 }))).toContain('no skill');
  });

  it('gold not counted as earned; level XP paid as a kill pays it', () => {
    const k = game();
    const gold = state<GoldState>(k, 'gold').gold;
    done(k, debugGiveGold({ amount: 1000 }));
    expect(state<GoldState>(k, 'gold').gold).toBe(gold + 1000);
    expect(counterValue(state<CountersState>(k, 'counters'), GOLD_EARNED)).toBe(0);
    const level = state<LevelsState>(k, 'levels').level;
    done(k, debugGrantLevelXp({ xp: 1000 }));
    expect(state<LevelsState>(k, 'levels').level).toBeGreaterThan(level);
  });

  it('every creature recorded with 20 kills; counters set and fed', () => {
    const k = game();
    done(k, debugRecordKills({ kills: 20 }));
    const book = state<BestiaryState>(k, 'bestiary').entries;
    expect(MONSTER_LIST.every((m) => book[m.id]?.kills === 20)).toBe(true);
    done(k, debugWriteCounters({ set: { 'flag:unlock_wuxin': 1 }, add: { 'combat:attacks': 1000 } }));
    done(k, debugWriteCounters({ add: { 'combat:attacks': 1000 } }));
    const counts = state<CountersState>(k, 'counters');
    expect(counterValue(counts, 'flag:unlock_wuxin')).toBe(1);
    expect(counterValue(counts, 'combat:attacks')).toBe(2000);
  });

  it('every attribute at a level; favour with one deity and with all', () => {
    const k = game();
    done(k, debugSetAttrLevels({ level: 60 }));
    const attrs = state<AttributesState>(k, 'attributes').attrs;
    expect(ATTRIBUTE_IDS.every((a) => attrs[a].level === 60)).toBe(true);
    const [first, second] = DEITY_LIST;
    done(k, debugGrantFavor({ deity: first.id, amount: 10 }));
    done(k, debugGrantFavor({ deity: null, amount: 5 }));
    const favor = state<DivineState>(k, 'divine').favor;
    expect(favor[first.id]).toBe(15);
    expect(favor[second.id]).toBe(5);
    expect(refused(k, debugGrantFavor({ deity: 'no_such_god', amount: 1 }))).toContain('no deity');
  });

  it('HP to a share of its max', () => {
    const k = game();
    done(k, debugSetPoolShare({ id: 'hp', share: 0.15 }));
    expect(state<ResourcesState>(k, 'resources').values.hp).toBeCloseTo(0.15 * playerStats(k).maxHp, 3);
  });
});

describe('the jumps: teleport, the ladder, the stronghold and the festival', () => {
  it('a teleport is an arrival with no road walked; refused on a walk', () => {
    const k = game();
    const to = FLOORS.ascent_f6.landing!;
    done(k, debugTeleport({ spot: to }));
    const world = state<WorldState>(k, 'world');
    expect(world.spot).toBe(to);
    expect(world.discovered).toContain(to);
    expect(world.travel).toBeNull();
    expect(refused(k, debugTeleport({ spot: 'no_such_spot' }))).toContain('no spot');
  });

  it('clearing every floor below 15 holds the stronghold too, and the run goes on', () => {
    const k = game();
    done(k, debugClearBelow({ top: 15 }));
    done(k, debugHoldStronghold());
    const counts = state<CountersState>(k, 'counters');
    for (const f of Object.values(FLOORS)) {
      if (f.bandId === undefined || f.index >= 15) continue;
      for (const c of f.clear ?? []) if (c.type === 'stat') expect(counterValue(counts, c.key), `${f.id} ${c.key}`).toBeGreaterThanOrEqual(c.value);
    }
    expect(counterValue(counts, STRONGHOLD_KEY)).toBe(1);
    expect(state<PrestigeState>(k, 'prestige').stronghold).toBe(true);
    for (let i = 0; i < 20; i++) k.tick();
    expect(state<PrestigeState>(k, 'prestige').count).toBe(0);
    expect(refused(k, debugHoldStronghold())).toContain('already held');
  });

  it('the festival clock moves on a day in the hub phase only; a token goes into the stash', () => {
    const k = game();
    expect(refused(k, debugFestivalDay())).toContain('no festival hub phase');
    done(k, debugGiveToken());
    expect(state<FestivalState>(k, 'festival').legacy.tokens).toHaveLength(1);
    // Into the festival as a player gets there: the floors below cleared, strong, at floor 14's landing, a ride up.
    done(k, debugClearBelow({ top: 15 }));
    done(k, debugHoldStronghold());
    done(k, debugSetAttrLevels({ level: 400 }));
    done(k, debugSetPoolShare({ id: 'hp', share: 1 }));
    done(k, debugTeleport({ spot: FLOORS.ascent_f14.landing! }));
    done(k, climb({ floor: DARK_FLOOR }));
    const run = () => state<FestivalState>(k, 'festival').run;
    for (let i = 0; i < 200_000 && run()?.phase !== 'prep'; i++) k.tick();
    expect(run()?.phase).toBe('prep');
    const clock = run()!.clock;
    done(k, debugFestivalDay());
    expect(run()!.clock).toBe(clock + TICKS_PER_DAY);
  });

  it('a teleport is refused on a walk', () => {
    const k = game();
    const from = FLOORS.ascent_f6.landing!;
    done(k, debugTeleport({ spot: from }));
    const roads = (ADJACENCY.get(from) ?? []).map((e) => e.to);
    patch(k, (s) => {
      for (const id of roads) if (!(s.world as WorldState).discovered.includes(id)) (s.world as WorldState).discovered.push(id);
    });
    const next = roads.find((id) => k.dispatch(travelTo({ to: id })).ok);
    expect(next, 'a walk started').toBeTruthy();
    expect(state<WorldState>(k, 'world').travel).not.toBeNull();
    expect(refused(k, debugTeleport({ spot: FLOORS.ascent_f1.landing! }))).toContain('finish the walk');
  });
});

describe('martial techniques', () => {
  it('learn with a form and reps, set on a row, clear the fork, reset one and all', () => {
    const k = game();
    const [a, b] = TECHNIQUE_LIST;
    done(k, debugLearnTechniques({ ids: [a.id], form: 'syncretic', force: true, reps: 1200 }));
    let ledger = state<MartialState>(k, 'martial').techniques;
    expect(ledger[a.id]).toMatchObject({ form: 'syncretic', executions: 1200 });
    // Learning without force never downgrades.
    done(k, debugLearnTechniques({ ids: [a.id, b.id], form: 'canonical', force: false, reps: 0 }));
    ledger = state<MartialState>(k, 'martial').techniques;
    expect(ledger[a.id].form).toBe('syncretic');
    expect(ledger[b.id]).toMatchObject({ form: 'canonical', executions: 0 });
    done(k, debugSetTechnique({ technique: b.id, form: 'rough', reps: 10.6 }));
    expect(state<MartialState>(k, 'martial').techniques[b.id]).toMatchObject({ form: 'rough', executions: 11 });
    expect(refused(k, debugSetTechnique({ technique: TECHNIQUE_LIST[2].id, reps: 5 }))).toContain('not known');
    expect(refused(k, clearFork({ technique: a.id }))).toContain('no fork');
    done(k, resetTechnique({ technique: a.id }));
    expect(state<MartialState>(k, 'martial').techniques[a.id]).toBeUndefined();
    done(k, debugResetAllTechniques());
    expect(state<MartialState>(k, 'martial').techniques).toEqual({});
    expect(refused(k, debugResetAllTechniques())).toContain('no technique');
  });
});

describe('mutagens', () => {
  it('every edge wired; every pairing fused; a settling period cleared', () => {
    const k = game();
    done(k, debugWireAll());
    const established = state<MutagensState>(k, 'mutagens').chromosome.established;
    for (const e of BASELINE_LAYOUT.edges) expect(established).toContain(edgeKey(e.a, e.b));
    expect(refused(k, debugWireAll())).toContain('already');

    done(k, debugFuseAll({ quality: 'c' }));
    const pairs = Object.values(NUCLEASES).flatMap((n) => Object.values(MUTATIONS).filter((m) => !m.rekey && m.id !== n.id).map((m) => [n.id, m.id]));
    expect(pairs.length).toBeGreaterThan(0);
    const stock = state<MaterialsState>(k, 'materials').stock;
    const fused = Object.values(MUTATIONS).filter((m) => m.rekey && Object.values(stock[m.id] ?? {}).some((n) => (n ?? 0) > 0));
    expect(fused.length).toBeGreaterThan(0);

    expect(refused(k, debugClearSettling())).toContain('not settling');
    patch(k, (s) => {
      (s.mutagens as MutagensState).settleUntil = (s.clock as { totalTicks: number }).totalTicks + 300;
    });
    done(k, debugClearSettling());
    expect(state<MutagensState>(k, 'mutagens').settleUntil).toBe(0);
  });
});

/**
 * Vitest folds `import.meta.env.PROD` to false when it transforms a source
 * module, so no stub reaches a system's `PRODUCTION` (tried: `vi.stubEnv`
 * with `vi.resetModules` leaves it false). The refusal is read from the
 * source instead: every debug command's handler opens with it, and each file
 * takes `PRODUCTION` from `import.meta.env.PROD`. The built bundle has the
 * constant folded to true (docs/UI.md, U11).
 */
describe('a production build', () => {
  const DEBUG_COMMANDS: [file: string, name: string][] = [
    ['items', 'debugGiveItems'],
    ['items', 'debugGiveRunes'],
    ['materials', 'debugGiveMaterials'],
    ['skills', 'debugSetSkillLevel'],
    ['skills', 'debugSeedNovelty'],
    ['gold', 'debugGiveGold'],
    ['levels', 'debugGrantLevelXp'],
    ['bestiary', 'debugRecordKills'],
    ['counters', 'debugWriteCounters'],
    ['resources', 'debugSetPoolShare'],
    ['world', 'debugTeleport'],
    ['ladder', 'debugClearBelow'],
    ['ladder', 'debugSkipWall'],
    ['prestige', 'debugHoldStronghold'],
    ['prestige', 'debugHoldWall'],
    ['attributes', 'debugSetAttrLevels'],
    ['festival', 'debugFestivalDay'],
    ['festival', 'debugGiveToken'],
    ['divine', 'debugGrantFavor'],
    ['martial', 'debugLearnTechniques'],
    ['martial', 'debugSetTechnique'],
    ['martial', 'debugResetAllTechniques'],
    ['martial', 'resetTechnique'],
    ['martial', 'clearFork'],
    ['mutagens', 'debugWireAll'],
    ['mutagens', 'debugFuseAll'],
    ['mutagens', 'debugClearSettling'],
    ['facet', 'setCell'],
    ['clock', 'debugAdvanceClock'],
  ];

  it.each(DEBUG_COMMANDS)('src/systems/%s: %s is refused first thing in a production build', (folder, name) => {
    const source = readFileSync(`src/systems/${folder}/index.ts`, 'utf8');
    expect(source).toContain('const PRODUCTION = (import.meta as { env?: { PROD?: boolean } }).env?.PROD === true;');
    const at = source.indexOf(`handle(${name}, (ctx`);
    expect(at, `no handler of ${name}`).toBeGreaterThan(0);
    const body = source.slice(source.indexOf('=> {', at) + 4).trimStart();
    expect(body).toMatch(/^if \(PRODUCTION\) return skipped\('[^']* refused in a production build'\);/);
  });

  it('every debug command of the panel is in the list above', () => {
    const panel = readFileSync('src/ui/DebugPanel.svelte', 'utf8') + readFileSync('src/systems/skills/SkillsPanel.svelte', 'utf8');
    const listed = new Set(DEBUG_COMMANDS.map(([, name]) => name));
    for (const name of new Set(panel.match(/\bdebug[A-Z]\w+(?=\()/g) ?? [])) expect(listed.has(name), name).toBe(true);
  });
});
