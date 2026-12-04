# UI step

The port of the old build's UI (the old repository's `src/ui`, about 43,500
lines) onto the rebuild's kernel and systems. Planned 2026-11-26 after step 4
(`docs/CONTENT.md` section 16). The decisions D1 to D7 in section 1 were
marked by the user on 2026-11-26 and are recorded there. Music (step 5) stays
on hold and is not part of this step. In this file "the user" is the owner of
the repository.

Status at handover (2026-12-04): every port in the log (section 6) is on
`main`. U10, the phone and tablet layout, is skipped for now (the user,
2026-12-02: desktop first). Section 7 holds the rules that keep a box still.

## 1. Decisions

| Id | Question | Mark | Effect |
|---|---|---|---|
| D1 | Iron Threshold layout as the base for every theme | Approve | Branch `ui-iron-r64` is rebased and becomes U0's base. Every later port builds inside it. The layout applies to all themes; Iron Threshold stays one theme. |
| D2 | Strict port for the UI | Approve | The old UI is the specification for what the player can see and do: every readout, control and dialog. Placement and look may change to fit the shell. Game rules do not change. |
| D3 | Phone: a basic check per port, the phone shell last | Hold | Phone is left out of the ports. No port makes a phone change or takes a 375 px screenshot until the user takes up U10 (skipped for now; the user, 2026-12-02: desktop first). U11 is desktop only. U10 is still on the list (marked Approve) and is confirmed with the user before it starts. |
| D4 | Port all 11 old themes | Reject | U9 ports gothic only, beside Iron Threshold. The other ten old themes are not ported. |
| D5 | Keep the Bestiary's unrecorded counter | Reject | The counter is removed in U0. No readout counts what the player has not met. |
| D6 | Cut the view cost in U0 | Approve | U0 measures `kernel.view()` and cuts it, in its own commit with a `docs/KERNEL.md` decision. |
| D7 | Old proposal B1 (return report) in U3 | Hold | U3 ports the old offline summary. B1 is a later change after parity. |

The rule in `CLAUDE.md` to check every panel at phone width is suspended by
D3 until the user takes up U10; U11 is desktop only. `docs/REBUILD.md`
section 3 ("Themes and the phone layout exist from the first panel") likewise
waits for U10.

## 2. Ports

This is how the UI step was run (it is done): each port was its own session
in a checkout of this repository, on its own branch. The order was fixed; U11
could move earlier if a port needed its state seeding for screenshots. U10 is
skipped for now (the user, 2026-12-02: desktop first; phone and tablet
later), so U11 follows U9i.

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
- Left from U6, also in U7: the position planner's ⚙ on a plan row and the
  row's double click opened that entry's config window (old
  `MartialPlanner.svelte` 719 and 753; the plan's head said "· ⚙
  configures"); the planner has neither, and its head says "— priority:
  top first". The divine shelf's filters are a row of chips per axis,
  where the old folded each axis into a `TagPicker` dropdown, as the
  Bestiary's (U5).
- Not in U7's list: the Rune Table (`runecarving/RunesPanel.svelte`, step
  3) was not compared with the carving bench of the old
  `panels/BenchPanel.svelte`. U7 ported the ordered bench (the Alembic), the
  dish benches and the cutting board, and the refining bench (the culture
  bench). The user placed the Rune Table in U7b.
- Found by U7b, also in U7's panels: Escape does not close the Alembic's,
  the Kitchen's or the Chromosome panel's open picker. The old put a
  bench's picker and the chromosome's socket picker on the overlay stack:
  Escape (and the Android back button) closed the picker before the window
  around it (old `lib/overlays.ts`, old `tests/pickOverlays.dom.test.ts`).
  The Rune Table, the Wuxin panel and the position planner close theirs on
  Escape. The user placed it in U7c.

### U7b Rune Table

- Added 2026-11-29 after U7. The Rune Table against the carving bench of
  the old `panels/BenchPanel.svelte`: its large form, the window the old
  Location panel opened at a Rune Table, with the window's title and the
  bench's text. The rune flow around the bench was the old Equipment tab's
  (a piece of gear's window for sockets; the rune collection and the rune
  window for sale and discard); U5 ported it into the item windows and the
  Inventory panel.
- Old sources: the carving branch of `panels/BenchPanel.svelte` 1477,
  `panels/LocationPanel.svelte` (the Workbenches button, the window),
  `lib/navigation.ts` (`visibleBenches`), `panels/EquipmentPanel.svelte`
  (sockets, the rune collection and window), old
  `tests/pickOverlays.dom.test.ts`. The hits in `App.svelte`,
  `SpellcraftPanel.svelte` and `CombatPanel.svelte` are glyph icons, not
  carving.
- The comparison. Each line: the old build, the rebuild before U7b, the
  mark. Every missing or different line is ported in U7b unless it says
  otherwise.
  1. The Rune Table stays out of the room while `flag:unlock_runecarving`
     is shut (`visibleBenches`). Before: the room and the map card leave it
     out (U1, U2); the navigation lists the Runes panel, which prints
     "Runecarving: shut. The flag unlock_runecarving opens it; nothing in
     play sets it yet." Different.
  2. The bench opens as a window at a Rune Table, from the room's
     Workbenches button (its icon and name, "Runecarving · Lv n"); the
     map's Go & open walks there first. Before: the Runes panel in the
     craft section and the map card's Open and Go & open (U2); away from a
     table the panel names the spots ("Stands at: …"). Present, another
     placement.
  3. The window's title "💎 Rune Table" and the bench's text. Before:
     "💎 Rune Table Runecarving n", no text. Missing (the text).
  4. "Showing effects in a" with ⚔️ weapon, 🛡️ armor and 💍 accessory,
     weapon first; it sets the context the cards read. Before: three
     buttons "weapon", "armor", "accessory". Different.
  5. The slab in the middle, labelled "Rune Slab", with the First Rune
     above it and the Second and Third below once open; inlay top left,
     color top right, two adornments bottom left, the carving tool bottom
     right, each station captioned with its slot's name, ordinal dropped,
     lower case. Before: a full-width row per open station ("Rune Slab *:
     empty"). Missing.
  6. A cell: "+" when empty, else the piece's icon, its grade's colour
     (the accent for a cut), its grade badge and the count held of that
     grade, red when the layout spends more. Before: the row's text
     ("⬜ Blank Runestone (C)"). Missing.
  7. A cell's click opens its picker, a second click closes it, the open
     cell is outlined. Before: the row's click and border. Present.
  8. A cell's card: a cut's text, "On a <grade> slab: <effect>" in the
     context and, cut more than once, "Cut n×: the copies add up, with a
     small bonus on top"; a slab's, an adornment's or a tool's "<grade> ·
     ×m strength", then "Scales everything cut into it", "Adds: <effect>"
     or "Tool: needed for the cut, never used up" and "A better tool lowers
     the chance the slab splits", then the material's text; an empty
     slot's "Optional · select to fill" or "Required · select to fill".
     Before: none. Missing.
  9. "🔒 Second Rune at Runecarving 10" for the next slot to open, nothing
     once every slot is open; a slot not open is not drawn. Before: "Next
     station: Second Rune at Runecarving 10." or "Every station is open."
     Different.
  10. The picker well, one height open or not: the slot's name, clear, ✕;
      an option per cut open at the level, or per held grade of a material
      the slot takes, best grade first; an option's card: the grade and "n
      held" (a cut: its text), then what it adds in the context, or "×m
      strength"; "Nothing you own belongs here."; idle, "Select a slot to
      fill it." Before: "Clear the station", "<icon> <name> · <grade> ×n"
      with a cut's or an adornment's effect, no ✕, no strength, no cut
      text, "Nothing held fits this station.", "Pick a station to fill
      it." Different.
  11. Escape closes an open picker before the window (the overlay stack;
      the Android back button too). Before: nothing. Missing (the back
      button: U10).
  12. The preview line: the rune's icon and name, "known work" for a named
      work (an accent frame), "💥 n%" (one decimal; the danger colour over
      35%); its card: the rune's text, a head and a line per context the
      rune works in, "💥 n% chance the slab splits", "Worth about n gold".
      Before: the name, three context lines ("inert" too), "Split chance:
      n%" rounded to a whole percent. Different.
  13. Otherwise the check's reason. Before: "Cannot carve: <reason>".
      Different.
  14. "💎 Carve", off while the layout cannot carve; a carve, a split too,
      takes the spent parts off the bench and keeps the cuts and the tool.
      Present.
  15. Clear: the bench and the picker. Before: none. Missing.
  16. No run, no ×n, All or Keep going, no Shadow Clone at the Rune Table.
      Present.
  17. The bench opens with the layout last left at it, the open slots only
      (`startingLayout`). Before: the recalled layout whole; a slot closed
      at the level (a prestige) makes `checkCraft` refuse ("Slot locked"),
      and no cell is drawn to empty it. Different.
  18. While carvings are held: "Carved and unsocketed — socket them from
      the Equipment tab" and a square per carving in its slab's colour; its
      card: "n cut(s) · <grade> slab" and a line per context it works in.
      Before: a "Loose runes" card (catalogue runes and carvings, a line in
      the context, Sell, Discard in one press). Different.
  19. Sale and discard of loose runes: the Equipment tab's 🔮 Runes
      collection and the rune window (Discard asks first). Before: the
      Inventory panel (U5; U7 checked it), and the Runes panel's "Loose
      runes" card. Present, and a second copy.
  20. Socketing: a piece of gear's window ("Rune slots", Remove, a select
      per empty slot). Before: the item windows of the Equipment and
      Inventory panels (U5), and the Runes panel's "Rune slots" card (every
      piece with rune slots, a select per empty slot). Present, and a
      second copy.
- Done in U7b: 1 (the navigation leaves the panel out while the shutter is
  shut, as Psionic and Wuxin); 3 to 6, 8 to 13, 15, 17 and 18 as the old
  (18 says "Equipment or Inventory panel" for the old "Equipment tab");
  19 and 20: the Runes panel's copies are gone, so each control stands
  once, where the old had it (U6 did the same with the stance card).
- Found by U7b, for the user to place:
  - The old Location panel's 🛠️ Workbenches list (a button per bench the
    room shows: icon, bench name, "<skill> · Lv n") is in no rebuild
    panel, for any bench. Benches open from the navigation and from the map
    card's Open and Go & open (U2).
  - The old shop (old `LocationPanel.svelte` 496 to 679): ware cards (the
    icon, name, held count, the facts slot, quality and, while runecarving
    is open, the rune slot range; the price, Buy) and the ware window (the
    text, slot, wield, quality, "rune slots n–m (rolled on purchase)",
    stats, hands, requirements, tags, the price line with the gold on hand
    and the count held). The rebuild's Shop panel (step 2) lists the name,
    the price, Buy 1 and Buy 5. No port lists the shop.
  - The user placed both, and the Escape gap under U7, in U7c.

### U7c Craft pickers, workbenches, shop

- Added 2026-11-29 after U7b. The three gaps U7b found: Escape on the
  Alembic's, the Kitchen's and the Chromosome board's pickers (under U7),
  the old Location panel's Workbenches list and the old shop's ware cards
  and ware window (U7b, for the user to place).
- Old sources: `lib/overlays.ts` (the overlay stack) and its members
  (`panels/BenchPanel.svelte` 435 to 444, `panels/ChromosomePanel.svelte`
  413 to 418, `LogDrawer.svelte`, `DareModal.svelte`, `EvolveModal.svelte`,
  `PrestigeModal.svelte`, `lib/Modal.svelte`, `lib/Tip.svelte`,
  `lib/TagPicker.svelte`); `panels/LocationPanel.svelte` 72 to 150 (the open
  bench and ware, `heldOf`, `wareFacts`), 496 to 679 (the counter, the
  Workbenches list, the ware window) and 681 to 723 (the bench windows);
  `lib/navigation.ts` (`visibleBenches`, `benchLabel`). Old tests:
  `pickOverlays.dom.test.ts`, `overlays.dom.test.ts`,
  `overlayLayers.test.ts`, `content.test.ts` ("spot activities and recipe
  lists resolve").
- The comparison. Each line: the old build, the rebuild before U7c, the
  mark. Every missing or different line is ported in U7c unless it says
  otherwise.
- Escape on the craft pickers:
  1. Escape closes an open bench picker (the Alembic's step picker, the
     Kitchen's slot picker, the culture bench's subject picker, the old
     refining bench) and the Chromosome board's socket picker (a socket or
     the centromere). Before: nothing; the Rune Table (U7b) closed its own.
     Missing.
  2. The order is the overlay stack's: the layer, then arrival. A card
     closes first (a click card here, U0; the old desktop card opened on
     hover and was not on the stack, a finger's was), then a window opened
     over the picker (the Cook's Book), then the log drawer, then the
     picker. Before: the Rune Table's card and window first; one Escape
     closed the log drawer and the picker under it together. Different
     (the drawer).
  3. A window that holds play (the keeper's dare, the evolution pick, the
     prestige review) takes the Escape and closes nothing under it. Before:
     the three read no Escape, and one under them closed the Rune Table's
     picker. Different.
  4. Two pickers open (the socket picker, then the culture bench's): the
     later closes first. In the old the refining bench was a window over
     the board, so its picker and then its window closed before the socket
     picker. Before: nothing. Missing (the window: line 5).
  5. A bench was a window in the old (a Modal from the Workbenches button):
     the second Escape closed it. A bench is a panel here: the second
     Escape has no window to close. Present, another placement (D2).
  6. The phone's back button closed the same stack. U10.
- The Workbenches list:
  1. "🛠️ Workbenches" in the room: a button per bench the room shows (old
     `visibleBenches`: the Rune Table, the culture bench, the Cutting Board
     and the Cold Counter stay out while their shutters are shut), each
     with the icon in one slot, the bench's name and "<discipline> · Lv n"
     (the skill's level, 0 while not held); the spellcrafting table "🔮
     Spellcrafting Table", "Arcane · Divine", " · Psionic" while the
     psionics shutter is open. Before: in no panel, for any bench.
     Missing.
  2. Drawn only while standing (the old drew the place, its people and its
     benches only then; the destination preview stood there while
     walking). Missing.
  3. A button opens its bench: the old opened the bench's window (the
     bench large; a cooking bench's with 📒 Cook's Book; the spellcrafting
     table's with the three schools). Here it opens the panel that works
     the bench (atlas `BENCH_PANELS`: the Kitchen for the cooking benches,
     the Arcane panel for the spellcrafting table), at that bench. Present,
     another placement (D2).
  4. The map card's Open, Go & open and On arrival (U2): the old opened the
     bench pressed. Before: the Kitchen opened at its first tab whichever
     cooking bench was pressed. Different (a U2 defect).
  5. Placement: the old Location panel under the place and its people; here
     the Location panel under the Activities card (the place's text).
     Present.
- The shop (the old lines 496 to 679):
  1. The head: "🪙 <shop>", "known customer" or "stranger prices — say
     hello", "· n gold on you"; the person's icon, name and "🤝 Say hello"
     stood in the person's row above it. Before: a Gold card for the panel,
     "<person's icon> <shop>", "<person>. Prices: known customer" or
     "stranger, half again the price until greeted", Talk. Different.
  2. A card per ware in a grid: the icon, the name, "have n" while held (an
     item: the copies in the pack; a graded material: the grade on sale
     only; a plain material: the count). Before: a row of the icon, the name
     and the price. Missing (the card, "have n").
  3. The facts under the name: an item's "slot", "quality —" (gear has no
     grade) and, while the runecarving shutter is open, "runes n–m"; a
     graded material's "quality <grade>". Before: none. Missing.
  4. The price with 🪙, Buy, and ×5 on a material that teaches no recipe.
     Before: "n g", Buy 1 and Buy 5 on every line. Different: ported, the
     labels and the rule. The first U7c commits kept ×5 on the items and
     the recipe cards for the user to confirm; resolved 2026-11-30 to the
     old rule by the user's decision: an item and a recipe card have Buy
     alone, on the card and in the window (`shops/wares.ts` `offersFive`).
     The buy command and the shop rules are unchanged.
  5. Buy and ×5 off while the gold on you is under the price, the card
     dimmed. Before: off, not dimmed. Different (the dimming; the reason
     as the buttons' title, per the port rule).
  6. A click on a card opens the ware window. Before: none. Missing.
  7. The window: "<icon> <name>", "<shop> · <person>"; an item's text,
     "slot", "wield" (a weapon or an off-hand piece), "quality —", "rune
     slots n–m (rolled on purchase)" while runecarving is open; "Stats":
     each modifier, "on hit: +n <type>", "🤜 Main hand — …", "🤛 Off hand
     — …", or "No modifiers."; "Requires" with ✔ or 🔒 and the conditions;
     "Tags". A material's text, "quality <grade> (sold at this grade
     only)", "On use" (each restore, grant, "cures: …", "cooldown …"),
     "Tags" (the craft tags). Before: none. Missing.
  8. The window's price line: "<price> 🪙 · n on you · have n", Buy, ×5 (as
     the card's). It reads the live shelf: a purchase updates the count and
     the gold, and the window stays. Before: none. Missing.
  9. Selling: the Inventory panel (U5), as the old Equipment tab. Present.
- Done in U7c: every missing and different line above, except Escape 6
  (U10). Shop 4's ×5 rule came in a follow-up commit, after the user's
  decision. Escape 2 and 3 also move the Rune Table (U7b) and the log
  drawer (U0) onto the stack.
- Found by U7c, filed under U10: the Wuxin panel's pick and drag and the
  position planner's open roster (U6) read Escape with their own window
  listener, off the stack; a window (a Modal) under a window that holds
  play still closes on Escape; the log drawer closes on a press outside it
  while a window is up.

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
- Old PR #10 ("Floor 0 tutorial drives the screen") as it stands on old
  main: `lib/tutorialFocus.ts` (the pointer, the screens, the sidebar, the
  gold), `App.svelte` 126 to 178 and 276 to 441 (what waits, the pointer's
  following), `MapCard.svelte` 51 to 57 and 469 to 492 (the beacon, the
  fold, the region tabs), `MapPlan.svelte` (the beacon's drawing, ported in
  U1), `StationsRow.svelte` 19 to 41, `JobStrip.svelte` `showRate`,
  `panels/Sidebar.svelte` `combatStats`, `panels/LocationPanel.svelte` 180
  to 184 (the activity's glow), `panels/CombatPanel.svelte` 418 and 649 (the
  stage), `app.css` `.tutorial-glow`, `panels/QuestsPanel.svelte` 105 (the
  Guide); old docs/TUTORIAL.md section 5; old `tests/tutorialfocus.test.ts`.
- Rebuild: `systems/tutorial/focus.ts` (the old `tutorialFocus`, pure: the
  step and three facts from the views), `src/ui/tutorialScreen.ts` (reads
  them; the world and combat views only while a step shows),
  `src/ui/reveal.ts` (the scroll), the shell and the panels below.
- The steps. Each line: the step, the old target, the rebuild control, how
  the screen reaches it. A new target opens the panel it is drawn on and
  scrolls the boxes that scroll around it (only those: the page and the
  shell's grid never move) until the target is in their middle; a target
  that has not changed opens nothing, so a player who opens another panel
  is not taken back until the next step (the old rule). It never sends a
  command.
  1. `arm`: `choice`, the rack on the card. The card's rack block
     (`tutorial-choice`), outline and ring. The card stands above the
     panel's box: no panel opens.
  2. `stance`: `choice`, the stances. The card's stance block. As 1.
  3. `cellblock`: `spot:f0_cellblock`, the map pin, the beacon (the ring
     that widens, the ▼ that bobs). The pin in the Location panel's map
     (`MapPlan` `g.node.pointed`, the U1 drawing). The Location panel
     opens; the pin is brought to the middle of the panel's box.
  4. `fight`: `activity:hunt`, the button in the strip above the map, the
     glow; `stage` once the hunt is chosen, between fights too, on the
     Combat tab, no glow; `spot:f0_cellblock` while standing elsewhere. The
     button "⚔️ Fight the Cell Slime" in the Location panel's Activities
     card (under the map here; `activity-hunt`), outline and ring; the
     Combat panel's battle stage (`stage-box`); the pin. The Location panel
     opens and the button is brought into view; once the hunt runs the
     Combat panel opens at the stage.
  5. `field`: `spot:f0_field`. The pin. As 3.
  6. `spell`: `choice`, the spells. The card's spell block. As 1.
  7. `cast`: `activity:hunt`, then `stage`. The button "⚔️ Fight in the
     Field", then the stage. As 4.
  8. `gate`: `spot:f0_gate`. The pin. As 3.
  9. `leave`: `exit:ascent_foot`, the label "→ Threshold" beside the Gate,
     accent, bold, pulsing, ▼ above; one press walks. The map's exit label
     beside the Gate pin (`MapPlan` `text.exit.beacon-text`). As 3.
- The comparison. Each line: the old build, the rebuild before U8, the
  mark. Every missing or different line is ported in U8 unless it says
  otherwise.
- The pointer:
  1. Each step points at its control (the table above). Before: the card
     only. Missing.
  2. The look: a steady accent outline and a ring that widens off it on an
     HTML control (`.tutorial-glow`); on the map the full pin with an
     accent ring that widens and a bobbing ▼, an exit label in the accent,
     bold, pulsing, with ▼. Before: the map drew the beacon (U1) for a
     target it was never given (`target: null`); no glow. Missing (the
     target, the glow); the drawing present.
  3. Following the target: on a new target the tab it is drawn on opens
     and `.tutorial-target` scrolls to the middle of the view
     (`scrollIntoView`); on a change only. Before: none. Missing.
  4. A fight step while standing elsewhere points at the step's place.
     Missing.
  5. The beacon stays on the pin through the first press, so the second
     press lands on it and walks. Missing (the beacon); the two presses
     present (U1).
- What floor 0 waits to draw (old docs/TUTORIAL.md section 5):
  1. The screens: Location; Combat from the fight; Equipment from the
     field; every other at the Foot. Before: every panel listed on floor 0.
     Different. Ported: the navigation lists the Location panel; the
     Combat panel from the fight; the Equipment, Inventory and Provisions
     panels from the field (the old Equipment tab held the gear, the pack,
     the materials and the provisions; the field's text says items and
     materials go there); every other panel at the Foot, the Shop and
     Martial panels too (parts of the old Location screen: the counter and
     the teachers' lessons; floor 0 has neither).
  2. The screen list is drawn with the second screen. Before: always.
     Different. Ported: the section tabs and the panel chips are drawn with
     the second panel; until then the row is laid out and not drawn; a
     section's tab keeps its place, laid out and not drawn, until the
     tutorial lists it.
  3. The sidebar (the bars, the level, the attributes, the screen list)
     from the fight. Before: the left rail (Vitals: the pools, the level,
     the attribute chips; Worn; Combat Stats) on every step. Different.
     Ported: Vitals and Worn from the fight; the column is laid out from
     the start.
  4. Combat Stats at the Foot. Before: shown. Different. Ported.
  5. The gold from the field. Before: shown. Different. Ported: the purse
     keeps its place, not drawn.
  6. The time group (pause, the steps, the bonus time) at the Foot, the
     keys working. Before: the pause and step buttons waited (U4b); the
     double speed control showed. Different. Ported: the control joins the
     same gate.
  7. The weather and the moons at the Foot; the time sense was not gated
     (no new life holds it). Before: the weather chip and the clock button
     (the time, the moons, the season, the orrery) shown. Different.
     Ported: the weather chip is not drawn; the clock button keeps its
     place, not drawn; the Location panel's Sky readout (the chip's card,
     mounted there by decision 29 before U2 gave the header its chip) is not
     drawn either. The dark slot is drawn, as the old desktop header drew
     it.
  8. Gold and kills per minute at the Foot; the old meter sampled all the
     same (`showRate={false}`). Before: shown. Different. Ported: the rate
     chip keeps its place and samples, not drawn; at the Foot it reads
     floor 0.
  9. The log's column on floor 0 and no Fold. Before: Fold shown, a folded
     log stayed folded. Different. Ported from 1,280 px; under 1,280 px
     this shell has no log column (the folded row stays).
  10. The Menu (Save, Export, Import, Reset, the art pack, the theme, the
      keys) at the Foot. Before: no Menu; the theme select in the footer.
      Different. Ported: the theme select keeps its place, not drawn. The
      rest had no home in the rebuild (found, below); U8b ports the Menu
      and its button waits the same way.
  11. The map: open, the Holding Level only, no region tabs, no fold, no
      tower section. Before: the fold and one region tab. Different.
      Ported: the title line in the fold's place, not a button.
  12. The Stations row at the Foot. Before: shown ("No stations. …").
      Different. Ported: the row keeps its place and draws nothing (the old
      row was not drawn and the map moved down at the Foot).
  13. The dev button and the autosave on floor 0. Present.
  14. The ticker's pool cell (the Iron ticker's HP and stamina, or the
      fight): no old desktop counterpart; the old phone dock's bars came
      with the sidebar. Added: from the fight, its cell laid out before.
  15. The title stayed on floor 0 at any width (it yielded only while the
      time group showed). The brand is hidden under 1,400 px on every
      floor (U4b). Different, kept: the header is the same before and after
      the Foot, so nothing in it moves when the tutorial ends.
- The card (old `TutorialCard.svelte`):
  1. The head: the step number in a solid badge "n/9", the title in the
     accent; "Floor 0, step n of 9" for a screen reader. Before: the title,
     "Step n of 9" on the right; "Floor 0". Different.
  2. The text at the body size. Before: the small size. Different.
  3. The frame: a 2 px accent border, a tinted ground, a shadow; above the
     tab body, which alone scrolled (sticky in the narrow layout). Before:
     a 1 px accent border on the surface, inside the panel's scrolling body
     (it scrolled away with the panel), 15 rem. Different. Ported: the
     shell draws the banner above the panel's box; one height, 19.5 rem, so
     the panel never moves when the step changes (the weapon step, the rack
     on two rows from 1,280 to 1,440 px in Iron Threshold, needs 307 px).
     The narrow layout: U10.
  4. The rack: the sword, the spear, the dagger, the hammer, unarmed, the
     sword picked; a press picks, Take takes; a button's card (one or two
     hands and the modifiers; unarmed "No weapon. Both hands free; damage
     is a flat base plus Strength."); the picked weapon's facts; "Take the
     🛡️ Wooden Shield too (+4 Armor, +8 Max HP)", off with "— needs a free
     hand" beside a two-handed pick; "Take <weapon>[ and the shield]".
     Before: the content order (the spear first), a press takes at once,
     "Nothing" for unarmed, "Shield with a one-handed pick". Different.
  5. The stances: Neutral, Frenzy and Brace, those open (all three on a new
     save), each with the stance's art icon (`Icon`; its emoji without the
     art), the stance held pressed; a button's card (the stance's text, its
     modifiers, "Exertion:" and its lines); each stance's modifiers listed
     under the buttons ("no modifiers" for Neutral). Before: the three with
     no open check, their emoji, the view's own lines under each ("damage:
     +10%"), no card, none pressed. Different.
  6. The spells: "<icon> <name> — n mana"; a button's card (the word's
     text, "Costs n mana, cooldown t", "Damage type: <type>"). Before: the
     icon and name with the spell's short lines under each. Different.
  7. The offer on the first step: "Played before?", Skip floor 0 in two
     presses ("Skip floor 0: you start at the Foot of the Ascent with a
     rusty sword in your pack.", Skip floor 0, Cancel), Import a save, the
     art pack control. Before: "Skip tutorial", one press. Different.
     Ported: the two presses and the words. Import a save: missing, no
     save import in the rebuild (found, below); ported in U8b. The art
     pack: U10.
  8. The pointer on the card's choice. Missing.
  9. No card once no step shows (`{#if step}`). Before: "Floor 0. Walk
     through the gate to the Foot." while the tutorial is on with no step
     (not reached in play). Different.
  10. A refused choice: the old card said nothing (the old methods returned
      quietly). Here "Not done: <reason>" under the card, the port rule.
- The Guide: the Quests tab's "📘 Guide — the floor 0 tutorial, step by
  step", folded, the nine steps' titles and texts; the tutorial's last line
  names it. Before: none. Missing.
- Done in U8: every missing and different line above, except the Menu's
  file actions (waits 10) and Import a save (card 7), which had no home in
  the rebuild (both U8b), and the art pack control (card 7) and the narrow
  layout's card (card 3), which are U10. Tests: `tests/tutorial.test.ts`
  (the four focus todos are tests; the two save migration todos stay: there
  is no importer of the old save), `tests/tutorialScreen.test.ts` (with the
  old `nav.test.ts` case of floor 0's list and the two old
  `mapcard.test.ts` cases of the exit's beacon, which had no todo).
- For the user to confirm:
  - The hunt button has two homes, the Location panel's Activities card and
    the Combat panel's hunt row; the old Combat panel had the same button.
    The pointer is on the Location panel's, as the old.
  - The old Equipment screen arrives as three panels (Equipment, Inventory,
    Provisions) at the field step.
  - The old Location screen's Shop counter and teachers are the Shop and
    Martial panels here; floor 0 lists neither until the Foot.
  - The ticker's pool cell (no old counterpart) arrives with the rail.
  - The clock button (the time, the moons, the orrery) waits for the Foot.
  - Import a save on the offer has no home: the rebuild has no save import.
    Resolved: the user placed it in U8b, which ports it.
- Earlier-port defects fixed in U8: the `leave` text named an Exits card
  of the Location panel that U1 removed (a spine commit had written it);
  the old words are back ("Select → Threshold beside the Gate"). The
  Activities row reserved `--tap` (32 px in Iron Threshold, U0) under a
  38 px button, so a walk's start moved the panel under it by 6 px; the
  row reserves a button's height. The place row grew from 24 to 26.8 px
  when the raid track came (U4), so an arrival at a spot with a fight
  budget from one without (the cellblock, the gate) moved the panel under
  it by 3 px; the row reserves the track's height.
- Found by U8, for the user to place: the old Menu's Save, Export, Import
  and Reset (`SystemMenu.svelte`) are in no port; the rebuild saves on its
  own and shows the time of the last save in the footer. The Location
  panel's Sky readout (`weather/SkyPanel.svelte`, decision 29) repeats the
  header weather chip's card since U2; the old showed the forecast in that
  card only. The user placed both in U8b (below), run after U8 and before
  U9.

### U8b System menu

- Added 2026-11-30 after U8, which found the old Menu's file actions in no
  port. Three parts: the Menu's Save, Export, Import and Reset; the floor 0
  offer's Import a save (U8, card 7); the Sky readout, which since U2
  repeated the header weather chip's card.
- Old sources: `SystemMenu.svelte` 171; `state.svelte.ts` `save`,
  `exportSave`, `importSave`, `hardReset`; `core/save/save.ts`
  (`serialize`, `deserialize`, `storagePersists`, `clearStorage`);
  `TutorialCard.svelte` 178 to 195 (the offer); the header's weather chip
  in `App.svelte` 353 to 374; `SkyStrip.svelte` (the phone dock's sky
  line); old tests `exportSave.dom.test.ts`, `storageRefused.dom.test.ts`,
  `storagePersists.dom.test.ts`, `menuPortal.dom.test.ts`.
- Rebuild: `src/ui/saveFile.ts` (the file actions over a kernel and a
  store, plain TypeScript), `src/ui/game.svelte.ts` (`save`, `exportSave`,
  `importSave`, `importSaveFile`, `resetGame` on the page's kernel),
  `src/ui/menuState.svelte.ts` (the window's presses),
  `src/ui/SystemMenu.svelte` (the button and the window),
  `src/ui/saveWords.ts` (what the shell says where the browser refuses
  site data: the notice, the footer's line, the word for a save),
  `src/ui/WeatherCard.svelte` (the chip's card). No change in
  `src/kernel/`: Import is `kernel.load` (the envelope check and every
  slice's migrations), Reset is `kernel.reset`, and a store that could not
  load its save is unlocked only through `setAsideBroken`.
- Where the Menu sits: the footer's right end, after the theme select. The
  old button was at the header's right end; the header has no room (U4b:
  the place box is 98 px wide at 1,024 px). On floor 0 the button keeps its
  place and is not drawn, as the theme select.
- The comparison. Each line: the old build, the rebuild before U8b, the
  mark. Every missing or different line is ported unless it says
  otherwise.
- The Menu:
  1. The button "Menu" (its title "Save, export, import, reset, art pack,
     theme and keys"), hidden on floor 0 (`{#if !screen}`). Before: none.
     Missing. Ported in the footer, its title "Save, export, import and
     reset" (what this window holds); on floor 0 laid out, not drawn.
  2. The window: titled "Menu", a fact line and a button per row, closed by
     its close control, Escape or a press on the backdrop. Before: none.
     Missing. Ported on U0's `Modal`.
  3. Save: "Save: writes the game to this browser. Autosave runs every
     30 s."; after a press "Saved at <time>." under it, kept while the
     window is shut. Where the browser refuses site data: "Save: this
     browser refuses site data, so a save lasts until the page closes and
     does not persist. Export writes a file." and "Kept in memory at
     <time>.". Before: the autosave (every 10 s) and the footer's "Saved
     <time>"; no Save control; storage refused fell back to memory without
     a word. Missing. Ported, the row naming this build's period: "every
     10 s" (`AUTOSAVE_MS`). A refused save says "Not saved: <reason>."
     (the old save could not be refused). Where the browser refuses site
     data the footer says "Kept in memory <time>" (the storage line,
     below).
  4. Export: "Export: downloads the save as a JSON file."; the file
     `frontier-idle-save-<UTC date>.json`; nothing said in a browser.
     Before: none. Missing. Ported: `ksgproto28-b-save-<UTC date>.json`,
     the envelope as the store writes it (a file and the stored save are
     one text). The Android share sheet (`nativeExport.ts`): U10.
  5. Import: "Import: replaces the current game with a save file."; a JSON
     file picker; the window closed at once and the log said "💾 Save
     imported." or "❌ Could not read that save file.". Before: none.
     Missing. Ported through the kernel's load and migration path; the file
     is first loaded into a kernel of its own, its view built, one tick run
     and the view built again, so a slice the systems cannot read is
     refused before it reaches the running game (the kernel checks the
     envelope and the versions, not what a slice holds). A refused file
     changes nothing: not the game, not the stored save. The outcome is the
     window's status line, the old words with the reason ("❌ Could not
     read that save file: <reason>."; "💾 Save imported." with the load's
     notes, a slice the file lacks starting new); the window stays open.
     The log is game state here: a line in it would change the game a
     refusal must leave alone, and the imported game the round trip must
     give back.
  6. Reset: "Reset: deletes the save and starts a new game. Asks first.",
     the button in the danger colour; the browser's confirm "Wipe ALL
     progress and start over?" (OK, Cancel); on OK the window closed and a
     new game started on floor 0. Before: none. Missing. Ported with the
     question as a second press, as every old confirm in this rebuild
     (U5): the first press shows "Wipe ALL progress and start over? Press
     Reset again." and Cancel in the status line; the second resets and
     closes the window; Cancel, any other press or a shut window drops the
     question.
  7. What the old import and reset did around the load: the benches forgot
     their remembered layouts (`forgetLayouts`), the offline summary and
     the defeat window of the game that is gone closed, the loaded state's
     pause was off. Ported: `forgetLayouts`, the offline summary closed,
     the world resumed, the frame clock counted from the new state. The
     defeat window is a modal over the page, so the Menu cannot be pressed
     under it. The old `markVisibleNavSeen` (the navigation's "new" marks):
     the rebuild has no such marks.
  8. The old reset removed the save and every recovery and backup copy
     (`clearStorage`; its boot healed a broken save from a recovery copy).
     Here the new game is written over the stored save at once, and a
     backup of a save that would not load (`<key>.broken.<time>`) stays:
     nothing reads it on its own. Different, kept. A Reset or an Import over
     a stored save that would not load keeps its text under that backup key
     first (the button the shell already had for it) and then saves; the
     notice says the key. A refused import keeps the lock.
  9. The art pack rows (`ArtPackControl.svelte`). Not ported: U10.
  10. The theme row: "Theme: the colours and fonts of the game. Kept in
      this browser, not in the save." and the select. Before: the select in
      the footer (U0), waiting on floor 0 (U8). Different, kept: the select
      stays in the footer beside the Menu button, without the line. U9 owns
      the theme list.
  11. The key list ("Keys", four lines). Before: the double speed control's
      card (U4b). Different, kept.
  12. Below 700 px the window held +1, +1s and Next. U10 (filed by U4b).
- The floor 0 offer: "Played before?", Skip floor 0, Import a save (U8,
  card 7: missing). Ported: Import a save beside Skip floor 0 on the first
  step, the same Import as the Menu's (`importSaveFile`); its outcome is a
  line under the offer, gone with the offer. A file that lands past the
  first step takes the card away. The first step fills the card's one
  height (U8), so the line is scrolled into view inside the card
  (`reveal`; the browser run found it under the card's visible box).
- The card is an overlay, mounted all along, where the old App mounted it
  only while the tutorial ran (`{#if tutorialActive(gs)}`). Its own state
  (the rack's pick, the skip's question, the lines under it) outlived the
  tutorial: in the browser run a Reset after a skip opened the new game's
  card at the skip's question, with the last game's import line. The state
  clears when the card hides, so a Reset or an import brings floor 0 back
  with the offer as new.
- The sky:
  1. The header weather chip's card: the sky and its feel ("<icon> <kind>
     · feels <band>"), from Weathersense 5 "🌦 Prognosis — <region>", one
     row per forecast row with " (?)" on a rough one. Before: the same, the
     heading "🌦 Prognosis: <region>". Different. Ported: the old heading.
     The card is `WeatherCard.svelte`, so a test renders it.
  2. The Location panel's Sky readout. The old desktop had none: its
     forecast was in the chip's card only, and the old Location panel drew
     no sky. Before: the readout (made in step 4 port W, before U2 gave the
     header its chip) repeated the chip's card at every width. Ported: not
     drawn wider than 640 px. At phone width the header has no weather chip
     (`Header.svelte`), so the readout stays there until U10 ports the old
     phone's sky line (`SkyStrip.svelte`, D3: no phone change before U10).
- Gates kept: the Menu waits for the end of floor 0 (old `{#if
  !screen}`), its button laid out and not drawn, and a reset or an import
  that lands on floor 0 shuts the window; Import a save shows on the first
  step only, beside Skip floor 0, and not while the skip asks (old
  `offer`, `{:else}`). The rebuild's own: Save, Export, Import and Reset are
  refused with the reason while a catch-up runs ("catch-up is running") and
  before the boot ("the game has not started").
- Earlier-port defects fixed in U8b, each with a test:
  - `save()` returned without a word while a catch-up ran and before the
    boot (the rule: no silent returns). It answers the reason now; the
    Menu says "Not saved: <reason>." (`tests/saveFile.test.ts`, the page
    before its boot).
  - The anvil's working layout belongs to one run of one save. The smithing
    view's `runKey` was the prestige count alone, where the old key was
    `createdAt` and the count and the store's own comment said "the sky's
    seed and the prestige count": with a Reset or an Import, a new game at
    the same count kept the layout of the game that was gone (the old "Short
    of Bronze Ingot" case). The key is the sky's seed and the count now
    (the seed is this build's `createdAt`, drawn on the first open-sky
    minute; no anvil stands where a game can be before it). The two old
    todos of `tests/anvilview.test.ts` (a hard reset, an import) are tests
    and run the Menu's Reset and Import.
- Storage the browser refuses (old `state.svelte.ts` 64 to 73, old tests
  `storageRefused.dom.test.ts` and `storagePersists.dom.test.ts`). Filed
  by the first U8b run; the user placed it in the U8b follow-up. The old
  boot logged one danger line where touching `localStorage` threw
  (`storagePersists` false): "⚠️ Storage: this browser refuses site data.
  Saves are kept in memory until the page closes. Export (Menu) writes the
  save to a file."; the Menu's Save row said it too (item 3). Before: the
  Save row only, and the footer said "Saved <time>" for a save that went
  to memory. Ported (`src/ui/saveWords.ts`): the line is a danger notice at
  the top of the main box, above the panel, where the shell's other save
  notices sit, on floor 0 too. The log is game state here: a line in it
  would be saved and exported. The condition is the old one: `env.ts`
  falls back to memory where reading `localStorage` throws, and `persists`
  is false. The footer says "Kept in memory <time>" there (the old Menu's
  word for such a save) in a wider box of fixed width (26ch: the line is
  longer than "Saved <time>"). Different, for the user to confirm: the old
  line scrolled away with the log; the notice stays while the page lives.
- The trial and the systems' module state (U8b follow-up). The Import's
  trial is the first place two kernels run in one page, and the systems
  keep module state: the module-level `let` variables and maps under
  `src/systems/` (identity-keyed caches, practice's open scope, the Facet
  core's attached documents). A trial that throws mid-tick leaves that
  state where its kernel set it. Each refusal of `tests/saveFile.test.ts`
  runs beside a control game, the same game built and run on before the
  import: the state hash and the published view at the import, after 1
  tick and after 200 must be the control's. From `played(5, 400)` for the
  thirteen refusals; from John's floor 6 (a fight), floor 15 (the festival
  run under way), floor 17 (a hunt, a fight) and floor 17 holding Solar
  Charge (where the Facet core is installed; skipped without it), with
  trial files that are refused before a kernel runs (a newer
  slice), that throw in festival's tick after every system before it
  ticked (a floor 17 save whose festival run is empty, with Zenkai held or
  not), and that throw in combat's tick after the practice scope opened (a
  practice fight with no combat style). No leak found. A probe ran the 110
  ordered pairs of the bank's 11 Facet abilities the same way: none
  differed. The comparison was shown to fail: with practice's `openFor`
  made key-less for one run (`openFor !== null` in `practising` and in the
  `practiceXp` answer), the floor 17 case after the practice file failed
  (the state hash after 1 tick and after 200) while `tests/practice.test.ts`
  passed; the change was reverted.
- Tests: `tests/saveFile.test.ts` (the round trip by state hash, the
  migrated import of the nine slices with an older fixture, thirteen
  refusals each leaving the game and the stored save as they were, each
  beside a control game, and twelve more from John's states, above; the
  lock, Reset, the page before its boot), `tests/storageRefused.test.ts`
  (the fall back to memory where `localStorage` throws, the old boot line
  once as a danger notice at the top of the main box, the footer's "Kept
  in memory <time>", no notice where the browser allows storage),
  `tests/systemMenu.test.ts` (Reset in two presses with Cancel, the rows,
  the storage-refused Save row, the import line, the button's floor 0 gate
  and place, the card's Import a save, the card's state clearing when it
  hides, read from the component: a node test cannot mount and unmount
  it), `tests/skyReadouts.test.ts` (the chip's card, the Sky readout's
  width rule), `tests/anvilview.test.ts` (the two todos),
  `tests/tutorialScreen.test.ts` (the offer's words).
- For the user to confirm:
  - The Menu button in the footer's right end.
  - Reset asks with a second press and Cancel in the window, not the
    browser's confirm.
  - Import keeps the window open and says its outcome there, with the
    reason; the old closed the window and wrote the log.
  - The export's file name, `ksgproto28-b-save-<date>.json`.
  - The Sky readout not drawn wider than 640 px; the phone keeps it until
    U10.
  - A Reset or an Import over a stored save that would not load sets that
    save aside under its backup key first.
  - Where the browser refuses site data: the old boot line as a danger
    notice at the top of the main box that stays while the page lives (the
    old line was in the log and scrolled away), and the footer's "Kept in
    memory <time>".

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
- Left from U6, also in U9: the Arcane panel's word tints are the old base
  theme's colours set on the panel (`--kind-*`; the adverb's is the literal
  of the old `--manaburn`); the planner, the style block's position strip
  and the Active Skills pills draw a position's colour as content gives it,
  where the old passed it through `ink()` for the theme.
- Left from U7, also in U9: the heat track's cook-time windows and verdict
  words read `--pool-focus` and `--pool-hp` for the old `--focus`, `--hp`
  and their `-ink` text tokens (in the base theme `--pool-focus` is the dim
  text colour, so a window shorter than the default dish reads grey); the
  grade badge, the bench cells and options, the plate card and the Cook's
  Book's letters and squares draw a grade's colour as content gives it,
  where the old passed it through `ink()`; the Chromosome board's `--xp`
  and `--xp-ink` (the picking ring, the capped mark, the centromere node,
  the live grants) are `--color-warn` and `--color-accent`.
- Left from U7b, also in U9: the Rune Table's cells, picker options and
  carved squares draw a grade's colour as content gives it, where the old
  passed it through `ink()`.
- Left from U8b, also in U9: the old Menu's theme row ("Theme: the colours
  and fonts of the game. Kept in this browser, not in the save.") is the
  footer's select here, beside the Menu button, without the line.
- Rebuild: `src/ui/tokens.css` (the gothic block; the tokens below, each
  defined for every theme, the base values keeping the look the dark, light
  and parchment themes had), `src/ui/theme.svelte.ts` (the list, the
  default, the stored pick), `src/ui/art.ts` (the gothic faces, as Iron
  Threshold's), `src/ui/ink.ts` (the old `ink()`), the components that read
  them.
- The comparison. Each line: the old build, the rebuild before U9, the mark.
  Every missing or different line is ported in U9 unless it says otherwise.
- The theme (old `lib/theme.ts`):
  1. Eleven themes; a browser with no stored pick gets `DEFAULT_THEME`,
     gothic; the boot stores nothing, only a pick is stored, so a stored pick
     wins at the next boot. Before: dark, light, parchment and Iron
     Threshold; dark without a pick; the same storage rule. Different.
     Ported: gothic, the default; the list gothic, dark, light, parchment,
     Iron Threshold (D4: the ten others are not ported).
  2. The pick under its own key (`ksgproto28-theme-choice`), outside the
     save's prefix: no save carries it, a hard reset keeps it. Before: under
     `ksgb:<mode>:theme`, beside the save and not in it. Present, the key per
     build mode (as the rebuild's save).
  3. The Menu's theme row: "Theme: the colours and fonts of the game. Kept
     in this browser, not in the save." and the select (label "Theme"),
     after the art pack row; waits on floor 0 with the Menu. Before: the
     footer's select without the line (U8b). Ported: the row in the Menu
     window after Reset (the art pack row is U10's); the footer's select is
     gone, so the control stands once, where the old had it (as U6 and U7b
     did); the Menu button's title says "Save, export, import, reset and
     theme".
- Gothic's colours (old `src/themes/gothic.css`), under the rebuild's names:
  4. The surfaces, the border, the text, the dim text, the accent, the
     danger and warn colours, the pool fills (HP, stamina, mana, spirit,
     focus, XP), the ten log colours, the selected fill and ink, the map's
     ground, road, you-are-here and the nine district tints, the scrollbar.
     Before: none. Ported, the old values. The old `--xp` is the ok colour
     here too (the old drew a good outcome in it).
  5. A skill's XP bar in the skill colour (`--skill`, violet), an
     attribute's in the XP colour. Before: both `--pool-xp` (the Skills
     panel, U5). Ported: `--pool-skill`; dark, light, parchment and Iron
     Threshold keep both bars in `--pool-xp`.
  6. A bar fill read as text through its `-ink` token, the fill lifted to
     4.5:1. Before: the fill itself (the Skills panel's milestones, rank,
     technique and fork lines, the item and material cards' modifier
     lines). Ported: `--pool-*-ink`, gothic's the old remap, Iron
     Threshold's the nearest swatch at 4.5:1.
- Gothic's type and shapes:
  7. Cinzel for titles (h1 to h3 at weight 500), the header's name (19 px,
     weight 500) and the screen list's group captions; EB Garamond for the
     rest at 16.5 px with lining tabular figures; the faces bundled from
     `@fontsource` (latin and latin-ext). Before: none. Ported: the shell's
     titles, the window titles, the place line, the map's district names and
     the header's name in Cinzel 500; the body, the buttons and the numerals
     in Garamond at 16.5 px; lining tabular figures through
     `font-feature-settings`, so a component's own `tabular-nums` keeps them
     (the old's own rule did not). The ten files live in
     `src/assets/licensed/gothic/`, which git ignores, registered by
     `src/ui/art.ts` when gothic is on, as Iron Threshold's fonts; without
     them Georgia and the serif. The section tabs (the old group captions)
     stay in the button face, Garamond.
  8. Every corner square but the stage's floor shadow, rarity ring and aura
     and the status dots. Before: none. Ported: `--radius` 0, the chips that
     read `--radius-round`, and `--radius-pill` for the pills that drew
     999 px and the Arcane tiles. Kept: the small literal radii of a few
     components (2 to 4 px on the Chromosome board, the fight summary, the
     tutorial card and the Skills panel's bars; 8 and 10 px on the stage's
     banners) and the flask and slab shapes.
  9. The double frame of a panel and the header: a 3 px band of the fill,
     then a 1 px inner rule. Before: none. Ported: `--frame-inset` on every
     frame of the shell. The title bar band covers it at the top (the old
     headings sat on the panel's fill).
  10. A selected button: the accent edge, the selected fill and an inset
      bar under it. Before: none. Ported: `--pressed-mark` on the shared
      button and the shell's pressed controls (the section tab, the panel
      chips, pause, the double speed toggle, the log toggle, the map's tabs,
      the feed's pause, the tower row).
  11. The tab rows inside panels in Cinzel 13 px; form controls on the
      sunken fill with the edge colour; a bar's inner rule and Garamond
      11.5 px labels; h4 at weight 600. Not ported, kept: each is a global
      rule over a shared class, and here every style is component-scoped
      (`tokens.css` styles `:root`, `html` and `body` only).
- The shared cues (old `src/themes/cues.css`):
  12. One focus ring for every control (`--ring`, off-white in gothic, 2 px
      out) and one disabled look (a dashed edge, no fill, `--text-off` ink
      at 4.5:1, greyscale, full opacity); and the edge of anything clickable
      in `--edge` (gothic `#94815f`, 3:1 on the panels; the old `docs/THEMES.md`
      section 3). Before: each component draws its own (an accent ring in 30
      rules; opacity 0.4 to 0.6 in 38, which puts disabled text under 4.5:1;
      a button's edge in `--color-border`, gothic `#4a3c2c`). Not ported, for
      the user to place: the change touches about 70 rules and every button
      in every theme. Ported in U9b.
- The leftovers:
  13. Iron Threshold's moon discs (U0): the dark part on the chrome at
      1.30:1, the rim 1.67:1 (dark 1.55, light 1.46, parchment 1.87). Ported:
      `--moon-rim` at 3:1 or more on the chrome, the panels and the page in
      every theme (Iron Threshold 4.92, gothic 4.80, dark 6.28, light 5.54,
      parchment 5.17 at worst; dark, light and parchment use their dim text).
  14. The stage and the raid track (U4): the old aliased the stage's
      colours to the theme (text, accent, XP, its ink, danger) and kept the
      art ink and halo the same in every theme. Before: both set the old base
      theme's values on themselves. Ported: tokens; gothic's are the old
      aliases, Iron Threshold's its own swatches, the base block's (dark,
      light, parchment: the stage stays dark in a light theme) the old base
      theme's values.
  15. The Arcane word tints (U6): the old accent, XP, burned mana, mana and
      spirit. Before: set on the panel (the adverb a literal; in Iron
      Threshold the verb and the noun were one colour; in dark, light and
      parchment the noun and the target were one colour, the accent, and the
      verb was the grey of the dim text). Ported: tokens; dark has the old
      base theme's five, light and parchment the same hues darkened to 3:1.
  16. The old `ink()` for every colour content gives (U6, U7, U7b): the
      planner, the style block's position strip, the Active Skills pills and
      the entry config window; the grade badge, the ledger, the Alembic's,
      the Kitchen's and the Rune Table's cells, options and previews, the
      plate card, the Cook's Book's letters and squares, the culture bench
      and the board's grade names; and, found here, the rarity of an item's
      cell, title and icon, the rarity and grade filter chips, the
      provision window, the talent and endowment bars and lines, the psionic
      axes and a forcing condition's colour. Before: as content gives them.
      Ported at every old site; the bounds: gothic the old (0.42, 0.48
      inside a pressed thing), dark the old base theme's 0.48, Iron Threshold
      0.62 (and 0 to 0.42 on its light pressed fill), light 0 to 0.55,
      parchment 0 to 0.5 (a light ground darkens them, the old light themes'
      rule).
  17. The heat track (U7): the windows in the focus and HP fills, their
      words and the verdict in the `-ink` tokens. Before: the fills for both;
      in dark, light and parchment the focus was the dim text, so a short
      window read grey. Ported; the three have a focus colour now, the old
      base theme's amber (light and parchment darker), and the Vitals focus
      bar shows it too.
  18. The Chromosome board's old `--xp` and `--xp-ink` (U7). Before: warn
      and accent. Ported: `--color-xp` and `--color-xp-ink`, the old XP green
      in every theme (Iron Threshold's XP bar is gold; its marks take its
      green swatch).
  19. The Menu's theme row (U8b): line 3 above.
- Done in U9: lines 1, 3 to 10 and 13 to 19. Kept: 2 (the key per build
  mode), 11 and 12 (for the user, below).
- The contrast test: the Iron branch's `tests/themes.test.ts`, applied to
  all five themes for every text colour on every surface (the title bar
  included), the stage colours on the stage's ground, the moon rim, the
  Arcane tints, the district names, the pool fills on the bar track, and the
  colours content gives after the remap, on every surface and on the pressed
  fill, with the old family spacing floor. Gothic passes at the old values.
  Iron Threshold's grades keep 9.06 ΔE00 between Refuse
  and Poor and 9.27 between Poor and Common, under the floor (9.62, 40 % of
  the closest pair as given, Poor and Fine): 4.5:1 on its raised surface
  needs a remap floor of 0.62; pinned as an exception with the reason.
- Found by U9 and fixed:
  - Iron Threshold: a district named in the raised surface's tint (55 % over
    the text, the map's rule) read 3.99:1 on the map's ground; the hunt
    button's "running" mark (the pressed ink at 0.8 on the accent fill)
    4.41:1. `--district-h` (`#ab947a`, 7.27:1) and `--pressed-ink`
    (`#2e222f`, 5.55:1) are swatches that hold 4.5:1.
  - The Combat panel's hunt row (U4) wrapped to two lines while the place had
    a hunt and to one while the player walked: every box under it moved by a
    row (43 px in Iron Threshold, 52 px in gothic) at each arrival and
    departure. The hunt button has its own line, one button tall with or
    without the button (as U8's Activities row).
  - The Active Skills pills and the entry config window drew "any position"
    in `#8a8f98`; the old drew `ANY_POSITION_COLOR`, `#6b7280`, as the
    planner and the Skills panel here.
  - Light and parchment: the raid track on the Location panel lays 55 % of
    the art halo under its label, which over a light panel is mid-grey: the
    label read 3.50:1 (light) and 3.83:1 (parchment). `--art-veil`, 85 % in
    the two (55 % elsewhere, as before).
- Found by U9, kept as the old build has them: text dimmed by opacity under
  4.5:1. The condition chips' stack counts (0.75: 4.14:1 in Iron Threshold,
  gothic passes), a psionic quantity at zero (0.42: 3.1:1 gothic, 2.72:1
  Iron Threshold), a sealed rung of the Ascent panel (the old 0.65, here 0.7:
  3.73 and 4.41), a hidden skill row (0.65: 3.25 and 3.1), the hops of a
  Chromosome route (0.5), the Arcane tile's tier numeral (0.75: 3.89 in Iron
  Threshold), the "until" label of the hunt row's rest select while the
  select is off (an inactive control). The old `docs/THEMES.md` section 6
  names the rule (dim with a colour); the old build kept these opacities.
  The stage's foe name in its rarity colour over the art, as the old (no
  remap on the stage).
- Found by U9, for the user to place: the Character panel's right-aligned
  figures (HP, stamina, XP, a condition's time) change their own width with
  the number, so their left edge moves; nothing else moves. The stage's top
  line moves beside the place label when the place's name changes (a walk).
  All five themes, since the spine and U4. Both held in U9b.
- The browser check (Edge headless, its own profile, 1,440 x 900), all five
  themes: every panel of eight seeds (John's floors 6 and 17, the Alembic,
  the Kitchen, the culture bench, the Rune Table, the spellcrafting table, a
  teacher), 170 panel views per theme: text contrast from the computed
  colours of the rendered page (43,959 to 44,083 text elements per theme),
  the hit-tests of the controls in view (15,075 to 15,500 per theme), box
  sampling every 200 ms over a hunt with a knockout, a walk and fights on six
  screens (dark, light and parchment share one face and size, unlike gothic
  and Iron Threshold; each was sampled), the switch through all five themes
  in the Menu, the build without `src/assets/licensed/`. Figures in the
  section 6 row.
- For the user to confirm:
  - Gothic is the theme of a browser with no stored pick (the old default);
    the list puts it first.
  - The theme row in the Menu window; the footer has no select.
  - The old shared cues (line 12): the one focus ring, the dashed, grey,
    full-opacity disabled style and the clickable edge are not ported.
  - The panels' own headings (h2, h3 inside a panel) stay in the body face;
    the old gothic set every h1 to h3 in Cinzel. The shell's and the
    windows' titles are Cinzel. Iron Threshold has the same rule
    (`docs/IRON.md`, Not built).
  - The section tabs in Garamond (the old group captions were Cinzel).
  - Iron Threshold's grades, 9.06 ΔE00 between Refuse and Poor and 9.27
    between Poor and Common (above).
  - The changes to the three kept themes (below), the focus bar's amber in
    dark, light and parchment above all.
- The rebuild's dark, light and parchment themes: the first U9 run left them
  as they were and measured them for information; the user kept them
  (2026-12-01), so they are in U9's scope. Before the follow-up: dark had 4
  text pairs under 4.5:1 of 144 (danger on the raised surface and the title
  bar, 4.08), light 20 (ok 3.59 to 4.17, warn 4.04 to 4.30), parchment 4
  (warn on the raised surface 4.31); the colours content gives were drawn as
  given, 126, 420 and 434 of 456 pairs under 4.5:1 (Refuse on dark's raised
  surface 1.25, Common `#e8edf4` on light's 1.01); the moon rims 1.46 to
  2.06; district names in two tints of light and parchment 2.76 to 4.05. What
  changed, each value the theme's own hue moved the least that passes:
  - Dark (the base block): `--color-danger` `#eb5757` to `#f5605f` (the HP
    fill follows it); the remap of colours content gives at the old base
    theme's 0.48; `--pool-focus` from the dim text to the old base theme's
    `#e07b39`; the XP marks `#4caf7d`; the Arcane tints the old base theme's
    five; the moon rim the dim text.
  - Light: `--color-ok` `#1e8e4e` to `#007d3e` and `--color-warn` `#9a6b00`
    to `#916300` (the stamina and spirit fills follow them); the remap 0 to
    0.55; the focus `#d16e29` (text `#b15000`); the XP marks `#349a69`
    (text `#007c4d`); the Arcane tints darkened; districts d and h
    `#aeb2bb` and `#b0b2b6`; the moon rim the dim text; the raid track's
    veil 85 %.
  - Parchment: `--color-warn` `#8a5a00` to `#875700` (the spirit fill
    follows it); the remap 0 to 0.5; the focus `#c46118` (text `#a34400`);
    the XP marks `#238d5e` (text `#006f42`); the Arcane tints darkened;
    districts d and h `#a99973` and `#a49982`; the moon rim the dim text;
    the raid track's veil 85 %.
  - Kept: their surfaces, text, accent, borders, log colours, fonts and
    sizes; the XP and skill bars stay the dim text's grey (no old leftover
    reads them). Parchment's mana, spirit and focus bars are three browns
    (mana and spirit were the accent and the warn colour before U9).

### U9b Shared cues and two moving boxes

- Added 2026-12-01 after U9. Two gaps U9 found: the old shared cues (U9
  line 12) and two boxes that moved with the state (U9, "Found by U9, for the
  user to place"). The old colour-vision check between bars, also not ported
  in U9, is listed under U11.
- Old sources: `src/themes/cues.css` 33, `docs/THEMES.md` sections 2, 3, 6
  and 7, the old `button` rule in `src/app.css`, `lib/BattleStage.svelte`
  (the top line), `panels/ResourceBars.svelte`, `panels/Sidebar.svelte`,
  `App.svelte` and `Dock.svelte` (the hidden sizers).
- Rebuild: `src/ui/tokens.css` (the tokens below, in every theme), every
  component that draws a control (65), `src/ui/components/Figure.svelte`
  (new), `attributes/CharacterPanel.svelte`, `statuses/StatusList.svelte`,
  `superattrs/FusionReadout.svelte`, `combat/BattleStage.svelte`,
  `tests/themes.test.ts`, `tests/cueLint.ts` (new),
  `tests/reservedBoxes.test.ts` (new).
- The comparison. Each line: the old build, the rebuild before U9b, the mark.
- The shared cues (old `src/themes/cues.css`). The old rules were global;
  here every style is component-scoped (`tokens.css` styles `:root`, `html`
  and `body` only), so each component that draws a control writes them with
  the tokens, and `tests/themes.test.ts` lints every component for them.
  1. One focus ring for every control: `:focus-visible` drew an outline of
     `--ring-w` (2 px) in `--ring`, 2 px out (gothic `#f4f1ea`, the base
     theme `#ffffff`; at least 3:1 on the panels and 12 dE00 from the accent
     and the map's here mark). A few controls drew their own: a map pin a
     ring circle outside its here rings, a map exit the ring colour and an
     underline over the ring, the royale field its edge, the Spellcraft
     wheel's segments 1 px out, the Tower rows inside (-3 px, their column
     scrolls). Before: an accent ring in 30 rules, 1 or 2 px out; the
     browser's own ring on the rest; the pins, the Chromosome sockets and
     connections and the royale edge in the accent. Ported: `--ring`,
     `--ring-w`, `--ring-offset` (2 px), `--ring-inset` (-3 px, the Tower
     rows') and `--ring-reach` (4 px, the two together; Chromium takes no
     `calc()` in `overflow-clip-margin`); a ring rule in every component that
     draws a control; the drawn rings in `--ring`. A box that scrolls is a
     tab stop in Chromium when it holds no control (the browser drew its own
     ring on the condition list's box): each of the 46 boxes that scroll
     rings inside itself. The ring sits inside a control that fills a box
     that clips or scrolls: a cell of the collection and pack grids (they
     scroll; the old grids did not), a tower row and band head, the two
     buttons of a loadout chip and of a memorised shape chip, a region tab
     of the map's strip. A one-line strip that clips for an ellipsis lets
     the ring paint past its clip (`overflow: clip` and
     `overflow-clip-margin: var(--ring-reach)`: the map's top line, the
     Combat Stats head's figure; the ticker's cells and the Vitals condition
     row clip sideways only, a figure there stands a pixel taller than its
     row). A box that scrolls keeps the ring's reach when focus scrolls a
     control into view (`scroll-padding`: the panel body, the left rail, the
     Boons list, the Arcane palette, which also keeps it as padding, and the
     Stations row). The Stations row scrolls a control fully into view on
     keyboard focus: Chromium leaves a control that shows in part where it
     is, and a Go button wider than the room left stood cut by the row (a
     pointer's focus moves nothing).
  2. One disabled look: `:root button:disabled` set full opacity, no fill,
     `--text-off` ink at 4.5:1, a dashed edge in `--text-off`, the
     not-allowed cursor and `grayscale(1)` on what the button holds. A
     component rule with more weight won for what it set. Before: opacity
     0.4 to 0.6 in 30 rules (under 4.5:1), the default cursor, no dashed
     edge, the browser's 0.7 on a disabled select. Ported: the look in every
     component whose buttons or selects can be disabled (34 rules), the full
     opacity stated (it lifts the browser's 0.7); a button with no edge (the
     form chart's cells) takes it without one.
  3. The edge of anything clickable: the old `button` drew a 1 px edge in
     `--edge` (gothic `#94815f`, the base theme `#727f93`, 3:1 on the
     panels); `--border` was the rule between things. Before: every
     control's edge in `--color-border` (gothic `#4a3c2c`, 1.7:1 on the
     raised surface). Ported: `--edge` on every control edge, the fallback of
     an untinted cell, the danger mixes (the old
     `color-mix(... var(--danger) 50%, var(--edge))`) and the bonus
     control's mark. Kept in the rule colour (listed in the test): the lines
     between the tower rows and under the band heads, an empty gear slot's
     dashed edge (the old `.cell.empty`: in `--edge` it would read as a
     disabled control), a god's picture frame inside its tile (the tile is
     the button).
  4. The values per theme (contrast at worst over the panels, the page, the
     raised surface, the chrome and the title bar):

     | Theme | `--ring` | `--edge` | `--text-off` |
     |---|---|---|---|
     | gothic | `#f4f1ea` (old), 14.75 | `#94815f` (old), 4.41 | `#938569` (old), 4.59 |
     | dark | `#ffffff` (old base), 14.19 | `#727f93` (old base), 3.50 | `#8792a2` (old base `#8792a1` one step lighter: 4.499), 4.50 |
     | light | `#1b1e24` (its text), 14.37 | `#868992` (its border darkened), 3.01 | `#656c7a` (its dim text lightened), 4.54 |
     | parchment | `#1d4b9c` (the old sandstone ring), 6.02 | `#8b7b57` (its border darkened), 3.01 | `#6d5f45` (its dim text), 4.53 |
     | Iron Threshold | `#ffffff` (swatch), 10.39 | `#9babb2` (swatch, the moon rim), 4.38 | `#b2ba90` (its dim text, the only neutral swatch at 4.5:1), 5.10 |

     The ring is 12 dE00 or more from the accent and the map's here mark in
     each. `--text-off` holds 4.5:1 also after the greyscale, computed in
     the encoded channels and in linear light.
- The two moving boxes (the user's rule: size and position never depend on
  per-tick or per-fight state; reserve the slot and sample boxes):
  5. The Character panel's right-aligned figures. The old build had no
     Character panel: the level and its XP were a label centred in the
     sidebar's level bar ("Level N · x/y XP"), each pool's figures a label
     centred in its bar, the attributes chips in the sidebar, and a
     condition's time only in its card (its chip showed the name and the
     stacks). A centred label's own box followed its width there too;
     nothing beside it moved. Where the old kept a figure from moving what
     stood beside it, it reserved a slot as wide as the widest text: a
     hidden sizer in a shared grid cell (the header's dark slot, the dock's
     gold, "🪙 88.8M"), or a width in em (the clock chip, 7.1 em). Before:
     the level XP, the pools, an attribute and its training, a condition's
     time and its stacks took their text's width, so their left edge moved
     with a digit (the HP figure by 9 px in a floor 17 fight); so did a fused
     attribute's value (found here: 2 px in an Iron Threshold sample). Ported:
     the old sizer, `Figure.svelte`: the figure fills a grid cell with the
     widest text it can show, hidden, and aligns its text to the end. The
     sizers are constants far over a long run ("888,888 / 888,888 XP", a
     pool "-88,888.8 / 88,888", an attribute and a fused value "8,888.8",
     "Trained 8,888", "No timer" and "888:88", "Stacks: 888"; level 44 on
     floor 17 needs 32,105 XP). The texts on the left of those rows (a
     pool's name, a condition's dose) fill their row, so their boxes keep
     their width as well. A condition's rows still shift inside the list's
     box when a condition above them comes or goes (the box scrolls; nothing
     outside it moves).
  6. The battle stage's top line. The old line was the same: the place
     label, the forced fight chip, a spacer, the raid track, with nothing
     reserved, so on a walk the chip and the spacer followed the name's
     width. Before: as the old (the line beside the label moved 14 px on a
     floor 6 walk). Ported: fixed columns, the place's half, the chip, the
     free rest, the raid track at the right end; the pill is the name's own
     run of text inside the half, so it hugs the name as before; no spacer
     box.
- Differences kept, for the user to confirm:
  - The fallback edge of an untinted cell (a bench slot, an item or
    collection cell without a grade or rarity) is `--edge`; the old cells
    drew `--border` there.
  - A word tile not learned yet in the Arcane panel: the old dimmed it to
    0.45 over the disabled look; here the disabled look at full opacity
    (4.5:1). The tile reads "Lv N".
  - The office directory's room underfoot: disabled as the old drew it; the
    accent edge U2 gave it is gone ("You are here" names it).
  - The hunt row's "until" select: the old hid it while the rest rule was
    off; here it stays laid out and disabled (U4) and takes the disabled
    look; the word keeps its 0.5 dim (U9's list).
  - A disabled select takes the disabled look; the old rule was for buttons
    only (a select kept the browser's).
  - The psionic wheel's segments ring 2 px out (the old Spellcraft wheel 1 px).
  - The forced fight chip stands after the place's half of the stage's top
    line, not against the name.
  - Light's ring is its text colour; the old light themes' deep blue sits
    11.8 dE00 from light's blue accent.
  - The draggable cards (the Active Skills cards, the position planner's
    rows) keep an edge in the rule colour; they are not controls, and the
    old drew them so.
- Kept as U9 left them (text dims, not disabled controls): the list in U9,
  "Found by U9, kept as the old build has them".

### U9c Tests without the art, the hunt button, the cooldown counts

- Added 2026-12-01 after U9b. Two leftovers U9b found:
  `tests/shopWares.test.ts` failed 4 tests in a checkout without
  `src/assets/licensed/` (main too; CI runs `npm run verify` with no art),
  and U9b's box sampling still moved about 5 boxes per theme, all from two
  figures: the hunt button's name and the Active Skills cooldown counts.
- Old sources: `lib/icons/GlyphText.svelte` (the fallback),
  `panels/LocationPanel.svelte` 505, 537 and 667 (the coin on the counter
  and in the ware window), `panels/CombatPanel.svelte` 207 to 224
  (`whenText`), 654 to 666 (the hunt button), 1119 to 1122 (a card's second
  line), 1316 to 1323 (`.hunt-rest`), 1960 to 1980 (`.line2`).
- Rebuild: `tests/shopWares.test.ts`, `combat/CombatPanel.svelte`,
  `combat/ActiveSkills.svelte`, `tests/reservedBoxes.test.ts`.
- The comparison. Each line: the old build, the rebuild before U9c, the mark.
  1. The coin without the art. Old: `GlyphText` drew the picture when its
     file was on disk and the emoji as text when not; the picture's `alt` is
     the emoji, so a reader gets it either way. A ware's price read "9 🪙"
     both ways. Before: the same code (U7c). The test read the rendered page
     with every tag dropped: "9" with the art (the `<img>` went with its
     `alt`), "9 🪙" without, and expected "9", so 4 tests failed in any
     checkout without the folder. Fixed in the test; the code was right: an
     image reads as its `alt`, the price lines expect "<price> 🪙" in both
     checkouts, and a new assertion holds the coin's glyph box in either
     form (the picture with `alt` 🪙, or the emoji as text).
  2. Every failure without the art. Main `386b165` in a worktree without the
     folder, the whole `npm run verify` chain. With no Facet core, as CI:
     svelte-check clean, unit 4 failed (line 1) and 4,571 passed; budget 4,
     budget-world 3, speed 6, John 14 and the build passed (run by hand
     after the unit failure stopped the chain). With the Facet core copied
     in: unit 4 failed (the same 4), 4,740 passed. No other failure comes
     from the missing art.
  3. The hunt button. Old: the spot's hunt, and " · running" in a dim span
     while it ran, in a button that hugged its text at the start of the
     wrapping `.hunt-rest` row; nothing reserved, so the rest selects after
     it moved with the name on a walk and with the mark at start and stop.
     Before: the button on a line of its own (U9); the name set its width
     (213 to 263 px in gothic between floor 6's Great Hall and the Tunnels),
     and the mark was an inline block of 5.5 em, 0 px tall while idle and
     18 px while running. Ported: the label is one grid cell (the old
     hidden sizer, as `Figure.svelte`) with every text the button can show
     as a hidden sizer: the sole hunt of each spot in content with
     " · running", 78 texts. The name starts at the cell's start and the
     mark follows it as a run of its text. The widest in every theme is
     "⚔️ Fight Through the Tunnels · running" (206 px gothic, 222 Iron
     Threshold, 227 dark, light and parchment), not the longest by
     characters ("⚔️ Lie in Wait for the Convoy"), so every name is a
     sizer. The button is 240 px (gothic), 256 (Iron Threshold) and 261
     (dark, light, parchment) at every spot.
  4. The Active Skills cooldown counts. Old: a card's second line, what it
     costs at the start (`flex: 0 1 auto`, an ellipsis) and when it goes
     off at the end (`flex: 0 0 auto; margin-left: auto`, tabular figures),
     the latter as wide as its text: "⟳ 10s" to "⟳ 9s", or a status in
     place of the count ("⏳ 🌀", "primed"), moved its left edge; nothing
     beside it moved. Before: the same, without the cost's ellipsis and the
     tabular figures. Ported: the old rules, and the slot a `Figure` whose
     sizers are fixed for the card's kind, none read from the fight, the
     tick or the ledger. A technique: every status text it can read, from
     content (off, primed, blocked, the five weapon states, each family a
     technique needs in hand, each trigger, each run of ways in at the last
     rung; a run at an earlier rung is a start of it), and the clock. A
     working or the body's tool: "off" and the clock. An ability's action:
     "off", "not ready", "ready". The clock's sizer is "⟳ 8m 88s": the
     longest cooldown in content is a miracle's 2 min; a test holds every
     count under 10 min to the sizer and every cooldown in content under
     10 min. The widest technique text is "⏳ an enemy cast": the slot is
     89 px (gothic), 97 (Iron Threshold) and 104 (dark, light, parchment) of
     a 207 to 215 px line. The cost fills the line up to the slot, so its
     box keeps its width when a reps count gains a digit.
- Differences kept, for the user to confirm:
  - The hunt button is as wide as the widest hunt in the game at every spot
    (240 to 261 px at 1,440); a short name leaves room after it ("⚔️ Face
    the Regent · running" is 148 px of gothic's 240). The old button hugged
    its name.
  - A technique card's right-hand slot keeps room for its widest status,
    "⏳ an enemy cast", at all times; the cost or reps on the left has 80 to
    96 px and ends in an ellipsis sooner on a narrow card. A working's and
    the body's tool's slot keeps room for "⟳ 8m 88s".
- Found by U9c's sampling, outside its two figures, for the user to place:
  - The map's journey line (Location panel, U1): "🥾 En route to X: 12s"
    takes its text's width, so "then N more legs to Y" and Cancel journey
    after it move as the time left loses a digit and as each leg names its
    stop (the button up to 31 px). Every theme, both builds.
  - The ticker's rate chip (U2): its gold figure took its text's width when
    the first rate came in after a load ("–" to a number), and the kills
    figure after it moved 8 px. Once, in dark.
  - The Stations row (Location panel, U2) once in parchment, during a walk
    the map card refused: the return line's stay button changed its label
    with the place (171 to 71 px), and the box after it moved 100 px.
  - The stage's foe body (U4): its parts (an aura, the sprite at the
    monster's size, the rarity ring, the shadow) differ by monster, so the
    boxes inside it change when the next foe arrives; the foe's slot keeps
    its box. U9 listed it ("a foe slot while one foe leaves and the next
    arrives").
  - Not sampled: the buff line under the Active Skills cards ("▲ name
    (12s)"), each buff a box as wide as its countdown; no seed's fight cast
    a buff.
- Measurement: a box counts as moved when its laid-out box (offset sums, as
  U9b) and its drawn box (the sub-pixel client rect) both change by more
  than 0.5 px. A disabled button's greyscale filter (U9b's disabled look)
  makes it the offset parent of what it holds, and the rounded offsets of
  the hunt label then shift by 1 px with the drawn box unchanged (370.00,
  486.91 both ways in gothic): listed as offset only, not moved.
- The browser check (Edge headless, its own profile, 1,440 x 900), all five
  themes, the dev server (5602) and the build without `src/assets/licensed/`
  (5603): box sampling every 200 ms over John's floor 17 hunt (fights with
  the cooldowns of Gather and Lunge running, a knockout), walks from the
  Hamlet Gates to the Central Caves, the West Peak, the Path and back (the
  map card offered no walk back once per build), the hunt started at each,
  floor 6's forced fight (no walk there), and a knockout from 3 HP
  with the recovery and the next hunt. Per theme 659 to 706 samples; the
  hunt button 373 to 418 samples, 8 or 9 texts (from "⚔️ Hunt the Path" to
  "⚔️ Fight Through the Tunnels · running"), 0 moves; each card's slot
  about 600 samples, 12 or 13 texts ("⟳ 0s" to "⟳ 4s", "⏳ 🌀", "primed"),
  0 moves; the cost boxes 0 moves. Moved, all outside the two figures (the
  list above): 18 to 30 boxes per theme with the art, 16 to 22 without.
  U9b's six screens over its two seeds (5602): 400 to 408 samples of about
  7,950 boxes per theme, 2 moved (4 in dark), the foe body and the rate
  chip; U9b counted 5 per theme, the hunt button's and the cooldowns'.
  Hit-tests: every control of the hunt row and the Active Skills cards at
  its centre and four inset corners, 11 or 12 controls three times per seed
  and theme on each build, 0 covered. The shop (the Larder Door, 14
  wares): with the art every coin (15 per page, the counter's head
  included) is the picture with `alt` 🪙; without it the emoji as text;
  both in an 18 x 16 box, the card foot 26 px either way, the ware window's
  price line the same.

### U9d The last boxes that moved

- Added 2026-12-01 after U9c. The boxes U9c's sampling found moving outside
  its two figures, and the buff line no seed's fight had cast.
- Old sources: `MapCard.svelte` 576 to 593 and 873 to 929 (the journey line
  and its narrow rule), `JobStrip.svelte` 51, 52 and 187 to 202 (the rate
  figures), `StationsRow.svelte` 45 to 49 and 122 to 152 (the return and its
  button), `lib/navigation.ts` 448 (`stayLabel`), `lib/BattleStage.svelte`
  246 to 252, 317 and 448 to 456 (the foe's size), `panels/CombatPanel.svelte`
  1141 to 1147 and 2011 to 2014 (the buff line).
- Rebuild: `atlas/MapCard.svelte`, `src/ui/RateChip.svelte`,
  `stations/StationsRow.svelte`, `combat/BattleStage.svelte`,
  `combat/ActiveSkills.svelte`, `src/ui/components/Figure.svelte` (`align`),
  `tests/reservedBoxes.test.ts`.
- The comparison. Each line: the old build, the rebuild before U9d, the mark.
  1. The map's journey line. Old, at desktop width: a wrapping flex row;
     "🥾 En route to X — 12s", "then N more legs to Y" and Cancel journey
     each as wide as its text, so Cancel moved with the leg's place and the
     time's digits. The old narrow tab (`@container tab (max-width: 559px)`)
     held the line: two rows cut with an ellipsis, Cancel in a column of its
     own beside both. Before: the desktop row on one line of 1.75 rem; over
     three walks between the Hamlet Gates and the West Peak, Cancel's left
     edge ranged over 59 px (gothic, 693 to 752), 57 (Iron Threshold) and 60
     (dark, light, parchment). Ported: the old narrow rule's columns on one
     line: the leg under way in the first half, the rest of the journey in
     the second, Cancel journey in a third column. Cancel keeps its column in
     every state: laid out, hidden and disabled while no legs remain to
     cancel (this port's own sampling found the halves growing from 296 to
     343 px on the last leg without it). Each text ends in an ellipsis past
     its half. At 1,440 px the halves are 296 px (gothic), 282 (Iron
     Threshold) and 292 (dark, light, parchment); the widest "🥾 En route to
     <place>: 8m 88s" over every place in content measures 252, 269 and
     285 px, the widest "then 88 more legs to <place>" 234, 255 and 272 px,
     so nothing in content is cut with a leg under 10 minutes.
  2. The status row's rate chip. Old: each figure an inline block of
     `min-width: 5ch`, right-aligned, on the comment "fmt() writes at most 5
     characters". fmt writes six at a rounding edge ("10.00K" from 9,996,
     "100.0K" from 99,950), so the gold figure grew and "gold/min ·" and the
     kills figure after it moved. Before: the same rule (U2); U9c saw it once
     in dark (8 px). Ported: each figure a `Figure` whose sizers are "88.88"
     with each suffix fmt writes under 1e15 (K, M, B, T), right-aligned,
     tabular. The slot is 40 px (gothic, "88.88M"), 34 (Iron Threshold) and
     46 (dark, light, parchment); "10.00K" measures 37, 31 and 46. A test
     holds every rate under 1e15 to the sizers.
  3. The Stations row's return button. Old: "Stay here" standing, "Stop at
     <place>" walking (old `stayLabel`), a button as wide as its label after
     the 34 em line, so the button and what follows it moved with the label.
     Before: the same (U2); in the knockout cycle at the Hamlet Gates the
     button went from 63 to 148 px (gothic; 69 to 156 Iron Threshold, 71 to
     164 the others) and the box after it from x 936 to 1021 (85 to 93 px by
     theme). Ported: the label in one grid cell with every label it can show
     as a hidden sizer ("Stay here", "Stop at" each of the 200 places in
     content, "Stop at Unknown place"), centred: the button is 187 px
     (gothic), 200 (Iron Threshold) and 211 (dark, light, parchment) in every
     state. The return's line keeps 441, 408 and 423 px; every common form
     fits ("At The Quartermaster’s Cage: the return ends at the first win."
     305, 328 and 348 px); the longest forms ("Hunting X for N wins or …,
     then Y") end in an ellipsis, as they did at the old 34 em.
  4. The battle stage's foe. Old: the whole foe scaled by its slot and by
     the monster's size class (`--s: at.s * sizeOf(m)`: 0.85 small and tiny,
     1.15 large, 1.3 huge and gargantuan; 16, 39 and 8 of the 131 monsters in
     content), its name, level, three bars, condition chips and picture
     together; the aura and the rarity ring came and went with the monster.
     Before: the same. Measured against the stage over the Hamlet Gates and
     floor 6 fights, the front slot drew the name and bars at three sizes and
     places (the HP bar at y 100, 120.5 and 141 px and 152, 132 and 112 px
     wide for the Slime Regent at 1.15, a legionary at 1 and a witch doctor
     at 0.85), the second slot at two, in every theme. The boxes U9c's
     sampler counted as moved in the foe body were the aura taking the
     sprite's place in the order of the body's parts. Not only the picture
     changed, so the box is held: the actor is scaled by its slot only
     (`--s`); the picture (`.pic`: aura, sprite, ring, shadow) by the size
     class from its floor (`--size`), in a body that keeps the room of the
     largest class (1.3 x 104 px); the aura and the ring stay in the
     picture's markup, drawn or not.
  5. The Active Skills buff line. Old: drawn only while a buff ran (the line
     came and went), each buff "▲ name (12s)" as wide as its text, so a
     countdown losing a digit moved the buffs after it. Before: one line
     always there (U4), the same buffs. Sampled here for the first time: a
     seed with Sidestep learned (on a hit, 3 s) and the Rite of the Aegis
     prepared (self, 30 s), both cast by the game's own rules, moved nothing
     while the counts kept their digits ("(30s)" to "(13s)" before the fight
     ended, "(3s)" to "(0s)"); with two more buffs seeded into the open
     fight (a Ward of 80 s and a Mend of 25 s; state only, counted down by
     the game), 9 moves per theme: "▲ Ward (1m 10s)" to "(1m 9s)" took the box
     from 89 to 82 px in gothic (93 to 86 Iron Threshold, 98 to 91 the
     others) and moved every buff after it. Ported: each countdown in a
     `Figure` as wide as "(88m 88s)", at the slot's start (`align="start"`),
     tabular figures: 50 px (gothic), 56 (the others); the line keeps two
     rows, so the buffs one row held before still show.
- Differences kept, for the user to confirm:
  - The journey line: the rest of the journey starts at the line's half,
    not after the leg's text ("🥾 En route to The Old Path: 2s" ends at about
    165 px of gothic's 296 px half); Cancel journey stands at the line's end.
  - The rate chip: each figure's slot is as wide as "88.88" and its widest
    suffix letter; the words after it stand a few px further right than at
    the old 5 ch.
  - The Stations row: the return's button is as wide as its widest label
    (187 to 211 px) with "Stay here" centred in it; while a return is in
    flight the stations after it start past the row's visible width (before,
    about 100 px of them showed; the row scrolls sideways).
  - The battle stage: every foe's name and bars stand 31.2 px times the
    slot's scale higher above its floor (the room of a huge monster's
    picture), so over a monster of size 1 there is room between the bars and
    the picture; the bars of a large or huge monster are drawn at the slot's
    size (the old drew them 1.15 or 1.3 times as large).
  - The buff line: each buff keeps room for "(88m 88s)" after its count; the
    line is two rows tall (18 px more under the cards; at 1,440 px the
    stance column beside it is taller with the seeds' two to four cards, so
    the panel keeps its height).
- Not held, named:
  - A buff that ends or starts moves the buffs after it in the line (the
    list changes, as a condition's rows in U9b).
  - A countdown of 100 minutes or more widens its slot: a technique buff at
    mastery rung 15 (10^15 uses) with the Lasting fork, or an arcane Ward
    with stacked clock adverbs and hits.
  - Found by this port's sampling, for the user to place (all on the
    Location panel, all from a change of place, none per tick or per fight):
    the Activities row wraps to a second line at a place with more
    activities, and while walking with "On arrival at X:" and the end's
    activities (44 to 96 px in gothic), so the Ascent panel and everything
    below it move 52 px in a knockout cycle (carried to the Mountain Base,
    the walk back to the Hamlet Gates); a station's Go button carries the
    leg time from where the player stands ("8.6 s" or "10 s"), so its width
    changes by 3 px and the stations after it shift; the panel's own box
    changes height with the place's sections (the Workbenches are not drawn
    while walking). The Stations row's first element after the return is the
    caption "Stations" standing and the note "Stations open on arrival."
    walking: two elements at one place (x 1059 both), which the sampler
    counts as one box by its position in the row.
- Measurement: as U9c (a box counts as moved when its offsets and its
  sub-pixel rect both change), plus a foe's parts by their client rect
  against the stage's own box (a transform moves no offset sum; the panel
  scrolls), frames of the arrival animation apart; each named box against
  its first sample in a theme, with the range of its left edge and width; a
  buff by name between consecutive samples with the same list.
- The browser check (Edge headless, its own profile, 1,440 x 900), all five
  themes: the dev server (5602, `--strictPort`), the build without
  `src/assets/licensed/` (5603, `vite preview --strictPort` of a worktree of
  the branch, no font or image in its `dist`), and main for the before
  (5604, a worktree of `edbf88f` with the art copied in). Box sampling every
  200 ms over U9b's six screens on its two seeds, U9c's runs (floor 17's
  hunt, walks across four of its spots with the hunt started at each, floor
  6's forced fight, a knockout from 3 HP and the next hunt) and U9d's: a
  load and a fight that casts buffs (45 s, the first rate after the load),
  two walks of several legs with the Location panel in view, a knockout at
  the Hamlet Gates from 3 HP through the recovery, the walk back, the next
  fight and the next knockout (up to 120 s), floor 6's arrivals. 34 windows
  and 1,648 to 1,687 samples of 824 to 840 boxes per theme with the art,
  1,686 to 1,729 of 806 to 821 without. Per theme and build: the leg under
  way, the rest of the journey and Cancel journey 190 to 247 samples (45 to
  47 texts of the leg, 13 of the rest), 0 moves, one left edge and one width
  each; the stay button 227 to 252 samples ("Stay here", "Stop at The Hamlet
  Gates"), 0 moves, one width; the rate figures 1,648 to 1,729 samples (146
  to 155 texts, 7 first rates after a load), 0 moves (no rate at a
  six-character edge came up; "10.00K" is no wider than the slot, measured
  above); the foe slots, 23 to 28 monsters through the front slot and 7 to
  14 through the others, one drawn box per part (name, HP bar, action bar,
  last action) in every slot, 27 to 35 picture sizes in the front slot; the
  buff line 85 to 100 pairs of samples with the same list (10 or 11 list
  changes), 0 moves. With two longer buffs seeded into the open fight: 0
  moves per theme on both builds (78 to 85 pairs, through "(1m 10s)" to
  "(1m 9s)", "(10s)" to "(9s)" and "(1m 0s)" to "(60s)" to "(59s)"),
  against 9 per theme on main. Moved: 346 to 358 boxes per theme with the
  art, 33 to 361 without, all on the Location panel at a change of place
  (the list under "Not held, named"): the knockout windows (170 to 182;
  main 172 to 184, the two fewer the held stay button and the box after it;
  most are the Ascent panel's parts moving with the Activities row; in Iron
  Threshold without the art the row did not wrap, 6 and 18) and the walks
  (3: the panel's box height, the Stations row's first element); U9b's
  screens and U9c's runs moved the same 3 boxes in 4 of their windows over
  the ten theme and build runs, and nothing else. The totals are above
  U9c's (18 to 30 per theme) because U9d samples the Location panel through
  a knockout cycle. Offset-only differences: the hunt label's 1 px of U9c
  (a disabled button's filter). A Brood Queen (1.3) staged in the open fight
  by a seed patch: its bars at the slot's size and place (the HP bar at y 89
  of the stage against 79 on main, 132 px wide against 172), the picture's
  top at the last-action line's foot; the second slot's name, drawn under
  the queen's bars on main, is clear. Hit-tests: elementFromPoint at the
  centre and four inset corners of each control U9d changed: Cancel journey
  (three rounds in a walk), the stay button (both labels), the rate chip's
  card trigger (three rounds), each foe's card trigger (three rounds).
  Cancel journey, the stay button and the rate chip 0 covered in every theme
  on both builds. The foe triggers: the second slot's lower corners lie
  under the front foe's picture at 1 to 5 points per theme (16 with the art
  over five themes, 6 without), the same points on main (15): the
  formation's overlap, which U9d does not change (the picture is drawn
  where the old drew it).

### U9e The Location panel at a change of place

- Added 2026-12-01 after U9d. The boxes U9d's sampling found still moving,
  all on the Location panel when the place changes (main the same), and the
  buff line U9d left unheld.
- Old sources: `panels/LocationPanel.svelte` 82 to 89 (`STRIP_MIN`,
  `standingH`), 252 to 362 (the strip above the map), 372 to 375 and 756
  (the destination preview while walking; the Ascent panel in the standing
  branch), 556 to 590 (the Workbenches), `panels/DestinationPreview.svelte`
  72 to 85 (an activity queued for arrival), `StationsRow.svelte` 44 to 70
  and 197 to 204, `lib/navigation.ts` 227 to 233 (`legTime`) and 419 to 440
  (`stations`: the route from where the player stands),
  `panels/CombatPanel.svelte` 1141 to 1147 (the buff line).
- Rebuild: `world/LocationPanel.svelte`, `atlas/AscentPanel.svelte`,
  `stations/StationsRow.svelte`, `tests/reservedBoxes.test.ts`,
  `tests/workbenches.test.ts`, `tests/tutorialScreen.test.ts`.
- The comparison. Each line: the old build, the rebuild before U9e, the mark.
  1. The Activities row. Old: the activity buttons stood in a strip above
     the map, at least 62 px tall (`STRIP_MIN`, one row beside the bars);
     the walking strip ("Traveling to X" and the leg's bar) kept the height
     of the strip it replaced (`standingH`), so a walk's start moved nothing;
     a place with more buttons than one row took a taller strip, and the map
     and everything under it moved at the arrival. The activities to queue
     for the arrival stood in the destination preview, under the map.
     Before: the row under the map, its height its content's. Measured over
     all 200 places in content at 1,440 px in gothic: one row (44 px) at 194
     places; Hamlet Square 96, the Mountain Base 148, the Forges and the
     Quay 126.6 (crafts, each two lines), Kystel's Anvil 261.1 (two
     activities and eight crafts), the Workshop on floor 15 59.3; walking,
     "On arrival at X:" and X's activities, one row at 192 places, up to
     200 px (the Anvil). Dark, light and parchment: one row at 193 places,
     the Forges 191.7, the Anvil 258.3; Iron Threshold: 37.6 px a row, the
     Anvil 241.6. Every arrival or departure between two heights moved the
     Ascent panel and what follows it (U9d: 52 px in its knockout cycle).
     Ported: a box two button rows tall (U8's button unit, `--act-h`: 96 px
     in gothic, dark, light and parchment, 83.2 in Iron Threshold) at every
     place, standing or walking. A taller row scrolls inside the box, as
     the description above it does: standing at the Anvil, the Mountain
     Base, the Forges and the Quay, walking to the Anvil or the Base (the
     Forges too in Iron Threshold, dark, light and parchment). The box
     scrolls only while its row is taller, so it clips nothing that fits
     (floor 0's pointer draws its ring 12 px past the button). It reaches
     past the card's content by a ring's reach with as much padding: the
     buttons keep their place and a focus ring is not cut. The row fills
     the box, its lines from the top. A new place starts the box at its
     top.
  2. The panel's height on a walk. Old: the place's sections (the place,
     its people, the Workbenches, the crafts, the Ascent panel) were drawn
     only while standing; the destination preview took their place while
     walking, so everything under the map changed at both ends of a walk.
     Before: the Workbenches and the Ascent panel go while walking (the old
     rule; the world view has no tower then) and come back on arrival. On
     floor 17 the panel went from 1,671 px to 1,045 at every departure in
     gothic (from 1,977 leaving Kystel's Anvil; the Ascent panel is 562 px),
     so a page scrolled down to it jumped. U9d named the Workbenches; on
     its floor 17 walks the change was the Ascent panel's (the Hamlet Gates
     has no bench). Ported: both still hide while walking; their room is
     kept. Each remembers what it drew while the player last stood (page
     memory, not game state) and draws it walking with `visibility: hidden`
     and `inert`. On arrival the new place's sections take their place. The
     memory lasts while the panel is on screen: a panel opened, or a page
     loaded, during a walk keeps no room.
  3. A station's Go button. Old: "what · place" and the route time from
     where the player stands (`legTime`) with the marks " ⚔️" (no retreat on
     arrival) and " ⤵" (a one-way road), in a button that hugged its text;
     the width changed at every place. Before: the same; over the U9e walks
     on main a station's width ranged over up to 5 px with the place
     (Malgeri Peak's 230 to 233 px in gothic, at "16 s" and "7.3 s"). Ported:
     the time and its marks in a `Figure` with the sizers "8.8 s ⚔️ ⤵" and
     "8m 88s ⚔️ ⤵", at the slot's end, in tabular figures: every route under
     ten minutes with either mark or both. The longest route in content is
     100.4 s (the cell on floor 0 to the Hamlet Gates, the fight17 seed's
     state with every place discovered; 92 s on a new game with every place
     discovered); a test holds every route from every place under ten
     minutes.
  4. The Stations row's first element after the return. Old: the same
     ("Stations" standing, "Stations open on arrival." walking). Before: two
     elements at one x (1,059 px in gothic), which the sampler reads as one
     box by its index in the row. Kept: nothing the player sees moves. The
     same holds without a return: "Back" standing, the note walking, both at
     the row's start.
  5. The buff line. Old: drawn only while a buff ran, each buff as wide as
     its text; one that ended moved the ones after it. Before: U9d's two-row
     line and countdown slots; a buff that ends moves the buffs after it.
     Left as is: every hold costs something the player would see (the
     options under "Not held, named").
- Differences kept, for the user to confirm:
  - The Activities box is two button rows tall at every place: under a
    one-row place (193 or 194 of 200 by theme) one row of room stays empty
    (52 px in gothic, dark, light and parchment, 45.6 in Iron Threshold). At
    the four places above, and walking to the Anvil or the Base, the rest
    of the row is reached by scrolling the box.
  - Walking, the Workbenches and the Ascent panel of the place left keep
    their room, not drawn: empty room at the panel's end until the arrival
    (the Ascent panel's 562 px in gothic on floor 17, and the Workbenches'
    141 px leaving Kystel's Anvil).
  - A station's button keeps room for "8m 88s ⚔️ ⤵" after its name, the
    time at the room's end: each button is 45 to 49 px wider in gothic, 43
    to 50 in Iron Threshold and 50 to 53 in dark, light and parchment
    (Malgeri Peak's 279 px in gothic), so the row shows fewer stations
    before it scrolls.
- Not held, named:
  - The buff line (U9d's): a buff that ends moves the buffs after it to
    the left by its width, and one on the second row comes up to the first
    (measured with an 8 s Mend seeded ahead of a 60 s Ward: 106 px in
    gothic, 110 in Iron Threshold, 116 in dark, light and parchment; 108 to
    120 without the art). Every hold costs something the player
    would see: (a) the ended buff's place left empty until a new buff takes
    it (a gap; the line no longer reads in the order of casting); (b) a
    fixed place per buff for the fight, by first cast (a gap until it is
    cast again); (c) the line in order of time left, so the next to end is
    always last (a cast moves the buffs after its place instead); (d) an
    ended buff kept at "(0s)" until the fight ends (a buff that no longer
    runs is shown, and the two rows fill sooner). Left as is, for the user
    to place.
  - The Stations row's list changes with the place and with the knockout
    return. The place where the player stands is not listed and "Back" is
    the newest other place, so after a change of place the stations after
    the first can stand at other x positions (32 px in gothic between the
    Mountain Base and Hamlet Square). While a knockout return is in flight
    its line and button stand first; when it ends, the stations move to the
    row's start (664 px in gothic). Each station keeps its own width.
    Holding their places would need one width for every station (the widest
    "what · place" in content, or a label cut short).
  - At an arrival at, or a departure from, a ladder place with Workbenches
    (the Hall and the Workshop on floor 15, Kystel's Anvil on floor 17), the
    Ascent panel under them moves by their height (141 px in gothic, 133 in
    Iron Threshold, 140 in dark, light and parchment) and the panel's height
    changes (1,671 to 1,812 px in gothic). 15 places in content have
    Workbenches; these three are the ones on the ladder. Options: the
    Workbenches under the Ascent panel (nothing under them moves; at those
    three places the benches stand under the ladder's 562 px), their room at
    every ladder place (141 px empty at the other floor places), or as now.
  - The panel's own height follows the place's sections: the Ascent panel
    only on the ladder, the Workbenches where benches stand. Holding it
    would keep both sections' room at every place.
  - A panel opened, or a page loaded, during a walk keeps no room: on
    arrival the place's sections come and the panel grows (in the build
    without the art, U9b's World screen opened during a knockout return in
    every theme: 1,097 to 1,689 px in gothic).
  - The Activities row's own box inside the Activities box where it is
    taller and scrolls: nothing outside the box moves.
- Measurement: as U9d (a box counts as moved when its offsets and its
  sub-pixel rect both change), plus named boxes for U9e: the panel's box,
  the Activities box and its row, the Workbenches and the Ascent panel
  (drawn or kept), and each station's button by its place, each against its
  first sample in a theme with the range of its place and size. A box the
  sampler finds by its index under a parent (the Ascent panel after the
  Workbenches) shows a move as a box appearing; the named boxes count it.
- The browser check (Edge headless, its own profile, 1,440 x 900), all five
  themes: the dev server (5602, `--strictPort`), the build without
  `src/assets/licensed/` (5603, `vite preview --strictPort` of a worktree of
  the branch, no font or image in its `dist`), and main for the before of
  the new walks (5604, a worktree of `6eab471` with the art copied in). Box
  sampling every 200 ms over U9b's six screens on its two seeds, U9c's runs,
  U9d's runs and U9e's: four walks on floor 17 between places whose
  Activities rows differ, one of them with a workbench (the Hamlet Gates,
  Kystel's Anvil, the Mountain Base, Hamlet Square, then the Gates again),
  each window from 1.2 s before the walk is asked on the map card to 3 s
  after the arrival, the Location panel in view. 38 windows a theme; 1,820
  to 1,850 samples of 864 to 875 boxes a theme with the art, 1,860 to 1,883
  of 846 to 848 without. Per box, the same in every theme on both builds:
  the Activities box 602 to 629 samples, 15 places and states, 0 moves, one
  place and size (104 px at y 1,156 in gothic, dark, light and parchment;
  91 px in Iron Threshold); the Workbenches kept through the walk from the
  Anvil 51 to 54 samples, 0 moves; the Ascent panel and the panel's height
  only at the arrival at, or the departure from, the Anvil (two moves a
  theme each); each station one width at every place, over up to five
  times (Malgeri Peak 279 px in gothic), its place moving only with the
  list; the Stations row's first element after the return 232 to 244
  samples, the caption and the note at one x; the
  buff line 91 to 96 pairs of samples with the same list and 10 or 11 list
  changes, 0 moves (no buff ended there with one after it; the seeded case
  under "Not held, named"). Moved: 71, 72, 71, 43 and 71 boxes per theme
  with the art (gothic, Iron Threshold, dark, light, parchment), 74, 73, 73,
  74 and 74 without: the Stations row's caption and note at one index (11
  or 12), the stations after a change of the list (37; 18 in light with the
  art, where the return did not end in its window), the panel's box (4; 6
  without the art, where U9b's World screen opened during a knockout
  return). U9d's final run on its branch: 346 to 358 per theme with the
  art, 33 to 361 without, over 34 windows. The U9e walks alone: 375 moved
  boxes per theme on main, 39 on the branch. Offset only: the hunt label's
  1 px of U9c. Named boxes outside U9e's that move in consecutive samples,
  as on U9d's final run: a condition's rows when one above comes or goes
  (U9b), the stage line's place pill, the name's own run of text (U9b).
  Hit-tests: elementFromPoint at the centre and four inset corners of
  every control U9e changed, each scrolled into view (the Activities box
  scrolls at the Anvil): the activity and "On arrival" buttons, the bench
  buttons, the Ascent panel's controls and the stations, standing at the
  Hamlet Gates, walking to the Anvil, standing there, walking to the
  Mountain Base and standing there: 67 controls and 330 to 335 points per
  theme on each build, 0 covered; walking, the kept Workbenches and Ascent
  panel's 17 controls take no click and are inert. A corner point sits
  2 px in plus 30 % of the control's corner radius: dark, light and
  parchment round controls by 6 px, and a point 2 px in from a corner
  falls outside the snapped curve (measured at "Show in map": 3 px in hits
  the button).

### U9f No box moves with the state

- Added 2026-12-02 after U9e. The user's word on 2026-12-01: "I don't want
  any jumps, so fix those." The boxes U9e left moving (its "Not held,
  named"), the two U9d's and U9e's sampling named outside their ports (a
  condition's rows, the stage line's place pill), and two cases no earlier
  run reached: a buff countdown of 100 minutes or more, and a World panel
  opened during a walk. A box held still costs room kept empty, a box that
  scrolls, or a label cut short; each cost is listed below for the user to
  confirm. What is drawn and what is hidden follow the old rules; only room
  is kept.
- Old sources: `panels/CombatPanel.svelte` 1141 to 1147 (the buff line) and
  `lib/format.ts` 172 (`ticksToTime`), `panels/ResourceBars.svelte` 482 to
  507 (the conditions on the rail), `lib/BattleStage.svelte` 260 to 268 (the
  stage's top line) and 330 to 333 (a foe's chips), `StationsRow.svelte` 44
  to 70 and 197 to 204, `panels/LocationPanel.svelte` 556 to 590 and 756
  (the Workbenches; the Ascent panel).
- Rebuild: `src/ui/slots.ts` (new), `combat/ActiveSkills.svelte`,
  `statuses/StatusList.svelte`, `src/ui/Vitals.svelte`,
  `combat/BattleStage.svelte`, `stations/StationsRow.svelte`,
  `atlas/GoButton.svelte`, `world/LocationPanel.svelte`,
  `atlas/AscentPanel.svelte`, `atlas/standing.svelte.ts` (new),
  `tests/slots.test.ts` (new), `tests/reservedBoxes.test.ts`.
- The slot rule (`src/ui/slots.ts`), for a list whose items come and go: an
  item keeps its slot while it lasts; one that ends leaves its slot empty; a
  new item takes the first empty slot, else a new slot at the end; the slots
  reset when the list empties. The slots do not read in the list's order: an
  item that fills a gap stands before items that came earlier. Page memory,
  not game state. `IdSlots` keys an item by its id (a condition, a
  station's place). `TimedSlots` keys the fight's buffs, which have no id:
  the engine pushes a cast at the list's end and drops an ended buff in
  place, every buff one tick lower each tick (`combat/engine.ts`), so between
  two looks the buffs still there stand first, in their order, all lower by
  one count of ticks; the page takes the smallest count that explains the
  whole list.
- The comparison. Each line: the old build, the rebuild before U9f, the mark.
  1. The buff line. Old: drawn only while a buff ran, the buffs in the
     fight's order, each as wide as its text; one that ended moved the buffs
     after it. Before (U9d): a box two lines high, there with no buff too,
     the buffs side by side, each countdown in a slot as wide as "(88m 88s)";
     a buff that ended moved the buffs after it left by its width (106 px in
     gothic, 110 in Iron Threshold, 116 in dark, light and parchment, with an
     8 s Mend ahead of a 60 s Ward), and one on the second line came up.
     Ported: one buff to a row, in a box two rows high (the same height as
     before: 36.4 px, 33.6 in Iron Threshold), each buff in its slot
     (`TimedSlots`): one that ends leaves its row empty until a new buff
     takes it; a new buff with no empty row takes a row at the end; rows
     past the second scroll inside the box, its scrollbar's gutter always
     kept, so a third buff narrows no row. A row cuts its name at the box's
     width.
  2. A buff's countdown. Old: `ticksToTime`, as wide as its text. Before:
     the slot as wide as "(88m 88s)"; a countdown of 100 minutes or more is
     wider, so the slot widened at the hundredth minute and moved the buffs
     after it. Content casts buffs that long: an arcane Ward of three words
     lasts 108 minutes, one of the longest legal sentence (eight words)
     18,260,173 minutes 43 seconds, a technique at rung 15 with the Lasting
     fork 163 minutes 50 seconds. Ported: `BUFF_WIDEST` is "(88888888m
     88s)"; a test holds every count up to 99,999,999 minutes and the
     longest buffs in content in it.
  3. The Workbenches and the Ascent panel. Old: the place's sections while
     standing, the Workbenches above the place's other sections, the Ascent
     panel at the panel's end. Before (U9e): the same order; at an arrival
     at, or a departure from, a ladder place with Workbenches (the Hall and
     the Workshop on floor 15, Kystel's Anvil on floor 17) the Ascent panel
     under them moved by their height (141 px in gothic, 133 in Iron
     Threshold, 140 in dark, light and parchment). Ported: the Ascent panel
     is the first of the place's sections, under the Activities card; the
     Shadow clones' row, the Sea and Festival readouts and the Sky readout
     follow it; the Workbenches close the panel. Benches that come or go
     move no box: nothing is drawn under them.
  4. The panel's end at a change of place. Old and before: the panel's
     height follows its sections. With the Workbenches last (line 3), a
     frame scrolled to the panel's end lost their height at an arrival from
     a bench place, its scroll was pulled back by it, and every box in view
     was drawn lower (141 px in gothic, the Anvil to Hamlet Square). Ported:
     before a change of place reaches the page the panel takes its height as
     its least height; the room left empty at its end goes back once that
     cannot pull the frame's scroll back: at once when the frame does not
     reach it, else as the player scrolls up from the end.
  5. A panel opened during a walk. Old: the destination preview while
     walking, none of the place's sections. Before (U9e): the Workbenches
     and the Ascent panel kept the room of the place left while walking,
     from a memory kept while the panel was on screen: a panel opened during
     a walk kept no room, and at the arrival the sections came and the panel
     grew (1,097 to 1,689 px in gothic without the art, U9b's World screen
     opened during a knockout return). Ported: where the player last stood
     is recorded at every publish from the page's start, the panel on screen
     or not (`atlas/standing.svelte.ts`, started by the Location panel's
     module script with the page's `viewOf`; a system's `.ts` file does not
     import the UI). A panel opened during a walk keeps the room of the
     place's sections.
  6. The Stations row. Old: one line: the knockout return's line and
     button, then the stations newest first, each as wide as its label,
     "Back" the newest. Before (U9e): the same line, 42 px tall; a change of
     place moved the stations after the first (32 px in gothic between the
     Mountain Base and Hamlet Square), and the end of a return moved them to
     the row's start (664 px). Ported: two lines of fixed height, 68 px: the
     first holds the return in flight, else the caption "Stations"; the
     second the stations, each in a slot half the line wide (345 px in
     gothic, dark, light and parchment, 337 in Iron Threshold, 343 there
     without the art), its label
     cut at the slot's end (the whole label is its title), its time at the
     button's end. A station keeps its slot while it is listed (`IdSlots`,
     by its place); one that leaves the list leaves its slot empty until a
     new station takes it. "Back" is a tag inside the newest station's
     button. Walking, the slots keep their room, laid out and not drawn
     (inert), the note "Stations open on arrival." over it. A refused press
     prints its reason after the slots (`GoButton`'s `onrefuse`).
  7. The conditions. Old: on the rail, a row of chips as wide as their
     names, drawn while a condition is held; a foe's chips centred under its
     bars. Before: the Character panel's list (a box 250 px tall that
     scrolls) with rows as tall as their facts (103.8 to 126 px in gothic
     for four conditions), so a condition that ended moved the rows under it
     (named by U9b); the rail's row one line 24 px tall, chips as wide as
     their text, the ones that did not fit cut at the side, so a chip that
     ended moved the chips after it; a foe's icons centred, so one that came
     or went moved the others by half its width. Ported: the three by the
     slot rule (`IdSlots`, by the condition's id). The list: every row one
     height (85.9 px in gothic, 77.8 in Iron Threshold, 85.2 in dark, light
     and parchment): the name line, the dose line and two lines of facts,
     cut after the second with an ellipsis (the chip on the rail opens the
     whole card); the box keeps its scrollbar's gutter. The rail: chips of
     one width, two to a line (144 px; 136 in Iron Threshold), in a box one
     line high (28 px) that scrolls a line at a time, its gutter kept; a
     name is cut at its chip's width, and the stack count has a slot of its
     own ("×888"). A foe's icons start at the plate's start, a gap as wide as
     an icon where one ended.
  8. The stage line's place pill. Old: the place's icon and name in a pill
     as wide as its text. Before (U9b): the pill in a slot half the line
     wide, as wide as its label, so a walk to a place with another name
     changed its width (121.6 px for "👑 The Hamlet Gates" in gothic).
     Ported: the label in a `Figure` whose sizers are every place's label,
     at its start: the pill is as wide as the widest label in content at
     every place (157.8 px in gothic, 178.3 in Iron Threshold, 175.1 in dark,
     light and parchment; 175.1 to 176.3 without the art), inside its slot
     (340 px; 332 in Iron Threshold).
- Differences kept, for the user to confirm:
  - The buff box shows two buffs; a third and more scroll inside it (before:
    as many as two lines of the box held side by side). The rows read in
    the order of their slots, not of casting; an ended buff's row stays
    empty until a new buff takes it. Each row keeps room for "(88888888m
    88s)" after the name; a long name is cut with an ellipsis. The
    scrollbar's gutter is kept: where the browser draws scrollbars, every
    row is narrower by it.
  - The condition list: every row one height; a condition with more than
    two lines of facts shows two, the second cut with an ellipsis; one with
    fewer leaves room empty. The rows read in slot order, not strongest
    first; an ended condition's row stays empty until a new one takes it.
    The gutter is kept.
  - The rail's conditions: two chips to a line in a box one line high; the
    third and more scroll a line at a time (before: as many as the line
    held, the rest cut at the side). A long name is cut at its chip's width;
    every chip keeps room for a stack count. The box is 28 px tall, 4 px
    taller than before. Slot order and empty slots as in the list.
  - A foe's condition icons start at the plate's start (the old centred
    them), with a gap where one ended until a new one takes it.
  - The place pill is as wide as the widest place's label at every place: a
    short name leaves the rest of the pill empty.
  - The Ascent panel is the first of the place's sections (the old drew it
    at the panel's end); the Shadow clones' row, the Sea, Festival and Sky
    readouts stand under it; the Workbenches close the panel (the old drew
    them above the place's other sections).
  - After an arrival at a place with fewer sections than the place left,
    the panel keeps the difference as empty room at its end until it cannot
    pull the frame's scroll back.
  - The Stations row is two lines, 68 px, 26 px taller than before: the
    first holds the return or the caption. Each station has a slot half the
    line wide: two show, the rest scroll; a label longer than its slot is
    cut (its title holds it whole). The slots read in slot order, not
    newest first; "Back" is a tag inside the newest station's button; a
    slot stays empty until a new station takes it. A refusal's note stands
    after the slots.
- Not held, named:
  - A page loaded during a walk keeps no room: the record starts with the
    page and holds nothing until the player stands. At the arrival the
    place's sections come under the Activities card and the panel grows at
    its end (1,123 to 1,838 px in gothic, Hamlet Square to Kystel's Anvil;
    nothing was drawn under them, so no drawn box moved). A section under
    the Ascent panel drawn during such a walk (the Shadow clones' row, the
    Sea, Festival or Sky readout, each by its own view) would move down by
    the Ascent panel's height at that arrival; not sampled with one drawn.
  - The sections between the Ascent panel and the Workbenches (the Shadow
    clones' row, the Sea, Festival and Sky readouts) keep their own
    heights: one that changes height with the state moves the Workbenches
    under it. Not sampled in a state where one changes.
- Measurement: as U9e (a box counts as moved when its offsets and its
  sub-pixel rect both change; named boxes against their first sample in a
  theme), plus named boxes for U9f: the buff box's rows by slot and each
  buff by name, the rail's chips by condition, a foe's icons by name, the
  Stations row's two lines, the return's line and button. A named box moves
  only between two samples in a row that both hold it; one that is gone for
  a sample or more and back elsewhere is counted apart ("again"). The
  frame's scroll and the Activities box's place in the viewport are read
  apart every 150 ms at the arrivals (a clamped scroll moves every box drawn
  and no laid-out offset).
- The browser check (Edge headless, its own profile, 1,440 x 900), all five
  themes: the dev server (5602, `--strictPort`), the build without
  `src/assets/licensed/` (5603, `vite preview --strictPort` of a worktree of
  the branch, no font or image in its `dist`), and U9e for the sizes before
  U9f (5604, a worktree of `7019111` with the art copied in). Box sampling
  every 200 ms over U9e's 38 windows and 13 for U9f: a fight in which a buff
  ends while others run; conditions ending on the Character panel and on
  the Combat panel; walks each way between floor 15's Hall and Workshop,
  the Hall and the Ration Stores, floor 17's Kystel's Anvil and Hamlet
  Square, floor 11's road and quay, the frame scrolled to its end through
  each arrival; the World panel opened during a walk; a page loaded during a
  walk. 51 windows a theme; 2,348 to 2,386 samples of 958 to 963 boxes a
  theme with the art, 2,401 to 2,438 of 945 to 951 without. Moved: 16, 17,
  17, 17 and 16 boxes per theme with the art (gothic, Iron Threshold, dark,
  light, parchment), 20, 19, 20, 19 and 19 without (U9e: 43 to 74 over 38
  windows). Each one:
  - 16 in every theme on both builds: the Location panel's box and its
    holder, two a window, in the 8 windows whose change of place changes
    the panel's height (U9e's walks to Kystel's Anvil and to the Mountain
    Base, the four walks between a bench place and the Ration Stores or
    Hamlet Square, the World panel opened during a walk, the page loaded
    during a walk). Their top stays and their end moves; nothing is drawn
    after them and no border or background marks the end.
  - 1 with the art in Iron Threshold, dark and light, without it in gothic
    and dark: the Stations row's caption at the end of a knockout return,
    "Return" giving way to "Stations" at one x (48 to 59 px wide in gothic);
    the return's line and button go with the return, so nothing stands
    after it.
  - 3 without the art in every theme: the countdown of the second buff row
    (its `Figure` and the two boxes in it) where one buff ended and another
    took the row between two samples; a countdown stands after its buff's
    name. By name no buff moved: 168 to 177 pairs of samples with the same
    list a theme, 16 or 17 list changes, 0 moves.
- The frame watch, through the eight arrivals with the frame scrolled to
  its end, every theme on both builds: the frame's scroll and the
  Activities box's place in the viewport did not change; at the two
  arrivals at a bench place from a place without benches only the scroll
  height grew (gothic: 1,786 to 1,927 px at the Hall, 1,713 to 1,854 at
  the Anvil). The World panel opened during a walk kept the room of the
  Workbenches and the Ascent panel in every theme; the page loaded during a
  walk kept none (above, "Not held, named").
- Named boxes in consecutive samples: the stage's foes 0 moves (505 to 573
  samples of the first foe a theme); the Stations row's two lines one place
  and size; each station one width at every place (345 px in gothic), 0
  moves; the Location panel's height and the Activities row inside its box
  (the box 0 moves), as above; one rail chip in Iron Threshold with the
  art, Buffeted, from the second slot to the first with its stack count
  gone: the list emptied and the condition was cast again between two
  samples (9 more such returns counted as "again"). Offset only: the hunt
  label's 1 px of U9c.
- Hit-tests: elementFromPoint at the centre and four inset corners of every
  control U9f changed, each scrolled into view: the activity, bench and
  Ascent panel controls, the stations, the stay button and the rail's
  condition chips, in a fight with four conditions, standing at the Hall,
  walking to the Workshop, arrived, standing at the Anvil, walking to Hamlet
  Square, arrived, and during a knockout return: 109 controls and 545
  points a theme on each build, 0 covered; walking, the kept room's 28
  controls (Workbenches, Ascent panel, stations) take no click and are
  inert. U9e's rounds on the branch: 73 controls and 360 to 365 points a
  theme, 0 covered, 27 kept controls inert. The game is paused during floor
  15's walks of 0.9 s: without the pause the arrival came during the check
  on the build without the art and drew the kept controls back (5 points
  refused), a race of the harness.

### U9g A page loaded during a walk, the sections under the Ascent panel

- Added 2026-12-02 after U9f. The user's word on 2026-12-01: "I don't want
  any jumps, so fix those." U9f's two "Not held, named" (a page loaded
  during a walk; the sections between the Ascent panel and the Workbenches)
  and what U9f did not check (drawn scrollbars, keyboard focus in the boxes
  U9e and U9f made scroll, the Location panel's end). A box held still
  costs room kept empty, a box that scrolls, or a label cut short; each
  cost is listed below for the user to confirm. What is drawn and what is
  hidden follow the old rules; only room is kept.
- Old sources: `panels/LocationPanel.svelte` 280 to 304 (the clone buttons
  after each gathering or job button, and the "Here" line, in the standing
  strip), 367 to 375 (the map card, the Festival panel, the destination
  preview while walking) and 391 (the Sea panel in the place's card);
  `panels/FestivalPanel.svelte` 69 to 145; `panels/SeaPanel.svelte` 48 to
  133; `MapCard.svelte` 468 to 490 (the toggle line, the region switch on a
  line of its own under it); `panels/AscentPanel.svelte` 200 to 205 (the
  forfeit note).
- Rebuild: `atlas/standing.svelte.ts`, `atlas/AscentPanel.svelte`,
  `world/LocationPanel.svelte`, `facet/CloneActivities.svelte`,
  `sea/SeaPanel.svelte`, `sea/SeaReadout.svelte`,
  `festival/FestivalReadout.svelte`, `atlas/MapCard.svelte`,
  `stations/StationsRow.svelte`, `tests/reservedBoxes.test.ts`.
- The comparison. Each line: the old build, the rebuild before U9g, the mark.
  Sizes in gothic.
  1. A page loaded during a walk. Old: walking, the destination preview and
     none of the place's sections, loaded or not; at the arrival the place's
     card and sections came. Before (U9f): the record of where the player
     last stood started with the page and held nothing until the player
     stood; a page loaded during a walk kept no room, and at the arrival the
     place's sections came under the Activities card and the panel grew at
     its end (1,123 to 1,838 px, Hamlet Square to Kystel's Anvil). Ported: a
     walk's first look takes the leg under way's start (the world view's
     spot while walking) unless the record is there already; `standingAt`
     reads that spot's benches and ladder from the published views. Later
     looks during the walk keep it. A page loaded during a walk keeps the
     room of the leg's start's sections, laid out, not drawn, inert, as a
     panel open since the first leg; at the arrival the place's own take it.
  2. The Shadow clones' row. Old: a "Clone" button after each gathering or
     job activity's button and a "Here" line under them, in the standing
     strip; nothing while walking. Before (U9f): a section under the Ascent
     panel, drawn walking too, its buttons wrapping (six at the Mountain
     Base, in two rows): its height followed the place (258 to 154 px, the
     Mountain Base to Hamlet Square) and moved the readouts and Workbenches
     under it. Ported: right under the Activities card, above the Ascent
     panel; the buttons in a box one button row tall at every place ("No
     job or gathering here." in it where none), more scroll inside, the
     gutter kept; the status line one line; walking, kept, not drawn, inert.
  3. The Sea readout. Old: one card in the place's card, standing only: the
     side, crates won, the convoy block at a water, the battery and its
     hold, the port price on the merchants' side. Before (U9f): one card
     under the Ascent panel, drawn walking too; the convoy block came and
     went with the place (458 to 664 px, the Yard to the Roadstead), the
     sign control at a berth (361 to 309 px, the Merchant Berth to the
     Quay); a section drawn under it would have moved with it. Ported: the
     harbor's card (what every harbor place shows: one height for a side),
     then a berth's sign row and a water's convoy card after it, in boxes of
     their own; nothing after them, so their coming and going moves no box;
     walking, kept, not drawn, inert.
  4. The harbor card's side words at a berth's sign press. Old
     (`panels/SeaPanel.svelte` 51 to 65): the side's words alone under the
     side's line; when a side was picked the words for none gave way to the
     side's, and the lines under them moved with the change. Before (U9f,
     and on this branch until `24f86d6`): the same; in gothic the words for
     none are one line (18 px) and the merchants' two (36 px): the press
     moved the 9 boxes under them 18 px down (the crates' two lines, the
     battery's heading, its line, its hold and the hold's four items), the
     card 309.5 to 457.8 px. Ported: the side's words in one cell with the
     words for none and every side's, laid out, not drawn, hidden from
     assistive technology: the cell is as tall as the longest at every
     width. At the press the card grows only at its end, by the merchants'
     port price, as the sign row after it goes.
  5. The Festival readout. Old: one card, drawn walking or standing while
     an attempt holds the player: the phase's lines (the dark room's
     counts, the preparation's clock, enter button and the field's preview,
     the royale's field), the door's paragraph last. Before (U9f): one card
     whose height followed the phase (227 to 575 px at the dark room's door,
     575 to 226 px at the royale ride's start, 1,191 px on the field).
     Ported: two boxes. The attempt's card one height in every phase (what
     every phase shows first, then every phase's lines in one cell, only
     the phase's own drawn); after it the preparation's card or the royale
     field's card, none in the dark room, on the climb or at the end;
     nothing after them. The enter row is one line, its note cut at the
     row's end; each section of the field's preview one line, cut (the
     title holds it).
  6. The Ascent panel. Old: at the panel's end, drawn standing; its cards
     as tall as their terms. Before (U9f): first of the place's sections; a
     card that lost a term moved the bands under it and every section after
     the panel (643 to 607 px at the dark room's door: band 6's cards 91 to
     54 px, the bands under them 36 px up). Ported: before a change of the
     ladder's reads reaches the page, each card and band takes its height
     as its least height, while the panel is open, a change of place or of
     floor included; the panel's box too while a section after it is laid
     out. The forfeit note's room stays, not drawn, in the tower it was
     drawn in after the attempt ends. The player's own fold of a band gives
     the room back at once; the panel opened again starts from the ladder's
     own heights.
  7. The Location panel's hold. Before (U9f): the panel's height held as its
     least height at a change of place. Ported: also at a change of the
     festival attempt's phase or its end, and of the harbor side picked at
     a berth (the sign row goes).
  8. The map card's title. Old: the toggle line on its own, the region
     switch under it: a title of another width moved nothing. Before (U9b
     to U9f): the region tabs on the title's line, after it: a ride or walk
     to an area with another name moved them (the title 340 to 256 px, the
     first tab's x 701 to 617). Ported: the title in a slot of one width
     (22rem, at most half the line), cut at its end; the tabs at one x.
  9. The Activities row's dim line. Before (U9e to U9f): "No activity
     here." alone stood at the row's top, "On arrival at" beside the end's
     buttons centred on their line: a walk from the dark room's door to the
     Hall moved it 13 px down. Ported: the row's first line is a button
     tall in every state (a strut of no width).
  10. The boxes that scroll, with a drawn scrollbar and the keyboard
     (U9f's unchecked): the Stations row's drawn scrollbar (10 px in Edge on
     Windows) stood 2 px under the buttons and cut the bottom of every
     focus ring, and the first station's ring had no room at the row's
     start (4 px cut). Ported: under the buttons a ring's reach and a thin
     scrollbar's room (the row 70 px, 2 px taller); the box reaches a ring's
     reach past the row's start with as much padding. The Activities box in
     Iron Threshold: a button is not a whole number of pixels tall, and a
     focused button scrolled into view lost 0.6 px of its ring; the scroll
     padding is a pixel past the ring's reach.
  11. The Sky readout. Old: the forecast in the header weather chip's card.
     Before and ported: drawn at phone width only (U8b); at desktop width it
     is not laid out, takes no room and moves nothing. Its phone width is
     U10's (D3).
- Differences kept, for the user to confirm:
  - A page loaded during a walk keeps the room of the leg under way's
    start, not of the place the walk began at (the page did not see it).
  - The Shadow clones' row stands above the Ascent panel, one button row
    tall: at the Mountain Base the six buttons scroll inside it; where a
    place has none, "No job or gathering here." fills the row. The gutter is
    kept: where the browser draws scrollbars the row is narrower by it.
  - The Sea readout is up to three boxes: the harbor's card, then a berth's
    sign row or a water's convoy card (the old drew the convoy block above
    the battery, in one card).
  - The harbor card's side words keep the room of the longest of the five
    (36 px in gothic at 1,440 px, 50 to 55 px in the other themes and
    without the art): the words for none and a shorter side's leave room
    empty under them (18 px in gothic for the words for none).
  - The Festival readout is two cards; the attempt's card keeps the room of
    its tallest phase, empty in a shorter one; the enter row's note and each
    section of the field's preview are cut at one line (the title holds
    the whole text).
  - The Ascent panel: a card or band that loses a term keeps its room,
    empty, while the panel is open; so does the forfeit note's room after
    an attempt ends; the panel's box keeps its height while a section after
    it is laid out. The room goes back when the panel is opened again.
  - The map's title stands in a slot of 22rem (at most half the line): a
    short title leaves room empty, a longer one is cut at the slot's end.
  - "No activity here." stands 13 px lower than before, centred on a
    button's line.
  - The Stations row is 70 px, 2 px taller than U9f's.
  - The frame's scrollbar thumb changes length when the Location panel's
    held room at its end goes back (no box moves).
- Not held, named:
  - A box that grows still moves the boxes after it. In the Ascent panel a
    card that gains a term (the festival's refusal or forfeit words at the
    attempt's start in the dark room, a lockout's line after a lost
    attempt, a floor's clear terms when it opens) or the forfeit note at
    the attempt's start moves the bands under it and the sections after the
    panel. Not sampled in a state where one comes. Holding it needs every
    card at the height of its longest term list, or cards of one height
    whose terms scroll.
  - An arrival at a place with no ladder, or with another tower's: the
    Ascent panel goes or changes and the sections under it take its place.
    Not sampled.
- Measurement: as U9f (a box counts as moved when its offsets and its
  sub-pixel rect both change; named boxes against their first sample in a
  theme), with every moved box listed and sorted: place (its start moved),
  size only (its start kept, its end moved), empty (no area before or
  after: a box that came or went). Boxes laid out and not drawn (the room
  kept during a walk) are not counted.
- The browser check (Edge headless, its own profile, 1,440 x 900), all five
  themes: the dev server (5602, `--strictPort`) and the build without
  `src/assets/licensed/` (5603, `vite preview --strictPort` of a worktree of
  the branch, no font or image in its `dist`). Box sampling every 200 ms
  over U9f's 51 windows and 16 for U9g at `8cdab1f`: the dark room's last
  wave won, with the clone row and without (the door opens, the Festival
  readout turns to the preparation); from the dark room's door to the
  Hall; the climb into the royale from the readout's button to the field;
  walks each way between floor 15's Hall and Ration Stores (the clone row
  and the Festival readout in the preparation), floor 11's Merchant Berth
  and Quay, one way from the Yard to the Roadstead, the Roadstead to the
  Quay and floor 17's Mountain Base to Hamlet Square (the clone row); a
  page loaded during four walks (the Ration Stores to the Hall, the Quay
  to the Roadstead, Hamlet Square to Kystel's Anvil, the Merchant Berth to
  the Quay); a berth's sign press (its window in this run ended at the
  press: below). 67 windows a theme; 2,899 to 2,917 samples of 947 to 952
  boxes a theme with the art, 2,953 to 2,985 of 936 or 937 without.
  Moved: 103 or 104 drawn boxes a theme with the art, 105 or 106 without.
  None changed place but U9f's countdown of the second
  buff row without the art (2 a theme: a buff ended and another took the
  row between two samples; by name no buff moved, 169 to 179 pairs of
  samples with the same list a theme, 16 or 17 list changes, 0 moves).
  The rest kept their start, every theme on both builds:
  - 42: the Location panel's box and its holder at their end, in the 21
    windows whose change of place, phase or side changes the panel's
    height; nothing is drawn after them.
  - 42: the map column's seven stop rows on floor 6's ladder, in the walks
    between the Merchant Berth and the Quay and the page loaded on one: a
    row's ride time (17 px) goes while the player walks and comes back at
    the arrival, and the row's name box takes its width; the rows keep
    their boxes.
  - 5 or 6: the Stations row's caption, its text's box in the caption's
    slot (355 to 120 px wide in gothic), at a walk's start or end and at
    the end of a knockout return (U9f's).
  - 4: the Activities row's dim line, its text's box ("No activity here."
    against "On arrival at"), from the row's start.
  - 4: the Sea readout's end: a water's convoy card (458 to 686 px in
    gothic, the Yard to the Roadstead and the Roadstead to the Quay), a
    berth's sign row (361 to 309 px, the Merchant Berth to the Quay and
    back); nothing is drawn after them.
  - 3: the Festival readout's end: the preparation's card comes at the
    door (250 to 609 px, with the clone row and without) and goes at the
    royale ride's start; nothing is drawn after it.
  - 2: the map's stop detail: a line at its end comes (36 px) at a ride's
    or a walk's start.
  - 1: the map's title, its box in the slot of one width (340 to 256 px
    at the ride to the arena); the tabs keep their x.
- The sign press, sampled again at `24f86d6` after a harness fix (below),
  all five themes on both builds: 4 boxes changed size a theme, none changed
  place: the harbor card and the readout at their end (gothic with the
  art: the card 328 to 458 px by the merchants' port price, the readout
  380 to 458 px as the sign row goes) and the Location panel's box and
  holder at their end. The side's words' cell kept one height through the
  press in every theme on both builds: 44.4 px in gothic with the art (two
  lines and the cell's margin), 58.4 in Iron Threshold, 62.6 in dark,
  light, parchment and in gothic without the art.
- Floor 11's Sea windows again at `24f86d6` (the four walks and the two
  pages loaded during a walk), all five themes on both builds: the same
  boxes as at `8cdab1f` changed size, none changed place. With no side the
  words for none keep the longest words' room, 18.2 px more in gothic with
  the art (the readout 361 to 380 px at the Merchant Berth, 309 to 328 at
  the Quay, offsets rounded).
- The frame watch, through U9f's eight arrivals with the frame scrolled to
  its end, every theme on both builds: the frame's scroll and the
  Activities box's place in the viewport did not change; at the two
  arrivals at a bench place from a place without (the Hall from the Ration
  Stores, Kystel's Anvil from Hamlet Square) only the scroll height grew
  (gothic with the art: 1,788 to 1,929 px at the Hall, 1,715 to 1,856 at
  the Anvil).
- Drawn scrollbars and keyboard focus (U9f's unchecked): Edge without
  `--hide-scrollbars`, so it draws its 10 px scrollbars, all five themes on
  both builds. Seven boxes that scroll: the Activities box with eight
  buttons and with one row, the Stations row, the clone row's box, the
  fight's buff box, the rail's condition chips, the Character panel's
  condition list. In each: which bar is drawn and its room, as loaded,
  with its items copied until it scrolls, and with one item; then Tab
  through every control in it, the focused control scrolled into view
  inside its box, its focus ring whole on every side (inside the box's
  visible rect, clear of the scrollbar), no box outside it moved. 69 focus
  stops a theme on each build (40 in the copied lists), 0 problems, 0
  moves. The first run's parchment rail had no chip to focus (the fight's
  conditions had ended); run again, 12 stops, 0 problems. Before
  `37a3547`: the Stations row's scrollbar cut 2 px off the bottom of every
  ring and the first station's ring 4 px at the row's start; in Iron
  Threshold the Activities box cut 0.6 px off a ring scrolled into view.
- The Location panel's end (U9f's unchecked): from the panel to the frame
  no border, background, shadow, outline or padding marks the panel's end
  in any theme (the panel and its content none; the body 8 px of padding;
  the frame's own border and inset shadow stand at the frame's edge). The
  held room after the last section shows as the frame's own background.
- Hit-tests: elementFromPoint at the centre and four inset corners of every
  control U9g moved or changed, each scrolled into view (the clone row's
  buttons in their box, the Sea readout's sign and sail controls, the
  Festival readout's controls, the Activities, Workbenches and Ascent panel
  controls, the stations, the map's title toggle and region tabs):
  standing at, walking from (paused) and arrived after the Mountain Base
  to the path, the Roadstead to the Quay, the Hall to the Ration Stores in
  the preparation, the Merchant Berth to the Quay, and on the royale
  field. 195 controls and 970 points a theme on each build, 0 covered;
  walking, the kept room's 51 controls take no click and are inert. U9f's
  rounds on the branch: 130 controls and 650 points a theme, 0 covered, 28
  inert; U9e's: 88 controls and 435 or 440 points, 0 covered, 27 inert.
  At `24f86d6` the U9g rounds again: the same counts, 0 covered, 51 inert,
  every theme on both builds.
- What the sampling found and U9g held: the Ascent panel's least heights
  went back at a change of floor (after the royale's climb the band that
  had lost the dark room's line took its own height; 103 boxes 36 px up;
  `8cdab1f`); the Activities row's dim line moved 13 px on the walk from
  the dark room's door to the Hall (`8cdab1f`); the harbor card's side
  words at a sign press (`24f86d6`, item 4). The harness's sign window
  first stopped at the press (it ended a window on an action's result
  other than a walk's), so the first full runs saw no sample after it;
  fixed, it samples until 3 s after the side shows.
- Not reached in a browser, named: the Ascent panel's growth (a term gained
  at the dark room's attempt start, a lockout's line, a floor's clear
  terms) and an arrival at a place with no ladder or another tower's (both
  under "Not held, named"); the dark room's attempt start (the arrival in
  the dark room), the royale's end (a win, a loss, a knockout, a forfeit)
  and day ten's forced ride; the clone row's status line changing (a clone
  sent, refused or blocked; one line of fixed height); the sail press and
  a convoy leg's end (the convoy card's lines change text at one height);
  a sign press with another side than the merchants (the same cell); the
  phone width (D3), the Sky readout's only width.

### U9h The Ascent panel's growth, the states U9g did not reach

- Added 2026-12-02 after U9g (the user's word on 2026-12-02: "Merge, then
  U9h"). U9g's two "Not held, named" (an Ascent card that gains a term; an
  arrival at a place with no ladder or another tower's) and the seven
  states U9g did not reach in a browser. A box held still costs room kept
  empty, a box that scrolls, or a label cut short; each cost is listed
  below for the user to confirm. What is drawn and what is hidden follow
  the old rules; only room is kept.
- Old sources (`src/ui/` unless named): `panels/AscentPanel.svelte` 37 to
  43 (the fold rule), 107 to 145 (the floor and hub cards: the sub line only
  for a named floor or a hub, "you are here" on the current one), 147 to
  185 (the band block), 199 to 204 (the forfeit note under the ride hint),
  206 to 213 (the line past the top rung, once that rung is cleared), 216
  to 226 (the Foot's card); `lib/ladderView.ts` 52 to 66 (the bands highest
  first "so climbing reads upward", the next band by its name only) and 78
  to 107 (the fold); `src/core/systems/festivalRules.ts` 102
  (`festivalLadder`, the refusals).
- Rebuild: `atlas/AscentPanel.svelte`, `tests/reservedBoxes.test.ts`,
  `tests/desertPanels.test.ts`.
- The comparison. Each line: the old build, the rebuild before U9h, the
  mark. Sizes in gothic at 1,440 px.
  1. A card's terms. Old: each card as tall as its terms: a floor that opens
     gains its clear terms, floors 15 and 16 a lockout's line after a lost
     attempt, floor 16 a refusal of the ride (the dark room's door shut, the
     royale closed) at the attempt's start; counts in proportional figures;
     the sub line only for a named floor or a hub. Before (U9g): the same;
     least heights held what goes, not what comes, so a card that gained a
     term moved the bands under it and the sections after the panel.
     Ported: the card's terms in one cell with every list it can show later
     this run, laid out, not drawn, hidden from assistive technology: on
     floors 15 and 16 the lockout's line at its longest wait; on floor 16
     both refusals (`festivalLadder` refuses floor 16 only; a test walks
     every phase and every place of floors 15 and 16); the sealed line, the
     gate's terms and the clear terms at their widest figures for each
     status still ahead (a status only moves on within a run; a prestige
     starts a run under its dialog and the panel is drawn anew); a band
     hub's gate while it is sealed or gated. The cell is as tall as the
     longest list. The name and the sub line one line each, cut at the
     card's end, the sub line kept when empty; counts in tabular figures.
     Chosen over cards of one height whose terms scroll, which would hide a
     refusal or a lockout's line behind a scroll inside the card.
  2. The forfeit note. Old: under the ride hint, drawn while an attempt
     holds the player. Before (U9g): there, its room kept after the attempt;
     at the attempt's start it came above every band. Ported: at the panel's
     end, after the Foot's card: at the attempt's start only the Festival
     readout, drawn from the same arrival, stands after it.
  3. The line past the top rung. Old: above the bands once floor 20 is
     cleared. Before: the same; at that clear it came above every band.
     Ported: its room kept from the panel's first draw, laid out, not drawn,
     until the clear.
- Differences kept, for the user to confirm:
  - Every floor card keeps the room of the longest list it can still show
    this run: floors 15 and 16 hold the lockout's line, floor 16 the royale's
    refusal, from the first draw (127.1 px against 54.4 px for a cleared
    card and 72.6 px for floor 18 before its clear); a floor not yet open
    holds its gate's and clear terms at their widest. A shorter list leaves
    room empty under it.
  - A floor's or a band hub's name longer than its card is cut at the
    card's end; the sub line is one line, empty where the old had none.
  - The forfeit note stands at the panel's end (the old: under the ride
    hint).
  - The line past the top rung keeps one empty line under the ride hint
    until floor 20 is cleared.
- Not held, named, a question for the user (each hold's cost below):
  - A band's top floor cleared (floors 3, 6, 10, 14, 16, 17): the next band
    comes with its cards and the band after it by its name, both above the
    others: every band and the Foot's card move down (197.2 px at floor 6's
    clear).
  - An arrival in a band the panel drew folded: it opens and the bands under
    it move down (135.1 px at the attempt's start from floor 17, 62.4 px on
    the ride from floor 16 to 17 after a win; in Iron Threshold 110 and 60
    px).
  - An arrival at a city bench place by a route from a ladder place with
    Workbenches (the Hall and the Workshop on floor 15, Kystel's Anvil on
    floor 17; sampled from the Anvil): the Workbenches take the Ascent
    panel's place and go back down on the way back. From the Anvil to the
    Granary Kitchens: 618.5 px in gothic, 631.8 in dark, light and
    parchment, 670.5 in Iron Threshold; on the build without the art 636.7
    in gothic and 577.3 in Iron Threshold. A walk between the Foot and a
    city place moves nothing: the panel ends there. The content has one
    tower: no arrival at another tower's ladder.
  - The holds and their costs, measured in gothic:
    - A band's top floor cleared. (a) The room of every band not yet listed
      kept from the run's start: the bands stand highest first, so that
      room stands empty above the band the player is in, at least 734 px at
      the start (the panel 381.9 px then; 1,115.9 px with every band open at
      floor 20). (b) The bands lowest first, against the old order ("so
      climbing reads upward"): the new band comes under the others, and a
      section after the panel (the Workbenches where the place has them)
      still moves by its height. (c) As now: one move per band's top floor,
      six in a run.
    - A band drawn folded. (a) A folded band keeps its cards' room, not
      drawn: 62.4 px empty at floor 6, 571.7 px at floor 20 (the panel 544.2
      px folded, 1,115.9 px with every band open). (b) No band folded but by
      the player: a change of the old fold rule; at floor 20 the panel is
      1,115.9 px, drawn. (c) As now.
    - A route from a ladder place to a city bench place. (a) The Ascent
      panel's room kept above the Workbenches at the bench places off the
      ladder: 606.5 px empty at a place without a ladder, the case the task
      names for no hold. (b) The Workbenches before the Ascent panel, the
      old order: U9f's move comes back (the panel under the Workbenches
      moves by their height, 141 px in gothic, at the Hall, the Workshop
      and Kystel's Anvil). (c) As now.
- The seven states U9g did not reach, each reached in a browser in all
  five themes on both builds (the dev server by the game's own commands and
  seeded saves; the build by the page's controls and seeded saves; neither
  writes 5600's storage):
  1. The attempt's start in the dark room: a ride to floor 15 from Kystel's
     Anvil (floor 17) and from the Foot, with the clone row and without.
     No card moved; the forfeit note came at the panel's end. On the dev
     server the Vermin Festival band, drawn folded, opened at the arrival
     (named above): 25 boxes in the panel 135 px down (110 in Iron
     Threshold). On the build the harness opens the band in the map's list
     before the ride (Show in map, then the band's group), and nothing
     changed place. The rest changed size only: the panel's end as the
     forfeit note came (44 px in gothic); on the build, where the band was
     drawn open before the ride, a card's first term in that band, which
     changed text in the cell that keeps the room of its longest list (73
     to 36 px); the map's title and stop detail; on the dev server from the
     Foot the map's plan; the Stations row's caption; the Activities row's
     dim line.
  2. The royale's end: a win (the field's last survivor 6 units from the
     player, walking at it), a knockout (level, attributes and hp at 1 as
     the festival tests' `weaken`, the player 40 units from the serpent's
     pool, walking to its centre), a forfeit (a ride to the Foot, pressed
     twice). The knockout and the forfeit are the two ways an attempt is
     lost (`settleExit`). The den's fight opened about 12 s in and the
     knockout left the player at the Foot, "Knocked out. Resting until
     recovered." On the build the forfeit is pressed in the map with the
     game paused for the presses: while the field runs, the map card drops
     a picked row before the next frame (a fault of the map card, not of
     U9h: below). No box changed place at any of the three: the Festival
     readout went and the Location panel and its holder shrank at their
     end (1,285 px in gothic on the dev server); at the knockout and the
     forfeit the map's title and plan changed width (the Foot's region has
     no tower list, so the plan takes the column's width: 486 to 702 px);
     the forfeit note's room stayed in the panel; no card grew with the
     lockout's line. After a win, the ride to floor 17: on the dev server
     the Malgeri Mountains band, drawn folded, opened at the arrival (named
     above: 30 boxes 62 px down, 60 in Iron Threshold); on the build the
     harness opens it in the map's list first, and nothing changed place.
  3. Day ten's forced ride (the preparation's clock 4 s short of its end):
     the ride into the royale field. No box changed place; the Location
     panel, its holder and the Festival readout changed size at their end
     (the field's card came), the Stations row's caption and the
     Activities row's dim line their text's box, and the map's stop detail
     lost its last line.
  4. The clone row's status line (the first clone button pressed at the
     Mountain Base): no box moved.
  5. A sail press on the Roadstead with a leg under way: no box moved; the
     convoy card's lines changed text at one height.
  6. A leg's end and the convoy's last leg's end: no box moved.
  7. A sign press at the Navy, Smugglers' and Privateer berths: the Sea
     readout shrank at its end as the sign row went (380 to 328 px in
     gothic; no port price for those sides); the side's words' cell kept
     its height.
- The browser check (Edge headless, its own profile, 1,440 x 900), all five
  themes: the dev server (5602, `--strictPort`) and the build without
  `src/assets/licensed/` (5603, `vite preview --strictPort` of a worktree
  at `a38d584`, no font or image in its `dist`). Box sampling every 200 ms
  over U9g's 67 windows and 23 for U9h (the four attempt starts; the win,
  the knockout, the forfeit, the win again and the ride to floor 17; day
  ten; the clone row's press; the sail press; the leg's and the convoy's
  end; three sign presses; six walks and routes between the Foot, Kystel's
  Anvil and the Granary's Kitchens and Gate): 90 windows a theme; 5,020 to
  5,091 samples of 521 to 1,294 boxes a theme on the dev server, 5,211 to
  5,224 of 509 to 1,260 on the build. Moved: 305 boxes in every theme on
  the dev server, 151 to 156 a theme on the build (the map's title and the
  Stations row's caption differ by theme).
  - Changed place: only the band that opens at an arrival (named above), on
    the dev server: 130 boxes in five windows (the four attempt starts, the
    ride to floor 17), and 25 that grew or came with it (the band, the
    panel's box, boxes of no area). None on the build.
  - The rest kept their start (dev server / build, a theme):
    - 70 / 74: the Location panel's box and its holder at their end; nothing
      is drawn after them.
    - 18 / 12: the map's plan, its route line and its drawing take the
      column's width where the region shown has no tower list (486 to 702
      px in gothic): the knockout and the forfeit (the field to the Foot),
      the routes between Kystel's Anvil and the Granary Kitchens, and on
      the dev server the attempt starts from the Foot. New with U9h's
      windows; the map shows another region's plan.
    - 12 / 12: the Activities row's dim line, its text's box.
    - 11 / 10 or 11: the Stations row's caption, its text's box in the slot.
    - 10 / 6 in gothic, 10 in the other themes: the map's title in its slot
      of one width.
    - 8 / 8: the map's stop detail, a line at its end.
    - 0 / 8: in the four attempt starts on the build, the Ascent panel's box
      at its end as the forfeit note came, and the card's first term that
      changed text in its kept cell (both in item 1 above). On the dev
      server the band is drawn folded until the arrival: counted with the
      band above.
    - 8 and 1 / 8 and 1: the Sea readout's end and the harbor card's end.
    - 4 / 4: the Festival readout's end.
    - 6 / 6: the Foot's row in the map's column, its ride time going while
      the player walks and back. U9g counted 42 here: Chromium lays out the
      rows of a folded group without drawing them, and U9g's sampler
      counted them; U9h's leaves out what a closed details holds past its
      summary.
    - 2 / 2: the clone row's first button, another place's words (267 to
      247 px in gothic), on the routes between Kystel's Anvil and the
      Granary Kitchens. New with U9h's windows.
  - Not seen by the sampler (a section that goes changes the sibling index
    of the ones after it, so they read as gone and come): the routes between
    Kystel's Anvil and the Granary Kitchens, read from the sections'
    places: the Workbenches' move named above. The walks between the Foot
    and the Kitchens or the Gate: the Ascent panel went or came at the
    panel's end, no section after it.
- The harness, fixed during the final runs: under the load of ten runs the
  page left wrote its save after the next seed (one hit-test round loaded
  the place it left); it now turns off the old page's storage writes
  before it leaves. The build's ride to floor 17 after a win skipped its
  step that opens the band in the map's list, so the row's press missed.
  The build's four attempt starts did not ride: from Kystel's Anvil the map
  card dropped the picked row (the fault below), and the Foot's region shows
  no tower list. The harness now presses Show in map, opens the band's group
  in the map's list and pauses the game for the presses of a ride. The
  build's forfeit, that ride and the attempt starts were sampled again in
  five themes; two attempt starts whose ride did not start (dark and
  parchment, from the Foot) a third time.
- Hit-tests: elementFromPoint at the centre and four inset corners of every
  control of the Ascent panel and of the controls U9e to U9g tested, each
  scrolled into view, every theme on both builds. U9g's rounds (the
  Mountain Base, the Roadstead, the Hall in the preparation, the Merchant
  Berth, the royale field): 195 controls and 970 points a theme on the dev
  server, 193 and 960 on the build (a condition chip ran out first), 0
  covered; walking, the kept room's 51 controls take no click and are
  inert. U9f's rounds, the game paused during the walk: 128 to 130
  controls, 0 covered, 28 inert. U9e's: 88 controls, 435 or 440 points, 0
  covered, 27 inert. Run again after a fault of the harness, then passed:
  U9g's parchment round on the dev server (the load fault above) and U9f's
  gothic round on the build unpaused (the 0.9 s walk ended between a
  summary's visibility test and its point test).
- Found, not fixed (not U9h's): on the royale field the map card drops a
  picked row of its tower list before the next frame, so its ride button
  (the forfeit to the Foot) cannot be reached while the game runs. The
  card clears its pick in an effect that reads `view.spot.id`, and `view`
  is the world's whole view, new while the field runs; the old effect read
  `gs.spot` alone. Paused, the pick holds and "Forfeit · Leave the tower"
  is offered.

### U9i The player's band in a slot, the Workbenches first

- Added 2026-12-02 after U9h: the user's two picks of 2026-12-02 for U9h's
  three questions (U9h, "Not held, named"). Pick 1, for questions 1 and 2
  (a band's top floor cleared; an arrival in a band drawn folded): the band
  of the floor the player is on in a slot as tall as the tallest band,
  every band on a line. Pick 2, for question 3 (a route from a ladder place
  with Workbenches to a city bench place): the Workbenches above the Ascent
  panel, their room kept at every ladder place. The rule stays the user's
  of 2026-12-01: no box the player can see moves with the state. What is
  drawn and what is hidden follow the old rules except where a pick
  changes them. Each cost below is for the user to confirm.
- Old sources (`src/ui/` unless named): `panels/AscentPanel.svelte` 37 to
  43 (the fold rule) and 147 to 185 (the band block: the next band, not
  reached, a section with its name only; every other band a `<details>`
  the player may fold once every floor in it is cleared and the player
  stands in another band; the step line only while open);
  `lib/ladderView.ts` 52 to 66 (the bands highest first, the next band by
  its name only); `panels/LocationPanel.svelte` 561 to 590 (the
  Workbenches, drawn where a bench stands) and 756 (`<AscentPanel />`,
  after the Workbenches).
- Rebuild: `atlas/AscentPanel.svelte`, `world/LocationPanel.svelte`,
  `tests/reservedBoxes.test.ts`.
- The comparison. Each line: the old build, the rebuild before U9i, the
  port. Sizes in gothic at 1,440 px on the dev server.
  1. The bands. Old: every band listed in full drawn, highest first, the
     next band above them by its name only; a band whose floors are all
     cleared folds at the player's click while the player stands in
     another band. A band reached comes above the others; a band folded or
     opened moves every band under it and what follows the panel. Before
     (U9h): the same. A band's top floor cleared moved every band and the
     Foot's card down (197.2 px at floor 6's clear); an arrival in a band
     drawn folded opened it (62.4 to 135.1 px). Ported (pick 1): a slot
     under the ride hint and the line past the top rung shows the band of
     the floor the player stands on or of the band hub here (the old
     `standingBandId`); at the tower's hub (the Foot), the highest band
     listed in full, where the climb goes on. The slot lays out every band
     of the tower in one cell, each with every card it can list this run at
     U9h's kept heights: the band shown drawn, the others laid out, not
     drawn, inert and hidden from assistive technology. The slot is as tall
     as the tallest band, so a band reached or shown moves nothing. Under
     the slot, one line per band in the old order (highest first), 28 px
     tall at a 32 px pitch: a band listed in full is a button with its
     name, its sub line and "n of m cleared", pressed while its band is in
     the slot, the player's own band marked as the location
     (`aria-current`); the next band, not reached, its name on a dim line,
     as the old named it; a band above it a blank line, laid out, not
     drawn, naming nothing. A press on a line shows that band in the slot;
     the next change of place (the panel is not drawn while walking, so
     the player sees it at the arrival) or a press on the player's own
     band's line gives the slot back. A band reached this run turns its
     line into a button and the line above it into the named one: nothing
     is pushed. No band folds in the panel; the map's tower section keeps
     its folds. The ride hint, Show in map, the cards' terms (U9h), the
     Foot's card (under the lines) and the forfeit note (at the panel's
     end) are as before.
  2. The Workbenches. Old: above the Ascent panel (the Workbenches at 561,
     the Ascent panel at 756), drawn where a bench stands. Before (U9f to
     U9h): after the Ascent panel and its readouts, last of the place's
     sections; a route from a ladder place with benches to a city bench
     place moved the Workbenches up 618.5 px in gothic (U9h's question 3).
     Ported (pick 2): above the Ascent panel again, under the clone row. At
     every ladder place (the tower's hub, a band hub, a floor) the heading
     and the lists of the three ladder places with benches (floor 15's Hall
     and Workshop, Kystel's Anvil on floor 17) are laid out in one cell,
     not drawn, inert and without test ids; where benches stand, the
     place's own list is drawn over them; the heading is not drawn where no
     bench stands. The Ascent panel under them stands at one place at
     every ladder place. A city place keeps no room for them; a walk keeps
     the room of the place left (U9e).
- Differences kept, for the user to confirm:
  - The slot's empty room. The slot is as tall as the tallest band laid
    out, so a shorter band leaves room under it. Per band, a page loaded
    at the band's first floor (the lower, middle, upper, harbor, festival,
    aberrant and desert bands; floor 20 cleared): gothic 98.8, 98.8, 18.2,
    0, 0, 54.5, 54.5 and 72.7 px (the aberrant band 36.4 on the build);
    Iron Threshold 93.2, 93.2, 0, 0, 68.8, 102.4, 26 and 59.6 px (the build
    93.2, 93.2, 16.8, 0, 0, 50.4, 50.4 and 67.2); dark, light and parchment
    98.8, 98.8, 18.2, 0, 0, 36.4, 54.5 and 72.7 px on both builds. A card
    keeps U9h's room for every list it can still show this run, so the
    tallest band is shorter later in a run (gothic: 225.6 px at a run's
    start, 163.2 from the festival band). In a session held from a run's
    start the slot keeps its first height (U9g's least heights) and the
    room under a later band is larger: up to 135.1 px in gothic (floor 20
    cleared), 169.6 in Iron Threshold (the aberrant band) and 135.1 in
    dark, light and parchment. Under the brief's 300 px, so no variant was
    tried.
  - The lines. Seven lines (32 px a line) under the slot at every place of
    the tower. At a run's start with no floor seen in an earlier run, five
    are blank (160 px) above the named middle band. A band reached, or seen
    in an earlier run, turns a blank line into a named one and the named
    one into a button. With floors 1 to 11 seen in an earlier run (the seed
    `fight17`): two blank lines from floor 1 to floor 14, one at the
    festival band, none from floor 17.
  - One band drawn at a time: the others are a press on their line away
    (the old drew every band, folded or open). A band's head is one line in
    the slot.
  - The Workbenches' room at every ladder place without benches (the Foot,
    the hubs, every floor's places but the three): the heading (28 px and
    its 8 px margin), the list's room (one row of benches) and two section
    gaps of 12 px, 140.9 px in gothic, 133.7 in Iron Threshold (heading
    25.2, list 76.5), 140.3 in dark, light and parchment (list 80.3), the
    same on both builds. At the three ladder places with benches each list
    is one row, the room's height: nothing empty there. A city place keeps
    none.
- Tests: `tests/reservedBoxes.test.ts` 68 to 80 cases. Eight new for pick 1
  (the slot's one cell and its order; each band's block with every card it
  can list this run; the player's band in the slot; one line per band in
  the old order; a band reached fills its own line; a band the old did not
  list names nothing; a line's press and the slot's return; one line for a
  band head and a card's name, the line's ring whole), four for pick 2 (the
  three ladder places with benches; the room at a ladder place without
  benches; at one with benches; none at a city place, and a walk's room).
  Each new case shown to fail with its hold taken back: 14 runs, each
  breaking one hold, 1 to 3 cases failed in each, every new case at least
  once. Four existing cases changed with the markup, none loosened: the
  least-height case lost its fold checks (the fold that gave room back is
  gone with pick 1) and now checks that no fold is left (one give-back,
  no `<details>`, no `bind:open`); the line past the top rung is followed
  by the slot, not the band list; the Foot's card is rendered by the
  card snippet's new arguments; the order case checks the Workbenches
  before the Ascent panel at the three ladder places with benches (U9f's
  check of the Workbenches last is taken back with pick 2).
- The browser check (Edge headless, its own profile, 1,440 x 900), all five
  themes: the dev server (5602, `--strictPort`) and the build without
  `src/assets/licensed/` (5603, `vite preview --strictPort` of a worktree
  at `ee2932e`, no font or image in its `dist`). Box sampling every 200 ms
  over U9h's 90 windows and 12 for U9i: each band's top floor cleared
  (floors 3, 6, 10, 14, 17 and 20; floor 16's is the royale's win, U9h's
  window), the player in a fight with the clear's foe at 1 hp, the kill
  and the clear by the game's rules; a ride across a band boundary each
  way (floors 6 and 7, floors 10 and 11); a press on another band's line,
  then on the player's own band's line; a press on another band's line,
  then a ride to floor 8. 102 windows a theme; 5,226 to 5,281 samples of
  521 to 1,298 boxes a theme on the dev server, 5,414 to 5,442 of 509 to
  1,266 on the build. Moved: 206 boxes in gothic, 212 in Iron Threshold,
  208 in dark, 207 in light and 208 in parchment on the dev server; 190,
  197, 197, 193 and 193 on the build. Each U9i window acted in every theme
  on both builds: a clear turned the next band's line into a button and
  named the band after it, floor 20's drew the line past the top rung; a
  ride put the arrival's band in the slot; a line's press showed its band,
  and the return or the ride gave the slot back. No box of the Ascent
  panel or the Workbenches changed place in any window.
  - Changed place, all in U9i's windows (dev server / build, a theme):
    - 11 / 11: the map's stop detail, the "you are here" mark after the
      stop's word ("Open", "Cleared": `MARK_WORD` in `atlas/stops.ts`),
      which changes with the stop shown: 9 to 13 px at the clears, the
      rides and the ride to floor 8, 1 to 4 px at floor 20's clear. Not
      U9i's (below).
    - 4 / 4: the Activities row's hunt button and its wrapper: the arrival's
      row, each button its text's width (U9e held the row's height, not its
      buttons' places), the hunt after the place's other buttons: 13 to 20
      px at the ride from floor 11 to floor 10, 6 to 15 px at the ride to
      floor 8. Not U9i's (below).
    - 1 / 1: floor 7's row in the map's tower list, its side text (end
      kept, right-aligned) at the ride to floor 8: 11 to 12 px. The text
      changes at one end; U9h's class of the Foot's row.
    - 2 in one window in four themes on the dev server (not Iron
      Threshold), in two on the build (Iron Threshold, dark): the footer's
      run time, 1 to 2 px after the save line. Not U9i's (below).
  - The rest kept their start (the 90 old windows + U9i's 12, a theme):
    - The Location panel's box and its holder at their end: 34 + 2 in
      gothic, 42 + 4 in Iron Threshold, 34 + 4 in dark, light and
      parchment on the dev server; 42 + 4 on the build (U9h: 70 / 74).
    - The map's stop detail: a line at its end 8 + 10 or 11 (U9h's 8),
      the stop's word's box 0 + 12 (0 + 14 in gothic on the build).
    - The map's stop rows: 6 + 24 on the dev server, 6 + 12 on the build
      (U9h's 6, the Foot's row): during a ride the rows' ride times go and
      their names take the room; at floor 3's clear a band group's head in
      the map's list changes text.
    - The map's title in its slot of one width: 10 + 5 (6 + 5 in gothic on
      the build). The map's plan width 18 / 12 (U9h's). The Activities
      row's dim line 12 (U9h's). The Stations row's caption 11 / 10 (10 in
      light on the dev server; U9h's 10 or 11).
    - The Ascent slot: 0 + 12, boxes of no area: the cleared floor's terms
      cell (36 or 18 px to none) at each band clear; its card keeps its
      height (U9h).
    - The Ascent panel's box: 4 + 0 on both builds, at its end as the
      forfeit note comes in the four attempt starts (610 to 655 px in
      gothic). On the dev server U9h counted them with the band that
      opened.
    - The place's line: 0 + 2, another place's name at the rides from
      floor 6 to 7 and 10 to 11.
    - The Sea readout's end 8, the harbor card's end 1, the Festival
      readout's end 4, the clone row's first button 2: as U9h.
  - Gone against U9h's final runs (the same 90 windows):
    - On the dev server, the band that opened at an arrival: 130 boxes
      that changed place in five windows (135 px in gothic at the four
      attempt starts, 62 px at the ride to floor 17; 110 and 60 in Iron
      Threshold) and 21 of the 25 that grew or came with it (the other 4:
      the Ascent panel's box as the forfeit note comes, counted above).
    - On both builds, the Location panel's end at the walks and routes at
      the three ladder places with benches (140 to 141 px in gothic, 133
      to 134 in Iron Threshold), 14 to 18 windows a theme: the Workbenches'
      room is kept at every ladder place.
    - On both builds, the panel's shrink at the royale's end (1,285 px in
      gothic on the dev server, 1,326 on the build): the frame scrolled to
      the Ascent panel now stands 141 px lower (the Workbenches' room above
      it), so giving that room back would pull the frame's scroll back,
      and U9f's hold keeps the panel's height (3,217 px in gothic on the
      dev server) until the player scrolls up. Nothing moved either way.
  - Not sampled: routes from the Hall or the Workshop on floor 15 to a city
    bench place (the Anvil's routes to the Granary Kitchens stand for
    them: one cell holds the three lists); rides across the band
    boundaries at floors 3 and 4, 14 and 15 (from floor 14) and 17 and 18
    (floor 15 from floor 17 and the Foot, and floor 17 from floor 16, are
    U9h's windows). Every kind of state the brief lists was reached in
    every theme on both builds.
- Hit-tests: elementFromPoint at the centre and four inset corners of every
  control of the rounds U9e to U9h ran and of U9i's round (the Foot, the
  Docks, the Hall on floor 15, the Granary Kitchens, the Docks with the
  middle band in the slot: every band line and every Workbenches button),
  each scrolled into view, every theme on both builds, 0 covered. U9i's:
  80 controls and 400 points a theme; the room's copies (4 bench buttons
  in each of four states: the Foot, the Docks twice, the Hall) inert.
  U9g's: 195 controls and 970 points a theme on the dev server, 193 to
  195 and 960 to 970 on the build, 103 inert. U9f's, paused during the
  walk: 128 to 130 controls, 640 to 650 points, 56 inert. U9e's: 88
  controls, 440 points (435 in light on the dev server and in Iron
  Threshold on the build), 47 inert. No inert control took a hit.
- Focus (U9b): Tab through six states (the band lines at the Docks; the
  same with the middle band in the slot; the Ascent panel at the Docks;
  the Ascent panel at the Foot at a run's start; the Workbenches at the
  Workshop; the Workbenches at Kystel's Anvil), every theme on both
  builds: 18 controls a theme focused by Tab, the count expected in each
  state, each with its ring drawn (`:focus-visible`) and whole inside
  every box that clips it: 0 clipped; no focus on a kept copy or outside
  the state's controls. Shown to fail once: with the lines' box and the
  bench room made to clip in the page, 13 of 18 rings were cut.
- Drawn scrollbars (U9g's check, Edge without `--hide-scrollbars`): the
  eight boxes that scroll, every theme on both builds, 0 problems; no box
  outside them moved. Kystel's Anvil's Activities box with its other
  items hidden by the check draws its first item 7.6 px higher: a state
  of the check, not of the game.
- The harness, fixed during the runs: the first line window walked to a
  place with no known route from floor 7 at the seed; it rides to floor 8
  now. The final runs' script gave each run a one-letter theme (PowerShell
  names are case-blind: the theme list took the name of the themes
  parameter); renamed, the runs repeated. The hit-test runner set the
  wrong environment names, so U9f's, U9g's and U9i's rounds ran as U9e's;
  fixed and run again (U9e's results stand). On the build in dark and
  light the ride from floor 7 to floor 6 did not start (the row's press
  found nothing at its centre); sampled again alone in both themes, it
  acted: 4 boxes, as in Iron Threshold and parchment.
- Found, not fixed (not U9i's; each a box that moves with the state):
  - The map's stop detail: the "you are here" mark stands after the
    stop's word (`src/systems/atlas/StopDetail.svelte:60-61`), whose width
    changes with the stop's mark (`MARK_WORD`,
    `src/systems/atlas/stops.ts:152-159`): 9 to 13 px at a clear or a
    ride to another floor.
  - The Activities row: each button its text's width
    (`src/systems/world/LocationPanel.svelte:251`), so an activity found
    at both places (the hunt) changes place at an arrival: 6 to 20 px.
  - The footer's save line: a box at least 15ch wide
    (`src/ui/App.svelte:508-511`) with proportional figures; a time wider
    than that widens the box, and the run time after it moves 1 to 2 px.
- Not checked: the phone width (D3); the old build in a browser (its
  behaviour is read from its code and tests); a second tower (the content
  has one).

### U10 Phone, tablet and Android

- Skipped for now (the user, 2026-12-02: desktop first; phone and tablet
  later). The port after U9i is U11. D3 still holds.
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
- Left from U6, also in U10: the finger's pick path of the Arcane strip (a
  tap picks a tile up; the bar with Earlier, Later, Peel layer, Remove and
  Done; End), where the old made a long press do nothing (the rebuild's
  right-click handler peels a layer on a long press); the planner's grip,
  its arrows, "Put it before this" and "Put it last"; a held shape chip's
  card on a long press (`Tip touchOnly`); the 44 px dials, grimoire
  buttons, shape chips, search and rename boxes of a coarse pointer; the
  Spellcraft panel's narrow rules (`@container spell (max-width: 479px)`:
  the level under each tab's name, one legend row per axis).
- Left from U7, also in U10: the bench's narrow rules (old `@container
  bench (max-width: 420px)`), the plate card's narrow layout (old
  `@container (max-width: 460px)`: the count and the notes each on a line),
  the coarse pointer's 44 px squares and 48 px heat track rows (the track
  draws 48 px rows with 40 px squares at every width; the old desktop row
  was 38 px with 34 px squares), and the Chromosome board's coarse-pointer
  hit widths (a connection 14 units, a socket 7.6). The heat track's own
  narrow rules (`@container (max-width: 560px)`) are ported.
- Left from U7b, also in U10: the Rune Table's narrow rules (old
  `@container bench (max-width: 420px)`: the gaps and padding of the bench
  and the slab), the coarse pointer's 44 px squares and 44 px wide small
  buttons (old `.cell`, `.tiny`, `.ctx-btn`, the bench's buttons), and the
  Android back button closing the open picker (old overlay stack).
- Left from U8, also in U10: floor 0 on the phone. The old dock and bottom
  row followed the tutorial's screen (`dockParts`: the bars with the
  sidebar, the gold from the field, the Menu, pause, the double speed
  control and the rate after the tutorial; the sky line after it); the card
  stuck below the dock (`top: var(--dock-h)`) and scrolled away in a short
  landscape window; the offer's Import art pack (`ArtPackControl`).
- Left from U8b, also in U10: the Location panel's Sky readout is drawn at
  640 px and narrower only, where the phone header has no weather chip; the
  old phone showed the chips of the sky line in the dock (`SkyStrip.svelte`:
  the clock, the moons, the weather and the dark, each with its card).
  The Menu's art pack rows, the Export as the Android share sheet
  (`nativeExport.ts`), and the Menu button's place on the phone (the
  footer's, now; the old dock's).
- Left from U9, also in U10: gothic at phone width. It has no phone rule
  (Iron Threshold restores the tap size and the text sizes under 640 px);
  the base tap size (2.75rem) applies. Checked at 1,440 px only (D3).
- Left from U9d, also in U10: a foe's actor is 31.2 px times its slot's
  scale taller than before (the room of a huge monster's picture): at the
  old 250 px phone stage, the back rank's bars against the top line. The
  journey line's halves, the stay button (as wide as its widest label, 187
  to 211 px at 1,440) and the buff line's two rows at phone width.
- Left from U9e, also in U10: the Activities box's two button rows at phone
  width (a narrower row needs more rows, so more places scroll inside the
  box; the coarse pointer's 44 px buttons change the unit), the stations'
  time slot (45 to 53 px more a button at 1,440) and the kept room of the
  Workbenches and the Ascent panel while walking.
- Left from U9f, also in U10: the slots at phone width (the Stations row's
  half-line slots, the rail's two chips to a line, the buff box's and the
  condition list's rows), the place pill as wide as the widest label, and
  the Location panel's order: the Sky readout, drawn at 640 px and
  narrower, now stands under the Ascent panel.
- Left from U6, U0 and U7c, also in U10: the overlay stack of U7c
  (`src/ui/overlays.ts`) is the one the phone's back button closes (old
  `lib/androidBack.ts`). Not on it: the Wuxin panel's pick and drag and
  the position planner's open roster (U6) read Escape with their own window
  listener, so with the log drawer open over one, one Escape closes both
  (old: the drawer first), and under a window that holds play Escape still
  drops them (old: nothing). A window (`Modal.svelte`, U0) under a window
  that holds play closes on an Escape that reaches it (the old stack put
  the hold above every window). The log drawer closes on a press outside it
  while a window is up (the old drawer left such presses to the window,
  `windowOpen`).
- Left from `fix-forfeit-disarm`, also in U10: the forfeit's first press
  and the 600 px layout. The old cleared an arm when the window crossed
  600 px (`syncArm`'s `wide`, old `lib/rideArm.svelte.ts` over
  `lib/viewport.svelte.ts`), where the ride buttons moved between the map's
  stop detail and the Ascent panel. The rebuild draws them in the detail
  alone, so the condition has nothing to act on until a narrow layout draws
  them in the Ascent panel.

### U11 Debug panel (dev builds only)

Part one (2026-12-03, branch `ui-u11`): the debug panel and the last boxes
that move. The rest of this entry's list (the copies of `msToTime`, the
colour-vision check between bars) is part two's.

- The old debug panel's tools (state seeding, jumps). The rebuild has a dev
  log only.
- Old source: `panels/DebugPanel.svelte` 785.
- Left from U3, also in U11: the old `msToTime` has four copies
  (`src/ui/format.ts`, `atlas/stops.ts` `waitText`, `ticksToTime` in the
  facet and training systems); keep one. U5 adds a fifth: `ticksToTime` in
  `statuses/tipLines.ts` (`atlas/route.ts` reaches the world and combat,
  which import the statuses system). Done in U11b: eleven copies in all
  (`tipLines` holds a `ticksToTime` copy); one of each format is left, in
  the clock system (section 2, U11b).
- Left from U5, also in U11: the old Skills panel's dev-only technique
  overrides (set reps, set the form, clear the fork, reset); the commands
  `martial/clear-fork` and `martial/reset` exist.
- Left from U9, also in U11 (listed by U9b): the old colour-vision check
  between bars (old `tests/themes.test.ts`, old `docs/THEMES.md` section 7):
  the bars drawn together (HP, stamina, mana, spirit, focus, the action bar
  and XP) through the Machado 2009 protan and deutan matrices at severity 1,
  at least 8 dE00 a pair, each pair under it listed per theme with its
  measured value (within 0.15) and a reason (old base theme: mana and spirit
  protan 6.4 and deutan 1.6, stamina and XP protan 7.6, HP and stamina deutan
  7.1, HP and focus deutan 7.99; old gothic: mana and spirit protan 4.0 and
  deutan 1.8, stamina and focus deutan 5.64). Not ported by U9 or U9b; the
  matrices are in `tests/themeColor.ts` (`simulate`).
- Part one's brief: (1) the four boxes U9i found moving with the state
  (U9i, "Found, not fixed", and floor 7's row's side text); (2) D3's text;
  (3) the debug panel and the Skills panel's technique overrides, dev builds
  only, no change in `src/kernel/`, no save change, no new storage key; (4)
  the box sampling of U9i again, with windows for (1) and (3).
- Rebuild: `world/LocationPanel.svelte`, `atlas/StopDetail.svelte`,
  `atlas/TowerSection.svelte`, `src/ui/App.svelte` (item 1);
  `src/ui/DebugPanel.svelte` (new), `src/ui/App.svelte`,
  `skills/SkillsPanel.svelte` and dev-only commands in 17 systems (item 3);
  `tests/reservedBoxes.test.ts`, `tests/storageRefused.test.ts`,
  `tests/themes.test.ts`, `tests/debugTools.test.ts` (new),
  `tests/debugPanel.test.ts` (new).
- The comparison, item 1. Each line: the old build, the rebuild before U11,
  the port. Sizes in gothic at 1,440 px on the dev server.
  1. The stop detail's "you are here". Old: no stop detail; the Ascent
     panel's floor card drew the mark after the floor's number on its sub
     line ("Floor 6 you are here"), a text that does not change with the
     floor's state. Before (U1 to U9i): after the stop's word
     (`MARK_WORD`: "Open" 29 px, "Cleared" 38 px), 9 to 13 px at a clear or
     a ride to another floor. Ported: at the end of the head line
     (`margin-left: auto`), the stop's word at its start; the ride button,
     where a stop has one, after it.
  2. The Activities buttons. Old: a row that wraps, each button its text's
     width, in the content's order. Before (U9e to U9i): the same, the
     row's height held (U9e); an activity found at both places of an
     arrival (the hunt) moved 6 to 20 px. Ported: three cells of one width
     a line; a button fills its cell; the hunt first, the place's search
     (`explore`) second, the rest in the content's order; where a place
     lists the search and no hunt, the first cell is kept empty. A label
     wider than its cell is cut with an ellipsis (its words stay the
     button's name). The row is the box's width less a thin scrollbar's
     room in every state: while the box does not scroll, an empty box that
     always has a thin scrollbar keeps the room at the box's end, laid out
     and not drawn; while it scrolls, its own scrollbar takes it. The
     drawn-scrollbar check found the cells without it narrowing 3.3 px each
     (215 to 211.7 px in gothic) when the box began to scroll and widening
     back when it stopped; where scrollbars are drawn over the content, the
     room is 0 px.
  3. The tower list's side text (a ride's time, "here", "forfeit"). Old:
     no tower list (the Ascent panel's ride buttons). Before (U1 to U9i):
     the text at the row's end, its own width, so its start moved with its
     width (floor 7's row's text 11 to 12 px at the ride to floor 8).
     Ported: the text in a slot as wide as its widest ("8m 88s", "here",
     "forfeit"; `SIDE_WIDEST`), right-aligned in it, on every row.
  4. The footer's save line. Old: no footer; the System menu said "Saved
     at <time>." Before (to U9i): a box at least 15ch wide with
     proportional figures; a later time moved the run time after it 1 to
     2 px. Ported: a slot as wide as the widest line (`SAVE_WIDEST`: "Not
     saving", "Not saved yet", the line at 10:58:58 in the morning and in
     the evening), tabular figures.
- Item 2: D3's row and the note under the table name U10 instead of U0 to
  U9: the phone width check waits until the user takes up U10; U11 is
  desktop only.
- The comparison, item 3. Each line: the old build, the port.
  1. The switch. Old: a 🐞 button in the header's controls (the Dock's on
     a phone), dev builds only. Ported: "🐞 Debug" in the footer before the
     Forge link, dev builds only, drawn as that link, `aria-pressed` and
     underlined while the panel is open, the same size either way. The
     header's boxes stay the same in both builds; the footer already holds
     the dev-only Forge link and the dev log's room.
  2. The panel. Old: fixed in the bottom right corner, 340 px wide, at most
     78 % of the window's height, its own scroll; a note line under the
     tools once a tool ran. Ported: the same corner, its foot above the
     dev log's button (a tap high) and so above the footer's line, so the
     footer's switch and the dev log's button stay in reach while it is
     open; 22rem (352 px) wide, at most 78vh, its own scroll with a stable
     gutter, its ring inside it (U9b's rule for a box that scrolls), scroll
     padding a pixel past the ring's reach (the Location panel's rule,
     U9g: with scrollbars drawn, Tab scrolled a control into view with 1.3
     to 4.1 px of its ring cut at the panel's foot); the note line drawn
     from the start ("No tool used yet."), a refused tool's reason in it
     ("Not done: <reason>.").
  3. The tools. Old: 14 sections, every tool writing the state or calling
     the game's functions in the page. Ported: the same sections, tools and
     words, in the old order ("…affixed & 4-socketed" reads "…with a
     prefix, 4 slots", the rebuild's words; "Favor" reads "Favour"). Every
     tool sends a command; the UI writes no state. 23 commands are new,
     dev-only, each in the system that owns the state (the systems'
     READMEs, section "UI port U11"), and refused first in a production
     build; `martial/reset`, `martial/clear-fork` and `facet/set-cell`
     (the old debug functions, ported before U11) refuse there now too. A
     tool that cannot act says why (an unknown id, the fight or the walk
     for Teleport, "every connection is established already").
  4. Teleport. Old: refused in a fight or a walk; cleared the plan, set
     the spot, sent `arrive`. Ported: the same refusal, then the world's
     arrival (`placeAt`, `world/arrived`): the hunt stops, the plan is
     cleared, the spot is discovered and noted as a safe spot where it is
     one, the map around it is revealed. A jump is a change of place: the
     Ascent panel's picked band goes back to the player's band, the
     Location panel holds as at an arrival (U9f).
  5. "Centromere swaps settle at once". Old: kept in localStorage outside
     the save, so it survived a reload. Ported: until the page reloads; the
     brief allows no new storage key.
  6. "Festival token". Old: the token's seed from `Math.random`. Ported:
     from the kernel's seeded draw (`ctx.rng`).
  7. The Skills panel's row under an open technique. Old, dev builds only:
     🐞, the reps field and "Set reps", the three forms (the technique's
     own pressed), "Clear fork" while a fork is chosen, "Reset". Ported:
     the same controls and order, sending `martial/debug-set`,
     `martial/clear-fork` and `martial/reset`; a refusal shows in the
     panel's reason line.
- Differences kept, for the user to confirm:
  1. The Activities row. A label wider than its cell (220 px a cell in
     gothic at 1,440 px) is cut with an ellipsis, its words kept as the
     button's name; on the dev server, gothic 4 (floor 17's base "🟡 Break
     Brimstone from the Warm Rock", the Hamlet forge's cost line, the
     Quay's "💣 Craft Cast a Ship's Cannon" and "🧨 Craft Pack Powder
     Charges"), Iron Threshold 6 (gothic's, "🔨 Swing Practice Hammers" and
     "⚫ Craft Cast Cannonballs"), dark, light and parchment 5 (gothic's and
     "🔨 Swing Practice Hammers"). The hunt first and the search second
     (the old: the content's order). The first cell kept empty at the 11
     places that list the search and no hunt (floor 6's Pens and Kitchens,
     floor 12's Landing, floor 17's Cave Crack, floor 18's five obelisks,
     floor 19's Side Tomb and Treasury). The other activities two places
     list: the room searches (each alone at its place, the first cell) and
     the iron ingot's craft (the third cell at the city's Forges and floor
     17's Hamlet Forge, the second at floor 15's Workshop; the three stand
     in three regions). Where the browser draws scrollbars, the row is
     narrower by a thin scrollbar at every place (10 px in Edge, 3.3 px a
     cell), as the buff and condition boxes keep their gutter (U9f).
  2. The stop detail's mark at the head's end, apart from the stop's word.
  3. The tower list: every row keeps the side slot's room (35.6 px in
     gothic, 40.8 in Iron Threshold, 41.3 in dark, light and parchment),
     its name cut that much sooner. At floor 17 on the dev server, every
     fold open (22 rows), the names cut that were whole before: gothic 3
     (floor 18's Necropolis Road, floor 11's Stronghold Road, floor 1's
     Flooded Offices; 4 cut in all), Iron Threshold 4 (the Necropolis Road,
     floor 14's Final Mission, the Flooded Offices, the Foot of the Ascent;
     6 in all), dark, light and parchment 5 (the Final Mission, floor 9's
     North Ward, floor 7's South Ward, floor 4's Greenwood, the Foot of the
     Ascent; 9 in all).
  4. The footer's save line in a slot 97.7 px wide in gothic, 106 in Iron
     Threshold and 109.1 in dark, light and parchment: room kept after a
     shorter line.
  5. The debug panel: its switch in the footer (the old: the header); with
     the dev log open too, the panel covers the dev log's top (its tabs and
     Close): close the panel to reach them; "Centromere swaps settle at
     once" lasts until the page reloads.
- Tests: `tests/reservedBoxes.test.ts` 85 (80 at U9i): the Activities
  cells (three of one width a line, a button filling its cell, its label
  and cost line cut), their order at seven places (the hunt first, the
  search second, the kept first cell) and the activities two places list;
  the row's width the box's less a thin scrollbar's room in both states;
  the mark at the stop detail's head's end; the tower rows' side slot with
  every ride time of the content within it. `tests/storageRefused.test.ts`
  9 (8 at U9i): the footer's save slot with its four sizers, the line of
  every hour of the day within one, tabular figures.
  `tests/debugTools.test.ts` (new, 44): each new command acts
  as the old tool did on a seeded game and says why where it cannot; the
  29 debug commands refuse first in a production build (read from the
  source: vitest folds `import.meta.env.PROD` before a test can set it),
  and every debug command the panel and the Skills row send is among them.
  `tests/debugPanel.test.ts` (new, 7): the switch and the Forge link in a
  dev build only, every tool of the old panel by its words, the panel
  fixed with its own scroll, its scroll padding and its foot above the dev
  log's button, no state written by the panel. `tests/themes.test.ts`
  (U9b's cues): the gutter box listed as a box that scrolls and takes no
  focus (a pseudo-element, not drawn), so it draws no ring; the list's
  check requires a `::before` or `::after` rule with `overflow-y: scroll`
  and `visibility: hidden`. Each new hold taken back, one at a time, in a
  worktree at `1be58a3`, fails its case (10 runs, 8 cases): the cells,
  their order and the kept cell, the label's cut, the mark's place, the
  tower side slot, the footer's slot and its figures, the panel's foot,
  the panel's scroll padding, the Activities row's gutter.
- The build (`vite build` of a worktree at `5bc5700` and again at
  `1be58a3`, its `dist` read): none of the panel's words or test ids, none
  of the Skills row's; each debug command's handler built as its refusal
  alone (56 sites in the bundle, 26 reasons, every one a handler's whole
  body). No change in `src/kernel/`, no migration, no storage key;
  `tests/outcomeDigests.ts` unchanged.
- The browser check (Edge headless, its own profile, 1,440 x 900, five
  themes, the dev server on 5602 and the build without the art on 5603, a
  worktree at `5bc5700` with no font or image in its `dist`): box sampling
  every 200 ms over U9i's 102 windows a theme and U11's (the dev server
  12: the debug panel opened and shut over the seven panels U9b samples,
  two tools used, the jump from floor 7's Docks to floor 6's Great Hall by
  Teleport after a press on the lower band's line, floor 6 cleared with
  its stop picked in the map, the walk from the Drop to the Shrine, 40 s
  of the footer; the build 3: the clear, the walk, the footer). The dev
  server: 114 windows, 5,285 to 5,301 samples a theme, 161 to 176 drawn
  boxes moved (U9i: 206 to 212). The build: 105 windows, 5,180 to 5,223
  samples, 162 to 166 moved (U9i: 189 to 197). None changed place on
  either build. Gone against U9i's logs, every box that changed place
  there: the stop detail's mark (55 boxes on the dev server and 53 on the
  build over the five themes), the Activities buttons at two arrivals (20
  and 20), the footer's run time (8 and 4), floor 7's row's side text at
  the line's arrival (5 and 5). Every moved box is in a class named
  before (U9i's list), the sizes only: the Location panel's end, the
  map's stop detail lines, the map's plan width, title and fold texts,
  the Ascent slot's blocks, the Stations caption, the Activities dim line,
  the Sea, Festival and harbor ends, the place line, the clone buttons;
  one more on the dev server in light: the Character panel's conditions,
  the last row giving way to "None." in the box of fixed height (U9f), a
  window that ran past the last condition's end this time. The debug
  panel: opened and shut over each of the seven panels, no box of the
  game moved (0 moves in six windows; in the World panel's window one,
  the Stations caption, as in the footer's window with the panel shut);
  the switch pressed and underlined while open, the same box either way;
  the note line "No tool used yet." then the tool's line; the jump: the
  Ascent slot back on the player's band (middle) with its line pressed
  and marked as the location, the place line "The Great Hall"; the
  footer's save slot the same box across a save (97.7 px in gothic, 106
  in Iron Threshold, 109.1 in dark, light and parchment on the dev
  server). Three windows on the build missed their row's press (U9i's
  known build-only miss) and were run again alone, each acting this time
  and taking the missed window's place in the counts: the start of an
  attempt from the Foot with the clone row (gothic), the ride to floor 17
  after the royale's win (dark), the ride from floor 11 to floor 10
  (light). No page exception or console error.
- After the drawn-scrollbar findings (`1be58a3`, the worktree rebuilt, no
  font or image in its `dist`): U9e's four walks on floor 17 and U11's
  windows again, five themes, both builds. The dev server: 16 windows a
  theme, 539 to 555 samples, 8 to 10 drawn boxes moved; the build: 7
  windows, 279 to 287 samples, 5 moved; none changed place, each in a
  class named above (the Stations caption, the Ascent slot's blocks and
  the stop detail's lines at the clear, the map title and the place line
  at the jump); the U9e walks 0 moved but one Stations caption (dark, the
  dev server), as at `5bc5700` (0); the U11 windows class for class as at
  `5bc5700`. The sampling's Edge hides its scrollbars, so the gutter box is
  0 px wide there and the layout is the one sampled at `5bc5700`. Five of
  the ten U11 runs did not start their browser (its DevTools port still
  held by the walk run's browser in the same job); gothic, Iron Threshold
  and dark were run again on both builds. No page exception or console
  error.
- Hit-tests (`elementFromPoint` at five points of each control, five
  themes, both builds, at `5bc5700`): U11's round, on the dev server 124
  controls and 620 points a theme (the debug switch; the panel open, its
  71 controls; the dev log's button with the panel open; the Skills
  panel's row under an open technique, 6; the Activities cells at the
  Drop and the Pens; the stop detail's ride; the tower list's 19 rows), on
  the build 43 and 215 (no switch, panel or Skills row): 0 covered. U9i's
  rounds again: U9e's 88 controls and 435 to 440 points a theme, U9f's
  paused round 127 to 130 and 635 to 650, U9g's 195 and 970, U9i's 80 and
  400, 0 covered on both builds; the kept copies (47, 56, 103 and 16) take
  no click and are inert. At `1be58a3` U9e's and U11's rounds again:
  U9e's 88 to 90 controls and 440 to 450 points a theme, U11's 124 and 620
  on the dev server and 43 and 215 on the build, 0 covered.
- Drawn scrollbars (Edge drawing its scrollbars, five themes): U9g's
  check over every box that scrolls (the Activities box at eight
  activities, one row and the Anvil's ten; the Stations row; the clone
  box; the buff box; the condition chips and list), 0 problems on both
  builds. At `5bc5700` it found the Activities cells narrowing 3.3 px each
  when the box began to scroll (on the build 215 to 211.7 px in gothic,
  213.7 to 210.3 in Iron Threshold; U9i's buttons, as wide as their text,
  did not); at `1be58a3` the cells keep one width in both states
  on both builds (211.7 px in gothic, dark, light and parchment; Iron
  Threshold 210.3 on the build and 206.3 on the dev server with the art)
  (moved 0; Kystel's Anvil's box with its other items
  hidden by the check draws its first item 7.3 to 8.4 px higher, a state
  of the check, as in U9i). The debug panel on the dev server, scrolled to
  its end: its bar in its gutter, the panel's box unchanged, 68 controls
  by Tab a theme; at `5bc5700` 1.3 to 4.1 px of a ring was cut at its
  foot, after the scroll padding every ring whole. Tab through the
  band lines and the Workbenches (U9i's 18 controls a theme): every ring
  whole on both builds.
- Found, not fixed: `CLAUDE.md:63-65` still says ports U0 to U9 skip the
  phone width check; D3 (section 1) now says the check waits until the
  user takes up U10.
- Not checked: the phone width (D3); the old build in a browser (its
  behaviour is read from its code); a debug command sent in a running
  build (the build has no switch and no panel to send one; the refusal is
  read from the source and the built bundle).

### U11b Box sampling in the repository, the still-box rules, one time format, colour vision between the bars

- Added 2026-12-03: two items of U11 that need no debug panel (the time
  format, left from U3 and U5; the colour-vision check, left from U9) and
  two for whoever keeps the boxes still after U9i (the sampling harness of
  U9b to U9i, until now outside the repository, and the rules it checks).
  The debug panel's tools and the Skills panel's technique overrides stay
  in U11.
- The box-sampling harness: `scripts/boxes/`, `npm run boxes`,
  `docs/BOXES.md` (what it measures, how a moved box is counted, how to run
  it against the dev server and against the build without the art, how to
  read its report, the counts at U9i). `run.mjs` is the entry point
  (`sample`, `report`, `list`, `baseline`); the windows of U9b to U9i are
  data (`windows.mjs`, 102 a theme in 70 runs), with the eight seeds
  (`seeds/`), the classifier (`classes.mjs`) and U9i's totals
  (`baseline.json`). No screenshot, no art, no absolute path: the Edge
  path, the ports and the output folder are options with defaults. No
  dependency: Node's `fetch` and `WebSocket` drive Edge over the DevTools
  protocol. Edge on Windows starts through a launcher that exits at once,
  so ending the spawned process ends nothing: the harness closes the
  browser over the protocol, then ends every process started with its
  profile, then deletes the profile. Run from this folder against the
  build without the art (`2823365`, with the Facet core), all five themes:
  gothic 190, Iron Threshold 198, dark 197, light 198, parchment 198 moved
  boxes (U9i: 190, 197, 197, 193, 193), no unclassed box, no page error.
  The differences are a box's own text during a window, in some themes
  only: the Stations row's caption in `u9d/ko17/world` (iron, light,
  parchment) and the footer's save line in `u9f/conditions/combat` (light
  and parchment; iron, as at U9i). Five windows did not act at first (the
  map row of a ride still out of view right after its scroll); run alone
  they pressed, and the press now measures again before it gives up
  (`docs/BOXES.md` section 6). On this branch's dev server (`84c2f32` on branch `ui-u11b`, `f78deb9` on main,
  with the Facet core), gothic only: 202 moved boxes against U9i's 206,
  every window acted, no unclassed box, no page error; the differences
  are counts inside known classes (no footer move this time; the map's
  stop detail and title and the panel end, one or two each way).
- The still-box rules: section 7, one rule a heading, with the files that
  hold it (hidden sizers, kept room, slots, kept copies laid out but not
  drawn, the Location panel's hold, the Ascent panel's band slot, the bench
  room).
- One time format. The old build's two formats of a span of play time had
  eleven copies here: `msToTime` ("45s", "12m", "2h 5m") in
  `src/ui/format.ts`, `atlas/stops.ts` (`waitText`) and the facet and
  training systems (`ticksToTime`); `ticksToTime` ("5s", "1m 5s", seconds
  rounded) in `atlas/route.ts`, `statuses/tipLines.ts`,
  `smithing/anvilView.ts`, `src/ui/job.ts`, `combat/rotationText.ts` and
  `combat/stage.ts` (`ticksText`) and `martial/moveText.ts` (`ticksText`).
  U11's list counts the tip line's copy as a fifth of the first format; it
  is of the second, and the anvil, job strip, combat and martial copies are
  not on the list. Now one copy of each, in the clock system, which
  imports no other system, so every system and the UI import them without
  an import cycle: `msToTime`, `ticksToSpan` (the first format of a tick
  count) and `ticksToTime`. `src/ui/format.ts` re-exports `msToTime`.
  Other formats, kept apart: `combat/feedText.ts` (tenths of a second
  under a minute), `stations/index.ts` `waitText` ("9 min"), the Festival
  readout's `playTime`. `tests/timeFormat.test.ts` (7): each replaced copy,
  kept in the test as it stood on main `2823365`, gives the same string as
  the clock's function for every whole tick count to 12 hours and in steps
  to 10 million, the rounding edges in twentieths of a tick, fractions,
  50,000 fixed pseudo-random values and the special values (NaN, the
  infinities, both zeros); milliseconds the same way. The old quirks are
  kept and pinned (59.5 s reads "60s", 119.5 s "1m 60s"). No other copy is
  left under `src/` (a source scan), and the clock imports no other system.
  With `spanText`'s `seconds < 60` changed to `seconds <= 60` (60 seconds
  then reads "60s"), 3 of the 7 fail.
- Colour vision between the bars (old `tests/themes.test.ts`, old
  `docs/THEMES.md` section 7), in `tests/themes.test.ts` (6 cases): the
  bars the Vitals box draws together (HP, stamina, mana, spirit, focus, the
  action bar, XP) through the Machado 2009 protan and deutan matrices at
  severity 1 (`simulate`), each pair at least 8 dE00 apart or listed per
  theme with its value (held within 0.15) and a reason; a listed pair no
  longer under 8 fails too. A source check holds the tokens the Vitals box
  reads (`--pool-*` through `FILL`, `--pool-xp` on the XP row,
  `--color-accent` on the action bar). Pairs under 8, of 42 a theme (21
  pairs, two viewers): gothic 4 (the old gothic's three: mana and spirit
  protan 4.02 and deutan 1.80, stamina and focus deutan 5.64; stamina and
  the action bar protan 4.34), Iron Threshold 6, dark 3, light 5, parchment
  20. A wrong value, a pair not listed and a stale entry each fail the
  check.
- Found, not fixed:
  1. The action bar's colour: kept as now (the user, 2026-12-04). The old
     build drew the action bar, the job strip's fill and the stage's action meter in
     `--action` (old `src/app.css`; `#f2d024` in the base theme, `#d2b042`
     in gothic). The rebuild has no `--action`: the action bar
     (`src/ui/Vitals.svelte:286`)
     and the job strip (`src/ui/JobStrip.svelte:107`) read
     `--color-accent`, the stage's action meter `--color-warn`
     (`src/systems/combat/BattleStage.svelte:607`). In dark, light and
     parchment `--pool-mana` is `var(--color-accent)`
     (`src/ui/tokens.css:46`), so the action bar is the mana bar's colour
     (0 dE00 for every viewer); in Iron Threshold `--pool-xp` is the accent
     (`src/ui/tokens.css:509`), so it is the XP bar's; in gothic it stands
     4.34 from stamina for a protan viewer (9.01 with the old `#d2b042`).
     Each pair is listed in the test with this reason. The old build's
     other `--action` sites (old `ui/lib/RoyaleField.svelte:595`,
     `ui/panels/AscentPanel.svelte:318`, `ui/panels/LocationPanel.svelte:322`)
     are not checked here.
  2. The ability cells' bars in the Vitals box
     (`src/ui/Vitals.svelte:309`) read `--color-accent`; the old read
     `--accent-fill` (old `src/ui/panels/ResourceBars.svelte:452`). Not
     among the old check's seven bars; not checked. Kept as now (the user,
     2026-12-04).
  3. `docs/UI.md:1512` (U9d): "10.00K" from 9,995. `fmt(9995)` is
     "9.99K"; the edge is 9,996 (section 7.1). Corrected in the merge of
     2026-12-03.
- Not checked: the dev server in the other four themes; phone width (D3);
  each panel that shows a time format opened by hand (the strings are held
  by the test; the dev-server run drew the map, the combat panels, the
  Stations row and the Location panel with no page error).

## 3. How a port is checked

- `npm run verify` passes on the branch.
- The port's `it.todo` cases are real tests and pass.
- Screenshots at 1440x900. No phone screenshots before U10 (D3).
- Nothing moves when values change: sample the box positions across a
  fight, with `npm run boxes` (`docs/BOXES.md`: how to run it on the dev
  server and on the build without the art, how to read its report against
  the U9i baseline). Section 7 holds the rules that keep a box still.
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
| 2026-11-27 | U5c | `ui-u5c` | The seven rules of U5b's audit of the old `combat.ts` and an eighth found in this port, each ported as the old code has it; every new test below fails on main's code. (1) Old 5334: `closeCombat` clears `flag:toll_encounter_spell` (`TOLL_SPELL_FLAG`, now exported by combat and read by spellcraft and world) at every ending when it reads it set; a fight that never had it sends no clear (no `counters/clear` skip). The cast writes the flag at once (`counters/set-now` in `spellcraft/cast.ts`; it was a queued `counters/set`), so a working that ends the fight in the same handler is read and cleared; the world's handler of the collector's kill was queued before the clear and still reads the flag, so a lethal working still disqualifies the title. With the queued write, the cases of a working and the close in one handler and of a lethal working from the rotation fail (the flag stayed set after the fight). (2) Old 1874, which named `f1_storerooms` in code: the spot schema's new optional field `clearedMsg` (world `defs.ts`), the Vermin Hall's record with the old line "The vermin are driven out. A route to The Records Passage is now open.", sent by `siteOf`; combat already wrote `site.clearedMsg` (kind explore) before the cleared line; `tests/combatHelpers.ts` `siteOfSpot` mirrors `siteOf`. (3) Old 4326: a blow under the Empty stance is `empty` unless the active is the body's blow or a working (old `!active?.spec && !active?.crafted`): a technique's blow is sure and lands at its raw size, as the plain swing. (4) Old 4172: a Ready Spell form with nothing to ready answers the buff-slot pick with `holdsSlot` (new `PickedActive` field): the tick reports the old reason once per fight as before, stamps no clock, moves no position and fires nothing else from the slot that tick (it answered a refusal, and the next buff active fired). (5) Old 4751 to 4758: `PickedActive.after` takes the target; martial writes "🤲 Your <blade> lies in the dirt — you fight on bare-handed." or "🗡 Your <blade> stays buried in <the foe> — you fight on bare-handed." (`martial_text.json` `weapon_grounded`, `weapon_impaled`; the blade through `itemName`, the foe through `the`) after the equipment step and before the mastery line, on the technique's own `equipment` and the grounded or impaled blade. (6) Old 4312: the gene active sets no `approach`, so the magnet check reads the swing's type (`playerDamageType`), not the gene's: a lightning swing (a Storm Edge in the Attacks arm) carries a piercing Troll Bite past a magnetized foe's dodge, and a Troll Bite made lightning in the Active arm with a slashing sword is not pulled (the old rule as it is; content reaches it: the arcane word iron magnetizes, Storm Edge routes lightning). (7) Old 4474: `BodyBlow.attrXp` (CON 3) is emitted when the blow is priced, before it lands; a knockout by the `onAttack` retaliation no longer skips it; STR 2, DEX 1 and the skill XP stay after the retaliation check, as in both builds. (8) Old 4252 and 4286, found in this port and fixed after the first report on the user's word: an ability action the rotation picks whose use answers false leaves the bar to a plain swing, and that swing takes the hand check, which the old asked of every active that was not a working, a gene blow or a skill spell. The facet kind's pick had `usesHands: false`, and combat reads the flag only after the use answered false, so the swing went on with no hand free and landed 1; the pick now has `usesHands: true` (`src/systems/facet/index.ts`), and with no hand free the bar is held ("🧘 No free hand for a weapon attack"). The combat README's row "Wards, festival, sea: Not ported", stale since step 4, now names what each attaches through (wards C1, festival C4 and C5, sea C3). Kernel contract: combat reads the counters with `ctx.read` and clears through the counters event; spellcraft writes through the counters request; no modifier source reads what changed (no new `touch`). Tests: new `tests/tollCollector.test.ts` (the old `flooded-floor.test.ts` cases "awards the secret title on a spell-free kill; a lethal spell silently disqualifies it" and "preserves cast disqualification across a reload and resumes the forced encounter", and four new: a fight walked away from, a working and the close in one handler, a lethal working from the rotation, a fight without the flag); `combatSystem.test.ts` (the Vermin Hall's sixth win through the real `siteOf`); `facetAbilities.test.ts` (Empty technique blows against an armoured foe at the dodge cap); `martial.test.ts` (the held buff slot with Sidestep after Ready Spell, and before it; Weapon Drop and Impaling Swing in a fight); `mutagens.test.ts` (the magnet both ways round; CON 3 through a Shardbound knockout); `facetAbilities.test.ts` (the facet kind's own pick with its use made to answer false, on a body whose two grips the mind holds: the bar is held, no swing, no Sun Blast). No old test covers gaps 2 to 8: the old Empty case (`weakestWeaponMaster.test.ts`) is the plain swing, the old martial cases call `applyTechniqueEquipment` directly, the old magnet cases call `magnetBypassesDodge` directly, and the bare-handed lines, the held buff slot and the CON timing have none. Outcome digests: the floor 1 budget run's state hash only, ee5107f2 to e8efb167, recorded again in its own commit (gap 2: that run hunts the Vermin Hall's table with the fight limit lifted, and the site kept in the combat slice carries `clearedMsg`; with the field stripped from the saved site the hash is ee5107f2); John's three runs and the other six runs are as recorded (John's digest hashes the save at the first prestige, whose log holds one line). `npm run verify` on the final tree, the hand check included (`VITEST_MAX_FORKS=4`): svelte-check 0 errors and 0 warnings, 4,208 tests passed, 4 skipped, 72 todo, the budget, budget-world, speed and John projects passed (the outcome digests among them, none moved by the hand check), the build done. A run on the code of the seven gaps, at 45% machine load from other programs, failed three budget time limits with every digest equal (8 hours idle 2,578 ms of 2,420, floor 1 9,345 of 7,700, floor 6 16,148 of 14,850; its rerun 2,096, 6,317 and 10,891 ms, the final run 1,951, 5,940 and 9,638 ms); an earlier unit run without the fork limit timed out two training-dummy cases at 5 s (`combat.test.ts`, `practice.test.ts`), which pass alone. Speed ratios, the `speed` project in three alternating pairs, machine load 30 to 50% (main; branch): floor 1 29.65, 27.16, 31.47; 30.85, 32.21, 29.10. Floor 6 58.62, 62.49, 58.26; 67.68, 66.76, 64.24. Town 9.89, 9.48, 9.83; 9.63, 8.84, 9.49. Floor 7 40.08, 40.23, 44.17; 38.16, 34.77, 37.14. Kills equal in every run. Floor 6 read higher on the branch in all three pairs and floor 7 lower, so floor 6 ran alone in fresh processes (`tests/speedRun.ts` on main's speed state): the branch checkout (drive D:) against main's worktree (drive C:), ten alternating pairs, five each way round, load 43 to 46%: 59.03, 54.83, 59.19, 59.25, 62.86, 57.32, 57.82, 58.63, 61.16, 62.66; 63.09, 57.02, 61.59, 61.10, 61.16, 59.60, 61.84, 63.63, 62.49, 53.27 (medians 59.11; 61.38, the branch higher in 8 of 10); the branch as a worktree on drive C: like main's, five pairs, load 42 to 44%: 56.17, 60.08, 60.21, 53.95, 65.46; 61.35, 62.83, 54.00, 57.48, 56.55 (medians 60.08; 57.48, every branch run inside main's spread); 11,622 kills in every run. On floor 6's path the change adds a status scan per technique swing and a counter read per closed fight. The hand check (8) had no speed run: John's four speed states hold the facet system off with no document, so the facet kind's pick never runs in them, and combat's code is unchanged; no view and no panel changed with it. View cost, `scripts/view-cost.ts` on John's saves of main, both trees as worktrees on drive C:, five alternating pairs, machine load 31 to 67%, microseconds per view (main; branch): floor 1 309, 352, 393, 359, 328; 314, 336, 353, 295, 433. Floor 6 1,955, 1,783, 2,229, 2,390, 2,250; 1,936, 2,214, 2,226, 2,014, 2,170. Floor 7 692, 582, 787, 963, 653; 622, 684, 732, 750, 725. Floor 16 1,345, 1,012, 1,287, 1,337, 1,226; 1,077, 1,275, 1,461, 1,327, 1,329. Floor 17 2,045, 2,040, 2,226, 2,314, 2,060; 1,900, 2,483, 2,451, 2,290, 2,372. Medians: floor 1 352; 336, floor 6 2,229; 2,170, floor 7 692; 725, floor 16 1,287; 1,327, floor 17 2,060; 2,372 (above main's five; its tick time rose with it, medians 175.6; 205.5 microseconds, and no system's view stood out). Five more pairs, branch first, load 31 to 71%: floor 1 385, 374, 346, 320, 320; 316, 354, 366, 353, 342. Floor 6 2,443, 2,339, 2,389, 2,450, 2,065; 2,406, 2,485, 2,270, 2,199, 1,883. Floor 7 842, 1,035, 858, 683, 701; 779, 860, 834, 776, 655. Floor 16 1,535, 1,769, 1,635, 1,168, 1,222; 1,531, 1,440, 1,372, 1,377, 1,262. Floor 17 2,579, 2,678, 2,423, 1,972, 2,164; 2,458, 2,549, 2,409, 2,323, 2,121. Medians: floor 1 346; 353, floor 6 2,389; 2,270, floor 7 842; 779, floor 16 1,535; 1,377, floor 17 2,423; 2,409, each branch median inside main's five figures; over the ten pairs the branch read higher on floor 17 in 4. Views built per view equal on every floor (13.0, 18.8, 12.9, 16.8, 18.3). With `--check` on the branch: no stale view on any floor. The views' changed code is `siteOf` (the atlas, bestiary and stations views call it): one more optional field. Browser: Edge headless at 1,440 x 900 on the dev server (5602, `--strictPort`), John's saves (seed 42) seeded and paused at load, resumed as the sampling began. At the Vermin Hall with 3 of its 6 wins: the last three fights, then "The vermin are driven out. A route to The Records Passage is now open." in the log rail under "🏞️ The Vermin Hall cleared. No encounters remain." (the rail lists newest first; the old order), at sample 44 of 70 (783 boxes); it is a log line in both builds, not a feed line. At the Tunnels with a Rusty Sword and Weapon Drop alone: "🤲 Your Rusty Sword lies in the dirt — you fight on bare-handed." in the fight feed after "Weapon Drop strikes the Hobgoblin for 97 — CRIT!" (60 samples, 765 boxes); with Gather and Impaling Swing: "🗡 Your Rusty Sword stays buried in the Hobgoblin — you fight on bare-handed." after "Impaling Swing strikes the Hobgoblin for 49" (60, 785); the style block read "Your Rusty Sword is on the ground." and "Your Rusty Sword is stuck in the enemy.". Box sampling, 200 ms, every box against its own first appearance, the layout box and the drawn rect: no box moved or resized in any run. The production build without the licensed folder (a worktree of the branch at `f2c1d12`, no image file in its `dist`, served on 5603 with `--strictPort`): the same three runs, the line at sample 50 of 70 (737 boxes), the dirt line (60, 737), the buried line (60, 757): no box moved. Screenshots in the session's scratchpad, not in git. For the user to confirm (differs from the old build): the Ready Spell refusal is in the skip log once per fight (the old was silent; as on main); the buried line names the foe through `the()` ("the Hobgoblin", and "The Toll Collector" with no doubled article; the old wrote "the <name>"); the clear sends `counters/changed` with 0 (the old deleted the key with no stat event; nothing listens for this key); the CON XP is an event delivered after the tick's handler, as every XP grant here (the old granted at once, before the hit's lines). Found, not fixed: on that fall-through the swing stamps the facet action's clock with 0 (`c.cooldowns['facet:<key>'] = 0`, a key in the saved fight; the old stamped nothing for a facet active; a clock of 0 blocks nothing). |
| 2026-11-28 | U6 | `ui-u6` | Spellcraft panel, each school tab as the old Spellcraft panel had it, on the rebuild's three Magic panels. Arcane (`arcane/ArcanePanel.svelte`, the old Arcane tab): the old intro and arrange lines (without the finger's clauses); the sentence strip: a palette word clicked or dragged in, a tile dragged to reorder, a tile dropped on its twin merged once the mastery allows, a click removes, a right click peels a layer (`arcane/strip.ts`: `moveItem`, `insertItem`, `foldItem` of the old `ui/lib/reorder.ts`, `mergeTarget` and `peelLayer` of the old panel's `mergeInto` and `unstack`); "n/cap words"; the preview (the target, mana, focus, stamina and cooldown row and the old card lines), the lock reason, the pool warning; 🪄 Inscribe (the strip clears only when the inscription went through) and Clear; the palette by kind in the old order and labels, sorted by level, a word above the Arcana level as "Lv n", the mastery numeral and the practice badge (a slot of its own whether shown or not), each word's card from a mark beside it (the old opened it on hover; a click on the word speaks it). The step 3 Words list and the palette's deep-form buttons are gone (not in the old build). The grimoire (`spellcraft/Grimoire.svelte`, under each school panel as it stood under each old tab): each row the bare reading (`resolveSpell`; a book entry carries `sourceData`, one copy per slice object, and `customName`), the school icon, the name's card (source, card lines, target, cost, cooldown, "Cast now"), the source line, prepare and cast on yourself in fixed widths (the clock runs down in place), rename in place (the box takes the focus; Enter or a click away commits), forget, "n/cap prepared for combat" with the prepared slots card. `src/ui/spellLines.ts`: the old `targetLabel`, `conditionEffects`, `grantLine`, `counterLines`, `specLines` (`spellCardLines`) and the cost row; the Combat panel's spell card prints them from the bare reading, as the old card did (U4 printed the short "Label: fact" lines of the reading in hand). Divine (`divine/DivinePanel.svelte`, the old Divine tab): the intro, the unassigned favour line, the axes in the old order and names (Worship, Pantheon, Nature, Alignment, Temperament, Domain) offering the tags any god carries, known or not (the old `axisOptions`), "Search the powers…" and clear, pantheon heads and "No pantheon", tiles with the portrait box (the glyph: no deity names an art file in either build) and "🕊️ <favour>", an open god's portrait (a click closes it), tags, favour, "+1 favor (unassigned)", "🙏 Devotion Lv", the description and the relations of every god, known or not, only when there are any; miracle cards with "<cost> favor · Devotion <n>", the description, the cost row and the card lines, "✅ In your grimoire" or "🙏 Receive" or "🔒 <reason>"; away from a table "🔒 Received at a Spellcrafting Table". Psionic (`psionic/PsionicPanel.svelte`, the old Psionic tab): the intro, the points line with the aim in a slot of its own, the rim labels (icon, name, count), the legend's dials with each axis's card, the quantity bars (by transform) with each quantity's card, the preview, the old tier and focus warnings, "🧠 Held in mind n/8" with its empty line and the chips (the shape as the chip's title, × forgets), 🧠 Shape (live for a shape the book holds: the command logs the refusal, as the old; step 3 disabled it), 📌 Memorise with its title, Clear; the draft is checked by `checkShapeFor`, the command's check over the view's cap and axes; the panel is listed only while the shutter is open (`panel.ts` `shown`, the old tab's gate). Martial planner and loadouts, on the Combat panel as the old build placed them, once the martial shutter is open: the loadouts row in the Active Skills list under its head (`martial/LoadoutsRow.svelte`: a chip per plan, apply, ✕ delete, the name box, Save current); the position planner under the stance and Active Skills block (`martial/MartialPlanner.svelte`, folded at page load; the fold and the lens live while the page lives, `plannerPrefs.svelte.ts`): the ring of known positions (the five universal ones on fixed seats), each technique of the pool an edge (the view's `edges` for a known move, the declared entries and exit for an unknown one), loops, lanes, gradients, the reflex orbit, planned, benched and not yet learned strokes; the weapon groups as a lens with each group's roster (+ Add, "in plan", an unknown move's unlock terms; Escape or a press outside closes it), "⚔ What I'm holding", Clear; a click holds a move or a position (the entry pulses in, the exit out, the caption says it); "In the plan n/m slots" in rotation order, a drag moves the row with `combat/move-active` (the old `moveSkillTo`, as the Active Skills list), ✕ benches. Core gap ported, in its own commit with the old tests: loadouts (the old `saveLoadout`, `applyLoadout`, `deleteLoadout`, `materialisedOrder`, `cloneTriggers` and `Loadout`): `martial` slice version 3 field `loadouts`, the commands `martial/save-loadout`, `martial/apply-loadout`, `martial/delete-loadout` (a blank or unknown name answers a reason; the old returned silently), the requests `combat/materialise-rotation`, `combat/apply-plan` and `spellcraft/set-prepared-now`, the view's `loadouts` and `loadoutUids` (kept per shelf array). Martial panel (`martial/MartialPanel.svelte`): the lessons of the teachers at the player's spot, each as the old Location panel's row under "🥋 Training" (a technique's declared positions, its description, "Needs <terms>" and "Needs a technique that leads into <position> first" while held, Refine for a rough form, "✓ learned"; a school's stance; new `LessonRow` fields `desc`, `from`, `to`, `requires`, `requiresMet`, `missing`, `refine`), the action slot one width. Leftovers of U4 and U5: the stance card stays on the Combat panel's style block, the Martial panel's is gone; the techniques with their bench switch and Honed fork stay under their home skill in the Skills panel, the Martial panel's list is gone (with its positions list, edge list and sheathe row, which the style block and the planner have); the over-slots line and the Active Skills help name the Skills panel for the bench (the old named the Skills tab); spare marks never mark a piece a saved loadout names and count it in the hand budget (`SpareInput.named` is the martial view's `loadoutUids`, passed to `spareInputOf` by the Pack and the slot picker). Differences for the user to confirm: the three benches are three Magic panels (step 3); a word's card opens from a mark beside the word, the cards of an axis, a quantity, a spell's name and the prepared count on a click (the old: hover); the planner holds a move on a click (the old also on hover); the divine filters are chips per axis (the old folded each axis into a dropdown, `TagPicker`); the preview (9 rem), the palette (20 rem) and the grimoire (16 rem) have fixed heights and scroll inside (the old grew); the arrange lines leave out the finger's clauses, and a long press on a merged tile peels a layer (the right-click handler; the old did nothing on a long press); the Martial panel holds the teachers' lessons (the old: the person's card on the Location panel); the pool warning's figures go through `fmt`. Same as the old build, noted: the card line of a flat dot reads "9.2 + Heat per second" (the old `conditionEffects` joins the rate and the type with " + "); a sentence written with a deep token prints it raw in its source line ("fire:2"); the planner's caption reads "in your plan." after a full stop. Not ported: the planner's ⚙ and double click (the entry config window, U7); the finger's pick path of the strip and of the plan list, the held shape chip's long press (U10). Todos: 1 now a test (`martial.test.ts`, a plan wider than the slots is trimmed); new `loadouts.test.ts` (the ten "loadouts" cases of the old `tests/triggers.test.ts`, the shelf in the view, the materialised order, the log line), `arcaneStrip.test.ts` (the old `reorder.test.ts` cases of `moveItem`, `insertItem`, `foldItem`; the merge and peel rules), `spellLines.test.ts` (the old immunity case of a granted status, the card lines), `planner.test.ts` and `magicPanels.test.ts` (server renders), one case in `spares.test.ts` (a saved plan keeps a piece unmarked through the views). Outcome digests: every state hash re-recorded, nothing else (the martial field `loadouts`, empty in every run and climb; with the field stripped the idle and floor 1 runs hash to their recorded values). `npm run verify` on the final tree: svelte-check 0 errors and 0 warnings, 164 test files passed and 1 skipped, 4,254 tests passed, 4 skipped, 71 todo (one fewer than main), the budget (4), budget-world (3), speed (6) and John (14) projects passed with the recorded digests, the build done; no `VITEST_MAX_FORKS` needed. Browser: Edge headless at 1,440 x 900 on the dev server (5602) with John's saves of main (U5b's), migrated and seeded (`.scratch-u6/seed-u6.ts`; `.scratch-*` folders are local and gitignored, their files are not in the repository): `table` (floor 6 at The Reading Hall, a Spellcrafting Table: Arcana 12, Devotion 3, Psionics 5 with the shutter open, fire mastered to tier 2, four spells of three schools, three gods met with favour and three unassigned, a held shape, the martial shutter open), `tablelow` (the same at Intelligence 1), `teacher` and `teacher2` (the Gym: nothing known; Gather taught and Lunge rough), `fight6` and `fight17` (floors 6 and 17, the martial shutter open, a loadout saved; floor 17 with the table's book). Clicked, each with what it changed: palette words (spoken), a twin drop (fire fire to flame), a right click (flame to fire), a reorder drag, a palette word dragged in, a tile click (removed), Clear, Inscribe (Ice Pierce written, the strip cleared, the log line), the same sentence again (refused before Inscribe, the button off), a sentence over the pool at Intelligence 1 (the warning), the fire and mend cards, a spell's card, the prepared slots card, prepare (2/3), cast on yourself (healed, "⏳ 9s"), rename (the box focused, Enter), forget; a god opened, +1 favor (12 to 13, unassigned 3 to 2), Receive (Fold Space written), the portrait closing the god, an axis chip, a search with no match, clear; a ring (Force 2), the dials, an axis card, a quantity card, Memorise, Clear, a held shape recalled, × forgets, Shape of a shape in the book (refused, logged) and of a new one (written); Learn (Gather) and Refine (Lunge); the loadouts row (Enter, Save current, apply with its log line, ✕); the planner's fold, an edge, a node, a reflex chip and a plan row (the caption and the pulses), a group chip (the lens), the ▾ roster, Escape, a double click on a group, a press outside, What I'm holding (Unarmed), Clear, a plan row dragged first (the Active Skills order follows), ✕ (benched, 5/6), + Add from the roster. Box sampling, 200 ms, every box against its own first appearance, the open card and windows left out: the strip and Inscribe (27 samples, 665 boxes), the grimoire (21, 681), the divine shelf (22, 629), the wheel (33, 686: the dev build's "Dev log (n)" button changed width when Shape's refusal was logged, nothing else), the loadouts row (16, 919), unfolding the planner (6, 994), the planner's clicks (32, 1,090): no box moved; a lesson taught: Refine (6, 527) none; Learn Gather (6, 528) moved the rows under it 19 px up, because Lunge became reachable and its "Needs a technique that leads into Coiled first" line went away, as the old row's did. Through a fight, no input: the Combat panel with the planner open on floor 17 (60 samples, 1,067 boxes) and floor 6 (60, 987), then the Arcane (30, 575), Divine (30, 649), Psionic (30, 570) and Martial (20, 527) panels on floor 17 and the Arcane, Divine and Martial panels on floor 6 (the Psionic panel is not listed there: that save's shutter is shut): no box moved. The build without the licensed folder (a worktree of the branch on drive C:, preview on 5603 with `--strictPort`): every scenario above again; no box moved, but for the lesson rows under Learn as above. On both builds a real mouse press on a planner edge, a position, a reflex chip and a wheel ring hit the shape (checked with `elementFromPoint` before the press) and did what the click does. Screenshots of both builds in the session's scratchpad, not in git. View cost, `scripts/view-cost.ts` on John's saves of main (written from main's worktree), five alternating pairs, both trees as worktrees on drive C: (U5c found that the drive changes the figures), machine load 1 to 7% at the start of each run, microseconds per view (main; branch): floor 1 244, 240, 249, 239, 239; 241, 244, 240, 248, 217. Floor 6 1,289, 1,247, 1,290, 1,283, 1,301; 1,340, 1,272, 1,282, 1,286, 1,285. Floor 7 460, 443, 454, 458, 455; 448, 461, 447, 449, 446. Floor 16 778, 778, 787, 779, 801; 788, 784, 782, 779, 784. Floor 17 1,303, 1,288, 1,323, 1,272, 1,332; 1,318, 1,298, 1,308, 1,334, 1,340. Medians: floor 1 240; 241, floor 6 1,289; 1,285, floor 7 455; 448, floor 16 779; 784, floor 17 1,303; 1,318; each branch median inside main's five figures. Views built per view equal on every floor (13.0, 18.8, 12.9, 16.8, 18.3). The martial view (built on every tick of a fight), its own medians (main; branch): 11; 11, 60; 59, 48; 47, 52; 52, 54; 55. With `--check` (the stale view check after every view) on the branch: no stale view on any floor. Speed, the `speed` project in three alternating pairs, both trees as worktrees on drive C:, machine load 10 to 13% inside the runs (main; branch): floor 1 29.98, 30.08, 30.39; 31.12, 32.22, 30.96. Floor 6 59.27, 59.86, 58.80; 57.69, 58.68, 59.39. Town 11.08, 10.81, 11.05; 10.67, 11.08, 11.13. Floor 7 41.69, 40.04, 39.84; 40.73, 41.22, 41.92. Every run passed (floor 6 at 80 to 83% of its limit). Medians: floor 1 30.08; 31.12, floor 6 59.27; 58.68, town 11.05; 11.08, floor 7 40.04; 41.22. The branch's floor 1 and floor 7 medians there were 3.5% and 3% above main's, so both states ran alone in fresh processes on main's states (`tests/speedRun.ts`), five alternating pairs each, machine load 10 to 13%: floor 1 31.31, 30.87, 30.56, 30.85, 31.65; 31.35, 30.65, 30.07, 30.81, 30.08 (medians 30.87; 30.65). Floor 7 41.55, 41.32, 42.00, 39.45, 41.43; 41.54, 42.29, 42.12, 40.69, 41.47 (medians 41.43; 41.54, inside main's five figures). No cost there; nothing the branch adds runs in catch-up (commands, requests, views and an empty slice array). Fixed after the first report, on the user's decision (`79d035e`, `ba7d680`, `85fd225`): (1) the table gate of the old window, in the UI only: away from a Spellcrafting Table the grimoire's prepare and stand down, rename, forget, and cast on yourself of a spell that is not prepared are off, each with its reason in its title, and a line under the grimoire's head names the tables (laid out at a table too, empty); "+1 favor (unassigned)" is off and reads "🔒 +1 favor at a Spellcrafting Table". The grimoire's rows read anywhere, a prepared working is cast on yourself anywhere (as from the old Combat panel's card), a loadout's apply re-prepares spells anywhere (as the old core); the commands do not check the spot, as the old ones did not. (2) U4 defect, fixed: the Active Skills arrows and drag and the planner's drag wrote the drawn actives through `combat/set-rotation`, so a spell stood down left the stored order and came back last when prepared again; the new command `combat/move-active` is the old `moveSkillTo` over the materialised order (shared with `combat/materialise-rotation`; a move onto itself or of an unknown id answers a reason), so it keeps its place; rotationText's `moveBefore` is gone. (3) U4 defect, fixed: the Active Skills spell card printed its cost, name, clock, mark and cast button from the reading in the caster's hands; it reads the bare spell, as the old card did (old `CombatPanel.svelte` 139-153, 1043-1055, 1103); the figures are the same under today's rules (word levels change only power; a shape's focus cost is its point total). Tests: `rotationMoves.test.ts` (the old `triggers.test.ts` cases "moveSkillTo places an entry before a target, or last for null" and "reordering steps across a HIDDEN entry rather than being eaten by it", a stood-down spell keeps its place, a move materialises the order), `activeSkills.test.ts` moving through the command and stating its reasons, `magicPanels.test.ts` (the grimoire away from a table and at one, the card's bare cost). Outcome digests unchanged. `npm run verify` after the fixes: exit 0, svelte-check 0 errors and 0 warnings (1,010 files), 165 test files passed and 1 skipped, 4,261 tests passed, 4 skipped, 71 todo, the budget (4), budget-world (3), speed (6) and John (14) projects passed with the recorded digests, the build done. Browser after the fixes: Edge headless at 1,440 x 900 on the dev server (5602), three seeds of `.scratch-u6/seed-u6.ts`: `table` (The Reading Hall), `away` (The Great Hall: Water Mend prepared, Fold Space written and not prepared), `order` (The Reading Hall, the rotation Fire Pierce, Gather, Heavy Blow, Sidestep, Lunge). At the table the gate line is empty and each control acts: prepare (1/3 to 0/3), rename (the box opens), forget (4 rows to 3), cast Water Mend on yourself (its cooldown), +1 favor (12 to 13). Away the line names The Reading Hall, The Nine Chapels and Arcane Library; prepare, rename, forget and Fold Space's cast are off, each with its reason in its title, and a press changes nothing (2/3 stays, no rename box, 5 rows stay); the prepared Water Mend casts (⏳ 7s); "+1 favor" is off and reads "🔒 +1 favor at a Spellcrafting Table", the favour stays 12; the Divine panel's grimoire shows the same line. Order: Fire Pierce stood down at the table leaves the Active Skills list; ▲ on the last card (Lunge before Sidestep), Sidestep dragged before Gather, and in the planner the last plan row (Lunge) dragged first; Fire Pierce prepared again comes back first: Fire Pierce, Lunge, Sidestep, Gather, Heavy Blow, its card at 💧3. Box sampling, 200 ms, around each press sequence: at the table the grimoire (16 samples, 666 boxes) and +1 favor (6, 674); away the grimoire (15, 568) and +1 favor (6, 696); the order run's stand down (6, 666), arrow and drag (7, 825), planner drag (5, 907) and prepare again (6, 666): no box moved. View cost and speed not run again: no view builder changed (the three commits touch the panels, the grimoire, the combat command list and tests; `atTable` and `tables` were in the three views before). |
| 2026-11-29 | U7 | `ui-u7` | Craft panels, the entry config window and the tag picker. Alembic (`alchemy/AlchemyPanel.svelte`, the ordered bench of the old `panels/BenchPanel.svelte` and its window title): the bench's icon and name, "Alchemy · Lv n" (the old bench button), the bench's text (content: the Alembic's `desc` and the brew outcome's `desc` of the old `disciplines.text.ts`, left out in step 3); the strip of six fixed steps with arrows, a step's cell (the reagent, the grade badge, the held count, red when the layout needs more), "#n" or the step's name, the ◀ ▶ nudge, the step's card from its ⓘ (old `describePiece`: grade and strength, the reagent's text, "Step n: …"; an empty step "Optional · select to fill"), a step not open a locked box and the old line "🔒 <step> at Alchemy n"; the well of one height with the picker (the step, clear, ✕; every held reagent best grade first, "<grade> · n held · ×m strength"; "Nothing you own belongs here.") or the reading; the preview (the brew, its form and verb, "known formula", Volatility, Potency, the old effect lines 💥 💚 ✨ ☠️ 🩹, "No effect. See “Not used by” below.", "Worth about n gold", the summary); the run line of the old bench ("⏳ s", the count unless a single brew, "×n per pass" from the benches view), ⏹ Stop, ⚗️ Brew, ×n, All, Keep going, Clear; the Satchel (the old intro with "· ready in s", the oil line, a row per flask group with its use button in one width, the flask's card from its name with the old card lines `effectLines`, "🔒 <reason>"). Kitchen (`cooking/KitchenPanel.svelte`, the cooking half of the old bench and its window): a tab per bench at the spot, the bench's name and level, "📒 Cook's Book" at every bench of the cooking skill, the bench's text, "Recipes known" with each card's combination, "Cook for"; the stove on the heat track (`cooking/HeatTrack.svelte`, old `lib/HeatTrack.svelte`, over U0's `heatTrack.ts`: the axis, a row per timed slot with its entry, bar, end mark and tail, a locked row's "opens at Cooking n", a cook-time row per readable window with its windows, mark and dish, the outside-time row with the legend, the hint, the playhead of a cook); the other benches' stations around the slab, each in its own place; a slot's card from its ⓘ (the grade, the heat, cookware, a cut's evenness, the favoured cut, the tags, "Already edible on its own", an empty slot's entry); the well one line with no picker on a dish bench (none on the stove) and full height with one, as the old; the dish with U0's `GradeLedger.svelte` (mounted here; `src/ui/foodLines.ts` is the old `foodLines` and `restoreText`; the sell price at the stats view's `goldGain`); Cook alone on a dish bench, ×n, All and Keep going at the cutting board only (step 3 drew them at every bench); the plate card (`cooking/PlateCard.svelte`, old `lib/PlateCard.svelte`) in a reserved slot under the buttons: the last cook at this bench since the layout changed (`cooking/cooked` heard while the panel lives), gone when the panel closes; the Cook's Book a window (`cooking/CookBook.svelte`, old `lib/CookBook.svelte`, over U0's `bookView.ts`) from the bench's title. A bench opens with the run underway there, else its last layout (old `startingLayout`; the benches view's job carries `placement` and `duration`); the Alembic too. Chromosome (`mutagens/ChromosomePanel.svelte`, the old Chromosome panel and refining bench): the head (the body's icon, name and grade, the coefficient line or "No main gene is slotted…", the gene's unlabelled prose, "🧬 A nuclease rewrote you", the size chip and its card, the body's own capability chips of `bearerGrants` in the old words of `describeGrant` with " · nothing reads this yet" (Vashkāra's `arms:+4` and `telekinetic:6` show: U5b leftover), the ability block (⟳, the old card lines, the rotation line, "🧬 Your graph rewrote it", "Priced off"/"Amplified by"), the capacity bar and line, "Over budget by…"); the diagram (a connection cycles establish, cut, restore as the old; widths by length; the doors' glyphs; socket badges; the legend; "🧵 n histones ·" and a button per unpaid connection); the picker (the centromere's or a socket's, "↩ Own sequence" or "✕ Empty it", Close, the settling or biomatter line, a row per kind with its grade chips, the kind's card from its ⓘ); the arm cards in the old order (the route count's card, the arm's sentence, "The body itself" and "Delivers" with "→ <now>" of `modEffective`, live grants and types, "also arriving: … — carried faithfully, read by nothing …" in the old words (U5b leftover: a routed grant no longer prints raw), each route with its path, amp, half, capped and weight, and its card; the route's light follows its card); the stranded line; the culture bench under the board as the old refining bench (its subject slot and picker, the ladder preview and its card, "Nothing refines past Divine.", "Put a gene or a mutagen on the bench.", the run, 🧫 Refine, Clear; step 3's "Refine all" is gone: the old bench had no batch buttons). `src/ui/geneLines.ts`: the old `describeGrant`, `mutagenLines`, `geneArmNotes`, `modEffective`, `geneAbilityLanded`, `geneAbilityLines`; a wind-up and a buff gene ability say they wait for a later port. Entry config (`combat/EntryConfig.svelte`, old `lib/EntryConfigModal.svelte`): what the entry is (a technique's text, move, positions, built-in reflex, reps and the drill switch; a spell's bare reading; the body's tool; the ability's action), Enabled (a technique's bench switch through `martial/set-slotted`, off with the old title while every slot is in use), the event, a row per condition (subject, operator, an option list or a number and its unit, ✕), "+ Add condition", the Loadouts line; every edit writes the whole trigger with `combat/set-trigger`. It opens from a ⚙ on each Active Skills card (U4 leftover: the old opened it from the name, which opens the card here), from a plan row's ⚙ and a double click on the row's move (U6 leftover), the plan's head "— priority: top first · ⚙ configures". `src/ui/triggerPicker.ts` is the old picker of `triggers.ts` (the events, the subjects in the old order with their options and visibility, `opsFor`, `freshCondition`, `describeCondition`). Tag picker (`src/ui/components/TagPicker.svelte`, old `lib/TagPicker.svelte`): one category folded into a dropdown, single or multi pick, Any, closed by Escape or a press outside; the divine shelf folds each axis into one (U6 leftover), the Bestiary each category with the old search text and Clear shown while a filter is on. Shared: `src/ui/components/GradeBadge.svelte` (old `lib/GradeBadge.svelte`); `Tip.svelte` takes `ontoggle`. Earlier defects fixed, each in its own commit with a test: U0's `tierColour` named `--text-dim`, which no stylesheet defines (`d9e2fe9`); U4's Active Skills ⚡ line printed a pool's and a technique's subject by its id ("player.hpPct <= 30") and an enum value without its glyph (`8b5202a`); U4 and U5's card of the body's tool priced every gene ability as a blow ("0 bludgeoning damage now" on a volley) and now prints the old card lines and cost (`e1bf6e0`). Found by the browser check and fixed (`f2be56c`, `d00a306`): a thrown flask moved the Satchel's rows and the next row's button changed width with its verb; the Active Skills ⚙ at the end of a card's first line pushed past a narrow card (it sits at the end of the second line); the culture bench's option class and count class changed the Chromosome head and the grade chips; a press on a socket left the browser's focus box. Gates kept: brewing at an Alembic, cooking at a cooking bench, refining at a culture bench (each away names the spots); the Cook's Book at a cooking bench (the old opened it from a bench window; away the button is off, "🔒 📒 Cook's Book at a cooking bench"). No core rule was missing; no core gap left. Todos: 1 now tests (`mutagens.test.ts`, the old "what a gene ability says about itself" cases: the volley, the wind-up's figure, Refutation's ward, the capability words, `geneArmNotes`, `mutagenLines`; the wind-up's "when it lands" words wait with the wind-up); new `craftPanels.test.ts` (the Alembic, the Satchel, the kitchen, the Book, the board, the culture bench), `entryConfig.test.ts` (the picker, the window, the controls, the tag pickers), `geneCard.test.ts` (with `tests/OpenTip.svelte`, a Tip drawn open in a server render). Differences for the user to confirm: a step's and a slot's card opens from an ⓘ, the picker options carry their card's facts inline, a picker row's card per kind (the old: hover cards per chip); a step not yet open is a locked box (the old drew only open steps); the Satchel stays when empty with "No flasks. Brew them at an Alembic." (the old hid it), and the old strip of brewed flasks under the bench is not drawn (the Satchel is in the same panel); the kitchen is one panel with a tab per bench (the old: a window per bench); the heat track's rows are 48 px with 40 px squares at every width (the old desktop: 38 and 34); the culture bench stands under the board (the old: its own window); a route lights while its card is open (the old: on hover, a tap on a finger); "Combat panel" and "✦ Ability panel" where the old said "tab"; the attribute of an attribute-priced ability prints at the price's own value (`formulaAttr`; the old `attrValue`; one gene, left behind). Same as the old build, noted: a seasoning's, garnish's, glaze's or sweetening's option reads "inert" (the old picker read every adornment as a rune's); the Satchel card's restore line names the pool by its id ("💚 restores 30 hp"); the planner's own condition line names the event by its id ("onHit · Enemy HP < 40%"); the old gene card printed an attribute at its real value while the price read the formula value. Not compared (not in U7's list): the Rune Table against the old carving bench. Outcome digests unchanged (the John and budget projects passed with the recorded digests on every commit). `npm run verify` on the final code: exit 0, svelte-check 0 errors and 0 warnings (1,023 files), 168 test files passed and 1 skipped, 4,301 tests passed, 4 skipped, 70 todo (one fewer than main), the budget (4), budget-world (3), speed (6) and John (14) projects passed, the build done. Browser: Edge headless at 1,440 x 900 on the dev server (5602, `--strictPort`) with John's saves of main (written from main's worktree at `4edd3b5`) seeded (`.scratch-u7/seed-u7.ts`): `alembic` (The Alembics, Alchemy 12, every reagent at C, B and A, four flasks), `kitchen` (the Granary Kitchens, Cooking 10, a pantry, the Seared Stew card read, dishes in the Book), `vivarium` (Vashkāra worn: 478.5 capacity against 35, so every edit is refused, as the rule says) and `troll` (the troll gene), `config` (three techniques, a spell, a condition on Sidestep), `filters` (floor 17, three gods), `fight6` and `fight17` (four flasks, a pantry). Clicked, each with what it changed: the step cells, reagent options, ◀ (two steps swapped), clear, ✕, the step cards, Brew (the run line, the brew logged), ×5 (0 / 5, 1 / 5), Stop, a flask's card, Drink (the clock); the Book window, the three cook lengths (the rows moved with them), the track cells, the options, the slot card, the ledger open and shut, Cook (the playhead, the plate card "B Fine Hearty Stew · made 4 · best Fine"), the Cutting Board tab, its board and technique, Keep going, Stop; a socket (picker), a row's card, a grade chip (placed), a route (card, one edge lit, out when the card closed), an arm's count card, a connection twice (established, then cut), an unpaid button (established), the centromere (picker), the bench's subject, its preview card, Refine, Stop; the ⚙ of Sidestep's card (the window), the event, + Add condition, a subject changed to an option list, an operator and a number, ✕, Enabled twice (benched, slotted), the card's name (its card, the ⚡ line in the old words), the planner's ⚙ and a double click on a row (each the move's window); the divine shelf's Worship dropdown (a pick kept it open, Escape, Any, a press outside), the Bestiary's Material (a pick closed it), Clear; a Fume thrown in a fight. Every press hit its control. Box sampling, 200 ms, every box against its own first appearance, the open card and windows left out, the run bars and the heat track's playhead counted as fills: the Alembic (54 samples, 598 boxes; a run of five 29, 622; the Satchel 14, 622), the kitchen (31, 637; a cook 55, 657; the board 33, 664), the board (troll: 32, 625; the bench 24, 624), the config window (27, 855; the planner 16, 855), the filters (19, 587; the Bestiary 11, 794), and through a fight with no input on floors 17 and 6: the Alchemy panel (40), a Fume thrown (14), the Kitchen (20), the Chromosome (20) and the Combat panel (20): no box moved. The build without the licensed folder (a worktree of the branch on drive C:, `vite build` there, preview on 5603 with `--strictPort`): every scenario above again; no box moved, no page error. Screenshots of both builds in the session's scratchpad, not in git. View cost, `scripts/view-cost.ts` on John's saves of main (written from main's worktree), five alternating pairs, both trees as worktrees on drive C:, machine load 0 to 9% at the start of each run, microseconds per view (main; branch): floor 1 243, 242, 240, 223, 242; 254, 242, 240, 241, 241. Floor 6 1,267, 1,270, 1,269, 1,316, 1,276; 1,293, 1,274, 1,306, 1,260, 1,322. Floor 7 449, 455, 463, 466, 459; 459, 458, 473, 434, 450. Floor 16 802, 774, 777, 781, 779; 781, 786, 804, 772, 793. Floor 17 1,299, 1,356, 1,328, 1,335, 1,335; 1,282, 1,351, 1,346, 1,286, 1,326. Medians: floor 1 242; 241, floor 6 1,270; 1,293, floor 7 459; 458, floor 16 779; 786, floor 17 1,335; 1,326; each branch median inside main's five figures. Views built per view equal on every floor (13.0, 18.8, 12.9, 16.8, 18.3). With `--check` (the stale view check after every view) on the branch: no stale view on any floor. A first run had a mutagens view field `attrValues` (six derived reads on every build, for the card line's attribute): the mutagens view read about 5 microseconds above main's on every floor and floor 1's median 9 above main's five; the field was removed (`10aeac0`) and the figures above are the final code's. Speed, the `speed` project in three alternating pairs, both trees on drive C:, machine load 2 to 10% at the start of each run (main; branch): floor 1 30.24, 30.80, 31.23; 30.04, 30.05, 31.77. Floor 6 59.01, 59.79, 59.05; 58.63, 58.98, 59.88. Town 10.50, 11.13, 10.81; 10.66, 11.00, 11.05. Floor 7 41.26, 40.18, 39.82; 40.71, 40.27, 39.63. Every run passed. Medians: floor 1 30.80; 30.05, floor 6 59.05; 58.98, town 10.81; 11.00, floor 7 40.18; 40.27. Town and floor 7 read 1.8% and 0.2% above main's, so both ran alone in fresh processes on main's states (`tests/speedRun.ts`), five alternating pairs each, machine load 8 to 11%: town 10.57, 10.99, 10.81, 11.43, 11.02; 10.82, 10.57, 11.11, 10.65, 11.17 (medians 10.99; 10.82); floor 7 40.41, 41.50, 40.91, 40.90, 41.02; 40.01, 41.29, 40.45, 39.82, 41.51 (medians 40.91; 40.45). No cost there; nothing the branch adds runs in catch-up (panels, view text, and the benches view's copy of a running job's layout). |
| 2026-11-29 | U7b | `ui-u7b` | Rune Table (`runecarving/RunesPanel.svelte`): the carving bench of the old `panels/BenchPanel.svelte` and its window, compared line by line in section 2, U7b (20 lines). Ported (`48f92a9`): the window title and the bench's text ("💎 Rune Table", "Runecarving · Lv n", the discipline's text); "Showing effects in a" with ⚔️ weapon, 🛡️ armor and 💍 accessory, weapon first; the slab in the middle with its cuts (the First Rune above it, the Second and Third below once open) and the four stations around it (inlay, color, two adornments, the carving tool), captioned as the old `stationName`; a cell's "+", icon, grade colour (the accent for a cut), grade badge and held count, red when the layout spends more (old `stockNote`); a cell's card from the ⓘ beside it (old `describePiece`: a cut's text, "On a <grade> slab: …", "Cut n×: …"; a slab's, an adornment's or a tool's strength, then "Scales everything cut into it", "Adds: …" or the two tool lines, then the material's text; an empty slot's "Optional · select to fill" or "Required · select to fill"); "🔒 Second Rune at Runecarving 10"; the picker well of one height (the slot's name, clear, ✕; an option per cut open at the level or per held grade of a material the slot takes, best first, each with the old option card's facts; "Nothing you own belongs here."; "Select a slot to fill it."); Escape closes the picker, after an open card; the preview line (the rune's icon and name, "known work", "💥 n%" at one decimal, the danger colour over 35%) with its card (the rune's text, a head and a line per context the rune works in, "💥 n% chance the slab splits", "Worth about n gold"), else the check's reason; 💎 Carve (off, the reason as its title) and Clear; the carved pile under the buttons ("Carved and unsocketed: socket them from the Equipment or Inventory panel." and a square per carving in its slab's colour, with its card: "n cut(s) · <grade> slab" and a line per context it works in); the bench opens with the layout last left at it, the open slots only (old `startingLayout`). The card lines and option facts are `runecarving/bench.ts`. Removed: the step 3 panel's "Loose runes" card (Sell; Discard in one press) and "Rune slots" card. Sale and discard stand on the Inventory panel and sockets in the gear windows (U5), where the old Equipment tab had them, as U6 kept one stance card. View: a held rune's `quality` and `cuts`, `has` on each context line; the `gear` list and `goldGain` are gone (no reader). Step 3 defects fixed, each with a test that fails on main's code (checked in main's worktree): the navigation listed the Runes panel while the shutter was shut and the panel printed the flag's id (`86edb7e`: `panel.ts` `shown`, as Psionic and Wuxin; `tests/runecarving.test.ts`); the recalled layout was taken whole, so a slot closed at the level (a prestige) made `checkCraft` refuse with "Slot locked" and no cell was drawn to empty it; the split chance read as a whole percent; Discard took one press where the old asked first (`48f92a9`; `tests/runeTable.test.ts`). Gates kept: the shutter (the navigation, the room and the map card leave the bench out while it is shut); carving at a Rune Table (away, the panel names the spots: The Long Bench, Workshop); the second cut at Runecarving 10 and the third at 25 (the locked line; a slot not open is not drawn); a cut open at its level only (the picker); Carve off while the check refuses, the reason on the line and as Carve's title. No core rule was missing; no core gap. Todos: none names the Rune Table (70 todo, as main). New tests: `tests/runeTable.test.ts` (the panel in server renders at and away from a table, at Runecarving 1, 10 and 25, a laid-out bench, a named work, the pile; the card lines, `stockNote`, the options, the preview and pile cards, `stationName`; the opening layout and the refused closed slot; the view's fields), `tests/runeTableCards.test.ts` (the cards drawn open through `tests/OpenTip.svelte`), a case in `tests/runecarving.test.ts` (the shutter). Found and filed: Escape does not close the Alembic's, the Kitchen's or the Chromosome panel's picker (under U7); the Rune Table's grade colours drawn raw (U9); its narrow rules, coarse-pointer sizes and the Android back button (U10); for the user to place, the old Location panel's Workbenches list (no rebuild panel draws it, for any bench) and the old shop's ware cards and ware window (with the rune slot range while runecarving is open; the rebuild's Shop panel lists the name, the price, Buy 1 and Buy 5; no port lists the shop). Differences for the user to confirm: a cell's card opens from an ⓘ beside it and the options carry their card's facts inline (as U7's benches); the preview's and a carved square's cards open on a click (U0's Tip); the carved line says "Equipment or Inventory panel" for the old "Equipment tab" (the old tab held the worn gear and the pack, two panels here) and a colon for the old dash; the Runes panel lost the step 3 cards (sale, discard and sockets stand once, where the old had them); away from a table the panel shows its head and the line naming the spots (the old drew the bench only at a table; U7's benches do the same). Outcome digests unchanged (the John and budget projects passed with the recorded digests on both code commits). `npm run verify` on the code commits, `VITEST_MAX_FORKS=4` (at the default the first run timed out the combat case "the benchmark post takes a beating for hours" at 5,000 ms under load): exit 0, svelte-check 0 errors and 0 warnings (1,026 files), 170 test files passed and 1 skipped, 4,319 tests passed, 4 skipped, 70 todo, the budget (4), budget-world (3), speed (6) and John (14) projects passed, the build done. Browser: Edge headless at 1,440 x 900 on the dev server (5602, `--strictPort`) and on the build without the licensed folder (a worktree of the branch at `48f92a9` on drive C:, `vite build` there, `vite preview` on 5603 with `--strictPort`; it serves no image), seeded from John's saves of main (written from main's worktree at `672ec2b`; `.scratch-u7b/seed-u7b.ts`): `table` (The Long Bench, Runecarving 12, slabs at C, B and A, every station stocked, two carvings, a catalogue rune), `table1` (Runecarving 1), `table25` (Runecarving 25, no carvings), `away` (floor 6), `shut` (floor 6, the shutter shut), `socket` (`table` and an iron sword with two empty rune slots in the pack), `fight17` (floor 17, hunting, the shutter open, two carvings). Clicked, each with what it changed: the slab cell (three slab grades, A first, "Superb · 1 held ×2.5 strength"), a slab, two cuts of Might, an inlay, a tool and two garnets (the preview "🔺 Superb Rune of Might ×2 💥 9.9%"); the ⓘ cards of a cut ("On a Superb slab: +23 Damage", "Cut 2×…"), the slab, the inlay ("Adds: +4.8% Damage"), the tool and an empty slot; the preview's card; 🛡️ armor (the cards and the Color options read armor); ✕; Escape; a card open over an open picker (one Escape closed the card, the second the picker); a second click on an open cell; clear in a picker; Carve ("Carved: Superb Rune of Might ×2", the pile from 2 to 3, the slab and adornments off the bench, the cuts and the tool kept); the new square's card ("2 cuts · Superb slab"); Clear. At Runecarving 1 the two cuts open and Hearthward ("known work 💥 28%", its card, carved as a named rune); at 25 three Edge cuts ("×3 💥 4%", "Cut 3×") and on a B slab the refusal on the line and on Carve. Away: the head, the text, "Stands at: The Long Bench, Workshop.". Shut: the craft section lists Alchemy, Kitchen and Anvil only. Socket: the sword's window in the Inventory panel, a carving socketed through its select ("Socketed Twiceforged Seal into ⚔️ Iron Sword."), the bench's pile down to one square. Every press hit its control. Box sampling, 200 ms, every box against its own first appearance, open cards left out: the table run (99 samples, 595 boxes), idle at the table (30, 598), `table1` (23, 589), `table25` (29, 592), away (20, 510), and through a fight on floor 17 with no input the Runes panel (40, 525) and the Inventory panel (20, 646): no box moved. The build without art: every scenario again, no box moved, no page error. Screenshots in the session's scratchpad, not in git. View cost, `scripts/view-cost.ts` on John's saves of main, five alternating pairs, both trees as worktrees on drive C:, machine load 1 to 12% at the start of each run, microseconds per view (main; branch): floor 1 255, 247, 250, 250, 250; 231, 251, 249, 248, 228. Floor 6 1,579, 1,389, 1,371, 1,356, 1,327; 1,430, 1,350, 1,376, 1,344, 1,367. Floor 7 485, 471, 485, 495, 473; 484, 465, 467, 470, 480. Floor 16 852, 811, 820, 836, 819; 829, 834, 820, 851, 822. Floor 17 1,468, 1,420, 1,426, 1,406, 1,412; 1,493, 1,435, 1,417, 1,411, 1,434. Medians: floor 1 250; 248, floor 6 1,371; 1,367, floor 7 485; 470, floor 16 820; 829, floor 17 1,420; 1,434; each branch median inside main's five figures but floor 7's, which is under main's lowest. Views built per view equal on every floor (13.0, 18.8, 12.9, 16.8, 18.3). With `--check` on the branch: no stale view on any floor. The runecarving view alone (each system's view timed as the script does, three alternating pairs, medians main; branch): floor 1 not built, floor 6 9.25; 7.00, floor 7 2.84; 2.31, floor 16 5.93; 4.55, floor 17 11.47; 8.44 microseconds per view, built 90, 30, 30 and 76 times in 300 ticks on both (the gear list is gone). Speed, the `speed` project in three alternating pairs, both trees on drive C:, machine load 0 to 8% at the start of each run (main; branch): floor 1 31.38, 31.36, 31.54; 31.88, 30.84, 31.99. Floor 6 59.49, 64.56, 62.89; 62.99, 65.37, 63.09. Town 10.82, 10.85, 11.24; 10.77, 11.23, 11.13. Floor 7 42.31, 41.43, 43.06; 41.07, 40.71, 41.57. Every run passed. Medians: floor 1 31.38; 31.88, floor 6 62.89; 63.09, town 10.85; 11.13, floor 7 42.31; 41.07. Floor 1 and town read 1.6% and 2.6% above main's, so both ran alone in fresh processes on main's states (`tests/speedRun.ts`), five alternating pairs each, machine load 0 to 10%: town 10.63, 10.98, 10.82, 11.03, 11.05; 11.12, 10.66, 10.80, 11.09, 10.67 (medians 10.98; 10.80); floor 1 31.36, 31.07, 31.12, 31.88, 30.47; 31.49, 32.12, 31.01, 30.57, 30.00 (medians 31.12; 31.01). No cost there; the branch changes a panel and a view, and catch-up (`runHeadless`) builds no view. |
| 2026-11-29 | U7c | `ui-u7c` | Craft pickers, workbenches, shop: the three gaps U7b found, compared line by line in section 2, U7c (Escape 6 lines, Workbenches 5, shop 9). Escape (`d4b54d5`): `src/ui/overlays.ts`, the old `lib/overlays.ts` (by layer, then arrival; one Escape closes the topmost; the listener is on the window's bubble phase, so a card (Tip) and a tag list (TagPicker), which stop Escape on the capture phase, and a window (Modal, the orrery), which stops it at its backdrop, close before anything on the stack, as their old layers stood above `page` and `drawer`). On the stack: the Alembic's step picker, the Kitchen's slot picker, the Chromosome board's socket picker and its culture bench's picker on `page` while open (old BenchPanel 440 to 444, ChromosomePanel 414 to 418); the Rune Table's picker (U7b's window listener gone); the log drawer on `drawer` (its own Escape gone); the keeper's dare, the evolution pick and the prestige review on `hold` with no close. Bench request (`9395bba`, a U2 defect): the map card's Open, Go & open and On arrival opened the Kitchen at the room's first bench whichever cooking bench was pressed; the request carries the bench (`panelRequest.bench`), the shell hands it to the panel it opens (`fulfilPanelRequest`, `benchAsked`), and the Kitchen opens at it (`takeBenchAsked`, at mount and while open). Workbenches (`f40a2c1`): the Location panel's list under the Activities card (the atlas view's bench features, so the shutters hold as the old `visibleBenches`; the icon, the name, "<discipline> · Lv n" from the skills view; the spellcrafting table's "Arcane · Divine" and " · Psionic" from the psionic view; not drawn while walking; a button opens the bench's panel at that bench; 14 rem columns, so a level gaining a digit moves no button). Shop (`f1dd23a`): the Shop panel as the old counter: the head ("🪙 <shop>", the person, "known customer" or "stranger prices — say hello", "n gold on you", 🤝 Say hello while not greeted; step 2's Gold card is gone); a card per ware in 9.5 rem columns (the icon, the name, "have n" with its line kept at 0, the facts of `shops/wares.ts` `wareFacts`, the price, Buy, and ×5 on a material that teaches no recipe (the follow-up at the end of this row); off with the reason as their title and the card dimmed while the gold is short); the ware window (`shops/WareWindow.svelte`) from the card's upper part, with the old lines and the price line, reading the live shelf. View: each shop line's `quality` and `met` (the condition reader is made only for an item with requirements). Earlier-port defects fixed, each with a test: U2's map card bench buttons (`9395bba`; `tests/workbenches.test.ts`); U7b's Rune Table and U0's log drawer read Escape with their own window listeners, so one Escape closed the drawer and a picker under it together, and a window that holds play did not shield a picker (`d4b54d5`; `tests/overlays.test.ts`). Found by the browser check and fixed before the shop commit: a gold count losing a digit moved Say hello in the head (the terms now take the line's free width; the card's price and title, and the window's price line, likewise). Found and filed under U10: the Wuxin panel's pick and drag and the planner's open roster (U6) are off the stack; a Modal under a window that holds play closes on Escape; the log drawer closes on a press outside while a window is up. Gates kept: the bench shutters (the Rune Table: `flag:unlock_runecarving`; the culture bench: the mutagen bench's unlock and `flag:unlock_genes`; the Cutting Board and the Cold Counter: `flag:unlock_prep`) leave a bench out of the list; the list only while standing; " · Psionic" only while the psionics shutter is open; the rune slot range on a card and in the window only while the runecarving shutter is open; a line whose `requires` do not hold stays off the shelf (`visibleLines`, unchanged); Buy and ×5 off while the gold on you is under the price, the reason as their title; a window that holds play takes Escape and closes nothing. No core rule was missing; no core gap. Todos: 1 now a test (`tests/worldContent.test.ts`, the old "spot activities and recipe lists resolve" for the bench ids: a discipline or the spellcrafting table, each with a panel; 15 spots, Threshold's 7); 69 todo, one fewer than main. New tests: `tests/overlays.test.ts` (the stack's order without a DOM; who joins: the four craft pickers and the culture bench, the drawer, the three windows that hold play; Tip, TagPicker and Modal stop Escape), `tests/workbenches.test.ts` (the list in server renders at the Granary Kitchens, the Alembics (the old alphalocks case, prep shut and open), the Reading Hall (psionics shut and open), the Long Bench and the Vivarium (shutters shut and open), at a gate and while walking; the request and the Kitchen's tab; the map card's calls), `tests/shopWares.test.ts` (the view's `quality` and `met`; `wareFacts`, `wareHeld`, `runeRangeText`; the panel's head, cards, a short purse, the rune slot range at the Rack; the window for an item (requirements unmet and met, wield, hands, on-hit damage, no modifiers) and a material). Differences for the user to confirm: ×5 on every line (the old: only on a material that teaches no recipe; an item and a recipe card had Buy alone; kept, not removed, per the brief), resolved 2026-11-30 to the old rule (the follow-up at the end of this row); the shop head holds the person's icon and name and Say hello (the old: the person's row above it) and step 2's Gold card is gone (the head says the gold on you, as the old); a card's upper part opens the window (the old: anywhere but its buttons); the "have" line keeps its height at 0 (a card is one line taller than the old's); Buy and ×5 carry the reason as their title while off (the old: none); the Workbenches buttons open the bench's panel at that bench (the old: the bench's window) and stand under the Activities card. Same as the old build, noted: a recipe card's window prints "On use" with no line under it (its use teaches a recipe); an item's quality reads "—" (gear has no grade); the old Buy refused past the purse with no word (here the command returns its reason; the buttons are off before that). Outcome digests unchanged (the John and budget projects passed with the recorded digests on every code commit; no state hash change). `npm run verify` on each code commit, `VITEST_MAX_FORKS=4`: exit 0; on the last, svelte-check 0 errors and 0 warnings (1,032 files), 173 test files passed and 1 skipped, 4,356 tests passed, 4 skipped, 69 todo, the budget (4), budget-world (3), speed (6) and John (14) projects passed, the build done. A first run on the shop commit failed two wall-clock cases of the budget project (8 hours of ticks 2,555 ms against 2,420; floor 1 hunting 8,303 against 7,700) while other applications held the machine at 30 to 60%: the same ticks case read 2,006 ms on the whole change half an hour before; alone it read 2,585 and 2,541 on the shop code, 2,170 and 2,311 on the commit before it, then 2,260 and 2,197 on the shop code again; the shop code is a view and panels, and catch-up builds no view. The rerun passed (2,130 ms) and the commit followed it. On the docs commit, with a game, Godot and a browser holding about four cores (load 43 to 65% for 30 minutes), the budget project failed the same two cases twice (2,547 and 2,552 ms; 7,777 and 7,772 ms), and main's worktree on drive C: failed them alike at that load (8 hours of ticks 2,505, 2,493 and 2,468 ms against the branch worktree's 2,589, 2,465 and 2,439, alternating); on the docs tree svelte-check, the unit project (173 files, 4,356 tests), budget-world, speed, John and the build passed; the docs commit changes no code. Rerun 2026-11-30 on the docs commit with the machine quiet (load 3 to 12% before the run): exit 0 in 254 s, 8 hours of ticks 2,000 ms, floor 1 hunting 5,971 ms. Browser: Edge headless at 1,440 x 900 on the dev server (5602, `--strictPort`) and on the build without the licensed folder (a worktree of the branch at `f1dd23a` on drive C:, `vite build` there, `vite preview` of its `dist` on 5603 with `--strictPort`; it serves no image), seeded from John's saves of main (written from main's worktree at `4899bd0`; `.scratch-u7c/seed-u7c.ts`): `alembic` (The Alembics, Alchemy 12, every reagent, the prep shutter open), `kitchen` (the Granary Kitchens, Cooking 10, a pantry, the prep shutter open), `vivarium` (the troll gene worn, genes and mutagens held, the mutagen bench unlocked, the genes shutter open), `hall` (the Reading Hall), `shop` (Wright's Gate, the Rack, 400 gold, an iron sword in the pack, the runecarving shutter shut), `shoprunes` (the same, the shutter open), `larder` (the Granary Kitchens, 30 gold). Clicked, each with what it changed: the Workbenches buttons (the Alembic: the Alchemy panel; the Cutting Board at the Alembics: the Kitchen at it; at the Granary Kitchens the Cutting Board and the Cooking Stove: the Kitchen at each tab; the Culture Bench: the Chromosome panel; the Spellcrafting Table: the Arcane panel); the map card's pin and the Open of its Cutting Board row (the Kitchen at the Cutting Board); on each of the Alembic's, the Kitchen's and the socket pickers: Escape (closed), a card over it (Escape: the card, then the picker), the log drawer over it (the log folded, then Log; Escape: the drawer, then the picker), the picker shut by its own button with the drawer open (Escape: the drawer only); the Cook's Book over the Kitchen's picker (Escape: the window, then the picker); the socket picker and the culture bench's picker open together (Escape: the bench's, then the socket's); a ware card (its window), Buy in the window (the gold and "have" updated in place), Escape (closed), a ware too dear (its window; Buy and ×5 off with "<ware> costs n gold; n on you."), ×5 on a card (a partial buy at the Larder Door: two for the gold on hand; five tunics at the Rack, before the follow-up took ×5 off gear). Every press hit its control. Box sampling, 200 ms, every box against its own first appearance, open cards and windows left out: 29 sampled runs on each server (410 and 411 samples, 397 to 871 boxes): the Location panel idle at the Alembics, the Granary Kitchens and the Reading Hall; each Escape sequence; the log drawer runs; the Kitchen, the Chromosome panel and the Arcane panel idle after their buttons; the Shop panel idle, through a purchase and idle after, on the three shop seeds: no box moved but the main column's section title and panel chips in the seven runs where a press switches the panel, as any panel switch. A first shop run moved Say hello when the gold lost a digit; fixed before the shop commit. No page error on either server. Screenshots in the session's scratchpad, not in git. Not checked in a browser: a window that holds play over a picker (no seed brings one up while a picker is open; the stack's order and the joins are unit-tested), Go & open with the Kitchen already open (unit-tested through the request). View cost, `scripts/view-cost.ts` on John's saves of main, five alternating pairs, both trees as worktrees on drive C:, machine load 28 to 54% at the start of each run (other applications), microseconds per view (main; branch): floor 1 315, 255, 277, 301, 271; 345, 249, 255, 282, 267. Floor 6 1,864, 1,733, 1,685, 1,660, 1,601; 1,678, 1,634, 1,635, 1,886, 1,576. Floor 7 631, 565, 551, 542, 515; 620, 571, 579, 522, 555. Floor 16 1,253, 986, 971, 1,009, 901; 1,291, 999, 968, 944, 998. Floor 17 1,999, 1,717, 1,766, 1,745, 1,629; 2,103, 1,760, 1,777, 1,703, 1,746. Medians: floor 1 277; 267, floor 6 1,685; 1,635, floor 7 551; 571, floor 16 986; 998, floor 17 1,745; 1,760; each branch median inside main's five figures. Views built per view equal on every floor (13.0, 18.8, 12.9, 16.8, 18.3). With `--check` on the branch: no stale view on any floor. John's floors stand at no counter, so the shops view's new fields are not built there; the shops view alone at a counter (each view built 200 times through `staleViews`, five rounds, three alternating pairs; medians main; branch): the Rack 71.62; 81.17, the Rack with runecarving open 64.37; 73.74, the Larder Door 42.33; 44.20 microseconds per build: the requirement check of the Rack's three gated items costs about 9 microseconds per build there. Speed, the `speed` project in three alternating pairs, both trees on drive C:, machine load 18 to 74% at the start of each run (main; branch): floor 1 28.41, 30.20, 31.55; 30.20, 29.26, 29.30. Floor 6 68.22, 47.82, 68.13; 62.02, 65.74, 74.72. Town 10.37, 9.87, 8.49; 10.73, 9.71, 9.51. Floor 7 41.51, 45.22, 42.24; 44.70, 33.97, 51.56. Every run passed. Medians: floor 1 30.20; 29.30, floor 6 68.13; 65.74, town 9.87; 9.71, floor 7 42.24; 44.70. Floor 7 read 5.8% above main's, so it ran alone in fresh processes on main's states (`tests/speedRun.ts`), two sets of five alternating pairs, machine load 32 to 71%: 39.83, 54.94, 39.62, 42.72, 44.03; 48.45, 53.71, 55.14, 46.86, 45.20 (medians 42.72; 48.45), then 47.78, 37.82, 41.69, 39.55, 41.53; 42.69, 42.86, 42.77, 42.19, 42.66 (medians 41.53; 42.69); over the ten pairs 41.61; 44.03, the branch's inside main's spread. No cost there: catch-up (`runHeadless`) builds no view, and the only system file the branch changes that catch-up loads, `shops/index.ts`, changes its view function; the code catch-up runs is main's. Follow-up, 2026-11-30, the user's decision on difference 1: ×5 only on a material that teaches no recipe, on the card and in the window, as the old (`shops/wares.ts` `offersFive`; the buy command and the shop rules unchanged). Test `tests/shopWares.test.ts` "×5 (old LocationPanel 540 and 672): only on a material that teaches no recipe" (no ×5 on an item line or a recipe card, ×5 on a plain material and on a salve, on the card and in the window); it failed on `7ef7ff0`, where the Iron Sword's card read "… 120 Buy ×5". The Rack's breastplate card and an item window's price line now end at Buy. Browser on the dev server (5602), the `shop`, `shoprunes` and `larder` scenarios: the Rack's 17 cards and an item's window Buy only; the Larder Door's 9 materials Buy and ×5, its 5 recipe cards Buy only, the raw meat's window Buy and ×5; ×5 a partial buy (two for the gold on hand); box sampling at 200 ms, three runs per scenario (49 to 51 samples, 730 to 854 boxes): nothing moved. The build without the licensed folder was not rerun. Verify: in the follow-up's commit message. |
| 2026-11-30 | U8 | `ui-u8` | Tutorial focus: old PR #10 as it stands on old main, compared line by line in section 2, U8 (the step table; the pointer, 5 lines; what waits, 15; the card, 10; the Guide). Focus and what waits (`8ac853f`): `systems/tutorial/focus.ts`, the old `tutorialFocus`, pure over the step and three facts the page reads from the views (`src/ui/tutorialScreen.ts`: the spot, the activity, an open fight; the world and combat views only while a step shows); the tutorial index re-exports it (the shell imports a system through its index, `tests/structure.test.ts`). Pointer: the card's choice, the map pin (U1's beacon, now given its target), the Location panel's activity button (outline and widening ring, scoped CSS), the Combat panel's stage once the hunt runs, the exit label beside the Gate. A new target opens the panel it is drawn on and scrolls the boxes that scroll around it to its middle (`src/ui/reveal.ts`; `scrollIntoView` can scroll the shell's clipping grid); an unchanged target opens nothing, so a panel opened by hand stays until the next step; no command is sent. What waits: the navigation lists the Location panel, the Combat panel from the fight, the Equipment, Inventory and Provisions panels from the field, every other at the Foot; the section tabs and chips draw with the second panel (the row and each section's tab keep their places, laid out and not drawn); Vitals, Worn and the ticker's pools from the fight; the gold from the field; Combat Stats, the double speed control (beside U4b's pause and step), the clock, the weather, the rate chip (it samples all along, so at the Foot it reads floor 0), the log's Fold (floor 0 keeps the column from 1,280 px), the theme select, the Stations row's content, the map's fold and region tabs at the Foot; each box keeps its place while it waits. The ticker's cells have one height with or without text (an empty cell was 0 px and grew when its text came). The banner place is above the panel's box, outside the part that scrolls (docs/KERNEL.md section 11). Card and Guide (`e8b367c`): the old card (the badge "n/9", the accent title, the body text, a 2 px accent frame on a tinted ground at one height of 19.5 rem; the rack in the old order, the sword picked, a press picks and Take takes, the facts line, the shield box with "— needs a free hand" laid out for every pick; the open stances with their art icons, cards and listed modifiers; the spells "<icon> <name> — n mana" with their cards; Skip floor 0 in two presses with the old words; the glow on the choice; a card opens from the ⓘ beside its button); the tutorial view's stances (the open ones, no own lines) and spells (mana, cooldown, the word's text and damage type), "Unarmed"; the Quests panel's Guide (the nine steps, folded). Earlier-port defects (`8411e48`), each with a test: the `leave` text named an Exits card U1 removed (the old words are back); the Activities row reserved `--tap` (32 px in Iron Threshold, U0) under a 38 px button, so the start of a walk moved what is under it by 6 px. The place row (`b12c330`, a U4 defect the walk's box check found), with a test: the row grew from 24 to 26.8 px when the raid track came, so an arrival at a spot with a fight budget from one without (the cellblock, the gate) moved the Location panel under it by 3 px; the row reserves the track's height. Old cases (`13a02b5`): the old `nav.test.ts` case of floor 0's list and the two old `mapcard.test.ts` cases of the exit's beacon, which had no todo. The sky readout (`64cd179`): the Location panel's Sky readout (the old chip's card, mounted there by decision 29) waits with the weather chip. Not ported: the offer's Import a save (the rebuild has no save import; the old Menu's file actions are in no port, for the user to place); the Sky readout repeats the header chip's card since U2 (for the user to place); the art pack control and floor 0 on the phone (U10). For the user to confirm: the hunt button's two homes (the pointer on the Location panel's, as the old); the Equipment screen as three panels; the Shop and Martial panels waiting for the Foot; the ticker's pools with the rail; the clock button waiting for the Foot. Todos: the four focus cases of `tutorial.test.ts` are tests; the two old-save migration todos stay (no importer). New `tests/tutorialScreen.test.ts`. Outcome digests unchanged: `tests/outcomeDigests.ts` is not touched, and the budget and John projects passed against it on every commit (no state hash change: the port changes the page, the panels, the tutorial view and one step text). `npm run verify` before every commit, `VITEST_MAX_FORKS=4`, exit 0 each time: svelte-check 0 errors and 0 warnings (1,036 files), 174 test files passed and 1 skipped, 4,370, 4,375, 4,377, 4,380, 4,381 and 4,382 tests passed on the six code commits (4 skipped, 65 todo), the budget, budget-world, speed and John projects passed, the build done; the place row commit (`b12c330`) and the docs commit had one run, on the tree that holds both (the docs commit changes one comment and no code, and no test reads the docs): exit 0, svelte-check 0 errors and 0 warnings, 4,382 tests passed, the budget (4), budget-world (3), speed (6) and John (14) projects passed, the build done. The view cost, floor 0 and speed figures below came before the place row fix, which is one style rule and builds no view. View cost, `scripts/view-cost.ts` on John's saves of main (`4733d8d`, written from main's worktree), five alternating pairs, both trees as worktrees on drive C:, machine load 5 to 35% at the start of each run (other applications open), microseconds per view (main; branch): floor 1 254, 234, 226, 253, 242; 259, 258, 243, 223, 269. Floor 6 1,452, 1,382, 1,445, 1,466, 1,468; 1,410, 1,429, 1,465, 1,329, 1,478. Floor 7 489, 502, 515, 486, 506; 509, 509, 473, 466, 495. Floor 16 849, 846, 837, 837, 822; 871, 848, 818, 802, 841. Floor 17 1,464, 1,472, 1,521, 1,493, 1,500; 1,530, 1,532, 1,482, 1,417, 1,525. Medians: floor 1 242; 258, floor 6 1,452; 1,429, floor 7 502; 495, floor 16 837; 841, floor 17 1,493; 1,525. Views built per view equal on every floor (13.0, 18.8, 12.9, 16.8, 18.3). Floors 1 and 17 read above main's spread, so five more pairs ran (load 9 to 30%): floor 1 228, 252, 252, 278, 229; 235, 263, 249, 277, 255. Floor 6 1,406, 1,534, 1,394, 1,444, 1,392; 1,524, 1,470, 1,461, 1,444, 1,330. Floor 7 516, 536, 503, 479, 480; 496, 482, 475, 507, 506. Floor 16 879, 818, 919, 864, 860; 824, 859, 824, 827, 849. Floor 17 1,477, 1,448, 1,472, 1,438, 1,581; 1,539, 1,542, 1,503, 1,481, 1,476; every branch median inside main's spread. Over the ten pairs: floor 1 247; 256.5, floor 6 1,444.5; 1,452.5, floor 7 502.5; 495.5, floor 16 847.5; 834, floor 17 1,474.5; 1,514. The tutorial view alone on the same saves (three alternating pairs, five rounds each): floor 1 0.00; 0.00 microseconds per view (not built in 300 ticks on either side), floor 17 1.16, 1.14, 1.11; 1.06, 1.10, 1.17 (built 50 of 300 on both); the other views' code is unchanged, so the remaining spread is not the port's. `--check` on the branch, twice: no stale view on any floor. The tutorial view on floor 0 (`tutorial-cost.ts` in each tree's ignored `.scratch-u8/`: five states played on main's tree from a new game, seed 42 — the rack, the slime fight, the spell, the cast, the walk to the gate; 300 ticks with a view each after 50, five rounds, the median; two sets of five alternating pairs, load 9 to 30%), microseconds per view, medians of the two sets (main; branch): the tutorial view alone 0; 0 at the rack, in the slime fight and at the spell (built 0 of 300 ticks on both), 0.49 and 0.52; 0.52 and 0.49 in the field fight (built 11 of 300 on both), 0.04 and 0.04; 0.05 and 0.04 on the walk (built 1). The whole view: the rack 90 and 88; 86 and 85, the slime fight 142 and 157; 154 and 150, the spell 211 and 226; 204 and 212, the field fight 452 and 452; 457 and 444, the walk 300 and 298; 300 and 288. Speed, the `speed` project in three alternating pairs, both trees on drive C:, machine load 5 to 29% at the start of each run (main; branch): floor 1 31.88, 27.80, 30.98; 32.57, 31.49, 31.12. Floor 6 60.75, 61.70, 59.76; 59.50, 63.65, 59.20. Town 11.01, 11.04, 10.22; 10.80, 10.46, 10.99. Floor 7 41.25, 40.29, 39.18; 40.75, 41.17, 42.15. Every run passed. Medians: floor 1 30.98; 31.49, floor 6 60.75; 59.50, town 11.01; 10.80, floor 7 40.29; 41.17: the branch medians of floor 1, town and floor 7 inside main's spread, floor 6's under it (59.50 against main's 59.76 to 61.70; a figure is a time ratio, lower is faster). Catch-up builds no view; the port changes views and the page only. Browser: Edge headless with its own profile at 1,440 x 900 on the dev server (5602, `--strictPort`) and on the build without `src/assets/licensed/` (5603, `vite preview --strictPort` of a worktree of the branch on drive C:, no image in its `dist`), a fresh save each run. The walk: every step with real presses (the spear's card from its mark, the skip's first press and Cancel, the sword, the shield box, Take; a stance's card, Frenzy; the pin twice; the glowing Fight button; the pin twice; a spell's card, Fire; Fight; the pin twice; the exit label once) to the Foot, then the Records section, the Quests panel and the Guide's fold (nine steps). At each step the pointer was hit-tested with `elementFromPoint` at its centre (the card's choice at steps 1, 2 and 6; the pin's dot at 3, 5 and 8; the Fight button and then the stage at 4 and 7; the exit label at 9): 11 of 11 on top on each server. The walk also at 1,280 x 900 on both servers: 11 of 11. Scenarios on both servers: the skip in two presses (the old words, then the Foot, every part drawn); the spear (the shield box off with "— needs a free hand", the Take button in place); a panel opened by hand at step 4 (not taken back for 3 s; the hunt started from the Combat panel moved the pointer to the stage; the Location panel opened by hand mid-fight stayed; the next step opened the Location panel at the pin; no box moved); a reload at step 3 (the pointer back on the pin). Box sampling every 200 ms through each step, every box against its own first appearance, the scroll added back (a scroll is not a move), the log list's rows left out, each changed box sorted by what changed it. The first walks found one move: the place row grew from 24 to 26.8 px when the raid track came, so the Location panel under it moved 2 to 3 px at the arrival at the cellblock and back at the arrival at the gate (15 boxes each time, both servers); fixed (`b12c330`). The walk after the fix, one per server, 157 samples each (141 to 388 boxes on the build, 145 to 423 on the dev server): 102 boxes changed on the build, each by content in its own place or by the end of the tutorial: the card's content at a step change or a press on the card (25; the card's box stays), the main column's title, chips and content box at the two panel switches the pointer makes (8, as any panel switch), the new spot's place line, raid track and Activities buttons at three arrivals (9), the fight feed's rows (28), and at the Foot the end of the tutorial (32: the card leaves and the panel's box with all under it moves up by the card's 320 px, the navigation's chips come); on the dev server the same 102 and the dev log's button (2, `DevLog`, not in the build). The 1,280 walks and the skip, spear, panel and reload runs were on the code before the place row fix. No page error on either server. Screenshots in the session's scratchpad, not in git. |
| 2026-11-30 | U8b | `ui-u8b` | System menu: the old Menu (`SystemMenu.svelte`), the floor 0 offer's Import a save and the two sky readouts, compared line by line in section 2, U8b (the Menu, 12 lines; the offer; the card; the sky, 2). The sky readouts (`3889187`): the header weather chip's card is `src/ui/WeatherCard.svelte` with the old heading "🌦 Prognosis — <region>"; the Location panel's Sky readout is not drawn wider than 640 px (the old desktop had the forecast in the chip's card only); the phone keeps it until U10. The Menu (`065c944`): the button at the footer's right end, after the theme select, waiting on floor 0 in its place; the window on U0's `Modal` with the old rows; Save (the row names this build's 10 s autosave; the storage-refused words; "Saved at <time>."), Export (`ksgproto28-b-save-<UTC date>.json`, the store's text), Import (`src/ui/saveFile.ts`: the JSON, an old build save named as one, the kernel's envelope check and migrations, then a trial load, view and tick on a kernel of its own; a refusal changes neither the game nor the stored save and says the reason in the window's status line with the old words; the window stays open), Reset (the old question as a second press with Cancel; a new game written over the stored save; the window shuts); Import and Reset forget the benches' layouts, close the offline summary, resume the world and restart the frame clock, and over a stored save that would not load they set its text aside under the backup key first; the floor 0 card's Import a save is the same Import, its outcome under the offer. `save()` answers its reason (an earlier-port defect). The anvil's run key (`880b9e7`): the sky's seed and the prestige count (the old `createdAt` and count; the count alone kept a gone game's layout through a Reset or an Import); the two old todos of `tests/anvilview.test.ts` are tests. The card (`9fc2ea9`), found by the browser run: its own state clears when it hides (a Reset after a skip opened the new game's card at the skip's question), and the import line is scrolled into view inside the card. Docs: this section, the U8 notes pointed here, U9 and U10 leftovers, `docs/KERNEL.md` section 5, the weather and smithing READMEs. No change in `src/kernel/`. Outcome digests unchanged: `tests/outcomeDigests.ts` is not touched, and the budget and John projects passed against it on every commit (no state hash change: the port changes the shell, the page, one view field and one component's state). New tests fail on main: `tests/saveFile.test.ts`, `tests/systemMenu.test.ts`, `tests/skyReadouts.test.ts` and the two anvil cases fail to load the modules they test (`saveFile`, `menuState.svelte`, `WeatherCard.svelte`); the floor 0 card case of `tests/tutorialScreen.test.ts` fails on the offer's words; with the run key of the count alone, three anvil cases fail (the two former todos, and the store's claim for a new run, whose `runOf` now sets the seed). `npm run verify` before every code commit, `VITEST_MAX_FORKS=4`, exit 0 each time: the sky commit (svelte-check 0 errors and 0 warnings, 1,038 files; 175 test files passed and 1 skipped, 4,386 tests passed, 4 skipped, 65 todo), the Menu commit (1,043 files; 177 files, 4,422 tests, 65 todo), the run key commit (1,043 files; 177 files, 4,424 tests, 63 todo), the card commit and this docs commit, one run on the tree that holds both (the docs change no code and no test reads them; 1,043 files; 177 files, 4,425 tests, 63 todo); the budget (4), budget-world (3), speed (6) and John (14) projects passed and the build was done on each. View cost, `scripts/view-cost.ts` on John's saves of main (`ad34851`, written from main's worktree), five alternating pairs, both trees as worktrees on drive C: (the branch at `880b9e7`), machine load 4 to 13% at the start of each run, microseconds per view (main; branch): floor 1 247, 249, 238, 242, 258; 223, 219, 240, 225, 291. Floor 6 1,297, 1,315, 1,348, 1,301, 1,461; 1,306, 1,262, 1,378, 1,268, 1,584. Floor 7 479, 460, 458, 471, 509; 458, 463, 456, 461, 540. Floor 16 804, 798, 817, 791, 900; 811, 793, 798, 781, 941. Floor 17 1,349, 1,315, 1,302, 1,302, 1,494; 1,351, 1,323, 1,355, 1,333, 1,666. Medians: floor 1 247; 225, floor 6 1,315; 1,306, floor 7 471; 461, floor 16 804; 798, floor 17 1,315; 1,351; every branch median inside main's range (the fifth branch run had 13% load and the highest figure on every floor). Views built per view equal on every floor (13.0, 18.8, 12.9, 16.8, 18.3): the smithing view reads the weather slice now and is built again only when that slice's text changes (its darkness, by the hour). `--check` on the branch, twice: no stale view on any floor. Speed, the `speed` project in three alternating pairs, both trees on drive C:, machine load 2 to 9% at the start of each run (main; branch): floor 1 30.11, 32.02, 31.53; 31.29, 30.65, 30.32. Floor 6 59.93, 58.63, 58.11; 57.11, 58.22, 58.23. Town 10.62, 10.53, 10.70; 10.56, 12.68, 10.54. Floor 7 39.30, 41.32, 39.30; 41.26, 40.28, 41.15. Every run passed, none on a second attempt. Medians: floor 1 31.53; 30.65, floor 6 58.63; 58.22, town 10.62; 10.56, floor 7 39.30; 41.15 (inside main's 39.30 to 41.32; a figure is a time ratio, lower is faster). Catch-up builds no view and runs no shell code; the port changes neither a tick handler nor a slice. Browser: Edge headless with its own profile at 1,440 x 900 on the dev server (5602, `--strictPort`) and on the build without `src/assets/licensed/` (5603, `vite preview --strictPort` of the branch's worktree on drive C: with the code of `9fc2ea9`, no image in its `dist`), a fresh save each run, 38 checks each, 0 failed, no page error. The run: on floor 0 the Menu button laid out and not drawn; the card's Import a save with a cut-off file and with a save of the old build (made by the old build's own `createInitialState` and `serialize`, read only), each refused with its reason in view inside the card, the game and the stored save as they were (paused by the key); the skip in two presses; the Menu button drawn in the same place; the window; Save ("Saved at <time>.", the store written); Export while paused (one file, `ksgproto28-b-save-<date>.json`, its state hash the stored save's); four seconds of play, then Import of that file through the file chooser ("💾 Save imported.", its write the file's state hash, the world running); six refused files while paused (the old build's save, a newer `world` slice, cut-off JSON, `{"hello": 1}`, a list, a `world` slice of null), each with its reason, the tick, the stored state and the storage keys unchanged; Reset once (the question and Cancel, nothing wiped), Cancel, Reset twice (a new game on floor 0, the window shut, the Menu waiting, the card's offer as new); the card's Import a save of the exported file (the card gone, its write the file's state hash); the same file with Weathersense 5 through the Menu: the Location panel's Sky readout in the page and not drawn, the chip's card "🌦 Prognosis — Threshold" with the rows. Box sampling every 200 ms through each step, the page's boxes against their first appearance with the scroll added back and the Menu window's boxes apart (111 and 114 samples): no box moved in the window or the page at any press but two, the Reset and the card's import, where the floor 0 card's banner came (0 to 320 px) or went and the panel's box under it moved by it, with the new game's or the imported game's panel (29 boxes each), as at the end of the tutorial (U8). The first runs found the two card defects above (both servers) and an import check that read the store after an autosave (the check now hashes the import's own write). Not pressed: the window's close control and its backdrop (the window shut by Escape once and by the Reset), the theme select, a Save refused (no catch-up or lock was staged in the browser; the reasons are unit tests), phone width (D3). Screenshots in the session's scratchpad, not in git. Follow-up, 2026-12-01 (two fixes asked before the merge). The trial beside a control game (`fff99dc`, tests only): each refusal of `tests/saveFile.test.ts` builds a control game first, the same game run on with no import, and the running game must follow it after the refusal (the state hash and the published view at the import, after 1 tick and after 200); from `played(5, 400)` for the thirteen refusals, and from John's floor 6 (a fight), floor 15 (the festival run under way), floor 17 (a hunt, a fight) and floor 17 holding Solar Charge, against a file with a newer slice (refused before a kernel runs), a floor 17 save whose festival run is empty (festival's tick throws after the 15 systems before it ticked; also with Zenkai held) and a practice fight with no combat style (combat's tick throws with the practice scope open); each case checks which systems the trial ticked. No leak found, so no file under `src/systems/` changed and view cost and speed were not run again; a probe ran the 110 ordered pairs of the bank's 11 Facet abilities the same way, none differed. Shown to fail: practice's `openFor` made key-less for one run (`openFor !== null` in `practising` and in the `practiceXp` answer; the file restored from a copy afterwards) failed the floor 17 case after the practice file (the state hash after 1 tick and after 200) while `tests/practice.test.ts` passed. The storage line (`8f2e460`): the old boot line as a danger notice at the top of the main box, the footer's "Kept in memory <time>" in a 26ch box, `src/ui/saveWords.ts`, `tests/storageRefused.test.ts`. `npm run verify`, `VITEST_MAX_FORKS=4`, exit 0 before each commit: the test commit (1,043 files, 0 errors, 0 warnings; 177 test files passed and 1 skipped, 4,438 tests passed, 4 skipped, 63 todo), the storage commit and this docs commit, one run on the tree that holds both (1,045 files, 0 errors, 0 warnings; 178 test files passed and 1 skipped, 4,446 tests passed, 4 skipped, 63 todo; the run before it failed on one case of the new file, the App import past 5 s under four workers, now loaded in a `beforeAll`); budget (4), budget-world (3), speed (6) and John (14) passed and the build was done each time. Browser: Edge headless with its own profile at 1,440 x 900, the profile set to refuse site data (its `Preferences`, `default_content_setting_values.cookies` 2, written before the first start; reading `localStorage` threw a SecurityError in the page), on the dev server (5602, `--strictPort`) and on the build without `src/assets/licensed/` (5603, `vite preview --strictPort` of a worktree of `fff99dc` with the change copied in, no image in its `dist`), 12 checks each, 0 failed, no page error: on floor 0 (dark, the default: the theme cannot be kept there) and past it (Iron Threshold) the line once, word for word, role alert, first in the main box and in view; the footer "Kept in memory <time>", its box at its fixed width with the text narrower; an autosave changing the time; the Menu's Save row ("does not persist") and Save ("Kept in memory at <time>.", the footer the same time). Box sampling every 200 ms over 12 s on floor 0, 12 s past it (an autosave in each) and the Save press: 125 and 124 samples, no box moved. With storage allowed (a profile without the setting), on both servers: no notice, the footer "Saved <time>". |
| 2026-12-01 | U9 | `ui-u9` | Themes: gothic beside Iron Threshold (D4) and the six theme leftovers of U0, U4, U6, U7, U7b and U8b, compared line by line in section 2, U9 (19 lines). Gothic (`b8a744c`): the old `src/themes/gothic.css` under the rebuild's token names in `src/ui/tokens.css` (the surfaces, text, accent, status, pool, log and map colours; the pool fills' text forms, the old remap at 0.42; Cinzel and EB Garamond at 16.5 px with lining tabular figures through `font-feature-settings`); `src/ui/theme.svelte.ts`: gothic first and the theme of a browser with no stored pick, the boot storing nothing and a stored pick winning (the old `lib/theme.ts`; `themeFor`); `src/ui/art.ts` registers the ten old `@fontsource` files (Cinzel 400 and 500, EB Garamond 400, 400 italic and 600, latin and latin-ext) from `src/assets/licensed/gothic/`, git-ignored, when gothic is on, as Iron Threshold's fonts; without them Georgia and the serif. The shapes as tokens the components read (`91f82ad`): `--frame-inset` (the double frame), `--pressed-mark` (the bar under a selected button: the shared Button and the shell's pressed controls), `--display-weight` (Cinzel's 500 on the display-font titles), `--radius-pill` and `--radius-round` (square chips and pills; the stage's shadow, ring and aura and the dots keep their literal radius). The leftovers (`b10d162`): the moon rim (`--moon-rim`, Iron Threshold `#9babb2`, 4.92:1 on the chrome; it was 1.67:1, the dark part 1.30:1); the stage and the raid track read `--stage-*` and `--art-*` from the tokens (the old aliases in gothic, swatches in Iron Threshold) instead of setting the old base values on themselves; the Arcane tints `--kind-*` (Iron Threshold's verb was the noun's colour); the old `ink()` (`src/ui/ink.ts`) at every old site: positions, grades, rarities, the provision window, the talent and endowment bars, the psionic axes, a forcing condition (bounds 0.42 and 0.48 gothic, 0.62 and 0 to 0.42 on the pressed fill Iron Threshold, 0 and 1 the base: the colour as given); the heat track's words in the pool `-ink` tokens; the Chromosome board's old `--xp` marks (`--color-xp`, `--color-xp-ink`); a skill's XP bar in `--pool-skill`; "any position" in the old `#6b7280` (Active Skills and the entry config window drew `#8a8f98`). The Menu's theme row (`73eaa55`): the old line and the select in the Menu window after Reset; the footer has no select (`tests/systemMenu.test.ts`). Tests (`1c1464b`): `tests/themes.test.ts` (233; 111 on main): every text token of gothic and Iron Threshold at 4.5:1 on every surface, the stage, the moon rim, the tints, the district names, the fills on the track, the colours content gives after the remap with the old spacing floor (Iron Threshold's grades pinned at 9.06 ΔE00, Refuse and Poor; Poor and Common 9.27), the theme list and default, lints for the leftovers (each shown to fail with its leftover put back); `tests/themeColor.ts` (the old colour maths); `tests/gothicArt.test.ts` (7). Box sampling found the Combat panel's hunt row (U4) wrapping with the hunt button, so the panel under it moved 43 px (Iron Threshold) or 52 px (gothic) at each arrival and departure; the button has its own line (`f76eb93`, a test in `tests/combatPanelDev.test.ts`). The browser check found two Iron Threshold texts under 4.5:1, fixed in its tokens: a district name in the raised surface's tint (3.99:1; `--district-h` `#ab947a`, 7.27:1) and the hunt's "running" mark at 0.8 on the pressed fill (4.41:1; `--pressed-ink` `#2e222f`, 5.55:1). No `.ts` file under `src/systems/` or `src/kernel/` changed (only `.svelte` panels and `src/ui/`): view cost and speed not run. `tests/outcomeDigests.ts` unchanged. `npm run verify` (`VITEST_MAX_FORKS=4`) passed: svelte-check 0 errors and 0 warnings in 1,048 files, unit 4,577 passed (179 files, 1 skipped, 4 skipped tests, 63 todo), budget 4, budget-world 3, speed 6, John 14 (the three outcome digests as recorded), the build. Browser: Edge headless, its own profile (`cookies` 1 pre-written; started with background networking, component updates and sync off: without them Edge here set the profile's cookie default to block about 10 s after start and refused `localStorage` to every later document), 1,440 x 900, the dev server (5602, `--strictPort`) and the build without `src/assets/licensed/` (5603, `vite preview --strictPort` of a worktree of `1c1464b`, no font file in its `dist`). Every panel of eight seeds (John's floors 6 and 17, the Alembic, the Kitchen, the culture bench, the Rune Table, the spellcrafting table, a teacher) in each theme, 170 panel views: 44,083 text elements per theme, contrast from the computed colours over the backgrounds under each (emoji, text over art and disabled controls apart); the hit-test of every control in view at each scroll step (15,090 gothic, 15,500 Iron Threshold). Under 4.5:1 then: gothic 30, Iron Threshold 59: the old build's opacity dims (condition stacks 0.75, a psionic quantity at zero 0.42, a sealed rung 0.7, a hidden skill row 0.65, a Chromosome route's hops 0.5 and its base label 0.75, the Arcane tier numeral 0.75), the rest select's "until" while off, and in Iron Threshold the two fixed above; covered controls 11 per theme, every one a row inside a closed fold (laid out on request, not drawn; the harness then skipped them). After the fixes, floors 6 and 17 (42 views per theme): gothic 4, Iron Threshold 23 under, all of those kinds; 0 covered. Box sampling every 200 ms on six screens over a hunt with a knockout, the walk home and back and fights, both themes, floors 6 and 17: 712 samples, 15,034 boxes; before the hunt row fix 693 moved, after it 33, each a box whose own content changed (the Character panel's right-aligned figures, the Active Skills cooldowns, the hunt button's name at another place, the stage's place label and the line beside it on a walk, a foe slot while one foe leaves and the next arrives), nothing laid out under them. The switch through the Menu: 13 checks, 0 failed (no stored pick: gothic, nothing stored at boot, Garamond at 16.5 px; the row and the line; each of the five themes applied and stored; the stored pick wins after a reload; the gothic faces registered and loaded; Escape closes the window). The build without the art: gothic by default, no face registered, the fallback stacks, Iron Threshold without its frame and fonts, every panel of floor 17 in both themes, no page error. The forge opens in gothic (it shares the pick), its text at 4.5:1. Follow-up (2026-12-01), the user kept the dark, light and parchment themes (`5e3f702` and the commits after it): each now meets every check gothic and Iron Threshold meet and carries the leftovers' fixes (the changes, theme by theme, in section 2, U9: dark's danger, remap 0.48, focus, XP marks, Arcane tints and moon rim; light's ok and warn, remap 0 to 0.55, focus, XP marks, tints, districts d and h, moon rim; parchment's warn, remap 0 to 0.5, the same); `tests/themes.test.ts` holds all five themes to every check (361 cases). The browser check of the three: every panel of the eight seeds, 170 views each (43,959, 43,968 and 43,959 text elements; 15,076, 15,092 and 15,075 controls in view, 0 covered); under 4.5:1 only the kinds found in gothic and Iron Threshold (the old build's opacity dims, the inactive "until" label) and, in light and parchment, the raid track's label on the Location panel (3.50 and 3.83:1: the art halo's 55 % over a light panel is mid-grey), fixed with `--art-veil` 85 % in the two and checked again on floor 6 (not listed after). Box sampling in each of the three over floors 6 and 17: 353, 352 and 352 samples of 7,498 boxes, 14 changed in each, the same kinds as above (own content), nothing under them. The switch through all five in the Menu: 14 checks, 0 failed. `npm run verify` (`VITEST_MAX_FORKS=4`) on `56d4038` passed: svelte-check 0 errors and 0 warnings in 1,048 files, unit 4,705 passed (179 files, 1 skipped, 4 skipped tests, 63 todo), budget 4, budget-world 3, speed 6, John 14 (the three outcome digests as recorded), the build. Not checked: phone width (D3), the old build side by side, the old colour-vision check between the bars (not ported). |
| 2026-12-01 | U9b | `ui-u9b` | Shared cues and two moving boxes, compared line by line in section 2, U9b (6 lines). The cues (`43ba23a`): `--ring`, `--ring-w`, `--ring-offset`, `--ring-inset`, `--ring-reach`, `--edge` and `--text-off` in all five themes (values and contrast in U9b line 4); the focus ring on every control of the 65 components that draw one (115 ring rules: 70 outside, 45 inside, 39 of them on the 46 boxes that scroll, which Chromium makes tab stops when they hold no control); the map pins, the Chromosome sockets and connections and the royale field draw it in `--ring` (they drew the accent); the disabled look in 34 rules (was opacity 0.4 to 0.6 in 30); `--edge` in 91 declarations (was `--color-border`); one-line strips paint the ring past their clip (`overflow-clip-margin`), scroll boxes keep its reach (`scroll-padding`), the Stations row scrolls a control into view on keyboard focus. The boxes (`56ab547`): `src/ui/components/Figure.svelte` (the old hidden sizer) for the Character panel's level XP, pools, attributes and training, the fused value and a condition's time and stacks; the stage's top line on fixed grid columns. The colour-vision check between bars listed under U11. Tests: `tests/themes.test.ts` (395; 361 on main): the ring, `--edge` and `--text-off` per theme (greyscaled too), lints over every component (each control and each box that scrolls is ringed, every focus outline is the ring, the disabled look, no opacity dims, the edges; exceptions listed with reasons), each lint shown to fail with its leftover put back; `tests/cueLint.ts`; `tests/reservedBoxes.test.ts` (8); `tests/tutorialScreen.test.ts` reads the Button's 1 px edge in `--edge`. No `.ts` file under `src/systems/` or `src/kernel/` changed (`.svelte` panels, `src/ui/`): view cost and speed not run. `tests/outcomeDigests.ts` unchanged. `npm run verify` (`VITEST_MAX_FORKS=4`) on the final tree passed: svelte-check 0 errors and 0 warnings in 1,051 files, unit 4,747 passed (180 files, 1 skipped, 4 skipped tests, 63 todo), budget 4, budget-world 3, speed 6, John 14 (the three outcome digests as recorded), the build; `43ba23a` alone in a worktree without `src/assets/licensed/`: svelte-check clean, unit 4,732 passed and 4 failed in `tests/shopWares.test.ts` (the gold icon falls back to the emoji text without the art; main `da7b7d5` fails the same 4 there). Browser: Edge headless, its own profile, 1,440 x 900, the dev server (5602, `--strictPort`) and the build without `src/assets/licensed/` (5603, `vite preview --strictPort` of a worktree of `56ab547`, no font or image in its `dist`). The cue check, every panel of the eight seeds in each theme (170 views): Tab through each panel's controls and the shell's, 1,444 to 1,448 focused per theme, every one focus-visible and ringed (1,268 to 1,272 outlines in `--ring`, 176 drawn rings), 0 cut after the fixes (before them 15 to 24 cut per theme and 6 scroll boxes with the browser's ring, each fixed and checked again); 179 disabled controls per theme in the look, their ink at worst 4.59 gothic, 5.10 Iron Threshold, 4.50 dark, 4.54 light, 4.53 parchment, the same greyscaled; about 13,240 control edges per theme, those in `--edge` at worst 4.41, 4.38, 3.50, 3.01 and 3.01, the others the listed rule-colour lines, tints, the accent and the ok colour. Hit-tests and text contrast (U9's audit): 15,066 to 15,436 controls in view per theme, 0 covered; under 4.5:1 only U9's kept dims (gothic 30, Iron Threshold 49, dark 22, light 32, parchment 32) and the psionic wheel's locked axis labels (the old 0.45). Box sampling every 200 ms on six screens over floors 17 and 6 (fights, knockouts, the walks home and back): about 409 samples of about 7,650 boxes per theme, 5 moved in each, all U9's known own-content changes (the hunt button's name, the Active Skills cooldowns); named: the pool figures (HP 107 to 111 text changes), XP, the attributes and their training, a condition's time and stacks, 0 moves; the stage's place slot 0 moves over 3 to 5 place changes, the forced chip and raid slot 0; a condition's rows shift inside the list's box when a condition above them comes or goes. A forced walk run: 1 walk (the map card refuses a walk mid-fight). The switch through the Menu: 13 checks, 0 failed. The build on 5603 (floor 17, 21 panels, each theme): no licensed face registered, 0 covered, 192 controls focused and ringed, 0 cut. Not checked: phone width (D3), the forge page (dev only), the old build side by side. |
| 2026-12-01 | U9c | `ui-u9c` | Tests without the art and the last two moving figures of U9b's sampling, compared line by line in section 2, U9c (4 lines). The art (`5e8807a`): `tests/shopWares.test.ts` failed 4 tests in any checkout without `src/assets/licensed/`: its text reader dropped the coin's `<img>` with its `alt` and kept the emoji fallback as text, and expected the price with no coin. The code was right (the old `GlyphText` fallback); the test reads an image as its `alt` now, the price lines expect "<price> 🪙" in both checkouts, and a new assertion holds the coin's glyph box in either form. Main `386b165` without the folder failed only those 4, the whole chain run with and without the Facet core. The boxes (`4cd7437`): the hunt button's label is one grid cell with every hunt in content and " · running" as hidden sizers (78), so the button keeps one width at every spot, running or not (240 px gothic, 256 Iron Threshold, 261 dark, light and parchment; the widest is "⚔️ Fight Through the Tunnels · running", not the longest by characters); the Active Skills slot is a `Figure` with sizers fixed for the card's kind (a technique: every status text from content and "⟳ 8m 88s"; a working and the body's tool: "off" and the clock; an ability's action: "off", "not ready", "ready"), with the old `.line2` rules back (the slot never shrinks, tabular figures, the cost gives way with an ellipsis and fills the line up to the slot). Tests: `tests/reservedBoxes.test.ts` (16; 8 on main): the hunt sizers from content and their place at two spots, running or not; every status a technique can read at every rung fits; every count under 10 min fits the clock's sizer and every cooldown in content is under 10 min; a fight of 400 ticks keeps each card's sizers; the CSS; with the clock's sizer narrowed, the running mark left out of the hunt sizers and technique cards given the clock's sizers, 4 of the new cases fail. No `.ts` file under `src/systems/` or `src/kernel/` changed (two `.svelte` panels and tests): view cost and speed not run. `tests/outcomeDigests.ts` unchanged. `npm run verify` (`VITEST_MAX_FORKS=4`): the main checkout on the final tree passed: svelte-check 0 errors and 0 warnings in 1,051 files, unit 4,755 passed (180 files, 1 skipped, 4 skipped tests, 63 todo), budget 4, budget-world 3, speed 6, John 14 (the three outcome digests as recorded), the build; a worktree of `4cd7437` without `src/assets/licensed/` and without the Facet core, as CI: svelte-check clean, unit 4,583 passed (178 files, 3 skipped, 108 skipped tests, 63 todo), budget 4, budget-world 3, speed 6, John 14, the build; the same worktree with the Facet core: unit 4,752 passed, 7 skipped. Browser: Edge headless, its own profile, 1,440 x 900, the dev server (5602, `--strictPort`) and the build without the folder (5603, `vite preview --strictPort` of the worktree); a box counts as moved when its offsets and its sub-pixel rect both change (a disabled button's filter shifts the offsets of what it holds by 1 px; section 2, U9c). Box sampling over floor 17's hunt and walks across four of its spots, floor 6's forced fight and a knockout, all five themes, both builds: the hunt button 0 moves (373 to 418 samples per theme, 8 or 9 names), each Active Skills slot 0 moves (about 600 samples, 12 or 13 texts), the cost boxes 0; 16 to 30 moved boxes per theme, all outside the two figures (the map's journey line, the stage's foe body; once the rate chip, once the Stations row). U9b's six screens: 2 moved per theme (4 in dark), U9b's run 5. Hit-tests of the hunt row and the Active Skills cards: 0 covered, both builds. The shop: the coin the picture with `alt` 🪙 with the art and the emoji without, an 18 x 16 box both ways, in all 15 places on the page and in the ware window. Not checked: phone width (D3; the hunt button is 240 to 261 px wide), the forge page, the old build side by side, a buff on the Active Skills buff line (no seed's fight cast one). |
| 2026-12-01 | U9d | `ui-u9d` | The last boxes U9c's sampling found moving, and the buff line, compared line by line in section 2, U9d (5 lines). The holds (`06f7b4b`, `80c956d`, `3adde13`, `027be73`): the map's journey line on fixed columns (the leg under way, the rest of the journey, Cancel journey in a column it keeps in every state, hidden and disabled with no legs to cancel; on main Cancel's left edge ranged over 57 to 60 px per theme); the rate chip's figures in `Figure` slots as wide as "88.88" with each suffix fmt writes under 1e15 (fmt writes six characters at a rounding edge, one more than the old 5 ch); the Stations row's return button with every label it can show as hidden sizers ("Stay here", "Stop at" each of the 200 places and an unknown one; 187 to 211 px wide); the battle stage's foe scaled by its slot only and its picture alone by the size class, in a body that keeps the room of the largest (1.3 x 104 px), so the name and bars keep one size and place per slot (on main the front slot drew them at three); each buff countdown in a start-aligned `Figure` as wide as "(88m 88s)" on a line of two rows (`Figure` gains `align`). Tests (`871091a`, `80c956d`): `tests/reservedBoxes.test.ts` 31 (16 on main), each new case shown to fail with its hold taken back. No `.ts` file under `src/systems/` or `src/kernel/` changed (six `.svelte` files: four panels, two `src/ui/` components; the test): view cost and speed not run. `tests/outcomeDigests.ts` unchanged. `npm run verify` (`VITEST_MAX_FORKS=4`) at `80c956d`: the main checkout passed: svelte-check 0 errors and 0 warnings in 1,051 files, unit 4,770 passed (180 files, 1 skipped, 4 skipped tests, 63 todo), budget 4, budget-world 3, speed 6, John 14 (the three outcome digests as recorded), the build; a worktree without `src/assets/licensed/` and without the Facet core, as CI: svelte-check clean, unit 4,598 passed (178 files, 3 skipped, 108 skipped tests, 63 todo), budget 4, budget-world 3, speed 6, John 14, the build. Browser: Edge headless, its own profile, 1,440 x 900, all five themes, the dev server (5602, `--strictPort`), the build without the art (5603, `vite preview --strictPort` of a worktree) and main as the before (5604): box sampling every 200 ms over U9b's six screens, U9c's runs and U9d's (a fight that casts buffs, walks with the Location panel in view, a knockout cycle with the Stations row's return, floor 6's arrivals; 1,648 to 1,729 samples per theme and build): the journey line's parts, Cancel journey, the stay button and the rate figures 0 moves at one left edge and width; each foe slot one drawn box per part over 23 to 28 monsters in the front slot; the buffs 0 moves (9 per theme on main with seeded longer buffs). Still moving, all on the Location panel at a change of place, the same on main: the Activities row (a second line at a place with more activities or while walking; the Ascent panel and what follows move 52 px), a station's Go button (the leg time from where the player stands), the panel's box height; 346 to 358 moved boxes per theme with the art, 33 to 361 without, most of them the Ascent panel's parts; U9b's screens and U9c's runs otherwise 0. Hit-tests of Cancel journey, the stay button and the rate chip's and each foe's card trigger: 0 covered but the second foe's lower corners under the front foe's picture, the same points on main. Not checked: phone width (D3; the 250 px phone stage against the taller foe is U10's), the forge page, the old build side by side, a rate at a six-character edge in play, a buff count of 100 minutes or more, a huge monster in a sampled fight (staged once by a seed patch). |
| 2026-12-01 | U9e | `ui-u9e` | The Location panel at a change of place, compared line by line in section 2, U9e (5 lines). The holds (`3d7423c`, `9a011f5`, `6b0daf0`, `a60b2c5`, `b2334e7`): the Activities row in a box two button rows tall at every place, standing or walking (U8's button unit; a taller row scrolls inside it, at four places in content and walking to two; on main the row took 44 to 261 px in gothic and every change of height moved the Ascent panel and what follows); the Workbenches and the Ascent panel, drawn only while standing (the old rule), keep their room while walking, laid out, not drawn and inert (page memory while the panel is on screen; on main the panel dropped from 1,671 to 1,045 px in gothic at every departure on floor 17); a station's time and marks in a `Figure` as wide as "8.8 s ⚔️ ⤵" and "8m 88s ⚔️ ⤵" (every route under ten minutes; the longest in content 100.4 s), so a station keeps one width wherever the player stands (on main up to 5 px apart). Kept: the Stations row's caption and note at one place (nothing the player sees moves). Left, with options for the user: a buff that ends moves the buffs after it. Tests (`b267c22`, `9a011f5`, `a60b2c5`): `tests/reservedBoxes.test.ts` 41 (31 on main), each new case shown to fail with its hold taken back (11 breaks); `tests/workbenches.test.ts` and `tests/tutorialScreen.test.ts` read the new rules. No `.ts` file under `src/systems/` or `src/kernel/` changed (three `.svelte` files; the tests): view cost and speed not run. `tests/outcomeDigests.ts` unchanged. `npm run verify` (`VITEST_MAX_FORKS=4`) at `a60b2c5`: the main checkout passed: svelte-check 0 errors and 0 warnings in 1,051 files, unit 4,780 passed (180 files, 1 skipped, 4 skipped tests, 63 todo), budget 4, budget-world 3, speed 6, John 14 (the three outcome digests as recorded), the build; a worktree without `src/assets/licensed/` and without the Facet core, as CI: svelte-check clean, unit 4,608 passed (178 files, 3 skipped, 108 skipped tests, 63 todo), budget 4, budget-world 3, speed 6, John 14, the build. Browser: Edge headless, its own profile, 1,440 x 900, all five themes, the dev server (5602, `--strictPort`), the build without the art (5603, `vite preview --strictPort` of a worktree) and main for the before of the new walks (5604): box sampling every 200 ms over U9b's six screens, U9c's, U9d's and U9e's runs (four walks on floor 17 between places whose Activities rows differ, one with a workbench; 38 windows and 1,820 to 1,883 samples per theme and build): the Activities box 0 moves at one place and size, the kept Workbenches 0 moves, each station one width; moved 71, 72, 71, 43 and 71 boxes per theme with the art, 74, 73, 73, 74 and 74 without (U9d's final run: 346 to 358 with the art), all on the Location panel: the stations after a change of the list (a change of place, the knockout return's end), the Stations row's caption and note at one index, the panel's height (and, named, the Ascent panel) at Kystel's Anvil's Workbenches; the U9e walks 39 moved per theme against 375 on main. The buff line with an 8 s buff seeded ahead of a 60 s one: the buffs after it move 106 to 120 px left when it ends, by theme. Hit-tests of every control U9e changed (67 per theme, standing and walking): 0 covered on both builds; walking, the kept sections' 17 controls take no click and are inert. Not checked: phone width (D3), the forge page, the old build side by side, walks between town places with Workbenches, the Shadow clone row, the Sea and Festival sections, keyboard focus into the scrolling Activities box in a browser. |
| 2026-12-02 | U9f | `ui-u9f` | No box moves with the state (the user's word, 2026-12-01: no jumps), compared line by line in section 2, U9f (8 lines). The slot rule (`d13fbf1`): `src/ui/slots.ts`, an item keeps its slot while it lasts and one that ends leaves it empty until a new item takes it (`IdSlots` by id; `TimedSlots` for the fight's buffs, which have no id). The holds (`878554e`, `1793460`, `e3ad293`, `a5594b3`): the buffs one to a row in a box two rows high that scrolls, by the slot rule (before U9f a buff that ended moved the buffs after it 106 to 120 px), and `BUFF_WIDEST` "(88888888m 88s)" (content casts buffs of 108 minutes and more; the slot widened at the hundredth minute); the Character panel's condition rows of one height (facts cut at two lines), the rail's chips of one width, two to a line, in a box one line high that scrolls, a foe's icons from the plate's start, the three by the slot rule; the place pill as wide as the widest place's label; the Ascent panel first of the place's sections and the Workbenches last (before U9f the benches at the three ladder places with benches moved the Ascent panel 133 to 141 px), the panel's height held at a change of place until it cannot pull the frame's scroll back; where the player last stood recorded from the page's start (`atlas/standing.svelte.ts`, started by the Location panel's module script), so a panel opened during a walk keeps the room; the Stations row in two lines of fixed height, each station in a slot half the line wide by the slot rule, "Back" a tag in the newest station's button (before U9f a change of place moved the stations 32 px and the end of a return 664 px in gothic). Kept for the user to confirm: two buffs and two stations in view, the rest scroll; labels and facts cut at their slots; slot order, not the order of casting, strength or recency; empty room (an ended item's slot, a short place name, the panel's end after an arrival); the rail's box 4 px and the Stations row 26 px taller; the section order. Not held, named: a page loaded during a walk keeps no room (no record yet); a section between the Ascent panel and the Workbenches that changes height moves the Workbenches. Tests: `tests/reservedBoxes.test.ts` 51 (41 at U9e), `tests/slots.test.ts` 10 (new); each new case shown to fail with its hold taken back (26 breaks). `tests/outcomeDigests.ts` unchanged. View cost (`scripts/view-cost.ts` on five saves, five alternating pairs against main, medians in us per view, main; branch): floor 1 334; 360, floor 6 2,069; 2,115, floor 7 753; 748, floor 16 1,327; 1,301, floor 17 2,148; 2,114 (the ranges overlap; no system's view changed), `--check` passed. Speed, two alternating pairs (ratio against limit): floor 1 31.5 and 31.9 (main 33.1, 33.6; limit 51.57), floor 6 63.9 and 70.4 (main 63.3, 61.7; 72.35), town 10.1 and 9.0 (main 10.3, 10.4; 16.31), floor 7 41.2 and 43.4 (main 45.7, 44.7; 70.96): passed. `npm run verify` (`VITEST_MAX_FORKS=4`) at `8edf7b4`, machine load 9 to 35 %: the main checkout, svelte-check 0 errors and 0 warnings in 1,054 files, unit 4,800 passed (181 files, 1 skipped, 4 skipped tests, 63 todo), budget 4, budget-world 3, speed 6, John 14 (the three outcome digests as recorded), the build; a worktree without `src/assets/licensed/` and without the Facet core, as CI, svelte-check clean in 1,054 files, unit 4,628 passed (179 files, 3 skipped, 108 skipped tests, 63 todo), budget 4, budget-world 3, speed 6, John 14, the build. At `a5594b3` under load from other programs (40 to 77 %) budget passed 1 of 4 and budget-world 1 of 3, the rest over their wall-clock limits by 1 to 17 %, main the same in alternating pairs at the same load (8 hours of ticks: main 2,446 and 2,489 ms, the branch 2,438 and 2,579, limit 2,420). Browser (Edge headless, 1,440 x 900, five themes, the dev server and the build without the art): box sampling over 51 windows a theme, 16 or 17 boxes moved per theme with the art and 19 or 20 without, each named in section 2 (the Location panel's box and holder at their end, the Stations row's caption at the end of a return, a buff row's countdown where another buff took the row), the frame's scroll unchanged through every arrival at its end; hit-tests 109 controls and 545 points a theme on each build, 0 covered, the kept room's 28 controls inert. Not checked: the phone width (D3); scrollbar gutters where the browser draws scrollbars (headless hides them); a section between the Ascent panel and the Workbenches that changes height; a page loaded during a walk with such a section drawn; keyboard focus in the new boxes; the old build in a browser (its behaviour is read from its code and tests). |
| 2026-12-02 | U9g | `ui-u9g` | A page loaded during a walk and the sections under the Ascent panel (the user's word, 2026-12-01: no jumps), compared line by line in section 2, U9g (11 lines). The holds (`18905a1`, `5adca61`, `37a3547`, `8cdab1f`, `24f86d6`): a walk's first look takes the leg's start as where the player last stood (`standingAt` reads it from the published views; no save change), so a page loaded during a walk keeps the room of the leg's start; the Shadow clones' row under the Activities card, one button row tall, its buttons scrolling inside its box (before U9g its height followed the place, 258 to 154 px); the Sea readout in up to three boxes (the harbor's card, then a berth's sign row or a water's convoy card), the side's words in one cell as tall as the longest (before U9g a sign press moved 9 boxes 18 px); the Festival readout in two cards, the attempt's card one height in every phase (before U9g 227 to 575 px at the dark room's door); the Ascent panel's cards and bands at their least heights while the panel is open, a change of floor included (before U9g a card that lost a term moved the bands under it 36 px); the Location panel's hold at a change of the attempt's phase and of the side too; the map's title in a slot of 22rem (before U9g the tabs moved 84 px); the Activities row's first line a button tall (before U9g its dim line moved 13 px); the Stations row's room for a ring and a thin scrollbar under its buttons and before its first; the Activities box's scroll padding a pixel past the ring's reach. Kept for the user to confirm: room kept empty (the leg's start's sections on a page loaded during a walk, the attempt's card in a shorter phase, an Ascent card that lost a term, the side's words for a shorter side, the map's title slot), the clone row's buttons scrolling at the Mountain Base, labels cut at one line (the enter row's note, the field preview's sections, the map's title), the Sea readout as up to three boxes, the Stations row 2 px taller. Not held, named: a box that grows (an Ascent card gaining a term, the forfeit note at an attempt's start) moves what follows it; an arrival at a place with no ladder or another tower's. Tests: `tests/reservedBoxes.test.ts` 60 (51 at U9f); each new case shown to fail with its hold taken back (31 breaks). `tests/outcomeDigests.ts` unchanged; no change in `src/kernel/`. View cost (`scripts/view-cost.ts` on five saves, five alternating pairs against main at `8cdab1f`, medians in us per view, main; branch): floor 1 255; 257, floor 6 1,508; 1,726, floor 7 535; 541, floor 16 919; 1,053, floor 17 1,734; 1,668; the script's import graph (261 files) reaches no Svelte file and no file the branch changed, and two trees at main's commit differed as much (floor 6 1,812 and 1,586, floor 16 1,032 and 923); `--check` passed. Speed, two alternating pairs at `8cdab1f`, both trees on C: (ratio against limit): floor 1 31.9 and 31.1 (main 31.3, 29.3; limit 51.57), floor 6 58.7 and 64.0 (main 65.0, 63.9; 72.35), town 10.0 and 11.1 (main 11.2, 10.0; 16.31), floor 7 39.8 and 44.1 (main 43.7, 39.8; 70.96): passed; `24f86d6` changes a component and a test only. `npm run verify` (`VITEST_MAX_FORKS=4`) at `24f86d6`: the main checkout, svelte-check 0 errors and 0 warnings in 1,054 files, unit 4,809 passed (181 files, 1 skipped, 4 skipped tests, 63 todo), budget 4, budget-world 3, speed 6, John 14 (the three outcome digests as recorded), the build; a worktree without `src/assets/licensed/` and without the Facet core, as CI, svelte-check clean in 1,054 files, unit 4,636 passed (179 files, 3 skipped, 109 skipped tests, 63 todo), budget 4, budget-world 3, speed 6, John 14, the build. Browser (Edge headless, 1,440 x 900, five themes, the dev server and the build without the art): box sampling over 67 windows a theme at `8cdab1f`, 103 to 106 drawn boxes moved per theme, none changing place but U9f's buff countdown without the art (each named in section 2), the frame's scroll unchanged through every arrival at its end; the sign press and floor 11's Sea windows again at `24f86d6`, none changing place, the side's words' cell one height through the press; drawn scrollbars and Tab through seven boxes that scroll, 69 focus stops a theme on each build, every ring whole, 0 moves; the Location panel's end unmarked; hit-tests 195 controls and 970 points a theme on each build at `24f86d6`, 0 covered, the kept room's 51 controls inert (U9f's rounds 130 controls and 650 points, U9e's 88 and 435 or 440, 0 covered). Not checked: the phone width (D3); the states named under "Not reached in a browser" in section 2, U9g; the old build in a browser (its behaviour is read from its code and tests). |
| 2026-12-02 | U9h | `ui-u9h` | The Ascent panel's growth and the states U9g did not reach (the user's word, 2026-12-01: no jumps), compared line by line in section 2, U9h (3 lines). The holds (`a38d584`): each Ascent card's terms in one cell with every list it can show later this run, laid out, not drawn (the lockout's line on floors 15 and 16, floor 16's two refusals, the sealed line, the gate's and the clear terms at their widest per status still ahead; a band hub's gate), so a term that comes moves no band (before U9h a card that gained one moved every band under it); the card's name and sub line one line each, counts in tabular figures; the forfeit note at the panel's end; the line past the top rung's room kept from the first draw. Kept for the user to confirm: room kept empty (floors 15 and 16 at 127.1 px from the first draw in gothic, a floor not yet open at its longest list, the line past the top rung), names cut at one line, the forfeit note at the panel's end. Not held, named, a question for the user with each hold's cost: a band's top floor cleared (the next band and the one after it come above the others, 197.2 px at floor 6 in gothic), an arrival in a band the panel drew folded (62.4 to 135.1 px), a route from a ladder place with Workbenches to a city bench place (the Workbenches 618.5 px up in gothic; its hold keeps 606.5 px empty at places without a ladder). Tests: `tests/reservedBoxes.test.ts` 68 (60 at U9g); each new case shown to fail with its hold taken back (4 runs, 8 cases); `tests/desertPanels.test.ts` reads the kept copy of the line past floor 20. `tests/outcomeDigests.ts` unchanged; no change in `src/kernel/`; no `.ts` file under `src/systems/` or `src/kernel/` changed, so no view cost or speed run. `npm run verify` (`VITEST_MAX_FORKS=4`) at `a38d584`: the main checkout, svelte-check 0 errors and 0 warnings in 1,054 files, unit 4,817 passed (181 files, 1 skipped, 4 skipped tests, 63 todo), budget 4, budget-world 3, speed 6, John 14 (the three outcome digests as recorded), the build; one run during five browser runs failed a budget test on wall-clock time (7,874 ms against 7,700 ms) and passed run alone; a worktree without `src/assets/licensed/` and without the Facet core, as CI, svelte-check clean in 1,054 files, unit 4,644 passed (179 files, 3 skipped, 109 skipped tests, 63 todo), budget 4, budget-world 3, speed 6, John 14, the build. Browser (Edge headless, 1,440 x 900, five themes, the dev server and the build without the art, at `a38d584`): the seven states U9g did not reach, each reached in every theme on both builds; box sampling over 90 windows a theme (U9g's 67 and 23 for U9h), 305 drawn boxes moved per theme on the dev server and 151 to 156 on the build, none changing place but the band that opens at an arrival on the dev server (named; the harness opens it in the map's list before the ride on the build), each class named in section 2; hit-tests 195 controls and 970 points a theme on the dev server and 193 and 960 on the build, 0 covered, the kept room's 51 controls inert (U9f's rounds, paused during the walk, 128 to 130 controls, U9e's 88 and 435 or 440 points, 0 covered). Found, not fixed: on the royale field the map card drops a picked row before the next frame (section 2, U9h). Not checked: the phone width (D3); the old build in a browser (its behaviour is read from its code and tests). |
| 2026-12-02 | Map pick | `fix-map-pick` | The map card's dropped pick, found in U9h (section 2, U9h, "Found, not fixed"; on `ui-u9h`). On the royale field a row picked in the map's tower list was dropped at the next tick, so the Foot's forfeit (two presses) could not be reached while the game ran; paused, the pick held. The reset effect of `atlas/MapCard.svelte` read `view.spot.id`, and Svelte tracks the signal read, `view`: the world's view is a new object at every publish while the world moves (on the royale field 30 in 3 s, one a tick; walking, 11 in 11 ticks with the spot id unchanged; standing idle, 1 in 50). The old effect read `gs.spot` alone, a field of its state proxy. The effect reads `hereId`, a `$derived` of the id, now: the row picked holds until the player stands on another stop, as in the old build. The same fault in `atlas/StopDetail.svelte`: its refusal line was cleared by an effect that read `stop?.key`, and `stop` is a new object at every publish while the game runs (`ladderInput` reads `game.view`), so a refusal was dropped at the next tick; it reads `stopKey`, a `$derived` of the key, now. The card's other effects, checked: the journey end's reset (`endId`, a string; it keeps the row picked through a ride, the old rule), the close at a change of region, floor or fold (`shownRegion`, `shownArea`, `mapOpen`), Show in map (`mapRequest`), the click card's keys and follow (`selected`) and the tower list's scroll (`hereKey`) each run again on a value of their own. Three run again at every publish and change nothing then: the forfeit's disarm (`sectionView`; it disarms only with no attempt live or no tower list drawn, when no forfeit button is drawn), the pin check (`plan`; a pin still on the plan stays picked) and the trail (`chart.journey`; `nextTrail` keeps the trail of the same leg); the old card's pin check and trail ran the same way. Two `.svelte` files and a test changed; no `.ts` file under `src/`, no rule. Tests: `tests/mapPick.test.ts` (4; 3 fail on main): the two resets, the journey end's reset, and every `void` key of the card, the tower list and the stop detail is a `$derived` of the file's own, not a field read (no effect runs in node: source checks, as in `tests/reservedBoxes.test.ts`). Browser: Edge headless with its own profile, 1,440 x 900, gothic, the branch's dev server on 5612 with the art, U9h's seed `fest16royale`, the game running: the Foot's row pressed, the pick held for 3 s (400 frames, 30 new world views), the first ride press armed the forfeit and the arm held for 2 s, the second rode to the Foot and ended the attempt; with main's effect put back, the pick showed at 10 ms and was dropped at 91 ms, at the next tick. Not checked in a browser: a refusal on the stop detail (a ride button is offered only where the ride is taken, so none came); the build; the phone width (D3). `npm run verify` (`VITEST_MAX_FORKS=4`) at main `2f9e1ba` with this change. This worktree with `src/assets/licensed/` and the Facet core copied in from the main checkout (the main checkout itself is on `ui-u9h`): svelte-check 0 errors and 0 warnings in 1,055 files, unit 4,813 passed (182 files, 1 skipped, 4 skipped tests, 63 todo), budget 4, speed 6, John 14, the build. A worktree without `src/assets/licensed/` and without the Facet core, as CI: svelte-check clean in 1,055 files, unit 4,640 passed (180 files, 3 skipped, 109 skipped tests, 63 todo), budget-world 3, speed 6, John 14, the build; the whole chain passed (exit 0) on the tree before the last comment edits. Under load from other programs (34 % with no test running, a game and Godot most of it) the wall-clock budgets missed: budget 2 of 4 in each of three runs without the art (8 hours of ticks 2,443 to 2,557 ms, limit 2,420; a floor 1 table 7,908 to 8,325 ms, limit 7,700; on a quiet machine 2,000 and 5,971 ms, U7c's row), budget-world 2 of 3 in each of two runs with the art (Woods Edge 14,557 ms, then the Tunnels 14,412 ms, limit 14,300). The two projects load none of the changed files (203 and 189 files traced, no `.svelte` file, no Facet file), so main runs the same code there. Found, not fixed: the old `ui/lib/rideArm.svelte.ts` cleared an armed forfeit when the spot underfoot, a walk or ride, or the 600 px layout changed (`syncArm`, run by an effect root); `atlas/ladder.svelte.ts` hides the arm away from its spot (`armedKey`) but keeps it, so walking away and back (between floor 15's places in the preparation) shows "Confirm: forfeit the festival" again and one press forfeits (read in the code, not checked in a browser). |
| 2026-12-03 | U9i | `ui-u9i` | The user's two picks of 2026-12-02 for U9h's three questions (the user's word, 2026-12-01: no jumps), compared line by line in section 2, U9i (2 lines). The band slot (`bce8c9e`): the Ascent panel lays out every band of the tower in one cell, each with every card it can list this run at U9h's kept heights, and draws one, the band of the floor underfoot or of the band hub here (at the tower's hub, the highest band listed in full); under the slot one line per band in the old order, highest first (a band listed in full a button, pressed while shown, the player's own marked as the location; the next band named; a blank line above it); a line's press shows its band until the next change of place or a press on the player's own band's line; no band folds in the panel (the map's tower section keeps its folds). The Workbenches (`ee2932e`): above the Ascent panel again, under the clone row, as the old drew them; at every ladder place the heading and copies of the bench lists of the three ladder places with benches (floor 15's Hall and Workshop, Kystel's Anvil) in one cell, not drawn, inert, without test ids, the place's own list drawn over them; a city place keeps no room. The Location panel's hold comment and the test file's head (`3eda88e`). Kept for the user to confirm: the slot's empty room under a shorter band (a page loaded at a band: 0 to 98.8 px in gothic, 0 to 102.4 in Iron Threshold; in a session held from a run's start up to 135.1 px in gothic and 169.6 in Iron Threshold), the lines (seven at 32 px; five blank at a fresh run's start), one band drawn at a time, the Workbenches' room at every ladder place without benches (140.9 px in gothic, 133.7 in Iron Threshold, 140.3 in dark, light and parchment). Tests: `tests/reservedBoxes.test.ts` 80 (68 at U9h); each new case shown to fail with its hold taken back (14 runs, 12 cases); four existing cases follow the new markup and order, none loosened. `tests/outcomeDigests.ts` unchanged; no change in `src/kernel/`; no `.ts` file under `src/` changed, so no view cost or speed run. `npm run verify` (`VITEST_MAX_FORKS=4`) at `3eda88e`: the main checkout, svelte-check 0 errors and 0 warnings in 1,055 files, unit 4,833 passed (182 files, 1 skipped, 4 skipped tests, 63 todo), budget 4, budget-world 3, speed 6, John 14 (the three outcome digests as recorded), the build; two earlier runs during the browser runs missed a wall-clock budget (a floor 1 table 8,206 ms against 7,700; the Tunnels 14,524 ms against 14,300 at 57 % load), and run in pairs with main at `fc7230a`, alternating at the same load, both projects passed on both trees (the floor 1 table 6,543 and 6,208 ms on main, 6,454 and 6,006 on the branch; the Tunnels 10,118 and 10,266 on main, 10,058 and 10,477 on the branch); a worktree without `src/assets/licensed/` and without the Facet core, as CI, svelte-check clean in 1,055 files, unit 4,660 passed (180 files, 3 skipped, 109 skipped tests, 63 todo; `tests/reservedBoxes.test.ts` 80 with the clone row's case skipped, which needs the Facet core), budget 4, budget-world 3, speed 6, John 14, the build. Browser (Edge headless, 1,440 x 900, five themes, the dev server and the build without the art at `ee2932e`): box sampling over 102 windows a theme (U9h's 90 and 12 for U9i: each band's top floor cleared, rides across two band boundaries each way, a line's press and its return, a line's press and a ride), 206 to 212 drawn boxes moved per theme on the dev server and 190 to 197 on the build, none of the Ascent panel or the Workbenches changing place; gone against U9h: the band that opened at an arrival (130 boxes a theme on the dev server), the Location panel's end at the walks at the ladder bench places, the panel's shrink at the royale's end (U9f's hold keeps it now); each class named in section 2; hit-tests 0 covered (U9i's round 80 controls and 400 points a theme, U9g's 195 and 970 on the dev server and 193 to 195 and 960 to 970 on the build, U9f's 128 to 130, U9e's 88), kept copies inert; focus by Tab through the band lines and the Workbenches, 18 controls a theme, every ring whole; drawn scrollbars, 0 problems. Found, not fixed, each a box that moves with the state: the map's stop detail's "you are here" mark after the stop's word (`atlas/StopDetail.svelte:60-61`, 9 to 13 px), the Activities row's buttons each their text's width (`world/LocationPanel.svelte:251`, the hunt 6 to 20 px at an arrival), the footer's save line past its 15ch (`src/ui/App.svelte:508-511`, the run time 1 to 2 px). Not checked: the phone width (D3); the old build in a browser (its behaviour is read from its code and tests); a second tower (the content has one). |
| 2026-12-03 | U11 | `ui-u11` | Part one: the debug panel and the last boxes that move (the user's word, 2026-12-01: no jumps), compared line by line in section 2, U11 (4 lines for the boxes, 7 for the panel). The boxes U9i found moving (`4948174`): the map's stop detail's "you are here" mark at the head line's end; the Activities row standing in three cells of one width a line (the hunt first, the place's search second, the first cell kept where the search stands without a hunt; a longer label cut); the tower list's side text in a slot as wide as "8m 88s", "here" and "forfeit"; the footer's save line in a slot as wide as its widest line, tabular figures. D3 (`9b563d1`): the phone width check waits until the user takes up U10; U11 desktop only. The debug panel (`9d02b55`, `5bc5700`): dev builds only, its switch "🐞 Debug" in the footer before the Forge link; every tool of the old `panels/DebugPanel.svelte` in the old order and words, each a command (23 new, dev-only, each in the system that owns the state; 29 debug commands refuse first thing in a production build); the old Skills panel's technique overrides under an open technique; Teleport an arrival through the world (`world/arrived`: the Ascent panel's picked band dropped, the Location panel's hold as at an arrival, U9f); "Centromere swaps settle at once" until a reload (no new storage key); the Festival token's seed from `ctx.rng`; the panel fixed in the bottom right corner, its foot above the dev log's button. The drawn-scrollbar check's two findings (`1be58a3`): the Activities row the box's width less a thin scrollbar's room in every state (an empty box that always has a thin scrollbar, laid out and not drawn, while the box does not scroll; before, the cells narrowed 3.3 px each when the box began to scroll); the debug panel's scroll padding a pixel past the ring's reach (before, Tab scrolled a control into view with 1.3 to 4.1 px of its ring cut). Kept for the user to confirm: labels cut at a cell's width (gothic 4, Iron Threshold 6, dark, light and parchment 5 on the dev server), the hunt first and the search second, the first cell kept empty at 11 places, the row narrower by a thin scrollbar where the browser draws scrollbars (3.3 px a cell); the mark apart from the stop's word; the tower rows' side slot (names cut sooner: gothic 3, Iron Threshold 4, dark, light and parchment 5 more at floor 17, every fold open); the save line's slot; the switch in the footer, the panel over the dev log's top while both are open, the swaps setting until a reload. Tests: `tests/reservedBoxes.test.ts` 85 (80 at U9i), `tests/storageRefused.test.ts` 9 (8), `tests/debugTools.test.ts` 44 (new), `tests/debugPanel.test.ts` 7 (new); `tests/themes.test.ts` lists the gutter box as a box that scrolls and takes no focus (a pseudo-element, not drawn), so it draws no ring; each new hold taken back fails its case (10 runs, 8 cases, at `1be58a3`). No change in `src/kernel/`, no migration, no storage key; `tests/outcomeDigests.ts` unchanged. The build (`vite build` of a worktree at `5bc5700` and at `1be58a3`, its `dist` read): none of the panel's words or test ids, none of the Skills row's; each debug command's handler built as its refusal alone (56 sites, 26 reasons). `npm run verify` (`VITEST_MAX_FORKS=4`) at `1be58a3`: the main checkout, svelte-check 0 errors and 0 warnings in 1,058 files, unit 4,890 passed (184 files, 1 skipped, 4 skipped tests, 63 todo), budget 4, budget-world 3, speed 6, John 14 (the three outcome digests as recorded), the build (its first run failed one case, `tests/themes.test.ts` reading the gutter box as a box that scrolls without a ring; listed, run again); a worktree without `src/assets/licensed/` and without the Facet core, as CI, svelte-check clean in 1,058 files, unit 4,717 passed (182 files, 3 skipped, 109 skipped tests, 63 todo), budget 4, budget-world 3, speed 6, John 14, the build; earlier, the same passed at `9d02b55` as CI and on `5bc5700`'s tree in the main checkout (unit 4,889). Earlier runs during the browser runs, at 59 to 100 % load, missed wall-clock limits (at item 1 three unit cases and the budget and budget-world projects, at item 3 one budget-world case); run in pairs with main at `2823365` at the same load, main missed them too (the budget project in both pairs on both trees; budget-world in four runs of four on main, three of four on the branch); the later projects passed one at a time. View cost, `scripts/view-cost.ts` on John's saves written from main's worktree (`2823365`), both trees as worktrees on drive C: (the branch at `1be58a3`), alternating, machine load 24 to 85 % at the start of each run (the user's applications open), microseconds per view, medians (main; branch): five pairs, floor 1 296; 306 (above main's 289 to 301), floor 6 1,894; 1,916, floor 7 646; 650, floor 16 1,112; 1,086, floor 17 1,942; 1,938; five more pairs, floor 1 318; 324, floor 6 2,074; 1,831, floor 7 676; 656, floor 16 1,222; 1,160, floor 17 2,003; 2,009; over the ten, floor 1 301; 309, floor 6 1,953; 1,885, floor 7 652; 651, floor 16 1,135; 1,123, floor 17 1,962; 1,939, every branch median inside main's spread. Views built per view equal on every floor (13.0, 18.8, 12.9, 16.8, 18.3); `--check` on the branch, twice: no stale view. The branch changes no view: its system code is the debug commands' handlers and the items system's minting and rune grant moved into helpers the debug grants share (`mintItem`, `addRunes`). Speed, the `speed` project in six alternating pairs on the same trees, load 33 to 69 % (a figure is a time ratio, lower is faster; main; branch): floor 1 31.77, 30.05, 32.23, 32.44, 30.93, 32.16; 27.83, 31.84, 31.21, 33.87, 31.15, 34.16, floor 6 63.00, 62.33, 64.30, 77.89, 57.78, 63.78; 69.64, 58.72, 66.39, 61.91, 71.03, 60.91, town 10.38, 10.07, 10.31, 9.04, 9.69, 10.61; 10.05, 9.91, 9.95, 9.35, 9.71, 10.61, floor 7 40.39, 39.96, 42.70, 46.17, 33.62, 41.00; 41.93, 44.50, 48.73, 42.74, 42.44, 41.13; every run passed; after the first three pairs the branch medians of floors 6 and 7 read above main's spread (66.39 and 44.50), so three more ran; over the six, medians floor 1 31.96; 31.53, floor 6 63.39; 64.15, town 10.19; 9.93, floor 7 40.70; 42.59, every branch median inside main's spread. Browser (Edge headless, its own profile, 1,440 x 900, five themes, the dev server on 5602 and the build without the art on 5603): box sampling at `5bc5700` over U9i's 102 windows a theme and U11's (the dev server 12, the build 3), 161 to 176 drawn boxes moved per theme on the dev server (U9i: 206 to 212) and 162 to 166 on the build (U9i: 189 to 197), none changing place; gone against U9i: the stop detail's mark, the Activities buttons at two arrivals, the footer's run time, floor 7's row's side text; the debug panel opened and shut over the seven panels, no box of the game moved; three build windows that missed their row's press run again alone. At `1be58a3`: U9e's four walks and U11's windows again, both builds, none changing place (the dev server 16 windows a theme, 8 to 10 boxes moved; the build 7, 5 moved), the sampling's Edge hiding its scrollbars, so the gutter box is 0 px there. Hit-tests at `5bc5700`, 0 covered: U11's round 124 controls and 620 points a theme on the dev server (the switch, the panel's 71, the dev log's button, the Skills row's 6), 43 and 215 on the build; U9i's rounds again (U9e's 88, U9f's 127 to 130, U9g's 195, U9i's 80 controls), kept copies inert; at `1be58a3` U9e's and U11's rounds again, 0 covered. Drawn scrollbars (Edge drawing them): U9g's check over every box that scrolls, 0 problems on both builds; at `5bc5700` it found the Activities cells narrowing 3.3 px each when the box began to scroll, held at `1be58a3` (one width in both states on both builds); the debug panel scrolled to its end, its box unchanged, 68 controls by Tab a theme, every ring whole after the scroll padding; Tab through the band lines and the Workbenches, 18 controls a theme on both builds, every ring whole. Found, not fixed: `CLAUDE.md:63-65` still says ports U0 to U9 skip the phone width check. Not checked: the phone width (D3); the old build in a browser (its behaviour is read from its code); a debug command sent in a running build (no switch or panel there; the refusal read from the source and the built bundle). |
| 2026-12-03 | U11b | `ui-u11b` | Four items that need no debug panel, in section 2, U11b. The box-sampling harness (`116456a`): `scripts/boxes/`, `npm run boxes`, `docs/BOXES.md`; one entry point (`sample`, `report`, `list`, `baseline`), U9b to U9i's windows as data (102 a theme in 70 runs), the eight seeds, the classifier and U9i's totals; Node's `fetch` and `WebSocket` drive Edge over the DevTools protocol, no dependency; the browser closed over the protocol, then every process holding its profile ended (Edge's launcher exits at once, so ending the spawned process ended nothing); a press not on top measured again up to five times. Run from this folder against the build without the art at `2823365` with the Facet core, five themes side by side (36 minutes): gothic 190, Iron Threshold 198, dark 197, light 198, parchment 198 moved boxes against U9i's 190, 197, 197, 193 and 193; no unclassed box, no page error; the differences a box's own text during a window (the Stations row's caption in `u9d/ko17/world`, iron, light and parchment; the footer's save line in `u9f/conditions/combat`, light and parchment, U9i's find); five windows that did not act (a ride's map row out of view right after its scroll) run again alone until they pressed. On this branch's dev server (`f78deb9`, with the Facet core), gothic only: 202 moved boxes against U9i's 206, every window acted, no unclassed box, no page error, the differences counts inside known classes. The still-box rules (`473b1ed`): section 7. One time format (`631a055`): the eleven copies of the old `msToTime` and `ticksToTime` replaced by one of each in the clock system (`msToTime`, `ticksToSpan`, `ticksToTime`), which imports no other system; `src/ui/format.ts` re-exports `msToTime`; the first verify found three importers of `src/ui/job.ts`'s copy by svelte-check (`src/ui/spellLines.ts`, `src/ui/geneLines.ts`, `tutorial/TutorialCard.svelte`), now on the clock; `tests/timeFormat.test.ts` 7: each replaced copy, kept in the test, against the clock's function over every whole tick count to 12 hours and in steps beyond, the rounding edges, fractions, 50,000 fixed pseudo-random values and the special values, the same strings; a minute edge changed fails 3. Colour vision between the bars (`f78deb9`): `tests/themes.test.ts` 401 (395 before): each pair of the seven bars at least 8 dE00 apart for protan and deutan viewers or listed per theme with its value (within 0.15) and a reason; under 8: gothic 4, Iron Threshold 6, dark 3, light 5, parchment 20; a wrong value, an unlisted pair and a stale entry each fail. Found, not fixed: the action bar reads `--color-accent` (`src/ui/Vitals.svelte:286`), the mana bar's colour in dark, light and parchment (`src/ui/tokens.css:46`) and the XP bar's in Iron Threshold (`src/ui/tokens.css:509`), 4.34 from stamina for a protan viewer in gothic (9.01 with the old `--action`); the job strip (`src/ui/JobStrip.svelte:107`) and the stage's action meter (`combat/BattleStage.svelte:607`) do not read the old `--action` either; the ability cells' bars (`src/ui/Vitals.svelte:309`, old `--accent-fill`); `docs/UI.md:1512`'s fmt edge (9,996, not 9,995). `tests/outcomeDigests.ts` unchanged; no change in `src/kernel/`; no save change. `npm run verify` (`VITEST_MAX_FORKS=4`) in this worktree, without `src/assets/licensed/` and without the Facet core, as CI: svelte-check 0 errors and 0 warnings in 1,056 files, unit 4,673 passed (181 files, 3 skipped, 109 skipped tests, 63 todo), budget 4, budget-world 3, speed 6, John 14 (the three outcome digests as recorded), the build. View cost (`scripts/view-cost.ts`, John's five saves, five alternating pairs against main `2823365`, both trees without the Facet core, medians in microseconds a view, main and branch): floor 1 284 and 288, floor 6 1,782 and 1,738, floor 7 589 and 617, floor 16 1,052 and 1,036, floor 17 1,844 and 1,874, each inside its runs' spread (10 to 20 %); `--check`: no stale view in either tree. Speed (three alternating pairs, all passed; median ratios, main and branch): floor 1 31.68 and 29.36, floor 6 64.18 and 60.40, town 9.25 and 9.55, floor 7 41.19 and 42.76, each inside its runs' spread. Not checked: the phone width (D3); the other four themes on the dev server. |
| 2026-12-03 | Forfeit arm | `fix-forfeit-disarm` | The forfeit's first press after a walk, from the row of branch `fix-map-pick` ("Found, not fixed"). The old `ui/lib/rideArm.svelte.ts` cleared an armed forfeit when the spot underfoot, a walk or ride, or the 600 px layout changed (`syncArm`, run by an effect root for the page's life); `atlas/ladder.svelte.ts` hid an arm away from its spot (`armedKey`) and kept it. That row overstated the effect: in a browser on main an arm made in floor 15's hall during the preparation was still held back in the hall after a walk to the stores and back, but no button showed it. Arriving on another spot drops the map's row picked (`hereId`), the stop detail draws no ride button until a row is picked, picking a row drops the arm (`pickRow`), and no walk returns to its start without an arrival elsewhere (a new walk is refused during a walk; a cancel keeps the leg under way). One press after the walk armed and forfeited nothing, on main as on the branch. Ported: `syncArm(spot, travelling)` clears an arm made on another spot or with a walk or ride under way, and `watchArm(viewOf)` runs it at every publish in an `$effect.pre` under an `$effect.root`, started once by the module script of `atlas/StopDetail.svelte` (loaded at the page's start with the Location panel's map card), the detail drawn or not, as `recordStanding` is started. Not ported: the 600 px condition (the button is in the detail alone; listed in U10). Two files and a test changed; no rule. Tests: `tests/forfeitArm.test.ts` (9), the old file's two describe blocks on the rebuild's calls with a real attempt on floor 15 (the walks call `syncArm` after the command and after every tick, as the watch does at every publish), and source checks of the watch, the module script and the card's props (the press and the watch read the spot and the walk off one world view). On main's two files 7 fail (no `syncArm`, no watch, no module script); with `syncArm` clearing nothing, 2 fail (back in the hall the arm reads `hub`). Browser: Edge headless, its own profile, 1,440 x 900, a dev server of the branch on 5612 without the art, started fresh for each build, a seed standing in the hall in the preparation, the game running: the Foot's row and its ride pressed (the button reads "Confirm: forfeit the festival"), then a walk to the stores and back sent through the page's own `send`, the command a Go button sends (a picked row puts the Foot's plan on the map, so the stores' pin is not drawn), the page's `ladder.svelte.ts` read at every frame. The branch cleared the arm in the walk's first frame (27 and 32 ms after the command, two runs, 10 checks passed each); main held it to the end, back in the hall (2 of 10 checks failed). A run after swapping the files under the running server read a second copy of the module (served under a new URL) and is not counted. Not checked: the build; the phone width (D3). `npm run verify` (`VITEST_MAX_FORKS=4`) at main `2823365` with this change, run in stages. This worktree with `src/assets/licensed/` and the Facet core copied in from the main checkout: svelte-check 0 errors and 0 warnings in 1,056 files, unit 4,839 passed and 3 timed out at 5,000 ms (183 files, 1 skipped, 4 skipped tests, 63 todo; one case each in `tests/exposure.test.ts`, `tests/martial.test.ts` and `tests/practice.test.ts`, none loading a changed file; the three files run again alone passed twice, 260 tests and 4 todo, the first run with one vitest call to its main process timed out), speed 6 (floor 6 in its second attempt), John 14, the build. A worktree without `src/assets/licensed/` and without the Facet core, as CI: svelte-check clean in 1,056 files, unit 4,669 passed (181 files, 3 skipped, 109 skipped tests, 63 todo), speed 6, John 14, the build. Under load from other programs (four to ten headless Edge browsers left running by other harness runs, their parents gone, and other test runs; the CPU at 100 % in three samples with no process of this branch running, the speed project's reading 61 to 86 %) the wall-clock budgets missed, without the art: budget 3 of 4, then 4 of 4 (8 hours of ticks 2,546 and 3,002 ms, limit 2,420; a poison held 6,904 and 8,713 ms, limit 8,250; a floor 1 table 9,425 and 26,964 ms, limit 7,700; a floor 6 table 16,501 and 26,784 ms, limit 14,850), budget-world 3 of 3 (Woods Edge 32,006 ms, the Tunnels 25,439, floor 11's roadstead 19,659, limit 14,300); not run with the art, not rerun at a quiet load. The budget, budget-world and speed projects load none of the changed files (203, 189 and 261 files traced, no `.svelte` file, no Facet file; `ladder.svelte.ts` is imported by four components and the test alone), so main runs the same code there, and no view cost run. |

## 7. Still boxes

The rules that keep a box still when the game's state changes, from the
hand-over notes of U9b to U9i, as the code holds them after U9i. Paths
under `src/systems/` are given from there. A box that grows still moves
what follows it; what a port let move is named in its section 2 entry.
`tests/reservedBoxes.test.ts` holds most rules (one `describe` a rule,
named with its port). `npm run boxes` samples a change in a browser
(`docs/BOXES.md`).

### 7.1 Hidden sizers

- A figure beside other things is a `Figure`
  (`src/ui/components/Figure.svelte`) with constant `widest` texts, laid
  out in the figure's grid cell and not drawn: the slot is as wide as the
  widest. `align="start"` for a count read after a name (the buff line);
  the default is `end`. The `data-testid` goes on the Figure (`testid`),
  so a test reads the figure, not the sizers.
- A slot whose text comes from content gets every text it can show as a
  sizer, from content. The widest in pixels is not the longest in
  characters: "⚔️ Fight Through the Tunnels" is wider than "⚔️ Lie in Wait
  for the Convoy" in every theme. `combat/CombatPanel.svelte`
  `HUNT_WIDEST` and `RUNNING`; `stations/StationsRow.svelte` `STAY_WIDEST`
  ("Stay here", "Stop at" each place, "Unknown place").
- A count that changes with the tick gets a constant sizer that covers
  every count it can show, and a test holds the format's widest shape to
  it: `combat/ActiveSkills.svelte` `CLOCK_WIDEST` ("⟳ 8m 88s"; a test
  holds every cooldown in content under 10 min) and `BUFF_WIDEST`
  ("(88888888m 88s)", every count to 99,999,999 minutes);
  `src/ui/RateChip.svelte` `RATE_WIDEST`; `stations/StationsRow.svelte`
  `TIME_WIDEST` (a new mark after the time joins `TIME_MARKS`; a test
  holds every route in content under ten minutes). A card's own full
  cooldown is no upper bound: a mastery rung lowers it mid-countdown, and
  a psionic bias can lengthen a cast's cooldown over the bare reading.
- `fmt()` (`items/format.ts`) writes six characters at a rounding edge
  ("10.00K" for 9,996 to 9,999, "100.0K" for 99,950 to 99,999): a
  `min-width: 5ch` slot does not hold it.
- Sizer constants live in the component's `<script module>`, exported for
  the tests (`combat/ActiveSkills.svelte` `TECHNIQUE_WHEN`, `CLOCK_WHEN`,
  `ACTION_WHEN`, `NOT_READY`). In a `.ts` file under `src/systems/` they
  would be in the system's runtime import graph.

### 7.2 Kept room

- A Location panel section the old drew only while standing keeps its
  room while walking: laid out, `visibility: hidden` and `inert` (class
  `away`). Where the player last stood comes from
  `atlas/standing.svelte.ts`: `noteStanding(viewOf)` while standing,
  `lastStanding()` while walking. The record runs from the page's start
  (started by the Location panel's `<script module>` with the page's
  `viewOf`); on a page loaded during a walk it holds the leg's start
  (`standingAt`). Users: `world/LocationPanel.svelte` `keptBenches` and
  `keptLadder`, `atlas/AscentPanel.svelte` `input`. A system's `.ts` file
  may not import the UI (`tests/structure.test.ts`). The other way: the
  section goes at the panel's end, with nothing drawn after it.
- What comes and goes with the place stands after the section's fixed
  card, in boxes of its own, with nothing drawn after them: the Sea's sign
  row and convoy card (`sea/SeaReadout.svelte`), the Festival's
  preparation or field card (`festival/FestivalReadout.svelte`).
- Buttons that differ per place go in a box of one row that scrolls
  inside, its gutter kept, its status one line
  (`facet/CloneActivities.svelte`). The Activities box
  (`world/LocationPanel.svelte`) is two button rows of `--act-h`; the row
  fills it, and `.over` (a ResizeObserver: the box's scrollHeight over its
  clientHeight) turns on `overflow-y: auto` only when the row is taller,
  so floor 0's pointer ring is not clipped where the row fits. A control
  in the row has the box's 4 px padding (`--ring-reach`) for its ring.
- A box that scrolls keeps `scrollbar-gutter: stable`. The sampler runs
  with hidden scrollbars and cannot see a gutter that comes.
- The Stations row (`stations/StationsRow.svelte`) is two lines of fixed
  height (`.head`, `.body`); a station's slot is half the line; "Back" is
  a `.tag` in the newest station's button.
- The map card's title stands in a slot of 22rem (`atlas/MapCard.svelte`).

### 7.3 Slots

- A list whose items come and go draws through `src/ui/slots.ts`:
  `IdSlots` (items with an id) or `TimedSlots` (the fight's buffs: no id,
  pushed at the end, dropped in place, all one tick lower each tick). An
  item keeps its slot while it lasts; an ended item's slot stays empty
  until a new item takes it; the slots reset when the list empties. Draw
  a slot's `key`, and an empty `li` or `span` of the same size for
  `item: null`. Each slot has one size (rows of one height, chips of one
  width), or a slot that fills or empties moves the ones after it. Users:
  `combat/BattleStage.svelte`, `combat/ActiveSkills.svelte`,
  `stations/StationsRow.svelte`, `statuses/StatusList.svelte`,
  `src/ui/Vitals.svelte`; `tests/slots.test.ts`.
- The battle stage (`combat/BattleStage.svelte`): a foe's actor is scaled
  by its slot only (`--s`), the picture (`.pic`: aura, sprite, ring,
  shadow) by the size class (`--size`); `.enemy .body` keeps 1.3 x 104 px,
  the largest size class in content (a test holds it). The aura and the
  ring are always in the picture's markup (`.on` draws them), so a
  monster with an aura shifts no child index.

### 7.4 Kept copies, laid out and not drawn

- A section whose lines change with the state lays out every variant in
  one grid cell (`grid-area: 1 / 1`) and draws the current one
  (`.off { visibility: hidden; }`, `inert` on a variant with controls):
  `festival/FestivalReadout.svelte` `.phases`, `sea/SeaReadout.svelte`
  `.descs`. The cell is as tall as the tallest variant at every width.
- An Ascent card lays out every term list it can show later in the run in
  its `.terms` cell: `termSets` in `atlas/AscentPanel.svelte`, built by
  `floorSets` and `hubSets` from `rungTerms` and `hubTerms` with changed
  inputs. A new source of a card's terms (a new refusal, a new status, a
  new festival line) adds its list there, or the card grows when it
  comes. `tests/reservedBoxes.test.ts` walks the festival's refusals over
  every phase and place of floors 15 and 16.
- The line past the top rung keeps its room from the panel's first draw
  (`endRoom`, class `off`, `aria-hidden`). The forfeit note stands at the
  Ascent panel's end; when the attempt ends, its room stays in the tower
  it was drawn in while the panel is open (`noteTower`).
- A text test that looks for a line, a band's name or a bench's label
  skips the kept copies (`aria-hidden`, class `off`, no test ids), as
  `tests/desertPanels.test.ts` does.

### 7.5 The Location panel's hold

- A section that comes or goes with the place stands under the Ascent
  panel, at the panel's end (the Sea, Festival and Sky readouts). The
  Workbenches stand above the Ascent panel (U9i).
- Before a change of place reaches the page, the panel takes its height
  as its least height (`min-height`, in `$effect.pre` on `holdKey`), and
  `giveBack` returns the room once that cannot pull the frame's scroll
  back: at once when the frame does not reach the panel's end, else when
  the player scrolls up from it (`world/LocationPanel.svelte` `panelEl`,
  `holdKey`, `giveBack`). `holdKey` is the Activities' place with walking
  or standing, the festival attempt's phase and the harbor side (the last
  two: a section goes with no change of place, U9g). A new change that
  removes a section with no change of place joins `holdKey`.
- The hold can keep a large empty room at the panel's end in a scrolled
  frame until the player scrolls up (1,285 px at the royale's end in the
  sampler's scroll since U9i). Read `panelHeld` in the `sections` probe
  and `held` in the `parts` probe (`docs/BOXES.md`) before taking a panel
  size change for a fault.
- A debug jump or a seeded state is a change of place for the hold and
  for the Ascent panel (`placeKey` resets `picked`, 7.6).

### 7.6 The Ascent panel's holds and the band slot

- While the panel is open, each card and each band of the slot takes its
  height as its least height before a change of the ladder reaches the
  page (`holdAt` in `$effect.pre` on `kept`), a change of floor included;
  the panel's own box only while a section after it is laid out
  (`laidOutAfter`). The panel opened again starts from the ladder's own
  heights (`atlas/AscentPanel.svelte`).
- The band slot (`data-testid="ascent-slot"`): `rooms` lays out every
  band of the tower in one grid cell, each with every card it can list
  this run (each floor of the band with a rung, and the band's hub),
  listed or not; one band is drawn, the others `off` and `aria-hidden`.
  The slot is as tall as the tallest band. A new band, a new tower or a
  new card source must be in its band's `rooms` entry, or the slot grows
  when it comes. A jump or a seeded state that clears floors changes which
  bands are listed in full (a blank line gets the next band's name, a
  named line becomes a button); the slot keeps its height.
- A band picked on a line stays in the slot until the next change of
  place or of walking (`placeKey`) or a press on the player's own band's
  line (`picked`).

### 7.7 The bench room

- At a ladder place the Workbenches' room is the tallest bench list of
  the ladder places with benches, laid out in one grid cell
  (`.bench-room`) and not drawn where none stand (`off`), so the Ascent
  panel under it stands at one height at every ladder place
  (`world/LocationPanel.svelte` `LADDER_BENCH_SPOTS`, `ladderRooms`).
  `LADDER_BENCH_SPOTS` reads the content (places with benches that
  `towerAt` places on a tower): a new ladder place with benches joins the
  room, and a list taller than one row raises the room at every ladder
  place. A city place keeps no room.

### 7.8 For U10 (phone width)

- The Ascent slot holds the tallest band at every width, and each card's
  terms cell the longest list: check the slot, the card heights and the
  lines at phone width (more terms wrap; a line's name, sub line and count
  on one line; names and sub lines cut at one line).
- The bench room: more rows of its 14rem columns at a narrow width.
- The battle stage at 250 px: check the back rank's bars against the top
  line (since U9d the actor is 31.2 px times its slot's scale taller).
