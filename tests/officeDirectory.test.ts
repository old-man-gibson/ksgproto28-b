/**
 * Floor 1's office directory (the world view's `office`, UI port U2): the
 * rooms of the office and which of them one click reaches. Port of the rule
 * of the old `ui/OfficeDirectory.svelte`: a room is open when a visible road
 * from the spot underfoot leads to it and that road's terms hold.
 */
import { describe, expect, it } from 'vitest';
import type { Kernel } from '../src/kernel';
import { conditionsMet, type Condition } from '../src/systems/counters';
import { conditionReader } from '../src/systems/skills';
import world, { keyItemKey, OFFICE_ROOMS, travelTo, visibleEdges, type WorldView } from '../src/systems/world';
import { reads } from './helpers';
import { gameAt, sent, setCounters, worldOf } from './worldHelpers';

const officeOf = (k: Kernel) => (k.view().systems[world.id] as WorldView).office;

/** The old rule, over the slice. */
function openRooms(k: Kernel): string[] {
  const r = reads(k);
  const w = worldOf(k);
  return visibleEdges(r, w, w.spot)
    .filter((e) => OFFICE_ROOMS.includes(e.to) && conditionsMet(conditionReader(r), (e.requires ?? []) as Condition[]))
    .map((e) => e.to);
}

describe('the office directory', () => {
  it('is there in an office room only', () => {
    expect(officeOf(gameAt(1, 'granary_gate'))).toBeNull();
    const office = officeOf(gameAt(1, 'f1_reception'))!;
    expect(office.rooms.map((r) => r.id).sort()).toEqual([...OFFICE_ROOMS].sort());
    expect(office.rooms.filter((r) => r.here).map((r) => r.id)).toEqual(['f1_reception']);
  });

  it('opens the rooms a visible road with its terms met leads to, and the key opens more', () => {
    const k = gameAt(2, 'f1_reception');
    const before = officeOf(k)!;
    expect(before.key).toBe(false);
    expect(before.rooms.filter((r) => r.open).map((r) => r.id).sort()).toEqual(openRooms(k).sort());
    setCounters(k, { [keyItemKey('toll_office_key')]: 1 });
    const after = officeOf(k)!;
    expect(after.key).toBe(true);
    expect(after.rooms.filter((r) => r.open).map((r) => r.id).sort()).toEqual(openRooms(k).sort());
    expect(after.rooms.filter((r) => r.open).length).toBeGreaterThan(before.rooms.filter((r) => r.open).length);
  });

  it('a click on an open room walks there, and the directory stays while walking out', () => {
    const k = gameAt(3, 'f1_reception');
    setCounters(k, { [keyItemKey('toll_office_key')]: 1 });
    const target = officeOf(k)!.rooms.find((r) => r.open)!;
    expect(sent(k, travelTo({ to: target.id }))).toBe(true);
    expect(officeOf(k)?.rooms.find((r) => r.here)?.id).toBe('f1_reception');
    for (let i = 0; i < 2000 && worldOf(k).travel; i++) k.tick();
    // The office's sequence may send the walk on to another room (`OFFICE_SEQUENCE`): the directory follows the spot.
    expect(OFFICE_ROOMS).toContain(worldOf(k).spot);
    expect(worldOf(k).spot).not.toBe('f1_reception');
    expect(officeOf(k)?.rooms.find((r) => r.here)?.id).toBe(worldOf(k).spot);
  });
});
