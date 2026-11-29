/**
 * UI port U4: the Combat panel's Active Skills list and style block. The
 * pure cases are the old `tests/rotationview.test.ts` and
 * `tests/reorder.test.ts` (slotTarget, stepTarget, visibleIds, rankNote),
 * with `moveSkillTo` as the command `combat/move-active` (UI port U6; U4
 * wrote `moveBefore` of the drawn actives through `combat/set-rotation`).
 */
import { describe, expect, it } from 'vitest';
import { enableAction, moveActive, setRotation, type CombatView } from '../src/systems/combat';
import { rankNote, slotTarget, stepTarget, visibleIds, whenText } from '../src/systems/combat/rotationText';
import { triggerLine } from '../src/ui/triggerPicker';
import { exertDetail, exertionLines, STANCE_GRID, styleTipRows } from '../src/systems/combat/styleText';
import type { MartialView } from '../src/systems/martial';
import { STYLES, type StylesView } from '../src/systems/styles';
import { learn } from './combatHelpers';
import { ask, makeGame } from './helpers';

const ABC = ['a', 'b', 'c'];
const ABCD = ['a', 'b', 'c', 'd'];

describe('stepTarget: the beforeId for one place up or down (old rotationview.test.ts)', () => {
  it('up is the previous card; down is the card two places on, or last', () => {
    expect(stepTarget(ABC, 'b', -1)).toBe('a');
    expect(stepTarget(ABC, 'c', -1)).toBe('b');
    expect(stepTarget(ABCD, 'a', 1)).toBe('c');
    expect(stepTarget(ABC, 'b', 1)).toBeNull();
  });

  it('the top card up and the bottom card down are no moves', () => {
    expect(stepTarget(ABC, 'a', -1)).toBeUndefined();
    expect(stepTarget(ABC, 'c', 1)).toBeUndefined();
  });

  it('a lone card, an empty list and an id that is not drawn are no moves', () => {
    expect(stepTarget(['a'], 'a', -1)).toBeUndefined();
    expect(stepTarget(['a'], 'a', 1)).toBeUndefined();
    expect(stepTarget([], 'a', 1)).toBeUndefined();
    expect(stepTarget(ABC, 'z', -1)).toBeUndefined();
    expect(stepTarget(ABC, 'z', 1)).toBeUndefined();
  });
});

describe('visibleIds and rankNote (old rotationview.test.ts)', () => {
  it('drops benched techniques and nothing else', () => {
    const order = ['heavy_swing', 'technique:gather', 'technique:sidestep', 'grimoire:7'];
    const triggers = {
      'technique:gather': { enabled: false },
      'technique:sidestep': { enabled: true },
      heavy_swing: { enabled: false },
      'grimoire:7': { enabled: false },
    };
    expect(visibleIds(order, triggers)).toEqual(['heavy_swing', 'technique:sidestep', 'grimoire:7']);
  });

  it('a rank that is not a turn says why', () => {
    expect(rankNote(false, false)).toBeNull();
    expect(rankNote(true, false)).toBe('Order: not fired in turn. Counters fire on a trigger.');
    expect(rankNote(false, true)).toBe('Order: switched off.');
    expect(rankNote(true, true)).toBe('Order: switched off.');
  });
});

describe('slotTarget (old reorder.test.ts)', () => {
  it('a slot is a gap: before a card, or after the last (null)', () => {
    expect(slotTarget(ABCD, 'a', 2)).toBe('c');
    expect(slotTarget(ABCD, 'a', 4)).toBeNull();
    expect(slotTarget(ABCD, 'd', 0)).toBe('a');
    expect(slotTarget(ABCD, 'c', 1)).toBe('b');
  });

  it("a card's own two gaps are no move; an id not drawn and a slot outside are none either", () => {
    expect(slotTarget(ABCD, 'b', 1)).toBeUndefined();
    expect(slotTarget(ABCD, 'b', 2)).toBeUndefined();
    expect(slotTarget(ABCD, 'z', 1)).toBeUndefined();
    expect(slotTarget(ABCD, 'a', 5)).toBeUndefined();
    expect(slotTarget(ABCD, 'a', 1.5)).toBeUndefined();
    expect(slotTarget([], 'a', 0)).toBeUndefined();
  });
});

describe('moving a card: the old moveSkillTo through combat/move-active', () => {
  const T = ['technique:gather', 'technique:lunge', 'technique:heavy_blow', 'technique:sidestep', 'technique:riposte'];
  const actives = (k: ReturnType<typeof makeGame>) => (k.view().systems.combat as CombatView).actives;

  function fighter() {
    const k = makeGame({ seed: 1 });
    for (const id of T) learn(k, id.slice('technique:'.length));
    k.dispatch(setRotation({ order: T }));
    return k;
  }

  it('the view lists the known techniques in the order set', () => {
    expect(actives(fighter())).toEqual(T);
  });

  it('every slot of the drawn list lands the card in that gap', () => {
    for (const id of T) {
      for (let slot = 0; slot <= T.length; slot++) {
        const k = fighter();
        const before = slotTarget(T, id, slot);
        if (before !== undefined) expect(k.dispatch(moveActive({ id, before })).ok).toBe(true);
        const expected = [...T];
        if (before !== undefined) {
          expected.splice(expected.indexOf(id), 1);
          expected.splice(before === null ? expected.length : expected.indexOf(before), 0, id);
        }
        expect(actives(k)).toEqual(expected);
      }
    }
  });

  it('entries the panel does not draw travel along', () => {
    const k = fighter();
    ask(k, enableAction, { id: 'technique:lunge', enabled: false });
    const v = k.view().systems.combat as CombatView;
    const drawn = visibleIds(v.actives, v.triggers);
    expect(drawn).toEqual(['technique:gather', 'technique:heavy_blow', 'technique:sidestep', 'technique:riposte']);
    k.dispatch(moveActive({ id: 'technique:riposte', before: slotTarget(drawn, 'technique:riposte', 0) ?? null }));
    expect(actives(k)).toEqual(['technique:riposte', 'technique:gather', 'technique:lunge', 'technique:heavy_blow', 'technique:sidestep']);
  });

  it('a move onto itself, of an unknown id or before an unknown id changes nothing and says why', () => {
    const k = fighter();
    const why = (id: string, before: string | null) => {
      const r = k.dispatch(moveActive({ id, before }));
      return r.ok ? null : r.reason;
    };
    expect(why('technique:gather', 'technique:gather')).toBe('"technique:gather" cannot go before itself');
    expect(why('technique:gather', 'technique:zz')).toBe('"technique:zz" is not in the rotation');
    expect(why('technique:zz', 'technique:gather')).toBe('"technique:zz" is not in the rotation');
    expect(actives(k)).toEqual(T);
    expect(why('technique:riposte', 'technique:gather')).toBeNull();
    expect(why('technique:gather', null)).toBeNull();
    expect(actives(k)).toEqual(['technique:riposte', 'technique:lunge', 'technique:heavy_blow', 'technique:sidestep', 'technique:gather']);
  });

  it('a technique row carries its status as data and its move in words', () => {
    const k = fighter();
    const row = (k.view().systems.martial as MartialView).known.find((t) => t.id === 'gather')!;
    expect(row.state.kind).toBeTruthy();
    expect(row.move).toMatch(/⟳/);
  });
});

describe('the card words', () => {
  const icon = (id: string) => `[${id}]`;
  it('the right-hand slot: off, a wind-up, the cooldown, a blocker, then the cadence', () => {
    expect(whenText({ kind: 'ready' }, 0, true, 60, undefined, icon)).toBe('off');
    expect(whenText(null, 0, false, 60, 25, icon)).toBe('winding up — 3s');
    expect(whenText({ kind: 'ready' }, 34, false, 60, undefined, icon)).toBe('⟳ 3s');
    expect(whenText({ kind: 'position', from: ['coiled'] }, 0, false, 60, undefined, icon)).toBe('⏳ [coiled]');
    expect(whenText({ kind: 'primed' }, 0, false, 60, undefined, icon)).toBe('primed');
    expect(whenText({ kind: 'ready' }, 0, false, 60, undefined, icon)).toBe('⟳ 6s');
    expect(whenText(null, 0, false, undefined, undefined, icon)).toBe('ready');
  });

  it('a trigger reads as its event, then each condition (the words of src/ui/triggerPicker.ts, UI port U7)', () => {
    expect(triggerLine({ event: 'onHit', conditions: [{ subject: 'enemy.hpPct', op: '<', value: 50 }] })).toBe('On being hit · Enemy HP < 50%');
    expect(triggerLine({ conditions: [{ subject: 'player.status', op: 'isNot', value: 'poison' }] })).toBe('You Are Afflicted By is not 🤢 Poisoned');
    // U4 printed a pool's and a technique's subject by its id ("player.hpPct <= 30") and an enum value without its glyph.
    expect(triggerLine({ conditions: [{ subject: 'player.hpPct', op: '<=', value: 30 }] })).toBe('Your HP <= 30%');
    expect(triggerLine({ conditions: [{ subject: 'enemy.range', op: 'is', value: 'ranged' }] })).toBe('Enemy Reach is 🏹 Ranged');
  });
});

describe('the style block', () => {
  it('the wheel names every stance of the content', () => {
    const stances = Object.values(STYLES).filter((s) => !s.replaces).map((s) => s.id);
    expect([...STANCE_GRID].sort()).toEqual(stances.sort());
  });

  it('a stance card says what it does, what exerting buys, and what locks it', () => {
    const rows = styleTipRows(STYLES.aggressive, STYLES.aggressive, false, 0);
    expect(rows[0].text).toBe(STYLES.aggressive.desc ?? '');
    expect(rows.some((r) => r.text === 'Exertion:')).toBe(true);
    if (STYLES.aggressive.unlock?.length) expect(rows[rows.length - 1].text).toMatch(/^🔒 Requires /);
  });

  it('the exert switch reads the stance bargain', () => {
    expect(exertDetail(undefined, false)).toBe('— this stance has nothing to buy');
    expect(exertDetail({ on: 'attack', cost: 0.02 }, false)).toBe('— click to spend 2% stamina per attack');
    expect(exertDetail({ on: 'defend', cost: 0.05 }, true)).toBe('— spending 5% stamina per blow taken');
    expect(exertDetail({ on: 'attack', cost: 0, drain: true }, true)).toBe('— every blow empties the bar');
    expect(exertionLines(undefined)).toEqual(['Costs no stamina — and buys none of its bonuses']);
    expect(exertionLines({ on: 'attack', cost: 0.02, hit: { damage: 0.1 } })).toEqual(['🫁 Spends 2% of max Stamina per attack', '+10% damage on the blow']);
  });

  it('no condition forces a stance on a new game', () => {
    expect((makeGame({ seed: 2 }).view().systems.styles as StylesView).forced).toBeNull();
  });
});
