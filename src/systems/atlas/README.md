# atlas

What the drawn map says about each place that does not depend on where the
character stands. UI step port U1. No slice (`{}`), no commands, no tick.

Port of the per-place half of the old `ui/lib/navigation.ts` (`spotFeatures`,
`spotThreat`, `visibleBenches`, `benchLabel`) and `condText` / `condsText` of
the old `ui/lib/format.ts`. The old functions read `GameState`; here they read
through a view context, and the view publishes what the map draws.

## View

| Field | Holds |
|---|---|
| `features` | By spot id: the features standing at the place, in chip order: quests ready to turn in, new quests, shops, benches, rests. Every spot, known or not: the map draws a known place's only. |
| `levels` | By spot id: the level lines a fight there can draw now (`threatLines`), each with its `daypart` and `sky`. |
| `hiddenRecipes` | Recipe ids of craft activities that are secret and not unlocked. The click card leaves them out (old `recipeHidden`). |

The view reads no slice of `world` and not the clock (kernel decision 38): a
walk, an activity cycle and a fight tick do not build it again. A kill, a quest
step or a stat change does.

- The turn-in chip: the old `canTurnIn` also needed the player at the giver,
  so `features` lists a complete quest at its giver's place and the map draws
  the `turnin` feature on the place underfoot only.
- The haven: the old rest label "(your haven)" reads the world slice's
  havens. The world view publishes them (`chart.havens`); the map adds the
  words.
- The clock and the sky: a `daypart` line and a `sky` line follow the hour and
  the weather. `threatText(lines, night, sky)` takes both. The map reads the
  hour from the clock view (`nightAt`) and the sky kind over a place from the
  weather view (`skies`).

## Functions

- `spotFeatures(ctx, spot)`, `visibleBenches(ctx, spot)`, `benchLabel(id)`.
- `threatLines(ctx, spot)`: the lines of `eligibleEncounters` without the clock
  and the sky. Ambush windows and veiled species are left out; a slain `once`
  line is gone; a gated line waits. Empty when the fight budget is spent. The
  level: the line's rise, the band's step, then the band's dynamic levels
  (never on a `once` line).
- `threatText(lines, night, sky)`: "L7-9", "L8" or null.
- `spotThreat(ctx, spot)`: the old `spotThreat`, the clock and the sky read.
- `nightAt(totalTicks)`: the night hours of `daypart` lines.
- `condText(cond)`, `condsText(conds)`: a road's terms in words. A boss latch
  reads "defeat the keeper of <place>".

## Bench shutters

`visibleBenches` hides a bench while its old alpha shutter is shut: the
mutagen bench needs the mutagen slice's `unlocked` and `flag:unlock_genes`;
the runecarving table `flag:unlock_runecarving`; the prep and assembly
side-benches `flag:unlock_prep`.

## UI port U2

- `BENCH_PANELS`: the panel that works each bench (the cooking benches are
  the Kitchen's, the spelltable the Arcane panel's). The click card's bench
  rows have Open (standing there), Go & open (walk, then open the panel on
  arrival) and On arrival (a toggle where the journey already ends). The
  request goes through `src/ui/panelRequest.svelte.ts`; the shell opens the
  panel, and drops the request when the walk ends anywhere else (the old
  `ui.benchOnArrival`). UI port U7c: the bench rides with the request, so
  the Kitchen opens at the bench pressed (U2 opened it at its first tab);
  the Location panel's Workbenches list sends the same request.
- `OfficeDirectory.svelte`: floor 1's office rooms in the plan's place while
  the character stands in one (the world view's `office`).
- `GoButton` takes `children` in place of its label and `mark` (the accent
  border of the newest station). The Stations row uses both.
- In a tower region the tower section and the stop detail stand beside the
  plan, in a 13 rem column (the section over a 232 px detail), not under it
  (the user's decision after U1). At 1440 x 900 the plan is 470 px wide.
  Means: label sizing. A tower floor's plan names every pin under 560 px
  (`everyName` of `buildPlan`, 11 px names and 22 px pins, the narrow frame
  of `diagramFrame`); `tests/map.test.ts` holds every tower floor to no name
  on a name, a pin, a chip or the frame's edge at 440 to 520 px. Every
  diagram is `BESIDE_HEIGHT` (the plan and the old detail row together)
  tall, so a tower region and any other have one height and a ride moves
  nothing. The stop detail's title has its own line over the word, the mark
  and the ride button.
