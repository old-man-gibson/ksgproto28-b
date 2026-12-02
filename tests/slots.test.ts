/**
 * UI port U9f: the slot rule of `src/ui/slots.ts`. An item keeps its slot
 * while it lasts; one that ends leaves its slot empty; a new item takes the
 * first empty slot, else a new one at the end; a list that empties starts
 * again from the first slot. The buff line, the condition list and chips, a
 * foe's condition icons and the Stations row draw their lists through it.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { carryKeys, IdSlots, keepSlots, TimedSlots, type Keyed, type Timed } from '../src/ui/slots';

/** A seeded stream of numbers in [0, 1) (no Math.random: the runs repeat). */
function stream(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe('keepSlots: an item keeps its slot while it lasts', () => {
  it('an item that ends leaves its slot empty; the others keep theirs', () => {
    expect(keepSlots(['a', 'b', 'c'], ['a', 'c'])).toEqual(['a', null, 'c']);
  });

  it('a new item takes the first empty slot, else a new slot at the end', () => {
    expect(keepSlots(['a', null, 'c', null], ['a', 'c', 'd'])).toEqual(['a', 'd', 'c', null]);
    expect(keepSlots(['a', 'd', 'c', null], ['a', 'c', 'd', 'e', 'f'])).toEqual(['a', 'd', 'c', 'e', 'f']);
  });

  it('the order of the list moves no slot', () => {
    expect(keepSlots(['a', 'b', 'c'], ['c', 'b', 'a'])).toEqual(['a', 'b', 'c']);
  });

  it('empty slots stay while any item lasts; a list that empties starts again from the first slot', () => {
    expect(keepSlots(['a', 'b', 'c'], ['a'])).toEqual(['a', null, null]);
    expect(keepSlots(['a', null, null], [])).toEqual([]);
    expect(keepSlots([], ['x', 'y'])).toEqual(['x', 'y']);
  });

  it('random lists: each item once, every item that lasts in the slot it had, no more slots than items at once', () => {
    const next = stream(9);
    let slots: (string | null)[] = [];
    let live: string[] = [];
    let most = 0;
    for (let step = 0; step < 2000; step++) {
      // Some end, some come, in any order.
      live = live.filter(() => next() > 0.3);
      for (let n = Math.floor(next() * 3); n > 0; n--) live.push(`k${step}-${n}`);
      if (next() < 0.5) live.reverse();
      most = Math.max(most, live.length);
      const before = slots;
      slots = keepSlots(before, live);
      expect(slots.filter((k) => k !== null).sort()).toEqual([...live].sort());
      before.forEach((k, i) => {
        if (k !== null && live.includes(k)) expect(slots[i], `${k} at step ${step}`).toBe(k);
      });
      expect(slots.length).toBeLessThanOrEqual(most);
      if (live.length === 0) expect(slots).toEqual([]);
    }
  });
});

describe('IdSlots: a list with ids (a condition, a station)', () => {
  it('draws each slot with a key for the keyed block and its item, an empty slot with none', () => {
    const memory = new IdSlots<{ id: string; n: number }>((x) => x.id);
    expect(memory.place([{ id: 'bleed', n: 1 }, { id: 'burn', n: 2 }])).toEqual([
      { key: 'kbleed', item: { id: 'bleed', n: 1 } },
      { key: 'kburn', item: { id: 'burn', n: 2 } },
    ]);
    // The view orders by strength: burn first now, and bleed has ended. Burn stays in its slot.
    expect(memory.place([{ id: 'burn', n: 3 }])).toEqual([
      { key: 'g0', item: null },
      { key: 'kburn', item: { id: 'burn', n: 3 } },
    ]);
    expect(memory.place([{ id: 'chill', n: 1 }, { id: 'burn', n: 3 }])).toEqual([
      { key: 'kchill', item: { id: 'chill', n: 1 } },
      { key: 'kburn', item: { id: 'burn', n: 3 } },
    ]);
  });
});

describe('carryKeys and TimedSlots: the buffs, which have no id', () => {
  const keyed = (list: [string, number][], keys: number[]): Keyed<Timed>[] => list.map(([name, ticksLeft], i) => ({ key: keys[i], item: { name, ticksLeft } }));
  const keysOf = (out: Keyed<Timed>[]) => out.map((e) => e.key);

  it('each buff still there keeps its key, a new one takes a fresh key', () => {
    let n = 100;
    const prev = keyed(
      [
        ['Aegis', 50],
        ['Sidestep', 10],
        ['Ward', 80],
      ],
      [1, 2, 3],
    );
    // Twelve ticks: Sidestep ran out, a Sidestep was cast.
    const now = [
      { name: 'Aegis', ticksLeft: 38 },
      { name: 'Ward', ticksLeft: 68 },
      { name: 'Sidestep', ticksLeft: 25 },
    ];
    expect(keysOf(carryKeys(prev, now, () => ++n))).toEqual([1, 3, 101]);
  });

  it('two of one name far apart in time: the one that ran out loses its key, not the other', () => {
    let n = 100;
    const prev = keyed(
      [
        ['Sidestep', 9],
        ['Sidestep', 20],
      ],
      [1, 2],
    );
    // Twelve ticks: the first ran out; the second has 8 left, fewer than the first had.
    expect(keysOf(carryKeys(prev, [{ name: 'Sidestep', ticksLeft: 8 }], () => ++n))).toEqual([2]);
    // One tick: both still there.
    expect(keysOf(carryKeys(prev, [{ name: 'Sidestep', ticksLeft: 8 }, { name: 'Sidestep', ticksLeft: 19 }], () => ++n))).toEqual([1, 2]);
  });

  it('the fight still keeps the rule the keys read: pushed at the end, every count down by one a tick, filtered in place', () => {
    const engine = readFileSync('src/systems/combat/engine.ts', 'utf8');
    expect(engine).toContain('  c.buffs.push(buff);\n');
    expect(engine).toContain('c.buffs = c.buffs.filter((b) => (b.ticksLeft -= 1) > 0);');
  });

  it('random fights looked at every one to forty ticks, with pauses (a boss’s entrance): no buff that lasts changes its row', () => {
    const NAMES = ['Sidestep', 'Deflecting Moon', 'Aegis', 'Ward'];
    /** A buff of the fight, with an id the page never sees. */
    type Buff = { id: number; name: string; ticksLeft: number };
    for (const seed of [1, 2, 3, 4, 5]) {
      const next = stream(seed);
      const rows = new TimedSlots<Buff>();
      let buffs: Buff[] = [];
      let id = 0;
      let rowOf = new Map<number, number>();
      for (let look = 0; look < 400; look++) {
        const ticks = 1 + Math.floor(next() * 40);
        const paused = next() < 0.1;
        for (let t = 0; t < ticks; t++) {
          if (!paused) buffs = buffs.filter((b) => (b.ticksLeft -= 1) > 0).map((b) => ({ ...b }));
          if (next() < 0.08) buffs.push({ id: ++id, name: NAMES[Math.floor(next() * NAMES.length)], ticksLeft: 1 + Math.floor(next() * 60) });
        }
        // The view publishes copies; the page sees no id.
        const drawn = rows.place(buffs.map((b) => ({ ...b })));
        const now = new Map<number, number>();
        drawn.forEach((slot, i) => {
          if (slot.item) now.set(slot.item.id, i);
        });
        expect([...now.keys()].sort((a, b) => a - b)).toEqual(buffs.map((b) => b.id).sort((a, b) => a - b));
        for (const [buff, row] of now) if (rowOf.has(buff)) expect(row, `seed ${seed}, look ${look}, buff ${buff}`).toBe(rowOf.get(buff));
        rowOf = now;
      }
    }
  });
});
