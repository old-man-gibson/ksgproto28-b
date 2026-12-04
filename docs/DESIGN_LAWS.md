# Design laws

These rules bind design, content and balance work. Each one names its
source. Paths are in the old repository
(<https://github.com/old-man-gibson/ksgproto28>, branch `main`) unless
marked "here". That repository's docs hold the full reasoning and the
worked cases. "First written here" marks rules that until 2026-12-04
existed only as the owner's spoken decisions.

Game rules and numbers change only on the owner's word
(`docs/HANDOVER.md` section 5).

## 1. Identity

- **Breadth is the point.** "The kitchen sink game" is unfocused on
  purpose. The laws below stop that breadth from becoming a tax on the
  player. (First written here.)
- **Closure.** Only a generative system can be finished; a generative
  system is one whose grammar produces content forever. Content-hungry
  systems need hand-authored content and never close: martial techniques,
  the pantheon, mutagen genera, classes, base building. (First written
  here; `docs/LONGTERM.md`.)
  - When a system looks one feature short of done, first ask whether that
    feature is owed. Arcane was closed by subtraction: compound words were
    shelved, not shipped.
- **The shelf.** Shelved ideas go to `docs/LONGTERM.md`, which states that
  nothing in it is owed. Only additions to working systems may be
  shelved. Anything that leaves a system broken or misleads the player is
  debt, not shelf.

## 2. Completability (`docs/COMPLETABILITY.md`)

1. Three player archetypes must all be able to finish:
   - the player who never decides well;
   - John: one weapon, no subsystems;
   - the player who abuses every loop.

   The never-decides-well archetype is retired as a design target (the
   owner, 2026-09-15). Its test stays only while it passes unchanged.
2. **Invariant A: no terminal states.** No reachable state strands the
   player, exhausts a source or fails without recourse. A failed action
   costs time or resources; it never removes a path.
3. **Invariant B: critical-path knowledge is teachable.**
   - The critical path may require using a subsystem, never inventing one.
   - Every system is explained somewhere the player can re-open.
   - Subsystem gates are findable through NPCs and guides, and the teacher
     is reachable without passing the gate.
4. **Invariant C: an exploit may trivialize, never break.**
   - No NaN, no Infinity, no immortality, no fight that never ends, and no
     save that fails to round-trip.
   - Guard on the write side. Store a safe-break state as a marker, not a
     magnitude.
5. Optional content may be locked behind skill. "Optional" is computed
   from the critical-path closure, never set by an author flag.
6. The critical path is tuned to the floor's build. Content gates on
   accumulation or time, never on power checks. Difficulty is pacing, not
   lethality.
7. There is no final band: the tower is open-ended. No floor may require a
   grammar, every critical fight can be won by grinding, and John must
   pass every band (revised 2026-10-22).
8. **Core systems** (2026-10-23):
   - The climb requires basic use of about half the core systems: arcane,
     divine, martial, psionics, cooking, smithing, mutagens, alchemy. The
     player picks which.
   - Hurdles name roles (damage, sustain, condition defence, access),
     never systems.
   - Cover rule: each role needs n-k+1 systems open on a fresh save.
   - The survey is in `docs/ROLES.md`. One question is open (here:
     `docs/HANDOVER.md` section 7.2).

Here: `tests/completability.test.ts`, `tests/john.ts`, `scripts/pacing.ts`.

## 3. Difficulty and economy

- **Difficulty.** Too hard beats too easy (the owner, 2026-11-02). Band 2's
  dynamic levels use factor 1 (`docs/LEVELS.md` section 4a).
- **Escalation.** Slow compounding growth is wanted. Keep it steerable
  through weights, bases and soft caps; never flatten the ceiling. (First
  written here.)
- **Free gold.** Linear farming loops are acceptable, even automated: the
  time they take is their price. Only compounding value is a mint. Do not
  cap farmables. (The owner, 2026-11-12; first written here.)
- **Shops** (`docs/CONTENT_GUIDE.md`; here: `src/systems/shops/README.md`,
  `docs/SPINE.md`):
  - No arbitrage: the price is the higher of the asking price and the best
    resale price plus 1.
  - The base markup is x2. Strangers pay x1.5 on top, and greeting the
    vendor lifts that.
  - Bench NPCs sell inputs and gate NPCs sell products. No stock limits,
    by design.
- **Home refines, the world supplies.** Structures raise ceilings and
  never produce inputs. (`docs/CONTENT_GUIDE.md`, `docs/NEXT.md`.)

## 4. System identities (`docs/SYSTEM_IDENTITIES.md`)

- **Delivery** (2026-10-24):

  | System | Delivers |
  |---|---|
  | Alchemy | Short consumables, usable in combat |
  | Cooking | Long dishes, out of combat only |
  | Arcane | Instant and modular |
  | Divine | Rule changes |
  | Equipment | Passive and static |
  | Mutagens | Base rules past their limits |

- **Crafting.** Each crafting system has its own structure:

  | System | Structure |
  |---|---|
  | Runecarving | Sum: strictly additive, no pair synergies |
  | Cooking | When: cardinal |
  | Alchemy | Sequence: ordinal |
  | Mutagens | Interaction topology |

- **Conditions.** Every harmful condition that carries an element can be
  resisted.
  - Exempt: special conditions (fasting), state conditions (flat_footed,
    surprised) and environmental ones (toll_*).
  - Seven conditions have no ruling; they are the owner's call. See
    `docs/HANDOVER.md` section 7.2.
- **Immunity.** A condition does not land when resistance minus the
  applier's penetration is 100% or more. Explicit `immune` statuses exist.
  Players and monsters follow the same rule. (`docs/COOKING_REVIEW.md`.)

## 5. Cross-system rules (`docs/PITFALLS.md`)

- **Thresholds.** Only escalate and detonate thresholds may scale with
  max HP. Accrual, decay and disposal are absolute.
- **Signatures.** Never borrow another school's signature condition. A
  test sweeps for it.
- **Monster parity.** Every player subsystem stays expressible as data
  from the monster side.
  - Each monster has one ordered `rotation`, never separate cast and
    technique fields.
  - Monster genomes (`docs/plans/monster-genomes.md`): the genome owns the
    monster, with per-species overrides. Capability grants use an
    allowlist plus opt-in. Stats are at full parity; `maxMana` is the only
    carve-out.
- **Statuses.** Statuses are the shared substrate. Removal belongs to
  the source. Escalation needs a second dose: `applyStatus` returns early
  on the first application, on purpose.
- **Combinations.** Store the combination, derive its meaning on read, and
  memoise. A preview derives from the same function as the effect.
- **Arcane** (`docs/ARCANE.md`): leading adverbs are about the casting
  (volume), trailing adverbs about the substance (depth). Every adverb
  must read differently by position.
- **Psionics** (`docs/PSIONIC.md`):
  - An idea that cannot be a product or ratio of the axes does not belong.
  - Every quantity states both faces, outward and inward, and stands
    alone in both aims.
  - Every axis costs something.
  - There is no `psiInward` stat key.
  - Overload and bias apply after resolution, never inside `shapeSpec`.
  - Anti-psion gear attacks the arithmetic, not the output.
- **Martial** (`docs/MARTIAL.md`):
  - The technique slot cap is n + 3 + m.
  - Do not loosen the `guarded` gates (Flowing Shield, Electric Cross).
    The gap in the on-ramp is closed with content.
  - Stamp `prevented` under the event that produced it, or counters stop
    scaling.
- **Alchemy** (`docs/ALCHEMY.md`, `docs/BREWING.md`):
  - A flask is only its sequence.
  - Skill buys length and vocabulary, never quality.
  - No rolls.
  - Thrown flasks never scale with spellPower.
- **Mutagens** (`docs/MUTAGENS.md`):
  - The attribute values of Bare stay 0.
  - `grants` are capabilities and are never scaled.
  - Never price a bounded stat per point.
  - New modifier sources must reach the derived stats. Here, that means
    the per-source change counters (`docs/KERNEL.md`).

## 6. Content

- **Secrets.** A secret trigger shows nothing (no tracker, counter, log
  line or hint) until it is fully met. It stays meetable by a strong
  player and never gates the ladder. (First written here.)
- **Knockouts.** A knockout never leaves the character idle (the owner,
  2026-11-03; `docs/plans/knockout-return.md`; here: `src/systems/knockout`).
- **Floors** (`docs/FLOOR_STANDARD.md`; here:
  `src/systems/ladder/floorRules.ts` lints):
  - A floor has a spine, wings, chores, secrets and a survey.
  - A band holds 1, 3 or about 10 floors, 3 by default, with a shared
    theme.
  - The Vermin Festival (floors 15 and 16) is the quality bar for every
    band.
  - Floors must be coarsenable for offline catch-up.
  - Source for the last two: `docs/FLOOR_IDEAS.md`, sections 1.5 and 1.6.
- **Open sky.** Every tower area is open sky except floors 1 to 3, the
  castle court, the festival and spots marked `indoor`
  (`docs/WEATHER.md`).
- **Moons.** Three moons, 79, 28 and 37 days, are derived from the clock.
  They hold on holy days. The names are placeholders. (`docs/WEATHER.md`.)
- **Prestige.** Every knockout retreats to the last haven. The first
  prestige (floor 6) opens the hold. (`docs/PRESTIGE.md`.)
- **Authoring.** Mechanism first: the objectives array or data skeleton
  comes before any prose (`docs/HANDOVER.md` section 5).

## 7. Abilities

Rules for the Facet ability bank are in here: `src/systems/facet/README.md`,
section "Ability bank rules (owner)". Monsters never wear unique abilities;
their genes are the equivalent.

## 8. Writing these down

A doc passes if the owner can debug and extend the game alone, reading it
cold. A new trap goes into `docs/HANDOVER.md` section 10, a new law into
this file, and an unbuilt design into `docs/plans/`.
