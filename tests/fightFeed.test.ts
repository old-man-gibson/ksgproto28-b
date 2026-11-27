/**
 * UI port U4: the fight feed and the fight summary window. The damage tip
 * cases are the old `tests/format.test.ts` "damage tooltips", unchanged;
 * the rest holds the notebook's view to the old window's use of it.
 */
import { describe, expect, it } from 'vitest';
import { dropKeptFight, keepLastFight, type CombatView } from '../src/systems/combat';
import { alignKeys, damageTipLines, fightDuration, summaryTitle, tallied } from '../src/systems/combat/feedText';
import type { DamageReport, DamageSlice } from '../src/systems/log';
import { combatOf, huntingGame } from './combatHelpers';

function slice(over: Partial<DamageSlice> = {}): DamageSlice {
  return { type: 'slashing', source: 'Iron Sword', raw: 100, armor: 0, resisted: 0, resistance: 0, pierced: 0, dealt: 100, ...over };
}

function report(over: Partial<DamageReport> = {}): DamageReport {
  return { label: 'Your attack', target: 'Wolf', steps: [{ label: 'Damage', value: 100 }], slices: [slice()], hits: 1, crit: false, total: 100, ...over };
}

describe('damage tooltips (old format.test.ts)', () => {
  const text = (r: DamageReport) =>
    damageTipLines(r)
      .map((l) => l.text)
      .join('\n');

  it('stays short when nothing interfered with the blow', () => {
    const lines = text(report());
    expect(lines).toContain('Your attack → Wolf');
    expect(lines).toContain('Slashing — Iron Sword: 100 → 100');
    expect(lines).toContain('100 damage dealt');
    expect(lines).not.toContain('resistance');
    expect(lines).not.toContain('Stopped');
  });

  it('names every type, its source, and what each defence took', () => {
    const lines = text(
      report({
        hits: 2,
        slices: [
          slice({ raw: 100, resisted: 25, resistance: 0.25, pierced: 0.35, dealt: 75 }),
          slice({ type: 'lightning', source: 'Minor Rune of Thunder', raw: 6, dealt: 6 }),
        ],
        total: 81,
      }),
    );
    expect(lines).toContain('Swing (×2 hits):');
    expect(lines).toContain('⛨ 25% resistance shed 25');
    expect(lines).toContain('⟂ penetration erased 35% of its Slashing resistance');
    expect(lines).toContain('Lightning — Minor Rune of Thunder: 6 → 6');
    expect(lines).toContain('Stopped 25 of 106 (23.6%)');
  });

  it('reads a vulnerability as damage added, not shed', () => {
    const lines = text(report({ slices: [slice({ resisted: -50, resistance: -0.5, dealt: 150 })], total: 150 }));
    expect(lines).toContain('⚠ vulnerable to it — 50 extra (50%)');
    expect(lines).toContain('Vulnerability added 50');
  });

  it('explains a blow that armor swallowed whole but that still landed', () => {
    const lines = text(report({ label: 'The Wolf', target: 'You', incoming: true, slices: [slice({ raw: 5, armor: 5, dealt: 1 })], total: 1 }));
    expect(lines).toContain('🛡 armor absorbed 5');
    expect(lines).toContain('⤓ every blow lands for at least 1');
    expect(lines).toContain('1 damage taken');
  });
});

describe('feed and window words', () => {
  it('an affliction row appears once it has something to report', () => {
    expect(tallied([{ label: 'poisoned', qty: 0.3 }, { label: 'bled', qty: 2.6 }])).toEqual([{ label: 'bled', qty: 2.6 }]);
  });

  it('a fight length reads in tenths under a minute, minutes and seconds above', () => {
    expect(fightDuration(125)).toBe('12.5s');
    expect(fightDuration(1250)).toBe('2m 5s');
  });

  it('the window title follows the outcome', () => {
    expect(summaryTitle('dead')).toBe('💀 You died');
    expect(summaryTitle('knocked_out')).toBe('💫 You were knocked out');
    expect(summaryTitle('won')).toBe('⚔️ Fight over');
  });
});

describe('feed line keys across publishes', () => {
  const run = () => {
    let n = 100;
    return () => ++n;
  };

  it('a line keeps its key while lines drop at the start, fold at the end and arrive after it', () => {
    const next = run();
    expect(alignKeys([], [], ['a', 'b', 'c'], next)).toEqual([101, 102, 103]);
    expect(alignKeys(['a', 'b', 'c'], [1, 2, 3], ['a', 'b', 'c'], next)).toEqual([1, 2, 3]);
    expect(alignKeys(['a', 'b', 'c'], [1, 2, 3], ['a', 'b', 'c x2'], next)).toEqual([1, 2, 3]);
    expect(alignKeys(['a', 'b', 'c'], [1, 2, 3], ['b', 'c', 'd'], next)).toEqual([2, 3, 104]);
    expect(alignKeys(['a', 'b', 'c'], [1, 2, 3], ['b', 'c x2', 'd', 'e'], next)).toEqual([2, 3, 105, 106]);
  });

  it('a list with nothing in common gets new keys', () => {
    expect(alignKeys(['a', 'b'], [1, 2], ['x', 'y'], run())).toEqual([101, 102]);
  });
});

describe('the notebook in the combat view', () => {
  function afterAFight() {
    const k = huntingGame(5);
    for (let i = 0; i < 3000 && !combatOf(k).lastFight; i++) k.tick(1);
    expect(combatOf(k).lastFight).not.toBeNull();
    return k;
  }

  it('a kept fight is published whole, and the copy is made once', () => {
    const k = afterAFight();
    expect(k.dispatch(keepLastFight()).ok).toBe(true);
    const a = k.view().systems.combat as CombatView;
    expect(a.notebook).toHaveLength(1);
    expect(a.notebook[0].ledger).toEqual(a.lastFight);
    expect(a.notebook[0].worst).toBe(a.lastFight!.incoming[0]?.label ?? null);
    k.tick(1);
    const b = k.view().systems.combat as CombatView;
    expect(b.notebook[0].ledger).toBe(a.notebook[0].ledger);
  });

  it('a dropped fight leaves the notebook', () => {
    const k = afterAFight();
    k.dispatch(keepLastFight());
    const id = (k.view().systems.combat as CombatView).notebook[0].id;
    expect(k.dispatch(dropKeptFight({ id })).ok).toBe(true);
    expect((k.view().systems.combat as CombatView).notebook).toEqual([]);
  });
});
