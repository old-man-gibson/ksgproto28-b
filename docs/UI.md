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

### U4b Pause and step

- Added 2026-11-27 after U4. This plan first listed pause under section 5
  as absent from both builds; the old header has it as a player control.
- The old transport controls beside the double speed control: Pause and
  Resume (the whole world stops), +1 (one tick), +1s (one second), Next
  (run until the fight's next line). Keys: Space or P, right arrow, Shift
  and right arrow, N. The tick number shows while paused.
- Old sources: `App.svelte` 240-330 (keys and buttons), `state.svelte.ts`
  251-270 (`stepTicks`, `stepEvent`), `core/game.ts` 341
  (`togglePause`), the Next button in `panels/CombatPanel.svelte` 1179,
  `SystemMenu.svelte` 89, and the page loop in `lib/runtime.ts` and
  `lib/pump.ts`.
- Left from U4, also in U4b: the player's attack animation can play when a
  poison or bleed tick wins the fight; fight lines print "the The Toll
  Collector" (both builds).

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
- Left from U4, also in U5: the old `statusTipLines` (damage per second,
  modifiers, resistances, ceilings of a condition). The stage's foe card
  and the rail's condition chips show the statuses view's `facts`.

### U5b Telekinetic weapons

- Added 2026-11-27 after U5. A gap in the core port, not a UI change: the
  old combat attacks with the weapons held in telekinetic grips (a gene
  grants `telekinetic:N`); the rebuild's combat has no such attack. The
  rebuild's `items/wield.ts` counts the grips for the hands only.
- Old sources: `src/core/systems/combat.ts` 324-520 (`telekineticGrip`,
  `floatShare`, the volley, the damage share step) and 2960-2976 (the
  ability that strikes with them), `systems/equipment.ts`,
  `systems/wield.ts`, `systems/mutagens.ts`; the floating weapon slot in
  `panels/EquipmentPanel.svelte`; `lib/format.ts`. Old tests:
  `mutagens.test.ts` (the word "telekinetic" 17 times, the rebuild's 5).
- Left from U5, also in U5b: an active skill's summary in the Skills panel;
  the rail's stamina card names only the Character panel for the Exertion
  switch, and the Combat panel has it too; the items view's rows carry
  `facts` that no panel reads, and the view rebuilds on every change to the
  counters slice.

### U5c Combat audit gaps

- Added 2026-11-27 after U5b. Gaps in the core port, not a UI change.
  U5b's audit of the old `combat.ts` (its row in section 6) found seven old
  rules that content reaches and the rebuild does not have. Each is ported
  to match the old build:
  1. `flag:toll_encounter_spell` is cleared when a fight closes (old 5334).
  2. The Vermin Hall's cleared line "The vermin are driven out..." is
     written (old 1874; the rebuild's `siteOf` sets no `clearedMsg`).
  3. The Empty stance's undodgeable raw blow covers technique blows, not
     only the plain swing (old 4326).
  4. A Ready Spell form with nothing to ready holds the buff slot for the
     tick (old 4172); the rebuild fires the next buff active.
  5. The lines "Your <blade> lies in the dirt / stays buried in <the foe>
     — you fight on bare-handed." are written (old 4751-4758).
  6. A gene blow's magnet check reads the swing's damage type, not the
     gene's (old 4312).
  7. A gene blow's Constitution XP is granted where the old grants it, so a
     knockout by the retaliation does not skip it (old 4474).
- Old sources: `src/core/systems/combat.ts` at the lines above. Rebuild:
  `src/systems/combat/engine.ts`; the toll flag is set in
  `src/systems/spellcraft/cast.ts` and read at the collector's kill in
  `src/systems/world/index.ts`.
- Not ported, no content reaches them: the wind-up, the tongues,
  `clearsField` and self `grants` of a gene blow, on-crit riders, refuting,
  a buff gene ability, skill actives.
- The outcome digests may change. The row in section 6 names the gap
  behind each change.

### U6 Magic and martial panels

- Spellcraft panel parity (word grammar), the martial position-graph planner
  and loadouts, then divine and psionic where thinner. Rebuild Arcane 373
  lines vs old Spellcraft 1,922; Martial 319 vs 1,393.
- Old sources: `panels/SpellcraftPanel.svelte` 1922,
  `panels/MartialPlanner.svelte` 1393.
- Todos: `martial.test.ts:623` (loadouts).
- Left from U4, also in U6: the Martial panel keeps its own stance card,
  and the Combat panel now has the old style block (`CombatStyle.svelte`):
  keep one. Loadouts and the position planner were on the old Combat panel
  under the Active Skills list.
- Left from U5, also in U6: spare marks never mark an item a saved Loadout
  names and count it in the hand budget (`SpareInput.named`, the old
  `loadoutUids`); the panels pass no names until Loadouts exist. The Skills
  panel lists a technique under its home skill with its bench switch and
  the Honed fork choice (the Martial panel has them too).

### U7 Craft panels

- The alchemy bench, the cooking heat track and cook book, the Chromosome
  board, entry config and tag picker. Rebuild Alchemy 526 vs old Bench
  1,477; Chromosome 503 vs 1,104. The Anvil is already equal.
- Old sources: `panels/BenchPanel.svelte` 1477, `HeatTrack.svelte` 562,
  `lib/CookBook.svelte` 178, `panels/ChromosomePanel.svelte` 1104,
  `lib/EntryConfigModal.svelte` 369, `TagPicker.svelte` 175.
- Left from U0, also in U7: the cooking `tierColour` token bug.
- Left from U4, also in U7: the entry config window opened from a click on
  an Active Skills card's name. In the rebuild that click opens the card's
  details (the old hover), so the window needs its own control on the card
  (`ActiveSkills.svelte`).
- Left from U5b, also in U7: the Chromosome panel has no capability chips
  for the body's own grants (the old `describeGrant` over `bearerGrants`;
  Vashkāra's `arms:+4` and `telekinetic:6` show nowhere), and an arm card
  prints a routed grant other than `ignores_dodge`, `splits_target` and
  `inflicts_*` as its raw string. The ability card has the volley's old
  lines (U5b); a wind-up and a buff gene ability still read "waits for a
  later port" (their combat rules are not ported).

### U8 Tutorial focus

- Each tutorial step drives the screen to its target (old `tutorialFocus`,
  old PR #10). After the panel ports because it points at their final
  controls. The rebuild has the tutorial card only.
- Old sources: `TutorialCard.svelte` 311, `lib/tutorialFocus.ts` 105.
- Todos: `tutorial.test.ts:300-302`, `313`.
- Left from U2 and U3, also in U8: on floor 0 the old tutorial hid the
  attribute chips and the bonus (double speed) control. U4b gates the pause
  and step buttons beside it on the tutorial view's `step` (the old
  `{#if !screen}` over the same group); the bonus control is outside that
  gate until U8.

### U9 Themes

- Gothic, beside Iron Threshold (D4), through `src/ui/tokens.css`, with the
  contrast test from the Iron branch (4.5:1 for text on every surface). The
  default theme is picked here, and whether the rebuild's dark, light and
  parchment themes stay.
- Old sources: `lib/theme.ts` 89, `src/themes/gothic.css`,
  `src/themes/cues.css`.
- Left from U0, also in U9: Iron Threshold's moon discs draw dark on dark.
- Left from U4, also in U9: the battle stage and the raid track set the
  old base theme's art colours on themselves (`--stage-*`, `--art-*`); the
  old gothic theme aliased them to its own tokens.

### U10 Phone, tablet and Android

- Held by D3: confirm with the user before it starts.
- Viewport state (phone below 700 px, short landscape), bottom dock, back
  stack, coarse-pointer rules, art pack import and export for the APK. The
  rebuild has one 640 px rule per panel and a bottom nav bar.
- Old sources: `lib/viewport.svelte.ts` 113, `Dock.svelte` 248,
  `BottomBar.svelte` 209, `lib/androidBack.ts` 48, `ArtPackControl.svelte`
  99, `lib/artPack/*` about 490, `lib/nativeExport.ts` 39.
- Left from U4, also in U10: the Active Skills cards' finger path (the grip
  that picks a card up, "Put it before this", "Put it last"); the stage's
  250 px height under 700 px and 210 px in a window under 480 px tall (the
  stage's own 560 px container rules are ported).
- Left from U4b, also in U10: the phone's pause button in the Dock (old
  `Dock.svelte` 76) and the +1, +1s and Next rows of the old Menu window
  below 700 px (old `SystemMenu.svelte` 89); the header's time controls
  (the double speed control over `Transport.svelte`) stand unplaced in the
  phone header's grid. At 1,024 px the header's place box is 98 px wide in
  Iron Threshold and 77 px in the dark theme (main: none, the row wider
  than the window), so band 1 names end in an ellipsis there; below 926 px
  (Iron Threshold) or 948 px (dark) it has no width left and the row is
  wider than the window (main: below 1,146 px and 1,106 px; computed from
  the measured fixed boxes). The old header went to two rows under
  1,180 px.
- Left from U5, also in U10: the Skills panel's narrow rows (the old
  `@container tab (max-width: 560px)` rules: name and tier over two lines,
  the level over the bar, a technique's reps under its name); the 44 px
  chips and toolbar buttons of a coarse pointer in the collections; the
  pack, collection and pouch grids at phone width (fixed heights now).

### U11 Debug panel (dev builds only)

- The old debug panel's tools (state seeding, jumps). The rebuild has a dev
  log only.
- Old source: `panels/DebugPanel.svelte` 785.
- Left from U3, also in U11: the old `msToTime` has four copies
  (`src/ui/format.ts`, `atlas/stops.ts` `waitText`, `ticksToTime` in the
  facet and training systems); keep one. U5 adds a fifth: `ticksToTime` in
  `statuses/tipLines.ts` (`atlas/route.ts` reaches the world and combat,
  which import the statuses system).
- Left from U5, also in U11: the old Skills panel's dev-only technique
  overrides (set reps, set the form, clear the fork, reset); the commands
  `martial/clear-fork` and `martial/reset` exist.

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
| 2026-11-27 | U4 | `ui-u4` | Battle stage (`combat/BattleStage.svelte`, the pure half in `stage.ts`): the player and the formation in the old slot places, name, level, HP, mind and action bars, condition icons, a line for the foe's last action (the rebuild's panel line; the old stage had none), the old motion (lunge when a bar fires, a number when a blow lands, crit over 1.6 times the damage stat, heal, dodge note, spawn, a ghost when a monster dies, the cleared banner), the "No retreat" chip, the old idle line case for case; a click on a foe opens its card (the old `enemyTip`; conditions with the statuses view's facts). `StageWatch` is the old `observe` over two published frames: no view is rebuilt for the motion. Layout: a 290 px stage; each actor 132 px wide at a fixed height; bars fill by transform; the idle line in a fixed box. Backdrop (`SceneBackdrop.svelte`): the five old scenes by `sceneFor`, gradient ids from `$props.id()`. Raid track (`RaidTrack.svelte`): on the stage and, as in the old place banner, on the Location panel's place line. Portraits: `enemyArtUrl`, in a 132 x 92 box at their proportions (the old drew them 92 px tall at their own width, up to about 260 px); without the file the old glyph (goblin body with the job badge) in the same box. Panel remainder: the hunt row (the spot's one hunt, the rest rule; "until" is always there, greyed while the rule is off; Abandon); the style block (`CombatStyle.svelte`: the stance wheel, a stance's card from a mark beside its button, the ability's choice, the forced stance, the exert switch and its card, concealment, the Exhausted, Winded and momentum lines in lines always there, the position strip with cards, reflexes, the held working, the weapon left behind); the Active Skills list (`ActiveSkills.svelte`: rank and skip note, move up and down, mouse drag, the name's card, flow pills, drill, cast on yourself, cost and when-text, slots, buffs; a move writes the whole order, the old `moveSkillTo`); the Fight Feed (`FightFeed.svelte`: newest first, a damage card on a click, the running and settled affliction runs, Last fight, the notebook; lines keep their key across publishes, `alignKeys`, so an open card stays on its line); the summary window (`FightSummary.svelte`, the old `DefeatModal`). Not ported: the entry config window (U7), loadouts and the planner (U6), the finger path (U10), the pause and step buttons (section 5; the old build has a pause: the header's Pause, +1, +1s, Next and the keys Space, P, right arrow, N, and the feed had the same stepper). Leftovers of U0: the defeat dialog renders the old summary window, which prints the cause line only when the ledger has one; identical log lines: the old `appendLog` folds grouped tally lines only and the old test "leaves ungrouped lines alone" is in `tests/log.test.ts` unchanged, so no change; the 54 "Cannot leave this fight." lines are in John's floor 6 save (the test bot's refused travel). Views: combat `EnemyView` tier, rarity, modifier, mana, mindMax, `action.at` (shown by the reader with `actionShown`; the view reads neither the clock nor the statuses slice), notebook ledgers (a closed ledger is copied once, `ledgerCopy`), position, momentum, buffs, actives, cooldowns, triggers; world `standing`; styles `forced`; martial `TechniqueRow.state` and `move` (`moveText.ts`), position desc, grounded, impaled, readied; spellcraft book entry focus and stamina cost, counter, desc, lines, target. Tests: new `battleStage.test.ts`, `fightFeed.test.ts` (the old damage tooltip cases), `activeSkills.test.ts` (the old rotationview and reorder cases), `fightSummary.test.ts`. Browser: dev server on 5602 and the build on 5601 with and without the licensed folder; every new control clicked (the ability's choice, cast on yourself, concealment and a forced stance have no data in John's saves and were not clicked). Box sampling at 1440 x 900, 200 ms, every box compared with its own first appearance, the layout box (transforms out) apart from the drawn rect: a band 1 fight at the Vermin Hall with the raid at 2/6 to 4/6 (40 samples, 760 boxes), a floor 17 fight into a knockout and the recovery (26, 802), a floor 6 fight at 40 HP into a knockout, the recovery, the fallback walk and the next hunt (50, 786), the dev picker's fight into the defeat dialog and the recovery (40, 749), the Location panel at a raid spot (15, 646), and without the licensed folder a band 1 raid fight (30, 740) and a floor 6 fight (26, 785): no box moved or resized; the only changes were bar fills (scaled, excluded as in U0 to U3) and the transient numbers, ghosts and banner. View cost, `scripts/view-cost.ts` on U3's John saves of main, five alternating pairs, machine load 1 to 17%, microseconds per view (main; branch): floor 1 282, 251, 264, 291, 261; 225, 238, 216, 256, 240. Floor 6 1,482, 1,480, 1,358, 1,299, 1,279; 1,381, 1,250, 1,333, 1,288, 1,289. Floor 7 455, 508, 458, 481, 497; 472, 442, 436, 464, 437. Floor 16 772, 769, 761, 788, 761; 870, 760, 763, 807, 764. Floor 17 1,434, 1,300, 1,376, 1,379, 1,316; 1,455, 1,348, 1,286, 1,329, 1,347. Medians: floor 1 264; 238, floor 6 1,358; 1,289, floor 7 481; 442, floor 16 769; 764, floor 17 1,376; 1,347. Views built per view equal on floors 1, 7, 16, 17; floor 6 19.0; 18.8 (the combat view is no longer built on every tick there). Speed ratios, the `speed` project in two alternating pairs, machine load 4 to 22% (main; branch): floor 1 31.11, 31.17; 30.54, 31.21. Floor 6 58.74, 58.23; 60.21, 58.81. Town 10.86, 10.73; 10.79, 10.84. Floor 7 42.15, 39.44; 40.38, 39.47. |
| 2026-11-27 | U4b | `ui-u4b` | Pause and step, kernel decision 40. Kernel: `kernel.step(count)`, the old `Game.step` (`advance`): one tick of the systems each, no second tick; nothing while a play hold holds, the holder's `held` included, logged as a skip; answers the ticks run. Page: the pause is the page's (`src/ui/pace.ts` `Pace`, owned by `game.svelte.ts`; `game.paused`, `setPaused`, `togglePause`): a paused page runs no tick, drops the frame's time however long and asks no catch-up; a save while paused stamps the wall clock; the pause is not saved. Steps (`src/ui/step.ts`): `stepTicks`; `stepToLine` (Next) runs until the log says `log/feed-added` (new event: the live feed gained a line, a folded repeat is not one, the old `stepToEvent` test), at most 100 ticks. Header (`src/ui/Transport.svelte`, under the double speed control: one block of two 1.5 rem rows, 10 rem wide, the width of that control alone): Pause and Resume (one button, its stroke icon changes), +1, +1s, Next (stroke icon) in fixed widths, and "t" with the world clock's `totalTicks` in a slot of its own while paused (the old `tickno`); the double speed control's mark opens its rule, the pause rules and the keys on a click (`Transport.svelte` exports the `rules` snippet); the header's plain border takes the accent while paused (`Frame` reads `--frame-edge`); the buttons' row is laid out but empty while the tutorial view has a step (the old `{#if !screen}`). Keys (`src/ui/keys.ts` `transportKey`, in `App.svelte`): Space or P, right arrow, Shift and right arrow, N; nothing while an input, a select or an editable element has focus; Space and Enter stay with a focused button, link or control; a key another handler used, and any key with Ctrl, Alt or meta, is left alone. Status row: "Paused: <job>" in the accent; the rate chip takes no sample while paused and its card says "unpaused" again. Fight Feed: the old stepper on a row of its own (Pause and Resume, +1, +1s, Next line, "Paused · t<tick>", the game time of the last Next line; both slots laid out while empty). The old rules as ported: real time while paused is dropped (not caught up, not banked; the stored `savedAt` follows the wall clock, so a reload owes only the time the page was closed); the pause is not saved; a step spends no bonus time and runs no second tick, and an idle step banks one tick; a step does nothing while a play hold holds; Next with no fight runs 100 ticks (10 s) and the world moves on by them. Differences for the user: a step runs prestige's tick (a stronghold wave held while stepping ends the run on the next step; the old on Resume); Next while held answers 0 ticks (the old 100, shown "+10.0s"); the feed reads "Paused · t<tick>" for the old "frozen · t<tick>"; the header's Pause and Next are icons (the old "⏸️ Pause", "▶️ Resume", "⏭ Next"), with names for a screen reader and titles; the double speed control is one row (U3's "Bonus on" and "Bonus off" line is gone; the old button had none); the brand is hidden under 1,400 px (the old title under 1,370 px while the transport showed). Leftovers of U4: the stage's lunge on the frame that closes a fight reads `StageFrame.acted` (the player's `combat/bar-filled` between two publishes, through `onGameEvent`), so a fight a poison or a bleed wins shows no lunge; fight lines name a combatant through `the` and `The` of `log` ("The Toll Collector" for "the The Toll Collector"; 49 lines in combat, spellcraft, martial and the dare's button, and the two alchemy throw texts), every other line unchanged, outcome digests unchanged. Tests: new `pause.test.ts` (the old pause and stepping cases, the paused pump case, the kernel's step with toy systems, the keys); `battleStage.test.ts` (the closing frame), `log.test.ts` (the articles, a Toll Collector fight), `training.test.ts` (the steps while the dare holds). Browser, dev server on 5602, Iron Threshold, 1,440 x 900: every control and key during a floor 17 fight (Pause, +1, +1s, Next, the feed's Pause, +1, +1s, Next line, Space, P, right arrow, Shift and right arrow, N); paused 1 s, the tick, clock, run time and feed did not change; a walk on floor 7 paused (2 s unchanged; +1s ended the walk; N with no fight ran 100 ticks); a brewing run at the alembics paused and stepped; floor 0 (no buttons; P, the arrow and Space work); P on the focused theme select and Space on a focused +1 left the pause alone; paused 11.5 s, the stored `savedAt` moved 10 s with the autosave and the stored clock equalled the paused tick; a reload ran unpaused with no summary; a 5 s main-thread stall was dropped while paused and caught up while running. Box sampling (200 ms, every box against its own first appearance): the floor 17 fight with every control and key (46 samples, 821 boxes), the walk (30, 695), the brewing run (30, 607): no box moved or resized through Pause, Resume, the steps and Next; one header glyph moved, the dark slot's centred text at nightfall (U2's slot, 19:00 to 20:00; fixed below). View cost, `scripts/view-cost.ts` on U4's John saves of main, five alternating pairs, machine load 15 to 76% (main), 25 to 39% (branch), microseconds per view (main; branch): floor 1 459, 264, 281, 255, 255; 264, 258, 277, 256, 260. Floor 6 3,665, 1,575, 1,477, 1,428, 1,428; 1,638, 1,535, 1,523, 1,552, 1,563. Floor 7 666, 540, 503, 510, 501; 524, 533, 508, 498, 500. Floor 16 1,031, 921, 864, 850, 840; 927, 976, 854, 841, 861. Floor 17 1,747, 1,602, 1,527, 1,530, 1,578; 1,754, 1,654, 1,616, 1,507, 1,596. Medians: floor 1 264; 260, floor 6 1,477; 1,552, floor 7 510; 508, floor 16 864; 861, floor 17 1,578; 1,616. Views built per view equal on every floor. Ticks alone on floor 6 (1,500 after 100, four alternating pairs, load 9 to 58%): 68.5, 66.1, 65.8, 64.5; 65.2, 67.0, 69.8, 64.9 microseconds; events per tick 5.06; 5.18. Speed ratios, the `speed` project in two alternating pairs, machine load 17 to 44% (main), 21 to 30% (branch) (main; branch): floor 1 28.10, 31.36; 30.62, 33.64. Floor 6 55.56, 58.60; 60.22, 55.83. Town 9.31, 10.73; 10.50, 10.49. Floor 7 38.45, 41.64; 40.76, 39.55. Floor 1 read higher on the branch in both pairs, so it ran alone in fresh processes (`tests/speedRun.ts` on main's speed state), five alternating pairs, load 6 to 28%: 30.89, 30.88, 33.72, 31.97, 30.43; 29.13, 29.97, 30.87, 29.21, 30.92 (medians 30.89; 29.97). Floor 6 alone, four alternating pairs, load 5 to 37%: 59.81, 58.15, 58.10, 54.83; 56.32, 57.73, 75.81 (a load spike: 36% in the process, the yardstick after the run 297 ms), 56.32 (medians 58.13; 57.03); 11,622 kills in every run. Production build on 5601 (the preview reads `dist/` from disk on each request), with the licensed folder and without it (built from a worktree of the branch): the floor 6 fight at the Great Hall through a knockout, the fallback walk and the next Tunnels fight, every control and key: 46 samples, 795 boxes with the art and 801 without, no box moved or resized; the feed's Next line read "+10.0s" with no fight and "+3.7s" to the next fight's line. Each of the first three commits type-checks alone and passes its own tests. Header fixes, asked after the first report: the transport stood beside the double speed control and took 168 px of the header row (the place box at 1,440 px was 166 px in the dark theme, measured in the first round, and by the same 168 px 126.6 in Iron Threshold; main 334.2 and 294.6; it had no width below 1,274 and 1,314 px). Now the double speed control is one row and the pause and step buttons a row under it (above); the brand is hidden under 1,400 px; the dark slot's text starts at its left edge, so its glyph stays put when the label changes (it was centred, U2). The time block's class was `.time`, as the clock's time span: each took the other's rule (the clock's time span was a flex box, the double speed control's "Bonus off" line was in the mono face); the block's class is `.controls`. Place box, production build with the licensed folder, at a band 1 spot (`f2_stores`), main; branch: Iron Threshold 1,440 x 900 294.6; 294.6, 1,366 x 768 220.6; 440.1, 1,280 x 800 134.6; 354.1, 1,024 x 768 0 (the row 117 px wider than the window); 98.1. Dark theme: 334.2; 334.2, 260.2; 418.9, 174.2; 332.9, 0 (78 px wider); 76.9. Band 1 names shown in full, of 30, main; branch: Iron Threshold 30, 29, 17, 0; 30, 30, 30, 0. Dark 30, 30, 25, 0; 30, 30, 30, 0 (the widest, "The Quartermaster’s Cage", is 244.3 px in Iron Threshold and 235.7 in dark). The header is 70 px tall in Iron Threshold and 54 in dark, as on main. Box sampling, 200 ms, the same build: the floor 17 fight with every control and key at the four sizes (46 samples each; 813, 811, 810, 614 boxes): no box moved or resized (the first run found the empty tick slot 0 px tall and 24 px with the number; it has a fixed height now). Dusk and dawn, idle at The Mountain Path (`f17_path`, John’s floor 17 save with the hunt off; with the hunt on, the save’s Regent fight knocks John out about 9 s after load and he wakes in Hamlet Square, which has no dark): the label went "Gloom" to "Dark" at 20:00 while running (60 samples, 909 boxes) and on a +1s step while paused (50, 909), "Dark" to "Gloom" at 05:00 running (60, 915) and on a step (50, 915), from empty to "Gloom" at 19:00 (60, 905) and from "Gloom" to empty at 06:00 (60, 915); dusk running at 1,024 x 768 (60, 709) and dawn on a step at 1,280 x 800 (50, 912). The glyph kept its x (1,048.1 px at 1,440, 888.1 at 1,280, 632.1 at 1,024) and no box moved or resized; each run also paused, stepped, pressed Next and resumed. The end of the tutorial on a new save (20 samples of the header, 25 boxes): the buttons appear in their row, no header box moved. Screenshots at the four sizes in Iron Threshold and dark are in the session's scratchpad, not in git. |
| 2026-11-27 | U5 | `ui-u5` | Skills panel (`skills/SkillsPanel.svelte`, the old Skills tab): the attributes' training rows and the skill tree by category, the level and the XP bar in boxes of fixed width (bars by transform), talent and endowment bars, the glow of a row that took XP; a click opens the description and talent line, the effects at the level, the milestones (the next at 90% of its level or with Foresight), the ranks, "Trains at" with go links (Wayfinding), the techniques under their home skill (flow pills, move, trigger, reps and rung, the bench switch, the Honed fork choice) and the branches; Expand all and Collapse all; the fold is kept while the page lives. The skill tree left the Character panel. Stat tooltips (`src/ui/statTips.ts`, the old `statTipLines`, `attrTipLines` and efficiency lines; `TipLines.svelte`): each Combat Stats row's name opens its breakdown (base formula, one line per source, total, CAPPED; Damage's on-hit riders of the weapon and its runes; the two XP multipliers' notes; Attack Time's formula; Parry's riposte line). Equipment (`items/EquipmentPanel.svelte`, `ItemCell`, `ItemDetail`, `ItemTitle`, `SlotPicker`, `itemUi.ts`): the slot grid; a worn piece's window (rarity title, description, wield and fit, hand bonuses, modifiers, affix, on-hit rider, requirements, rune slots to fill and empty) with Unequip, Swap and Move to the other hand; an empty slot's picker with each piece's difference from the worn piece (gear compare); a slot a two-hander blocks opens a card that says so; double click takes off. The pack (`items/Pack.svelte` in the Inventory panel): sort, Group duplicates, selection with filter chips and Sell n, a stack's window with the comparison, Equip per hand, Sell, Sell all; double click equips. Spare marks (`items/spares.ts`, the old `gearCompare.ts`, over the views through `spareMarks.ts`): dashed and dimmed or hidden (stored per build mode, `ksgb:<mode>:inv`), "n/m spare", the spare line and its card, Sell spares, the spare notes in a stack's window, the picker's folded spare stacks. Collections (`src/ui/components/CollectionSection.svelte`): runes (catalogue, then carvings with their grade) and plain materials in the Inventory panel with their windows; the Provisions panel as the old provision collection with its window (`consumables/provisionText.ts`, the old `provisionTip`; Eat or Use, Sell, Sell all, Discard; double click uses) and the ingredients pouch (sweep up to a grade, each grade's Sell and Dump). Bestiary: portrait cards on the shelf (54 px box) and the entry's 104 px portrait; the emoji in the same boxes without the licensed folder. Leftovers of U2 and U3: the rail's pool cards have the old breakdowns (max, regen, efficiency by attribute with the floor, power), the attribute chips the old attrTipLines, the fused chip spans two cells and shows its whole name (U2 cut it to "DO… 240"; John's floor 17 save shows "Dominion 148") with its components' breakdowns. Leftover of U4: the rail's condition chips and the stage's foe card show the old statusTipLines (`statuses/tipLines.ts`: per second, modifiers, immunity, the resistance line, ceilings, damping, heal cap, spend debt, surplus ledger, stacks, the escalation warning, time left or how it ends); the foe card's head drops U4's seconds. Confirm dialogs are a second press (sale of gear that cannot roll better, a sale or dump above Common, a hand-picked dump, Discard, a pouch sweep above Common). Views (decision 38): stats `tags` and `breakdown` (the view kept per output of the `stats/` resolver, so a breakdown is built once per change of the stat modifiers); skills node `latent`; prestige `foresight`, `talents`, `endowments`; world `discovered`; martial row `pathId` and `sheathedItem` (one copy per slice object); items row `affix` with modifiers, row `lent` (read only while a festival attempt holds), `grants`; consumables row `cooling` (the tick read only for an item with a stored cooldown); statuses `ticksLeft`, `ledger`, `debtPool`, `removal`, `resistance`. Readers: `src/ui/viewReader.ts` (a condition reader over the views, held to `conditionReader` for every content condition), world `trainingSpotsFrom`, martial `homeSkillOf`, `statBreakdownOf`, `attrBreakdownOf`. Not ported: the floating slot of a telekinetic body (the rebuild's combat has no floating weapon), the Skills panel's dev technique overrides (U11), an active skill's summary (no registry skill has one). Todos: 7 now tests (`runecarving.test.ts` the on-hit lines; `items.test.ts` beats, findSpares, a forged item; `cookBookView.test.ts` sumMods and the stat tooltip in percents; `spellcraft.test.ts` the escalation line); new `skillsPanel.test.ts`, `statTips.test.ts`, `gearPanels.test.ts`, `spares.test.ts` (the old gearCompare spare cases), `provisionText.test.ts`, `statusTips.test.ts` (the old format.test.ts condition card cases). Outcome digests unchanged (no slice changed; `npm run verify` runs them). `npm run verify` on the final tree: svelte-check 0 errors and 0 warnings, 4,179 tests passed, 4 skipped, 74 todo, the build done. Browser: Edge headless at 1,440 x 900 on the dev server (5602) with John's floor 6 and floor 17 saves of main; `GEAR=1` adds spare-worthy gear, a max-rarity dagger, provisions, runes with the shutter open, Heavy Blow at the Honed rung and the Wayfinding boon; one run also wears a Steel Greatsword and knows Pocket Sand. Clicked: skill and attribute rows, Expand all, Collapse all, a technique card, the bench switch (In rotation, Benched, back), the fork choice (Split chosen), a Trains at go link (the walk started), each Combat Stats card, the pool, attribute (fused and plain) and condition cards, the stage's foe card with Dazzled on the foe (the old card's lines), a worn piece's window, Swap and a pick, Unequip, an empty slot's picker, Move to off hand, the off hand the greatsword blocks (its card), a double click to take off and one to equip, the pack window and Equip, a socket filled and Remove, the picker's Show and Hide, sort, Group duplicates (18 tiles, 13 grouped), selection with All, Clear, a kind chip, a rarity chip, Sell n (2 pieces, 357 gold), Sell all, the spare line's card, Spares dimmed and hidden, a spare stack's window, Sell spares (one press with no max-rarity item in the lot), a max-rarity Sell (the first press asks, the second sells), the provisions sweep, a provision window with Eat (while recovering the dish queues: the button reads "Queued: cancel" and a second press cancels), Sell, Sell all and Discard (two presses), a double click on a salve (used; the stack cools), a hand-picked Dump (two presses), the pouch with a grade's Sell, a grade's Dump (two presses), a sweep's Sell and Dump up to the lowest grade and a sweep above Common (the first press asks), a rune window with Sell and Discard (two presses), a material window's Sell all, the materials selection's Sell, Bestiary entries. The build without the licensed folder (a worktree of the branch, on 5603 with `--strictPort`): the Bestiary shows the emoji in the same boxes (cards 135 x 54, the entry 104 x 104), the Equipment and Inventory panels run; screenshots of both in the session's scratchpad, not in git. Box sampling, 200 ms, every box against its own first appearance, the layout box (transforms out), the open card and windows left out: the Skills panel open (Fighting, Strength Training and a technique open) through a fight on floor 6 (40 samples, 825 boxes), floor 17 (40, 933) and floor 6 on the build without the licensed folder (30, 821): no box moved or resized while the XP bars and levels changed; the Inventory panel through floor 6 fights (60, 566): none; the stat, pool, attribute and condition cards opened and closed (30, 803): none; the Skills panel's clicks (26, 800), the spare view, a spare window, Sell spares and the selection (30, 676) and the Bestiary entries (16, 822): none outside the clicked control's panel, none at all for the spares (the spare bar's row and the grid keep their size); equip, unequip, swap, move hand and the pack window (34, 556): the slot tiles' own badges as pieces changed hands; the collections (34, 550): five boxes, all in the Provisions panel: Select puts the select bar and the chips above the grid, as the old build did, and the grid and the rest of the panel move down 68 px; switching Skills, Equipment and Bestiary (24, 912): the panel's content and, across nav groups, the shell's section title and tab row. The pack keeps the old order, newest first: a dropped stack enters at the front and the tiles after it shift inside the grid (no stack dropped in the fight samples); nothing outside the grid moves. View cost, `scripts/view-cost.ts` on U4b's John saves of main, five alternating pairs, machine load 9 to 37%, microseconds per view (main; branch): floor 1 257, 252, 254, 253, 256; 240, 252, 264, 257, 258. Floor 6 1,433, 1,456, 1,499, 1,551, 1,595; 1,464, 1,499, 1,585, 1,685, 1,547. Floor 7 484, 537, 528, 526, 565; 503, 516, 526, 529, 516. Floor 16 904, 944, 937, 908, 897; 895, 946, 940, 952, 869. Floor 17 1,485, 1,693, 1,743, 1,734, 1,796; 1,494, 1,942, 1,748, 1,734, 1,596. Medians: floor 1 254; 257, floor 6 1,499; 1,547, floor 7 528; 516, floor 16 908; 940, floor 17 1,734; 1,734; each branch median inside main's five figures. Views built per view equal on every floor (13.0, 18.8, 12.9, 16.8, 18.4). Per system: the statuses view (built on every tick on floor 16) 20 and 21 against under 18 on main (the resistance reading of each condition); the changed world, martial and skills views as main. With `--check` (the stale view check after every view) on the branch: no stale view on any floor. Speed ratios, the `speed` project in two alternating pairs, machine load 0 to 33% (main; branch): floor 1 27.94, 29.94; 29.98, 30.25. Floor 6 55.69, 58.09; 54.97, 57.88. Town 10.01, 10.82; 10.07, 10.21. Floor 7 38.90, 38.49; 35.22, 39.29. The branch's first pair ran at 31 to 33% load against main's 9 to 15%; in the second pair floor 1 is 30.25 against 29.94. |
| 2026-11-27 | U5b | `ui-u5b` | Telekinetic weapons, a gap of the core port found by U5, restored as the old rule (old `combat.ts` 278 to 595 and the volley half of `beginUnaimed`, 2923 to 2980). A `telekinetic:N` grant makes the last N grips of the body grips of the mind (`items/wield.ts`). A weapon in one strikes on a clock of its own each tick after the buff-slot actives and before the player's bar (`tickFloatingWeapons`, on the stat block the tick started with): the rack's bar fills at the player's fill rate and one grip strikes per full bar, the grips in slot order in turn; a strike that kills ends the tick; with nothing floating the clock is dropped unbanked. The strike (`floatingSwing`): evade (skipped for `ignores_dodge` in the Attacks arm, then the magnet) and fumble as the hands, a miss may graze for the grip's share times the grip; a hit is the damage stat times `floatShare` (floating grips over grips holding something, the complement of `handSwingShare`) times `telekineticGrip` (1 + 0.5 x Wisdom / (Wisdom + 120), the formula Wisdom), a crit at the plain crit stat, variance, the weapon's own type (`playerDamageType(ctx, slot)`), its bonus damage and rune riders, one blow of oil, the bite of the target's conditions; no exertion, stamina, position, technique, riposte or parry; `combat:attacks`, `onCrit`, `combat:crits`, WIS 1 and combat and geneshaping XP. The feed has no line per strike: a floating run (`blades`) per rotation of the rack, "🌀 Your telekinetic weapons attack <the foe>:" with damage, crit and missed and the damage report (steps "Share of damage on telekinetic weapons", "Telekinetic grip (Wisdom)"); every blade run settles when the fight ends. The volley (Vashkāra's Every Blade at Once, `PickedActive.volley`, strikes at the expressed grade by `volleyHits`, 8 at grade S over 1 s): after the fast and the hand checks and before anything is aimed, the rack starts over on a new run and the strikes fold under "🗡️ Every Blade at Once — your telekinetic weapons hit <the foe>:", closed with the volley; with no weapon in a telekinetic grip the old line "no weapon is equipped in a telekinetic grip, so it does nothing (cooldown still spent)"; the cooldown is stamped either way. The fight's `floating` and `volley` fields are absent without a floating weapon (no slice version change). The wind-up (`incant`) still answers its skip reason. Kernel contract: combat reads `items` with `ctx.read`; the floating clock writes only the fight, which no modifier source reads (no `touch`). Tests: the old "Vashkāra of the Unheld Blades" cases are real tests (10) and three new (the volley with nothing aloft, a settled rotation's working, a partial grant); the old "grips the mind holds" cases are in `tests/wield.test.ts`; `tests/mutagens.test.ts` has two todos fewer. Outcome digests unchanged (John's three runs and the budget runs): no save of John's has a telekinetic grant, no species through floor 20 carries Vashkāra's gene, and the fight fields are absent without a floating weapon. UI: Equipment's floating weapon slot (the old `panels/EquipmentPanel.svelte`): the slot row's `floats`; an empty floating grip draws a dotted accent border and the floating mark (`slot_floating`; the emoji without the licensed folder); its picker has the old card line "🌀 Floating weapon slot — ... ×<grip> on what it lands." (the old hover card; here the click that opens the picker); a worn piece's window has the old "🌀 Not held — ..." line with the grip; the grip reads the stats view's formula Wisdom. The battle stage shows the strikes as the HP numbers on the foe and the fight feed shows the runs and the volley line, as the old build did (neither build draws the blades). The Chromosome panel's ability card has the old volley lines (it said "waits for a later port"). Leftovers of U5: an active skill's summary is not ported: the old line read a skill record's `active` spec, the rebuild's skill schema has no `active` field, no record of either build's registry has one, and the combat rule that fires a skill active is not in the rebuild (audit below); the Active chip for `kind: 'active'` was already there. The rail's stamina card names the Combat panel and the Character panel for the Exertion switch. The items view per decision 38: the rows carry no `facts` (the stash readout builds a kept item's facts with `itemFacts`), `runesOpen` left the view (the panels read the shutter off the counters view with `runesOpenIn`, the same `hasFlag` rule), the comparison's rune-slot line is added by the reader (`runeSlotLine`, `compareLines`); the view no longer reads the counters slice: on John's saves of main it was built in 27 of 300 views on floor 6 and 31 on floor 17, now 1 and 1 (10.2 to 0.4 and 26.6 to 0.7 microseconds per view). No later port of section 2 reads the pack's facts. Browser: Edge headless at 1,440 x 900, dev server on 5602, John's saves of main with Vashkāra worn (the bearer's grants and size from the real `bearerGrants` and `bodySize`), weapons in four grips, two grips empty. Clicked: the empty floating grips (the picker and its line), a worn floating piece (its window and line), the main grip's window, a pick into the fifth hand, Move to Sixth Hand, Unequip, a double click that took a floating piece off, a re-equip, the running blade run's damage card in the feed, the stamina card, the Chromosome card; with the rune shutter open (seeded) the picker's and the swap picker's "Rune slots: −2" lines, the Inventory panel's runes, a pack window and the stash readout's facts. A floor 17 fight: the background runs, the held bar ("No free hand for a weapon attack"), the volley announcement, the volley's run line, the stage's numbers. Box sampling, 200 ms, every box against its own first appearance: equip, move and take off in the floating grips (34 samples, 570 boxes) and the floor 17 fight through a volley (60, 851): no box moved or resized. The production build without the licensed folder (a worktree of the branch, on 5603 with `--strictPort`): the emoji mark, every Equipment control, the same sampling (30, 566 and a floor 17 fight 50, 828): no box moved. View cost, `scripts/view-cost.ts` on John's saves of main, five alternating pairs, machine load 5 to 65%, microseconds per view (main; branch): floor 1 272, 261, 266, 250, 263; 266, 283, 258, 225, 262. Floor 6 1,594, 1,626, 2,024, 1,404, 1,606; 1,669, 1,746, 1,552, 1,422, 1,371. Floor 7 530, 560, 584, 505, 526; 587, 633, 532, 513, 487. Floor 16 946, 1,014, 920, 870, 879; 957, 1,069, 878, 868, 807. Floor 17 1,747, 1,712, 1,682, 1,623, 1,577; 1,746, 1,853, 1,627, 1,499, 1,407. Medians: floor 1 263; 262, floor 6 1,606; 1,552, floor 7 530; 532, floor 16 920; 878, floor 17 1,682; 1,627; each branch median inside main's five figures. Views built per view equal but floor 17 (18.4; 18.3, the items view). With `--check` on the branch: no stale view on any floor, on John's saves and on the Vashkāra seeds. Speed ratios, the `speed` project in three alternating pairs, machine load 10 to 14% (main; branch): floor 1 30.86, 31.62, 31.70; 29.22, 31.31, 29.96. Floor 6 56.74, 58.29, 55.95; 56.45, 58.39, 58.25. Town 10.92, 10.73, 10.54; 10.48, 10.66, 10.66. Floor 7 39.87, 39.24, 39.08; 38.76, 38.73, 39.76. Floor 6 alone in fresh processes (`tests/speedRun.ts` on main's speed state), five alternating pairs, load 2 to 10%: 57.99, 57.14, 60.55, 59.70, 58.06; 59.42, 57.09, 58.68, 59.55, 59.64 (medians 58.06; 59.42, every branch run inside main's spread); 11,622 kills in every run. Live ticks on floor 6 in the view-cost runs, microseconds (main; branch): medians 176.7; 170.2. `npm run verify` on the final tree: svelte-check 0 errors and 0 warnings, 4,193 tests passed, 4 skipped, 72 todo, the budget, budget-world, speed and John projects passed (the outcome digests among them), the build done; no `VITEST_MAX_FORKS` needed (an earlier unit run at 56% machine load timed out two `practice.test.ts` cases, which pass alone). Audit of the old `combat.ts` (report only, not ported): rules content reaches now: the toll spell flag is not cleared at the close of a fight (old 5334); the cleared line of the Vermin Hall, "The vermin are driven out...", is not written (old 1874; `siteOf` sets no `clearedMsg`); the Empty stance's undodgeable raw blow covers technique blows in the old (old 4326), the plain swing only here; a Ready Spell form with nothing to ready stopped the buff slot for the tick in the old (4172), here the next buff active fires; the lines "Your <blade> lies in the dirt / stays buried in <the foe> — you fight on bare-handed." are not written (old 4751-4758); a gene blow's magnet check reads the swing's type in the old (4312), the gene's type here; a gene blow's CON 3 comes after the retaliation return here (old 4474, before the blow). Left behind, no content reaches them: the wind-up, the tongues, `clearsField` and self `grants` of a gene blow, on-crit riders, refuting, a buff gene ability, skill actives. |
