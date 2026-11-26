/**
 * What the header clock and the orrery show (`src/ui/sky.ts`): the clock as
 * Chronosense reads it, at each level, and the weather outside.
 */
import { describe, expect, it } from 'vitest';
import type { TimeSenseView } from '../src/systems/skills';
import type { WeatherView } from '../src/systems/weather';
import { clockOf, describeMoons, describeTimeSense, MOON_ICONS, SENSE_LEVELS, START_TICKS, TICKS_PER_DAY } from '../src/systems/clock';
import { readSky, UNREAD_TIME } from '../src/ui/sky';

function senseAt(totalTicks: number, level: number): TimeSenseView | null {
  if (level < 1) return null;
  const clock = clockOf(totalTicks);
  return {
    level,
    text: describeTimeSense(clock, level)!,
    moons: describeMoons(clock, level).map((text, i) => ({ icon: MOON_ICONS[clock.moons[i].phaseId], text })),
  };
}

const sky = (kind: WeatherView['kind'], temp: number | null = -4): WeatherView => ({
  kind,
  icon: null,
  band: null,
  temp: kind === null ? null : temp,
  darkness: 0,
  forecast: null,
  skies: {},
});

const NOW = START_TICKS + 5 * TICKS_PER_DAY + 7 * 600; // day 6, 09:00 + 7 hours of ticks later

const read = (level: number, weather = sky('clear'), ticks = NOW) => readSky(ticks, senseAt(ticks, level), weather);

describe('the clock as Chronosense reads it', () => {
  it('without the sense reads nothing but the weather', () => {
    const r = read(0);
    expect(r.time).toBe(UNREAD_TIME);
    expect(r.when).toBeNull();
    expect(r.season).toBeNull();
    expect(r.moons).toEqual([]);
    expect(r.moonlightAbove).toBeNull();
    expect(r.moonlightGround).toBeNull();
    expect(r.weather).toBe('Clear · -4 °C');
  });

  it('level 1 reads the part of the day and nothing of the date', () => {
    const r = read(1);
    expect(r.time).not.toMatch(/\d/);
    expect(r.season).toBeNull();
    expect(r.moons).toEqual([]);
  });

  it('the season level reads the season and the moons by phase name, not by day', () => {
    const r = read(SENSE_LEVELS.season);
    expect(r.season).toBe(clockOf(NOW).season);
    expect(r.moons.length).toBe(3);
    for (const moon of r.moons) {
      expect(moon.day).toBeNull();
      // Only the eight named phases: a multiple of 1/8 of the cycle.
      expect((moon.phase * 8) % 1).toBeCloseTo(0, 9);
    }
    expect(r.exact).toBe(false);
    expect(r.moonlightAbove).toBeNull();
  });

  it('the bell level reads the hour, the minute level the minute', () => {
    expect(read(SENSE_LEVELS.bell).time).toMatch(/^about \d\d:00$/);
    expect(read(SENSE_LEVELS.minute).time).toMatch(/^\d\d:\d\d$/);
    expect(read(SENSE_LEVELS.minute).time).not.toMatch(/^about/);
  });

  it('the date level reads the day of each cycle, the exact phase and the moonlight', () => {
    const r = read(SENSE_LEVELS.date);
    const clock = clockOf(NOW);
    expect(r.exact).toBe(true);
    expect(r.moons.map((m) => m.day)).toEqual(clock.moons.map((m) => m.age + 1));
    expect(r.moons.map((m) => m.phase)).toEqual(clock.moons.map((m) => m.phase));
    expect(r.moonlightAbove).toBeGreaterThanOrEqual(0);
    expect(r.moonlightAbove).toBeLessThanOrEqual(1);
  });

  it('overcast lets no moonlight reach the ground, a clear sky lets it all through', () => {
    const clear = read(SENSE_LEVELS.date, sky('clear'));
    const overcast = read(SENSE_LEVELS.date, sky('overcast'));
    expect(clear.moonlightGround).toBeCloseTo(clear.moonlightAbove!, 9);
    expect(overcast.moonlightGround).toBe(0);
  });

  it('has no ground moonlight where there is no open sky', () => {
    const r = read(SENSE_LEVELS.date, sky(null));
    expect(r.weather).toBe('No open sky');
    expect(r.moonlightGround).toBeNull();
    expect(r.moonlightAbove).not.toBeNull();
  });
});
