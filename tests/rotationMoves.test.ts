/**
 * Moving an active in the rotation: `combat/move-active`, the old
 * `Game.moveSkillTo` over the materialised order (UI port U6). Port of the
 * "moveSkillTo places an entry before a target, or last for null" and
 * "reordering steps across a HIDDEN entry rather than being eaten by it"
 * cases of the old `tests/triggers.test.ts` ("active-skill rotation"), and a
 * new case: a spell stood down keeps its place through a move, which U4's
 * move (the drawn actives written whole through `combat/set-rotation`) lost.
 *
 * What changed in the call shape: `g.moveSkillTo(id, before)` is the command;
 * `activeRotation(g.state)` is the combat view's `actives`;
 * `g.setSkillEnabled(technique, false)` is `martial/set-slotted`; a move onto
 * itself answers a reason (the old returned silently).
 */
import { describe, expect, it } from 'vitest';
import type { Kernel } from '../src/kernel';
import { moveActive, setRotation, type CombatState, type CombatView } from '../src/systems/combat';
import { setSlotted } from '../src/systems/martial';
import { setPrepared } from '../src/systems/spellcraft';
import { inscribe, learn } from './combatHelpers';
import { makeGame, slice } from './helpers';

const actives = (g: Kernel) => (g.view().systems.combat as CombatView).actives;
const stored = (g: Kernel) => slice<CombatState>(g, 'combat').rotation;
const moveTo = (g: Kernel, id: string, before: string | null) => g.dispatch(moveActive({ id, before }));

/** A fighter whose ledger holds Gather and Heavy Blow. */
function brawler(seed: number): Kernel {
  const g = makeGame({ seed });
  learn(g, 'gather');
  learn(g, 'heavy_blow');
  return g;
}

describe('active-skill rotation', () => {
  it('moveSkillTo places an entry before a target, or last for null', () => {
    const g = brawler(13);
    learn(g, 'sidestep');
    const [a, b, c] = actives(g);
    moveTo(g, c, a); // last to first
    expect(actives(g)).toEqual([c, a, b]);
    moveTo(g, c, null); // first to last
    expect(actives(g)).toEqual([a, b, c]);
    expect(moveTo(g, a, a).ok).toBe(false); // onto itself: no move, with a reason
    expect(actives(g)).toEqual([a, b, c]);
  });

  it('reordering steps across a HIDDEN entry rather than being eaten by it', () => {
    // Benched techniques stay in the order but are not shown, so a
    // visible-neighbour move must carry them along.
    const g = brawler(14);
    learn(g, 'sidestep');
    const [a, hidden, c] = actives(g);
    expect(g.dispatch(setSlotted({ technique: hidden.slice('technique:'.length), on: false })).ok).toBe(true);
    // The panel asks: put `c` before `a` (its visible predecessor).
    moveTo(g, c, a);
    const order = actives(g);
    expect(order[0]).toBe(c);
    expect(order).toContain(hidden); // still there, just travelled
    expect(order).toHaveLength(3);
  });

  it('a spell stood down keeps its place through a move and comes back to it', () => {
    const g = brawler(15);
    learn(g, 'sidestep');
    const spell = inscribe(g, { school: 'arcane', words: ['fire', 'pierce'] });
    expect(g.dispatch(setRotation({ order: [spell, 'technique:gather', 'technique:heavy_blow', 'technique:sidestep'] })).ok).toBe(true);
    expect(actives(g)).toEqual([spell, 'technique:gather', 'technique:heavy_blow', 'technique:sidestep']);

    const uid = Number(spell.slice('grimoire:'.length));
    expect(g.dispatch(setPrepared({ uid, prepared: false })).ok).toBe(true);
    expect(actives(g)).not.toContain(spell);

    // Sidestep before Gather, among the cards drawn now.
    expect(moveTo(g, 'technique:sidestep', 'technique:gather').ok).toBe(true);
    expect(stored(g)).toEqual([spell, 'technique:sidestep', 'technique:gather', 'technique:heavy_blow']);

    // Prepared again, it stands where it stood.
    expect(g.dispatch(setPrepared({ uid, prepared: true })).ok).toBe(true);
    expect(actives(g)).toEqual([spell, 'technique:sidestep', 'technique:gather', 'technique:heavy_blow']);
  });

  it('a move writes the order out whole first, as the old materialised order', () => {
    const g = brawler(16);
    expect(stored(g)).toEqual([]);
    moveTo(g, 'technique:heavy_blow', 'technique:gather');
    expect(stored(g)).toEqual(['technique:heavy_blow', 'technique:gather']);
  });
});
