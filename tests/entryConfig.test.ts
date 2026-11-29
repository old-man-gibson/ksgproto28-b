/**
 * UI port U7: the entry config window (old `ui/lib/EntryConfigModal.svelte`),
 * the trigger picker it edits with (old `core/systems/triggers.ts`
 * `TRIGGER_SUBJECTS`, `visibleTriggerSubjects`, `opsFor`,
 * `describeCondition`), the controls that open it (the Active Skills card's
 * ⚙, the planner's ⚙ and its head), and the tag picker (old
 * `ui/lib/TagPicker.svelte`) on the divine shelf and the Bestiary. Rendered
 * on the server as `tests/magicPanels.test.ts` does.
 */
import { render } from 'svelte/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Command, Kernel } from '../src/kernel';
import BestiaryPanel from '../src/systems/bestiary/BestiaryPanel.svelte';
import ActiveSkills from '../src/systems/combat/ActiveSkills.svelte';
import EntryConfig from '../src/systems/combat/EntryConfig.svelte';
import { setTrigger } from '../src/systems/combat';
import DivinePanel from '../src/systems/divine/DivinePanel.svelte';
import { MARTIAL_UNLOCK, TECHNIQUE_LIST } from '../src/systems/martial';
import MartialPlanner from '../src/systems/martial/MartialPlanner.svelte';
import { plannerPrefs } from '../src/systems/martial/plannerPrefs.svelte';
import { RESOURCE_LIST } from '../src/systems/resources';
import TagPicker from '../src/ui/components/TagPicker.svelte';
import { describeCondition, freshCondition, opsFor, triggerLine, TRIGGER_EVENT_LIST, visibleTriggerSubjects } from '../src/ui/triggerPicker';
import { inscribe, learn } from './combatHelpers';
import { makeGame, patch } from './helpers';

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

const none = { knowsTechnique: () => false };

describe('the trigger picker (old core/systems/triggers.ts)', () => {
  it('offers the pools first, then the fixed subjects in the old order, then the techniques known', () => {
    const ids = visibleTriggerSubjects(none).map((s) => s.id);
    expect(ids.slice(0, RESOURCE_LIST.length)).toEqual(RESOURCE_LIST.map((r) => `player.${r.id}Pct`));
    expect(ids.slice(RESOURCE_LIST.length)).toEqual([
      'player.status',
      'player.statusCount',
      'enemy.status',
      'enemy.statusCount',
      'enemy.hpPct',
      'enemy.level',
      'enemy.count',
      'combat.position',
      'style.active',
      'style.selected',
      'enemy.tier',
      'enemy.rarity',
      'enemy.damageType',
      'enemy.range',
      'enemy.castSchool',
      'enemy.castElement',
      'enemy.bar',
    ]);
    // A technique not learned is not offered: asking after it would spoil it.
    const known = visibleTriggerSubjects({ knowsTechnique: (id) => id === TECHNIQUE_LIST[0].id }).map((s) => s.id);
    expect(known[known.length - 1]).toBe(`technique.${TECHNIQUE_LIST[0].id}`);
  });

  it('the operators of a kind, a fresh condition, and the events in the old order', () => {
    expect(opsFor('number')).toEqual(['>=', '<=', '>', '<', '==']);
    expect(opsFor('enum')).toEqual(['is', 'isNot']);
    expect(freshCondition('enemy.hpPct')).toEqual({ subject: 'enemy.hpPct', op: '>=', value: 50 });
    expect(freshCondition('enemy.range')).toEqual({ subject: 'enemy.range', op: 'is', value: 'melee' });
    expect(TRIGGER_EVENT_LIST.map((e) => e.name)).toEqual([
      'On being hit',
      'On landing a crit',
      'On parrying a blow',
      'On dodging an attack',
      'On grazing a miss',
      'On encounter start',
      'On an enemy casting',
    ]);
  });

  it('a condition in words: a pool by its name, an enum by its option, a technique by its glyph', () => {
    const hp = RESOURCE_LIST[0];
    expect(describeCondition({ subject: `player.${hp.id}Pct`, op: '<=', value: 30 })).toBe(`Your ${hp.name} <= 30%`);
    expect(describeCondition({ subject: 'enemy.range', op: 'isNot', value: 'ranged' })).toBe('Enemy Reach is not 🏹 Ranged');
    const t = TECHNIQUE_LIST[0];
    expect(describeCondition({ subject: `technique.${t.id}`, op: 'is', value: 'ready' })).toBe(`${t.icon} ${t.name} is Ready`);
    expect(triggerLine({ event: 'onCrit', conditions: [] })).toBe('On landing a crit');
  });
});

describe('the entry config window (old EntryConfigModal)', () => {
  it('a prepared spell: what it is, its cost line, and the editor', () => {
    const g = makeGame({ seed: 2 });
    const id = inscribe(g, { school: 'arcane', words: ['fire', 'pierce'] });
    page.kernel = g;
    const body = render(EntryConfig, { props: { id, onclose: () => {} } }).body;
    expect(body).toContain('— prepared spell');
    expect(body).toMatch(/💧\d+ · ⟳ \d+s/);
    expect(body).toContain('Enabled');
    expect(body).toContain('— any time —');
    expect(body).toContain('+ Add condition');
  });

  it('a technique: its reflex, its reps and drill, its conditions in the editor', () => {
    const g = makeGame({ seed: 2 });
    learn(g, 'sidestep', 'canonical', 12);
    patch(g, (s) => {
      s.counters.counts[MARTIAL_UNLOCK] = 1;
    });
    expect(g.dispatch(setTrigger({ id: 'technique:sidestep', trigger: { conditions: [{ subject: 'enemy.hpPct', op: '<', value: 40 }] } })).ok).toBe(true);
    page.kernel = g;
    const body = render(EntryConfig, { props: { id: 'technique:sidestep', onclose: () => {} } }).body;
    expect(body).toContain('— technique');
    expect(body).toContain('⚡ Built-in reflex: On being hit — yours');
    expect(body).toContain('12 reps');
    expect(body).toMatch(/>(🏋️ Drilling|Drill)<\/button>/);
    expect(body).toContain('Saved plans remember these conditions — see Loadouts.');
    // The condition's row: its subject named, its operator, its number and unit.
    expect(body).toContain('>Enemy HP</option>');
    expect(body).toMatch(/<input type="number"[^>]*value="40"/);
    expect(body).toContain('>%</span>');
  });

  it("the body's tool: the card lines and where it comes from", () => {
    const g = makeGame({ seed: 2 });
    patch(g, (s) => {
      s.mutagens.chromosome.main = { id: 'asurendra_vashkara', quality: 'c' };
    });
    page.kernel = g;
    const body = render(EntryConfig, { props: { id: 'gene', onclose: () => {} } }).body;
    expect(body).toContain('Your telekinetic weapons make');
    expect(body).toMatch(/From your chromosome · ⟳ \d+s/);
  });
});

describe('the controls that open it', () => {
  it('each Active Skills card has its own ⚙, since a click on the name opens the card', () => {
    const g = makeGame({ seed: 2 });
    inscribe(g, { school: 'arcane', words: ['fire', 'pierce'] });
    page.kernel = g;
    const body = render(ActiveSkills).body;
    expect(body).toMatch(/aria-label="Configure [^"]+" title="When should this fire\?"/);
  });

  it("the planner's head says ⚙ configures, and each plan row has one", () => {
    const g = makeGame({ seed: 2 });
    learn(g, 'sidestep', 'canonical', 12);
    patch(g, (s) => {
      s.counters.counts[MARTIAL_UNLOCK] = 1;
    });
    page.kernel = g;
    plannerPrefs.open = true;
    const body = render(MartialPlanner).body;
    plannerPrefs.open = false;
    expect(body).toContain('— priority: top first · ⚙ configures');
    expect(body).toContain('title="When should this fire?">⚙</button>');
  });
});

describe('the tag picker (old TagPicker)', () => {
  const options = [
    { id: 'a', name: 'Alpha', icon: '🅰️' },
    { id: 'b', name: 'Beta', icon: '🅱️' },
    { id: 'c', name: 'Gamma', icon: '🇬' },
    { id: 'd', name: 'Delta', icon: '🇩' },
  ];
  const head = (selected: string[]) => render(TagPicker, { props: { label: 'Axis', options, selected, onchange: () => {} } }).body;

  it('closed, it reads Any, the picked glyphs, the one name, or how many', () => {
    expect(head([])).toContain('>Any</span>');
    expect(head(['a'])).toContain('🅰️</span>');
    expect(head(['a'])).toContain('>Alpha</span>');
    expect(head(['a', 'b'])).not.toContain('>Alpha</span>');
    expect(head(['a', 'b', 'c', 'd'])).toContain('4 picked');
    expect(head([])).toContain('aria-expanded="false"');
  });

  it('the divine shelf folds each axis into one, in the old order', () => {
    page.kernel = makeGame({ seed: 1 });
    const body = render(DivinePanel).body;
    const labels = ['Worship', 'Pantheon', 'Nature', 'Alignment', 'Temperament', 'Domain'].filter((n) => body.includes(`class="label svelte-`) && body.includes(`>${n}</span>`));
    expect(labels.length).toBeGreaterThan(0);
    const at = labels.map((n) => body.indexOf(`>${n}</span>`));
    expect([...at].sort((x, y) => x - y)).toEqual(at);
    expect(body).not.toContain('class="fchip');
  });

  it('the Bestiary folds each category into one, with the old search box', () => {
    page.kernel = makeGame({ seed: 1 });
    const body = render(BestiaryPanel).body;
    expect(body).toContain('placeholder="Search name or tag…"');
    expect(body).toContain('>Material</span>');
    expect(body).not.toContain('Tags (');
  });
});
