/**
 * Which region a tower draws in, which floor a stack region shows, and the
 * ladder's stops as the map's tower section and the Ascent panel draw them.
 * Pure; reads the ladder, world and festival views and the content. Port of
 * the layout half of the old `ui/lib/ladderView.ts`.
 */
import type { DeepReadonly } from '../../kernel';
import { BANDS, FLOOR_BY_AREA, floorsInBand, ladderFloors, TOWERS, bandBaseIndex, type TowerDef } from '../ladder';
import { AREAS, SPOTS } from '../world';

/** The detail slot under the plan, px, and the gap above it. A region with no section draws its plan this much taller. */
export const DETAIL_H = 100;
export const DETAIL_GAP = 6;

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
