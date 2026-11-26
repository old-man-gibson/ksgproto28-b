/**
 * How a log line shows its kind: a colour and a one-character glyph, the
 * same in the log column, the drawer and the folded row. The colours are
 * tokens (`--log-*` in tokens.css), so a theme repaints the log without
 * touching a component. The glyph is the second channel, so the kind reads
 * without colour. Port of the old `src/ui/lib/logKinds.ts`.
 */
const KIND_COLORS: Record<string, string> = {
  combat: 'var(--log-combat)',
  danger: 'var(--log-danger)',
  loot: 'var(--log-loot)',
  item: 'var(--log-loot)',
  skill: 'var(--log-skill)',
  achievement: 'var(--log-achievement)',
  fusion: 'var(--log-fusion)',
  quest: 'var(--log-quest)',
  travel: 'var(--log-travel)',
  explore: 'var(--log-explore)',
  action: 'var(--log-plain)',
  info: 'var(--log-plain)',
};

/** One glyph per kind. `item` shares `loot`'s, `action` and `info` share the plain dot. */
const KIND_GLYPHS: Record<string, string> = {
  danger: '!',
  combat: '×',
  loot: '+',
  item: '+',
  skill: '↑',
  achievement: '★',
  fusion: '≈',
  quest: '?',
  travel: '→',
  explore: '◦',
  action: '·',
  info: '·',
};

/** The kind's colour; a kind the table does not name gets the body text colour. */
export function logColor(kind: string): string {
  return KIND_COLORS[kind] ?? 'var(--color-text)';
}

/** The kind's glyph; a kind the table does not name gets the plain dot. */
export function logGlyph(kind: string): string {
  return KIND_GLYPHS[kind] ?? '·';
}
