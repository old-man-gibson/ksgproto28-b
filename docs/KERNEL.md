# Kernel

The kernel is step 1 of `docs/REBUILD.md`. It holds no game rules. It is the
skeleton every system plugs into. This document is the contract.

## 1. Layout

| Path | Holds | May import |
|---|---|---|
| `src/kernel/` | The kernel. No Svelte, no DOM, no build-tool globals. | Its own files only |
| `src/systems/<name>/` | One system: declaration, migrations, content, panel, doc | The kernel; another system's `index.ts`; `src/ui/` from the panel files only |
| `src/systems/index.ts` | The system list, built from the folders | - |
| `src/systems/panels.ts` | The panel list, built from the folders | - |
| `src/ui/` | The shell: frame loop, save timer, theme, layout | The kernel, the lists |
| `src/worker/` | The catch-up worker | The kernel, the system list |
| `forge/` | The dev-only content editor | The kernel, the system list, `src/ui/` |
| `tests/` | Tests and `tests/fixtures/<slice>/v<N>.json` | Anything |

`tests/structure.test.ts` enforces the import rules.

## 2. The system declaration

A system is a folder under `src/systems/`. Its `index.ts` default-exports
`defineSystem({...})`. The kernel reads the declaration; nothing else
registers a system. There is no shared state type: the system exports its own
slice type.

| Field | Meaning |
|---|---|
| `id` | Equals the folder name. Lower case letters, digits, hyphens. |
| `version` | Version of the slice shape. Starts at 1. |
| `initial()` | A new slice. Must be JSON. |
| `migrations` | Step N takes slice data from version N to N + 1. Imported from `./migrations`. |
| `stats` | Derived values the system owns, each with a base. Ids start with `<id>/`. |
| `modifiers` | Modifier sources. Ids start with `<id>/`. A source may list `dependsOn`. |
| `resolve(ctx)` | Optional. Computes every stat under `<id>/` that has no base (section 6). |
| `tick(ctx)` | Runs once per tick. |
| `commands` | `handle(commandDef, (ctx, payload) => result)`. Types start with `<id>/`. |
| `events` | `on(eventDef, (ctx, event) => void)`. Any system's events. |
| `requests` | `answer(requestDef, (ctx, payload) => result)`. Types start with `<id>/`. |
| `content` | Registry name to `registry(schema, data, title)`. |
| `view(ctx)` | What the UI reads. Returns new objects, never the slice. |
| `order` | Tick order, lower first. Ties run in id order. Default 0. |
| `newRun(ctx, previous)` | Optional. Runs after a new run replaced every slice (decision 30). `previous(system)` reads a slice as the old run left it. |
| `catchUpHold` | Optional. `{ holds(ctx), held(ctx, ticksLeft) }`: stops offline catch-up while it holds (decision 35). A system that also holds play is not asked: catch-up reads the kept play-hold answer. |
| `playHold` | Optional. `{ holds(ctx), held(ctx) }`: holds play; a tick while it holds runs `held` instead and leaves the tick number as it was. The kernel keeps the answer of `holds` and asks again after `ctx.holdChanged()`, a load, a reset and a new run (decision 36). |
| `secondTick(ctx)` | Optional. Asked after each tick that ran the systems, in play and in catch-up; true runs one more tick at once, which asks no play hold and no second tick. May write the own slice. At most one system (decision 39). |

`defineSystem` throws on a bad id, a missing or extra migration step, and a
stat, source, command or request outside the system's namespace.

The context (`ctx`) given to `tick`, command handlers and event handlers:

| Member | Use |
|---|---|
| `state` | The system's own slice. Mutate in place. |
| `tick` | Current tick number. |
| `catchingUp` | True while the kernel runs offline catch-up (decision 34). |
| `rng` | The seeded generator: `next()`, `int(n)`, `chance(p)`. |
| `content` | `all<T>(registry)`, `get<T>(registry, id)`. |
| `derived(stat, entity?, variant?)` | A derived value. `entity` defaults to the player. |
| `stats(entity?, variant?)` | Every derived value of an entity, as a read-only map. |
| `modifiers(entity?)` | Every modifier collected for an entity, read-only. |
| `read(otherSystem)` | Another system's slice, read-only. |
| `emit(event, payload, source?)` | Queue an event. `source` defaults to the system id. |
| `request(request, payload)` | Ask the system that answers `request`. Returns its answer now. |
| `touch(sourceId, entity?)` | Bump a modifier source's change counter, for every entity or for one. |
| `dropEntity(entity)` | Forget the derived values of an entity that no longer exists. |
| `skip(action, reason)` | Log an action that did not happen, outside a command. |
| `endRun()` | End the run: after the current command or tick step drains, every slice starts new and each `newRun` runs (decision 30). |
| `holdChanged()` | The system's play hold may have started or ended: after the current command or tick step drains, the kernel asks its `playHold.holds` and keeps the answer (decision 36). Nothing without a play hold. |

## 3. State and commands

- The kernel owns one plain object: `{ kernel: { tick, rng }, slices: { <id>: ... } }`.
- State changes in two ways only: `kernel.dispatch(command)` and `kernel.tick()`.
  `kernel.step()`, the hand step of the pause, is a tick of the systems
  with no second tick (decision 40).
- A command is `{ type, payload }`. `defineCommand<P>('counter/buy')` gives a
  typed builder. A handler returns `OK` or `skipped(reason)`.
- The UI never holds the state. It holds `kernel.view()`: a new object per
  call, built from each system's `view`. A system's entry is the object of
  the call before while nothing its view read has changed (decision 38). The
  shell stores it in a `$state.raw` field and replaces it after each batch of
  ticks and each command. In dev the view is deep-frozen.
- A view reads through its context only: its slice, `read`, the derived
  reads, `tick` and `content`. Nothing else may change what it returns.
  `kernel.staleViews()` lists the systems whose kept view differs from a new
  build; tests call it as they call `staleStats()`.
- `src/ui/game.svelte.ts` is the only file that owns a kernel in the page.
  Panels call `send(command)` and `viewOf(system)`.

## 4. Tick and determinism

- 10 ticks per second (`TPS`, `MS_PER_TICK`).
- `kernel.tick()` reads the kept answers of the play holds (decision 36):
  while the first holder in system order holds, no system ticks and the
  tick number stays; the holder's `held` runs and its events drain. No tick
  asks a holder. Commands and views are not held.
- `TickAccumulator` turns frame time into ticks. One frame runs at most 30
  ticks; the remainder is dropped.
- A gap longer than 3 seconds goes to catch-up (section 8), not to the
  accumulator.
- The pause is the page's (`src/ui/pace.ts`, decision 40): a paused page
  runs no tick and drops the frame's time, however long. `kernel.step(n)`
  runs `n` ticks of the systems by hand.
- The random generator is mulberry32. Its whole state is `state.kernel.rng`,
  so a save holds it.
- Kernel and system code may not use `Math.random`, `Date` or
  `performance.now`. A test scans for them. Wall-clock time enters only as an
  argument (`save(now)`).
- `tests/determinism.test.ts`: the same seed and commands give the same state;
  a run split by a save and a load gives the same state as the whole run.

## 5. Save

- One envelope: `{ format, savedAt, kernel: { version, data }, slices: { <id>: { version, data } } }`.
  Each slice has its own version.
- A system that changes its slice shape bumps `version`, adds one step to its
  `migrations.ts` and adds one fixture file. No other file changes.
- A migrations file may contain `import type` and no other import, no dynamic
  import, no `require`, no `import.meta`, no re-export. Ids and numbers it
  needs are written as literals. `tests/migrations.test.ts` enforces this for
  `src/kernel/migrations.ts` and every `src/systems/**/migrations.ts`, and
  checks that a system's `index.ts` takes `migrations` from `./migrations`.
- Fixtures: `tests/fixtures/<id>/v<N>.json`, one per version, slice data only.
  The tests check that each step turns fixture N into fixture N + 1, that
  every fixture loads, and that the game runs on it. Fixture N + 1 is the
  output of step N on fixture N; write it by running the step, then read it.
- `kernel.load(envelope)` builds the whole new state first and swaps it in
  only on success. On failure the running state is unchanged.
- Storage key: `ksgb:<mode>:save`, from `storageKey(mode)`. `mode` is Vite's
  build mode, so the dev server uses `ksgb:development:save` and a build uses
  `ksgb:production:save`.
- `SaveStore` locks itself when a read fails, and the shell locks it when
  `kernel.load` fails. A locked store refuses every write. The only way out is
  `setAsideBroken`, which copies the stored text to `<key>.broken.<time>`
  first. The shell shows the error and a button for this. The Menu's Import
  and Reset (UI port U8b) call it too, after the new state is loaded and
  before they write it; a refused import leaves the lock.

## 6. Derived values

- A modifier source is `{ id, dependsOn?, collect(ctx) => Modifier[] }`.
  `collect` reads state and content, and `ctx.entity`. It may not read
  derived values.
- Each source has a change counter. The cache key is built from the counters
  of every registered source. There is no list to maintain: a new source is
  in the key because it is registered.
- Rule for system code: when you change something a source's `collect` reads,
  call `ctx.touch(sourceId)`. Loading a save touches every source.
- `kernel.staleStats()` recomputes everything without the cache and returns
  the stats that differ. An empty list means no `touch` is missing. Call it in
  the tests of every system that has a source.

Entities:

- A derived value belongs to an entity. The player is `PLAYER` (`'player'`),
  the default of every read. Any other id is an entity too: a monster in a
  fight is one. The kernel does not know what an entity is; the system that
  owns it does.
- A source is collected once per entity. `collect` returns the modifiers of
  `ctx.entity`, and an empty list for an entity it has nothing to say about.
  The player and a monster go through the same sources, the same cache and
  the same resolver.
- `ctx.touch(sourceId)` bumps the source for every entity.
  `ctx.touch(sourceId, entity)` bumps it for one entity; the others keep
  their cache.
- An entity gets its record on first read or touch. `ctx.dropEntity(entity)`
  removes the record when the entity is gone (a monster dies). The player
  cannot be dropped. A load drops every entity but the player; their values
  are rebuilt on first read from the loaded state.
- `staleStats()` checks every entity that has a record. A stale stat of
  another entity is reported as `<entity> <stat>`. `kernel.entities()` lists
  the entities that have a record.

How a value is computed:

- **Default formula.** A stat a system declares in `stats` with a base is
  `(base + sum of add modifiers) * product of mult modifiers`.
- **Resolver.** A system that declares `resolve(ctx)` computes every stat
  under `<id>/` that has no base. It gets `ctx.mods`, every modifier
  collected for the entity that targets `<id>/`, from every source in source
  order, and returns a record of stat id to value. Every returned id starts
  with `<id>/`. It is a pure function of `mods`, `entity`, `variant` and
  `content`: the context has no slice and no `read` (decision 32).
- A modifier may carry more fields than `stat`, `kind` and `value` (a label,
  a gate, an origin). The kernel passes them through; the resolver reads them.
- A modifier must target a declared stat, or a target under the prefix of a
  system with a resolver. Any other target throws. A target under a
  resolver's prefix is the resolver's to check.
- **Variant.** `derived(stat, entity, variant)` asks the resolver for a
  second block from the same collected modifiers. The variant is an opaque
  string the resolver defines; `''` is the plain block. Variants are cached
  with the entity and rebuilt with it. The default formula ignores the
  variant.

Groups (decision 32):

- The collected modifiers of an entity are split by target into groups: one
  per resolver prefix, and one for the stats with a base.
- A touched source is collected again on the next read. Its modifiers are
  compared with what it returned before, group by group, by value. A group
  with no difference keeps its result: a resolver keeps its output for every
  variant. Only the groups that differ are computed again.
- `ctx.resolved(prefix, entity?, variant?)` returns a resolver's output. It
  is the same object while the group's modifiers are unchanged, so a reader
  may key its own cache on it: `statBlockOf` keys the stat block on the
  output of `stats/`. A key on `ctx.stats()` changes whenever any group
  changes.
- `ctx.stats()` returns a table that reads the groups in place; making one
  copies nothing.

Dependencies between sources:

- A source whose `collect` reads another system's slice lists the sources of
  that system that cover what it reads: `dependsOn: ['resources/locks']`. A
  touch of a listed source touches the dependent source in the same call.
- The kernel throws at creation on a dependency that names no registered
  source, and on a cycle.

## 7. Events

- `defineEvent<P>('counter/milestone')` declares a typed event.
- `ctx.emit(event, payload, source?)` queues it. Every event carries `type`,
  `source`, `tick` and `payload`.
- Delivery happens after the current handler returns, in emit order, to the
  subscribers in system order. A handler may emit more events.
- More than 100,000 events in one drain throws; that is a loop.
- A system subscribes through `events` in its declaration. It does not edit
  the emitting system.
- `kernel.onEvent(listener)` is for the UI and tools. It runs after the
  systems and is not part of the simulation.

## 7a. Requests

- `defineRequest<P, R>('statuses/apply')` declares a typed request: a
  payload type and a result type.
- The owning system declares the answer: `requests: [answer(def, (ctx, payload) => result)]`.
  One answer per type. The type starts with the system id.
- `ctx.request(def, payload)` runs the answer at once, with the answering
  system's context, and returns its result to the caller. The answer changes
  its own slice only, and may `touch` its own sources.
- Events an answer emits are queued. They are delivered after the handler
  that made the request returns.
- A request no system answers throws. More than 32 nested requests throw;
  that is a loop.
- A view cannot make a request.

Which to use:

| Need | Use |
|---|---|
| Read another system's state | `ctx.read(system)` and that system's exported read functions. |
| Change another system, and the caller needs the outcome in the same handler (what landed, how much was paid) | A request the other system declares. |
| Change another system, no outcome needed | An event the other system declares and subscribes to (decision 27). |
| Tell whoever listens that something happened | An event the emitter declares. |

An answer returns copies, never a reference into its slice.

## 8. Headless runner and catch-up

- `runHeadless(kernel, { ticks, commands })` runs ticks and scheduled commands
  with no DOM. `commands` is a list of `{ at, command }`, `at` in ticks from
  the start of the run.
- `catchUp({ systems, envelope, ticks, commands, now })` loads an envelope
  into a new kernel, runs it with `runHeadless`, and returns the new envelope.
  JSON in, JSON out. `catchUpRun` takes the same input and returns the
  envelope with the ticks run, the system whose catch-up hold stopped the
  run, and what an `atHold` probe read at that stop, before the holder's
  `held` (decision 39). The page and the worker call `catchUpRun`.
- `catchUp` creates its kernel with `catchingUp: true`: `ctx.catchingUp`
  is true in every handler of that run and false in every other kernel
  (decision 34).
- A play hold (decision 36) is read inside `kernel.tick()`, so a
  `runHeadless` loop without `hold` spends a held tick: its count is the
  loop's, not the kernel's tick number. A system with a play hold declares
  `catchUpHold` as well (`defineSystem` checks); with `hold`, `runHeadless`
  runs each tick through `tickAfterHolds`, which skips the play-hold read,
  so the catch-up check is the one check of the tick.
- `catchUp` checks every system that declares `catchUpHold` before each
  tick (`kernel.catchUpHeld(ticksLeft)`): a system with a play hold by its
  kept answer, the others by asking `holds`. On the first that holds it
  stops, the holder's `held` runs with the ticks left, and its events are
  delivered (decision 35). `runHeadless` asks only with the option `hold`,
  which `catchUp` sets; a run that stopped reports `ticks` run and `heldBy`.
- `src/worker/catchup.worker.ts` calls `catchUpRun` and nothing else. The
  page sends `kernel.save(now)` and loads the reply's envelope with
  `kernel.load`. If a worker cannot be created, `src/ui/catchup.ts` calls
  `catchUpRun` on the main thread. A catch-up of a minute or more opens the
  offline summary (`src/ui/offline.ts`), built from the published views
  before and after.
- Offline time is capped at 8 hours (`OFFLINE_CAP_MS`).
- A paused page asks no catch-up, and a save while paused stamps the wall
  clock, so the next boot owes only the time the page was closed (decision
  40). The pause is not saved.
- The offline budgets are in `tests/budgets.test.ts`, the vitest project
  `budget`. `npm test` and `npm run verify` run the project `unit` (every
  other test file, in parallel workers) and then `budget` alone, so a budget
  measures the simulation and not how many test files share the processor.
  Until spine port 5 the budget cases ran inside the parallel run, in
  `tests/runner.test.ts`, `tests/statusSystem.test.ts` and
  `tests/combatBudget.test.ts`; the "inside the full test run" numbers below
  are from that arrangement. Under machine load they failed with the code
  unchanged: floor 1 fights took 12,600 to 14,600 ms inside the run and
  4,400 ms alone.
- `tests/runner.test.ts` checks that catch-up equals running in place. The
  first budget was 2,000 ms for 8 hours (288,000 ticks). Measured with the
  systems of spine port 1: 470 to 530 ms alone, up to 840 ms inside the full
  test run (the toy system alone took about 60 ms). Measured on 2026-11-16
  with spine port 2, same machine and same hour: 700 ms alone, against 650 ms
  for port 1, and 1,150 ms inside the full test run. Spine port 3 (five more
  systems, none with a tick), same machine: 700 to 715 ms alone, 1,106 ms
  inside the full test run. Lower or raise the budget as real systems land;
  do not delete the test.
- That test runs a character with no condition. `tests/statusSystem.test.ts`
  has a second budget, 8,000 ms, for 8 hours with a condition that deals
  damage on every tick: measured 2,650 ms alone and 4,070 ms inside the full
  test run (1,450 ms alone with a condition that only changes stats). The cost is the events of the damage, four per
  tick. Spine port 3: 3,096 ms alone, 3,944 ms inside the full test run.
- Spine port 4 (combat), measured on 2026-11-17, same machine. No fight, no
  condition: 929 ms alone, 1,447 ms inside the full test run; the budget of
  `tests/runner.test.ts` was raised to 3,000 ms. With a bleed held: 3,561 ms
  alone, 5,577 ms inside the full run; budget 8,000 ms. A third budget,
  `tests/combatBudget.test.ts`: 8 hours of fights at a floor 1 table through
  `runHeadless`, 3,931 ms alone and 7,126 ms inside the full run for 9,673
  kills; budget 12,000 ms. Each budget test sets its own time limit above
  its budget, so the budget is what fails and not the test runner's default
  of 5,000 ms.
- Spine port 5 (techniques, casts, workings), measured on 2026-11-17, same
  machine. No fight, no condition: 918 ms alone, 1,348 ms inside the full
  test run. With a bleed held: 3,650 ms alone, 5,718 ms inside the full
  run. Floor 1 fights: 4,104 ms alone, 8,781 ms inside the full run, the
  same 9,673 kills. The three budgets are unchanged. A fourth run in
  `tests/combatBudget.test.ts`: 8 hours at the Tunnels of floor 6 (goblin,
  hobgoblin, firetongue, witch doctor, groups of up to three) with a
  character the probe makes fit for the floor: 11,500 to 12,400 ms alone,
  11,700 ms inside the full run, for 11,231 kills, 1 defeat, 1,954 casts
  and 1,615 techniques; budget 20,000 ms. A profile of that run puts about
  5 of 13.8 seconds in building stat tables (`build` of the kernel cache,
  `tableOf` and `computeBlock` of `stats`, `statBlockOf`): a group of up to
  three monsters is three entities to build, and each condition landing on
  either side rebuilds a block. The casts and the techniques are not in the
  first 30 entries of the profile. Decision 4 (one cache for all stats)
  left per-stat dependency tracking until a measurement asked for it; this
  one does. It is listed for port 7 in `docs/SPINE.md`.
- Spine port 6 (world, ladder, knockout, weather), measured on 2026-11-17,
  same machine, each alone. Four more systems tick. No fight, no condition:
  1,231 to 1,234 ms (port 5: 918). A condition held: the case holds a
  timerless poison now, 4,963 to 5,003 ms, with a knockout each time the
  recovery ends; the bleed of the earlier measurement is ended by the
  forced rest of the first knockout. Floor 1 fights sent to `combat`
  directly: 5,237 to 5,368 ms, the same 9,673 kills (port 5: 4,104).
  Floor 6 Tunnels sent to `combat` directly: 14,368 to 14,767 ms, 11,328
  kills, 1 defeat, 1,958 casts, 1,595 techniques (port 5: 11,500 to
  12,400). The four budgets are unchanged. Two new runs through the world
  system, the vitest project `budget-world` (`tests/budgetsWorld.test.ts`,
  a file of its own because one worker running all six passes the 60
  seconds vitest gives it to answer): the hunt activity at the Woods Edge
  of floor 4, a new character under the open sky, 18,923 to 19,656 ms, 9,834
  kills, 4 knockouts each followed by the return; the hunt activity at the
  Tunnels of floor 6 with the probe character, 18,608 to 19,636 ms, 11,360
  kills, 1 knockout. Budget 30,000 ms each. `npm test` and `npm run verify`
  run `unit`, then `budget`, then `budget-world`.
- Catch-up work (decision 32), measured on 2026-11-17, same machine, each
  run alone through `scripts/budget-runs.ts`, two rounds. Before is `main`
  at 7b59ba1 the same day.

  | Run of 8 hours | Before | After | Budget |
  |---|---|---|---|
  | No fight, no condition | 1,281 to 1,370 ms | 1,293 to 1,331 ms | 2,000 ms (was 3,000) |
  | A poison held | 4,841 to 4,939 ms | 4,857 ms | 7,500 ms (was 8,000) |
  | Floor 1 table sent to combat | 5,278 to 5,579 ms | 4,554 to 4,621 ms | 7,000 ms (was 12,000) |
  | Floor 6 Tunnels sent to combat | 14,383 to 15,643 ms | 9,386 to 9,777 ms | 15,000 ms (was 20,000) |
  | World: hunt, floor 4 Woods Edge | 19,226 to 19,293 ms | 9,157 to 9,515 ms | 15,000 ms (was 30,000) |
  | World: hunt, floor 6 Tunnels | 18,833 to 20,515 ms | 9,297 to 9,649 ms | 15,000 ms (was 30,000) |

  Every run ends on the same outcome digest as before (`tests/outcomeDigests.ts`).
  Profile before (`node --cpu-prof`, world floor 6, 19.9 s of simulation
  under the profiler): stat table builds 5.0 s (`statBlockOf` to the kernel
  `build`, the stats resolver, `tableOf`), the `skills/check-discovery`
  handler 3.2 s, the rest spread over combat, statuses, resources and event
  delivery. What changed: (1) decision 32: the player's `stats/` block is
  kept while only stats outside `stats/` change; on floor 6 the player's
  plain block is computed 206 times instead of 25,301, its target variants
  529 times instead of about 3,000 (`scripts/cache-census.ts`); (2) `skillsTrainedBy` in
  `skills` keeps the skills a tag list trains; (3) `tableOf` uses precomputed
  keys; (4) event delivery holds each subscriber's context. Profile after
  (same run, 10.3 s under the profiler): combat tick 4.5 s, event delivery
  2.3 s, the player's status tick 1.2 s, the resources tick 1.0 s; by file,
  `combat/engine.ts` 1.45 s, `statuses/index.ts` 1.26 s, `kernel/derived.ts`
  0.96 s, `kernel/kernel.ts` 0.82 s. Monster blocks are still built once per
  monster (11,500 on floor 6): each rolls its attributes.
- Not met: the target of 5,000 ms for the world runs and floor 6. What is
  left is no longer one hot spot: about 1.4 million events per 8 hours on
  floor 6 (a `resources/healed` every tick, three events per condition
  damage tick), the per-tick work of combat, statuses and resources, and one
  stat block per monster. Further gains need work in those systems' tick
  paths, each checked against the digests.
- Catch-up pass 2, measured on 2026-11-17, same machine, each run alone,
  two rounds. Before is `main` at 243f981 (pass 1) the same day.

  | Run of 8 hours | Pass 1 | Pass 2 | Budget |
  |---|---|---|---|
  | No fight, no condition | 1,293 to 1,331 ms | 1,316 to 1,359 ms | 2,000 ms |
  | A poison held | 4,792 to 4,961 ms | 4,692 to 4,912 ms | 7,500 ms |
  | Floor 1 table sent to combat | 4,554 to 4,834 ms | 4,506 to 4,548 ms | 7,000 ms |
  | Floor 6 Tunnels sent to combat | 9,007 to 10,381 ms | 8,853 to 8,917 ms | 13,500 ms (was 15,000) |
  | World: hunt, floor 4 Woods Edge | 9,157 to 9,515 ms | 8,597 to 8,662 ms | 13,000 ms (was 15,000) |
  | World: hunt, floor 6 Tunnels | 9,272 to 10,638 ms | 8,578 to 8,817 ms | 13,000 ms (was 15,000) |

  Every outcome digest is unchanged. The poison run after pass 1, measured
  alone five times alternating with `main` at 7b59ba1 (a worktree at
  63bac7c, same source): 4,682 to 4,836 ms before, 4,792 to 4,961 ms after,
  about 2.6% slower in every pair. Cause: pass 1 made each status operation
  read the `stats/` resolver output at its start as well as the table. Pass
  2 reads it from the frozen table on first use (`resolvedOf`, decision
  33). Five pairs again: 4,656 to 4,825 ms before, 4,692 to 4,844 ms after,
  means 4,750 and 4,761, one pair in favour of the branch: no longer
  measurably slower.

  Profile at the start of pass 2 (floor 6, a wrapper timing every tick hook,
  event handler and request answer, inclusive and with its own overhead):
  combat tick 17.9 microseconds per tick, statuses tick 4.7, resources tick
  3.9; per event, `resources/damage` 3.0 and its subscribers 2 to 3 each
  (148,000 per 8 hours); per kill, `loot/roll` 33 and the ladder's floor
  check 18; about 1.9 million table reads and 1.8 million resolver-output
  reads. Pass 2 changes: resolver lookup by a map and the plain variant held
  in a slot; one shared empty split for sources that return nothing (most
  sources for a monster); a monster block built without the applied-modifier
  list the table does not read; the pool hooks read with precomputed ids;
  the swing's tag list built when the bar fills, not on every tick; the
  status operation fix above.

  Tried and dropped: a table that builds one merged map after 16 reads
  (floor 6 slower); a status operation that captures its frozen table on
  first read (a dirty record could then be collected after the operation
  changed the list, which changes results); the resolver's own block object
  handed to `statBlockOf` (its keys are not in `STAT_KEYS` order, so a
  reader that iterates it would see another order).

- Not met after pass 2: 5,000 ms for floor 6 and the world runs. The
  combat tick is half of each run, and it is many small steps per tick
  (cooldowns, enemy conditions and regeneration, the buff rotation asked of
  every action kind, the player's and each enemy's bar) and one stat block
  per new monster; the statuses and resources ticks and the event traffic
  are most of the rest. No step is above 10% of a run. Reaching 5 s needs a
  rework of those tick paths, for example combat keeping per-fight values
  that it now reads again each tick, with the digests as the check.

- Budgets raised 10% (user decision, 2026-11-18, step 3 cooking port).
  On this machine on 2026-11-18, `main` at 57912c9 failed four limits
  with no change: floor 1 7,043 ms (7,000), floor 6 13,963 ms (13,500),
  world floor 4 14,270 ms (13,000), world floor 6 14,952 ms (13,000). The
  cooking port adds two tick hooks (`cooking` at order -50, `meals` at 50;
  the old `Game.advance` ran meal steps before and after the conditions)
  and costs 3 to 6%, about 0.4 microseconds per tick; with both hooks
  removed the no-fight run equals `main`. Same hour, alternating,
  `scripts/budget-runs.ts`, ms:

  | Run of 8 hours | `main` | Cooking branch | Budget |
  |---|---|---|---|
  | No fight, no condition (5 pairs) | 1,796 to 1,888, mean 1,842 | 1,894 to 2,018, mean 1,952 | 2,200 (was 2,000) |
  | A poison held | 7,087 to 7,118 | 6,924 to 7,275 | 8,250 (was 7,500) |
  | Floor 1 table sent to combat | 6,333 to 6,708 | 6,716 to 7,496 | 7,700 (was 7,000) |
  | Floor 6 Tunnels sent to combat | 13,257 to 13,348 | 13,825 to 13,988 | 14,850 (was 13,500) |
  | World: hunt, floor 4 Woods Edge | 13,318 to 13,353 | 13,813 | 14,300 (was 13,000) |
  | World: hunt, floor 6 Tunnels | 13,187 to 15,082 | 13,804 to 16,405 | 14,300 (was 13,000) |

  The two-hook port is kept (folding the early step into the late hook of
  the tick before would change when a queued dish is eaten relative to a
  command between ticks). The machine's spread is wide: world floor 6 on
  `main` ran 13,187 to 15,082 ms within one hour.

- Idle budget raised 10% (user decision, 2026-11-21, step 4 port C3): 2,200
  to 2,420 ms. Run right after the unit project, as `npm run verify` runs
  it, `main` at a72b168 took 2,175 ms of 2,200 (99%) on this machine that
  day, every budget case about 30% over its figure alone; the C3 branch
  took 2,275 to 2,347 ms in three runs, and 1,791 ms in the budget project
  alone. The port's sea tick costs about 1% of the idle run with its cache
  of the next leg end (3% when it read the clock every tick; docs/CONTENT.md
  section 10.2). The other budgets are unchanged.

  | Run of 8 hours | Before | Now |
  |---|---|---|
  | No fight, no condition | 2,200 ms | 2,420 ms |

- Speed test against the old build (2026-11-21; factor 0.5, user decision
  of the same day). `tests/speed.test.ts`, the vitest project `speed`, run
  alone after `budget-world` by `npm test` and `npm run verify`.
  - Held: 8 hours of catch-up (288,000 ticks) in four states built from
    John inside the test (seed 42, Skip tutorial, through floor 7;
    `tests/speedStates.ts`): hunting floor 1, hunting floor 6, idle in town,
    hunting floor 7. Each run is divided by a yardstick (`tests/reference.ts`:
    a fixed workload with no game code, about 200 ms) measured in the same
    process right before it. Each attempt runs in a fresh Node process
    under vite-node (`tests/speedRun.ts`), as the old build's medians were
    measured (since 2026-11-22; before, in the worker). The case fails when
    `run ms / yardstick ms >= 0.5 x old ms / old yardstick ms`, with the old
    build's medians of `docs/PERFORMANCE.md` section 1.1. A failing state is
    measured once more, in a new process; the case passes if that attempt
    passes. The rebuild's kills must be within 10% of the old build's.
  - Reported, not held (printed, never fails): live play, `kernel.tick()`
    plus `kernel.view()` per tick against the old `game.tick()`; the floor 6
    save size against the old build's. Both fail the factor today.
  - The absolute budgets above stay. They cover other runs (a new
    character, a poison held, the world system) in this machine's
    milliseconds and say nothing about the old build.
  - Margins per state, run time, the spread idle and under load, and how to
    update the old-build constants: `docs/PERFORMANCE.md` section 5.

- Speed pass 1 (2026-11-21, `docs/PERFORMANCE.md` section 6): six fixes,
  each with every outcome digest unchanged. In the kernel: the derived
  cache keeps the player's record and its plain table in fields, remembers
  the last resolver prefix, splits the clean-record check from the rescan,
  and indexes a record's per-source counters and collections by source
  position. Floor 6 catch-up: 0.88 of its time before the pass (fresh
  processes). The budget runs, 3 alternating rounds, medians in ms:

  | Run of 8 hours | Before | After | Budget |
  |---|---|---|---|
  | No fight, no condition | 1,646 | 1,646 | 2,420 (port C3) |
  | A poison held | 4,907 | 4,202 | 8,250 |
  | Floor 1 table sent to combat | 5,012 | 4,750 | 7,700 |
  | Floor 6 Tunnels sent to combat | 8,746 | 8,178 | 14,850 |
  | World: hunt, floor 4 Woods Edge | 9,022 | 8,101 | 14,300 |
  | World: hunt, floor 6 Tunnels | 8,808 | 8,126 | 14,300 |

  The speed pass changed no budget; the idle raise to 2,420 ms is port
  C3's (above). The speed pass was measured on a72b168, before port C3.

## 9. Content

- A registry is one JSON file: a list of records, each with an `id`.
- The file path is fixed: `src/systems/<system>/content/<registry>.json`.
- The owning system declares `content: { <registry>: registry(schema, data) }`
  with `data` imported from the JSON file. Registry names are unique across
  the game.
- A schema is plain data built with `s.string`, `s.id`, `s.number`,
  `s.boolean`, `s.enum`, `s.ref`, `s.array`, `s.object`, `s.optional`.
  `RecordOf<typeof registry>` gives the record type.
- `validateContent(systems, override?)` is the only validator. It checks each
  record against the schema, rejects unknown fields, duplicate ids and bad
  ids, and resolves every `s.ref` across registries. Callers: the tests, the
  kernel at creation, the forge page, and the forge server before a write.

## 10. Skipped actions

- A command that does not run returns `{ ok: false, reason }`. The kernel logs
  it with tick, source and action. `ctx.skip` logs one from a tick hook or an
  event handler.
- The log keeps the newest 50 entries. It is not saved.
- The published view carries the log. `src/ui/DevLog.svelte` lists it, with
  recent events. `App.svelte` mounts it only when `import.meta.env.DEV` is
  true. The player's activity log is another thing: the `log` system's view,
  shown in every build (`LogRail.svelte`, `LogTicker.svelte`,
  `LogDrawer.svelte`; `docs/IRON.md`).

## 11. Shell UI

- `src/ui/tokens.css` is the only stylesheet. It may style `:root`, `html`
  and `body` only. Every other style is in a component's `<style>` block.
  `:global` is not allowed. Tests enforce all three.
- A theme is a value of `data-theme` on `<html>`. `tokens.css` holds one block
  of colour tokens per theme. Adding a theme adds one block and one entry in
  `THEMES` in `src/ui/theme.svelte.ts`.
- Phone layout: 640 pixels wide and narrower. One column; the navigation is a
  bar at the bottom. Touch targets are at least `--tap` (44 pixels) high.
- A panel is `src/systems/<name>/panel.ts` default-exporting
  `{ systemId, title, component }`.
- An overlay is `src/systems/<name>/overlay.ts` default-exporting
  `{ systemId, place, component }` (decision 31). `src/systems/overlays.ts`
  builds the list. The shell mounts every overlay on every view: a `banner`
  above the panel's box, outside the part that scrolls (UI port U8), a
  `modal` over the page. The component reads the view and decides when it
  shows.

## 12. Forge

- `npm run forge` opens `/forge/` on the dev server. The page is not part of
  a build.
- It lists the registries from the system declarations, draws a form for one
  record from the schema, validates on every edit, and posts the registry to
  `/__forge/save`.
- The server (`forge/server/`) validates again with `validateContent` and
  writes the JSON file. An edit with an issue is not written.
- Not built yet: add record, delete record, reorder, form controls for nested
  lists and objects (they fall back to a JSON text box).

## 13. How to add a system

1. Create `src/systems/<name>/index.ts`. Default-export `defineSystem` with
   `id: '<name>'`, `version: 1`, `initial`. Export the slice type.
2. Add what the system needs, in the same folder:
   - commands: `defineCommand`, `handle`;
   - events: `defineEvent`, `on`, `ctx.emit`;
   - requests: `defineRequest`, `answer`, for a change whose outcome the
     caller needs in its own handler (section 7a);
   - stats and modifier sources, with `ctx.touch` at every change, and
     `dependsOn` on a source that reads another system's slice;
   - `tick`;
   - content: `content/<registry>.json`, a schema, `registry(...)`;
   - `view` and its type.
3. Add `tests/fixtures/<name>/v1.json`: slice data at version 1.
4. Add `README.md` in the folder: what the system does and its skip reasons.
5. For a panel: `panel.ts` and a `.svelte` file. The panel uses
   `viewOf(system)` and `send(command)`, tokens for every colour and size, and
   no `:global`.
6. Add tests under `tests/`. Use `runHeadless` for anything that takes time.
   Assert `kernel.staleStats()` is empty if the system has a modifier source.
   A system that owns entities calls `ctx.dropEntity` when one is gone; its
   tests assert that `kernel.entities()` holds no dead entity.
7. Run `npm run verify`. Open the panel in a browser at desktop width and at
   phone width.

No file outside the folder changes, except tests and fixtures. The system
list, the panel list, the forge registry list and the save envelope pick the
system up from its declaration.

To change a slice shape later: bump `version`, add the step to
`migrations.ts`, add `tests/fixtures/<name>/v<new>.json`.

## 14. Decisions

Made while building the kernel, where `docs/REBUILD.md` did not settle the
point. Each took the simpler option.

1. **System list from folders.** `import.meta.glob` builds the system list
   and the panel list. Alternative: a hand-written list. The glob keeps
   "adding a system touches one folder" literally true. Tick order is `order`
   then id, so it does not depend on file-system order.
2. **Panel declared apart from the system.** `index.ts` must load in the
   worker and in node, so it cannot import a Svelte file. The panel is
   `panel.ts` in the same folder.
3. **Explicit `touch`.** A source's counter is bumped by the system, not
   detected by the kernel. Detection would need proxies or a state diff every
   tick. `staleStats()` is the check against a missing `touch`.
4. **One cache for all stats.** Any touched source rebuilds the whole stat
   table, but only touched sources are collected again. Per-stat dependency
   tracking is left until a measurement asks for it. Revised by decision 32:
   the measurement came, and the cache is split into groups.
5. **Change counters are not saved.** They are cache bookkeeping. A load
   touches every source.
6. **Events are queued.** Delivery is after the emitting handler returns, not
   inside `emit`. A handler never runs in the middle of another handler.
7. **Unknown slices are dropped at load, with a warning.** A slice in the
   save with no system in the build is not carried forward. A missing slice
   starts new, with a warning.
8. **No slice validation hook.** After migration the data is trusted to have
   the slice shape. A system that needs a check can do it in its last
   migration step.
9. **Migrations may use `import type`.** Types are erased at build time, so
   they cannot change what a step does.
10. **Catch-up hands state over as a save envelope.** The worker gets
    `kernel.save()` and returns the same shape; the page calls `kernel.load`.
    No second serialisation format.
11. **Catch-up threshold.** A frame gap over 3 seconds (the 30-tick frame
    cap) goes to catch-up. Under that, the accumulator handles it.
12. **Save stamp.** `savedAt` is the wall-clock time the state is simulated up
    to, not the time of the write. A timer that fires in a hidden tab
    therefore cannot erase offline time.
13. **Content validated at kernel creation.** The kernel throws on invalid
    content. `validateContent: false` turns it off; catch-up uses that because
    the page already validated.
14. **Registry names are global.** `ctx.content.all('steps')`, not
    `'counter/steps'`. Two systems declaring one name is an error.
15. **Stylesheet rule.** `tokens.css` may also style `html` and `body`
    (margin, background, font), because no component owns those elements.
16. **Three themes.** `dark`, `light`, `parchment`. The third exists to show
    that a theme is tokens only. Colours are placeholders, not a port of the
    old themes.
17. **The forge does not reload pages for its own writes.** A file the forge
    wrote within the last 3 seconds does not trigger a reload, so the status
    line and other edits survive. The game page needs a manual reload to see
    the new content.
18. **No component tests.** The UI was checked by hand in a browser. jsdom
    was not added.
19. **Ports.** Dev server 5600, preview 5601, both strict. Port 5173 belongs
    to the old repository.
20. **Line endings.** `.gitattributes` sets LF for all text files.
21. **Stats per entity (spine port 1).** A derived value is read for an
    entity, the player by default. Alternative: a second stat table inside
    the combat system for monsters. That would give monsters a second code
    path for modifiers, cache and the stale check, which the monster-side
    parity law of the old build forbids. The entity is a plain string id, so
    the kernel needs no registry of entities and no list to maintain.
22. **Entity records are made on first use and dropped by the owner.** An
    entity other than the player lives for one fight. The system that owns it
    calls `ctx.dropEntity`. Not dropping leaks a cache record; it does not
    give a wrong value. A load drops all of them.
23. **Resolvers.** The old stat pipeline is not `(base + add) * mult`: bases
    depend on attributes, attack speed converges, values are clamped, and one
    layer of modifiers is scaled by other stats. A system may therefore
    declare `resolve`, which computes its whole block from the collected
    modifiers. Alternative: make every stat a small formula with declared
    dependencies. That would spread one ordered pipeline over 67 declarations
    and make "same order as the old code" unreadable. The default formula
    stays for stats that are plain numbers.
24. **Modifiers carry extra fields.** The kernel type has `stat`, `kind` and
    `value`. A source returns objects with more fields and the kernel passes
    them through. The resolver owns their meaning.
25. **Variants.** A read may name a variant: a second block from the same
    collected modifiers, for the old target-gated bonuses (a bonus against
    beasts). Alternative: one entity per pair of player and target, which
    would collect every source again per target.
26. **Source dependencies.** A source may read another system's slice. That
    system cannot touch a source it does not know. Alternative: an event
    from one system to the other, which arrives after the current handler
    returns and leaves the stat stale until then. `dependsOn` makes the touch
    reach the dependent source in the same call.
27. **Requests are events.** A system that wants another system to change
    emits an event the other system declares and subscribes to
    (`counters/bump`, `skills/grant-xp`, `resources/heal`). The kernel has no
    call from one system into another that returns a value. A caller that
    needs the result (what an exertion bought, what a heal restored) reads it
    from the event the other system emits afterwards. Combat will need some
    of these results inside one handler; spine port 4 decides whether the
    kernel gets a synchronous request. Decided in port 2: decision 28.
28. **Requests (spine port 2).** A system may declare requests, and
    `ctx.request` returns the answer inside the caller's handler (section
    7a). The old status module returned what an application landed and what
    a tick dealt, and combat reads both in the middle of resolving one blow.
    Alternatives: (a) the caller owns the list and calls pure functions on
    it; then the player's list would sit in the slice of whichever system
    calls, and the status source could not read it without importing its
    callers; (b) results as events (decision 27), which arrive after the
    handler that needs them. Rule for a later port: read with `ctx.read`
    and the owner's read functions; change through a request when the
    outcome is needed in the same handler, through an event otherwise. A
    request is the one case where a handler of one system runs inside a
    handler of another (decision 6 holds for events). `resources` still
    takes heals, damage and exertion as events; port 4 adds requests there
    for the results it needs.
29. **A panel may mount a component of another system.** The character
    panel is in `attributes` and mounts `statuses/StatusList.svelte`, as it
    already imports the index of `resources`, `skills`, `levels` and
    `clock`. Adding the status list added two lines to that panel.
30. **A new run (spine port 7).** A prestige replaces every slice but the
    legacy. `ctx.endRun()` asks for it; after the asking command or tick step
    has drained, the kernel replaces every slice with `initial()`, keeps the
    tick and the generator, drops every entity but the player, touches every
    source, then runs each system's `newRun(ctx, previous)` in system order
    and drains. What carries is each system's own rule, in its own
    `newRun`: `prestige` copies its slice (the legacy block) and sets the
    counters a run starts with, `items` keeps the stash, `weather` keeps the
    seed and the first-calm flag. Alternatives: (a) the prestige system
    writes every slice (no system may write another's slice); (b) every
    system hears a reset event and resets itself (every folder edited for
    prestige, and a new system that forgets to listen keeps its run state).
    `tests/newRun.test.ts`.
31. **Overlays (spine port 7).** The shell shows one panel at a time. The
    defeat summary, the review after a prestige and the floor 0 card must
    show whatever panel is open, as the old `App.svelte` mounted them. A
    folder may export `overlay.ts` beside `panel.ts`; the shell mounts the
    list. Alternative: the shell imports the three components, which breaks
    "the shell imports the kernel and the lists only".
32. **Stat groups (catch-up work).** Decision 4 rebuilt the whole player
    table on any touch. The profile of the floor 6 run (section 8) put 5 to
    6 of 15 seconds in stat table builds, about 145 microseconds each: 25,000
    rebuilds of the player, one per change of `statuses/held`, and 11,500
    monster blocks. Census of the touches: nearly all player rebuilds came
    from a condition whose stamina ceiling (`resources/ceiling.stamina`, a
    stat with a base) decays every few ticks; the 70 stats under `stats/`
    did not change. Change: the collected modifiers are split into groups by
    target (one per resolver prefix, one for stats with a base); a
    re-collected source is compared with its last collection group by group,
    by value; a resolver's output is kept while its group is equal. The
    resolver now receives only the modifiers of its own prefix; the stats
    pipeline already skipped every other target, so its output is the same.
    Determinism: a resolver is a pure function of its group, the entity, the
    variant and the content (its context lost `state` and `read`), so a kept
    output equals what a new computation would give. Equality is by value
    (numbers by `Object.is`, plain objects and arrays by content, anything
    else by identity), so a source that returns new objects with the same
    content keeps the output, and any difference recomputes it. Tests:
    `tests/outcome.test.ts` and the budget files compare an outcome digest
    (tick, generator, kills, defeats, level, gold, a hash of every slice)
    with values recorded on `main` before the change;
    `tests/staleSources.test.ts` checks one case per source of change.
    Alternatives: (a) per-stat dependencies declared by each source; the
    pipeline is one ordered computation (decision 23), so a stat cannot be
    computed apart from the others; (b) a memo of whole blocks keyed by the
    modifier content; measured 269 hits in 39,829 builds on floor 6, because
    every monster rolls its attributes and the decaying ceiling never
    repeats. Monster blocks are still built once per monster; they were made
    cheaper (precomputed table keys), not avoided.
33. **`resolvedOf` (catch-up pass 2).** A reader that holds a table from
    `ctx.stats()` across a change, as a status operation holds the player's
    table from its start, can ask which resolver output that table was
    built from: `resolvedOf(table, prefix)`. Alternative: read
    `ctx.resolved` at the start as well, which cost the poison run about
    2.6%; or read it on first use, which gives a later block when the
    record was dirty at the start.
34. **`ctx.catchingUp` (step 4 port C1, request K1).** Old content keeps
    clocks that run in play only: the ward window counts live ticks (old
    `tickWards(state, catchingUp)`), the sea pays offline convoys by a
    share. (The festival clock does not read it: the old catch-up stopped
    while the festival held the player; decision 35.) The context of every
    handler carries `catchingUp`, read-only. `catchUp` creates its kernel
    with `catchingUp: true`; every other kernel, including one run by
    `runHeadless`, has it false. `tests/runner.test.ts` keeps the
    equality of catch-up and running in place for content with no such
    clock and names each system that reads the flag, with a case showing
    the difference. Alternative: a mode argument on `tick()`; rejected,
    because a command or event handler inside a catch-up tick must see the
    same value.

35. **Catch-up holds (step 4 port C4, request K3).** The old offline
    catch-up (`save/offline.ts` `catchUpTicks`) stopped the loop on the first
    tick the Vermin Festival held the player (an attempt live, the player on
    floors 15 and 16) and banked the rest of the absence as bonus time; a
    ride that landed in the dark room mid-catch-up stopped there. The old
    festival clock read no catch-up flag, so decision 34 cannot port it: the
    clock, the conditions, the activities and a fight would run on. A system
    may declare `catchUpHold: { holds(ctx), held(ctx, ticksLeft) }`;
    `catchUp` asks `holds` of the systems that declare it before each tick,
    stops on the first true, and runs that system's `held` with the ticks
    left (the festival sends `bonus/bank`). Cost rule (the parent session's
    condition): `holds` runs 288,000 times per 8 hours, so it answers from
    memory the system keeps and never saves, not from the slices; the
    festival keeps one boolean per festival slice object, written at an
    attempt's start and end and on every arrival, and read from the state
    once after a load or a new run replaces the slice object. Measured
    against `main` in one process (docs/CONTENT.md section 11.2): within
    noise. `tests/runner.test.ts` tests the kernel with a toy system;
    `tests/festival.test.ts` the festival's cases. Alternatives: (a) a
    tick-level hold that every system's tick reads (port F's K2, the hold of
    play, is that, for live play); here only catch-up stops; (b) the
    festival skipping its own work under `ctx.catchingUp` (decision 34),
    which leaves every other system running.

36. **Play holds (step 3 gaps, request K2).** The old keeper's dare
    (`systems/training.ts`) held the world while it waited for an answer:
    `Game.tick` banked the tick as bonus time and returned before
    `advance`, so nothing moved and `totalTicks` stayed; the commands of the
    UI still ran, and the answer lifted the hold. The old Facet evolution
    held the same way (port F). A system may declare `playHold: { holds(ctx),
    held(ctx) }`; `kernel.tick()` asks `holds` of the systems that declare it,
    in system order, before each tick; on the first true no system ticks, the
    tick number stays, the holder's `held` runs (the dare sends `bonus/bank`
    with one tick) and its events drain, and a new run it asks for settles.
    `dispatch` and `view` are not held. Cost rule, as decision 35: `holds`
    runs on every live tick, so it answers from memory the system keeps and
    never saves; the dare keeps one boolean for the last training slice
    object asked, written when a dare is posed or answered, and read from the
    counters once after a load or a new run replaces the slice object.
    Offline, the dare also declares `catchUpHold` with the same `holds`, so
    catch-up stops on the first held tick and banks the rest: the old
    catch-up went through `Game.tick` and banked each held tick, up to the
    cap, which is the same bank. A system with a play hold must declare a
    catch-up hold (`defineSystem` throws otherwise), and catch-up asks only
    the catch-up holds: `runHeadless` with `hold` asks `catchUpHeld`, then
    runs `tickAfterHolds`, a tick that skips the play-hold ask, so each tick
    of catch-up is asked once (the parent session's change, 2026-11-22).
    Live `kernel.tick()` asks the play holds once. The ask (`playHolder`) is
    kept apart from the held path (`runHeld`): with both in one function,
    the profile of the idle run put 360 ns per tick in `tick` itself, about
    6% of an idle tick. Cost against `main` (`16804f3`), the idle run of 8
    hours, one process, alternating rounds, processor time, median of the
    per-round differences, two batches of 12 at 20 to 46% machine load: live
    `kernel.tick()` +17 and +46 ms of about 1,800 (0.9% and 2.6%); catch-up
    +31 and +17 ms (1.7% and 1.0%; 1.8% and 3.1% before the single ask).
    If port F adds holders, the next step is a push model: the kernel keeps
    one held set that the systems update, and checks one field per tick
    (docs/PERFORMANCE.md section 6.4). Built in port F (below).
    `tests/runner.test.ts` tests the kernel with a toy system;
    `tests/training.test.ts` the dare's cases. Approved by the parent session
    on 2026-11-22 for the keeper's dare; port F reuses it for the Facet
    evolution. Alternatives: (a) the shell holds the frame loop on a view
    flag and sends the bank as a command: the headless runner, the tests and
    John would run through a waiting dare; (b) every system's tick reads a
    hold: every folder edited; (c) the dare without the hold, as the Facet
    port left its evolution: a rule change.

37. **Play holds, pushed (step 4 port F; the follow-up of decision 36).**
    Port F adds the second play holder, the Facet evolution (old
    `pendingEvolution` beside `dareHolds` in `Game.tick`). With decision
    36 as built, every live tick and every catch-up tick asked each holder:
    the evolution's ask alone measured +47 ms of about 1,860 (+2.5%) on the
    idle catch-up of 8 hours and +16 to +78 ms live (9 rounds, one process,
    processor time, load 1%), work a game without Facet pays on every tick.
    The push model: a system says its hold may have changed with
    `ctx.holdChanged()` (the dare when posed and when answered; the Facet
    host when the core writes an offer, and the evolve, grant and switch
    commands). After the command or tick step that said so has drained, the
    kernel asks that system's `playHold.holds` and keeps the answer; after a
    load, a reset, a new run and at creation it asks every holder. A `holds`
    may emit (the dare drops a stray hold); those events are delivered then,
    and a holder that says changed again is asked again (at most 8 rounds,
    else it throws). `kernel.tick()` reads the first kept answer that holds
    and asks nothing; catch-up reads the kept answer of a system that holds
    play and asks only the catch-up-only holders (the festival). A holder
    that changes its hold without saying so is not seen until it says so or
    a load: `tests/runner.test.ts` states it. The memory each holder kept for
    the per-tick ask is gone: the dare's `holds` reads the counters, the
    evolution's the documents. Alternatives: (a) keep the ask per tick and
    accept the cost; (b) one held set the systems write directly: a
    holder's answer can depend on events still queued (the dare's counters
    are set by events), so the kernel asks after the drain instead.
    Cost against `main` (`a096cbe`), the idle run of 8 hours, one process,
    alternating rounds, processor time: docs/CONTENT.md section 16.
    `tests/runner.test.ts` (the toy holder), `tests/training.test.ts`,
    `tests/facetAbilities.test.ts` (the evolution's hold).

38. **Kept views (UI step port U0, the user's decision D6 of `docs/UI.md`).**
    `kernel.view()` called every system's `view` on each call, and the page
    calls it after every frame that ran a tick, about ten times a second. The
    profile of `docs/PERFORMANCE.md` section 3.4 put most of the time in a
    few views (bestiary, world, skills, log, ladder) that were rebuilt
    whether anything they read had changed or not. The change
    (`src/kernel/views.ts`): the kernel keeps each system's last view with a
    record of what the build read through its context, and hands the same
    object out again while every read gives what it gave the build. The
    reads: a slice (own, or through `read`) is compared by its JSON text,
    taken again only for a slice whose context handed out its state since
    the last compare (the `state` getter marks it; every write goes through
    that context, section 3); a player stat read with `derived` by value; a
    stat read from `stats()` by value, or by presence for `has`, or the
    table by identity when the view iterates it; `resolved` and `modifiers`
    by identity (the derived cache keeps the object while its inputs are
    unchanged, decision 32); a read of `tick` ties the view to that tick; a
    read of another entity's values builds the view on every call (a check
    must not make a record for a monster that is gone). A load, a reset and
    a new run forget every kept view. `kernel.staleViews()` builds every
    view the cache would hand out and lists those that differ;
    `tests/views.test.ts` checks the rules with toy systems and runs the
    four speed states in live play with the check between views.
    Three views read more than they publish and were changed so that a
    per-tick slice no longer rebuilds them: the bestiary's `spawnLevels`
    spread its context, which read the `tick` getter (now `Object.create`);
    the world view read the combat slice for `inForcedFight` (dropped; the
    Location panel and the ticker read the combat view's `forced`, the same
    value); the skills view read the clock for the Chronosense reading (it
    publishes the level `chronosense`; the UI calls `timeSenseAt` with the
    clock view's `totalTicks`). Still built on every tick: the views that
    read the tick or a slice that changes on most ticks (clock, combat,
    resources, statuses): clock, combat, resources, statuses, styles, meals,
    alchemy (flask cooldown), cooking and martial (whether a fight is open),
    mutagens, spellcraft, knockout, festival, weather (the clock).
    A side effect: a kept view is the same object, so a Svelte `$derived`
    of `viewOf(system)` does not change and the components under it do not
    update.
    Cost, `scripts/view-cost.ts` (John, seed 42, through floor 17; the save
    at the close of floors 1, 6, 7, 16 and 17 loaded; 100 ticks with a view
    each, then 300 timed; median of 3 rounds), microseconds per view, two
    alternating rounds against the commit before the change, same hour,
    machine load about 50%:

    | State | Before | After |
    |---|---|---|
    | Floor 1 hunting | 2,758 and 2,880 | 304 and 252 |
    | Floor 6 hunting | 5,233 and 4,275 | 1,911 and 1,574 |
    | Floor 7 hunting | 5,333 and 4,441 | 975 and 840 |
    | Floor 16 closed, standing on floor 17 | 5,535 and 5,311 | 1,385 and 1,226 |
    | Floor 17 closed | 5,550 and 5,578 | 1,965 and 1,734 |

    Catch-up builds no view. A kernel created with `catchingUp` keeps the
    context objects as they were before this decision (the `state` getter
    does not mark) and its cache keeps nothing: every view it is asked for
    is built. A live kernel redefines the `state` getter of each context to
    mark. Floor 6 speed state, one fresh process per run
    (`tests/speedRun.ts`), run time over the yardstick, four rounds of three
    kernels: before this decision 55.1, 57.6, 61.0, 59.1 (mean 58.2); the
    getter marking in every kernel, the context built from a spread 59.5,
    60.3, 59.5, 57.8 (59.3); as built 54.7, 60.3, 55.1, 60.1 (57.5). The
    `speed` project in two alternating pairs had read floor 6 at 82 and 84%
    of its limit with the marking getter against 80 and 77% before.
    Alternatives: (a) build only the views the page
    reads (lazy getters on the published object): a published view would
    then be built from the state at the time of the read, not of the
    publish; (b) a `viewKey` each system declares: a missing input is a
    stale view with no check; (c) publish fewer times a second: the bars
    would move in steps.

39. **Second tick (UI step port U3, the double speed control).** The old
    `Game.tick` spent banked idle time: after `advance`, while spending was
    on, the bank held a tick and the character was not idle, it took one
    tick from the bank and ran a second whole `advance`, clock included,
    with no hold check. Offline catch-up called the same `Game.tick`, so it
    doubled too. A system declares `secondTick(ctx): boolean`; the kernel
    asks it after each tick that ran the systems (`tick` and
    `tickAfterHolds`), never after a held tick, and on true runs one more
    tick at once. That tick asks no play hold and no second tick. The answer
    may write the system's own slice: the bank pays before the tick runs.
    At most one system declares it (`createKernel` throws otherwise); the
    one is `bonus`. A run of `tick(n)` can therefore move the tick number by
    up to `2n`.
    The second tick runs every tick hook, `prestige`'s at -200 too. The old
    second `advance` did not check the automatic prestige, so a stronghold
    wave held in the first of two ticks ends the run one tick sooner here.
    The same port adds `catchUpRun` (section 8): the offline summary's
    festival line says how much of the skipped time the bank took, which
    needs the bank right before the festival's catch-up hold banks it.
    `catchUpHeld(ticksLeft, beforeHeld)` runs `beforeHeld` with the holder's
    id after the ask and before `held`; `runHeadless` passes its option
    `beforeHeld`; `catchUpRun` runs the input's `atHold(kernel, heldBy)`
    there and returns its answer as `atHold`. `catchUp` is `catchUpRun`'s
    envelope.
    Alternatives: (a) the page's frame loop runs the second tick: catch-up
    (`runHeadless` in the worker) would not double, which the old build
    did; (b) the bonus system's tick runs the other systems: a system
    cannot tick the kernel; (c) the festival hold logs what the bank took:
    a log line the old build did not write, and the hold would need the
    bank's answer.
    `tests/secondTick.test.ts` (toy systems), `tests/navigation.test.ts`
    and `tests/wards.test.ts` (the old cases), `tests/offlineSummary.test.ts`.

40. **The pause and the hand step (UI step port U4b).** The old header had
    Pause and Resume, +1, +1s and Next, and the keys Space or P, the right
    arrow, Shift and the right arrow, and N (old `App.svelte`,
    `state.svelte.ts` `stepTicks` and `stepEvent`, `core/game.ts`
    `togglePause`, `step` and `stepToEvent`, `lib/pump.ts`). The old rules,
    as ported:
    - The pause is the page's, not the state's: `src/ui/pace.ts` (`Pace`,
      owned by `game.svelte.ts`). A paused page runs no tick, so the whole
      world stops: activities, benches, travel, fights. Commands still run.
      The old `Game.tick` returned at once while `state.paused`, before the
      automatic prestige, the play holds and the bonus bank.
    - Time that passes while paused is dropped. A paused frame owes
      nothing, however long, and asks no catch-up (the old pump dropped the
      gap and the carried sleep). Nothing is banked as bonus time. A save
      while paused stamps the wall clock as `savedAt` (decision 12), so the
      next boot owes only the time the page was closed: the old autosave
      kept moving `lastSaved` forward through a pause.
    - The pause is not saved (the old `serialize` and `deserialize` wrote
      `paused: false`). A reload runs, and its catch-up is the time since
      the last save.
    - `kernel.step(count)` is the old `Game.step`, which called `advance`
      and not `Game.tick`: each step runs the systems once and asks no
      second tick (decision 39). A step spends no bonus time; an idle step
      banks one tick, as the old `advance` did. While a play hold holds
      (decision 36) nothing runs, not the holder's `held` either: the old
      `advance` returned at once, so a step banked nothing. The kernel logs
      the skip (`kernel`, `step`, "play is held by ...") and answers the
      ticks run. The page pauses before it steps (the old `stepTicks`: a
      step while running would be free time).
    - Next (`src/ui/step.ts` `stepToLine`) steps one tick at a time until
      the live fight feed gains a line, at most 100 ticks (ten seconds, the
      old `maxTicks`). With no fight, or in a lull (a respawn timer, a bar
      filling), it runs all 100 ticks and the world moves on by them. A
      line is the old test: the feed's length or its newest line object
      changed, so a repeat folded into the newest line is not one. The log
      system says `log/feed-added` when one of its feed doors adds a line;
      the page listens through `kernel.onEvent`.
    - On floor 0 the buttons wait for the end of the tutorial (the tutorial
      view's `step` is null); the keys work there.
    Differences from the old build: a step runs `prestige`'s tick at -200,
    so a stronghold wave held while stepping ends the run on the next step,
    where the old step (`advance`) did not check the automatic prestige and
    the run went on until Resume (decision 39 has the same difference for
    the second tick). Next while a play hold holds stops at once and answers
    0 ticks; the old loop ran 100 empty iterations and answered 100, which
    the old feed showed as "+10.0s".
    Alternatives: (a) a `paused` field in the kernel slice, read by `tick()`:
    the save would carry it unless excluded, and the runner and catch-up
    would each need the rule; the old flag was transient by design. (b) The
    pause as a play hold: a held tick banks bonus time and catch-up asks
    it; the old pause banked nothing. (c) Steps through `kernel.tick()`: the
    second tick would run while spending is on, and a held step would bank.
    (d) Next by comparing the published log view after each tick: a view per
    tick, up to 100, and a fold changes the newest line's text, so a fold
    and a new line read alike.
    Cost: `log/feed-added` is one more event per new feed line in every
    run, catch-up included; no system listens. On John's floor 6 save, 5.06
    events per tick before and 5.18 after; ticks alone there, four
    alternating pairs, 64.5 to 68.5 microseconds before and 64.9 to 69.8
    after. The `floor6` speed state alone in fresh processes, four
    alternating pairs: ratio medians 58.13 before and 57.03 after, 11,622
    kills in every run. The pause costs nothing per tick: the page runs no
    tick while paused.
    Tests: `tests/pause.test.ts` (the old pause and stepping cases, the
    paused case of the old pump test, the kernel's step with toy systems,
    the keys), `tests/training.test.ts` (the step buttons do nothing while
    the dare holds).
