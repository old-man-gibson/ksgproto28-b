# ksgproto28-b

An idle RPG for the browser, built with Svelte 5, TypeScript and Vite.
The player climbs a tower, floor 0 to floor 20 for now and open-ended by
design, through many interlocking systems: martial techniques, arcane,
divine and psionic magic, alchemy, cooking, smithing, mutagens,
runecarving and rolled unique abilities. The working title is "the kitchen
sink game": the breadth is deliberate.

This repository is a rebuild of an older build
([old-man-gibson/ksgproto28](https://github.com/old-man-gibson/ksgproto28)),
ported rule for rule onto a kernel with one folder per system. The old
build is frozen and kept as the reference.

## Status (2026-12-04)

- **Done on desktop.** The kernel, the spine (floor 0 to the first
  prestige), ten systems, content to floor 20, and the UI ports U0 to U11.
  CI is green.
- **Parity.** Measured against the old build: `docs/CONTENT.md` section
  15.5.
- **Open.** Music (on hold) and the phone and tablet layout (U10, skipped
  for now).
- **Handover.** The state, the owner's rules, the backlog and the licence
  terms are in [`docs/HANDOVER.md`](docs/HANDOVER.md).

## Requirements

Node 22 or later (`.nvmrc`). Windows, macOS or Linux. `npm run boxes`
also needs Microsoft Edge or another Chromium browser.

## Quick start

```
npm ci
npm run dev       # http://localhost:5600
npm run verify    # what CI runs
```

A fresh clone has no licensed art and no Facet core. The game runs
without them, with emoji icons, map diagrams, no portraits and Facet off.
See [`docs/SETUP.md`](docs/SETUP.md) for adding them.

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Vite dev server on port 5600 (strict). Saves under the localStorage key `ksgb:development:save`. |
| `npm run forge` | The dev server with the content forge (`/forge/`) open. |
| `npm run build` | Production build into `dist/` (relative base). Saves under `ksgb:production:save`. |
| `npm run preview` | Serves `dist/` on port 5601. |
| `npm run check` | svelte-check: types and Svelte diagnostics. |
| `npm test` | The vitest projects `unit`, `budget`, `budget-world`, `speed` and `john`, in order. |
| `npm run verify` | `check`, the same vitest projects, then the build. CI runs this on every push and pull request. |
| `npm run pacing` | John, the headless test player, climbs floors 0 to 6 on seeds 42, 7 and 1234 and prints a per-floor table: finish times, knockouts, boss tries, level, gold. Add `-- --through 20` for the whole climb; the script's header lists the other options. |
| `npm run boxes` | The box-sampling harness that finds boxes that move or change size ([`docs/BOXES.md`](docs/BOXES.md)). Needs a running dev server or preview. |
| `npm run facet:install` | Installs the optional Facet core from a local source ([`docs/SETUP.md`](docs/SETUP.md)). |

The `budget`, `budget-world` and `speed` projects measure wall-clock time
and can fail when other programs load the CPU. Re-run them on a quiet
machine before treating a failure as real.

## Code map

| Path | Contents |
|---|---|
| `src/kernel/` | The kernel: the tick, commands, the published view, derived stats, the random number generator, saves, storage and migrations ([`docs/KERNEL.md`](docs/KERNEL.md)). |
| `src/systems/<id>/` | One folder per system: its slice of the save, its content, its panel and its `README.md`. |
| `src/ui/` | The shell, `tokens.css` (the only stylesheet with colours and type), themes and shared components. |
| `forge/` | The content forge. |
| `tests/` | vitest projects; `tests/john.ts` is the headless test player. |
| `scripts/` | Pacing, the boxes harness, the Facet installer, and one-shot port tools that read a checkout of the old build. |
| `docs/` | Design and engineering docs (below). |

## Documentation

| File | Covers |
|---|---|
| [`docs/HANDOVER.md`](docs/HANDOVER.md) | Start here: state, the owner's rules, backlog, licensed assets, environment traps. |
| [`docs/DESIGN_LAWS.md`](docs/DESIGN_LAWS.md) | The binding design laws, with their sources. |
| [`docs/SETUP.md`](docs/SETUP.md) | Checkout, the optional art and fonts, the optional Facet core. |
| [`docs/KERNEL.md`](docs/KERNEL.md) | The kernel contract and its decisions; section 13 adds a system. |
| [`docs/REBUILD.md`](docs/REBUILD.md) | Why the rebuild exists, its decisions and build order, and the state at handover. |
| [`docs/UI.md`](docs/UI.md) | UI decisions D1 to D7, the UI port log, section 7 still-box rules. |
| [`docs/BOXES.md`](docs/BOXES.md) | The box-sampling harness. |
| [`docs/PERFORMANCE.md`](docs/PERFORMANCE.md) | Speed and budget measurements and method. |
| [`docs/IRON.md`](docs/IRON.md) | The Iron Threshold theme. |
| [`docs/SPINE.md`](docs/SPINE.md) | Port log, steps 2 and 3 (spine and systems), parity tables for floors 0 to 6. |
| [`docs/CONTENT.md`](docs/CONTENT.md) | Port log, step 4 (content to floor 20), parity for floors 0 to 20. |
| [`docs/plans/`](docs/plans/) | Designs that are not built. |
| `src/systems/<id>/README.md` | Each system's own specification. |

## Assets and credits

No third-party art or font files are in this repository. Both
repositories are public, and the licences forbid redistributing the
files. The game loads them, when present, from `src/assets/licensed/`
(gitignored). Terms and folders: [`docs/HANDOVER.md`](docs/HANDOVER.md)
section 8.

- Monster portraits: Ækashics (Aekashics) — akashics.moe
- Icons: Clockwork Raven – Additional Art Assets
- Fonts: Cinzel and EB Garamond (SIL OFL 1.1)

## Licence

There is no licence file. All rights are reserved by the owner.
