/**
 * Optional third-party art of the Iron Threshold theme. The files live in
 * `src/assets/licensed/iron-r64/`, which git ignores (docs/IRON.md); a checkout
 * without them builds and runs. `import.meta.glob` is empty then, so nothing
 * here sets a variable and the theme falls back to a plain border, the flat
 * ground colour and the system fonts (tokens.css).
 *
 * The loader sets custom properties on <html> and registers the font faces.
 * It touches nothing else.
 */

/** The files of the folder: file name to URL. Empty when the folder is absent. */
const files = import.meta.glob('../assets/licensed/iron-r64/*', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

/** Font file, family and the weight range the file covers. The files are variable fonts, except Press Start 2P. */
export const IRON_FONTS = [
  { file: 'IBMPlexSans.ttf', family: 'IBM Plex Sans', weight: '100 700' },
  { file: 'Oswald.ttf', family: 'Oswald', weight: '200 700' },
  { file: 'PixelifySans.ttf', family: 'Pixelify Sans', weight: '400 700' },
  { file: 'PressStart2P.ttf', family: 'Press Start 2P', weight: '400' },
] as const;

/** Width of the layout border when the frame art is present. The art is drawn at 16px, 1:1 (tokens.css). */
export const IRON_FRAME_WIDTH = '9px';

/** The URL of one file of the folder by its name, or null. */
export function ironFile(name: string, source: Record<string, string> = files): string | null {
  const key = Object.keys(source).find((path) => path.endsWith(`/${name}`));
  return key ? source[key] : null;
}

/** An absolute URL: a custom property holding url() is resolved against the stylesheet that uses it, not against the page. */
function absolute(url: string): string {
  return new URL(url, document.baseURI).href;
}

let applied = false;

/** What was found, for the test and the dev log. */
export interface IronArt {
  frame: boolean;
  ground: boolean;
  fonts: string[];
}

/** Set the variables and register the fonts. Safe to call again; it does the work once. */
export function applyIronArt(root: HTMLElement = document.documentElement): IronArt {
  const found: IronArt = { frame: false, ground: false, fonts: [] };
  const frame = ironFile('frame-r64.png');
  if (frame) {
    root.style.setProperty('--iron-frame-image', `url("${absolute(frame)}")`);
    root.style.setProperty('--iron-frame-width', IRON_FRAME_WIDTH);
    found.frame = true;
  }
  const ground = ironFile('stone-r64.png');
  if (ground) {
    root.style.setProperty('--iron-ground-image', `url("${absolute(ground)}")`);
    found.ground = true;
  }
  for (const font of IRON_FONTS) {
    const url = ironFile(font.file);
    if (!url) continue;
    found.fonts.push(font.family);
    if (applied || typeof FontFace === 'undefined') continue;
    // Registered, not loaded: the browser fetches a face when text first uses it.
    document.fonts.add(new FontFace(font.family, `url("${absolute(url)}")`, { weight: font.weight, display: 'swap' }));
  }
  applied = true;
  return found;
}
