/**
 * The sentence strip of the Spellcrafting Table (UI port U6): the list rules
 * of `src/systems/arcane/strip.ts`. Port of the "moveItem", "insertItem" and
 * "foldItem" cases of the old `tests/reorder.test.ts`. The `stepSlot` case
 * belongs to the finger's pick path of the strip, which is the phone port's
 * (U10). `mergeTarget` and `peelLayer` are the old panel's `mergeInto` and
 * `unstack`, which had no test of their own.
 */
import { describe, expect, it } from 'vitest';
import { foldItem, insertItem, MAX_STACK, mergeTarget, moveItem, peelLayer, tokenAt, tokenLabel } from '../src/systems/arcane';

describe('moveItem: a tile into a slot of the sentence', () => {
  const words = ['fire', 'pierce', 'slowly', 'self'];

  it('moves earlier and later, as a drop on a tile does', () => {
    expect(moveItem(words, 3, 0)).toEqual(['self', 'fire', 'pierce', 'slowly']);
    expect(moveItem(words, 0, 3)).toEqual(['pierce', 'slowly', 'fire', 'self']);
    expect(moveItem(words, 0, 4)).toEqual(['pierce', 'slowly', 'self', 'fire']);
    expect(moveItem(words, 2, 1)).toEqual(['fire', 'slowly', 'pierce', 'self']);
  });

  it("returns a copy, unchanged, for the tile's own gaps and for bad input", () => {
    for (const slot of [1, 2, -1, 5, 0.5]) {
      const out = moveItem(words, 1, slot);
      expect(out).toEqual(words);
      expect(out).not.toBe(words);
    }
    expect(moveItem(words, -1, 0)).toEqual(words);
    expect(moveItem(words, 4, 0)).toEqual(words);
  });

  it('keeps every tile: no move loses or duplicates one', () => {
    for (let from = 0; from < words.length; from++) {
      for (let slot = 0; slot <= words.length; slot++) {
        expect([...moveItem(words, from, slot)].sort()).toEqual([...words].sort());
      }
    }
  });
});

describe('insertItem: a palette word into the sentence', () => {
  it('inserts into a slot, and appends at the end', () => {
    expect(insertItem(['a', 'b'], 1, 'x')).toEqual(['a', 'x', 'b']);
    expect(insertItem(['a', 'b'], 2, 'x')).toEqual(['a', 'b', 'x']);
    expect(insertItem(['a', 'b'], 0, 'x')).toEqual(['x', 'a', 'b']);
  });

  it('stops at the cap and outside the list', () => {
    expect(insertItem(['a', 'b'], 1, 'x', 2)).toEqual(['a', 'b']);
    expect(insertItem(['a', 'b'], 3, 'x')).toEqual(['a', 'b']);
    expect(insertItem(['a', 'b'], -1, 'x')).toEqual(['a', 'b']);
  });
});

describe('foldItem: two tiles of one word become one', () => {
  it('writes the merged word over the target and takes the source tile out', () => {
    expect(foldItem(['fire', 'pierce', 'fire'], 0, 'fire:2', 2)).toEqual(['fire:2', 'pierce']);
    expect(foldItem(['fire', 'pierce', 'fire'], 2, 'fire:2', 0)).toEqual(['pierce', 'fire:2']);
  });

  it('a word from the palette has no source tile to remove', () => {
    expect(foldItem(['fire', 'pierce'], 0, 'fire:2', null)).toEqual(['fire:2', 'pierce']);
  });

  it('folding a tile into itself, or into a tile that is not there, changes nothing', () => {
    expect(foldItem(['fire'], 0, 'fire:2', 0)).toEqual(['fire']);
    expect(foldItem(['fire'], 3, 'fire:2', null)).toEqual(['fire']);
    expect(foldItem(['fire', 'fire'], 0, 'fire:2', 5)).toEqual(['fire', 'fire']);
  });
});

describe('mergeTarget: a drop on a twin deepens it once the mastery allows', () => {
  const deep = (tier: number) => () => tier;

  it('the same word merges into the summed tier when the mastery reaches it', () => {
    expect(mergeTarget(['fire', 'pierce', 'fire'], 0, 'fire', 2, deep(2))).toEqual({ id: 'fire', tier: 2 });
    expect(mergeTarget(['fire:2', 'pierce'], 0, 'fire', null, deep(3))).toEqual({ id: 'fire', tier: 3 });
  });

  it('a mastery short of the sum, another word, or the tile itself is no merge', () => {
    expect(mergeTarget(['fire', 'fire'], 0, 'fire', 1, deep(1))).toBeNull();
    expect(mergeTarget(['fire', 'ice'], 0, 'ice', 1, deep(3))).toBeNull();
    expect(mergeTarget(['fire', 'fire'], 0, 'fire', 0, deep(3))).toBeNull();
    expect(mergeTarget(['fire'], 4, 'fire', null, deep(3))).toBeNull();
  });

  it('never past the deepest form, and never for a word with no deeper form', () => {
    expect(mergeTarget(['fire:2', 'fire:2'], 0, 'fire:2', 1, deep(9))).toBeNull();
    expect(2 + 2).toBeGreaterThan(MAX_STACK);
    // An address and a conjunction have no stacked forms.
    expect(mergeTarget(['me', 'me'], 0, 'me', 1, deep(3))).toBeNull();
    expect(mergeTarget(['and', 'and'], 0, 'and', 1, deep(3))).toBeNull();
  });
});

describe('peelLayer and the tile words', () => {
  it('blaze to flame to fire to gone', () => {
    let s = ['fire:3', 'pierce'];
    s = peelLayer(s, 0);
    expect(s).toEqual(['fire:2', 'pierce']);
    s = peelLayer(s, 0);
    expect(s).toEqual(['fire', 'pierce']);
    s = peelLayer(s, 0);
    expect(s).toEqual(['pierce']);
    expect(peelLayer(s, 5)).toEqual(['pierce']);
  });

  it('a deep tile names its own form', () => {
    expect(tokenAt('fire', 1)).toBe('fire');
    expect(tokenAt('fire', 2)).toBe('fire:2');
    expect(tokenLabel('fire')).toBe('fire');
    expect(tokenLabel('fire:2')).toBe('flame');
    expect(tokenLabel('fire:3')).toBe('blaze');
  });
});
