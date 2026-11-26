/**
 * The loader of the optional Iron Threshold art (`src/ui/art.ts`). The files
 * are third-party and not in git, so these cases run on a file map instead of
 * the folder: a checkout without the files must behave as an empty map.
 */
import { describe, expect, it } from 'vitest';
import { IRON_FONTS, ironFile } from '../src/ui/art';

describe('ironFile', () => {
  const map = {
    '../assets/licensed/iron-r64/frame-r64.png': '/a/frame.png',
    '../assets/licensed/iron-r64/Oswald.ttf': '/a/oswald.ttf',
  };

  it('finds a file by its name', () => {
    expect(ironFile('frame-r64.png', map)).toBe('/a/frame.png');
    expect(ironFile('Oswald.ttf', map)).toBe('/a/oswald.ttf');
  });

  it('answers null for a file that is not there, and for every file when the folder is absent', () => {
    expect(ironFile('stone-r64.png', map)).toBeNull();
    expect(ironFile('frame-r64.png', {})).toBeNull();
  });

  it('does not match on the end of another name', () => {
    expect(ironFile('frame-r64.png', { '../assets/licensed/iron-r64/old-frame-r64.png': '/x' })).toBeNull();
  });
});

describe('the font list', () => {
  it('names four files in the folder, one family each', () => {
    expect(IRON_FONTS.map((f) => f.file).sort()).toEqual(['IBMPlexSans.ttf', 'Oswald.ttf', 'PixelifySans.ttf', 'PressStart2P.ttf']);
    expect(new Set(IRON_FONTS.map((f) => f.family)).size).toBe(4);
  });
});
