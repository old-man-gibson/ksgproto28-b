/**
 * The Combat Stats box's group summaries (`src/ui/statSummary.ts`). Port of
 * the two summary cases of the old `tests/alphalocks.test.ts`; the stat block
 * of a new game is `statBlockOf` of a new kernel.
 */
import { describe, expect, it } from 'vitest';
import { statBlockOf } from '../src/systems/stats';
import { attackSeconds, expectedHitTaken, REFERENCE_BLOW, roughDps } from '../src/ui/statSummary';
import { makeGame, reads } from './helpers';

const fresh = () => ({ ...statBlockOf(reads(makeGame())) });

describe('the sidebar summaries', () => {
  it('rough DPS is damage over attack time, raised by the average crit', () => {
    const stats = fresh();
    stats.crit = 0;
    const plain = roughDps(stats);
    expect(plain).toBeCloseTo(stats.damage / attackSeconds(stats), 6);
    stats.crit = 0.5;
    stats.critDamage = 2;
    expect(roughDps(stats)).toBeCloseTo(plain * 1.5, 6);
  });

  it('expected hit taken goes through dodge, parry and armour', () => {
    const stats = { ...fresh(), dodge: 0, parry: 0, armor: 0, ward: 0, damageTaken: 1 };
    const bare = expectedHitTaken(stats);
    expect(bare).toBeCloseTo(REFERENCE_BLOW * (1 - (stats.resSlashing + stats.resPiercing + stats.resBludgeoning) / 3), 0);
    expect(expectedHitTaken({ ...stats, dodge: 0.5 })).toBeCloseTo(bare / 2, 6);
    expect(expectedHitTaken({ ...stats, armor: 5 })).toBeLessThan(bare);
  });
});
