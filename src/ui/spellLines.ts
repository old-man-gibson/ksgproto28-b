/**
 * What a spell does, in words, the same everywhere a spell describes itself:
 * the grimoire, the bench previews, the miracle cards and the Combat panel's
 * card. Port of `targetLabel`, `conditionEffects`, `conditionTotal`,
 * `grantLine`, `counterLines` and `specLines` of the old `ui/lib/format.ts`
 * (UI port U6). The short "Label: fact" form of `spellcraft/lines.ts` stays
 * for the spellcraft view's `lines`; the tutorial's card shows the old
 * card's cost, cooldown and damage type (UI port U8).
 *
 * Pure: it reads content only, never a view.
 */
import { ticksToTime } from '../systems/clock';
import { describeMod, fmt, pct } from '../systems/items';
import { RESOURCES } from '../systems/resources';
import { counterEfficiency, matchCeiling, OTHERS_POWER, type SpellSpec } from '../systems/spellcraft';
import { immuneText, STATUSES, type StatusApplication } from '../systems/statuses';

const TPS = 10;

/** "Fire", "Slashing": the old `DAMAGE_TYPE_NAMES`. */
const typeName = (type: string): string => type.charAt(0).toUpperCase() + type.slice(1);

const TARGET_LABEL: Record<string, string> = {
  one: '👤 one foe',
  others: '👥 every foe',
  self: '🙋 yourself',
};

/**
 * Where the working lands. A spell that neither strikes nor heals somebody
 * else, and lays nothing on them, touches only its speaker, whatever address
 * the sentence carried. The old `targetLabel`.
 */
export function targetLabel(spec: SpellSpec): string {
  if (spec.counter) return '🪤 an enemy casting';
  const outward = spec.strikes.length > 0 || spec.healsEnemy === true || (spec.afflicts?.length ?? 0) > 0;
  return TARGET_LABEL[outward ? spec.target : 'self'];
}

/**
 * What a condition does at an intensity, as short phrases: its rate first,
 * then what it blocks or changes. `self` reads it as worn by the player. The
 * old `conditionEffects`.
 */
export function conditionEffects(id: string, intensity = 1, self = false): string[] {
  const def = STATUSES[id];
  if (!def) return [];
  const bits: string[] = [];
  const dot = def.dot;
  if (dot) {
    const parts: string[] = [];
    if (dot.flat) parts.push(fmt(dot.flat * intensity * TPS));
    if (dot.currentHp) parts.push(`${pct(dot.currentHp * intensity * TPS, 2)} of current HP`);
    if (dot.maxHp) parts.push(`${pct(dot.maxHp * intensity * TPS, 2)} of max HP`);
    if (parts.length) parts.push(`${typeName(dot.type)} per second`);
    if (parts.length) bits.push(parts.join(' + '));
  }
  for (const r of def.restores ?? []) {
    const per: string[] = [];
    if (r.flat) per.push(fmt(r.flat * intensity * TPS));
    if (r.ofMax) per.push(`${pct(r.ofMax * intensity * TPS, 2)} of max`);
    bits.push(`${per.join(' + ')} ${(RESOURCES as Record<string, { name: string } | undefined>)[r.resource]?.name ?? r.resource} per second`);
  }
  if (def.pacifiesFlankers) bits.push('enemies beyond the front cannot act');
  if (def.incomingMissChance) {
    bits.push(`${Math.round(def.incomingMissChance * intensity * 100)}% of blows against ${self ? 'you' : 'them'} miss (after dodge)`);
  }
  if (def.missChance) bits.push(`${Math.round(def.missChance * intensity * 100)}% of ${self ? 'your' : 'their'} attacks miss`);
  if (def.invertsDots?.length) {
    bits.push(`${def.invertsDots.map((i) => STATUSES[i]?.name ?? i).join('/')} heals ${self ? 'you' : 'them'} instead of harming`);
  }
  for (const b of def.blocks ?? []) bits.push(`cannot ${b === 'spell' ? 'cast' : 'attack'}`);
  // Mods are stated per unit of intensity and scaled when read, so the card scales them too.
  for (const m of def.mods ?? []) bits.push(describeMod({ ...m, value: m.value * intensity }));
  if (def.immune) bits.push(immuneText(def.immune));
  return bits;
}

/**
 * What a flat condition deals over its whole life, when the life is known.
 * A dot priced off the target's health has no honest total. The old
 * `conditionTotal`.
 */
function conditionTotal(id: string, intensity: number, ticks: number | null): string | null {
  const dot = STATUSES[id]?.dot;
  if (!dot || !ticks || !dot.flat || dot.currentHp || dot.maxHp) return null;
  return fmt(dot.flat * intensity * ticks);
}

/** A granted or laid condition: glyph, name, lifetime and what it does. The old `grantLine`. */
export function grantLine(app: StatusApplication): string {
  const def = STATUSES[app.id];
  if (!def) return app.id;
  const strength = app.intensity ?? 1;
  const bits = conditionEffects(app.id, strength, true);
  // The application may set its own lifetime (psionic coherence buys duration).
  const held = app.duration ?? def.duration;
  const time = typeof held === 'number' && held ? ` ⌛ ${ticksToTime(held)}` : '';
  return `${def.icon} ${def.name}${time}${bits.length ? ` — ${bits.join(', ')}` : ''}`;
}

const statusNames = (ids: readonly string[]): string => ids.map((i) => STATUSES[i]?.name ?? i).join('/');

/**
 * A counterspell before it has met anything: when it fires, what it is worth
 * untuned, what its tuning can add, and who burns. The old `counterLines`.
 */
export function counterLines(spec: SpellSpec): string[] {
  const counter = spec.counter;
  if (!counter) return [];
  const floor = counterEfficiency(counter, {});
  const lines = ['🪤 Counterspell: fires when an enemy casts, never on its own'];
  const terms = [`undo ${pct(floor.base)}`];
  if (floor.arcane) terms.push(`arcane +${pct(floor.arcane)}`);
  lines.push(`Efficiency ${pct(floor.efficiency)} before matching (${terms.join(', ')})`);
  if (floor.tuned > 0) {
    const tuned = Object.entries(counter.tuning)
      .map(([element, units]) => `${typeName(element).toLowerCase()} ×${units}`)
      .join(', ');
    lines.push(`Tuned to ${tuned}: each tier the enemy spell shares adds +${pct(floor.perUnit)}, up to +${pct(matchCeiling(floor.tuned))}`);
  }
  const who = spec.target === 'self' ? 'you take' : spec.target === 'others' ? 'every enemy takes' : 'its caster takes';
  const burn = spec.target === 'others' ? counter.burn * OTHERS_POWER : counter.burn;
  const times = (counter.burns ?? 1) > 1 ? `, ${counter.burns} times` : '';
  lines.push(
    `The enemy spell loses that share of its effect (all of it at 100% or more); ${who} manaburn of efficiency × ${burn.toFixed(2)} spell power${times}`,
  );
  return lines;
}

/** A spell's mechanics, one line per thing it does. The old `specLines`. */
export function spellCardLines(spec: SpellSpec): string[] {
  const lines: string[] = counterLines(spec);
  for (const s of spec.strikes) {
    let line = s.untyped
      ? `${s.power.toFixed(2)}× spell power, untyped — ignores resistance and weakness alike`
      : `${s.power.toFixed(2)}× spell power ${typeName(s.type)}`;
    if (s.orType && !s.untyped) line += ` or ${typeName(s.orType)} — whichever they resist less`;
    if ((s.hits ?? 1) > 1) line += ` ×${s.hits}`;
    if (s.penetration && !s.untyped) line += `, ${Math.round(s.penetration * 100)}% penetration`;
    if (s.critBonus) line += ` · ${s.critBonus > 0 ? '+' : '−'}${Math.abs(Math.round(s.critBonus * 100))}% crit chance`;
    if (s.critDamageBonus) line += ` · ${s.critDamageBonus > 0 ? '+' : '−'}${Math.abs(Math.round(s.critDamageBonus * 100))}% crit damage`;
    if (s.followUp) line += ` · ×${s.followUp} if the strike before it landed`;
    if (s.altGroup !== undefined) line += ` · an "or" alternative — one is rolled per cast`;
    if (s.onlyIf) {
      line += s.onlyIf.length
        ? ` · only while the target is ${s.onlyIf.map((i) => STATUSES[i]?.name ?? i).join('/')}`
        : ` · never fires (its "if" names no condition)`;
    }
    // Identical applications group: "fourfold glacier" reads as one line with a count.
    const grouped = new Map<string, { a: StatusApplication; n: number }>();
    for (const a of s.inflicts ?? []) {
      const key = `${a.id}|${a.intensity ?? 1}|${a.chance ?? 1}|${a.duration ?? ''}`;
      const g = grouped.get(key);
      if (g) g.n += 1;
      else grouped.set(key, { a, n: 1 });
    }
    const inflicts = [...grouped.values()]
      .map(({ a, n }) => {
        const name = STATUSES[a.id]?.name ?? a.id;
        const intensity = a.intensity ?? 1;
        const strength = intensity !== 1 ? ` ×${intensity.toFixed(1)}` : '';
        const times = n > 1 ? `, applied ${n} times` : '';
        const base = a.duration === 'permanent' ? null : (a.duration ?? STATUSES[a.id]?.duration);
        const clock = base ? ` ⌛ ${Math.round(base / TPS)}s` : ' until removed';
        const effects = conditionEffects(a.id, intensity);
        const total = conditionTotal(a.id, intensity, base ?? null);
        const does = effects.length ? ` — ${effects.join(', ')}${total ? ` ≈ ${total} in all` : ''}` : '';
        return `${Math.round((a.chance ?? 1) * 100)}% ${name}${strength}${clock}${times}${does}`;
      })
      .join('; ');
    if (inflicts) line += ` · ${inflicts}`;
    lines.push(line);
  }
  if (spec.splash) lines.push(`${Math.round(spec.splash * 100)}% of each strike also hits a random flanker`);
  if (spec.heal && spec.healsEnemy) {
    // Thresholds read off the statuses, so retuning them retunes the card.
    const grow = STATUSES.overgrowth;
    const burst = STATUSES.proliferating;
    const type = typeName(burst?.surplus?.detonateType ?? 'poison').toLowerCase();
    lines.push(
      `Heals the target ${spec.heal.toFixed(2)}× spell power (restores its HP if it is wounded)`,
      `The full amount is added to its overgrowth, wounded or not. At ${pct(grow?.surplus?.escalateAt ?? 0)} of its max HP: ${burst?.name ?? 'proliferating'}. At ${pct(burst?.surplus?.detonateAt ?? 0)}: it takes the whole total as damage, and every other enemy takes ${pct(burst?.surplus?.detonateShare ?? 0)} of it as ${type}`,
    );
  } else if (spec.heal) {
    lines.push(`Restores ${spec.heal.toFixed(2)}× spell power health`);
  }
  if (spec.buff) {
    lines.push(`Gives you ${spec.buff.name} ⌛ ${Math.round(spec.buff.duration / TPS)}s — ${spec.buff.mods.map((m) => describeMod(m)).join(', ')}`);
  }
  for (const app of spec.grants ?? []) lines.push(`Grants ${grantLine(app)}`);
  for (const app of spec.afflicts ?? []) lines.push(`Afflicts ${grantLine(app)}`);
  if (spec.transfers) {
    lines.push(`Removes your own ${statusNames(spec.transfers.statuses)} and inflicts it on the target at ×${spec.transfers.mult} of its intensity`);
  }
  if (spec.amplify) {
    lines.push(`${statusNames(spec.amplify.statuses)} already on the target is intensified ×${spec.amplify.mult} and refreshed`);
  }
  if (spec.empowered) {
    lines.push(`Damage and healing ×${spec.empowered.mult} while anyone in the fight is afflicted by ${statusNames(spec.empowered.statuses)}`);
  }
  if (spec.sure) lines.push('Cannot be dodged');
  if (!lines.length) lines.push('Does nothing at all');
  return lines;
}

/**
 * The cost and clock row under a spell's name (the old `spellStats`
 * snippet's first row): the target, each pool this school spends, the
 * cooldown. Each school spends its own pool, so a zero cost is left out.
 */
export function spellStatBits(spec: SpellSpec): string[] {
  const bits = [targetLabel(spec)];
  if (spec.manaCost > 0) bits.push(`💧 ${spec.manaCost} mana`);
  if (spec.focusCost) bits.push(`🧠 ${spec.focusCost.toFixed(2)} focus`);
  if (spec.staminaCost) bits.push(`🌬️ ${spec.staminaCost} stamina`);
  bits.push(`⏱️ every ${(spec.cooldown / TPS).toFixed(1)}s`);
  return bits;
}
