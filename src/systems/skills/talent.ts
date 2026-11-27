/**
 * Talent's bar under a skill's XP bar, and Endowment's under an attribute's
 * (the old `ui/lib/talentBar.ts`). One lap of the bar is 100% of bonus; each
 * lap takes the next colour, yellow first, so the fill reads as how far into
 * this hundred and the colour as which hundred. Past the last colour the
 * laps start over. Authored identity colours: a theme does not change them.
 */
export const TALENT_LAP_COLORS = ['#e6c84a', '#f0883e', '#e5534b', '#d65db1', '#9b6ef3', '#4c8ff0', '#3fc9d6', '#57c46b', '#f2f2f2'];

export function talentBar(bonus: number): { width: number; color: string } {
  const pct = bonus * 100;
  const lap = Math.max(0, Math.ceil(pct / 100) - 1);
  return { width: pct - lap * 100, color: TALENT_LAP_COLORS[lap % TALENT_LAP_COLORS.length] };
}

/** A talent or endowment bonus as a percentage figure: two decimals under 1, one under 100, none above. */
export function talentPct(bonus: number): string {
  const pct = bonus * 100;
  return pct < 1 ? pct.toFixed(2) : pct < 100 ? pct.toFixed(1) : pct.toFixed(0);
}
