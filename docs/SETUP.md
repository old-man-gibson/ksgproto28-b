# Setup

`README.md` has the table of every npm script and the documentation map. This
file holds what is specific to a checkout: the optional art and the optional
Facet core.

## A checkout

1. Node 22 (`engines` in `package.json`, `.nvmrc`; the continuous integration
   runs 22). Install it from nodejs.org or with a version manager (`nvm use`
   and `fnm use` read `.nvmrc`). Nothing else in the install is tied to an
   operating system. The PATH workaround is Windows only: if `node` is not
   found in a tool shell there, prefix PATH with `C:\Program Files\nodejs`.
2. `npm ci`
3. `npm run verify`: svelte-check, the unit tests, the budgets, John, the
   build.
4. `npm run dev`: the dev server on port 5600.

The `budget`, `budget-world` and `speed` vitest projects of `verify` measure
wall-clock time. They fail by a few percent when other programs load the CPU.
Re-run with nothing else running before treating a failure there as real.

A checkout runs as it is. Two parts come from private sources and are not in
git; without them the game runs with fallbacks.

## Licensed art (optional)

`src/assets/licensed/`. Not in git (`.gitignore`). Without it: emoji icons,
the node diagram for maps, no portraits. `src/ui/licensed.ts` is the loader;
the folders keep the old build's `src/assets/` paths, so the old icon manifest
and tile sheet paths hold as they are:

| Folder | Holds | Named by |
|---|---|---|
| `enemies/` | battler portraits | a monster's `art` (`monsters.json`) |
| `packs/<source>/` | icon files | `src/ui/icons/manifest.json` |
| `tilemaps/<pack>/` | tile sheets of the drawn maps | the map files (UI port U1) |
| `iron-r64/` | the Iron Threshold frame, ground, fonts | `src/ui/art.ts` |
| `gothic/` | the gothic theme's two faces (UI port U9) | `src/ui/art.ts` (`GOTHIC_FONTS`) |

The files are the owner's copies, bought or licensed per pack, kept outside
git. On the owner's machine the masters of `enemies/`, `packs/` and
`tilemaps/` are in the old build's checkout (`src/assets/` there, the same
subfolder names); the Iron Threshold files come from its design pack
(`docs/IRON.md`) and the gothic fonts from npm (below). Every file in these
folders is a build input. Copy only the files the game names. Copy; do not
link: Vite resolves a junction to its real path and refuses or misses the
files. `tests/licensedArt.test.ts`
checks every named file when the folder is there. A dev server reads the
globs at start: restart it after adding files.

The Iron Threshold theme reads `src/assets/licensed/iron-r64/` (frame, ground
texture, four fonts; `docs/IRON.md`). Without the folder the theme uses a plain
border, a flat ground and the system fonts.

The gothic theme reads `src/assets/licensed/gothic/`: ten `.woff2` files, the
latin and latin-ext subsets of Cinzel 400 and 500 and of EB Garamond 400,
400 italic and 600. They come from the npm packages `@fontsource/cinzel` and
`@fontsource/eb-garamond` (SIL OFL 1.1; version 5.3.0 was used). To get them:
install both packages in an empty folder outside this repository (`npm
install @fontsource/cinzel@5.3.0 @fontsource/eb-garamond@5.3.0`) or fetch
each with `npm pack` and unpack it, then copy the `.woff2` files that
`GOTHIC_FONTS` in `src/ui/art.ts` names (for example
`cinzel-latin-400-normal.woff2` and `cinzel-latin-ext-400-normal.woff2`) from
each package's `files/` folder into `src/assets/licensed/gothic/`. Do not add
the packages to this repository's `package.json`. Without the folder the theme falls back to Georgia and the
browser's serif.

## The Facet core (optional)

Facet abilities (`src/systems/facet`) run on the FACET core: the files
`facet.*.js` and `MANIFEST.json` of the Facet repository's `core/` folder.
That repository is a separate checkout on the owner's machine; it has no git
remote. The core lives in `src/systems/facet/core/`, which git ignores.

The core is optional. Without it (the continuous integration has none) the
build, the tests and the game run with Facet off; Facet abilities are
unavailable. `?facet=on` and the command `facet/switch` answer "Facet core
not installed" and stay off. The tests that need the core are skipped, and
`tests/facet.test.ts` prints one test saying so.

To install it:

```
npm run facet:install -- <source>
```

or set `FACET_CORE_SRC=<source>` and run `npm run facet:install`.
`<source>` is the Facet repository, its `core/` folder, or the old KSG
repository (its `src/core/facet/` holds a copy). The script checks every file
against `src/systems/facet/core.lock.json`, the version this build was
tested with, and copies nothing on a mismatch. `--any-version` copies a
different version anyway; the abilities then follow that version.

After installing: `npm run verify` runs the Facet tests too. Restart a
running dev server: the core is loaded at build time (`import.meta.glob` in
`src/systems/facet/load.ts`).

To update the core: copy the new version, run the tests, then write the new
hashes (the new `MANIFEST.json`'s `sha256`) into `core.lock.json` in the same
commit as any change the new version needs.
