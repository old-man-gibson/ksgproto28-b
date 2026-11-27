/**
 * The Quests panel's go links (UI port U1, old `ui/panels/QuestsPanel.svelte`
 * with `ui/lib/GoButton.svelte`, docs/NAVIGATION.md section 5 of the old
 * repository): the giver of an active quest and each unfinished objective get
 * a Go button when the place is in a mapped region (the city), or anywhere
 * with the Wayfinding boon. Rendered on the server; the button sends the walk.
 */
import { render } from 'svelte/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Command, Kernel } from '../src/kernel';
import QuestsPanel from '../src/systems/quests/QuestsPanel.svelte';
import { acceptQuest } from '../src/systems/quests';
import { NPCS } from '../src/systems/npcs';
import { AREAS, SPOTS, travelTo } from '../src/systems/world';
import { discover, gameAt, worldOf } from './worldHelpers';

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

beforeEach(() => {
  page.kernel = null;
});

describe('go links on the Quests panel', () => {
  it('links the town objectives of an active quest, and the button walks', () => {
    const k = gameAt(3, 'ascent_foot');
    // The city is mapped: standing in it, every place of it is on the map.
    discover(k, ...Object.values(SPOTS).filter((s) => AREAS[s.areaId].regionId === 'threshold').map((s) => s.id));
    page.kernel = k;
    expect(k.dispatch(acceptQuest({ quest: 'faces_of_threshold' })).ok).toBe(true);
    const html = render(QuestsPanel).body;
    const smith = NPCS.master_smith.spotId;
    // The objective "meet the smith" is at the Forges, in the city: a link with its time.
    expect(html).toContain(`data-testid="go-${smith}"`);
    // Svelte's block markers (`<!--[-1-->`) may stand between the tag and the label.
    expect(html).toMatch(new RegExp(`data-testid="go-${smith}"[^>]*>(?:\\s|<!--[^>]*-->)*🥾 Go · \\d+s`));
    // The giver stands here: a link that says so and is disabled.
    expect(html).toMatch(new RegExp(`disabled[^>]*data-testid="go-${NPCS.warden_of_the_foot.spotId}"|data-testid="go-${NPCS.warden_of_the_foot.spotId}"[^>]*disabled`));
    expect(k.dispatch(travelTo({ to: smith })).ok).toBe(true);
    expect(worldOf(k).travel).not.toBeNull();
  });

  it('links no place outside the city without the Wayfinding boon', () => {
    const k = gameAt(3, NPCS.f11_factor.spotId);
    page.kernel = k;
    expect(k.dispatch(acceptQuest({ quest: 'f11_join_merchants' })).ok).toBe(true);
    expect(render(QuestsPanel).body).not.toContain('data-testid="go-');
  });
});
