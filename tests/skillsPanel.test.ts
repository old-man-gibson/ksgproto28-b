/**
 * What the Skills panel (UI port U5, the old `panels/SkillsPanel.svelte`)
 * reads from the published views, held to what the kernel reads:
 * - the prestige view's talent, endowment and Foresight;
 * - a hinted skill's banked XP in the skills view;
 * - a technique's home skill from the held skills (`homeSkillOf`);
 * - the condition reader over the views (`src/ui/viewReader.ts`), against
 *   `conditionReader`, for every condition the content holds;
 * - "Trains at" over the world view's discovered spots (`trainingSpotsFrom`), against
 *   `trainingSpots`, for every skill and attribute.
 */
import { describe, expect, it } from 'vitest';
import type { Kernel } from '../src/kernel';
import { ATTRIBUTE_IDS } from '../src/systems/stats';
import type { AttributesState } from '../src/systems/attributes';
import { conditionMet, type Condition, type CountersView } from '../src/systems/counters';
import { RECIPE_LIST } from '../src/systems/crafting';
import { ITEM_LIST } from '../src/systems/items';
import { homeSkillOf, TECHNIQUE_LIST, techniqueHomeSkill, type MartialState } from '../src/systems/martial';
import { endowmentBonus, talentBonus, type PrestigeState, type PrestigeView } from '../src/systems/prestige';
import type { QuestsView } from '../src/systems/quests';
import { conditionReader, latentXp, SKILL_LIST, type SkillNodeView, type SkillsState, type SkillsView } from '../src/systems/skills';
import type { StatsView } from '../src/systems/stats';
import { skipTutorial } from '../src/systems/tutorial';
import { SPOTS, trainingSpots, trainingSpotsFrom, type WorldState, type WorldView } from '../src/systems/world';
import { heldLevels, viewReader } from '../src/ui/viewReader';
import { giveItem, makeGame, patch, reads, slice, equip } from './helpers';
import { sent } from './worldHelpers';

const views = (k: Kernel) => k.view().systems as Record<string, unknown>;
const prestigeView = (k: Kernel) => views(k).prestige as PrestigeView;
const skillsView = (k: Kernel) => views(k).skills as SkillsView;

function readerOf(k: Kernel) {
  const v = views(k);
  return viewReader({
    skills: v.skills as SkillsView,
    stats: v.stats as StatsView,
    counters: v.counters as CountersView,
    prestige: v.prestige as PrestigeView,
    quests: v.quests as QuestsView,
  });
}

/** Past the tutorial, with skills, attributes, counters, a quest, two boons and a dagger in hand. */
function busy(): Kernel {
  const k = makeGame({ seed: 7 });
  expect(sent(k, skipTutorial())).toBe(true);
  const dagger = giveItem(k, 'iron_dagger');
  equip(k, dagger.uid);
  patch(k, (s) => {
    const sk = s.skills as SkillsState;
    sk.skills.fighting = { level: 30, xp: 0 };
    sk.skills.smithing = { level: 12, xp: 3 };
    sk.skills.dagger_combat = { level: 9, xp: 1 };
    (s.attributes as AttributesState).attrs.str.level = 40;
    (s.attributes as AttributesState).attrs.int.level = 25;
    for (const id of ['flag:key_item:office_key', 'kills', 'crafts', 'prestige:count']) s.counters.counts[id] = 3;
    const p = s.prestige as PrestigeState;
    p.count = 2;
    p.purchases = { talent: 1, endowment: 1, foresight: 1, wayfinding: 1 };
    p.peakLevels = { fighting: 30, smithing: 12 };
    p.peakAttrs = { str: 40 };
    (s.world as WorldState).discovered = Object.keys(SPOTS);
  });
  return k;
}

describe('the prestige view for the Skills panel', () => {
  it('publishes talent and endowment by id, as talentBonus and endowmentBonus, and Foresight', () => {
    const k = busy();
    const p = slice<PrestigeState>(k, 'prestige');
    const view = prestigeView(k);
    expect(Object.keys(view.talents).sort()).toEqual(['fighting', 'smithing']);
    expect(view.talents.fighting).toBeCloseTo(talentBonus(p, 'fighting'), 12);
    expect(view.talents.smithing).toBeCloseTo(talentBonus(p, 'smithing'), 12);
    expect(view.endowments).toEqual({ str: endowmentBonus(p, 'str') });
    expect(view.foresight).toBe(true);
    expect(view.wayfinding).toBe(true);
  });

  it('is empty before the first prestige', () => {
    const view = prestigeView(makeGame({ seed: 1 }));
    expect(view.talents).toEqual({});
    expect(view.endowments).toEqual({});
    expect(view.foresight).toBe(false);
  });
});

describe('the skills view for the Skills panel', () => {
  it('a hinted skill carries the XP banked toward it, a held one none', () => {
    const k = busy();
    const state = slice<SkillsState>(k, 'skills');
    const walk = (nodes: readonly SkillNodeView[], seen: SkillNodeView[]) => {
      for (const n of nodes) {
        seen.push(n);
        walk(n.children, seen);
      }
      return seen;
    };
    const nodes = skillsView(k).categories.flatMap((c) => walk(c.nodes, []));
    expect(nodes.some((n) => n.state === 'hinted')).toBe(true);
    for (const n of nodes) expect(n.latent, n.id).toBe(n.state === 'unlocked' ? 0 : latentXp(state, n.id));
    patch(k, (s) => ((s.skills as SkillsState).latent = Object.fromEntries(nodes.filter((n) => n.state === 'hinted').map((n) => [n.id, 7]))));
    for (const n of skillsView(k).categories.flatMap((c) => walk(c.nodes, []))) if (n.state === 'hinted') expect(n.latent).toBe(7);
  });

  it('heldLevels reads every held skill and its level', () => {
    const k = busy();
    expect(Object.fromEntries(heldLevels(skillsView(k)))).toEqual(
      Object.fromEntries(Object.entries(slice<SkillsState>(k, 'skills').skills).map(([id, s]) => [id, s.level])),
    );
  });
});

describe('a technique under its home skill', () => {
  it('homeSkillOf answers what techniqueHomeSkill answers, held skills or none', () => {
    for (const k of [makeGame({ seed: 1 }), busy()]) {
      const r = reads(k);
      const held = slice<SkillsState>(k, 'skills').skills;
      for (const def of TECHNIQUE_LIST) expect(homeSkillOf(def, (id) => !!held[id]), def.id).toBe(techniqueHomeSkill(r, def));
    }
    expect(slice<MartialState>(makeGame({ seed: 1 }), 'martial').techniques).toBeDefined();
  });
});

describe('the condition reader over the views', () => {
  const contentConditions = (): Condition[] => [
    ...SKILL_LIST.flatMap((d) => d.unlock),
    ...RECIPE_LIST.flatMap((r) => (r.unlock ?? []) as Condition[]),
    ...ITEM_LIST.flatMap((d) => (d.requirements ?? []) as Condition[]),
    ...TECHNIQUE_LIST.flatMap((t) => (t.unlock ?? []) as Condition[]),
  ];

  it('answers every content condition as the kernel reader does', () => {
    const conds = contentConditions();
    expect(conds.length).toBeGreaterThan(50);
    for (const k of [makeGame({ seed: 1 }), busy()]) {
      const fromViews = readerOf(k);
      const fromKernel = conditionReader(reads(k));
      for (const c of conds) expect(conditionMet(fromViews, c), JSON.stringify(c)).toBe(conditionMet(fromKernel, c));
    }
  });

  it('reads each kind of condition, a wield tag and a bare hand included', () => {
    const k = busy();
    const r = readerOf(k);
    const kernel = conditionReader(reads(k));
    for (const tag of ['dagger', 'unarmed', 'sword']) expect(r.hasTag(tag), tag).toBe(kernel.hasTag(tag));
    for (const id of ['fighting', 'smithing', 'arcana']) expect(r.skillLevel(id), id).toBe(kernel.skillLevel(id));
    for (const id of ATTRIBUTE_IDS) expect(r.attr(id), id).toBeCloseTo(kernel.attr(id), 12);
    for (const id of ['talent', 'foresight', 'endowment', 'head_start']) expect(r.boonRank(id), id).toBe(kernel.boonRank(id));
    expect(r.counter('kills')).toBe(kernel.counter('kills'));
    expect(r.counter('never_written')).toBe(0);
  });
});

describe('Trains at, over the discovered spots', () => {
  it('lists what trainingSpots lists, for every skill and every attribute', () => {
    // The bronze pattern opens three secret recipes; Leathercrafting 4 leaves the wolf cloak shut.
    const open = busy();
    patch(open, (s) => {
      s.counters.counts['flag:pattern_bronze'] = 1;
      (s.skills as SkillsState).skills.leathercrafting = { level: 4, xp: 0 };
    });
    let listed = 0;
    for (const k of [makeGame({ seed: 1 }), busy(), open]) {
      const r = reads(k);
      const world = slice<WorldState>(k, 'world');
      const known = (views(k).world as WorldView).discovered;
      expect(known).toEqual(world.discovered);
      const reader = readerOf(k);
      const craftOpen = (act: { recipe?: string }) => {
        const recipe = RECIPE_LIST.find((x) => x.id === act.recipe);
        return !!recipe && (!recipe.unlock || (recipe.unlock as Condition[]).every((c) => conditionMet(reader, c)));
      };
      for (const def of SKILL_LIST) {
        const want = trainingSpots(r, world, { skill: def.id });
        expect(trainingSpotsFrom(known, { skill: def.id }, craftOpen), def.id).toEqual(want);
        listed += want.length;
      }
      for (const attr of ATTRIBUTE_IDS) expect(trainingSpotsFrom(known, { attr }, craftOpen), attr).toEqual(trainingSpots(r, world, { attr }));
    }
    expect(listed).toBeGreaterThan(0);
  });
});
