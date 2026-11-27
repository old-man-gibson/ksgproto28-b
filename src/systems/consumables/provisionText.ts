/**
 * A provision's card in words (UI port U5): what using one does, the grade's
 * scale included. Port of `provisionTip` and `gradeWord` of the old
 * `panels/EquipmentPanel.svelte`. Pure: content, the grade, the cooldown.
 * The Provisions panel's window shows these lines.
 */
import { describeMod, fmt, pct } from '../items/format';
import { MATERIALS, QUALITY_TIERS, type QualityTier } from '../materials';
import { RESOURCES } from '../resources';
import { STATUSES } from '../statuses';
import { consumableSpec } from './index';

/** "Fine " for graded stock only: an ungraded card or salve has no grade word. */
export function gradeWord(id: string, quality: QualityTier): string {
  return MATERIALS[id]?.graded ? `${QUALITY_TIERS[quality].name} ` : '';
}

const resourceName = (id: string): string => (RESOURCES as Record<string, { name: string } | undefined>)[id]?.name ?? id;

/**
 * The card's lines: the name first, the description, then one line per
 * effect ("· Restores ...", "· <status> for 30s" with what the status does),
 * a spoiled grade's warning, the food rule and the cooldown left.
 * `coolingTicks`: ticks until it may be used again.
 */
export function provisionLines(id: string, quality: QualityTier, coolingTicks = 0): string[] {
  const def = MATERIALS[id];
  const spec = consumableSpec(id);
  const grade = QUALITY_TIERS[quality];
  const lines = [`${def?.icon ?? '📦'} ${gradeWord(id, quality)}${def?.name ?? id}`];
  if (def?.desc) lines.push(def.desc);
  for (const r of spec?.restore ?? []) {
    const flat = (r.flat ?? 0) * grade.mult;
    const share = (r.ofMax ?? 0) * grade.mult;
    const parts = [flat ? fmt(flat) : '', share ? pct(share) + ' of max' : ''].filter(Boolean).join(' + ');
    lines.push(`· Restores ${parts} ${resourceName(r.resource)} at once`);
  }
  for (const g of spec?.grants ?? []) {
    const sdef = STATUSES[g.id];
    if (!sdef) continue;
    const secs = sdef.duration ? `${Math.round(sdef.duration / 10)}s` : 'until cured';
    lines.push(`· ${sdef.icon} ${sdef.name} for ${secs}`);
    const intensity = (g as { intensity?: number }).intensity ?? 1;
    for (const r of sdef.restores ?? []) {
      const per = ((r.flat ?? 0) + (r.ofMax ?? 0) * 100) * intensity * grade.mult;
      if (per > 0) lines.push(`  ${resourceName(r.resource)} restored steadily over that time`);
    }
    for (const m of sdef.mods ?? []) lines.push(`  ${describeMod({ ...m, value: m.value * intensity * grade.mult })}`);
  }
  if (grade.mult < 0) lines.push('· Spoiled — this will do you harm');
  if (spec?.food) lines.push('· Eaten between fights. Pressed during a fight, it waits and is eaten when the fight ends.');
  if (coolingTicks > 0) lines.push(`· Not ready for another ${(coolingTicks / 10).toFixed(1)}s`);
  return lines;
}
