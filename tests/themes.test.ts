/**
 * The themes of `src/ui/tokens.css`: contrast of the text tokens, the Iron
 * Threshold palette, and that every token a component reads exists.
 *
 * The rebuild had no theme test before the Iron Threshold theme. The
 * contrast rule here is the brief's: body and muted text at 4.5:1 or more on
 * every surface the theme puts text on. The Iron branch held the status
 * colours (ok, warn, danger) to 4.5:1 for Iron Threshold only.
 *
 * UI port U9 adds gothic (the old build's default theme) and holds all five
 * themes (gothic, Iron Threshold and the rebuild's dark, light and
 * parchment, which the user kept) to the full rule: every text token 4.5:1
 * on every surface, the colours of the painted stage on its ground, the
 * colours content gives (grades, rarities, positions) after the old `ink()`
 * remap (docs/UI.md, U9).
 */
import { describe, expect, it } from 'vitest';
import { listFiles, readText } from './helpers';
import { contrast as contrastOf, deltaE00, mix, remapInk, simulate, type Deficiency } from './themeColor';
import { DEFAULT_THEME, THEMES, themeFor, themeLabel } from '../src/ui/theme.svelte';
import { ink, inkCss } from '../src/ui/ink';
import { QUALITY_TIER_LIST } from '../src/systems/materials';
import { RARITIES } from '../src/systems/monsters';
import { POSITIONS } from '../src/systems/martial';
import { PSI_AXIS_LIST } from '../src/systems/psionic';
import { STATUS_LIST } from '../src/systems/statuses';
import { TALENT_LAP_COLORS } from '../src/systems/skills/talent';
import { compoundWith, compounds, controlsOf, rulesOf, selects, type Control, type Rule } from './cueLint';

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

/**
 * The CSS `grayscale(1)` of a colour: the luminance weights 0.2126, 0.7152,
 * 0.0722 applied to the encoded channels (as browsers apply filter functions)
 * or to linear light (the SVG default). A disabled control is drawn through it.
 */
function greyscale(hex: string, linear: boolean): string {
  const c = channels(hex).map((x) => (linear ? lin(x) : x / 255));
  const y = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  const enc = linear ? (y <= 0.0031308 ? 12.92 * y : 1.055 * y ** (1 / 2.4) - 0.055) : y;
  const byte = Math.round(Math.max(0, Math.min(1, enc)) * 255).toString(16).padStart(2, '0');
  return `#${byte}${byte}${byte}`;
}

const SURFACES =['--color-bg', '--color-surface', '--color-surface-raised', '--frame-fill', '--chrome-fill'];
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

// ---- the ported themes: gothic and Iron Threshold (UI port U9) ----

/** Every theme is held to every check below (the user kept dark, light and parchment, U9). */
const PORTED = THEME_NAMES;

/** Every surface a theme puts text on: the panels, the page, the raised cells, the chrome, the title bars. */
const TEXT_SURFACES = [...SURFACES, '--title-fill'];

/** Every colour the components read as text. */
const TEXT_TOKENS = [
  '--color-text',
  '--color-text-dim',
  '--color-accent',
  '--color-ok',
  '--color-warn',
  '--color-danger',
  '--color-xp-ink',
  '--title-ink',
  ...['hp', 'stamina', 'mana', 'spirit', 'focus', 'xp'].map((p) => `--pool-${p}-ink`),
  ...LOG_TOKENS,
];

/** The stage's own ground (`.stage` in BattleStage.svelte): the art every stage colour is read on. */
const STAGE_GROUND = '#0b0e12';

/** Colours content gives, drawn through `ink()` (src/ui/ink.ts). */
const FAMILIES: { id: string; colors: string[]; pairwise: boolean }[] = [
  { id: 'grades', colors: QUALITY_TIER_LIST.map((t) => t.color), pairwise: true },
  { id: 'rarities', colors: Object.values(RARITIES).map((r) => r.color), pairwise: true },
  // A status is told apart by its icon and its name; several share a red (the old rule).
  { id: 'statuses', colors: STATUS_LIST.map((s) => (s as { color?: string }).color).filter((c): c is string => !!c), pairwise: false },
  { id: 'psionic axes', colors: PSI_AXIS_LIST.map((a) => a.color), pairwise: true },
  // The old ANY_POSITION_COLOR with the positions.
  { id: 'positions', colors: [...Object.values(POSITIONS).map((p) => p.color), '#6b7280'], pairwise: true },
  { id: 'talent laps', colors: [...TALENT_LAP_COLORS], pairwise: true },
].map((f) => ({ ...f, colors: [...new Set(f.colors.map((c) => c.toLowerCase()))] }));

const numberOf = (theme: string, name: string) => Number(value(theme, name));

function minPair(colors: string[]): { min: number; pair: string } {
  let min = Infinity;
  let pair = '';
  for (let i = 0; i < colors.length; i++) {
    for (let j = i + 1; j < colors.length; j++) {
      const d = deltaE00(colors[i], colors[j]);
      if (d < min) [min, pair] = [d, `${colors[i]} / ${colors[j]}`];
    }
  }
  return { min, pair };
}

/** The old floor: a family keeps at least this share of its own smallest step after the remap. */
const FAMILY_SHARE = 0.4;

/**
 * A family below the floor, by theme, with the measured value (it must match
 * within 0.15) and the reason. Iron Threshold's raised surface (#4c3e24) is
 * lighter than gothic's: 4.5:1 there takes `--ink-lmin` 0.62, which brings
 * Refuse and Poor (9.06) and Poor and Common (9.27) closer than the floor
 * (9.62). Each grade also shows its letter and its name.
 */
const FAMILY_EXCEPTIONS: Record<string, { family: string; measured: number; reason: string }[]> = {
  iron: [{ family: 'grades', measured: 9.06, reason: '4.5:1 on the raised surface; the badge letter and the name carry the grade' }],
};

describe.each(PORTED)('theme %s: every text colour on every surface', (theme) => {
  const v = (name: string) => value(theme, name);

  it.each(TEXT_TOKENS)('%s is at least 4.5:1 on every surface', (token) => {
    const bad = TEXT_SURFACES.map((s) => [s, contrast(v(token), v(s))] as const).filter(([, k]) => k < MIN);
    expect(bad.map(([s, k]) => `${token} on ${s}: ${k.toFixed(2)}`)).toEqual([]);
  });

  it('the stage colours are at least 4.5:1 on the stage ground; a burned mind, a fill, at least 3:1', () => {
    const bad: string[] = [];
    for (const token of ['--art-ink', '--stage-ink', '--stage-accent', '--stage-ok', '--stage-ok-text', '--stage-danger']) {
      const k = contrast(v(token), STAGE_GROUND);
      if (k < MIN) bad.push(`${token}: ${k.toFixed(2)}`);
    }
    const burn = contrast(v('--stage-manaburn'), STAGE_GROUND);
    if (burn < 3) bad.push(`--stage-manaburn: ${burn.toFixed(2)}`);
    expect(bad).toEqual([]);
  });

  it('the raid track reads on a panel too: its label and its cleared label at 4.5:1 on the veil over every surface', () => {
    const veil = Number(v('--art-veil').replace('%', '')) / 100;
    const bad: string[] = [];
    for (const s of TEXT_SURFACES) {
      const ground = mix(v('--art-halo'), v(s), veil);
      for (const token of ['--art-ink', '--stage-ok-text']) {
        const k = contrastOf(v(token), ground);
        if (k < MIN) bad.push(`${token} over ${s}: ${k.toFixed(2)}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('the Arcane word tints edge a tile at 3:1 on the raised surface, and are five colours', () => {
    const kinds = ['noun', 'verb', 'adverb', 'target', 'conjunction'].map((k) => `--kind-${k}`);
    const bad = kinds.filter((k) => contrast(v(k), v('--color-surface-raised')) < 3).map((k) => `${k}: ${contrast(v(k), v('--color-surface-raised')).toFixed(2)}`);
    expect(bad).toEqual([]);
    expect(new Set(kinds.map((k) => v(k).toLowerCase())).size).toBe(5);
  });

  it('a moon disc: the rim at 3:1 on the grounds it is drawn on, the lit part at 3:1 on the dark part', () => {
    for (const ground of ['--chrome-fill', '--frame-fill', '--color-surface', '--color-bg']) {
      expect(contrast(v('--moon-rim'), v(ground)), `rim on ${ground}`).toBeGreaterThanOrEqual(3);
    }
    expect(contrast(v('--moon-lit'), v('--moon-dark'))).toBeGreaterThanOrEqual(3);
  });

  it('a district name on the map (its tint at 55% over the text, MapPlan .dname) is at least 4.5:1 on the map ground', () => {
    const mixed = (a: string, b: string, share: number) =>
      '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * share + parseInt(b.slice(i, i + 2), 16) * (1 - share)).toString(16).padStart(2, '0')).join('');
    const bad: string[] = [];
    for (const d of 'abcdefghi') {
      const k = contrast(mixed(v(`--district-${d}`), v('--color-text'), 0.55), v('--map-ground'));
      if (k < MIN) bad.push(`--district-${d}: ${k.toFixed(2)}`);
    }
    expect(bad).toEqual([]);
  });

  it('the pool fills are at least 3:1 on the bar track (--color-bg)', () => {
    const fills = ['hp', 'stamina', 'mana', 'spirit', 'focus', 'xp', 'skill'].map((p) => `--pool-${p}`);
    const bad = fills.filter((f) => contrast(v(f), v('--color-bg')) < 3).map((f) => `${f}: ${contrast(v(f), v('--color-bg')).toFixed(2)}`);
    expect(bad).toEqual([]);
  });

  // The shared cues (old src/themes/cues.css; UI port U9b).

  it('the focus ring (--ring) is at least 3:1 on every surface', () => {
    const bad = TEXT_SURFACES.map((s) => [s, contrast(v('--ring'), v(s))] as const).filter(([, k]) => k < 3);
    expect(bad.map(([s, k]) => `--ring on ${s}: ${k.toFixed(2)}`)).toEqual([]);
  });

  it('the focus ring is at least 12 dE00 from the accent and from the map mark of the place underfoot', () => {
    expect(deltaE00(v('--ring'), v('--color-accent')), 'ring / accent').toBeGreaterThanOrEqual(12);
    expect(deltaE00(v('--ring'), v('--map-here')), 'ring / here').toBeGreaterThanOrEqual(12);
  });

  it('the ring is 2px wide and 2px out (the old --ring-w and offset); --ring-reach is the two together', () => {
    expect([v('--ring-w'), v('--ring-offset')]).toEqual(['2px', '2px']);
    expect(parseFloat(v('--ring-reach'))).toBe(parseFloat(v('--ring-w')) + parseFloat(v('--ring-offset')));
    // Inside a control: past the edge by the ring's width and one pixel (the old Tower rows' -3px).
    expect(parseFloat(v('--ring-inset'))).toBe(-(parseFloat(v('--ring-w')) + 1));
  });

  it('the edge of anything clickable (--edge) is at least 3:1 on every surface', () => {
    const bad = TEXT_SURFACES.map((s) => [s, contrast(v('--edge'), v(s))] as const).filter(([, k]) => k < 3);
    expect(bad.map(([s, k]) => `--edge on ${s}: ${k.toFixed(2)}`)).toEqual([]);
  });

  it('the disabled ink (--text-off) is at least 4.5:1 on every surface, also greyscaled', () => {
    const bad: string[] = [];
    for (const s of TEXT_SURFACES) {
      for (const [how, ink] of [['as given', v('--text-off')], ['greyscale in sRGB', greyscale(v('--text-off'), false)], ['greyscale in linear light', greyscale(v('--text-off'), true)]] as const) {
        const k = contrast(ink, v(s));
        if (k < MIN) bad.push(`--text-off ${how} on ${s}: ${k.toFixed(2)}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('the remap bounds are numbers with lmin below lmax', () => {
    for (const [lo, hi] of [['--ink-lmin', '--ink-lmax'], ['--sel-ink-lmin', '--sel-ink-lmax']]) {
      const [a, b] = [numberOf(theme, lo), numberOf(theme, hi)];
      expect(a >= 0 && b <= 1 && a < b, `${lo}=${a} ${hi}=${b}`).toBe(true);
    }
  });

  it.each(FAMILIES.map((f) => f.id))('%s, inked, are at least 4.5:1 on every surface and on the pressed fill', (id) => {
    const family = FAMILIES.find((f) => f.id === id)!;
    const [lmin, lmax] = [numberOf(theme, '--ink-lmin'), numberOf(theme, '--ink-lmax')];
    const [slmin, slmax] = [numberOf(theme, '--sel-ink-lmin'), numberOf(theme, '--sel-ink-lmax')];
    const bad: string[] = [];
    for (const c of family.colors) {
      for (const s of TEXT_SURFACES) {
        const k = contrastOf(remapInk(c, lmin, lmax), v(s));
        if (k < MIN) bad.push(`${c} on ${s}: ${k.toFixed(2)}`);
      }
      const k = contrastOf(remapInk(c, slmin, slmax), v('--pressed-fill'));
      if (k < MIN) bad.push(`${c} pressed: ${k.toFixed(2)}`);
    }
    expect(bad).toEqual([]);
  });

  it.each(FAMILIES.filter((f) => f.pairwise).map((f) => f.id))('%s keep their spacing after the remap', (id) => {
    const family = FAMILIES.find((f) => f.id === id)!;
    const floor = minPair(family.colors).min * FAMILY_SHARE;
    const [lmin, lmax] = [numberOf(theme, '--ink-lmin'), numberOf(theme, '--ink-lmax')];
    const after = minPair(family.colors.map((c) => remapInk(c, lmin, lmax)));
    const exception = FAMILY_EXCEPTIONS[theme]?.find((e) => e.family === id);
    if (exception) {
      expect(after.min, `${id}: ${after.pair}`).toBeLessThan(floor);
      expect(Math.abs(after.min - exception.measured), `${id} measured ${after.min.toFixed(2)}`).toBeLessThanOrEqual(0.15);
    } else {
      expect(after.min, `${id}: ${after.pair}, floor ${floor.toFixed(2)}`).toBeGreaterThanOrEqual(floor);
    }
  });
});

describe('theme gothic: the old values', () => {
  it('keeps the old gothic surfaces, text, accent, pools and remap bounds', () => {
    const v = (name: string) => value('gothic', name).toLowerCase();
    expect([v('--color-bg'), v('--color-surface'), v('--color-surface-raised'), v('--color-border')]).toEqual(['#110e0b', '#1a1511', '#241d16', '#4a3c2c']);
    expect([v('--color-text'), v('--color-text-dim'), v('--color-accent'), v('--color-danger'), v('--color-warn')]).toEqual(['#ddd1b6', '#a69779', '#c9a45c', '#e8695b', '#e3b04b']);
    expect(['hp', 'stamina', 'mana', 'spirit', 'focus', 'xp', 'skill'].map((p) => v(`--pool-${p}`))).toEqual(['#b0362c', '#7f9f4f', '#5279b0', '#8a66b8', '#c8762f', '#569f85', '#9c84c0']);
    expect([numberOf('gothic', '--ink-lmin'), numberOf('gothic', '--sel-ink-lmin')]).toEqual([0.42, 0.48]);
  });

  it('the -ink tokens are the old remap of the fills (0.42 + 0.58 l)', () => {
    for (const p of ['hp', 'stamina', 'mana', 'spirit', 'focus', 'xp']) {
      const fill = value('gothic', `--pool-${p}`);
      const expected = remapInk(fill, 0.42, 1);
      expect(deltaE00(value('gothic', `--pool-${p}-ink`), expected), `--pool-${p}-ink`).toBeLessThan(1);
    }
  });
});

// ---- colour vision between the bars (UI port U11b; the old tests/themes.test.ts, old docs/THEMES.md section 7) ----

/**
 * The bars the Vitals box draws together (`src/ui/Vitals.svelte`) and the
 * token each fill reads there: the pools through `FILL`, the XP row and the
 * action bar through their inline backgrounds.
 */
const SIDE_BY_SIDE: [string, string][] = [
  ['HP', '--pool-hp'],
  ['stamina', '--pool-stamina'],
  ['mana', '--pool-mana'],
  ['spirit', '--pool-spirit'],
  ['focus', '--pool-focus'],
  ['action', '--color-accent'],
  ['XP', '--pool-xp'],
];

interface VisionException {
  a: string;
  b: string;
  kind: Deficiency;
  /** ΔE00 between the two simulated fills; the test holds it within 0.15. */
  measured: number;
  reason: string;
}

const LABELLED = 'Each row of the Vitals box carries its name, and a pool its icon.';
const OLD_GOTHIC = `The old gothic pool fills, under 8 in the old check too (old tests/themes.test.ts). ${LABELLED}`;
const IRON = `The Iron Threshold pool fills, Resurrect 64 swatches (docs/IRON.md). ${LABELLED}`;
const DARK = `The dark theme's pool fills (tokens.css :root): HP the danger colour, focus the old base theme's #e07b39; the old base theme's HP and focus stood 7.99 apart for this viewer. ${LABELLED}`;
const LIGHT = `The light theme's pool fills: HP, stamina and spirit its danger, ok and warn colours (tokens.css :root), focus #d16e29 (UI port U9). ${LABELLED}`;
const PARCHMENT = `The parchment theme's pool fills: HP, stamina, mana and spirit its danger, ok, accent and warn colours (tokens.css :root), focus #c46118 (UI port U9). ${LABELLED}`;
/**
 * The action bar in the colour of another bar. The old build drew it in its
 * own `--action`; the rebuild reads `--color-accent` (`src/ui/Vitals.svelte`).
 * Found in UI port U11b; the colour is the user's pick.
 */
const sameAs = (bar: string, why: string) =>
  `The action bar reads --color-accent, and ${why}: the ${bar} fill, one colour for every viewer. The old build drew the action bar in its own --action. Found in UI port U11b; the colour waits on the user. ${LABELLED}`;
const ACCENT_IS_MANA = sameAs('mana', "this theme's --pool-mana is var(--color-accent) (tokens.css :root)");
const ACCENT_IS_XP = sameAs('XP', "this theme's --pool-xp is its accent, #fbb954");
const asBar = (bar: string) => `The action bar is the ${bar} fill in this theme (the ${bar} and action pair, 0): this pair's distance is the ${bar} pair's. ${LABELLED}`;

/** The pairs under 8 ΔE00, per theme. The old base theme is not ported (D4); its pairs are in docs/UI.md section 2, U11. */
const VISION_EXCEPTIONS: Record<string, VisionException[]> = {
  gothic: [
    { a: 'mana', b: 'spirit', kind: 'protan', measured: 4.02, reason: OLD_GOTHIC },
    { a: 'mana', b: 'spirit', kind: 'deutan', measured: 1.8, reason: OLD_GOTHIC },
    { a: 'stamina', b: 'focus', kind: 'deutan', measured: 5.64, reason: OLD_GOTHIC },
    {
      a: 'stamina',
      b: 'action',
      kind: 'protan',
      measured: 4.34,
      reason: `The action bar reads the gothic accent #c9a45c; the old gothic --action #d2b042 stood 9.01 from stamina for this viewer. Found in UI port U11b; the colour waits on the user. ${LABELLED}`,
    },
  ],
  iron: [
    { a: 'mana', b: 'spirit', kind: 'protan', measured: 3.83, reason: IRON },
    { a: 'mana', b: 'spirit', kind: 'deutan', measured: 2.39, reason: IRON },
    { a: 'focus', b: 'XP', kind: 'deutan', measured: 6.51, reason: IRON },
    { a: 'action', b: 'XP', kind: 'protan', measured: 0, reason: ACCENT_IS_XP },
    { a: 'action', b: 'XP', kind: 'deutan', measured: 0, reason: ACCENT_IS_XP },
    { a: 'focus', b: 'action', kind: 'deutan', measured: 6.51, reason: asBar('XP') },
  ],
  dark: [
    { a: 'HP', b: 'focus', kind: 'deutan', measured: 5.55, reason: DARK },
    { a: 'mana', b: 'action', kind: 'protan', measured: 0, reason: ACCENT_IS_MANA },
    { a: 'mana', b: 'action', kind: 'deutan', measured: 0, reason: ACCENT_IS_MANA },
  ],
  light: [
    { a: 'stamina', b: 'spirit', kind: 'protan', measured: 7.56, reason: LIGHT },
    { a: 'stamina', b: 'focus', kind: 'protan', measured: 7.1, reason: LIGHT },
    { a: 'HP', b: 'spirit', kind: 'deutan', measured: 2.48, reason: LIGHT },    { a: 'mana', b: 'action', kind: 'protan', measured: 0, reason: ACCENT_IS_MANA },
    { a: 'mana', b: 'action', kind: 'deutan', measured: 0, reason: ACCENT_IS_MANA },
  ],
  parchment: [
    { a: 'HP', b: 'mana', kind: 'protan', measured: 7.08, reason: PARCHMENT },
    { a: 'stamina', b: 'mana', kind: 'protan', measured: 6.54, reason: PARCHMENT },
    { a: 'stamina', b: 'spirit', kind: 'protan', measured: 5.38, reason: PARCHMENT },
    { a: 'stamina', b: 'focus', kind: 'protan', measured: 7.61, reason: PARCHMENT },
    { a: 'mana', b: 'spirit', kind: 'protan', measured: 3.4, reason: PARCHMENT },
    { a: 'spirit', b: 'focus', kind: 'protan', measured: 7.93, reason: PARCHMENT },
    { a: 'HP', b: 'stamina', kind: 'deutan', measured: 5.64, reason: PARCHMENT },
    { a: 'HP', b: 'mana', kind: 'deutan', measured: 1.69, reason: PARCHMENT },
    { a: 'HP', b: 'spirit', kind: 'deutan', measured: 4.28, reason: PARCHMENT },
    { a: 'stamina', b: 'mana', kind: 'deutan', measured: 6.54, reason: PARCHMENT },
    { a: 'stamina', b: 'XP', kind: 'deutan', measured: 4.75, reason: PARCHMENT },
    { a: 'mana', b: 'spirit', kind: 'deutan', measured: 2.62, reason: PARCHMENT },
    { a: 'mana', b: 'action', kind: 'protan', measured: 0, reason: ACCENT_IS_MANA },
    { a: 'mana', b: 'action', kind: 'deutan', measured: 0, reason: ACCENT_IS_MANA },
    { a: 'HP', b: 'action', kind: 'protan', measured: 7.08, reason: asBar('mana') },
    { a: 'stamina', b: 'action', kind: 'protan', measured: 6.54, reason: asBar('mana') },
    { a: 'spirit', b: 'action', kind: 'protan', measured: 3.4, reason: asBar('mana') },
    { a: 'HP', b: 'action', kind: 'deutan', measured: 1.69, reason: asBar('mana') },
    { a: 'stamina', b: 'action', kind: 'deutan', measured: 6.54, reason: asBar('mana') },
    { a: 'spirit', b: 'action', kind: 'deutan', measured: 2.62, reason: asBar('mana') },
  ],
};

describe('the bars drawn together: the tokens the Vitals box reads (UI port U11b)', () => {
  it('the pools through FILL, the XP row and the action bar inline', () => {
    const source = readText('src/ui/Vitals.svelte');
    for (const [bar, token] of SIDE_BY_SIDE.slice(0, 5)) expect(source, bar).toContain(`${bar === 'HP' ? 'hp' : bar}: 'var(${token})',`);
    expect(source).toContain(`style:width="{share(level.levelXp, level.xpToNext)}%" style:background={'var(--pool-xp)'}`);
    expect(source).toContain(`style:width="{fight.inFight ? Math.min(100, fight.playerBar * 100) : 0}%" style:background={'var(--color-accent)'}`);
  });
});

describe.each(THEMES)('theme %s: the bars drawn together, for protan and deutan viewers (UI port U11b)', (theme) => {
  it('each pair at least 8 ΔE00 apart (Machado 2009, severity 1), or listed with its value and the reason', () => {
    const exceptions = VISION_EXCEPTIONS[theme] ?? [];
    const unexplained: string[] = [];
    const seen = new Set<VisionException>();
    for (const kind of ['protan', 'deutan'] as Deficiency[]) {
      for (let i = 0; i < SIDE_BY_SIDE.length; i++) {
        for (let j = i + 1; j < SIDE_BY_SIDE.length; j++) {
          const [[a, ta], [b, tb]] = [SIDE_BY_SIDE[i], SIDE_BY_SIDE[j]];
          const d = deltaE00(simulate(value(theme, ta), kind), simulate(value(theme, tb), kind));
          if (d >= 8) continue;
          const hit = exceptions.find((e) => e.kind === kind && ((e.a === a && e.b === b) || (e.a === b && e.b === a)));
          if (!hit) unexplained.push(`${a} / ${b} (${kind}): ${d.toFixed(2)}`);
          else {
            seen.add(hit);
            if (Math.abs(hit.measured - d) > 0.15) unexplained.push(`${a} / ${b} (${kind}): measured ${d.toFixed(2)}, the list says ${hit.measured}`);
          }
        }
      }
    }
    const stale = exceptions.filter((e) => !seen.has(e)).map((e) => `${e.a} / ${e.b} (${e.kind}) no longer under 8`);
    expect([...unexplained, ...stale]).toEqual([]);
  });
});

describe('the theme list', () => {
  it('gothic is the theme of a browser with no stored pick; a stored pick wins (old lib/theme.ts)', () => {
    expect(DEFAULT_THEME).toBe('gothic');
    expect(themeFor(null)).toBe('gothic');
    expect(themeFor('')).toBe('gothic');
    expect(themeFor('registry')).toBe('gothic');
    for (const name of THEMES) expect(themeFor(name)).toBe(name);
  });

  it('lists gothic first, then the four themes the rebuild had; names gothic and Iron Threshold', () => {
    expect([...THEMES]).toEqual(['gothic', 'dark', 'light', 'parchment', 'iron']);
    expect(THEMES.map(themeLabel)).toEqual(['Gothic', 'dark', 'light', 'parchment', 'Iron Threshold']);
  });

  it('every listed theme has its tokens and every block is a listed theme (dark is the base block)', () => {
    expect([...THEME_NAMES].sort()).toEqual([...THEMES].sort());
  });
});

describe('ink(): the old remap of colours content gives', () => {
  it('writes the remap as relative colour syntax over the theme bounds', () => {
    expect(inkCss('#e8b84b')).toBe('oklch(from #e8b84b calc(var(--ink-lmin) + l * (var(--ink-lmax) - var(--ink-lmin))) calc(c * var(--ink-lmax)) h)');
  });

  it('passes a token and a missing colour through; without relative colour syntax (a test in node) the colour as given', () => {
    expect(ink('var(--color-border)')).toBe('var(--color-border)');
    expect(ink(undefined)).toBeUndefined();
    expect(ink(null)).toBeUndefined();
    expect(ink('#4caf7d')).toBe('#4caf7d');
  });

  it('at the bounds 0 and 1 draws the colour as content gives it', () => {
    for (const c of FAMILIES.flatMap((f) => f.colors)) expect(remapInk(c, 0, 1), c).toBe(c);
  });
});

describe('components: the U9 leftovers stay fixed', () => {
  const svelte = listFiles('src').filter((f) => f.endsWith('.svelte'));
  const styleOf = (file: string) => readText(file).match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? '';

  it('a colour content gives reaches a style or an SVG paint through ink() (the painted stage aside)', () => {
    const bad: string[] = [];
    for (const file of svelte.filter((f) => !f.endsWith('BattleStage.svelte'))) {
      for (const m of readText(file).matchAll(/(style:[\w-]+|fill|stroke|stop-color)=\{([^}]*)\}/g)) {
        if (/\.color\b|tierColour\(|rarityColor\(|ANY_(POSITION_)?COLOR/.test(m[2]) && !/\bink\(/.test(m[2])) bad.push(`${file}: ${m[0]}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('the helpers that hand a content colour to a style call ink()', () => {
    const helpers: [string, RegExp][] = [
      ['src/systems/martial/MartialPlanner.svelte', /const colorOf = [^\n]*ink\(/],
      ['src/systems/combat/ActiveSkills.svelte', /const posColor = [^\n]*ink\(/],
      ['src/systems/skills/SkillsPanel.svelte', /const posColor = [^\n]*ink\(/],
      ['src/systems/skills/SkillsPanel.svelte', /function entryColor[^}]*ink\(/],
      ['src/systems/combat/CombatStyle.svelte', /const forcedColor = [^\n]*ink\(/],
      ['src/systems/cooking/KitchenPanel.svelte', /function tintOf[^}]*return ink\(QUALITY_TIERS/],
      ['src/systems/runecarving/RunesPanel.svelte', /function tintOf[^}]*return ink\(QUALITY_TIERS/],
      ['src/systems/cooking/GradeLedger.svelte', /const tierInk = [^\n]*ink\(/],
    ];
    for (const [file, pattern] of helpers) expect(readText(file), file).toMatch(pattern);
  });

  it('a pool colour read as text reads its -ink token', () => {
    const bad: string[] = [];
    for (const file of svelte) {
      for (const m of readText(file).matchAll(/(?<![-\w])color:\s*var\(--pool-(hp|stamina|mana|spirit|focus|xp|skill)\)/g)) bad.push(`${file}: ${m[0]}`);
    }
    expect(bad).toEqual([]);
  });

  it('the stage, the raid track and the Arcane panel set no colour token on themselves', () => {
    for (const file of ['src/systems/combat/BattleStage.svelte', 'src/systems/combat/RaidTrack.svelte']) {
      expect(styleOf(file), file).not.toMatch(/--(stage|art)-[a-z-]+\s*:/);
    }
    expect(styleOf('src/systems/arcane/ArcanePanel.svelte')).not.toMatch(/--kind-[a-z]+\s*:/);
    for (const token of ['--stage-accent', '--stage-ok', '--stage-ok-text', '--stage-danger', '--stage-manaburn', '--stage-ink', '--art-ink', '--art-halo', '--kind-adverb']) {
      expect(token in ROOT_TOKENS, token).toBe(true);
    }
  });

  it('the Chromosome board draws the old --xp marks in --color-xp, their text in --color-xp-ink', () => {
    const css = styleOf('src/systems/mutagens/ChromosomePanel.svelte');
    const rule = (selector: string) => css.slice(css.indexOf(`${selector} {`), css.indexOf('}', css.indexOf(`${selector} {`)));
    expect(rule('.socket.picking circle')).toContain('stroke: var(--color-xp)');
    expect(rule('.cap-trait')).toContain('border-color: var(--color-xp);');
    expect(rule('.cap-trait')).toContain('color: var(--color-xp-ink)');
    expect(rule('.split.capped')).toContain('color: var(--color-xp-ink)');
    expect(rule('.centre-node')).toContain('color: var(--color-xp-ink)');
    expect(rule('.grants')).toContain('color: var(--color-xp-ink)');
  });

  it('the heat track draws a window in its pool fill and its words in the -ink token (old --c, --c-ink)', () => {
    const source = readText('src/systems/cooking/HeatTrack.svelte');
    expect(source).toContain("before: 'var(--pool-focus-ink)'");
    expect(source).toContain("after: 'var(--pool-hp-ink)'");
    const css = styleOf('src/systems/cooking/HeatTrack.svelte');
    expect(css).not.toMatch(/color:\s*var\(--c\)/);
    expect(css.match(/color:\s*var\(--c-ink\)/g)?.length).toBe(2);
  });

  it('the moon disc draws its rim in --moon-rim', () => {
    expect(readText('src/ui/components/MoonDisc.svelte')).toContain('stroke="var(--moon-rim)"');
  });
});

// ---- the shared cues in the components (UI port U9b) ----

/**
 * The old `src/themes/cues.css` was global: one `:focus-visible` ring and one
 * `button:disabled` look for every control, and the old `button` drew its edge
 * in `--edge`. Here every style is component-scoped, so each component that
 * draws a control writes the same rules with the tokens; these lints hold
 * them. A control is an element a keyboard reaches: a button, select, input,
 * textarea, summary, link, or anything with a tab stop.
 */
describe('components: the shared cues (UI port U9b)', () => {
  const files = listFiles('src').filter((f) => f.endsWith('.svelte'));
  const parsed = files.map((file) => {
    const source = readText(file);
    return { file, source, controls: controlsOf(source), rules: rulesOf(source) };
  });
  const RING = 'var(--ring-w) solid var(--ring)';
  const label = (c: Control) => `${c.tag}${[...c.classes].map((k) => `.${k}`).join('')}`;

  /**
   * Controls that draw their own ring instead of an outline (the old did the
   * same): SVG shapes whose outline would trace the shape's box. Each draws in
   * --ring; the test checks the file for the replacement.
   */
  const DRAWN_RINGS: { file: string; control: string; replacement: RegExp; reason: string }[] = [
    { file: 'src/systems/atlas/MapPlan.svelte', control: 'g.node', replacement: /\.focus-ring\s*\{[^}]*stroke:\s*var\(--ring\)/, reason: 'a pin: a ring circle outside the here rings (old MapPlan)' },
    { file: 'src/systems/mutagens/ChromosomePanel.svelte', control: 'g.socket', replacement: /\.socket:focus-visible circle\s*\{[^}]*stroke:\s*var\(--ring\)/, reason: 'a socket: its circle stroked in the ring colour' },
    { file: 'src/systems/mutagens/ChromosomePanel.svelte', control: 'g.edge-btn', replacement: /\.edge-btn:focus-visible \.edge\s*\{[^}]*stroke:\s*var\(--ring\)/, reason: 'a connection: its line stroked in the ring colour' },
    { file: 'src/systems/festival/RoyaleFieldReadout.svelte', control: 'polygon.ground', replacement: /\.ground:focus-visible ~ \.edge\s*\{[^}]*stroke:\s*var\(--ring\)/, reason: 'the field: its edge stroked in the ring colour (old RoyaleField)' },
  ];
  const drawn = (file: string, c: Control) => DRAWN_RINGS.find((d) => file === d.file && selects(d.control, c));

  it('has components with controls to check', () => {
    expect(parsed.filter((p) => p.controls.length).length).toBeGreaterThan(50);
  });

  it('every control shows the focus ring: a :focus-visible rule that selects it draws --ring', () => {
    const bad: string[] = [];
    for (const { file, source, controls, rules } of parsed) {
      for (const c of controls) {
        const own = drawn(file.replace(/\\/g, '/'), c);
        if (own) {
          if (!own.replacement.test(source.replace(/\s+/g, ' '))) bad.push(`${file}: ${label(c)} has no ${own.reason}`);
          continue;
        }
        const ringed = rules.some((r) => r.decls.outline === RING && r.selectors.some((s) => {
          const hit = compoundWith(s, ':focus-visible');
          return !!hit && hit.last && selects(hit.compound, c);
        }));
        if (!ringed) bad.push(`${file}: ${label(c)}`);
      }
    }
    expect([...new Set(bad)]).toEqual([]);
  });

  /**
   * Rules that put the ring inside the control (`--ring-inset`, the old Tower
   * rows' -3px): the control fills a box that scrolls or clips, where an
   * outside ring would be cut. Keyed by file and selector list.
   */
  const INSET_RINGS: Record<string, string> = {
    'src/ui/components/CollectionSection.svelte .cell:focus-visible': 'a cell of the scrolling grid (the old grid did not scroll)',
    'src/systems/atlas/TowerSection.svelte .row:focus-visible, .band:focus-visible': 'a floor row or a band head filling the scrolling column (the old rows: -3px)',
    'src/systems/items/ItemCell.svelte .cell:focus-visible': "an item cell of the pack's scrolling grid",
    'src/systems/martial/LoadoutsRow.svelte .loadout-chip .tiny:focus-visible': 'Load and remove inside a loadout chip, which clips them',
    'src/systems/psionic/PsionicPanel.svelte .mem-load:focus-visible, .mem-drop:focus-visible': 'Load and remove inside a memorised shape chip, which clips them',
    'src/systems/atlas/MapCard.svelte .regions .tab:focus-visible': "a region tab in the map's one-line strip, which clips and scrolls a focused tab into view",
  };

  /**
   * Boxes that scroll and are never focused, so they draw no ring: a
   * pseudo-element, not drawn (visibility hidden). Keyed by file and
   * selector.
   */
  const UNFOCUSED_SCROLLERS: Record<string, string> = {
    'src/systems/world/LocationPanel.svelte .acts-box::after':
      "a thin scrollbar's room at the Activities box's end while the box does not scroll, laid out and not drawn (UI port U11)",
  };

  /** The selectors of a component's boxes that scroll (overflow auto or scroll). */
  const scrollersOf = (rules: Rule[]) =>
    rules.filter((r) => /auto|scroll/.test([r.decls.overflow, r.decls['overflow-x'], r.decls['overflow-y']].join(' '))).flatMap((r) => r.selectors);

  it('every box that scrolls carries the ring, inside it (Chromium makes such a box a tab stop when it holds no control)', () => {
    const bad: string[] = [];
    for (const { file, rules } of parsed) {
      for (const s of new Set(scrollersOf(rules))) {
        if (`${file.replace(/\\/g, '/')} ${s}` in UNFOCUSED_SCROLLERS) continue;
        if (!rules.some((r) => r.decls.outline === RING && r.selectors.includes(`${s}:focus-visible`))) bad.push(`${file}: ${s}`);
      }
    }
    expect(parsed.reduce((n, p) => n + scrollersOf(p.rules).length, 0)).toBeGreaterThan(40);
    expect(bad).toEqual([]);
  });

  it('every outline a :focus-visible rule draws is the ring, --ring-offset out or a listed inset', () => {
    const bad: string[] = [];
    for (const { file, rules } of parsed) {
      const scrollers = scrollersOf(rules);
      for (const r of rules) {
        if (!r.selectors.some((s) => compoundWith(s, ':focus-visible'))) continue;
        if ('outline' in r.decls && r.decls.outline !== RING) bad.push(`${file}: ${r.selectors.join(', ')} { outline: ${r.decls.outline} }`);
        if ('outline-color' in r.decls) bad.push(`${file}: ${r.selectors.join(', ')} { outline-color: ${r.decls['outline-color']} }`);
        const offset = r.decls['outline-offset'];
        // A box that scrolls rings inside itself; other insets are listed with their reason.
        const inset =
          `${file.replace(/\\/g, '/')} ${r.selectors.join(', ')}` in INSET_RINGS ||
          r.selectors.every((s) => scrollers.includes(s.replace(/:focus-visible$/, '')));
        if (offset !== undefined && !(offset === 'var(--ring-offset)' && !inset) && !(offset === 'var(--ring-inset)' && inset)) {
          bad.push(`${file}: ${r.selectors.join(', ')} { outline-offset: ${offset} }`);
        }
        if ('outline' in r.decls && offset === undefined) bad.push(`${file}: ${r.selectors.join(', ')} has no outline-offset`);
        for (const prop of ['stroke', 'fill']) {
          if (r.decls[prop] && /--color-accent/.test(r.decls[prop])) bad.push(`${file}: ${r.selectors.join(', ')} { ${prop}: ${r.decls[prop]} }`);
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it('no rule takes the outline off a control without a drawn ring (listed above)', () => {
    const bad: string[] = [];
    for (const { file, controls, rules } of parsed) {
      for (const r of rules) {
        if (!/^(none|0)\b/.test(r.decls.outline ?? '')) continue;
        for (const s of r.selectors) {
          // `:focus:not(:focus-visible)` silences the mouse only; the keyboard ring stays.
          if (/:focus:not\(:focus-visible\)/.test(s)) continue;
          const last = compounds(s).at(-1)!;
          const hit = controls.filter((c) => selects(last, c));
          if (hit.some((c) => !drawn(file.replace(/\\/g, '/'), c))) bad.push(`${file}: ${s} { outline: ${r.decls.outline} }`);
        }
      }
    }
    expect(bad).toEqual([]);
  });

  /** The disabled look: a dashed edge in --text-off (where the control has an edge), no fill, --text-off ink, greyscale, full opacity. */
  function disabledLook(rules: Rule[], c: Control): string[] {
    const own = rules.filter((r) => r.selectors.some((s) => {
      const hit = compoundWith(s, ':disabled');
      return !!hit && hit.last && selects(hit.compound, c);
    }));
    if (!own.length) return ['no :disabled rule'];
    const d = Object.assign({}, ...own.map((r) => r.decls)) as Record<string, string>;
    const base = rules.filter((r) => r.selectors.some((s) => !/:(disabled|hover|focus|active)/.test(s) && selects(compounds(s).at(-1)!, c)));
    const borderless = base.some((r) => /^(none|0)\b/.test(r.decls.border ?? '')) && !base.some((r) => r.decls.border && !/^(none|0)\b/.test(r.decls.border));
    const missing: string[] = [];
    if (d.color !== 'var(--text-off)') missing.push(`color ${d.color}`);
    if (!/^(transparent|none)$/.test(d.background ?? '')) missing.push(`background ${d.background}`);
    if (d.filter !== 'grayscale(1)') missing.push(`filter ${d.filter}`);
    if (d.cursor !== 'not-allowed') missing.push(`cursor ${d.cursor}`);
    // Full opacity, stated: the browser's own disabled select is at 0.7, and a component's dims would win otherwise.
    if (d.opacity !== '1') missing.push(`opacity ${d.opacity}`);
    if (!borderless) {
      if (d['border-style'] !== 'dashed') missing.push(`border-style ${d['border-style']}`);
      if (d['border-color'] !== 'var(--text-off)') missing.push(`border-color ${d['border-color']}`);
    }
    return missing;
  }

  /** Controls disabled only while they are hidden (laid out, not drawn), so no disabled look is ever seen. */
  const HIDDEN_WHILE_DISABLED: Record<string, string> = {
    'src/ui/NavBar.svelte button.tab': 'a section tab waits for floor 0 (li.waits: visibility hidden)',
    'src/ui/RailDishes.svelte button.cancel': 'Cancel with no queued dish (.cancel.none: visibility hidden)',
  };

  it('every button or select that can be disabled has the disabled look', () => {
    const bad: string[] = [];
    for (const { file, controls, rules } of parsed) {
      for (const c of controls.filter((x) => x.disabled && (x.tag === 'button' || x.tag === 'select'))) {
        if (Object.keys(HIDDEN_WHILE_DISABLED).some((k) => k.startsWith(`${file.replace(/\\/g, '/')} `) && selects(k.split(' ')[1], c))) continue;
        const missing = disabledLook(rules, c);
        if (missing.length) bad.push(`${file}: ${label(c)}: ${missing.join(', ')}`);
      }
    }
    expect([...new Set(bad)]).toEqual([]);
  });

  it('no :disabled rule dims a control by opacity', () => {
    const bad: string[] = [];
    for (const { file, rules } of parsed) {
      for (const r of rules) {
        if (r.selectors.some((s) => compoundWith(s, ':disabled')) && r.decls.opacity !== undefined && r.decls.opacity !== '1') {
          bad.push(`${file}: ${r.selectors.join(', ')} { opacity: ${r.decls.opacity} }`);
        }
      }
    }
    expect(bad).toEqual([]);
  });

  /**
   * Borders on a control that stay in the rule colour: a rule between things,
   * not the control's edge, or an edge the old drew in the rule colour on
   * purpose. Keyed by file, selector and property.
   */
  const OWN_EDGES: Record<string, string> = {
    'src/systems/atlas/TowerSection.svelte .row border-bottom': 'the line between two floor rows',
    'src/systems/atlas/TowerSection.svelte .band border-bottom': 'the line under a band head (old .ts-band)',
    'src/systems/atlas/AscentPanel.svelte .band-head border-bottom': 'the line under a band head',
    'src/systems/items/EquipmentPanel.svelte .cell border':
      'an empty gear slot: dashed in the rule colour (the old .cell.empty), so it does not read as a disabled control, which is dashed in --text-off',
    'src/systems/divine/DivinePanel.svelte .god-portrait border':
      "the frame of a god's picture inside a tile (the tile is the button and has the edge); the open card's picture, a button, takes --edge in .god-portrait.open",
  };

  it('the edge of a control reads --edge, not the border colour (a rule between things)', () => {
    const bad: string[] = [];
    for (const { file, controls, rules } of parsed) {
      for (const r of rules) {
        for (const s of r.selectors) {
          const last = compounds(s).at(-1)!;
          if (!controls.some((c) => selects(last, c))) continue;
          for (const [prop, val] of Object.entries(r.decls)) {
            if (!/^border(-(top|right|bottom|left))?(-color)?$/.test(prop)) continue;
            if (!/var\(--border\)|--color-border/.test(val)) continue;
            if (OWN_EDGES[`${file.replace(/\\/g, '/')} ${s} ${prop}`]) continue;
            bad.push(`${file}: ${s} { ${prop}: ${val} }`);
          }
        }
      }
    }
    expect([...new Set(bad)]).toEqual([]);
  });

  it('every listed exception names a rule or a control that still exists', () => {
    const byFile = new Map(parsed.map((p) => [p.file.replace(/\\/g, '/'), p]));
    const stale: string[] = [];
    for (const key of Object.keys(INSET_RINGS)) {
      const at = key.indexOf(' ');
      const p = byFile.get(key.slice(0, at));
      if (!p?.rules.some((r) => r.selectors.join(', ') === key.slice(at + 1) && r.decls['outline-offset'] === 'var(--ring-inset)')) stale.push(key);
    }
    for (const key of Object.keys(UNFOCUSED_SCROLLERS)) {
      const at = key.indexOf(' ');
      const selector = key.slice(at + 1);
      const p = byFile.get(key.slice(0, at));
      const listed = /::(before|after)$/.test(selector) && p?.rules.some((r) => r.selectors.includes(selector) && r.decls['overflow-y'] === 'scroll' && r.decls.visibility === 'hidden');
      if (!listed) stale.push(key);
    }
    for (const key of Object.keys(OWN_EDGES)) {
      const [file, ...rest] = key.split(' ');
      const prop = rest.pop()!;
      const p = byFile.get(file);
      if (!p?.rules.some((r) => r.selectors.includes(rest.join(' ')) && /--color-border|var\(--border\)/.test(r.decls[prop] ?? ''))) stale.push(key);
    }
    for (const key of Object.keys(HIDDEN_WHILE_DISABLED)) {
      const [file, control] = key.split(' ');
      if (!byFile.get(file)?.controls.some((c) => c.disabled && selects(control, c))) stale.push(key);
    }
    for (const d of DRAWN_RINGS) {
      if (!byFile.get(d.file)?.controls.some((c) => selects(d.control, c))) stale.push(`${d.file} ${d.control}`);
    }
    expect(stale).toEqual([]);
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
