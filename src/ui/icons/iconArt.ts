import { packFileUrl } from '../licensed';
import { glyphName } from './glyphs';
import manifest from './manifest.json';

/**
 * Pixel icons. A def names its art with `art`, a name from `manifest.json`,
 * or leaves it out and takes the drawing the glyph table (`glyphs.ts`) holds
 * for its emoji. The manifest maps the name to a file under
 * `src/assets/licensed/` (`src/ui/licensed.ts`); the manifest is the only
 * part of the art in git. A checkout without the files finds no URL, and the
 * icon falls back to the def's emoji. Port of the old
 * `src/ui/lib/icons/iconArt.ts` without the art pack import (port U10).
 */

/** Icon name to file under `src/assets/licensed/`. */
export const ICON_MANIFEST: Readonly<Record<string, string>> = manifest;

/** URL of a manifest icon, or null when the name is unknown or its file is not on disk. */
export function artUrl(name: string | null | undefined, files?: Record<string, string>): string | null {
  if (!name) return null;
  const file = ICON_MANIFEST[name];
  return file ? packFileUrl(file, files) : null;
}

/**
 * The manifest name a def draws: its own `art`, else the glyph table's entry
 * for its emoji, else none. An empty `art` is absent.
 */
export function artName(def: { icon?: string; art?: string | null }): string | undefined {
  return def.art || (def.icon ? glyphName(def.icon) : undefined);
}

/**
 * The art for a def: its own `art`, then the glyph table, then null (the
 * emoji shows). A def that names an `art` never falls through to the table:
 * if that file is missing, the emoji shows.
 */
export function iconUrl(def: { icon?: string; art?: string | null }, files?: Record<string, string>): string | null {
  return artUrl(artName(def), files);
}
