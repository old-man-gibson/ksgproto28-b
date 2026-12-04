# Spine

Step 2 of `docs/REBUILD.md`. The spine is the smallest set of systems and
content that lets a new character play from the start to the first prestige.

Surveyed on old `main` (the old repository; on the owner's machine
`D:\ksgproto28`) at `7c1267b`, 2026-11-17.

## 1. Extent

- First prestige opens on the kill of `goblin_warchief` at `f6_great_hall`
  (old `src/core/data/prestige.data.ts:25`).
- A first run passes floor 0, the town Threshold, and floors 1 to 6.
- Correction: `docs/REBUILD.md` first said floors 1 to 3. Floor 6 is correct.

Content in the stretch (approximate counts):

| Registry | Count | Old file |
|---|---|---|
| Areas | 7, plus Threshold | `data/locations.data.ts` |
| Spots | 53, plus 9 job spots | `data/locations.data.ts` |
| Monsters | 24 of 131 | `data/monsters.data.ts` |
| Gear | 10 drops, 5 rack items, 1 starting item | `data/items.data.ts` |
| Materials | 9 | `data/materials.data.ts` |
| Statuses inflicted by monsters | 4 (punctured, bleeding, concussed, wet) | `data/statuses.data.ts` |
| Monster techniques | 6 | martial data |
| Monster spell sentences | 2 (`goblin_firetongue`) | monster data |
| Monster divine workings | 3 (`goblin_witch_doctor`: `mud_poultice` with 2 uses, `vermin_swarm`, `cinder_curse`) | monster data, `MIRACLES` |
| Quests | 3 | `data/quests.data.ts` |

The monster count was first written as 146. The old `MONSTERS` table has 131
records. `data/monsters.data.ts` holds 146 lines with an `id:` field: the 131
monsters, 7 tiers, 4 modifier tiers and 4 rarities. Counted in port 5; no
record was dropped.

## 2. Parity target

John is the old headless climb driver (`tests/john.ts`, `tests/john.test.ts`,
`npm run pacing`). He plays floors 0 to 6 with the tutorial skipped, a rusty
sword, no spell. He hunts, searches, and works a Threshold job when a gate
wants gold.

The spine is finished when a port of John, built on `runHeadless`, reaches
the first prestige here, and his game time per floor is within a tolerance of
the old build. The tolerance is set in port 7.

## 3. Kernel gaps the spine hits

- **Stats per entity.** The kernel has one stat table. Monsters need stats by
  the same formula as the player (the monster-side parity law). Port 1 extends
  the kernel and records the change in `docs/KERNEL.md`.
- **Cycles.** The old import graph has a 16-file cycle around attributes,
  derived, skills, levels and equipment, and a 6-file cycle around combat,
  locations, actions and towers. Here a system reads another with `ctx.read`
  and changes another only through events and commands.
- **Counters and conditions.** Floor gates, clears, quests and prestige all
  read counters such as `slain:f6_great_hall:goblin_warchief`,
  `kills:tag:goblin` and `gold:earned` through one condition language. That
  is a leaf system and comes first.

## 4. Port order

One session per port, one at a time. Each port follows section 5 of
`docs/REBUILD.md`.

| Port | Systems | Old files (under `src/core/systems/`) |
|---|---|---|
| 1 | Counters and conditions, log, clock, character: attributes, skills, levels, resources, derived stats; entity stats in the kernel | counter half of `achievements`, `conditions`, `log`, `clock`, `progression`, `attributes`, `skills`, `levels`, `resources`, `stamina`, `health`, `derived` |
| 2 | Statuses | `statuses`, `conditionHarm` |
| 3 | Items: inventory, equipment, wield, materials, gold, drop tables | `inventory`, `equipment`, `wield`, `stash`, drop code in `combat.ts:1586-1700` |
| 4 | Combat core: spawn, rotation, player attack, enemy attack, dodge, parry, typed damage, kill and defeat events, the fight ledger | `combat.ts`, `monsterStats`, `huntrest`, `ledger` |
| 5 | Monster techniques (6), monster spell casts (2 sentences), monster divine workings (3); the part of the martial, arcane and divine engines that executes an action in a fight, for both sides | `combat.ts:2095-2845` and `3106-3520`, the execution half of `martial`, `arcane`, `spellcraft`, `divine`, `deities`, `triggers` |
| 6 | World: areas, spots, activities, travel and map, ladder gates, Threshold jobs, weather and exposure, knockout return | `locations`, `actions`, `mapped`, `towers`, `ladder`, `weather`, `exposure`, `knockoutReturn`, `safety` |
| 7 | Quests, shops, floor 0, prestige; John port and parity run; offline budget | `quests`, `shops`, `tutorial`, `prestige`, `legacy` |

Not in the spine, because a first run cannot reach them: psionics and
floating weapons, counterspells, Facet abilities, music, runecarving,
mutagens, wards, festival, sea. Rune items drop but pay nothing; they port as
inert items.

## 5. Defaults taken

Each can be reversed by the user. None changes a rule; each moves a piece to
the port of the system it needs.

1. **Threshold system NPCs.** The smith, chef, alchemist, priest, wizard and
   the other system NPCs arrive with their systems in step 3. The spine has
   the warden, the job spots and the shops that sell materials.
2. **Quests.** The spine ports `the_first_ascent`. `faces_of_threshold` and
   `a_taste_of_everything` need the system NPCs and arrive in step 3.
3. **Floor 0.** The spine ports the cell, the weapon rack and the slime
   fight. The stance step arrives with martial; the spell step with arcane.
4. **Hall tutor (floor 2).** Teaches player techniques. Arrives with martial.
5. **Content records.** A registry is ported whole when no field points at an
   unported registry. Otherwise only the records the stretch uses are ported,
   and the rest is listed in section 6.

## 6. Port log

Each port adds rows here: old file, new system folder, tests ported, content
left behind.

| Port | Old file | New system | Tests ported | Left behind |
|---|---|---|---|---|
| 1 | `systems/achievements.ts` (counters only: `bumpStat`, `raiseStat`, `setStat`) | `counters` | `tests/counters.test.ts` (new: the old build had no counter test) | Achievement tiers; the bumps on kill, arrival and defeat |
| 1 | `systems/conditions.ts` | `counters` (`conditions.ts`) | Condition cases of old `attributes.test.ts` and `superattrs.test.ts`, in `counters.test.ts` | Nothing: all seven kinds. `quest` and `boon` read facts the later ports state (`equippedTag`: filled by port 3) |
| 1 | `systems/ledger.ts` | Not ported. It is the fight ledger, not the counters | Transcript cases of old `ledger.test.ts`, in `log.test.ts` | The whole file, to port 4 |
| 1 | `systems/log.ts`, `text/log.ts` | `log` | `log.test.ts`: rendering, grouping, feed, floating runs, hunt lines, templates | Log is stored during catch-up; cases that need statuses, activities or combat; `logtext.test.ts` call-site scan; the other templates of `text/log.text.ts` |
| 1 | `systems/clock.ts`, calendar part of `data/climate.data.ts` | `clock` | `clock.test.ts`, whole | Weather and climate tables; the starting spot assertion |
| 1 | `systems/progression.ts`, `data/progression.data.ts` | `progression` | Curve cases of old `skills.test.ts`, in `skills.test.ts` | Nothing |
| 1 | `systems/derived.ts` | `stats` (pipeline, breakdowns); cache and fingerprint replaced by the kernel | `derivedcache.test.ts`, `attributes.test.ts` (old `attackspeed.test.ts`, stat cases of old `breakdown.test.ts`) | Every modifier source of an unported system (list in `src/systems/stats/README.md`; equipment filled by port 3); cache cases on forged items and the festival bonus; damage breakdowns |
| 1 | `systems/attributes.ts`, `data/attributes.data.ts` | `attributes` (training), `stats` (effective attributes, modifier foundations) | `attributes.test.ts` | Practice shaping; the XP router (`equip`, `unequip`, `canEquip`: port 3, from old `equipment.ts`) |
| 1 | `systems/skills.ts`, `data/skills.data.ts` | `skills` | `skills.test.ts` | Kills spraying XP; the bestiary payout; speechcraft through quests; switching style by command; practice shaping |
| 1 | `systems/levels.ts`, `data/levels.data.ts` | `levels` | `levels.test.ts`, with `encounterLevel` from old `desert.test.ts` and `rewardLevel` from old `dynamicLevels.test.ts` | `dynamicLevelBonus`, `checkFloorClears`, `syncBandPositions`; what pays level XP; Head Start; the old save migration |
| 1 | `systems/resources.ts`, `systems/stamina.ts`, `systems/health.ts`, `data/resources.data.ts`, `checkResourceLocks` of `game.ts` | `resources` | `resources.test.ts` (old `regen.test.ts`, `stamina.test.ts`) | Pace per activity and `combatRegenMult`; the condition and ledger observers of heal and damage; exertion in a fight; upkeep per swing |
| 2 | `systems/statuses.ts` | `statuses` (`engine.ts`, `index.ts`) | `statuses.test.ts`: 111 of the old 127 cases, under the old names | 16 cases as `it.todo`: the knockout and `recovering` (6, port 6); the enemy action bar, `combatEnd` from a real fight, `enemyTookDamage`, `MonsterDef.wears`, a real fight, the fight ledger (7, port 4); species and tag resistances (2, port 4); the fast (1, mutagens) |
| 2 | `tickPlayerStatuses` of `systems/actions.ts` | `statuses` (the tick in `index.ts`) | `statusSystem.test.ts` (new: tick, events, pool hooks, entities, view, save) | The knockout branch; the fight ledger's attribution |
| 2 | `systems/conditionHarm.ts` | `statuses` (`harm.ts`) | `conditionResist.test.ts`: the unresistable cases, the `resistanceProblems` lint, `resistBlock` | 9 cases as `it.todo`: food and the Scorched Mess (cooking, consumables), forced healing and monster slices (port 4). The Iron Stomach and monster penetration blocks are tests of titles and of `monsterStats` and are not listed |
| 2 | `data/statuses.data.ts`, `text/statuses.text.ts` | `statuses` (`content/statuses.json`) | `content.test.ts` validates it | Nothing: all 80 records. `forceStyle`, `displaces.to` and `art` are strings until their registries exist (`damp.slot`: an enum of the slots since port 3) |
| 2 | Cases port 1 left behind | `statuses` | `derivedcache.test.ts`: a condition and its decay, a cooked status, "a decaying condition and the cache" (6 cases) | The gale on the open ridge (weather) |
| 3 | `gold` field of `GameState`, the `gold:earned` bumps | `gold` | In `loot.test.ts` (a gold row) | Every earning and spending site but drops: ports 6 and 7 |
| 3 | `data/materials.data.ts`, `data/quality.data.ts`, graded stock of `systems/disciplines.ts`, discard half of the stackables in `systems/equipment.ts` | `materials` | `materials.test.ts`: the stackable cases of old `inventory-actions.test.ts`, plus new cases for the stock and the grade roll | 8 cases as `it.todo`: every sale (3, port 7), the carved rune cases (5, runecarving). Bench slots, consumable use, gathering. `consumable.teaches`, `unlocksWord`, `teachesTechnique` are strings until their registries exist |
| 3 | `engine/mercy.ts`, `mercy` field of `GameState` | `mercy` (`engine.ts`, `index.ts`) | `mercy.test.ts`: old `mercy.test.ts` whole, plus cases for the requests | 1 case as `it.todo`: the migration from save version 45. `proc:crit` rolls: port 4 |
| 3 | `systems/equipment.ts` (equip, unequip, `canEquip`, `wearIfFree`, `itemValue`, `itemName`, `nextUid`), `systems/wield.ts`, `systems/inventory.ts`, item half of `systems/stash.ts`, `createItem`, `grantRune`, `findItem`, `resolveRune` and the slot roll of `systems/runes.ts`, the equipment loop and `equippedTags` of `systems/attributes.ts`, size penalties of `systems/derived.ts`, `compareToWorn` of `ui/lib/gearCompare.ts` | `items` (`defs.ts`, `wield.ts`, `runeslots.ts`, `inventory.ts`, `compare.ts`, `format.ts`, `index.ts`) | `inventory.test.ts` (old `inventory.test.ts` whole, categories and rarity of `inventory-actions.test.ts`, the stack key cases of `gearcompare.test.ts`); `wield.test.ts` (old `wield.test.ts`, "the slot model" and "weapon and armour size" of `incoming.test.ts`, "grips the mind holds" of `mutagens.test.ts`); `items.test.ts` (equipment cases of old `attributes.test.ts`, `compareToWorn` of `gearcompare.test.ts`, stash items of `festival.test.ts`, item cases of `content.test.ts` and `icons.test.ts`) | 11 cases as `it.todo`: a fight (3, port 4), combat styles (2), a gene tier (1, mutagens), spare marks (2, port 7), forged items (1, smithing), stash tokens (2, festival). Selling, spare marks, loadouts, festival tokens, forged class stubs, carved runes, socketing. Plug points: `src/systems/items/README.md` |
| 3 | `data/items.data.ts`, catalogue of `data/runes.data.ts` | `items` (`content/items.json`, `affixes.json`, `runes.json`) | `content.test.ts` validates them; content cases in `items.test.ts` | The 46 `forged:<class>` stubs (generated from item classes); rune patterns, adornments, named runes. `techniqueMods` targets of a rune are strings until the martial registries exist |
| 3 | `DropEntry`, `DropTable`, `dropKey`, `dropRowsFor`, `rollDropTable` of `systems/combat.ts` (1586 to 1700); drop-table checks of `tests/content.test.ts` | `loot` | `loot.test.ts`: the method-drop cases of old `desert.test.ts` with its two tables written in the test, plus new cases calling the request | 1 case as `it.todo` (a kill by a condition sets `lastHit`, port 4). The call on a kill; the tables inside monster and location data; `RARITIES` and `MODIFIER_TIERS` |
| 3 | Cases ports 1 and 2 left behind | `items` | `skills.test.ts`, `counters.test.ts`, `derivedcache.test.ts`, `attributes.test.ts`: a worn weapon is a real item where the old test equipped one; the cache sweep grants, equips, unequips and changes the body; "weapon-family bonuses only apply while that weapon is held" of old `content.test.ts` | The forged-piece cache case (smithing) |
| 4 | `data/monsters.data.ts`, tag registry of `data/bestiary.data.ts`, `monsterTags`, `monsterTagSet`, `monsterSizeRank` of `systems/bestiary.ts`, species half of `systems/monsterStats.ts` (`kitOf`, `innateArmor`, `innateResistances`, `TAG_ARMOR`, `TAG_RESISTANCES`, attribute rolls, `penetrationOf`, `penetrationProblems`) | `monsters` (no state) | `tests/monsters.test.ts`: the monster, derived-tag, inflicts and penetration cases of old `content.test.ts`; the innate-resistance and stat-block cases of old `combat.test.ts` in `tests/combat.test.ts` | 3 cases as `it.todo`: portrait files and the generated art list (2, the art step), the floor half of the penetration rule (1, port 6). The bestiary. All 131 records are ported; the task text said 146 |
| 4 | Formula half of `systems/monsterStats.ts` (`statsFromAttrs`, `monsterStatsUnclamped`, `applyDerivedMods`, `applyResOverrides`, `clampMonsterStats`) | `stats` (`monster.ts`): the monster case of the shared pipeline, selected by `monsterFact` | In `tests/combat.test.ts` ("a monster reads the same stat block the player does", "a monster entity goes through the shared stat path"); `conditionResist` cases in `tests/combatStatuses.test.ts` | Nothing |
| 4 | `systems/combat.ts`: size steps, graze, respawn, generation and groups, fight start, forced and staged fights, typed damage, `onKill`, `onDefeat`, `activeRotation`, `pickActive`, `pickMonsterAction`, bar damage, retaliation, `enemyTookDamage`, enemy regeneration, status ticks, minds, `runCombatTick`, the player's normal attack, enemy attacks, close and abandon, kept wounds. Mapping by line range: `src/systems/combat/README.md` "Old to new" | `combat` (`engine.ts`, `spawn.ts`, `damage.ts`, `actions.ts`, `index.ts`) | `combat.test.ts`, `combatStart.test.ts`, `forced.test.ts`, `dynamicLevels.test.ts`, `keeper.test.ts`, `hunters.test.ts`, `breakdown.test.ts` (damage cases), `encounters.test.ts`, under the old names; new `combatSystem.test.ts` (determinism, a save in the middle of a fight, rotation kinds, events, requests, view) and `combatBudget.test.ts` | 14 cases as `it.todo`: the knockout, travel, roads, the pathfinder, activities (10, port 6), combat styles (1), achievement tiers (2), the bestiary level range (1). Not ported, each an extension point: floating weapons, counter techniques, crafted spells and monster workings, counterspells, Facet strikes, gene abilities, statues, coatings, skill actives, the approach, practice shaping |
| 4 | `systems/ledger.ts` | `combat` (`ledger.ts`) | `ledger.test.ts`, under the old names | 1 case as `it.todo` (the migration from old save version 35). The notebook has commands and no panel part |
| 4 | `systems/huntrest.ts` | `combat` (`holdNextFight`, `setResting` in `engine.ts`; the command `combat/set-hunt-rest`) | `huntrest.test.ts`, whole | `returnRecoverTarget` (port 6: the pending return) |
| 4 | `combatRegenMult` of `systems/actions.ts`; the fight half of `tickPlayerStatuses` (a condition finishes the player in a fight) | `resources` (`pace.inCombat`, slice version 2), `combat` (`fallToCondition`) | In `combatSystem.test.ts` | Pace per activity (port 6) |
| 4 | Kill and defeat listeners of `systems/achievements.ts`; the kill listener of `systems/levels.ts`; `dynamicLevelBonus` of `systems/levels.ts` | `combat` (`onKill`, `onDefeat`, `spawn.ts`) | `hunters.test.ts`, `dynamicLevels.test.ts` | `checkFloorClears` (port 6) |
| 4 | Cases ports 1 to 3 left tagged port 4 | `combat` | `tests/combatStatuses.test.ts`: 17 cases under their old names, from `statuses.test.ts` (10), `conditionResist.test.ts` (4), `loot.test.ts` (1), `wield.test.ts` (2) | 3 retagged: forced healing of a monster (2, port 5 or arcane: `healEnemy`), a school taking a stance slot (1, styles) |
| 5 | `data/martial.data.ts` (`TECHNIQUES`, `POSITIONS`, `FORK_ARCHETYPES`); execution half of `systems/martial.ts` (`declaredEntries`, `declaredPositions`, `techniqueEntries`, `openEntry`, `resolvedMove`, `techniqueExit`, `techniqueArmed`, `weaponStateGate`, `positionIncomingMult`, `positionDodgeMult`, `watchStatKey`); technique branches of `pickActive`, `pickMonsterAction` and the buff slot; `pickCounter`, `fireCounter` | `martial` | `tests/martial.test.ts`: 31 of the old 96 cases, under the old names; `tests/goblins.test.ts`: 6 of 9; `tests/monsterActions.test.ts`, `tests/playerActions.test.ts` (new) | 68 cases as `it.todo` tagged step 3: learning, eligibility and teachers (14), mastery (7), drilling (2), slots and the bench (7), forks (4), weapon states (7), rune surgery (4), readied spells (6), the planner, the position graph and `techniqueStatus` (10), `recordExecution` halves (3), watch-learning (4); 4 old save migrations |
| 5 | `systems/triggers.ts` (`evaluateTrigger`, the subjects) | `combat` (`triggers.ts`) | In `tests/martial.test.ts`, `tests/antimagic.test.ts`, `tests/playerActions.test.ts` | The picker of the rotation screen (`options`, `visible`, `describeCondition`); `style.active` and `style.selected` read one style id until the styles port |
| 5 | `ARCANE_WORDS` of `data/spellcraft.data.ts`; `parseSentence`, `composeArcane`, `splitWordId`, `displayWord`, the tuning constants of `systems/arcane.ts` | `arcane` (`grammar.ts`, written by `scripts/port-arcane.py`) | `tests/spellcraft.test.ts` ("arcane syntax", "cut, crush and pierce as verbs"), `tests/antimagic.test.ts` (undo, with, the signature) | `checkSentence`, word unlocks and levels, mastery, word skills and word XP, inscription: `it.todo` tagged step 3 arcane (7) |
| 5 | `specForSource`, `spellKey`, `workingSignature`, `leadingElement`, `undoWorking` of `systems/spellcraft.ts`; `castMonsterWorking`, `resolveMonsterWorking`, `castCraftedSelf`, `castCraftedAttack`, miracle synergy, the counterspell functions, the cast branches of `pickActive` and `pickMonsterAction` of `systems/combat.ts`; `counterEfficiency` of `systems/arcane.ts` | `spellcraft` | `tests/spellcraft.test.ts`: 72 of the old 124 cases; `tests/antimagic.test.ts`: 35 of 35 | The book's writing side, the prepared cap, `resolveSpellFor`, `castUtility`: `it.todo` tagged step 3 spellcraft (5); the psionic school (35); 2 old save migrations; the refuting body (`registerRefuter`, mutagens) |
| 5 | `MIRACLES` of `data/spellcraft.data.ts`, `data/deities.data.ts`, `miracleSpec` of `systems/divine.ts`, `deityRelation` of `systems/deities.ts` | `divine` | In `tests/spellcraft.test.ts` ("the pantheon", "miracle mechanics", content), `tests/goblins.test.ts` | Favour, receiving a miracle, the pantheon shelf, the veto at preparation: `it.todo` tagged step 3 divine (6) |
| 5 | `healEnemy` of `systems/combat.ts`; the landing of `castCraftedAttack`; `c.buffs`; `setPosition`; `state.skillTriggers` | `combat` (slice version 2: `fight.buffs`, `triggers`, `Enemy.lastAction`; requests `heal-enemy`, `land-slices`, `hurt-enemy`, `add-buff`, `move-player`, `stamp-cooldown`, `mark-event`, `take-prevented`, `attack-retaliation`; `registerInterception`, `registerBlowRider`) | `tests/overgrowth.test.ts`: the 2 cases port 4 retagged; the overgrowth cases of `tests/spellcraft.test.ts` | Nothing |
| 5 | `tests/band2.test.ts` | Not ported: floors, spots and the John climb | `tests/band2.test.ts`: 5 `it.todo` (3 port 6, 2 port 7) | The whole file |
| 6 | `data/locations.data.ts`, location half of `registry.ts`, `systems/locations.ts`, `systems/actions.ts` (activities, finds, `settleArrival`; not the condition tick), `systems/mapped.ts`, `systems/safety.ts`, `systems/search.ts`, `systems/activitydrops.ts`, `systems/keyitems.ts`, `climbTo`, `rideLeg`, `ride` of `systems/towers.ts`, `officeArrival` and `rewardTollGolem` of `systems/floodedFloor.ts`, the `travel:trips` listener of `systems/achievements.ts` | `world` | `navigation.test.ts` (12 of 18), `map.test.ts` (2 of 14), `towers.test.ts` (6 of 7), `job.test.ts` (4 of 20), `finds.test.ts` (14 of 14), `safety.test.ts` (6 of 8), `forced.test.ts` (the 5 cases port 4 left), `combatStart.test.ts` (the 4 cases port 4 left), `worldContent.test.ts` (the location lints of old `content.test.ts`, 41 of 47); new `worldSystem.test.ts` (27) and `walk.test.ts` | `it.todo`: bonus time (5), the wayfinding boon (1, port 7), the drawn plan (12, UI step), the job strip and the rate chip (14, UI step), performances and benches (1, step 3), the hold (1, step 4), 2 old save migrations, waypoints, recipes, benches, festival, wards, sea lints (6). Craft activities, the approach of a road, band hubs, the keeper and the dare |
| 6 | `data/towers.data.ts`, `systems/ladder.ts`, the stops and the gate of `systems/towers.ts`, `systems/floorRules.ts`, `checkFloorClears` and `syncBandPositions` of `systems/levels.ts` | `ladder` | `floorrules.test.ts` (39 of 42), ladder cases of `towers.test.ts`, `band2.test.ts` (the 3 cases port 5 left) | 3 `it.todo` (the forge validator). `bandPassed`, `floorsSeen` (port 7); festival verdicts, ward windows, bands 3 to 7 (step 4) |
| 6 | `systems/knockoutReturn.ts`, the knockout half of `onDefeat`, the three knockout branches of `tickPlayerStatuses`, the recovery branch of `tickAction`, `returnRecoverTarget` of `systems/huntrest.ts`, `stayHere` of `game.ts` | `knockout` | `knockoutReturn.test.ts` (107 of 110, with a determinism case added), the knockout cases ports 2 and 4 left in `statuses.test.ts` (5), `combat.test.ts` (1), `forced.test.ts` (1) | 3 `it.todo`: a festival floor (step 4), a bench run or a performance (step 3), a prestige (port 7) |
| 6 | `systems/weather.ts`, `systems/exposure.ts`, the weather tables of `data/climate.data.ts` | `weather` | `weather.test.ts` (10 of 10), `exposure.test.ts` (114, 10 `it.todo`), with "under a gale on the open ridge" of old `derivedcache.test.ts` | Weathersense, the forecast, the bestiary entries the calm opens, `world.sunlight` for Facet, floor 17 and `malgeri_range` (step 4) |
| 6 | `tests/training.test.ts`, `tests/practice.test.ts`, `tests/completability.test.ts` | Not systems of this port | `training.test.ts` (1 of 12: the data of the Cages), `practice.test.ts` (1 of 13: the post on the Sand), `completability.test.ts` (5 of 5) | The keeper and the dare (step 3), practice shaping (step 3) |
| 6 | `tests/sites.json`, `scripts/dump-test-sites.mjs` | Replaced | `tests/combatHelpers.ts` builds the site of every spot from the world registry | `tests/sitesOutside.json` keeps 6 tables of spots that are not here: the shelved countryside (2), the hold (3), floor 17 (1) |
| 7 | `data/npcs.data.ts`, the talk half of `systems/quests.ts` | `npcs` | Talk cases in `tests/quests.test.ts` (new) | 12 of 20 people: the 6 system people of Threshold and floor 2 (step 3), the 6 of floors 11 to 20 (step 4) |
| 7 | `systems/quests.ts`, `data/quests.data.ts`, `questLevelXp` | `quests` | `tests/quests.test.ts`: 11 (5 old cases on test-only copies of the shelved quests, 6 new), 3 `it.todo` | 12 of 13 quests; favour on turn-in, craft objectives, the questmaster achievement (step 3) |
| 7 | `systems/shops.ts` | `shops` | `tests/shops.test.ts`: 10 of 10 | The counters of floors 11 to 20 |
| 7 | Sale half of `systems/equipment.ts` (`sellItems`, `sellPrice`, `materialSellPrice`, `gradedUnitPrice`, `sellStackable`, `sellStackablesBatch`) | `items`, `materials` | `tests/selling.test.ts`: 6 of 6; the 3 sale `it.todo` of `tests/materials.test.ts` stay (their old cases are in `shops` and `selling` now) | Spare marks (UI step); the rune sale (runecarving) |
| 7 | `systems/tutorial.ts`, `data/tutorial.data.ts` | `tutorial` | `tests/tutorial.test.ts`: 10 ported, 11 `it.todo` (stance and spell steps, step 3; 2 old migrations; the 5 cases of `tutorialfocus.test.ts`, UI step) | The stance and spell steps; `tutorialFocus` |
| 7 | `systems/prestige.ts`, `systems/legacy.ts`, `data/prestige.data.ts` | `prestige` | `tests/prestige.test.ts`: 26 ported, 3 `it.todo` (prepared pages, step 3; 2 old migrations) | The stronghold and its automatic prestige, festival legacy, cookbook carry |
| 7 | `createInitialState` as the start of a run | Kernel: `ctx.endRun`, `newRun` (decision 30) | `tests/newRun.test.ts` (new, 4) | Nothing |
| 7 | `tests/john.ts`, `tests/john.test.ts`, `scripts/pacing.ts`, the 2 John cases of `tests/band2.test.ts` | `tests/john.ts` on `runHeadless` and commands; `scripts/pacing.ts` | `tests/john.test.ts`: 9 cases, 1 `it.todo` (a bound missed, measured value in the case); the vitest project `john` | Runs 2 and 3 (floors 7 to 20, step 4); the duel harness of "the archive's club"; the rack climbs' spell |
| 3: martial | The rest of `systems/martial.ts` (ledger, learning and the martial unlock, reach, ladder, drilling, slots and the bench, forks, teachers, weapon states, rune surgery, `positionKnown`, `positionGraph`, `techniqueStatus`); `NpcDef.teaches`; `hall_tutor`, `dojo_master`, `militia_captain` of `data/npcs.data.ts`; `legacyTechniqueSlots` as read by `techniqueSlots` | `martial` (slice version 2, `ladder.ts`, the panel), `npcs` (3 records), `combat` (`combat/enable-action`, the `before` hook, `combat/momentum`), `items` (`items/take-weapon`, `items/give-back`), `skills` (`skills/enter`) | `tests/martial.test.ts`: 85 cases, 54 of the 68 `it.todo` of port 5 ported (2 more cases: the counter check, the stance of the skip); `tests/goblins.test.ts`: the 3 watch-learning cases | 12 `it.todo` left: readied spells (6), a loadout (UI step), the study card (consumables), 4 old save migrations. Readied spells, loadouts, drill manuals, the planner drawing: `src/systems/martial/README.md` "Left behind" |
| 3: martial | `systems/styles.ts`, `data/styles.data.ts`, the style half of `collectModifiers` of `systems/derived.ts`, `setStyle` and `checkStyleSwap` of `game.ts` | `styles` (new) | `tests/styles.test.ts`: the old 11 cases plus 2 new; `tests/skills.test.ts`: the school-bonus case uses the real stance | Nothing of the old file |
| 3: martial | `chooseTutorialStance`, `confirmTutorialStance`, `TUTORIAL_STANCES` | `tutorial` (`tutorial/choose-stance`; the card shows the three stances) | `tests/tutorial.test.ts`: the stance pick, the walk through floor 0 with the stance, the skip keeping a stance, the three stances offered | The spell step (arcane) |
| 3: arcane | The rest of `systems/arcane.ts` (`checkSentence`, `knownWords`, `arcaneLevel`, word mastery, `wordLevels`, `grantWordXp`); `maxSentenceWords`; the starter lexicon of `systems/unlocks.ts`; `checkInscription`, `inscribeArcane`, `grantCastWordXp`; `lectory_wizard` of `data/npcs.data.ts` | `arcane` (`legal.ts`, command `arcane/inscribe`, event `arcane/inscribed`, the panel), `npcs` (1 record) | `tests/spellcraft.test.ts`: "deep words are earned" and "checkSentence gates on the mage" whole, "the grimoire" (2), "word skills" (4); `tests/onboarding.test.ts` (new file): the floor 0 word at the table, the starter lexicon (3) | Word slips (consumables), `faces_of_threshold`, `a_taste_of_everything`, the drag strip of the old bench (UI step): `src/systems/arcane/README.md` "Left behind" |
| 3: arcane | The book half of `systems/spellcraft.ts` (`preparedCap`, `setPrepared`, `deityConflict`, `addSpell`, `forgetSpell`, `renameSpell`, `hasSpell`, `castUtility` and its checks, `resolveSpellFor`); `legacyPreparedPages` as read by `preparedCap` | `spellcraft` (slice version 2: `utilityReady`; `book.ts`, `lines.ts`; request `spellcraft/add`, event `spellcraft/practised`, `registerHeldSpell`, the school's `reading`) | `tests/spellcraft.test.ts`: the prepared cap (3), 2 new (the veto, casting outside a fight); `tests/prestige.test.ts`: the page half of "ceilings and pages"; `tests/antimagic.test.ts`: the two assertions left in port 5 | `learnMiracle` and the veto's old case (divine), the title that defies dogma, psionic |
| 3: arcane | The readied spell of `systems/martial.ts` and `systems/combat.ts` (`readyableSpell`, `spellIsHeld`, `releaseReadiedSpell`, `setPosition` dropping the seat, the Ready Spell form, the Spell Parry delivery) | `martial` (request `martial/hold-spell`), `combat` (`registerPositionWatch`) | `tests/martial.test.ts`: the 6 `it.todo` of "readied spells", 2 new | Nothing. Spell Parry never arms in a fight, as in the old build (`src/systems/martial/README.md`) |
| 3: arcane | `chooseTutorialSpell`, `TUTORIAL_SPELLS`, `TUTORIAL_SPELL_INT` | `tutorial` (`tutorial/choose-spell`; the card shows the three spells) | `tests/tutorial.test.ts`: the walk with the spell step, the two spell cases; `tests/john.test.ts`: the rack climbs take `fire`, the vermin bound of the old case is held again | Nothing |
| 3: divine | All of `systems/divine.ts` and `systems/deities.ts` left by port 5 (favour, `checkMiracle`, `learnMiracle`, `grantFavorAll`, floating favour, `queryDeities`, `pantheonOf`, `deityGroups`, `deitiesInRelation`); the known gods of `systems/unlocks.ts`; the favour of the quest turn-in; `chapel_priest` of `data/npcs.data.ts` | `divine` (slice version 2: `favor`; `favor.ts`, `shelf.ts`; commands `divine/learn`, `divine/assign-favor`; requests `divine/grant-favor-all`, `divine/meet`; the panel), `quests` (the turn-in asks for favour), `npcs` (1 record) | `tests/spellcraft.test.ts`: "browsing the powers" (4), the favour case and the veto's old case; `tests/onboarding.test.ts`: "a fresh life knows two"; `tests/goblins.test.ts`: the known gods half; `tests/quests.test.ts`: 1 new (the turn-in favour); `tests/divine.test.ts` (new, 6, and the votive half of the old `rarefinds.test.ts` case) | The votive token (consumables), `faces_of_threshold`, `a_taste_of_everything`, meeting a god: `src/systems/divine/README.md` "Left behind" |
| 3: divine | `systems/titles.ts`, `data/titles.data.ts`, `text/titles.text.ts`; the title half of `collectBaseMods` (`systems/attributes.ts`), of the player's immunity (`systems/statuses.ts`) and `dogmaDefied` (`systems/spellcraft.ts`) | `titles` (new system: slice version 1, source `titles/held`, event `titles/check`, command `titles/wear`, the panel); `spellcraft` (the veto reads the fact `defiesDogma`) | `tests/titles.test.ts` (4 of 6, and 4 new); `tests/training.test.ts`: "David and Goslimath" (2) | The deeds of four titles (case file, dare, spoiled food, festival); the weapon families case (shelved spot) and the v6 save migration: `src/systems/titles/README.md` |

Port 1 notes:

- Mapping is not one folder per old file. `stamina` and `health` are files of
  `resources`. `derived` and the modifier half of `attributes` are `stats`.
  `conditions` is a file of `counters`. The 16-file import cycle is gone: no
  system folder imports a folder that imports it. `clock`, `counters`,
  `progression` and `stats` import no system. `log` imports `clock`.
  `attributes` imports `counters`, `progression`, `stats`. `levels` and
  `resources` import `log`, `stats`. `skills` imports `counters`, `log`,
  `progression`, `stats`.
- Content: every registry these systems own was converted whole with
  `scripts/convert-content.mjs`: `skills` (94), `skill_categories`,
  `attributes`, `attribute_training`, `progressions`, `xp_bases`, `xp_rates`,
  `resources`, `months`, `weekdays`, `holy_days`, `moons`, `moon_phases`.
  Text templates: only the keys these systems fire.
- A later port plugs into the stat pipeline with a modifier source of its
  own. `src/systems/stats/README.md` lists, per old read of an unported
  system, what that system returns. `src/systems/resources/README.md` lists
  the hook stats that replace the status queries of the pools.
- Kernel changes: `docs/KERNEL.md` section 6 and decisions 21 to 27.
- Open for port 4: old monsters have their own base formulas
  (`monsterStats.ts`: HP is `12 + 7 x CON`). The kernel path is shared now;
  the resolver in `stats` runs the player formulas for every entity until
  port 4 adds the monster formulas.
- Open for port 4: combat needs the result of an exertion, a heal and a hit
  inside one handler. They are events now (decision 27).
- Old content that looks like a tuning experiment and was ported as it is:
  Intelligence training has three hand-written milestones (+1 Skill XP at
  level 5, which doubles skill XP; +2 INT at 7; +10% INT and +10% Max Mana at
  10) where the other five attributes use the standard list.

Port 2 notes:

- One system folder, `statuses`. It imports `log`, `resources`, `stats`.
  No system imports it except the character panel in `attributes`, which
  mounts its status list.
- Kernel change: requests (`docs/KERNEL.md` section 7a, decision 28).
  `tests/requests.test.ts`.
- The status plug points of `src/systems/stats/README.md` and
  `src/systems/resources/README.md` are filled by the source
  `statuses/held`. No slice of port 1 changed shape.
- Events a later port must emit are listed in
  `src/systems/statuses/README.md`: `statuses/hook`, `statuses/inflict`,
  `statuses/situation`, `statuses/forget`.
- Open for port 4: combat ticks each monster's conditions with the
  `statuses/tick` request and applies the result; it sends
  `statuses/situation` and `statuses/forget`; it needs requests on
  `resources` for the result of a heal, a hit and an exertion.
- Open for port 6: the knockout. `statuses/fatal`, `statuses/detonated` and
  `statuses/damage` are emitted and nothing hears them yet. A condition can
  take the player to 0 HP and nothing follows.
- Open for port 7: the offline budget with conditions held. 8 hours with a
  condition that deals damage on every tick took 2,650 ms.
- Old rules that look like bugs and were ported as they are: listed under
  "Old rules ported as they are" in `src/systems/statuses/README.md`.

Port 3 notes:

- Five system folders: `gold`, `materials`, `mercy`, `items`, `loot`. The
  task named inventory, equipment, wield, materials, gold and drop tables;
  `mercy` is a folder of its own because its ledger is shared by drops (this
  port) and combat procs (port 4).
- Imports: `gold` imports `counters`. `mercy` imports no system. `materials`
  imports `log`, `resources`, `stats`, `statuses`. `items` imports
  `attributes`, `counters`, `log`, `skills`, `stats`. `loot` imports
  `counters`, `gold`, `items`, `log`, `materials`, `mercy`, `stats`.
  `statuses` now imports `items` for the list of equipment slots. No folder
  imports a folder that imports it.
- No kernel change. No slice of port 1 or 2 changed shape.
- `equip`, `unequip` and `canEquip` were in old `systems/equipment.ts`, not
  in `attributes.ts` as the port 1 row said.
- The fact the condition kind `equippedTag` reads is stated by the source
  `items/worn`: `wieldTagFact` per tag of every worn piece, `armedFact` when
  the weapon slot is filled.
- Status content: `damp.slot` is an enum of the equipment slots. Slots are a
  fixed list in `items`, not a registry, so it is not an `s.ref`. No status
  field points at an item or a material.
- Panels: `items` holds the equipment panel and `materials` holds the
  inventory panel, which mounts the pack component of `items` (decision 29).
  A folder holds one panel.
- Item icons: the `art` field is the icon name of the old build. The files
  are bought art and are not in this repository; the panels show the emoji
  `icon`. Loading a file from `src/assets/licensed/` when it is present is
  left to the art step.
- Content: `items` (47), `affixes` (5), `runes` (11), `materials` (189),
  `quality_tiers` (7), converted whole with `scripts/convert-content.mjs`.
  Default 5 was not needed for these: a field that points at an unported
  registry is a plain string, as in port 2.
- An item instance carries a copy of its affix (name and modifiers), as in
  the old save, not an id.
- Open for port 4: call `loot/roll` on a kill with the tags, rarity,
  modifier tier, reward level, size and killing blow of the monster; call
  `mercy/proc` for crits; read `weaponDef` for bonus damage and damage type,
  `handSwingShare` and `floatingSlots` for the swing; decide the request for
  a weapon dropped under a condition (`dropWeaponBelow`). Monster and
  location registries use `dropTableSchema` and test `dropTableIssues`.
- Open for port 7: selling (items, materials, runes), spare marks, the
  prestige pass over `carriedStash`.
- Measured on 2026-11-16, same machine: 8 hours with no condition 700 to
  715 ms alone, 1,106 ms inside the full test run (port 2: 700 and 1,150).
  With a bleed held: 3,096 ms alone, 3,944 ms inside the full run (port 2:
  2,650 and 4,070). Both budgets unchanged.
- Old rules that look like bugs and were ported as they are: listed under
  "Old rules ported as they are" in `src/systems/items/README.md` and
  `src/systems/loot/README.md`.

Port 4 notes:

- Two system folders: `monsters` (registry and species rules, no state) and
  `combat`. The monster formulas are a file of `stats`, as the port 1 note
  asked: one resolver, selected by a fact a source states.
- Imports: `monsters` imports `counters`, `items`, `loot`, `stats`,
  `statuses`. `combat` imports `attributes`, `clock`, `counters`, `gold`,
  `items`, `levels`, `log`, `loot`, `mercy`, `monsters`, `resources`,
  `skills`, `stats`, `statuses`. No system imports `combat`. No folder
  imports a folder that imports it.
- No kernel change. Decision 28 (requests) carried the port: a blow is
  resolved in one handler with `resources/hit`, `resources/exert-now`,
  `resources/draw-now`, `statuses/apply`, `statuses/fire`, `statuses/tick`,
  `mercy/proc`, `loot/roll`.
- Slices of earlier ports: `resources` is at version 2 (`pace.inCombat`),
  with a migration step and a fixture. `resources` gained five requests,
  `items` one (`items/drop-worn`). `stats` gained `monster.ts` and the fact
  `monsterFact`.
- The save holds the fight (`tests/fixtures/combat/v1.json` is a slice saved
  in the middle of one). The old build dropped the fight at save.
- Locations do not exist yet. Combat takes an `EncounterSite` as data
  (`src/systems/combat/README.md` "The site"). The ported tests carry the
  encounter tables of the old spots they stood on in `tests/sites.json`,
  written by `scripts/dump-test-sites.mjs`.
- Rotations: the normal attack is the only kind this port executes. A kind
  is registered by its owner (`registerMonsterAction`,
  `registerPlayerAction`); an entry of an unregistered kind is passed over
  with one skip-log line per fight and entry, and the combatant swings
  plainly. Of the 131 monsters, 60 have a rotation. Six of them are on
  floors 0 to 6: `goblin_raid_leader` (floor 4), `hobgoblin` (5, 6),
  `hobgoblin_champion` (5), `goblin_warchief` (6) with techniques
  (`pocket_sand`, `dirty_stab`, `gather`, `hamstring`, `lunge`,
  `heavy_blow`); `goblin_firetongue` (5, 6) with two arcane sentences;
  `goblin_witch_doctor` (6) with three divine workings (`mud_poultice` with
  2 uses, `vermin_swarm`, `cinder_curse`). Section 1 counted the two
  sentences and not the witch doctor's workings.
- Content: `monsters` (131), `monster_tiers` (7), `modifier_tiers` (4),
  `rarities` (4), `monster_tags` (50), `combat_text` (15). Converted with
  `node scripts/convert-content.mjs monsters monster_tiers modifier_tiers
  rarities monster_tags`.
- Panel: `combat` holds the combat panel. Five enemy slots, the status line
  and the log have fixed heights. Checked on the build preview (port 5601)
  at 1280 and 375 pixels wide: a kill, a group of three, a defeat; the
  positions of the status line, the bars, the slots and the log were
  sampled every 50 ms and did not change; no console error.
- Measured on 2026-11-17, same machine. 8 hours with no fight and no
  condition: 929 ms alone, 1,447 ms inside the full test run (port 3: 700
  to 715 and 1,106); budget raised from 2,000 to 3,000 ms. With a bleed
  held: 3,561 ms alone, 5,577 ms inside the full run (port 3: 3,096 and
  3,944); budget 8,000 ms, unchanged. 8 hours of fights at a floor 1 table
  (`tests/combatBudget.test.ts`): 3,931 ms alone, 7,126 ms inside the full
  run, 9,673 kills; budget 12,000 ms. The three budget tests run in
  parallel workers, which is why each is slower inside the full run.
- Open for port 5: register `technique` and `cast` with
  `registerMonsterAction`, and the player kinds; `combat/heal-enemy` for a
  working that forces life into a monster (2 `it.todo` cases in
  `tests/conditionResist.test.ts`); counter techniques and per-hit riders
  (coatings) need a hook inside the blow that combat does not have yet:
  add it to `actions.ts` as a registered kind, not to the tick.
- Open for port 6: the knockout. `combat/defeat` carries `monster`,
  `forced`, `outcome`, `cause`, `site` and `byCondition`; combat has closed
  the fight, set the respawn delay and turned the hunt off. HP 1,
  `recovering`, the retreat, the return, the "knocks you out" line of a
  condition, and `resources/set-pace` per activity are the world port's.
  The site: build `EncounterSite` from a spot, with `levelStep` and
  `dynamicLevel` from its band; send `combat/hunt` from the hunt activity,
  `combat/start-forced` on arrival at a forced spot, `combat/abandon` on
  travel and activity switches after checking `inForcedFight`. `sky` lines
  of an encounter table do not roll until weather exists. The hook stat
  `combat/darkness`. The approach (`pendingApproach`). `checkFloorClears` on
  `combat/kill` and `combat/fight-won`. `penetrationProblems` takes the
  early-floor list. 10 `it.todo` cases wait in `combatStart.test.ts`,
  `forced.test.ts` and `combat.test.ts`.
- Open for port 7: the John port needs the knockout of port 6 and the
  monster techniques of port 5 to match the old climb on floors 4 to 6.
  The toll golem's reward and spell reactions (`floodedFloor.ts`) are not
  ported; its 30-tick address is.
- Old rules that look like bugs and were ported as they are: listed under
  "Old rules ported as they are" in `src/systems/combat/README.md` and
  `src/systems/monsters/README.md`.

Port 5 notes:

- Four system folders: `martial`, `spellcraft`, `arcane`, `divine`. Each
  README has a section "Design", written and committed before the code
  (`81eb1d1`), that states the cut: what of the old engine is ported now,
  what waits for step 3, and why the ported part is not rewritten then.
- The cut, in one line each. Martial: the registries and the execution of a
  technique for both sides, with the ledger read but never written.
  Arcane: the whole grammar engine and the whole word registry; legality,
  mastery, word skills and inscription wait. Spellcraft: the resolution of
  a spell for both sides and the counterspells; the book's writing side
  waits. Divine: the miracle and deity registries and the relation between
  deities; favour and learning wait.
- Imports: `martial` imports `attributes`, `combat`, `counters`, `items`,
  `log`, `resources`, `skills`, `stats`, `statuses`. `spellcraft` imports
  `attributes`, `clock`, `combat`, `log`, `mercy`, `monsters`, `resources`,
  `skills`, `stats`, `statuses`. `arcane` imports `spellcraft`, `stats`,
  `statuses`. `divine` imports `spellcraft`. `combat` imports none of the
  four. No folder imports a folder that imports it.
- No kernel change. Combat's extension points changed; the list is in
  `src/systems/combat/README.md` "Port 5 design" and "Port 5: changed while
  building". The combat slice is at version 2, with a migration step and a
  fixture. `statuses` gained the request `statuses/surplus`.
- A kind may refuse an entry with a reason. The reason is in the skip log
  once per fight, entry and reason (`combat/rotation`). The old build passed
  such an entry over silently.
- `activeRotation` of port 4 was corrected to the old rule: ids the player
  did not order follow by kind (techniques before spells), and an id of the
  saved order that its kind no longer has is left out.
- Content: `techniques` (29), `positions` (7), `fork_archetypes` (8),
  `arcane_words` (40), `miracles` (30), `deities` (11), `deity_tags` (44).
- The six monsters: `tests/monsterActions.test.ts` runs each in a seeded
  fight. Every entry fires except three that the old data does not let
  fire: Dirty Stab of `goblin_raid_leader` (nothing in its rotation exits to
  `extended`), and Lunge and Pocket Sand of `hobgoblin` at its own pace
  (each is asked after an entry for the same position that is always
  ready). A hobgoblin given attack speed fires all five.
- Measured on 2026-11-17, same machine: `docs/KERNEL.md` section 8. The
  three budgets of ports 1 to 4 are unchanged. The new floor 6 run takes
  11,500 to 13,200 ms alone. The four budgets are one file,
  `tests/budgets.test.ts`, run as its own vitest project after the other
  tests.
- Panel: the enemy slot shows the last action of the monster beside its
  action bar for 3 seconds, in a box that is always there. Checked on the
  dev server (port 5600, parchment theme). At 1280 pixels wide: a fight
  led by `goblin_warchief`, one by `goblin_firetongue`, one by
  `goblin_witch_doctor`; the rectangles of the status line, the bars, the
  first and the last slot, the log and the action box were sampled every
  50 ms and each had one value; no console error. At 375 pixels wide: the
  `goblin_warchief` fight, whose group held a witch doctor (Gather, Heavy
  Blow, Mud Poultice shown), same sampling, no horizontal scroll, no
  console error. The fights led by the firetongue and by the witch doctor
  were not seen at 375 pixels: the browser pane was hidden and the frame
  loop did not run.
- Open for port 6: nothing new from this port. `tests/band2.test.ts` holds
  3 `it.todo` for the floors and spots of band 2. A witch doctor casts Mud
  Poultice whenever kin stands, also when the kin is unhurt, and a
  firetongue's cast is not dodged: the knockout of port 6 meets both on
  floors 5 and 6.
- Open for port 7: the John port can now meet the real floor 4 to 6
  monsters. The offline budget: 8 hours at a floor 6 table cost 12 seconds,
  of which about 5 are stat table builds; per-stat dependency tracking or a
  cheaper monster stat block (kernel decision 4) is the place to look.
  `tests/band2.test.ts` holds 2 `it.todo` for the John climb.
- Open for step 3: every `it.todo` tagged `step 3` in `tests/martial.test.ts`,
  `tests/goblins.test.ts`, `tests/spellcraft.test.ts`. Per system, the list
  under "Waits for step 3" in its README. The points step 3 extends without
  an edit elsewhere: `moveOf`, `entriesOf`, `exitOf`, `weaponStateGate` and
  the ledger of `martial`; `resolveSpell` and the book of `spellcraft`;
  `registerSchool('psionic')`; `registerRefuter`; `registerBlowRider`; the
  events `spellcraft/cast` and `spellcraft/strike-landed`. `psionic_slime`
  and every other monster with a psionic rotation swing plainly until the
  psionic school is registered; each entry is in the skip log with the
  reason.
- Old rules that look like bugs and were ported as they are: listed under
  "Old rules ported as they are" in the README of `martial` and of
  `spellcraft`, and in `src/systems/divine/README.md` "Content".

Port 6 notes:

- Four system folders: `world`, `ladder`, `knockout`, `weather`. The design
  is section 7, written and committed before the code (`de8afc8`).
- Imports: `ladder` imports `combat`, `counters`, `levels`, `log`, `skills`.
  `world` imports `attributes`, `combat`, `counters`, `gold`, `items`,
  `ladder`, `log`, `materials`, `mercy`, `resources`, `skills`, `stats`,
  `statuses`. `knockout` imports `clock`, `combat`, `counters`, `ladder`,
  `log`, `resources`, `stats`, `statuses`, `world`. `weather` imports
  `clock`, `combat`, `counters`, `log`, `skills`, `stats`, `statuses`,
  `world`. The Location panel of `world` mounts the views of `knockout` and
  `ladder` (decision 29). No kernel-side file of a folder imports a folder
  that imports it.
- No kernel change. No slice of an earlier port changed shape. `combat`
  gained the requests `combat/set-hunt` and `combat/stop-hunt` and the
  registry `registerSiteSky`.
- Content: `regions` (3), `areas` (16), `spots` (80), `key_items` (3),
  `towers` (1), `bands` (2), `floors` (7), `terrains` (8), `sky_tables` (1),
  `sky_rules` (5), text registries. Written by `scripts/convert-world.mjs`.
- The headless walk (`tests/walk.test.ts`): from `f0_cell` through every
  gate to `f6_great_hall` by `world/*` commands only: 11,440 ticks, 113
  kills, 1 knockout, which the return handles with no command. What stands
  in for port 7 content: the probe gives the character 4,000 health, 160
  damage and 30 armour; the rusty sword is equipped by the test. The gold
  gates are paid by the weighbridge job, as John does.
- The knockout is live for every test of ports 1 to 5. Two cases changed: a
  detonation that takes all health leaves 1 HP; the stand-in system named
  `world` in the corruption case is gone. `keepHunting` no longer rests the
  character itself. The held-condition budget holds a poison in place of a
  bleed: the forced rest of the first knockout tends a bleed and ends it.
- Measured on 2026-11-17, same machine, each alone: `docs/KERNEL.md`
  section 8. Two new budgets, 30,000 ms each, in the vitest project
  `budget-world`.
- Panel "Location" (`world`). Checked on the dev server (port 5600,
  parchment theme). The session had no visible window, so the frame loop did
  not run; the game was advanced by reloading the page (the offline catch-up
  simulates the gap) and the rectangles of the place line, the status line,
  the bar, the return line, the activity row, the card of the picked spot
  and the first spot button were read after each reload. At 1280 pixels:
  the Cellblock and the Field, with no fight and with a fight open (2
  samples), each rectangle had one value; no console error. At 375 pixels:
  the Field after its last fight, 2 samples, one value each, no horizontal
  scroll, no button under 44 pixels, picking a spot moves nothing; no
  console error. Found and fixed: the activity row and the description had
  no fixed height, so an arrival moved everything below them.
- Open for port 7: quests and shops; the floor 0 script and the weapon rack;
  prestige (`registerBandPass`, `floorsSeen`, a prestige ends the knockout
  return, `PRESTIGE_UNLOCK` on the floor 6 clear); the John port on
  `world/*` commands (`tests/walk.test.ts` is the skeleton), 2 `it.todo` in
  `tests/band2.test.ts`; the wayfinding boon; the offline summary lines (the
  ladder end, the first calm); the defeat dialog (`knockout` view,
  `defeatDialogDue`); the offline budget: 8 hours of the hunt activity cost
  19 seconds on floors 4 and 6 (section 8 of `docs/KERNEL.md`).
- Open for the kernel session (decision 4, measured and not fixed here):
  the same floor 6 table costs 14.7 s sent to `combat` directly and 19.0 s
  through the hunt activity. Under an open night sky the place darkness
  changes every game minute with the moons, and each change rebuilds the
  player's stat table (every 10 ticks). The hunt activity emits
  `skills/check-discovery` on every tick, as the old loop called
  `checkDiscovery`.
- Open for step 3: the keeper of the Cages and the dare with its hold of
  play, practice shaping, craft activities and benches, the toll collector's
  reactions to spells, `cardSpent` for activity drops. `statuses` does not
  touch `statuses/held` when a condition with no modifier lands or goes, so
  `weather` keeps an `eyeless` flag in its slice and compares each tick.
- Open for step 4: Weathersense, the forecast, floors 7 to 20 with their
  regions, band hubs, the approach of a road, the festival and ward rules of
  the ladder.
- Open for the UI step: the surveyed plan of the map, the Stations row, the
  job strip and the rate chip (26 `it.todo` in `tests/map.test.ts` and
  `tests/job.test.ts`), the weather chip of the header, the floor rules in
  the forge validator. The combat panel reads "Next fight in 0.0 s" at a
  cleared spot.
- Old data and old rules that look wrong and were ported as they are:
  `clearsToAdvance` is 2 on bands of 3 floors (the field is not read); the
  description of `ascent_lower` names three floors that no longer exist;
  the Cages carry `caged`, `dare` and `healBetweenBouts`, read by nothing
  here; the scope has one waypoint, so the caravan cannot run; a fully
  explored spot rolls 0.8% per tick for a few gold; the calm flag
  `flag:malgeri_calm_seen` is shared by every sky table; the sky rules apply
  only under a sky table, and no region here has one. Per system: "Old
  rules ported as they are" in the four READMEs.
- Changed while building, against section 7: `weather` has a third slice
  field (`eyeless`) and a text registry, and 8 terrains, not 6;
  `world/select-activity` and `world/go-and-do` at the spot are accepted
  while knocked out, as the old functions were; `world/travel` (one hop) is
  a request; `world/stay` was added for `knockout/stay-here`; `safeSpots`
  starts empty, as in the old build; `world` bumps `travel:trips` on every
  arrival; the world budgets are a vitest project of their own.

Port 7 notes:

- Five system folders: `npcs`, `quests`, `shops`, `tutorial`, `prestige`.
  The design is section 8, written and committed before the code
  (`81e363a`).
- Imports: `npcs` imports `counters`, `log`, `skills`, `world`. `quests`
  imports `combat`, `counters`, `gold`, `items`, `levels`, `log`,
  `materials`, `npcs`, `skills`, `stats`, `world`. `shops` imports
  `counters`, `gold`, `items`, `log`, `materials`, `npcs`, `skills`, `stats`,
  `world`. `tutorial` imports `combat`, `counters`, `items`, `log`, `world`.
  `prestige` imports `attributes`, `counters`, `gold`, `ladder`, `levels`,
  `log`, `skills`, `stats`, `world`. `items` and `materials` now import
  `gold`. No older folder imports a new one.
- Kernel change: a new run (`docs/KERNEL.md` decision 30). Shell change:
  overlays (decision 31). No slice of an earlier port changed shape; no
  fixture of an earlier port changed. Earlier folders changed: `items`
  (`items/sell`, `items/equip-now`, `sellPrice`, `newRun`), `materials`
  (`materials/sell`, `materials/sell-batch`, the two price functions),
  `world` (`world/place`), `ladder` (`floorSeenKey`), `weather` (`newRun`),
  `knockout` (the defeat dialog overlay). Each README has the change.
- Panels: "Quests" (people here, offered, active, done), "Shop", "Prestige".
  Overlays: the floor 0 card (banner, `tutorial`), the defeat summary
  (modal, `knockout`), the review after a prestige (modal, `prestige`). Sell
  buttons in the pack and the material list.
- Browser check, dev server (port 5600, parchment theme). The pane was
  hidden, so the frame loop did not run; the game was advanced by loading
  saves with an earlier `savedAt` (catch-up simulates the gap). Two saves
  were made headless: a few seconds before a knockout that no return follows
  (John seed 42, the floor 3 hearing room), and right after John's first
  prestige. Seen: the floor 0 card with the rack and the shield choice, the
  rack equip, the skip to the Foot, the warden's quest accepted, the
  greeting, the Rack of the Wrights' Gate with stranger prices, the defeat
  dialog (1280 and 375 px), the review with a boon bought and left (375 px).
  Layout: the rectangles of the headings, lists, cards and buttons of the
  Quests, Shop, Prestige and Combat panels were read at four moments of the
  hearing room fight (1, 2.5, 4 and 5.5 s into the gap), at 1280 and at 375
  px; each panel had one value at each width. No horizontal scroll, no
  button under 44 px at 375, no console error. Not seen: light and dark
  themes; a buy with gold in the purse (the shop test covers it); the
  tutorial card during the slime fight.
- John: section 9. The per-floor comparison and the tolerance.
- Budgets: section 9.
- Changed while building, against section 8: the floors-seen read is a
  counter (`legacy:floor_seen:<floor>`) that prestige sets each run, not a
  registered read, because the condition reader has no slice access;
  `world/place` takes `newRun` (no arrival, no haven noted) for the start of
  a run; the defeat dialog, the review and the floor 0 card are overlays,
  not panel parts (decision 31); `tests/john.test.ts` runs as the vitest
  project `john` after the budgets, because two parallel climbs made a timed
  unit case of `tests/combatStatuses.test.ts` pass its 5 s limit; the spare
  marks are the UI step's, not this port's.
- Old data and old rules that look wrong and were ported as they are: the
  floor 0 step texts name map pins and tabs of the old layout; the warden's
  text names two quests and eight trades that are not here; boons whose
  readers are not ported are sold (pages, technique slots, the city key,
  Cook's Notes) and do nothing yet; `the_first_ascent` names a favour reward
  that is not paid until divine favour is ported.

## 7. Port 6 design: the world

Written before the code (2026-11-17). "Changed while building" at the end of
the port 6 notes lists what differs.

### 7.1 System folders

Four folders. The old 6-file cycle (combat, locations, actions, towers,
knockoutReturn, safety) is cut by direction: `ladder` reads only, `world`
moves the character, `knockout` drives `world` through requests, `weather`
reads `world`. No folder imports a folder that imports it.

| Folder | Old files | Imports (systems) | Tick order |
|---|---|---|---|
| `ladder` | `ladder.ts`, the stop and gate half of `towers.ts`, `floorRules.ts`, `checkFloorClears` and `syncBandPositions` of `levels.ts`, `towers.data.ts` | `combat`, `counters`, `levels`, `log`, `skills` | none |
| `world` | `locations.ts`, `actions.ts` without the condition tick, `mapped.ts`, `safety.ts`, `search.ts`, `activitydrops.ts`, `keyitems.ts`, the moving half of `towers.ts` (`climbTo`, `rideLeg`, `ride`), `locations.data.ts` | `attributes`, `combat`, `counters`, `gold`, `items`, `ladder`, `log`, `materials`, `mercy`, `resources`, `skills`, `stats`, `statuses` | 5 |
| `knockout` | `knockoutReturn.ts`, the three knockout branches of `tickPlayerStatuses`, the knockout half of `onDefeat`, `returnRecoverTarget` of `huntrest.ts`, the recovery branch of `tickAction` | `clock`, `combat`, `counters`, `ladder`, `log`, `resources`, `stats`, `statuses`, `world` | 4 |
| `weather` | `weather.ts`, `exposure.ts`, the weather tables of `climate.data.ts` | `clock`, `combat`, `counters`, `log`, `skills`, `stats`, `statuses`, `world` | 20 |

Order: `resources` and `statuses` tick at 0, `knockout` at 4, `world` at 5,
`combat` at 10, `weather` at 20. The old loop ran pools, conditions, the
recovery check, the return step, the activity, the fight, then exposure.

### 7.2 Slices

`world` (version 1):

| Field | Old field |
|---|---|
| `spot` | `state.spot`. Starts at `f0_cell`. |
| `discovered` | `state.discovered` |
| `travel` | `state.travel`: `{ from, to, ticksLeft, total }` or null |
| `travelPlan`, `travelIntent` | the same |
| `activity`, `activityProgress` | the same |
| `resumeActivity` | the same; key order is recency |
| `explored`, `finds` | the same |
| `safeSpots` | `{ nearest, unconditional }` |
| `recovering` | `state.recovering` |

`knockout` (version 1): `pendingReturn` (old `PendingReturn`), `proven`
(old `ReturnSpot` or null). The streak counters `ko:n:<spot>`,
`win:n:<spot>` and `win:at:<spot>` stay counters.

`weather` (version 1): `seed` (number or null) and `darkness` (the place
darkness last computed, 0 to 1). The old seed was a mix of the save's
`createdAt`. System code may not read a wall clock, so the seed is one draw
of the kernel generator, taken at the first game minute the character
stands under an open sky. A character that never leaves a roof draws
nothing, so no seeded test of ports 1 to 5 shifts.

`ladder` has no state. Cleared, open, gated and sealed are derived from
counters, as in the old build.

`combat`, `resources`, `statuses`: no slice change.

### 7.3 Content

| Registry | System | Records | Note |
|---|---|---|---|
| `regions` | `world` | 3: `holding_level`, `threshold`, `the_ascent` | `the_hold` and `malgeri_range` are step 4 |
| `areas` | `world` | 16: 9 of Threshold, 7 floors | |
| `spots` | `world` | 80: 27 of Threshold, 53 on floors 0 to 6 | Whole records. `recipes`, `benches`, `caged`, `healBetweenBouts`, `dare` are kept in the data and not read until their systems exist. |
| `key_items` | `world` | 3 | |
| `world_text` | `world` | the keys this port fires | |
| `towers`, `bands`, `floors` | `ladder` | 1, 2, 7 | Bands above the second and floors above 6 are step 4 |
| `terrains`, `sky_tables`, `sky_rules` | `weather` | 6, 1, 5 | Constants of the noise field stay in code |
| `knockout_text` | `knockout` | the `knockout.*` lines | |

Converted by `scripts/convert-world.mjs`. The task text counts 9 Threshold
job spots; the old data has 27 Threshold spots, of which 6 hold a job. All
27 are ported: Threshold is a mapped region and the map shows every spot.

### 7.4 Commands (player)

All of `world`. Each ends a knockout return in flight when it is accepted
(`world/player-command`, heard by `knockout`), as the old `Game` methods did.

| Command | Old function |
|---|---|
| `world/travel-to { to }` | `travelPlanTo` |
| `world/go-and-do { spot, activity }` | `goAndDo` |
| `world/select-activity { activity }` | `selectActivity` (null stops) |
| `world/set-intent { activity }` | `setJourneyIntent`; `''` is "stay here" |
| `world/cancel-plan` | `cancelTravelPlan` |
| `world/climb { floor }` | `climbTo` (null is the hub) |
| `world/fast-travel { to }` | `fastTravelTo` (no button calls it, as in the old build) |

One hop (old `startTravel`) is a function of the system, used by the plan.

### 7.5 Requests and events between the systems

Requests `world` answers (the caller needs the outcome in its handler):

| Request | Caller | Old call |
|---|---|---|
| `world/start-activity { activity }`, answers a boolean | `knockout` | `startActivity`: does not end the return |
| `world/go { spot, activity }`, answers a boolean | `knockout` | `goAndDo` |
| `world/ride { floor }`, answers a boolean | `knockout` | `climbTo` |
| `world/retreat { reason }`, answers the spot left | `knockout` | `retreatToSafety`, plus `recovering = true` |
| `world/recover` | `knockout` | `recovering = false` and the "recovered" line |

Requests `world` makes: `combat/set-hunt { site }` and `combat/stop-hunt`
(new in `combat`: the hunt loop set from a system, where `combat/hunt` is
the player's command), `combat/start-forced`, `combat/abandon`,
`gold/add`, `gold/spend`, `materials/grant`, `mercy/chance`, `items/grant`.

Events `world` emits:

| Event | Payload | Heard by |
|---|---|---|
| `world/arrived` | `{ spot, from, ambushed }` | `weather` (darkness), `knockout`; port 7 quests |
| `world/activity-changed` | `{ spot, activity, kind }` | `knockout`; the panel |
| `world/player-command` | `{ type }` | `knockout`: the return ends |
| `world/cycle` | `{ spot, activity, kind, tags, baseTicks }` | `weather`: exposure by work |
| `world/discovered` | `{ spot }` | port 7 |

To other systems: `resources/set-pace` per activity, on travel and on
recovery (`RECOVERY_MULT`, `halted` while travelling, `resting`);
`statuses/situation { down }`; `counters/bump` and `set` (`gold:earned`,
`gather:<material>`, `flag:search:...`, `found:<material>`, find stats);
`skills/grant-xp`, `skills/check-discovery`; `attributes/grant-xp-split`;
`ladder/check` on arrival; `log/line`.

`ladder` hears `combat/kill`, `combat/fight-won` and `ladder/check`, pays
the floor clear XP through `levels/grant-xp`, sets `level:floor:<id>` and
`cleared:band:<id>`, and emits `ladder/floor-cleared { floor }`. `world`
hears that and sends the hunt site again, since `levelStep` may have moved.

`knockout` hears `combat/defeat` (a blow), `statuses/fatal`,
`statuses/detonated`, `statuses/damage` (a condition, in a fight or not),
`combat/fight-won` (streaks, the proven hunt, the progress of the return)
and `world/player-command`. It ticks before `world`: while
`world.recovering` it checks the recovery mark (60%, or 95% and the hunt
rest target with a return pending) and asks `world/recover`; then it takes
one step of the return. It emits `resources/defeat` for the 1 HP.

Subscriber order makes the condition case work: `knockout` (order 4) hears
`statuses/damage` before `combat` (order 10) closes the fight, so it reads
whether the fight was forced; `combat` then emits `combat/defeat` with
`byCondition: true`, which `knockout` ignores.

`weather` states `combat/darkness` from the source `weather/darkness`
(place darkness, darkvision level, the `eyeless` condition), recomputed
each game minute and on `world/arrived`. It registers the reader of `sky`
encounter lines with `combat` (`registerSiteSky`, new in `combat/spawn.ts`,
the same pattern as the rotation kinds). It applies the sky rules with
`statuses/apply` under the source `Weather: <kind>`.

### 7.6 The encounter site

`world` builds `EncounterSite` from a spot: `encounters`, `groupWeights`,
`modifierWeights`, `fightLimit`, `stampOnClear`, `levelStep` (old
`bandLevelStep`, from `ladder`), `dynamicLevel` (from the band). The hunt
activity keeps `combat.hunting` on with the site of the spot; a forced spot
that is not cleared starts its fight on arrival and on every tick with no
fight, as old `tickAction` did.

### 7.7 Panel

One panel, in `world`: "Location". Top to bottom: the place line and the
journey line (one fixed-height box, also while standing); the activities of
the spot; the map of the region as a list of spots by area (click a spot:
its card with "Go" and one "Go and do" per activity; no other travel
control); the ladder (each rung with its state: cleared, open, gated with
the terms of the gate and their progress, sealed). No element changes size
with the tick or the fight. The old surveyed plan drawn from `map`
coordinates and the Stations row are left to the UI step; the `map` field
is ported.

Gap found after step 4 (branch `fix-map-exits`): the list of spots kept
only the current region, and the panel had no control for a road into
another region. The old plan drew those roads as "→ {region}" labels
(`mapPlan.ts` exitList, `MapPlan.svelte`). Without them the road `f0_gate`
to `ascent_foot` existed but could not be taken from the UI, so a player
could not leave floor 0. Fix: `view.map.exits` lists every visible road
from a discovered spot of the current region into another region, one
entry per road; the panel draws an "Exits" card with one "→ {region}"
button each, which sends `world/travel`. Tests: `tests/mapExits.test.ts`.
In current content `f0_gate` to `ascent_foot` is the only road between
regions; the castle hub and the band 3 wards are in `the_ascent`.

### 7.8 Waits

Port 7: quests, shops, the floor 0 script and the weapon rack, prestige
(`bandPassed`, `floorsSeen`, the return cleared by a prestige), the John
port, the offline summary lines of the ladder end.

Step 3: the keeper of the Cages (`healBetweenBouts`) and the dare with its
hold of play (bonus time), practice shaping, benches and craft activities,
gather activities (no spot in scope has one), the hall tutor.

Step 4: Weathersense, the festival, ward windows, the sea, band hubs
(`climbToHub`), the approach of a road (no road in scope has one), every
floor above 6.

## 8. Port 7 design: people, quests, shops, floor 0, prestige

Written before the code (2026-11-17). Old sources read at `7c1267b`:
`systems/quests.ts`, `shops.ts`, `tutorial.ts`, `prestige.ts`, `legacy.ts`,
the sale half of `equipment.ts`, `data/npcs.data.ts`, `quests.data.ts`,
`tutorial.data.ts`, `prestige.data.ts`, `save/offline.ts`, `tests/john.ts`,
`scripts/pacing.ts`.

### 8.1 System folders

Five new folders. Selling goes to the two folders that own the goods, as in
the old build (`equipment.ts`), so `shops` holds buying only.

| Folder | Old files | Imports (systems) |
|---|---|---|
| `npcs` | `npcs.data.ts` (records in scope), `npcsAt`, `npcDialogue`, `talkTo`, `hasMet`, `metKey` of `quests.ts` | `counters`, `log`, `skills`, `world` |
| `quests` | `quests.ts` without the talk half, `quests.data.ts`, `questLevelXp` of `levels.ts` | `combat`, `counters`, `gold`, `items`, `levels`, `log`, `materials`, `npcs`, `skills`, `stats`, `world` |
| `shops` | `shops.ts` | `counters`, `gold`, `items`, `log`, `materials`, `npcs`, `stats`, `world` |
| `tutorial` | `tutorial.ts`, `tutorial.data.ts` | `combat`, `counters`, `items`, `log`, `world` |
| `prestige` | `prestige.ts`, `legacy.ts`, `prestige.data.ts` | `attributes`, `counters`, `gold`, `items`, `ladder`, `levels`, `log`, `skills`, `stats`, `world` |

Changed folders: `items` (sale of items, spare marks, the request
`items/equip-now`, the stash carried over a new run), `materials` (sale of
stackables), `world` (the request `world/place`), `ladder` (the read of
`floorsSeen`, registered by `prestige`), `weather` (seed and first-calm flag
carried over a new run). None of the five new folders is imported by an
older one.

### 8.2 Kernel change: a new run (decision 30)

A prestige replaces every slice. The old build did it with
`createInitialState()` and copied the legacy block across. Here no system may
write another's slice, and editing every folder to listen for a reset breaks
"adding a system touches one folder". So the kernel gets the mechanism; the
systems keep the rules.

- `ctx.endRun()`: asks for a new run. The kernel performs it after the
  current command or tick step has drained its events.
- The new run: every slice is replaced by `initial()`; `kernel.tick` and the
  random state go on; every entity but the player is dropped; every source
  is touched. Then each system's `newRun(ctx, previous)` hook runs in system
  order, where `previous(system)` reads that system's slice as the old run
  left it; then the events drain.
- A system that carries something across a prestige says so in its own
  `newRun`: `prestige` (the legacy block), `items` (the stash, old
  `carriedStash`), `weather` (the world seed and the first-calm flag).
  `counters` starts new like every slice; `prestige` sets the counters a
  run starts with.

### 8.3 Slices

| Slice | Version | Fields |
|---|---|---|
| `npcs` | none | Met is the counter `met:<npc>`, as in the old build |
| `quests` | 1 | `quests`: id to `{ status: 'active' \| 'done', progress: number[] }` |
| `shops` | none | Nothing about a shop is saved (old rule) |
| `tutorial` | none | Every step reads counters and the world |
| `prestige` | 1 | `count`, `points`, `purchases`, `peakLevels`, `peakAttrs`, `floorsSeen`, `lastHarvest`, `review`, `spentThisReview` |

The old legacy block also held `cookbook` (cooking, step 3), `stronghold`,
`stash`, `festivalBonus`, `festivalTechniques` (step 4). The stash is the
`items` slice's own `stash` here. Each missing field arrives with a migration
step in its port.

### 8.4 Content

| Registry | System | Records |
|---|---|---|
| `npcs` | `npcs` | 8 of 20: `warden_of_the_foot`, the three vendors at the district gates (`ward_outfitter`, `row_apothecary`, `granary_provisioner`), the three material counters (`master_smith`, `head_chef`, `row_alchemist`), `hall_quartermaster`. The other 6 in scope (wizard, priest, captain, shaper, dojo master, hall tutor) arrive with their systems in step 3 (defaults 1 and 4); 6 stand on floors 11 to 20 (step 4). |
| `quests` | `quests` | 1 of 13: `the_first_ascent`. `faces_of_threshold` and `a_taste_of_everything` wait for step 3 (default 2), the rest for step 4. The warden's quest list holds the one id. |
| `prestige_sources` | `prestige` | 6, whole |
| `prestige_boons` | `prestige` | 15, whole. Effects whose reader is not ported (pages, technique slots, the city key, Cook's Notes) are bought and held; nothing reads them yet. |
| `tutorial_steps` | `tutorial` | 9, whole; the stance and spell steps are skipped by the step reader until martial and arcane (default 3) |
| text registries | each folder | the lines it fires |

### 8.5 Commands

| Command | Old function |
|---|---|
| `npcs/talk { npc }` | `talkTo` |
| `quests/accept { quest }`, `quests/turn-in { quest }` | `acceptQuest`, `turnInQuest` |
| `shops/buy { npc, index, qty }` | `buy` |
| `items/sell { uids }` | `sellItems` |
| `materials/sell { id, quality, qty }`, `materials/sell-batch { refs, noun }` | `sellStackable`, `sellStackablesBatch` |
| `tutorial/choose-weapon { weapon, shield }`, `tutorial/skip` | `chooseTutorialWeapon`, `skipTutorial` |
| `prestige/now`, `prestige/buy-boon { boon }`, `prestige/leave-review` | `prestigeNow`, `buyBoon`, `leaveReview` |

### 8.6 Requests and events between the systems

New requests: `items/equip-now { uid, slot? }` (the rack), `world/place
{ spot, forget }` (the skip and the start of a run: stop the activity and the
journey, stand at the spot, note it safe, reveal the mapped region, emit
`world/arrived`; `forget` makes the spot the only one discovered, as old
`prestigeNow` did).

Used: `gold/add`, `gold/spend`, `items/grant`, `materials/grant`,
`materials/take-stack`, `materials/grant-graded`, `combat/abandon`,
`levels/grant-xp`, `levels/raise-start`, `skills/grant-xp`,
`skills/grant-xp-direct`, `skills/grant-discovery-xp`,
`skills/check-discovery`, `counters/*`, `log/line`.

Heard: `quests` hears `combat/kill` (kill objectives) and `world/arrived`
(reach objectives). `tutorial` hears `world/arrived` (the gate stamps
`flag:tutorial_done`). Nothing else listens.

Facts (source `quests/done`): `quest:<id>` for each quest turned in.
Facts (source `prestige/legacy`): `boon:<id>` rank, `talent:<skill>`,
`endowment:<attr>`, `skillCap:<skill>`, `foresight`. The readers exist since
port 1 (`src/systems/stats/README.md`).

Registrations: `prestige` calls `registerBandPass` and a new
`registerFloorsSeen` of `ladder`, the pattern of `registerSiteSky`.

### 8.7 Prestige

- `PRESTIGE_UNLOCK`: `slain:f6_great_hall:goblin_warchief` 1. The stronghold
  path (`strongholdHeld`, `autoPrestigeDue`) is step 4.
- `prestige/now`: the harvest, peaks, `floorsSeen` (old `floorsReachedThisRun`
  plus the earlier list), auto boons, then `endRun`. The new run: the counters
  `prestige:count` and `flag:tutorial_done`, every `flag:unlock_*` the old run
  held (old `LOCKABLE_SUBSYSTEMS`), `world/place ascent_foot` with `forget`,
  starting gold (`gold/add`, not earned), `levels/raise-start`.
- Harvest sources with no counter yet: `bestiary:entries` (bestiary, step 3)
  and achievement tiers (achievements, step 3) pay 0.
- The knockout return ends because its slice starts new.

### 8.8 Shops and selling

- Prices: `BUY_MARKUP` 2, `STRANGER_MARKUP` 1.5, the no-arbitrage floor
  (one coin over the best resale), the price seal flag. Charisma reads
  `stats/goldGain`.
- `sellPrice` (`itemValue x goldGain`, at least 1), `materialSellPrice`,
  `gradedUnitPrice`: exported by `items` and `materials`, read by `shops`.
- Socketed runes of a sold item go back to the rune pile.

### 8.9 Floor 0

The rack (spear, sword, dagger, hammer, unarmed; the shield beside a
one-handed pick), the skip, the gate. The cell, the slime and the field are
world content since port 6. The step list reads the world. The stance and
spell steps wait (default 3): the step reader passes over them, and the skip
stamps their flags as the old skip did.

### 8.10 John

`tests/john.ts` here: the old driver for floors 0 to 6 (`through` 3 to 6),
on `runHeadless` and `world/*` commands, from a fresh save, no probe
modifiers. Runs 2 and 3 (floors 7 to 20) are step 4. Known gap before the
run: floor 2's tutor teaches Gather and Lunge to both Johns in the old build;
the tutor waits for step 3 (default 4), so John here fights with no
technique from floor 2 on. `tests/john.test.ts` holds the band 1 bounds that
need no rack pick, and the 2 `it.todo` of `tests/band2.test.ts`.
`scripts/pacing.ts` prints the per-floor table.

### 8.11 Panels

- `quests`: the warden's offer, active quests with progress, turn-in.
- `shops`: the vendors at the current spot, their shelf with prices, buy 1
  and buy 5; selling from the pack and the pouch stays in the item and
  inventory panels (a sell button per row).
- `prestige`: the harvest preview, the button, the boons, the review after a
  prestige.
- `tutorial`: the floor 0 card (step, rack, skip).
- The defeat dialog: a component of `knockout`, mounted by the combat panel
  (decision 29), opened when a lost fight is not followed by a return.
- Every panel reserves its slots; nothing changes size with the tick.

### 8.12 Waits

History: every wait below is done (step 3 in sections 10 to 22, step 4 in
`docs/CONTENT.md`, the UI step in `docs/UI.md`).

- Step 3: the system NPCs and their talk-gated quests, teaching, crafting
  objectives (`craft`), favour rewards (`r.favor`, `grantFavorAll`), the
  stance and spell steps, the cookbook carry, bestiary and achievement
  harvest sources.
- Step 4: the stronghold and its automatic prestige, the city key's gate,
  bands 3 and up, festival legacy, the harbor's quests and shops.
- The offline summary dialog (kills, gold, levels): UI step. Its two lines
  of port 6 (ladder end, first calm) are not lost here, because the log keeps
  lines during catch-up (`src/systems/log/README.md`).

## 9. Parity and spine status

Measured 2026-11-17 on the same machine. These are the floor 0 to 6
measurements of the spine. The parity of floors 0 to 20 is in
`docs/CONTENT.md` section 15.5. The "inherits" lists of section 9.3 are
history: step 3, step 4 and the UI step are done.

### 9.1 John, old and new

Both builds: John skipping floor 0 (rusty sword left in the pack, no
stance, no spell), seeds 42, 7 and 1234, floors 0 to 6. Old: `npm run
pacing -- --through 6 --seeds 42,7,1234 --weapons skip` in the old repository
at `7c1267b`, nothing edited. New: `npm run pacing`. Game time per segment
(the time the segment took, m:ss), as the old pacing table names them:

| Floor | Old 42 | Old 7 | Old 1234 | Old mean | New 42 | New 7 | New 1234 | New mean | Difference |
|---|---|---|---|---|---|---|---|---|---|
| f1 vermin | 1:29 | 1:11 | 1:34 | 1:25 | 1:31 | 1:28 | 1:03 | 1:21 | -5% |
| f1 | 2:24 | 2:29 | 2:18 | 2:24 | 1:31 | 2:29 | 3:28 | 2:29 | +4% |
| f2 | 2:09 | 3:03 | 2:53 | 2:42 | 2:30 | 2:07 | 2:32 | 2:23 | -12% |
| f3 gate | 4:47 | 3:19 | 4:03 | 4:03 | 3:21 | 4:04 | 4:04 | 3:50 | -5% |
| f3 stairs | 1:22 | 1:12 | 1:16 | 1:17 | 1:17 | 1:15 | 1:20 | 1:17 | +1% |
| f3 | 0:50 | 0:20 | 0:20 | 0:30 | 0:50 | 1:41 | 1:23 | 1:18 | +160% |
| f4 | 8:44 | 5:07 | 7:28 | 7:06 | 8:01 | 5:03 | 5:54 | 6:19 | -11% |
| f5 gate | 0:03 | 0:03 | 0:03 | 0:03 | 0:04 | 0:04 | 0:04 | 0:04 | +33% |
| f5 | 1:00 | 1:32 | 0:38 | 1:03 | 1:01 | 0:42 | 1:03 | 0:55 | -13% |
| f6 gate | 3:38 | 4:17 | 3:18 | 3:44 | 3:27 | 4:26 | 3:46 | 3:53 | +4% |
| f6 | 0:15 | 0:19 | 0:21 | 0:18 | 0:19 | 0:33 | 0:51 | 0:34 | +87% |
| Total to the warchief | 26:41 | 22:52 | 24:13 | 24:35 | 23:51 | 23:53 | 25:28 | 24:24 | -1% |

Knockouts over the climb: old 26, 20, 21; new 24, 23, 24. Character level at
the warchief: old 9, 8, 8; new 9, 8, 9. Gold earned: old 17,118, 10,357,
9,498; new 8,905, 8,400, 10,250. Every new climb ends in the first
prestige (harvest 10, 10 and 11 points) and the next run stands at the Foot.
The full tables were not kept in the repository.

The two boss segments are slower here: the bureaucrat of floor 3 (new
tries/lost 2/1, 4/3, 3/2; old 2/1, 1/0, 1/0) and the warchief (new 1/1,
2/2, 3/2; old 1/0 each). The old John learns Gather and Lunge from floor 2's
tutor; the tutor is step 3, so John here has no technique. The old John was
run once more with the lessons turned off (a scratch script that bundles the
old modules and replaces `Game.prototype.learnFromTeacher` with a no-op;
nothing in the old repository was written): totals 23:22, 24:11, 24:05
(mean 23:53), floor 3 boss 2/1, 2/1, 1/0, warchief 1/0, 1/0, 4/3. Without
the techniques the old build loses boss fights the same way, and its total
is 2% under the new one. The boss rows are a few fights each and swing with
the seed; the gap is the missing techniques plus that noise, not a rule
difference found.

The gold earned differs most (old mean 12,324, new mean 9,185). The old
seed 42 earns 17,118, most of it after floor 4. Not traced further. Gold
pays nothing in the spine's gates past floor 3, and the harvest pays a gold
point at 10,000.

Tolerance proposed (not enforced by a test yet, the user decides): the total
game time to the warchief within 15% of the old mean over the same three
seeds; each segment longer than two minutes of old mean within 35%. Boss
segments and gates under two minutes are reported, not held. Measured: total
-1%; the long segments -12% to +4%. A step 3 port that adds the tutor
should measure again against the old build with the lessons on.

### 9.2 Offline budgets

Measured inside `npm run verify` (each budget project runs alone, after the
unit tests), same machine. The catch-up work (kernel decision 32) measured
each run alone through `scripts/budget-runs.ts`; the table of before, after
and the new budgets is in `docs/KERNEL.md` section 8. After: no fight 1.3 s,
poison 4.9 s, floor 1 4.6 s, floor 6 9.4 to 9.8 s, world floor 4 9.2 to
9.5 s, world floor 6 9.3 to 9.6 s, every run on the outcome digest of
`main`. Budgets now 2,000, 7,500, 7,000, 15,000, 15,000 and 15,000 ms.
Pass 2: floor 6 8.9 s, world floor 4 8.6 to 8.7 s, world floor 6 8.6 to
8.8 s, the others unchanged; the floor 6 and world budgets are 13,500 and
13,000 ms. The poison run is no longer slower than before pass 1 (means
4,750 and 4,761 ms over five alternating pairs).

| Run of 8 hours | Port 6 | Port 7 | Budget |
|---|---|---|---|
| No fight, no condition | 1,231 to 1,242 ms | 1,391 ms | 3,000 ms |
| A poison held | 4,952 to 5,003 ms | 5,242 ms | 8,000 ms |
| Floor 1 table sent to combat (9,673 kills) | 5,237 to 5,368 ms | 5,694 ms | 12,000 ms |
| Floor 6 Tunnels sent to combat (11,328 kills) | 14,368 to 14,899 ms | 15,551 ms | 20,000 ms |
| World: hunt activity, floor 4 Woods Edge (9,834 kills, 4 knockouts) | 18,923 to 19,656 ms | 20,510 ms | 30,000 ms |
| World: hunt activity, floor 6 Tunnels (11,360 kills, 1 knockout) | 18,608 to 19,636 ms | 20,374 ms | 30,000 ms |

One measurement each; port 6 took two to three. The rise of 5 to 13% is
within the spread port 5 saw between runs (11,500 to 13,200 ms on one case)
and was not traced. What port 7 adds to a tick: nothing; no new system has a
tick hook. To the player's stat table: two sources (`quests/done`,
`prestige/legacy`), both empty on a first run. The kill events gain one
subscriber (`quests`, which returns at once with no active kill objective).
The old build took 3 to 5 s for the world runs.

The John climbs are fast: 0.7 to 1.8 s of wall clock for 24 minutes of game
time each (`scripts/pacing.ts` prints it).

### 9.3 Spine status

The spine runs: a new save plays floor 0, Threshold and floors 1 to 6, and
the first prestige starts the second run at the Foot, by commands only
(`tests/john.ts`). Every system folder has a README: 31 folders, the toy
`counter` of the kernel step among them.

What the catch-up session inherits:

- Catch-up, done in part (kernel decision 32, section 8 of
  `docs/KERNEL.md`): the world runs went from 20.4 and 20.5 s to 9.3 to
  9.6 s for 8 hours, floor 6 from 15.6 to 9.4 to 9.8 s, with the same
  outcome digests (`tests/outcomeDigests.ts`). The player's stat block is
  kept while only stats outside `stats/` change, and
  `skills/check-discovery` visits only the skills its tags train. The target
  of 5 s (old build 3 to 5 s) is not met. Pass 2 took the world runs to
  8.6 to 8.8 s and floor 6 to 8.9 s. What remains is spread over the tick
  paths of combat (half of each run), statuses and resources, about 1.4
  million events per 8 hours, and one stat block per monster; no single
  step is above 10%. `docs/KERNEL.md` section 8 lists what was tried.

What step 3 inherits (every `it.todo` tagged step 3, and per system the
README's "Left behind"):

- The six system people and their teaching (the hall tutor's Gather and
  Lunge change John's boss fights: section 9.1), `faces_of_threshold` and
  `a_taste_of_everything`, craft objectives, divine favour on turn-in.
- The stance and spell steps of floor 0; the rack climbs of
  `tests/john.test.ts` then take the spell as the old ones did.
- Readers of the boons for grimoire pages, technique slots and Cook's Notes;
  the bestiary and achievement harvest sources.
- Every system of `docs/REBUILD.md` step 3, with the extension points each
  README lists (martial, spellcraft, arcane, divine, combat).

What step 4 inherits: bands 3 and up, floors 7 to 20, the city key's gate,
the stronghold and its automatic prestige, runs 2 and 3 of John, the
festival, the harbor, Weathersense.

What the UI step inherits: the drawn map plan, the Stations row, the job
strip and the rate chip, the offline summary dialog (its two lines are in
the log already), spare marks (Sell spares), `tutorialFocus`, Wayfinding go
links, Foresight in the skill view, the weather chip.

Open finding: the gold earned by John is 25% under the old build over the
same seeds (section 9.1); not traced.

## 10. Step 3: martial

Done 2026-11-17 on branch `step3-martial`. Design and the full account:
`src/systems/martial/README.md` ("Step 3 design", "Changed while building
(step 3)", "Left behind", "Old rules ported as they are") and
`src/systems/styles/README.md`.

### 10.1 John with the tutor

Floor 2's tutor teaches John Gather and Lunge, as in the old build. Old: the
old build with the lessons on, `npm run pacing -- --through 6 --seeds
42,7,1234 --weapons skip` at `7c1267b` (section 9.1). Before: this
repository at `d0aab95`, no tutor (section 9.1). New: this branch, `npm run
pacing`. Game time per segment, m:ss.

| Floor | Old 42 | Old 7 | Old 1234 | Old mean | Before mean | New 42 | New 7 | New 1234 | New mean | New vs old |
|---|---|---|---|---|---|---|---|---|---|---|
| f1 vermin | 1:29 | 1:11 | 1:34 | 1:25 | 1:21 | 1:31 | 1:28 | 1:03 | 1:21 | -5% |
| f1 | 2:24 | 2:29 | 2:18 | 2:24 | 2:29 | 1:31 | 2:29 | 3:28 | 2:29 | +4% |
| f2 | 2:09 | 3:03 | 2:53 | 2:42 | 2:23 | 2:55 | 2:41 | 2:18 | 2:38 | -2% |
| f3 gate | 4:47 | 3:19 | 4:03 | 4:03 | 3:50 | 3:43 | 3:42 | 4:48 | 4:04 | +1% |
| f3 stairs | 1:22 | 1:12 | 1:16 | 1:17 | 1:17 | 1:17 | 1:17 | 1:10 | 1:15 | -3% |
| f3 | 0:50 | 0:20 | 0:20 | 0:30 | 1:18 | 0:52 | 0:49 | 0:49 | 0:50 | +67% |
| f4 | 8:44 | 5:07 | 7:28 | 7:06 | 6:19 | 7:45 | 7:00 | 6:42 | 7:09 | +1% |
| f5 gate | 0:03 | 0:03 | 0:03 | 0:03 | 0:04 | 0:04 | 0:04 | 0:04 | 0:04 | +33% |
| f5 | 1:00 | 1:32 | 0:38 | 1:03 | 0:55 | 1:06 | 1:07 | 0:41 | 0:58 | -8% |
| f6 gate | 3:38 | 4:17 | 3:18 | 3:44 | 3:53 | 3:45 | 4:05 | 4:09 | 4:00 | +7% |
| f6 | 0:15 | 0:19 | 0:21 | 0:18 | 0:34 | 0:34 | 0:22 | 0:19 | 0:25 | +39% |
| Total to the warchief | 26:41 | 22:52 | 24:13 | 24:35 | 24:24 | 25:02 | 25:04 | 25:32 | 25:13 | +3% |

The two boss segments moved toward the old build: floor 3 from a mean of
1:18 to 0:50 (old 0:30), the warchief from 0:34 to 0:25 (old 0:18). Boss
tries/lost, new: floor 3 2/1, 2/1, 2/1 (before 2/1, 4/3, 3/2; old 2/1, 1/0,
1/0); warchief 2/2, 1/1, 1/1 (before 1/1, 2/2, 3/2; old 1/0 each).
Knockouts over the climb: new 26, 24, 22 (before 24, 23, 24; old 26, 20,
21). Level at the warchief: 9, 9, 9 (old 9, 8, 8). Gold earned: new 12,200,
13,216, 11,924, mean 12,447 (before 9,185; old 12,324): the open finding of
section 9.1 (gold 25% under the old build) closes with the techniques. Every
climb ends in the first prestige (harvest 11 points each).

Against the tolerance proposed in section 9.1 (total within 15%, each
segment over two minutes of old mean within 35%): total +3%; the long
segments -5% to +7%. Boss segments are reported, not held.

### 10.2 Offline budgets

Each run of 8 hours alone through `scripts/budget-runs.ts`, two rounds, same
machine. Pass 2 is `main` at `d0aab95` (`docs/KERNEL.md` section 8).

| Run of 8 hours | Pass 2 | Step 3 martial | Budget |
|---|---|---|---|
| No fight, no condition | 1,316 to 1,359 ms | 1,442 to 1,444 ms | 2,000 ms |
| A poison held | 4,692 to 4,912 ms | 5,203 to 5,359 ms | 7,500 ms |
| Floor 1 table sent to combat | 4,506 to 4,548 ms | 4,977 to 5,080 ms | 7,000 ms |
| Floor 6 Tunnels sent to combat | 8,853 to 8,917 ms | 9,886 to 10,232 ms | 13,500 ms |
| World: hunt, floor 4 Woods Edge | 8,597 to 8,662 ms | 9,526 to 9,748 ms | 13,000 ms |
| World: hunt, floor 6 Tunnels | 8,578 to 8,817 ms | 9,648 to 9,939 ms | 13,000 ms |

Every budget holds. The runs are 7 to 12% slower. What this port adds to
every tick: the styles tick (the effective style read each tick, as the old
`checkStyleSwap`), the styles source (collected again when `statuses/held`,
`items/worn`, `skills/effects`, `resources/locks` or `combat/momentum`
change), and martial's subscriber to `counters/changed` (a set lookup per
counter change). Not profiled. The kills, the generator, the level and the
gold of every run are the same as on `main`; only the state hash changed
(the new slices and fields), and the digests are recorded again in their
own commit.

## 11. Step 3: arcane

Done 2026-11-17 on branch `step3-arcane`. Design and the full account:
`src/systems/arcane/README.md` ("Step 3 design", "Changed while building
(step 3)", "Left behind", "Old rules ported as they are"), the step 3
sections of `src/systems/spellcraft/README.md`, "Readied spells (the arcane
port)" in `src/systems/martial/README.md`, and `src/systems/tutorial/README.md`.

### 11.1 John

The skipping John of `npm run pacing` and of the outcome digests plays no
floor 0 and takes no spell: his climbs are the same as after the martial
port, segment for segment (the digests differ in the state hash only), so
section 10.1 stands and no new table was measured. The rack climbs of
`tests/john.test.ts` take the spell `fire` at the Field, as the old ones
did. With it, 2 of the 12 band 1 climbs lose one vermin fight (both
skipping Johns; no rack climb), and the old bound (at most two) holds
again; it was an `it.todo` measured at 3 of 12 without the spell. First
toll collector, rack climbs, won / ticks: seed 42 sword yes 293, spear yes
169, dagger no 349, hammer yes 198, unarmed no 324; seed 7 sword no 329,
spear yes 135, dagger no 280, hammer no 304, unarmed yes 226.

### 11.2 Offline budgets

Each run of 8 hours alone through `scripts/budget-runs.ts`, two rounds,
same machine, same hour. Step 3 martial is section 10.2.

| Run of 8 hours | Step 3 martial | Step 3 arcane | Budget |
|---|---|---|---|
| No fight, no condition | 1,442 to 1,444 ms | 1,396 to 1,420 ms | 2,000 ms |
| A poison held | 5,203 to 5,359 ms | 4,991 to 4,994 ms | 7,500 ms |
| Floor 1 table sent to combat | 4,977 to 5,080 ms | 4,471 to 4,657 ms | 7,000 ms |
| Floor 6 Tunnels sent to combat | 9,886 to 10,232 ms | 8,457 to 8,730 ms | 13,500 ms |
| World: hunt, floor 4 Woods Edge | 9,526 to 9,748 ms | 8,499 to 8,726 ms | 13,000 ms |
| World: hunt, floor 6 Tunnels | 9,648 to 9,939 ms | 8,761 to 8,926 ms | 13,000 ms |

Every budget holds; no run is slower. The runs are 3 to 15% faster than
the martial measurement. Nothing this port adds runs on the paths these
runs take (no prepared spell, no readied spell; one more call per position
change, a loop over one watch), so the difference is taken to be the
machine between the two sessions, not this code; it was not traced. The
kills, the generator, the level and the gold of every run and every John
segment are the same as on `main`; only the state hash changed (the
spellcraft slice field `utilityReady`), and the digests are recorded again
in their own commit.

## 12. Step 3: divine

Done 2026-11-17 on branch `step3-divine`. Design and the full account:
`src/systems/divine/README.md` ("Step 3 design", "Changed while building
(step 3)", "Left behind", "Old rules ported as they are"),
`src/systems/titles/README.md` (new system), "Divine favour" in
`src/systems/quests/README.md`, "Step 3 (the divine port)" in
`src/systems/spellcraft/README.md`.

### 12.1 John

John's play changed: titles now latch, as in the old build. Every skipping
John earns Procedural Objection on floor 1 (no modifier) and Wanderer
(+5% travel speed at 50 journeys) near the third floor's gate (ticks 6918,
6340, 6850 for seeds 42, 7, 1234). The turn-in of `the_first_ascent` pays
2 favour with each known god; John receives no miracle. Old: section 10.1.
New: this branch, `npm run pacing`. Game time per segment, m:ss.

| Floor | Old 42 | Old 7 | Old 1234 | Old mean | Arcane mean | New 42 | New 7 | New 1234 | New mean | New vs old |
|---|---|---|---|---|---|---|---|---|---|---|
| f1 vermin | 1:29 | 1:11 | 1:34 | 1:25 | 1:21 | 1:31 | 1:28 | 1:03 | 1:21 | -5% |
| f1 | 2:24 | 2:29 | 2:18 | 2:24 | 2:29 | 1:31 | 2:29 | 3:28 | 2:29 | +4% |
| f2 | 2:09 | 3:03 | 2:53 | 2:42 | 2:38 | 2:55 | 2:41 | 2:18 | 2:38 | -2% |
| f3 gate | 4:47 | 3:19 | 4:03 | 4:03 | 4:04 | 3:43 | 3:42 | 4:48 | 4:04 | +1% |
| f3 stairs | 1:22 | 1:12 | 1:16 | 1:17 | 1:15 | 1:17 | 1:16 | 1:16 | 1:16 | -1% |
| f3 | 0:50 | 0:20 | 0:20 | 0:30 | 0:50 | 0:52 | 0:47 | 1:48 | 1:09 | +130% |
| f4 | 8:44 | 5:07 | 7:28 | 7:06 | 7:09 | 5:34 | 10:22 | 8:35 | 8:10 | +15% |
| f5 gate | 0:03 | 0:03 | 0:03 | 0:03 | 0:04 | 0:04 | 0:04 | 0:04 | 0:04 | +33% |
| f5 | 1:00 | 1:32 | 0:38 | 1:03 | 0:58 | 1:31 | 0:39 | 0:37 | 0:56 | -12% |
| f6 gate | 3:38 | 4:17 | 3:18 | 3:44 | 4:00 | 3:21 | 3:21 | 3:09 | 3:17 | -12% |
| f6 | 0:15 | 0:19 | 0:21 | 0:18 | 0:25 | 0:35 | 1:15 | 0:17 | 0:42 | +135% |
| Total to the warchief | 26:41 | 22:52 | 24:13 | 24:35 | 25:13 | 22:54 | 28:04 | 27:22 | 26:07 | +6% |

Against the tolerance of section 9.1 (total within 15%, each segment over
two minutes of old mean within 35%): total +6%; the long segments -12% to
+15%. Boss segments are reported, not held. Before Wanderer latches the
climbs are the arcane port's to the tick: seed 42 through the stairs,
seed 7 through the third floor's gate; seed 1234 reaches that gate 6 ticks
sooner. Floor 4 carries the spread: 5:34 to 10:22, knockouts 10, 19, 16
(arcane: 15, 12, 11; old 17, 9, 14). Boss tries/lost: floor 3 2/1, 2/1,
4/3; warchief 2/2, 5/4, 1/0. Level at the warchief 8, 9, 9 (old 9, 8, 8).
Gold earned 13,357, 14,124, 14,601, mean 14,027 (arcane 12,447; old
12,324). Every climb ends in the first prestige (harvest 11 points each).

### 12.2 Offline budgets

Each run of 8 hours alone through `scripts/budget-runs.ts`, two rounds,
same machine. Step 3 arcane is section 11.2.

| Run of 8 hours | Step 3 arcane | Step 3 divine | Budget |
|---|---|---|---|
| No fight, no condition | 1,396 to 1,420 ms | 1,404 to 1,417 ms | 2,000 ms |
| A poison held | 4,991 to 4,994 ms | 4,481 to 5,005 ms | 7,500 ms |
| Floor 1 table sent to combat | 4,471 to 4,657 ms | 4,204 to 4,655 ms | 7,000 ms |
| Floor 6 Tunnels sent to combat | 8,457 to 8,730 ms | 7,807 to 8,555 ms | 13,500 ms |
| World: hunt, floor 4 Woods Edge | 8,499 to 8,726 ms | 8,446 to 9,071 ms | 13,000 ms |
| World: hunt, floor 6 Tunnels | 8,761 to 8,926 ms | 8,484 to 8,490 ms | 13,000 ms |

Every budget holds. World 4 measured 8,446 and 9,071 ms: one round 4%
over the arcane range, the other under it. The rest are inside or under
the arcane range.
What this port adds to a fight run: one `titles/check` event per kill, per
arrival and per level-up, each a scan of the 11 titles (only the unearned
ones read their conditions). The floor 6 and both world runs earn Slayer
(+2% damage at 100 kills), and their kills, generator and gold changed:
floor 6 11,328 to 11,347 kills, 1 defeat to 0; world 4 9,834 to 9,885;
world 6 11,360 to 11,347, 1 defeat to 0. Floor 1 also earns Slayer and its
kills, generator and gold are unchanged. The digests are recorded again in
their own commit.

### 12.3 Browser check

Desktop width and 375 px. On a dev save edited from the forge page for
favour and an earned title (`ksgb:development:save` only): Receive, the
filter chips, the search box, +1 favor (unassigned) and Wear clicked; no
horizontal overflow at 375 px. Both panels sampled every 0.5 s while a
fight ran at the Cages: no element moved.

Not verified in a browser: a title earned by play (the save was edited),
the turn-in favour (tested headless), the forge form of the `titles`
registry.

## 13. Step 3: alchemy

Done 2026-11-17 on branch `step3-alchemy`. Design and the full account:
`src/systems/alchemy/README.md` ("Step 3 design", "Changed while building
(step 3)", "Old rules ported as they are", "Left behind"), and the READMEs
of the two other new systems, `src/systems/benches` (disciplines and the
bench run) and `src/systems/consumables` (cards and items used). Additions
in other folders are listed in each folder's "Step 3 (the alchemy port)"
section: `world`, `resources`, `combat`, `materials`, `quests`, plus notes
in `martial`, `arcane`, `divine`, `items`, `titles`.

### 13.1 John

Unchanged. No John climb brews a flask or uses an item: every segment
tick, knockout, level and gold figure equals the divine port's (section
12.1); only the end state hash changed (the three new slices). No new
pacing table was measured.

### 13.2 Offline budgets

Each run of 8 hours alone through `scripts/budget-runs.ts`, same machine,
same hour, `main` (0faae8d) against this branch. The machine was slower
this session than during the divine measurement (section 12.2) on both
builds.

| Run of 8 hours | Step 3 divine (12.2) | `main`, this session | Step 3 alchemy | Budget |
|---|---|---|---|---|
| No fight, no condition | 1,404 to 1,417 ms | 1,750 ms | 1,662 to 1,766 ms | 2,000 ms |
| A poison held | 4,481 to 5,005 ms | 6,590 ms | 6,446 to 6,691 ms | 7,500 ms |
| Floor 1 table sent to combat | 4,204 to 4,655 ms | 5,862 ms | 5,659 to 6,130 ms | 7,000 ms |
| Floor 6 Tunnels sent to combat | 7,807 to 8,555 ms | 11,960 ms | 11,360 to 12,163 ms | 13,500 ms |
| World: hunt, floor 4 Woods Edge | 8,446 to 9,071 ms | 11,811 ms | 12,071 to 12,160 ms | 13,000 ms |
| World: hunt, floor 6 Tunnels | 8,484 to 8,490 ms | 11,919 ms | 11,976 to 12,151 ms | 13,000 ms |

Every budget holds. Against `main` measured in the same hour the branch
is within -5% to +3% on every run: no slowdown attributable to the port.
What the port adds to a run: one `alchemy/spend-coating` request per hit
of a weapon blow (no coating: it answers null at once), the `benches` tick
(returns at once with no run), a subscriber to `world/activity-changed`.
Against section 12.2 every run is 25 to 45% slower on both builds: the
machine, not traced. The world runs now sit 7 to 8% under their budget.
The kills, generator, level and gold of every run are unchanged; the
state hash changed (the slices `benches`, `alchemy`, `consumables`), and
the digests are recorded again in their own commit.

Test change outside the new tests: `tests/job.test.ts` "keeps pct inside
0..1 or null across a long mixed run" got a 30 s limit: 2.3 s alone on
the branch, 2.2 s on `main`, over 5 s under the full parallel run.

### 13.3 Browser check

Desktop width and 375 px, on the dev server. On a dev save edited for the
check (`ksgb:development:save` only: stood at the Alembics, 10 Fair and 4
Fine of every reagent, Alchemy 40, healing salves, votive tokens; the save
before the edit is at `ksgb:development:save.before-alchemy-check`): the
step picker, the reading and preview of Smoulderer's Flask (potency 5.29,
13 heat, as the old guide), a run of five (bar, Stop), the Satchel, a
flask thrown at the Cages in a live fight ("hits the Forest Rat for 12"),
the Provisions panel (a votive token offered, a salve used, the cooldown
shown, facts opened on click). No horizontal overflow at 375 px. The
Alchemy panel sampled every 0.5 s while the run went and while fights ran
at the Cages: no box moved or changed size.

Not verified in a browser: an oil worked into the blade and spent in a
fight (tested headless, `tests/alchemy.test.ts`), a word slip or a drill
manual used from the panel (tested headless), the forge forms of the new
registries.

## 14. Step 3: cooking

Done 2026-11-18 on branch `step3-cooking`. Design and the full account:
`src/systems/cooking/README.md` ("Step 3 design", "Changed while building
(step 3)", "Old rules ported as they are", "Left behind") and the README
of the new system `src/systems/meals` (dish slots and claims). Additions
in other folders are listed in each folder's "Step 3 (the cooking port)"
section or note: `benches` (five kitchen records, heat windows, the timed
clock, `duration`), `consumables` (the eater, `consumables/use-now`),
`statuses` (`statuses/set-dose`), `alchemy` (`alchemy/flask-used`).

### 14.1 John

Unchanged. No John climb cooks or eats: every segment tick, knockout,
level and gold figure equals the alchemy port's (section 13.1); only the
end state hash changed (the slices `cooking` and `meals`). No new pacing
table was measured.

### 14.2 Offline budgets

Measured the same hour against `main` (57912c9), alternating; the table is
in `docs/KERNEL.md` section 8. `main` failed four limits on this machine
with no change (floor 1 7,043 ms, floor 6 13,963, world 4 14,270, world 6
14,952). The port adds two tick hooks (`cooking` at order -50: the eating
queue and the hand-off; `meals` at order 50: the claim clocks), as the old
`Game.advance` ran meal steps before and after the conditions: 3 to 6% per
run, about 0.4 microseconds per tick; with both hooks removed the no-fight
run equals `main`. User decision: every budget raised 10%, in its own
commit; the two-hook port kept. The kills, generator, level and gold of
every run are unchanged; the state hash changed, and the digests are
recorded again in their own commit.

Test change outside the new tests: `tests/consumables.test.ts` "food waits
for the cooking port" became "food goes to the eater of the cooking port";
`tests/recipes.test.ts`'s Reading Hall drop case got a 30 s limit (about
3 s alone, over 5 s under the full parallel run).

### 14.3 Browser check

Desktop width and 375 px, on the dev server. Dev save edited for the
check from the forge page (`ksgb:development:save` only: stood at the
Granary Kitchens, raw meat, wild onion, mushroom, herb, salt and fish at
Fair and Superb, Cooking 12; the save before the edit is at
`ksgb:development:save.before-cooking-check`). The Kitchen panel: the
bench tabs, the cook lengths, the slot picker, the ledger ("Fine · 1.80 ·
Superb 0.70 short", judgement +0.80 at Cooking 12), the preview "Fine
Hearty Stew", a cook of 12 units (bar, done), the plate line. A fight
left from the edited save interrupted the first run ("interrupted", the
ported rule); after Abandon the cook made a Fine Hearty Stew and spent
one meat. Provisions: Eat; the dish list read "Fine Hearty Stew: 10m 36s"
(Well Fed 10 minutes times the Cooking 12 duration 1.06) and the
Character panel held Well Fed at dose 1.6. No horizontal overflow at
375 px (the Cook's Book table scrolls inside its box).

Not verified in a browser: the queue after a fight or a knockout, the
eviction of a fourth dish, a Signature, Cook's Notes across a prestige
(each tested headless), the cutting board, the forge forms of the new
registries.

### 14.4 Found while porting (spine era, not cooking)

The new `combat` ticks while the player is knocked out; the old
`tickAction` returned early while recovering. With a hand-set knockout and
a hunt still on, the respawn timer runs out on the floor and a fight opens
on the tick recovery ends. A real knockout stops the hunt, so play is not
affected; `tests/meals.test.ts` stops the hunt loop in its hand-made
knockout case. Not changed here.

## 15. Step 3: smithing

Done 2026-11-18 on branch `step3-smithing`. Design and the full account:
`src/systems/smithing/README.md` (the inventory of old `main`, "Step 3
design", "Changed while building (step 3)", "Old rules ported as they are",
"Panel as built", "Left behind") and `src/systems/crafting/README.md` (the
smelting recipes as a craft activity). Additions in other folders are in
each folder's "Step 3 (the smithing port)" section: `items` (the forged
item, `registerForging`, `items/grant-forged`), `benches` (the `forging`
record, `assembles`, the `forge` field and clock), `materials`
(`materials/take`), `world` (`registerCraftKind`, the craft activity).

The brief named `origin/smithing-modular` as unmerged. It is merged: pull
request 21, merge `2de9981`, an ancestor of old `main`; the branch has no
commit `main` lacks. The anvil on `main` is that slice 1, and it is what
was ported. Slices 2 and 3 of the plan document were never built.

### 15.1 John

Unchanged. No John climb through floor 6 forges or smelts (the old John
smelts ingots on floor 11). `npm run pacing` on this branch and on `main`
(5e6f31f) print the same tables for seeds 42, 7 and 1234, wall clock aside.
Every outcome digest changed in the state hash only (the slices `smithing`
and `crafting`); kills, generator, level, gold and every John segment are
unchanged. The digests are recorded again in their own commit.

### 15.2 Offline budgets

Each run of 8 hours through `scripts/budget-runs.ts`, `main` (5e6f31f, a
worktree) and this branch alternating, two rounds, same hour, ms:

| Run of 8 hours | `main` | Step 3 smithing | Budget |
|---|---|---|---|
| No fight, no condition | 1,718 to 1,746 | 1,642 to 1,778 | 2,200 |
| A poison held | 6,369 to 6,644 | 6,322 to 6,722 | 8,250 |
| Floor 1 table sent to combat | 5,772 to 6,034 | 5,728 to 6,048 | 7,700 |
| Floor 6 Tunnels sent to combat | 11,246 to 12,054 | 11,321 to 11,936 | 14,850 |
| World: hunt, floor 4 Woods Edge | 11,175 to 11,644 | 11,419 to 12,054 | 14,300 |
| World: hunt, floor 6 Tunnels | 11,288 to 11,484 | 11,819 to 12,085 | 14,300 |

Every budget holds; `npm run verify` passes. The branch is within the
spread of `main` on five runs; world 6 is 3 to 5% above `main` in both
rounds, inside its budget. What the port adds to a run: no tick hook; one
`forged` check per `itemDefOf` and `stackKey`; `spotActivities` returns a
cached list for a spot with recipes (none on these runs' spots). Not
profiled.

### 15.3 Browser check

Desktop (1024 and 1600 px) and 375 px, on the dev server, by play on the
dev save (`ksgb:development:save`; the save before the check is at
`ksgb:development:save.before-smithing-check`): walked to the Forges,
smelted iron ingots from scrap (Craft Iron Ingot; the bronze line hidden),
bought hardwood and leather from Ferra Ostwind, forged one Iron Sword at
the Anvil (run bar, Stop, form chart 1 of 44; it rolled below Fair:
damage +6), equipped it from the pack against the worn Rusty Sword. No
element of the panel moved while the run went (sampled every 0.5 s for
10 s). No horizontal overflow at 375 px. At 1024 px the three columns
clipped the middle one; the one-column breakpoint was raised from 47rem to
52rem. The comparison row previews on click and the table does not move.
No console errors.

Not verified in a browser: the form chart view, the second head, a run of
several pieces and "until out of stock" (tested headless), the bronze line
after studying the pattern (tested headless), the forge forms of the new
registries.

### 15.4 Old rules ported as they are

Listed in the two READMEs. In short: a forged piece never has rune slots;
the grade is rolled from Smithing with no cap; a ring or an amulet has no
stats; the STR requirement counts the haft and the strap; `benches/start`
does not check the spot has an anvil; an unaffordable craft can be selected
and stops on its first tick; the craft bar resets to 0, not carrying over.

## 16. Toll collector gap

Done 2026-11-19 on branch `toll-collector-gap`, from `main` at `d137ff9`.
The rack climbs (seeds 42 and 7; sword, spear, dagger, hammer, unarmed;
spell `fire`) lost the first toll collector attempt 5 times in 10 on
`main`, at the bound of `tests/john.test.ts`. The old build loses 1 (seed 7
hammer).

### 16.1 Where it entered

First attempts lost of the 10 rack climbs, at each port commit on `main`:

| Commit | Port | Lost |
|---|---|---|
| `7b59ba1` | spine 7 | 4 |
| `d0aab95` | catch-up pass 2 | 4 |
| `078d680` | martial | 4 |
| `fabb1c5` | arcane | 5 |
| `7d4062f` | divine | 5 |
| `57912c9` | alchemy | 5 |
| `5e6f31f` | cooking | 5 |
| `d137ff9` | smithing | 5 |
| old build | | 1 |

Before the arcane port the rack climbs took no spell, so those rows are not
the same climb as the old one. From the arcane port on they are.

### 16.2 The first divergence

Seed 42, dagger, first fight with the collector, tick by tick. Both builds:
level 1, the iron dagger, the collector at level 4, a 30-tick address, the
player's first action at the same bar fill (the `fire` working, 4 damage).
After that action the old build holds `toll_steam` (and `on_fire`) on the
collector for 80 ticks; the rebuild holds nothing from the working but
`on_fire` when it is not resisted. `toll_steam` is a 50% miss on the
collector's attacks. Over the 10 old fights it is on the collector for at
least 80 ticks in every one; in the rebuild it never appears.

- Old (in the old repository): `src/core/systems/combat.ts:3405` (`reactTollGolem` in
  the strike loop of `castCraftedAttack`), `:3237` and `:2282`
  (`noteTollSpell`), the rule in
  `src/core/systems/floodedFloor.ts:57-69`.
- Rebuild: `src/systems/spellcraft/cast.ts`, the strike loop of
  `castCraftedAttack` (`ctx.emit(strikeLanded, ...)`): the event was the
  placeholder, nothing listened. `docs/SPINE.md` port 4 notes and
  `src/systems/world/README.md` listed both functions as not ported, to
  come "with the spells of the player (step 3)". A gap, not a rule decision.

The same gap set `flag:toll_brute_force` on every collector kill, spell or
not: nothing set `flag:toll_encounter_spell`.

### 16.3 The fix

`noteTollSpell` and `reactTollGolem` ported into `cast.ts` at the old call
points, as calls rather than listeners: an event is delivered after the
combat tick, which would put the condition after the collector's own turn
and after the strike's riders. Details in `src/systems/spellcraft/README.md`
"Toll collector fix". Tests: `tests/spellcraft.test.ts`, "the toll
collector reacts to spells".

### 16.4 John

Rack climbs, seconds of play. First: the first collector attempt and its
length; tries: collector attempts; band 1: floor 3 cleared at; KO: all
knockouts of the climb.

| Seed | Weapon | Old first | Old tries | Old band 1 | Old KO | Main first | Main tries | Main band 1 | Main KO | Fix first | Fix tries | Fix band 1 | Fix KO |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 42 | sword | won 34 | 1 | 1140 | 13 | won 29 | 1 | 1250 | 13 | won 29 | 1 | 962 | 8 |
| 42 | spear | won 28 | 1 | 725 | 2 | won 17 | 1 | 821 | 5 | won 19 | 1 | 891 | 6 |
| 42 | dagger | won 18 | 1 | 859 | 4 | lost 35 | 2 | 982 | 7 | lost 35 | 2 | 736 | 5 |
| 42 | hammer | won 18 | 1 | 876 | 5 | won 20 | 1 | 763 | 3 | won 20 | 1 | 797 | 4 |
| 42 | unarmed | won 38 | 1 | 647 | 1 | lost 32 | 2 | 847 | 6 | won 37 | 1 | 693 | 2 |
| 7 | sword | won 39 | 1 | 1063 | 11 | lost 33 | 3 | 1029 | 9 | won 31 | 1 | 990 | 9 |
| 7 | spear | won 27 | 1 | 730 | 3 | won 14 | 1 | 711 | 2 | won 15 | 1 | 702 | 3 |
| 7 | dagger | won 15 | 1 | 907 | 10 | lost 28 | 2 | 1037 | 8 | lost 30 | 2 | 909 | 9 |
| 7 | hammer | lost 33 | 2 | 852 | 4 | lost 30 | 2 | 784 | 3 | won 33 | 1 | 976 | 8 |
| 7 | unarmed | won 36 | 1 | 642 | 1 | won 23 | 1 | 812 | 2 | won 28 | 1 | 828 | 4 |
| | total | 1 lost | 11 | 8441 | 54 | 5 lost | 16 | 9036 | 58 | 2 lost | 12 | 8484 | 58 |

A wider sample, seeds 1 to 6 and 8 to 21, the same five weapons (100
climbs): first attempts lost, old 20, `main` 34, fix 24.

`npm run pacing` (the skipping John, no spell) prints the same tables as on
`main`. The outcome digests are unchanged: the skipping John never casts.

### 16.5 Left unexplained

Per seed the builds cannot match: the random stream differs from the first
spawn of a climb (seed 42, dagger: the first slime has 22 HP in the old
build, 21 in the rebuild), so every later roll differs. The two losses left
are both dagger climbs. In each the storerooms rolled no slime among the six
fights (the old seed 42 dagger climb met one: 170 ticks, about +1 STR, +1
DEX, +1 CON before the collector, maxHp 100 against 80), and the `on_fire`
rider of `fire` was resisted every cast. The storerooms table and the mercy
pick match the old code; the slime rate over the 10 climbs was 9 of 20 rolls
in the old build and 4 of 20 here, against an authored 25%. The 4-point gap
in the wider sample is inside its spread (about 4 for 100 climbs at 20 to
25%).

Hunting XP differs from floor 0 on (the old bestiary pays a discovery
bonus; the bestiary is not ported). Hunting raises loot and gold only, not
the fight.
## 17. Step 3: mutagens

Done 2026-11-18 on branch `step3-mutagens`. Design and the full account:
`src/systems/mutagens/README.md` (the inventory of old `main`, "Step 3
design", "Changed while building (step 3)", "Old rules ported as they are",
"Panel as built", "Left behind (as built)"). Additions in other folders:
`combat` ("Step 3 (mutagens) additions": `registerBody`, the body's blow),
`benches` ("Step 3 (the mutagens port)": the Culture Bench record and
`refines`).

The review branch `docs/mutagens-review` is not an ancestor of old `main`;
the monster genome plans in `docs/plans/` were never built. Neither is
ported. Through floor 6 the harvest can drop biomatter, the slime gene
(`slime_base_basic`), the mutations of about ten tags and the Vulnerability
Nuclease (`slime_zombie`); Slime Bounce is the one gene ability a player can
wear; the Vivarium holds the culture bench; histones have no source.

### 17.1 John

John's climbs changed: the harvest rolls the generator on every kill, as
the old build did (old `registerMutagenListeners`, a `kill` listener,
alpha default open). No John climb wears a gene or places a mutation; the
change is the generator stream alone. No other kill subscriber draws the
generator, so the draw sits where the old build drew it. Old: section 9.1.
Main: `main` at `d137ff9` (the smithing port); `ae69eb4` (section 16)
leaves these climbs unchanged, as the skipping John never casts. New: this
branch, rebased onto `ae69eb4`; the rebase changed no digest. Game time
per segment, m:ss, from the outcome digests (`npm run pacing` prints the
same tables).

| Floor | Old mean | Main 42 | Main 7 | Main 1234 | Main mean | New 42 | New 7 | New 1234 | New mean | New vs old |
|---|---|---|---|---|---|---|---|---|---|---|
| f1 vermin | 1:25 | 1:31 | 1:28 | 1:03 | 1:21 | 1:05 | 1:28 | 1:05 | 1:13 | -14% |
| f1 | 2:24 | 1:31 | 2:29 | 3:28 | 2:30 | 2:34 | 2:27 | 2:43 | 2:35 | +8% |
| f2 | 2:42 | 2:55 | 2:41 | 2:18 | 2:38 | 2:54 | 2:51 | 2:48 | 2:51 | +6% |
| f3 gate | 4:03 | 3:43 | 3:42 | 4:48 | 4:04 | 3:42 | 3:20 | 4:48 | 3:57 | -2% |
| f3 stairs | 1:17 | 1:17 | 1:16 | 1:16 | 1:16 | 1:15 | 1:15 | 1:21 | 1:17 | 0% |
| f3 | 0:30 | 0:52 | 0:47 | 1:48 | 1:09 | 1:20 | 0:49 | 0:51 | 1:00 | +100% |
| f4 | 7:06 | 5:34 | 10:22 | 8:35 | 8:10 | 7:22 | 4:35 | 5:29 | 5:49 | -18% |
| f5 gate | 0:03 | 0:04 | 0:04 | 0:04 | 0:04 | 0:04 | 0:04 | 0:04 | 0:04 | +33% |
| f5 | 1:03 | 1:31 | 0:39 | 0:37 | 0:56 | 0:40 | 1:04 | 1:35 | 1:06 | +5% |
| f6 gate | 3:44 | 3:21 | 3:21 | 3:09 | 3:17 | 4:15 | 4:26 | 4:00 | 4:14 | +13% |
| f6 | 0:18 | 0:35 | 1:15 | 0:17 | 0:42 | 1:36 | 0:18 | 0:21 | 0:45 | +150% |
| Total to the warchief | 24:35 | 22:54 | 28:04 | 27:22 | 26:07 | 26:46 | 22:37 | 25:04 | 24:49 | +1% |

Against the tolerance of section 9.1 (total within 15%, each segment over
two minutes of old mean within 35%): total +1% (main: +6%); the long
segments -18% to +13%. Boss segments are reported, not held. Knockouts over
the climb: 30, 20, 23 (main 21, 31, 25). Level at the warchief 9, 8, 9.
Gold earned 12,228, 10,482, 13,476. Boss tries floor 3: 3, 2, 2; warchief
6, 1, 1. Every climb ends in the first prestige (harvest 11 points each).
The segments move both ways by up to a third: the same climb on another
generator stream, no rule change.

`tests/john.test.ts` "the toll collector is a fight" counts the rack
climbs whose first attempt at the toll collector was lost, bound at most
half (5), unchanged. Before the section 16 fix this branch lost 6 (`main` 5,
old build 1); the port was held until the fix. After it:

| Rack climbs | Old build | `main` `ae69eb4` | This branch |
|---|---|---|---|
| Seeds 42 and 7, 10 climbs | 1 | 2 | 5 |
| Seeds 1 to 6 and 8 to 21, 100 climbs | 20 | 24 | 15 |

Branch losses on seeds 42 and 7: sword and hammer on 42; sword, spear and
unarmed on 7. The test passes at the bound. The wider sample, run with the
same script on both checkouts, is below `main` and the old build, so the 5
of 10 is the per-seed spread of a shifted generator stream (the harvest
draws), not a pacing change.

### 17.2 Offline budgets

Each run of 8 hours through `scripts/budget-runs.ts`, `main` (d137ff9, a
worktree) and this branch alternating, same hour, ms. Branch rounds 1 and 2
are before the two caches below; rounds 3 and 4 after.

| Run of 8 hours | `main` (3 rounds) | Branch, before the caches | Branch, final | Budget |
|---|---|---|---|---|
| No fight, no condition | 1,732 to 1,876 | 1,746 to 1,794 | 1,737 to 1,759 | 2,200 |
| A poison held | 6,167 to 6,614 | 6,406 to 6,427 | 6,207 to 6,437 | 8,250 |
| Floor 1 table sent to combat | 5,978 to 6,057 | 6,427 to 6,601 | 6,109 to 6,169 | 7,700 |
| Floor 6 Tunnels sent to combat | 11,626 to 12,120 | 12,424 to 12,741 | 12,113 to 12,333 | 14,850 |
| World: hunt, floor 4 Woods Edge | 11,980 to 12,401 | 13,047 to 13,321 | 12,562 to 13,187 | 14,300 |
| World: hunt, floor 6 Tunnels | 11,968 to 12,259 | 12,484 to 12,828 | 12,259 to 12,642 | 14,300 |

After the rebase onto `ae69eb4`: `main` (a worktree at `ae69eb4`) and this
branch alternating, 3 rounds each, same hour, ms. The machine ran slower
this hour than the hour above, both checkouts alike.

| Run of 8 hours | `main` `ae69eb4` | Branch, rebased | Budget |
|---|---|---|---|
| No fight, no condition | 1,815 to 1,914 | 1,731 to 1,804 | 2,200 |
| A poison held | 6,807 to 6,919 | 6,569 to 6,928 | 8,250 |
| Floor 1 table sent to combat | 6,331 to 6,511 | 6,241 to 6,557 | 7,700 |
| Floor 6 Tunnels sent to combat | 12,483 to 12,693 | 12,415 to 12,950 | 14,850 |
| World: hunt, floor 4 Woods Edge | 12,758 to 13,156 | 12,092 to 13,497 | 14,300 |
| World: hunt, floor 6 Tunnels | 12,400 to 12,816 | 12,731 to 13,153 | 14,300 |

Every budget holds; the budget projects of `npm run verify` pass. No tick
hook. What the port adds to a fight run: one harvest per kill (up to five
generator draws and mercy requests, a read of the loot stat), and per swing
the three body hooks of `combat` (re-type, sure swing, splash). The first
measurement was 3 to 10% over `main`; two caches took it to 0 to 6%: the
resolution is also kept by chromosome object (every edit stores a new
object, so the hooks do not build the string key on each swing), and what
a species can carry is kept by monster id (the old code filtered the
mutation table on every kill). Both caches leave every digest unchanged.
The digests change for the reason in 17.1 and are recorded again in their
own commit.

### 17.3 Browser check

Desktop width and 375 px, on the dev server already running on port 5600
from this checkout. Dev save edited from the forge page
(`ksgb:development:save` only: stood at the Vivarium, 300 biomatter, three
Fair slime genes, Fine Elastic, Fair Rime Edge, Fair Vigorous, Geneshaping
10; the save before the edit is at
`ksgb:development:save.before-mutagens-check`). Chromosome panel: wore the
Slime Gene from the centromere picker (capacity 10.0, settling 60 s, Slime
Bounce priced 98 = (60 + 9.7 armour) x 1.41 speed); placed Vigorous in
socket g: the Attacks card read "Delivers: Max HP: +18%" and the Character
panel's HP maximum went from 363 to 428 (x1.18), and back on Remove.
Culture Bench: refined two Fair slime genes into a Fine one (52 biomatter),
then Vigorous with Refine all and Stop. The bench card moved 2 px when the
run line emptied and when the Stop button appeared; both fixed (Stop is
always present, disabled without a run; the run line has a fixed height)
and sampled again with no change. No horizontal overflow at 375 px with the
picker open. No console errors.

Not verified in a browser: Slime Bounce and the Attacks arm in a live
fight (the pane was hidden, so the game did not tick; both are tested
headless in `tests/mutagens.test.ts`, "the body in a fight"), a kill
harvest by play, establishing an edge (no histones reachable), fusing (no
control, as old), the forge forms of the new registries.

After the rebase onto `ae69eb4`: the Chromosome panel opened again on port
5600 at desktop width and 375 px (body card, diagram, arm cards, bench
card), no horizontal overflow, no console errors. Not driven further: the
rebase touched no file of the panel.

### 17.4 Old rules ported as they are

Listed in the README. In short: the system and the kit start open; no
histone source; fusing has no player control; a stun takes `stun` off the
target's bar value though the texts say ticks; Slime Bounce keeps its own
type when the Attacks arm re-types the swing; the spill loop walks indices
taken before a spill kill; bare's base is six zero-valued attribute lines.

## 18. Step 3: psionic

Done 2026-11-19 on branch `step3-psionic`, from `main` at `5cef40a`.
Design and the full account: `src/systems/psionic/README.md` (the
inventory of old `main`, "Step 3 design", "Changed while building (step
3)", "Old rules ported as they are", "Left behind"). Additions in other
folders: `spellcraft/spec.ts` (`SchoolReads` gains `resolved`, so the
psionic reading can read the stat block for the gear bias) and
`spellcraft/index.ts` (the book's source text of a shape).

The old `docs/plans/psionic-overload.md` (status draft) was never built on
old `main`, nor any item of the old `PSIONIC.md` section 8; none is
ported. Through floor 6 the psionic school reaches no player: the
`flag:unlock_psionics` shutter is shut on a new save and nothing lifts it,
no teacher opens an axis or a tier, and the psionic slime stands on no
spot.

### 18.1 John

Unchanged. No climb shapes. Every outcome digest changed in the state hash
only (the slice `psionic`); tick, generator, kills, level, gold and every
John segment are equal, and the digests are recorded again in their own
commit. `npm run pacing` prints the same tables on this branch and on
`main` (`5cef40a`), wall clock aside.

The toll collector bound of `tests/john.test.ts`: rack climbs, seeds 42
and 7, first attempts lost 5 of 10 on `main` and 5 of 10 on this branch
(same script, same hour). The 100-climb sample was not run: the count did
not move.

### 18.2 Offline budgets

Each run of 8 hours through `scripts/budget-runs.ts`, `main` (5cef40a, a
worktree) and this branch alternating, two rounds, same hour, ms:

| Run of 8 hours | `main` | Step 3 psionic | Budget |
|---|---|---|---|
| No fight, no condition | 1,527 to 1,610 | 1,521 to 1,532 | 2,200 |
| A poison held | 5,139 to 5,229 | 5,131 to 5,203 | 8,250 |
| Floor 1 table sent to combat | 4,910 to 5,150 | 5,030 to 5,066 | 7,700 |
| Floor 6 Tunnels sent to combat | 9,065 to 9,320 | 9,434 to 9,449 | 14,850 |
| World: hunt, floor 4 Woods Edge | 9,089 to 9,232 | 9,307 to 9,316 | 14,300 |
| World: hunt, floor 6 Tunnels | 9,075 to 9,282 | 9,021 to 9,094 | 14,300 |

Every budget holds; `npm run verify` passes. The branch is within -3% to
+4% of `main`. The port adds no tick hook, no modifier source and no event
subscriber; a fight run never resolves a psionic spell. Not profiled.

### 18.3 Browser check

Desktop (800 and 1024 px) and 375 px, on the dev server (port 5600). Dev
save edited from the forge page (`ksgb:development:save` only: the shutter
flag, all eight axes open, tier 4, Psionics 40, Charisma 40; the save
before the edit is at `ksgb:development:save.before-psionic-check`).
Skipping the tutorial put the player at the Foot: the bench showed the
line naming the two tables. Walked to the Reading Hall. On the wheel: mass
8, speed 8, vitality 8 by clicking the outer rings; the preview read
Kinetic Rush (100% inward, haste x8.0 for 20 s, focus 7). Shape wrote it
into the grimoire (Shape then disabled, "in it already"); Memorise held it
as "Mind Rush". From the Arcane panel's book: Cast now; the Character
panel held Kinetic Haste at dose 8.0 from Kinetic Rush, and the spell read
"on cooldown". At 375 px: no horizontal overflow, the held shape refilled
the wheel, the Shape row did not move when the detail box, Clear and an
axis were clicked. No console errors. Found and fixed: a clicked wedge drew
the browser's focus box.

Not verified in a browser: a psionic spell cast in a live fight (tested
headless, "a working wider than the mind holding it never fires"), the
shut-shutter line (tested through the view), the forge forms of the new
registries.

### 18.4 Old rules ported as they are

Listed in the README. In short: the shutter is a panel shutter and nothing
lifts it; no teacher exists, so a new mind shapes force and reach only, at
tier 0; shaping does not check the spot; the tier gate reads tier 12 with
no bias while the bench preview reads the taught tier with the bias; the
daze chance reads raw grip; shaping pays no discovery bonus and bumps no
inscription counter; `foldCoherence` is read by nothing; the Arcane
panel's book row shows "0 mana" for a psionic spell.

## 19. Step 3: runecarving

Done 2026-11-20 on branch `step3-runecarving`, from `main` at `8ba256a`.
Design and the full account: `src/systems/runecarving/README.md` (the
inventory of old `main`, "Step 3 design", "Changed while building (step
3)", "Old rules ported as they are", "Panel as built", "Left behind").
Additions in other folders, each in its "Step 3 (the runecarving port)"
section: `items` (`CarvedRune`, `registerCarving`, `runeRiders`, the
requests `items/socket`, `items/unsocket`, `items/take-rune`, the event
`items/carvings-freed`), `combat` (every rider of a carving lands),
`benches` (the `runecarving` record, no owner).

The branch `docs/runecarving-review` (glyph design) is not an ancestor of
old `main` and is not ported. On old `main` a carve is instant (the panel
called `carveRune` once per click; no bench run). Through floor 6 no player
carves: `flag:unlock_runecarving` is shut and nothing lifts it, and no
source pays a runestone. The Rune Table stands at The Long Bench
(Threshold).

### 19.1 John

Unchanged. No climb carves or sockets. Every outcome digest changed in the
state hash only (the slice `runecarving`); tick, generator, kills, defeats,
level, gold and every John segment are equal, and the digests are recorded
again in their own commit. `npm run pacing` prints the same tables on this
branch and on `main` (`8ba256a`), wall clock aside.

The toll collector bound of `tests/john.test.ts`: rack climbs, seeds 42
and 7, first attempts lost 5 of 10 on `main` and 5 of 10 on this branch,
the same five climbs (42 sword, 42 hammer, 7 sword, 7 spear, 7 unarmed).
The 100-climb sample was not run: the count did not move.

### 19.2 Offline budgets

Each run of 8 hours through `scripts/budget-runs.ts`, this branch and
`main` (8ba256a, a worktree) alternating, two rounds, same hour, ms:

| Run of 8 hours | `main` | Step 3 runecarving | Budget |
|---|---|---|---|
| No fight, no condition | 1,558 to 1,913 | 1,554 to 1,627 | 2,200 |
| A poison held | 5,225 to 6,467 | 5,367 to 5,415 | 8,250 |
| Floor 1 table sent to combat | 5,323 to 6,101 | 5,109 to 5,141 | 7,700 |
| Floor 6 Tunnels sent to combat | 9,838 to 10,698 | 9,681 to 10,271 | 14,850 |
| World: hunt, floor 4 Woods Edge | 10,016 to 11,699 | 9,598 to 9,863 | 14,300 |
| World: hunt, floor 6 Tunnels | 9,913 to 11,015 | 9,492 to 9,674 | 14,300 |

Every budget holds; `npm run verify` passes. The branch is within the
spread of `main` on every run; `main`'s second round ran slower on every
run (the machine). The port adds no tick hook and no modifier source;
a socketed rune's modifiers ride `items/worn`, which every socket change of
a worn piece touches. What a fight run gains: the weapon rider loop calls
`runeRiders` per socketed rune (none socketed in these runs). Not
profiled.

### 19.3 Browser check

Desktop (1009 px) and 375 px, on the dev server (port 5600). Dev save
edited from the forge page (`ksgb:development:save` only: the shutter flag,
Runecarving 12, runestones Fair, Fine and Superb, charged and warm gel, a
raw sapphire, gold leaf, a Superb steel burin, an Iron Sword with two slots,
later an Apprentice's Ring with one slot; standing at The Long Bench; the
save before the edit is at `ksgb:development:save.before-runecarving-check`).
Laid out a Fine slab, Rune of the Edge, charged gel inlay, raw sapphire and
the burin: the preview read Stormbrand (crit +4.8%, the named bonus, +17.6%
as lightning) and split chance 2% (`(0.30 - 0.24) x (1 - 0.70)`); Carve made
it, emptied the spent stations and kept the cut and the tool. Socketed it
into the Iron Sword from the pack; it survived a save and a load. Carved a
Fair Rune of Warding, equipped the ring, socketed the rune into the worn
ring: the Character panel's HP maximum went from 50 to 62, and back to 50
on Remove, the rune back on the loose pile. No box of the panel moved while
picking stations or opening sockets. No horizontal overflow at 375 px with
the picker or the sockets open. No console errors.

Not verified in a browser: a split slab (tested headless), the lightning
and heat riders in a live fight (tested headless, "a carving with two
riders lands both on a hit in a fight"), the sale and discard buttons
(tested headless as commands), the shut-shutter line (tested through the
view), the forge forms of the new registries.

### 19.4 Old rules ported as they are

Listed in the README. In short: the shutter is a panel shutter and nothing
lifts it; a carve does not check the spot; the tool slot is not checked
against stock, so a command may name a tool not held; a pattern's grade is
ignored; the discipline's `ticks` is read by nothing; a carve bumps no craft
counter and no quest hears it; the success XP counts the tool and the cuts;
the split draws the generator even at 0%; a forged piece has no rune slots.

## 20. Step 3: Facet abilities (tentative)

Done 2026-11-20 on branch `step3-facet`, from `main` at `079e602`. Not
merged, not pushed. Merged into main and pushed later (main 6dbb821,
2026-12-04). The full account: `src/systems/facet/README.md`
(licensing, the switch, every line outside the folder, ported, left
behind, differences, old rules ported as they are).

User ruling 2026-11-20: Facet abilities are a tentative incorporation. The
port lives in `src/systems/facet` and is off by default; `?facet=on` or the
command `facet/switch` turns it on, and the switch is saved with the game.
Removal is deleting the folder, five test files, a fixture folder and the
install script, and reverting the lines the README lists (combat,
resources, attributes, consumables, `src/ui/panel.ts`, `src/ui/App.svelte`,
`.gitignore`, `package.json`, one test line).

The core is not in git (user, 2026-11-20). The FACET core comes from the
private Facet repository; this repository is public. It lives in
`src/systems/facet/core/`, which git ignores; `npm run facet:install --
<source>` copies it and checks it against `core.lock.json`
(docs/SETUP.md). `load.ts` loads it with `import.meta.glob`, so a checkout
without it builds, tests and runs with Facet abilities unavailable:
`?facet=on` answers "Facet core not installed" and stays off, and the
tests that need the core are skipped.

The core uses no `Math.random`, `Date` or `performance.now`. It keeps one
global with one installed host; the host reads and writes through the
context of the handler that called it, and re-attaches the documents when
the core is pointed at another slice object (a load, a new run, a second
kernel). With an ability held, a run split by a save and a load and a run
through catch-up end on the same state as the run in one piece
(`tests/facetReplay.test.ts`, five abilities).

Left behind: the combat statue rules (Basilisk Hide's statues do not
crumble, break, throw rocks or pay Chunks; Rubble and Stoneskin act only
through the Stone), Shadow Clone (old `systems/clones.ts`), the hold of
play while an evolution waits.

### 20.1 John

Off, unchanged. Every outcome digest changed in the state hash only (the
slice `facet`); tick, generator, kills, defeats, level, gold and every
John segment are equal, recorded again in their own commit. `npm run
pacing` prints the same tables on this branch and on `main` (`079e602`),
wall clock aside. The toll collector bound: rack climbs, seeds 42 and 7,
5 of 10 first attempts lost, the same five as on `main` (42 sword,
42 hammer, 7 sword, 7 spear, 7 unarmed).

On: John with one ability granted after the first tick
(`stopWhen`, a scratch script; not a test). Time to clear floor 6, seeds
42, 7, 1234:

| Ability | 42 | 7 | 1234 |
|---|---|---|---|
| None (`main`) | 0:26:46 | 0:22:37 | 0:25:04 |
| Little Moons | 0:22:00 | 0:21:46 | 0:21:14 |
| Bramble | 0:24:45 | 0:24:29 | 0:27:00 |
| Solar Charge | 0:26:50 | 0:25:45 | 0:26:15 |
| Zenkai | 0:24:01 | 0:22:16 | 0:21:25 |
| Calorie Burn | 0:26:46 | 0:22:37 | 0:25:04 |
| Weakest Weapon Master | 0:21:30 | 0:19:41 | 0:19:27 |
| Basilisk Hide | 0:26:39 | 0:26:11 | 0:24:57 |

Calorie Burn equals no ability: John eats nothing, and an empty store
burns nothing. Solar Charge opens at -15% damage and John climbs indoors
for long stretches.

### 20.2 Offline budgets

Measured on an idle machine after the core was taken out of git. An
earlier attempt the same day ran under a game holding 90% of the processor
and gave no usable numbers; it is not kept.

`npm run verify` passes with the core folder moved away (svelte-check;
unit 2,715 passed, 81 skipped, 159 todo; budget 4; budget-world 2; john
13; build) and with it back (unit 2,860 passed, 4 skipped, 159 todo; the
rest the same). The `budget` and `budget-world` projects pass on this
branch and on `main` (079e602, a worktree), two rounds each, alternating.

Each run of 8 hours through `scripts/budget-runs.ts`, same hour,
alternating, ms (branch with the core present, switch off):

| Run of 8 hours | `main` | Off | On | Budget |
|---|---|---|---|---|
| No fight, no condition | 1,463 / 1,461 | 1,486 / 1,492 | 3,809 (Solar Charge) | 2,200 |
| A poison held | 4,575 / 4,600 | 4,619 / 4,598 | - | 8,250 |
| Floor 1 table sent to combat | 4,538 / 4,463 | 4,617 / 4,728 | 5,517 (Little Moons) | 7,700 |
| Floor 6 Tunnels sent to combat | 8,120 / 8,130 | 8,201 / 8,363 | 9,563 (Little Moons) | 14,850 |
| World: hunt, floor 4 Woods Edge | 8,213 / 8,356 | 8,274 / 8,564 | 15,245 (Solar Charge) | 14,300 |
| World: hunt, floor 6 Tunnels | 8,067 / 8,243 | 8,178 / 8,480 | - | 14,300 |

Off, the branch is 0 to 3% slower than `main` on every run, inside every
budget. What it adds per tick: one early return in the `facet` tick, one
read of the facet slice per fight tick and per player bar fill, one per
blow on the player and one per attribute XP grant, the handlers of seven
events that return at their first line, and the fight-hook loops in
`runCombatTick` and the player phase. No modifier source.

On is not budgeted. Solar Charge more than doubles the idle run and passes
the world 4 budget (15,245 ms against 14,300): its clauses run each game
minute and move carrier statuses, which rebuild the player's stat block.
Not profiled.

### 20.3 Browser check

Desktop (1009 px) and 375 px, dev server 5600. Dev save backed up at
`ksgb:development:save.before-facet-check`. Off: no Ability entry, no
console error. `?facet=on`: the Ability tab is listed; the bank opens on
click; granted Little Moons, started a Forest Rat hunt from the Combat
panel: the fight's settled line read "🌙 Little Moons: strike x11, 15
damage". Granted Solar Charge: the charge bar, the Sun Blast button ("Not
ready."), the tier rows, the sunlight input; no horizontal overflow at
375 px. The Character panel's condition list stayed empty (carriers of
shown cells are hidden). "Switch Facet abilities off": the tab left the
navigation, the shell fell back to Character, the saved slice read
`{ on: false, docs: [] }` with no `fc_` status.

Not verified in a browser: Sun Blast fired (tested headless), the stance
row of Weakest Weapon Master and the cutoff of Calorie Burn (tested
headless as commands), the evolution window (the offer and the pick are
tested headless), the switch from `?facet=off`.

### 20.4 Old rules ported as they are

Listed in the README. In short: Calorie Burn's `defeat` as `dead` is a
death with knockout consequences and no document uses it; `itemUsed` fires
for any direct use, a recipe card included; `miracleCast` fires for any
divine cast with a deity in a fight; a stance with Power 0 does nothing; the
host keeps `spendPool` though no document spends.

## 21. Step 3 gap: super-attribute fusion

Done 2026-11-22 on branch `step3-superattrs`, from `main` at `ba2ff37`.
Not merged, not pushed. Merged into main and pushed later (main 6dbb821,
2026-12-04). The full account:
`src/systems/superattrs/README.md`.

The gap: the spine ported the sum of a fused pair (`fuseFact` and the
fusion read of the `stats` pipeline) with no system to state it, and step 3
ported no fusion. Port C4 found it (docs/CONTENT.md section 11.1): the old
John holds Dominion (Strength and Charisma fused) and the title Titan
Incarnate (Strength 100) by floor 14 on every seed, the new John held
neither, and his base damage at floor 14 was 93.9 against 168.0. He lost the
floor 15 dark room on two of six runs, and run 3 read +19.2% and +18.5%
against the 15% tolerance. C3's merchants floor 13, two convoys over the
old time on every seed, had the same cause.

What was ported:

- `superattrs` (new system): old `systems/superattrs.ts`,
  `data/superattrs.data.ts`, `text/superattrs.text.ts`, the fusion line of
  `text/log.text.ts`, `isFused` and `superFor` of `systems/attributes.ts`.
  Registries `superattrs` (3: Dominion, Force, Martial Prowess; written by
  the new `superattrs` job of `scripts/convert-content.mjs`) and
  `superattrs_text`. Slice version 1, `{ fused }` (the old `state.fused`);
  a new run starts with none, as the old prestige did. Source
  `superattrs/held`: `fuseFact` per fused pair, player only.
- The check, the old `checkSuperUnlocks`: event `superattrs/check`, emitted
  after `attributes/levelup`, `skills/levelup`, `skills/unlock` and
  `combat/kill`, the four old listeners, so it runs after the kill's
  `kills` bump. Not emitted once all three are fused. On a fusion: the id
  added and the source touched, `superattrs/unlocked` (the old
  `superattr:unlock`), `titles/check` (the old titles listener on
  `superattr:unlock`), the log line, and the counters `attr:<a>` and
  `attr:<b>` raised to the fused value (attribute achievements).
- No tick. No check on gold earned or on a load, though the brief named
  both: the old build had neither (a rule question answered by the old
  code). A condition met by gold alone fuses on the next kill or level-up,
  as before.
- UI: `superattrs/FusionReadout.svelte` (props only), mounted in the
  Character panel of `attributes` above the attribute list: the old
  Sidebar's fused chip (icon, name, value) and its tooltip (description,
  each component's effective value) as lines, with a "Formulas read" line
  while the attribute ceiling holds the value. No control, so the server
  render test checks what is drawn and sends nothing.
- Lines outside the folder: three in `attributes/CharacterPanel.svelte`
  (two imports, the view, the mount), one job in
  `scripts/convert-content.mjs`, the READMEs of `stats`, `titles` and
  `attributes`.
- Tests: `tests/superattrs.test.ts` ports 9 of the 11 old cases (left out:
  the 2 cases of the old save's own step from version 1; no importer) and
  adds 8 (Titan Incarnate on fusion, the log line, one fusion only, the
  stale check with a load and a new run, the content rule, the readout's
  three renders); `tests/worldContent.test.ts` gains the old lint case
  "super-attribute components and unlocks resolve"; `tests/john.test.ts`'s
  smoke case at 15 checks that Dominion is fused; the fixture
  `tests/fixtures/superattrs/v1.json`. The old pipeline cases
  (`attributes.test.ts` 67, `breakdown.test.ts` 146) were ported with the
  probe in the spine.

Old rules ported as they are: the log line prints the fused value
unformatted (`(140.12065987933198)`); the check runs on the four old
events only.

Differences from the old build (in the README): a title earned by the
fused value logs after the fusion line (the old synchronous bus logged it
before); the check reads the values after the kill's level XP (the old
listener ran before the level listener paid it); the Character panel keeps
the component rows, which carry the training bars; log kinds are not
styled.

### 21.1 John

`npm run pacing -- --through 15 [--side navy]`, seeds 42, 7 and 1234,
against the old build at `7c1267b` (the old repository, nothing edited), run
the same day; the fusion's tick from scratch scripts that add a listener to
each build's John (the old build's modules imported read-only). No wall on
any seed or side. Runs 1 and 2 and `f1-10 again` are unchanged from
docs/CONTENT.md sections 10.1 and 11.1: no climb fuses before floor 13 of
run 3.

When Dominion fuses (both builds: run 3, floor 13, the blockade; the last
condition to hold is Charisma 60; Titan Incarnate is earned on the same
tick in every run):

| Side | Build | Seed 42 | Seed 7 | Seed 1234 | Into floor 13 | Level | Kills | Strength fused |
|---|---|---|---|---|---|---|---|---|
| Merchants | Old | 2:22:03 | 2:18:04 | 2:05:31 | 0:53:03 / 0:55:04 / 0:42:31 | 38 / 38 / 37 | 2,294 / 2,299 / 1,943 | 132.2 / 132.2 / 131.1 |
| Merchants | New | 2:06:53 | 2:03:18 | 2:00:53 | 0:37:53 / 0:40:18 / 0:43:53 | 37 / 37 / 37 | 1,947 / 1,878 / 1,746 | 131.1 / 130.1 / 130.1 |
| Navy | Old | 2:15:31 | 2:10:49 | 2:00:12 | 0:52:31 / 0:53:49 / 0:37:12 | 38 / 38 / 37 | 2,064 / 2,028 / 1,796 | 132.2 / 132.2 / 131.1 |
| Navy | New | 2:08:18 | 1:56:18 | 2:05:47 | 0:33:18 / 0:39:18 / 0:36:47 | 37 / 37 / 37 | 1,925 / 1,633 / 1,779 | 131.1 / 130.1 / 131.1 |

Seed columns: game time from the start of run 3. At fusion: effective
Strength 69.7 to 71.7, Charisma 60.4 to 60.5 in both builds; gold earned
0.80 to 1.06 million (merchants) and 80,000 to 125,000 (navy). The new
John fuses 4 to 15 minutes of run 3 earlier on five of six runs (navy seed
1234: 5:35 later): his Charisma reaches 60 sooner, with fewer kills. Not
investigated: the Charisma training rate is not this port's.

Merchants (old at `7c1267b`; `main` is the rebuild before this port,
sections 10.1 and 11.1):

| Segment | Old | `main` | New | Old mean | New mean | Change | KO old | KO `main` | KO new |
|---|---|---|---|---|---|---|---|---|---|
| f11 | 0:12:18 / 0:07:24 / 0:07:00 | 0:06:27 / 0:05:47 / 0:03:38 | 0:06:27 / 0:05:47 / 0:03:38 | 0:08:54 | 0:05:17 | -40.6% | 6/4/3 | 1/2/3 | 1/2/3 |
| f12 | 0:30:00 / 0:36:00 / 0:30:00 | 0:30:00 / 0:30:00 / 0:24:00 | 0:30:00 / 0:30:00 / 0:24:00 | 0:32:00 | 0:28:00 | -12.5% | 8/10/7 | 8/5/12 | 8/5/12 |
| f13 | 1:30:00 / 1:42:00 / 1:30:00 | 1:42:00 / 1:54:00 / 1:42:00 | 1:36:00 / 1:48:00 / 1:36:00 | 1:34:00 | 1:40:00 | +6.4% | 6/9/12 | 10/14/14 | 6/9/10 |
| f14 (keeper) | 0:00:13 / 0:00:14 / 0:00:12 | 0:00:13 / 0:00:12 / 0:00:17 | 0:00:13 / 0:00:13 / 0:00:13 | 0:00:13 | 0:00:13 | | 0/0/0 | 0/0/0 | 0/0/0 |
| f15 | 0:00:21 / 0:00:25 / 0:00:23 | 0:00:27 / 0:00:27 / 1:13:32 | 0:00:23 / 0:00:22 / 0:00:22 | 0:00:23 | 0:00:22 | | 0/0/0 | 0/0/1 | 0/0/0 |
| Run 3 to f15 | 2:59:34 / 3:05:39 / 2:53:35 | 3:11:40 / 3:17:39 / 4:12:48 | 3:05:36 / 3:11:34 / 2:53:34 | 2:59:36 | 3:03:35 | +2.2% (`main` +19.2%) | | | |
| Floor 0 to f15 | 4:19:30 / 4:29:40 / 4:11:40 | 4:31:12 / 4:31:08 / 5:38:34 | 4:25:08 / 4:25:04 / 4:19:20 | 4:20:16 | 4:23:10 | +1.1% | | | |

`--side navy` (runs 1 and 2 and `f1-10 again` are the merchants' rows):

| Segment | Old | `main` | New | Old mean | New mean | Change | KO old | KO `main` | KO new |
|---|---|---|---|---|---|---|---|---|---|
| f11 | 0:06:18 / 0:07:24 / 0:07:00 | 0:06:27 / 0:05:47 / 0:03:38 | 0:06:27 / 0:05:47 / 0:03:38 | 0:06:54 | 0:05:17 | -23.3% | 3/6/6 | 4/4/3 | 4/4/3 |
| f12 | 0:30:00 / 0:30:00 / 0:30:00 | 0:36:00 / 0:24:00 / 0:36:00 | 0:36:00 / 0:24:00 / 0:36:00 | 0:30:00 | 0:32:00 | +6.7% | 13/16/12 | 11/9/19 | 11/9/19 |
| f13 | 1:36:00 / 1:30:00 / 1:36:00 | 1:42:00 / 1:36:00 / 1:30:00 | 1:36:00 / 1:36:00 / 1:30:00 | 1:34:00 | 1:34:00 | 0.0% | 14/15/11 | 16/20/15 | 9/15/10 |
| f14 (keeper) | 0:00:15 / 0:00:13 / 0:00:13 | 0:00:14 / 0:00:13 / 0:00:13 | 0:00:14 / 0:00:13 / 0:00:12 | 0:00:13 | 0:00:13 | | 0/0/0 | 0/0/0 | 0/0/0 |
| f15 | 0:00:23 / 0:00:23 / 0:00:22 | 1:13:33 / 0:00:26 / 0:00:29 | 0:00:26 / 0:00:23 / 0:00:21 | 0:00:22 | 0:00:24 | | 0/0/0 | 1/0/0 | 0/0/0 |
| Run 3 to f15 | 2:59:37 / 2:47:35 / 2:59:35 | 4:30:46 / 2:53:39 / 2:59:42 | 3:11:40 / 2:53:36 / 2:59:33 | 2:55:36 | 3:01:36 | +3.4% (`main` +18.5%) | | | |
| Floor 0 to f15 | 4:19:33 / 4:11:36 / 4:17:40 | - | 4:31:12 / 4:07:05 / 4:25:18 | 4:16:16 | 4:21:12 | +1.9% | | | |

Floor 15 boss tries: one, won, on every seed and side in both builds.

Against docs/CONTENT.md section 3.4:

- Run 3 is within 15% of the old mean on both sides: +2.2% and +3.4%.
- Floor 13 is within one convoy of the old time on every seed and side
  (merchants +6, +6, +6 minutes, before +12 on each; navy 0, +6, -6). C3's
  open floor 13 item is closed by this port. Knockouts there are now of the
  old order (merchants 6/9/10 against 6/9/12; navy 9/15/10 against
  14/15/11).
- Floor 12 is unchanged (no climb fuses before floor 13).
- Floor 15 is a boss segment, reported: no knockout on any seed or side, 21
  to 26 s against the old 21 to 25 s; no lockout.

Outcome digests recorded again in their own commit: every state hash (the
new slice), nothing else. No budget run fuses, and John's digest stops at
the first prestige.

### 21.2 Offline budgets

What the port adds to catch-up: no tick hook. One event
(`superattrs/check`) and its handler per kill, per attribute or skill
level-up and per skill unlock, while any super-attribute is unfused (in
every run measured, Force and Martial Prowess never fuse, so for the whole
game). The handler builds one condition reader and reads, per unfused
super-attribute, its first condition: an attribute from the cached stat
table. One modifier source, touched only on a fusion.

Against `main` (`ba2ff37`, a worktree), both
builds' modules in one process, alternating, ms (minimum / median). The
machine carried outside load all session (processor 54% at the start of
the first batch, 62% at the start of the speed batch, 82% after it; the
world runs took 13 to 19 s against about 8.5 s in port C4's session), so
the fixed budgets were not used as the measure (the parent session's
instruction).

| Run of 8 hours | Rounds | `main` | Branch | Median |
|---|---|---|---|---|
| No fight, no condition (first batch) | 15 | 1,988 / 2,057 | 2,086 / 2,126 | +69 (+3.4%) |
| World: hunt, floor 4 Woods Edge | 3 | 13,701 / 18,994 | 13,391 / 18,287 | -707 (-3.7%) |
| World: hunt, floor 6 Tunnels | 3 | 15,163 / 18,546 | 14,436 / 18,359 | -187 (-1.0%) |
| World: the roadstead | 3 | 14,644 / 16,958 | 17,158 / 17,286 | +328 (+1.9%) |

The speed project's four states (built by John in each build, then 8 hours
of catch-up asking the hold, as `catchUp` does) and the idle run, in one
process after both builds' climbs:

| State | Rounds | `main` | Branch | Median |
|---|---|---|---|---|
| Floor 1 hunting | 5 | 8,745 / 9,220 | 8,524 / 9,729 | +509 (+5.5%) |
| Floor 6 hunting | 5 | 18,513 / 20,056 | 18,528 / 19,435 | -621 (-3.1%) |
| Idle in town | 5 | 2,289 / 2,326 | 2,361 / 2,514 | +188 (+8.1%) |
| Floor 7 hunting | 5 | 12,241 / 12,846 | 12,420 / 12,686 | -160 (-1.2%) |
| Idle (budget run) | 15 | 2,084 / 2,164 | 2,110 / 2,174 | +10 (+0.5%) |

The first idle batch read the branch slower in 14 of 15 rounds (+53 to
+120 ms); the second read +10 ms. A third process ran the idle run on the
branch's code with four system lists and `main`, 9 rounds alternating
(processor at 62%): every system 1,921 / 1,949; without `superattrs` 1,927
/ 1,948; `superattrs` with no source 1,935 / 1,953; with no events 1,927 /
1,972; `main` 1,932 / 1,954. The system costs the idle run nothing
measurable there; the first batch's gap did not repeat. The town state's
+8.1% (minimum +72 ms, 3.1%) is not resolved at this load; the idle runs
it resembles show no cost. The fight states move both ways by 1 to 6%,
within the spread of their rounds.

`npm run verify` on the branch, exit 0 (processor at 29% at the start):
svelte-check 0 errors; unit 3,249 passed, 4 skipped, 157 todo; budget 4
(idle 1,770 ms of 2,420, poison 4,616 of 8,250, floor 1 5,393 of 7,700,
floor 6 9,290 of 14,850); budget-world 3 (floor 4 9,302, floor 6 9,580,
the roadstead 8,487, each of 14,300); speed (floor 1 48%, floor 6 77%,
town 62%, floor 7 57% of the limit, machine load 28 to 35%, yardstick 216
to 226 ms; kills as the old build's within 10%); john 14; build. The run
before it, at 54 to 62% load, failed two unit cases on vitest's 5 s
timeout (`combat.test.ts` the benchmark post, `practice.test.ts` the
Training Area dummies; both pass alone, 25 of 25 in their files), as the
parent session saw on `main` under the same load.

### 21.3 Browser check

Dev server 5600, desktop (1024 px) and 375 px. The dev save was backed up
at `ksgb:development:save.before-superattrs-check` and put back after; the
save used is kept as `ksgb:development:save.superattrs-roadstead`. Port
C3's roadstead save (run 3, floor 11's water, hunting) with Strength and
Charisma trained to 60 and `kills` at 499, loaded from the forge page with
`savedAt` an hour ahead (no catch-up). The 500th kill fused Dominion live:
the log read "👑 Fusion: Strength and Charisma merge into DOMINION
(187.61222220110025).", then "Title earned: Titan Incarnate" and "Honed Body
III". The Character panel showed the readout above the attributes (👑
Dominion 189.7, the description, Strength 95.9, Charisma 93.8) and both
component rows at 189.7. At 375 px the readout was 351 px wide, no line
cut, no horizontal overflow. No console error.

Not checked in a browser: the "Formulas read" line (the attribute ceiling
of Weakest Weapon Master holding a fused value; rendered on the server in
`tests/superattrs.test.ts`), Force and Martial Prowess.

### 21.4 Audit: old systems with no counterpart

Every module of the old `src/core/systems/` (90 files) checked against the
rebuild's sources, READMEs and docs. Modules with no counterpart that no
port of docs/CONTENT.md section 5 schedules (not ported here):

| Old module | Lines | What it is | State here |
|---|---|---|---|
| `training.ts` | 141 | The keeper of the Cages (after a won bout, heal to full and drop every damage-over-time condition while the six attributes total 30 or less) and the dare (offered after 8 wins at the spot; it holds play and banks bonus time while it waits for the answer) | The spot record keeps `healBetweenBouts` and `dare`, read by nothing; `tests/training.test.ts` has 10 `it.todo`. SPINE section 7.8 put it in step 3; no step 3 port took it. The dare's hold is a hold of play (K2 of docs/CONTENT.md section 4 is planned for port F only). |
| `practice.ts` (with `data/practice.data.ts`, 35) | 77 | The XP shaping of a practice fight (`practiceShare`, `practiceXp`, `practising`): skill and attribute XP cut while every standing enemy is training equipment | `isPracticeFight` is in `combat`; the shaping is not; `tests/practice.test.ts` has 12 `it.todo` ("step 3: practice shaping"). |
| `wuxin.ts` | 486 | The five-element cycle as a graph, structure only (no number, no game effect), with the sandbox `WuxinPanel.svelte` (1,230), behind the `wuxin` shutter | Nothing. |
| `music.ts` (with `data/music.data.ts`, 585) | 1,546 | Music | docs/REBUILD.md section 4 step 5 ("Last"), not in docs/CONTENT.md section 5. |

Scheduled in docs/CONTENT.md section 5: `royale.ts`, `royaleField.ts`,
`royaleMap.ts`, `royaleTerrain.ts`, `survivorGen.ts` (C5),
`weathersense.ts`, `chronosense.ts`, `skyValidation.ts` (W), `clones.ts`
(F). `searchValidation.ts` has no function here; its rules are tests in
`tests/worldContent.test.ts`. Every other module is named as ported in a
system's README or code, in whole or in the parts each README lists.

## 22. Step 3 gaps: training, practice shaping, wuxin

Done 2026-11-22 on branch `step3-gaps`, from `main` at `16804f3`. Not
merged, not pushed. Merged into main and pushed later (main 6dbb821,
2026-12-04). The three modules section 21.4 found with no
counterpart and no scheduled port, ported before port C5 so C5's John table
is not skewed. The full accounts: `src/systems/practice/README.md`,
`src/systems/training/README.md`, `src/systems/wuxin/README.md`.

What was ported:

- `practice` (new system): the shaping half of old `systems/practice.ts`
  (77) and `data/practice.data.ts` (35). `isPracticeFight`, the dropped
  `hunt` tag and the skipped level XP were ported with combat in the spine.
  The old scope was a module-level slot set around the combat tick, and the
  old bus paid every grant inside it. Here `combat` sends `practice/open` at
  the start of its tick when every standing enemy is passive; every payout
  that tick causes is delivered in the drain after the combat tick hook;
  `practice`'s own tick, order 11 (right after `combat` at 10, before
  `benches` at 15), closes it. `skills` (`addSkillXp` after the cap check,
  `bankLatentXp` at level 1) and `attributes` (`attributes/grant-xp`, before
  the XP router) call `practicePayout`, which reads this slice and asks
  `practice/xp` only while the scope is open. The clock (the old
  `CombatState.practiceAt`) is the slice `{ at }`, version 1, emptied by
  `practice/fight-started`, which `startEncounter` emits when the clock holds
  a stamp. It outlives the fight by one drain: the killing blow's payouts
  arrive after `combat` set `fight` to null and are still shaped, as the old
  synchronous payouts were.
- `training` (new system): old `systems/training.ts` (141), its five log
  lines, `DareModal.svelte` and the dare's lines of `Game`. The keeper on
  `combat/fight-won`; the dare's counters (`dare:<spot>:wins`,
  `dare:<spot>:pending`, `hold:dare`, `training:patched`, in counters as the
  old build kept them in stats; empty slice, version 1); the command
  `training/answer-dare`; the window as a modal overlay (`DareModal.svelte`
  passes the view to the props-only `DareReadout.svelte`).
  The hold of play, request K2, approved by the parent session on
  2026-11-22 (docs/KERNEL.md decision 36): a system field `playHold: {
  holds(ctx), held(ctx) }`; `kernel.tick()` asks it before each tick, and
  while the dare holds no system ticks, the tick number stays, and each
  held tick banks one bonus tick (`bonus/bank`), as the old `Game.tick` did.
  Commands and the view are not held, so the answer gets through and lifts
  the hold. The dare also declares `catchUpHold` (decision 35) with the same
  `holds`: catch-up stops on a waiting dare, or on one posed mid-way, and
  banks the rest, which is the bank the old catch-up reached tick by tick.
  `holds` answers from memory (one boolean for the last training slice
  object asked), written when a dare is posed or answered and read from the
  counters once after a load or a new run. One ask per tick: catch-up asks
  only the catch-up holds, then ticks through `tickAfterHolds`, which skips
  the play-hold ask; `defineSystem` refuses a play hold with no catch-up
  hold (the parent session's change).
- `wuxin` (new system): old `systems/wuxin.ts` (486, as `cycle.ts`), the
  `WuxinBond` and `WuxinConfig` types, `WuxinPanel.svelte` (1,230, as the
  panel and `sandbox.ts`, the panel's edits and lines as functions), and the
  `wuxin` shutter (`flag:unlock_wuxin`; the panel's `shown`). Old readers of
  the module: the panel and the navigation only; no effect, no data file, no
  forge entry. Empty slice, version 1; view `{ open }`. Nothing in play opens
  the shutter (the old debug panel did).
- Lines outside the three folders: the kernel (`system.ts` the field,
  `PlayHold` and the declaration check; `kernel.ts` the ask in `tick()` and
  `tickAfterHolds`; `runner.ts` the single ask with `hold`),
  `combat/engine.ts` (the open request, the clock's reset),
  `skills/index.ts` and `attributes/index.ts` (one call each to
  `practicePayout`),
  `world/defs.ts` (the help of `healBetweenBouts` and `dare`), the READMEs
  of `combat`, `skills`, `attributes`, `world` and `bonus`, docs/KERNEL.md
  (decision 36, sections 2, 4 and 8), docs/PERFORMANCE.md (section 6.4: the
  push model, later), docs/CONTENT.md (K2 in section 4, a line in 5.6).
- Tests: `tests/practice.test.ts` (the 13 old cases and 3 new),
  `tests/training.test.ts` (the 11 old cases and 12 new: the hold's cases,
  the keeper's lines, the answer's old rules, the window rendered and
  dispatched), `tests/wuxin.test.ts` (the 45 old cases unchanged and 8 new:
  the shutter, the slice, the panel rendered on the server with each
  control and the edits its clicks make), `tests/runner.test.ts` (8 kernel
  cases of the play hold on a toy system), fixtures
  `tests/fixtures/{practice,training,wuxin}/v1.json`. The old cases of the
  three files all run: no `it.todo` is left in them.

Old rules ported as they are (each README lists them):

- Training: accepting the dare away from the Cages reads as a pass (the
  hold lifts, the pass line, no fight); an answer with no dare waiting
  still clears a stray `hold:dare` before it returns its reason; the keeper
  heals after a forced win too (the dare's own fight included); the heal is
  for the derived max HP, not the pool's available max.
- Practice: XP paid outside the combat tick is not shaped though the fight
  is a practice fight (weather, bench work, a flask from the panel), and
  technique mastery reps and self-learning counters count in full (old
  docs/PRACTICE.md section 6).
- Wuxin: the clause table's arrow lists may leave the cycle illegal (two
  arrows onto one element, an arrow at itself); the problem list says so,
  while drawing on the graph displaces instead. The panel's cycle is lost
  when the panel closes.

Differences from the old build:

- Practice: the old save dropped a fight and its practice clock; the
  rebuild keeps a fight in the save, and so the clock.
- Training: handler order on `combat/fight-won` is system order (`ladder`,
  `training`, `knockout`, `sea`, `festival`, `facet`); the old bus ran the
  training listener before knockout, sea and the floor-clear check. The
  heal's status event reaches the conditions after the damage-over-time
  conditions were removed. The old step buttons have no counterpart.
- Wuxin: the readout follows the picked element only (the old one followed
  the pointer too: controls here answer clicks); Escape drops a pick or a
  drag (the old overlay stack also took the Android back button); fixed
  heights for the pick line, the readout, the verdict and the problem list;
  this build's colour tokens.

### 22.1 John

New John through floor 15 (`tests/john.ts`, `through: 15`, the merchants and
`side: 'navy'`), seeds 42, 7 and 1234, on the branch and on `main` (a
worktree at `16804f3`), and the old John at
`7c1267b` (the old repository, nothing edited; its modules imported read-only),
the same day, from scratch scripts that add a kill counter and a tally of
the ported features to each build's John. No wall on any seed or side. The
branch ran twice, before K2 and on the final code, with the same result.

Every segment of every run equals `main`'s on both sides and all three
seeds: the tick each segment closed on, knockouts, kills, levels, boss
tries and losses. No segment moved. Neither build uses any ported feature
on any seed or side: no fight against training equipment (the old build: 0
ticks in a practice fight; the branch: no fight started with a passive
monster, no `practice/fight-started`), no win at the Cages, no keeper's
line, no dare, the wuxin shutter shut.

Merchants (old at `7c1267b`; New is the branch, equal to `main`):

| Segment | Old | New | Old mean | New mean | Change | KO old | KO new | Kills old | Kills new |
|---|---|---|---|---|---|---|---|---|---|
| f1 vermin | 0:01:29 / 0:01:11 / 0:01:34 | 0:01:25 / 0:01:24 / 0:01:29 | 0:01:24 | 0:01:26 | +1.5% | 1/0/1 | 1/1/1 | 6/6/6 | 6/6/6 |
| f1 | 0:02:24 / 0:02:29 / 0:02:18 | 0:02:35 / 0:02:11 / 0:01:43 | 0:02:23 | 0:02:10 | -9.6% | 1/1/1 | 1/1/0 | 1/1/1 | 1/1/1 |
| f2 | 0:02:09 / 0:03:03 / 0:02:53 | 0:02:47 / 0:02:50 / 0:03:01 | 0:02:42 | 0:02:52 | +6.3% | 0/1/1 | 1/1/1 | 13/15/15 | 14/14/14 |
| f3 gate | 0:04:47 / 0:03:19 / 0:04:03 | 0:04:25 / 0:04:25 / 0:04:25 | 0:04:03 | 0:04:25 | +9.0% | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 |
| f3 stairs | 0:01:22 / 0:01:12 / 0:01:16 | 0:01:10 / 0:01:18 / 0:01:19 | 0:01:17 | 0:01:16 | -1.1% | 0/0/0 | 0/0/0 | 4/4/4 | 4/4/4 |
| f3 | 0:00:50 / 0:00:20 / 0:00:20 | 0:01:15 / 0:01:22 / 0:00:51 | 0:00:30 | 0:01:10 | +133.2% | 1/0/0 | 2/2/1 | 1/1/1 | 1/1/1 |
| f4 | 0:08:44 / 0:05:07 / 0:07:28 | 0:07:31 / 0:07:25 / 0:08:59 | 0:07:06 | 0:07:58 | +12.2% | 17/9/14 | 14/14/17 | 33/20/27 | 29/25/33 |
| f5 gate | 0:00:03 / 0:00:03 / 0:00:03 | 0:00:03 / 0:00:03 / 0:00:03 | 0:00:03 | 0:00:03 | +0.0% | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 |
| f5 | 0:01:00 / 0:01:32 / 0:00:38 | 0:01:26 / 0:01:00 / 0:00:40 | 0:01:03 | 0:01:02 | -2.6% | 1/2/0 | 2/1/0 | 1/1/1 | 1/1/1 |
| f6 gate | 0:03:38 / 0:04:17 / 0:03:18 | 0:03:17 / 0:03:55 / 0:03:02 | 0:03:44 | 0:03:25 | -8.7% | 5/7/4 | 4/6/4 | 26/26/26 | 26/26/26 |
| f6 | 0:00:15 / 0:00:19 / 0:00:21 | 0:00:20 / 0:00:34 / 0:00:20 | 0:00:18 | 0:00:25 | +35.5% | 0/0/0 | 1/2/0 | 1/1/1 | 1/1/1 |
| f1-6 again | 0:23:16 / 0:25:29 / 0:24:04 | 0:22:45 / 0:23:08 / 0:24:06 | 0:24:16 | 0:23:20 | -3.9% | 21/20/22 | 20/21/20 | 76/79/78 | 78/87/78 |
| f7 | 0:03:02 / 0:02:58 / 0:03:05 | 0:02:45 / 0:02:25 / 0:02:41 | 0:03:02 | 0:02:37 | -13.5% | 3/3/3 | 2/2/2 | 32/33/36 | 32/29/33 |
| f8 | 0:06:33 / 0:00:15 / 0:00:13 | 0:12:42 / 0:00:15 / 0:06:26 | 0:02:20 | 0:06:28 | +176.3% | 9/0/0 | 15/0/8 | 56/1/1 | 128/1/56 |
| f9 | 0:12:44 / 0:12:51 / 0:19:13 | 0:00:12 / 0:12:48 / 0:06:29 | 0:14:56 | 0:06:30 | -56.5% | 11/15/20 | 0/16/9 | 144/133/213 | 1/128/54 |
| f10 | 0:00:11 / 0:12:42 / 0:00:15 | 0:06:30 / 0:00:14 / 0:12:42 | 0:04:23 | 0:06:29 | +47.9% | 0/2/0 | 3/0/5 | 1/213/1 | 93/1/187 |
| f11 siege | 0:07:29 / 0:06:54 / 0:07:03 | 0:08:23 / 0:08:11 / 0:07:30 | 0:07:09 | 0:08:02 | +12.4% | 3/2/2 | 5/4/4 | 38/35/41 | 39/38/35 |
| f1-10 again | 0:46:42 / 0:39:36 / 0:46:00 | 0:52:33 / 0:47:13 / 0:49:22 | 0:44:06 | 0:49:43 | +12.7% | 47/36/35 | 42/46/48 | 304/256/366 | 419/311/333 |
| f11 | 0:12:18 / 0:07:24 / 0:07:00 | 0:06:27 / 0:05:47 / 0:03:38 | 0:08:54 | 0:05:17 | -40.6% | 6/4/3 | 1/2/3 | 179/99/96 | 105/83/42 |
| f12 | 0:30:00 / 0:36:00 / 0:30:00 | 0:30:00 / 0:30:00 / 0:24:00 | 0:32:00 | 0:28:00 | -12.5% | 8/10/7 | 8/5/12 | 559/662/555 | 545/571/393 |
| f13 | 1:30:00 / 1:42:00 / 1:30:00 | 1:36:00 / 1:48:00 / 1:36:00 | 1:34:00 | 1:40:00 | +6.4% | 6/9/12 | 6/9/10 | 2424/2743/2399 | 2694/3028/2582 |
| f14 (keeper) | 0:00:13 / 0:00:14 / 0:00:12 | 0:00:13 / 0:00:13 / 0:00:13 | 0:00:13 | 0:00:13 | -0.3% | 0/0/0 | 0/0/0 | 2/2/2 | 3/3/2 |
| f15 | 0:00:21 / 0:00:25 / 0:00:23 | 0:00:23 / 0:00:22 / 0:00:22 | 0:00:23 | 0:00:22 | -4.1% | 0/0/0 | 0/0/0 | 9/9/9 | 9/9/9 |
| Run 1 | 0:26:41 / 0:22:52 / 0:24:13 | 0:26:14 / 0:26:26 / 0:25:51 | 0:24:35 | 0:26:11 | +6.5% | | | | |
| Run 2 | 0:53:15 / 1:01:09 / 0:53:52 | 0:53:17 / 0:47:03 / 0:59:54 | 0:56:05 | 0:53:25 | -4.8% | | | | |
| Run 3 to f15 | 2:59:34 / 3:05:39 / 2:53:35 | 3:05:36 / 3:11:34 / 2:53:34 | 2:59:36 | 3:03:35 | +2.2% | | | | |
| Floor 0 to f15 | 4:19:30 / 4:29:40 / 4:11:40 | 4:25:08 / 4:25:04 / 4:19:20 | 4:20:16 | 4:23:10 | +1.1% | | | | |

`--side navy` (runs 1 and 2 and `f1-10 again` are the merchants' rows):

| Segment | Old | New | Old mean | New mean | Change | KO old | KO new | Kills old | Kills new |
|---|---|---|---|---|---|---|---|---|---|
| f11 | 0:06:18 / 0:07:24 / 0:07:00 | 0:06:27 / 0:05:47 / 0:03:38 | 0:06:54 | 0:05:17 | -23.3% | 3/6/6 | 4/4/3 | 87/81/84 | 90/76/42 |
| f12 | 0:30:00 / 0:30:00 / 0:30:00 | 0:36:00 / 0:24:00 / 0:36:00 | 0:30:00 | 0:32:00 | +6.7% | 13/16/12 | 11/9/19 | 517/506/528 | 662/418/600 |
| f13 | 1:36:00 / 1:30:00 / 1:36:00 | 1:36:00 / 1:36:00 / 1:30:00 | 1:34:00 | 1:34:00 | +0.0% | 14/15/11 | 9/15/10 | 2497/2271/2612 | 2641/2527/2410 |
| f14 (keeper) | 0:00:15 / 0:00:13 / 0:00:13 | 0:00:14 / 0:00:13 / 0:00:12 | 0:00:13 | 0:00:13 | -4.2% | 0/0/0 | 0/0/0 | 3/3/2 | 3/3/2 |
| f15 | 0:00:23 / 0:00:23 / 0:00:22 | 0:00:26 / 0:00:23 / 0:00:21 | 0:00:22 | 0:00:24 | +4.9% | 0/0/0 | 0/0/0 | 9/9/9 | 9/9/9 |
| Run 3 to f15 | 2:59:37 / 2:47:35 / 2:59:35 | 3:11:40 / 2:53:36 / 2:59:33 | 2:55:36 | 3:01:36 | +3.4% | | | | |
| Floor 0 to f15 | 4:19:33 / 4:11:36 / 4:17:40 | 4:31:12 / 4:07:05 / 4:25:18 | 4:16:16 | 4:21:12 | +1.9% | | | | |

Against docs/CONTENT.md section 3.4: run 3 is within 15% of the old mean on
both sides (+2.2% merchants, +3.4% navy); floors 12 and 13 within one convoy
of the old time on every seed and side; runs 1 and 2 are the tables of
sections 10.1 and 11.1, unchanged. The segment rows are those of docs/SPINE.md
section 21.1 and docs/CONTENT.md sections 10.1 and 11.1; kills per segment
are new here. (Floors 8 to 10 are played in the order `wards` gives, so a
seed's f8, f9 and f10 columns are not the same floor in both builds; their
sum is.)

Outcome digests recorded again in their own commit: every state hash (the
three new slices), nothing else.

### 22.2 Offline budgets

What the ports add to every tick: `practice`'s tick (order 11), which
reads one module slot and returns while no practice fight opened the scope;
in a fight, one `isPracticeFight` per combat tick (stops at the first
standing enemy that is not passive); per fight start, one read of the
practice clock. The dare's hold: one ask per tick, live in `kernel.tick()`
and in catch-up in `catchUpHeld`, each reading the training slice object to
check the kept boolean. No other slice is read per tick. `wuxin` and
`training` have no tick hook.

Against `main` (`16804f3`, a worktree), both
builds' modules in one process, alternating rounds. Wall time and processor
time of the process (`process.cpuUsage`; the median of the per-round
differences), because other programs loaded the machine through most of
the session (processor 93% at the start of the first batch below, 17 to 23%
during the fight and speed batches, 9% after).

The batch below ran before the last two kernel changes (the split of the
ask from the held path, and the single ask of catch-up). In that build the
play-hold check cost about 360 ns per tick in `kernel.tick()` itself, about
100 ms per 8 hours on every branch run; the runs of the final code are
cheaper by that. The parent session kept these rows and asked for the idle
rows again (below).

| Run of 8 hours | Rounds | `main` wall (min / median) | Branch wall (min / median) | Wall median | Processor, paired |
|---|---|---|---|---|---|
| No fight, no condition | 15 | 1,902 / 2,861 | 1,996 / 2,943 | +82 (+2.9%) | +172 (+6.8%) |
| A poison held | 15 | 5,422 / 8,338 | 5,150 / 8,285 | -53 (-0.6%) | +139 (+1.7%) |
| Floor 1 table sent to combat | 3 | 5,676 / 5,747 | 5,480 / 5,678 | -69 (-1.2%) | -47 (-0.7%) |
| Floor 6 Tunnels sent to combat | 3 | 9,459 / 9,688 | 9,181 / 9,446 | -242 (-2.5%) | -110 (-1.0%) |
| World: hunt, floor 4 Woods Edge | 3 | 9,708 / 9,813 | 9,540 / 9,678 | -135 (-1.4%) | -297 (-2.7%) |
| World: hunt, floor 6 Tunnels | 3 | 9,757 / 9,971 | 9,380 / 9,980 | +9 (+0.1%) | -63 (-0.6%) |
| World: the roadstead | 3 | 8,873 / 9,479 | 8,776 / 9,196 | -283 (-3.0%) | -360 (-3.5%) |

The speed project's four states (built by John in each build, then 8 hours
of catch-up asking the holds, as `catchUp` does) and the idle run, in one
process after both builds' climbs:

| State | Rounds | `main` wall (min / median) | Branch wall (min / median) | Wall median | Processor, paired |
|---|---|---|---|---|---|
| Floor 1 hunting | 5 | 6,215 / 6,527 | 6,297 / 6,509 | -18 (-0.3%) | +79 (+1.1%) |
| Floor 6 hunting | 5 | 11,027 / 12,403 | 11,101 / 12,702 | +299 (+2.4%) | +63 (+0.5%) |
| Idle in town | 5 | 1,947 / 2,097 | 2,046 / 2,225 | +128 (+6.1%) | +31 (+1.4%) |
| Floor 7 hunting | 5 | 7,524 / 8,318 | 7,631 / 8,962 | +644 (+7.7%) | +219 (+2.4%) |
| Idle (budget run) | 15 | 1,802 / 1,982 | 1,854 / 2,124 | +142 (+7.2%) | +141 (+6.7%) |

The idle rows again, on the final code (the ask split from the held path,
one ask per catch-up tick): the idle run's start, 8 hours through
`runHeadless`, live (`kernel.tick()` asks the play hold) and catch-up (with
`hold`: `catchUpHeld` asks, then `tickAfterHolds`), processor time, two
batches of 12 alternating rounds at 20 to 46% machine load. A third list,
the branch with the dare's two holds removed, separates the hold from the
rest of the port:

| Idle, 8 hours | `main` (min / median) | Branch (min / median) | Branch, paired | Earlier (before the single ask) | Branch without the holds, paired |
|---|---|---|---|---|---|
| Live, batch 1 | 1,719 / 1,812 | 1,750 / 1,844 | +17 (+0.9%) | +0.8 to +0.9% | -1 |
| Live, batch 2 | 1,641 / 1,765 | 1,688 / 1,797 | +46 (+2.6%) | | -1 |
| Catch-up, batch 1 | 1,733 / 1,860 | 1,797 / 1,891 | +31 (+1.7%) | +1.8 to +3.1% | -1 |
| Catch-up, batch 2 | 1,687 / 1,765 | 1,719 / 1,782 | +17 (+1.0%) | | 0 |

The rest of the port costs the idle run nothing measurable (the list
without the holds reads -1 to 0 ms against `main`); the hold's ask is the
cost, 0.9 to 2.6% live and 1.0 to 1.7% in catch-up. A profile of the idle
run (864,000 ticks) puts `dareHolds` at about 20 ns a tick and `practice`'s
closing tick under 3 ms in all. The fight rows above sit
within the spread of their rounds. If port F adds holders: the push model
of docs/PERFORMANCE.md section 6.4.

`npm run verify` on the final code, exit 0 (processor at 11% at the start
and the end): svelte-check 0 errors; unit 3,365 passed, 4 skipped, 137
todo; budget 4 (idle 1,816 ms of 2,420, poison 4,449 of 8,250, floor 1
5,559 of 7,700, floor 6 9,791 of 14,850); budget-world 3 (floor 4 9,570,
floor 6 10,030, the roadstead 10,039, each of 14,300); speed (floor 1 56%,
floor 6 88%, town 56%, floor 7 51% of the limit, machine load 23 to 29%,
yardstick 229 to 243 ms; kills as the old build's within 10%); john 14;
build. An earlier unit run at higher load failed `combat.test.ts` "the
benchmark post takes a beating" on vitest's 5 s timeout (5,240 ms); alone it
takes 2.3 to 2.4 s on both `main` and the branch.

### 22.3 Browser check

Dev server 5600, desktop (1024 px) and 375 px. The dev save was backed up
at `ksgb:development:save.before-step3gaps-check` and put back after; the
dare save used is kept as `ksgb:development:save.step3gaps-dare`. Saves
were edited from the forge page (the game page closed, so its save on
leaving could not overwrite the edit), with `savedAt` an hour ahead (no
catch-up).

- Wuxin: `flag:unlock_wuxin` set on the dev save; the navigation listed
  Wuxin between Provisions and Quests. At 1024 px: a click on seed picked it
  (the pick line and the readout, "charge 20%"), Hinders, a click on water
  drew seed's hinders arrow there and displaced stone's: the grammar read
  `seed → fire ⊣ water`, `stone → iron ⊣ ∅`, the verdict "Tempered". At
  375 px: the panel 351 px wide, no horizontal overflow, the graph scaled;
  a tap on fire and Sever cut `fire ⊣ iron`; the pick line kept its 57 px
  height through the pick.
- The dare: tutorial skipped, the player at the Cages with `hold:dare` and
  `dare:the_cages:pending` set. The window opened over the Character panel:
  the slime "Lv 16 · large, 1 size step above you", the keeper's words, HP,
  the bank. At 375 px the box was 351 px wide, both buttons 44 px high.
  Fight started the slime fight (lost at 10 HP, the defeat dialog after).
  With the hold (after K2): the kernel tick stayed at 631,266 for 30 s while
  the bank rose by about 10 ticks a second and HP did not regenerate; Flee
  closed the window, `hold:dare` went to 0 and the tick moved again.
- No console error in any step.

Not checked in a browser: the "Relaxed" readout lines and the sandbox
sliders (rendered on the server in `tests/wuxin.test.ts`), a drag with the
mouse on the graph (the click path was used), a dare posed by an eighth live
win at the Cages (posed by editing the counters), the keeper's patch lines.
