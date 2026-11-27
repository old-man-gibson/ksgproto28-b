/**
 * The offline summary (UI step port U3, `src/ui/offline.ts`). Port of the
 * old `tests/save.test.ts` "offline progress" cases, which called
 * `runOfflineProgress(game, ms)`: here `awayFor` runs the page's catch-up
 * (`tests/offlineHelpers.ts`). The festival, first-calm and ladder-end lines
 * are tested where the old cases stood (`festival.test.ts`,
 * `exposure.test.ts`, `ladderEnd.test.ts`).
 *
 * The old "simulates training progress while away, silently" also checked
 * that nothing was logged: catch-up here keeps log lines (README of `log`),
 * so that half is not ported. The old file trained at the countryside's
 * `training_grounds`; the muster yard of `ironyard_gate` trains strength here.
 */
import { describe, expect, it } from 'vitest';
import { MS_PER_TICK, OFFLINE_CAP_MS } from '../src/kernel';
import { BONUS_CAP_TICKS, setSpending, type BonusState } from '../src/systems/bonus';
import type { ClockState } from '../src/systems/clock';
import { selectActivity } from '../src/systems/world';
import { msToTime } from '../src/ui/format';
import { nothingHappened, OFFLINE_MIN_MS } from '../src/ui/offline';
import { patch, slice } from './helpers';
import { awayFor } from './offlineHelpers';
import { gameAt, sent } from './worldHelpers';

const TEN_MINUTES = 10 * 60 * 1000;

describe('offline progress', () => {
  it('returns null for short absences', () => {
    const k = gameAt(5, 'ironyard_gate');
    expect(awayFor(k, OFFLINE_MIN_MS - 1).summary).toBeNull();
    expect(awayFor(k, OFFLINE_MIN_MS).summary).not.toBeNull();
  });

  it('simulates training progress while away', () => {
    const k = gameAt(5, 'ironyard_gate');
    expect(sent(k, selectActivity({ activity: 'train_str_muster' }))).toBe(true);
    const { summary } = awayFor(k, TEN_MINUTES);
    expect(summary).not.toBeNull();
    expect(summary!.ticks).toBe(Math.floor(TEN_MINUTES / MS_PER_TICK));
    expect(summary!.ms).toBe(TEN_MINUTES);
    expect(summary!.capped).toBe(false);
    expect(summary!.attrLevels.find((a) => a.id === 'str')?.gained).toBeGreaterThan(0);
    expect(summary!.attrLevels.find((a) => a.id === 'str')?.name).toBe('Strength');
    expect(nothingHappened(summary!)).toBe(false);
  });

  it('caps very long absences at 8 hours', () => {
    const k = gameAt(5, 'ironyard_gate');
    expect(sent(k, selectActivity({ activity: 'train_str_muster' }))).toBe(true);
    const { summary } = awayFor(k, 48 * 60 * 60 * 1000);
    expect(summary!.capped).toBe(true);
    expect(summary!.ms).toBe(OFFLINE_CAP_MS);
    expect(summary!.ticks).toBe(Math.floor(OFFLINE_CAP_MS / MS_PER_TICK));
    expect(msToTime(summary!.ms)).toBe('8h 0m');
  }, 30_000);

  it('says nothing happened when the character stood idle under a roof', () => {
    // Indoors: standing in the open at the muster yard trains Cold Resistance.
    const k = gameAt(6, 'long_gallery');
    const { summary } = awayFor(k, TEN_MINUTES);
    expect(summary!.kills).toBe(0);
    expect(summary!.goldGained).toBe(0);
    expect(summary!.attrLevels).toEqual([]);
    expect(nothingHappened(summary!)).toBe(true);
    expect(summary!.festivalSkipped).toBeUndefined();
    // The idle time went to the bank.
    expect(slice<BonusState>(k, 'bonus').banked).toBe(Math.floor(TEN_MINUTES / MS_PER_TICK));
  });

  it('lists a skill gained in the open while idle, with its name', () => {
    const k = gameAt(6, 'ironyard_gate');
    const { summary } = awayFor(k, TEN_MINUTES);
    expect(summary!.skillLevels).toEqual([{ id: 'cold_resistance', name: 'Cold Resistance', gained: 3 }]);
    expect(nothingHappened(summary!)).toBe(false);
  });

  it('spends the bank in catch-up as in play: the old catch-up ran the same Game.tick', () => {
    const k = gameAt(7, 'ironyard_gate');
    patch(k, (s) => Object.assign(s.bonus, { banked: 1000 }));
    expect(sent(k, setSpending({ on: true }))).toBe(true);
    expect(sent(k, selectActivity({ activity: 'train_str_muster' }))).toBe(true);
    const clock0 = slice<ClockState>(k, 'clock').totalTicks;
    const { summary } = awayFor(k, 60 * 1000);
    // 600 ticks asked: the first 1000 banked ticks double every one of them.
    expect(summary!.ticks).toBe(600);
    expect(slice<ClockState>(k, 'clock').totalTicks - clock0).toBe(1200);
    expect(slice<BonusState>(k, 'bonus').banked).toBe(400);
    expect(slice<BonusState>(k, 'bonus').spending).toBe(true);
    expect(BONUS_CAP_TICKS).toBeGreaterThan(1000);
  });
});
