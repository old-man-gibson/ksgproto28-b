/**
 * Which region a tower draws in, which floor a stack region shows, and the
 * ladder's stops as the map's tower section and the Ascent panel draw them.
 * Pure; reads the ladder, world and festival views and the content. Port of
 * the layout half of the old `ui/lib/ladderView.ts`.
 */
import type { DeepReadonly } from '../../kernel';
import {
  bandBaseIndex,
  BANDS,
  climbVerb,
  FLOOR_BY_AREA,
  FLOORS,
  floorsInBand,
  ladderFloors,
  rideTicks,
  rungIndex,
  spotIndex,
  TOWERS,
  type BandDef,
  type LadderView,
  type RungView,
  type TowerDef,
} from '../ladder';
import { AREAS, SPOTS, type WorldView } from '../world';
import { PLAN_HEIGHT } from './geom';
import { ticksToTime } from './route';

/**
 * The row under the plan in a tower region (the tower section and the picked
 * stop's detail, side by side), px, and the gap above it. A region with no
 * section draws its plan this much taller, so a ride between the city and the
 * tower moves nothing below the map.
 */
export const DETAIL_H = 160;
export const DETAIL_GAP = 6;
/**
 * The height of a tower floor's plan with the section and the detail beside
 * it (UI port U2): the plan and the detail row as they stood one over the
 * other, so a tower region and any other have one height.
 */
export const BESIDE_HEIGHT = PLAN_HEIGHT + DETAIL_H + DETAIL_GAP;

/** The region a tower's floors stand in (all of a tower's floors share one). */
export function regionOfTower(tower: DeepReadonly<TowerDef>): string | null {
  const first = ladderFloors(tower.id)[0];
  return first ? AREAS[first.areaId].regionId : null;
}

const towerByRegion = new Map<string, TowerDef>();
for (const tower of Object.values(TOWERS)) {
  const region = regionOfTower(tower);
  if (region) towerByRegion.set(region, tower);
}

/** The tower a region draws as a stack, or null for a region that is a plain map. */
export function towerOfRegion(regionId: string): TowerDef | null {
  return towerByRegion.get(regionId) ?? null;
}

/**
 * The areas a stack region draws one at a time, bottom to top: the banded
 * floors' areas and the areas of the bands' hubs (a hub sorts under its
 * band's first floor). Empty for a region that is not a stack.
 */
export function stackAreas(regionId: string): string[] {
  const tower = towerOfRegion(regionId);
  if (!tower) return [];
  const areas: { area: string; at: number }[] = [];
  for (const floor of ladderFloors(tower.id)) {
    if (AREAS[floor.areaId].regionId === regionId) areas.push({ area: floor.areaId, at: floor.index });
  }
  for (const band of Object.values(BANDS)) {
    if (band.towerId !== tower.id || !band.hub) continue;
    const area = SPOTS[band.hub].areaId;
    if (AREAS[area].regionId === regionId) areas.push({ area, at: bandBaseIndex(band) - 0.5 });
  }
  return areas.sort((a, b) => a.at - b.at).map((a) => a.area);
}

/** Whether an area is a banded floor's (a rung), not a band hub's. */
export function isFloorArea(areaId: string): boolean {
  return FLOOR_BY_AREA.get(areaId)?.bandId !== undefined;
}

/**
 * The area a stack region shows when the player has picked none:
 * - the floor underfoot, when the player stands on one (`focusArea`);
 * - otherwise the highest floor with a place found;
 * - with no place found on any floor, the lowest open floor (`isOpen`);
 * - else null.
 */
export function defaultStackArea(
  regionId: string,
  focusArea: string,
  found: (areaId: string) => boolean,
  isOpen: (floorId: string) => boolean,
): string | null {
  const floors = stackAreas(regionId).filter(isFloorArea);
  if (floors.includes(focusArea)) return focusArea;
  const seen = floors.filter(found);
  if (seen.length) return seen[seen.length - 1];
  return floors.find((a) => isOpen(FLOOR_BY_AREA.get(a)!.id)) ?? null;
}

/** The stop whose plan an area is: a floor id, `band:<id>` for a hub's area, else null. */
export function stopKeyOfArea(areaId: string): string | null {
  const floor = FLOOR_BY_AREA.get(areaId);
  if (floor && floor.bandId !== undefined) return floor.id;
  const band = Object.values(BANDS).find((b) => b.hub && SPOTS[b.hub]?.areaId === areaId);
  return band ? `band:${band.id}` : null;
}

/** "Floors 7–10", or "Floor 17" for a band of one. */
export function floorRange(bandId: string): string {
  const floors = floorsInBand(bandId);
  if (!floors.length) return '';
  const lo = Math.min(...floors.map((f) => f.index));
  const hi = Math.max(...floors.map((f) => f.index));
  return lo === hi ? `Floor ${lo}` : `Floors ${lo}–${hi}`;
}

// ---------- Stops: one source for the tower section, its detail and the Ascent panel ----------

/** What the stop views read from the published views. */
export interface LadderInput {
  ladder: DeepReadonly<LadderView>;
  /** The spot the character stands on (while walking: the spot left). */
  here: string;
  /** The tower whose ladder answers where the character stands (world view `tower`). */
  towerHere: string | null;
  /** The festival's verdicts on a ride from here, by floor id, `''` for a hub (world view `rideVerdicts`). */
  verdicts: DeepReadonly<WorldView['rideVerdicts']>;
  /** World ticks left on the festival lockout (festival view). */
  lockoutLeft: number;
}

type Rung = DeepReadonly<RungView>;

/** How a stop reads on the ladder, as a mark. `locked`: shut after a lost festival attempt; `door`: a floor whose ride the festival refuses. */
export type StopMark = 'cleared' | 'open' | 'gated' | 'sealed' | 'locked' | 'door';

export const MARK_ICON: Record<StopMark, string> = {
  cleared: '✅',
  open: '🟢',
  gated: '🔒',
  sealed: '⛔',
  locked: '🔒',
  door: '🚪',
};

export const MARK_WORD: Record<StopMark, string> = {
  cleared: 'Cleared',
  open: 'Open',
  gated: 'Locked',
  sealed: 'Sealed',
  locked: 'Shut',
  door: 'Door',
};

/** One line under a stop's name. */
export interface RungTerm {
  icon: string;
  text: string;
  /** A hint, not a thing to do: drawn dimmed. */
  dim: boolean;
}

/** The button a stop offers (old `RideAction`): a plain ride, the ride into the royale, or a forfeit of the festival. */
export interface RideAction {
  /** Arming key: a floor id, `band:<id>` or `hub`. */
  key: string;
  kind: 'ride' | 'royale' | 'forfeit';
  /** The word on the button: Climb, Descend, Go. */
  verb: string;
  /** The word after "Forfeit ·". */
  forfeitVerb: string;
  /** Ticks for the ride before travel speed. */
  baseTicks: number;
  /** What the button sends: `world/climb` with a floor (null: the tower's hub) or `world/climb-hub`. */
  target: { floor: string | null } | { band: string };
}

/** One stop of the ladder (old `StopView`). */
export interface StopView {
  key: string;
  kind: 'floor' | 'bandHub' | 'foot';
  /** A floor's number; null for a hub. */
  number: number | null;
  /** The name, or null for a floor not reached (the number only). */
  name: string | null;
  icon: string;
  mark: StopMark;
  /** The status in words: "Cleared", "Hub · Open". */
  word: string;
  /** The player stands here. */
  current: boolean;
  terms: RungTerm[];
  action: RideAction | null;
  /** Why a ride that would be open has no button, when the ladder does not answer here. */
  note: string | null;
  /** The area whose plan this stop shows on the map; null for the tower's hub (it is in the city). */
  areaId: string | null;
}

const sealedTerm = (): RungTerm => ({ icon: '', text: 'The way up is not cleared.', dim: true });

/** "45s", "12m", "2h 5m": a wait (old `msToTime`). */
function waitText(ticks: number): string {
  const s = Math.floor(ticks / 10);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

/** A term in words: its progress when it counts to more than one ("(42 of 60)"), a check mark once met. */
const termOf = (icon: string) => (t: DeepReadonly<{ text: string; current: number; needed: number; met: boolean }>): RungTerm => ({
  icon,
  text: `${t.text}${t.needed > 1 ? ` (${t.current.toLocaleString('en-US')} of ${t.needed.toLocaleString('en-US')})` : ''}${t.met ? ' ✓' : ''}`,
  dim: false,
});

/**
 * What a floor's card says about getting in (old `rungTerms`). The first
 * branch that holds wins: shut after a lost festival attempt; a ride the
 * festival refuses on a floor that reads open or cleared; the floor's own gate
 * (and the band hub it waits on); sealed; the clear terms; nothing.
 */
export function rungTerms(input: LadderInput, rung: Rung): RungTerm[] {
  const reached = rung.status === 'open' || rung.status === 'cleared';
  const verdict = input.verdicts[rung.id];
  if (rung.shut) {
    return [{ icon: '🔒', text: `Shut after a lost festival attempt: ${waitText(input.lockoutLeft)} of play, or the next prestige.`, dim: false }];
  }
  if (reached && verdict?.kind === 'refuse') return [{ icon: '🚪', text: verdict.msg, dim: true }];
  if (rung.status === 'gated') {
    const band = BANDS[FLOORS[rung.id].bandId ?? ''];
    // The view lists the band's gate first: a band with a hub says it at the hub.
    const own = rung.gate.slice(band?.hub ? (band.gate?.length ?? 0) : 0);
    const terms = own.map(termOf('🔒'));
    if (band?.hub && !FLOORS[rung.id].gate?.length) terms.push({ icon: '', text: `Opens with ${SPOTS[band.hub].name}.`, dim: true });
    return terms;
  }
  if (rung.status === 'sealed') return [sealedTerm()];
  if (rung.status === 'open') return rung.clear.map(termOf('🎯'));
  return [];
}

/** A band hub's terms: its gate while gated, sealed while a floor below is not cleared, else none (old `hubTerms`). */
export function hubTerms(hub: NonNullable<Rung['hub']>): RungTerm[] {
  if (hub.status === 'gated') return hub.gate.map(termOf('🔒'));
  if (hub.status === 'sealed') return [sealedTerm()];
  return [];
}

/** The move along the stack as the button words it. */
function moveWord(tower: TowerDef, fromIndex: number, toIndex: number): string {
  const verb = climbVerb(tower, fromIndex, toIndex);
  return verb === 'Crossing' ? 'Go' : verb === 'Climbing' ? 'Climb' : 'Descend';
}

/**
 * The button a stop offers from where the character stands, by the rules
 * `world/climb` and `world/climb-hub` apply: the ladder answers here, the stop
 * is open, and the festival does not refuse the ride. A verdict of `forfeit`
 * is a forfeit, `enter` the royale. Null standing on the stop.
 */
function rideAction(
  input: LadderInput,
  tower: TowerDef,
  stop: { index: number; open: boolean; verdictKey: string },
  key: string,
  target: RideAction['target'],
  words: { verb?: string; forfeitVerb?: string } = {},
): RideAction | null {
  if (input.towerHere !== tower.id || !stop.open) return null;
  const verdict = input.verdicts[stop.verdictKey];
  if (verdict?.kind === 'refuse') return null;
  const from = spotIndex(input.here, SPOTS[input.here].areaId);
  const move = moveWord(tower, from, stop.index);
  return {
    key,
    kind: verdict?.kind === 'forfeit' ? 'forfeit' : verdict?.kind === 'enter' ? 'royale' : 'ride',
    verb: words.verb ?? move,
    forfeitVerb: words.forfeitVerb ?? move,
    baseTicks: rideTicks(from, stop.index),
    target,
  };
}

/** The line under a stop that would be open but for the player standing off the ladder. */
function offLadderNote(input: LadderInput, tower: TowerDef, mark: StopMark, current: boolean): string | null {
  if (input.towerHere || current || (mark !== 'open' && mark !== 'cleared')) return null;
  return `Rides start at ${SPOTS[tower.hubSpot].name} or on a floor of the tower.`;
}

/** A floor as the ladder shows it: its mark, terms and ride (old `rungView`). */
export function rungStop(input: LadderInput, rung: Rung): StopView {
  const floor = FLOORS[rung.id];
  const tower = TOWERS[floor.towerId];
  const verdict = input.verdicts[rung.id];
  const mark: StopMark = rung.shut
    ? 'locked'
    : rung.status === 'cleared'
      ? 'cleared'
      : rung.status === 'open'
        ? verdict?.kind === 'refuse'
          ? 'door'
          : 'open'
        : rung.status === 'gated'
          ? 'gated'
          : 'sealed';
  const current = SPOTS[input.here]?.areaId === floor.areaId;
  // The ride's own terms (`stopOpen`): the floor unlocked, which a cleared floor need not be (its band's gate unmet).
  const open = rung.unlocked && !!floor.landing;
  return {
    key: floor.id,
    kind: 'floor',
    number: floor.index,
    name: rung.reached ? floor.name : null,
    icon: '',
    mark,
    word: MARK_WORD[mark],
    current,
    terms: rungTerms(input, rung),
    action: current ? null : rideAction(input, tower, { index: rungIndex(floor), open, verdictKey: floor.id }, floor.id, { floor: floor.id }),
    note: offLadderNote(input, tower, mark, current),
    areaId: floor.areaId,
  };
}

/** A band's hub (band 3's castle) as the ladder shows it (old `bandHubView`). */
export function hubStop(input: LadderInput, hub: NonNullable<Rung['hub']>): StopView {
  const band = BANDS[hub.band];
  const tower = TOWERS[band.towerId];
  const spot = SPOTS[hub.spot];
  const mark: StopMark = hub.status === 'open' ? 'open' : hub.status === 'gated' ? 'gated' : 'sealed';
  const current = input.here === hub.spot;
  return {
    key: `band:${band.id}`,
    kind: 'bandHub',
    number: null,
    name: spot.name,
    icon: spot.icon,
    mark,
    word: `Hub · ${MARK_WORD[mark]}`,
    current,
    terms: hubTerms(hub),
    // Every band hub is outside the festival: the hub's verdict, as for the tower's hub.
    action: current ? null : rideAction(input, tower, { index: bandBaseIndex(band), open: hub.status === 'open', verdictKey: '' }, `band:${band.id}`, { band: band.id }),
    note: offLadderNote(input, tower, mark, current),
    areaId: spot.areaId,
  };
}

/** The tower's own hub (The Foot): rung 0, the way back to the city, always open (old `towerHubView`). */
export function footStop(input: LadderInput, tower: TowerDef): StopView {
  const spot = SPOTS[tower.hubSpot];
  const current = input.here === tower.hubSpot;
  return {
    key: 'hub',
    kind: 'foot',
    number: null,
    name: spot.name,
    icon: spot.icon,
    mark: 'open',
    word: 'Hub',
    current,
    terms: [],
    action: current
      ? null
      : rideAction(input, tower, { index: 0, open: true, verdictKey: '' }, 'hub', { floor: null }, {
          verb: tower.direction === 'down' ? 'Climb out' : 'Descend',
          forfeitVerb: 'Leave the tower',
        }),
    note: offLadderNote(input, tower, 'open', current),
    areaId: null,
  };
}

/** Ticks a ride takes at the player's travel speed: the figure the climb charges. */
export function rideDuration(action: RideAction, speed: number): number {
  return Math.max(1, Math.round(action.baseTicks / speed));
}

/** The button's text. `armed`: the first click of a forfeit has been made. */
export function rideLabel(action: RideAction, armed: boolean, speed: number): string {
  if (action.kind === 'forfeit') return armed ? 'Confirm: forfeit the festival' : `Forfeit · ${action.forfeitVerb}`;
  const time = ticksToTime(rideDuration(action, speed));
  return action.kind === 'royale' ? `Enter the royale · ${time}` : `${action.verb} · ${time}`;
}

// ---------- The bands: what the section and the panel list ----------

/** One band as the ladder lists it: its stops, highest first for an up tower. */
export interface SectionGroup {
  band: BandDef;
  /** The next band, not reached yet: its name and nothing else. */
  titleOnly: boolean;
  foldable: boolean;
  /** Drawn open. A band that may not fold is always open. */
  open: boolean;
  cleared: number;
  total: number;
  rows: StopView[];
}

export interface TowerSection {
  tower: TowerDef;
  groups: SectionGroup[];
  /** The tower's hub, at the foot of the column. */
  foot: StopView;
  /** Past the top of the ladder, once the top rung is cleared; else null. */
  end: string | null;
  /** A festival attempt is live: every ride but the royale's is a forfeit. */
  inFestival: boolean;
}

/**
 * The ladder of a tower (old `ladderBands` and `towerSection`): every band up
 * to the highest known one in full, a reached floor by name and an unreached
 * one by its number; the band after it by its name only; nothing above. A
 * tower that is not foreknown shows reached floors only. A band folds only
 * when every floor in it is cleared, the player is not standing in it, and no
 * card in it carries a term that is not dim (`bandFoldable`). `isOpen` holds
 * the player's choice for a band that may fold.
 */
export function towerSection(input: LadderInput, towerId: string, isOpen: (bandId: string, foldable: boolean) => boolean): TowerSection | null {
  const tower = TOWERS[towerId];
  const towerView = input.ladder.towers.find((t) => t.id === towerId);
  if (!tower || !towerView) return null;
  const rungOf = new Map(towerView.rungs.map((r) => [r.id, r]));
  const bands = Object.values(BANDS)
    .filter((b) => b.towerId === towerId)
    .sort((a, b) => a.index - b.index);
  const hubOf = (bandId: string) => {
    const first = floorsInBand(bandId)[0];
    return first ? (rungOf.get(first.id)?.hub ?? null) : null;
  };
  const known = (band: BandDef): boolean => {
    const hub = hubOf(band.id);
    if (hub && hub.status !== 'sealed') return true;
    return floorsInBand(band.id).some((f) => rungOf.get(f.id)?.reached);
  };
  const top = bands.reduce((hi, band, i) => (known(band) ? i : hi), -1);
  const here = SPOTS[input.here];
  const standing = FLOOR_BY_AREA.get(here?.areaId ?? '')?.bandId ?? Object.values(BANDS).find((b) => b.hub === input.here)?.id;
  const groups: SectionGroup[] = bands.slice(0, top + 1).map((band) => {
    const floors = floorsInBand(band.id).filter((f) => tower.foreknown || rungOf.get(f.id)?.reached);
    const hub = hubOf(band.id);
    const showHub = !!band.hub && !!hub && (tower.foreknown || hub.status !== 'sealed');
    const views = [...(showHub ? [hubStop(input, hub!)] : []), ...floors.map((f) => rungStop(input, rungOf.get(f.id)!))];
    const all = floorsInBand(band.id);
    const bandCleared = all.length > 0 && all.every((f) => rungOf.get(f.id)?.status === 'cleared');
    const foldable = band.id !== standing && bandCleared && !views.some((v) => v.terms.some((t) => !t.dim));
    return {
      band,
      titleOnly: false,
      foldable,
      open: isOpen(band.id, foldable),
      cleared: floors.filter((f) => rungOf.get(f.id)?.status === 'cleared').length,
      total: floors.length,
      rows: tower.direction === 'down' ? views : views.reverse(),
    };
  });
  const next = tower.foreknown ? bands[top + 1] : undefined;
  if (next) groups.push({ band: next, titleOnly: true, foldable: false, open: false, cleared: 0, total: 0, rows: [] });
  return {
    tower,
    groups: tower.direction === 'down' ? groups : groups.reverse(),
    foot: footStop(input, tower),
    end: towerView.endNotice,
    inFestival: input.verdicts['']?.kind === 'forfeit',
  };
}

/** The stop a key names: a floor id, `band:<id>` or `hub` (old `stopViewOf`). Null for a key the tower does not have. */
export function stopOf(input: LadderInput, section: TowerSection, key: string | null): StopView | null {
  if (!key) return null;
  if (key === 'hub') return section.foot;
  const rungs = input.ladder.towers.find((t) => t.id === section.tower.id)?.rungs ?? [];
  if (key.startsWith('band:')) {
    const hub = rungs.find((r) => r.hub?.band === key.slice('band:'.length))?.hub;
    return hub ? hubStop(input, hub) : null;
  }
  const rung = rungs.find((r) => r.id === key);
  return rung ? rungStop(input, rung) : null;
}
