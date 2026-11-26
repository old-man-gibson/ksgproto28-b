/**
 * The glyph table (the old build's `docs/plans/pixel-icons.md` §4.1, the
 * second layer): emoji → a name in manifest.json. One entry draws that emoji
 * as pixel art in every place that goes through `<ArtIcon>` (a def with no
 * `art` of its own) or `<GlyphText>` (a string: log lines, tips, button
 * labels). An emoji with no entry stays an emoji. Ported as it is from the
 * old `src/ui/lib/icons/glyphs.ts`.
 *
 * One emoji, one drawing. Where an emoji stands for several things (🗡️ on four
 * blades, 🛡️ on shields, an attribute and a stance) the def says which with its
 * own `art`, and the table holds the most common reading.
 *
 * Keys are matched with the variation selector (U+FE0F) stripped from both
 * sides, so '⚔' and '⚔️' are one key.
 */
export const GLYPH_ART: Record<string, string> = {
  '📦': 'chest',
  '⚔️': 'crossed_swords',
  '❓': 'unknown',
  '📖': 'book',
  '📜': 'scroll',
  '🏆': 'trophy',
  // Chrome: what the UI hard-codes.
  '🗺️': 'map',
  '🔒': 'lock',
  '🪙': 'coin',
  '⏳': 'hourglass',
  '🕰️': 'hourglass',
  '✨': 'sparkle',
  '🚫': 'blocked',
  '☠️': 'skull',
  '🥾': 'boots',
  '🛡️': 'shield',
  '🧠': 'brain',
  // The accessory slot's emoji (a rune's "in an accessory" line); rings draw as item_ring.
  '💍': 'item_ring',
  // Weather (WEATHER_ICONS, systems/weather.ts). ☀️ and 🕊️ are also the arcane
  // words light and fly/gently; ❄️ and 💨 are ice and gust.
  '☀️': 'sun',
  '🕊️': 'feather',
  '🌫️': 'mist',
  '🌧️': 'rain',
  '⛈️': 'storm',
  '🌨️': 'snow_cloud',
  '❄️': 'ice',
  '💨': 'gust',
  '🌪️': 'sandstorm',
  // The element set: the arcane nouns (ARCANE_WORDS), also the emoji of
  // resistance skills, statuses, runes and reagents. 📌 (iron) and 🕳️ and the
  // arcane verbs stay with their defs' own `art`: those emoji mean other things
  // elsewhere (a nail, a memorise button, a dagger, a hammer).
  '🔥': 'fire',
  '⚡': 'spark',
  '💧': 'water',
  '🪨': 'stone',
  '🌱': 'seed',
  '🐍': 'venom',
  // The Poisoned status (its pip, its log lines and its damage row carry this emoji).
  '🤢': 'venom',
  '🧪': 'acid',
  '🌑': 'gloom',
  '🔮': 'arcane',
  '🩸': 'blood',
  '🧊': 'ice',
  '🌩️': 'storm',
};

const VS16 = /️/g;

/** An emoji without its variation selector: the form the table is matched in. */
export function bareGlyph(emoji: string): string {
  return emoji.replace(VS16, '');
}

const BY_BARE = new Map<string, string>(Object.entries(GLYPH_ART).map(([emoji, name]) => [bareGlyph(emoji), name]));

/** The manifest name drawn for an emoji, or undefined when the table has none. */
export function glyphName(emoji: string): string | undefined {
  return BY_BARE.get(bareGlyph(emoji));
}

// Longest key first, so a sequence beats its own first character; the optional
// selector is swallowed with the match. An emoji joined to another by a
// zero-width joiner (the winded face holds a gust) is one picture: it never
// matches.
const GLYPH_PATTERN = new RegExp(
  `(?<!\\u200D)(?:${[...BY_BARE.keys()]
    .sort((a, b) => b.length - a.length)
    .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|')})\\uFE0F?(?!\\u200D)`,
  'gu',
);

export type GlyphPart = { text: string } | { glyph: string; name: string };

const PICTOGRAPH = /\p{Extended_Pictographic}/u;

/**
 * Whether a split string still holds an emoji the table has no drawing for.
 * A line that lists several kinds of thing (a log line) is drawn as text then,
 * so it is never half art and half emoji (old docs/plans/pixel-icons.md §4.3).
 */
export function hasUndrawn(parts: GlyphPart[]): boolean {
  return parts.some((part) => 'text' in part && PICTOGRAPH.test(part.text));
}

/**
 * A string cut into plain text and the emoji the table draws, in order. Joined
 * back (`text` and `glyph`), the parts are the input. Pure: no art is looked up
 * here, so the split is the same with and without the packs.
 */
export function splitGlyphs(text: string): GlyphPart[] {
  const parts: GlyphPart[] = [];
  let from = 0;
  for (const m of text.matchAll(GLYPH_PATTERN)) {
    const at = m.index ?? 0;
    if (at > from) parts.push({ text: text.slice(from, at) });
    parts.push({ glyph: m[0], name: glyphName(m[0]) as string });
    from = at + m[0].length;
  }
  if (from < text.length) parts.push({ text: text.slice(from) });
  return parts;
}
