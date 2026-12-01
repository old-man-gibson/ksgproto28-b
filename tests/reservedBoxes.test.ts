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
 * UI port U9c: two more that U9b's sampling found.
 *
 * - The Combat panel's hunt button: its name sits in one grid cell with every
 *   text the button can show as a hidden sizer (each spot's sole hunt with the
 *   running mark), so the button keeps one width at every spot, running or not.
 * - The Active Skills cards' right-hand slot ("when does this go off?"): a
 *   Figure whose sizers are fixed for the card's kind (every status text a
 *   technique can read, the cooldown count at its widest), so a count losing
 *   a digit or a status taking its place moves nothing.
 *
 * Layout itself is measured in the browser (docs/UI.md, U9b and U9c); these
 * hold the structure that gives it.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { render } from 'svelte/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Command, Kernel } from '../src/kernel';
import { COOLDOWN_RANGE } from '../src/systems/arcane/grammar';
import CharacterPanel from '../src/systems/attributes/CharacterPanel.svelte';
import ActiveSkills, { ACTION_WHEN, CLOCK_WHEN, CLOCK_WIDEST, NOT_READY, TECHNIQUE_WHEN } from '../src/systems/combat/ActiveSkills.svelte';
import CombatPanel, { HUNT_WIDEST, RUNNING } from '../src/systems/combat/CombatPanel.svelte';
import { statusShort, ticksText, whenText, type StatusState } from '../src/systems/combat/rotationText';
import { entryPositions, MAX_MASTERY_TIER, POSITIONS, rungThreshold, TECHNIQUE_LIST } from '../src/systems/martial';
import { PSIONIC } from '../src/systems/psionic/defs';
import { selectActivity, soleCombatActivity, SPOTS } from '../src/systems/world';
import Figure from '../src/ui/components/Figure.svelte';
import { combatOf, huntingGame, inscribe, learn } from './combatHelpers';
import { makeGame, patch } from './helpers';
import { gameAt } from './worldHelpers';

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

describe('the hunt button: one width at every spot, running or not (UI port U9c)', () => {
  /** The hunt button's label: its sizers, the name, and the running mark after it. */
  function labelOf(body: string): { sizers: string[]; name: string; mark: string | null } | null {
    const html = body.replace(/<!--[\s\S]*?-->/g, '');
    const at = html.indexOf('<span class="hunt-label');
    if (at < 0) return null;
    const label = html.slice(at, html.indexOf('</button>', at));
    const sizers = [...label.matchAll(/<span class="hunt-sizer[^"]*" aria-hidden="true">([^<]*)<\/span>/g)].map((m) => m[1]);
    const name = label.match(/<span class="hunt-name[^"]*" data-testid="hunt-name">([^<]*)(?:<span class="run-mark[^"]*">([^<]*)<\/span>)?<\/span>/);
    return name ? { sizers, name: name[1], mark: name[2] ?? null } : null;
  }

  const huntAt = (spot: string) => soleCombatActivity(SPOTS[spot])!;

  it('the sizers are every spot’s sole hunt with the running mark, from content', () => {
    const texts = Object.values(SPOTS).flatMap((spot) => {
      const h = soleCombatActivity(spot);
      return h ? [`${h.icon} ${h.name}${RUNNING}`] : [];
    });
    expect(HUNT_WIDEST).toEqual([...new Set(texts)]);
    expect(HUNT_WIDEST.length).toBeGreaterThan(50);
    expect(RUNNING).toBe(' · running');
  });

  it('holds the sizers in the name’s cell: the same at two spots, running or not; the name and its mark are one of them', () => {
    const seen: string[][] = [];
    for (const spot of ['f6_tunnels', 'f1_storerooms']) {
      const k = gameAt(1, spot);
      page.kernel = k;
      const idle = labelOf(render(CombatPanel).body)!;
      expect(idle.name).toBe(`${huntAt(spot).icon} ${huntAt(spot).name}`);
      expect(idle.mark).toBeNull();
      expect(k.dispatch(selectActivity({ activity: huntAt(spot).id })).ok).toBe(true);
      const running = labelOf(render(CombatPanel).body)!;
      expect(running.name).toBe(idle.name);
      expect(running.mark).toBe(RUNNING);
      expect(HUNT_WIDEST).toContain(running.name + running.mark);
      seen.push(idle.sizers, running.sizers);
    }
    for (const sizers of seen) expect(sizers).toEqual(HUNT_WIDEST);
  });

  it('a spot with no hunt: no button (the line stays, UI port U9)', () => {
    page.kernel = makeGame({ seed: 1 });
    expect(labelOf(render(CombatPanel).body)).toBeNull();
  });

  it('the label is one grid cell; the sizers are laid out and not drawn; the mark is a run of the name’s text', () => {
    const css = styleOf('src/systems/combat/CombatPanel.svelte');
    expect(ruleOf(css, '.hunt-label')).toContain('display: inline-grid;');
    expect(css).toMatch(/\.hunt-sizer,\s*\.hunt-name \{[^}]*grid-area: 1 \/ 1;[^}]*text-align: start;[^}]*white-space: nowrap;/);
    expect(ruleOf(css, '.hunt-sizer')).toContain('visibility: hidden;');
    // Inline after the name: no box and no width of its own (it had a 5.5em inline block, whose height came and went).
    expect(ruleOf(css, '.run-mark')).not.toContain('display:');
    expect(ruleOf(css, '.run-mark')).not.toContain('min-width');
  });
});

describe('the Active Skills cards: the right-hand slot in a reserved box (UI port U9c)', () => {
  const iconOf = (id: string) => POSITIONS[id]?.icon ?? id;
  /** A text fits its sizers when it is one of them or a start of one: a start of a text is never wider. */
  const fits = (text: string, sizers: readonly string[]) => sizers.some((s) => s.startsWith(text));
  /** A count fits CLOCK_WIDEST: its digits as 8s, its characters are among the sizer's (every advance is positive). */
  const clockFits = (text: string) => {
    const left = [...CLOCK_WIDEST];
    for (const ch of text.replace(/\d/g, '8')) {
      const i = left.indexOf(ch);
      if (i < 0) return false;
      left.splice(i, 1);
    }
    return true;
  };
  const kindOf = (id: string) => (id.startsWith('technique:') ? TECHNIQUE_WHEN : id.startsWith('facet:') ? ACTION_WHEN : CLOCK_WHEN);

  it('every status a technique can read, at every rung, is a sizer of its kind or the start of one', () => {
    let checked = 0;
    for (const def of TECHNIQUE_LIST) {
      for (let tier = 0; tier <= MAX_MASTERY_TIER; tier++) {
        const from = entryPositions(def, { executions: tier === 0 ? 0 : rungThreshold(tier), form: 'canonical' });
        const statuses: StatusState[] = [
          { kind: 'off' },
          { kind: 'primed' },
          { kind: 'gated' },
          { kind: 'position', from: from === 'any' ? [] : from },
          { kind: 'trigger', event: def.trigger?.event },
          ...def.from.map((e) => ({ kind: 'trigger' as const, event: e.trigger?.event })),
          ...(def.family ? [{ kind: 'unarmed' as const, family: def.family }] : []),
          ...(['wielded', 'grounded', 'sheathed', 'impaled', 'readied'] as const).map((needs) => ({ kind: 'state' as const, needs })),
        ];
        for (const s of statuses) {
          const text = whenText(s, 0, false, def.move.cooldown, undefined, iconOf);
          expect(fits(text, TECHNIQUE_WHEN), `${def.id} at rung ${tier}: "${text}"`).toBe(true);
          expect(statusShort(s, iconOf)).toBe(text);
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(1000);
    expect(TECHNIQUE_WHEN).toEqual(expect.arrayContaining(['off', 'primed', 'blocked', 'none hidden', '⏳ its conditions', CLOCK_WIDEST]));
    expect(CLOCK_WHEN).toEqual(['off', CLOCK_WIDEST]);
    expect(ACTION_WHEN).toEqual(['off', NOT_READY, 'ready']);
  });

  it('the count fits CLOCK_WIDEST for every count under 10 minutes, and every cooldown in content is under 10 minutes', () => {
    for (let ticks = 1; ticks < 6000; ticks++) {
      if (!clockFits(`⟳ ${ticksText(ticks)}`)) expect.fail(`⟳ ${ticksText(ticks)} is wider than ${CLOCK_WIDEST}`);
    }
    // The check can fail: "10m 10s" needs a fourth digit.
    expect(clockFits(`⟳ ${ticksText(6100)}`)).toBe(false);
    const cooldowns: number[] = [];
    const walk = (v: unknown, key = ''): void => {
      if (Array.isArray(v)) v.forEach((x) => walk(x));
      else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, k);
      else if (typeof v === 'number' && key === 'cooldown') cooldowns.push(v);
    };
    for (const system of readdirSync('src/systems')) {
      let files: string[] = [];
      try {
        files = readdirSync(`src/systems/${system}/content`).filter((f) => f.endsWith('.json'));
      } catch {
        continue;
      }
      for (const f of files) walk(JSON.parse(readFileSync(`src/systems/${system}/content/${f}`, 'utf8')));
    }
    expect(cooldowns.length).toBeGreaterThan(50);
    // Worked out in code: an arcane working's range; a psionic shape's slowest (no speed).
    cooldowns.push(COOLDOWN_RANGE[1], PSIONIC.cooldown);
    expect(Math.max(...cooldowns)).toBeLessThan(6000);
  });

  it('in a fight: every card’s slot is a Figure with its kind’s sizers on every tick, and every text fits', () => {
    const k = huntingGame(7, 'woods_edge');
    for (const id of ['lunge', 'gather', 'heavy_blow']) learn(k, id);
    const spell = inscribe(k, { school: 'arcane', words: ['fire', 'pierce'] });
    page.kernel = k;
    const ids = new Set<string>();
    let counting = 0;
    for (let step = 0; step < 80; step++) {
      for (let t = 0; t < 5; t++) k.tick();
      for (const s of slotsOf(render(ActiveSkills).body)) {
        if (!s.testid?.startsWith('when-')) continue;
        const id = s.testid.slice('when-'.length);
        ids.add(id);
        expect(s.sizers, id).toEqual(kindOf(id));
        expect(fits(s.text, s.sizers) || clockFits(s.text), `${id}: "${s.text}"`).toBe(true);
        if ((combatOf(k).fight?.cooldowns[id] ?? 0) > 0 && s.text.startsWith('⟳ ')) counting++;
      }
    }
    expect([...ids]).toEqual(expect.arrayContaining(['technique:lunge', 'technique:gather', 'technique:heavy_blow', spell]));
    expect(counting, 'a cooldown counted down on a card').toBeGreaterThan(0);
  });

  it('the line: what it costs fills the line up to the slot; the slot is never shrunk, its figures tabular', () => {
    const css = styleOf('src/systems/combat/ActiveSkills.svelte');
    const source = readFileSync('src/systems/combat/ActiveSkills.svelte', 'utf8');
    expect(source).toMatch(/<span class="when dim"[^>]*>\s*<Figure\s+text=\{[^}]*whenText\([^)]*\)\}\s+widest=\{whenWidest\(card\)\}/);
    expect(ruleOf(css, '.mark')).toContain('flex: 1 1 0;');
    expect(ruleOf(css, '.mark')).toContain('min-width: 0;');
    expect(ruleOf(css, '.mark')).toContain('text-overflow: ellipsis;');
    expect(ruleOf(css, '.when')).toContain('flex: none;');
    expect(ruleOf(css, '.when')).toContain('font-variant-numeric: tabular-nums;');
  });
});
