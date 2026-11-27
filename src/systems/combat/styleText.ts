/**
 * Words for the Combat panel's style block. Port of `exertionLines` and
 * `modCondition` of the old `ui/lib/format.ts` and of the old Combat panel's
 * `styleTip` and exert button. Pure: content and the school level.
 */
import type { Condition } from '../counters';
import { condsText, describeMod, fmt, pct, statName } from '../items/format';
import { RESOURCES } from '../resources';
import { SKILLS } from '../skills';
import type { ContentMod } from '../stats';
import { STYLES, type StyleDef } from '../styles';

type Exertion = StyleDef['exertion'];
type StyleMod = ContentMod & { requiresStyle?: string; requiresTag?: string };

/** " (while fighting Brace)": the condition a style's modifier holds under. */
export function modCondition(mod: StyleMod): string {
  if (mod.requiresStyle) return ` (while fighting ${STYLES[mod.requiresStyle]?.name ?? mod.requiresStyle})`;
  return mod.requiresTag ? ` (while ${mod.requiresTag})` : '';
}

/**
 * A style's stamina bargain as lines: what each exchange costs and what the
 * spend buys, at full price (a partial payment buys a share).
 */
export function exertionLines(spec: Exertion | undefined, level = 0): string[] {
  if (!spec) return ['Costs no stamina — and buys none of its bonuses'];
  const per = spec.on === 'attack' ? 'per attack' : 'per incoming attack';
  // A style can draw on mana instead; only stamina has locks.
  const stamina = (spec.pool ?? 'stamina') === 'stamina';
  const pool = RESOURCES[spec.pool ?? 'stamina']?.name ?? 'Stamina';
  const lines = [spec.drain ? `🫁 Spends all your ${pool} ${per}${stamina ? ', leaving you Exhausted' : ''}` : `🫁 Spends ${pct(spec.cost)} of max ${pool} ${per}`];
  if (spec.note) lines.push(spec.note);
  if (spec.mods?.length) {
    const when = stamina ? 'While Exerting is on and you are not Winded or Exhausted' : 'While Exerting is on';
    lines.push(`${when}: ${spec.mods.map((m) => describeMod(m, level)).join(', ')}`);
  }
  const hit = spec.hit;
  if (hit?.damage) lines.push(`+${pct(hit.damage)} damage on the blow`);
  if (hit?.penetration) lines.push(`+${pct(hit.penetration)} penetration on the blow`);
  if (hit?.splash) lines.push(`+${pct(hit.splash)} of the blow onto a random flanker`);
  if (hit?.extraHits) lines.push(`+${fmt(hit.extraHits)} simultaneous hit(s)`);
  if (hit?.dodge) lines.push(`+${pct(hit.dodge)} dodge against that attack`);
  if (hit?.armor) lines.push(`+${pct(hit.armor)} armor against that attack`);
  if (hit?.parry) lines.push(`+${pct(hit.parry)} parry against that attack`);
  if (spec.ramp) lines.push(`Builds +${pct(spec.ramp.per)} ${statName(spec.ramp.stat)} per blow, up to +${pct(spec.ramp.cap)} (resets each fight)`);
  return lines;
}

export interface TipRow {
  kind: 'base' | 'line' | 'sub' | 'total';
  text: string;
}

/**
 * A stance cell's card: what the style does, its modifiers, its exertion,
 * the school skill it scales with, the mastered stance it stands for, and
 * what unlocks it. The old `styleTip`. `level` is the school skill's level.
 */
export function styleTipRows(stance: StyleDef, active: StyleDef, unlocked: boolean, level: number): TipRow[] {
  const rows: TipRow[] = [{ kind: 'base', text: active.desc ?? '' }];
  for (const mod of active.mods) rows.push({ kind: 'line', text: `${describeMod(mod, level)}${modCondition(mod as StyleMod)}` });
  rows.push({ kind: 'sub', text: 'Exertion:' });
  for (const line of exertionLines(active.exertion, level)) rows.push({ kind: 'line', text: line });
  if (active.skill) rows.push({ kind: 'sub', text: `Scales with ${SKILLS[active.skill]?.name ?? active.skill} — Lv ${level}` });
  if (active.replaces)
    rows.push({ kind: 'total', text: `Your ${STYLES[active.replaces]?.name ?? active.replaces} stance, mastered — it reverts if your loadout changes.` });
  if (!unlocked) rows.push({ kind: 'total', text: `🔒 Requires ${condsText(stance.unlock as Condition[] | undefined)}` });
  return rows;
}

/** The exert switch's second half: what the stance buys, or that it buys nothing. The old exert button. */
export function exertDetail(spec: Exertion | undefined, exerting: boolean): string {
  if (!spec) return '— this stance has nothing to buy';
  if (spec.drain) return `— ${exerting ? 'every blow empties the bar' : 'click to spend everything per blow'}`;
  return `— ${exerting ? 'spending' : 'click to spend'} ${pct(spec.cost)} stamina per ${spec.on === 'attack' ? 'attack' : 'blow taken'}`;
}

/** The stance wheel, row-major: aggression up, defence down, weight left, speed right, Neutral in the middle. */
export const STANCE_GRID = ['crush', 'aggressive', 'quick', 'cleave', 'balanced', 'multi', 'finesse', 'defensive', 'evasive'] as const;
