# shops

Buying at a person's counter. Port of the old `systems/shops.ts`. Selling is
the other half of the counter and lives with the goods: `items/sell`,
`materials/sell`, `materials/sell-batch`. Spine port 7; design in
`docs/SPINE.md` section 8.

Imports: `counters`, `gold`, `items`, `log`, `materials`, `npcs`, `skills`,
`stats`, `world`. Panel "Shop": every counter at the spot. Sell buttons are
in the pack and the material list of the Inventory panel.

## Panel (UI port U7c)

The counter of the old `panels/LocationPanel.svelte` (lines 496 to 679):

- The head: the shop's name, the person, "known customer" or "stranger
  prices — say hello", the gold on you; 🤝 Say hello while not greeted
  (`npcs/talk`).
- A card per ware (`ShopPanel.svelte`): the icon, the name, "have n" (the
  line keeps its height at 0), the facts (`wares.ts` `wareFacts`: an
  item's slot, "—" for quality and, while runecarving is open, its rune slot
  range; a graded material's grade), the price, Buy, and ×5 on a material
  that teaches no recipe (`offersFive`). Buy and ×5 are off while the purse
  holds less than one unit, the reason as their title. The card dims then.
- The ware window (`WareWindow.svelte`), from a click on the card's upper
  part: an item's text, slot, wield, quality, "rune slots n–m (rolled on
  purchase)", stats ("No modifiers."), on-hit damage, hands, requirements
  (✔ or 🔒), tags; a material's text, "(sold at this grade only)", "On use"
  (restores, grants, cures, cooldown), tags; the price line with the gold on
  you and the count held, Buy, and ×5 as on the card. It reads the live
  shelf.
- The count held (`wareHeld`, the old `heldOf`) is read from the items view
  (the pack) and the materials view; the runecarving shutter from the
  counters view.
- View: each line carries `quality` (the grade a graded material is sold
  at, else null) and `met` (whether an item's requirements hold, null when
  it has none; the condition reader is made only for such a line).
- ×5 stands only on a material that teaches no recipe, as on the old card
  and in the old window (old `panels/LocationPanel.svelte` 540 and 672); an
  item and a recipe card have Buy alone. The first U7c commits kept step 2's
  Buy 5 on every line for the user to confirm; the user chose the old rule
  (`docs/UI.md`, U7c). `shops/buy` still takes any quantity.

## Slice

Version 1, empty. Nothing about a shop is saved: stock is data, prices are
derived, the discount is the `met:` counter.

## Prices

- Asking price: `price`, else `ceil(value x BUY_MARKUP)` (2); a stranger pays
  `STRANGER_MARKUP` (1.5) on top. A graded ware is sold at one grade (default
  c) and valued at that grade.
- The price seal (`flag:chancery_seal`): 0.9 of the asking price.
- No arbitrage: the price paid is at least one coin over the best resale at
  the current gold gain (`stats/goldGain`). An item is priced as its best
  rune slot roll (`maxRuneSlots`).
- Resale: `sellPrice` (items), `materialSellPrice`, `gradedUnitPrice`
  (materials).

## Commands

| Command | Old function | Skip reasons |
|---|---|---|
| `shops/buy { npc, index, qty }` | `buy` | no counter, not here, no such line, quantity 0, purse short for one |

`index` is the line on the visible shelf: lines whose `requires` do not hold
are off it. A partial buy is allowed (buy 5 with gold for 3 buys 3). Bumps
`gold:spent`, `shop:buys`, `shop:buys:<npc>`.

## Left behind

- The counters of floors 11 to 20 and the broker (step 4). The harbor's
  two counters came with port C3; the broker (no shelf) with port C7.

## Step 4 port C7

- The broker of floor 20 (`npcs`) has no shelf: `visibleLines` is empty,
  so nothing can be bought from it below resale. Its "buying" is the plain
  sale of `materials` and `items`, at the global price
  (`materialSellPrice` and `gradedUnitPrice` with `stats/goldGain`):
  the quay pays what the Foot pays (`tests/desert.test.ts`). No code
  changed.
