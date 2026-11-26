/**
 * The themes of `src/ui/tokens.css`: contrast of the text tokens, the Iron
 * Threshold palette, and that every token a component reads exists.
 *
 * The rebuild had no theme test before the Iron Threshold theme. The
 * contrast rule here is the brief's: body and muted text at 4.5:1 or more on
 * every surface the theme puts text on. The status colours (ok, warn, danger)
 * are held to 4.5:1 for Iron Threshold only: the older themes were not
 * written against that rule (light `--color-ok` on `--color-bg` is 3.8:1).
 */
import { describe, expect, it } from 'vitest';
import { listFiles, readText } from './helpers';

// ---- parsing ----

type Tokens = Record<string, string>;

const css = readText('src/ui/tokens.css').replace(/\/\*[\s\S]*?\*\//g, '');
// The media block restates a few tokens for the phone. The themes are read without it.
const base = css.replace(/@media[^{]*\{[^{}]*\{[^}]*\}\s*\}/g, '');

function parseBlocks(source: string): Map<string, Tokens> {
  const out = new Map<string, Tokens>();
  for (const match of source.matchAll(/:root(?:\[data-theme='([a-z-]+)'\])?\s*\{([^}]*)\}/g)) {
    const tokens: Tokens = out.get(match[1] ?? 'dark') ?? {};
    for (const decl of match[2].matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)) tokens[decl[1]] = decl[2].trim();
    out.set(match[1] ?? 'dark', tokens);
  }
  return out;
}

const blocks = parseBlocks(base);
const ROOT_TOKENS = blocks.get('dark')!;
const THEME_NAMES = [...blocks.keys()];

/** The value of a token for a theme, with var() references and fallbacks resolved. */
function value(theme: string, name: string, depth = 0): string {
  if (depth > 10) throw new Error(`token loop at ${name}`);
  const raw = blocks.get(theme)?.[name] ?? ROOT_TOKENS[name];
  if (raw === undefined) throw new Error(`token ${name} is not defined for ${theme}`);
  const ref = raw.match(/^var\((--[a-z0-9-]+)(?:\s*,\s*(.+))?\)$/);
  if (!ref) return raw;
  const known = blocks.get(theme)?.[ref[1]] ?? ROOT_TOKENS[ref[1]];
  if (known === undefined) {
    if (ref[2] === undefined) throw new Error(`${name} reads ${ref[1]}, which is not defined`);
    return ref[2].trim();
  }
  return value(theme, ref[1], depth + 1);
}

// ---- contrast ----

function channels(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const lin = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

function luminance(hex: string): number {
  const [r, g, b] = channels(hex);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const MIN = 4.5;
const SURFACES = ['--color-bg', '--color-surface', '--color-surface-raised', '--frame-fill', '--chrome-fill'];
/** The log's kind colours (src/ui/logKinds.ts): text on the log's surfaces. */
const LOG_TOKENS = ['combat', 'danger', 'loot', 'skill', 'achievement', 'fusion', 'quest', 'travel', 'explore', 'plain'].map((k) => `--log-${k}`);

describe.each(THEME_NAMES)('theme %s: text contrast', (theme) => {
  const v = (name: string) => value(theme, name);

  it.each(SURFACES)('body text on %s is at least 4.5:1', (surface) => {
    expect(contrast(v('--color-text'), v(surface))).toBeGreaterThanOrEqual(MIN);
  });

  it.each(SURFACES)('muted text on %s is at least 4.5:1', (surface) => {
    expect(contrast(v('--color-text-dim'), v(surface))).toBeGreaterThanOrEqual(MIN);
  });

  it.each(['--color-bg', '--color-surface', '--frame-fill', '--chrome-fill'])('accent text on %s is at least 4.5:1', (surface) => {
    expect(contrast(v('--color-accent'), v(surface))).toBeGreaterThanOrEqual(MIN);
  });

  it.each(LOG_TOKENS)('log text %s is at least 4.5:1 on every surface', (token) => {
    for (const surface of SURFACES) {
      expect(contrast(v(token), v(surface)), `${token} on ${surface}`).toBeGreaterThanOrEqual(MIN);
    }
  });

  it('the ink on the accent fill, on the pressed fill and on the title bar is at least 4.5:1', () => {
    expect(contrast(v('--color-accent-text'), v('--color-accent'))).toBeGreaterThanOrEqual(MIN);
    expect(contrast(v('--pressed-ink'), v('--pressed-fill'))).toBeGreaterThanOrEqual(MIN);
    expect(contrast(v('--title-ink'), v('--title-fill'))).toBeGreaterThanOrEqual(MIN);
  });
});

describe('theme iron: status colours', () => {
  it.each(['--color-ok', '--color-warn', '--color-danger'])('%s text is at least 4.5:1 on every surface', (token) => {
    for (const surface of SURFACES) {
      expect(contrast(value('iron', token), value('iron', surface)), `${token} on ${surface}`).toBeGreaterThanOrEqual(MIN);
    }
  });
});

// ---- the Resurrect 64 palette ----

const RESURRECT_64 = new Set(
  (
    '2e222f 3e3546 625565 966c6c ab947a 694f62 7f708a 9babb2 c7dcd0 ffffff 6e2727 b33831 ea4f36 f57d4a ae2334 e83b3b ' +
    'fb6b1d f79617 f9c22b 7a3045 9e4539 cd683d e6904e fbb954 4c3e24 676633 a2a947 d5e04b fbff86 165a4c 239063 1ebc73 ' +
    '91db69 cddf6c 313638 374e4a 547e64 92a984 b2ba90 0b5e65 0b8a8f 0eaf9b 30e1b9 8ff8e2 323353 484a77 4d65b4 4d9be6 ' +
    '8fd3ff 45293f 6b3e75 905ea9 a884f3 eaaded 753c54 a24b6f cf657f ed8099 831c5d c32454 f04f78 f68181 fca790 fdcbb0'
  ).split(' '),
);

describe('theme iron: palette', () => {
  const block = [...base.matchAll(/:root\[data-theme='iron'\]\s*\{([^}]*)\}/g)].map((m) => m[1]).join('\n');

  it('the palette has 64 colours', () => {
    expect(RESURRECT_64.size).toBe(64);
  });

  it('has a block to check', () => {
    expect(block.length).toBeGreaterThan(200);
  });

  it('every hex colour is a Resurrect 64 swatch', () => {
    const hexes = [...block.matchAll(/#([0-9a-fA-F]{6})\b/g)].map((m) => m[1].toLowerCase());
    expect(hexes.length).toBeGreaterThan(15);
    for (const hex of hexes) expect(RESURRECT_64.has(hex), `#${hex}`).toBe(true);
  });

  it('every rgba colour is a swatch at an alpha', () => {
    for (const m of block.matchAll(/rgba\((\d+),\s*(\d+),\s*(\d+),\s*[\d.]+\)/g)) {
      const hex = [m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, '0')).join('');
      expect(RESURRECT_64.has(hex), `rgba ${hex}`).toBe(true);
    }
  });

  it('uses no pure black, which the palette does not hold', () => {
    expect(block).not.toMatch(/#000(000)?\b/);
    expect(block).not.toMatch(/rgba\(0,\s*0,\s*0/);
  });
});

// ---- every token a component reads exists ----

describe('tokens read by components', () => {
  const files = listFiles('src').filter((f) => f.endsWith('.svelte'));

  it('has components to check', () => {
    expect(files.length).toBeGreaterThan(40);
  });

  it('every var(--name) with no fallback is a token or is set by a component', () => {
    // Set by the iron art loader (src/ui/art.ts) on <html>, or by a component for its own children.
    const set = new Set<string>(['--iron-frame-image', '--iron-frame-width', '--iron-ground-image']);
    for (const file of files) {
      for (const m of readText(file).matchAll(/(?:style:|^\s*|[{;"']\s*)(--[a-z0-9-]+)\s*[:=]/gm)) set.add(m[1]);
    }
    const missing: string[] = [];
    for (const file of files) {
      for (const m of readText(file).matchAll(/var\((--[a-z0-9-]+)\)/g)) {
        if (!(m[1] in ROOT_TOKENS) && !set.has(m[1])) missing.push(`${file}: ${m[1]}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('every theme restates only tokens the base theme defines', () => {
    for (const [theme, tokens] of blocks) {
      for (const name of Object.keys(tokens)) expect(name in ROOT_TOKENS, `${theme} sets ${name}`).toBe(true);
    }
  });
});
