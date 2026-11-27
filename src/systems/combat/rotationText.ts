/**
 * The Combat panel's Active Skills list without a browser: which cards are
 * drawn, where a move puts a card, and the words of a card's right-hand slot
 * and of its card. Port of the old `ui/lib/rotationView.ts`, the slot rules
 * of `ui/lib/reorder.ts`, `Game.moveSkillTo`, and `whenText`, `statusText`,
 * `statusLong` of the old Combat panel, with the trigger names of the old
 * `core/systems/triggers.ts`.
 */
import type { DeepReadonly } from '../../kernel';
import type { SkillTrigger, TriggerCondition } from './triggers';

type Triggers = Readonly<Record<string, DeepReadonly<SkillTrigger> | undefined>>;

/**
 * The rotation as the panel shows it: a benched technique (switched off)
 * lives under its skill elsewhere, so it is hidden here. Every rank, move
 * button and drop target works on this list.
 */
export function visibleIds(order: readonly string[], triggers: Triggers): string[] {
  return order.filter((id) => !(id.startsWith('technique:') && triggers[id]?.enabled === false));
}

/** Why a rank is not a turn, or null: a card switched off, or a counter. */
export function rankNote(counter: boolean, off: boolean): string | null {
  if (off) return 'Order: switched off.';
  if (counter) return 'Order: not fired in turn. Counters fire on a trigger.';
  return null;
}

/**
 * Where a card put into `slot` (a gap: 0 before the first, `visible.length`
 * after the last) goes: before the id returned, or last for null; undefined
 * when the move goes nowhere (its own gaps, or outside the list).
 */
export function slotTarget(visible: readonly string[], id: string, slot: number): string | null | undefined {
  const at = visible.indexOf(id);
  if (at === -1 || !Number.isInteger(slot) || slot < 0 || slot > visible.length) return undefined;
  if (slot === at || slot === at + 1) return undefined;
  return slot === visible.length ? null : visible[slot];
}

/** One place up (-1) or down (+1) among the drawn cards: the target for `moveBefore`, or undefined at an end. */
export function stepTarget(visible: readonly string[], id: string, dir: -1 | 1): string | null | undefined {
  const from = visible.indexOf(id);
  return slotTarget(visible, id, dir === -1 ? from - 1 : from + 2);
}

/**
 * The whole order with `id` moved before `beforeId` (last for null). The
 * old `moveSkillTo`: the order tried now is written out whole, so the ids
 * not ordered by the player take their places, and hidden ones travel along.
 * Unchanged when `id` is not in it or the target is unknown.
 */
export function moveBefore(order: readonly string[], id: string, beforeId: string | null): string[] {
  const out = [...order];
  const from = out.indexOf(id);
  if (from === -1 || id === beforeId) return out;
  out.splice(from, 1);
  const at = beforeId === null ? out.length : out.indexOf(beforeId);
  if (at === -1) out.splice(from, 0, id);
  else out.splice(at, 0, id);
  return out;
}

/** "5s", "1m 5s" (old `ticksToTime`). */
export function ticksText(ticks: number): string {
  const s = ticks / 10;
  if (s < 60) return `${Math.round(s)}s`;
  return `${Math.floor(s / 60)}m ${Math.round(s % 60)}s`;
}

/** A technique's status, as the martial view publishes it (`TechniqueStatus`). */
export type StatusState =
  | { kind: 'ready' | 'primed' | 'off' | 'gated' }
  | { kind: 'unarmed'; family: string }
  | { kind: 'state'; needs: 'wielded' | 'grounded' | 'sheathed' | 'impaled' | 'readied' }
  | { kind: 'cooldown'; ticks: number }
  | { kind: 'position'; from: readonly string[] }
  | { kind: 'trigger'; event?: string };

const STATE_SHORT: Record<string, string> = {
  wielded: 'no weapon',
  grounded: 'none down',
  sheathed: 'none hidden',
  impaled: 'none stuck',
  readied: 'none held',
};
const STATE_LONG: Record<string, string> = {
  wielded: 'Needs a weapon in hand.',
  grounded: 'Needs your weapon on the ground to pick up.',
  sheathed: 'Needs a blade sheathed.',
  impaled: 'Needs your weapon stuck in an enemy to pull out.',
  readied: 'Needs a spell held ready.',
};

/** Short phrases for "waiting for <event>". */
export const EVENT_SHORT: Record<string, string> = {
  onHit: 'being hit',
  onCrit: 'a crit',
  onParry: 'a parry',
  onDodge: 'a dodge',
  onGraze: 'a graze',
  onEncounterStart: 'fight start',
  onEnemyCast: 'an enemy cast',
};

/** What a card waits for, squeezed to fit beside the name. `posIcon` names a position by its icon. */
export function statusShort(s: StatusState, posIcon: (id: string) => string): string {
  switch (s.kind) {
    case 'off':
      return 'off';
    case 'unarmed':
      return `needs ${s.family}`;
    case 'state':
      return STATE_SHORT[s.needs];
    case 'cooldown':
      return ticksText(s.ticks);
    case 'position':
      return `⏳ ${s.from.map(posIcon).join('')}`;
    case 'trigger':
      return `⏳ ${s.event ? (EVENT_SHORT[s.event] ?? s.event) : 'its conditions'}`;
    case 'gated':
      return 'blocked';
    case 'primed':
      return 'primed';
    default:
      return 'ready';
  }
}

/** The same answer spelled out, for the card; empty where the short one says it all. */
export function statusLong(s: StatusState, posName: (id: string) => string): string {
  switch (s.kind) {
    case 'state':
      return STATE_LONG[s.needs];
    case 'position':
      return `Waiting to be ${s.from.map(posName).join(' or ')}.`;
    case 'trigger':
      return `Waiting for ${s.event ? (EVENT_SHORT[s.event] ?? s.event) : 'its conditions'}.`;
    case 'gated':
      return 'Blocked by the conditions you set.';
    default:
      return '';
  }
}

/**
 * A card's right-hand answer to "when does this go off?". A live blocker
 * wins (a wind-up still being spoken, the cooldown, a position not held, a
 * reflex with nothing to answer); with nothing in the way it falls back to
 * the move's own cadence. The old `whenText`.
 */
export function whenText(
  status: StatusState | null,
  cd: number,
  off: boolean,
  base: number | undefined,
  speaking: number | undefined,
  posIcon: (id: string) => string,
): string {
  if (off) return 'off';
  if (speaking !== undefined && speaking > 0) return `winding up — ${ticksText(speaking)}`;
  if (cd > 0) return `⟳ ${ticksText(cd)}`;
  if (status && status.kind !== 'ready' && status.kind !== 'cooldown') return status.kind === 'primed' ? 'primed' : statusShort(status, posIcon);
  return base !== undefined ? `⟳ ${ticksText(base)}` : 'ready';
}

/** Trigger events by name (old `TRIGGER_EVENTS`). */
export const EVENT_NAMES: Record<string, string> = {
  onHit: 'On being hit',
  onCrit: 'On landing a crit',
  onParry: 'On parrying a blow',
  onDodge: 'On dodging an attack',
  onGraze: 'On grazing a miss',
  onEncounterStart: 'On encounter start',
  onEnemyCast: 'On an enemy casting',
};

/** Trigger subjects by name, with the unit of a number (old `TRIGGER_SUBJECTS`). */
export const SUBJECT_NAMES: Record<string, { name: string; unit?: '%' }> = {
  'player.status': { name: 'You Are Afflicted By' },
  'player.statusCount': { name: 'Your Afflictions' },
  'enemy.status': { name: 'Enemy Is Afflicted By' },
  'enemy.statusCount': { name: 'Enemy Afflictions' },
  'enemy.hpPct': { name: 'Enemy HP', unit: '%' },
  'enemy.level': { name: 'Enemy Level' },
  'enemy.count': { name: 'Enemies Remaining' },
  'combat.position': { name: 'Your Position' },
  'style.active': { name: 'Combat Style (active)' },
  'style.selected': { name: 'Combat Stance (selected)' },
  'enemy.tier': { name: 'Enemy Tier' },
  'enemy.rarity': { name: 'Enemy Rarity' },
  'enemy.damageType': { name: 'Enemy Damage Type' },
  'enemy.range': { name: 'Enemy Reach' },
  'enemy.castSchool': { name: 'Enemy Spell School' },
  'enemy.castElement': { name: 'Enemy Spell Element' },
  'enemy.bar': { name: 'Enemy Action Bar', unit: '%' },
};

/** One condition in words (old `describeCondition`). `label` names an enum value. */
export function conditionWords(c: DeepReadonly<TriggerCondition>, label: (subject: string, value: string) => string = (_s, v) => v): string {
  const subject = SUBJECT_NAMES[c.subject];
  if (!subject) return `${c.subject} ${c.op} ${c.value}`;
  if (c.op === 'is' || c.op === 'isNot') return `${subject.name} ${c.op === 'isNot' ? 'is not' : 'is'} ${label(c.subject, String(c.value))}`;
  return `${subject.name} ${c.op} ${c.value}${subject.unit === '%' ? '%' : ''}`;
}

/** Whether the player set anything on a card: conditions or an event. */
export function tuned(trigger: DeepReadonly<SkillTrigger> | undefined): boolean {
  return !!trigger && ((trigger.conditions?.length ?? 0) > 0 || !!trigger.event);
}

/** The card's trigger line: the event, then each condition, joined. */
export function triggerWords(trigger: DeepReadonly<SkillTrigger>, label?: (subject: string, value: string) => string): string {
  return [...(trigger.event ? [EVENT_NAMES[trigger.event] ?? trigger.event] : []), ...(trigger.conditions ?? []).map((c) => conditionWords(c, label))].join(' · ');
}
