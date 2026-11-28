/**
 * A spell's words (UI port U6): `src/ui/spellLines.ts`, the old `specLines`,
 * `targetLabel`, `counterLines`, `grantLine` and `conditionEffects` of
 * `ui/lib/format.ts`, which the grimoire, the bench previews, the miracle
 * cards and the Combat panel's card print. Ports the "a granted status
 * states it where a dish or spell previews what it grants" case of the old
 * `tests/format.test.ts` ("immunity in the tooltips"); the rest are new:
 * the old file had no case for the spell card itself.
 */
import { describe, expect, it } from 'vitest';
import { composeArcane } from '../src/systems/arcane';
import { miracleSpec, MIRACLE_LIST } from '../src/systems/divine';
import type { SpellSpec } from '../src/systems/spellcraft';
import { STATUSES, type StatusDef } from '../src/systems/statuses';
import { conditionEffects, counterLines, grantLine, spellCardLines, spellStatBits, targetLabel } from '../src/ui/spellLines';

function withStatus(def: StatusDef, body: () => void): void {
  STATUSES[def.id] = def;
  try {
    body();
  } finally {
    delete STATUSES[def.id];
  }
}

const bare = (over: Partial<SpellSpec> = {}): SpellSpec =>
  ({ name: 'Test', icon: '✨', school: 'arcane', target: 'one', strikes: [], manaCost: 3, cooldown: 50, ...over }) as SpellSpec;

describe('immunity in the tooltips', () => {
  it('a granted status states it where a dish or spell previews what it grants', () => {
    const ward = {
      id: 'test_ward',
      name: 'Warded',
      icon: '🛡️',
      desc: 'Test-only.',
      stacking: { mode: 'highest' },
      duration: null,
      removal: [{ on: 'combatEnd', effect: 'remove' }],
      immune: { ids: ['bleeding', 'poison'] },
    } as unknown as StatusDef;
    withStatus(ward, () => {
      expect(conditionEffects('test_ward')).toContain('Immune to Bleeding and Poisoned');
    });
  });
});

describe('where a working lands', () => {
  it('a strike goes where the sentence sends it; a working that touches no one else lands on its speaker', () => {
    expect(targetLabel(bare({ strikes: [{ type: 'heat', power: 1 }] as SpellSpec['strikes'] }))).toBe('👤 one foe');
    expect(targetLabel(bare({ target: 'others', strikes: [{ type: 'heat', power: 1 }] as SpellSpec['strikes'] }))).toBe('👥 every foe');
    expect(targetLabel(bare({ heal: 1 }))).toBe('🙋 yourself');
    expect(targetLabel(bare({ heal: 1, healsEnemy: true }))).toBe('👤 one foe');
  });

  it('a counterspell is aimed at a casting', () => {
    const spec = bare({ counter: { tiers: 1, tuning: {}, burn: 0.5 } as SpellSpec['counter'] });
    expect(targetLabel(spec)).toBe('🪤 an enemy casting');
    expect(counterLines(spec)[0]).toBe('🪤 Counterspell: fires when an enemy casts, never on its own');
    expect(spellCardLines(spec).slice(0, 3)).toEqual(counterLines(spec));
  });
});

describe('the card lines', () => {
  it('a sentence states its strike with power and element', () => {
    const spec = composeArcane(['fire', 'pierce'])!;
    expect(spec).toBeTruthy();
    const lines = spellCardLines(spec);
    expect(lines.some((l) => /^\d+\.\d\d× spell power [A-Z][a-z]+/.test(l))).toBe(true);
  });

  it('a spell that does nothing says so', () => {
    expect(spellCardLines(bare())).toEqual(['Does nothing at all']);
  });

  it('every miracle has lines and a cost row', () => {
    for (const m of MIRACLE_LIST) {
      const spec = miracleSpec(m.id)!;
      expect(spellCardLines(spec).length, m.id).toBeGreaterThan(0);
      const bits = spellStatBits(spec);
      expect(bits[0]).toBe(targetLabel(spec));
      expect(bits[bits.length - 1]).toMatch(/^⏱️ every \d+\.\ds$/);
    }
  });

  it('a grant names the condition, its clock and what it does', () => {
    const def = Object.values(STATUSES).find((s) => typeof s.duration === 'number' && s.duration > 0 && (s.mods?.length ?? 0) > 0)!;
    const line = grantLine({ id: def.id, intensity: 1 });
    expect(line.startsWith(`${def.icon} ${def.name} ⌛ `)).toBe(true);
    expect(line).toContain(' — ');
  });

  it('the cost row leaves out the pools a school does not spend', () => {
    expect(spellStatBits(bare())).toEqual(['🙋 yourself', '💧 3 mana', '⏱️ every 5.0s']);
    expect(spellStatBits(bare({ manaCost: 0, focusCost: 1.5 }))).toEqual(['🙋 yourself', '🧠 1.50 focus', '⏱️ every 5.0s']);
  });
});
