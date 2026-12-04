# Base building

Design only; nothing built. Source: the owner's decisions, 2026-07-31 to
2026-08-02.

The game's planned idle component and gold sink: a base with limited plots,
structures built on them, and workers who are created, grown and kept alive
with gold and food. No code exists for it, in the old repository or in this
one. A build starts from this file. Decisions below carry the date the owner
gave them; items marked Open were left unanswered; items marked Parked were
set aside by the owner.

## 1. Identity

- **Consolidation of all systems.** Structures and workers are lenses on
  existing subsystems. They carry no math of their own.
- **Depth comes from allocation** (workers x structures x supply), not from
  grid adjacency. Adjacency synergies would overlap the mutagens' topology
  identity. This is a lean the owner has not ruled on (section 6).
- **The base is the hub of a longitudinal playthrough.** It persists across
  prestiges and is required to reach the endgame or victory condition
  (2026-07-31).

## 2. Decisions

### 2026-07-31, structures, workers, upkeep

- Limited plots in a grid pattern. The layout is authored in the forge: plots
  are content; the player builds structures onto them at run time.
- Construction trains skills: carpentry, masonry, engineering and similar.
- Gold's role is to supply and support the existence of workers: upkeep, not
  only capital costs.
- Workers are created, not hired. Creation combines divine magic, mutagens
  and alchemy. The mutagens' culture cellars (the culture bench of the
  mutagens system) grow the body; alchemy and divine supply the rest.
- Cooking is the most direct application: it feeds the base. It is the first
  real food sink and the anchor for background fermenting and pickling jobs.
- The chapel is a funnel, an applied structure. Deities placed on pedestals
  give base-wide bonuses derived from who is enshrined. It changes how a
  deity is applied, never how a deity works. Deity relations presumably
  govern which pedestal combinations are allowed.
- Workers start homebound. Their scope grows toward the endgame.
- Dormancy, not destruction: a unit goes dormant when gold and other
  maintenance sources fall below the minimum.
- Workers grow by repeating the same task, as martial reps do. Genes give
  workers different per-task aptitudes: a grown dwarf differs from a grown
  asura, slime, elf, giant or skeleton. Dwarf, elf and skeleton imply gene
  genera beyond the four authored (slimoid, gigantoid, draconoid, asuroid).

### 2026-07-31, prestige economy

- Structures persist in diminished form. They can be made permanent with
  meta-currency.
- Meta-currency is earned from progress depth across many axes: skill caps
  (for example level 100 before increases), achievements, drill repetitions,
  bestiary completion and similar. The prestige harvest measures how
  thoroughly the player explored the systems.
- Workers persist diminished: genes are kept; other creation materials need
  reacquisition. A few fully transposed workers keep the base working at small
  scale from the start of a new run.
- Most materials and unlockables reset. Persistent storage is bought with
  meta-currency.
- Genera have slightly different growth ingredients. The idea matters more than
  biological accuracy: do not over-biologize.
- Familiarity ratchet: a worker's skills only ever grow. Even one performance
  of a task keeps a percentage of the new experience, which becomes the next
  baseline familiarity after meta-progression.

### 2026-07-31, what is diminished, milestones, the preview

- Structures are classed essential or non-essential. An essential structure
  falls to tier 1 on prestige, unless a higher tier was bought permanently
  with meta-currency. A non-essential structure falls to tier 1 and its plot
  locks again. Reopening the plot needs (probably) a skill or attribute gate
  plus gold; plot unlocks can also be bought permanently in the same style.
  The skill and attribute gates make the base regrow in step with the
  character's climb.
- Milestones: single absolute unlocks for certain milestones; most are
  re-earned each run. Runs are harvest re-climbs; a single unlock marks a true
  frontier.
- Prestige preview (owner requirement): show how much meta-currency an
  ascension would pay now, and forecasts of the next increments, for example
  "+2 when capping 3 more skills, +1 when completing 8 more bestiary entries,
  +4 on finishing a quest chain". Consequences: milestone definitions are
  declarative and distance-queryable, and the preview derives from the same
  data and function as the real harvest, so a preview cannot disagree with
  what it previews. Most distances are already readable from the counters,
  skill levels and the bestiary; the unlock-condition machinery is the
  substrate.

### 2026-08-02, the worker aptitude table

The owner supplied the worker skill taxonomy and these rules.

- Unspecified aptitude defaults to D. Prestige currency can raise a rank but
  never past A, except a genus's signature skills (at most 3 per genus).
- Signatures belong to the genus, not the individual. Gene choice is the only
  thing that moves a ceiling; this is what gives mutagens and culture cellars
  weight beyond a stat reroll.
- The rank scale is f 0.15, e 0.25, d 0.6, c 1.0, b 1.6, a 2.5, s 4.0. It is
  the quality tier scale of the materials
  (`src/systems/materials/content/quality_tiers.json`) with f
  raised from -0.5 to 0.15. F is useless, not destructive (a bad cook wastes;
  a rotten ingredient poisons). The two scales are separate types because that
  meaning differs. The bottom is compressed on purpose (f to e 0.10, d to c
  0.40).
- Restorative and trickery are multiplicative effect tags on top of the
  source rank. Arcane, divine and psionic stay authoritative for their own
  ranks.
- Aptitudes live on the genus, not the individual, and are sparse; an unlisted
  skill falls back to D. Two workers of one genus are identical at birth. All
  individual difference comes from the familiarity ratchet.
- Management modifies every skill except management; management grows only by
  experience.
- `polearms` is a supergroup (confirmed 2026-08-02): a sibling of
  swordsmanship and the parent of halberds, lances, spears and throwing
  spears.

### 2026-08-02, the three axes

- Aptitude does both: it multiplies effectiveness (efficiency, output or
  speed, whichever the task uses) and it sets the skill ceiling. Unit
  management supplies the XP multiplier. The split: aptitude (genus) is how
  good a worker can ever be and what each action is worth; familiarity
  (repetitions, ratcheting) is where it stands now; unit management (other
  workers) is how fast it climbs. No system owns two things.
- `incapable` exists. It is a distinct state, not a 0.0 multiplier, so a
  prestige rank-up, a management bonus or a structure bonus cannot revive it.
  It gates assignment: the job is not offered, and no 0% row is shown.
- Sub-genera (species), chosen by the owner over a ritual model. A species
  that declares an aptitude overrides the genus, in both directions: a
  psionic slime can be good at skilled work, a cyclops bad at ballistics.
  Resolution order: species, then genus, then D.
- Cost reduction is removed from management. Management is efficiency only:
  speed, throughput, waste, cooldowns, ranges.
- Cooking: each unit performs more actions between meals (the owner chose this
  over a flat discount on maintenance). An empty larder routes into the
  existing dormancy mechanism, not a new failure state. Provisioning becomes a
  rate problem, served by the logistics management skill. Cooking is
  therefore mandatory infrastructure, not a bonus.

### The skill taxonomy (about 65 leaves)

Branches, with leaves abbreviated:

- **gathering**: mining, woodcutting, farming, scavenging, fishing, animal
  husbandry.
- **management**: logistics, unit, resource, wealth, equipment.
- **crafting**: smelting, forging, carpentry, tanning, leatherworking,
  jewelcrafting, cooking, runecarving, alchemy.
- **warfare**: scouting, riding, blitz, ambush, trapmaking, siege,
  fortification, formations (offensive, defensive, ranged).
- **combat**: swordsmanship, polearms, axefighting, marksmanship, shield
  combat, magic; each with subgroups.
- **research**: meta-currency, tech, base upgrades, hints for missed content.

## 3. Constraints that follow from the decisions

These follow from section 2; they are not separate rulings.

- Type of an aptitude: `AptitudeRank | 'incapable' | undefined`. `undefined`
  at species level means inherit from the genus; `undefined` at genus level
  means D. The same absence has two meanings; the content guide must say so, or
  an author writes a sparse species entry expecting D and gets the genus's A.
- Species and genus compose as an override chain. The weapon taxonomy next to
  it is cumulative (a katana carries `['sword', 'katana']` and both skills'
  modifiers apply). Two composition rules in one game is acceptable; state both
  in the content guide.
- F against `incapable`: F is assignable but hopeless, an attempt that can be
  imagined (a cyclops with a crossbow). `incapable` means the job is not
  offered at all (a slime has no hands for jewelcrafting).
- Aptitude appears twice (effectiveness and ceiling). If both read one
  column, end-state output scales with the rank squared: A against D is about
  17 times, S against D about 44 times. The rank table should carry two
  columns, `effectMult` and `ceiling`, each tunable alone. Collapsing them
  later is a migration across every genus.
- Unit-management XP multiplier times the familiarity retention percentage is
  the top compounding pair: they multiply each other across runs.
- Reductions stack as multiplicative-remaining, `x(1 - r)`, against a hard
  floor (the pattern of `STAMINA_EFF_FLOOR` in `src/systems/stats/pipeline.ts`).
  `staminaPower = 2 - staminaEff` is the pattern for converting ranks past the
  floor into throughput instead of a wall.

## 4. Open

- Which structures are essential. Likely a `StructureDef` flag; presumably the
  skeleton crew that the transposed workers run.
- Where the retention percentage lives: flat, gene-dependent or buyable with
  meta-currency. It is the most compounding number in the design; price it
  carefully.
- Whether familiarity transfers within a job family.
- Whether engineering is a pre-worker mechanism rung.
- Grid adjacency. The lean is no: the mutagens own interaction topology.
- What the animating sequence (alchemy) and the blessing (divine) buy, now
  that genus and species set every aptitude. Candidates that do not touch
  aptitude: starting familiarity; dormancy resistance; which of the genus's
  signature candidates are active; and, strongest given the food mechanic, the
  worker's food-to-labour conversion (the baseline actions between meals),
  which makes ritual quality matter continuously and plugs into the
  provisioning rate without new math.
- Whether a species can move a signature. Signatures were capped at 3 per
  genus before species existed. If they stay genus-locked, a species can never
  exceed A at the thing that defines it (a psionic slime's whole identity).
  Either "3 per genus, a species may re-allocate which 3" or "3 per species".
- Whether prestige currency may lift `incapable` to D. The lean is no: the
  ritual does it.
- Whether to add `offensive` and `defensive` effect tags beside restorative
  and trickery (the owner is considering it). Most magic is offensive, so an
  `offensive` tag would apply to nearly everything and duplicate the source
  rank. `defensive` waits until there is enough defensive casting to
  specialize in.
- `knifefighting` sits under swordsmanship in the owner's list, but in the
  player's weapon taxonomy `dagger` is a sibling supergroup of `sword` (the
  rapier and the parrying line hang off it). The creature table inverts the
  player taxonomy. Decide which one wins.
- `tickery` in the owner's list reads as `trickery`; it becomes a string id.
- Research hints and the prestige preview want the same substrate:
  declarative, distance-queryable content. Build it once; it also serves
  onboarding.

## 5. Parked by the owner

- The worker concept's name. Do not choose one.
- The shape of the Great Work, the victory condition.

## 6. Leanings (proposed, not confirmed by the owner)

- A worker is its creation recipe (genome, animating sequence, blessing),
  meaning derived on read, as carved runes are. Store the combination, derive
  the meaning on read.
- Construction and production structures run as background jobs. The offline
  summary needs a list of notable events for completions.
- Home refines, the world supplies: structures and workers transform inputs
  and never produce them. Carried from the gold-sink direction.
- Depth from allocation, not adjacency (section 1).

## 7. Building it in this repository

These are engineering notes, not owner decisions.

- A system folder `src/systems/<name>/` per `docs/KERNEL.md` section 13. The
  plot layout and the structure definitions are content under that folder,
  authored in the forge (`docs/KERNEL.md` section 12).
- Structure modifiers are a new modifier source. Call `ctx.touch(sourceId)`
  whenever a structure's inputs change (`docs/KERNEL.md` section 6).
- Run-scoped against legacy-scoped state. In the rebuild each system owns its
  slice, and a new run replaces every slice with `initial()` unless the
  system's `newRun(ctx, previous)` copies from the previous run
  (`docs/KERNEL.md` decision 30). The base system's `newRun` carries what
  persists, in diminished form; the meta-currency and the harvested-milestone
  ledger belong with the prestige system's legacy block. The sections above
  fix what persists: the meta-currency and the milestone ledger, structure
  permanence and plot unlocks, transposed workers, persistent storage, and
  familiarity baselines.
- The background-job substrate. The old build planned one for cooking's
  fermenting and pickling crocks and never built it. `src/systems/benches`
  runs a timed layout; whether it carries structure jobs is open.
- The prestige preview (section 2) reads the same function as the harvest;
  see `src/systems/prestige`.
