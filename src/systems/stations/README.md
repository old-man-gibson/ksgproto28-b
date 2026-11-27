# stations

The Stations row: the places the character has worked at, newest first, and
the knockout return in flight. UI step port U2. No slice (`{}`), no commands,
no tick.

Port of the Stations half of the old `ui/lib/navigation.ts` (`stations`,
`stationBlock`, `returnLine`, `stayLabel`, `waitText`, `activityName`) and of
`ui/StationsRow.svelte`. The rules are the old docs/NAVIGATION.md section 3.6.

## The rule

A station is a spot with a `resumeActivity` key of the world slice (key order
is recency), minus where the character stands, the return's target, and any
spot `stationBlock` refuses: the return's own causes (`returnBlock` of
`knockout`: the wall, a forced spot or last road, a festival floor, no route,
an activity that cannot start), an undiscovered spot, a floor not unlocked, a
hunt whose fight budget is spent and a hunt with no encounter line eligible
now. At most `STATION_MAX` (5). `stationBlock` and `stationsOf` hold the rule
whole, as the old functions did: two path searches per worked spot.

## Two halves

The row does not search twice. The view keeps the tests that need no path
search, no clock and no ladder (`candidatesOf`); the reader finishes the rule
with `stationRow` from published views:

| Test | Where |
|---|---|
| here, the return's target, undiscovered, the wall, a forced spot, a festival floor, the work cannot start, a spent hunt | view (`candidatesOf`) |
| a hunt's lines: `once`, `window`, `requires` (`standingLines` of combat) | view; each kept line carries its `daypart` and `sky` |
| the floor unlocked | reader: the ladder view's `unlocked` (`floorUnlocked`) |
| a route from here, its last road not forced | reader: the world view's `chart` (the router's search, `findPath`'s rule) and the content's roads |
| a line under this hour and this sky (`lineUnder` of combat) | reader: `nightAt` of the clock view's ticks, the weather view's `skies` |

`tests/stations.test.ts` holds the two halves to `stationsOf` at the close of
every segment of John's climb through floor 7 and through 600 ticks of play
after floors 6 and 7.

## View

| Field | Holds |
|---|---|
| `candidates` | Newest first, every worked spot `candidatesOf` keeps: spot, activity, place, "icon name", ladder floor, and a hunt's standing lines. Empty while walking. |
| `returning` | The return in flight: phase, target and fallback names, fallback wins left, the tick a hold or the fallback's cap ends at, recovering, and whether it ends at the first win here. The reader writes the line with `returnLineText` and the clock view's ticks. Null with none. |
| `stayLabel` | "Stay here", or "Stop at <place>" while walking. |
| `walking` | A walk is under way: the row says the stations open on arrival. |

`StationsRow.svelte` sits between the Location panel's head and the map. A
station is the atlas `GoButton` (one click is `world/go-and-do`); the route
time and marks are the chart's. The button that ends a return sends
`knockout/stay-here`.

## Reads (kernel decision 38)

The world slice (it changes on a walk's ticks, an activity's cycle and some
fight ends), the knockout slice, the counters and the player's stats a
`window` line reads. Never the clock, the weather or the ladder. Measured
against `main` on John's saves: built on 67 of 300 ticks on floor 6 and 50 on
floor 17, about 50 and 100 microseconds per build.

## Skip reasons

None: the system has no command.
