/**
 * Drawn maps by region id (docs/TILEMAPS.md of the old repository). A region
 * listed here is painted from tiles under its pins; a region not listed keeps
 * the diagram. A map file holds tile indexes into named sheets and no pixels;
 * the sheets are licensed art under `src/assets/licensed/tilemaps/`, absent
 * from git. Without them the diagram shows.
 */
import HOLDING_LEVEL_MAP from './holding_level.map.json';
import type { TileMapDef } from './types';

export type { TileMapDef } from './types';

export const TILEMAPS: Record<string, TileMapDef> = {
  holding_level: HOLDING_LEVEL_MAP as TileMapDef,
};

/** Pack key to the pack's folder under `src/assets/licensed/tilemaps/` (old `sheets.gen.ts`). */
const PACKS: Record<string, string> = {
  cemetery: 'EPIC RPG World Pack - Cemetery V 1.6',
  old_prison: 'EPIC RPG World Pack - Old Prison V1.7.1',
};

/** A sheet key (`<pack>/<path in the pack>`) as a path under `src/assets/licensed/`, or null for an unknown pack. */
export function sheetPath(key: string): string | null {
  const slash = key.indexOf('/');
  const pack = PACKS[key.slice(0, slash)];
  return pack ? `tilemaps/${pack}/${key.slice(slash + 1)}` : null;
}
