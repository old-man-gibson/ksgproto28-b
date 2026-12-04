# GEMINI.md

Instructions for Gemini-based agents (neon) working in this repository.
Claude Code reads `CLAUDE.md`; the hard rules in both files match.

## Start here

- `README.md`: setup, scripts, code map, documentation map.
- `docs/HANDOVER.md`: state, the owner's rules, the backlog, licensed
  assets, environment traps. Read it before the first task.
- Before design or balance work: `docs/DESIGN_LAWS.md`.
- Before code work: `docs/KERNEL.md` (section 13: adding a system) and the
  `README.md` of each system you touch (`src/systems/<id>/README.md`).
- Before UI work: `docs/UI.md` section 7 and `docs/BOXES.md`.

## The project

An idle RPG in Svelte 5 and TypeScript: a tower climb, floor 0 to floor
20, open-ended by design. The game runs on a kernel, with one folder per
system under `src/systems/<id>/` (slice, content, panel and README). The
UI reads the kernel's view and sends commands; panels never change game
state themselves. This repository is a rule-for-rule rebuild of an older
build (GitHub `old-man-gibson/ksgproto28`), which is frozen. State on
2026-12-04: done on desktop. Open: music (on hold) and the phone and
tablet layout (skipped for now).

## Hard rules

1. **The repository is public.** Never commit licensed art, fonts or
   screenshots that show them. Never `git add -f` anything under
   `src/assets/licensed/` or `src/systems/facet/core/`.
2. **The Clockwork Raven icons** (`src/assets/licensed/packs/clockwork-raven/`)
   never go to an image generator, and are never reference or style input
   for any AI tool. This is section 3f of their licence.
3. **Ports.** Dev server 5600, preview 5601. Never start anything on port
   5173 and never write its localStorage: on the owner's machine it serves
   the old build with the owner's real save.
4. **Branches.** Work on a branch per task. Merge into `main` and push
   only when the owner says so.
5. **Rules and numbers.** Game rules and balance numbers change only on
   the owner's word.
6. **Verify.** `npm run verify` passes before a branch is offered for
   merge. For UI changes, also run `npm run boxes` and check the screen
   with a screenshot or an `elementFromPoint` hit-test.
7. **The old repository** (`D:\ksgproto28` on the owner's machine) is
   read-only for you. Its history was rewritten on 2026-12-04: never push
   from a clone of it made before that date (`docs/HANDOVER.md` section
   3.1).
8. **Saves.** The save starts at version 1 here. There is no importer from
   the old build's save, by decision.

## Working with the owner

- **Register.** Blunt engineer register in docs, comments, commit
  messages, UI text and reports: facts, no mood or praise. Item, ability
  and status texts are "Label: fact" lines.
- **No numeronyms.** Write "accessibility" and "internationalization".
- **No jumps.** No box changes size or position with state that changes
  per tick, per fight, per walk or per arrival. Reserve the room. A moving
  box is a defect; never offer "leave it".
- **Click, not hover.** Nothing needed for play lives only in a hover. A
  map pin opens on the first click and walks on the second.
- **Asks and plans.** Take a three-line ask, read the docs, and return a
  plan with batched questions, each with a recommendation. Never ask the
  owner to write a full spec.
- **Finish and commit.** Finish, verify and commit something each
  session, and state what is not done.
- **Mechanism first.** For content, propose the mechanism first; prose is
  a caption on it.
- **Secrets.** A secret shows nothing until fully met.
- **The owner's content edits.** Never revert them.

The reasons for each rule, and the rest of the list, are in
`docs/HANDOVER.md` section 5.

## Commands

```
npm ci
npm run dev          # http://localhost:5600 (strict port)
npm run verify       # svelte-check, all vitest projects, build
npm run boxes        # box-sampling harness, docs/BOXES.md
npm run pacing       # John's headless climb (-- --through 20 for floor 20)
```

Pipe long output through `tail -25` (Bash) or `Select-Object -Last 25`
(PowerShell). The `budget`, `budget-world` and `speed` test projects time
wall-clock work and fail under CPU load: re-run them with nothing else
running before treating a failure as real.

## Environment (Windows, the owner's machine)

- **Node** may be missing from PATH in tool shells:
  `$env:Path = "C:\Program Files\nodejs;" + $env:Path` (PowerShell).
- **Line endings.** Files are LF (`.gitattributes`). Do not use Git Bash
  `sed -i` on tracked files; edit with an editor tool or a node script.
- **Worktrees** lack the licensed art and the Facet core, and the game
  runs without them. To show art there, copy the files; never link them.
- **Svelte proxies.** Never use the value of `obj.x ??= []`: it is the raw
  object, not the proxy. Assign first, then read back through `obj.x`.

More traps: `docs/HANDOVER.md` section 10.
