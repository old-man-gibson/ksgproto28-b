/**
 * The battle stage's rules that need no browser: where each actor stands,
 * how a monster without a portrait is drawn, the idle line, the raid pips,
 * and the frame diff that turns two published views into the stage's motion
 * (a lunge when a bar fires, a number when a blow lands, a fade when
 * something dies). Port of the script half of the old `lib/BattleStage.svelte`
 * and `lib/RaidTrack.svelte`, and of `scatter` in the old `lib/scenes.ts`.
 *
 * The old stage read the game state between ticks. Here the page reads the
 * published views (combat, resources, counters, world) after each publish and
 * hands this file a `StageFrame`; nothing here reads the kernel, so no view is
 * rebuilt for the motion.
 */
import { lineUnder } from './spawn';
import { MONSTERS } from '../monsters';

// ---- layout ----

/** Where a formation slot stands: % from the left, % from the floor, scale. Slot 0 is the front. */
export interface SlotPlace {
  x: number;
  y: number;
  s: number;
}

export const WIDE_SLOTS: readonly SlotPlace[] = [
  { x: 60, y: 11, s: 1 },
  { x: 73, y: 31, s: 0.8 },
  { x: 88, y: 27, s: 0.8 },
  { x: 78, y: 6, s: 0.86 },
  { x: 90, y: 9, s: 0.84 },
];

/** A phone-width stage: the front foe moves left and the back rank climbs, so no plate sits on another's. */
export const NARROW_SLOTS: readonly SlotPlace[] = [
  { x: 51, y: 9, s: 1 },
  { x: 73, y: 38, s: 0.8 },
  { x: 90, y: 31, s: 0.8 },
  { x: 75, y: 3, s: 0.86 },
  { x: 91, y: 6, s: 0.84 },
];

/** The stage width at and under which the narrow places apply. */
export const NARROW_STAGE = 560;

export const slotsFor = (width: number): readonly SlotPlace[] => (width <= NARROW_STAGE ? NARROW_SLOTS : WIDE_SLOTS);
export const playerPlace = (width: number): { x: number; y: number } => (width <= NARROW_STAGE ? { x: 16, y: 9 } : { x: 20, y: 11 });

/**
 * What stands on the stage when there is no portrait. A goblin warband's
 * icons name its jobs (a trident, a bow), right for a log line and wrong for
 * a body, so a goblin draws as a goblin and wears its job as a badge.
 */
export function glyphOf(defId: string, icon: string, range: string): { body: string; badge: string | null } {
  const tags = MONSTERS[defId]?.tags ?? [];
  if (tags.includes('goblin') && icon !== '👺' && icon !== '👹') return { body: tags.includes('large') ? '👹' : '👺', badge: icon };
  if (tags.includes('undead') && tags.includes('humanoid') && icon !== '💀') return { body: '💀', badge: range === 'ranged' ? '🏹' : icon };
  return { body: icon, badge: null };
}

/** The body's scale by the monster's size tags. */
export function sizeOf(defId: string): number {
  const tags = MONSTERS[defId]?.tags ?? [];
  if (tags.includes('huge') || tags.includes('gargantuan')) return 1.3;
  if (tags.includes('large')) return 1.15;
  if (tags.includes('small') || tags.includes('tiny')) return 0.85;
  return 1;
}

/** A boss, a demiboss or a unique monster stands in an aura. */
export function hasAura(defId: string, modifier: string): boolean {
  return modifier === 'boss' || modifier === 'demiboss' || !!MONSTERS[defId]?.tags?.includes('unique');
}

// ---- the idle line ----

export interface IdleInput {
  spotName: string;
  recovering: boolean;
  /** The activity under way is a hunt (old: the spot's activity of kind `hunt`). */
  hunting: boolean;
  /** The hunt holds the next fight back so the player can rest. */
  resting: boolean;
  /** HP over max HP, 0 to 1. */
  hpShare: number;
  /** The HP share resting stops at (`restTarget`). */
  restAt: number;
  cleared: boolean;
  /** The spot has a hunt and no encounter line rolls now. */
  nobodyLeft: boolean;
  /** Ticks to the next roll while hunting, 0 when the roll is due. */
  respawnTicks: number;
  /** The hunt the button under the stage starts, or null. */
  startBelow: { icon: string; name: string } | null;
  canHunt: boolean;
}

/** "5s", "1m 5s" (old `ticksToTime`). */
function ticksText(ticks: number): string {
  const s = ticks / 10;
  if (s < 60) return `${Math.round(s)}s`;
  return `${Math.floor(s / 60)}m ${Math.round(s % 60)}s`;
}

/** What the stage says between fights. The old idle block, case for case. */
export function idleLine(i: IdleInput): string {
  if (i.recovering) return '💫 Recovering from a knockout. Hunting resumes when recovery ends.';
  if (i.hunting && i.resting)
    return `🛌 Resting before the next fight: HP ${Math.floor(i.hpShare * 100)}% of ${Math.round(i.restAt * 100)}%.`;
  if (i.cleared) return `🏞️ ${i.spotName} is cleared. Nothing here fights any more.`;
  if (i.nobodyLeft) return `🍃 No monsters are available at ${i.spotName} right now.`;
  if (i.hunting) return `🔍 Searching for the next fight${i.respawnTicks > 0 ? ` — ${ticksText(i.respawnTicks)}` : '…'}`;
  if (i.startBelow) return `Not hunting. Start ${i.startBelow.icon} ${i.startBelow.name} below.`;
  if (i.canHunt) return 'Choose a hunt in the Location panel to fight here.';
  return `Nothing to fight at ${i.spotName}.`;
}

/**
 * Whether any standing line rolls under this clock and sky: the reader's half
 * of `eligibleEncounters` over the world view's `standing` lines.
 */
export function anyLineRolls(lines: readonly { daypart: string | null; sky: readonly string[] | null }[], night: boolean, sky: string | null): boolean {
  return lines.some((l) => lineUnder(l, night, sky));
}

// ---- the raid track ----

/** A spot's fight budget as pips: won, the next, the rest. */
export function raidPips(limit: number, wins: number): { won: number; cleared: boolean; pips: ('won' | 'next' | 'open')[] } {
  const won = Math.min(limit, Math.max(0, wins));
  const cleared = limit > 0 && won >= limit;
  const pips = Array.from({ length: limit }, (_, i) => (i < won ? 'won' : i === won && !cleared ? 'next' : 'open') as 'won' | 'next' | 'open');
  return { won, cleared, pips };
}

// ---- motion ----

/** One monster as the frame diff sees it. `bar` is 0 to 1. */
export interface StageFoe {
  entity: string;
  hp: number;
  bar: number;
  icon: string;
  art: string | null;
  name: string;
}

/** What the stage reads after one publish. */
export interface StageFrame {
  spot: string;
  spotName: string;
  inFight: boolean;
  /** Five slots. */
  foes: readonly (StageFoe | null)[];
  /** The player's HP. */
  hp: number;
  /** The player's action bar, 0 to 1; 0 with no fight. */
  bar: number;
  /**
   * The player's bar filled since the last frame (`combat/bar-filled`): an
   * action spent it. Read on the frame that closes a fight, which has no bar.
   */
  acted: boolean;
  /** The counter `combat:dodges`. */
  dodges: number;
  /** The spot's fight budget, 0 with none. */
  limit: number;
  /** Fights won at the spot (`fights:<spot>`). */
  fights: number;
  /** The last fight's ledger says won. */
  lastWon: boolean;
  /** The player's damage stat: a loss over 1.6 times it reads as a crit. */
  damage: number;
}

export type FloatKind = 'dmg' | 'crit' | 'heal' | 'hurt' | 'note';
/** The actor a pose or a number belongs to: a monster's entity id, or the player. */
export const PLAYER_ACTOR = 'player';

export type StageEvent =
  | { kind: 'spawn'; entity: string }
  | { kind: 'pose'; actor: string; pose: 'hit' | 'lunge'; ms: number }
  /** A number over a slot, or over the player (`slot` null). `amount` is null for the dodge note. */
  | { kind: 'float'; slot: number | null; amount: number | null; style: FloatKind }
  | { kind: 'ghost'; entity: string; slot: number; icon: string; art: string | null; name: string }
  | { kind: 'banner'; text: string };

interface Seen {
  hp: number;
  bar: number;
  slot: number;
  icon: string;
  art: string | null;
  name: string;
}

/**
 * The old stage's `observe`, over published frames. Call `observe` after each
 * publish with the frame read then; it returns what to animate. A new spot is
 * a new stage: nothing carries across a road.
 */
export class StageWatch {
  private seen = new Map<string, Seen>();
  private last = { hp: -1, bar: 0, dodges: 0, fights: -1, inFight: false };
  private spot: string | null = null;

  observe(f: StageFrame): StageEvent[] {
    const out: StageEvent[] = [];
    if (f.spot !== this.spot) {
      // The old reset kept the player's HP: a monster on the new stage still enters with its spawn pose.
      this.seen.clear();
      this.last = { ...this.last, fights: -1, inFight: false };
      this.spot = f.spot;
    }
    const present = new Set<string>();
    if (f.inFight) {
      f.foes.forEach((m, slot) => {
        if (!m) return;
        present.add(m.entity);
        const before = this.seen.get(m.entity);
        if (!before) {
          // Not on the first frame the stage sees: a fight open at load does not spawn.
          if (this.last.inFight || this.seen.size > 0 || this.last.hp >= 0) out.push({ kind: 'spawn', entity: m.entity });
        } else {
          const lost = before.hp - m.hp;
          if (lost > 0.5) {
            out.push({ kind: 'float', slot, amount: lost, style: lost > f.damage * 1.6 ? 'crit' : 'dmg' });
            out.push({ kind: 'pose', actor: m.entity, pose: 'hit', ms: 260 });
          } else if (lost < -0.5) {
            out.push({ kind: 'float', slot, amount: -lost, style: 'heal' });
          }
          if (before.bar - m.bar > 0.5) out.push({ kind: 'pose', actor: m.entity, pose: 'lunge', ms: 320 });
        }
        this.seen.set(m.entity, { hp: m.hp, bar: m.bar, slot, icon: m.icon, art: m.art, name: m.name });
      });
    }
    // Whoever stood here and is gone went down, unless the fight ended some
    // other way (fled, knocked out): then they leave.
    const died = f.inFight || f.lastWon;
    for (const [entity, s] of this.seen) {
      if (present.has(entity)) continue;
      if (died) {
        if (s.hp > 0.5) out.push({ kind: 'float', slot: s.slot, amount: s.hp, style: 'dmg' });
        out.push({ kind: 'ghost', entity, slot: s.slot, icon: s.icon, art: s.art, name: s.name });
      }
      this.seen.delete(entity);
    }
    // The player, against the fight that stood at the last frame. The blow
    // that ends a fight closes it in the same tick, so the frame that shows
    // the close has no bar: the old read the closed fight's bar, which an
    // action had emptied and a condition tick had not. Here that is `acted`.
    if (this.last.inFight) {
      if (this.last.hp - f.hp > 0.5) {
        out.push({ kind: 'float', slot: null, amount: this.last.hp - f.hp, style: 'hurt' });
        out.push({ kind: 'pose', actor: PLAYER_ACTOR, pose: 'hit', ms: 260 });
      }
      const lunged = f.inFight ? this.last.bar - f.bar > 0.5 : f.acted;
      if (lunged) out.push({ kind: 'pose', actor: PLAYER_ACTOR, pose: 'lunge', ms: 320 });
      if (f.dodges > this.last.dodges) out.push({ kind: 'float', slot: null, amount: null, style: 'note' });
    }
    // A nest's budget spent: said once, large.
    const fights = f.limit > 0 ? f.fights : -1;
    if (f.limit > 0 && this.last.fights >= 0 && this.last.fights < f.limit && fights >= f.limit)
      out.push({ kind: 'banner', text: `${f.spotName} cleared` });
    this.last = { hp: f.hp, bar: f.inFight ? f.bar : 0, dodges: f.dodges, fights, inFight: f.inFight };
    return out;
  }
}

// ---- the backdrop ----

/** A small deterministic stream, so a scene's scatter is the same every paint (old `scatter`). */
export function scatter(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (Math.imul(a, 1664525) + 1013904223) >>> 0;
    return a / 4294967296;
  };
}

/** The scene ids a backdrop paints. A spot, its area or its tags pick one (`sceneFor` in atlas). */
export const SCENES = ['town', 'hall', 'crypt', 'cistern', 'webs'] as const;
export type SceneId = (typeof SCENES)[number];
