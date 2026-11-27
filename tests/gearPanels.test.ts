/**
 * What the gear panels (UI port U5: the Equipment panel's slots and windows,
 * the Inventory panel's pack) read from the items view, and the words they
 * share (`src/systems/items/itemUi.ts`, the old helpers of
 * `panels/EquipmentPanel.svelte`).
 */
import { describe, expect, it } from 'vitest';
import type { Kernel } from '../src/kernel';
import { affixOfId, AFFIX_LIST, type ItemsState, type ItemsView } from '../src/systems/items';
import { fitNote, handName, optionFor, pickLabel, rarityName, slotText } from '../src/systems/items/itemUi';
import { skipTutorial } from '../src/systems/tutorial';
import { equip, giveItem, makeGame, patch, slice } from './helpers';
import { sent } from './worldHelpers';

const view = (k: Kernel) => k.view().systems.items as ItemsView;

function game(): Kernel {
  const k = makeGame({ seed: 9 });
  expect(sent(k, skipTutorial())).toBe(true);
  return k;
}

describe('the items view for the gear panels', () => {
  it('a row carries the affix it dropped with, name and modifiers', () => {
    const k = game();
    const sharp = affixOfId(AFFIX_LIST.find((a) => a.name === 'Sharp')!.id);
    const sword = giveItem(k, 'iron_sword', { affix: sharp });
    const row = view(k).inventory.find((r) => r.uid === sword.uid)!;
    expect(row.affix).toEqual(sharp);
    expect(row.name).toBe('Sharp Iron Sword');
  });

  it('publishes the body’s grants', () => {
    const k = game();
    expect(view(k).grants).toEqual([]);
    patch(k, (s) => ((s.items as ItemsState).bearer.grants = ['arms:+2', 'onehand:*']));
    expect(view(k).grants).toEqual(['arms:+2', 'onehand:*']);
    expect(view(k).arms).toBe(4);
  });

  it('a pack row compares with the piece worn in its own slot', () => {
    const k = game();
    const worn = giveItem(k, 'leather_vest');
    equip(k, worn.uid);
    const sturdy = giveItem(k, 'leather_vest', { affix: affixOfId(AFFIX_LIST.find((a) => a.name === 'Sturdy')!.id) });
    const row = view(k).inventory.find((r) => r.uid === sturdy.uid)!;
    const cmp = optionFor(row, 'chest')!.compare!;
    expect(cmp.wornName).toBe('Leather Vest');
    expect(cmp.lines.map((l) => l.text)).toEqual(['Max HP: +12 vs worn']);
    expect(cmp.lines[0].better).toBe(true);
    expect(slice<ItemsState>(k, 'items').equipment.chest?.uid).toBe(worn.uid);
  });
});

describe('the gear panels’ words', () => {
  it('names the fit of a hand that is not the piece’s own, and nothing at full effect', () => {
    const k = game();
    const sword = giveItem(k, 'iron_sword');
    const dagger = giveItem(k, 'iron_dagger');
    const rows = view(k).inventory;
    const s = rows.find((r) => r.uid === sword.uid)!;
    const d = rows.find((r) => r.uid === dagger.uid)!;
    expect(fitNote(s, 'weapon')).toBe('');
    expect(fitNote(s, 'offhand')).toMatch(/^ \(\d+%\)$/);
    expect(fitNote(d, 'offhand')).toBe('');
    expect(handName('weapon')).toBe('main hand');
    expect(handName('offhand')).toBe('off hand');
  });

  it('a pick line names the count, the rune slots while runecarving is open, and the fit', () => {
    const k = game();
    const sword = giveItem(k, 'iron_sword', { slots: 2 });
    const row = view(k).inventory.find((r) => r.uid === sword.uid)!;
    expect(pickLabel(row, 3, 'weapon', true)).toBe('Iron Sword ×3 · 2 slots');
    expect(pickLabel(row, 1, 'weapon', false)).toBe('Iron Sword');
    expect(pickLabel(row, 1, 'offhand', false)).toMatch(/^Iron Sword \(\d+%\)$/);
    expect(slotText({ slots: 1 })).toBe('1 slot');
    expect(rarityName({ rarity: 'common' })).toBe('Common');
    expect(rarityName({ rarity: 'rare' })).toBe('Rare');
  });
});
