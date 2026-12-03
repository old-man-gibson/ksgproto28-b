# counters

Named numbers that gates, quests, achievements and prestige read, and the
condition language that reads them.

Port of: the counter half of old `systems/achievements.ts` (`state.stats`,
`bumpStat`, `raiseStat`, `setStat`) and `systems/conditions.ts`.

Note: old `systems/ledger.ts` is the fight ledger, not the counters. It is not
ported here; it belongs to the combat port.

## Slice

`{ counts: Record<string, number> }`. A key that was never written is absent
and reads 0. Keys are free-form strings with a colon-separated prefix, as in
the old build: `kills`, `kills:<monster>`, `kills:tag:<tag>`,
`slain:<spot>:<monster>`, `gold:earned`, `attr:<id>`, `skill:levels`,
`level:floor:<floor>`.

`flag:*` is not a separate mechanism. A flag is a counter that holds 0 or 1
under the `flag:` prefix (`flagKey`, `hasFlag`).

## Requests (events this system subscribes to)

| Event | Effect |
|---|---|
| `counters/bump` `{ key, amount? }` | Adds `amount` (default 1). |
| `counters/raise` `{ key, value }` | Sets the counter if `value` is higher. No effect otherwise. |
| `counters/set` `{ key, value }` | Overwrites. The reset path. |
| `counters/clear` `{ key }` | Removes the key. |

Each write emits `counters/changed { key, value }`. The achievements port
subscribes to it for tier checks.

A system bumps a counter by emitting the request itself. The old build wired
these in one place (`registerAchievementListeners`); here the emitting system
does it: attributes raise `attr:<id>`, skills bump `skill:levels`.

## Conditions

`conditions.ts`. A condition is data, one of seven kinds: `skill`, `attr`,
`stat`, `statMax`, `equippedTag`, `quest`, `boon`. All seven are ported.

`conditionMet`, `conditionProgress`, `conditionsMet` and `conditionsProgress`
take a `ConditionReader`, an object with one function per kind. This file
imports no system. The reader of the player is `conditionReader(ctx)` in the
skills system, which takes each kind from the system that owns it.

`equippedTag` reads the tags the `items` system states for worn gear
(source `items/worn`): `wieldTagFact` per tag, and `armedFact` when the
weapon slot is filled. Bare hands carry `unarmed`.

`conditionSchema` is the schema of a condition in a content file. The kernel
schema has no union type, so every field but `type` is optional in it;
`conditionIssues` checks that a record has exactly the fields its type needs.

## Skip reasons

- `counters/clear`: the counter is not set.

## Left behind

- Bumps on kill and defeat (`kills`, `kills:<id>`, `kills:tag:<tag>`,
  `defeats`): `combat` emits them (spine port 4). The bump on arrival
  (`travel:trips`): `world` emits it (spine port 6).
- Achievement tiers (`checkAchievements`): the achievements port.

## Step 4 port C3

Request `counters/set-now` (`setCounterNow`): overwrite a counter inside
the caller's handler and send `counters/changed`. For a caller that reads
the counter again before its own events are delivered: two kills of one
tick are two deliveries of `combat/kill` before either handler's events,
and `sea` counts the leg's kills from the counter it wrote.

## Step 4 port C6

`conditionRefIssues(conds, { skills, quests })`: the skills and quests a
list of conditions names that are not in the given registries, as the old
forge validator's messages ("condition names unknown skill 'x'"). Read by
`veilIssues` (`bestiary`) and `loreIssues` (`npcs`).


## UI port U11

- Command `counters/debug-write { set?, add? }`, dev only, for the debug
  panel: `set` writes a counter, `add` adds to it; each write emits
  `counters/changed`. The panel uses it for "Open locked systems" (the
  unlock counters), "Unlock every word" (the word unlock counters, as the
  old `unlockAllWords`) and the martial "+1k counters". Skip reasons:
  refused in a production build (`import.meta.env.PROD`, first); `the
  counter "<key>" takes a number, not <value>`.
