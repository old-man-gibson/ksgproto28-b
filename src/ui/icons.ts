/**
 * Stroke icons of the shell, drawn on a 16 by 16 grid with square caps: one
 * path string each. Used by `components/Icon.svelte`. The shell uses these in
 * place of emoji; the emoji in game content (skill and item icons) stay.
 */
export const ICONS = {
  world: 'M4 15V2 M4 3h9l-2 3 2 3H4',
  combat: 'M2 2l11 11 M14 2L3 13 M2 5h3 M11 12h3 M13 11v3 M3 11v3',
  character: 'M6 2h4v4H6z M3 15v-5h10v5',
  magic: 'M8 1v14 M1 8h14 M3 3l10 10 M13 3L3 13',
  craft: 'M2 5h12 M4 5v3h8V5 M6 8v4h4V8 M3 14h10',
  gear: 'M3 2h10v7l-5 5-5-5z',
  records: 'M3 2h10v12H3z M6 2v12 M8 5h3 M8 8h3',
  more: 'M2 7h2v2H2z M7 7h2v2H7z M12 7h2v2h-2z',
  coin: 'M5 2h6l3 3v6l-3 3H5l-3-3V5z M8 5v6',
  close: 'M3 3l10 10 M13 3L3 13',
  sun: 'M5 5h6v6H5z M8 1v2 M8 13v2 M1 8h2 M13 8h2',
  // The header's pause and step buttons (Transport.svelte).
  pause: 'M5 3v10 M11 3v10',
  play: 'M5 3l7 5-7 5z',
  next: 'M3 3l7 5-7 5z M13 3v10',
} as const;

export type IconName = keyof typeof ICONS;
