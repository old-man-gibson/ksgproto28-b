/**
 * The atlas: what the drawn map says about each place that does not depend on
 * where the character stands. The features standing at a place (the map's
 * chips and the rows of its card), the level lines a fight there can draw, the
 * secret recipes not listed, and the words for a road's terms. Port of the
 * per-place half of the old `ui/lib/navigation.ts` (`spotFeatures`,
 * `spotThreat`, `visibleBenches`, `benchLabel`) and `condText` of the old
 * `ui/lib/format.ts`. See README.md in this folder.
 *
 * The view reads no slice of `world` and not the clock: it is built again
 * after a kill or a quest step, not on every tick of a walk, a cycle or a
 * fight (kernel decision 38). What depends on where the character stands
 * (roads, routes, the haven) is the world view's. What depends on the clock
 * and the sky (a `daypart` or `sky` line) is left to the reader: each level
 * line carries its `daypart` and `sky`, and `threatText` takes the hour and the
 * sky kind.
 */
import { defineSystem, PLAYER, type DeepReadonly, type DerivedReads, type SystemDef, type Ctx } from '../../kernel';
import { attrName } from '../attributes';
import { DISCIPLINES } from '../benches';
import clock, { clockOf, totalTicksOf } from '../clock';
import { dynamicLevelBonus, naturalDarkness, slainKey, type CombatState } from '../combat';
import counters, { conditionsMet, counterValue, type Condition, type ConditionReader } from '../counters';
import { isVeiled } from '../bestiary';
import levels, { encounterLevel, levelOf } from '../levels';
import { bandDynamicLevel, bandLevelStep, otherFloorsOf } from '../ladder';
import { schoolTeacher } from '../martial';
import mutagens from '../mutagens';
import { NPCS, npcsAt } from '../npcs';
import { PRESTIGE_BOONS } from '../prestige';
import quests, { availableQuests, questComplete, QUESTS } from '../quests';
import { visibleLines } from '../shops';
import { conditionReader, SKILLS } from '../skills';
import { skyKindAt } from '../weather';
import { craftProvider, KEY_ITEMS, restActivities, siteOf, spotActivities, spotCleared, SPOTS, type SpotDef } from '../world';
import { migrations } from './migrations';

type ReadCtx = DerivedReads & { read<T>(system: SystemDef<T, any>): DeepReadonly<T> };

/**
 * Reads one view build shares: the condition reader, a band's level step per
 * area and a species' veil. Within one build none of them changes, and the
 * view asks them for every place.
 */
export interface AtlasReads {
  r: ConditionReader;
  step: Map<string, number>;
  veiled: Map<string, boolean>;
  /** Dynamic levels by band rule, species and stepped level. */
  dynamic: Map<string, number>;
}

function readsOf(ctx: ReadCtx): AtlasReads {
  return { r: conditionReader(ctx), step: new Map(), veiled: new Map(), dynamic: new Map() };
}

/** The people at each spot: the registry, so built once. */
const PEOPLE = new Map<string, ReturnType<typeof npcsAt>>();
for (const spot of Object.values(SPOTS)) {
  const here = npcsAt(spot.id);
  if (here.length) PEOPLE.set(spot.id, here);
}

// ---- features (old `spotFeatures`) ----

export type FeatureKind = 'bench' | 'shop' | 'quest' | 'turnin' | 'rest';

/** One thing standing at a place: a chip over its pin and a row of its card. */
export interface FeatureView {
  key: string;
  kind: FeatureKind;
  icon: string;
  label: string;
  /** Rest features: the activity that rests. */
  activity?: string;
  /** Bench features: the bench. */
  bench?: string;
}

/**
 * The shutter counters of the old `subsystemUnlocked` that hide a bench. A
 * bench for a system never heard of is a spoiler: it stays out of the room
 * while its shutter is shut (old `visibleBenches`).
 */
const BENCH_SHUTTER: Record<string, string> = {
  runecarving: 'flag:unlock_runecarving',
  preparing: 'flag:unlock_prep',
  assembling: 'flag:unlock_prep',
};
const GENES_SHUTTER = 'flag:unlock_genes';

/** The benches at a place the player may see. The old `visibleBenches`. */
export function visibleBenches(ctx: ReadCtx, spot: Pick<SpotDef, 'benches'>): string[] {
  const counts = ctx.read(counters);
  return (spot.benches ?? []).filter((id) => {
    if (id === 'mutagens') return ctx.read(mutagens).unlocked && counterValue(counts, GENES_SHUTTER) >= 1;
    const shutter = BENCH_SHUTTER[id];
    return !shutter || counterValue(counts, shutter) >= 1;
  });
}

/**
 * The panel that works each bench: the map card's Open and Go & open open it
 * (UI port U2). The cooking benches are the Kitchen's; the spelltable is the
 * Arcane panel's.
 */
export const BENCH_PANELS: Readonly<Record<string, string>> = {
  alchemy: 'alchemy',
  cooking: 'cooking',
  grilling: 'cooking',
  baking: 'cooking',
  assembling: 'cooking',
  preparing: 'cooking',
  forging: 'smithing',
  mutagens: 'mutagens',
  runecarving: 'runecarving',
  spelltable: 'arcane',
};

/** A bench's icon and name as the room shows it. The spelltable is not a discipline. The old `benchLabel`. */
export function benchLabel(benchId: string): { icon: string; name: string } {
  if (benchId === 'spelltable') return { icon: '🔮', name: 'Spellcrafting Table' };
  const bench = DISCIPLINES[benchId];
  return { icon: bench?.icon ?? '🛠️', name: bench?.benchName ?? bench?.name ?? benchId };
}

/**
 * The features of a place in the order its chips are drawn: quests ready to
 * turn in, new quests, shops, benches, rests. A turn-in is listed whatever
 * the place: the old `canTurnIn` also needed the player at the giver, so the
 * map shows the turn-in chip only on the place underfoot (`FeatureView.kind`
 * `turnin`). A rest's "(your haven)" is the world view's (`havens`).
 */
export function spotFeatures(ctx: ReadCtx, spot: SpotDef, shared: AtlasReads = readsOf(ctx)): FeatureView[] {
  const turnins: FeatureView[] = [];
  const offered: FeatureView[] = [];
  const shops: FeatureView[] = [];
  const questState = ctx.read(quests);
  for (const npc of PEOPLE.get(spot.id) ?? []) {
    const ready = npc.quests
      .map((id) => QUESTS[id])
      .filter((q) => q && questComplete(ctx, questState, q));
    if (ready.length) {
      turnins.push({
        key: `turnin:${npc.id}`,
        kind: 'turnin',
        icon: '✅',
        label: `${npc.name}: ${ready.length === 1 ? ready[0].name : `${ready.length} quests`} ready to turn in`,
      });
    }
    const open = availableQuests(ctx, questState, npc.id);
    if (open.length) {
      offered.push({
        key: `quest:${npc.id}`,
        kind: 'quest',
        icon: '📜',
        label: `${npc.name}: ${open.length === 1 ? open[0].name : `${open.length} quests`} available`,
      });
    }
    if (npc.shop && visibleLines(ctx, npc).length) {
      shops.push({ key: `shop:${npc.id}`, kind: 'shop', icon: '🪙', label: `${npc.shop.name} (${npc.name})` });
    }
  }
  const benches: FeatureView[] = visibleBenches(ctx, spot).map((id) => {
    const { icon, name } = benchLabel(id);
    return { key: `bench:${id}`, kind: 'bench', bench: id, icon, label: name };
  });
  const rests: FeatureView[] = restActivities(spot)
    .filter((a) => !a.requires || conditionsMet(shared.r, a.requires))
    .map((a) => ({ key: `rest:${a.id}`, kind: 'rest', activity: a.id, icon: a.icon, label: a.name }));
  return [...turnins, ...offered, ...shops, ...benches, ...rests];
}

// ---- level lines (old `spotThreat`) ----

/** A line a fight at a place can draw, with its levels as `spawnMonster` gives them. */
export interface LevelLine {
  lo: number;
  hi: number;
  /** Rolls only by day or only by night. */
  daypart: 'day' | 'night' | null;
  /** Rolls only under these skies. */
  sky: string[] | null;
}

/**
 * The lines a fight at a place can draw now, with their levels, before the
 * clock and the sky are asked. Ambush windows (`window`), which are meant to
 * be met, and veiled species are left out; a slain `once` line is gone; a
 * gated line waits for its conditions. Empty when the fight budget is spent.
 * The level: the line's rise, the band's step, then the band's dynamic levels
 * (never on a `once` line).
 */
export function threatLines(ctx: ReadCtx, spot: SpotDef, shared: AtlasReads = readsOf(ctx)): LevelLine[] {
  if (!spot.encounters?.length || spotCleared(ctx, spot)) return [];
  const { r } = shared;
  const counts = ctx.read(counters);
  let step = shared.step.get(spot.areaId);
  if (step === undefined) shared.step.set(spot.areaId, (step = bandLevelStep(r, spot.areaId)));
  const dynamic = bandDynamicLevel(spot.areaId);
  const playerLevel = levelOf(ctx.read(levels));
  // The reads stay on the prototype: a spread would read the `tick` getter (kernel decision 38).
  const asCombat = dynamic ? (Object.assign(Object.create(ctx) as object, { skip: () => {} }) as unknown as Ctx<CombatState>) : null;
  const site = dynamic ? siteOf(ctx, spot) : null;
  const veiled = (monsterId: string): boolean => {
    let v = shared.veiled.get(monsterId);
    if (v === undefined) shared.veiled.set(monsterId, (v = isVeiled(ctx, monsterId)));
    return v;
  };
  const out: LevelLine[] = [];
  for (const e of spot.encounters) {
    if (e.window || veiled(e.monsterId)) continue;
    if (e.once && counterValue(counts, slainKey(spot.id, e.monsterId)) > 0) continue;
    if (e.requires && !conditionsMet(r, e.requires as Condition[])) continue;
    const at = (rolled: number): number => {
      const rise = e.levelRise;
      const stepped = encounterLevel(rise, rise ? counterValue(counts, rise.stat) : 0, playerLevel, rolled) + step;
      if (e.once || !asCombat || !site || !dynamic) return stepped;
      const key = `${dynamic.factor}|${dynamic.capShare}|${e.monsterId}|${stepped}`;
      let bonus = shared.dynamic.get(key);
      if (bonus === undefined) shared.dynamic.set(key, (bonus = dynamicLevelBonus(asCombat, site, e.monsterId, stepped)));
      return stepped + bonus;
    };
    out.push({ lo: at(e.level[0]), hi: at(e.level[1]), daypart: e.daypart ?? null, sky: e.sky ? [...e.sky] : null });
  }
  return out;
}

/** Whether the hour is a night hour for `daypart` lines. */
export function nightAt(totalTicks: number): boolean {
  return naturalDarkness(clockOf(totalTicks).hour) >= 0.5;
}

/**
 * "L7-9", "L8", or null: the levels of the lines that roll at this hour under
 * this sky. `sky` is the kind over the place, null under a roof.
 */
export function threatText(lines: readonly DeepReadonly<LevelLine>[], night: boolean, sky: string | null): string | null {
  const live = lines.filter(
    (l) => (!l.daypart || (l.daypart === 'night') === night) && (!l.sky || (sky !== null && l.sky.includes(sky))),
  );
  if (!live.length) return null;
  const lo = Math.min(...live.map((l) => l.lo));
  const hi = Math.max(...live.map((l) => l.hi));
  return lo === hi ? `L${lo}` : `L${lo}-${hi}`;
}

/** The old `spotThreat`: the level range a place prints now, with the clock and the sky read. */
export function spotThreat(ctx: ReadCtx, spot: SpotDef): string | null {
  return threatText(threatLines(ctx, spot), nightAt(totalTicksOf(ctx.read(clock))), skyKindAt(ctx, spot.id));
}

// ---- a condition in words (old `condText`) ----

/**
 * A condition in words, for a road's terms. The old `condText`: the counters
 * underneath (`fights:`, `boss:`, `band:pos:`, key items) are said as what to
 * do.
 */
export function condText(cond: Condition): string {
  switch (cond.type) {
    case 'skill':
      return `${SKILLS[cond.id]?.name ?? cond.id} ${cond.level}`;
    case 'attr':
      return `${attrName(cond.attr as Parameters<typeof attrName>[0])} ${cond.level}`;
    case 'equippedTag':
      return `${cond.tag} equipped`;
    case 'stat': {
      const key = cond.key;
      if (key.startsWith('flag:key_item:')) return `find ${KEY_ITEMS[key.slice('flag:key_item:'.length)]?.name ?? 'the key item'}`;
      if (key === 'prestige:count') return cond.value === 1 ? 'prestige once' : `prestige ${cond.value} times`;
      if (key.startsWith('taught:')) {
        const teacher = schoolTeacher(key.slice('taught:'.length));
        return teacher ? `lessons from ${NPCS[teacher.npcId]?.name ?? teacher.npcId}` : 'a teacher';
      }
      if (key.startsWith('fights:')) {
        const id = key.slice('fights:'.length);
        return `win ${cond.value} fight${cond.value === 1 ? '' : 's'} at ${SPOTS[id]?.name ?? id}`;
      }
      if (key.startsWith('band:pos:')) return `${cond.value}+ ${otherFloorsOf(key)} cleared`;
      if (key.startsWith('boss:')) {
        const id = key.slice('boss:'.length);
        return `defeat the keeper of ${SPOTS[id]?.name ?? id}`;
      }
      return `${key} ≥ ${cond.value}`;
    }
    case 'statMax':
      if (cond.key.startsWith('band:pos:')) return `at most ${cond.value} ${otherFloorsOf(cond.key)} cleared`;
      return `${cond.key} ≤ ${cond.value}`;
    case 'quest':
      return `quest "${QUESTS[cond.id]?.name ?? cond.id}" completed`;
    case 'boon':
      return `own the ${PRESTIGE_BOONS[cond.id]?.name ?? cond.id} boon`;
  }
}

/** Every condition in words, joined. The old `condsText`. */
export function condsText(conds: readonly DeepReadonly<Condition>[] | undefined): string {
  return (conds ?? []).map((c) => condText(c as Condition)).join(', ');
}

// ---- the view ----

export interface AtlasView {
  /** Places with any feature, by spot id. Every place, known or not: the map shows a known place's only. */
  features: Record<string, FeatureView[]>;
  /** Places with any level line now, by spot id. */
  levels: Record<string, LevelLine[]>;
  /** Recipes of a place's craft activities that are secret and not yet unlocked: a card does not list them. */
  hiddenRecipes: string[];
}

export interface AtlasState {}

/** Spots that can have a feature or a level line, and the recipes they list: the registry, so built once. */
const WITH_FEATURES = Object.values(SPOTS).filter(
  (s) => PEOPLE.has(s.id) || (s.benches?.length ?? 0) > 0 || restActivities(s).length > 0,
);
const WITH_FIGHTS = Object.values(SPOTS).filter((s) => (s.encounters?.length ?? 0) > 0);
const RECIPES = [...new Set(Object.values(SPOTS).flatMap((s) => spotActivities(s).flatMap((a) => (a.recipe ? [a.recipe] : []))))];

const atlas = defineSystem<AtlasState, AtlasView>({
  id: 'atlas',
  version: 1,
  migrations,
  initial: () => ({}),

  view: (built) => {
    // A player value is read once per build: the dynamic levels read six
    // attributes per line, and the kernel records every read and checks each
    // one on every later view (decision 38).
    const memo = new Map<string, number>();
    const ctx = Object.assign(Object.create(built) as typeof built, {
      derived: (stat: string, entity?: string, variant?: string): number => {
        if (entity !== undefined && entity !== PLAYER) return built.derived(stat, entity, variant);
        const key = `${stat}|${variant ?? ''}`;
        let value = memo.get(key);
        if (value === undefined) memo.set(key, (value = built.derived(stat, entity, variant)));
        return value;
      },
    });
    const shared = readsOf(ctx);
    const features: AtlasView['features'] = {};
    for (const spot of WITH_FEATURES) {
      const list = spotFeatures(ctx, spot, shared);
      if (list.length) features[spot.id] = list;
    }
    const levelsOut: AtlasView['levels'] = {};
    for (const spot of WITH_FIGHTS) {
      const lines = threatLines(ctx, spot, shared);
      if (lines.length) levelsOut[spot.id] = lines;
    }
    const craft = craftProvider();
    return {
      features,
      levels: levelsOut,
      hiddenRecipes: craft ? RECIPES.filter((id) => craft.hidden(ctx, id)) : [],
    };
  },
});

export default atlas;
