/**
 * A condition's card in words (UI port U5): what it is doing, how much
 * longer, and how it ends. Port of `statusTipLines`, `resistanceTipLines`,
 * `immuneText` and `describeRemoval` of the old `ui/lib/format.ts`. Pure:
 * content and a published status (the statuses view's `StatusView`). The
 * first line is the header; lines opening with an em dash are sub-notes.
 * Read by the rail's condition chips and the battle stage's foe card.
 */
import type { DeepReadonly } from '../../kernel';
import { describeMod, fmt, pct } from '../items/format';
import { RESOURCES } from '../resources';
import { STATUSES, type StatusDef, type StatusRemoval } from './defs';
import type { ConditionResistance } from './engine';
import type { StatusView } from './index';

/** Ticks per second, for a per-tick figure read per second. */
const TPS = 10;

/**
 * "5s", "1m 5s": whole seconds (the old `ticksToTime`). A copy of `atlas/route.ts`
 * `ticksToTime`: that module reaches the world and combat, which import this
 * system. One of the copies UI port U11 merges.
 */
function ticksToTime(ticks: number): string {
  const s = ticks / 10;
  if (s < 60) return `${Math.round(s)}s`;
  const m = Math.floor(s / 60);
  return `${m}m ${Math.round(s % 60)}s`;
}

const typeName = (type: string): string => type.charAt(0).toUpperCase() + type.slice(1);
const poolName = (id: string): string => (RESOURCES as Record<string, { name: string } | undefined>)[id]?.name ?? id;

/** "Immune to poison conditions", "Immune to Bleeding and Burning". */
export function immuneText(immune: NonNullable<StatusDef['immune']>): string {
  const what = [...(immune.elements ?? []).map((e) => `${typeName(e).toLowerCase()} conditions`), ...(immune.ids ?? []).map((id) => STATUSES[id]?.name ?? id)];
  if (what.length === 0) return 'Immune to nothing';
  const last = what.pop()!;
  return `Immune to ${what.length ? `${what.join(', ')} and ` : ''}${last}`;
}

/** The resistance line: what resists it on this bearer, or none for a condition nothing resists by design. */
export function resistanceTipLines(reading: DeepReadonly<ConditionResistance>): string[] {
  switch (reading.kind) {
    case 'unresistable':
      return ['— Cannot be resisted'];
    case 'resisted': {
      const what = `${typeName(reading.element)} resistance ${pct(reading.total)}`;
      if (!reading.immune) return [`— Resisted by: ${what}`];
      return [reading.total >= 1 - 1e-9 ? `— Immune (${what})` : '— Immune'];
    }
    default:
      return [];
  }
}

/** One removal rule in words: "clears when you are healed", "eases when struck". */
function describeRemoval(rule: DeepReadonly<StatusRemoval>): string {
  const what = rule.effect === 'deescalate' ? 'eases' : rule.effect === 'reduce' ? 'weakens' : 'clears';
  switch (rule.on) {
    case 'heal':
      return rule.healKinds?.length ? `${what} on ${rule.healKinds.join(' / ')}` : `${what} when you are healed`;
    case 'damageTaken':
      return `${what} when struck`;
    case 'damageDealt':
      return `${what} when you strike`;
    case 'barFill':
      return `${what} on your next action`;
    case 'barDeplete':
      return `${what} when your action bar empties`;
    case 'combatEnd':
      return `${what} when the fight ends`;
    case 'cure':
      return `${what} with ${rule.tag ? `a ${rule.tag} cure` : 'a cure'}`;
    default:
      return `${what} on ${rule.on}`;
  }
}

/**
 * Everything worth saying about one held condition. `maxHp`: the bearer's
 * maximum health, which a surplus ledger is weighed against (0 when unknown).
 */
export function statusTipLines(held: DeepReadonly<StatusView>, maxHp: number): string[] {
  const def = STATUSES[held.id];
  if (!def) return [held.id];
  const lines: string[] = [`${def.icon} ${def.name}`, def.desc];
  const intensity = held.intensity;

  const dot = def.dot;
  if (dot) {
    const parts: string[] = [];
    if (dot.flat) parts.push(fmt(dot.flat * intensity * TPS));
    if (dot.currentHp) parts.push(`${pct(dot.currentHp * intensity * TPS, 2)} of current HP`);
    if (dot.maxHp) parts.push(`${pct(dot.maxHp * intensity * TPS, 2)} of max HP`);
    lines.push(`— ${parts.join(' + ')} ${typeName(dot.type)} per second`);
  }

  for (const mod of def.mods ?? []) lines.push(`— ${describeMod({ ...mod, value: mod.value * intensity })}`);
  if (def.immune) lines.push(`— ${immuneText(def.immune)}`);
  lines.push(...resistanceTipLines(held.resistance));
  for (const c of def.ceilings ?? []) {
    const sealed = Math.min(c.max ?? 1, c.per * intensity);
    lines.push(`— Max ${poolName(c.resource)} reduced by ${pct(sealed)}`);
  }
  if (def.damp) {
    const dulled = Math.min(def.damp.max ?? 1, def.damp.per * intensity);
    lines.push(`— ${def.damp.slot ?? 'Equipment'} bonuses reduced ${pct(dulled)}`);
  }
  if (def.healCap !== undefined) {
    const left = Math.max(0, held.ledger.dealt * def.healCap - held.ledger.healed);
    lines.push(`— Healing may undo only ${pct(def.healCap, 0)} of its damage (${fmt(left)} left)`);
  }
  if (held.ledger.debt > 0) {
    lines.push(`— Max ${poolName(held.debtPool ?? def.ceilingFromSpend?.resource ?? 'stamina')} reduced by ${pct(held.ledger.debt)}, lost to what you spent`);
  }

  // A surplus condition is its ledger: how much unwanted life went in, what
  // that is worth against the body carrying it, and how far the next rung is.
  if (def.surplus) {
    const surplus = held.ledger.surplus;
    lines.push(`— ${fmt(surplus)} healing added so far${maxHp ? ` (${pct(surplus / maxHp)} of its max HP)` : ''}`);
    const rung = (at: number | undefined, what: string) => {
      if (at === undefined || !maxHp) return;
      const need = maxHp * at;
      const left = Math.max(0, need - surplus);
      lines.push(`— ${what} at ${fmt(need)}${left > 0 ? ` — ${fmt(left)} to go` : ' — reached'}`);
    };
    rung(def.surplus.escalateAt, `Becomes ${STATUSES[def.escalatesTo!]?.name ?? 'a worse form'}`);
    rung(def.surplus.detonateAt, 'Bursts');
    if (def.surplus.decayShare) lines.push(`— That total falls ${pct(1 - Math.pow(1 - def.surplus.decayShare, TPS))} per second`);
  }

  if (held.stacks > 1) lines.push(`— ${held.stacks} stacks, intensity ${fmt(intensity)}`);

  // A capped condition looks as it did: say it is one dose from turning.
  if (held.escalation > 0) {
    const next = STATUSES[def.escalatesTo!];
    lines.push(`⚠ The next application becomes ${next?.icon ?? ''} ${next?.name ?? def.escalatesTo}`);
  }

  if (held.ticksLeft !== null) lines.push(`${ticksToTime(held.ticksLeft)} remaining`);
  else {
    const rules = held.removal ?? def.removal ?? [];
    lines.push(
      rules.length
        ? `Ends: ${rules.map(describeRemoval).join('; ')}`
        : // A ledger-borne condition has no clock: the ledger is one.
          def.surplus?.decayShare
          ? 'Ends when the healing total has decayed away'
          : 'Will not pass on its own',
    );
  }
  return lines;
}
