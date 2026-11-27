/**
 * Words for the fight feed and the fight summary window. Port of
 * `damageTipLines` and `stepText` of the old `ui/lib/format.ts`, the
 * `tallied` filter of the old Combat panel and the duration and heal names
 * of the old `DefeatModal.svelte`. Pure: the panel calls it with what the
 * log and combat views publish.
 */
import { TPS, type DeepReadonly } from '../../kernel';
import { fmt, pct } from '../items/format';
import type { DamageReport, DamageStep, LogTally } from '../log';

export interface TipLine {
  kind: 'base' | 'sub' | 'line' | 'note' | 'total';
  text: string;
}

/** Display name of a damage type (old `DAMAGE_TYPE_NAMES`: the id with a capital). */
const typeName = (type: string): string => type.charAt(0).toUpperCase() + type.slice(1);

function stepText(step: DeepReadonly<DamageStep>): string {
  if (step.mult !== undefined) return `×${+step.mult.toFixed(2)} ${step.label}`;
  if (step.value !== undefined) return `${step.label} ${fmt(step.value)}`;
  return step.label;
}

/**
 * The whole story behind one feed number: how the blow was built, what types
 * it arrived as, what each defence took out of it, and what landed. Rows that
 * would read as zero are left out.
 */
export function damageTipLines(report: DeepReadonly<DamageReport>): TipLine[] {
  const out: TipLine[] = [
    { kind: 'base', text: `${report.label} → ${report.target}` },
    { kind: 'sub', text: report.hits > 1 ? `Swing (×${report.hits} hits):` : 'Swing:' },
  ];
  for (const s of report.steps) out.push({ kind: 'line', text: stepText(s) });
  out.push({ kind: 'sub', text: report.slices.length > 1 ? 'Damage types:' : 'Damage type:' });
  for (const s of report.slices) {
    out.push({ kind: 'line', text: `${typeName(s.type)} — ${s.source}: ${fmt(s.raw)} → ${fmt(s.dealt)}` });
    if (s.armor > 0.005) out.push({ kind: 'note', text: `🛡 armor absorbed ${fmt(s.armor)}` });
    if (s.resisted > 0.005) out.push({ kind: 'note', text: `⛨ ${pct(s.resistance)} resistance shed ${fmt(s.resisted)}` });
    else if (s.resisted < -0.005) out.push({ kind: 'note', text: `⚠ vulnerable to it — ${fmt(-s.resisted)} extra (${pct(-s.resistance)})` });
    if (s.pierced > 0.0001) out.push({ kind: 'note', text: `⟂ penetration erased ${pct(s.pierced)} of its ${typeName(s.type)} resistance` });
    if ((s.warded ?? 0) > 0.005) out.push({ kind: 'note', text: `✷ Ward absorbed ${fmt(s.warded!)}` });
  }
  const raw = report.slices.reduce((sum, s) => sum + s.raw, 0);
  const blocked = report.slices.reduce((sum, s) => sum + s.armor + Math.max(0, s.resisted) + (s.warded ?? 0), 0);
  const extra = report.slices.reduce((sum, s) => sum + Math.max(0, -s.resisted), 0);
  // Worth a total only when more than one defence or type had a say.
  const layered = report.slices.length > 1 || report.slices.some((s) => s.armor > 0.005 && s.resisted > 0.005);
  if (blocked > 0.005 && layered) out.push({ kind: 'line', text: `Stopped ${fmt(blocked)} of ${fmt(raw)} (${pct(blocked / raw)})` });
  if (extra > 0.005) out.push({ kind: 'line', text: `Vulnerability added ${fmt(extra)}` });
  // Armor and resistance can eat a blow whole: it still lands for 1.
  const landed = report.slices.reduce((sum, s) => sum + s.dealt, 0);
  const swallowed = report.slices.some((s) => Math.round(s.raw - s.armor - s.resisted) < s.dealt);
  if (swallowed || Math.round(landed) < report.total) out.push({ kind: 'note', text: '⤓ every blow lands for at least 1' });
  out.push({ kind: 'total', text: `${fmt(report.total)} damage ${report.incoming ? 'taken' : 'dealt'}` });
  return out;
}

/**
 * The rows of an affliction total worth drawing. Totals add up at full
 * precision and round for display, so a run that has just started reads 0
 * for its first ticks: a row appears once it has something to report.
 */
export function tallied(tally: readonly DeepReadonly<LogTally>[]): DeepReadonly<LogTally>[] {
  return tally.filter((t) => Math.round(t.qty) !== 0);
}

/**
 * Keys for the feed's lines that hold from one publish to the next, so a
 * card opened on a line stays on that line while newer lines push in. The
 * feed loses lines at its start, gains them at its end, and its last line
 * may fold in place; the views are new objects on each publish, so the
 * lines are matched by text. `prev` and `prevKeys` are the last call's
 * texts and answer; a line with no match gets a new key from `next`.
 */
export function alignKeys(prev: readonly string[], prevKeys: readonly number[], texts: readonly string[], next: () => number): number[] {
  // The lines the start lost: the smallest k with prev[k..] matching the new
  // list's start, the last old line (which may have folded) not compared.
  // With only the last old line left to match, it must match unchanged.
  let shift = -1;
  for (let k = 0; k < prev.length && shift < 0; k++) {
    let ok = k < prev.length - 1 || (texts.length > 0 && prev[k] === texts[0]);
    for (let i = 0; ok && k + i < prev.length - 1; i++) {
      if (i >= texts.length || prev[k + i] !== texts[i]) ok = false;
    }
    if (ok) shift = k;
  }
  return texts.map((_, i) => (shift >= 0 && shift + i < prev.length ? prevKeys[shift + i] : next()));
}

/** "12.5s", "2m 5s": a fight's length (the old summary window's `duration`). */
export function fightDuration(ticks: number): string {
  const s = Math.abs(ticks) / TPS;
  return s >= 60 ? `${Math.floor(s / 60)}m ${Math.round(s % 60)}s` : `${s.toFixed(1)}s`;
}

/** Names of the heal kinds a ledger counts. */
export const HEAL_NAMES: Record<string, string> = {
  rest: 'Resting',
  idle: 'Natural mending',
  salve: 'Salves',
  draught: 'Draughts',
  spell: 'Restorative magic',
  lifesteal: 'Damage converted to health',
  other: 'Other',
};

/** The summary window's title by outcome. */
export function summaryTitle(outcome: string): string {
  return outcome === 'dead' ? '💀 You died' : outcome === 'knocked_out' ? '💫 You were knocked out' : '⚔️ Fight over';
}
