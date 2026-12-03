# skills

Skill discovery, XP, levels, caps, novelty and the skill tree.

Port of: old `systems/skills.ts` and `data/skills.data.ts` (94 skills, the
word skills included), and the skill block of `collectBaseMods` in old
`systems/attributes.ts`.

## Rules

- **Training.** An action carries tags. It trains a skill when it matches the
  tags the skill adds to its parent, and everything the parent chain needs.
  Practice flows up the tree and never sideways.
- **Discovery.** During an action that trains it, a locked skill whose unlock
  conditions all hold manifests at level 1.
- **Manifesting by XP.** A skill gated only on attributes (Magic, Arcana,
  Devotion, Psionics) also banks XP while locked and manifests when the bank
  holds its first level's cost.
- **Caps.** A skill with `maxLevel` discards XP at its cap. The cap is
  `maxLevel` plus the raises this run earned plus the raises the legacy holds.
- **Novelty.** A skill with a `novelty` record pays `(k + n) / (c + n)` times
  the ordinary amount for an input seen n times. A grant with no input key
  pays 1. Several keys pay their mean.
- **Practice.** Inside a practice fight's tick a grant to a held skill
  (after the cap check) and a banked grant to a locked one (at level 1) are
  shaped by `practicePayout` of the `practice` system; outside it the amount
  is unchanged.
- **Reveal.** A locked skill is shown when its parent is held and every
  threshold of its unlock list is at 90% (`REVEAL_FRACTION`), or with
  Foresight. A held skill under a locked parent shows the parent as hinted.

## Slice

`{ skills, latent, novelty }`: held skills (`{ level, xp, capRaised? }`), XP
banked for locked skills, and per skill the times each input was seen.

## Requests

| Event | Effect |
|---|---|
| `skills/check-discovery` `{ tags }` | Manifests every locked skill the tags train whose conditions hold. |
| `skills/grant-xp` `{ tags, amount, sourceKey?, scale? }` | XP to every held skill the tags train; banks for locked skills that manifest by XP. Multiplied by the `skillXp` stat. |
| `skills/grant-xp-direct` `{ skillId, amount, scale? }` | XP to one skill. |
| `skills/grant-discovery-xp` `{ domain, weight?, scale? }` | The flat `discovery` value to every skill that learns from the domain. |
| `skills/raise-cap` `{ id, by? }` | Raises the ceiling of a held, capped skill. |

Request (answer): `skills/enter { id }` enters a skill at level 1, xp 0, with no
condition checked, and emits `skills/unlock` (the school lesson of martial,
old `teachSchool`). False for an unknown or held skill. Step 3.

Emitted: `skills/unlock { id }`, `skills/levelup { id, level }` once per
level, a log line on a manifest and on a cap raise, and a bump of the counter
`skill:levels` per level.

`scale` multiplies a grant to held skills and not what is banked, as the old
`scaledSkillXp` did (Shadow Clones).

## Cost per event

`skills/check-discovery` and `skills/grant-xp` arrive on every tick of an
activity. Which skills a tag list trains depends on the registry alone, so
`skillsTrainedBy(tags)` keeps the answer per tag list and the handlers visit
only those skills, in registry order. Measured on the world budget runs of 8
hours: about 3 s of 20 before this.

Since step 4 port W (the senses' grant on every game minute), each with every
outcome digest and John's climbs equal:

- `addSkillXp` reads the ceiling (`skillCap`, a derived read) only from the
  skill's `maxLevel` up, at most once per grant: a ceiling is `maxLevel`
  plus raises, and a raise only adds. It was a third of a grant's cost.
- `skills/grant-xp` with tags that train exactly one skill pays that skill
  if held, without walking every held skill (the walk would visit it
  alone).

A grant that changes no level then does: the event, one derived read (the
`skillXp` multiplier), one read of the `practice` slice, the level's cost;
no touch, no request.

## Modifier source

`skills/effects`: each held skill's effects at its level, marked
`scaleBy: 'talent:<id>'`, and its reached milestones.

## Conditions

`conditionReader(ctx)` builds the reader of the player for the condition
language of the counters system: skill levels from this slice, attributes and
wielded tags from the stat block, counters from the counters slice, quests
and boons from the named facts `quest:<id>` and `boon:<id>`.

## Content

`skills`, `skill_categories`, `skills_text`. A skill record carries its XP
curve inline.

## Skip reasons

- `skills/grant-xp`, `skills/grant-xp-direct`: the amount is not above 0.
- `skills/grant-xp-direct`: the skill is locked and does not manifest by XP.
- `skills/raise-cap`: the skill has no cap; it is not held; the raise is not
  above 0.

## Left behind

- Who grants XP and checks discovery: `combat` does for kills, swings and
  blows taken (spine port 4). Actions, quests, the bestiary and the spell
  table emit the requests above when they are ported.
- Talent, cap raises of the legacy, Foresight: read as facts the prestige
  port states (see the stats README).
- The Skills panel (UI port U5, `SkillsPanel.svelte`, the old Skills tab):
  the attributes' training and the tree by category; a row opens its
  effects at the level, milestones, ranks, where it trains (Wayfinding), the
  techniques that call it home and its branches. Static words come from
  content; the view adds `latent` (a hinted skill's banked XP). Talent,
  Endowment and Foresight are read from the prestige view; the techniques
  from the martial view (`homeSkillOf`); "Trains at" from the world view's
  `discovered` (`trainingSpotsFrom`) with a recipe's unlock tested on the
  views (`src/ui/viewReader.ts`).

## Step 4 port W: the two senses

- Weathersense (tag `weather`) and Chronosense (tag `time`) train with no
  action of their own. The trainers are in `weather` (its tick and its
  exposure minute) and `world` (an arrival by travel); this system only
  answers their `skills/check-discovery` and `skills/grant-xp`.
- The view gains `chronosense`, the level (0 while the sense is not held).
  `timeSenseAt(level, totalTicks)` gives the reading: null while the sense
  is not held, else the level, the reading of `describeTimeSense` and one
  line per moon of `describeMoons` (with the phase glyph). The Character
  panel and the shell header call it with the clock view's `totalTicks`;
  the view itself does not read the clock, which changes on every tick
  (kernel decision 38). `TimeSenseReadout.svelte` renders the reading; the
  Character panel mounts it.

## Differences from the old build

- The counter `skill:levels` and the log lines are written after the handler
  returns, not inside it. A discovery pass that manifests two skills sees the
  counter as it was before the first.


## UI port U11

Dev-only commands for the debug panel (`src/ui/DebugPanel.svelte`). Each
handler refuses first in a production build (`import.meta.env.PROD`). This
system had no command before.

| Command | Effect | Skip reasons |
|---|---|---|
| `skills/debug-set-level { id, level }` | The skill at `level` with 0 XP; touches the effects source (the old `setSkill`). | refused in a production build; `no skill has the id "<id>"`; `a whole level, 0 or more, not <n>` |
| `skills/debug-seed-novelty { domain, keys }` | Writes each key into the novelty ledger of `domain` with the value 1. The panel's "Master every word" sends 20 keys per arcane word, `arcane:<word>,debugseed<i>`, as the old `masterAllWords`. | refused in a production build; `no novelty ledger has the id "<id>"` |
