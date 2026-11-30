/**
 * The navigation model: which panels the shell lists and under which section.
 * A pure function of the panel list and the published view, so a test runs it
 * without a browser.
 *
 * The shell shows one tab per section, and inside the open section one tab per
 * panel. A section holds any number of panels, so the panel count can grow
 * without a new row of tabs; a panel without a `group` lands in "More".
 */
import type { IconName } from './icons';
import type { PanelDef, PanelGroup } from './panel';

export interface NavGroup {
  id: PanelGroup | 'more';
  label: string;
  icon: IconName;
}

/** The sections in the order the navigation lists them. */
export const NAV_GROUPS: readonly NavGroup[] = [
  { id: 'world', label: 'World', icon: 'world' },
  { id: 'combat', label: 'Combat', icon: 'combat' },
  { id: 'character', label: 'Character', icon: 'character' },
  { id: 'magic', label: 'Magic', icon: 'magic' },
  { id: 'craft', label: 'Craft', icon: 'craft' },
  { id: 'gear', label: 'Gear', icon: 'gear' },
  { id: 'records', label: 'Records', icon: 'records' },
];

/** The section of a panel without a group, and of one whose group is not in NAV_GROUPS. Listed last. */
export const MORE_GROUP: NavGroup = { id: 'more', label: 'More', icon: 'more' };

export interface NavSection {
  group: NavGroup;
  panels: PanelDef[];
}

/**
 * The sections that hold at least one panel shown now, in order, with their
 * panels in panel order. A panel whose `shown` says no is left out; a section
 * left empty is left out with it.
 */
export function navSections(panels: readonly PanelDef[], view: Readonly<Record<string, unknown>>): NavSection[] {
  const known = new Map(NAV_GROUPS.map((group) => [group.id as string, group]));
  const sections = new Map<string, NavSection>();
  for (const panel of panels) {
    if (panel.shown && !panel.shown(view)) continue;
    const group = (panel.group && known.get(panel.group)) || MORE_GROUP;
    const section = sections.get(group.id) ?? { group, panels: [] };
    section.panels.push(panel);
    sections.set(group.id, section);
  }
  const order = [...NAV_GROUPS.map((group) => group.id as string), MORE_GROUP.id];
  return order.flatMap((id) => sections.get(id) ?? []);
}

/**
 * The sections with only the panels `ids` names (system ids), in the same
 * order; a section left empty is left out. Floor 0's tutorial lists the
 * panels its steps have named so far (`systems/tutorial/focus.ts`).
 */
export function onlyPanels(sections: readonly NavSection[], ids: ReadonlySet<string>): NavSection[] {
  return sections.flatMap((section) => {
    const panels = section.panels.filter((panel) => ids.has(panel.systemId));
    return panels.length ? [{ group: section.group, panels }] : [];
  });
}

/** One panel is no choice: the navigation is drawn with the second (the old `navListShown`). */
export function navListShown(sections: readonly NavSection[]): boolean {
  return sections.reduce((n, section) => n + section.panels.length, 0) > 1;
}

/** The panel to show: the chosen one if it is listed, else the first panel of the first section. */
export function pickPanel(sections: readonly NavSection[], chosen: string): PanelDef | undefined {
  const all = sections.flatMap((section) => section.panels);
  return all.find((panel) => panel.systemId === chosen) ?? all[0];
}

/** The section a panel is listed in. */
export function sectionOf(sections: readonly NavSection[], panel: PanelDef | undefined): NavSection | undefined {
  return sections.find((section) => section.panels.some((p) => p.systemId === panel?.systemId));
}
