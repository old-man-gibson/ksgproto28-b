# stations

The Stations row: the places the character has worked at, newest first, and
the knockout return in flight. UI step port U2. No slice (`{}`), no commands,
no tick.

Port of the Stations half of the old `ui/lib/navigation.ts` (`stations`,
`stationBlock`, `returnLine`, `stayLabel`, `waitText`, `activityName`) and of
`ui/StationsRow.svelte`. The rules are the old docs/NAVIGATION.md section 3.6.

## View

| Field | Holds |
|---|---|
| `list` | The stations, newest first, at most `STATION_MAX` (5): spot, activity, place name, "icon name" of the activity. Empty while walking. |
| `returnLine` | The knockout return in flight as one line, or null. |
| `stayLabel` | "Stay here", or "Stop at <place>" while walking. |
| `walking` | A walk is under way: the row says the stations open on arrival. |

A station is a spot with a `resumeActivity` key of the world slice (key order
is recency), minus where the character stands, the return's target, and any
spot `stationBlock` refuses: the return's own causes (`returnBlock` of
`knockout`: the wall, a forced spot or last road, a festival floor, no route,
an activity that cannot start), an undiscovered spot, a floor not unlocked, a
hunt whose fight budget is spent and a hunt with no encounter line eligible
now.

The route time, the one-way mark and the no-exit mark are the world view's
chart (`chart.spots[spot]`); `StationsRow.svelte` reads them there and uses
the atlas `GoButton` (one click is `world/go-and-do`). The row's button that
ends a return sends `knockout/stay-here`.

## Reads (kernel decision 38)

The world slice (it changes on every tick of a walk and of an activity
cycle), the knockout slice, the ladder, the counters and what a hunt's lines
ask. The clock only through a line with a `daypart` (combat's
`eligibleEncounters` reads it lazily since this port), a line with a `sky`,
and a hold's or a fallback's time left. While nothing of that changes, the
view is kept.

## Skip reasons

None: the system has no command.
