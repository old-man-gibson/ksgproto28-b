/**
 * What eating a dish does, in words: the grade ledger's "Eaten" lines. Port
 * of `restoreText` and `foodLines` of the old `ui/lib/format.ts` (UI port U7).
 *
 * Pure: it reads content only, never a view.
 */
import { SPOILED } from '../systems/cooking';
import { fmt } from '../systems/items';
import { MATERIALS, QUALITY_TIERS, type QualityTier } from '../systems/materials';
import { RESOURCES } from '../systems/resources';
import { grantLine } from './spellLines';

/** "+12 and +5% of max Health". The old `restoreText`. */
export function restoreText(r: { resource: string; flat?: number; ofMax?: number }): string {
  const name = (RESOURCES as Record<string, { name: string } | undefined>)[r.resource]?.name ?? r.resource;
  const bits: string[] = [];
  if (r.flat) bits.push(`+${fmt(r.flat)}`);
  if (r.ofMax) bits.push(`+${Math.round(r.ofMax * 100)}% of max`);
  return `${bits.join(' and ')} ${name}`;
}

/**
 * What eating a dish at a grade does, as the game applies it: the grade's
 * multiplier scales every restore and every granted condition's intensity,
 * and a negative multiplier (Refuse) swaps the whole effect for the illness.
 * Empty for a material that cannot be eaten. The old `foodLines`.
 */
export function foodLines(materialId: string, quality: QualityTier): string[] {
  const spec = MATERIALS[materialId]?.consumable;
  if (!spec) return [];
  const scale = QUALITY_TIERS[quality].mult;
  if (scale < 0) return [grantLine({ id: SPOILED, intensity: -scale })];
  return [
    ...(spec.restore ?? []).map((r) =>
      restoreText({ ...r, ...(r.flat ? { flat: r.flat * scale } : {}), ...(r.ofMax ? { ofMax: r.ofMax * scale } : {}) }),
    ),
    ...(spec.grants ?? []).map((g) => grantLine({ ...g, intensity: (g.intensity ?? 1) * scale })),
  ];
}
