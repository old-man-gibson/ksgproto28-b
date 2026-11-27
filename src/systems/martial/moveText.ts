/**
 * A technique's move in words, as the Combat panel's card shows it. Port of
 * the old `techniqueMoveText` (`ui/lib/format.ts`).
 */
import type { DeepReadonly } from '../../kernel';
import { describeMod, pct } from '../items/format';
import { STATUSES } from '../statuses';
import { STYLE_LIST } from '../styles';
import type { TechniqueMove } from './defs';

const ticksText = (ticks: number): string => {
  const s = ticks / 10;
  return s < 60 ? `${Math.round(s)}s` : `${Math.floor(s / 60)}m ${Math.round(s % 60)}s`;
};

/** "2 × 140% weapon damage · +10% penetration · ⟳ 6s". */
export function moveText(move: DeepReadonly<TechniqueMove>): string {
  const parts: string[] = [];
  if (move.damageMult !== undefined) {
    const hits = move.hits && move.hits > 1 ? `${move.hits} × ` : '';
    parts.push(`${hits}${Math.round(move.damageMult * 100)}% weapon damage`);
  }
  // A counter states its bargain first: it answers during the enemy's swing.
  if (move.counter) parts.unshift(`🛡️ takes ${pct(move.counter.reduce)} off the blow it answers`);
  if (move.preventedMult) {
    const stopped = move.counter ? 'of the damage it blocked' : 'of the damage of the attack you parried';
    const type = move.damageType ? ` as ${move.damageType}` : '';
    parts.push(`+${Math.round(move.preventedMult * 100)}% ${stopped}${type}`);
  }
  if (move.penetration) parts.push(`+${pct(move.penetration)} penetration`);
  if (move.splash) parts.push(`${pct(move.splash)} splash`);
  for (const app of move.inflicts ?? []) parts.push(`${pct(app.chance ?? 1, 0)} to inflict ${STATUSES[app.id]?.name ?? app.id}`);
  if (move.buff) parts.push(`${move.buff.mods.map((m) => describeMod(m as Parameters<typeof describeMod>[0])).join(', ')} ⌛ ${ticksText(move.buff.duration)}`);
  if (move.staminaCost) parts.push(`${pct(move.staminaCost)} stamina`);
  if (move.momentum) {
    // Momentum exists only under a stance whose exertion ramps: say which.
    const ramping = STYLE_LIST.filter((st) => st.exertion?.ramp).map((st) => st.name);
    parts.push(`+${pct(move.momentum)} momentum (attack speed this fight, in ${ramping.join(' or ')})`);
  }
  parts.push(`⟳ ${ticksText(move.cooldown ?? 60)}`);
  return parts.join(' · ');
}
