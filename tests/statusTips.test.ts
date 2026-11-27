/**
 * A condition's card (UI port U5): `statusTipLines` over the statuses view.
 * Port of the "affliction tooltips", "the resistance line of a condition
 * tooltip" and "immunity in the tooltips" cases of the old
 * `tests/format.test.ts`.
 *
 * What changed in the call shape: `statusTipLines(bearer, held)` reads the
 * published condition (`StatusView`: intensity, stacks, ticks left, the
 * ledgers, the removal override, the resistance reading) and the bearer's
 * max HP. A condition set by hand past an immunity is a slice patched in
 * (`patch`), as the old cases pushed it onto `state.statuses`. The monster
 * case stages a fight with the Death Knight.
 */
import { describe, expect, it } from 'vitest';
import { PLAYER, type Kernel } from '../src/kernel';
import { applyStatus, STATUSES, type StatusDef, type StatusesState, type StatusesView } from '../src/systems/statuses';
import { immuneText, statusTipLines } from '../src/systems/statuses/tipLines';
import type { StatsView } from '../src/systems/stats';
import type { TitlesState } from '../src/systems/titles';
import { stage } from './combatHelpers';
import { ask, makeGame, patch } from './helpers';

const statuses = (k: Kernel) => k.view().systems.statuses as StatusesView;
const maxHp = (k: Kernel) => (k.view().systems.stats as StatsView).stats.maxHp;
const apply = (k: Kernel, id: string, extra: object = {}, who: string = PLAYER) =>
  ask(k, applyStatus, { entity: who, app: { id, intensity: 1, ...extra } as never, source: 'test' });
function lines(k: Kernel, id: string, who: string = PLAYER): string[] {
  const list = who === PLAYER ? statuses(k).player : (statuses(k).entities[who] ?? []);
  const held = list.find((s) => s.id === id);
  if (!held) throw new Error(`${who} holds no visible ${id}`);
  return statusTipLines(held, who === PLAYER ? maxHp(k) : 0);
}
/** Put a condition straight into an entity's list, past any immunity, as the old cases pushed it. */
function hold(k: Kernel, id: string, who: string = PLAYER, ticksLeft: number | null = 100): void {
  patch(k, (s) => {
    const st = s.statuses as StatusesState;
    const list = (st.held[who] ??= []);
    list.push({ id, intensity: 1, peak: 1, stacks: 1, ticksLeft, data: {} } as never);
  });
}

describe('affliction tooltips', () => {
  it('spells out what a condition is doing, per second', () => {
    const k = makeGame({ seed: 1 });
    apply(k, 'poison', { intensity: 2 });
    const l = lines(k, 'poison');
    expect(l[0]).toContain('Poisoned');
    // 0.05 flat x intensity 2 x 10 ticks = 1 poison damage per second.
    expect(l.some((x) => x.includes('1 Poison per second'))).toBe(true);
    expect(l.some((x) => x.includes('Stamina Regen'))).toBe(true);
    expect(l.some((x) => x.includes('remaining'))).toBe(true);
  });

  it('explains how a condition with no timer actually ends', () => {
    const k = makeGame({ seed: 1 });
    apply(k, 'bleeding');
    const l = lines(k, 'bleeding');
    expect(l.some((x) => x.startsWith('Ends:'))).toBe(true);
    expect(l.some((x) => x.includes('rest'))).toBe(true);
  });

  it('reports a source-authored cure rather than the default one', () => {
    const k = makeGame({ seed: 1 });
    apply(k, 'on_fire', { duration: 'permanent', removal: [{ on: 'cure', tag: 'water', effect: 'remove' }] });
    expect(lines(k, 'on_fire').some((x) => x.includes('water'))).toBe(true);
  });

  it('shows what a wound has sealed off, and what a burn still owes', () => {
    const k = makeGame({ seed: 1 });
    apply(k, 'lacerated', { intensity: 2 });
    expect(lines(k, 'lacerated').some((x) => x.includes('Max HP reduced by'))).toBe(true);
    apply(k, 'blazing');
    expect(lines(k, 'blazing').some((x) => x.includes('Healing may undo only 50%'))).toBe(true);
  });

  it('names a cure by what it cures, not by a bare tag', () => {
    const k = makeGame({ seed: 1 });
    apply(k, 'bleeding');
    expect(lines(k, 'bleeding').find((x) => x.startsWith('Ends:'))).toContain('clears with a bleed cure');
  });
});

describe('the resistance line of a condition tooltip', () => {
  const resistLine = (l: string[]) => l.find((x) => /Resisted by|Immune|Cannot be resisted/.test(x));
  /** Poison resistance from a condition the player wears. */
  const warding = (value: number): StatusDef =>
    ({
      id: 'test_warding',
      name: 'Warded',
      icon: '🛡️',
      desc: 'Test-only.',
      stacking: { mode: 'highest' },
      removal: [{ on: 'combatEnd', effect: 'remove' }],
      mods: [{ stat: 'resPoison', op: 'add', value }],
    }) as unknown as StatusDef;
  function withWarding(value: number, body: (k: Kernel) => void): void {
    STATUSES.test_warding = warding(value);
    try {
      const k = makeGame({ seed: 1 });
      apply(k, 'test_warding');
      body(k);
    } finally {
      delete STATUSES.test_warding;
    }
  }

  it('says what resists it, with the real total', () => {
    const k = makeGame({ seed: 1 });
    apply(k, 'poison');
    expect(resistLine(lines(k, 'poison'))).toBe('— Resisted by: Poison resistance 0%');
    withWarding(0.5, (w) => {
      apply(w, 'poison');
      expect(resistLine(lines(w, 'poison'))).toBe('— Resisted by: Poison resistance 50%');
    });
  });

  it('reads the figure before the cap, and says Immune at 100% or more', () => {
    withWarding(1.1, (w) => {
      // The stat is held at 75% by the cap; the line shows what the game tests.
      expect((w.view().systems.stats as StatsView).stats.resPoison).toBeCloseTo(0.75);
      hold(w, 'poison');
      expect(resistLine(lines(w, 'poison'))).toBe('— Immune (Poison resistance 110%)');
    });
  });

  it('says a vulnerability as a negative figure', () => {
    withWarding(-0.5, (w) => {
      hold(w, 'poison');
      expect(resistLine(lines(w, 'poison'))).toBe('— Resisted by: Poison resistance -50%');
    });
  });

  it('says Cannot be resisted for a condition that is exempt by design', () => {
    const k = makeGame({ seed: 1 });
    apply(k, 'surprised');
    expect(resistLine(lines(k, 'surprised'))).toBe('— Cannot be resisted');
  });

  it('says nothing for a buff', () => {
    const k = makeGame({ seed: 1 });
    apply(k, 'steady_hand');
    expect(resistLine(lines(k, 'steady_hand'))).toBeUndefined();
  });

  it('says Immune when an earned title refuses it, with no resistance involved', () => {
    const k = makeGame({ seed: 1 });
    patch(k, (s) => (s.titles as TitlesState).earned.push('iron_stomach'));
    hold(k, 'queasy');
    expect(resistLine(lines(k, 'queasy'))).toBe('— Immune');
  });

  it('reads a monster by its own resistances', () => {
    // The Death Knight declares poison 1 and nothing for slashing.
    const k = makeGame({ seed: 1 });
    const [knight] = stage(k, [{ monsterId: 'death_knight', level: 5 }]);
    hold(k, 'poison', knight.entity);
    hold(k, 'bleeding', knight.entity, null);
    expect(resistLine(lines(k, 'poison', knight.entity))).toBe('— Immune (Poison resistance 100%)');
    expect(resistLine(lines(k, 'bleeding', knight.entity))).toBe('— Resisted by: Slashing resistance 0%');
  });
});

describe('immunity in the tooltips', () => {
  const ward = {
    id: 'test_ward',
    name: 'Warded',
    icon: '🛡️',
    desc: 'Test-only.',
    stacking: { mode: 'highest' },
    removal: [{ on: 'combatEnd', effect: 'remove' }],
    immune: { elements: ['poison'] },
  } as unknown as StatusDef;

  it('says which conditions are refused', () => {
    expect(immuneText({ elements: ['poison'] })).toBe('Immune to poison conditions');
    expect(immuneText({ ids: ['bleeding'] })).toBe('Immune to Bleeding');
    expect(immuneText({ elements: ['poison', 'acid'], ids: ['bleeding'] })).toBe('Immune to poison conditions, acid conditions and Bleeding');
  });

  it('a held status tooltip states it', () => {
    STATUSES.test_ward = ward;
    try {
      const k = makeGame({ seed: 1 });
      apply(k, 'test_ward');
      expect(lines(k, 'test_ward')).toContain('— Immune to poison conditions');
    } finally {
      delete STATUSES.test_ward;
    }
  });

  it('a status with no immunity says nothing about it', () => {
    const k = makeGame({ seed: 1 });
    apply(k, 'poison');
    expect(lines(k, 'poison').some((x) => /Immune/.test(x))).toBe(false);
  });
});
