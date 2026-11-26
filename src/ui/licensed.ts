/**
 * Licensed art: battler portraits, item and glyph icons, tile sheets. The
 * files live under `src/assets/licensed/`, which git ignores (CLAUDE.md, the
 * public repository rule). A checkout without the folder builds and runs:
 * every glob below is empty, every lookup answers null, and the UI shows the
 * emoji, no portrait and no tile sheet.
 *
 * Layout of the folder (the old build's `src/assets/` paths, under
 * `licensed/`, so the old manifest and sheet paths hold as they are):
 *
 * - `enemies/<file>.png`: battler portraits, named by a monster's `art`.
 * - `packs/<source>/...`: icon files, named by `src/ui/icons/manifest.json`.
 * - `tilemaps/<pack>/...`: tile sheets of the drawn maps (UI port U1).
 * - `iron-r64/`: the Iron Threshold theme's frame, ground and fonts
 *   (`src/ui/art.ts`).
 *
 * Every file in these folders is a build input. Copy only the files the game
 * names (docs/SETUP.md).
 */

/** Battler portraits: path to URL. */
const ENEMIES = import.meta.glob('../assets/licensed/enemies/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

/** Icon files: path to URL. */
const PACKS = import.meta.glob('../assets/licensed/packs/**/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

/** Tile sheets: path to a loader of the URL. Loaded when a map asks. */
const SHEETS = import.meta.glob('../assets/licensed/tilemaps/**/*.png', {
  query: '?url',
  import: 'default',
}) as Record<string, () => Promise<string>>;

const ROOT = '../assets/licensed/';

/** File name to URL, from a glob keyed by path. */
function byFileName(files: Record<string, string>): Map<string, string> {
  return new Map(Object.entries(files).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1), url]));
}

const ENEMY_BY_FILE = byFileName(ENEMIES);

/**
 * The portrait URL of a monster's `art` file name, or null when the monster
 * names none or the file is not on disk. `files` replaces the glob in tests.
 */
export function enemyArtUrl(file: string | null | undefined, files?: Record<string, string>): string | null {
  if (!file) return null;
  const table = files ? byFileName(files) : ENEMY_BY_FILE;
  return table.get(file) ?? null;
}

/**
 * The URL of an icon file, by its path under `src/assets/licensed/` as the
 * manifest writes it (`packs/clockwork-raven/64x64/c22.png`), or null.
 */
export function packFileUrl(path: string, files: Record<string, string> = PACKS): string | null {
  return files[ROOT + path] ?? null;
}

/**
 * The URL of a tile sheet, by its path under `src/assets/licensed/`
 * (`tilemaps/<pack>/Tilesets/<file>.png`), or null when the file is absent.
 */
export async function tileSheetUrl(path: string, files: Record<string, () => Promise<string>> = SHEETS): Promise<string | null> {
  const load = files[ROOT + path];
  return load ? load() : null;
}

/**
 * Whether a tile sheet is on disk, by its path under `src/assets/licensed/`.
 * Known at once, before any sheet loads: the map lays out a drawn region as a
 * picture only when its sheets are there.
 */
export function tileSheetPresent(path: string, files: Record<string, () => Promise<string>> = SHEETS): boolean {
  return ROOT + path in files;
}

/** What the folder holds, for the dev log and the tests. */
export function licensedArtFound(): { enemies: number; icons: number; sheets: number } {
  return { enemies: ENEMY_BY_FILE.size, icons: Object.keys(PACKS).length, sheets: Object.keys(SHEETS).length };
}
