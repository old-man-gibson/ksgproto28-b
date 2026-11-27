# UI step

The port of the old build's UI (`D:\ksgproto28\src\ui`, about 43,500 lines)
onto the rebuild's kernel and systems. Planned 2026-11-26 after step 4
(`docs/CONTENT.md` section 16). The decisions below were marked by the user on
2026-11-26 on the decision page "Rebuild UI Step". Music (step 5) stays on
hold and is not part of this step.

## 1. Decisions

| Id | Question | Mark | Effect |
|---|---|---|---|
| D1 | Iron Threshold layout as the base for every theme | Approve | Branch `ui-iron-r64` is rebased and becomes U0's base. Every later port builds inside it. The layout applies to all themes; Iron Threshold stays one theme. |
| D2 | Strict port for the UI | Approve | The old UI is the specification for what the player can see and do: every readout, control and dialog. Placement and look may change to fit the shell. Game rules do not change. |
| D3 | Phone: a basic check per port, the phone shell last | Hold | Phone is left out of the ports. U0 to U9 make no phone changes and take no 375 px screenshots. U10 is still on the list (marked Approve) and is confirmed with the user before it starts. |
| D4 | Port all 11 old themes | Reject | U9 ports gothic only, beside Iron Threshold. The other ten old themes are not ported. |
| D5 | Keep the Bestiary's unrecorded counter | Reject | The counter is removed in U0. No readout counts what the player has not met. |
| D6 | Cut the view cost in U0 | Approve | U0 measures `kernel.view()` and cuts it, in its own commit with a `docs/KERNEL.md` decision. |
| D7 | Old proposal B1 (return report) in U3 | Hold | U3 ports the old offline summary. B1 is a later change after parity. |

The rule in `CLAUDE.md` to check every panel at phone width is suspended for
U0 to U9 by D3. `docs/REBUILD.md` section 3 ("Themes and the phone layout
exist from the first panel") is likewise deferred to U10.

## 2. Ports

Each port is its own session in `D:\ksgproto28-b` on its own branch. The
order is fixed; U11 may move earlier if a port needs its state seeding for
screenshots.

### U0 Shell, shared parts, defects

- The shell per D1: rebase `ui-iron-r64` (four commits on `a096cbe`:
  theme, navigation sections, shell, `docs/IRON.md`) onto this plan.
- Shared parts the old UI had and the rebuild lacks: tip (opens on click),
  modal, icon set, folded description, grade ledger.
- A log players see. A production build shows no log now: `DevLog` is
  mounted only under `{#if DEV}` (`src/ui/App.svelte:109-111`).
- Art loader for battlers, item icons and tile sheets under
  `src/assets/licensed/`. A checkout without that folder still runs.
- Defects:
  - The Combat panel's dev encounter picker ships in production
    (`src/systems/combat/CombatPanel.svelte:19-36`, `74-82`).
  - "1 wins": `src/systems/ladder/index.ts:631`,
    `src/systems/world/LocationPanel.svelte:55`.
  - The Bestiary unrecorded counter is removed (D5):
    `src/systems/bestiary/BestiaryPanel.svelte:224-225`, numbers from
    `src/systems/bestiary/index.ts:143-146`.
- View cost per D6. `kernel.view()` builds every system's view in one call:
  2.5 ms, 3.5 to 4.2 ms on floor 17. It runs on every animation frame that
  advances a tick (`src/ui/game.svelte.ts:65`).
- Old sources: `App.svelte` 905, `lib/Tip.svelte` 246, `lib/Modal.svelte`
  150, `lib/icons/*` about 700, `lib/FoldedDesc.svelte` 74, `lib/GradeLedger`
  340, `LogFeed.svelte` 115, `LogDrawer.svelte` 93, `LogTicker.svelte` 120,
  `lib/logKinds.ts` 46.

### U1 Map and travel

- The drawn map plan with tile maps; pins (a click opens the options, a
  second click on the same pin walks); road terms and level badge; ride edges
  and ride arm; go links; stop detail; the place-first view, tower section
  and ascent panel. The rebuild's Location panel is a spot list with badges
  and no drawing. Largest gap; may split into two ports.
- Old sources: `MapCard.svelte` 994, `MapPlan.svelte` 693,
  `lib/forgeDrawing.ts` 735, `lib/mapPlan.ts` 540, `lib/map.ts` 526,
  `lib/navigation.ts` 490, `lib/ladderView.ts` 585, `lib/nav.ts` 217,
  `panels/AscentPanel.svelte` 376, `TowerSection.svelte` 303,
  `StopDetail.svelte` 116, `lib/GoButton.svelte` 87.
- Todos: `map.test.ts` (13), `malgeri.test.ts:525-526`,
  `wardLabels.test.ts:75`.
- Of the sources, `lib/forgeDrawing.ts` is the anvil's drawing (already
  `systems/smithing/drawing.ts`) and `lib/nav.ts` the screen list (already
  `src/ui/nav.ts`). The old build has no place-first view: its N6 (place and
  exits first, the map in a window) was rejected on 2026-11-04, so U1 builds
  none.

### U2 Status strip and header chips

- Left from U0 and U1, also in U2: the map card's Open and Go & open
  buttons for benches (the map opens another panel); floor 1's office
  directory roads between office rooms; two text spans in the header clock
  move during a floor 17 fight; Vitals HP reads one lower than the Ticker.
- Stations row, job strip, rate chip, header chips (gold, weather, clock
  slot), resource bars, sidebar readouts. Iron's header and left rail cover
  part of the chips and bars.
- Old sources: `StationsRow.svelte` 205, `JobStrip.svelte` 293,
  `lib/job.ts` 174, `lib/rates.svelte.ts` 85, `panels/ResourceBars.svelte`
  722, `SkyStrip.svelte` 170, `panels/Sidebar.svelte` 440.
- Todos: `job.test.ts` (14), `exposure.test.ts:725`.

### U3 Return summary and bonus time

- The offline summary dialog (kills, gold, levels, festival lines, first
  calm, ladder end; those lines are already in the log). The double-speed
  control that spends the bonus bank. The rebuild shows a catch-up progress
  bar only. B1 is not built here (D7).
- Old sources: `OfflineModal.svelte` 79, the bonus bank control in the old
  shell.
- Todos: `navigation.test.ts:200-201`, `wards.test.ts:558`.

### U4 Combat stage

- Battle stage, scene backdrop, raid track, monster portraits, and the rest
  of the old Combat panel. Rebuild Combat panel 409 lines, old 2,059.
- Old sources: `panels/CombatPanel.svelte` 2059, `lib/BattleStage.svelte`
  787, `lib/SceneBackdrop.svelte` 336, `lib/RaidTrack.svelte` 86.
- Left from U0, also in U4: the defeat dialog says "Cause: the fight"
  (match the old build's cause line); identical log lines in a row are not
  merged (match the old log's rule).

### U5 Character and gear panels

- A Skills panel (the rebuild has none), stat tooltips, Equipment with gear
  compare, spare marks (Sell spares), collections, Bestiary portraits.
  Rebuild Equipment 180 lines, old 2,076.
- Old sources: `panels/SkillsPanel.svelte` 1155,
  `panels/EquipmentPanel.svelte` 2076, `lib/gearCompare.ts` 457,
  `lib/CollectionSection.svelte` 391, `panels/BestiaryPanel.svelte` 874.
- Todos: `runecarving.test.ts:738` (statTipLines), `items.test.ts:480`
  (spare marks).
- Left from U2 and U3, also in U5: the stat breakdown lines on the left
  rail's resource cards; one attribute chip in the left rail shows a cut
  label ("DO… 240").

### U6 Magic and martial panels

- Spellcraft panel parity (word grammar), the martial position-graph planner
  and loadouts, then divine and psionic where thinner. Rebuild Arcane 373
  lines vs old Spellcraft 1,922; Martial 319 vs 1,393.
- Old sources: `panels/SpellcraftPanel.svelte` 1922,
  `panels/MartialPlanner.svelte` 1393.
- Todos: `martial.test.ts:623` (loadouts).

### U7 Craft panels

- The alchemy bench, the cooking heat track and cook book, the Chromosome
  board, entry config and tag picker. Rebuild Alchemy 526 vs old Bench
  1,477; Chromosome 503 vs 1,104. The Anvil is already equal.
- Old sources: `panels/BenchPanel.svelte` 1477, `HeatTrack.svelte` 562,
  `lib/CookBook.svelte` 178, `panels/ChromosomePanel.svelte` 1104,
  `lib/EntryConfigModal.svelte` 369, `TagPicker.svelte` 175.
- Left from U0, also in U7: the cooking `tierColour` token bug.

### U8 Tutorial focus

- Each tutorial step drives the screen to its target (old `tutorialFocus`,
  old PR #10). After the panel ports because it points at their final
  controls. The rebuild has the tutorial card only.
- Old sources: `TutorialCard.svelte` 311, `lib/tutorialFocus.ts` 105.
- Todos: `tutorial.test.ts:300-302`, `313`.
- Left from U2 and U3, also in U8: on floor 0 the old tutorial hid the
  attribute chips and the bonus (double speed) control.

### U9 Themes

- Gothic, beside Iron Threshold (D4), through `src/ui/tokens.css`, with the
  contrast test from the Iron branch (4.5:1 for text on every surface). The
  default theme is picked here, and whether the rebuild's dark, light and
  parchment themes stay.
- Old sources: `lib/theme.ts` 89, `src/themes/gothic.css`,
  `src/themes/cues.css`.
- Left from U0, also in U9: Iron Threshold's moon discs draw dark on dark.

### U10 Phone, tablet and Android

- Held by D3: confirm with the user before it starts.
- Viewport state (phone below 700 px, short landscape), bottom dock, back
  stack, coarse-pointer rules, art pack import and export for the APK. The
  rebuild has one 640 px rule per panel and a bottom nav bar.
- Old sources: `lib/viewport.svelte.ts` 113, `Dock.svelte` 248,
  `BottomBar.svelte` 209, `lib/androidBack.ts` 48, `ArtPackControl.svelte`
  99, `lib/artPack/*` about 490, `lib/nativeExport.ts` 39.

### U11 Debug panel (dev builds only)

- The old debug panel's tools (state seeding, jumps). The rebuild has a dev
  log only.
- Old source: `panels/DebugPanel.svelte` 785.
- Left from U3, also in U11: the old `msToTime` has four copies
  (`src/ui/format.ts`, `atlas/stops.ts` `waitText`, `ticksToTime` in the
  facet and training systems); keep one.

## 3. How a port is checked

- `npm run verify` passes on the branch.
- The port's `it.todo` cases are real tests and pass.
- The verifier takes screenshots at 1440x900. No phone screenshots before
  U10 (D3).
- Nothing moves when values change: sample the box positions across a
  fight.
- The `speed` test ratios do not drop.
- No licensed pixels in git and no screenshots of them in git.
- The branch is merged into `main` on the user's word.

## 4. Already equal in the rebuild

Prestige panel, review and boons; Dare; Quests; Achievements; Anvil, form
chart and silhouette; Festival royale field and minimap; Sea readout; Ability
panel and evolution pick; Knockout dialog (shorter, same role).

## 5. Not in the UI step

- Music panel: step 5, on hold.
- Walkable shop and boat scenes: an idea, not filed.
- Pause and 1x controls: neither build has a pause.
- Game rule changes of any kind.
- The ten old themes other than gothic (D4).
- B1 return report and B2 next-step line until parity (D7).

## 6. Log

| Date | Port | Branch | Result |
|---|---|---|---|
| 2026-11-26 | plan | `ui-plan` | This file. |
| 2026-11-26 | U0 | `ui-u0` | Iron shell rebased onto the plan (D1). Shared parts: Tip (opens on a click, never on hover), Modal, FoldedDesc (whole text on desktop; `fold` for U10), GradeLedger (`systems/cooking`, not mounted), the icon set (`src/ui/icons/`) and the art loader (`src/ui/licensed.ts`; portraits, icons, tile sheets; a build without the folder checked). The log in every build: kind colour and glyph, cut labels in a tip, Fold, the folded row and the drawer, Dock. Defects: the dev encounter picker is dev-only; "1 wins" reads "1 win"; the Bestiary counts no unmet species (D5: the "Unrecorded" line and the "of N" total). View cost (D6, `docs/KERNEL.md` decision 38): 2.8 to 5.6 ms per view before, 0.25 to 2.0 ms after, John's saves of floors 1 to 17. Box sampling of a fight at 1440x900 found two boxes that moved with numbers (enemy HP bar, XP figures); fixed, then none moved. |
| 2026-11-26 | U1 | `ui-u1` | New view-only system `atlas` (`src/systems/atlas/`): features and level lines per place, hidden recipes, road terms in words; it reads no world slice and no clock (decision 38). World view `chart`: every region's places, routes with their legs, roads, exits, havens, routable stops, journey. Ladder view: `reached`, `unlocked`, hub `known`. Weather view: `skies`. `conditionReader` reads its slices on first use, so a view that tests counters only no longer rebuilds on a skill change. The map ported: region tabs, the surveyed plan (districts, road classes, one-way heads, shut gaps with terms, forced rings, chips, level badge), exits, the route line, the click card (first click opens, second walks, nothing on hover), the journey line, the folded road list, floor 0's tile picture (licensed sheets; the diagram without them, build checked), the tower section, the stop detail with the ride button and the two-press forfeit, the Ascent panel (terms only, Show in map), the Quests panel's go links. Layout: the section and the detail share one row under the plan (beside it the plan was 437 px, under the 560 px at which every name is drawn). The Location panel's spot list, exits card and ladder card are gone: the map is the only travel control. Not ported: the floor 1 office directory, the card's Open and Go & open for benches, the tutorial beacon (U8), the Stations row (U2), the phone fold (U10). Todos: 15 now tests; `towerSection.test.ts` (a ride button exactly where the climb takes it), `questGoLinks.test.ts`. Outcome digests re-recorded (the empty `atlas` slice; state hashes only). View cost, `scripts/view-cost.ts`, alternating with `main`, same hour, machine load 10 to 15%, us per view (main; branch): floor 1 252, 255; 234, 256. Floor 6 1,231, 1,241; 1,299, 1,290. Floor 7 634, 620; 479, 483. Floor 16 1,000, 964; 752, 782. Floor 17 1,307, 1,278; 1,312, 1,309. Every figure is under decision 38's after column. Speed ratios, two alternating pairs (main; branch): floor 1 29.9, 30.6; 31.0, 31.0. Floor 6 57.6, 58.2; 61.1, 59.8 (the branch's other floor 6 runs: 58.5, 57.1, 58.8; with the eager condition reader 59.2, 57.9). Town 10.6, 10.5; 11.0, 10.8. Floor 7 40.9, 41.3; 41.0, 41.2. Box sampling at 1440x900 (26 samples, 200 ms): a fight on floor 17 moved two boxes, both text of the header clock (U0); a walk on floor 6 and on floor 0 moved none of the map's or the panel's (the log column's list grew). |
| 2026-11-26 | U2 | `ui-u2` | Status row (the Iron ticker): the job strip (`src/ui/job.ts`, the old `currentJob` over the world, combat, resources and benches views; travel, recovering, bench work, combat, rest before a fight, activity, idle; no performance state: music is step 5), the fight or pool state, the rate chip (`src/ui/rates.svelte.ts`, the old `RateMeter`, fed the counters `gold:earned` and `kills`). Header: the weather chip (weather view `chip`, the old `headerSky` through `forecastSky`: `still` under a roof; a click opens the feel and the Weathersense rows), the dark slot (weather view `dark`: the stored place darkness the fight charges, Darkvision, the moonlight; a click opens the old `darkText`), the clock with the time on its own row (the two spans that moved in a floor 17 fight in U1 move no more), gold with room for nine digits and commas. Left rail: the old resource panel and attribute chips in the Vitals box (pool cards with the health trickle, the stamina lock and its reserve line, mana burned; the attack bar; one row per ability cell that can act on you; the conditions in one fixed row; the dish slots; fused, capped, buff and debuff chips) and a Combat Stats box last in the rail (four groups, one rough figure each, `src/ui/statSummary.ts`). Pools read through `poolText` in the rail and the status row: Vitals HP no longer reads one lower. The stat breakdown lines of the old cards are U5. Stations row: new view-only system `stations` between the Location panel's head and the map; the old `stationBlock` rule whole in `stationsOf` (tests), split for cost: the view keeps the tests that need no path search, no clock and no ladder, and the reader (`stationRow`) adds the chart's route and last road, the ladder view's unlocked floors, the night flag and the weather view's `skies`; `tests/stations.test.ts` holds the halves to the whole rule along John's climb through floor 7. combat `eligibleEncounters` shares its tests with `standingLines` and `lineUnder` and reads the clock lazily (0.22 against 1.07 microseconds a call on floor 6). Leftovers of U0 and U1: the map card's Open, Go & open and On arrival for benches (`src/ui/panelRequest.svelte.ts`; the shell opens the panel on arrival, `atlas` `BENCH_PANELS`); floor 1's office directory in the plan's place (world view `office`). Tower regions (the user's decision after U1): the section and the stop detail stand beside the plan in a 13 rem column; the plan is 470 px at 1440 x 900 (482 without the frame art). Means: label sizing: a tower floor names every pin under 560 px (`everyName`, 11 px names), and `tests/map.test.ts` holds every tower floor to no overlap at 440 to 520 px; every diagram is `BESIDE_HEIGHT` tall, so regions share one height. Todos: 16 now tests (`job.test.ts` 15 and the bench half of a step-3 case; `exposure.test.ts` the header chip, two cases); new `stations.test.ts`, `officeDirectory.test.ts`, `statSummary.test.ts`; the performance half of one job case stays a todo for music. Outcome digests re-recorded (the empty `stations` slice; state hashes only). View cost, `scripts/view-cost.ts` on John's saves, three alternating pairs, machine load 6 to 27%, microseconds per view (main; branch): floor 1 267, 261, 274; 266, 265, 264. Floor 6 1,556, 1,369, 1,492; 1,465, 1,458, 1,628. Floor 7 531, 511, 533; 547, 490, 585. Floor 16 790, 824, 838; 862, 829, 859. Floor 17 1,394, 1,430, 1,586; 1,574, 1,465, 1,709 (per system on floor 17 the branch adds weather about 10, stations about 25, resources about 4). The first stations view doubled floors 6 and 17 (5 to 19 ms a build); fixed before these figures. Speed ratios, two alternating pairs (main; branch): floor 1 28.93, 29.02; 31.83, 29.78. Floor 6 56.61, 59.21; 63.02, 60.33, and three more floor 6 pairs 55.42, 54.01, 63.37; 59.03, 58.30, 61.22. Town 9.12, 10.03; 9.21, 8.78. Floor 7 37.11, 37.68; 32.36, 38.89. Box sampling at 1440 x 900 (26 samples, 200 ms): a fight on floor 17 through a knockout and the recovery, a walk through the tower from the Drop to the Drowned Village, a drill cycle on the Sand: no box moved, no text in the header, status row, rail or stations row moved (two boxes moved in the first sample, the empty job detail and the empty dark slot collapsing; fixed). Production build on 5601 with and without the licensed folder checked (fight sample, tower layout). |
| 2026-11-26 | U3 | `ui-u3` | Double speed: kernel decision 39, `secondTick` (asked after each tick that ran the systems, in play and in catch-up, never after a held tick; true runs one more whole tick, which asks no play hold and no second tick; one system at most). `bonus` slice version 2 adds `spending` (off on a new save and on every new run, as the old prestige built a new state); command `bonus/set-spending`; the bank pays one tick before the second tick runs. The header's control (`src/ui/BonusControl.svelte`, before the clock): the bank as time, "2×" in a slot of its own, a click toggles; the rule on a mark beside it, opened by a click. In the page, 5 s of wall time ran 5 game seconds off and 10 on. Offline summary (`src/ui/offline.ts`, `OfflineSummary.svelte`): the old `OfflineModal` lines from the published views before the catch-up and after its envelope is loaded (kills, gold, items, attribute and skill levels, the first calm, the ladder end by the top rung's paid stamp, the festival line, "nothing happened"); under a minute none. The festival line says what the bank took: `catchUpRun` (kernel) returns the ticks run, the holder and an `atHold` probe read before the holder's `held` (the bank). The catch-up window has the old text beside the progress bar, and stands over the loaded save (at boot it stood over the new game the kernel started with). Text changed from the old dialog: the title "Welcome back!" is "Time away"; "Not much happened — pick an activity before you leave next time!" is "Nothing happened. Pick an activity before you leave."; one monster, item or level is singular. Todos: 3 now tests (`navigation.test.ts` 2, `wards.test.ts` 1); the old summary cases back in `festival.test.ts`, `ladderEnd.test.ts`, `exposure.test.ts`; new `secondTick.test.ts`, `offlineSummary.test.ts`. Outcome digests re-recorded (the field `spending`; state hashes only). Browser, dev server on 5602 and the build on 5601 (with and without the licensed folder): summary after 2 h on floor 7, 10 h on floor 17 (capped, first calm), 3 h on floor 17 without art; catch-up window at 2% and 5%; the festival line through the page module (dev); Continue, the close control, Escape and the backdrop close the dialog; the toggle and the mark. Box sampling at 1440 x 900 (200 ms): the dialog open and Continue, 20 samples, 827 boxes on floor 7 and 954 on floor 17: no box moved; the bonus toggled on and off in a fight, 30 samples, floor 17 (906 boxes), floor 6 (750) and floor 6 without art (746): no box moved, no text in the header, status row or rail moved. View cost, `scripts/view-cost.ts` on main's John saves, five alternating pairs, machine load 3 to 23%, microseconds per view (main; branch): floor 1 268, 261, 261, 301, 300; 262, 255, 305, 311, 265. Floor 6 1,444, 1,358, 1,366, 1,671, 1,664; 1,458, 1,309, 1,578, 1,425, 1,445. Floor 7 494, 466, 488, 572, 576; 461, 508, 580, 501, 489. Floor 16 819, 772, 802, 942, 969; 768, 819, 927, 815, 814. Floor 17 1,434, 1,328, 1,438, 1,666, 1,654; 1,359, 1,350, 1,446, 1,432, 1,482. Medians: floor 1 268; 265, floor 6 1,444; 1,445, floor 7 494; 501, floor 16 819; 815, floor 17 1,438; 1,432. Views built per tick equal on every floor. Speed ratios, the `speed` project in two alternating pairs, machine load 10 to 25% (main; branch): floor 1 31.67, 26.78; 31.00, 29.93. Floor 6 51.89, 58.22; 59.92, 60.62. Town 10.80, 9.65; 10.80, 10.40. Floor 7 39.18, 39.50; 40.83, 39.89. Floor 6 alone (`tests/speedRun.ts` on main's state, four alternating pairs, load 14 to 47%): 61.00, 59.12, 52.65, 65.18; 62.93, 59.08, 59.04, 58.90; 11,622 kills in every run. The catch-up kernel asks the bank one question per tick (`spending` is false in every speed state). |
