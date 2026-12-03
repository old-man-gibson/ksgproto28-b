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
 * UI port U9d: the last boxes U9c's sampling found moving.
 *
 * - The map's journey line: fixed columns (the leg under way, the rest of the
 *   journey, Cancel journey), so a leg's place or a digit of its time moves
 *   nothing on it.
 * - The status row's rate chip: each figure in a slot as wide as the widest
 *   text fmt() writes for a rate (six characters at a rounding edge).
 * - The Stations row's return button: its label in one grid cell with every
 *   label it can show as a hidden sizer ("Stay here", "Stop at <place>").
 * - The battle stage's foe: the picture alone takes the monster's size, in a
 *   body that keeps the room of the largest; the name and bars keep the slot's.
 * - The Active Skills buff line: each countdown in a slot as wide as
 *   "(88m 88s)", two lines always there.
 *
 * UI port U9e: the Location panel at a change of place (U9d's sampling).
 *
 * - The Activities box keeps two rows of buttons, standing or walking, at
 *   every place; a taller row scrolls inside it.
 * - The Workbenches and the Ascent panel, drawn only while standing, keep
 *   their room while walking: laid out, not drawn, inert.
 * - A station's time sits in a slot as wide as every time a route in content
 *   can take, with both marks, so the station keeps its width wherever the
 *   player stands.
 *
 * UI port U9f: the boxes that still moved with the state (U9e's sampling).
 *
 * - The buffs: one to a row in a box two rows tall that scrolls; a buff keeps
 *   its row while it lasts, one that ends leaves its row empty until a new
 *   buff takes it (`src/ui/slots.ts`, its own tests in `tests/slots.test.ts`).
 *   The countdown's slot holds eight minute digits: the longest Ward.
 * - The conditions: the Character panel's list, the rail's chips and a foe's
 *   icons by the same rule, by the condition's id; rows of one height, chips
 *   of one width.
 * - The stage line's place pill: as wide as the widest place's label.
 * - The Location panel: the Workbenches after the Ascent panel; what the two
 *   sections read where the player last stood is recorded on every publish.
 * - The Stations row: two lines, the return or the caption, then the
 *   stations in slots of one width by the same rule.
 *
 * UI port U9g: a page loaded during a walk, and the sections between the
 * Ascent panel and the Workbenches (U9f's sampling and its own).
 *
 * - A page loaded during a walk keeps the room of the leg under way's start.
 * - The Shadow clones' row: one button row tall, more scroll inside; the Sea
 *   and Festival readouts: a card of one height, the state's own card after
 *   it; each kept while walking.
 * - The Ascent panel: its cards and bands keep their least height while it
 *   is drawn for one floor, its box while a section after it is laid out,
 *   and the forfeit note's room after a win.
 * - The map card's title in a slot of one width.
 * - The Stations row and the Activities box: a focused control's ring whole
 *   above a drawn scrollbar and when its box scrolls.
 *
 * UI port U9i: the user's two picks of 2026-12-02 (U9h's questions).
 *
 * - The Ascent panel: the band the player stands in, in a slot as tall as the
 *   tallest band; every band on a line under it in the old order, a band not
 *   reached on a blank line; a line's press shows its band in the slot until
 *   the next arrival or a press on the player's own band's line.
 * - The Location panel: the Workbenches above the Ascent panel again (the old
 *   order; U9f's order taken back), their room kept at every ladder place as
 *   tall as the tallest ladder place's Workbenches.
 *
 * Layout itself is measured in the browser (docs/UI.md, U9b to U9i); these
 * hold the structure that gives it.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { render } from 'svelte/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PLAYER, type Command, type Kernel } from '../src/kernel';
import { ARCANE_WORD_LIST } from '../src/systems/arcane/defs';
import { composeArcane, COOLDOWN_RANGE, MAX_STACK, splitWordId } from '../src/systems/arcane/grammar';
import { maxSentenceWords } from '../src/systems/arcane/legal';
import atlas from '../src/systems/atlas';
import AscentPanel from '../src/systems/atlas/AscentPanel.svelte';
import MapCard from '../src/systems/atlas/MapCard.svelte';
import { benchesAt, lastStanding, noteStanding } from '../src/systems/atlas/standing.svelte';
import { legTime, ticksToTime } from '../src/systems/atlas/route';
import { SIDE_WIDEST } from '../src/systems/atlas/TowerSection.svelte';
import CharacterPanel from '../src/systems/attributes/CharacterPanel.svelte';
import ActiveSkills, { ACTION_WHEN, BUFF_WIDEST, CLOCK_WHEN, CLOCK_WIDEST, NOT_READY, TECHNIQUE_WHEN } from '../src/systems/combat/ActiveSkills.svelte';
import BattleStage from '../src/systems/combat/BattleStage.svelte';
import CombatPanel, { HUNT_WIDEST, RUNNING } from '../src/systems/combat/CombatPanel.svelte';
import { ticksToTime } from '../src/systems/clock';
import { statusShort, whenText, type StatusState } from '../src/systems/combat/rotationText';
import { sizeOf, WIDE_SLOTS } from '../src/systems/combat/stage';
import { MIRACLE_LIST } from '../src/systems/divine';
import { CORE, grantFacet, switchFacet } from '../src/systems/facet';
import festival, { DARK_FLOOR, ROYALE_FLOOR, type FestivalAttemptView } from '../src/systems/festival';
import FestivalReadout from '../src/systems/festival/FestivalReadout.svelte';
import { fmt } from '../src/systems/items';
import { BANDS, endNotice, FLOORS, floorsInBand, rideTicks, topRung } from '../src/systems/ladder';
import { entryPositions, MASTERY_LADDER, MAX_MASTERY_TIER, moveOf, POSITIONS, rungThreshold, TECHNIQUE_LIST } from '../src/systems/martial';
import { MONSTER_LIST } from '../src/systems/monsters';
import { PSIONIC } from '../src/systems/psionic/defs';
import { acceptedKey } from '../src/systems/quests';
import { SEA_SIDE_LIST, type SeaView } from '../src/systems/sea';
import SeaReadout from '../src/systems/sea/SeaReadout.svelte';
import { stayLabel } from '../src/systems/stations';
import { applyStatus } from '../src/systems/statuses';
import StationsRow, { STAY_WIDEST, TIME_MARKS, TIME_WIDEST } from '../src/systems/stations/StationsRow.svelte';
import world, { climb as climbCommand, selectActivity, soleCombatActivity, SPOTS, towerAt, travelTo, type WorldState, type WorldView } from '../src/systems/world';
import LocationPanel from '../src/systems/world/LocationPanel.svelte';
import Figure from '../src/ui/components/Figure.svelte';
import { viewOf } from '../src/ui/game.svelte';
import RateChip, { RATE_WIDEST } from '../src/ui/RateChip.svelte';
import { combatOf, huntingGame, inscribe, learn, patchFight, stage } from './combatHelpers';
import { ask, makeGame, patch } from './helpers';
import { discover, gameAt, patchWorld, setCounters, worldOf } from './worldHelpers';

const page = vi.hoisted(() => ({ kernel: null as Kernel | null }));

vi.mock('../src/ui/game.svelte', () => ({
  send: (command: Command) => page.kernel!.dispatch(command),
  viewOf: (system: { id: string }) => page.kernel!.view().systems[system.id],
  onGameEvent: () => () => {},
  game: {
    paused: false,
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

  it('has no spacer that takes the width the name leaves; the pill holds the name in a slot as wide as the widest place’s label (UI port U9f)', () => {
    const line = source.slice(source.indexOf('<div class="hud-top">'), source.indexOf('</div>', source.indexOf('<div class="hud-top">')));
    expect(line).not.toContain('class="grow"');
    expect(line).toContain(
      '<span class="where"><span class="place" data-testid="stage-place"><Figure text="{place.spot.icon} {place.spot.name}" widest={PLACE_WIDEST} align="start" /></span></span>',
    );
    expect(source).toContain('const PLACE_WIDEST: readonly string[] = [...new Set(Object.values(SPOTS).map((s) => `${s.icon} ${s.name}`))];');
    // The pill draws on the inline run around the slot: no display of its own.
    expect(ruleOf(css, '.place')).not.toContain('display:');
    expect(ruleOf(css, '.place')).toContain('background:');
  });

  it('in a fight: the pill’s sizers are every place’s label, the place’s own drawn among them', () => {
    const k = huntingGame(7, 'woods_edge');
    page.kernel = k;
    const html = render(BattleStage).body.replace(/<!--[\s\S]*?-->/g, '');
    const at = html.indexOf('data-testid="stage-place">');
    const pill = slotsOf(html.slice(at, html.indexOf('</span></span>', at) + '</span></span></span>'.length));
    const unescape = (s: string) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
    const labels = [...new Set(Object.values(SPOTS).map((s) => `${s.icon} ${s.name}`))];
    expect(labels.length).toBeGreaterThan(150);
    expect(pill.length).toBe(1);
    expect(pill[0].sizers.map(unescape)).toEqual(labels);
    const here = (k.view().systems.world as WorldView).spot;
    expect(unescape(pill[0].text)).toBe(`${here.icon} ${here.name}`);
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
      if (!clockFits(`⟳ ${ticksToTime(ticks)}`)) expect.fail(`⟳ ${ticksToTime(ticks)} is wider than ${CLOCK_WIDEST}`);
    }
    // The check can fail: "10m 10s" needs a fourth digit.
    expect(clockFits(`⟳ ${ticksToTime(6100)}`)).toBe(false);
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

// ---- UI port U9d ----

/** A text's characters fit a sizer's when, its digits read as 8s, each is among the sizer's (tabular figures). */
const shapeFits = (text: string, sizer: string) => {
  const left = [...sizer];
  for (const ch of text.replace(/\d/g, '8')) {
    const i = left.indexOf(ch);
    if (i < 0) return false;
    left.splice(i, 1);
  }
  return true;
};

describe('the map’s journey line: fixed columns (UI port U9d)', () => {
  const css = styleOf('src/systems/atlas/MapCard.svelte');

  /** The journey line of a rendered map card, comments dropped. */
  const lineOf = (body: string) => {
    const html = body.replace(/<!--[\s\S]*?-->/g, '');
    const at = html.indexOf('data-testid="map-journey"');
    return at < 0 ? '' : html.slice(at, html.indexOf('</div>', at));
  };

  it('the leg under way, the rest of the journey and Cancel journey each have a column in one row; no part takes another’s width', () => {
    expect(ruleOf(css, '.journey')).toContain('display: grid;');
    expect(ruleOf(css, '.journey')).toContain('grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto;');
    expect(ruleOf(css, '.journey')).toContain('grid-template-rows: 1.75rem;');
    expect(ruleOf(css, '.journey')).toContain('height: 1.75rem;');
    expect(ruleOf(css, '.j-now')).toContain('grid-area: 1 / 1;');
    expect(ruleOf(css, '.j-then')).toContain('grid-area: 1 / 2;');
    expect(ruleOf(css, '.j-cancel')).toContain('grid-area: 1 / 3;');
    // With no legs to cancel the button keeps its column, not drawn.
    expect(ruleOf(css, '.j-cancel.unset')).toContain('visibility: hidden;');
    // "Not done: ..." while standing: the whole line.
    expect(css).toMatch(/\n {2}\.j-all \{\s*grid-area: 1 \/ 1 \/ 2 \/ -1;\s*\}/);
    // A text longer than its column ends in an ellipsis; it never widens the column.
    expect(css).toMatch(/\.j-now,\s*\.j-then,\s*\.j-all \{[^}]*min-width: 0;[^}]*overflow: hidden;[^}]*text-overflow: ellipsis;/);
  });

  it('on a walk of several legs the line holds the three parts; on the last leg and standing, Cancel journey keeps its column, hidden', () => {
    const k = gameAt(1, 'f17_keeper');
    setCounters(k, { 'flag:tutorial_done': 1 });
    discover(k, ...Object.keys(SPOTS).filter((id) => id.startsWith('f17_')));
    page.kernel = k;
    const hidden = /<button type="button" class="small j-cancel[^"]*\bunset\b[^"]*" disabled="">Cancel journey<\/button>/;
    // Standing: the button is laid out, hidden and disabled.
    expect(lineOf(render(MapCard).body)).toMatch(hidden);
    expect(k.dispatch(travelTo({ to: 'f17_west_peak' })).ok).toBe(true);
    expect(worldOf(k).travelPlan.length).toBeGreaterThan(0);
    const line = lineOf(render(MapCard).body);
    expect(line).toMatch(/<span class="j-now[^"]*">🥾 En route to [^<]+: \d+s<\/span>/);
    expect(line).toMatch(/<span class="j-then dim[^"]*">then \d+ more legs? to The West Peak<\/span>/);
    expect(line).toMatch(/<button type="button" class="small j-cancel[^"]*">Cancel journey<\/button>/);
    expect(line).not.toMatch(hidden);
    // The last leg: the rest goes, the leg under way keeps its column, Cancel journey its own, hidden.
    for (let i = 0; i < 2000 && worldOf(k).travelPlan.length > 0; i++) k.tick();
    expect(worldOf(k).travel).not.toBeNull();
    const last = lineOf(render(MapCard).body);
    expect(last).toMatch(/<span class="j-now[^"]*">🥾 En route to The West Peak: \d+s<\/span>/);
    expect(last).not.toContain('j-then');
    expect(last).toMatch(hidden);
  });
});

describe('the rate chip: each figure in a slot as wide as RATE_WIDEST (UI port U9d)', () => {
  /** A rate's text: at most four digits and one point, and a suffix letter that has its sizer (or none). */
  const rateFits = (text: string) => {
    const m = /^([\d.]+)([A-Za-z]*)$/.exec(text);
    if (!m) return false;
    const digits = m[1].replace(/\D/g, '').length;
    return digits <= 4 && m[1].length - digits <= 1 && (m[2] === '' || RATE_WIDEST.includes(`88.88${m[2]}`));
  };
  /** Rates from 0 to under 1e15, with fmt()'s rounding edges in every tier. */
  const rates = (() => {
    const out: number[] = [];
    for (let i = 0; i <= 2000; i++) out.push(i / 2);
    out.push(0.0004, 0.0005, 0.0123, 0.125, 0.9994, 0.9995, 0.99951, 9.94, 9.95, 9.96, 99.4, 99.5, 999.4, 999.5, 999.6);
    const edges = [1, 1.005, 1.234, 5, 9.94, 9.949, 9.95, 9.9949, 9.995, 9.9951, 9.999, 99.94, 99.949, 99.95, 99.96, 99.999, 999.4, 999.49, 999.5, 999.6, 999.99];
    for (let e = 3; e < 15; e++) for (const m of edges) if (m * 10 ** e < 1e15) out.push(m * 10 ** e);
    return out;
  })();

  it('fmt() writes six characters at a rounding edge, wider than the old 5ch slot', () => {
    expect(fmt(9_999)).toBe('10.00K');
    expect(fmt(99_990)).toBe('100.0K');
    expect(fmt(9_999_000)).toBe('10.00M');
  });

  it('every rate under 1e15 fits RATE_WIDEST, and every suffix fmt() writes there has its sizer', () => {
    const suffixes = new Set<string>();
    for (const v of rates) {
      const text = fmt(v);
      if (!rateFits(text)) expect.fail(`${v} reads "${text}", wider than ${RATE_WIDEST.join(' / ')}`);
      const s = /[A-Za-z]+$/.exec(text)?.[0];
      if (s) suffixes.add(s);
    }
    expect([...suffixes].sort()).toEqual(['B', 'K', 'M', 'T']);
    for (const s of suffixes) expect(RATE_WIDEST).toContain(`88.88${s}`);
    // The check can fail: 1e15 reads "1.00Qa".
    expect(rateFits(fmt(1e15))).toBe(false);
  });

  it('draws both figures as Figures with RATE_WIDEST, "–" before the first rate', () => {
    page.kernel = makeGame({ seed: 1 });
    const slots = slotsOf(render(RateChip).body);
    expect(slots).toEqual([
      { sizers: [...RATE_WIDEST], text: '–', testid: 'rate-gold' },
      { sizers: [...RATE_WIDEST], text: '–', testid: 'rate-kills' },
    ]);
  });

  it('the figures are tabular, in the theme’s figure face; no width of their own', () => {
    const css = styleOf('src/ui/RateChip.svelte');
    expect(ruleOf(css, '.n')).toContain('font-variant-numeric: tabular-nums;');
    expect(ruleOf(css, '.n')).toContain('font-family: var(--font-mono);');
    expect(ruleOf(css, '.n')).not.toContain('min-width');
    expect(ruleOf(css, '.n')).not.toContain('display:');
  });
});

describe('the Stations row: the return’s button in a slot as wide as its widest label (UI port U9d)', () => {
  /** The return's button: its sizers and its label. */
  function stayOf(body: string): { sizers: string[]; label: string } | null {
    const html = body.replace(/<!--[\s\S]*?-->/g, '');
    const at = html.indexOf('<span class="stay-label');
    if (at < 0) return null;
    const cell = html.slice(at, html.indexOf('</button>', at));
    const sizers = [...cell.matchAll(/<span class="stay-sizer[^"]*" aria-hidden="true">([^<]*)<\/span>/g)].map((m) => m[1]);
    const label = /<span class="stay-name[^"]*" data-testid="stations-stay">([^<]*)<\/span>/.exec(cell)?.[1];
    return label === undefined ? null : { sizers, label };
  }

  it('the sizers are every label stayLabel() gives: "Stay here", and "Stop at" every place in content or an unknown one', () => {
    const labels = new Set<string>([stayLabel({ travel: null, discovered: [] } as unknown as WorldState)]);
    for (const id of Object.keys(SPOTS)) {
      labels.add(stayLabel({ travel: { to: id }, discovered: [id] } as unknown as WorldState));
      labels.add(stayLabel({ travel: { to: id }, discovered: [] } as unknown as WorldState));
    }
    expect(new Set(STAY_WIDEST)).toEqual(labels);
    expect(STAY_WIDEST).toEqual(expect.arrayContaining(['Stay here', 'Stop at Unknown place', 'Stop at The Woods Edge']));
  });

  it('with a return in flight: the same sizers standing and walking, the label one of them', () => {
    const k = gameAt(1, 'f4_treeline');
    setCounters(k, { 'flag:tutorial_done': 1 });
    discover(k, 'f4_woods_edge');
    patch(k, (s) => (s.knockout.pendingReturn = { target: { spot: 'f4_woods_edge', activity: 'hunt' }, phase: 'return', wins: 0, probes: 0 }));
    page.kernel = k;
    const standing = stayOf(render(StationsRow).body)!;
    expect(standing.label).toBe('Stay here');
    patchWorld(k, (w) => (w.travel = { from: 'f4_treeline', to: 'f4_woods_edge', ticksLeft: 5, total: 10 }));
    const walking = stayOf(render(StationsRow).body)!;
    expect(walking.label).toBe('Stop at The Woods Edge');
    for (const s of [standing, walking]) {
      expect(s.sizers).toEqual([...STAY_WIDEST]);
      expect(s.sizers).toContain(s.label);
    }
  });

  it('the label is one grid cell; the sizers are laid out and not drawn', () => {
    const css = styleOf('src/systems/stations/StationsRow.svelte');
    expect(ruleOf(css, '.stay-label')).toContain('display: inline-grid;');
    expect(css).toMatch(/\.stay-sizer,\s*\.stay-name \{[^}]*grid-area: 1 \/ 1;[^}]*text-align: center;[^}]*white-space: nowrap;/);
    expect(ruleOf(css, '.stay-sizer')).toContain('visibility: hidden;');
  });
});

describe('the battle stage: a foe’s picture takes the monster’s size, its name and bars the slot’s (UI port U9d)', () => {
  const css = styleOf('src/systems/combat/BattleStage.svelte');
  const sizes = MONSTER_LIST.map((m) => sizeOf(m.id));

  /** Each foe actor of a rendered stage: its style and its picture's parts. */
  const foesOf = (body: string) =>
    [...body.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<div class="actor enemy[^"]*" style="([^"]*)" data-testid="stage-foe-(\d)">([\s\S]*?)(?=<div class="actor |<div class="floater|<div class="idle|<div class="banner|$)/g)].map(
      (m) => ({ style: m[1], slot: Number(m[2]), inner: m[3] }),
    );

  it('the actor is scaled by its slot only; the picture by the size; the body keeps the room of the largest size in content', () => {
    expect(ruleOf(css, '.actor')).toContain('transform: translateX(-50%) scale(var(--s, 1));');
    expect(ruleOf(css, '.pic')).toContain('transform: scale(var(--size, 1));');
    expect(ruleOf(css, '.pic')).toContain('transform-origin: bottom center;');
    expect(ruleOf(css, '.pic')).toContain('height: 104px;');
    expect(ruleOf(css, '.body')).toContain('height: 104px;');
    const reserve = /height: calc\(104px \* ([\d.]+)\);/.exec(ruleOf(css, '.enemy .body'))?.[1];
    expect(Number(reserve)).toBe(Math.max(...sizes));
    expect(new Set(sizes)).toEqual(new Set([0.85, 1, 1.15, 1.3]));
    expect(css).toMatch(/\.ring:not\(\.on\),\s*\.aura:not\(\.on\) \{\s*display: none;/);
  });

  it('a formation of four sizes: each foe’s --s is its slot’s, --size its monster’s, and the picture holds the aura and the ring whether drawn or not', () => {
    const k = huntingGame(7, 'woods_edge');
    const members = ['goblin', 'hobgoblin', 'goblin_warchief', 'malgeri_brood_queen'];
    stage(k, members.map((monsterId) => ({ monsterId, level: 5 })));
    page.kernel = k;
    const foes = foesOf(render(BattleStage).body);
    expect(foes.map((f) => f.slot)).toEqual([0, 1, 2, 3]);
    for (const f of foes) {
      const id = combatOf(k).fight!.enemies[f.slot]!.defId;
      expect(f.style, id).toContain(`--s: ${WIDE_SLOTS[f.slot].s};`);
      expect(f.style, id).toContain(`--size: ${sizeOf(id)};`);
      expect(f.inner).toMatch(/<div class="body[^"]*"><div class="pic[^"]*"><div class="aura[^"]*"><\/div>/);
      expect(f.inner).toMatch(/<div class="ring[^"]*"><\/div> <div class="shadow|<div class="ring[^"]*"><\/div><div class="shadow/);
    }
    expect(new Set(foes.map((f) => /--size: ([\d.]+);/.exec(f.style)![1]))).toEqual(new Set(['0.85', '1', '1.15', '1.3']));
  });
});

describe('the Active Skills buffs: one to a row, each countdown in a slot as wide as BUFF_WIDEST (UI ports U9d, U9f)', () => {
  /** A countdown as the row reads it. */
  const count = (ticks: number) => `(${ticksToTime(ticks)})`;

  it('BUFF_WIDEST holds eight minute digits: every count to 99,999,999 minutes fits, an eleventh digit does not', () => {
    expect(BUFF_WIDEST).toEqual(['(88888888m 88s)']);
    for (let ticks = 0; ticks < 60_000; ticks++) {
      if (!shapeFits(count(ticks), BUFF_WIDEST[0])) expect.fail(`${count(ticks)} is wider than ${BUFF_WIDEST[0]}`);
    }
    for (let digits = 1; digits <= 8; digits++) {
      for (const seconds of [0, 9.4, 59.4, 59.6]) {
        const ticks = Math.round(((10 ** digits - 1) * 60 + seconds) * 10);
        expect(shapeFits(count(ticks), BUFF_WIDEST[0]), count(ticks)).toBe(true);
      }
    }
    // The check can fail: "(100000000m 10s)" needs an eleventh digit ("(100000000m 0s)" has the sizer's ten).
    expect(count(100_000_000 * 600 + 100)).toBe('(100000000m 10s)');
    expect(shapeFits(count(100_000_000 * 600 + 100), BUFF_WIDEST[0])).toBe(false);
  });

  it('the longest buff in content: a Ward of eight words, 18260173m 43s; a technique at the last rung with the Lasting fork, 163m 50s', () => {
    // Every word as one token, at each depth it can be said at.
    const tokens = ARCANE_WORD_LIST.flatMap((w) => [w.id, ...(w.stacked ? Array.from({ length: MAX_STACK - 1 }, (_, i) => `${w.id}:${i + 2}`) : [])]);
    const lasts = (words: string[]) => composeArcane(words)?.buff?.duration ?? 0;
    // The words that make a Ward, all of one length; the words that make it last longer beside the verb.
    const makers = tokens.filter((t) => lasts([t]) > 0);
    expect(makers).toEqual(['ward', 'ward:2', 'ward:3']);
    expect(new Set(makers.map((t) => lasts([t])))).toEqual(new Set([300]));
    const longer = tokens.filter((t) => Math.max(lasts(['ward', t]), lasts([t, 'ward'])) > 300);
    expect(longer.length).toBe(9);
    expect(new Set(longer.map((t) => splitWordId(t).id))).toEqual(new Set(['slowly', 'dimly', 'twice']));
    // Every sentence of those, up to the longest a mage can speak; each word at its deepest (a longer factor, the
    // same room in the sentence).
    const most = maxSentenceWords(1000);
    expect(most).toBe(8);
    const alphabet = ['ward', 'slowly:3', 'dimly:3', 'twice:3'];
    let longest = 0;
    const walk = (words: string[]) => {
      if (words.length) longest = Math.max(longest, lasts(words));
      if (words.length === most) return;
      for (const w of alphabet) {
        words.push(w);
        walk(words);
        words.pop();
      }
    };
    walk([]);
    expect(longest).toBe(10_956_104_231);
    expect(count(longest)).toBe('(18260173m 43s)');
    expect(shapeFits(count(longest), BUFF_WIDEST[0])).toBe(true);
    // Three words already pass 99 minutes.
    expect(count(lasts(['slowly:3', 'ward', 'slowly:3']))).toBe('(108m 0s)');
    // The techniques that buff, at the last rung (10^15 uses) with the Lasting fork, and the miracles.
    const buffing = TECHNIQUE_LIST.filter((t) => t.move.buff);
    expect(buffing.map((t) => t.id).sort()).toEqual(['deflecting_moon', 'sidestep']);
    const top = { executions: rungThreshold(MAX_MASTERY_TIER), form: 'canonical' as const, path: 'lasting' };
    expect(count(Math.max(...buffing.map((def) => moveOf(def, top).buff!.duration)))).toBe('(163m 50s)');
    expect(MASTERY_LADDER.length).toBe(4);
    const miracles = MIRACLE_LIST.flatMap((m) => (m.spec.buff ? [m.spec.buff.duration] : []));
    expect(miracles.length).toBeGreaterThan(0);
    for (const d of miracles) expect(shapeFits(count(d), BUFF_WIDEST[0])).toBe(true);
  });

  it('in a fight: a row per buff, each countdown a Figure with BUFF_WIDEST at its start, on every tick', () => {
    const k = huntingGame(7, 'woods_edge');
    for (let i = 0; i < 400 && !combatOf(k).fight; i++) k.tick();
    expect(combatOf(k).fight).not.toBeNull();
    patchFight(k, (c) => {
      c.fight!.buffs.push({ name: 'Aegis', mods: [], ticksLeft: 105 }, { name: 'Sidestep', mods: [], ticksLeft: 30 });
    });
    page.kernel = k;
    const texts = new Set<string>();
    for (let step = 0; step < 6 && combatOf(k).fight?.buffs.length; step++) {
      const body = render(ActiveSkills).body.replace(/<!--[\s\S]*?-->/g, '');
      const box = body.slice(body.indexOf('data-testid="fight-buffs"'), body.indexOf('</ul>', body.indexOf('data-testid="fight-buffs"')));
      const rows = [...box.matchAll(/<li class="buff[^"]*" data-name="([^"]*)">▲ ([^<]*) <span class="slot[^"]*\bstart\b[^"]*">/g)];
      expect(rows.length, box).toBe(combatOf(k).fight!.buffs.length);
      for (const b of rows) expect(b[2]).toBe(b[1]);
      for (const s of slotsOf(box)) {
        expect(s.sizers).toEqual([...BUFF_WIDEST]);
        expect(shapeFits(s.text, BUFF_WIDEST[0]), s.text).toBe(true);
        texts.add(s.text);
      }
      k.tick(20);
    }
    expect([...texts]).toEqual(expect.arrayContaining(['(11s)', '(9s)', '(3s)']));
  });

  it('the rows: drawn through the slot rule, an empty row drawn empty; two rows of one height, there with no buff, more scroll inside', () => {
    const css = styleOf('src/systems/combat/ActiveSkills.svelte');
    const source = readFileSync('src/systems/combat/ActiveSkills.svelte', 'utf8');
    expect(source).toContain('const buffRows = $derived.by(() => buffSlots.place(fight.buffs));');
    expect(source).toContain('{#each buffRows as row (row.key)}');
    expect(source).toContain(
      '<li class="buff" data-name={row.item.name}>▲ {row.item.name} <Figure text="({ticksToTime(row.item.ticksLeft)})" widest={BUFF_WIDEST} align="start" /></li>',
    );
    expect(source).toContain('<li class="gap" aria-hidden="true"></li>');
    const box = ruleOf(css, '.buffs');
    for (const decl of ['height: 2.8em;', 'line-height: 1.4em;', 'overflow-y: auto;', 'scrollbar-gutter: stable;', 'list-style: none;']) expect(box).toContain(decl);
    expect(css).toMatch(/\n {2}\.buff,\n {2}\.gap \{\s*height: 1\.4em;\s*\}/);
    expect(ruleOf(css, '.buff')).toContain('font-variant-numeric: tabular-nums;');
    expect(ruleOf(css, '.buff')).toContain('white-space: nowrap;');
    const figure = styleOf('src/ui/components/Figure.svelte');
    expect(figure).toMatch(/\.start > \.sizer,\s*\.start > \.figure \{\s*text-align: start;/);
  });
});

// ---- UI port U9e ----

/** A rendered body with Svelte's markers dropped. */
const bare = (body: string) => body.replace(/<!--[\s\S]*?-->/g, '');

/** A game standing at `spot` past floor 0 (the tutorial's screen trims the panel there), drawn by the page. */
function standingAt(spot: string, seed = 3): Kernel {
  const k = gameAt(seed, spot);
  setCounters(k, { 'flag:tutorial_done': 1 });
  page.kernel = k;
  return k;
}

/** Run the walk under way to its end. */
function arrive(k: Kernel): void {
  for (let i = 0; i < 10_000 && worldOf(k).travel; i++) k.tick();
  expect(worldOf(k).travel).toBeNull();
}

describe('the Location panel: the Activities box keeps two rows of buttons in every state (UI port U9e)', () => {
  const css = styleOf('src/systems/world/LocationPanel.svelte');

  /** The Activities box of a rendered panel: its tag, and the row it holds (null when the box holds anything else). */
  const boxOf = (body: string) => {
    const m = /<div class="acts-box[^"]*" data-testid="location-activities-box">\s*<div class="acts[^"]*" data-testid="location-activities">([\s\S]*?)<\/div>\s*<\/div>/.exec(bare(body));
    return m ? m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : null;
  };

  it('the box is two button rows tall whatever the row holds; a taller row scrolls inside it, the buttons where they were', () => {
    const box = ruleOf(css, '.acts-box');
    // A button: its padding, one line and its border, and at least --tap (UI port U8's rule, now the box's unit).
    expect(box).toContain('--act-h: max(var(--tap), calc(2 * var(--space-2) + 1.4em + 2px));');
    expect(box).toContain('box-sizing: content-box;');
    expect(box).toContain('height: calc(2 * var(--act-h) + var(--space-2));');
    // The room for a focus ring inside the box, the box widened by as much: the buttons keep their place.
    expect(box).toContain('margin: calc(-1 * var(--ring-reach));');
    expect(box).toContain('padding: var(--ring-reach);');
    expect(box).not.toContain('overflow');
    expect(ruleOf(css, '.acts-box.over')).toContain('overflow-y: auto;');
    // A focused button scrolled into view shows its whole ring: a pixel more than the ring's reach, as the scroll
    // stops at a whole pixel and a button in Iron Threshold is not a whole number of pixels tall (UI port U9g).
    expect(ruleOf(css, '.acts-box.over')).toContain('scroll-padding-block: calc(var(--ring-reach) + 1px);');
    // The row inside it wraps and fills it, its lines from the top: no height of its own.
    expect(ruleOf(css, '.acts')).toContain('flex-wrap: wrap;');
    expect(ruleOf(css, '.acts')).not.toContain('height');
    expect(ruleOf(css, '.acts-box > .acts')).toContain('min-height: 100%;');
    expect(ruleOf(css, '.acts-box > .acts')).toContain('align-content: flex-start;');
    // The button the unit reads.
    const button = ruleOf(styleOf('src/ui/components/Button.svelte'), 'button');
    expect(button).toContain('min-height: var(--tap);');
    expect(button).toContain('padding: var(--space-2) var(--space-4);');
    expect(button).toContain('border: 1px solid var(--edge);');
  });

  it('a dim line alone stands where it stands beside buttons: the row’s first line is a button tall (UI port U9g)', () => {
    // Before U9g "No activity here." sat at the row's top and "On arrival at" was centred on the line of the end's
    // buttons: a walk from a place with no activity to one with some moved it down by half a button (13 px in gothic).
    const strut = ruleOf(css, '.acts-box > .acts::before');
    expect(strut).toContain("content: '';");
    expect(strut).toContain('height: var(--act-h);');
    // No width: the gap after it is taken back, so the first item starts at the row's start.
    expect(strut).toContain('margin-inline-end: calc(-1 * var(--space-2));');
    expect(ruleOf(css, '.acts')).toContain('gap: var(--space-2);');
    expect(ruleOf(css, '.acts')).toContain('align-items: center;');
  });

  it('standing at eight activities or none, walking to a known place or an unknown one: the row is the box’s one child', () => {
    const k = standingAt('f17_base');
    discover(k, 'f17_path');
    const base = boxOf(render(LocationPanel).body);
    expect(base).toContain('Hunt the Base');
    expect(base).toContain('Shelter in the Lee');
    // Walking to the Base: "On arrival at" and its eight activities, in the same box.
    patchWorld(k, (w) => {
      w.spot = 'f17_path';
      w.travel = { from: 'f17_path', to: 'f17_base', ticksLeft: 50, total: 100 };
    });
    const toBase = boxOf(render(LocationPanel).body);
    expect(toBase).toMatch(/^On arrival at The Mountain Base: .*Hunt the Base.*Shelter in the Lee$/);
    // Walking to a place not discovered.
    patchWorld(k, (w) => (w.travel = { from: 'f17_path', to: 'f17_nest', ticksLeft: 50, total: 100 }));
    expect(boxOf(render(LocationPanel).body)).toBe('On the road to an unknown place.');
    // Standing where there is nothing to do.
    standingAt('granary_gate');
    expect(boxOf(render(LocationPanel).body)).toBe('No activity here.');
  });
});

describe('the Location panel: the Workbenches and the Ascent panel keep their room while walking (UI port U9e)', () => {
  /** The Workbenches heading's and list's opening tags and the list's benches; null when not laid out. */
  const benchesOf = (body: string) => {
    const html = bare(body);
    const head = /<h2[^>]*>(?=🛠️ Workbenches<\/h2>)/.exec(html);
    // The list holds buttons and spans only: its own end is the first </div>.
    const list = /(<div class="card benches[^>]*data-testid="location-benches"[^>]*>)([\s\S]*?)<\/div>/.exec(html);
    if (!head || !list) return null;
    return { head: head[0], list: list[1], buttons: [...list[2].matchAll(/data-testid="bench-([^"]+)"/g)].map((m) => m[1]) };
  };
  /** The Ascent panel's opening tag; null when not laid out. */
  const ascentOf = (body: string) => /<section class="ascent[^>]*data-testid="ascent-panel"[^>]*>/.exec(bare(body))?.[0] ?? null;

  it('the hidden look: laid out, not drawn', () => {
    expect(ruleOf(styleOf('src/systems/world/LocationPanel.svelte'), '.away')).toContain('visibility: hidden;');
    expect(ruleOf(styleOf('src/systems/atlas/AscentPanel.svelte'), '.ascent.away')).toContain('visibility: hidden;');
  });

  it('where the player last stood is recorded on every publish from the page’s start, the panel on screen or not; the panels keep no memory of their own (UI port U9f)', () => {
    // The record runs at the page's every publish (a server render runs no effect: the panels also note it when drawn).
    // It reads the page's views handed in: a system's .ts file does not import the UI (tests/structure.test.ts).
    const record = readFileSync('src/systems/atlas/standing.svelte.ts', 'utf8');
    expect(record).toMatch(
      /\nexport function recordStanding\(read: ViewOf\): void \{\n {2}\$effect\.root\(\(\) => \{\n {4}\$effect\.pre\(\(\) => \{\n {6}noteStanding\(read\);\n {4}\}\);\n {2}\}\);\n\}\n$/,
    );
    // Standing: the record is where the player stands (the walking branch: UI port U9g, below).
    expect(record).toMatch(
      /export function noteStanding\(read: ViewOf\): void \{\n {2}const w = read\(world\);\n {2}if \(!w\.travel\) \{\n {4}walking = false;\n {4}last = standingAt\(read, w\.spot\.id\);\n {4}return;\n {2}\}\n/,
    );
    // Started once, by the Location panel's module: the page loads it at its start (src/systems/panels.ts), the panel shown or not.
    const location = readFileSync('src/systems/world/LocationPanel.svelte', 'utf8');
    const moduleScript = /^<script module lang="ts">\n([\s\S]*?)<\/script>\n/.exec(location)?.[1];
    expect(moduleScript?.replace(/^ *\/\/.*\n/gm, '')).toBe(
      "  import { viewOf } from '../../ui/game.svelte';\n  import { recordStanding } from '../atlas/standing.svelte';\n\n  recordStanding(viewOf);\n",
    );
    expect(readFileSync('src/systems/atlas/AscentPanel.svelte', 'utf8')).not.toContain('<script module');
    for (const file of ['src/systems/world/LocationPanel.svelte', 'src/systems/atlas/AscentPanel.svelte']) {
      const source = readFileSync(file, 'utf8');
      expect(source, file).not.toContain('onMount');
      expect(source, file).toContain('noteStanding(viewOf);');
      expect(source, file).toContain('lastStanding()');
    }
  });

  it('a panel drawn first during a walk keeps the room of where the player last stood', () => {
    const k = standingAt('ascent_foot');
    // The record at the publish before the walk: the panel is not drawn.
    noteStanding(viewOf);
    expect(k.dispatch(travelTo({ to: 'granary_gate' })).ok).toBe(true);
    const walking = ascentOf(render(LocationPanel).body)!;
    expect(walking).toMatch(/class="ascent[^"]*\baway\b/);
    expect(walking).toMatch(/\binert(="")?/);
    arrive(k);
    standingAt('granary_kitchens');
    noteStanding(viewOf);
    expect(page.kernel!.dispatch(travelTo({ to: 'granary_gate' })).ok).toBe(true);
    const benches = benchesOf(render(LocationPanel).body)!;
    expect(benches.buttons).toEqual(['cooking']);
    for (const part of [benches.head, benches.list]) {
      expect(part).toMatch(/class="[^"]*\baway\b/);
      expect(part).toMatch(/\binert(="")?/);
    }
  });

  it('a page loaded during a walk keeps the room of the leg under way’s start; the later legs keep it (UI port U9g)', () => {
    // The record standing elsewhere, as a page that saw the player stand there holds it.
    standingAt('f17_base');
    noteStanding(viewOf);
    expect(lastStanding().spot).toBe('f17_base');
    // A page whose first look is a walk from the Granary Kitchens (loaded during it): the room is the leg's start's.
    const k = standingAt('granary_kitchens');
    expect(k.dispatch(travelTo({ to: 'granary_gate' })).ok).toBe(true);
    noteStanding(viewOf);
    expect(lastStanding().spot).toBe('granary_kitchens');
    const benches = benchesOf(render(LocationPanel).body)!;
    expect(benches.buttons).toEqual(['cooking']);
    for (const part of [benches.head, benches.list]) expect(part).toMatch(/class="[^"]*\baway\b/);
    // From the tower's foot, two legs to the Kitchens, the page's first look on the first: the foot's room on both.
    standingAt('granary_kitchens');
    noteStanding(viewOf);
    const j = standingAt('ascent_foot');
    discover(j, 'granary_gate');
    discover(j, 'granary_kitchens');
    expect(j.dispatch(travelTo({ to: 'granary_kitchens' })).ok).toBe(true);
    noteStanding(viewOf);
    expect(lastStanding().spot).toBe('ascent_foot');
    expect(ascentOf(render(LocationPanel).body)).toMatch(/class="ascent[^"]*\baway\b/);
    for (let i = 0; i < 10_000 && worldOf(j).spot === 'ascent_foot'; i++) j.tick();
    expect(worldOf(j).spot).toBe('granary_gate');
    expect(worldOf(j).travel).not.toBeNull();
    noteStanding(viewOf);
    expect(lastStanding().spot).toBe('ascent_foot');
    expect(ascentOf(render(LocationPanel).body)).toMatch(/class="ascent[^"]*\baway\b/);
    expect(benchesOf(render(LocationPanel).body)).toBeNull();
    // Standing again: the record is the place.
    arrive(j);
    noteStanding(viewOf);
    expect(lastStanding().spot).toBe('granary_kitchens');
    // The walking branch as written: a walk's first look takes the leg's start unless the record is already there.
    const record = readFileSync('src/systems/atlas/standing.svelte.ts', 'utf8');
    expect(record).toMatch(/ {2}if \(!walking && last\.spot !== w\.spot\.id\) last = standingAt\(read, w\.spot\.id\);\n {2}walking = true;\n\}\n/);
  });

  it('a change of place keeps the panel’s height; the room left at its end goes back once that cannot pull the frame’s scroll back (UI port U9f)', () => {
    // Measured in the browser (docs/UI.md, U9f): leaving Kystel's Anvil with the frame scrolled to its end.
    const source = readFileSync('src/systems/world/LocationPanel.svelte', 'utf8');
    expect(source).toContain('<section class="panel" aria-label="Location" bind:this={panelEl}>');
    expect(source).toContain("const actsPlace = $derived(`${view.spot.id}:${view.travel ? 'walk' : 'stand'}`);");
    // The change: of place, and (UI port U9g) of the festival attempt's phase or its end, and of the harbor side.
    expect(source).toContain("const holdKey = $derived(`${actsPlace}|${viewOf(festival).attempt?.phase ?? ''}|${viewOf(sea).side?.id ?? ''}`);");
    // Before the change reaches the page: the panel's height is its least height.
    expect(source).toMatch(/\$effect\.pre\(\(\) => \{\n {4}void holdKey;\n {4}untrack\(\(\) => \{\n {6}if \(panelEl\) panelEl\.style\.minHeight = `\$\{panelEl\.offsetHeight\}px`;/);
    // Given back where the frame's scroll stays without it: after each change, and at each scroll of the frame.
    expect(source).toContain('while (last && !last.getClientRects().length) last = last.previousElementSibling;');
    expect(source).toContain('const extra = last ? panel.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom : 0;');
    expect(source).toContain('if (top > Math.max(0, height - extra - shown) + 0.5) return;');
    expect(source).toMatch(/void holdKey;\n {4}untrack\(giveBack\);/);
    expect(source).toContain("frame.addEventListener('scroll', giveBack, { passive: true });");
  });

  it('after the clone row the Workbenches, then the Ascent panel (UI port U9i: the old order; U9f to U9h drew the Workbenches last), then the sections that come and go with the place: at the three ladder places with benches', () => {
    const source = readFileSync('src/systems/world/LocationPanel.svelte', 'utf8');
    const markup = source.slice(source.lastIndexOf('</script>'), source.indexOf('<style>'));
    // The Activities card, the clone row (one height everywhere), the benches or their room, the Ascent panel, the
    // sections that come and go with the place.
    expect(markup).toMatch(
      /\n {6}<\/div>\n {4}<\/div>\n {2}<\/div>\n\n {2}<!--[^]*?-->\n {2}<CloneActivities \/>\n\n {2}<!--[^]*?-->\n {2}\{#if keptBenches\.length \|\| keptLadder\}[^]*?\n {2}\{\/if\}\n\n {2}<!--[^]*?-->\n {2}<AscentPanel \/>\n\n {2}<SeaPanel \/>\n {2}<FestivalPanel \/>\n {2}<SkyPanel \/>\n<\/section>\n/,
    );
    for (const [spot, benches] of [
      ['f15_hall', ['cooking']],
      ['f15_workshop', ['alchemy', 'forging']],
      ['f17_hamlet_forge', ['forging']],
    ] as const) {
      standingAt(spot);
      const html = bare(render(LocationPanel).body);
      expect(benchesOf(html)?.buttons, spot).toEqual(benches);
      const ascent = html.indexOf('data-testid="ascent-panel"');
      expect(ascent, spot).toBeGreaterThan(0);
      expect(html.indexOf('🛠️ Workbenches</h2>'), spot).toBeLessThan(ascent);
      expect(html.indexOf('data-testid="location-benches"'), spot).toBeLessThan(ascent);
    }
  });

  it('the Workbenches: drawn standing; walking, the benches of the place left keep their room, not drawn and inert; gone on arrival where none stand', () => {
    const k = standingAt('granary_kitchens');
    const standing = benchesOf(render(LocationPanel).body)!;
    expect(standing.buttons).toEqual(['cooking']);
    expect(standing.head).not.toMatch(/away|inert/);
    expect(standing.list).not.toMatch(/away|inert/);
    expect(k.dispatch(travelTo({ to: 'granary_gate' })).ok).toBe(true);
    const walking = benchesOf(render(LocationPanel).body)!;
    expect(walking.buttons).toEqual(['cooking']);
    for (const part of [walking.head, walking.list]) {
      expect(part).toMatch(/class="[^"]*\baway\b/);
      expect(part).toMatch(/\binert(="")?/);
    }
    arrive(k);
    expect(benchesOf(render(LocationPanel).body)).toBeNull();
    // A walk from a place with no bench keeps no room.
    expect(k.dispatch(travelTo({ to: 'granary_kitchens' })).ok).toBe(true);
    expect(benchesOf(render(LocationPanel).body)).toBeNull();
  });

  it('the Ascent panel: drawn standing on the ladder; walking, its room kept, not drawn and inert; gone on arrival off the ladder', () => {
    const k = standingAt('ascent_foot');
    expect((k.view().systems.world as WorldView).tower).not.toBeNull();
    const standing = ascentOf(render(LocationPanel).body)!;
    expect(standing).not.toMatch(/away|inert/);
    expect(k.dispatch(travelTo({ to: 'granary_gate' })).ok).toBe(true);
    // The view has no tower while walking: the panel draws the one it kept.
    expect((k.view().systems.world as WorldView).tower).toBeNull();
    const walking = ascentOf(render(LocationPanel).body)!;
    expect(walking).toMatch(/class="ascent[^"]*\baway\b/);
    expect(walking).toMatch(/\binert(="")?/);
    arrive(k);
    expect(ascentOf(render(LocationPanel).body)).toBeNull();
  });
});

describe('the Stations row: a station’s time in a slot as wide as TIME_WIDEST (UI port U9e)', () => {
  /** Each station of a rendered row: its place, its time slot's sizers and the time. */
  const stationsOf = (body: string) =>
    [...bare(body).matchAll(/data-testid="station-([^"]+)">([\s\S]*?)<\/button>/g)].map((m) => {
      const slot = slotsOf(m[2]);
      expect(slot.length, m[1]).toBe(1);
      return { spot: m[1], ...slot[0] };
    });

  it('every time a route under ten minutes reads, with either mark or both, fits a sizer', () => {
    expect(TIME_WIDEST).toEqual([`8.8 s${TIME_MARKS}`, `8m 88s${TIME_MARKS}`]);
    for (let ticks = 0; ticks < 6000; ticks++) {
      for (const marks of ['', ' ⚔️', ' ⤵', TIME_MARKS]) {
        const text = legTime(ticks) + marks;
        if (!TIME_WIDEST.some((s) => shapeFits(text, s))) expect.fail(`${ticks} ticks read "${text}", wider than every sizer`);
      }
    }
    // The check can fail: "10m 10s" needs a fourth digit ("10m 0s" has the shape of "8m 88s").
    expect(legTime(6100)).toBe('10m 10s');
    expect(TIME_WIDEST.some((s) => shapeFits(legTime(6100), s))).toBe(false);
  });

  it('every route in content is under ten minutes: from every place, with every place discovered, at the base travel speed', () => {
    const k = makeGame({ seed: 1 });
    const all = Object.keys(SPOTS);
    let longest = 0;
    let routes = 0;
    for (const from of all) {
      patchWorld(k, (w) => {
        w.spot = from;
        w.discovered = [...all];
      });
      for (const at of Object.values((k.view().systems.world as WorldView).chart.spots)) {
        if (!at?.route) continue;
        routes++;
        longest = Math.max(longest, at.route.ticks);
      }
    }
    expect(routes).toBeGreaterThan(5000);
    // About a minute and a half in content today; the sizers hold ten.
    expect(longest).toBeGreaterThan(600);
    expect(longest).toBeLessThan(6000);
  });

  it('a station keeps its sizers wherever the player stands; its time, which changes, is always drawn in the slot', () => {
    const k = standingAt('granary_gate');
    discover(k, ...Object.keys(SPOTS).filter((id) => !/^f\d/.test(id)));
    patchWorld(k, (w) => {
      w.resumeActivity = { the_forges: 'job_bellows_threshold', granary_kitchens: 'job_pans', ascent_foot: 'rest_foot' };
    });
    const fromGate = stationsOf(render(StationsRow).body);
    expect(fromGate.map((s) => s.spot)).toEqual(['ascent_foot', 'granary_kitchens', 'the_forges']);
    patchWorld(k, (w) => (w.spot = 'ascent_foot'));
    const fromFoot = stationsOf(render(StationsRow).body);
    expect(fromFoot.map((s) => s.spot)).toEqual(['granary_kitchens', 'the_forges']);
    for (const s of [...fromGate, ...fromFoot]) {
      expect(s.sizers, s.spot).toEqual([...TIME_WIDEST]);
      expect(s.testid).toBe(`station-time-${s.spot}`);
      expect(s.text, s.spot).toMatch(/^\d/);
      expect(TIME_WIDEST.some((w) => shapeFits(s.text, w)), s.text).toBe(true);
    }
    // The same station, two places: two times, one slot.
    const kitchens = [fromGate, fromFoot].map((list) => list.find((s) => s.spot === 'granary_kitchens')!.text);
    expect(kitchens[0]).not.toBe(kitchens[1]);
  });

  it('the time is a Figure at the slot’s end, in tabular figures', () => {
    const css = styleOf('src/systems/stations/StationsRow.svelte');
    expect(ruleOf(css, '.time')).toContain('font-variant-numeric: tabular-nums;');
    const source = readFileSync('src/systems/stations/StationsRow.svelte', 'utf8');
    expect(source).toMatch(/<span class="time"\s*><Figure\s+text=\{[^}]*legTime\(at\.route\.ticks\)[^]*?widest=\{TIME_WIDEST\}\s+testid="station-time-\{st\.spot\}"\s*\/><\/span\s*>/);
  });
});

// ---- UI port U9f ----

describe('the Stations row: two lines, the stations in slots of one width (UI port U9f)', () => {
  /** The row's first line as text (the sizers left out), and the second line's slots. */
  const linesOf = (body: string) => {
    const html = bare(body);
    const head = /<div class="head[^"]*">([\s\S]*?)<\/div>/.exec(html)![1];
    const scroll = /<div class="scroll[^"]*"[^>]*>([\s\S]*?)<\/div>/.exec(html)![1];
    const text = head
      .replace(/<span class="stay-sizer[^"]*" aria-hidden="true">[^<]*<\/span>/g, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const slots = scroll
      .split(/(?=<span class="item)/)
      .filter((p) => p.startsWith('<span class="item'))
      .map((p) => ({
        spot: /^<span [^>]*data-testid="station-([^"]+)"/.exec(p)?.[1] ?? null,
        away: /^<span class="item[^"]*\baway\b/.test(p) && /^<span [^>]*\binert/.test(p),
        back: p.includes('>Back</span>'),
        marked: /<button [^>]*class="go[^"]*\bmark\b/.test(p),
      }));
    const note = /<span class="note[^"]*\bover\b[^"]*">([^<]*)<\/span>/.exec(html)?.[1] ?? null;
    return { head: text, slots, note };
  };

  /** Standing at the Granary Gate with three stations. */
  function threeStations(): Kernel {
    const k = standingAt('granary_gate');
    discover(k, ...Object.keys(SPOTS).filter((id) => !/^f\d/.test(id)), 'f4_woods_edge');
    patchWorld(k, (w) => {
      w.resumeActivity = { the_forges: 'job_bellows_threshold', granary_kitchens: 'job_pans', ascent_foot: 'rest_foot' };
    });
    return k;
  }

  it('the first line holds the caption, or the return in flight; the second the stations, the same with a return or none', () => {
    const k = threeStations();
    const plain = linesOf(render(StationsRow).body);
    expect(plain.head).toBe('Stations');
    expect(plain.slots.map((s) => s.spot)).toEqual(['ascent_foot', 'granary_kitchens', 'the_forges']);
    expect(plain.note).toBeNull();
    // The newest station is "Back": a tag inside its button, its border marked.
    expect(plain.slots.map((s) => [s.back, s.marked])).toEqual([
      [true, true],
      [false, false],
      [false, false],
    ]);
    // A return in flight to a place that is not a station: the first line holds it, the second keeps every station.
    patch(k, (s) => (s.knockout.pendingReturn = { target: { spot: 'f4_woods_edge', activity: 'hunt' }, phase: 'return', wins: 0, probes: 0 }));
    const returning = linesOf(render(StationsRow).body);
    expect(returning.head).toBe('Return Returning to The Woods Edge Stay here');
    expect(returning.slots.map((s) => s.spot)).toEqual(plain.slots.map((s) => s.spot));
    // The return owns "Back" (the old row): no station has it.
    expect(returning.slots.some((s) => s.back || s.marked)).toBe(false);
  });

  it('walking: the row draws no station and the note says why; the slots drawn last keep their room, not drawn and inert', () => {
    const k = threeStations();
    expect(k.dispatch(travelTo({ to: 'granary_kitchens' })).ok).toBe(true);
    // A server render is a panel drawn first during the walk: it has no slots drawn before (the browser's are kept).
    const walking = linesOf(render(StationsRow).body);
    expect(walking.head).toBe('Stations');
    expect(walking.slots).toEqual([]);
    expect(walking.note).toBe('Stations open on arrival.');
    const source = readFileSync('src/systems/stations/StationsRow.svelte', 'utf8');
    expect(source).toContain('if (!view.walking) lastSlots = memory.place(list);');
    expect(source).toContain('{@const away = view.walking}');
    expect(source).toContain('<span class="item" class:away inert={away} data-testid="station-{st.spot}">');
    expect(source).toContain('<span class="item" aria-hidden="true"></span>');
    const css = styleOf('src/systems/stations/StationsRow.svelte');
    expect(ruleOf(css, '.away')).toContain('visibility: hidden;');
    // The note lies over the slots' room, so it moves nothing.
    expect(ruleOf(css, '.body')).toContain('position: relative;');
    expect(ruleOf(css, '.note.over')).toContain('position: absolute;');
  });

  it('two lines of fixed height; each slot half the line, filled or empty, its label cut at the slot’s end', () => {
    const css = styleOf('src/systems/stations/StationsRow.svelte');
    expect(ruleOf(css, '.head')).toContain('height: 1.625rem;');
    const scroll = ruleOf(css, '.scroll');
    for (const decl of ['flex-wrap: nowrap;', 'align-items: flex-start;', 'overflow-x: auto;', 'overflow-y: hidden;']) expect(scroll).toContain(decl);
    // Under the buttons: a focus ring's reach, then a thin scrollbar (10 px in Edge on Windows), so a drawn scrollbar
    // cuts no ring; at the row's start the box reaches past the row by a ring's reach, with as much padding (UI port U9g).
    // Whole declarations, comments left out: `padding-inline` is not read inside `scroll-padding-inline`.
    const decls = scroll
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^[^{]*\{/, '')
      .split(';')
      .map((d) => `${d.trim()};`);
    for (const decl of [
      'height: calc(1.625rem + var(--ring-reach) + 10px);',
      'padding-top: var(--space-1);',
      'margin-inline-start: calc(-1 * var(--ring-reach));',
      'padding-inline: var(--ring-reach);',
      'scrollbar-width: thin;',
    ])
      expect(decls, decl).toContain(decl);
    expect(ruleOf(styleOf('src/systems/atlas/GoButton.svelte'), '.go')).toContain('height: 1.625rem;');
    expect(ruleOf(css, '.item')).toContain('flex: none;');
    expect(ruleOf(css, '.item')).toContain('width: calc((100% - var(--space-2)) / 2);');
    for (const decl of ['min-width: 0;', 'overflow: hidden;', 'text-overflow: ellipsis;', 'white-space: nowrap;']) expect(ruleOf(css, '.what')).toContain(decl);
    // The button fills its slot (GoButton's fill) and a refused press is printed after the slots, not beside the button.
    const go = styleOf('src/systems/atlas/GoButton.svelte');
    expect(ruleOf(go, '.go-link.fill')).toContain('width: 100%;');
    expect(ruleOf(go, '.go.fill')).toContain('min-width: 0;');
    const source = readFileSync('src/systems/stations/StationsRow.svelte', 'utf8');
    expect(source).toContain('mark={back} fill onrefuse={(reason) => (refused = reason)}');
    expect(source).toMatch(/\{\/each\}\n {8}\{#if refused\}<span class="note">Not done: \{refused\}\.<\/span>\{\/if\}/);
    expect(readFileSync('src/systems/atlas/GoButton.svelte', 'utf8')).toContain('if (onrefuse) onrefuse(reason);');
  });
});

describe('the conditions: a row, a chip, a foe’s icon keeps its place while it lasts (UI port U9f)', () => {
  /** Poison and bleeding on the player, standing past floor 0. */
  function twoConditions(): Kernel {
    const k = standingAt('granary_gate');
    for (const id of ['poison', 'bleeding']) expect(ask(k, applyStatus, { entity: PLAYER, app: { id, intensity: 2 }, source: 'test' }), id).not.toBeNull();
    return k;
  }

  it('the Character panel’s list: a row of one height per slot, filled or empty, in a box that keeps its gutter; the facts cut at two lines', () => {
    twoConditions();
    const html = bare(render(CharacterPanel).body);
    const at = html.indexOf('<ul class="card box');
    const box = html.slice(at, html.indexOf('</ul>', at));
    expect([...box.matchAll(/<li class="cond[^"]*" data-testid="status-([^"]+)">/g)].map((m) => m[1]).sort()).toEqual(['bleeding', 'poison']);
    expect(box.match(/<p class="facts[^"]*">/g)?.length).toBe(2);
    const source = readFileSync('src/systems/statuses/StatusList.svelte', 'utf8');
    expect(source).toContain('const rows = $derived.by(() => memory.place(view.player));');
    expect(source).toContain('{#each rows as row (row.key)}');
    expect(source).toContain('<li class="cond" aria-hidden="true"></li>');
    const css = styleOf('src/systems/statuses/StatusList.svelte');
    expect(ruleOf(css, '.cond')).toContain('height: calc(1.5em + 4.4 * var(--text-sm) + var(--space-1));');
    expect(ruleOf(css, '.cond')).toContain('overflow: hidden;');
    expect(ruleOf(css, '.row')).toContain('height: 1.5em;');
    expect(ruleOf(css, '.box')).toContain('scrollbar-gutter: stable;');
    for (const decl of ['height: 2.9em;', 'line-height: 1.45em;', '-webkit-line-clamp: 2;']) expect(ruleOf(css, '.facts')).toContain(decl);
  });

  it('the rail: chips of one width, two to a line, in a box one line high that scrolls; the stack count in a slot', () => {
    const source = readFileSync('src/ui/Vitals.svelte', 'utf8');
    expect(source).toContain('const conditionSlots = $derived.by(() => conditionMemory.place(conditions));');
    expect(source).toContain('{#each conditionSlots as slot (slot.key)}');
    expect(source).toContain('<span class="gap" aria-hidden="true"></span>');
    expect(source).toContain("const STACKS_WIDEST = ['×888'];");
    expect(source).toMatch(/<span class="stacks"\s*><Figure text=\{held\.stacks > 1 \? `×\$\{held\.stacks\}` : ''\} widest=\{STACKS_WIDEST\} \/><\/span\s*>/);
    const css = styleOf('src/ui/Vitals.svelte');
    const box = ruleOf(css, '.conditions');
    for (const decl of [
      'grid-template-columns: repeat(2, minmax(0, 1fr));',
      'grid-auto-rows: 1.25rem;',
      'height: calc(1.25rem + 2 * var(--ring-reach));',
      'padding: var(--ring-reach);',
      'overflow-y: auto;',
      'scrollbar-gutter: stable;',
    ])
      expect(box).toContain(decl);
    expect(ruleOf(css, '.condition')).toContain('grid-template-columns: auto minmax(0, 1fr) auto;');
    expect(ruleOf(css, '.cname')).toContain('text-overflow: ellipsis;');
  });

  it('a foe’s icons: from the plate’s start, a gap as wide as an icon', () => {
    const source = readFileSync('src/systems/combat/BattleStage.svelte', 'utf8');
    expect(source).toContain('out[entity] = memory.place(list);');
    expect(source).toContain('{#each foeSlots[m.entity] ?? [] as slot (slot.key)}');
    expect(source).toContain('<span class="gap" aria-hidden="true"></span>');
    const css = styleOf('src/systems/combat/BattleStage.svelte');
    expect(ruleOf(css, '.chips')).toContain('justify-content: flex-start;');
    expect(ruleOf(css, '.chips .gap')).toContain('width: 16px;');
    // An icon is 16 px square with its art or its emoji.
    expect(readFileSync('src/ui/icons/ArtIcon.svelte', 'utf8')).toContain('style:width="{size}px"');
  });
});

// ---- UI port U9g ----

describe('the Location panel’s sections between the Activities card and the Workbenches (UI port U9g)', () => {
  it('the Shadow clones’ row: one button row tall at every place, more scroll inside; kept while walking', () => {
    const source = readFileSync('src/systems/facet/CloneActivities.svelte', 'utf8');
    expect(source).toContain('const away = $derived(!!viewOf(world).travel);');
    expect(source).toContain('<h2 class:away inert={away}>Shadow clones</h2>');
    expect(source).toContain('<div class="card" class:away inert={away} data-testid="clone-activities">');
    expect(source).toMatch(/<div class="acts-box" data-testid="clone-activities-box">\n {6}<div class="acts">/);
    const css = styleOf('src/systems/facet/CloneActivities.svelte');
    const box = ruleOf(css, '.acts-box');
    for (const decl of [
      '--act-h: max(var(--tap), calc(2 * var(--space-2) + 1.4em + 2px));',
      'box-sizing: content-box;',
      'height: var(--act-h);',
      'margin: calc(-1 * var(--ring-reach));',
      'padding: var(--ring-reach);',
      'overflow-y: auto;',
      'scrollbar-gutter: stable;',
      'scroll-padding-block: var(--ring-reach);',
    ])
      expect(box).toContain(decl);
    expect(ruleOf(css, '.acts')).toContain('min-height: 100%;');
    expect(ruleOf(css, '.away')).toContain('visibility: hidden;');
    expect(ruleOf(css, '.status')).toContain('height: 1.5rem;');
  });

  it.skipIf(!CORE)('the clone row: drawn standing above the Ascent panel, its buttons in the box; walking, kept, not drawn and inert', () => {
    const k = standingAt('f17_base');
    expect(k.dispatch(switchFacet({ on: true })).ok).toBe(true);
    expect(k.dispatch(grantFacet({ id: 'shadow_clone' })).ok).toBe(true);
    const row = /<h2([^>]*)>Shadow clones<\/h2>\s*<div class="card([^"]*)"( inert(?:="")?)? data-testid="clone-activities">\s*<div class="acts-box[^"]*" data-testid="clone-activities-box">/;
    let html = bare(render(LocationPanel).body);
    let m = row.exec(html);
    expect(m).not.toBeNull();
    expect(m![1]).not.toMatch(/away|inert/);
    expect(m![2]).not.toMatch(/\baway\b/);
    expect(html.indexOf('data-testid="clone-activities"')).toBeLessThan(html.indexOf('data-testid="ascent-panel"'));
    expect(html.match(/👥 Clone: /g)?.length).toBeGreaterThan(1);
    discover(k, 'f17_path');
    expect(k.dispatch(travelTo({ to: 'f17_path' })).ok).toBe(true);
    html = bare(render(LocationPanel).body);
    m = row.exec(html);
    expect(m).not.toBeNull();
    expect(m![1]).toMatch(/\baway\b/);
    expect(m![1]).toMatch(/\binert\b/);
    expect(m![2]).toMatch(/\baway\b/);
    expect(m![3]).toBeTruthy();
  });

  it('the Sea readout: the harbor’s card one height for a side, its side’s words one cell for every side and none; a berth’s sign row and a water’s convoy card after it; walking, all kept', () => {
    const k = standingAt('f11_roadstead');
    setCounters(k, { [acceptedKey('f11_join_merchants')]: 1 });
    const water = k.view().systems.sea as SeaView;
    expect(water.convoy).not.toBeNull();
    expect(water.actions.map((a) => a.id)).toEqual(['sail']);
    const port: SeaView = { ...water, convoy: null, actions: [] };
    const berth: SeaView = { ...water, side: null, deal: null, convoy: null, actions: [{ ...water.actions[0], id: 'sign', label: 'Sign with The Merchants' }] };
    const html = (view: SeaView, away = false) => bare(render(SeaReadout, { props: { view, onAction: () => {}, away } }).body);
    // The harbor's card holds one div, the cell of the side's words: its end is the second </div>.
    const harborOf = (h: string) => /<div class="card[^"]*" data-testid="sea-harbor">[\s\S]*?<\/div>[\s\S]*?<\/div>/.exec(h)?.[0] ?? '';
    const after = (h: string) => h.slice(h.indexOf(harborOf(h)) + harborOf(h).length);
    // At the water and at a port, one side: the same card; the convoy and the sail control after it, in a card.
    expect(harborOf(html(water))).toContain('The harbor');
    expect(harborOf(html(water))).toBe(harborOf(html(port)));
    expect(harborOf(html(water))).not.toMatch(/sea-convoy|data-action/);
    expect(after(html(water))).toMatch(/^\s*<div class="card convoy[^"]*" data-testid="sea-convoy-card"><h4[^>]*>Convoy<\/h4>[\s\S]*data-testid="sea-convoy"[\s\S]*data-action="sail"[\s\S]*<\/div>\s*<\/div>\s*<\/div>\s*$/);
    expect(after(html(port))).toMatch(/^\s*<\/div>\s*$/);
    // At a berth with no side: the sign row after the card, outside it.
    expect(harborOf(html(berth))).not.toContain('data-action');
    expect(after(html(berth))).toMatch(/^\s*<div class="acts[^"]*" data-testid="sea-actions">[\s\S]*data-action="sign"/);
    expect(after(html(berth))).not.toContain('sea-convoy-card');
    // The side's words in one cell: the drawn words first, then the words for none and every side's, laid out, not
    // drawn, hidden from assistive technology. The cell is as tall as the longest, with a side and with none, so a
    // berth's sign press moves no line under it (UI port U9g; the old drew the side's words alone).
    const NO_SIDE = 'Accept a join quest at one of the four berths on floor 11 to pick a side. One side a run: the other berths withdraw their offers.';
    const wordsOf = (h: string) => {
      const cell = /<div class="descs[^"]*">([\s\S]*?)<\/div>/.exec(harborOf(h))?.[1] ?? '';
      return [...cell.matchAll(/<p class="([^"]*)"( aria-hidden="true")?>([^<]*)<\/p>/g)].map((m) => ({ off: /\boff\b/.test(m[1]), hidden: !!m[2], text: m[3] }));
    };
    const sizers = [NO_SIDE, ...SEA_SIDE_LIST.map((s) => s.desc)].map((text) => ({ off: true, hidden: true, text }));
    expect(SEA_SIDE_LIST.length).toBe(4);
    expect(water.side?.desc).toBe(SEA_SIDE_LIST.find((s) => s.id === 'merchants')?.desc);
    expect(wordsOf(html(water))).toEqual([{ off: false, hidden: false, text: water.side!.desc }, ...sizers]);
    expect(wordsOf(html(port))).toEqual(wordsOf(html(water)));
    expect(wordsOf(html(berth))).toEqual([{ off: false, hidden: false, text: NO_SIDE }, ...sizers]);
    const seaCss = styleOf('src/systems/sea/SeaReadout.svelte');
    expect(ruleOf(seaCss, '.descs')).toContain('display: grid;');
    expect(ruleOf(seaCss, '.descs > .desc')).toContain('grid-area: 1 / 1;');
    expect(ruleOf(seaCss, '.off')).toContain('visibility: hidden;');
    // Walking: the whole readout kept, not drawn, inert; the panel passes the walk.
    expect(html(water, true)).toMatch(/<div class="sea[^"]*\baway\b[^"]*" inert(="")? data-testid="sea-readout">/);
    expect(html(water)).not.toMatch(/<div class="sea[^"]*\baway\b/);
    expect(ruleOf(styleOf('src/systems/sea/SeaReadout.svelte'), '.away')).toContain('visibility: hidden;');
    expect(readFileSync('src/systems/sea/SeaPanel.svelte', 'utf8')).toContain('const away = $derived(!!viewOf(world).travel);');
  });

  it('the Festival readout: the attempt’s card one height in every phase, every phase’s lines in one cell; the field’s card after it', () => {
    const attempt = (phase: string) =>
      ({ phase, standing: 9, wavesLeft: 4, day: 1, days: 10, hour: 0, secondsLeft: 3600, survivors: 99, heldPieces: 3 }) as unknown as FestivalAttemptView;
    const html = (phase: string, extra: Record<string, unknown> = {}) => bare(render(FestivalReadout, { props: { attempt: attempt(phase), ...extra } }).body);
    for (const phase of ['dark', 'prep', 'royale']) {
      const h = html(phase);
      expect(h).toContain(`data-phase="${phase}"`);
      const cell = h.slice(h.indexOf('<div class="phases'));
      const parts = [...cell.matchAll(/<div class="phase( [^"]*)?"( inert(?:="")?)?>/g)];
      expect(parts.length, phase).toBe(3);
      // The phase's own lines drawn, the others laid out, not drawn and inert: the cell is as tall as the tallest.
      expect(parts.map((m) => !/\boff\b/.test(m[1] ?? '')), phase).toEqual(['dark', 'prep', 'royale'].map((p) => p === phase));
      for (const m of parts) expect(!!m[2], phase).toBe(/\boff\b/.test(m[1] ?? ''));
      for (const text of ['Still standing: 9', 'Festival day: 1 of 10, 00:00', 'Field: on the way up; 99 survivors wait there.']) expect(h, phase).toContain(text);
    }
    // Only the drawn phase's lines carry their test ids.
    expect(html('dark')).toContain('data-testid="festival-standing"');
    expect(html('dark')).not.toContain('data-testid="festival-day"');
    // No field card in the dark room or on the climb; in the preparation, the enter row in it, after the attempt's card.
    for (const phase of ['dark', 'royale']) expect(html(phase)).not.toMatch(/festival-prep|festival-field/);
    expect(html('prep', { enter: { blocked: null } })).toMatch(
      /<div class="card[^"]*" data-testid="festival-attempt">[\s\S]*<\/div>\s*<\/div>\s*<\/div>\s*<div class="card[^"]*" data-testid="festival-prep">\s*<div class="row[^"]*">[\s\S]*data-action="enter-royale"/,
    );
    const css = styleOf('src/systems/festival/FestivalReadout.svelte');
    expect(ruleOf(css, '.phases')).toContain('display: grid;');
    expect(ruleOf(css, '.phase')).toContain('grid-area: 1 / 1;');
    expect(ruleOf(css, '.off')).toContain('visibility: hidden;');
    // The enter row is one line: the note cut at the row's end.
    for (const decl of ['flex: 1 1 0;', 'min-width: 0;', 'overflow: hidden;', 'text-overflow: ellipsis;', 'white-space: nowrap;']) expect(ruleOf(css, '.note')).toContain(decl);
    expect(ruleOf(css, '.row')).not.toContain('wrap');
    // The preview's sections: one line each, cut at the list's end, the whole line in its title; a find changes words only.
    const section = (id: string, scouted: boolean, caches = 0, dens = 0) => ({ id, icon: '🌲', name: `The ${id}`, scouted, caches, dens });
    const preview = {
      seed: 7,
      size: 64,
      features: [],
      sections: [section('cliff', false), section('cave', true), section('glade', true, 2, 1), section('river', true, 1)],
      scouted: 3,
    };
    const lines = [...html('prep', { enter: { blocked: null }, preview }).matchAll(/<li[^>]*>\s*<span class="cut[^"]*" title="([^"]*)">([\s\S]*?)<\/span>\s*<\/li>/g)];
    expect(lines.map((m) => m[1])).toEqual([
      '🌲 The cliff: not scouted',
      '🌲 The cave: scouted, nothing on it',
      '🌲 The glade: scouted, 2 caches and 1 den',
      '🌲 The river: scouted, 1 cache',
    ]);
    for (const m of lines) expect(m[2].replace(/<\/?strong[^>]*>/g, '')).toBe(m[1]);
    for (const decl of ['display: block;', 'overflow: hidden;', 'text-overflow: ellipsis;', 'white-space: nowrap;']) expect(ruleOf(css, '.cut')).toContain(decl);
    expect(ruleOf(css, '.sections')).toContain('min-width: 0;');
    // The royale's field in the field's card: nothing after it in the readout.
    const source = readFileSync('src/systems/festival/FestivalReadout.svelte', 'utf8');
    expect(source).toContain('{#if prep && (enter || (preview && previewMap))}');
    expect(source).toMatch(/\{:else if onField && royale && plan\}\n {6}<div class="card" data-testid="festival-field">\n {8}<RoyaleFieldReadout [^\n]*\/>\n {6}<\/div>\n {4}\{\/if\}\n {2}<\/div>\n\{\/if\}\n/);
  });

  it('the Ascent panel: each card and band keeps its least height while the panel is open, a change of floor included; the panel’s box while a section after it is laid out; no band folds in the panel (UI port U9i)', () => {
    const source = readFileSync('src/systems/atlas/AscentPanel.svelte', 'utf8');
    expect(source).toContain('for (let n = el.nextElementSibling; n; n = n.nextElementSibling) if (n.getClientRects().length) return true;');
    // Every height read, then every least height written: one layout.
    expect(source).toMatch(
      /function holdAt\(els: HTMLElement\[\]\) \{\n {4}const heights = els\.map\(\(el\) => el\.getBoundingClientRect\(\)\.height\);\n {4}els\.forEach\(\(el, i\) => \{\n {6}const least = `\$\{heights\[i\]\}px`;\n {6}if \(el\.style\.minHeight !== least\) el\.style\.minHeight = least;\n {4}\}\);\n {2}\}/,
    );
    // Before a change of the ladder: the cards and bands held at every change, a change of floor included (before,
    // their room went back at a ride's arrival and the bands under a card moved up by it: 36 px after the royale's
    // climb in gothic); the box while a section follows.
    expect(source).toMatch(
      /\$effect\.pre\(\(\) => \{\n {4}void kept;\n {4}untrack\(\(\) => \{\n {6}if \(!box\) return;\n {6}holdAt\(\[\.\.\.box\.querySelectorAll<HTMLElement>\('\.rung, \.band'\)\]\);\n {6}if \(laidOutAfter\(box\)\) holdAt\(\[box\]\);\n {4}\}\);\n {2}\}\);/,
    );
    expect(source).toMatch(
      /\$effect\(\(\) => \{\n {4}void kept;\n {4}untrack\(\(\) => \{\n {6}if \(box\?\.style\.minHeight && !laidOutAfter\(box\)\) box\.style\.minHeight = '';\n {4}\}\);\n {2}\}\);/,
    );
    // Nothing else gives room back: the box with no section after it. The player's fold of a band gave the box and the
    // bands their heights at once until UI port U9i; the band lines take its place (a band is shown in the slot or
    // stands on its line), so no band folds in the panel and no fold gives room back.
    expect(source.match(/\.style\.minHeight = ''/g)).toHaveLength(1);
    expect(source).not.toContain('<details');
    expect(source).not.toContain('bind:open');
    expect(source).not.toContain('setBandOpen');
    expect(source).toContain('data-testid="ascent-panel" bind:this={box}>');
    expect(source).toContain('<div class="band" class:off={!shown}');
    expect(source).toContain('<div class="rung" class:current={stop.current}');
    // A least height holds the whole card: border box.
    expect(ruleOf(styleOf('src/systems/atlas/AscentPanel.svelte'), '.rung')).toContain('box-sizing: border-box;');
  });

  it('the Ascent panel: the forfeit note’s room stays in the tower it was drawn in after the attempt ends, not drawn, while the panel is open', () => {
    const source = readFileSync('src/systems/atlas/AscentPanel.svelte', 'utf8');
    expect(source).toContain('let noteTower = $state<string | null>(null);');
    expect(source).toMatch(/\$effect\(\(\) => \{\n {4}if \(kept\?\.inFestival\) noteTower = kept\.tower\.id;\n {2}\}\);/);
    expect(source).toContain('const noteRoom = $derived(!!kept && noteTower === kept.tower.id);');
    expect(source).toMatch(/\{#if section\.inFestival \|\| noteRoom\}\n {6}<p class="forfeit-note" class:off=\{!section\.inFestival\}>/);
    expect(ruleOf(styleOf('src/systems/atlas/AscentPanel.svelte'), '.off')).toContain('visibility: hidden;');
  });

  it('the map card’s title in a slot of one width: the region tabs stand at one x at every place', () => {
    const css = styleOf('src/systems/atlas/MapCard.svelte');
    const slot = ruleOf(css, '.title-slot');
    for (const decl of ['flex: none;', 'width: 22rem;', 'max-width: 50%;', 'min-width: 0;']) expect(slot).toContain(decl);
    expect(ruleOf(css, '.toggle')).toContain('max-width: 100%;');
    expect(ruleOf(css, '.toggle')).toContain('text-overflow: ellipsis;');
    standingAt('f17_base');
    const html = bare(render(MapCard).body);
    expect(html).toMatch(/<div class="topline[^"]*">\s*<span class="title-slot[^"]*">\s*<button type="button" class="toggle[^"]*"[^>]*>[^<]*<\/button>\s*<\/span>\s*<div class="regions/);
  });
});

// ---- UI port U9h ----

/** The Ascent panel's cards as rendered: the name, the drawn terms, every term list laid out and not drawn. */
function cardsOf(body: string): { name: string; drawn: string[]; hidden: string[][] }[] {
  return bare(body)
    .split('<div class="rung')
    .slice(1)
    .map((chunk) => {
      const sets = [...chunk.matchAll(/<div class="set( off)?[^"]*"[^>]*>((?:\s*<div class="term[^"]*">[^<]*<\/div>)*)\s*<\/div>/g)].map((m) => ({
        off: !!m[1],
        terms: [...m[2].matchAll(/<div class="term[^"]*">([^<]*)<\/div>/g)].map((t) => t[1]),
      }));
      return { name: /<b[^>]*>([^<]*)<\/b>/.exec(chunk)?.[1] ?? '', drawn: sets.find((s) => !s.off)?.terms ?? [], hidden: sets.filter((s) => s.off).map((s) => s.terms) };
    });
}

/** Every floor of the ladder under `top` cleared: the counters each floor's clear reads. */
function clearBelow(k: Kernel, top: number): void {
  const values: Record<string, number> = {};
  for (const f of Object.values(FLOORS)) {
    if (f.bandId === undefined || f.index >= top) continue;
    for (const c of f.clear ?? []) if (c.type === 'stat') values[c.key] = c.value;
  }
  setCounters(k, values);
}

/** A festival text by its id, from the festival's content. */
const festivalText = (id: string) => (festival.content!.festival_text.data as { id: string; text: string }[]).find((r) => r.id === id)!.text;

const cardNamed = (body: string, name: string) => {
  const card = cardsOf(body).find((c) => c.name === name);
  expect(card, name).toBeDefined();
  return card!;
};

describe('the Ascent panel: a card keeps the room of every term list it can show later this run (UI port U9h)', () => {
  it('the cell: the card’s terms, then every other list laid out and not drawn; the name and the sub line one line each; tabular figures', () => {
    const source = readFileSync('src/systems/atlas/AscentPanel.svelte', 'utf8');
    expect(source).toMatch(
      /\n {4}<div class="terms">\n {6}<div class="set">\{@render terms\(stop\.terms\)\}<\/div>\n {6}\{#each termSets\.get\(stop\.key\) \?\? \[\] as set, j \(j\)\}\n {8}<div class="set off" aria-hidden="true">\{@render terms\(set\)\}<\/div>\n {6}\{\/each\}\n {4}<\/div>\n/,
    );
    const css = styleOf('src/systems/atlas/AscentPanel.svelte');
    expect(ruleOf(css, '.terms')).toContain('display: grid;');
    expect(ruleOf(css, '.terms > .set')).toContain('grid-area: 1 / 1;');
    expect(ruleOf(css, '.off')).toContain('visibility: hidden;');
    expect(ruleOf(css, '.term')).toContain('font-variant-numeric: tabular-nums;');
    for (const sel of ['.sub', '.rung-name b']) {
      for (const decl of ['overflow: hidden;', 'text-overflow: ellipsis;', 'white-space: nowrap;']) expect(ruleOf(css, sel), sel).toContain(decl);
    }
    // The sub line with no words keeps its line: a floor reached, or the player standing on it, adds none.
    expect(ruleOf(css, '.sub::before')).toContain("content: '\\200b';");
  });

  it('a floor not cleared keeps its gate’s terms and its clear terms at their widest, the sealed line while it is sealed; a cleared floor keeps none', () => {
    const k = standingAt('ascent_foot');
    clearBelow(k, 2);
    const body = render(AscentPanel).body;
    // Floor 1 cleared: nothing to come.
    expect(cardNamed(body, 'The Flooded Offices')).toMatchObject({ drawn: [], hidden: [] });
    // Floor 2 gated (150 gold earned): its gate's count at its need, then its clear terms; no check mark on a list of one.
    const f2 = cardNamed(body, 'The Long Hall');
    expect(f2.drawn).toEqual([expect.stringMatching(/^🔒 .* \(0 of 150\)$/)]);
    expect(f2.hidden).toEqual([[expect.stringMatching(/^🔒 .* \(150 of 150\)$/)], [expect.stringMatching(/^🎯 .* \(3 of 3\)$/)]]);
    // Floor 3 sealed, not reached: the sealed line, the gate, the clear.
    const f3 = cardNamed(body, 'Floor 3');
    expect(f3.drawn).toEqual(['The way up is not cleared.']);
    expect(f3.hidden).toEqual([['The way up is not cleared.'], [expect.stringMatching(/^🔒 .* \(600 of 600\)$/)], [expect.stringMatching(/^🎯 /)]]);
  });

  it('a floor with two clear terms keeps both at their widest, each checked: one can be met while the other is not', () => {
    const k = standingAt('ascent_foot');
    clearBelow(k, 11);
    const f11 = cardNamed(render(AscentPanel).body, 'The Stronghold Road');
    expect(f11.drawn).toHaveLength(2);
    expect(f11.hidden).toEqual([[expect.stringMatching(/^🎯 .* \(8 of 8\) ✓$/), expect.stringMatching(/^🎯 .* ✓$/)]]);
  });

  it('a band hub keeps its gate’s terms while it is gated', () => {
    const k = standingAt('ascent_foot');
    clearBelow(k, 7);
    const hub = cardsOf(render(AscentPanel).body).find((c) => c.name.endsWith(SPOTS.castle_court.name))!;
    expect(hub.drawn).toEqual([expect.stringMatching(/^🔒 /)]);
    expect(hub.hidden).toEqual([hub.drawn]);
  });

  it('floors 15 and 16 keep the lockout’s line at its longest wait; floor 16 every refusal of the festival', () => {
    const k = standingAt('ascent_foot');
    clearBelow(k, 15);
    const body = render(AscentPanel).body;
    const shut = '🔒 Shut after a lost festival attempt: 1h 12m of play, or the next prestige.';
    const f15 = cardNamed(body, 'The Dark Room');
    expect(f15.hidden[0]).toEqual([shut]);
    const f16 = cardNamed(body, 'Floor 16');
    expect(f16.drawn).toEqual(['The way up is not cleared.']);
    expect(f16.hidden.slice(0, 3)).toEqual([[shut], [`🚪 ${festivalText('door_shut')}`], [`🚪 ${festivalText('royale_closed')}`]]);
    expect(f16.hidden.slice(3)).toEqual([['The way up is not cleared.'], [], [expect.stringMatching(/^🎯 /)]]);
  });

  it('every refusal the festival gives a ride, in every phase and at every place of floors 15 and 16, is floor 16’s, and its card keeps it', () => {
    const k = standingAt(FLOORS.ascent_f14.landing!);
    clearBelow(k, 15);
    expect(k.dispatch(climbCommand({ floor: DARK_FLOOR })).ok).toBe(true);
    arrive(k);
    const run = (k.snapshot().slices.festival as { run: { phase: string } | null }).run;
    expect(run?.phase).toBe('dark');
    const places = [...Object.keys(SPOTS).filter((id) => /^ascent_f1[56]_area$/.test(SPOTS[id].areaId)), 'ascent_foot', FLOORS.ascent_f14.landing!, FLOORS.ascent_f17.landing!];
    expect(places.length).toBeGreaterThan(8);
    const refused = new Map<string, Set<string>>();
    for (const phase of [null, 'dark', 'prep', 'royale']) {
      for (const spot of places) {
        patch(k, (s) => {
          s.world.spot = spot;
          s.festival.run = phase ? { ...run, phase } : null;
        });
        for (const [floor, v] of Object.entries(viewOf(world).rideVerdicts)) if (v.kind === 'refuse') (refused.get(floor) ?? refused.set(floor, new Set()).get(floor)!).add(v.msg);
      }
    }
    expect([...refused.keys()]).toEqual([ROYALE_FLOOR]);
    expect([...refused.get(ROYALE_FLOOR)!].sort()).toEqual([festivalText('door_shut'), festivalText('royale_closed')].sort());
    // Floor 16 reached: its card holds each, laid out.
    patch(k, (s) => {
      s.world.spot = 'ascent_foot';
      s.festival.run = null;
    });
    clearBelow(k, 16);
    const f16 = cardNamed(render(AscentPanel).body, 'The Royale');
    for (const msg of refused.get(ROYALE_FLOOR)!) expect(f16.hidden).toContainEqual([`🚪 ${msg}`]);
  });

  it('the line past the top rung keeps its room from the first draw, laid out and not drawn, until the top rung is cleared', () => {
    const top = topRung(FLOORS.ascent_f14.towerId)!;
    const lineOf = (body: string) => {
      const m = /<div class="([^"]*)"([^>]*)>([^<]*not in this build[^<]*)<\/div>/.exec(bare(body));
      return m ? { off: m[1].split(/\s+/).includes('off'), hidden: m[2].includes('aria-hidden="true"'), text: m[3] } : null;
    };
    const k = standingAt('ascent_foot');
    clearBelow(k, 2);
    expect(lineOf(render(AscentPanel).body)).toEqual({ off: true, hidden: true, text: endNotice(top) });
    clearBelow(k, top.index);
    expect(lineOf(render(AscentPanel).body)).toEqual({ off: true, hidden: true, text: endNotice(top) });
    clearBelow(k, top.index + 1);
    expect(lineOf(render(AscentPanel).body)).toEqual({ off: false, hidden: false, text: endNotice(top) });
    const source = readFileSync('src/systems/atlas/AscentPanel.svelte', 'utf8');
    // Above the bands: the slot follows it (UI port U9i; U9h's bands followed it as one list).
    expect(source).toMatch(
      /\n {4}\{#if section\.end\}\n {6}<div class="dim">\{section\.end\}<\/div>\n {4}\{:else if endRoom\}\n {6}<div class="dim off" aria-hidden="true">\{endRoom\}<\/div>\n {4}\{\/if\}\n {4}<!--[^]*?-->\n {4}<div class="slot" data-testid="ascent-slot">/,
    );
  });

  it('the forfeit note at the panel’s end, after the Foot’s card', () => {
    const source = readFileSync('src/systems/atlas/AscentPanel.svelte', 'utf8');
    expect(source).toMatch(
      /\n {4}<div class="floors">\{@render card\(section\.foot, true, true\)\}<\/div>\n {4}<!--[^]*?-->\n {4}\{#if section\.inFestival \|\| noteRoom\}\n {6}<p class="forfeit-note" class:off=\{!section\.inFestival\}>\n[^]*?\n {6}<\/p>\n {4}\{\/if\}\n {2}<\/section>\n\{\/if\}\n/,
    );
  });
});

// ---- UI port U9i ----

/** The bands of the Ascent, in the old's order: highest first, "so climbing reads upward". */
const ASCENT_BANDS = Object.values(BANDS)
  .filter((b) => b.towerId === FLOORS.ascent_f1.towerId)
  .sort((a, b) => b.index - a.index);

/** The Ascent panel's slot as rendered: each band's block in order, its marks, its head's words and its cards. */
function slotOf(body: string) {
  const html = bare(body);
  const from = html.indexOf('data-testid="ascent-slot"');
  const to = html.indexOf('<div class="lines', from);
  expect(from).toBeGreaterThan(0);
  expect(to).toBeGreaterThan(from);
  return html
    .slice(from, to)
    .split(/<div class="band(?=[ "])/)
    .slice(1)
    .map((chunk) => {
      const tag = chunk.slice(0, chunk.indexOf('>'));
      const head = /<div class="band-head[^"]*">([\s\S]*?)<\/div>/.exec(chunk)?.[1] ?? '';
      return {
        band: /data-band="([^"]+)"/.exec(tag)?.[1] ?? '',
        off: /^[^"]*\boff\b/.test(tag),
        hidden: tag.includes('aria-hidden="true"'),
        inert: /\binert\b/.test(tag),
        head: head.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
        text: chunk.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
        // One chunk per card: U9h's cardsOf also splits at each card's rung-name line.
        cards: cardsOf(chunk).filter((_, i) => i % 2 === 1),
      };
    });
}

/** The Ascent panel's band lines as rendered: their kind, band, marks and words. */
function linesOf(body: string) {
  const html = bare(body);
  const from = html.indexOf('<div class="lines');
  const to = html.indexOf('<div class="floors', from);
  expect(from).toBeGreaterThan(0);
  const inner = html.slice(html.indexOf('>', from) + 1, to);
  return [...inner.matchAll(/<(button|div) ([^>]*)>([\s\S]*?)<\/\1>/g)].map((m) => ({
    kind: m[1] === 'button' ? 'button' : /class="line[^"]*\btitle\b/.test(m[2]) ? 'title' : 'blank',
    off: /class="line[^"]*\boff\b/.test(m[2]),
    hidden: m[2].includes('aria-hidden="true"'),
    band: /data-testid="band-line-([^"]+)"/.exec(m[2])?.[1] ?? null,
    pressed: /aria-pressed="(true|false)"/.exec(m[2])?.[1] ?? null,
    here: m[2].includes('aria-current="location"'),
    inner: m[3],
    text: m[3].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
  }));
}

/** The band drawn in the slot. */
const slotted = (body: string) => slotOf(body).filter((b) => !b.off).map((b) => b.band);

describe('the Ascent panel: the player’s band in a slot, every band on a line (UI port U9i, the user’s pick of 2026-12-02)', () => {
  it('the slot lays out every band of the tower in one cell, the old’s order, and draws one: the cell is as tall as the tallest band', () => {
    const css = styleOf('src/systems/atlas/AscentPanel.svelte');
    expect(ruleOf(css, '.slot')).toContain('display: grid;');
    for (const decl of ['grid-area: 1 / 1;', 'align-self: start;']) expect(ruleOf(css, '.slot > .band')).toContain(decl);
    expect(ruleOf(css, '.off')).toContain('visibility: hidden;');
    const k = standingAt('f7_docks');
    clearBelow(k, 7);
    const blocks = slotOf(render(AscentPanel).body);
    expect(blocks.map((b) => b.band)).toEqual(ASCENT_BANDS.map((b) => b.id));
    for (const b of blocks) {
      const drawn = b.band === 'ascent_upper';
      expect({ band: b.band, off: b.off, hidden: b.hidden, inert: b.inert }).toEqual({ band: b.band, off: !drawn, hidden: !drawn, inert: !drawn });
    }
  });

  it('each band’s block holds every card it can list this run, each with the term lists U9h keeps, from a run’s start', () => {
    standingAt('ascent_foot');
    const blocks = slotOf(render(AscentPanel).body);
    for (const band of ASCENT_BANDS) {
      const block = blocks.find((b) => b.band === band.id)!;
      expect(block.cards, band.id).toHaveLength(floorsInBand(band.id).length + (band.hub ? 1 : 0));
      // A floor not cleared keeps its other lists (the sealed line, the gate's and the clear terms at their widest).
      for (const card of block.cards) expect(card.hidden.length, `${band.id} ${card.name}`).toBeGreaterThan(0);
    }
  });

  it('the player’s band is in the slot: the band of the floor underfoot or of the band hub here; at the tower’s hub, the highest band listed in full', () => {
    standingAt('ascent_foot');
    expect(slotted(render(AscentPanel).body)).toEqual(['ascent_lower']);
    const k = standingAt('ascent_foot');
    clearBelow(k, 11);
    expect(slotted(render(AscentPanel).body)).toEqual(['ascent_harbor']);
    const j = standingAt('f4_treeline');
    clearBelow(j, 4);
    expect(slotted(render(AscentPanel).body)).toEqual(['ascent_middle']);
    const h = standingAt('castle_court');
    clearBelow(h, 7);
    expect(slotted(render(AscentPanel).body)).toEqual(['ascent_upper']);
    // The line of the band in the slot is pressed; the player's own band's line says where the player is.
    const lines = linesOf(render(AscentPanel).body);
    expect(lines.filter((l) => l.pressed === 'true').map((l) => l.band)).toEqual(['ascent_upper']);
    expect(lines.filter((l) => l.here).map((l) => l.band)).toEqual(['ascent_upper']);
  });

  it('one line per band in the old’s order: a band listed in full a button, the next band named only, a band above it a blank line that names nothing', () => {
    const css = styleOf('src/systems/atlas/AscentPanel.svelte');
    for (const decl of ['box-sizing: border-box;', 'height: 1.75rem;', 'white-space: nowrap;']) expect(ruleOf(css, '.line')).toContain(decl);
    expect(ruleOf(css, '.lines')).toContain('gap: var(--ring-reach);');
    // A run's start: the first band in full, the second named, the rest blank.
    standingAt('ascent_foot');
    const lines = linesOf(render(AscentPanel).body);
    expect(lines).toHaveLength(ASCENT_BANDS.length);
    expect(lines.map((l) => l.kind)).toEqual(['blank', 'blank', 'blank', 'blank', 'blank', 'title', 'button']);
    expect(lines[5]).toMatchObject({ band: 'ascent_middle', text: BANDS.ascent_middle.name, off: false, pressed: null });
    expect(lines[6]).toMatchObject({ band: 'ascent_lower', pressed: 'true', here: true, off: false });
    expect(lines[6].text).toContain(BANDS.ascent_lower.name);
    for (const blank of lines.slice(0, 5)) expect(blank).toMatchObject({ off: true, hidden: true, band: null, inner: '' });
  });

  it('a band the old did not list names nothing in the panel: its line blank, its block in the slot without its name or its cards’ names', () => {
    standingAt('ascent_foot');
    const body = render(AscentPanel).body;
    const listed = new Set(['ascent_lower', 'ascent_middle']);
    for (const block of slotOf(body)) {
      if (listed.has(block.band)) continue;
      expect(block.head, block.band).toBe('');
      expect(block.cards.map((c) => c.name).filter(Boolean), block.band).toEqual([]);
    }
    const text = bare(body).replace(/<[^>]+>/g, ' ');
    for (const band of ASCENT_BANDS) if (!listed.has(band.id)) expect(text, band.id).not.toContain(band.name);
    // The next band, which the old named only: its name on its line and in its block's head, its cards' names nowhere.
    const next = slotOf(body).find((b) => b.band === 'ascent_middle')!;
    expect(next.head).toBe(BANDS.ascent_middle.name);
    expect(next.cards.map((c) => c.name).filter(Boolean)).toEqual([]);
  });

  it('a band reached fills its own line: the same lines in the same order at every state of a run, so a new band pushes nothing', () => {
    const rows: string[][] = [];
    for (const top of [1, 4, 7, 11, 15, 17, 18, 21]) {
      const k = standingAt('ascent_foot');
      clearBelow(k, top);
      const lines = linesOf(render(AscentPanel).body);
      expect(lines, String(top)).toHaveLength(ASCENT_BANDS.length);
      rows.push(lines.map((l, i) => `${ASCENT_BANDS[i].id}:${l.kind}`));
      // Every line that names a band names its own, at its own place.
      lines.forEach((l, i) => l.band && expect(l.band, String(top)).toBe(ASCENT_BANDS[i].id));
    }
    // Each band's line only moves on: blank, then named, then a button; never back.
    const rank = { blank: 0, title: 1, button: 2 } as Record<string, number>;
    for (let i = 1; i < rows.length; i++) {
      rows[i].forEach((cell, j) => expect(rank[cell.split(':')[1]], cell).toBeGreaterThanOrEqual(rank[rows[i - 1][j].split(':')[1]]));
    }
    expect(rows.at(-1)!.every((c) => c.endsWith(':button'))).toBe(true);
  });

  it('a line’s click shows its band in the slot; the next arrival, or a click on the player’s own band’s line, takes the slot back', () => {
    // No effect runs in a server render: the rule as written (the browser check clicks it, docs/UI.md U9i).
    const source = readFileSync('src/systems/atlas/AscentPanel.svelte', 'utf8');
    expect(source).toContain('let picked = $state<string | null>(null);');
    expect(source).toContain("const placeKey = $derived(`${input?.here ?? ''}|${away}`);");
    expect(source).toMatch(/\$effect\.pre\(\(\) => \{\n {4}void placeKey;\n {4}picked = null;\n {2}\}\);/);
    expect(source).toContain('const slotted = $derived(picked !== null && rooms.some((r) => r.group && r.band.id === picked) ? picked : ownBand);');
    expect(source).toMatch(/function pick\(bandId: string\) \{\n {4}picked = bandId === ownBand \? null : bandId;\n {2}\}/);
    expect(source).toContain('onclick={() => pick(g.band.id)}');
    // Only a band listed in full has a control; the band in the slot is drawn, the rest laid out and inert.
    expect(source).toMatch(/\{#if room\.group\}\n {10}\{@const g = room\.group\}\n {10}<button\n/);
    expect(source).toContain('<div class="band" class:off={!shown} aria-hidden={shown ? undefined : \'true\'} inert={!shown} data-band={room.band.id}>');
  });

  it('the band head and a card’s name keep one line, named or not; a line takes the focus ring whole', () => {
    const css = styleOf('src/systems/atlas/AscentPanel.svelte');
    for (const decl of ['overflow: hidden;', 'white-space: nowrap;']) expect(ruleOf(css, '.band-head')).toContain(decl);
    expect(ruleOf(css, '.band-head > b::before')).toContain("content: '\\200b';");
    expect(ruleOf(css, '.rung-name b::before')).toContain("content: '\\200b';");
    const ring = ruleOf(css, 'button:focus-visible');
    expect(ring).toContain('outline: var(--ring-w) solid var(--ring);');
    expect(ring).toContain('outline-offset: var(--ring-offset);');
    expect(ruleOf(css, '.line')).toContain('border: 1px solid var(--edge);');
  });
});

describe('the Location panel: the Workbenches above the Ascent panel, their room kept at every ladder place (UI port U9i, the user’s pick of 2026-12-02)', () => {
  /** The Workbenches as rendered: the heading's tag, the room's copies (their benches) and the list drawn. */
  const roomOf = (body: string) => {
    const html = bare(body);
    const head = /<h2([^>]*)>🛠️ Workbenches<\/h2>/.exec(html);
    const from = html.indexOf('<div class="bench-room');
    if (!head || from < 0) return null;
    const room = html.slice(from, html.indexOf('data-testid="ascent-panel"') > from ? html.indexOf('data-testid="ascent-panel"') : undefined);
    const cards = [...room.matchAll(/<div class="card benches([^"]*)"([^>]*)>([\s\S]*?)<\/div>/g)].map((m) => ({
      off: /\boff\b/.test(m[1]),
      hidden: m[2].includes('aria-hidden="true"'),
      inert: /\binert\b/.test(m[2]),
      live: m[2].includes('data-testid="location-benches"'),
      benches: [...m[3].matchAll(/<button[^>]*>[\s\S]*?<\/button>/g)].map((b) => /data-testid="bench-([^"]+)"/.exec(b[0])?.[1] ?? 'copy'),
      count: [...m[3].matchAll(/<button/g)].length,
    }));
    return { head: head[1], copies: cards.filter((c) => !c.live), live: cards.find((c) => c.live) ?? null };
  };
  const LISTS = [['cooking'], ['alchemy', 'forging'], ['forging']];

  it('the ladder places with benches are floor 15’s Hall and Workshop and Kystel’s Anvil; no shutter hides a bench there, so their lists are whole from a run’s start', () => {
    const places = Object.values(SPOTS).filter((s) => (s.benches?.length ?? 0) > 0 && towerAt(s.id)).map((s) => s.id);
    expect(places).toEqual(['f15_hall', 'f15_workshop', 'f17_hamlet_forge']);
    standingAt('ascent_foot');
    for (const spot of places) expect(benchesAt(viewOf(atlas).features, spot).map((b) => b.bench), spot).toEqual(SPOTS[spot].benches);
    const css = styleOf('src/systems/world/LocationPanel.svelte');
    expect(ruleOf(css, '.bench-room')).toContain('display: grid;');
    expect(ruleOf(css, '.bench-room > .benches')).toContain('grid-area: 1 / 1;');
    expect(ruleOf(css, '.off')).toContain('visibility: hidden;');
  });

  it('at a ladder place with no bench: the heading and every ladder place’s list laid out, not drawn, inert, with no test id; nothing drawn', () => {
    for (const spot of ['ascent_foot', 'f1_landing', 'castle_court', 'f15_dark_room', 'f17_landing', 'f20_river_road']) {
      standingAt(spot);
      expect(towerAt(spot), spot).not.toBeNull();
      const room = roomOf(render(LocationPanel).body);
      expect(room, spot).not.toBeNull();
      expect(room!.head, spot).toMatch(/class="[^"]*\boff\b/);
      expect(room!.head, spot).toMatch(/\binert\b/);
      expect(room!.live, spot).toBeNull();
      expect(room!.copies.map((c) => c.count), spot).toEqual(LISTS.map((l) => l.length));
      for (const c of room!.copies) expect({ off: c.off, hidden: c.hidden, inert: c.inert, ids: c.benches.every((b) => b === 'copy') }, spot).toEqual({ off: true, hidden: true, inert: true, ids: true });
    }
  });

  it('at a ladder place with benches: the heading and the place’s list drawn in the cell with every ladder place’s list', () => {
    for (const [spot, benches] of [
      ['f15_hall', ['cooking']],
      ['f15_workshop', ['alchemy', 'forging']],
      ['f17_hamlet_forge', ['forging']],
    ] as const) {
      standingAt(spot);
      const room = roomOf(render(LocationPanel).body)!;
      expect(room.head, spot).not.toMatch(/\boff\b|\binert\b|\baway\b/);
      expect(room.live, spot).toMatchObject({ off: false, hidden: false, inert: false, benches });
      expect(room.copies.map((c) => c.count), spot).toEqual(LISTS.map((l) => l.length));
    }
  });

  it('a city place keeps no room: its own list drawn alone where benches stand, no heading where none stand; a walk from a ladder place keeps the ladder room', () => {
    standingAt('granary_kitchens');
    const kitchens = roomOf(render(LocationPanel).body)!;
    expect(kitchens.copies).toEqual([]);
    expect(kitchens.live?.benches).toEqual(['cooking']);
    standingAt('granary_gate');
    expect(towerAt('granary_gate')).toBeNull();
    expect(roomOf(render(LocationPanel).body)).toBeNull();
    // From the tower's foot to the gate: the walk keeps the ladder room, not drawn; the arrival drops it.
    const k = standingAt('ascent_foot');
    noteStanding(viewOf);
    expect(k.dispatch(travelTo({ to: 'granary_gate' })).ok).toBe(true);
    const walking = roomOf(render(LocationPanel).body)!;
    expect(walking.head).toMatch(/\baway\b/);
    expect(walking.copies.map((c) => c.count)).toEqual(LISTS.map((l) => l.length));
    arrive(k);
    expect(roomOf(render(LocationPanel).body)).toBeNull();
  });
});

// ---- UI port U11 ----

describe('the boxes U9i found moving (UI port U11)', () => {
  const location = styleOf('src/systems/world/LocationPanel.svelte');

  /** The Activities row standing, as rendered: each cell in order, an activity's id or "kept" for the kept first cell. */
  const cellsOf = (body: string) => {
    const row = /<div class="acts[^"]*\bcells\b[^"]*" data-testid="location-activities">([\s\S]*?)<\/div>\s*<\/div>/.exec(bare(body));
    return row ? [...row[1].matchAll(/class="act-kept[^"]*"|data-testid="activity-([^"]+)"/g)].map((m) => m[1] ?? 'kept') : null;
  };

  it('standing, the Activities row is three cells of one width a line; a button fills its cell and cuts a longer label', () => {
    const cells = ruleOf(location, '.acts-box > .acts.cells');
    expect(cells).toContain('display: grid;');
    expect(cells).toContain('grid-template-columns: repeat(3, minmax(0, 1fr));');
    expect(cells).toContain('align-content: start;');
    // The strut of a row of dim lines takes a cell in a grid: none there.
    expect(ruleOf(location, '.acts-box > .acts.cells::before')).toContain('content: none;');
    const act = ruleOf(location, '.cells > .act');
    expect(act).toContain('display: grid;');
    expect(act).toContain('grid-template-columns: minmax(0, 1fr);');
    expect(act).toContain('min-width: 0;');
    for (const label of ['.act-label', '.detail']) {
      for (const decl of ['overflow: hidden;', 'text-overflow: ellipsis;', 'white-space: nowrap;']) expect(ruleOf(location, label), label).toContain(decl);
    }
    // A place with activities draws the row in cells; walking, and a place with none, keep the line of U9e and U9g.
    standingAt('f7_docks');
    expect(cellsOf(render(LocationPanel).body)).toEqual(['hunt', 'camp_f7']);
    standingAt('granary_gate');
    expect(cellsOf(render(LocationPanel).body)).toBeNull();
  });

  it('the Activities row keeps one width whether its box scrolls or not: a thin scrollbar’s room kept at the box’s end', () => {
    // Before, where the browser draws scrollbars, the three cells narrowed by 3.3 px each at a place whose row scrolls.
    expect(ruleOf(location, '.acts-box')).toContain('display: flex;');
    const row = ruleOf(location, '.acts-box > .acts');
    expect(row).toContain('flex: 1 1 0;');
    expect(row).toContain('min-width: 0;');
    // While the box does not scroll: an empty box that always has a thin scrollbar, laid out and not drawn.
    const gutter = ruleOf(location, '.acts-box::after');
    for (const decl of ["content: '';", 'flex: none;', 'align-self: stretch;', 'overflow-y: scroll;', 'scrollbar-width: thin;', 'visibility: hidden;']) {
      expect(gutter, decl).toContain(decl);
    }
    // While it scrolls: its own scrollbar, as thin, takes the room.
    expect(ruleOf(location, '.acts-box.over')).toContain('scrollbar-width: thin;');
    expect(ruleOf(location, '.acts-box.over::after')).toContain('content: none;');
    // The box scrolls only while its row is taller: floor 0's pointer draws its ring past the button.
    expect(ruleOf(location, '.acts-box')).not.toContain('overflow');
  });

  it('the hunt in the first cell and the search of the place in the second wherever they stand; the first cell kept where the search stands without a hunt', () => {
    for (const [spot, cells] of [
      ['f6_great_hall', ['hunt']],
      ['f6_drop', ['hunt', 'camp_f6_deep']],
      ['f6_shrine', ['hunt', 'explore']],
      ['f6_pens', ['kept', 'explore']],
      ['f12_landing', ['kept', 'explore', 'camp_f12']],
      ['the_sand', ['hunt', 'train_dex_sand', 'spar_sand']],
      ['the_forges', ['job_bellows_threshold', 'train_str_forges', 'craft_iron_ingot']],
    ] as const) {
      standingAt(spot);
      expect(cellsOf(render(LocationPanel).body), spot).toEqual(cells);
    }
    // The activity ids two places list: the hunt and the search keep their cells by the order above; the two searches
    // of a room stand alone at their places (the first cell).
    const places = new Map<string, string[]>();
    for (const s of Object.values(SPOTS)) for (const a of s.activities ?? []) places.set(a.id, [...(places.get(a.id) ?? []), s.id]);
    const shared = [...places].filter(([, at]) => at.length > 1).map(([id]) => id);
    expect(shared.sort()).toEqual(['explore', 'hunt', 'search', 'search_room']);
    for (const id of ['search', 'search_room']) for (const spot of places.get(id)!) expect(SPOTS[spot].activities.map((a) => a.id), spot).toEqual([id]);
  });

  it('the map’s stop detail: the "you are here" mark at the head’s end, where a ride stands for any other stop', () => {
    const detail = styleOf('src/systems/atlas/StopDetail.svelte');
    expect(ruleOf(detail, '.here')).toContain('margin-left: auto;');
    expect(ruleOf(detail, '.ride')).toContain('margin-left: auto;');
    // A stop underfoot offers no ride: the mark and the button never stand together.
    standingAt('f1_landing');
    const html = bare(render(MapCard).body);
    const head = /data-testid="stop-detail">[\s\S]*?<div class="head[^"]*">([\s\S]*?)<\/div>/.exec(html)?.[1] ?? '';
    expect(head).toContain('you are here');
    expect(head).not.toContain('stop-ride');
  });

  it('the map’s tower rows: the right cell in a slot as wide as SIDE_WIDEST, every ride in content within it', () => {
    standingAt('f1_landing');
    const html = bare(render(MapCard).body);
    const rows = [...html.matchAll(/<button type="button" class="row[^"]*"[^>]*data-testid="stop-([^"]+)"[^>]*>([\s\S]*?)<\/button>/g)];
    expect(rows.length).toBeGreaterThan(3);
    for (const [, key, row] of rows) {
      const side = /<span class="side[^"]*">([\s\S]*?)<\/span><\/span>\s*$/.exec(row)?.[1] ?? '';
      const slot = slotsOf(side + '</span></span>');
      expect(slot, key).toHaveLength(1);
      expect(slot[0].sizers, key).toEqual([...SIDE_WIDEST]);
      if (key === 'ascent_f1') expect(slot[0].text).toBe('here');
    }
    // Every ride in content at the base travel speed: from any floor to any other, the Foot (0) included.
    const top = Math.max(...Object.values(FLOORS).map((f) => f.index));
    for (let from = 0; from <= top; from++) {
      for (let to = 0; to <= top; to++) {
        const text = ticksToTime(rideTicks(from, to));
        if (!SIDE_WIDEST.some((w) => shapeFits(text, w))) expect.fail(`${text} is wider than ${SIDE_WIDEST[0]}`);
      }
    }
    // The check can fail: "10m 10s" needs a fourth digit ("10m 0s" has the shape of "8m 88s").
    expect(ticksToTime(6100)).toBe('10m 10s');
    expect(SIDE_WIDEST.some((w) => shapeFits(ticksToTime(6100), w))).toBe(false);
  });
});
