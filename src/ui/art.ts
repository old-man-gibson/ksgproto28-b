/**
 * Optional third-party art and fonts of the themes. The files live under
 * `src/assets/licensed/`, which git ignores (docs/IRON.md, docs/SETUP.md); a
 * checkout without them builds and runs. `import.meta.glob` is empty then, so
 * nothing here sets a variable or registers a face, and the theme falls back
 * to a plain border, the flat ground colour and the fallback font stacks
 * (tokens.css).
 *
 * - Iron Threshold: `iron-r64/`, the frame, the ground texture, four fonts.
 * - Gothic: `gothic/`, the old build's two faces (Cinzel, EB Garamond), the
 *   latin and latin-ext files of the old `@fontsource` imports.
 *
 * The loaders set custom properties on <html> and register the font faces.
 * They touch nothing else.
 */

/** The files of a folder: file name to URL. Empty when the folder is absent. */
const ironFiles = import.meta.glob('../assets/licensed/iron-r64/*', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const gothicFiles = import.meta.glob('../assets/licensed/gothic/*', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

/** A face: its file, family, the weight range the file covers, style and the characters it holds. */
export interface FontFile {
  file: string;
  family: string;
  weight: string;
  style?: 'normal' | 'italic';
  /** The `unicode-range` of a subset file; absent for a file that covers everything it has. */
  range?: string;
}

/** Font file, family and the weight range the file covers. The files are variable fonts, except Press Start 2P. */
export const IRON_FONTS: readonly FontFile[] = [
  { file: 'IBMPlexSans.ttf', family: 'IBM Plex Sans', weight: '100 700' },
  { file: 'Oswald.ttf', family: 'Oswald', weight: '200 700' },
  { file: 'PixelifySans.ttf', family: 'Pixelify Sans', weight: '400 700' },
  { file: 'PressStart2P.ttf', family: 'Press Start 2P', weight: '400' },
];

/** The `@fontsource` latin subset. */
const LATIN =
  'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD';

/** The `@fontsource` latin-ext subset: the game's `ā` and `ō` are in it. */
const LATIN_EXT =
  'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF';

/** Both subsets of one face of a `@fontsource` package, by its file stem. */
function subsets(stem: string, family: string, weight: string, style: 'normal' | 'italic'): FontFile[] {
  return [
    { file: `${stem}-latin-${weight}-${style}.woff2`, family, weight, style, range: LATIN },
    { file: `${stem}-latin-ext-${weight}-${style}.woff2`, family, weight, style, range: LATIN_EXT },
  ];
}

/**
 * The faces the old build imported for its gothic theme (old `src/main.ts`):
 * Cinzel 400 and 500, EB Garamond 400, 400 italic and 600.
 */
export const GOTHIC_FONTS: readonly FontFile[] = [
  ...subsets('cinzel', 'Cinzel', '400', 'normal'),
  ...subsets('cinzel', 'Cinzel', '500', 'normal'),
  ...subsets('eb-garamond', 'EB Garamond', '400', 'normal'),
  ...subsets('eb-garamond', 'EB Garamond', '400', 'italic'),
  ...subsets('eb-garamond', 'EB Garamond', '600', 'normal'),
];

/** Width of the layout border when the frame art is present. The art is drawn at 16px, 1:1 (tokens.css). */
export const IRON_FRAME_WIDTH = '9px';

/** The URL of one file of a folder by its name, or null. */
function fileIn(source: Record<string, string>, name: string): string | null {
  const key = Object.keys(source).find((path) => path.endsWith(`/${name}`));
  return key ? source[key] : null;
}

/** The URL of one file of the Iron Threshold folder by its name, or null. */
export function ironFile(name: string, source: Record<string, string> = ironFiles): string | null {
  return fileIn(source, name);
}

/** The URL of one file of the gothic folder by its name, or null. */
export function gothicFile(name: string, source: Record<string, string> = gothicFiles): string | null {
  return fileIn(source, name);
}

/** An absolute URL: a custom property holding url() is resolved against the stylesheet that uses it, not against the page. */
function absolute(url: string): string {
  return new URL(url, document.baseURI).href;
}

/**
 * Register the faces whose files are there. Registered, not loaded: the
 * browser fetches a face when text first uses it. Answers the families found.
 */
function registerFonts(list: readonly FontFile[], find: (name: string) => string | null, register: boolean): string[] {
  const found: string[] = [];
  for (const font of list) {
    const url = find(font.file);
    if (!url) continue;
    if (!found.includes(font.family)) found.push(font.family);
    if (!register || typeof FontFace === 'undefined') continue;
    const descriptors: FontFaceDescriptors = { weight: font.weight, style: font.style ?? 'normal', display: 'swap' };
    if (font.range) descriptors.unicodeRange = font.range;
    document.fonts.add(new FontFace(font.family, `url("${absolute(url)}")`, descriptors));
  }
  return found;
}

let ironApplied = false;
let gothicApplied = false;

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
  found.fonts = registerFonts(IRON_FONTS, (name) => ironFile(name), !ironApplied);
  ironApplied = true;
  return found;
}

/** Register the gothic faces. Safe to call again; it does the work once. Answers the families found. */
export function applyGothicArt(): string[] {
  const fonts = registerFonts(GOTHIC_FONTS, (name) => gothicFile(name), !gothicApplied);
  gothicApplied = true;
  return fonts;
}
