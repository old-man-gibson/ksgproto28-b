/**
 * Floor 0's screen in the shell and the panels (UI port U8): the old
 * `ui/lib/tutorialFocus.ts` as `systems/tutorial/focus.ts` (its own cases are
 * in `tests/tutorial.test.ts`), the old `TutorialCard.svelte`, the map's
 * beacon, the activity button's glow, the stage as the fight steps' pointer,
 * and what the screen waits to draw until a step names it (the old
 * `{#if !screen}` gates of `App.svelte`, `StationsRow.svelte`,
 * `MapCard.svelte` and `JobStrip showRate`).
 *
 * The panels are rendered on the server over a kernel the test builds, as
 * `tests/desertPanels.test.ts` renders the Location panel: `viewOf` reads its
 * view and `send` dispatches to it. A new game plays the tutorial through its
 * commands to the step a case needs.
 */
import { readFileSync } from 'node:fs';
import { render } from 'svelte/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Command, Kernel } from '../src/kernel';
import MapCard from '../src/systems/atlas/MapCard.svelte';
import { DEFAULT_W } from '../src/systems/atlas/geom';
import type { CombatView } from '../src/systems/combat';
import CombatPanel from '../src/systems/combat/CombatPanel.svelte';
import { describeMod, ITEMS } from '../src/systems/items';
import { panels } from '../src/systems/panels';
import QuestsPanel from '../src/systems/quests/QuestsPanel.svelte';
import StationsRow from '../src/systems/stations/StationsRow.svelte';
import { STYLES } from '../src/systems/styles';
import TutorialCard from '../src/systems/tutorial/TutorialCard.svelte';
import {
  chooseSpell,
  chooseStance,
  chooseWeapon,
  skipTutorial,
  TUTORIAL_EXIT,
  TUTORIAL_STEP_LIST,
  tutorialScreen,
  type TutorialView,
} from '../src/systems/tutorial';
import LocationPanel from '../src/systems/world/LocationPanel.svelte';
import { selectActivity, type WorldView } from '../src/systems/world';
import Header from '../src/ui/Header.svelte';
import type { PanelDef } from '../src/ui/panel';
import { navListShown, navSections, onlyPanels } from '../src/ui/nav';
import { scrollTarget } from '../src/ui/reveal';
import { UNREAD_TIME, type SkyReading } from '../src/ui/sky';
import Ticker from '../src/ui/Ticker.svelte';
import { makeGame, patch } from './helpers';
import { counterOf, hop, patchWorld, setCounters } from './worldHelpers';

const page = vi.hoisted(() => ({ kernel: null as Kernel | null }));

vi.mock('../src/ui/game.svelte', () => ({
  send: (command: Command) => page.kernel!.dispatch(command),
  viewOf: (system: { id: string }) => page.kernel!.view().systems[system.id],
  onGameEvent: () => () => {},
  stepTicks: () => ({ ok: true, ticks: 0 }),
  stepToLine: () => ({ ok: true, ticks: 0 }),
  togglePause: () => {},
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

const tutorialView = (k: Kernel) => k.view().systems.tutorial as TutorialView;

/** Run the walk under way to its end. */
function walk(k: Kernel): void {
  for (let i = 0; i < 10_000 && (k.view().systems.world as WorldView).travel; i++) k.tick();
}

/** Hunt here until one fight is won. */
function winOneFight(k: Kernel, spot: string): void {
  const before = counterOf(k, `fights:${spot}`);
  k.dispatch(selectActivity({ activity: 'hunt' }));
  for (let i = 0; i < 20_000 && counterOf(k, `fights:${spot}`) === before; i++) k.tick();
  k.dispatch(selectActivity({ activity: null }));
}

/** A new game played through the tutorial's commands until the step shown is `id`. */
function atStep(id: string, seed = 21): Kernel {
  const k = makeGame({ seed });
  page.kernel = k;
  const plays: Record<string, () => void> = {
    arm: () => k.dispatch(chooseWeapon({ weapon: 'sword' })),
    stance: () => k.dispatch(chooseStance({ style: 'balanced' })),
    cellblock: () => {
      hop(k, 'f0_cellblock');
      walk(k);
    },
    fight: () => winOneFight(k, 'f0_cellblock'),
    field: () => {
      hop(k, 'f0_field');
      walk(k);
    },
    spell: () => k.dispatch(chooseSpell({ word: 'fire' })),
    cast: () => winOneFight(k, 'f0_field'),
    gate: () => {
      hop(k, 'f0_gate');
      walk(k);
    },
  };
  for (let i = 0; i < 20 && tutorialView(k).step?.id !== id; i++) plays[tutorialView(k).step!.id]();
  expect(tutorialView(k).step?.id).toBe(id);
  return k;
}

/** The labels of the buttons in an HTML part, whitespace folded. */
const buttons = (html: string): string[] =>
  [...html.matchAll(/<button[^>]*>([\s\S]*?)<\/button>/g)].map((m) =>
    m[1].replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
  );

/** The opening tag of the element carrying `data-testid="<id>"`. */
const tagOf = (html: string, id: string): string => new RegExp(`<[^>]*data-testid="${id}"[^>]*>`).exec(html)?.[0] ?? '';

/** The element with `data-testid="<id>"`, through its own closing tag (nested tags of its kind counted). */
function part(html: string, id: string, tag = 'div'): string {
  const at = html.indexOf(`data-testid="${id}"`);
  if (at < 0) return '';
  const start = html.lastIndexOf('<', at);
  const re = new RegExp(`<${tag}[\\s>]|</${tag}>`, 'g');
  re.lastIndex = start;
  let depth = 0;
  for (let m = re.exec(html); m; m = re.exec(html)) {
    depth += m[0].startsWith('</') ? -1 : 1;
    if (depth === 0) return html.slice(start, m.index + m[0].length);
  }
  return html.slice(start);
}

const text = (html: string): string => html.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

describe('the floor 0 card', () => {
  it('the first step: its number, the rack in the old order with the sword picked, its facts, the shield, Take, the offer', () => {
    atStep('arm');
    const html = render(TutorialCard).body;
    expect(html).toContain('aria-label="Floor 0, step 1 of 9"');
    expect(text(html)).toContain('1/9 Take a weapon');
    const choice = part(html, 'tutorial-choice');
    expect(buttons(choice).slice(0, 5)).toEqual([
      '🗡️ Rusty Sword',
      `${ITEMS.old_spear.icon} Old Spear`,
      `${ITEMS.iron_dagger.icon} Iron Dagger`,
      `${ITEMS.old_hammer.icon} Old Hammer`,
      '👊 Unarmed',
    ]);
    // The sword is picked, not taken: a press on Take takes it.
    expect(/<button[^>]*aria-pressed="true"[^>]*>[\s\S]*?Rusty Sword/.test(choice)).toBe(true);
    expect(text(part(html, 'tutorial-rack-facts'))).toBe(`🗡️ Rusty Sword: One-handed, ${ITEMS.rusty_sword.mods.map((m) => describeMod(m)).join(', ')}`);
    const shield = ITEMS.wooden_shield;
    expect(text(choice)).toContain(`Take the ${shield.icon} ${shield.name} too (${shield.mods.map((m) => describeMod(m)).join(', ')})`);
    // The suffix is laid out for every pick and drawn for a two-handed one.
    expect(choice).toMatch(/class="[^"]*\bneed\b[^"]*\boff\b[^"]*"[^>]*>— needs a free hand/);
    expect(buttons(choice).at(-1)).toBe('Take 🗡️ Rusty Sword');
    // The old offer whole: Import a save since UI port U8b (the Menu's Import, tests/systemMenu.test.ts).
    expect(text(part(html, 'tutorial-offer'))).toBe('Played before? Skip floor 0 Import a save');
    // The step points at the card's own control: the outline and the ring.
    expect(tagOf(html, 'tutorial-choice')).toMatch(/class="[^"]*tutorial-target[^"]*glow/);
  });

  it('the stance step: three stances, each with its modifiers listed, the stance held pressed; no offer', () => {
    atStep('stance');
    const html = render(TutorialCard).body;
    expect(html).toContain('aria-label="Floor 0, step 2 of 9"');
    const choice = part(html, 'tutorial-choice');
    // A stance's icon is its art when the licensed file is on disk, its emoji otherwise (ArtIcon): names only.
    const named = (label: string) => label.replace(/^[^A-Za-z]+/, '');
    expect(buttons(choice).map(named)).toEqual(['Neutral', 'Frenzy', 'Brace']);
    const listed = (id: string) => (STYLES[id].mods.length ? STYLES[id].mods.map((m) => describeMod(m)).join(', ') : 'no modifiers');
    expect(text(choice)).toContain(`Neutral: ${listed('balanced')}`);
    expect(text(choice)).toContain(`Frenzy: ${listed('aggressive')}`);
    expect(text(choice)).toContain(`Brace: ${listed('defensive')}`);
    expect(choice).toMatch(/<(img|span) class="(art|glyph)/);
    expect(/<button[^>]*aria-pressed="true"[^>]*>[\s\S]*?Neutral/.test(choice)).toBe(true);
    expect(html).not.toContain('data-testid="tutorial-offer"');
  });

  it('the spell step: each word with its mana; the view carries the old card’s cost, cooldown, text and damage type', () => {
    const k = atStep('spell');
    const html = render(TutorialCard).body;
    expect(buttons(part(html, 'tutorial-choice'))).toEqual(['🔥 Fire — 2 mana', '❄️ Ice — 2 mana', '⚡ Spark — 2 mana']);
    const fire = tutorialView(k).spells.find((s) => s.word === 'fire')!;
    expect(fire.mana).toBe(2);
    expect(fire.cooldown).toBeGreaterThan(0);
    expect(fire.element).toBe('heat');
    expect(fire.desc.length).toBeGreaterThan(0);
  });

  it('a step that points at the map draws no ring on the card; the card is gone once the tutorial ends', () => {
    const k = atStep('cellblock');
    const html = render(TutorialCard).body;
    expect(text(html)).toContain('3/9 Leave the cell');
    expect(html).not.toContain('tutorial-target');
    expect(k.dispatch(skipTutorial()).ok).toBe(true);
    expect(render(TutorialCard).body).not.toContain('data-testid="tutorial-card"');
  });

  it('the last step names the label the map draws beside the Gate (the old words; the Exits card is gone since U1)', () => {
    const leave = TUTORIAL_STEP_LIST.find((s) => s.id === 'leave')!;
    expect(leave.desc).toContain('Select → Threshold beside the Gate (3 s)');
    expect(leave.desc).not.toContain('Exits card');
    const k = atStep('leave');
    const html = render(LocationPanel).body;
    expect(html).toMatch(/<text[^>]*class="[^"]*exit[^"]*tutorial-target[^"]*beacon-text[^"]*"[^>]*>\s*→ Threshold/);
    expect((k.view().systems.world as WorldView).chart.exits.some((e) => e.from === 'f0_gate' && e.to === TUTORIAL_EXIT)).toBe(true);
  });
});

describe('the pointer in the panels', () => {
  it('a step that walks: the beacon on the pin it names, the map open with no fold, no region tabs and no tower section', () => {
    atStep('cellblock');
    const html = render(LocationPanel).body;
    expect(tagOf(html, 'spot-f0_cellblock')).toMatch(/class="[^"]*pointed[^"]*tutorial-target/);
    expect(html).toMatch(/data-testid="spot-f0_cellblock"[\s\S]*?class="beacon/);
    expect(html).toContain('data-testid="map-title"');
    expect(html).not.toContain('aria-expanded="true" class="toggle"');
    expect(html).not.toContain('data-testid="map-region-');
    expect(html).not.toContain('data-testid="stop-');
    // Only the pin the step names wears the beacon.
    expect(html.match(/tutorial-target/g)).toHaveLength(1);
  });

  it('a fight step: the activity button glows until the hunt is chosen, then the stage is the pointer', () => {
    const k = atStep('fight');
    let html = render(LocationPanel).body;
    expect(tagOf(html, 'activity-hunt')).toMatch(/class="[^"]*tutorial-target[^"]*glow/);
    expect(render(CombatPanel).body).not.toMatch(/class="[^"]*tutorial-target[^"]*"[^>]*data-testid="stage-box"/);
    expect(k.dispatch(selectActivity({ activity: 'hunt' })).ok).toBe(true);
    html = render(LocationPanel).body;
    expect(tagOf(html, 'activity-hunt')).not.toContain('glow');
    // No glow over a running fight: the stage is only brought into view.
    expect(tagOf(render(CombatPanel).body, 'stage-box')).toMatch(/class="[^"]*tutorial-target/);
    expect(tagOf(render(CombatPanel).body, 'stage-box')).not.toContain('glow');
  });

  it('after the tutorial nothing is pointed at, and the map has its fold and region tabs again', () => {
    const k = atStep('arm');
    expect(k.dispatch(skipTutorial()).ok).toBe(true);
    const html = render(LocationPanel).body;
    expect(html).not.toContain('tutorial-target');
    expect(html).not.toContain('data-testid="map-title"');
    expect(html).toContain('data-testid="map-region-');
  });
});

describe('what floor 0 waits to draw', () => {
  const sky: SkyReading = {
    level: 0,
    time: UNREAD_TIME,
    when: null,
    season: null,
    moons: [],
    exact: false,
    moonlightAbove: null,
    moonlightGround: null,
    weather: 'No open sky',
  };
  const header = () => render(Header, { props: { sky, open: false, onclock: () => {} } }).body;

  it('the header: the double speed control and pause until the end; the clock and the gold keep their places', () => {
    const k = atStep('arm');
    let html = header();
    expect(part(html, 'header-time')).not.toContain('<button');
    expect(tagOf(html, 'header-clock')).toMatch(/class="[^"]*waits/);
    expect(tagOf(html, 'header-gold')).toMatch(/class="[^"]*waits/);
    expect(part(html, 'header-weather')).not.toContain('wx-chip');

    // The gold arrives with the step after the first kill.
    atStep('field');
    html = header();
    expect(tagOf(html, 'header-gold')).not.toContain('waits');
    expect(part(html, 'header-time')).not.toContain('<button');

    page.kernel = k;
    expect(k.dispatch(skipTutorial()).ok).toBe(true);
    html = header();
    expect(part(html, 'header-time')).toContain('<button');
    expect(tagOf(html, 'header-clock')).not.toContain('waits');
    expect(tagOf(html, 'header-gold')).not.toContain('waits');
  });

  it('the status row: the pools arrive with the left rail; the rate chip samples all along and is drawn at the end', () => {
    const k = atStep('arm');
    let html = render(Ticker).body;
    expect(text(part(html, 'ticker-status', 'span'))).toBe('');
    expect(html).toContain('data-testid="rate-chip"');
    expect(html).toMatch(/class="[^"]*\bcell rate\b[^"]*\bwaits\b/);
    atStep('fight');
    html = render(Ticker).body;
    expect(text(part(html, 'ticker-status', 'span'))).toMatch(/^HP /);
    page.kernel = k;
    expect(k.dispatch(skipTutorial()).ok).toBe(true);
    html = render(Ticker).body;
    expect(html).not.toMatch(/class="[^"]*\bcell rate\b[^"]*\bwaits\b/);
  });

  it('the Location panel’s sky readout (the old weather chip’s card) waits with the chip', () => {
    const k = atStep('cast');
    const forecast = () => (k.view().systems.weather as { forecast: unknown }).forecast;
    // Weathersense 1 under the field's open sky: a reading to show, so the gate is what keeps it off.
    patch(k, (slices) => {
      slices.skills.skills.weathersense = { level: 1, xp: 0 };
    });
    expect(forecast()).not.toBeNull();
    expect(tutorialView(k).step).not.toBeNull();
    expect(render(LocationPanel).body).not.toContain('data-testid="sky-readout"');
    setCounters(k, { 'flag:tutorial_done': 1 });
    expect(render(LocationPanel).body).toContain('data-testid="sky-readout"');
  });

  it('the Stations row keeps its place and draws nothing; at the end it draws again', () => {
    const k = atStep('fight');
    expect(text(render(StationsRow).body)).toBe('');
    expect(render(StationsRow).body).toContain('data-testid="stations-row"');
    expect(k.dispatch(skipTutorial()).ok).toBe(true);
    expect(text(render(StationsRow).body)).toContain('No stations.');
  });
});

describe('the navigation on floor 0', () => {
  const stub = (systemId: string, group: PanelDef['group']): PanelDef => ({ systemId, title: systemId, group, component: (() => null) as never });
  const list = [stub('world', 'world'), stub('shops', 'world'), stub('combat', 'combat'), stub('martial', 'combat'), stub('items', 'gear'), stub('materials', 'gear'), stub('skills', 'character')];

  it('lists only the panels the steps have named, in their order, and leaves out a section left empty', () => {
    const all = navSections(list, {});
    const now = onlyPanels(all, new Set(['world', 'combat', 'items', 'materials']));
    expect(now.map((s) => [s.group.id, s.panels.map((p) => p.systemId)])).toEqual([
      ['world', ['world']],
      ['combat', ['combat']],
      ['gear', ['items', 'materials']],
    ]);
  });

  it('draws the list with the second panel (the old navListShown)', () => {
    const all = navSections(list, {});
    expect(navListShown(onlyPanels(all, new Set(['world'])))).toBe(false);
    expect(navListShown(onlyPanels(all, new Set(['world', 'combat'])))).toBe(true);
    expect(navListShown(all)).toBe(true);
  });
});

describe('bringing the pointer into view', () => {
  it('scrolls a box so the target’s middle is at the box’s middle, held to what the box can scroll', () => {
    const box = { top: 100, height: 400, scrollTop: 0, room: 1000 };
    // A target 500 px down the box's top: its middle 520, the box's 300.
    expect(scrollTarget(box, 600, 40)).toBe(320);
    // Already in the middle: nothing.
    expect(scrollTarget(box, 280, 40)).toBe(0);
    // Above the top with the box at its start: it cannot scroll up.
    expect(scrollTarget(box, 50, 40)).toBe(0);
    // Far down: no further than the room.
    expect(scrollTarget({ ...box, scrollTop: 900 }, 2000, 40)).toBe(100);
  });
});

describe('the Quests panel’s Guide', () => {
  it('offers the tutorial’s steps again, folded, as the last line of the tutorial says', () => {
    atStep('arm');
    expect(TUTORIAL_STEP_LIST.length).toBe(9);
    const html = render(QuestsPanel).body;
    expect(text(part(html, 'quests-guide', 'button'))).toBe('▸ 📘 Guide — the floor 0 tutorial, step by step');
    expect(html).not.toContain('aria-label="Guide"');
    expect(readFileSync('src/systems/tutorial/content/tutorial_text.json', 'utf8')).toContain('on the Quests tab under Guide');
  });
});

describe('the old screen cases (old nav.test.ts, old mapcard.test.ts)', () => {
  it('lists exactly the step’s panels at every step, and the list never draws before the rail', () => {
    // The old case read `visibleNav` against `tutorialScreen(s).tabs`; here the shell's list from the real panels.
    const k = atStep('arm', 21);
    let checked = 0;
    const check = () => {
      const step = tutorialView(k).step;
      if (!step) return;
      const here = k.view().systems.world as WorldView;
      const screen = tutorialScreen(step.id, { spot: here.spot.id, activity: here.activity?.id ?? null, inFight: (k.view().systems.combat as CombatView).inFight })!;
      const listed = onlyPanels(navSections(panels, k.view().systems), screen.panels);
      checked++;
      expect(new Set(listed.flatMap((s) => s.panels.map((p) => p.systemId))), step.id).toEqual(new Set(screen.panels));
      // The navigation draws with the second panel, and that panel arrives with the left rail.
      if (navListShown(listed)) expect(screen.rail, step.id).toBe(true);
    };
    check();
    k.dispatch(chooseWeapon({ weapon: 'sword', shield: true }));
    k.dispatch(chooseStance({ style: 'neutral' }));
    check();
    hop(k, 'f0_cellblock');
    walk(k);
    check();
    k.dispatch(selectActivity({ activity: 'hunt' }));
    check();
    winOneFight(k, 'f0_cellblock');
    check();
    hop(k, 'f0_field');
    walk(k);
    check();
    k.dispatch(chooseSpell({ word: 'fire' }));
    check();
    winOneFight(k, 'f0_field');
    check();
    hop(k, 'f0_gate');
    walk(k);
    check();
    expect(checked).toBe(9);
  });

  it('the exit at the gate stands in the frame, takes a press, and wears the beacon on the last step', () => {
    atStep('leave');
    const body = render(MapCard).body;
    const exit = /<text\b[^>]*aria-label="Travel toward Threshold"[^>]*>/.exec(body)?.[0] ?? '';
    expect(exit, 'the → Threshold label').not.toBe('');
    const cls = (/class="([^"]*)"/.exec(exit)?.[1] ?? '').split(/\s+/);
    for (const c of ['exit', 'tutorial-target', 'beacon-text']) expect(cls, c).toContain(c);
    expect(exit).toContain('role="button"');
    expect(exit).toContain('tabindex="0"');
    // Inside the plan's frame, whichever side of its pin it took.
    const x = Number(/\sx="([^"]*)"/.exec(exit)?.[1]);
    expect(x).toBeGreaterThan(0);
    expect(x).toBeLessThan(DEFAULT_W);
    expect(body).toMatch(/→ Threshold\s*<\/text>/);
    // The ▼ above it, and no other element for the scroll to land on.
    expect(body).toMatch(/<text\b[^>]*class="beacon-arrow/);
    expect(body.match(/tutorial-target/g)).toHaveLength(1);
    // The one way to leave is a label, not a pin.
    expect(body).not.toContain('aria-label="Unexplored place"');
  });

  it('keeps the exit after the tutorial, without its beacon', () => {
    const k = atStep('leave');
    hop(k, TUTORIAL_EXIT);
    walk(k);
    expect(tutorialView(k).step).toBeNull();
    // The road back is one-way: put the player at the gate to look at the floor again.
    patchWorld(k, (w) => {
      w.spot = 'f0_gate';
    });
    const body = render(MapCard).body;
    expect(body).not.toContain('tutorial-target');
    expect(body).not.toContain('beacon-text');
    const exit = /<text\b[^>]*aria-label="Travel toward Threshold"[^>]*>/.exec(body)?.[0] ?? '';
    expect(exit).not.toBe('');
    expect(exit).toMatch(/class="[^"]*\bexit\b/);
  });
});

describe('the activity row keeps a button’s height (a U0 defect, fixed in U8)', () => {
  it('reserves the height Button.svelte draws: its padding, one line and its border, at least --tap', () => {
    const button = readFileSync('src/ui/components/Button.svelte', 'utf8');
    expect(button).toContain('min-height: var(--tap);');
    expect(button).toContain('padding: var(--space-2) var(--space-4);');
    // A 1px edge in the clickable edge colour (UI port U9b).
    expect(button).toContain('border: 1px solid var(--edge);');
    const location = readFileSync('src/systems/world/LocationPanel.svelte', 'utf8');
    // UI port U9e: the row sits in a box of two such buttons in every state (tests/reservedBoxes.test.ts).
    const rule = /\*\/\n {2}\.acts-box \{([^}]*)\}/.exec(location.slice(location.indexOf('<style>')))?.[1] ?? '';
    expect(rule).toContain('--act-h: max(var(--tap), calc(2 * var(--space-2) + 1.4em + 2px));');
    expect(rule).toContain('height: calc(2 * var(--act-h) + var(--space-2));');
    // Iron Threshold: a 0.875rem line at 1.4 and 0.5rem padding is 37.6 px; --tap is 32 px.
    const iron = 2 * 8 + 1.4 * 14 + 2;
    expect(iron).toBeGreaterThan(32);
  });
});

describe('the place row keeps the raid track’s height (a U4 defect, fixed in U8)', () => {
  it('reserves the height RaidTrack.svelte draws: a 12px line at the page’s 1.4, its padding and its border', () => {
    const track = readFileSync('src/systems/combat/RaidTrack.svelte', 'utf8');
    expect(track).toContain('padding: 4px 10px;');
    expect(track).toMatch(/border: 1px solid/);
    expect(track).toContain('font-size: 12px;');
    expect(track).not.toMatch(/line-height/);
    expect(readFileSync('src/ui/tokens.css', 'utf8')).toContain('line-height: 1.4;');
    const location = readFileSync('src/systems/world/LocationPanel.svelte', 'utf8');
    const rule = /\.place-row \{([^}]*)\}/.exec(location.slice(location.indexOf('<style>')))?.[1] ?? '';
    expect(rule).toContain('min-height: calc(1.4 * 12px + 2 * 4px + 2px);');
    // The place line is 1.5rem (24 px in Iron Threshold); the track is 26.8 px.
    expect(1.4 * 12 + 2 * 4 + 2).toBeGreaterThan(24);
  });
});
