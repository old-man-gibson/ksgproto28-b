/**
 * Port U0 defect: the ladder's term text and the Location panel's knockout
 * line said "1 wins". A count of 1 takes the singular.
 */
import { describe, expect, it } from 'vitest';
import ladder, { type LadderView, type TermView } from '../src/systems/ladder';
import { makeGame } from './helpers';

function terms(view: LadderView): TermView[] {
  return view.towers.flatMap((t) => t.rungs.flatMap((r) => [...r.gate, ...r.clear, ...(r.hub?.gate ?? [])]));
}

describe('ladder term text', () => {
  it('uses the singular for a count of 1', () => {
    const k = makeGame({ seed: 1 });
    const view = k.view().systems[ladder.id] as LadderView;
    const all = terms(view);
    // Floor 8 clears on one win at the lodge.
    const one = all.find((t) => t.needed === 1 && /\bwin at\b/.test(t.text));
    expect(one, 'a term of one win').toBeDefined();
    for (const t of all) {
      expect(t.text, t.text).not.toMatch(/^1 wins\b/);
      expect(t.text, t.text).not.toMatch(/^1 \S+ kills\b/);
    }
  });

  it('keeps the plural for other counts', () => {
    const k = makeGame({ seed: 1 });
    const all = terms(k.view().systems[ladder.id] as LadderView);
    expect(all.some((t) => t.needed > 1 && /^\S+ wins at /.test(t.text))).toBe(true);
  });
});
