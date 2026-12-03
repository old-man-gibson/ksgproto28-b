/**
 * The map card keeps what the player picked while the world moves. Found in
 * UI port U9h: on the royale field a row picked in the map's tower list was
 * dropped at the next tick, so its ride button (the forfeit to the Foot,
 * pressed twice) could not be reached while the game ran; paused, the pick
 * held.
 *
 * Cause: the card's reset effect read `view.spot.id`. Svelte tracks the
 * signal read, `view`, not the field: the world's view is a new object at
 * every publish while the world moves (a walk or a ride, the royale field),
 * so the effect ran again at every tick. The old build's effect read
 * `gs.spot` alone, a field of its state proxy, tracked by itself (old
 * `ui/MapCard.svelte`). The stop detail's refusal line had the same fault:
 * its reset read `stop?.key`, and `stop` is a new object at every publish.
 *
 * A server render runs no effect and the tests have no DOM, so the effects
 * are checked in the source, as `tests/reservedBoxes.test.ts` does. The
 * browser check is in docs/UI.md section 6 (the row of branch
 * `fix-map-pick`).
 */
import { describe, expect, it } from 'vitest';
import { readText } from './helpers';

const CARD = 'src/systems/atlas/MapCard.svelte';
const DETAIL = 'src/systems/atlas/StopDetail.svelte';
const SECTION = 'src/systems/atlas/TowerSection.svelte';

/** What each effect names at its head (`void x;`): the values it runs again on. */
function effectKeys(source: string): string[] {
  return [...source.matchAll(/\$effect(?:\.pre)?\(\(\) => \{\n((?: *void [^;\n]+;\n)+)/g)].flatMap((m) =>
    [...m[1].matchAll(/void ([^;\n]+);/g)].map((k) => k[1]),
  );
}

describe('the map card keeps what the player picked while the world moves (found in UI port U9h)', () => {
  it('the row picked holds until the player stands on another stop: the reset reads the spot id, a string', () => {
    const card = readText(CARD);
    expect(card).toContain('const hereId = $derived(view.spot.id);');
    expect(card).toMatch(
      /\n {2}\$effect\(\(\) => \{\n {4}void hereId;\n {4}untrack\(\(\) => \{\n {6}areaOverride = null;\n {6}picked = null;\n {4}\}\);\n {2}\}\);\n/,
    );
  });

  it('setting out, retargeting or arriving puts the map back on the focus and keeps the row picked (the old rule)', () => {
    const card = readText(CARD);
    expect(card).toContain('const endId = $derived(chart.journey ? (chart.journey.plan.at(-1) ?? chart.journey.to) : null);');
    expect(card).toMatch(
      /\n {2}\$effect\(\(\) => \{\n {4}void endId;\n {4}untrack\(\(\) => \{\n {6}regionOverride = null;\n {6}areaOverride = null;\n {4}\}\);\n {2}\}\);\n/,
    );
  });

  it('a refusal on the stop detail stays until another stop is picked: the reset reads the stop key, a string', () => {
    const detail = readText(DETAIL);
    expect(detail).toContain('const stopKey = $derived(stop?.key ?? null);');
    expect(detail).toMatch(/\n {2}\$effect\(\(\) => \{\n {4}void stopKey;\n {4}refused = null;\n {2}\}\);\n/);
  });

  it('every effect of the card, its tower list and its stop detail runs again on a value of its own, never on a field of a view or a prop', () => {
    const keys: Record<string, string[]> = {};
    for (const file of [CARD, DETAIL, SECTION]) {
      const source = readText(file);
      keys[file] = effectKeys(source);
      for (const key of keys[file]) {
        // A field read (`view.spot.id`, `stop?.key`) tracks the object, which is new at every publish.
        expect(key, `${file}: void ${key}`).toMatch(/^[A-Za-z_$][\w$]*$/);
        // The name is a $derived of the file's own: Svelte runs its readers again only when its value changes.
        expect(source, `${file}: ${key}`).toMatch(new RegExp(`\\n {2}const ${key.replace(/\$/g, '\\$')} = \\$derived\\b`));
      }
    }
    expect(keys).toEqual({
      [CARD]: ['hereId', 'endId', 'shownRegion', 'shownArea', 'mapOpen'],
      [DETAIL]: ['stopKey'],
      [SECTION]: ['hereKey'],
    });
  });
});
