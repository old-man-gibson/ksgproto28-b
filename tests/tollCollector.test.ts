/**
 * The toll collector's spell flag (UI port U5c, gap 1). A working of the
 * player's while the collector is in the fight sets
 * `flag:toll_encounter_spell`; the collector's kill sets
 * `flag:toll_brute_force` (the secret title Procedural Objection) only when
 * the flag is not set; every ending of a fight forgets the flag (old
 * `combat.ts` `closeCombat`, line 5334).
 *
 * The first two cases are ports of the old `tests/flooded-floor.test.ts`
 * ("the submerged toll collector") and keep their names. Call shape
 * changes: the fight is started at the toll hall's site with the request
 * `combat/start-forced`; the test spell is a `SpellSpec` cast with
 * `castCraftedAttack` through the probe, and the kill it makes is swept by
 * combat's next tick after the collector's address (the old cast swept its
 * own dead); `state.stats` is the counters slice, a key item the counter
 * `flag:key_item:<id>`, `state.titles` the titles slice. The old
 * `toBeUndefined()` of the flag is the key's absence from the counters.
 * The other cases are new.
 */
import { describe, expect, it } from 'vitest';
import type { Kernel } from '../src/kernel';
import { abandon, startForced, TOLL_SPELL_FLAG } from '../src/systems/combat';
import type { CountersState } from '../src/systems/counters';
import { castCraftedAttack, type SpellSpec } from '../src/systems/spellcraft';
import type { DamageType } from '../src/systems/stats';
import { TITLES, type TitlesState } from '../src/systems/titles';
import { combatOf, counterOf, inscribe, logOf, patchFight, setPool, SITES } from './combatHelpers';
import { ask, makeGame, patch, run, slice } from './helpers';
import { gameAt } from './worldHelpers';

const titlesOf = (k: Kernel): string[] => slice<TitlesState>(k, 'titles').earned;
const flagSet = (k: Kernel): boolean => TOLL_SPELL_FLAG in slice<CountersState>(k, 'counters').counts;

/** At the toll hall with its forced fight open. The old `boss`. */
function boss(seed = 42): Kernel {
  const k = gameAt(seed, 'f1_toll_hall');
  patch(k, (slices) => {
    slices.attributes.attrs.con.level = 40;
    slices.attributes.attrs.int.level = 10;
  });
  setPool(k, 'hp', 1000);
  setPool(k, 'mana', 100);
  expect(ask(k, startForced, { site: SITES.f1_toll_hall })).toBe(true);
  return k;
}

/** The old test spell. */
function spell(type: DamageType, power = 0.01): SpellSpec {
  return { name: 'Test spell', icon: '✨', school: 'arcane', manaCost: 1, cooldown: 20, target: 'one', strikes: [{ type, power }] };
}

const cast = (k: Kernel, spec: SpellSpec): void => run(k, (ctx) => castCraftedAttack(ctx as never, 'test', spec));

function untilClosed(k: Kernel, ticks = 10000): void {
  for (let i = 0; combatOf(k).fight && i < ticks; i++) k.tick();
  expect(combatOf(k).fight).toBeNull();
}

/** The collector at 1 HP, its address over, the player's bar past full: the next swing kills. The old `finish`. */
function finish(k: Kernel): void {
  patchFight(k, (state) => {
    state.fight!.introTicks = 0;
    state.fight!.enemies[0]!.hp = 1;
    state.fight!.playerBar = 100000;
  });
  untilClosed(k);
}

/** A new game loaded from this one's save. The old `new Game(deserialize(serialize(state)))`. */
function reload(k: Kernel): Kernel {
  const loaded = makeGame({ seed: 1 });
  const result = loaded.load(k.save(0));
  if (!result.ok) throw new Error(result.error);
  return loaded;
}

describe('the submerged toll collector (old tests/flooded-floor.test.ts)', () => {
  it('awards the secret title on a spell-free kill; a lethal spell silently disqualifies it', () => {
    const brute = boss();
    finish(brute);
    expect(titlesOf(brute)).toContain('procedural_objection');
    expect(counterOf(brute, 'flag:key_item:toll_stamp')).toBe(1);
    expect(counterOf(brute, 'boss:f1_toll_hall')).toBe(1);
    expect(TITLES.procedural_objection.secret).toBe(true);
    const caster = boss();
    cast(caster, spell('heat', 100000));
    untilClosed(caster);
    expect(titlesOf(caster)).not.toContain('procedural_objection');
    expect(logOf(caster).join('\n')).not.toContain('Procedural Objection');
    expect(counterOf(caster, 'flag:key_item:toll_stamp')).toBe(1);
  });

  it('preserves cast disqualification across a reload and resumes the forced encounter', () => {
    const g = boss();
    cast(g, spell('heat'));
    const loaded = reload(g);
    expect(counterOf(loaded, TOLL_SPELL_FLAG)).toBe(1);
    loaded.tick();
    expect(combatOf(loaded).fight?.forced).toBe(true);
    finish(loaded);
    expect(titlesOf(loaded)).not.toContain('procedural_objection');
    expect(flagSet(loaded)).toBe(false);
  });
});

describe('the spell flag lasts one fight (UI port U5c, old combat.ts 5334)', () => {
  it('a working in a fight that is walked away from does not count against the next: a spell-free win earns the title', () => {
    const k = boss();
    cast(k, spell('heat'));
    expect(counterOf(k, TOLL_SPELL_FLAG)).toBe(1);
    expect(ask(k, abandon, undefined)).toBe(true);
    expect(flagSet(k)).toBe(false);
    // Still in the hall: the forced fight opens again, and this one is won without a spell.
    expect(ask(k, startForced, { site: SITES.f1_toll_hall })).toBe(true);
    finish(k);
    expect(titlesOf(k)).toContain('procedural_objection');
    expect(flagSet(k)).toBe(false);
  });

  it('a working and the end of the fight in one handler: the flag is still forgotten', () => {
    const k = boss();
    run(k, (ctx) => {
      castCraftedAttack(ctx as never, 'test', spell('heat'));
      ctx.request(abandon, undefined);
    });
    expect(flagSet(k)).toBe(false);
  });

  it('a lethal working from the rotation disqualifies the kill and leaves no flag behind', () => {
    const k = boss();
    inscribe(k, { school: 'arcane', words: ['fire'] });
    finish(k);
    expect(counterOf(k, 'boss:f1_toll_hall')).toBe(1);
    expect(titlesOf(k)).not.toContain('procedural_objection');
    expect(counterOf(k, 'flag:toll_brute_force')).toBe(0);
    expect(flagSet(k)).toBe(false);
  });

  it('a fight that never had the flag closes without a clear: nothing reaches the skip log', () => {
    const k = makeGame({ seed: 42 });
    expect(ask(k, startForced, { site: SITES.woods_edge })).toBe(true);
    expect(ask(k, abandon, undefined)).toBe(true);
    expect(flagSet(k)).toBe(false);
    expect(k.skips().filter((s) => s.action === 'counters/clear')).toEqual([]);
  });
});
