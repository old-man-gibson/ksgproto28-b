/**
 * Loadouts (UI port U6): a whole fighting identity saved under a name and
 * put back. Port of the "loadouts" cases of the old `tests/triggers.test.ts`.
 * The old save migration cases (v28 to v29, v29 to v30) are not ported: the
 * save here starts at version 1; the martial slice's step 2 adds the shelf
 * (`tests/fixtures/martial/v3.json`).
 *
 * What changed in the call shape:
 * - `g.saveLoadout`, `applyLoadout`, `deleteLoadout` are the commands
 *   `martial/save-loadout`, `martial/apply-loadout`, `martial/delete-loadout`;
 *   a blank name, an unknown name answer a reason (the old returned
 *   silently).
 * - `g.moveSkillTo(id, before)` writes the materialised order with the move
 *   through `combat/set-rotation` (helper `moveTo`); `setSkillEnabled` of a
 *   technique is `martial/set-slotted`; the old trigger editor's
 *   `setSkillEvent`, `addSkillCondition` and `updateSkillCondition` write a
 *   whole trigger through `combat/set-trigger`.
 * - `inscribeArcane` and `createItem` write the book and the pack directly
 *   (`inscribe`, `giveItem`); preparing and equipping go through their
 *   commands.
 */
import { describe, expect, it } from 'vitest';
import type { CommandResult, Kernel } from '../src/kernel';
import { materialiseRotation, setRotation, setTrigger, type CombatState, type CombatView, type SkillTrigger } from '../src/systems/combat';
import type { ItemsState } from '../src/systems/items';
import { applyLoadout, deleteLoadout, saveLoadout, setSlotted, toggleDrill, type Loadout, type MartialState } from '../src/systems/martial';
import { preparedSpells, setPrepared, type SpellcraftState } from '../src/systems/spellcraft';
import { inscribe, learn, logOf } from './combatHelpers';
import { ask, equip, giveItem, makeGame, patch, slice, unequip } from './helpers';

const mOf = (g: Kernel) => slice<MartialState>(g, 'martial');
const cOf = (g: Kernel) => slice<CombatState>(g, 'combat');
const book = (g: Kernel) => slice<SpellcraftState>(g, 'spellcraft');
const pack = (g: Kernel) => slice<ItemsState>(g, 'items');
const actives = (g: Kernel) => (g.view().systems.combat as CombatView).actives;
const uidOf = (id: string) => Number(id.slice('grimoire:'.length));

function planned(seed: number): Kernel {
  const g = makeGame({ seed });
  learn(g, 'gather');
  learn(g, 'heavy_blow');
  learn(g, 'sidestep');
  return g;
}

/** The old `moveSkillTo`: the materialised order with `id` put before `before` (last for null). */
function moveTo(g: Kernel, id: string, before: string | null): void {
  const order = ask(g, materialiseRotation, undefined);
  const from = order.indexOf(id);
  if (from === -1 || id === before) return;
  order.splice(from, 1);
  const at = before === null ? order.length : order.indexOf(before);
  if (at === -1) order.splice(from, 0, id);
  else order.splice(at, 0, id);
  expect(g.dispatch(setRotation({ order })).ok).toBe(true);
}

const bench = (g: Kernel, technique: string, on: boolean) => g.dispatch(setSlotted({ technique, on }));
const drill = (g: Kernel, technique: string) => g.dispatch(toggleDrill({ technique }));
const save = (g: Kernel, name: string) => g.dispatch(saveLoadout({ name }));
const apply = (g: Kernel, name: string) => g.dispatch(applyLoadout({ name }));
const setTrig = (g: Kernel, id: string, trigger: SkillTrigger) => expect(g.dispatch(setTrigger({ id, trigger })).ok).toBe(true);
/** A refusal's reason, null when the command was done. */
const reasonOf = (result: CommandResult): string | null => (result.ok ? null : result.reason);
const pushPlan = (g: Kernel, plan: Loadout) =>
  patch(g, (slices) => {
    slices.martial.loadouts.push(plan);
  });

describe('loadouts', () => {
  it('saves order, bench switches and drills; applying restores them', () => {
    const g = planned(20);
    moveTo(g, 'technique:sidestep', 'technique:gather');
    expect(bench(g, 'heavy_blow', false).ok).toBe(true);
    expect(drill(g, 'gather').ok).toBe(true);
    expect(save(g, 'duel').ok).toBe(true);

    // Wander off the plan.
    moveTo(g, 'technique:sidestep', null);
    expect(bench(g, 'heavy_blow', true).ok).toBe(true);
    drill(g, 'gather');
    drill(g, 'sidestep');

    expect(apply(g, 'duel').ok).toBe(true);
    expect(actives(g)[0]).toBe('technique:sidestep');
    expect(cOf(g).triggers['technique:heavy_blow'].enabled).toBe(false);
    expect(mOf(g).drilling).toEqual(['gather']);
  });

  it('saving the same name overwrites; delete removes it', () => {
    const g = planned(21);
    save(g, 'a');
    save(g, 'a');
    expect(mOf(g).loadouts).toHaveLength(1);
    // Blank names are refused, with the reason.
    expect(reasonOf(save(g, '  '))).toBe('a loadout needs a name');
    expect(mOf(g).loadouts).toHaveLength(1);
    expect(g.dispatch(deleteLoadout({ name: 'a' })).ok).toBe(true);
    expect(mOf(g).loadouts).toHaveLength(0);
    expect(reasonOf(g.dispatch(deleteLoadout({ name: 'a' })))).toBe('no loadout is named "a"');
    expect(reasonOf(apply(g, 'a'))).toBe('no loadout is named "a"');
  });

  it('applying grants nothing: unknown ids stay inert, drills stay known', () => {
    const g = planned(22);
    pushPlan(g, {
      name: 'ghost',
      order: ['technique:iai_draw', 'technique:gather'],
      benched: [],
      drilling: ['iai_draw', 'gather'], // iai_draw is not in the ledger
    });
    expect(apply(g, 'ghost').ok).toBe(true);
    expect(actives(g)).not.toContain('technique:iai_draw');
    expect(mOf(g).drilling).toEqual(['gather']);
  });

  // A loadout is a whole fighting identity, not just a rotation: the spells
  // you hold ready and the gear you wear come back with it.
  it('saves prepared spells and worn equipment, and restores both', () => {
    const g = planned(23);
    const bolt = uidOf(inscribe(g, { school: 'arcane', words: ['fire', 'pierce'] }, { prepared: false }));
    expect(g.dispatch(setPrepared({ uid: bolt, prepared: true })).ok).toBe(true);
    const sword = giveItem(g, 'iron_sword');
    expect(equip(g, sword.uid).ok).toBe(true);
    expect(save(g, 'duellist').ok).toBe(true);

    // Wander off the plan entirely.
    g.dispatch(setPrepared({ uid: bolt, prepared: false }));
    unequip(g, 'weapon');

    expect(apply(g, 'duellist').ok).toBe(true);
    expect(preparedSpells(book(g)).map((s) => s.uid)).toEqual([bolt]);
    expect(pack(g).equipment.weapon?.uid).toBe(sword.uid);
  });

  // A plan is not just which moves are in the rotation, but when each one is
  // allowed to fire: the conditions are the build.
  it('saves firing conditions and restores them', () => {
    const g = planned(26);
    setTrig(g, 'technique:gather', { event: 'onCrit', conditions: [{ subject: 'player.hpPct', op: '<=', value: 40 }] });
    save(g, 'careful');

    // Fiddle afterwards: a different event, an extra condition.
    setTrig(g, 'technique:gather', {
      event: 'onDodge',
      conditions: [
        { subject: 'player.hpPct', op: '<=', value: 40 },
        { subject: 'player.hpPct', op: '>=', value: 90 },
      ],
    });

    apply(g, 'careful');
    const t = cOf(g).triggers['technique:gather'];
    expect(t.event).toBe('onCrit');
    expect(t.conditions).toEqual([{ subject: 'player.hpPct', op: '<=', value: 40 }]);
  });

  it('the plan is the plan: an overlay added since is cleared, not merged', () => {
    const g = planned(27);
    save(g, 'plain'); // nothing configured on anything
    setTrig(g, 'technique:heavy_blow', { conditions: [{ subject: 'player.hpPct', op: '>=', value: 50 }] });
    expect(cOf(g).triggers['technique:heavy_blow'].conditions).toHaveLength(1);

    apply(g, 'plain');
    expect(cOf(g).triggers['technique:heavy_blow']).toBeUndefined();
  });

  it('a saved plan never aliases live state: editing one cannot rewrite the other', () => {
    const g = planned(28);
    setTrig(g, 'technique:gather', { conditions: [{ subject: 'player.hpPct', op: '<=', value: 40 }] });
    save(g, 'snapshot');
    setTrig(g, 'technique:gather', { conditions: [{ subject: 'player.hpPct', op: '<=', value: 99 }] });
    expect(mOf(g).loadouts[0].triggers!['technique:gather'].conditions![0].value).toBe(40);

    apply(g, 'snapshot');
    expect(cOf(g).triggers['technique:gather'].conditions![0].value).toBe(40);
    // And the reverse: editing after applying does not reach back into the plan.
    setTrig(g, 'technique:gather', { conditions: [{ subject: 'player.hpPct', op: '<=', value: 7 }] });
    expect(mOf(g).loadouts[0].triggers!['technique:gather'].conditions![0].value).toBe(40);
  });

  it('a plan from before triggers were captured still restores its bench switches', () => {
    const g = planned(29);
    pushPlan(g, {
      name: 'legacy',
      order: ['technique:gather', 'technique:heavy_blow'],
      benched: ['technique:heavy_blow'],
      drilling: [],
      // no `triggers`: this plan predates them
    });
    setTrig(g, 'technique:gather', { conditions: [{ subject: 'player.hpPct', op: '<=', value: 40 }] });

    apply(g, 'legacy');
    expect(cOf(g).triggers['technique:heavy_blow'].enabled).toBe(false);
    expect(cOf(g).triggers['technique:gather'].enabled).toBe(true);
    // It never knew about conditions, so it leaves them alone rather than wiping.
    expect(cOf(g).triggers['technique:gather'].conditions).toHaveLength(1);
  });

  it('applying stands down spells the plan did not prepare', () => {
    const g = planned(24);
    const kept = uidOf(inscribe(g, { school: 'arcane', words: ['fire'] }, { prepared: false }));
    g.dispatch(setPrepared({ uid: kept, prepared: true }));
    save(g, 'one spell');

    const extra = uidOf(inscribe(g, { school: 'arcane', words: ['ice'] }, { prepared: false }));
    g.dispatch(setPrepared({ uid: extra, prepared: true }));
    expect(preparedSpells(book(g))).toHaveLength(2);

    apply(g, 'one spell');
    expect(preparedSpells(book(g)).map((s) => s.uid)).toEqual([kept]);
  });

  it('conjures nothing: a forgotten spell, a sold blade and unmet requirements all stay out', () => {
    const g = planned(25);
    const greatsword = giveItem(g, 'steel_greatsword'); // needs STR 12
    pushPlan(g, {
      name: 'wishful',
      order: [],
      benched: [],
      drilling: [],
      spells: [9999], // never inscribed
      equipment: { weapon: greatsword.uid, head: 4242 }, // one unowned uid
    });

    apply(g, 'wishful');
    expect(preparedSpells(book(g))).toHaveLength(0);
    expect(book(g).grimoire).toHaveLength(0); // nothing was written into the book
    expect(pack(g).equipment.weapon).toBeUndefined(); // STR 1 cannot hold it
    expect(pack(g).equipment.head).toBeUndefined();
    expect(pack(g).inventory.map((i) => i.uid)).toContain(greatsword.uid); // and it stayed in the pack

    // Meet the requirement and the same plan now dresses you.
    patch(g, (slices) => {
      slices.attributes.attrs.str.level = 20;
    });
    apply(g, 'wishful');
    expect(pack(g).equipment.weapon?.uid).toBe(greatsword.uid);
  });
});

describe('the loadout shelf in the martial view', () => {
  it('names the plans and every item uid they name, and keeps both arrays while the shelf is unchanged', () => {
    const g = planned(30);
    const sword = giveItem(g, 'iron_sword');
    equip(g, sword.uid);
    save(g, 'one');
    const first = g.view().systems.martial as { loadouts: string[]; loadoutUids: number[] };
    expect(first.loadouts).toEqual(['one']);
    expect(first.loadoutUids).toEqual([sword.uid]);
    g.tick(5);
    const later = g.view().systems.martial as { loadouts: string[]; loadoutUids: number[] };
    expect(later.loadouts).toBe(first.loadouts);
    expect(later.loadoutUids).toBe(first.loadoutUids);
    save(g, 'two');
    expect((g.view().systems.martial as { loadouts: string[] }).loadouts).toEqual(['one', 'two']);
  });

  it('saving materialises the rotation, as the old save did', () => {
    const g = planned(31);
    expect(cOf(g).rotation).toEqual([]);
    save(g, 'x');
    expect(cOf(g).rotation).toEqual(actives(g));
    expect(mOf(g).loadouts[0].order).toEqual(cOf(g).rotation);
  });

  it('applying logs the plan by name', () => {
    const g = planned(32);
    save(g, 'duel');
    apply(g, 'duel');
    expect(logOf(g)).toContain('⚔️ Loadout applied: duel');
  });
});
