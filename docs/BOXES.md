# Box sampling

`scripts/boxes/` (`npm run boxes`) loads the game in a headless browser with
a seed save, drives it through 102 windows a theme (a walk, a ride, a fight,
a clear, a press on a control) and samples every box on the page every
200 ms. It counts the boxes that moved, puts each in a class, and compares
the counts with the baseline of UI port U9i. UI ports U9b to U9i built it in
local scratch folders (not in the repository); U11b moved it here. `docs/UI.md` section 2 holds each
port's findings; section 7 there holds the rules that keep a box still.

## 1. What it measures

One sample reads every element the page lays out (it has a client rect),
except what is inside an `svg`, a tooltip (`role=tooltip`), a dialog
(`role=dialog`) or a presentation layer (`role=presentation`), and the
contents of a closed `details` past its summary (Chromium lays them out
without drawing them). Per element (`SAMPLE` in `sampler.mjs`):

- its path: tag names, `data-testid`s and child indexes from `body` down. A
  box whose index changes reads as gone and come, not as moved;
- its kind: `fill` (a bar's fill), `transient` (floating numbers, banners),
  `log` (the log rail's list), `scroll` (inside a box that scrolls, other
  than the main frame), `text` (`display: inline`) or `box`. Only `box` is
  counted;
- its laid-out box: the offset sums up the offsetParent chain (x, y, width,
  height). A scroll does not change it;
- its drawn box: the client rect in page coordinates;
- whether it is drawn (`d`) or laid out and not drawn (`h`,
  `visibility: hidden`: the room kept for a later state).

The foe tracker reads each foe slot's parts (the name box, the name, the HP
and action bars, the last move's line) against the battle stage, outside
the arrival animation: the actor's transform scales what it holds, which
moves no offset sum (`FOE` in `sampler.mjs`).

## 2. How a moved box is counted

A `box` moved in a window when, between two samples that draw it, its
laid-out box and its drawn box both changed by more than 0.5 px (x, y,
width or height). Samples in between where it is gone or not drawn are no
break: a section hidden during a walk and drawn at another place on arrival
counts. A box counts once a window, at its first such change. This is the
count `docs/UI.md` gives as "moved" since U9g.

Both boxes are needed. A disabled button's `filter` makes it the
offsetParent of what it holds, so the rounded offsets of its contents move
by 1 px with nothing laid out anew; the drawn box stays (an `OFFSET ONLY`
line, not counted).

The kind of a moved box (`classes.mjs` `kindOf`, from the sample before to
the sample after): `empty` (no area in one of the two: it came or went),
`place` (its start moved by 1 px or more), `size` (its start kept, its end
moved).

Its class (`classes.mjs` `CLASSES`): the first class whose test matches the
path's last 170 characters (the part U9g to U9i logged). Each class is a box
a port left moving on purpose or found and named in `docs/UI.md` section 2
(each port's "Differences kept" and browser check), with the port in its
description. A box in no class is `unclassed`: new.

## 3. The windows

`scripts/boxes/windows.mjs` holds them as data. A run is one page load: a
seed save from `scripts/boxes/seeds/`, a patch of it, and steps
(`steps.mjs` says what each step field does). A patch is JavaScript run on
the parsed save before it is stored; it sets a state only, and what follows
(a kill, a clear, an arrival) happens by the game's rules. A step with
`sample` is a window: sampled for `ms`, or until its `until` expression
holds once its `action` ran. `npm run boxes -- list` prints the 102 windows
a theme in their 70 runs.

| Port | Windows | What they cover |
|---|---|---|
| U9b | 12 | Six screens a seed (fight17, floor6) while the game runs. |
| U9c | 16 | Floor 17's hunt and walks to four of its places, floor 6's forced fight, a knockout from 3 HP. |
| U9d | 6 | A fight that casts buffs, two walks with the journey line in view, a knockout and the Stations row's return, floor 6's foe arrivals. |
| U9e | 4 | Walks between floor 17's places whose Activities rows differ (each tried up to 6 times until the walk starts). |
| U9f | 13 | A buff that ends while others run, conditions that end, the walks at the ladder places with Workbenches, a panel opened and a page loaded during a walk. |
| U9g | 16 | The festival door opening, the walk to the Hall and the climb into the royale, walks with the clone row and the Sea and Festival readouts, pages loaded during a walk, a berth's sign. |
| U9h | 23 | The attempt's start, the royale's win, knockout and forfeit, day ten, the clone row's press, the convoy, three signs, walks to city places. |
| U9i | 12 | Each band's top floor cleared, rides across band boundaries each way, presses on band lines. |

The seeds are eight save envelopes of U9g's set: fight17, floor6, clone17,
fest15last, clonefest15last, fest15prep, clonefest15prep, fest16royale.
Before each run the harness turns off the old page's storage writes (under
load its save on leaving could land after the next seed), writes the seed,
patched and stamped now so no catch-up runs, to `ksgb:<mode>:save` and the
theme to `ksgb:<mode>:theme` for the next document, and waits for the game
to start.

On the dev server a walk or a ride is the game's own command, sent through
the page's modules. A build has no source modules: a walk or a ride there
is pressed on the map card, as a player would, after the build-only
`before` steps open the stop's band group.

## 4. Running it

It needs Node 22 or later (the global `WebSocket` and `fetch`) and Microsoft
Edge, or another Chromium browser named with `--edge`. No package beyond the
repository's own. It starts no server: start one first.

Each browser runs headless at 1,440 x 900 with a profile of its own in the
system's temp folder, deleted at the end, so the storage of a browser a
person uses is never read or written. Edge on Windows writes "block" into a
fresh profile's cookie setting about 10 s after its start unless background
networking, component updates and sync are off; the harness turns them off
and allows site data. Edge's `msedge.exe` starts the browser process and
exits, so the harness closes the browser through its DevTools socket
(`Browser.close`) and on Windows ends what is left by the profile's path.

### 4.1 Against the dev server

```
npm run dev
npm run boxes -- sample --dev --jobs 5
```

`--base` names another server, such as a worktree's started with
`npx vite --port 5604 --strictPort`.

### 4.2 Against the build without the art

The baseline's build is a build of a checkout without `src/assets/licensed/`
(no font or image in its `dist`) and with the Facet core installed
(`npm run facet:install -- <source>`, `docs/SETUP.md`; `<source>` the Facet
repository or the old KSG repository). Without the core the clone seeds
draw no clone row (`src/systems/facet/index.ts`: no core, `clones: null`),
and the 20 windows on those seeds do not compare with the baseline.

From a checkout with the art, build in a worktree without it:

```
git worktree add ../ksgb-boxes HEAD
cd ../ksgb-boxes
npm ci
npm run facet:install -- <source>
npx vite build --outDir .scratch-boxes/dist
npx vite preview --outDir .scratch-boxes/dist --port 5605 --strictPort
npm run boxes -- sample --build --base http://localhost:5605/ --jobs 5
```

Build into a folder of its own: `npm run verify` and `npm run build`
rewrite `dist/`, and a preview reads its files from disk. `npm run preview`
serves `dist/` on port 5601, `--build`'s default base.

### 4.3 Options

| Option | Default | Effect |
|---|---|---|
| `--dev` or `--build` | | The kind of server: the save key's mode, and how walks and rides are done. |
| `--base <url>` | `http://localhost:5600/` with `--dev`, `http://localhost:5601/` with `--build` | The page sampled. |
| `--themes <list>` | all five | A comma list of `gothic`, `iron`, `dark`, `light`, `parchment`. |
| `--only <list>` | all | A comma list of window name prefixes (`u9i/clear,u9h/sign`): the runs that hold such a window, every window of each. |
| `--jobs <n>` | 1 | Themes sampled side by side, one browser and one Node process each. |
| `--port <n>` | 9861 | The first DevTools port; job i takes port + i. |
| `--edge <path>` | Edge's place on the platform | The browser program. |
| `--out <dir>` | `.scratch-boxes/<dev\|build>-<time>/` | The folder for the logs and the report (git ignores `.scratch-*/`). |

`npm run boxes` with no command prints the usage.

### 4.4 Time and load

All five themes side by side (`--jobs 5`) took 36 minutes at U11b, on the
build, on 16 cores. The windows run on wall-clock time: 200 ms between
samples, a walk's or a ride's game time, a condition asked after each
sample. A loaded machine takes fewer samples and can see a change once more
or once less; keep test runs and builds off the machine during a run. The
load goes the other way too: budget tests run beside U11b's five browsers
(another session's) missed their budgets.

## 5. Reading the result

`sample` writes one log a theme (`<theme>.log`) and `report.txt` into its
folder, and prints the report. `npm run boxes -- report <log>...
[--against dev|build]` prints it again from logs.

The report, per theme, then over all themes:

```
== build gothic: 102 windows, 5435 samples, 510 to 1259 boxes a sample, 190 moved boxes
     46 panel end (size) in 23 windows
      4 activity buttons (place) in 2 windows: u9i/ride/f11>f10, u9i/line/arrive
   NOT ACTED <theme>/<window> <the action's results>
PLACE gothic/u9i/clear/f3 map stop detail dx 13 dy 0 dw 0 dh 0 <the path's last 110 characters>
UNCLASSED <theme>/<window> unclassed dx <n> dy <n> dw <n> dh <n> <the path's last 110 characters>
-- against U9i final runs, the build without the art at ee2932e (UI port U9i, 2026-12-02)
   gothic: 102 windows (102), 190 moved boxes (190)
   <theme> <class> (<kind>): <count now> (<count in the baseline>)
```

Read it in this order:

1. Each log ends with `DONE failures=0` and has
   `OK   no page exceptions or console errors: 0`. An `ERROR` line names a
   run that could not go on (the page did not start, a control was not
   there): its windows are missing from the counts.
2. `NOT ACTED`: a window whose action did not happen (a press found
   another element on top, a walk was refused). Its samples say nothing
   about the action. Run it again alone (below).
3. The window count against the baseline's (in brackets).
4. `UNCLASSED` lines: a box that moved and is in no class. A finding:
   find it by its path (the theme's log has the full path on the window's
   `SEEN` line), then fix it, or name it in `docs/UI.md` and add a class.
5. `PLACE` lines: every moved box whose start moved, mostly what follows a
   box that grew or shrank. Each is in a class; a known class in a new
   window is still worth a look.
6. The class counts against the baseline: `now (baseline)`, only where
   they differ.

The log, per window:

- `SAMPLES {...}`: `samples`, `boxes` (in the first sample), `appeared`
  (paths not in the first sample), `seen` (the window's moved boxes),
  `againstFirst` and `offsetOnly` (against the first sample), `acted` (the
  action's results: `walking`, `pressed`, or why not), `ended` (why a
  window ended before its action);
- `  SEEN <region> <path {box}> {"from":[x,y,w,h],"to":[x,y,w,h]}`: a moved
  box, its laid-out box before and after;
- `  OFFSET ONLY ...`: up to three boxes a window whose laid-out box moved
  and drawn box did not; not counted;
- `  RETRY <selector>: covered by ...`: a press whose element was not on top,
  measured again 150 ms later (up to five tries; then `NOT ACTED`);
- `  STEP ...` and `  PROBE <window> before|after <probe> {...}`: what a
  step did and what the window was about (the place, the status, the
  Ascent panel's lines, the held heights), to check that it acted;
- `OK`/`FAIL <theme>: <name> ...`: a step's expectation (`expect`);
- `FOE <theme> <slot> {...}`, after each theme: the foe tracker;
  `"moved":true` names the first places it saw.

To run some windows again and read them with the full run, give the rerun's
logs last: a window in a later log replaces the window of the same name.

```
npm run boxes -- sample --build --base http://localhost:5605/ --only u9i/ride,u9h/sign --out .scratch-boxes/rerun
npm run boxes -- report .scratch-boxes/<full>/*.log .scratch-boxes/rerun/*.log --against build
```

## 6. The baseline at U9i

`scripts/boxes/baseline.json` holds U9i's final runs (`ee2932e`, Edge
headless, 1,440 x 900), read with this classifier: it gives the counts
`docs/UI.md` U9i gives. Moved boxes a theme, 102 windows each:

| Theme | Build without the art | Samples | Dev server | Samples |
|---|---|---|---|---|
| gothic | 190 | 5,435 | 206 | 5,247 |
| iron (Iron Threshold) | 197 | 5,422 | 212 | 5,226 |
| dark | 197 | 5,442 | 208 | 5,249 |
| light | 193 | 5,428 | 207 | 5,246 |
| parchment | 193 | 5,414 | 208 | 5,281 |

509 to 1,266 boxes a sample on the build, 521 to 1,298 on the dev server.
Every moved box is in a class; the largest is `panel end` (46 a theme on the
build, the Location panel's hold at its end, U9f), then the map's stop
detail and title, the Activities row's dim line and the Ascent slot's
blocks. The two builds differ mostly in the map's classes (gothic: plan
width 18 on the dev server against 12 on the build, stop rows 30 against
18, title 15 against 11) and in `panel end` (36 against 46); walks and
rides are done differently on the two (section 3). The footer's run time
moved in one theme a build (gothic on the dev server, Iron Threshold on the
build): a class that comes in one theme only can be timing.

U11b's run from this folder: the build without the art at `2823365`
(`ee2932e` with comments and docs changed), with the Facet core (section
4.2), all five themes with `--jobs 5`, then the windows that did not act
run again alone and read with it (section 5):

| Theme | Moved boxes | U9i | Samples |
|---|---|---|---|
| gothic | 190 | 190 | 5,307 |
| iron (Iron Threshold) | 198 | 197 | 5,288 |
| dark | 197 | 197 | 5,294 |
| light | 198 | 193 | 5,277 |
| parchment | 198 | 193 | 5,227 |

Every log ended `DONE failures=0`, with no page exception or console error;
no `UNCLASSED` line. The differences, each a box's own text changing during
a window, in some themes only:

- One `stations caption` more in iron, light and parchment: in
  `u9d/ko17/world` the caption's text box went from 48 to 59 px wide.
- The `footer`'s four in light and parchment, as in iron at U9i and in this
  run: in `u9f/conditions/combat` the save line grew 4 px and the run time
  after it moved 3 to 4 px.

Five windows did not act in the full run, each the ride's row press on the
map after the Ascent panel's Show in map (`u9h/attempt/`: gothic, dark and
light `clone17/f17_hamlet_forge`, light `clone17/ascent_foot`, iron
`fight17/ascent_foot`). Run alone, they pressed, except in gothic, where
one or the other failed twice more before both pressed; one failure gave
the point: "row covered by nothing at 951,-775 in 1440 x 900", the row 775
px above the view right after its scroll. Since then `pressSel` measures
again before it gives up (`RETRY`); gothic's four attempt windows, the
last rerun, pressed with it at the first try.

U11b's run on the dev server: the branch at `84c2f32` (`f78deb9` on main) (the one time format
of U11b in), with the Facet core, gothic only, `--base
http://localhost:5604/`: 202 moved boxes against U9i's 206 (5,108
samples), every window acted, no `RETRY`, no `UNCLASSED` line, no page
exception or console error. The differences are counts inside known
classes: no `footer` move this time (4 at U9i), `map stop detail` 18
against 19 (empty) and 14 against 12 (size), `map title` 13 against 15,
`panel end` 38 against 36, `stations caption` 10 against 11. Ten headless
browsers of another session ran on the machine for most of it.

## 7. Changing it

- A window: add a step with `sample` to a run in `windows.mjs`, named
  `<port>/<what>`. `until` is an in-page expression; `settled(name, cond)`
  holds once `cond` has held for 3 s. Check it alone with `--only`, both
  builds, and read its `PROBE` lines.
- A seed: a save envelope (`format`, `savedAt`, `kernel`, `slices`) read
  from `localStorage['ksgb:development:save']` after playing to the state,
  saved as `scripts/boxes/seeds/<name>.json`. The repository is public: no
  personal text in a seed.
- A class: add `[name, test, what]` to `CLASSES` in `classes.mjs`; the
  first match wins. Name the port that kept the move, and say why in that
  port's `docs/UI.md` entry.
- The baseline: when a port changes the counts on purpose, run all five
  themes on both builds and write it again:
  `npm run boxes -- baseline build <logs> --name "<port>, the build without the art at <commit>"`,
  the same with `dev`. Name the change in the port's `docs/UI.md` entry.

## 8. What it does not check

These were parts of the ports' own browser checks and are not in the
harness: hit-tests of controls (U9c), focus rings and their reach (U9b;
`tests/themes.test.ts` holds the CSS), a scrollbar gutter that comes (the
browser runs with hidden scrollbars; the rule is `scrollbar-gutter:
stable`, `docs/UI.md` section 7), U9f's frame watch of a walk's first
frames, the trackers of named boxes across windows (U9g to U9i), phone
width (D3), the forge page.
