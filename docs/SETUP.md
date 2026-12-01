# Setup

## A checkout

1. Node 22 (the continuous integration runs 22). On Windows, if `node` is not
   found in a tool shell, prefix PATH with `C:\Program Files\nodejs`.
2. `npm ci`
3. `npm run verify`: svelte-check, the unit tests, the budgets, John, the
   build.
4. `npm run dev`: the dev server on port 5600.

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

Every file in these folders is a build input. Copy only the files the game
names, from the old build's main checkout (`D:\ksgproto28\src\assets\`, its
`docs/ENGINEERING.md` section 5). Copy; do not link: Vite resolves a junction
to its real path and refuses or misses the files. `tests/licensedArt.test.ts`
checks every named file when the folder is there. A dev server reads the
globs at start: restart it after adding files.

The Iron Threshold theme reads `src/assets/licensed/iron-r64/` (frame, ground
texture, four fonts; `docs/IRON.md`). Without the folder the theme uses a plain
border, a flat ground and the system fonts.

The gothic theme reads `src/assets/licensed/gothic/`: the ten `.woff2` files
the old build imported for it, the latin and latin-ext subsets of Cinzel 400
and 500 and of EB Garamond 400, 400 italic and 600. Copy them from the old
build's `node_modules/@fontsource/cinzel/files/` and
`node_modules/@fontsource/eb-garamond/files/` (both OFL-1.1, version 5.3.0);
the names are listed in `GOTHIC_FONTS`. Without the folder the theme falls back
to Georgia and the browser's serif.

## The Facet core (optional)

Facet abilities (`src/systems/facet`) run on the FACET core: the files
`facet.*.js` and `MANIFEST.json` of the Facet repository's `core/` folder.
That repository is private. The core lives in `src/systems/facet/core/`,
which git ignores.

Without the core: the build, the tests and the game run; Facet abilities are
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
