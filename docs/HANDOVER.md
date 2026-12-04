# Handover

This file is the entry point for whoever continues the game: the owner, or
an agent working for the owner. Gemini-based agents (neon) load `GEMINI.md`
and then read this file; Claude Code loads `CLAUDE.md`. Until 2026-12-04
part of what is below existed only in Claude Code's working memory on the
owner's machine. That covers the owner's standing rules, the backlog map,
the licence terms of the art and the traps of the machine. It is written
here so nothing depends on that memory.

"The owner" is the person who owns the game and both repositories. Older
docs call the owner "the user".

## 1. Reading order

1. `README.md`: setup, scripts, code map, documentation map.
2. This file.
3. `docs/DESIGN_LAWS.md` before any design, content or balance work.
4. `docs/KERNEL.md` before code work (section 13: adding a system), then
   the `README.md` of every system you touch (`src/systems/<id>/README.md`).
5. `docs/UI.md` section 7 and `docs/BOXES.md` before UI work.
6. `docs/REBUILD.md` for why the code has this shape. `docs/SPINE.md`,
   `docs/CONTENT.md` and `docs/UI.md` are the port logs: search them, do
   not read them end to end.

## 2. State on 2026-12-04

- `main` = `origin/main` = `6dbb821`. CI green.
- Done: steps 1 to 4 of `docs/REBUILD.md` section 4.
  - Kernel.
  - Spine: floor 0, the Threshold, floors 1 to 6, the first prestige.
  - Ten systems: martial, arcane, divine, alchemy, cooking, smithing,
    mutagens, psionic, runecarving, Facet abilities.
  - Content to floor 20: bands 3 to 7, the stronghold, harbor and sea,
    festival and royale, weather and the three moons, the Malgeri Crossing,
    the desert, and the Facet leftovers.
- Done: the UI step, ports U0 to U11, checked at desktop width
  (`docs/UI.md`).
- Parity with the old build, measured (`docs/CONTENT.md` sections 3.4 and
  15.5):
  - John, the headless test player (`tests/john.ts`), takes a new save
    from floor 0 to floor 20 in three runs with no wall on any seed.
  - The whole climb is within 1.4% of the old build's game time, and every
    run total is within the 15% tolerance.
  - The segments outside the tolerance are put down to chance. No rule
    difference was found.
- Open:
  - **Music** (`docs/REBUILD.md` step 5): on hold by the owner since
    2026-11-01. Nothing ported. The spec is the old repository's
    `docs/MUSIC.md`.
  - **Phone and tablet layout** (UI port U10): skipped for now by the
    owner on 2026-12-02 (desktop first). Decision D3 suspends phone-width
    checks; the work list is the U10 row in `docs/UI.md`. This repository
    has no Android build; the old build's Capacitor setup is described in
    the old repository's `docs/ANDROID.md`.
- Not ported, by decision:
  - Everything on the old shelf (`docs/LONGTERM.md`,
    `src/core/data/shelved/`).
  - An importer for old saves. This build starts at save version 1. The
    System menu's Import refuses old-build saves.
- The old build is frozen for features. No feature was added there after
  2026-11-15, so the port owes nothing.

## 3. Repositories and folders

| What | Where | Notes |
|---|---|---|
| This build (live) | GitHub `old-man-gibson/ksgproto28-b`, public. Owner's machine: `D:\ksgproto28-b` | All new work happens here. |
| The old build (reference) | GitHub `old-man-gibson/ksgproto28`, public. Owner's machine: `D:\ksgproto28` | Frozen. Its `docs/` holds the design history and most of the backlog (section 7). On the owner's machine its dev server on port 5173 holds the owner's real save. History rewritten on 2026-12-04 (section 3.1). |
| The Facet repository | Owner's machine only; no git remote | Source of the optional Facet core (section 9) and of the ability bank. |
| Licensed art and fonts | Owner's machine only | Section 8. |

Links to the old repository in these docs use paths on its `main`, for
example `docs/COMPLETABILITY.md` means
<https://github.com/old-man-gibson/ksgproto28/blob/main/docs/COMPLETABILITY.md>.

### 3.1 The old repository's history rewrite (2026-12-04)

The first commits of the old repository contained third-party icon files
that may not be redistributed. On 2026-12-04 every branch's history was
rewritten without them and force-pushed. Every tree is otherwise
unchanged; the tip of `main` is byte-for-byte the same.

- Commit ids of the old repository cited in this repository's docs
  predate the rewrite. `7c1267b`, its `main` until then, is now `2f89f9c`.
  To find another, search by subject and date:
  `git log --all --format='%h %ad %s' --date=short`. On the owner's
  machine, `D:\ksgproto28-history-backup-2026-12-04.commit-map.txt` maps
  all 593 old ids to new ones.
- A clone made before 2026-12-04 holds the old history. Never push from
  it. `D:\ksgproto28` was moved onto the rewritten history, and a pre-push
  hook there refuses the old one.
- The pre-rewrite history is kept on the owner's machine only
  (`D:\ksgproto28-history-backup-2026-12-04.git`, no remote).

### 3.2 Local branches and worktrees on the owner's machine

This repository has only `main` on GitHub. Local leftovers:

- `fix-forfeit-disarm`, `fix-map-pick`, `ui-u11b`, `ui-iron-r64`: these
  branches are not ancestors of `main`, but `main` already contains their
  changes as cherry-picks. Nothing to merge.
- `claude/perf-baseline-2f0db4` and the detached worktrees
  `.claude/worktrees/perf-baseline-2f0db4` and
  `.claude/worktrees/speed-test-f62037`: used for the performance baselines
  in `docs/PERFORMANCE.md`. The tests do not need them.
- `D:\ksgproto28-b-iron` (`ui-iron-r64`), `D:\ksgproto28-b-main`
  (detached), `D:\ksgproto28-b-ui` (`ui-gemini`, an earlier UI sandbox for
  neon, nothing beyond `main`): worktrees of this repository.

The old repository's branches that are not merged into its `main`, all on
GitHub:

- `band2-floors`, `claude/zen-heyrovsky-25af86`, `john-floor-20`,
  `sim/woods-edge-fresh`: experiments, superseded or partly superseded.
  Check before porting anything from them.
- `docs/mutagens-review` and `docs/runecarving-review`: the only copies of
  those two reviews (section 7.2).

`ui/gemini-redesign` exists on the owner's machine only (worktree
`D:\ksgproto28-ui-gemini`). It holds an earlier UI trial by neon on the old
build.

## 4. How work is done here

- **Branches.** One branch per task, cut from `main`. Commit early on the
  branch. Merge into `main` and push only when the owner says so.
- **Verify.** Run `npm run verify` before offering a merge. It runs
  svelte-check, then the vitest projects `unit`, `budget`, `budget-world`,
  `speed` and `john`, then the build.
- **CI.** CI runs `npm run verify` on every push and pull request, without
  licensed art and without the Facet core, and it must stay green that
  way. A test that reads art falls back to the glyph or the text when the
  file is missing.
- **Timing tests.** `budget`, `budget-world` and `speed` measure
  wall-clock time. They fail by 4 to 13% when other programs hold the CPU
  (about 60% load and up).
  - Re-run with nothing else running. A failure is real only if it repeats
    on a quiet machine or a digest differs.
  - Never run `npm run boxes` at the same time as `verify`: each spoils the
    other's measurement.
- **UI changes.**
  - Run `npm run boxes` (`docs/BOXES.md`).
  - Look at the result in a browser, with a screenshot or an
    `elementFromPoint` hit-test (section 5).
- **Ports and saves.**
  - Dev server 5600, preview 5601, both strict.
  - Never start a server on 5173 and never write its localStorage (section 5).
  - Save keys: `ksgb:development:save` for the dev server,
    `ksgb:production:save` for a build.
  - localStorage is per origin and the origin includes the port, so each
    port has its own save. A `*.localhost` host name gives a fresh origin.
- **Docs.**
  - Each system's `README.md` is its specification (`docs/KERNEL.md`
    section 13). A change to a rule updates that README in the same commit.
  - Kernel decisions go in `docs/KERNEL.md`, still-box rules in
    `docs/UI.md` section 7, new traps in section 10 of this file, and
    unbuilt designs in `docs/plans/`.
- **Content edits by the owner.** Never revert them. When content is
  reported broken, check first for duplicate object keys (svelte-check),
  then for unresolved ids (the content tests).

## 5. Rules the owner has set

Ordered by how often they matter. Each rule gives its reason.

- **Register.** Docs, comments, commit messages, UI text and reports are
  written in a blunt engineer register: facts only, no mood, praise or
  atmosphere. Item, ability and status texts are "Label: fact" lines.
  - Why: the owner reads text mid-play and mid-review, and mood language
    costs reading time.
- **No numeronyms.** Write "accessibility" and "internationalization".
  The only exception is a literal the tooling requires, such as an
  `a11y_*` ignore id.
  - Why: the abbreviations exclude readers who do not already know them.
- **No jumps.** The size and position of every box depend on the window
  only. They never depend on state that changes per tick, per fight, per
  walk, per arrival or per list change.
  - Reserve the room: hidden sizers, fixed slots, tabular figures, fixed
    line heights.
  - Check with `npm run boxes` (`docs/BOXES.md`; rules in `docs/UI.md`
    section 7).
  - A moving box is a defect. "Leave it" is not an answer to offer.
  - The owner, 2026-11-04 and 2026-12-01: "I don't want any jumps".
  - Why: an idle game is watched, and a moving box moves click targets.
- **Verify UI by looking.** A UI check ends with a screenshot or an
  `elementFromPoint` hit-test at the element's screen position. Rect math,
  accessibility-tree reads and scripted clicks cannot see clipping. When
  the owner reports a visual bug you cannot reproduce, change the
  instrument before the theory.
  - Why: a clipped element once passed three structural checks.
- **Click, not hover.** Nothing needed for play lives only in a hover.
  - A map pin opens its card on the first click; a second click on the
    same pin walks there.
  - Small title tooltips are fine.
  - Why: hover cards appearing while the pointer crosses the map annoyed
    the owner.
- **Look.**
  - Gothic is the default theme. Five themes are kept: gothic, Iron
    Threshold, dark, light and parchment.
  - No generic dashboard look: no soft rounded cards, slate panels with
    one accent colour, or emoji as decoration.
  - New UI reads the tokens in `src/ui/tokens.css` and adds no
    per-component colours.
  - The bar colours stay as they are (the owner, 2026-12-04).
  - When a look is open, show options on the real, busy screens.
  - Why: the owner reads the generic look as machine-made, and judges a
    look on screen better than from a description.
- **Asks and plans.** Expect a three-line ask: what changes, which
  invariant it keeps, what done looks like. Read the docs yourself, then
  return a plan with the open questions batched, each with a
  recommendation. Never ask the owner to write a full spec.
  - Why: writing specs is the owner's bottleneck; reacting to a concrete
    plan is cheap.
- **Finish and commit.** Every working session ends with something
  finished, verified and committed on a branch. Report in finished units
  and say plainly what is not done or not verified.
  - Why: the owner's main worry is big ideas without follow-through.
- **Mechanism first.** For content, propose the mechanism (the objectives
  array, the data skeleton) first. Prose is a caption on an existing
  object. Never ask for flavour text from a blank page.
  - Why: the owner stalls on a blank premise and writes fluently once the
    mechanism exists.
- **Secrets.** A secret trigger shows nothing (no tracker, counter, log
  line or hint) until its whole condition is met; then one plain log line
  and the reveal. A secret stays meetable at every power level and never
  gates the ladder.
  - Why: a secret that announces progress is not a secret.
- **Knockouts.** A knockout never leaves the character idle. The game
  returns the character to productive work without the player, and it
  bounds a loop at a spot the character cannot win.
  - Why: one bad roll must not waste an offline session.
- **Rules and numbers.** Game rules and balance numbers change only on the
  owner's word. When the owner reopens balance, follow these:
  - Of two measured settings that both fit, recommend the harder.
  - Keep growth slow and compounding, but steerable through weights, bases
    and soft caps. Never flatten it.
  - Never cap or devalue a farmable item. A loop is a free-gold problem
    only when its output compounds.
  - Why: the owner prefers a bit too hard to a bit too easy, treats
    escalation as the core reward, and counts the time a linear loop takes
    as its price.
- **The real save.** Never write to the owner's real playthrough. Use a
  port and origin the owner does not use. Read the assigned port back
  before seeding a save, and back up before risky changes (Export in the
  System menu).
  - Why: on 2026-07-06 a failed load during a hot reload was autosaved
    over the real save.
- **Licensed art.** Never commit it, and never feed the Clockwork Raven
  icons to any AI tool (section 8).

## 6. Design

`docs/DESIGN_LAWS.md` holds the binding laws: completability, system
identities, cross-system rules, economy, secrets and floors. Designs that
are not built are in `docs/plans/` here and in the old repository's
`docs/plans/`.

## 7. Backlog and where it is written

Paths without a repository name are in the old repository unless marked
"here". Check each item against this build before acting: the notes were
written against the old build.

### 7.1 Held, shelved or rejected: do not start or re-pitch without the owner

- Music: on hold since 2026-11-01. `docs/MUSIC.md`,
  `docs/plans/music-effects.md`.
- Phone and tablet layout (U10): skipped 2026-12-02. Here: `docs/UI.md`.
- The shelf: everything in `docs/LONGTERM.md` ("nothing in this file is
  owed") and `src/core/data/shelved/`. It includes arcane compound words
  (shelved 2026-08-10), the countryside outside the Threshold, the Flooded
  Stair, the Silk Gallery and elemental stances.
- Forge tile-map stories (autotile, generator, glitch): shelved
  2026-09-15. Do not re-pitch.
- Runes that modify martial techniques: on hold. Branch
  `docs/runecarving-review`, `RUNECARVING_REVIEW.md` section 4.4.
- Navigation: N8 (errands) and N9 (painted ground) held, N6 (place-first
  view) rejected. `docs/plans/navigation-alternatives.md`.
- Nen-style unique player powers: discarded. The Facet ability bank
  replaced them.

### 7.2 Waiting on the owner's answers

- Alchemy review: 6 questions. `docs/ALCHEMY_REVIEW.md`.
- Cooking review, round 3: per-family slime jelly, animal parts,
  omnivore and cannibal flags, the Palate. `docs/COOKING_REVIEW.md`
  section 8. Rounds 1 and 2 and condition resistance are built here.
- Mutagen review: 8 questions (the body layer "Allotment", Figures, the
  Vivarium lift) and four known bugs it lists. Branch
  `docs/mutagens-review`, `MUTAGENS_REVIEW.md`. The only copy.
- Runecarving review: Q1 to Q5 and Q8 open; slices 2 to 6 wait for the
  owner to lift the freeze. Branch `docs/runecarving-review`. The only
  copy. Slice 1 fixes are built here.
- Seven conditions with no resistance ruling: doused,
  psionic_compression, overgrowth, proliferating, unfolded, queasy,
  psionic_read. `docs/SYSTEM_IDENTITIES.md`. Do not decide them.
- Core-systems requirement: do hurdles tune above shop tier, or do shops
  stop selling system outputs? `docs/COMPLETABILITY.md` section 6a,
  `docs/ROLES.md`.
- Floor 0 tutorial: step 2 shows nine stances; spell cost 4 or 2; the
  scene seam. `docs/TUTORIAL.md`.
- Bands 2 and 3: questions Q15 to Q25. `docs/plans/bands-2-3.md`.
- Floors 17 to 20:
  - Floors 18 to 20 are easy next to floor 17. Floor 17 is hard for John:
    about 21 minutes and 18 to 20 knockouts.
  - Calm timing is read as game time; unconfirmed.
  - All open-sky floors share one climate, so desert floors can snow. A
    per-area climate is not built.
  - Sources: `docs/MALGERI.md`, `docs/WEATHER.md`.
- The "Ledger" display theme: unanswered. `docs/THEMES.md`.
- A Bestiary "Recorded K of N" total: raised, unanswered. Decision D5
  removed the counters on purpose (secrecy). Here: `docs/UI.md`.
- Whether the Facet core stays optional: here, `docs/SPINE.md` (step 3
  Facet ruling). It is optional in practice (section 9).

### 7.3 Designed, not built

- Floors past 20: the floor ideas bank, `docs/FLOOR_IDEAS.md`.
  - Band archetypes for floors 1 to 30 are in section 1.6, and the tower
    lore in section 1.7.
  - Ideas 1 to 7 are filed, among them the warring states (floors 21 to
    30), the crossing (31 to 36), the high-tech city (37 to 40) and the
    six realms (44 to 49).
  - Floors 41 to 43 are unwritten. Open questions are in section 5.2.
- Modular smithing slice 2 (ledger, verbs, temper, rites) and magic
  finishes: `docs/plans/blueprint-weaponsmithing.md`.
- Slice review steps 2 and 3 (doors; work-time ladders):
  `docs/SLICE_REVIEW.md`, `docs/FLOOR_STANDARD.md`.
- Martial: teachers, glimpsed techniques, fork names, throw and retrieve,
  guarded-position content. `docs/MARTIAL.md` sections 9 and 10.
- Monster genomes (the bearer seam first): `docs/plans/monster-genomes.md`
  and its story cards.
- Classes (per-level attribute vectors): `docs/plans/classes.md`,
  `docs/LEVELS.md`. The +1 to all attributes per level is a placeholder
  until classes exist. The barbarian and wizard numbers in the notes are
  illustrations, not decisions.
- Wuxia and xianxia layer: `docs/plans/wuxia-layer.md`. Here:
  `src/systems/wuxin` (compare scope).
- Demon-lord army path: `docs/plans/demon-lord-army.md`.
- The aberrant god of arcane magic: `docs/NEXT.md`,
  `docs/plans/excess-fourths.md`, `docs/plans/yshicna.md`.
- Divine and psionic expansions: here, `docs/plans/spellcraft.md`. Old:
  `docs/plans/psionic-overload.md`, `docs/PSIONIC.md` section 8.
- Base building and crafted workers: here, `docs/plans/base-building.md`,
  the only written source.
- Named weather events: `docs/plans/named-weather-events.md`.
- UI proposals wave 2 (a return report, a next-step line):
  `docs/plans/ui-proposals.md`.
- The ability bank: approved abilities are listed in the Facet
  repository's `docs/ABILITY_IDEAS_APPROVED.md`. The owner reworks
  evolutions personally. Here: `src/systems/facet/README.md`.

### 7.4 Open notes from the old build (check against this build first)

- Festival balance against a real floor-15 build is unmeasured.
  `docs/FESTIVAL.md` section 9.
- Practice post: technique reps and self-learn counters count in full.
  `docs/PRACTICE.md` section 6.
- The Cages heal cap reads the trained attribute total. `docs/LEVELS.md`.
- Parrying Dagger and Uchigatana have no source (since the smithy rework).
- Go links cannot route onto tower floors. `docs/NAVIGATION.md`.

### 7.5 Test placeholders

About 100 `it.todo` entries remain in `tests/`. Each names an old-build
case that no content reaches yet; the port docs list them.

## 8. Licensed assets

No third-party pixels or font files go into git, bought or free, and no
screenshots of them either. Both repositories are public. Every file below
sits under `src/assets/licensed/` (gitignored); never `git add -f` there.
Without a folder, the game falls back as stated, and CI runs with none of
them. The loader is `src/ui/licensed.ts` (`import.meta.glob`; an empty
glob means the fallback). `tests/licensedArt.test.ts` checks the files only
when the folder exists. A dev server reads the globs at start, so restart
it after adding files. Copy files into a worktree; never link them
(section 10).

| Asset | Folder | Terms | Credit | Without it |
|---|---|---|---|---|
| Librarium battlers by Ækashics | `enemies/` | Commercial use, any engine, edits and renames allowed. Redistribution of the files, original or edited, is forbidden, in particular as a game template or modding kit. Terms: akashics.moe/terms-of-use. | "Ækashics (Aekashics) — akashics.moe" | no portrait |
| Clockwork Raven icons, General Licence v1.2 (bought, clockworkraven.itch.io) | `packs/clockwork-raven/` (`64x64/` sheet cells, `legacy/` originals) | Allowed: game use, edits (edited files stay under the licence), sharing with the project team, screenshots. Forbidden: distributing the files as assets (a public repository counts), using the Clockwork Raven name except as credit, and section 3f: training any machine, AI or software that makes derivative or similar work. Never give these files to an image generator or use them as reference or style input for any AI tool. | optional: "Clockwork Raven – Additional Art Assets" | emoji glyph in a fixed box |
| EPIC RPG World tilesets (bought) | `tilemaps/<pack>/` | Game use allowed; redistribution of the sheets forbidden. Author and exact wording not recorded: take them from the purchase page. Git holds tile indexes into named sheets, never pixels (`src/systems/atlas/tilemaps`). | to record | node diagram |
| Cinzel and EB Garamond (gothic theme) | `gothic/` (10 woff2) | SIL OFL 1.1. Kept out of git with the rest; free to obtain from the npm packages `@fontsource/cinzel` and `@fontsource/eb-garamond` (5.3.0 used). | "Cinzel and EB Garamond, SIL OFL 1.1" | Georgia and the browser serif |
| Iron Threshold frame, ground and fonts | `iron-r64/` | The frame and ground images come from a design pack; their terms are not recorded. The fonts (IBM Plex Sans, Oswald, Pixelify Sans, Press Start 2P) are published under the SIL OFL. Treat the images as not redistributable. | to record | 3 px plain border, flat ground, system fonts |

The icons the game uses are named in `src/ui/icons/manifest.json` (names
and paths only). New third-party folders get a generated list and a Vite
watch exclusion, never a whole-folder glob: watching the art packs once
made a cold dev start take 43 seconds instead of 3.

On the owner's machine the master copies are in the old build's checkout
(`src/assets/enemies`, `src/assets/tilemaps`, `src/assets/packs/`). The
packs there also hold a 8,256-icon Clockwork Raven sheet (about 60 cells
picked), four Raven Fantasy skill packs, Epic Weapons 3 and Trees and Logs
(all Clockwork Raven, same licence), and the Idylwild Runic and Alchemical
Codex glyphs (CC0, kept out of git by choice).

## 9. The Facet core

The Facet runtime rolls the unique abilities. Its core files (`facet.*.js`
and `MANIFEST.json`) are not in git; they install into
`src/systems/facet/core/` (gitignored).

- **Install:** `npm run facet:install -- <source>`, or set the
  `FACET_CORE_SRC` environment variable instead. `<source>` is one of:
  - the Facet repository or its `core/` folder;
  - a checkout of the old build, whose `src/core/facet/` holds a synced
    copy, public in that repository.

  The script checks each file's sha256 against
  `src/systems/facet/core.lock.json` and copies nothing on a mismatch
  (`--any-version` overrides). Restart the dev server after installing.
- **Without it:** the build, the tests and the game run with Facet off.
  `?facet=on` and the command `facet/switch` answer "Facet core not
  installed". Core-dependent tests are skipped. CI runs this way.
- **Boxes harness.** Its baseline is a build without the licensed art and
  with the Facet core. Without the core, the 20 windows on the clone seeds
  draw no clone row and do not match the baseline (`docs/BOXES.md`
  section 4.2).
- **The Facet repository** is shared with a second game (InfiniteGacha).
  Edit the core there, then sync. `node tools/sync.mjs --check` checks
  drift, and `node test/run.js` runs the core cases. It has no git remote:
  back it up.
- Ability content rules: `src/systems/facet/README.md`, section "Ability
  bank rules (owner)".

## 10. Environment traps

- **Node on PATH (Windows).** Tool shells can start without Node on PATH
  because PATH changes reach only new login sessions.
  - PowerShell: `$env:Path = "C:\Program Files\nodejs;" + $env:Path`.
  - Git Bash: `export PATH="/c/Program Files/nodejs:$PATH"`.
- **Line endings.** `.gitattributes` sets LF for all text files. Git
  Bash's `sed -i` still rewrites line endings. Edit with an editor tool or
  a node script that matches on content. After a scripted edit,
  `git diff --stat` and `git diff --ignore-cr-at-eol --stat` must agree.
- **Long output.** Pipe verify and test output through `tail -25` (Bash)
  or `Select-Object -Last 25` (PowerShell).
- **Fresh worktrees and clones lack the licensed art and the Facet
  core.**
  - The game runs without them (sections 8 and 9).
  - To show art, copy the files. Do not use a junction: Vite resolves a
    junction to its real path and then serves `?url` imports as raw PNG
    or refuses them.
  - A worktree needs `node_modules`; a junction to the main checkout's
    folder is fine. Without it the page hangs on `/src/main.ts`.
  - Scratch scripts run with vite-node must live under the repository
    root (`scripts/`, or a `.scratch-*` folder, which git ignores).
- **Seeding state in a browser.**
  - Use the dev-only debug panel.
  - If you must edit localStorage: the app saves on `beforeunload` and
    overwrites a fresh seed. Rewrite the save in your own `beforeunload`
    listener, registered after the app's, then reload.
  - A hand-written save with a stale version is migrated and can reset
    fields. Write the current version.
  - A module loaded with `import()` in the console is a separate instance
    after any hot update. It loads the same save and looks live, but its
    tick count does not advance. Read values off the page instead.
  - Editing a text module while a page is open can freeze the UI on stale
    state. Reload.
  - A hidden browser tab stops `requestAnimationFrame`: no ticks and no
    travel.
- **Svelte proxy assignment.** Core code mutates a Svelte 5 deep `$state`
  proxy (`docs/REBUILD.md`).
  - `const held = (obj.list ??= [])` returns the raw array, so
    `held.push(x)` lands where nothing reads it.
  - Write `obj.list ??= []; const held = obj.list;` instead.
  - The bug shows only for saves that lack the field, and unit tests on
    plain objects pass. Test lazily created fields against a save without
    them.
- **Renaming folders (Windows).** A running dev server that watches a
  folder blocks renaming it.

## 11. Known limits

- The kernel's load checks the version of each slice, not its contents. A
  slice of the wrong shape still loads if it does not throw during the
  trial run (view and tick).
- Boxes that still change size (not place) are listed in the U11 and U11b
  rows of `docs/UI.md`. `npm run boxes` reports them.
- Each difference from the old build accepted at a merge has a row in
  `docs/UI.md` (U3 to U11). Do not undo one without asking the owner.
- Not ported, held with U10: the art-pack import (Import art pack) and the
  Android build. Not ported because no content reaches them: seven old
  combat rules (`docs/UI.md`, U5b row).

## 12. Open actions for the owner

- **GitHub Support.** Ask GitHub Support to remove cached views and the
  pull-request references (PRs 1 to 32) to the pre-rewrite history of
  `old-man-gibson/ksgproto28` (section 3.1).
- **Facet backup.** Back up the Facet repository; it has no remote.
- **Licence terms.** Record the missing terms in section 8: the Iron
  Threshold frame and ground images, and the EPIC RPG World tilesets
  (author and wording).
- **Code licence.** Decide whether the public repositories get a licence
  file. Without one, all rights are reserved.

## 13. Files for Claude Code

`CLAUDE.md` and `.claude/launch.json` belong to Claude Code. `GEMINI.md`
carries the same hard rules for Gemini-based agents. When a hard rule
changes, change it in both files.
