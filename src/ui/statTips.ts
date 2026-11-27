/**
 * The stat tooltips' lines (UI port U5). Port of `statTipLines`,
 * `attrTipLines` and the efficiency lines of the old `ui/lib/format.ts` and
 * `panels/ResourceBars.svelte`, read from the published stats view
 * (`statBreakdownOf`, `attrBreakdownOf`) and, for Damage, the weapon row of
 * the items view.
 */
import type { DeepReadonly } from '../kernel';
import { fmt, isPercentStat, itemDefOf, pct, resolveRune, runeEffectAt, runeRiders, type ItemRow } from '../systems/items';
import { damageTypeName } from '../systems/mutagens';
import { attrBreakdownOf, statBreakdownOf, type AttributeId, type BreakdownLine, type StatKey, type StatsView } from '../systems/stats';

type View = DeepReadonly<StatsView>;

/** A value of the stat as the tooltip prints it: percentages for shares, two decimals for a fraction under 1,000. */
function statVal(key: StatKey, value: number): string {
  if (isPercentStat(key)) return pct(value);
  // Fractions stay visible, so a floored total (base 11.50 to 11) does not look as if it shrank.
  return value % 1 !== 0 && Math.abs(value) < 1000 ? value.toFixed(2) : fmt(value);
}

function bonusLine(l: DeepReadonly<BreakdownLine>, format: (v: number) => string): string {
  const v = l.op === 'mult' ? pct(Math.abs(l.value)) : format(Math.abs(l.value));
  return `${l.value >= 0 ? '+' : '−'}${v} — ${l.source}`;
}

/** A first line for the two multipliers that read alike: which pool each feeds. */
const STAT_NOTES: Partial<Record<StatKey, string>> = {
  skillXp: 'Multiplies experience SKILLS earn (fighting, scouting, smithing…). Attributes are unaffected.',
  trainXp: 'Multiplies experience ATTRIBUTES earn (STR, DEX, CON, INT, WIS, CHA) from training, jobs and crafting. Skills are unaffected.',
};

/** The weapon in hand as the items view publishes it (the weapon slot's row). */
export type WeaponRow = Pick<DeepReadonly<ItemRow>, 'defId' | 'runes' | 'forged'>;

/**
 * A derived stat's tooltip: the base formula, each bonus by source, the
 * total. Damage adds the typed on-hit riders of the weapon and of each
 * socketed rune, one line per rider.
 */
export function statTipLines(view: View, key: StatKey, weapon: WeaponRow | null = null): string[] {
  const bd = statBreakdownOf(view, key);
  const lines = [`Base ${statVal(key, bd.base)}  (${bd.baseText})`];
  const note = STAT_NOTES[key];
  if (note) lines.unshift(note);
  for (const l of bd.lines) lines.push(bonusLine(l, (v) => statVal(key, v)));
  lines.push(`Total ${statVal(key, bd.total)}${bd.capped ? ' — CAPPED' : ''}`);
  if (key === 'damage' && weapon) {
    const wdef = itemDefOf(weapon);
    if (wdef?.bonusDamage) lines.push(`on hit: +${fmt(wdef.bonusDamage.value)} ${damageTypeName(wdef.bonusDamage.type)} — ${wdef.name}`);
    for (const ref of weapon.runes ?? []) {
      const rune = resolveRune(ref);
      const eff = runeEffectAt(ref, 'weapon');
      for (const r of runeRiders(eff?.bonusDamage)) lines.push(`on hit: +${fmt(r.value)} ${damageTypeName(r.type)} — ${rune.name}`);
      for (const r of runeRiders(eff?.bonusDamagePct)) lines.push(`on hit: +${pct(r.value)} as ${damageTypeName(r.type)} — ${rune.name}`);
    }
  }
  return lines;
}

/** The names the attribute tooltip prints: an attribute's, and a fused pair's. */
export interface AttrNames {
  attr: (id: AttributeId) => string;
  /** The name of the super-attribute a fused attribute is part of. */
  fusion: (id: AttributeId) => string;
}

/**
 * An attribute's tooltip: the trained base, each bonus by source, Endowment,
 * the effective value, the fused pair's reading, and the attribute ceiling
 * when it holds the value the formulas read.
 */
export function attrTipLines(view: View, attr: AttributeId, names: AttrNames): string[] {
  const bd = attrBreakdownOf(view, attr);
  const lines = [`Trained ${bd.trained}  (base level from XP)`];
  for (const l of bd.lines) lines.push(bonusLine(l, fmt));
  if (bd.endowment) lines.push(`×${(1 + bd.endowment).toFixed(3)}  Endowment (prestige)`);
  lines.push(`Effective ${names.attr(attr)}: ${fmt(bd.effective)}`);
  if (bd.fusion) {
    lines.push(`⚛ ${names.fusion(attr)}: + effective ${names.attr(bd.fusion.partner)} (${fmt(bd.fusion.partnerValue)}) → reads as ${fmt(bd.fusion.total)}`);
  }
  // Weakest Weapon Master: the formulas read the ceiling; gates read the real value.
  const real = bd.fusion?.total ?? bd.effective;
  const cap = view.formula[attr];
  if (cap < real - 1e-9) {
    lines.push(`Capped: formulas read ${fmt(cap)} (Weakest Weapon Master). Gates and item requirements read ${fmt(real)}.`);
  }
  return lines;
}

/** One attribute's share of an efficiency stat: each point multiplies the cost by `1 - per`. */
export interface EffFactor {
  id: AttributeId;
  per: number;
}

/** Stamina: the decay works on the half of the cost above the floor. */
export const STAMINA_EFF_FACTORS: EffFactor[] = [
  { id: 'str', per: 0.001 },
  { id: 'dex', per: 0.0015 },
];
export const MANA_EFF_FACTORS: EffFactor[] = [
  { id: 'int', per: 0.00033 },
  { id: 'wis', per: 0.0001 },
];

/**
 * The lines of an efficiency (cost-multiplier) stat: what each attribute
 * saves, the floor the cost never falls below, the combined saving.
 */
export function effLines(
  view: View,
  factors: readonly EffFactor[],
  effValue: number,
  floor: number,
  attr: (id: AttributeId) => { icon: string; name: string },
): string[] {
  const lines = factors.map((f) => {
    const v = view.attrs[f.id];
    const saved = (1 - floor) * (1 - Math.pow(1 - f.per, v));
    const rate = +(f.per * 100).toFixed(3);
    const a = attr(f.id);
    return `${a.icon} ${a.name} ${Math.round(v)}: ${rate}%/pt → saves up to ${pct(saved, 2)}`;
  });
  if (floor > 0) lines.push(`Floor: cost never falls below ${pct(floor, 0)}`);
  lines.push(`Combined: ${pct(1 - effValue, 2)} cheaper to spend`);
  return lines;
}
