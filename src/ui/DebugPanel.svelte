<script lang="ts">
  /**
   * Developer tools (UI port U11), the old `panels/DebugPanel.svelte`. App
   * mounts it only when `import.meta.env.DEV` is true, so a release build
   * does not contain it. Every tool sends a command of the system that owns
   * the state; the `debug-` commands are refused in a production build.
   * Nothing writes the state from here. A tool that is not done says why on
   * the note line.
   *
   * The panel stands over the page (fixed), so opening it moves no box of
   * the game. Differences from the old panel: docs/UI.md, U11.
   */
  import type { Command } from '../kernel';
  import { ARCANE_WORDS, sentenceNoveltyKey, wordUnlockKey } from '../systems/arcane';
  import { debugSetAttrLevels } from '../systems/attributes';
  import { debugRecordKills } from '../systems/bestiary';
  import { debugWriteCounters } from '../systems/counters';
  import { DEITY_LIST, debugGrantFavor } from '../systems/divine';
  import facet, { grantFacet, setCell } from '../systems/facet';
  import festival, { debugFestivalDay, debugGiveToken } from '../systems/festival';
  import { debugGiveGold } from '../systems/gold';
  import { AFFIX_LIST, fmt, ITEMS, RUNE_LIST, debugGiveItems, debugGiveRunes } from '../systems/items';
  import { debugClearBelow } from '../systems/ladder';
  import { debugGrantLevelXp } from '../systems/levels';
  import { TECHNIQUE_LIST, TECHNIQUES, debugLearnTechniques, debugResetAllTechniques, resetTechnique, type TechniqueForm } from '../systems/martial';
  import { MATERIAL_LIST, QUALITY_ORDER, QUALITY_TIERS, debugGiveMaterials, isGraded, type QualityTier } from '../systems/materials';
  import mutagens, {
    MAIN_GENES,
    MUTATIONS,
    NUCLEASES,
    debugClearSettling,
    debugFuseAll,
    debugWireAll,
    setSkipSettling,
    settlingLeft,
    skippingSettling,
    unlockMutagens,
  } from '../systems/mutagens';
  import { debugHoldStronghold, UNLOCK_PREFIX } from '../systems/prestige';
  import { PSI_AXIS_LIST, learnAxis, raiseTier } from '../systems/psionic';
  import { debugSetPoolShare } from '../systems/resources';
  import { SKILL_LIST, debugSeedNovelty, debugSetSkillLevel } from '../systems/skills';
  import { debugTeleport, locationBreadcrumb, placeTags, skyRegionOf, SPOTS } from '../systems/world';
  import { send, viewOf } from './game.svelte';

  let { onclose }: { onclose: () => void } = $props();

  const byName = <T extends { name: string }>(list: readonly T[]): T[] => [...list].sort((a, b) => a.name.localeCompare(b.name));
  const itemList = byName(Object.values(ITEMS));
  const materialList = byName(MATERIAL_LIST);
  const runeList = byName(RUNE_LIST);
  const skillList = byName(SKILL_LIST);

  /** The old alpha shutters (`LOCKABLE_SUBSYSTEMS`, old `unlocks.ts`): `flag:unlock_<id>`. */
  const SHUTTERS = ['runecarving', 'music', 'genes', 'psionics', 'wuxin', 'martial', 'prep'];
  /** The self-learn counters of the martial system, fed by "+1k counters". */
  const MARTIAL_COUNTERS = ['combat:attacks', 'combat:crits', 'combat:dodges', 'combat:parries', 'combat:hitsTaken'];
  const FORMS: TechniqueForm[] = ['rough', 'canonical', 'syncretic'];

  let note = $state('');

  /** Send the commands in order and put the outcome on the note line: `done` when all were done, else the first reason. */
  function run(done: string, ...commands: Command[]): void {
    for (const command of commands) {
      const result = send(command);
      if (!result.ok) {
        note = `Not done: ${result.reason ?? 'refused'}.`;
        return;
      }
    }
    note = done;
  }

  // ---- items, materials, runes ----

  let itemId = $state(itemList[0]?.id ?? '');
  let itemQty = $state(1);
  /** '' = no prefix; otherwise an affix id. */
  let affixId = $state('');
  /** '' = rolled, as a drop rolls them. */
  let slotCount = $state('');

  function giveChosenItem(): void {
    const qty = Math.max(1, Math.floor(itemQty) || 1);
    const slots = slotCount === '' ? null : Number(slotCount);
    run(`+${qty} ${ITEMS[itemId]?.name ?? itemId}`, debugGiveItems({ defIds: [itemId], qty, affix: affixId || null, slots }));
  }

  let matId = $state(materialList[0]?.id ?? '');
  let matQty = $state(10);
  let matQuality = $state<QualityTier>('c');

  let runeId = $state(runeList[0]?.id ?? '');
  let runeQty = $state(1);

  // ---- skills, gold, levels ----

  let skillId = $state('runecarving');
  let skillLevel = $state(25);

  // ---- the unique ability ----

  const bank = $derived(viewOf(facet).bank);

  // ---- teleport ----

  /** Under open sky: no sheltered sky region and no `indoor` tag (the old `openSky`). */
  function openSky(id: string): boolean {
    const region = skyRegionOf(id);
    return !!region && !region.sheltered && !placeTags(id).has('indoor');
  }
  const spotList = Object.keys(SPOTS)
    .map((id) => ({ id, label: locationBreadcrumb(id) + (openSky(id) ? '  (open sky)' : '') }))
    .sort((a, b) => a.label.localeCompare(b.label));
  let spotTo = $state(spotList[0]?.id ?? '');

  // ---- spellcraft ----

  let favorDeity = $state(DEITY_LIST[0]?.id ?? '');
  let favorAmount = $state(10);

  /** Mastery counts distinct sentences in the Arcana ledger: one made-up sentence per use, per word (the old `masterAllWords`). */
  function masterKeys(uses = 20): string[] {
    const keys: string[] = [];
    for (const w of Object.values(ARCANE_WORDS)) for (let i = 0; i < uses; i++) keys.push(sentenceNoveltyKey(`${w.id},debugseed${i}`));
    return keys;
  }

  const ones = (keys: string[]): Record<string, number> => Object.fromEntries(keys.map((k) => [k, 1]));

  // ---- the ladder and the festival ----

  let clearTo = $state(15);
  let attrLevel = $state(60);

  function clearBelow(): void {
    const top = Math.max(1, Math.floor(clearTo) || 1);
    // Past floor 11 the stronghold is marked held too, as a climb past it has been (the old `clearBelow`).
    const commands = [debugClearBelow({ top }), ...(top > 11 ? [debugHoldStronghold()] : [])];
    run(`Floors 1 to ${top - 1} cleared${top > 11 ? ', stronghold held' : ''}: the ladder reaches floor ${top}.`, ...commands);
  }

  const prepPhase = $derived(viewOf(festival).attempt?.phase === 'prep');

  // ---- martial ----

  let techId = $state(TECHNIQUE_LIST[0]?.id ?? '');
  let techForm = $state<TechniqueForm>('canonical');
  let techReps = $state(0);

  function learnTech(): void {
    const reps = Math.max(0, Math.floor(techReps) || 0);
    const name = TECHNIQUES[techId]?.name ?? techId;
    run(`${name} learned (${techForm}${reps ? `, ${reps} reps` : ''})`, debugLearnTechniques({ ids: [techId], form: techForm, force: true, reps }));
  }

  // ---- mutagens ----

  const geneIds = [...byName(Object.values(MAIN_GENES)), ...byName(Object.values(MUTATIONS))].map((g) => g.id);
  let lowerArm = $state<'g' | 'i'>('g');
  let geneQuality = $state<QualityTier>('c');
  let biomatterQty = $state(500);

  const mut = $derived(viewOf(mutagens));
  /**
   * The centromere's settling switched off: a module flag of the page's
   * kernel, never save state. It does not survive a reload: the old build
   * kept it in storage, and this port adds no storage key (docs/UI.md, U11).
   */
  let skipSettle = $state(skippingSettling());
  // Reads `skipSettle` as well as the view: `settlingLeft` reads the module flag, which Svelte cannot track.
  const settling = $derived(skipSettle ? 0 : settlingLeft(mut.reads));

  function toggleSkipSettle(): void {
    skipSettle = !skipSettle;
    setSkipSettling(skipSettle);
    note = skipSettle ? 'Centromere swaps settle at once (until the page reloads).' : 'Centromere swaps have to take again.';
  }

  const giveGenes = (grades: readonly QualityTier[], qty = 4) => debugGiveMaterials({ ids: geneIds, qty, grades: [...grades] });

  function primeMutagens(): void {
    const commands: Command[] = [
      ...(mut.state.unlocked ? [] : [unlockMutagens({ lowerArm })]),
      debugWireAll(),
      debugSetSkillLevel({ id: 'geneshaping', level: 40 }),
      debugGiveMaterials({ ids: ['biomatter'], qty: 2000 }),
      giveGenes(QUALITY_ORDER),
    ];
    run('Mutagens primed: open, every edge wired, Geneshaping 40, everything stocked.', ...commands);
  }
</script>

<div class="debug" role="dialog" aria-label="Debug tools" data-testid="debug-panel">
  <div class="head">
    <b>🐞 Debug</b>
    <span class="dim small">dev build only</span>
    <button type="button" class="close" onclick={onclose}>Close</button>
  </div>

  <div class="row">
    <button type="button" onclick={() => run(`+${itemList.length} items (one of each)`, debugGiveItems({ defIds: itemList.map((d) => d.id), qty: 1, affix: null, slots: null }))}>
      One of every item
    </button>
    <button
      type="button"
      onclick={() => run(`+${itemList.length} items (a prefix, 4 slots)`, debugGiveItems({ defIds: itemList.map((d) => d.id), qty: 1, affix: 'roll', slots: 4 }))}
    >
      …with a prefix, 4 slots
    </button>
  </div>

  <section>
    <div class="label">Specific item</div>
    <div class="row">
      <select bind:value={itemId} aria-label="Item">
        {#each itemList as def (def.id)}
          <!-- A forged class stub mints that class's exemplar: said so, since "Katana" is also a shop item. -->
          <option value={def.id}>{def.icon} {def.name}{def.id.startsWith('forged:') ? ' (forged exemplar)' : ''}</option>
        {/each}
      </select>
      <input type="number" min="1" max="999" bind:value={itemQty} aria-label="How many" />
    </div>
    <div class="row">
      <select bind:value={affixId} aria-label="Prefix">
        <option value="">no prefix</option>
        {#each AFFIX_LIST as affix (affix.id)}
          <option value={affix.id}>{affix.name}</option>
        {/each}
      </select>
      <select bind:value={slotCount} aria-label="Rune slots">
        <option value="">roll slots</option>
        {#each [0, 1, 2, 3, 4] as n (n)}
          <option value={String(n)}>{n} slot{n === 1 ? '' : 's'}</option>
        {/each}
      </select>
      <button type="button" onclick={giveChosenItem}>Give</button>
    </div>
    <div class="dim small">Equipment has no rarity of its own: the prefix and the rune slots are what vary.</div>
  </section>

  <section>
    <div class="label">Materials</div>
    <div class="row">
      <select bind:value={matId} aria-label="Material">
        {#each materialList as mat (mat.id)}
          <option value={mat.id}>{mat.icon} {mat.name}{isGraded(mat.id) ? ' ⭐' : ''}</option>
        {/each}
      </select>
      <input type="number" min="1" max="9999" bind:value={matQty} aria-label="How many" />
      <select bind:value={matQuality} disabled={!isGraded(matId)} aria-label="Grade">
        {#each [...QUALITY_ORDER].reverse() as q (q)}
          <option value={q}>{QUALITY_TIERS[q].name}</option>
        {/each}
      </select>
      <button
        type="button"
        onclick={() => {
          const qty = Math.max(1, Math.floor(matQty) || 1);
          run(`+${qty} ${materialList.find((m) => m.id === matId)?.name ?? matId}`, debugGiveMaterials({ ids: [matId], qty, grades: [matQuality] }));
        }}
      >
        Give
      </button>
    </div>
    <div class="row">
      <button type="button" onclick={() => run('+20 of every material, every grade', debugGiveMaterials({ ids: materialList.map((m) => m.id), qty: 20, grades: [...QUALITY_ORDER] }))}>
        Every material, every grade
      </button>
    </div>
  </section>

  <section>
    <div class="label">Runes</div>
    <div class="row">
      <select bind:value={runeId} aria-label="Rune">
        {#each runeList as rune (rune.id)}
          <option value={rune.id}>{rune.icon} {rune.name}</option>
        {/each}
      </select>
      <input type="number" min="1" max="99" bind:value={runeQty} aria-label="How many" />
      <button
        type="button"
        onclick={() => {
          const qty = Math.max(1, Math.floor(runeQty) || 1);
          run(`+${qty} ${runeList.find((r) => r.id === runeId)?.name ?? runeId}`, debugGiveRunes({ ids: [runeId], qty, silent: false }));
        }}
      >
        Give
      </button>
      <button type="button" onclick={() => run('+3 of every rune', debugGiveRunes({ ids: runeList.map((r) => r.id), qty: 3, silent: true }))}>All</button>
    </div>
  </section>

  <section>
    <div class="label">Skills and gold</div>
    <div class="row">
      <select bind:value={skillId} aria-label="Skill">
        {#each skillList as skill (skill.id)}
          <option value={skill.id}>{skill.icon} {skill.name}</option>
        {/each}
      </select>
      <input type="number" min="0" max="200" bind:value={skillLevel} aria-label="Level" />
      <button
        type="button"
        onclick={() => {
          const level = Math.max(0, Math.floor(skillLevel) || 0);
          run(`${skillList.find((s) => s.id === skillId)?.name ?? skillId}: level ${level}`, debugSetSkillLevel({ id: skillId, level }));
        }}
      >
        Set level
      </button>
    </div>
    <div class="row wrap">
      <button type="button" onclick={() => run(`+${fmt(1000)} gold`, debugGiveGold({ amount: 1000 }))}>+1k gold</button>
      <button type="button" onclick={() => run(`+${fmt(1_000_000)} gold`, debugGiveGold({ amount: 1_000_000 }))}>+1M gold</button>
      <button type="button" onclick={() => run('+100 level XP', debugGrantLevelXp({ xp: 100 }))}>+100 level XP</button>
      <button type="button" onclick={() => run(`+${fmt(1000)} level XP`, debugGrantLevelXp({ xp: 1000 }))}>+1k level XP</button>
      <button type="button" onclick={() => run('Every creature recorded with 20 kills', debugRecordKills({ kills: 20 }))}>Record every creature</button>
      <button type="button" onclick={() => run(`Opened ${SHUTTERS.join(', ')}`, debugWriteCounters({ set: ones(SHUTTERS.map((id) => `${UNLOCK_PREFIX}${id}`)) }))}>
        Open locked systems
      </button>
    </div>
  </section>

  <section>
    <div class="label">Unique ability</div>
    <div class="row wrap">
      {#each bank as a (a.key)}
        <button type="button" onclick={() => run(`Ability: ${a.name} (replaces any held)`, grantFacet({ id: a.key }))}>Grant {a.icon} {a.name}</button>
      {:else}
        <span class="dim small">The bank is empty: the Facet core is not installed.</span>
      {/each}
    </div>
    <div class="row wrap">
      {#each [0, 0.25, 0.5, 1] as share (share)}
        <button type="button" onclick={() => run(`Charge set to ${share * 100}%`, setCell({ key: 'charge', share }))}>Charge {share * 100}%</button>
      {/each}
      <button type="button" onclick={() => run('HP set to 15% of max', debugSetPoolShare({ id: 'hp', share: 0.15 }))}>HP to 15%</button>
      <button type="button" onclick={() => run('Statues set to 99 of 100', setCell({ key: 'statues', share: 0.99 }))}>Statues to 99</button>
    </div>
    <div class="dim small">The power cell follows the charge on the next game minute (one real second).</div>
  </section>

  <section>
    <div class="label">Teleport</div>
    <div class="row">
      <select bind:value={spotTo} aria-label="Place">
        {#each spotList as s (s.id)}
          <option value={s.id}>{s.label}</option>
        {/each}
      </select>
      <button type="button" onclick={() => run(`Teleported to ${locationBreadcrumb(spotTo)}`, debugTeleport({ spot: spotTo }))}>Go</button>
    </div>
  </section>

  <section>
    <div class="label">Spellcraft</div>
    <div class="row">
      <select bind:value={favorDeity} aria-label="Deity">
        {#each DEITY_LIST as d (d.id)}
          <option value={d.id}>{d.icon} {d.name}</option>
        {/each}
      </select>
      <input type="number" min="1" max="999" bind:value={favorAmount} aria-label="Favour" />
      <button
        type="button"
        onclick={() => {
          const amount = Math.max(1, Math.floor(favorAmount) || 1);
          run(`+${amount} favour with ${DEITY_LIST.find((d) => d.id === favorDeity)?.name ?? favorDeity}`, debugGrantFavor({ deity: favorDeity, amount }));
        }}
      >
        Favour
      </button>
      <button
        type="button"
        onclick={() => {
          const amount = Math.max(1, Math.floor(favorAmount) || 1);
          run(`+${amount} favour with every deity`, debugGrantFavor({ deity: null, amount }));
        }}
      >
        All deities
      </button>
    </div>
    <div class="row wrap">
      <button type="button" onclick={() => run('Every arcane word unlocked', debugWriteCounters({ set: ones(Object.keys(ARCANE_WORDS).map(wordUnlockKey)) }))}>
        Unlock every word
      </button>
      <button type="button" onclick={() => run('Every word credited with 20 distinct sentences: all tiers speakable', debugSeedNovelty({ domain: 'arcana', keys: masterKeys() }))}>
        Master every word
      </button>
      <button
        type="button"
        onclick={() => {
          // An axis already open is refused; the rest open.
          for (const axis of PSI_AXIS_LIST) send(learnAxis({ axis: axis.id }));
          note = 'Every psionic axis open.';
        }}
      >
        Open all psi axes
      </button>
      {#each [4, 8, 12] as t (t)}
        <button type="button" onclick={() => run(`Psionic teacher tier ${t}`, raiseTier({ tier: t }))}>Tier {t}</button>
      {/each}
    </div>
    <div class="dim small">Word mastery writes the Arcana novelty ledger; the psionic gates write the psionic state: what teachers and practice write.</div>
  </section>

  <section>
    <div class="label">Ladder and Vermin Festival</div>
    <div class="row wrap">
      <input type="number" min="1" max="99" bind:value={clearTo} aria-label="First floor left uncleared" />
      <button type="button" onclick={clearBelow}>Clear every floor below</button>
      <input type="number" min="1" max="999" bind:value={attrLevel} aria-label="Attribute level" />
      <button
        type="button"
        onclick={() => {
          const level = Math.max(1, Math.floor(attrLevel) || 1);
          run(`Every attribute: level ${level}`, debugSetAttrLevels({ level }));
        }}
      >
        Set every attribute
      </button>
      <button type="button" disabled={!prepPhase} onclick={() => run('Festival clock +1 day.', debugFestivalDay())}>Festival clock +1 day</button>
      <button type="button" onclick={() => run('A festival token is in the stronghold stash (Prestige tab).', debugGiveToken())}>Festival token</button>
    </div>
    <div class="dim small">
      Clearing stamps the counters each floor's clear reads; climb with the ladder as usual. 11 tests the stronghold, 12 the harbor, 15 the festival (it
      starts in the dark room), 18 the desert.
    </div>
  </section>

  <section>
    <div class="label">Martial techniques</div>
    <div class="row">
      <select bind:value={techId} aria-label="Technique">
        {#each TECHNIQUE_LIST as t (t.id)}
          <option value={t.id}>{t.icon} {t.name}</option>
        {/each}
      </select>
      <select bind:value={techForm} aria-label="Form">
        {#each FORMS as f (f)}
          <option value={f}>{f}</option>
        {/each}
      </select>
    </div>
    <div class="row">
      <input type="number" min="0" max="99999" bind:value={techReps} aria-label="Reps (0 keeps them)" />
      <button type="button" onclick={learnTech}>Learn / set</button>
      <button type="button" onclick={() => run(`${TECHNIQUES[techId]?.name ?? techId} reset: unknown again`, resetTechnique({ technique: techId }))}>Reset</button>
    </div>
    <div class="row wrap">
      <button
        type="button"
        onclick={() => run(`All ${TECHNIQUE_LIST.length} techniques learned (canonical)`, debugLearnTechniques({ ids: TECHNIQUE_LIST.map((t) => t.id), form: 'canonical', force: false, reps: 0 }))}
      >
        Learn all (canonical)
      </button>
      <button type="button" onclick={() => run('Every technique reset', debugResetAllTechniques())}>Reset all</button>
      <button type="button" onclick={() => run('+1000 to every martial counter', debugWriteCounters({ add: Object.fromEntries(MARTIAL_COUNTERS.map((k) => [k, 1000])) }))}>
        +1k counters
      </button>
    </div>
    <div class="dim small">The overrides of one technique (reps, form, fork) are on its row in the Skills panel. Rungs: 10 / 100 / 1,000 (fork) / 10,000.</div>
  </section>

  <section>
    <div class="label">Mutagens</div>
    <div class="row">
      <button type="button" onclick={primeMutagens}>Prime everything</button>
      <select bind:value={lowerArm} aria-label="Lower arm of the starting kit">
        <option value="g">g: attacks</option>
        <option value="i">i: defences</option>
      </select>
    </div>
    <div class="row">
      <button type="button" disabled={mut.state.unlocked} onclick={() => run(`Chromosome open: centromere, d and ${lowerArm}`, unlockMutagens({ lowerArm }))}>
        {mut.state.unlocked ? 'Already open' : 'Open the system'}
      </button>
      <button type="button" onclick={() => run('Every connection established', debugWireAll())}>Wire every edge</button>
    </div>
    <div class="row">
      <select bind:value={geneQuality} aria-label="Grade">
        {#each QUALITY_ORDER as q (q)}
          <option value={q}>{QUALITY_TIERS[q].name}</option>
        {/each}
      </select>
      <button type="button" onclick={() => run(`+4 of every gene and mutagen at ${QUALITY_TIERS[geneQuality].name}`, giveGenes([geneQuality]))}>Give all at grade</button>
      <button type="button" onclick={() => run('+4 of every gene and mutagen, every grade', giveGenes(QUALITY_ORDER))}>Every grade</button>
    </div>
    <div class="row">
      <input type="number" min="1" max="99999" bind:value={biomatterQty} aria-label="Biomatter" />
      <button
        type="button"
        onclick={() => {
          const qty = Math.max(1, Math.floor(biomatterQty) || 1);
          run(`+${fmt(qty)} biomatter`, debugGiveMaterials({ ids: ['biomatter'], qty }));
        }}
      >
        Biomatter
      </button>
    </div>
    <div class="row">
      <!-- The culture bench cannot fuse (it has no slot for an ungraded reagent): this is the only way to a rekeyed body in play. -->
      <button type="button" onclick={() => run('+5 of every nuclease', debugGiveMaterials({ ids: Object.keys(NUCLEASES), qty: 5 }))}>Give every nuclease</button>
      <button type="button" onclick={() => run(`Every pairing fused at ${QUALITY_TIERS[geneQuality].name}`, debugFuseAll({ quality: geneQuality }))}>Fuse all pairings</button>
    </div>
    <div class="row">
      <label class="small" title="Until the page reloads: kept nowhere">
        <input type="checkbox" checked={skipSettle} onchange={toggleSkipSettle} />
        Centromere swaps settle at once
      </label>
      <button type="button" disabled={settling <= 0} onclick={() => run('The body has taken.', debugClearSettling())}>
        {settling > 0 ? `Clear ${(settling / 10).toFixed(0)}s settling` : 'Not settling'}
      </button>
    </div>
    <div class="dim small">
      Genes and mutagens are graded materials, so they are in the Materials list above too. Nothing drops until the system is open, and only the slimoid line has
      species that exist.
    </div>
  </section>

  <div class="note small" data-testid="debug-note">{note || 'No tool used yet.'}</div>
</div>

<style>
  /* Over the page in the bottom right corner, opening it moves no box of the game. Its bottom sits above the dev log's
     button (a tap high) and so above the footer's line: the footer's switch and the dev log's button stay in reach
     while it is open. */
  .debug {
    position: fixed;
    right: var(--space-3);
    bottom: calc(var(--space-3) + var(--tap) + var(--space-2));
    z-index: 11;
    box-sizing: border-box;
    width: min(22rem, calc(100vw - 2 * var(--space-3)));
    max-height: 78vh;
    overflow-y: auto;
    scrollbar-gutter: stable;
    /* Room for a focused control's ring when Tab scrolls it into view, and a pixel more for a control that is not a
       whole number of pixels tall (the Location panel's rule, U9g): without it 1.3 to 4.1 px of the ring was cut. */
    scroll-padding-block: calc(var(--ring-reach) + 1px);
    padding: var(--space-3);
    border: 1px solid var(--color-accent);
    border-radius: var(--radius);
    background: var(--color-surface);
    box-shadow: var(--shadow);
    color: var(--color-text);
    font-size: var(--text-sm);
  }

  .head {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin-bottom: var(--space-2);
  }

  .close {
    margin-left: auto;
  }

  section {
    margin-top: var(--space-2);
    padding-top: var(--space-2);
    border-top: var(--border);
  }

  .label {
    margin-bottom: var(--space-1);
    color: var(--color-text-dim);
  }

  .row {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    margin-bottom: var(--space-1);
  }

  .row.wrap {
    flex-wrap: wrap;
  }

  .row select {
    flex: 1;
    min-width: 0;
  }

  .row input[type='number'] {
    width: 4.5rem;
  }

  button,
  select,
  input {
    font: inherit;
  }

  button {
    padding: 0.125rem var(--space-2);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    cursor: pointer;
  }

  button:disabled,
  select:disabled {
    border-style: dashed;
    border-color: var(--text-off);
    background: transparent;
    color: var(--text-off);
    cursor: not-allowed;
    filter: grayscale(1);
    opacity: 1;
  }

  /* A box that scrolls rings inside itself (U9b). */
  .debug:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-inset);
  }

  button:focus-visible,
  select:focus-visible,
  input:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  .dim {
    color: var(--color-text-dim);
  }

  .small {
    font-size: var(--text-sm);
  }

  .note {
    margin-top: var(--space-2);
    padding: var(--space-1) var(--space-2);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
  }
</style>
