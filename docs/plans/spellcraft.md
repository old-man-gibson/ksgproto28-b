# Spellcraft: direction and laws

Design only; nothing built. Source: the owner's decisions, 2026-07-24 to
2026-08-10.

The three casting schools (arcane, divine, psionic) are built and documented
in `src/systems/arcane/README.md`, `src/systems/divine/README.md`,
`src/systems/psionic/README.md` and `src/systems/spellcraft/README.md`. This
file keeps what those do not state: the owner's intent, the work that was
designed and not built, and the laws behind decisions. Each item is dated.
Items marked Open were left unanswered; items marked Parked or Shelved were
set aside by the owner. Where an item was checked against this repository,
the check date is given.

## 1. Identities and ceilings

- School identities (2026-07-24). Arcane: player-authored syntax with
  discovery. Psionics: a willpower fantasy ("I am willing this to happen")
  through shape combinations. Miracles (divine): thematic and lore depth;
  the identity is miracles that break rules, so documentation and expansion
  frame a divine spell as a rule-breaker. Martial: evolving styles and
  hot-swappable earned actives.
- Quality bar (2026-07-24). The owner rated spellcraft the strongest part of
  the game. The bar for other systems when they are reworked: player-authored
  composition over small deterministic rules, with discovery.
- Ceilings (2026-07-31). All four pillars are near their ceiling, each with a
  different amount left. Arcane: closed (section 3). Divine: the pantheon
  feature is the one remaining large item (section 4). Psionic: settled; a
  few more patterns, then finalize the concept. Martial: mechanically
  complete; the remaining work is the bespoke design of individual
  techniques. Expansion effort goes to the other pillars, not to more arcane
  features.
- Attribute triad (2026-07-26): understand, believe, will. INT gives mana
  (arcane), WIS gives spirit (divine), CHA gives focus (psionic); each is also
  half of one super-attribute. One casting pool per school: the arcane pool
  is never psionics' to draw on. Focus's identity: instant workings spend the
  pool, sustained workings eat the ceiling.

## 2. Exploit policy (2026-07-25)

- Knowing the system in order to game it is emergent play the owner wants.
  Clever syntax is the point.
- Sort audit findings into KEEP (clever, high skill expression) and FIX
  (unconditional, scales with enemy defence, or makes a whole stat
  meaningless). Look closely before nerfing.
- Cross-school scaffolds are deliberate design space. Example: `gently`
  self-casts a full-strength condition for negligible damage, which Venom
  Feast and Blood Communion cash in. The rule: on its own, a school stays
  versatile and useful; the other two schools can interact with it to reward
  cross-system mastery.

## 3. Arcane: closed

Arcane has no remaining additions.

- Compound words are Shelved (2026-08-10). They had been carried for months as
  the one remaining addition. The owner cut them on seeing that authoring a
  bespoke identity for 91 noun pairs times 2 conjunctions is unreasonable
  work. They are cut from every release until further notice, with no
  obligation to author them ever. The banked design is the old repository's
  `docs/LONGTERM.md`, which this repository does not port
  (`docs/REBUILD.md` section 4; `src/systems/arcane/README.md`, "Left
  behind"). Do not present compound words as remaining work.
- If compound words return, the ruling that makes them cheap: build them
  total (every pair internalises); the payoff is slot compression, not new
  power; only the exceptional pairs get names.
- The wind noun is done (2026-08-10): its stages are gust, wind and storm; it
  inflicts `buffeted`, which escalates to `unfooted`; the displacement reaches
  the martial position layer. `deafen` and `suffocating` were cut on purpose:
  hearing is not a modelled sense, and stamina denial is already worked four
  times over.
- Only one small item is left, and it is deferred: a per-link falloff
  constant, if then-chains ever need a leash.
- Recount the lexicon before trusting a share-based gate (for example the 80%
  mastery bar of the yShicna words). The count was 38 words on 2026-08-10;
  `src/systems/arcane/content/arcane_words.json` holds 40 on 2026-12-04
  (14 nouns, 10 verbs, 7 adverbs, 6 conjunctions, 3 targets; 31 foldable).

## 4. Divine: expansion targets

The vision: worshippable entities impart aspects of their miracles. Largely
built: owner-authored deities (five when this was written; 11 in
`src/systems/divine/content/deities.json` on 2026-12-04), per-deity favor,
hostility-wins relations, grimoire conflicts with the Iconoclast waiver,
succession synergy. Not built from the owner's spec:

- Usvýlgr's miracles applied at the crafting bench. This needs a bench slot
  for miracles.
- Kenese imparting poison through the status effects of bestial gods.
- Deity-aligned favor sources and altars. Favor comes only from quest
  turn-ins and the votive token.
- The cleansing of the corrupted condition. The `cure` tag `cleansing` has no
  source, because there are no houses of worship or rituals.
- The pantheon feature (above).
- Parked: the aberrant god of arcane magic (designed 2026-08-04, not built).
  It grants no spells. It has two mutually exclusive passive miracles, the
  fourth utterance and the lowest speaking. Its currency is vocabulary, not
  favor: a fully mastered word is consumed to buy its hand-authored x4 form;
  broken spells become Dead Spells. The full spec is the old repository's
  `docs/NEXT.md`, section "Parked: the aberrant god of arcane magic". It is
  not copied here.
- Prerequisite of the aberrant god, which stands alone: deities must be met
  before deeds grant them favor. Checked 2026-12-04: `grantFavorAll` pays
  known gods only (`src/systems/divine/README.md`), so the rule holds. What is
  missing is the encounter that meets a god; `divine/meet` has no caller
  (`src/systems/divine/README.md`, "Left behind").
- God portraits: the owner draws them. They are dropped in by file name (the
  `art` field of a deity).

## 5. Psionic: the laws

The mechanics are built (`src/systems/psionic/README.md`). The laws to defend:

- If an idea cannot be expressed as a product or ratio of the axes, it does
  not belong in psionics. That test keeps the school from decaying into a
  lookup table. Tune the psionic constants, never a recognition: recognitions
  are names for regions of the space and carry one flat bonus.
- Every quantity states both faces, outward and inward, or it has a hole.
  `inward` is an aim, not a healing switch; vitality is the aim dial. The
  north star: my will is my weapon, a swiss army knife.
- Every axis costs something somewhere, or its zero says nothing. The lesson
  is grip's `purchase`: zero grip is slippery, which is a statement.
- Every quantity stands on its own in both aims (the standalone law, covered
  by a sweep test). The exception is deliberate: reach and speed are delivery
  axes, so a shape made only of those is empty on purpose.
- Bias caveats. There is never a `psiInward` stat key: gear changes how well
  a working goes, never which way. Overload and bias apply after resolution,
  never inside shape resolution, so the spell cache stays gear-blind.
- Self-interfering gear is legitimate (an owner correction): a per-quantity
  psionic penalty is conditional pricing that a flat "-20% psionic" cannot be.
  The item must be strong in its own right, or the drawback buys nothing.

Designed and not built; none of the three is in the old build or in this
repository. Overload needs sustained workings first.

- Overload. A signed per-axis dial. Cost scales with erased tension, not with
  magnitude. While held it eats max focus through the `rotting` to
  `rot_recovery` ceiling pattern. It lives on the crafted spell beside
  `prepared`, never on the spell source: one grimoire entry whatever the
  overload, because psionic differentiates itself by being more fluid than
  magic. The plan is the old repository's `docs/plans/psionic-overload.md`
  (status draft, not ported).
- Anti-psion gear (the old `docs/PSIONIC.md` section 8). Three distinct
  mechanisms: bias (its own arithmetic; built), a ward (`psiWard` blunts
  workings aimed at the wearer; the name "nullsteel" is reserved for
  warding), and the ceiling attack (weapons that eat max focus: one
  mechanic, three sources; `corrupted` proves the pattern). The law: anti-
  psionic gear attacks the arithmetic, never the output. A focus-cost
  inflation against warded targets must be telegraphed or not built.
- Monster "mini AI" (Parked, 2026-07-27, "not right now"): a reactive
  `trigger` on the techniques of a monster rotation. Root cause when it is
  built: a trigger's context has no notion of who is asking; the missing piece
  is a `self.*` subject family. Checked 2026-12-04: monster content has no
  trigger field.

Built since the 2026-08 notes (do not list as open): monster psionics. A
monster has `spellPower` from INT (`src/systems/stats/monster.ts`) and a cast
with school psionic and a shape (`src/systems/monsters`).

## 6. Lessons (classes of mistake)

- When a resource gates content, check the floor of the formula, not only the
  slope. A CHA-1 mind could inscribe workings it could never cast; the bench
  now warns.
- Never borrow another school's signature condition. An audit found psionics
  wearing the Ik'Thel'the conditions on both faces. A native condition also
  fixes the intensity scale for free: a borrowed `unfolded` at intensity 10
  read as -120% resistance. A test sweeps for borrowed conditions; check again
  whenever a system reuses a condition it did not write.
- Monster abilities are one ordered rotation (`MonsterDef.rotation`), never
  separate casts and techniques fields. A category that always outranks the
  other makes sequence authoring impossible (the Death Knight). A monster's
  character is authored by sequence alone.
- The owner pushes on whether a depth is real or a reinvented wheel, and is
  usually right when something feels the same ballpark. When the owner gives
  fantasy-effect examples, the useful reply sorts each into quantity-level,
  composed-effect or new-combat-primitive.
- Enemies are meant to use all of these subsystems, as ruthlessly as the
  player. Keep every subsystem data-expressible from the monster side.
