/**
 * The trigger language as a player edits it: the events in their order and
 * words, the subjects a condition can ask about (with their kinds, units,
 * the options of an enum and when a subject is offered), the operators of a
 * kind, and a condition in words. Port of `TRIGGER_EVENTS`,
 * `TRIGGER_SUBJECTS`, `visibleTriggerSubjects`, `opsFor` and
 * `describeCondition` of the old `core/systems/triggers.ts` (UI port U7; the
 * rebuild's `combat/triggers.ts` holds the reads, this the picker).
 *
 * Pure: content and the reads the caller passes (which techniques are known).
 */
import { EVENT_NAMES, TRIGGER_EVENTS, type SkillTrigger, type TriggerCondition, type TriggerOp } from '../systems/combat';
import type { DeepReadonly } from '../kernel';
import { POSITIONS, TECHNIQUE_LIST } from '../systems/martial';
import { RARITIES, TIERS } from '../systems/monsters';
import { RESOURCE_LIST } from '../systems/resources';
import { DAMAGE_TYPES } from '../systems/stats';
import { STATUS_LIST } from '../systems/statuses';
import { STYLE_LIST, stances } from '../systems/styles';

/** What the offered subjects depend on: the techniques the player knows. */
export interface PickerReads {
  knowsTechnique: (id: string) => boolean;
}

export interface TriggerOption {
  value: string;
  label: string;
}

export interface TriggerSubjectDef {
  id: string;
  name: string;
  /** 'number' compares with thresholds; 'enum' matches against `options`. */
  kind: 'number' | 'enum';
  unit?: '%';
  options?(): TriggerOption[];
  /** Offered only when this holds: a technique not learned would be spoiled. */
  visible?(r: PickerReads): boolean;
}

/** The events in the old order, with their words. */
export const TRIGGER_EVENT_LIST: { id: string; name: string }[] = TRIGGER_EVENTS.map((id) => ({ id, name: EVENT_NAMES[id] ?? id }));

const NUMBER_OPS: TriggerOp[] = ['>=', '<=', '>', '<', '=='];
const ENUM_OPS: TriggerOp[] = ['is', 'isNot'];

/** The operators a kind of subject takes. The old `opsFor`. */
export function opsFor(kind: 'number' | 'enum'): TriggerOp[] {
  return kind === 'enum' ? ENUM_OPS : NUMBER_OPS;
}

/** "Fire", "Slashing": the old `DAMAGE_TYPE_NAMES`. */
const typeName = (type: string): string => type.charAt(0).toUpperCase() + type.slice(1);
/** The damage types in the order of the old `DAMAGE_TYPE_NAMES` record, which listed acid first. */
const TYPE_ORDER: readonly string[] = ['acid', ...DAMAGE_TYPES.filter((t) => t !== 'acid')];
const damageTypeOptions = (): TriggerOption[] => TYPE_ORDER.map((value) => ({ value, label: typeName(value) }));

/** What you can be fighting as: any stance, or any school that supplants one. */
const styleOptions = (): TriggerOption[] => STYLE_LIST.map((s) => ({ value: s.id, label: `${s.icon} ${s.name}${s.replaces ? ' (school)' : ''}` }));
/** What you can pick: stances only; schools follow the weapon. */
const stanceOptions = (): TriggerOption[] => stances().map((s) => ({ value: s.id, label: `${s.icon} ${s.name}` }));
/** The conditions a trigger can ask about, on either side of the fight. */
const statusOptions = (): TriggerOption[] => STATUS_LIST.filter((d) => !d.hidden).map((d) => ({ value: d.id, label: `${d.icon} ${d.name}` }));

/** One `player.<pool>Pct` per resource pool, read against the pool's usable ceiling. */
const RESOURCE_SUBJECTS: TriggerSubjectDef[] = RESOURCE_LIST.map((def) => ({ id: `player.${def.id}Pct`, name: `Your ${def.name}`, kind: 'number', unit: '%' }));

/** One subject per technique, asking whether its cooldown is clear; offered once it is known. */
const TECHNIQUE_SUBJECTS: TriggerSubjectDef[] = TECHNIQUE_LIST.map((def) => ({
  id: `technique.${def.id}`,
  name: `${def.icon} ${def.name}`,
  kind: 'enum',
  options: () => [
    { value: 'ready', label: 'Ready' },
    { value: 'cooling', label: 'On cooldown' },
  ],
  visible: (r) => r.knowsTechnique(def.id),
}));

const SUBJECT_LIST: TriggerSubjectDef[] = [
  ...RESOURCE_SUBJECTS,
  { id: 'player.status', name: 'You Are Afflicted By', kind: 'enum', options: statusOptions },
  { id: 'player.statusCount', name: 'Your Afflictions', kind: 'number' },
  { id: 'enemy.status', name: 'Enemy Is Afflicted By', kind: 'enum', options: statusOptions },
  { id: 'enemy.statusCount', name: 'Enemy Afflictions', kind: 'number' },
  { id: 'enemy.hpPct', name: 'Enemy HP', kind: 'number', unit: '%' },
  { id: 'enemy.level', name: 'Enemy Level', kind: 'number' },
  { id: 'enemy.count', name: 'Enemies Remaining', kind: 'number' },
  { id: 'combat.position', name: 'Your Position', kind: 'enum', options: () => Object.values(POSITIONS).map((p) => ({ value: p.id, label: `${p.icon} ${p.name}` })) },
  { id: 'style.active', name: 'Combat Style (active)', kind: 'enum', options: styleOptions },
  { id: 'style.selected', name: 'Combat Stance (selected)', kind: 'enum', options: stanceOptions },
  { id: 'enemy.tier', name: 'Enemy Tier', kind: 'enum', options: () => Object.values(TIERS).map((t) => ({ value: t.id, label: t.name || t.id })) },
  { id: 'enemy.rarity', name: 'Enemy Rarity', kind: 'enum', options: () => Object.values(RARITIES).map((r) => ({ value: r.id, label: r.name })) },
  { id: 'enemy.damageType', name: 'Enemy Damage Type', kind: 'enum', options: damageTypeOptions },
  {
    id: 'enemy.range',
    name: 'Enemy Reach',
    kind: 'enum',
    options: () => [
      { value: 'melee', label: '⚔ Melee' },
      { value: 'ranged', label: '🏹 Ranged' },
    ],
  },
  {
    id: 'enemy.castSchool',
    name: 'Enemy Spell School',
    kind: 'enum',
    options: () => [
      { value: 'arcane', label: '🔮 Arcane' },
      { value: 'divine', label: '🙏 Divine' },
      { value: 'psionic', label: '🧠 Psionic' },
    ],
  },
  { id: 'enemy.castElement', name: 'Enemy Spell Element', kind: 'enum', options: damageTypeOptions },
  { id: 'enemy.bar', name: 'Enemy Action Bar', kind: 'number', unit: '%' },
  ...TECHNIQUE_SUBJECTS,
];

/** Every subject by id. */
export const TRIGGER_SUBJECTS: Record<string, TriggerSubjectDef> = Object.fromEntries(SUBJECT_LIST.map((s) => [s.id, s]));

/** The picker's list for this player: subjects they cannot have met are left out. The old `visibleTriggerSubjects`. */
export function visibleTriggerSubjects(r: PickerReads): TriggerSubjectDef[] {
  return SUBJECT_LIST.filter((s) => !s.visible || s.visible(r));
}

/** A new condition on a subject, with the first operator and a default value (old `freshCondition`). */
export function freshCondition(subjectId: string): TriggerCondition {
  const subject = TRIGGER_SUBJECTS[subjectId];
  const kind = subject?.kind ?? 'number';
  const op = opsFor(kind)[0];
  const value = kind === 'enum' ? (subject?.options?.()[0]?.value ?? '') : 50;
  return { subject: subjectId, op, value };
}

/** A condition in words, "Enemy HP <= 30%", an enum by its option's label. The old `describeCondition`. */
export function describeCondition(c: DeepReadonly<TriggerCondition>): string {
  const subject = TRIGGER_SUBJECTS[c.subject];
  if (!subject) return `${c.subject} ${c.op} ${c.value}`;
  if (subject.kind === 'enum') {
    const label = subject.options?.().find((o) => o.value === c.value)?.label ?? String(c.value);
    return `${subject.name} ${c.op === 'isNot' ? 'is not' : 'is'} ${label}`;
  }
  return `${subject.name} ${c.op} ${c.value}${subject.unit === '%' ? '%' : ''}`;
}

/** The card's ⚡ line: the event, then each condition, joined. */
export function triggerLine(trigger: DeepReadonly<SkillTrigger>): string {
  return [...(trigger.event ? [EVENT_NAMES[trigger.event] ?? trigger.event] : []), ...(trigger.conditions ?? []).map((c) => describeCondition(c))].join(' · ');
}
