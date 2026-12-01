/**
 * UI port U9b: two boxes that moved with per-tick or per-walk state (found by
 * U9's box sampling) keep their place.
 *
 * - The Character panel's right-aligned figures (level XP, the pools, an
 *   attribute and its training, a condition's time and stacks) sit in a slot
 *   as wide as the widest text they can show (`src/ui/components/Figure.svelte`,
 *   the old build's hidden sizer), so a number gaining a digit no longer moves
 *   the figure's left edge.
 * - The battle stage's top line is a grid of fixed columns: the place's half,
 *   the forced fight chip, the free rest, the raid track. A walk to a place
 *   with another name's length moves nothing on it.
 *
 * Layout itself is measured in the browser (docs/UI.md, U9b); these hold the
 * structure that gives it.
 */
import { readFileSync } from 'node:fs';
import { render } from 'svelte/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Command, Kernel } from '../src/kernel';
import CharacterPanel from '../src/systems/attributes/CharacterPanel.svelte';
import Figure from '../src/ui/components/Figure.svelte';
import { makeGame, patch } from './helpers';

const page = vi.hoisted(() => ({ kernel: null as Kernel | null }));

vi.mock('../src/ui/game.svelte', () => ({
  send: (command: Command) => page.kernel!.dispatch(command),
  viewOf: (system: { id: string }) => page.kernel!.view().systems[system.id],
  game: {
    get view() {
      return page.kernel!.view();
    },
  },
}));

afterEach(() => {
  page.kernel = null;
});

/** Every Figure slot of a rendered body: its sizer texts and the figure's text. */
function slotsOf(body: string): { sizers: string[]; text: string; testid: string | null }[] {
  const out: { sizers: string[]; text: string; testid: string | null }[] = [];
  for (const m of body.matchAll(/<span class="slot[^"]*">([\s\S]*?)<span class="figure[^"]*"(?: data-testid="([^"]*)")?>([^<]*)<\/span><\/span>/g)) {
    const sizers = [...m[1].matchAll(/<span class="sizer[^"]*" aria-hidden="true">([^<]*)<\/span>/g)].map((s) => s[1]);
    out.push({ sizers, text: m[3], testid: m[2] ?? null });
  }
  return out;
}

const styleOf = (file: string) => readFileSync(file, 'utf8').match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? '';
const ruleOf = (css: string, selector: string) => {
  const at = css.indexOf(`\n  ${selector} {`);
  return at < 0 ? '' : css.slice(at, css.indexOf('}', at));
};

describe('Figure: the hidden sizer', () => {
  it('lays out each widest text hidden in the cell the figure fills, the figure aligned to the end', () => {
    const body = render(Figure, { props: { text: '12.0 / 40', widest: ['-88,888.8 / 88,888'], testid: 'pool-hp' } }).body;
    expect(slotsOf(body)).toEqual([{ sizers: ['-88,888.8 / 88,888'], text: '12.0 / 40', testid: 'pool-hp' }]);
    const css = styleOf('src/ui/components/Figure.svelte');
    expect(ruleOf(css, '.slot')).toContain('display: inline-grid;');
    expect(css).toMatch(/\.sizer,\s*\.figure \{[^}]*grid-area: 1 \/ 1;[^}]*text-align: end;/);
    expect(ruleOf(css, '.sizer')).toContain('visibility: hidden;');
  });
});

describe('the Character panel: right-aligned figures in reserved slots', () => {
  function body(change?: (slices: Record<string, any>) => void): string {
    page.kernel = makeGame({ seed: 1 });
    if (change) patch(page.kernel, change);
    return render(CharacterPanel).body;
  }

  it('puts level XP, every pool, every attribute and its training in a slot', () => {
    const slots = slotsOf(body());
    const ids = slots.map((s) => s.testid).filter(Boolean);
    expect(ids).toEqual(expect.arrayContaining(['pool-hp', 'pool-stamina', 'pool-mana', 'pool-spirit', 'pool-focus']));
    expect(ids.some((id) => id!.startsWith('attr-'))).toBe(true);
    expect(slots.some((s) => / XP$/.test(s.text))).toBe(true);
    expect(slots.some((s) => /^Trained \d+$/.test(s.text))).toBe(true);
  });

  it('the sizers are constants: a new character and a long run share them', () => {
    const early = slotsOf(body()).map((s) => s.sizers.join('|'));
    const late = slotsOf(
      body((slices) => {
        slices.levels.level = 300;
        slices.levels.levelXp = 500_000;
      }),
    ).map((s) => s.sizers.join('|'));
    expect(late).toEqual(early);
  });

  it('every figure fits its sizer, at level 300 too (571,577 XP to the next level)', () => {
    for (const slots of [slotsOf(body()), slotsOf(body((s) => ((s.levels.level = 300), (s.levels.levelXp = 571_000))))]) {
      for (const s of slots) {
        expect(Math.max(...s.sizers.map((x) => x.length)), `${s.text} in ${s.sizers.join(' / ')}`).toBeGreaterThanOrEqual(s.text.length);
      }
    }
  });

  it('a fused attribute’s value sits in a slot as an attribute’s does (it moved in an Iron Threshold sample)', () => {
    const source = readFileSync('src/systems/superattrs/FusionReadout.svelte', 'utf8');
    expect(source).toContain("const VALUE_WIDEST = ['8,888.8'];");
    expect(source).toContain('<Figure text={one(sup.value)} widest={VALUE_WIDEST} testid="fused-{sup.id}-value" />');
  });

  it('the condition list puts a time and a stack count in slots as wide as "No timer" and "Stacks: 888"', () => {
    const source = readFileSync('src/systems/statuses/StatusList.svelte', 'utf8');
    expect(source).toContain("const TIME_WIDEST = ['No timer', '888:88'];");
    expect(source).toContain('<Figure text={clock(status.seconds)} widest={TIME_WIDEST} />');
    expect(source).toContain('<Figure text="Stacks: {status.stacks}" widest={STACKS_WIDEST} />');
  });
});

describe('the battle stage: the top line on fixed columns', () => {
  const css = styleOf('src/systems/combat/BattleStage.svelte');
  const source = readFileSync('src/systems/combat/BattleStage.svelte', 'utf8');

  it('is a grid: the place’s half, the forced fight chip, the free rest, the raid track', () => {
    expect(ruleOf(css, '.hud-top')).toContain('display: grid;');
    expect(ruleOf(css, '.hud-top')).toContain('grid-template-columns: 50% auto minmax(0, 1fr) auto;');
    expect(ruleOf(css, '.where')).toContain('grid-column: 1;');
    expect(ruleOf(css, '.forced-chip')).toContain('grid-column: 2;');
    expect(ruleOf(css, '.raid-slot')).toContain('grid-column: 4;');
  });

  it('has no spacer that takes the width the name leaves, and the pill is the name’s own text run', () => {
    const line = source.slice(source.indexOf('<div class="hud-top">'), source.indexOf('</div>', source.indexOf('<div class="hud-top">')));
    expect(line).not.toContain('class="grow"');
    expect(line).toContain('<span class="where"><span class="place" data-testid="stage-place">');
    // The pill draws on the inline name: no display of its own.
    expect(ruleOf(css, '.place')).not.toContain('display:');
    expect(ruleOf(css, '.place')).toContain('background:');
  });
});
