/**
 * The stat tooltips (UI port U5): the stats view's published breakdown and
 * the lines of `src/ui/statTips.ts` (the old `statTipLines`, `attrTipLines`
 * and the pool cards' efficiency lines of `ui/lib/format.ts` and
 * `panels/ResourceBars.svelte`).
 *
 * - `statBreakdownOf` and `attrBreakdownOf` over the view equal
 *   `statBreakdown` and `attrBreakdown` over `kernel.modifiers()`, for every
 *   stat and attribute, on a fresh game and on a busy one (worn gear, skills,
 *   an endowment, a fused pair, the attribute ceiling).
 * - The view is the same object while the modifiers under `stats/` are
 *   unchanged, and a new one when they change (kernel decision 38: the
 *   breakdown is built once per change).
 */
import { describe, expect, it } from 'vitest';
import type { Kernel } from '../src/kernel';
import type { AttributesState } from '../src/systems/attributes';
import type { ItemsView } from '../src/systems/items';
import type { SkillsState } from '../src/systems/skills';
import {
  ATTRIBUTE_IDS,
  attrBreakdown,
  attrBreakdownOf,
  attrCeilingFact,
  endowmentFact,
  fuseFact,
  STAT_KEYS,
  statBreakdown,
  statBreakdownOf,
  statMod,
  type StatsView,
} from '../src/systems/stats';
import { skipTutorial } from '../src/systems/tutorial';
import { attrTipLines, effLines, MANA_EFF_FACTORS, STAMINA_EFF_FACTORS, statTipLines } from '../src/ui/statTips';
import { equip, giveItem, makeGame, patch, setMods } from './helpers';
import { sent } from './worldHelpers';

const statsView = (k: Kernel) => k.view().systems.stats as StatsView;
const NAMES = {
  attr: (id: string) => ({ str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' })[id] ?? id,
  fusion: () => 'Dominion',
};

function busy(): Kernel {
  const k = makeGame({ seed: 5 });
  expect(sent(k, skipTutorial())).toBe(true);
  const vest = giveItem(k, 'leather_vest', { affix: { name: 'Sturdy', mods: [{ stat: 'maxHp', op: 'add', value: 12 }] } });
  equip(k, vest.uid);
  const sword = giveItem(k, 'iron_sword');
  equip(k, sword.uid);
  patch(k, (s) => {
    (s.skills as SkillsState).skills.fighting = { level: 20, xp: 0 };
    (s.skills as SkillsState).skills.swordsmanship = { level: 12, xp: 0 };
    (s.attributes as AttributesState).attrs.str.level = 30;
    (s.attributes as AttributesState).attrs.cha.level = 18;
  });
  setMods(k, [
    endowmentFact('str', 0.12),
    fuseFact('str', 'cha'),
    attrCeilingFact(25),
    statMod('dodge', 'add', 0.9, 'Test haste'),
    statMod('damage', 'mult', 0.25, 'Test fury'),
    statMod('str', 'add', 4, 'Test belt'),
  ]);
  return k;
}

describe('the published breakdown', () => {
  it('equals statBreakdown and attrBreakdown over the collected list, for every stat and attribute', () => {
    for (const k of [makeGame({ seed: 1 }), busy()]) {
      const view = statsView(k);
      for (const key of STAT_KEYS) expect(statBreakdownOf(view, key), key).toEqual(statBreakdown(k.modifiers(), key));
      for (const attr of ATTRIBUTE_IDS) expect(attrBreakdownOf(view, attr), attr).toEqual(attrBreakdown(k.modifiers(), attr));
    }
  });

  it('carries the endowment, the fused pair and the cap where the busy game has them', () => {
    const view = statsView(busy());
    expect(attrBreakdownOf(view, 'str').endowment).toBeCloseTo(0.12, 12);
    expect(attrBreakdownOf(view, 'str').fusion?.partner).toBe('cha');
    expect(attrBreakdownOf(view, 'dex').endowment).toBeUndefined();
    expect(statBreakdownOf(view, 'dodge').capped).toBe(true);
    expect(statBreakdownOf(view, 'damage').lines.map((l) => l.source)).toContain('Test fury');
  });

  it('is the same object while the stat modifiers are unchanged, a new one when they change', () => {
    const k = busy();
    const before = statsView(k);
    k.tick(5);
    expect(statsView(k)).toBe(before);
    setMods(k, [statMod('armor', 'add', 3, 'Test plate')]);
    const after = statsView(k);
    expect(after).not.toBe(before);
    expect(statBreakdownOf(after, 'armor').lines.map((l) => l.source)).toContain('Test plate');
    expect(k.staleViews()).toEqual([]);
  });
});

describe('statTipLines', () => {
  it('reads base, each source, total; a cap that bites says so', () => {
    const view = statsView(busy());
    const dodge = statTipLines(view, 'dodge');
    expect(dodge[0]).toMatch(/^Base \d+(\.\d)?%  \(1 − 98% × 0\.996\^DEX\)$/);
    expect(dodge).toContain('+90% — Test haste');
    expect(dodge.at(-1)).toBe('Total 75% — CAPPED');
    const damage = statTipLines(view, 'damage');
    expect(damage).toContain('+25% — Test fury');
    expect(damage.at(-1)).toMatch(/^Total \d/);
  });

  it('opens the two XP multipliers with the pool each feeds', () => {
    const view = statsView(makeGame({ seed: 1 }));
    expect(statTipLines(view, 'skillXp')[0]).toMatch(/^Multiplies experience SKILLS earn/);
    expect(statTipLines(view, 'trainXp')[0]).toMatch(/^Multiplies experience ATTRIBUTES earn/);
    expect(statTipLines(view, 'armor')[0]).toMatch(/^Base /);
  });

  it('lists the weapon’s typed rider under Damage', () => {
    const k = makeGame({ seed: 3 });
    expect(sent(k, skipTutorial())).toBe(true);
    const blade = giveItem(k, 'ember_knife');
    equip(k, blade.uid);
    const weapon = (k.view().systems.items as ItemsView).slots.find((s) => s.slot === 'weapon')!.item!;
    const hits = statTipLines(statsView(k), 'damage', weapon).filter((l) => l.startsWith('on hit:'));
    expect(hits).toEqual(['on hit: +4 Heat — Ember Knife']);
    expect(statTipLines(statsView(k), 'armor', weapon).some((l) => l.startsWith('on hit:'))).toBe(false);
  });
});

describe('attrTipLines', () => {
  it('reads trained, sources, endowment, effective, the fused reading and the ceiling', () => {
    const view = statsView(busy());
    const lines = attrTipLines(view, 'str', NAMES);
    expect(lines[0]).toBe('Trained 30  (base level from XP)');
    expect(lines).toContain('+4 — Test belt');
    expect(lines).toContain('×1.120  Endowment (prestige)');
    expect(lines.some((l) => /^Effective Strength: /.test(l))).toBe(true);
    expect(lines.some((l) => /^⚛ Dominion: \+ effective Charisma \(/.test(l))).toBe(true);
    expect(lines.at(-1)).toMatch(/^Capped: formulas read 25 \(Weakest Weapon Master\)\. Gates and item requirements read \d/);
  });

  it('a plain attribute has no endowment, fusion or cap line', () => {
    // A run's ability may state a bonus of 0 (Bare Sequence): it is a source and reads as a line.
    const lines = attrTipLines(statsView(makeGame({ seed: 1 })), 'dex', NAMES);
    expect(lines[0]).toBe('Trained 1  (base level from XP)');
    expect(lines.at(-1)).toBe('Effective Dexterity: 1');
    expect(lines.filter((l) => /Endowment|⚛|Capped/.test(l))).toEqual([]);
  });
});

describe('the pool cards’ efficiency lines', () => {
  it('stamina names each attribute’s saving, the floor and the whole; mana has no floor', () => {
    const view = statsView(busy());
    const attr = (id: string) => ({ icon: id, name: NAMES.attr(id) });
    const stamina = effLines(view, STAMINA_EFF_FACTORS, view.stats.staminaEff, 0.5, attr);
    expect(stamina).toHaveLength(4);
    expect(stamina[0]).toMatch(/^str Strength \d+: 0\.1%\/pt → saves up to \d/);
    expect(stamina[2]).toBe('Floor: cost never falls below 50%');
    expect(stamina[3]).toMatch(/^Combined: \d+(\.\d+)?% cheaper to spend$/);
    const mana = effLines(view, MANA_EFF_FACTORS, view.stats.manaEff, 0, attr);
    expect(mana).toHaveLength(3);
    expect(mana[0]).toMatch(/^int Intelligence 1: 0\.033%\/pt/);
  });
});
