/**
 * Spare marks (UI port U5): `src/systems/items/spares.ts`. Port of the spare
 * cases of the old `tests/gearcompare.test.ts` (the compareToWorn cases are
 * in `tests/items.test.ts`). The rule is strict dominance between items of
 * one base and one size; these are the cases the old plan named, the
 * exclusions and the hand budget.
 *
 * What changed in the call shape:
 * - `findSpares(state, grants)` reads a `SpareInput`: the pack, the worn
 *   pieces, the sheathed blade, the grants and the rune shutter, as the
 *   views publish them (`spareInputOf`); `stateWith` builds one;
 * - the festival's issued weapon and royale finds are the input's `lent`
 *   (the item rows' `lent`, from the festival's facts);
 * - a Loadout's pieces are the input's `named`: the martial view's
 *   `loadoutUids` (UI port U6), which the panels pass to `spareInputOf`;
 *   these cases name the uids, and "the views feed the rule" saves a plan;
 * - Sell spares is the `items/sell` command with the lot's uids.
 */
import { describe, expect, it } from 'vitest';
import type { Kernel } from '../src/kernel';
import {
  affixOfId,
  AFFIX_LIST,
  armCost,
  beats,
  findSpares,
  groupItems,
  isConditional,
  isSpareStack,
  itemDefOf,
  ITEMS,
  lowerIsBetter,
  runesOpenIn,
  sellItems,
  spareCount,
  spareLot,
  stackKey,
  tallySpares,
  type Affix,
  type ItemInstance,
  type ItemsState,
  type ItemsView,
  type SlotId,
  type SpareInput,
} from '../src/systems/items';
import { spareInputOf } from '../src/systems/items/spareMarks';
import type { CountersState } from '../src/systems/counters';
import { classifyPlacement, partsOf, type Placement } from '../src/systems/smithing';
import { STAT_KEYS } from '../src/systems/stats';
import { harmOf, type StatusDef } from '../src/systems/statuses';
import type { ContentMod } from '../src/systems/stats';
import { saveLoadout, type MartialView } from '../src/systems/martial';
import { equip, makeGame, patch, slice, unequip } from './helpers';

const affix = (name: string): Affix => affixOfId(AFFIX_LIST.find((a) => a.name === name)!.id);
const SHARP = affix('Sharp'); // damage +10%
const STURDY = affix('Sturdy'); // max HP +12
const SWIFT = affix('Swift'); // attack speed +8%

let nextUid = 1000;
function item(defId: string, opts: Partial<ItemInstance> = {}): ItemInstance {
  return { uid: ++nextUid, defId, slots: 0, runes: [], ...opts };
}
const vest = (opts: Partial<ItemInstance> = {}) => item('leather_vest', opts);

function stateWith(pack: ItemInstance[], worn: Partial<Record<SlotId, ItemInstance>> = {}, runecarving = true): SpareInput {
  return { pack, worn, sheathed: null, grants: new Set(), runesOpen: runecarving };
}

const spareUids = (input: SpareInput, grants?: ReadonlySet<string>) =>
  [...findSpares(grants ? { ...input, grants } : input).keys()].sort((a, b) => a - b);
const uids = (...items: ItemInstance[]) => items.map((i) => i.uid).sort((a, b) => a - b);

describe('beats: the rule', () => {
  it('plain, Sturdy and Sharp Leather Vest: an affix beats plain, two different affixes beat neither way', () => {
    const plain = vest({ slots: 2 });
    const sturdy = vest({ slots: 2, affix: STURDY });
    const sharp = vest({ slots: 2, affix: SHARP });
    expect(beats(sturdy, plain)).toBe(true);
    expect(beats(sharp, plain)).toBe(true);
    expect(beats(plain, sturdy)).toBe(false);
    expect(beats(sturdy, sharp)).toBe(false);
    expect(beats(sharp, sturdy)).toBe(false);
  });

  it('equal items beat neither way, and items that differ only in socketed runes are equal', () => {
    const a = vest({ slots: 2 });
    const b = vest({ slots: 2 });
    const socketed = vest({ slots: 2, runes: ['minor_rune_might'] });
    expect(beats(a, b)).toBe(false);
    expect(beats(b, a)).toBe(false);
    expect(beats(socketed, a)).toBe(false);
    expect(beats(a, socketed)).toBe(false);
  });

  it('more rune slots beat fewer when nothing else is worse', () => {
    const two = vest({ slots: 2, affix: STURDY });
    const four = vest({ slots: 4, affix: STURDY });
    const sharpThree = vest({ slots: 3, affix: SHARP });
    expect(beats(four, two)).toBe(true);
    expect(beats(two, four)).toBe(false);
    // Sharp has a stat Sturdy lacks and Sturdy has one Sharp lacks: slots do not settle it.
    expect(beats(four, sharpThree)).toBe(false);
    expect(beats(sharpThree, four)).toBe(false);
  });

  it('different bases never compare, even in one slot class', () => {
    expect(beats(item('leather_vest', { affix: STURDY }), item('cloth_tunic'))).toBe(false);
  });

  it('medium plain against large Sharp is incomparable, and an absent size reads as medium', () => {
    const plain = vest();
    const largeSharp = vest({ affix: SHARP, size: 'large' });
    expect(beats(largeSharp, plain)).toBe(false);
    expect(beats(plain, largeSharp)).toBe(false);
    expect(beats(vest({ affix: SHARP, size: 'medium' }), plain)).toBe(true);
    expect(beats(vest({ affix: SHARP, size: 'large' }), vest({ size: 'large' }))).toBe(true);
    expect(spareUids(stateWith([plain, largeSharp]))).toEqual([]);
  });

  it('flips the comparison for stats where a smaller value is better', () => {
    const hardy: Affix = { name: 'Hardy', mods: [{ stat: 'damageTaken', op: 'mult', value: -0.1 }] };
    const brittle: Affix = { name: 'Brittle', mods: [{ stat: 'damageTaken', op: 'mult', value: 0.1 }] };
    const plain = vest();
    expect(beats(vest({ affix: hardy }), plain)).toBe(true);
    expect(beats(plain, vest({ affix: hardy }))).toBe(false);
    expect(beats(plain, vest({ affix: brittle }))).toBe(true);
    expect(beats(vest({ affix: brittle }), plain)).toBe(false);
    // A scoped stat reads by the stat before the colon.
    expect(lowerIsBetter('damageTaken:heat')).toBe(true);
    expect(lowerIsBetter('damage:heat')).toBe(false);
  });

  it('lowerIsBetter agrees with the condition rules for every stat', () => {
    for (const stat of STAT_KEYS) {
      const def = { mods: [{ stat, op: 'add', value: 1 }] } as unknown as StatusDef;
      expect(lowerIsBetter(stat), stat).toBe(harmOf(def) !== null);
    }
  });
});

describe('items that are never compared', () => {
  const CONDITIONAL: Partial<ContentMod>[] = [
    { requiresTag: 'dagger' },
    { requiresStyle: 'bolognese' },
    { requiresMonsterTag: 'slime' },
    { perLevel: 1 },
    { levelCurve: 'resistTiered' },
    { fromStat: 'armor' },
    { undampened: true },
  ];

  it.each(CONDITIONAL.map((c) => [Object.keys(c)[0], c] as const))('a modifier with %s makes the item incomparable on either side', (_name, extra) => {
    const gated: Affix = { name: 'Gated', mods: [{ stat: 'maxHp', op: 'add', value: 12, ...extra } as ContentMod] };
    expect(isConditional(gated.mods[0])).toBe(true);
    const plain = vest();
    const conditional = vest({ affix: gated });
    expect(beats(conditional, plain)).toBe(false);
    expect(beats(plain, conditional)).toBe(false);
    expect(spareUids(stateWith([plain, conditional]))).toEqual([]);
  });

  it('a conditional modifier on the base item itself counts too', () => {
    // No shipped item has one; a registered stand-in proves the base's own mods are read.
    const GATED = 'test_gated_vest';
    ITEMS[GATED] = { ...ITEMS.leather_vest, id: GATED, mods: [{ stat: 'armor', op: 'add', value: 5, requiresTag: 'dagger' }] };
    try {
      const plain = item(GATED);
      const sturdy = item(GATED, { affix: STURDY });
      expect(beats(sturdy, plain)).toBe(false);
      expect(spareUids(stateWith([plain, sturdy]))).toEqual([]);
    } finally {
      delete ITEMS[GATED];
    }
  });

  it('a forged item is never compared', () => {
    const sword: Placement = { head: { kind: 'long', mat: 'iron_ingot' }, haft: { kind: 'h3', mat: 'hardwood' } };
    const forge = (extra: Partial<ItemInstance>): ItemInstance =>
      item(`forged:${classifyPlacement(sword).id}`, { forged: { parts: partsOf(sword), q: 'c' }, ...extra });
    const plain = forge({});
    const better = forge({ affix: SHARP });
    expect(itemDefOf(better)).toBeTruthy();
    expect(beats(better, plain)).toBe(false);
    // Hands hold nothing else, so a bare K budget would not hide a wrong answer here.
    const shield = item('wooden_shield');
    const rapier = item('rapier');
    expect(spareUids(stateWith([plain, better], { weapon: rapier, offhand: shield }))).toEqual([]);
  });

  it('the festival weapon and royale finds are neither marked nor used to mark', () => {
    const plain = vest();
    const sturdy = vest({ affix: STURDY });
    const lending = (...lent: ItemInstance[]) => ({ ...stateWith([plain, sturdy]), lent: new Set(lent.map((i) => i.uid)) });
    expect(spareUids(stateWith([plain, sturdy]))).toEqual(uids(plain));
    expect(spareUids(lending(sturdy))).toEqual([]);
    expect(spareUids(lending(plain))).toEqual([]);
  });

  const naming = (input: SpareInput, ...named: ItemInstance[]): SpareInput => ({ ...input, named: new Set(named.map((i) => i.uid)) });

  it('an item named in a saved Loadout is never marked, and it beats worse copies', () => {
    const plain = vest();
    const sturdy = vest({ affix: STURDY });
    // The named plain vest is beaten but is not for sale.
    expect(spareUids(naming(stateWith([plain, sturdy]), plain))).toEqual([]);
    // The named Sturdy vest beats the plain one, which is spare.
    expect(spareUids(naming(stateWith([plain, sturdy]), sturdy))).toEqual(uids(plain));
    // Worn and named: it still beats a worse copy in the pack.
    const worn = vest({ affix: STURDY });
    expect(spareUids(naming(stateWith([plain], { chest: worn }), worn))).toEqual(uids(plain));
  });

  it('a named dagger shares a stack with its twin: the twin is spare, the named one is not', () => {
    // Both hands hold other bases, so K = 0 and only the Loadout protects A.
    const hands = { weapon: item('rapier'), offhand: item('wooden_shield') };
    const a = item('iron_dagger');
    const b = item('iron_dagger');
    const c = item('iron_dagger', { affix: SHARP });
    const input = naming(stateWith([a, b, c], hands), a);
    expect(stackKey(a)).toBe(stackKey(b));
    expect(spareUids(input)).toEqual(uids(b));
    const stacks = groupItems(input.pack);
    const spare = findSpares(input);
    expect(stacks.map((s) => [s.items.length, spareCount(s, spare)])).toEqual([
      [2, 1],
      [1, 0],
    ]);
    expect(spareLot(input.pack, spare)).toEqual([b]);
  });
});

describe('findSpares: the vest example', () => {
  it('plain and Sturdy 2-slot vests are spare behind a Sturdy 4-slot vest; the Sharp 3-slot vest stays', () => {
    const plain2 = vest({ slots: 2 });
    const sturdy2 = vest({ slots: 2, affix: STURDY });
    const sturdy4 = vest({ slots: 4, affix: STURDY });
    const sharp3 = vest({ slots: 3, affix: SHARP });
    const input = stateWith([plain2, sturdy2, sturdy4, sharp3]);
    expect(spareUids(input)).toEqual(uids(plain2, sturdy2));
    expect(findSpares(input).get(plain2.uid)).toBe(sturdy4);
  });

  it('a worn piece marks pack stacks spare, and is never marked itself', () => {
    const worn = vest({ slots: 4, affix: STURDY });
    const pack = [vest({ slots: 2 }), vest({ slots: 2 }), vest({ slots: 4 })];
    const input = stateWith(pack, { chest: worn });
    expect(spareUids(input)).toEqual(uids(...pack));
    expect(findSpares(input).has(worn.uid)).toBe(false);
  });

  it('a stack is spare only when every item in it is', () => {
    const a = vest({ slots: 2 });
    const b = vest({ slots: 2 });
    const best = vest({ slots: 2, affix: STURDY });
    const input = stateWith([a, b, best]);
    const spare = findSpares(input);
    const stacks = groupItems(input.pack);
    expect(stacks.map((s) => isSpareStack(s, spare))).toEqual([true, false]);
    const half = new Map([[a.uid, best]]);
    expect(isSpareStack(stacks[0], half)).toBe(false);
  });
});

describe('findSpares: hands', () => {
  const sharpDagger = () => item('iron_dagger', { affix: SHARP });
  const plainDagger = () => item('iron_dagger');

  it('two light daggers with an empty off hand: neither is spare', () => {
    const better = sharpDagger();
    const worse = plainDagger();
    expect(spareUids(stateWith([worse], { weapon: better }))).toEqual([]);
    expect(spareUids(stateWith([better, worse]))).toEqual([]);
  });

  it('a hand holding a different base takes a copy off the budget', () => {
    const better = sharpDagger();
    const worse = plainDagger();
    const shield = item('wooden_shield');
    // One hand left for daggers: the worn Sharp one fills it.
    expect(spareUids(stateWith([worse], { weapon: better, offhand: shield }))).toEqual(uids(worse));
    // Both hands hold other bases: no dagger is needed, so a beaten one is spare.
    const sword = item('iron_sword');
    expect(spareUids(stateWith([better, worse], { weapon: sword, offhand: shield }))).toEqual(uids(worse));
  });

  it('only copies past the best K can be spare', () => {
    const best = sharpDagger();
    const mid = plainDagger();
    const last = plainDagger();
    const input = stateWith([best, mid, last]);
    // K = 2: the Sharp one and one plain one stay, the other plain one goes.
    expect(spareUids(input)).toEqual(uids(last));
    // A body with three arms keeps all three.
    expect(spareUids(input, new Set(['arms:+1']))).toEqual([]);
  });

  it('a worn two-hander takes both hands: no dagger is needed', () => {
    const greatsword = item('steel_greatsword');
    const better = sharpDagger();
    const worse = plainDagger();
    // The Sharp dagger is sheathed, so it beats the pack dagger without taking a budget slot.
    expect(spareUids({ ...stateWith([worse], { weapon: greatsword }), sheathed: better })).toEqual(uids(worse));
    // With a hand free the same pack dagger is kept.
    expect(spareUids({ ...stateWith([worse], {}), sheathed: better })).toEqual([]);
    // A grant that lets a two-hander be held in one hand frees the other.
    expect(spareUids({ ...stateWith([worse], { weapon: greatsword }), sheathed: better }, new Set(['onehand:*']))).toEqual([]);
  });

  it('two arms hold one greatsword: a second copy is past the budget', () => {
    const sharp = item('steel_greatsword', { affix: SHARP });
    const first = item('steel_greatsword');
    const second = item('steel_greatsword');
    const input = stateWith([sharp, first, second]);
    expect(spareUids(input)).toEqual(uids(first, second));
    // Four arms hold two; a grant that makes a two-hander a one-hander does too.
    expect(spareUids(input, new Set(['arms:+2']))).toEqual(uids(second));
    expect(spareUids(input, new Set(['onehand:greatsword']))).toEqual(uids(second));
  });

  it('a one-hander in the main hand leaves one hand for a dagger', () => {
    const better = sharpDagger();
    const worse = plainDagger();
    expect(spareUids({ ...stateWith([worse], { weapon: item('iron_sword') }), sheathed: better })).toEqual([]);
  });

  it('a copy that is not beaten is never spare, whatever K is', () => {
    const sharp = sharpDagger();
    const swift = item('iron_dagger', { affix: SWIFT });
    const shield = item('wooden_shield');
    const rapier = item('rapier');
    expect(spareUids(stateWith([sharp, swift], { weapon: rapier, offhand: shield }))).toEqual([]);
  });
});

describe('spares are counted and sold by item, grouped or not', () => {
  function build(): { k: Kernel; sharp: ItemInstance; plain: ItemInstance[] } {
    const sharp = item('iron_dagger', { affix: SHARP });
    const plain = [item('iron_dagger'), item('iron_dagger'), item('iron_dagger')];
    const k = makeGame({ seed: 1 });
    patch(k, (s) => {
      const it = s.items as ItemsState;
      it.inventory = [sharp, ...plain];
      it.equipment = {};
      s.counters.counts['flag:unlock_runecarving'] = 1;
      s.gold.gold = 0;
    });
    return { k, sharp, plain };
  }
  const viewOf = (k: Kernel) => k.view().systems.items as ItemsView;
  /** The flag as the panels read it: off the counters (`runesOpenIn`). */
  const sparesOf = (k: Kernel) => findSpares(spareInputOf(viewOf(k), null, runesOpenIn(slice<CountersState>(k, 'counters'))));

  it('Sharp and three plain daggers, hands empty: two spare items either way', () => {
    const { k, plain } = build();
    const spare = sparesOf(k);
    // K = 2: the Sharp dagger and the oldest plain one stay.
    expect([...spare.keys()].sort((a, b) => a - b)).toEqual(uids(plain[1], plain[2]));
    const rows = viewOf(k).inventory;
    const grouped = groupItems(rows, true);
    const loose = groupItems(rows, false);
    expect(grouped).toHaveLength(2);
    expect(loose).toHaveLength(4);
    expect(tallySpares(grouped, spare)).toEqual({ items: 2, stacks: 1, whole: 0 });
    expect(tallySpares(loose, spare)).toEqual({ items: 2, stacks: 2, whole: 2 });
    // The grouped plain stack keeps one copy, so it is partly spare and not dimmed whole.
    expect(grouped.map((s) => [spareCount(s, spare), isSpareStack(s, spare)])).toEqual([
      [0, false],
      [2, false],
    ]);
  });

  it('Sell spares sells exactly the spare items and nothing else', () => {
    const { k, sharp, plain } = build();
    const lot = spareLot(viewOf(k).inventory, sparesOf(k));
    expect(lot.map((i) => i.uid)).toEqual(uids(plain[1], plain[2]));
    expect(k.dispatch(sellItems({ uids: lot.map((i) => i.uid) })).ok).toBe(true);
    expect(slice<ItemsState>(k, 'items').inventory.map((i) => i.uid).sort((a, b) => a - b)).toEqual(uids(sharp, plain[0]));
    expect(sparesOf(k).size).toBe(0);
  });

  it('a stack that is spare whole is counted whole', () => {
    const best = vest({ affix: STURDY });
    const input = stateWith([best, vest(), vest(), vest()]);
    const spare = findSpares(input);
    const stacks = groupItems(input.pack);
    expect(tallySpares(stacks, spare)).toEqual({ items: 3, stacks: 1, whole: 1 });
    expect(stacks.map((s) => isSpareStack(s, spare))).toEqual([false, true]);
  });
});

describe('findSpares: rune slots with runecarving shut', () => {
  const shield = item('wooden_shield');
  const rapier = item('rapier');
  // Both hands hold other bases, so the hand budget cannot hide a wrong answer.
  const hands = { weapon: rapier, offhand: shield };

  it('a 3-slot plain sword is not spare against a 0-slot affixed one', () => {
    const slotted = item('iron_sword', { slots: 3 });
    const sharp = item('iron_sword', { affix: SHARP });
    expect(spareUids(stateWith([slotted, sharp], hands, false))).toEqual([]);
    expect(spareUids(stateWith([slotted, sharp], hands, true))).toEqual([]);
  });

  it('a slot difference decides nothing while shut, and counts once open', () => {
    const bare = item('iron_sword');
    const sharpSlotted = item('iron_sword', { slots: 3, affix: SHARP });
    expect(beats(sharpSlotted, bare, true)).toBe(true);
    expect(beats(sharpSlotted, bare, false)).toBe(false);
    expect(spareUids(stateWith([bare, sharpSlotted], hands, true))).toEqual(uids(bare));
    expect(spareUids(stateWith([bare, sharpSlotted], hands, false))).toEqual([]);
  });

  it('equal slots compare by stats whether shut or open', () => {
    const plain = vest({ slots: 2 });
    const sturdy = vest({ slots: 2, affix: STURDY });
    expect(spareUids(stateWith([plain, sturdy], {}, false))).toEqual(uids(plain));
  });
});

describe('the views feed the rule', () => {
  it('the item rows mark what the festival lends, and spareInputOf passes it on', () => {
    const plain = vest();
    const sturdy = vest({ affix: STURDY });
    const k = makeGame({ seed: 2 });
    patch(k, (s) => {
      (s.items as ItemsState).inventory = [plain, sturdy];
      (s.items as ItemsState).equipment = {};
    });
    expect(spareUids(spareInputOf(k.view().systems.items as ItemsView, null, runesOpenIn(slice<CountersState>(k, 'counters'))))).toEqual(uids(plain));
    const rows = (k.view().systems.items as ItemsView).inventory;
    expect(rows.map((r) => r.lent)).toEqual([false, false]);
  });

  it('a piece a saved loadout names is never marked: the martial view names it and spareInputOf passes it on', () => {
    const plain = vest();
    const sturdy = vest({ affix: STURDY });
    const k = makeGame({ seed: 2 });
    patch(k, (s) => {
      (s.items as ItemsState).inventory = [plain, sturdy];
      (s.items as ItemsState).equipment = {};
    });
    const marks = () => {
      const named = (k.view().systems.martial as MartialView).loadoutUids;
      return spareUids(spareInputOf(k.view().systems.items as ItemsView, null, runesOpenIn(slice<CountersState>(k, 'counters')), named));
    };
    expect(marks()).toEqual(uids(plain));
    // Wear the plain vest, save a plan, take it off: the plan names it.
    expect(equip(k, plain.uid).ok).toBe(true);
    expect(k.dispatch(saveLoadout({ name: 'plain vest' })).ok).toBe(true);
    expect(unequip(k, 'chest').ok).toBe(true);
    expect((k.view().systems.martial as MartialView).loadoutUids).toEqual([plain.uid]);
    expect(marks()).toEqual([]);
  });
});

describe('property: a slot class never loses all its stacks', () => {
  /** A small seeded generator, so a failing trial can be replayed. */
  function lcg(seed: number): () => number {
    let s = seed >>> 0;
    return () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 2 ** 32;
    };
  }

  // Few bases and many items, so copies of one base are the common case.
  const BASES = ['leather_vest', 'cloth_tunic', 'leather_cap', 'iron_dagger', 'iron_sword', 'wooden_shield', 'steel_greatsword'];
  const HARDY: Affix = { name: 'Hardy', mods: [{ stat: 'damageTaken', op: 'mult', value: -0.1 }] };
  const AFFIX_POOL: (Affix | undefined)[] = [undefined, undefined, ...AFFIX_LIST.map((a) => affixOfId(a.id)), HARDY];

  function trial(seed: number) {
    const rand = lcg(seed);
    const pick = <T>(list: readonly T[]): T => list[Math.floor(rand() * list.length)];
    const items: ItemInstance[] = [];
    const count = 8 + Math.floor(rand() * 50);
    for (let i = 0; i < count; i++) {
      const rolled = pick(AFFIX_POOL);
      const copy = item(pick(BASES), {
        slots: Math.floor(rand() * 5),
        ...(rolled ? { affix: rolled } : {}),
        ...(rand() < 0.15 ? { size: 'large' as const } : {}),
      });
      // Duplicates are the point: copy an earlier item some of the time.
      items.push(rand() < 0.3 && items.length ? { ...pick(items), uid: copy.uid } : copy);
    }
    // Wear some of them: a random piece per slot class, hands by their own slot.
    const worn: Partial<Record<SlotId, ItemInstance>> = {};
    const pack: ItemInstance[] = [];
    for (const it of items) {
      const slot = itemDefOf(it)!.slot;
      if (!worn[slot] && rand() < 0.35) worn[slot] = it;
      else pack.push(it);
    }
    const runesOpen = rand() < 0.5;
    return { input: stateWith(pack, worn, runesOpen), pack, worn, runesOpen };
  }

  it('holds over 300 random inventories, with and without worn pieces and the rune shutter', () => {
    let marked = 0;
    let trialsWithSpares = 0;
    for (let seed = 1; seed <= 300; seed++) {
      const { input, pack, worn, runesOpen } = trial(seed);
      const spare = findSpares(input);
      const where = `seed ${seed}`;
      marked += spare.size;
      if (spare.size > 0) trialsWithSpares += 1;

      // Only pack items are ever marked, and each is named against a piece that beats it.
      const packUids = new Set(pack.map((i) => i.uid));
      for (const [uid, by] of spare) {
        expect(packUids.has(uid), where).toBe(true);
        const loser = pack.find((i) => i.uid === uid)!;
        expect(beats(by, loser, runesOpen), where).toBe(true);
      }

      // Every slot class that is held keeps something: worn, or a stack that is not spare.
      const classes = new Set([...pack, ...Object.values(worn)].map((i) => itemDefOf(i!)!.slot));
      for (const cls of classes) {
        const wornInClass = Object.values(worn).some((i) => itemDefOf(i!)!.slot === cls);
        const kept = pack.filter((i) => itemDefOf(i)!.slot === cls && !spare.has(i.uid));
        expect(wornInClass || kept.length > 0, `${where}: class ${cls}`).toBe(true);
        if (!wornInClass) {
          const stacks = groupItems(pack.filter((i) => itemDefOf(i)!.slot === cls));
          expect(stacks.some((s) => !isSpareStack(s, spare)), `${where}: class ${cls}`).toBe(true);
        }
      }
    }
    // The generator must reach the interesting case: most trials mark something.
    expect(trialsWithSpares).toBeGreaterThan(150);
    expect(marked).toBeGreaterThan(500);
  });

  it('keeps the best K copies of a hand base', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const { input, pack, worn } = trial(seed);
      const grants = input.grants;
      const spare = findSpares(input);
      const handBase = (i: ItemInstance) => ['weapon', 'offhand'].includes(itemDefOf(i)!.slot);
      const groups = new Map<string, ItemInstance[]>();
      for (const i of [...pack, ...Object.values(worn)].filter((x): x is ItemInstance => !!x && handBase(x))) {
        const key = `${i.defId}|${i.size ?? 'medium'}`;
        groups.set(key, [...(groups.get(key) ?? []), i]);
      }
      for (const [key, copies] of groups) {
        const defId = copies[0].defId;
        // Arms left after the hands holding another base, over this base's grip cost.
        const used = (['weapon', 'offhand'] as SlotId[]).reduce((n, s) => {
          const held = worn[s];
          return held && held.defId !== defId ? n + armCost(grants, itemDefOf(held)!, s) : n;
        }, 0);
        const budget = Math.floor(Math.max(0, 2 - used) / armCost(grants, itemDefOf(copies[0])!));
        const standing = copies.filter((c) => !spare.has(c.uid)).length;
        expect(standing, `seed ${seed}: ${key}`).toBeGreaterThanOrEqual(Math.min(budget, copies.length));
      }
    }
  });
});
