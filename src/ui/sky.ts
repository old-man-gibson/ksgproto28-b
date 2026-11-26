/**
 * What the header clock and the orrery show: the clock, the moons and the
 * weather as the player can read them. A pure function of published views, so
 * a test runs it without a browser.
 *
 * The date, the hour and the moons are gated by Chronosense (`timeSenseAt`
 * of `skills`; docs of the clock system). This reads the same gate: a level
 * that does not read a thing gets no value for it, and the orbit angles and
 * the moonlight numbers wait for the date level, where the day of each cycle
 * is read too. The weather outside is not gated.
 */
import type { DeepReadonly } from '../kernel';
import { clockOf, formatTime, MOON_PHASE_IDS, moonlight, SENSE_LEVELS } from '../systems/clock';
import type { TimeSenseView } from '../systems/skills';
import { moonlightThrough, type WeatherView } from '../systems/weather';

export interface MoonReading {
  id: string;
  name: string;
  phaseName: string;
  /** 0 to 1 through the cycle, 0 new. Exact from the date level, else the middle of the named phase. */
  phase: number;
  cycleDays: number;
  /** Day of the cycle (1-based), from the date level. */
  day: number | null;
  /** The line Chronosense reads for this moon: "Large Moon: waxing gibbous (day 12 of 79)". */
  line: string;
}

export interface SkyReading {
  /** The Chronosense level, 0 when the sense is not held. */
  level: number;
  /** The clock as the level reads it: "Morning", "about 09:00", "09:23", or the unread line. */
  time: string;
  /** The whole reading of the sense ("Sixthday, 27th of Second Month, Year 1 · about 09:00"), or null. */
  when: string | null;
  /** From the season level. */
  season: string | null;
  /** From the season level, in the order of the clock content; empty below it. */
  moons: MoonReading[];
  /** The date level is held: the orbit angles and the moonlight are exact. */
  exact: boolean;
  /** Share of full moonlight above the clouds, from the date level. */
  moonlightAbove: number | null;
  /** Moonlight that reaches the ground under this sky, from the date level; null with no open sky here. */
  moonlightGround: number | null;
  /** The sky outside: "Overcast · -4 C", or "No open sky". */
  weather: string;
}

export const UNREAD_TIME = 'Time unknown';

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** The cycle position of a phase read by name only: the eight names sit at multiples of 1/8 of the cycle. */
function namedPhase(phaseId: string): number {
  return Math.max(0, MOON_PHASE_IDS.indexOf(phaseId as (typeof MOON_PHASE_IDS)[number])) / MOON_PHASE_IDS.length;
}

export function weatherLine(weather: DeepReadonly<WeatherView>): string {
  if (weather.kind === null || weather.temp === null) return 'No open sky';
  return `${capital(weather.kind)} · ${weather.temp} °C`;
}

export function readSky(
  totalTicks: number,
  sense: DeepReadonly<TimeSenseView> | null,
  weather: DeepReadonly<WeatherView>,
): SkyReading {
  const level = sense?.level ?? 0;
  const clock = clockOf(totalTicks);
  const exact = level >= SENSE_LEVELS.date;

  let time = UNREAD_TIME;
  if (sense) {
    if (level >= SENSE_LEVELS.minute) time = formatTime(clock);
    else if (level >= SENSE_LEVELS.bell) time = `about ${String(clock.hour).padStart(2, '0')}:00`;
    else time = sense.text.split(' · ')[0];
  }

  const moons: MoonReading[] =
    level >= SENSE_LEVELS.season
      ? clock.moons.map((moon, i) => ({
          id: moon.id,
          name: moon.name,
          phaseName: moon.phaseName,
          phase: exact ? moon.phase : namedPhase(moon.phaseId),
          cycleDays: moon.cycleDays,
          day: exact ? moon.age + 1 : null,
          line: sense?.moons[i]?.text ?? moon.name,
        }))
      : [];

  return {
    level,
    time,
    when: sense?.text ?? null,
    season: level >= SENSE_LEVELS.season ? clock.season : null,
    moons,
    exact,
    moonlightAbove: exact ? moonlight(clock.moons) : null,
    moonlightGround: exact && weather.kind !== null ? moonlightThrough(clock.moons, weather.kind) : null,
    weather: weatherLine(weather),
  };
}
