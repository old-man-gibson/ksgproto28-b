# tutorial

Floor 0: the steps read off the world, the weapon rack, the skip, and the
gate that ends it. Port of the old `systems/tutorial.ts` and
`data/tutorial.data.ts`. Spine port 7; design in `docs/SPINE.md` section 8.

Imports: `arcane`, `attributes`, `combat`, `counters`, `items`, `log`,
`spellcraft`, `styles`, `world`. No panel; an overlay: the floor 0 card
(`overlay.ts`, a banner the shell draws above the panel's box while a step
shows) with the step, the rack, the stance and spell choices and the skip
(the old `TutorialCard.svelte`, UI port U8).

## Slice

Version 1, empty. A step is done when the world says so: counters
(`flag:tutorial_weapon`, `slain:f0_cellblock:slime_cell`, `fights:f0_field`)
and spots stood in. `flag:tutorial_done` ends it.

## Content

`tutorial_steps` (9), `tutorial_rack` (5), `tutorial_text`.

## Commands

| Command | Old function | Skip reasons |
|---|---|---|
| `tutorial/choose-weapon { weapon, shield }` | `chooseTutorialWeapon` | the rack was used, no such pick |
| `tutorial/choose-stance { style }` | `chooseTutorialStance`, `confirmTutorialStance` | the stance step is done |
| `tutorial/choose-spell { word }` | `chooseTutorialSpell` | the spell step is done; the word is not one of `fire`, `ice`, `spark` |
| `tutorial/skip` | `skipTutorial` | the tutorial is over |

The rack equips the pick through `items/equip-now` (the rusty sword in the
pack is equipped, not minted again) and the shield beside a one-handed pick.
The skip abandons a fight, stamps every choice, and stands the player at the
Foot through `world/place`; the arrival ends the tutorial.

Heard: `world/arrived` at `ascent_foot` stamps `flag:tutorial_done`.

## The stance and spell steps

The stance step came with the martial port: the card shows
`TUTORIAL_STANCES` (Neutral, Frenzy, Brace) with their modifiers; a pick
goes through `styles/set-now` and stamps the step even when the set is
refused (old behaviour: the old card called `setStyle`, which returned
silently), and the refusal is logged with `ctx.skip`.

The spell step came with the arcane port (`WAITING_CHOICES` is empty; all
nine steps are shown). The card shows `TUTORIAL_SPELLS` (fire, ice, spark)
with their spell lines. `tutorial/choose-spell` writes the one-word sentence
through `spellcraft/add`, prepared with no cap check, raises Intelligence to
`TUTORIAL_SPELL_INT` (2) by XP and never lowers it, stamps
`flag:tutorial_spell` and logs the old line. It does not go through the
Spellcrafting Table: the table would refuse `spark` (Arcana 3), and
`spells:inscribed` belongs to the table. A pick is taken out of order too.

## The screen (UI port U8)

`focus.ts` is the old `ui/lib/tutorialFocus.ts`: per step, what it points at
(`choice`, `spot:<id>`, `exit:<id>`, `activity:<id>`, `stage`), which panels
the navigation lists (the Location panel; the Combat panel from the fight;
the Equipment, Inventory and Provisions panels from the field), and when the
left rail (the fight) and the gold (the field) arrive. It is pure and reads
the step and three facts the page takes from the published views
(`src/ui/tutorialScreen.ts`): the spot, the activity, an open fight. It
reads the step list from `content/tutorial_steps.json`, and `index.ts`
re-exports it (the shell imports a system through its index). The shell
opens the panel a new target is drawn on and brings the target to the
middle of its box; it never sends a command. `docs/UI.md` section 2, U8, has
the step table and what each part of the screen waits for.

The view's `stances` are the open ones of `TUTORIAL_STANCES` (the old card's
`styleUnlocked` filter) with the id, name, icon and whether the stance is
held; the card words each stance from `STYLES` (the modifiers, the
exertion). The view's `spells` carry the old card's facts: the word's icon
and text, the sentence's name, mana and cooldown, the damage type.

## Old data ported as it is

- Step texts speak of the Equipment tab of the old layout (the Equipment
  panel; the pack and the materials are in the Inventory panel) and of the
  marked pin, which the map draws (UI port U1, the beacon U8).
- The `leave` text is the old one, "Select → Threshold beside the Gate". A
  spine commit had named an Exits card of the Location panel, which U1
  removed when the map came; the label beside the Gate is the map's exit.
- The `done` text names "the Quests tab under Guide": the Quests panel's
  Guide (U8).
