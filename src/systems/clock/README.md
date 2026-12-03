# clock

The game calendar and the three moons.

Port of: old `systems/clock.ts` and the calendar part of
`data/climate.data.ts`.

## What it does

- `clockOf(totalTicks)` is a pure function: minute, hour, day, year, month,
  weekday, holy day, season, season phase, and the state of each moon. Nothing
  about the date or the moons is stored.
- 10 ticks are one game minute. A day is 14,400 ticks. A year is 13 months of
  28 days plus 4 holy days, 368 days. A holy day belongs to no month and no
  week, and the moons hold still on it.
- `formatDate`, `formatTime`, `formatMoon`, `moonlight`, `MOON_ICONS`.
- The old build's two formats of a span of play time, one copy each (UI
  port U11b; `tests/timeFormat.test.ts`): `msToTime(ms)` "45s", "12m",
  "2h 5m" (whole seconds under a minute, whole minutes under an hour), the
  same of a tick count as `ticksToSpan(ticks)`, and `ticksToTime(ticks)`
  "5s", "1m 5s" (seconds rounded). Real seconds at `TPS` ticks a second,
  not game minutes. They live here because this system imports no other:
  every system and the UI import them from this index without an import
  cycle.

## Slice

`{ totalTicks }`. Starts at `START_TICKS` (5,400: 09:00 on the first day) and
grows by one per kernel tick. The system has `order: -100`, so every other
system sees the tick count already advanced, as in the old loop.

The slice is a counter of its own, not the kernel tick: the old build did not
advance `totalTicks` while paused or while a question held the world.

## Content

`months`, `weekdays`, `holy_days`, `moons`, `moon_phases`. The numbers of the
calendar (`DAYS_PER_MONTH` and so on) are constants in `index.ts`.

## Chronosense (step 4 port W)

The readers of the old `systems/chronosense.ts`: how much of the clock the
player can read.

| Export | Meaning |
|---|---|
| `CHRONOSENSE_ID`, `CHRONOSENSE_MANIFEST_TICKS` (one day), `CHRONOSENSE_XP_PER_MINUTE` (0.05) | The skill and its trainer's numbers |
| `SENSE_LEVELS` | daypart 1, season 4, bell 8, weekday 12, date 16, minute 25 (past the base cap of 20) |
| `describeTimeSense(clock, level)` | Null below 1; "Morning", "Morning · winter", "about 09:00 · winter", "Sixthday · about 09:00 · winter", "Sixthday, 13th of First Month, Year 1 · about 09:00", then the minute. A holy day reads "a holy day" until the date level names it. |
| `describeMoons(clock, level)` | One line per moon from the season level; the day of the cycle from the date level |
| `timePenaltyMult(level)` | x0.99 per level from 21, x0.97 on a decade, a further x0.95 at 50, 75 and 100. Read by nothing, as in the old build. |

The trainer runs in the tick of `weather` (this system imports no other
system, and `skills` imports `log`, which imports this one). The reading
is `timeSenseAt` of `skills` (the Chronosense level of the skills view and
`totalTicks` of this view); the Character panel shows it
(`skills/TimeSenseReadout.svelte`) in place of the date and time this
panel showed before the sense was ported. The old build never showed the
calendar except through the sense.

## Left behind

- Weather, climate tables and the sky (the rest of `data/climate.data.ts`):
  ported in `weather` (spine port 6).
- Pause, the keeper's dare and bonus time, which stop or double the clock:
  ported since. The dare holds play (kernel decision 36), bonus time runs a
  second tick (decision 39), and the page's pause runs no tick (decision
  40, UI port U4b). The header shows this clock's `totalTicks` while paused,
  as the old header showed `t{totalTicks}`.
- The header clock chip and its short form (old `shortClock`, the 7.1em slot
  of `tests/skySlots.test.ts`): the UI step.

## Step 4 port C6: the debug jump

`clock/debug-advance { ticks }` (`debugAdvanceClock`): DEBUG, not a player
action. The clock moves on by a whole number of ticks at once, with nothing
simulated between. The old John's arranged calm climb wrote
`state.totalTicks` to reach the Malgeri Range's next calm; John sends this
command instead (`calmAtMalgeri`). Skip reasons: refused in a production
build (`import.meta.env.PROD`, as `ladder/debug-skip-wall`); not a whole
number of ticks, or below 0.
