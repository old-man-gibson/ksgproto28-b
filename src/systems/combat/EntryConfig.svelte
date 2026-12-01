<script lang="ts">
  import Modal from '../../ui/components/Modal.svelte';
  import { send, viewOf } from '../../ui/game.svelte';
  import { geneAbilityLines, type GeneReads } from '../../ui/geneLines';
  import { ticksToTime } from '../../ui/job';
  import { spellCardLines, targetLabel } from '../../ui/spellLines';
  import { ink } from '../../ui/ink';
  import {
    describeCondition,
    freshCondition,
    opsFor,
    TRIGGER_EVENT_LIST,
    TRIGGER_SUBJECTS,
    visibleTriggerSubjects,
    type TriggerSubjectDef,
  } from '../../ui/triggerPicker';
  import facet from '../facet';
  import FactLines from '../facet/FactLines.svelte';
  import { fmt, pct } from '../items';
  import martial, { MAX_DRILLED, POSITIONS, setSlotted, TECHNIQUES, toggleDrill } from '../martial';
  import mutagens, { geneAbility, GENE_ACTIVE, type Chromosome } from '../mutagens';
  import { SKILLS } from '../skills';
  import spellcraft, { resolveSpell } from '../spellcraft';
  import type { AttributeId } from '../stats';
  import combat, { setTrigger, type SkillTrigger, type TriggerCondition } from './index';

  /**
   * Where one rotation entry is configured: what it is, then when it may
   * fire. Port of old `ui/lib/EntryConfigModal.svelte` (UI port U7). An entry
   * is a prepared spell (`grimoire:<uid>`), a technique (`technique:<id>`),
   * the body's tool (`gene`) or the held ability's action (`facet:<key>`);
   * all are set through the same trigger overlay. The Active Skills cards
   * open it from their ⚙, the position planner from a plan row's ⚙ or a
   * double click on the row.
   *
   * Every edit writes the whole trigger with `combat/set-trigger`; the
   * Enabled box of a technique is its bench switch (`martial/set-slotted`,
   * refused with the old line while every slot is in use).
   */
  let { id, onclose }: { id: string; onclose: () => void } = $props();

  const fight = $derived(viewOf(combat));
  const mart = $derived(viewOf(martial));
  const book = $derived(viewOf(spellcraft).book);
  const genes = $derived(viewOf(mutagens));
  const held = $derived(viewOf(facet).held);

  const tech = $derived(id.startsWith('technique:') ? (mart.known.find((t) => `technique:${t.id}` === id) ?? null) : null);
  const techDef = $derived(tech ? TECHNIQUES[tech.id] : null);
  /** Slotting a benched technique needs a free technique slot. */
  const slotsFull = $derived(mart.slots.used >= mart.slots.cap);
  const entry = $derived(id.startsWith('grimoire:') ? (book.find((s) => s.id === id) ?? null) : null);
  /** The bare reading, as the old window read the spell. */
  const spell = $derived(entry ? resolveSpell({ uid: entry.uid, source: entry.sourceData, ...(entry.customName ? { name: entry.customName } : {}) }) : null);
  const gene = $derived(id === GENE_ACTIVE ? (geneAbility(genes.state.chromosome as Chromosome) ?? null) : null);
  const action = $derived(id.startsWith('facet:') ? (held.flatMap((h) => h.actions).find((a) => a.id === id) ?? null) : null);
  const skill = $derived(SKILLS[id] ?? null);

  const heading = $derived.by(() => {
    if (action) return { icon: action.icon, name: action.name };
    if (tech) return { icon: tech.icon, name: tech.name };
    if (spell) return { icon: spell.icon, name: spell.name };
    if (gene) return { icon: gene.icon, name: gene.name };
    return { icon: skill?.icon ?? '•', name: skill?.name ?? id };
  });

  const geneReads = $derived<GeneReads>({
    stats: genes.stats,
    formulaAttr: (a: AttributeId) => genes.attrs[a] ?? 0,
  });

  const trigger = $derived(fight.triggers[id]);
  const martialOpen = $derived(mart.unlocked);
  /** Techniques not learned are not offered as conditions: asking after them would spoil them. */
  const known = $derived(new Set(mart.known.map((t) => t.id)));
  const subjects = $derived(visibleTriggerSubjects({ knowsTechnique: (t) => known.has(t) }));

  /** The trigger as a plain object to edit: the stored one, or an empty one (old `trigger(skillId)`). */
  function current(): SkillTrigger {
    const t = trigger;
    return {
      ...(t?.enabled !== undefined ? { enabled: t.enabled } : {}),
      conditions: (t?.conditions ?? []).map((c) => ({ subject: c.subject, op: c.op, value: c.value })),
      ...(t?.event !== undefined ? { event: t.event } : {}),
      ...(t?.window !== undefined ? { window: t.window } : {}),
    };
  }

  function write(next: SkillTrigger): void {
    send(setTrigger({ id, trigger: next }));
  }

  /** A technique goes through its slots: slotting one is refused while all are in use. */
  function setEnabled(on: boolean): void {
    if (tech) {
      send(setSlotted({ technique: tech.id, on }));
      return;
    }
    write({ ...current(), enabled: on });
  }

  function setEvent(event: string): void {
    const next = current();
    if (event) next.event = event;
    else delete next.event;
    write(next);
  }

  function updateCondition(index: number, patch: Partial<TriggerCondition>): void {
    const next = current();
    const cond = next.conditions?.[index];
    if (!cond) return;
    next.conditions![index] = { ...cond, ...patch };
    write(next);
  }

  function removeCondition(index: number): void {
    const next = current();
    next.conditions = (next.conditions ?? []).filter((_, i) => i !== index);
    write(next);
  }

  function addCondition(): void {
    const first = subjects[0];
    if (!first) return;
    const next = current();
    next.conditions = [...(next.conditions ?? []), freshCondition(first.id)];
    write(next);
  }

  const eventName = (ev: string) => TRIGGER_EVENT_LIST.find((e) => e.id === ev)?.name ?? ev;
  const subjectOf = (c: { subject: string }): TriggerSubjectDef | undefined => TRIGGER_SUBJECTS[c.subject];
  /** The grey of a pill that starts anywhere (old `ANY_POSITION_COLOR`). */
  const ANY_COLOR = '#6b7280';
  const pos = (p: string) => POSITIONS[p];
</script>

<Modal {onclose}>
  {#snippet title()}
    <b>{heading.icon} {heading.name}</b>
    {#if tech}<span class="dim small"> — technique</span>{:else if spell}<span class="dim small"> — prepared spell</span>{/if}
  {/snippet}

  <!-- What the entry is, before what you want from it. A technique's baked reflex is read-only: yours can narrow it, never widen it. -->
  {#if tech}
    <p class="dim small ctx">{tech.desc}</p>
    <p class="small ctx">{tech.move}</p>
    <p class="small ctx flow">
      <span class="dim">🥋</span>
      {#if tech.from === 'any'}
        <span class="pos-pill" style:--pc={ink(ANY_COLOR)}>any</span>
      {:else}
        {#each tech.from as p (p)}<span class="pos-pill" style:--pc={ink(pos(p)?.color ?? ANY_COLOR)}>{pos(p)?.icon} {pos(p)?.name ?? p}</span>{/each}
      {/if}
      <span class="dim">→</span>
      <span class="pos-pill" style:--pc={ink(pos(tech.to)?.color ?? ANY_COLOR)}>{pos(tech.to)?.icon} {pos(tech.to)?.name ?? tech.to}</span>
    </p>
    {#if techDef?.trigger?.event || techDef?.trigger?.conditions?.length}
      <p class="small ctx baked">
        ⚡ Built-in reflex: {[...(techDef.trigger.event ? [eventName(techDef.trigger.event)] : []), ...(techDef.trigger.conditions ?? []).map((c) => describeCondition(c))].join(' · ')} — yours
        can only narrow it.
      </p>
    {/if}
    <div class="drill-row">
      <span class="dim small">
        {fmt(tech.executions)} reps{tech.tierName ? ` · ${tech.tierName}` : ''}{tech.form === 'rough' ? ' · rough' : ''}{tech.toNext !== null && tech.drilled ? ` · next in ${tech.toNext}` : ''}
      </span>
      <!-- Drilling stays behind the martial shutter; the triggers below do not. -->
      {#if martialOpen}
        <button
          type="button"
          class="tiny drill"
          class:on={tech.drilled}
          disabled={!tech.slotted}
          title={tech.slotted ? '' : 'Benched techniques cannot drill.'}
          onclick={() => send(toggleDrill({ technique: tech!.id }))}>{tech.drilled ? '🏋️ Drilling' : 'Drill'}</button
        >
      {/if}
    </div>
    {#if martialOpen && !tech.drilled}
      <p class="dim small ctx">Only drilled techniques bank reps — {MAX_DRILLED} drill slots, for techniques in the rotation.</p>
    {/if}
  {:else if spell}
    {#if spell.desc}<p class="dim small ctx">{spell.desc}</p>{/if}
    <!-- The lines the grimoire prints: a spell never describes itself two ways. -->
    {#each spellCardLines(spell) as line, i (i)}<p class="small ctx">{line}</p>{/each}
    <p class="dim small ctx">
      {targetLabel(spell)}{spell.manaCost > 0 ? ` · 💧${spell.manaCost}` : ''}{spell.focusCost ? ` · 🧠${spell.focusCost.toFixed(1)}` : ''}{spell.staminaCost
        ? ` · 🫁${pct(spell.staminaCost, 0)}`
        : ''} · ⟳ {ticksToTime(spell.cooldown)}
    </p>
  {:else if gene}
    <!-- The words the rotation card uses: one description wherever it is read. -->
    {#each geneAbilityLines(genes.state.chromosome as Chromosome, geneReads) as line, i (i)}<p class="small ctx">{line}</p>{/each}
    <p class="dim small ctx">From your chromosome · ⟳ {ticksToTime(gene.spec.cooldown)}</p>
  {:else if action}
    {#if action.desc}<div class="small ctx"><FactLines text={action.desc} /></div>{/if}
    <p class="dim small ctx">From your ability · the button is on the ✦ Ability panel</p>
  {:else if skill}
    <p class="dim small ctx">{skill.desc}</p>
  {/if}

  <div class="editor">
    <label class="row">
      <input
        type="checkbox"
        checked={trigger?.enabled !== false}
        disabled={!!tech && trigger?.enabled === false && slotsFull}
        title={!!tech && trigger?.enabled === false && slotsFull ? `All ${mart.slots.cap} technique slots are in use. Bench a technique first.` : ''}
        onchange={(e) => setEnabled(e.currentTarget.checked)}
      />
      <span class="small">Enabled</span>
    </label>

    <label class="row">
      <span class="small dim">Event</span>
      <select value={trigger?.event ?? ''} onchange={(e) => setEvent(e.currentTarget.value)}>
        <option value="">— any time —</option>
        {#each TRIGGER_EVENT_LIST as ev (ev.id)}<option value={ev.id}>{ev.name}</option>{/each}
      </select>
    </label>

    {#each trigger?.conditions ?? [] as cond, ci (ci)}
      {@const subject = subjectOf(cond)}
      <div class="row cond">
        <select aria-label="Subject" value={cond.subject} onchange={(e) => updateCondition(ci, freshCondition(e.currentTarget.value))}>
          {#each subjects as s (s.id)}<option value={s.id}>{s.name}</option>{/each}
        </select>
        <select aria-label="Operator" value={cond.op} onchange={(e) => updateCondition(ci, { op: e.currentTarget.value as TriggerCondition['op'] })}>
          {#each opsFor(subject?.kind ?? 'number') as op (op)}<option value={op}>{op}</option>{/each}
        </select>
        {#if subject?.kind === 'enum'}
          <select aria-label="Value" value={String(cond.value)} onchange={(e) => updateCondition(ci, { value: e.currentTarget.value })}>
            {#each subject.options?.() ?? [] as o (o.value)}<option value={o.value}>{o.label}</option>{/each}
          </select>
        {:else}
          <span class="num">
            <input type="number" aria-label="Value" value={cond.value} onchange={(e) => updateCondition(ci, { value: Number(e.currentTarget.value) })} />
            {#if subject?.unit === '%'}<span class="dim small">%</span>{/if}
          </span>
        {/if}
        <button type="button" class="tiny" aria-label="Remove" onclick={() => removeCondition(ci)}>✕</button>
      </div>
    {/each}

    <button type="button" class="small-btn add" onclick={addCondition}>+ Add condition</button>
    {#if martialOpen}
      <p class="dim small foot">Saved plans remember these conditions — see Loadouts.</p>
    {/if}
  </div>
</Modal>

<style>
  .ctx {
    margin: 0 0 5px;
  }

  .baked {
    color: var(--color-accent);
  }

  .flow {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 3px;
  }

  .pos-pill {
    display: inline-block;
    padding: 0 6px 1px;
    border: 1px solid var(--pc);
    border-radius: var(--radius-round);
    background: color-mix(in srgb, var(--pc) 18%, transparent);
    font-size: 10.5px;
    line-height: 1.5;
    white-space: nowrap;
  }

  .drill-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    margin: 6px 0 4px;
  }

  .drill.on {
    border-color: var(--pool-stamina);
    background: color-mix(in srgb, var(--pool-stamina) 14%, var(--color-surface-raised));
  }

  .editor {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin-top: 8px;
    padding-top: 8px;
    border-top: var(--border);
  }

  .row {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .cond select,
  .cond input {
    min-width: 0;
  }

  .cond select:first-child {
    flex: 1;
  }

  .num {
    display: inline-flex;
    align-items: center;
    gap: 3px;
  }

  .num input {
    width: 72px;
  }

  select,
  input[type='number'] {
    min-height: var(--tap);
    padding: 3px 6px;
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    font-size: var(--text-sm);
  }

  input[type='checkbox'] {
    width: 1.2rem;
    height: 1.2rem;
  }

  .tiny,
  .small-btn {
    min-height: var(--tap);
    min-width: var(--tap);
    padding: 0 var(--space-2);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    font-size: var(--text-sm);
    cursor: pointer;
  }

  .tiny:disabled {
    border-style: dashed;
    border-color: var(--text-off);
    background: transparent;
    color: var(--text-off);
    cursor: not-allowed;
    filter: grayscale(1);
    opacity: 1;
  }

  .add {
    align-self: flex-start;
  }

  .foot {
    margin: 2px 0 0;
  }

  .small {
    font-size: var(--text-sm);
  }

  .dim {
    color: var(--color-text-dim);
  }

  /* The focus ring (the old shared cue; docs/UI.md, U9b). */
  button:focus-visible,
  select:focus-visible,
  input:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }
</style>
