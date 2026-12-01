/**
 * The loader of the optional gothic fonts (`src/ui/art.ts`, UI port U9). The
 * files are third-party and not in git (src/assets/licensed/gothic/), so these
 * cases run on a file map instead of the folder: a checkout without the files
 * must behave as an empty map. The faces are the old build's gothic imports
 * (old `src/main.ts`): Cinzel 400 and 500, EB Garamond 400, 400 italic and
 * 600, each as the latin and latin-ext files of `@fontsource`.
 */
import { describe, expect, it } from 'vitest';
import { GOTHIC_FONTS, gothicFile } from '../src/ui/art';
import { exists, readText } from './helpers';

const HAVE_GOTHIC = exists('src/assets/licensed/gothic');

describe('gothicFile', () => {
  const map = {
    '../assets/licensed/gothic/cinzel-latin-500-normal.woff2': '/a/c500.woff2',
    '../assets/licensed/gothic/eb-garamond-latin-ext-400-italic.woff2': '/a/g400i.woff2',
  };

  it('finds a file by its name', () => {
    expect(gothicFile('cinzel-latin-500-normal.woff2', map)).toBe('/a/c500.woff2');
    expect(gothicFile('eb-garamond-latin-ext-400-italic.woff2', map)).toBe('/a/g400i.woff2');
  });

  it('answers null for a file that is not there, and for every file when the folder is absent', () => {
    expect(gothicFile('cinzel-latin-400-normal.woff2', map)).toBeNull();
    expect(gothicFile('cinzel-latin-500-normal.woff2', {})).toBeNull();
  });
});

describe('the gothic faces', () => {
  it('are the old imports: Cinzel 400 and 500, EB Garamond 400, 400 italic and 600', () => {
    const faces = [...new Set(GOTHIC_FONTS.map((f) => `${f.family} ${f.weight} ${f.style}`))];
    expect(faces).toEqual(['Cinzel 400 normal', 'Cinzel 500 normal', 'EB Garamond 400 normal', 'EB Garamond 400 italic', 'EB Garamond 600 normal']);
  });

  it('each face is a latin and a latin-ext file with its unicode range; the game text has ā and ō (latin-ext)', () => {
    expect(GOTHIC_FONTS).toHaveLength(10);
    for (const f of GOTHIC_FONTS) {
      expect(f.file).toMatch(/^(cinzel|eb-garamond)-latin(-ext)?-[0-9]{3}-(normal|italic)\.woff2$/);
      expect(f.range, f.file).toBeTruthy();
    }
    const ext = GOTHIC_FONTS.filter((f) => f.file.includes('latin-ext'));
    expect(ext).toHaveLength(5);
    for (const f of ext) expect(f.range).toContain('U+0100-02BA');
  });

  it('the stacks fall back to Georgia and the serif when the files are absent (tokens.css)', () => {
    const css = readText('src/ui/tokens.css');
    const gothic = css.slice(css.indexOf(":root[data-theme='gothic']"), css.indexOf('}', css.indexOf(":root[data-theme='gothic']")));
    expect(gothic).toContain("--font-body: 'EB Garamond', Georgia, serif;");
    expect(gothic).toContain("--font-display: 'Cinzel', serif;");
  });

  it.skipIf(!HAVE_GOTHIC)('every face file is on disk and resolves (skipped: no src/assets/licensed/gothic)', () => {
    for (const f of GOTHIC_FONTS) {
      expect(exists(`src/assets/licensed/gothic/${f.file}`), f.file).toBe(true);
      expect(gothicFile(f.file), f.file).not.toBeNull();
    }
  });

  it('the theme switch registers them only when gothic is on', () => {
    const source = readText('src/ui/theme.svelte.ts');
    expect(source).toContain("if (name === 'gothic') applyGothicArt();");
  });
});
