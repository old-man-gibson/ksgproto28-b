# items

The pack, the worn gear, the rune pile and the stronghold stash.

Port of: old `systems/equipment.ts` (`equipItem`, `unequipSlot`, `canEquip`,
`wearIfFree`, `itemValue`, `itemName`, `nextUid`), `systems/wield.ts`,
`systems/inventory.ts`, the item half of `systems/stash.ts`, `createItem`,
`grantRune`, `findItem`, `resolveRune` and the rune-slot roll of
`systems/runes.ts`, the equipment loop of `collectBaseMods` and
`equippedTags` of `systems/attributes.ts`, the size penalties of
`systems/derived.ts`, `data/items.data.ts`, the catalogue of
`data/runes.data.ts`, and `compareToWorn` of `ui/lib/gearCompare.ts`.

## Files

| File | Holds |
|---|---|
| `defs.ts` | Schemas and types: items, affixes, runes, slots, sizes. `itemDefOf`, `itemName`, `itemValue`, `resolveRune`. |
| `wield.ts` | Hand and size rules, as pure functions on the equipment map and the grant set. |
| `runeslots.ts` | Rune-slot size class, ceiling and roll. |
| `inventory.ts` | Categories, rarity, stacking, sorting. Pure. |
| `compare.ts` | What a piece gives in a slot, and the difference from the worn piece. Pure. |
| `format.ts` | `describeMod`, `fmt`, `pct`, `condText`. |
| `index.ts` | The slice, commands, requests, the stat source, the view. |

## Slice

```
{ uidCounter, inventory: ItemInstance[], equipment: { <slot>: ItemInstance },
  runes: { <rune id>: count }, stash: ItemInstance[], bearer: { grants, size } }
```

An instance is `{ uid, defId, affix?, slots?, runes?, size? }`. `affix` is a
copy of the name and modifiers, as in the old build. A new character holds
the rusty sword (uid 1, one rune slot) in the pack, not equipped.

## Rules

- Slots: `weapon`, `offhand`, `hand3` to `hand6`, `head`, `chest`, `hands`,
  `legs`, `feet`, `back`, `accessory`. `HAND_SLOTS` are the first six.
- `wieldScale(def, slot)`: 1 where a piece belongs. A one-handed weapon in an
  off hand gives 60%. An off-hand piece in the main hand gives 75%, or 100%
  when it has a `mainHand` bonus. A two-hander goes in no off hand.
- Hands are a budget. A body has `2 + arms:+N` arms. A two-hander costs two
  arms, or one with `onehand:*`, `onehand:<tag>`, or in a grip the mind holds
  (`telekinetic:N`: the last N grips). On equip, the piece in the target slot
  comes off, then held pieces in hand order until the newcomer fits.
- Requirements are conditions (`canEquip`), read with the condition reader of
  the player: effective attributes and held skills.
- Size: armour gives `1 - 0.65 x steps` of itself, in either direction, never
  under 0. A weapon too big costs 18% attack speed per step; skill forgives
  5% of that per 10 levels of the governing weapon skill, up to 90% (50% for a
  two-hander or an off-hand piece). A weapon too small costs 22% damage per
  step, at most 90%.
- A hand bonus (`mainHand`, `offHand`) is never scaled, counts only in the
  hand it names (`weapon` and `offhand`), and with `pairedWith` only while
  the other of those two hands holds an item with that tag.
- Rune slots are rolled at generation by size class (`SLOT_WEIGHTS`). Rarity
  is not declared: an affix counts 2, each slot 1; 1 uncommon, 3 rare, 5
  epic. Value: base x 1.5 with an affix x (1 + 0.3 per slot).

## Commands

| Command | Effect |
|---|---|
| `items/equip` `{ uid, slot? }` | Equips from the pack into `slot`, default the slot of the item. Logs. |
| `items/unequip` `{ slot }` | Moves the piece to the pack. |
| `items/take-from-stash` `{ index }` | Moves a kept item to the pack under a new uid. Logs. |

## Requests

| Request | Answer |
|---|---|
| `items/grant` `{ defId, size?, affixChance? }` | Mints an item into the pack. A copy of it. Draws: slots, then the affix chance when given, then the affix when it lands. |
| `items/wear-if-free` `{ slot, item }` | Places the item when the slot is empty, the requirements hold, the body has the hand and the arms budget has room. Whether it was placed. |
| `items/grant-rune` `{ id, qty?, silent? }` | Adds to the rune pile. Logs unless `silent`. |
| `items/stash` `{ item }` | Puts a keep-marked item in the stash. `false` for any other. |
| `items/set-bearer` `{ grants, size }` | States the body that wears the gear. |
| `items/take-weapon` | Takes the wielded weapon out of the hand, for a martial weapon state (grounded, impaled, sheathed). The instance, or null with an empty hand. Step 3. |
| `items/give-back` `{ item }` | Hands a weapon back: to the weapon hand when it is empty, else to the pack, with no requirement check (old `reclaim` of `systems/martial.ts`). `'hand'` or `'pack'`. Step 3. |
| `items/drop-worn` `{ slot }` | Takes a worn item off into the pack, for a caller that needs the outcome in its own handler (spine port 4: a jolt in a fight makes the bearer drop the weapon). The name of the item's definition, or null when the slot was empty. |

## Modifier source

`items/worn`, player only, `dependsOn: ['skills/effects']` (the oversize
forgiveness reads skill levels). It returns:

- `wieldTagFact(tag)` per tag of every worn piece and `armedFact()` when the
  weapon slot is filled. The condition kind `equippedTag` reads these: this is
  the fact the counters port left to this one.
- Per worn piece, scaled by `wieldScale x sizeFit`: the item modifiers
  (origin `item`), the affix modifiers (`affix`), the modifiers of each
  socketed catalogue rune for the context of the item (`rune`). Each carries
  the slot in its origin, which status damping selects by.
- The hand bonus, unscaled (origin `handBonus`).
- The oversize and undersize penalties, as `attackSpeed` and `damage` mult
  modifiers labelled "Oversized by N steps" and "Undersized by N steps".

Touched by every command and request that changes `equipment` or `bearer`.

## Reads

`itemDefOf`, `findItem`, `weaponDef` (bonus damage and damage type of the
held weapon, for combat), `canEquip`, `grantsOf`, `wielderRank`,
`keepMarked`, `carriedStash(state, elsewhere)`, `handSwingShare`,
`floatShare`, `floatingSlots`, `telekineticGrip`, `twoHandedWeapon`,
`handTakenBy`, `arrangeInventory`, `compareToWorn`, `runeSlotLine`,
`runesOpenIn` (the rune shutter off the counters), `itemFacts` (a row's
facts).

## View

`slots`: one row per slot the body has, filled or not, in slot order, so the
equipment list keeps its length. `inventory`: one row per pack item with
name, emoji `icon`, `art` (an icon name; the files are bought art and are not
in this repository, so a panel shows the emoji), `canEquip`, `requires`, and
per slot it may take the wield note and the comparison with the worn piece
(without the rune-slot line), the affix it carries (name and modifiers),
and `lent` (the festival lends it for an attempt; read only while one holds).
A slot row says whether the mind holds the grip (`floats`). `runes`,
`stash`, `arms`, `grants` (the body's capability grants).

## Panel

UI port U5 ported the old Equipment panel (`panels/EquipmentPanel.svelte`).
`panel.ts` declares the equipment panel (`EquipmentPanel.svelte`): a tile
per slot the body has (`ItemCell.svelte`); a worn piece opens its window
(`ItemTitle.svelte`, `ItemDetail.svelte`: description, wield and fit, hand
bonuses, modifiers, the on-hit rider, requirements, rune slots to fill or
empty) with Unequip, Swap and Move to the other hand; an empty slot opens
the pack pieces that fit it with their difference from the worn piece
(`SlotPicker.svelte`). `Pack.svelte`, mounted by the inventory panel of the
`materials` folder, is the pack grid: sort, stacking, selection with filter
chips, a stack's window with the comparison, Equip per hand, Sell and Sell
all, and the spare marks. Words they share: `itemUi.ts`.

Spare marks (`spares.ts`, the old `gearCompare.ts`): `beats`, `findSpares`,
`spareCount`, `isSpareStack`, `tallySpares`, `spareLot`, over items as the
views publish them (`spareMarks.ts` `spareInputOf`: the pack and worn rows,
`grants`, the rune shutter, the rows' `lent`, the martial view's
`sheathedItem` and, since UI port U6, its `loadoutUids`). A sale of gear
that cannot roll better takes a second press (the old build asked with a
confirm dialog).

## Content

- `items`: 47 records, the whole old registry except the generated
  `forged:<class>` stubs.
- `affixes`: 5 records. The old list had no ids; the id is the name in lower
  case. List order is the order the drop code indexes.
- `runes`: the 11 catalogue runes. `effects` is a list with a `context`
  field; the old literal was a map. `techniqueMods.technique`, `exitTo` and
  `grantsFork` are plain strings until the martial registries exist.
- `items_text`: the log templates.

Converted with `node scripts/convert-content.mjs items affixes runes`.

## Skip reasons

- `items/equip`: `item <uid> is not in the pack`; `item "<defId>" has no
  definition`; `requirements not met for <name>: <requirements>` (also a
  log line, as in the old build); `<name> cannot go in the slot "<slot>"`
  (also a log line).
- `items/unequip`: `nothing is worn in the slot "<slot>"`.
- `items/take-from-stash`: `the stash holds no item at index <n>`; `the
  stash is shut during a festival attempt`.

## Plug points for later ports

| Old read | Where the later port plugs in |
|---|---|
| Forged items (`assembly.ts` `forgedDef`, `forgeKey`) | Done: step 3 smithing (below). |
| Carved runes (`runes.ts` `composeCarved`, `runeRefKey`) | `resolveRune` and `runeRefKey` in `defs.ts`. `RuneRef` is a catalogue id today. |
| Socketing, rune sale, rune bonus damage and technique changes | Runecarving. The pile (`runes`) and the catalogue exist; nothing reads the pile. |
| Body grants and size (`mutagens.ts` `bearerGrants`, `playerSizeRank`) | The `items/set-bearer` request. The mutagens port calls it when the body changes. Until then the body has two arms and is medium. |
| Festival door (`festivalRules.ts` `festivalHolds`) | The named fact `festivalHolds`. While it is above 0 the stash is shut. |
| Sheathed blade, items a fight holds, items the festival door holds (`carriedStash`) | The `elsewhere` argument of `carriedStash`. The prestige port passes them. |
| Weapon oils (`state.coating`) | Not read by any old item rule. The alchemy port owns the coating and its source. |
| Combat styles | Not read by any old item rule. A style that needs a tag reads `hasWieldTag`. |
| Monster tag names in "vs" modifier text | `describeMod` prints the tag id. |
| Dropping the weapon under a condition (`dropWeaponBelow`, old `combat.ts:3645`) | Filled by spine port 4: the request `items/drop-worn`, made by `combat` from the player's bar damage. |

## Left behind

- Spare marks (`beats`, `findSpares`, `tallySpares` of the old UI file
  `gearCompare.ts`): the Sell spares toolbar, UI step.

## Spine port 7

- `items/sell { uids }` (old `sellItems`): one log line for the lot,
  `gold/add` earned, socketed runes back to the pile. `sellPrice(item,
  goldGain)` is exported; every pack row carries `sell`.
- `items/equip-now { uid, slot? }`: the equip of the command as a request,
  for the weapon rack of floor 0.
- `newRun`: the stash a prestige keeps (`carriedStash` of the old run).
- `items` now imports `gold`.
- Festival tokens of the stash (`stashToken`, `spendToken`,
  `tokenTechniques`) and `applyFestivalLegacy`: the festival.
- Loadouts (`state.loadouts`): not part of the listed files; martial's since
  UI port U6 (`martial/save-loadout`), which re-equips through
  `items/equip-now`.
- The forged class stubs of the item registry: done by the smithing port (below).
- Rune patterns, adornments and named runes: runecarving.

## Old rules ported as they are

- `items/equip` with a named hand does not check that the body has that
  hand. A one-handed weapon equipped into `hand3` on a two-armed body is
  accepted, and other hands give way until the arms budget fits. The old
  panel never offered such a slot (`allowedSlots`); `wearIfFree` does check.
  The view lists a hand past the arms of the body when it holds something.
- A hand bonus counts only in `weapon` and `offhand`, never in `hand3` to
  `hand6`, and its pairing looks only at the other of those two.
- The oversize label prints the fractional step count after forgiveness
  ("Oversized by 1.9 steps").
- `sizeFit` returns 1 for anything in the `weapon` slot, a shield forced
  into the main hand included.
- An item whose definition is missing can sit in the pack and cannot be
  equipped.

## Step 3 (the alchemy port)

- Weapon oils: the coating lives in the `alchemy` slice with the uid of
  the weapon it was worked into. It rides only that weapon; `items` is
  unchanged.

## Step 3 (the smithing port)

- `ItemInstance.forged?: { parts, q }` (old `ForgedSpec`): a piece built at
  the anvil. `defId` is the class stub `forged:<class>`.
- `registerForging(hooks, stubs)`, called by `smithing` at module load: the
  derived definition (`defOf`), the forge key (`keyOf`), the exemplar of a
  stub id (`exemplarOf`), and the 44 `forged:<class>` stubs, which go into
  `ITEMS` as the old registry generated them (no numbers). `ITEM_LIST` and
  the `items` registry do not hold them.
- `itemDefOf`: a forged item's definition comes from `defOf`. `itemValue`:
  a forged item is worth its definition's value, no affix or slot
  multiplier. `stackKey`: `|<forge key>` appended for a forged item.
- `items/grant` of a `forged:<class>` id mints the class exemplar at Fair,
  no rune slots, medium (old `createItem`). New request
  `items/grant-forged { defId, spec }`: the anvil's piece.
- Pack rows carry `forged`, so `itemDefOf` and `stackKey` read a row as
  they read an instance.
- No change to `items/worn`: it reads `itemDefOf`. No command edits a worn
  piece's parts, so the old `forgeKey` entry of `modFingerprint` has no
  counterpart.

## Step 3 (the runecarving port)

- `RuneRef` is `string | CarvedRune` (old shape: `patterns`, `stone`,
  `adornments`). `registerCarving({ compose, key })`, called by
  `runecarving` at module load: `resolveRune` composes a carving through it
  and `runeRefKey` keys it. Without the hooks a carving is the inert Worn
  Rune. `isCarved`.
- The rune effect type: riders are one `RuneRider` or a list
  (`runeRiders`, old `runeRiders`). Authored runes keep one.
- Requests `items/socket { uid, ref }` (a catalogue ref is taken from the
  pile; a carving is placed as given), `items/unsocket { uid, index }` (a
  catalogue rune back on the pile; the ref answered), `items/take-rune {
  id, all? }`. Each touches `items/worn` when the item is worn.
- `items/sell`: a sold item's carvings go out in the event
  `items/carvings-freed`; `runecarving` puts them on its pile.
- No slice shape change of version 1: `runes` entries may now be objects.

## Step 4 port C4

- `items/grant` takes `plain` (the rune slots are rolled, one draw, and
  dropped: the festival's issued weapon, old `{ ...createItem(), slots: 0,
  runes: [] }`) and `stash` (minted into the stronghold stash, a
  keep-marked piece only: a festival token's regalia).
- `items/hold`: takes the worn gear and the pack off the player (the
  festival's door). `items/return { held, lent, extra }`: the lent uids
  are taken back from the slots and the pack; each held piece goes back
  into its slot when it is empty and the piece fits (`wearIfFree`, the
  same rule as the request), else into the pack; the pack becomes the held
  pack, the pieces with no slot, `extra` (a held sheathed blade with its
  sheath taken), then what the attempt put in it. Answers the pieces sent
  to the pack and the weapon in hand.
- `items/sell` refuses a lent item: the named fact `festivalLent:<uid>`
  (`festivalLentFact`), which the festival states for the issued weapon.
  A log line per refused uid, as the old `sellItems`; a sale of lent items
  only is skipped with `the festival lends those items for the attempt:
  they cannot be sold`.

## Step 4 port C5

- `items/grant` takes `wear` (a slot): the minted piece is put on in that
  slot when the slot is free and the piece fits (the rules of
  `items/wear-if-free`), else it goes to the pack. A royale cache's lent
  piece (old `takeCache`: a plain copy, `wearIfFree` in its slot, else the
  pack). The festival takes the issued weapon out of the hand first with
  `items/take-weapon` when a lent weapon of its family is to take the
  hand, and gives it back with `items/give-back` (to the pack when the
  lent one is in the hand, else to the hand), the old `takesTheHand`.

## UI port U5b

- `wield.ts`: `floatShare` (the floating grips over the grips holding
  something; the complement of `handSwingShare`), `telekineticGrip(wisdom)`
  (1 + 0.5 x Wisdom / (Wisdom + 120)) and its constants, `isTelekineticGrant`.
  The old `floatShare` and `telekineticGrip` of `combat.ts`; combat reads
  them for the floating strike (combat README "UI port U5b").
- The floating weapon slot (old `panels/EquipmentPanel.svelte`): a slot row
  carries `floats`; an empty grip the mind holds draws a dotted accent
  border and the floating mark (`FLOATING_SLOT_ART`, the emoji without the
  licensed folder); its picker says what the slot is with the grip (the
  old empty slot's card, opened there by the click: no hover); a worn
  piece's window has the old "Not held" line with the grip. The grip reads
  the stats view's formula Wisdom.
- The view under kernel decision 38: the rows carry no `facts` (no panel
  read the pack's and the worn rows'; the stash readout builds a kept
  item's facts with `itemFacts(row, runesOpen)`), and the view no longer
  reads the counters slice: `runesOpen` left the view, and the panels read
  the shutter off the counters view (`runesOpenIn`, the same `hasFlag`
  rule). The comparison in a row's options has no rune-slot line; the
  panels add `runeSlotLine` while the shutter is open (`itemUi.ts`
  `compareLines`), after the stat lines as before. A change of the
  counters (every kill and swing) no longer builds the items view.

## UI port U6

- Spare marks never mark a piece a saved loadout names, and such a piece
  beats worse copies and holds a hand (the old `loadoutUids`):
  `spareInputOf(view, sheathed, runesOpen, named)` takes the martial
  view's `loadoutUids`, which the Pack and the slot picker pass. The array
  is the same object while the shelf is unchanged, so the marks rerun with
  the pack and the shelf only.


## UI port U11

Dev-only commands for the debug panel (`src/ui/DebugPanel.svelte`, the old
`panels/DebugPanel.svelte`). Each handler refuses first in a production
build (`import.meta.env.PROD`); `tests/debugTools.test.ts` reads that from
the source, because vitest folds the flag to false.

| Command | Effect | Skip reasons |
|---|---|---|
| `items/debug-give { defIds, qty, affix, slots }` | `qty` of each item into the pack (the old panel's `giveAllItems`, `giveAllItemsLoaded`, `giveChosenItem`). A forged exemplar is made as `items/grant` makes it; other items roll their rune slots. `affix`: an affix id, `'roll'` for one drawn from the affix list, `null` for none. `slots`: the rune slots of every item, emptied; `null` keeps the roll. | refused in a production build; `no item has the id "<id>"`; `a whole number of items, 1 or more, not <n>`; `no affix has the id "<id>"`; `a whole number of rune slots, 0 or more, not <n>` |
| `items/debug-give-runes { ids, qty, silent }` | `qty` of each rune onto the pile (the old `giveRune`, `giveAllRunes`). `silent` writes no log line. | refused in a production build; `no rune has the id "<id>"`; `a whole number of runes, 1 or more, not <n>` |

`mintItem` (one item as `items/grant` makes it) and `addRunes` (the pile and
its log line, as `grantRune` wrote them) are taken out of those two paths
for the debug commands to share. `items/grant` and `grantRune` behave as
before.
