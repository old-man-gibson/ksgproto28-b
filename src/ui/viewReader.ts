/**
 * A condition reader over the published views, for a reader that tests a
 * condition the kernel tests with `conditionReader` (skills): the Skills
 * panel's "Trains at" list skips a craft whose recipe is locked, as the old
 * `trainingSpots` did. Each member reads the view that publishes the same
 * value the kernel's reader reads; `tests/viewReader.test.ts` holds the two
 * readers to the same answers on John's saves.
 */
import type { DeepReadonly } from '../kernel';
import type { ConditionReader, CountersView } from '../systems/counters';
import type { PrestigeView } from '../systems/prestige';
import type { QuestsView } from '../systems/quests';
import type { SkillNodeView, SkillsView } from '../systems/skills';
import type { StatsView } from '../systems/stats';

export interface ReaderViews {
  skills: DeepReadonly<SkillsView>;
  stats: DeepReadonly<StatsView>;
  counters: DeepReadonly<CountersView>;
  prestige: DeepReadonly<PrestigeView>;
  quests: DeepReadonly<QuestsView>;
}

/** Held skill levels by id, from the skill tree of the skills view. */
export function heldLevels(skills: DeepReadonly<SkillsView>): Map<string, number> {
  const out = new Map<string, number>();
  const walk = (nodes: readonly DeepReadonly<SkillNodeView>[]) => {
    for (const node of nodes) {
      if (node.state === 'unlocked') out.set(node.id, node.level);
      walk(node.children);
    }
  };
  for (const category of skills.categories) walk(category.nodes);
  return out;
}

export function viewReader(views: ReaderViews): ConditionReader {
  let levels: Map<string, number> | undefined;
  let tags: Set<string> | undefined;
  let done: Set<string> | undefined;
  return {
    skillLevel: (id) => (levels ??= heldLevels(views.skills)).get(id) ?? 0,
    attr: (id) => (views.stats.attrs as Record<string, number>)[id] ?? 0,
    counter: (key) => views.counters.counts[key] ?? 0,
    hasTag: (tag) => (tags ??= new Set(views.stats.tags)).has(tag),
    questDone: (id) => (done ??= new Set(views.quests.done.map((q) => q.id))).has(id),
    boonRank: (id) => views.prestige.boons.find((b) => b.id === id)?.rank ?? 0,
  };
}
