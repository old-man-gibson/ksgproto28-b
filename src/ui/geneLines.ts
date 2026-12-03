/**
 * What a body and its mutagens do, in words, the same wherever they describe
 * themselves: the Chromosome panel, the Combat panel's card of the body's
 * tool and the entry config window. Port of `describeGrant`, `mutagenLines`,
 * `geneArmNotes`, `modEffective`, `geneAbilityLanded` and `geneAbilityLines`
 * of the old `ui/lib/format.ts` (UI port U7).
 *
 * Pure: content, the chromosome and the stat block the caller passes (a
 * view's), never a view itself.
 */
import { attrName } from '../systems/attributes';
import { ticksToTime } from '../systems/clock';
import { describeMod, fmt, pct } from '../systems/items';
import {
  atGrade,
  damageTypeName,
  expressedMain,
  geneAbility,
  grantIsLive,
  priceGeneAbility,
  pricesABlow,
  type Chromosome,
  type GeneSpec,
  type MutagenArm,
  type MutagenDef,
} from '../systems/mutagens';
import { BASE_SPEED, STAT_NAMES, type AttributeId, type ContentMod, type DerivedStats, type StatKey } from '../systems/stats';
import { STATUSES } from '../systems/statuses';

const typeName = (type: string): string => damageTypeName(type as never).toLowerCase();

/** The capability chips of the mutagen family, in words (old `GRANT_WORDS`). */
const GRANT_WORDS: Record<string, string> = {
  ignores_dodge: 'the hit cannot be dodged (Active arm: the ability; Attacks arm: your attacks)',
  splits_target: 'the hit also hits every other enemy for a share of its damage (Active arm: the ability; Attacks arm: your attacks)',
};

/**
 * A capability in words, and whether any system asks about it. `arm`
 * matters: a mutagen capability is read only where it landed, so the same
 * chip is a real trick in one card and a dead letter in the next. Omit it to
 * ask whether anything, anywhere, reads it. The old `describeGrant`.
 */
export function describeGrant(grant: string, arm?: MutagenArm, spec?: GeneSpec | null): { text: string; live: boolean } {
  if (grant === 'onehand:*') return { text: '🤏 any two-hander in one hand', live: true };
  if (grant.startsWith('onehand:')) return { text: `🤏 two-handed ${grant.slice(8)} in one hand`, live: true };
  if (grant.startsWith('arms:+')) {
    const n = grant.slice(6);
    return { text: `🤚 ${n} extra arm${n === '1' ? '' : 's'}`, live: true };
  }
  if (grant.startsWith('telekinetic:')) {
    const n = grant.slice(12);
    return {
      text:
        `🌀 ${n} weapon slot${n === '1' ? '' : 's'} attack${n === '1' ? 's' : ''} by telekinesis instead of a hand: on a separate attack timer, no stamina cost,` +
        ` damage rises with Wisdom (capped)`,
      live: true,
    };
  }
  const live = grantIsLive(grant, arm, spec);
  // Conditions are open-ended, one per element: read off the status.
  if (grant.startsWith('inflicts_')) {
    const status = STATUSES[grant.slice('inflicts_'.length)];
    if (status) return { text: `${status.icon} the ability applies ${status.name}`, live };
  }
  return { text: `✦ ${GRANT_WORDS[grant] ?? grant.replace(/_/g, ' ')}`, live };
}

/**
 * A gene's description split back into the arms it was written for: the
 * descs read "Special: … Active: … Attacks: … Defenses: …". `rest` is what
 * came before any label. The old `geneArmNotes`.
 */
export function geneArmNotes(desc: string | undefined): { rest: string; arms: Partial<Record<MutagenArm, string>> } {
  const arms: Partial<Record<MutagenArm, string>> = {};
  if (!desc) return { rest: '', arms };
  const parts = desc.split(/\b(Special|Active|Attacks|Defenses):\s*/);
  // split() with one capture group yields [before, label, body, label, body…].
  const rest = parts[0].trim();
  for (let i = 1; i < parts.length - 1; i += 2) {
    arms[parts[i].toLowerCase() as MutagenArm] = parts[i + 1].trim().replace(/\s+/g, ' ');
  }
  return { rest, arms };
}

/**
 * What a secondary mutagen does, one line per thing, derived from its record:
 * what it contributes when it arrives (its effect) and what it does to
 * everything routed through it (its transform). The old `mutagenLines`.
 */
export function mutagenLines(def: MutagenDef): string[] {
  const out: string[] = [];
  const PENDING = ' — not implemented yet';
  // A fused mutagen carries a rekey and nothing else.
  if (def.rekey) {
    const element = typeName(def.rekey.to);
    if (def.rekey.kind === 'vulnerability') {
      out.push(`Changes one of your weaknesses to ${element}, same size`);
      out.push('The one nearest the centromere changes your first weakness, the next nearest your second; no effect once weaknesses run out');
    } else {
      out.push(`Rewrites ${def.rekey.kind} to ${element}${PENDING}`);
    }
    return out;
  }
  const grant = (g: string) => {
    const { text, live } = describeGrant(g);
    return `${text}${live ? '' : PENDING}`;
  };
  for (const mod of def.effect?.mods ?? []) out.push(describeMod(mod as ContentMod));
  for (const g of def.effect?.grants ?? []) out.push(grant(g));
  if (def.effect?.type) {
    out.push(
      `Damage type ${typeName(def.effect.type)}: replaces the damage type of the Attacks or Active arm if it is the heaviest type arriving there; no effect in other arms`,
    );
  }
  const t = def.transform;
  if (t?.mult !== undefined) out.push(`Effects of other mutagens routed through this socket: ×${t.mult.toFixed(2)} magnitude (less at low grades)`);
  if (t?.retype) {
    out.push(`Effects of other mutagens routed through this socket change damage type to ${typeName(t.retype)} (read only by the Attacks and Active arms)`);
  }
  for (const g of t?.grants ?? []) out.push(`Effects of other mutagens routed through this socket add: ${grant(g).replace(/^✦ /, '')}`);
  if (out.length === 0) out.push('No effect');
  return out;
}

/** " (while bone)": the condition a body's modifier holds under (the old `modCondition`, for a gene's modifiers). */
export function geneModCondition(mod: ContentMod & { requiresTag?: string }): string {
  return mod.requiresTag ? ` (while ${mod.requiresTag})` : '';
}

/**
 * What a `fromStat` modifier comes to now, against the stat block: the
 * number felt, not the conversion rate. Null for an ordinary modifier. The
 * old `modEffective`.
 */
export function modEffective(stats: Readonly<Record<string, number>>, mod: ContentMod): string | null {
  if (!mod.fromStat) return null;
  const source = stats[mod.fromStat];
  if (!Number.isFinite(source)) return null;
  return describeMod({ ...mod, value: mod.value * source, fromStat: undefined });
}

/** What the gene card reads besides the chromosome: the stat block and the attributes. */
export interface GeneReads {
  stats: Readonly<Record<string, number>>;
  /**
   * An attribute as the formulas read it (`formulaAttr`): the price reads it, and the line prints it.
   * The old line printed the real value (`attrValue`); the two differ only while an attribute
   * ceiling holds the attribute, and the one gene priced off an attribute (Tarunavak) is left behind.
   */
  formulaAttr: (attr: AttributeId) => number;
}

/**
 * What the body's tool lands for now, or null when it has no headline
 * damage (it does not price a blow). The old `geneAbilityLanded`; a wind-up's
 * crit factor waits with the wind-up.
 */
export function geneAbilityLanded(chromo: Chromosome, r: GeneReads): number | null {
  const ability = geneAbility(chromo);
  if (!ability || ability.spec.type !== 'gene') return null;
  const spec = ability.spec;
  if (!pricesABlow(spec)) return null;
  const stats = r.stats as Readonly<DerivedStats>;
  const priced = priceGeneAbility(spec, stats, ability.name, { attr: r.formulaAttr }).damage;
  return spec.incant ? priced * Math.max(1, stats.critDamage) : priced;
}

const statusNames = (ids: readonly string[]): string => ids.map((i) => STATUSES[i]?.name ?? i).join('/');

/**
 * What the body's tool does, one line per thing, in the order the price is
 * worked out: `(flat + power × fromStat) × speed × (1 + amplifiedBy)`, then
 * what it does besides or instead of landing. The old `geneAbilityLines`.
 * A wind-up and a buff gene ability say they wait for a later port: their
 * combat rules are not ported (no content through floor 20 reaches them).
 */
export function geneAbilityLines(chromo: Chromosome, r: GeneReads): string[] {
  const ability = geneAbility(chromo);
  if (!ability) return [];
  const spec = ability.spec;
  if (spec.type === 'buff') return ['A buff gene ability waits for a later port.'];
  if (spec.type !== 'gene') return [];
  if (spec.incant) return ['This gene ability (a wind-up) waits for a later port.'];
  const stats = r.stats as Readonly<DerivedStats>;
  const grade = expressedMain(chromo);
  const landed = geneAbilityLanded(chromo, r);
  const out: string[] = [];
  const base: string[] = [];
  if (spec.flat) base.push(`${fmt(spec.flat)} base`);
  if (spec.power !== undefined) {
    const rate = spec.power === 1 ? '' : `${pct(spec.power)} of `;
    if (spec.fromStat !== undefined) base.push(`${rate}your ${STAT_NAMES[spec.fromStat as StatKey]} (${fmt(stats[spec.fromStat as StatKey])})`);
    else if (spec.fromAttr !== undefined) base.push(`${rate}your ${attrName(spec.fromAttr)} (${fmt(r.formulaAttr(spec.fromAttr))})`);
  }
  const mults: string[] = [];
  if (spec.scalesWithSpeed) mults.push(`×${(stats.speed / BASE_SPEED).toFixed(2)} for Speed (${fmt(stats.speed)})`);
  if (spec.amplifiedBy) {
    const held = stats[spec.amplifiedBy as StatKey];
    mults.push(`×${Math.max(0, 1 + held).toFixed(2)} for ${STAT_NAMES[spec.amplifiedBy as StatKey]} (${pct(held)})`);
  }
  // A blow priced at nothing that does something else says so in words.
  const doesElse = !!spec.grants?.length || !!spec.inflicts?.length || !!spec.clearsField;
  if (landed !== null && Math.round(landed) === 0 && doesElse) {
    out.push('Deals no damage; its effects are the lines below');
  } else if (landed !== null) {
    out.push(
      `${fmt(landed)} ${typeName(spec.damageType ?? 'bludgeoning')} damage` +
        (base.length ? ` — ${base.join(' + ')}` : '') +
        (mults.length ? `, ${mults.join(', ')}` : ''),
    );
  }
  if (spec.volley) {
    const hits = Math.max(1, Math.round(atGrade(spec.volley.hits, grade)));
    out.push(`Your telekinetic weapons make ${hits} strikes in total over ${ticksToTime(spec.volley.ticks)}, taking turns`);
    out.push('No damage of its own: each strike is a normal hit from that weapon');
  }
  if (spec.clearsField) {
    out.push('Removes every condition from everyone in the fight, you included');
    out.push('Damage × the number of conditions removed (unchanged if none)');
  }
  for (const app of spec.grants ?? []) {
    const held = spec.grantDuration ? ` for ${ticksToTime(Math.max(1, Math.round(atGrade(spec.grantDuration, grade))))}` : '';
    out.push(`Puts ${STATUSES[app.id]?.name ?? app.id} on you${held}`);
  }
  if (spec.sure) out.push('Cannot be dodged');
  if (spec.riders?.length) {
    out.push(`Extra damage, resisted separately: ${spec.riders.map((x) => `${fmt(x.value)} ${typeName(x.type)}`).join(' and ')}`);
  }
  if (spec.splashAll && spec.splash) out.push(`${pct(spec.splash)} of the hit also hits every other enemy`);
  else if (spec.splashAll) out.push('Splash from other sources hits every other enemy instead of one');
  else if (spec.splash) out.push(`${pct(spec.splash)} of the hit also hits a random flanker`);
  if (spec.sizeDouble) out.push(`Damage ×2 for every ${spec.sizeDouble} size steps the target is smaller than you`);
  if (spec.execute) out.push(`Kills the target if its remaining HP is at or below ${pct(spec.execute)} of the damage this hit dealt`);
  if (spec.stun) out.push(`Knocks ${spec.stun} ticks off the target's action bar`);
  if (spec.selfDelay) out.push(`Knocks ${spec.selfDelay} ticks off your own action bar`);
  if (spec.inflicts?.length) out.push(`Applies ${statusNames(spec.inflicts.map((a) => a.id))}`);
  return out;
}
