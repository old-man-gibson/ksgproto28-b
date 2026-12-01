# Iron Threshold

A theme and a shell layout. Built from the "Iron Threshold x Resurrect 64"
design pack as a trial on branch `ui-iron-r64`. The layout applies to every
theme; the Iron Threshold theme adds the colours, the frame art, the ground
texture and the fonts.

## Third-party files

Six files, not in git, in `src/assets/licensed/iron-r64/` (`.gitignore` covers
`src/assets/licensed/`):

| File | Use |
|---|---|
| `frame-r64.png` | 64 x 64 9-slice frame, slice 16 |
| `stone-r64.png` | 64 x 64 tile, the ground behind the panels |
| `IBMPlexSans.ttf` | body font (variable, weight 100 to 700) |
| `Oswald.ttf` | numerals (variable, 200 to 700) |
| `PixelifySans.ttf` | titles, tabs, buttons (variable, 400 to 700) |
| `PressStart2P.ttf` | the name in the header (one weight) |

They come from the `assets/` and `fonts/` folders of the design pack. The
pack's portraits, item icons, moon sprites and orrery disc are not used.

`src/ui/art.ts` finds them with `import.meta.glob`, which is empty when the
folder is absent. It sets `--iron-frame-image`, `--iron-frame-width` and
`--iron-ground-image` on `<html>` and registers the font faces, only when the
theme is Iron Threshold. A checkout without the files builds and runs; the
theme then uses a 3px border in `--color-border`, the flat ground colour and
the system fonts.

The frame is drawn at 16px, 1:1 (whole-number scale). It takes 9px of layout:
`border-width` is 9px and `border-image-width` is 16px, so the inner 7px of
the art, which is the panel fill colour, lies under the content.

## Tokens

`src/ui/tokens.css`. Every colour of the `iron` block is a Resurrect 64
swatch; `tests/themes.test.ts` checks that, and checks 4.5:1 for body and
muted text on every surface of every theme. Since UI port U9 it holds all
five themes to 4.5:1 for every text token on every surface (the title bar
included), the stage colours on the stage's ground and the colours content
gives after the remap.

New tokens, defined for all themes:

- `--pool-hp`, `--pool-stamina`, `--pool-mana`, `--pool-spirit`,
  `--pool-focus`, `--pool-xp`: bar fills. Read by the Character panel and the
  Vitals box.
- `--chrome-fill`, `--frame-fill`, `--frame-width`, `--frame-image`,
  `--frame-image-width`, `--title-fill`, `--title-ink`: frames and title bars.
- `--ground-image`, `--ground-size`, `--image-rendering`: the ground.
- `--font-ui`, `--font-display`, `--font-brand`, `--brand-size`,
  `--brand-weight`: type roles. `--font-mono` is the numeral font.
- `--pressed-fill`, `--pressed-ink`: a pressed button or the open tab.
- `--moon-lit`, `--moon-dark`: the two parts of a moon disc.
- `--radius-round`: the radius of dots that are round by shape.

Added for UI port U9 (gothic and the theme leftovers, `docs/UI.md` U9), defined
for all themes (the dark, light and parchment values in `docs/UI.md`, U9):

- `--pool-hp-ink` to `--pool-xp-ink`: a pool colour read as text (the old
  `-ink` tokens). Iron Threshold: the nearest swatch at 4.5:1 on the three
  surfaces (`#fca790`, `#91db69`, `#8fd3ff`, `#eaaded`, `#f79617`, `#fbb954`).
- `--pool-skill`: a skill's XP bar (the old `--skill`); an attribute's reads
  `--pool-xp`. Iron Threshold: the base value, `--pool-xp`.
- `--color-xp`, `--color-xp-ink`: the old XP marks of the Chromosome board.
  Iron Threshold: `#1ebc73`, `#91db69`.
- `--stage-ink`, `--stage-accent`, `--stage-ok`, `--stage-ok-text`,
  `--stage-danger`, `--stage-manaburn`, `--art-ink`, `--art-halo`: the
  battle stage and the raid track (they set the old base theme's values on
  themselves before). Iron Threshold: its text, accent, ok and danger swatches,
  `#eaaded` for a burned mind; the art ink and halo are the same in every theme.
- `--kind-noun` to `--kind-conjunction`: the Arcane word tints. Iron
  Threshold: the verb `#1ebc73` (it was `--pool-xp`, the accent's colour), the
  adverb `#eaaded` (a swatch for the old `--manaburn`).
- `--moon-rim`: the rim of a moon disc. Iron Threshold: `#9babb2`, 4.92:1 on
  the chrome and the panels (the dark part on them was 1.30:1, the old rim
  1.67:1).
- `--ink-lmin`, `--ink-lmax`, `--sel-ink-lmin`, `--sel-ink-lmax`: the remap of
  colours content gives (`src/ui/ink.ts`). Iron Threshold: 0.62 and 1 (4.68:1
  at worst, Refuse on the raised surface); 0 and 0.42 inside a pressed thing
  (the light accent fill).
- `--frame-inset`, `--pressed-mark`, `--radius-pill`, `--display-weight`,
  `--font-features`, `--scrollbar-colors`: gothic's shapes, type and
  scrollbars. Iron Threshold keeps the base values.
- `--art-veil`: the share of the art halo a chip over art lays under its
  text (the raid track, which also stands on the Location panel). 55 %; 85 %
  in the light and parchment themes. Iron Threshold keeps the base value.

Changed in U9 after the browser check of every panel: `--pressed-ink`
`#3e3546` to `#2e222f` (the hunt button's "running" mark, the pressed ink at
0.8 on the accent fill, was 4.41:1; now 5.55:1), and `--district-h` from the
raised surface to `#ab947a` (a district named in that tint, the tint at 55%
over the text, was 3.99:1 on the map's ground; now 7.27:1).

Contrast of the text tokens, Iron Threshold:

| Text | on `--color-bg` / `--color-surface` | on `--color-surface-raised` | on `--frame-fill` / `--chrome-fill` |
|---|---|---|---|
| `--color-text` `#fdcbb0` | 10.35 | 7.10 | 7.96 |
| `--color-text-dim` `#b2ba90` | 7.45 | 5.10 | 5.72 |
| `--color-accent` `#fbb954` | 8.78 | 6.02 | 6.75 |
| `--color-ok` `#91db69` | 9.05 | 6.20 | 6.96 |
| `--color-warn` `#f9c22b` | 9.22 | 6.32 | 7.09 |
| `--color-danger` `#fca790` | 7.99 | 5.47 | 6.14 |

`#ab947a` (tan) is 4.02:1 on the panel fill and is not used for text.

## Shell

`src/ui/App.svelte` is a grid: header, section tabs, ticker, then three
columns (left rail, open panel, log) and a status line. The page does not
scroll; the open panel scrolls inside its frame. Below 1280px the log column
goes and the folded log row stands in for it; at 640px and below it is one
column with the tabs as a bottom bar (not rechecked; UI decision D3). The
player may fold the log (the old Fold button): the panel takes the column and
the log is one row under it, with the full log in a drawer; Dock puts it
back. The choice is stored per build mode (`logPlace.svelte.ts`).

| Component | Shows |
|---|---|
| `Header.svelte` | place, clock button (time, moons, season), weather chip (the sky over the spot, `still` under a roof; a click opens the feel and the Weathersense prognosis), dark slot (a click opens what the dark costs), gold |
| `NavBar.svelte` | one tab per section |
| `Ticker.svelte` | the status row: the job strip, fight or pool state, the rate chip, next open quest objective |
| `JobStrip.svelte`, `job.ts` | what the character is doing, the bar of the current cycle and the time left (old `JobStrip.svelte`, `lib/job.ts`) |
| `RateChip.svelte`, `rates.svelte.ts` | gold earned and kills per minute over the last 600 game ticks (old `lib/rates.svelte.ts`); it reads the counters `gold:earned` and `kills`, so spending does not lower it |
| `Vitals.svelte` | worn title, level and its card, XP, the five pools with their cards (stamina lock, mana burned), the attack bar, the run's ability cells, the conditions row, the dishes (`RailDishes.svelte`), the attribute chips |
| `Worn.svelte` | the worn pieces, 3 x 3, with the icon of each piece or the slot's ghost |
| `CombatStats.svelte`, `statSummary.ts` | the combat stats in four groups with one rough figure each (old sidebar Combat Stats) |
| `format.ts` | `poolText`: the Vitals box and the status row read the player's pools through it |
| `panelRequest.svelte.ts` | another panel asks the shell to open a panel, now or on arrival (the map card's bench buttons) |
| `LogRail.svelte` | the log column: every kept line (`LOG_MAX`), newest first, no times; Fold |
| `LogList.svelte` | the lines: colour and glyph by kind (`logKinds.ts`, `--log-*` tokens), the cut labels of a folded line in a tip |
| `LogTicker.svelte` | the folded log: the newest line and the Log button |
| `LogDrawer.svelte` | the full log over the panel, from the Log button; Dock, Close |
| `Orrery.svelte` | the three-moons orrery, opened from the clock button |
| `components/Frame.svelte`, `Box.svelte` | the frame; a frame with a title bar |
| `components/Icon.svelte`, `MoonDisc.svelte` | stroke icons (`icons.ts`); a moon at a phase |
| `icons/ArtIcon.svelte`, `icons/GlyphText.svelte` | a def's pixel icon or its emoji; a string with the glyph table's emoji drawn (`docs/SETUP.md`, licensed art) |

Layout rule: every box has a fixed size. Text that outgrows its box is cut
with an ellipsis. No test covers this. It was checked at 1440 x 900 by
sampling the boxes of a running fight every 200 ms for 5 seconds: none moved.
UI port U2 checked it again through a fight with a knockout, a walk and an
activity cycle (`docs/UI.md` section 6). The left rail scrolls when its
boxes do not fit; the Combat Stats box is last, so a row that appears in an
open group moves nothing above it.

## Navigation

Two levels: a tab per section in the nav bar, and in the open section a tab
per panel in the title bar of the open panel. `PanelDef.group`
(`src/ui/panel.ts`) names the section; no group means "More".
`src/ui/nav.ts` holds the section list (`NAV_GROUPS`) and the pure function
that builds the sections from the panel list and the published view
(`tests/nav.test.ts`).

To add a panel: set `group` in its `panel.ts`. To add a section: add the id
to `PanelGroup` and an entry to `NAV_GROUPS`. A section takes any number of
panels; the tabs of the nav bar share the width, so more sections shrink
them and never add a row.

Sections now: World (Location, Shop), Combat (Combat, Martial), Character
(Character, Chromosome, Ability), Magic (Arcane, Divine, Psionic, Wuxin),
Craft (Alchemy, Kitchen, Anvil, Runes), Gear (Equipment, Inventory,
Provisions), Records (Quests, Titles, Achievements, Bestiary, Prestige), More
(Counter). Ability and Wuxin are listed only while their `shown` says so.

## Clock and orrery

`src/ui/sky.ts` (`readSky`, tested in `tests/sky.test.ts`) turns the
published views into what the header clock and the orrery show. It follows
the Chronosense levels the Character panel already uses; the date, the hour
and the moons are not shown ahead of them.

| Chronosense level | Header clock and orrery |
|---|---|
| none | "Time unknown"; weather outside only |
| 1 | part of the day |
| 4 (`SENSE_LEVELS.season`) | season; the three moons at the named phase |
| 8 | "about HH:00" |
| 16 (`SENSE_LEVELS.date`) | full date; exact orbit angles; day of each cycle; moonlight above the clouds and at the ground |
| 25 | HH:MM |

Data used: `clock` view (`totalTicks`), `skills` view (`timeSense`),
`weather` view (`kind`, `temp`; `chip` and `dark` for the weather chip and
the dark slot), `clockOf`, `moonlight` and `moonlightThrough` from the clock
and weather systems.

Not in the published view, so not shown: the moon lore names (the content
has Large, Middle and Small only). The weather chip's card shows the
forecast rows Weathersense opens (UI port U2).

## Not built

- Pause, 1x and +1s controls: the old header's Pause, +1, +1s and Next are
  built since UI port U4b (`src/ui/Transport.svelte`, docs/KERNEL.md
  decision 40), under the double speed control.
- The pack's per-screen layouts (hunt, equipment, skills and so on): the 24
  panels keep their own content and are composed through the rails and the
  title-bar tabs instead.
- Pixelify Sans headings inside panels: panel headings use the body font.
  Each panel styles its own `h2` and `h3`; adding `font-family:
  var(--font-display)` is one line per panel.
