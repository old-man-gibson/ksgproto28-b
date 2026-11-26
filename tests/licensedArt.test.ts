/**
 * The art loader (`src/ui/licensed.ts`) and the icon set (`src/ui/icons/`),
 * UI port U0. The glyph table and manifest cases are the old
 * `tests/icons.test.ts`, changed only where the call shape changed. The
 * files are licensed and gitignored, so a check of the files on disk runs
 * only where `src/assets/licensed/` holds them, and the lookups are tested
 * with stand-in tables.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MONSTER_LIST } from '../src/systems/monsters';
import { SLOT_IDS } from '../src/systems/items';
import { bareGlyph, GLYPH_ART, glyphName, hasUndrawn, splitGlyphs } from '../src/ui/icons/glyphs';
import { artName, artUrl, ICON_MANIFEST, iconUrl } from '../src/ui/icons/iconArt';
import { FLOATING_SLOT_ART, SLOT_ART } from '../src/ui/icons/slotArt';
import { enemyArtUrl, licensedArtFound, packFileUrl, tileSheetUrl } from '../src/ui/licensed';

const LICENSED = 'src/assets/licensed';
const HAVE_ICONS = existsSync(join(LICENSED, 'packs'));
const HAVE_ENEMIES = existsSync(join(LICENSED, 'enemies'));

/** Every `art` a content record names, outside the monsters (whose `art` is a portrait file). */
function contentArt(): { file: string; id: string; art: string }[] {
  const out: { file: string; id: string; art: string }[] = [];
  for (const system of readdirSync('src/systems')) {
    const dir = join('src/systems', system, 'content');
    if (system === 'monsters' || !existsSync(dir)) continue;
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
      const records = JSON.parse(readFileSync(join(dir, file), 'utf8')) as { id: string; art?: unknown }[];
      for (const r of records) if (typeof r.art === 'string') out.push({ file: `${system}/${file}`, id: r.id, art: r.art });
    }
  }
  return out;
}

describe('icons: manifest and content', () => {
  it('every art a record declares is a name in the manifest, and none is empty', () => {
    const arts = contentArt();
    expect(arts.length).toBeGreaterThan(100);
    for (const { file, id, art } of arts) {
      expect(art, `${file} ${id}`).not.toBe('');
      expect(ICON_MANIFEST[art], `${file} ${id}: '${art}' is not in manifest.json`).toBeDefined();
    }
  });

  it('every equipment slot has an empty-slot ghost in the manifest', () => {
    for (const slot of SLOT_IDS) expect(ICON_MANIFEST[SLOT_ART[slot]], slot).toBeDefined();
    expect(ICON_MANIFEST[FLOATING_SLOT_ART]).toBeDefined();
  });

  it('every manifest file is a path under the licensed folder, in a source folder', () => {
    for (const [name, file] of Object.entries(ICON_MANIFEST)) {
      expect(file, name).toMatch(/^packs\/[a-z-]+\/.+\.png$/);
    }
  });
});

describe('icons: the glyph table', () => {
  it('every glyph names an icon in the manifest', () => {
    for (const [emoji, name] of Object.entries(GLYPH_ART)) {
      expect(ICON_MANIFEST[name], `${emoji}: '${name}' is not in manifest.json`).toBeDefined();
    }
  });

  it('no two keys are one emoji once the variation selector is dropped', () => {
    const bare = Object.keys(GLYPH_ART).map(bareGlyph);
    expect(new Set(bare).size).toBe(bare.length);
  });

  it('matches an emoji with or without its variation selector', () => {
    expect(glyphName('⚔️')).toBe('crossed_swords');
    expect(glyphName('⚔')).toBe('crossed_swords');
    expect(glyphName('a')).toBeUndefined();
  });

  it('splits a string into text and drawn glyphs, and joins back to the input', () => {
    const text = '📦 Loot: 🗡️ Rusty Sword ⚔ x2 ❓';
    const parts = splitGlyphs(text);
    expect(parts.map((p) => ('glyph' in p ? p.name : null)).filter(Boolean)).toEqual(['chest', 'crossed_swords', 'unknown']);
    expect(parts.map((p) => ('glyph' in p ? p.glyph : p.text)).join('')).toBe(text);
    expect(splitGlyphs('plain')).toEqual([{ text: 'plain' }]);
    // A joined sequence is one emoji: the winded face holds a gust and stays whole.
    expect(splitGlyphs('😮‍💨 Winded 💨')).toEqual([{ text: '😮‍💨 Winded ' }, { glyph: '💨', name: 'gust' }]);
    expect(splitGlyphs('')).toEqual([]);
  });

  it('flags a string that holds an emoji the table does not draw', () => {
    expect(hasUndrawn(splitGlyphs('🏆 Achievement: 🥾 Wanderer I!'))).toBe(false);
    expect(hasUndrawn(splitGlyphs('🏆 Achievement: 🧱 Breaker III!'))).toBe(true);
    expect(hasUndrawn(splitGlyphs('no emoji at all, ×2 · 12%'))).toBe(false);
    expect(hasUndrawn(splitGlyphs('😮‍💨 Winded 💨'))).toBe(true);
    expect(hasUndrawn([])).toBe(false);
  });

  it('a def with its own art ignores the glyph table', () => {
    expect(artName({ icon: '⚔️', art: 'tab_combat' })).toBe('tab_combat');
    expect(artName({ icon: '⚔️' })).toBe('crossed_swords');
    expect(artName({ icon: '🗡️' })).toBeUndefined();
    // An empty art is absent: the glyph table answers.
    expect(artName({ icon: '⚔️', art: '' })).toBe('crossed_swords');
  });
});

describe('art loader: lookups', () => {
  const icons = { '../assets/licensed/packs/clockwork-raven/64x64/c22.png': '/a/chest.png' };

  it('an icon resolves through the manifest to its file, and to null without it', () => {
    expect(ICON_MANIFEST.chest).toBe('packs/clockwork-raven/64x64/c22.png');
    expect(artUrl('chest', icons)).toBe('/a/chest.png');
    expect(iconUrl({ icon: '📦' }, icons)).toBe('/a/chest.png');
    expect(artUrl('chest', {})).toBeNull();
    expect(artUrl('no_such_icon', icons)).toBeNull();
    expect(artUrl(undefined, icons)).toBeNull();
    expect(packFileUrl('packs/clockwork-raven/64x64/c22.png', {})).toBeNull();
  });

  it('a portrait resolves by its file name, and to null without it', () => {
    const files = { '../assets/licensed/enemies/Book Monster.png': '/a/book.png' };
    expect(enemyArtUrl('Book Monster.png', files)).toBe('/a/book.png');
    expect(enemyArtUrl('Missing.png', files)).toBeNull();
    expect(enemyArtUrl(undefined, files)).toBeNull();
  });

  it('a tile sheet loads on request, and is null without it', async () => {
    const files = { '../assets/licensed/tilemaps/pack/Tilesets/a.png': async () => '/a/sheet.png' };
    expect(await tileSheetUrl('tilemaps/pack/Tilesets/a.png', files)).toBe('/a/sheet.png');
    expect(await tileSheetUrl('tilemaps/pack/Tilesets/b.png', files)).toBeNull();
  });
});

describe('art loader: files on disk', () => {
  it.skipIf(!HAVE_ICONS)('every manifest file is on disk and resolves (skipped: no src/assets/licensed/packs)', () => {
    for (const [name, file] of Object.entries(ICON_MANIFEST)) {
      expect(existsSync(join(LICENSED, file)), `${name}: ${file}`).toBe(true);
      expect(artUrl(name), name).not.toBeNull();
    }
  });

  it.skipIf(!HAVE_ENEMIES)('every portrait a monster names is on disk and resolves (skipped: no src/assets/licensed/enemies)', () => {
    for (const m of MONSTER_LIST) {
      if (!m.art) continue;
      expect(enemyArtUrl(m.art), `${m.id}: ${m.art}`).not.toBeNull();
    }
  });

  it('the counts match the folders', () => {
    const found = licensedArtFound();
    expect(found.icons > 0).toBe(HAVE_ICONS);
    expect(found.enemies > 0).toBe(HAVE_ENEMIES);
  });
});
