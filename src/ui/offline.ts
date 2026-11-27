/**
 * The offline summary: what a catch-up did, for the dialog that opens after
 * it (`OfflineSummary.svelte`). Port of `OfflineSummary` and the reporting
 * half of `runOfflineProgress` in the old `core/save/offline.ts`.
 *
 * The old build counted the state before and after the run. Here the page
 * reads the published views before the catch-up and after its envelope is
 * loaded (counters, gold, items, attributes, skills, bonus), and the catch-up
 * reports the ticks it ran, the system whose hold stopped it, and the bank
 * at that stop (`catchUpRun`, kernel decision 39). The bank at the stop is
 * what the festival line needs: the festival's hold banks the ticks not run,
 * capped, and the line says what the bank took.
 *
 * Plain TypeScript: the catch-up worker imports `bankAtHold` from here.
 */
import { OFFLINE_CAP_MS, type DeepReadonly, type Json, type Kernel, type PublishedView, type SystemDef } from '../kernel';
import attributes, { type AttributesView } from '../systems/attributes';
import bonus, { type BonusView } from '../systems/bonus';
import counters, { type CountersView } from '../systems/counters';
import festival from '../systems/festival';
import gold, { type GoldView } from '../systems/gold';
import items, { type ItemsView } from '../systems/items';
import { endNotice, TOWERS, topRung } from '../systems/ladder';
import { floorXpKey } from '../systems/levels';
import skills, { type SkillNodeView, type SkillsView } from '../systems/skills';
import { CALM_SEEN_KEY, firstCalmLine } from '../systems/weather';

/** Nothing shorter than a minute is summarised. The old `OFFLINE_MIN_MS`. */
export const OFFLINE_MIN_MS = 60 * 1000;

export interface OfflineSummary {
  /** Ticks run. */
  ticks: number;
  /** Time away simulated, at most the cap. */
  ms: number;
  /** The time away was longer than the cap. */
  capped: boolean;
  kills: number;
  goldGained: number;
  itemsGained: number;
  attrLevels: { id: string; name: string; gained: number }[];
  skillLevels: { id: string; name: string; gained: number }[];
  /**
   * Ticks of the absence not simulated because the Vermin Festival held the
   * player, whose clock runs only while the game does.
   */
  festivalSkipped?: number;
  /** How much of `festivalSkipped` the bonus bank took: less when it hit its cap. */
  festivalBanked?: number;
  /** The first-calm line, when this absence met the first calm. */
  firstCalm?: string;
  /** The end-of-ladder notice, when a tower's top rung paid its clear during this absence. */
  ladderEnd?: string;
}

/** What `catchUpRun` reported, as the page keeps it. */
export interface CatchUpReport {
  /** Ticks run. */
  ticks: number;
  /** The system whose catch-up hold stopped the run, or null. */
  heldBy: string | null;
  /** `bankAtHold` at the stop, or null when nothing held. */
  atHold: Json | null;
}

type Views = PublishedView['systems'];

function pick<V>(views: Views, system: SystemDef<any, V>): DeepReadonly<V> {
  return views[system.id] as DeepReadonly<V>;
}

/** The probe `catchUpRun` runs at a hold: the bank before the holder's `held`. */
export function bankAtHold(kernel: Kernel): Json {
  return pick<BonusView>(kernel.view().systems, bonus).banked;
}

function skillLevels(view: DeepReadonly<SkillsView>): Map<string, { name: string; level: number }> {
  const out = new Map<string, { name: string; level: number }>();
  const walk = (nodes: readonly DeepReadonly<SkillNodeView>[]) => {
    for (const node of nodes) {
      if (node.state === 'unlocked') out.set(node.id, { name: node.name, level: node.level });
      walk(node.children);
    }
  };
  for (const category of view.categories) walk(category.nodes);
  return out;
}

/** A tower whose top rung's clear is stamped (the once-per-run stamp `checkFloorClears` sets). */
function topPaid(counts: Readonly<Record<string, number>>): string[] {
  return Object.keys(TOWERS).filter((id) => {
    const top = topRung(id);
    return !!top && (counts[floorXpKey(top.id)] ?? 0) >= 1;
  });
}

/**
 * The summary of a catch-up, or null when the absence was too short to
 * matter. `elapsedMs` is the time away, `before` and `after` the published
 * views either side of the run.
 */
export function offlineSummary(input: {
  elapsedMs: number;
  /** Ticks the catch-up was asked to run. */
  asked: number;
  run: CatchUpReport;
  before: Views;
  after: Views;
}): OfflineSummary | null {
  const { elapsedMs, asked, run, before, after } = input;
  if (elapsedMs < OFFLINE_MIN_MS || asked <= 0) return null;

  const countsBefore = pick<CountersView>(before, counters).counts;
  const countsAfter = pick<CountersView>(after, counters).counts;

  const attrsBefore = new Map(pick<AttributesView>(before, attributes).attributes.map((a) => [a.id, a.level]));
  const attrLevels = pick<AttributesView>(after, attributes)
    .attributes.map((a) => ({ id: a.id, name: a.name, gained: a.level - (attrsBefore.get(a.id) ?? 0) }))
    .filter((x) => x.gained > 0);

  const skillsBefore = skillLevels(pick<SkillsView>(before, skills));
  const skillLevelsGained = [...skillLevels(pick<SkillsView>(after, skills))]
    .map(([id, s]) => ({ id, name: s.name, gained: s.level - (skillsBefore.get(id)?.level ?? 0) }))
    .filter((x) => x.gained > 0);

  // A tower whose top rung's clear paid during the absence: the moment the
  // log line was written. One paid before the player left said so then; a
  // prestige during the run resets it.
  const paidBefore = topPaid(countsBefore);
  const endedNow = topPaid(countsAfter).find((id) => !paidBefore.includes(id));
  const endedTop = endedNow ? topRung(endedNow) : undefined;

  // The festival's hold stopped the run and banked the ticks not run, capped.
  const skipped = run.heldBy === festival.id ? asked - run.ticks : 0;
  const bankAfter = pick<BonusView>(after, bonus).banked;
  const bankStop = typeof run.atHold === 'number' ? run.atHold : bankAfter;

  // A prestige during catch-up (the stronghold's) resets the run under these
  // counts, so a difference can go negative: report nothing for it.
  return {
    ticks: run.ticks,
    ms: Math.min(elapsedMs, OFFLINE_CAP_MS),
    capped: elapsedMs > OFFLINE_CAP_MS,
    kills: Math.max(0, (countsAfter.kills ?? 0) - (countsBefore.kills ?? 0)),
    goldGained: Math.max(0, pick<GoldView>(after, gold).gold - pick<GoldView>(before, gold).gold),
    itemsGained: Math.max(0, pick<ItemsView>(after, items).inventory.length - pick<ItemsView>(before, items).inventory.length),
    attrLevels,
    skillLevels: skillLevelsGained,
    ...(skipped > 0 ? { festivalSkipped: skipped, festivalBanked: Math.max(0, bankAfter - bankStop) } : {}),
    ...((countsBefore[CALM_SEEN_KEY] ?? 0) <= 0 && (countsAfter[CALM_SEEN_KEY] ?? 0) > 0 ? { firstCalm: firstCalmLine() } : {}),
    ...(endedTop ? { ladderEnd: endNotice(endedTop) } : {}),
  };
}

/** Whether the summary has nothing to list: the old "not much happened" line. */
export function nothingHappened(s: OfflineSummary): boolean {
  return s.kills === 0 && s.goldGained <= 0 && s.itemsGained === 0 && s.attrLevels.length === 0 && s.skillLevels.length === 0;
}
