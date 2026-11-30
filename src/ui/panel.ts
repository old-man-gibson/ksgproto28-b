import type { Component } from 'svelte';

/**
 * The sections of the navigation. A panel names one in its `group`; a panel
 * with none is listed under "More". A new section is an entry here and in
 * `NAV_GROUPS` (nav.ts); nothing else in the shell changes.
 */
export type PanelGroup = 'world' | 'combat' | 'character' | 'magic' | 'craft' | 'gear' | 'records';

/** What a system's panel.ts default-exports. */
export interface PanelDef {
  /** The system the panel belongs to. Equals the folder name. */
  systemId: string;
  /** Shown in the navigation. */
  title: string;
  component: Component;
  /** Position in the navigation: lower comes first. Default 0. */
  order?: number;
  /** The section of the navigation that lists the panel. Default: "More". */
  group?: PanelGroup;
  /** Whether the navigation lists it now, from the published view. Default: always. */
  shown?: (view: Readonly<Record<string, unknown>>) => boolean;
}

/**
 * What a system's overlay.ts default-exports: a component the shell mounts on
 * every view. `banner` sits above the panel's box, outside the part that
 * scrolls, and takes space while it shows;
 * `modal` covers the page. The component reads the view and decides when it
 * shows.
 */
export interface OverlayDef {
  /** The system the overlay belongs to. Equals the folder name. */
  systemId: string;
  place: 'banner' | 'modal';
  component: Component;
}
