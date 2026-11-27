/**
 * The Provisions panel's card (UI port U5): `provisionLines`, the old
 * `provisionTip` of `panels/EquipmentPanel.svelte`, and the consumables
 * view's `cooling`.
 */
import { describe, expect, it } from 'vitest';
import type { Kernel } from '../src/kernel';
import { useConsumable, type ConsumablesView } from '../src/systems/consumables';
import { gradeWord, provisionLines } from '../src/systems/consumables/provisionText';
import type { MaterialsState } from '../src/systems/materials';
import { skipTutorial } from '../src/systems/tutorial';
import { makeGame, patch } from './helpers';
import { sent } from './worldHelpers';

describe('provisionLines', () => {
  it('a graded dish: its name with the grade, the status it grants for how long, what that status does at the grade', () => {
    const lines = provisionLines('hearty_stew', 'b');
    expect(lines[0]).toBe('🍲 Fine Hearty Stew');
    expect(lines).toContain('· 🍲 Well Fed for 600s');
    expect(lines).toContain('  HP restored steadily over that time');
    // Fine is x1.6: +8 max HP is 12.8 (printed 13), +10% stamina regeneration +16%.
    expect(lines).toContain('  +13 Max HP');
    expect(lines).toContain('  +16% Stamina Regen');
    expect(lines.at(-1)).toBe('· Eaten between fights. Pressed during a fight, it waits and is eaten when the fight ends.');
  });

  it('a salve restores at once, scaled by the grade, and says how long it cools', () => {
    const lines = provisionLines('healing_salve', 'c', 37);
    expect(lines).toContain('· Restores 25 + 10% of max HP at once');
    expect(lines.at(-1)).toBe('· Not ready for another 3.7s');
  });

  it('a spoiled grade warns; an ungraded item has no grade word', () => {
    expect(provisionLines('hearty_stew', 'f')).toContain('· Spoiled — this will do you harm');
    expect(gradeWord('hearty_stew', 'a')).toBe('Superb ');
    expect(gradeWord('slime_gel', 'a')).toBe('');
  });
});

describe('the consumables view’s cooling', () => {
  const rows = (k: Kernel) => (k.view().systems.consumables as ConsumablesView).rows;

  it('counts down after a use and reads 0 for an item that never cooled', () => {
    const k = makeGame({ seed: 4 });
    expect(sent(k, skipTutorial())).toBe(true);
    patch(k, (s) => {
      const m = s.materials as MaterialsState;
      m.stock.healing_salve = { c: 3 };
      m.stock.hearty_stew = { c: 2 };
    });
    expect(rows(k).find((r) => r.id === 'healing_salve')!.cooling).toBe(0);
    expect(k.dispatch(useConsumable({ id: 'healing_salve', quality: 'c' })).ok).toBe(true);
    const first = rows(k).find((r) => r.id === 'healing_salve')!.cooling;
    expect(first).toBeGreaterThan(0);
    k.tick(10);
    expect(rows(k).find((r) => r.id === 'healing_salve')!.cooling).toBe(first - 10);
    expect(rows(k).find((r) => r.id === 'hearty_stew')!.cooling).toBe(0);
    expect(k.staleViews()).toEqual([]);
  });
});
