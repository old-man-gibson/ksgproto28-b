# ksgproto28-b

Rule-for-rule rebuild of an idle RPG. The old build (GitHub
`old-man-gibson/ksgproto28`) is frozen for features. Svelte 5, TypeScript,
Vite, vitest. Gemini-based agents read `GEMINI.md`, which carries the same
hard rules: change both files together.

Start with `docs/HANDOVER.md` (state, rules, backlog) and `README.md` (setup,
scripts, documentation map). Read `docs/REBUILD.md` (the plan and the owner's
decisions) and `docs/KERNEL.md` (the contract and the "how to add a system"
checklist) before changing anything. The UI step is done: `docs/UI.md` is its
record, and its section 7 holds the rules that keep a box still.

## Hard rules

- **This repository is public. No third-party art in git.** No licensed or
  free third-party pixels, and no screenshots that show them. All such files
  live under `src/assets/licensed/`, which is ignored. See `.gitignore`. A
  checkout without that folder must still run.
- **The Clockwork Raven icons** (`src/assets/licensed/packs/clockwork-raven/`)
  never go to an image generator and are never reference or style input for
  any AI tool (licence section 3f; `docs/HANDOVER.md` section 8).
- **The old build is read-only** (on the owner's machine: `D:\ksgproto28`).
  It is the reference for every game rule it implements. Never edit it. Never
  start a server on port 5173 and never touch its localStorage: the owner's
  real save of the old build is served there. Its history was rewritten on
  2026-12-04: never push from a clone of it made before that date
  (`docs/HANDOVER.md` section 3.1).
- **Game rules and numbers change only on the owner's word.** Merge into
  `main` and push only when the owner says so.
- **The save starts at version 1 here.** There is no importer from the old
  save.

## Commands

- `npm run verify`: svelte-check, vitest, build. Must pass before a commit.
- `npm run dev`: dev server on port 5600 (strict). `npm run forge` opens the
  forge at `/forge/` on the same server.
- `npm test`: vitest only (projects `unit`, `budget`, `budget-world`,
  `speed`, `john`). `speed` holds catch-up to half the old build's time
  (`docs/PERFORMANCE.md` section 5).
- `npm run pacing`: John's climb, a per-floor table. Floors 0 to 6 by
  default; `-- --through 20` climbs to floor 20 (`scripts/pacing.ts`, header
  comment).
- `.claude/launch.json` holds the dev server entry `ksgb-dev`, the build
  preview entry `ksgb-preview` (port 5601, needs `npm run build` first) and
  `ksgb-dev-5602` (vite on port 5602, strict) for the browser preview tool.

## Environment

- The owner's machine is Windows 11 with PowerShell and Git Bash. Node 22 is
  required (`docs/SETUP.md`).
- Windows only: if `node` is not found in a tool shell, prefix PATH with the
  Node.js folder, usually `C:\Program Files\nodejs`.
- Git Bash `sed -i` rewrites line endings. Use the Edit tool for file edits.
- Keep only the tail of long command output.
- The dev server saves to `ksgb:development:save` in localStorage. A build
  saves to `ksgb:production:save`. They never share a slot.

## Code rules

- `src/kernel/` imports nothing outside itself: no Svelte, no DOM, no
  `import.meta`. Kernel and system code may not use `Math.random`, `Date` or
  `performance.now`.
- A system is one folder under `src/systems/`. Adding one edits no file
  outside that folder except tests and fixtures.
- State changes only through a command or the tick. The UI reads the
  published view and never the state.
- One system changes another through a request (`ctx.request`) when it needs
  the outcome in the same handler, through an event otherwise. It reads
  another with `ctx.read`. `docs/KERNEL.md` section 7a.
- A migrations file has `import type` and no other import.
- When a modifier source's inputs change, call `ctx.touch(sourceId)`.
- An action that does not happen returns or logs a reason. No silent returns.
- `src/ui/tokens.css` is the only stylesheet. Every other style is
  component-scoped. No `:global`.
- Check every panel in a browser at desktop width and at phone width.
  During the UI step the phone width check waits until U10 is taken up
  (`docs/UI.md`, decision D3). U10 is skipped for now (the owner,
  2026-12-02: desktop first), so U0 to U11 were checked at desktop width
  only.

## Writing rule

For docs, comments, commit messages, UI strings and reports: blunt engineer
register. Facts only. No mood or praise language. No numeronyms: write
"accessibility", not the abbreviation with a number in it.
