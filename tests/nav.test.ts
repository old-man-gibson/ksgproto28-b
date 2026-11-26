/**
 * The navigation model of the shell (`src/ui/nav.ts`): sections, panels in
 * sections, and room for panels that do not exist yet.
 */
import { describe, expect, it } from 'vitest';
import { MORE_GROUP, NAV_GROUPS, navSections, pickPanel, sectionOf } from '../src/ui/nav';
import type { PanelDef, PanelGroup } from '../src/ui/panel';
import { panels } from '../src/systems/panels';

const stub = (systemId: string, group?: PanelGroup, extra: Partial<PanelDef> = {}): PanelDef => ({
  systemId,
  title: systemId,
  component: (() => {}) as unknown as PanelDef['component'],
  group,
  ...extra,
});

describe('navSections', () => {
  it('lists the sections in the order of NAV_GROUPS, the panels in the order given', () => {
    const list = [stub('b', 'combat'), stub('a', 'world'), stub('c', 'world'), stub('d', 'records')];
    const sections = navSections(list, {});
    expect(sections.map((s) => s.group.id)).toEqual(['world', 'combat', 'records']);
    expect(sections[0].panels.map((p) => p.systemId)).toEqual(['a', 'c']);
  });

  it('puts a panel with no group, and a group the list does not know, under More, last', () => {
    const sections = navSections([stub('x'), stub('y', 'world'), stub('z', 'nowhere' as PanelGroup)], {});
    expect(sections.map((s) => s.group.id)).toEqual(['world', MORE_GROUP.id]);
    expect(sections[1].panels.map((p) => p.systemId)).toEqual(['x', 'z']);
  });

  it('leaves out a panel whose shown() says no, and a section left empty', () => {
    const list = [stub('a', 'world'), stub('b', 'magic', { shown: (view) => view.open === true })];
    expect(navSections(list, {}).map((s) => s.group.id)).toEqual(['world']);
    expect(navSections(list, { open: true }).map((s) => s.group.id)).toEqual(['world', 'magic']);
  });

  it('holds any number of panels without adding a section', () => {
    const many = Array.from({ length: 60 }, (_, i) => stub(`p${i}`, (['world', 'craft', 'records'] as const)[i % 3]));
    const sections = navSections(many, {});
    expect(sections.length).toBe(3);
    expect(sections.flatMap((s) => s.panels).length).toBe(60);
  });
});

describe('pickPanel and sectionOf', () => {
  const sections = navSections([stub('a', 'world'), stub('b', 'combat'), stub('c', 'combat')], {});

  it('picks the chosen panel, else the first of the first section', () => {
    expect(pickPanel(sections, 'c')?.systemId).toBe('c');
    expect(pickPanel(sections, 'gone')?.systemId).toBe('a');
    expect(pickPanel(sections, '')?.systemId).toBe('a');
    expect(pickPanel([], 'a')).toBeUndefined();
  });

  it('finds the section of a panel', () => {
    expect(sectionOf(sections, pickPanel(sections, 'c'))?.group.id).toBe('combat');
    expect(sectionOf(sections, undefined)).toBeUndefined();
  });
});

describe('the registered panels', () => {
  it('every panel is in a section, and only the Counter demo is under More', () => {
    const all = navSections(
      panels.map((p) => ({ ...p, shown: undefined })),
      {},
    );
    expect(all.flatMap((s) => s.panels).length).toBe(panels.length);
    const more = all.find((s) => s.group.id === MORE_GROUP.id)?.panels.map((p) => p.systemId) ?? [];
    expect(more).toEqual(['counter']);
  });

  it('every group a panel names is a section of the navigation', () => {
    const known = new Set<string>(NAV_GROUPS.map((g) => g.id));
    for (const panel of panels) if (panel.group) expect(known.has(panel.group), panel.systemId).toBe(true);
  });
});
