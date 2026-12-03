<script module lang="ts">
  import { entryPositions, POSITIONS, TECHNIQUE_LIST } from '../martial';
  import { EVENT_SHORT, statusShort, type StatusState } from './rotationText';

  /**
   * The right-hand slot of a card ("when does this go off?") is as wide as
   * the widest text the card can read (`Figure.svelte`, the old build's
   * hidden sizer), so a count losing a digit or a status taking its place
   * moves nothing (UI port U9c). The sizers are fixed for the card's kind:
   * none reads the fight, the tick or the ledger.
   */

  /** The cooldown count at its widest, digits as 8s: the longest cooldown in content is 2 min (a miracle), so one minute digit. */
  export const CLOCK_WIDEST = '⟳ 8m 88s';

  /** An ability's action that cannot act now (old `blocked`). */
  export const NOT_READY = 'not ready';

  /** Every way in a technique has at its last rung: its declared ways and every position a rung opens. */
  const waysInAtTop = (id: string) => entryPositions(TECHNIQUE_LIST.find((t) => t.id === id)!, { executions: Number.MAX_SAFE_INTEGER, form: 'canonical' });
  const iconOf = (id: string) => POSITIONS[id]?.icon ?? id;
  const STATES = ['wielded', 'grounded', 'sheathed', 'impaled', 'readied'] as const;

  /**
   * A technique card's texts besides its clock (`whenText`, `statusShort`),
   * from content: switched off, primed, held by the player's conditions,
   * the five weapon states, every family a technique needs in hand, every
   * trigger it can wait for, every run of ways in. A ways-in run at an
   * earlier rung is a start of the run at the last one, never wider.
   */
  const technique: StatusState[] = [
    { kind: 'off' },
    { kind: 'primed' },
    { kind: 'gated' },
    ...STATES.map((needs) => ({ kind: 'state' as const, needs })),
    ...[...new Set(TECHNIQUE_LIST.flatMap((t) => (t.family ? [t.family] : [])))].map((family) => ({ kind: 'unarmed' as const, family })),
    { kind: 'trigger' },
    ...[...new Set([...Object.keys(EVENT_SHORT), ...TECHNIQUE_LIST.flatMap((t) => [t.trigger?.event, ...t.from.map((e) => e.trigger?.event)])])]
      .filter((event): event is string => !!event)
      .map((event) => ({ kind: 'trigger' as const, event })),
    ...TECHNIQUE_LIST.map((t) => {
      const from = waysInAtTop(t.id);
      return { kind: 'position' as const, from: from === 'any' ? [] : from };
    }),
  ];
  export const TECHNIQUE_WHEN: readonly string[] = [...new Set([...technique.map((s) => statusShort(s, iconOf)), CLOCK_WIDEST])];
  /** A working or the body's tool: switched off, or its clock. */
  export const CLOCK_WHEN: readonly string[] = ['off', CLOCK_WIDEST];
  /** An ability's action: switched off, not ready, ready. */
  export const ACTION_WHEN: readonly string[] = ['off', NOT_READY, 'ready'];

  /**
   * A buff's countdown at its widest, digits as 8s: eight minute digits.
   * Content's buffs last 3 s (Sidestep, Deflecting Moon) and 30 s (the Aegis,
   * Perfect Lunge); a technique's grows twofold per mastery rung past the
   * ladder and by 1.6 with the Lasting fork (at most 163m 50s, rung 15); an
   * arcane Ward with its clock adverbs and hits: 108m 0s from three words
   * ("slowly ward slowly" with each adverb stacked three times), 18260173m 43s
   * from the longest legal sentence of eight words (UI port U9f, the test in
   * `tests/reservedBoxes.test.ts`). The countdown sits at the start of a slot
   * this wide, in a row of its own, so a digit lost moves nothing (UI ports
   * U9d, U9f). Not the buff's own length: the view publishes the ticks left
   * only.
   */
  export const BUFF_WIDEST: readonly string[] = ['(88888888m 88s)'];
</script>

<script lang="ts">
  import Figure from '../../ui/components/Figure.svelte';
  import Tip from '../../ui/components/Tip.svelte';
  import { send, viewOf } from '../../ui/game.svelte';
  import { ticksToTime } from '../clock';
  import facet from '../facet';
  import { fmt, pct } from '../items/format';
  import martial, { BASE_TECHNIQUE_SLOTS, MAX_DRILLED, toggleDrill, type TechniqueRow } from '../martial';
  import LoadoutsRow from '../martial/LoadoutsRow.svelte';
  import mutagens, { expressedGene, geneAbility, type Chromosome } from '../mutagens';
  import { geneAbilityLanded, geneAbilityLines, type GeneReads } from '../../ui/geneLines';
  import type { AttributeId } from '../stats';
  import spellcraft, { castUtility, isUtilityWorking, resolveSpell, type BookEntryView, type SpellSpec } from '../spellcraft';
  import { spellCardLines, targetLabel } from '../../ui/spellLines';
  import combat, { moveActive } from './index';
  import { triggerLine } from '../../ui/triggerPicker';
  import { ink } from '../../ui/ink';
  import { TimedSlots } from '../../ui/slots';
  import EntryConfig from './EntryConfig.svelte';
  import { rankNote, stepTarget, tuned, visibleIds, whenText, statusLong } from './rotationText';

  /**
   * The Combat panel's Active Skills list: every active in the order the
   * fight tries them, one card each, top to bottom. Port of the old Combat
   * panel's "Active Skills". A card: its rank (dimmed when it is not a turn),
   * the move buttons, its name (a click opens its card), the footwork pills
   * and the drill switch of a technique, the cast-on-yourself button of a
   * working that lands on you, and a second line with what it costs and when
   * it goes off. A mouse can also drag a card. The ids come from the combat
   * view (`actives`); each owning system's view says what an id is.
   *
   * The ⚙ on a card opens the window that sets when it fires
   * (`EntryConfig.svelte`, the old `EntryConfigModal`, UI port U7: the old
   * opened it from a click on the name, which opens the card's details here).
   * Not here: the finger's pick-and-place path (the phone, U10). The loadouts row under the head is martial's
   * (`LoadoutsRow.svelte`, UI port U6).
   */
  const fight = $derived(viewOf(combat));
  const mart = $derived(viewOf(martial));
  const book = $derived(viewOf(spellcraft).book);
  const genes = $derived(viewOf(mutagens));
  const held = $derived(viewOf(facet).held);

  /** The grey of a pill that starts anywhere (old `ANY_POSITION_COLOR`). */
  const ANY_COLOR = '#6b7280';
  const SCHOOL_MARK: Record<string, string> = { arcane: '📖', divine: '⛩️', psionic: '🧠' };

  interface Card {
    id: string;
    icon: string;
    name: string;
    /** School glyph, 🥋 for a technique, 🧬 for the body's tool, ✦ for the ability's action. */
    mark: string;
    cost: string;
    cooldown?: number;
    counter?: boolean;
    blocked?: string;
    tech?: TechniqueRow;
    spell?: BookEntryView;
    /** A spell's bare reading: what the card prints, as the old card read it. */
    spec?: SpellSpec;
    gene?: { lines: string[]; from: string };
  }

  const ability = $derived(geneAbility(genes.state.chromosome as Chromosome));

  /** One rotation id resolved for the card; null draws no card (the body's tool before it has one). */
  function cardOf(id: string): Card | null {
    if (id.startsWith('facet:')) {
      const act = held.flatMap((h) => h.actions).find((a) => a.id === id);
      return act ? { id, icon: act.icon, name: act.name, mark: '✦', cost: '', blocked: act.ready ? undefined : NOT_READY } : null;
    }
    if (id.startsWith('grimoire:')) {
      const spell = book.find((s) => s.id === id);
      if (!spell) return null;
      // The bare reading, as the old card read it (old `CombatPanel.svelte` 139-153): name, cost, clock and mark.
      const spec = resolveSpell({ uid: spell.uid, source: spell.sourceData, ...(spell.customName ? { name: spell.customName } : {}) });
      // Each school spends its own pool: only what this working costs.
      const costs = spec.manaCost > 0 ? [`💧${spec.manaCost}`] : [];
      if (spec.focusCost) costs.push(`🧠${spec.focusCost.toFixed(1)}`);
      if (spec.staminaCost) costs.push(`🫁${pct(spec.staminaCost, 0)}`);
      return {
        id,
        icon: spec.icon,
        name: spec.name,
        // A counterspell is a trap before anything else: it waits for an enemy's casting.
        mark: spec.counter ? '🪤' : (SCHOOL_MARK[spec.school] ?? '📖'),
        cost: costs.join(' '),
        cooldown: spec.cooldown,
        counter: !!spec.counter,
        spell: spell as BookEntryView,
        spec,
      };
    }
    if (id.startsWith('technique:')) {
      const tech = mart.known.find((t) => `technique:${t.id}` === id);
      if (!tech) return null;
      return { id, icon: tech.icon, name: tech.name, mark: '🥋', cost: fmt(tech.executions), cooldown: tech.cooldown, counter: tech.kind === 'counter', tech: tech as TechniqueRow };
    }
    if (id === 'gene') {
      if (!ability) return null;
      // The old card's words (`geneAbilityLines`) and its cost: what it lands for now, the figure the
      // rotation is ordered around, or nothing for an ability that prices no blow (old `geneAbilityLanded`).
      const chromo = genes.state.chromosome as Chromosome;
      const reads: GeneReads = {
        stats: genes.stats,
        formulaAttr: (a: AttributeId) => genes.attrs[a] ?? 0,
      };
      const landed = geneAbilityLanded(chromo, reads);
      return {
        id,
        icon: ability.icon,
        name: ability.name,
        mark: '🧬',
        cost: landed === null ? '' : `🗡️ ${fmt(landed)}`,
        cooldown: ability.spec.cooldown,
        gene: { lines: geneAbilityLines(chromo, reads), from: expressedGene(chromo).name },
      };
    }
    return null;
  }

  /** The sizers of a card's right-hand slot, by its kind (see the module script). */
  const whenWidest = (card: Card): readonly string[] => (card.tech ? TECHNIQUE_WHEN : card.cooldown !== undefined ? CLOCK_WHEN : ACTION_WHEN);

  const visible = $derived(visibleIds(fight.actives, fight.triggers));
  const cards = $derived(visible.flatMap((id) => cardOf(id) ?? []));
  const cardIds = $derived(cards.map((c) => c.id));

  const posIcon = (id: string) => mart.positions.find((p) => p.id === id)?.icon ?? id;
  const posName = (id: string) => mart.positions.find((p) => p.id === id)?.name ?? id;
  const posColor = (id: string) => ink(mart.positions.find((p) => p.id === id)?.color ?? ANY_COLOR);
  const anyColor = ink(ANY_COLOR);

  /** Which entry's config window is open (`EntryConfig.svelte`). */
  let configId = $state<string | null>(null);

  /**
   * Move a card before another (last for null) with `combat/move-active`, the
   * old `moveSkillTo`: the whole order is written first, so a spell stood down
   * or another id the list does not draw keeps its place.
   */
  function move(id: string, before: string | null | undefined): void {
    if (before === undefined) return;
    send(moveActive({ id, before }));
  }

  // ---- drag with a mouse ----
  let dragging = $state<string | null>(null);
  let dropTarget = $state<string | null>(null);
  function onDrop(before: string | null): void {
    if (dragging && dragging !== before) move(dragging, before);
    dragging = null;
    dropTarget = null;
  }

  const slotsFull = $derived(mart.slots.used >= mart.slots.cap);
  const extraSlots = $derived(mart.slots.cap - MAX_DRILLED - BASE_TECHNIQUE_SLOTS);

  /**
   * The buff rows: a buff keeps its row while it lasts, one that ends leaves
   * its row empty until a new buff takes it (`src/ui/slots.ts`, UI port U9f).
   * The page's memory, not the fight's: it starts empty with the panel.
   */
  const buffSlots = new TimedSlots<{ name: string; ticksLeft: number }>();
  const buffRows = $derived.by(() => buffSlots.place(fight.buffs));
</script>

{#snippet slotLines()}
  <div class="tip-line line">Slots: {mart.slots.cap} ({MAX_DRILLED} drill + {BASE_TECHNIQUE_SLOTS} base{extraSlots > 0 ? ` + ${extraSlots} prestige` : ''}).</div>
  <div class="tip-line line">Effect: only slotted techniques fire or drill.</div>
{/snippet}

{#snippet pills(t: TechniqueRow)}
  <span class="flow">
    {#if t.from === 'any'}
      <span class="pill" style:--pc={anyColor} title="From anywhere">any</span>
    {:else}
      {#each t.from as p (p)}<span class="pill" style:--pc={posColor(p)} title="Enters from {posName(p)}">{posIcon(p)}</span>{/each}
    {/if}
    <span class="dim">→</span>
    <span class="pill" style:--pc={posColor(t.to)} title="Leaves you {posName(t.to)}">{posIcon(t.to)}</span>
  </span>
{/snippet}

<section class="card" aria-label="Active skills">
  <div class="head">
    <h2>Active Skills</h2>
    {#if cards.length > 0}
      <Tip>
        <span class="dim small">Fires: top to bottom.</span>
        {#snippet tip()}
          <div class="tip-line line">Order: drag a card with a mouse, or use the ▲ and ▼ buttons to move it one place.</div>
          <div class="tip-line line">Conditions: the ⚙ on a card sets when it fires.</div>
          <div class="tip-line line">Details: click a card's name.</div>
          {#if mart.unlocked}
            <div class="tip-line line">Drill: the 🏋️ button on a technique card. Only drilled techniques bank reps.</div>
            <div class="tip-line line">Bench: benched techniques are listed under their skill in the Skills panel.</div>
          {/if}
          {#if mart.known.length > 0}{@render slotLines()}{/if}
        {/snippet}
      </Tip>
      {#if mart.known.length > 0}
        <!-- Full is the warning state: techniques learned past the slots are benched. -->
        <span class="slots">
          <Tip>
            <span class="small" class:full={slotsFull} data-testid="technique-slots">Slots {mart.slots.used}/{mart.slots.cap}</span>
            {#snippet tip()}{@render slotLines()}{/snippet}
          </Tip>
        </span>
      {/if}
    {/if}
  </div>

  {#if cards.length === 0}
    <p class="dim small">No active skills learned yet. They manifest as you fight.</p>
  {:else}
    {#if slotsFull && mart.known.length > mart.slots.used}
      <p class="small over">Over the slots: extra techniques wait on the bench (Skills panel).</p>
    {/if}
    <!-- Loadouts: a whole fighting identity under one name. Applying one grants nothing. -->
    <LoadoutsRow />
    <ol class="list" ondragover={(e) => e.preventDefault()} ondrop={() => onDrop(null)} data-testid="active-skills">
      {#each cards as card, rank (card.id)}
        {@const trigger = fight.triggers[card.id]}
        {@const off = trigger?.enabled === false}
        {@const cd = fight.cooldowns[card.id] ?? 0}
        {@const status = (card.tech?.state ?? null) as StatusState | null}
        {@const note = rankNote(!!card.counter, off)}
        {@const up = stepTarget(cardIds, card.id, -1)}
        {@const down = stepTarget(cardIds, card.id, 1)}
        <li
          class="active"
          class:ready={status ? status.kind === 'primed' || status.kind === 'ready' : cd <= 0 && !off}
          class:off
          class:dragging={dragging === card.id}
          class:drop-before={dropTarget === card.id && dragging !== card.id}
          style:--from={card.tech ? (card.tech.from === 'any' ? anyColor : posColor(card.tech.from[0])) : null}
          style:--to={card.tech ? posColor(card.tech.to) : null}
          class:flowtint={!!card.tech}
          draggable="true"
          ondragstart={() => (dragging = card.id)}
          ondragend={() => {
            dragging = null;
            dropTarget = null;
          }}
          ondragover={(e) => {
            e.preventDefault();
            dropTarget = card.id;
          }}
          ondragleave={() => {
            if (dropTarget === card.id) dropTarget = null;
          }}
          ondrop={(e) => {
            e.stopPropagation();
            onDrop(card.id);
          }}
          data-testid="active-{card.id}"
        >
          <div class="gutter">
            {#if note}
              <Tip>
                <span class="rank skipped">{rank + 1}</span>
                {#snippet tip()}<div class="tip-line line">{note}</div>{/snippet}
              </Tip>
            {:else}
              <span class="rank">{rank + 1}</span>
            {/if}
            <button type="button" class="step" disabled={up === undefined} aria-label="Move {card.name} up" title="Move up" onclick={() => move(card.id, up)}>▲</button>
            <button type="button" class="step" disabled={down === undefined} aria-label="Move {card.name} down" title="Move down" onclick={() => move(card.id, down)}>▼</button>
          </div>
          <div class="body">
            <div class="line1">
              <!-- The name gives way first: the pills, the buttons and the ⚙ keep their room. -->
              <span class="name-slot">
              <Tip>
                <span class="name"><span class="nm">{card.icon} {card.name}</span>{#if tuned(trigger)}<span class="tuned" title="You have set conditions on this"> ⚡</span>{/if}</span>
                {#snippet tip()}
                  {#if card.tech}
                    {@const t = card.tech}
                    <div class="tip-line base">{t.desc}</div>
                    <div class="tip-line line">{t.move}</div>
                    <div class="tip-line sub">
                      {fmt(t.executions)} reps{t.tierName ? ` · ${t.tierName}` : ''}{t.form === 'rough' ? ' · rough' : ''}{t.toNext !== null && t.drilled ? ` · next in ${t.toNext}` : ''}
                    </div>
                    <div class="tip-line sub">Flow: {t.from === 'any' ? 'Anywhere' : t.from.map(posName).join(' or ')} to {posName(t.to)}.</div>
                    {#if mart.unlocked}
                      <div class="tip-line sub">Drill: {t.drilled ? 'on. Reps bank toward mastery.' : 'off. Reps do not count.'}</div>
                    {/if}
                  {:else if card.spell && card.spec}
                    {@const s = card.spell}
                    <!-- The bare reading, worded as the grimoire words it: the old card read the same spell (old `CombatPanel.svelte` 1043-1055). -->
                    {@const bare = card.spec}
                    {#if bare.desc}<div class="tip-line base">{bare.desc}</div>{/if}
                    {#each spellCardLines(bare) as line, i (i)}<div class="tip-line line">{line}</div>{/each}
                    <div class="tip-line sub">{targetLabel(bare)} · {card.cost} · ⟳ every {ticksToTime(bare.cooldown)}</div>
                    {#if isUtilityWorking(bare)}
                      <div class="tip-line sub">Cast now: {s.utility === null ? 'ready, ✨ casts it on you.' : s.utility}</div>
                    {/if}
                  {:else if card.gene}
                    {#each card.gene.lines as line, i (i)}<div class="tip-line line">{line}</div>{/each}
                    <div class="tip-line sub">
                      From your {card.gene.from} · ⟳ every {ticksToTime(card.cooldown ?? 0)} · rewrite the centromere in the Chromosome panel to change it
                    </div>
                  {/if}
                  {#if status && statusLong(status, posName)}
                    <div class="tip-line line">{statusLong(status, posName)}</div>
                  {/if}
                  {#if trigger && tuned(trigger)}
                    <div class="tip-line total">⚡ {triggerLine(trigger)}</div>
                  {/if}
                {/snippet}
              </Tip>
              </span>
              {#if card.tech}
                {@render pills(card.tech)}
                {#if mart.unlocked}
                  <button
                    type="button"
                    class="tiny"
                    class:on={card.tech.drilled}
                    aria-pressed={card.tech.drilled}
                    aria-label="Toggle drilling"
                    title={card.tech.drilled ? 'Drilling: banking reps' : 'Not drilled: reps do not count'}
                    onclick={() => send(toggleDrill({ technique: card.tech!.id }))}>🏋️</button
                  >
                {/if}
              {:else if card.spell && card.spec && isUtilityWorking(card.spec)}
                <!-- A working that lands on you can be fired with no fight on. -->
                <button
                  type="button"
                  class="tiny"
                  disabled={card.spell.utility !== null}
                  aria-label="Cast on yourself now"
                  title={card.spell.utility ?? `Cast ${card.spell.name} on yourself now`}
                  onclick={() => send(castUtility({ uid: card.spell!.uid }))}>{card.spell.utilityWait > 0 ? '⏳' : '✨'}</button
                >
              {/if}
            </div>
            <div class="line2 small">
              <span class="mark dim">{card.mark}{card.cost ? ` ${card.cost}` : ''}</span>
              <span class="when dim" class:primed={status?.kind === 'primed'}>
                <Figure
                  text={card.blocked && !off ? card.blocked : whenText(status, cd, off, card.cooldown, undefined, posIcon)}
                  widest={whenWidest(card)}
                  testid="when-{card.id}"
                />
              </span>
              <!-- When this card fires: its own control, since a click on the name opens its details. -->
              <button type="button" class="cog" aria-label="Configure {card.name}" title="When should this fire?" onclick={() => (configId = card.id)}>⚙</button>
            </div>
          </div>
        </li>
      {/each}
    </ol>
  {/if}

  {#if configId}<EntryConfig id={configId} onclose={() => (configId = null)} />{/if}

  <!-- Buffs on you in this fight: one to a row, two rows always there, more scroll inside (UI port U9f). A buff
       keeps its row while it lasts; one that ends leaves its row empty until a new buff takes it, so nothing slides.
       Each countdown sits at the start of a slot as wide as BUFF_WIDEST (UI port U9d). -->
  <ul class="small buffs" aria-label="Buffs" data-testid="fight-buffs">
    {#each buffRows as row (row.key)}
      {#if row.item}
        <li class="buff" data-name={row.item.name}>▲ {row.item.name} <Figure text="({ticksToTime(row.item.ticksLeft)})" widest={BUFF_WIDEST} align="start" /></li>
      {:else}
        <li class="gap" aria-hidden="true"></li>
      {/if}
    {/each}
  </ul>
</section>

<style>
  .card {
    min-width: 0;
    padding: var(--space-3);
    border: var(--border);
    border-radius: var(--radius);
    background: var(--color-surface);
  }

  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--space-2);
    margin-bottom: var(--space-2);
  }

  h2 {
    margin: 0;
    font-size: var(--text-lg);
  }

  .slots {
    margin-left: auto;
  }

  .full {
    color: var(--color-danger);
  }

  .over {
    margin: 0 0 var(--space-2);
    color: var(--color-warn);
  }

  .list {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .active {
    display: flex;
    align-items: stretch;
    gap: var(--space-2);
    padding: var(--space-1) var(--space-2);
    border: var(--border);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    cursor: grab;
  }

  /* A technique enters on its entry colour and leaves on its exit colour. */
  .active.flowtint {
    background: linear-gradient(
      90deg,
      color-mix(in srgb, var(--from) 15%, var(--color-surface-raised)),
      var(--color-surface-raised) 34%,
      var(--color-surface-raised) 66%,
      color-mix(in srgb, var(--to) 15%, var(--color-surface-raised))
    );
  }

  .active.ready {
    border-color: color-mix(in srgb, var(--color-ok) 60%, transparent);
  }

  .active.off {
    opacity: 0.55;
  }

  .active.dragging {
    opacity: 0.4;
  }

  .active.drop-before {
    box-shadow: 0 -3px 0 0 var(--color-accent);
  }

  .gutter {
    display: flex;
    flex: none;
    align-items: center;
    gap: 2px;
  }

  .rank {
    display: inline-block;
    width: 1.4rem;
    color: var(--color-text-dim);
    font-variant-numeric: tabular-nums;
    text-align: right;
  }

  .rank.skipped {
    opacity: 0.5;
  }

  .step,
  .tiny {
    min-width: 1.6rem;
    padding: 0 4px;
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface);
    color: var(--color-text);
    font: inherit;
    font-size: var(--text-sm);
    cursor: pointer;
  }

  .step:disabled,
  .tiny:disabled {
    border-style: dashed;
    border-color: var(--text-off);
    background: transparent;
    color: var(--text-off);
    cursor: not-allowed;
    filter: grayscale(1);
    opacity: 1;
  }

  /* The config control: a glyph at the end of the second line, one line high. */
  .cog {
    flex: none;
    height: 1.3em;
    padding: 0 2px;
    border: none;
    background: none;
    color: var(--color-text-dim);
    font: inherit;
    line-height: 1.3em;
    cursor: pointer;
  }

  .cog:hover,
  .cog:focus-visible {
    color: var(--color-accent);
  }

  .tiny.on {
    border-color: var(--color-accent);
    background: color-mix(in srgb, var(--color-accent) 20%, var(--color-surface));
  }

  .body {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
  }

  .line1 {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
  }

  .name-slot {
    display: flex;
    flex: 0 1 auto;
    min-width: 0;
    overflow: hidden;
  }

  .name {
    display: inline-flex;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
  }

  .nm {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .flow {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: 2px;
    margin-left: auto;
    font-size: var(--text-sm);
  }

  .pill {
    padding: 0 5px;
    border: 1px solid color-mix(in srgb, var(--pc) 70%, transparent);
    border-radius: var(--radius-pill);
    background: color-mix(in srgb, var(--pc) 18%, transparent);
  }

  .line2 {
    display: flex;
    justify-content: space-between;
    gap: var(--space-2);
    height: 1.3em;
    overflow: hidden;
  }

  /* What it costs (a technique's reps) fills the line up to the slot and
     gives way with an ellipsis (the old `.line2 .mark`): its box keeps its
     width when the count gains a digit. */
  .mark {
    flex: 1 1 0;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* When it goes off: the old `.line2 .when`, never shrunk, in a slot as
     wide as the widest text the card can read (UI port U9c). */
  .when {
    flex: none;
    margin-left: auto;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }

  .when.primed {
    color: var(--color-warn);
  }

  /* Two rows of one height, there with no buff too, one buff to a row and
     more scrolling inside: a buff that comes or goes moves nothing below it
     or beside it. The scrollbar's gutter is always kept, so a third buff
     narrows no row. */
  .buffs {
    height: 2.8em;
    margin: var(--space-2) 0 0;
    padding: 0;
    overflow-y: auto;
    scrollbar-gutter: stable;
    list-style: none;
    line-height: 1.4em;
  }

  .buff,
  .gap {
    height: 1.4em;
  }

  /* The countdown's slot is as wide as BUFF_WIDEST; tabular figures, so a count is as wide as its sizer's shape. */
  .buff {
    overflow: hidden;
    color: var(--color-ok);
    font-variant-numeric: tabular-nums;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* A box that scrolls is a tab stop when it holds no control (Chromium): its ring sits inside it (docs/UI.md, U9b). */
  .buffs:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-inset);
  }

  .dim {
    color: var(--color-text-dim);
  }

  .small {
    font-size: var(--text-sm);
  }

  .tip-line {
    font-size: var(--text-sm);
  }

  .tip-line.base {
    font-weight: 600;
  }

  .tip-line.sub {
    margin-top: 2px;
    color: var(--color-text-dim);
  }

  .tip-line.total {
    margin-top: 2px;
    font-weight: 600;
  }

  /* The focus ring (the old shared cue; docs/UI.md, U9b). */
  button:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }
</style>
