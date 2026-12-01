/**
 * The shop's ware cards and ware window (UI port U7c): the counter of the old
 * `panels/LocationPanel.svelte` (lines 496 to 679) on the Shop panel. The old
 * head ("known customer" or "stranger prices — say hello", the gold on you),
 * a card per ware (icon, name, "have n", the facts, the price, Buy, and ×5
 * on a material that teaches no recipe),
 * and the window a card's click opens. Rendered on the server over a kernel
 * the test builds; the window is rendered with its props, since a server
 * render cannot click. The old `wareFacts` and `heldOf` are `shops/wares.ts`.
 */
import { render } from 'svelte/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Command, Kernel } from '../src/kernel';
import type { AttributesState } from '../src/systems/attributes';
import { condsText, describeMod, fmt, ITEMS, WIELD_NAMES, wieldOf } from '../src/systems/items';
import { MATERIALS } from '../src/systems/materials';
import { damageTypeName } from '../src/systems/mutagens';
import type { ShopLineView, ShopsView } from '../src/systems/shops';
import ShopPanel from '../src/systems/shops/ShopPanel.svelte';
import WareWindow from '../src/systems/shops/WareWindow.svelte';
import { runeRangeText, wareFacts, wareHeld } from '../src/systems/shops/wares';
import { restoreText } from '../src/ui/foodLines';
import { giveItem, patch } from './helpers';
import { gameAt, setCounters } from './worldHelpers';

const page = vi.hoisted(() => ({ kernel: null as Kernel | null }));

vi.mock('../src/ui/game.svelte', () => ({
  send: (command: Command) => page.kernel!.dispatch(command),
  viewOf: (system: { id: string }) => page.kernel!.view().systems[system.id],
  onGameEvent: () => () => {},
  game: {
    get view() {
      return page.kernel!.view();
    },
  },
}));

afterEach(() => {
  page.kernel = null;
});

/**
 * What a reader gets: comments and tags dropped, an image read as its `alt`,
 * whitespace folded. A glyph (`GlyphText`) is the picture with the emoji as
 * its `alt` when the art is on disk and the emoji as text when it is not (the
 * old fallback), so the text is the same in a checkout without
 * `src/assets/licensed/` (UI port U9c).
 */
const textOf = (html: string) =>
  html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<img\b[^>]*?\balt="([^"]*)"[^>]*>/g, ' $1 ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** A game at `spot` holding `gold`, with `counters` set. */
function at(spot: string, gold = 0, counters: Record<string, number> = {}): Kernel {
  const k = gameAt(3, spot);
  setCounters(k, counters);
  patch(k, (slices) => {
    (slices.gold as { gold: number }).gold = gold;
  });
  page.kernel = k;
  return k;
}

const shopsOf = (k: Kernel) => k.view().systems.shops as ShopsView;
const lineOf = (k: Kernel, npc: string, id: string): ShopLineView => {
  const line = shopsOf(k).counters.find((c) => c.npc === npc)?.lines.find((l) => l.id === id);
  if (!line) throw new Error(`${npc} sells no ${id}`);
  return line as ShopLineView;
};

/** One ware card of the panel, as text. */
function card(npc: string, id: string): string {
  const html = render(ShopPanel).body;
  const at = html.indexOf(`data-testid="line-${npc}-${id}"`);
  expect(at, `${npc} ${id}`).toBeGreaterThan(-1);
  const start = html.lastIndexOf('<div', at);
  const next = html.indexOf('role="listitem"', at + 1);
  return html.slice(start, next < 0 ? html.indexOf('</section>', at) : html.lastIndexOf('<div', next));
}

const BOSS = { 'boss:f1_toll_hall': 1 };

describe('the shop view', () => {
  it('a graded line carries the grade on sale; an item with requirements says whether they hold', () => {
    const k = at('granary_kitchens');
    expect(lineOf(k, 'head_chef', 'raw_meat')).toMatchObject({ quality: 'c', met: null });
    expect(lineOf(k, 'head_chef', 'recipe_seared_stew')).toMatchObject({ quality: null, met: null });
    const rack = at('wrights_gate', 0, BOSS);
    expect(lineOf(rack, 'ward_outfitter', 'iron_sword')).toMatchObject({ kind: 'item', quality: null, met: null });
    expect(lineOf(rack, 'ward_outfitter', 'iron_breastplate').met).toBe(false);
    patch(rack, (slices) => {
      (slices.attributes as AttributesState).attrs.str.level = 8;
    });
    expect(lineOf(rack, 'ward_outfitter', 'iron_breastplate').met).toBe(true);
  });
});

describe('the card facts and the count held (old wareFacts and heldOf)', () => {
  it('an item: its slot and "—" for quality; the rune slot range only while runecarving is open', () => {
    const sword = { kind: 'item' as const, id: 'iron_sword', quality: null };
    expect(wareFacts(sword, false)).toEqual([
      { label: 'slot', value: 'Weapon' },
      { label: 'quality', value: '—' },
    ]);
    expect(wareFacts(sword, true)).toEqual([
      { label: 'slot', value: 'Weapon' },
      { label: 'quality', value: '—' },
      { label: 'runes', value: '0–4' },
    ]);
    // A dagger is a small piece: it never rolls four.
    expect(runeRangeText('iron_dagger')).toBe('0–3');
    expect(runeRangeText('iron_breastplate')).toBe('0–4');
  });

  it('a graded material: the grade on sale; a plain material: nothing', () => {
    expect(wareFacts({ kind: 'material', id: 'raw_meat', quality: 'c' }, true)).toEqual([{ label: 'quality', value: 'Fair' }]);
    expect(wareFacts({ kind: 'material', id: 'iron_scrap', quality: null }, true)).toEqual([]);
  });

  it('held: the copies in the pack; a graded material at the grade on sale only; a plain material its count', () => {
    const pack = [{ defId: 'iron_sword' }, { defId: 'iron_sword' }, { defId: 'oak_club' }];
    const materials = [
      { id: 'raw_meat', name: 'Raw Meat', icon: '', value: 1, qty: 7, sell: 0, grades: [{ quality: 'b' as const, name: 'Fine', qty: 4, sell: 1 }, { quality: 'c' as const, name: 'Fair', qty: 3, sell: 1 }] },
      { id: 'iron_scrap', name: 'Iron Scrap', icon: '', value: 1, qty: 9, sell: 0, grades: [] },
    ];
    expect(wareHeld({ kind: 'item', id: 'iron_sword', quality: null }, pack, materials)).toBe(2);
    expect(wareHeld({ kind: 'item', id: 'iron_dagger', quality: null }, pack, materials)).toBe(0);
    expect(wareHeld({ kind: 'material', id: 'raw_meat', quality: 'c' }, pack, materials)).toBe(3);
    expect(wareHeld({ kind: 'material', id: 'iron_scrap', quality: null }, pack, materials)).toBe(9);
    expect(wareHeld({ kind: 'material', id: 'wild_onion', quality: 'c' }, pack, materials)).toBe(0);
  });
});

describe('the Shop panel (the old counter)', () => {
  it('the head: the shop, the person, stranger prices and the gold on you; Say hello while not greeted', () => {
    at('granary_kitchens', 40);
    const text = textOf(render(ShopPanel).body);
    expect(text).toContain('🪙 The Larder Door');
    expect(text).toContain('stranger prices — say hello · 40 gold on you');
    expect(text).toContain('🤝 Say hello');
  });

  it('known customer once greeted, and no Say hello', () => {
    at('granary_kitchens', 40, { 'met:head_chef': 1 });
    const text = textOf(render(ShopPanel).body);
    expect(text).toContain('known customer · 40 gold on you');
    expect(text).not.toContain('Say hello');
  });

  it('a card per ware: icon, name, the count held, the facts, the price and its coin, Buy and ×5', () => {
    const k = at('granary_kitchens', 1000);
    patch(k, (slices) => {
      (slices.materials as { stock: Record<string, Record<string, number>> }).stock.raw_meat = { c: 2, b: 5 };
    });
    const line = lineOf(k, 'head_chef', 'raw_meat');
    const text = textOf(card('head_chef', 'raw_meat'));
    expect(text).toBe(`${line.icon} ${line.name} have 2 quality Fair ${line.price} 🪙 Buy ×5`);
    // The coin is a glyph box: the picture with the art on disk, the emoji as text without it (the old fallback).
    expect(card('head_chef', 'raw_meat').replace(/<!--[\s\S]*?-->/g, '')).toMatch(
      new RegExp(`<span class="ware-price num[^"]*">${line.price} <span class="glyph[^"]*"[^>]*>(?:<img [^>]*alt="🪙"[^>]*>|🪙)</span>`),
    );
    // Not held: the "have" line keeps its place, empty.
    expect(textOf(card('head_chef', 'wild_onion'))).toMatch(/^🧅 Fair Wild Onion quality Fair \d+ 🪙 Buy ×5$/);
    expect(card('head_chef', 'raw_meat')).not.toContain('disabled');
  });

  it('while the purse is short: the card dims, Buy and ×5 are off with the reason as their title', () => {
    const k = at('granary_kitchens', 0);
    const line = lineOf(k, 'head_chef', 'raw_meat');
    const html = card('head_chef', 'raw_meat');
    expect(html).toContain('unaffordable');
    expect(html.match(/disabled/g)).toHaveLength(2);
    expect(html).toContain(`title="${line.name} costs ${line.price} gold; 0 on you."`);
  });

  it('the Rack: an item card tells slot and quality, and its rune slots while runecarving is open', () => {
    at('wrights_gate', 500, BOSS);
    expect(textOf(card('ward_outfitter', 'iron_breastplate'))).toMatch(/^🎽 Iron Breastplate slot Chest quality — \d+ 🪙 Buy$/);
    at('wrights_gate', 500, { ...BOSS, 'flag:unlock_runecarving': 1 });
    expect(textOf(card('ward_outfitter', 'iron_breastplate'))).toMatch(/^🎽 Iron Breastplate slot Chest quality — runes 0–4 \d+ 🪙 Buy$/);
  });

  it('a held item is counted in the pack', () => {
    const k = at('wrights_gate', 500);
    giveItem(k, 'iron_sword');
    expect(textOf(card('ward_outfitter', 'iron_sword'))).toContain('Iron Sword have 1');
  });
});

describe('the ware window (the old window)', () => {
  const props = (line: ShopLineView, extra: Partial<{ gold: number; held: number; runesOpen: boolean }> = {}) => ({
    counter: { name: 'The Rack', npcName: 'Ward Outfitter' },
    line,
    gold: extra.gold ?? 12,
    held: extra.held ?? 0,
    runesOpen: extra.runesOpen ?? false,
    onbuy: () => {},
    onclose: () => {},
  });

  it('an item: its text, slot, wield, quality, rune slots, stats, requirements, tags and the price line', () => {
    const k = at('wrights_gate', 12, BOSS);
    const line = lineOf(k, 'ward_outfitter', 'iron_breastplate');
    const def = ITEMS.iron_breastplate;
    const text = textOf(render(WareWindow, { props: props(line, { runesOpen: true, held: 1 }) }).body);
    expect(text).toContain('🎽 Iron Breastplate The Rack · Ward Outfitter');
    expect(text).toContain(def.desc!);
    expect(text).toContain('slot Chest quality — rune slots 0–4 (rolled on purchase)');
    // A chest piece is not wielded.
    expect(text).not.toContain('wield');
    expect(text).toContain(`Stats ${def.mods.map((m) => describeMod(m)).join(' ')}`);
    expect(text).toContain(`Requires 🔒 ${condsText(def.requirements)}`);
    expect(text).toContain('Tags metal heavy');
    expect(text).toMatch(new RegExp(`${line.price} 🪙 · 12 on you · have 1 Buy$`));
  });

  it('a weapon tells its wield; requirements met read ✔; rune slots stay out while runecarving is shut', () => {
    const k = at('wrights_gate', 1000, BOSS);
    patch(k, (slices) => {
      (slices.attributes as AttributesState).attrs.dex.level = 12;
    });
    const line = lineOf(k, 'ward_outfitter', 'rapier');
    const def = ITEMS.rapier;
    const text = textOf(render(WareWindow, { props: props(line, { gold: 1000 }) }).body);
    expect(text).toContain(`slot Weapon wield ${WIELD_NAMES[wieldOf(def)]} quality —`);
    expect(text).not.toContain('rune slots');
    expect(text).toContain(`Requires ✔ ${condsText(def.requirements)}`);
  });

  it('a hand bonus and on-hit damage; no modifiers at all says so', () => {
    const dagger = ITEMS.parrying_dagger;
    const k = at('wrights_gate', 0, BOSS);
    const text = textOf(render(WareWindow, { props: props(lineOf(k, 'ward_outfitter', 'parrying_dagger')) }).body);
    expect(text).toContain(`🤛 Off hand — ${dagger.offHand!.desc}`);
    // No shelf sells an item without modifiers or one with on-hit damage: the window over a made-up line.
    const ember = ITEMS.ember_knife;
    const emberLine = { index: 0, kind: 'item' as const, id: 'ember_knife', name: ember.name, icon: ember.icon, price: 9, quality: null, met: null };
    expect(textOf(render(WareWindow, { props: props(emberLine) }).body)).toContain(
      `on hit: +${fmt(ember.bonusDamage!.value)} ${damageTypeName(ember.bonusDamage!.type)}`,
    );
    const bare = Object.values(ITEMS).find((d) => d.mods.length === 0 && !d.bonusDamage && !d.mainHand && !d.offHand);
    expect(bare, 'an item with no modifiers').toBeDefined();
    const bareLine = { index: 0, kind: 'item' as const, id: bare!.id, name: bare!.name, icon: bare!.icon, price: 1, quality: null, met: null };
    expect(textOf(render(WareWindow, { props: props(bareLine) }).body)).toContain('Stats No modifiers.');
  });

  it('a material: its text, the grade sold, what using it does, its cooldown and tags; the price line', () => {
    const k = at('alembic_row_gate', 3);
    const salve = lineOf(k, 'row_apothecary', 'healing_salve');
    const text = textOf(render(WareWindow, { props: props(salve, { gold: 3 }) }).body);
    expect(text).toContain('quality Fair (sold at this grade only)');
    expect(text).toContain(`On use ${restoreText({ resource: 'hp', flat: 25, ofMax: 0.1 })} cooldown 10s`);
    expect(text).toContain(`${salve.price} 🪙 · 3 on you · have 0`);
    const html = render(WareWindow, { props: props(salve, { gold: 3 }) }).body;
    expect(html.match(/disabled/g)).toHaveLength(2);
    const meat = lineOf(at('granary_kitchens', 50), 'head_chef', 'raw_meat');
    expect(textOf(render(WareWindow, { props: props(meat) }).body)).toMatch(/Tags( [a-z_]+)+/);
  });
});

describe('×5 (old LocationPanel 540 and 672): only on a material that teaches no recipe', () => {
  /** The ware window over `line`, as text: its price line ends it. */
  const windowText = (line: ShopLineView) =>
    textOf(
      render(WareWindow, {
        props: { counter: { name: 'A counter', npcName: 'A person' }, line, gold: 500, held: 0, runesOpen: false, onbuy: () => {}, onclose: () => {} },
      }).body,
    );

  it('no ×5 on an item line or on a recipe card, on the card and in the window; ×5 on a plain material and on a consumable that teaches nothing', () => {
    // Gear: Buy only.
    const rack = at('wrights_gate', 500, BOSS);
    expect(textOf(card('ward_outfitter', 'iron_sword'))).toMatch(/ Buy$/);
    expect(windowText(lineOf(rack, 'ward_outfitter', 'iron_sword'))).toMatch(/ Buy$/);
    // A recipe card, a consumable that teaches a dish: Buy only.
    const larder = at('granary_kitchens', 500);
    expect(MATERIALS.recipe_seared_stew.consumable?.teaches).toBeTruthy();
    expect(textOf(card('head_chef', 'recipe_seared_stew'))).toMatch(/ Buy$/);
    expect(windowText(lineOf(larder, 'head_chef', 'recipe_seared_stew'))).toMatch(/ Buy$/);
    // A plain material: Buy and ×5.
    expect(textOf(card('head_chef', 'raw_meat'))).toMatch(/ Buy ×5$/);
    expect(windowText(lineOf(larder, 'head_chef', 'raw_meat'))).toMatch(/ Buy ×5$/);
    // A consumable that teaches nothing, a salve: Buy and ×5.
    const hatch = at('alembic_row_gate', 500);
    expect(MATERIALS.healing_salve.consumable?.teaches).toBeUndefined();
    expect(textOf(card('row_apothecary', 'healing_salve'))).toMatch(/ Buy ×5$/);
    expect(windowText(lineOf(hatch, 'row_apothecary', 'healing_salve'))).toMatch(/ Buy ×5$/);
  });
});
