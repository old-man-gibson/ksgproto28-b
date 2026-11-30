import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { closeTopOverlay, LAYER, onOverlayKey, overlayCount, pushOverlay } from '../src/ui/overlays';

/**
 * The overlay stack of UI port U7c (`src/ui/overlays.ts`), the old
 * `ui/lib/overlays.ts`: Escape closes the topmost overlay, by layer, then by
 * arrival. The order cases are the old `tests/pickOverlays.dom.test.ts` and
 * `tests/overlays.dom.test.ts` without a DOM (kernel decision 18): an entry
 * stands for the picker, the log drawer or a window that holds play. A card,
 * a tag list and a window stop Escape before the window's listener; that and
 * the components' wiring are checked in a browser (docs/UI.md, U7c). The
 * source cases hold each component to its layer, as the old
 * `tests/overlayLayers.test.ts` did.
 */

const leaves: (() => void)[] = [];
/** Join as an overlay whose close records `name` and leaves, as a component's close unmounts it. */
function open(layer: number, name: string, closed: string[]): () => void {
  const leave = pushOverlay(layer, () => {
    closed.push(name);
    leave();
  });
  leaves.push(leave);
  return leave;
}
const escape = () => onOverlayKey({ key: 'Escape' });

afterEach(() => {
  for (const leave of leaves.splice(0)) leave();
  expect(overlayCount()).toBe(0);
});

describe('Escape closes the topmost overlay', () => {
  it('an open picker closes, and the next Escape finds nothing', () => {
    const closed: string[] = [];
    open(LAYER.page, 'picker', closed);
    escape();
    expect(closed).toEqual(['picker']);
    expect(overlayCount()).toBe(0);
    expect(closeTopOverlay()).toBe(false);
  });

  it('the log drawer opened over a picker closes first, the picker on the next Escape', () => {
    const closed: string[] = [];
    open(LAYER.page, 'picker', closed);
    open(LAYER.drawer, 'drawer', closed);
    escape();
    expect(closed).toEqual(['drawer']);
    escape();
    expect(closed).toEqual(['drawer', 'picker']);
  });

  it('a picker opened while the drawer is open goes under it: the layer before arrival', () => {
    const closed: string[] = [];
    open(LAYER.drawer, 'drawer', closed);
    open(LAYER.page, 'picker', closed);
    escape();
    expect(closed).toEqual(['drawer']);
  });

  it('two picks on one layer (a socket picker, then the culture bench picker): the later one closes first', () => {
    const closed: string[] = [];
    open(LAYER.page, 'socket', closed);
    open(LAYER.page, 'bench', closed);
    escape();
    expect(closed).toEqual(['bench']);
    escape();
    expect(closed).toEqual(['bench', 'socket']);
  });

  it('a window that holds play takes the Escape and closes nothing under it; once it leaves, Escape reaches the picker', () => {
    const closed: string[] = [];
    open(LAYER.page, 'picker', closed);
    const leaveHold = pushOverlay(LAYER.hold, null);
    leaves.push(leaveHold);
    expect(closeTopOverlay()).toBe(true);
    escape();
    expect(closed).toEqual([]);
    leaveHold();
    escape();
    expect(closed).toEqual(['picker']);
  });

  it('a picker closed by its own button leaves the stack: the next Escape closes the drawer under it, not a ghost', () => {
    const closed: string[] = [];
    open(LAYER.drawer, 'drawer', closed);
    const leavePicker = open(LAYER.page, 'picker', closed);
    open(LAYER.drawer, 'drawer 2', closed);
    leavePicker();
    escape();
    expect(closed).toEqual(['drawer 2']);
    escape();
    expect(closed).toEqual(['drawer 2', 'drawer']);
    expect(overlayCount()).toBe(0);
  });

  it('other keys do nothing; leaving twice is safe', () => {
    const closed: string[] = [];
    const leave = open(LAYER.page, 'picker', closed);
    onOverlayKey({ key: 'Enter' });
    onOverlayKey({ key: 'Esc' });
    expect(closed).toEqual([]);
    leave();
    leave();
    expect(overlayCount()).toBe(0);
  });

  it('the layers keep the old order: a pick under the drawer, the drawer under a window that holds play', () => {
    expect(LAYER.page).toBeLessThan(LAYER.drawer);
    expect(LAYER.drawer).toBeLessThan(LAYER.hold);
  });
});

describe('who joins the stack', () => {
  const read = (file: string) => readFileSync(file, 'utf8');
  const PICKERS = [
    'src/systems/alchemy/AlchemyPanel.svelte',
    'src/systems/cooking/KitchenPanel.svelte',
    'src/systems/runecarving/RunesPanel.svelte',
    'src/systems/mutagens/ChromosomePanel.svelte',
  ];

  it('each craft picker joins the page layer while it is open, and no such panel reads Escape itself', () => {
    for (const file of PICKERS) {
      const source = read(file);
      expect(source, file).toContain('pushOverlay(LAYER.page, () => (picking = null))');
      // The join reads a boolean: moving the pick to another slot does not join again.
      expect(source, file).toContain('const pickerOpen = $derived(picking !== null);');
      expect(source, file).not.toMatch(/key\s*[!=]==?\s*['"]Escape['"]/);
      expect(source, file).not.toContain('<svelte:window onkeydown');
    }
    // The Chromosome board's culture bench, the old refining bench, joins too.
    expect(read('src/systems/mutagens/ChromosomePanel.svelte')).toContain('pushOverlay(LAYER.page, () => (benchPicking = false))');
  });

  it('the log drawer joins the drawer layer for its life and reads no Escape itself', () => {
    const source = read('src/ui/LogDrawer.svelte');
    expect(source).toContain('onMount(() => pushOverlay(LAYER.drawer, close))');
    expect(source).not.toMatch(/key\s*[!=]==?\s*['"]Escape['"]/);
  });

  it('the windows that hold play join with no close, so Escape does nothing on them', () => {
    for (const file of [
      'src/systems/training/DareModal.svelte',
      'src/systems/facet/FacetOverlay.svelte',
      'src/systems/prestige/ReviewOverlay.svelte',
    ]) {
      expect(read(file), file).toContain('pushOverlay(LAYER.hold, null)');
    }
  });

  it('a card, a tag list and a window stop Escape where they read it, so nothing on the stack takes the same press', () => {
    const tip = read('src/ui/components/Tip.svelte');
    expect(tip).toContain("window.addEventListener('keydown', key, true)");
    expect(tip).toContain('event.stopPropagation();');
    const tags = read('src/ui/components/TagPicker.svelte');
    expect(tags).toContain("window.addEventListener('keydown', key, true)");
    expect(tags).toContain('event.stopPropagation();');
    const modal = read('src/ui/components/Modal.svelte');
    expect(modal).toMatch(/if \(event\.key === 'Escape'\) \{\s*\/\/[^\n]*\n\s*event\.stopPropagation\(\);/);
  });
});
