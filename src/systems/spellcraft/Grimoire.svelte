<script lang="ts">
  import type { DeepReadonly } from '../../kernel';
  import Tip from '../../ui/components/Tip.svelte';
  import { send, viewOf } from '../../ui/game.svelte';
  import { spellCardLines, targetLabel } from '../../ui/spellLines';
  import { ARCANE_WORDS } from '../arcane';
  import { DEITIES, MIRACLES } from '../divine';
  import spellcraft, {
    BASE_PREPARED,
    castUtility,
    forgetSpell,
    isUtilityWorking,
    PREPARED_PER_LEVELS,
    renameSpell,
    resolveSpell,
    setPrepared,
    type BookEntryView,
    type SpellSpec,
  } from './index';

  /**
   * The grimoire: every crafted spell, whatever school made it. Prepared
   * spells join the combat rotation; the cap keeps that a choice. Port of the
   * old Spellcraft panel's grimoire, which stood under each of the table's
   * three tabs; here it stands under each of the three school panels.
   *
   * A row reads the bare spell (`resolveSpell`), as the old grimoire did; the
   * bench shows a working in the caster's hands. A row has a fixed height and
   * its buttons fixed widths, so the cast clock running down moves nothing.
   *
   * The rows read anywhere. Preparing, standing down, renaming, forgetting
   * and casting a spell that is not prepared work at a Spellcrafting Table
   * only, as the old table's window allowed (it opened at a table only); a
   * prepared working is cast anywhere, as from the old Combat panel's card.
   * Away from a table those controls are off and say why, and a line under
   * the head (laid out at a table too, empty) names the tables. A UI gate
   * only: the commands do not check the spot, as the old ones did not.
   */
  interface Props {
    /** The player stands at a Spellcrafting Table: the hosting panel's view says so. */
    atTable: boolean;
    /** Names of the spots that hold one. */
    tables: readonly string[];
  }

  let { atTable, tables }: Props = $props();

  const book = $derived(viewOf(spellcraft));

  const AT_TABLE = 'at a Spellcrafting Table';
  /** Why a spell that is not prepared is not cast here, or null. */
  const castLock = (entry: Entry): string | null => (!atTable && !entry.prepared ? `A spell that is not prepared is cast ${AT_TABLE}` : null);

  type Entry = DeepReadonly<BookEntryView>;

  const SCHOOL_ICON: Record<string, string> = { arcane: '🪄', divine: '🙏', psionic: '🧠' };

  let renaming = $state<number | null>(null);
  let renameText = $state('');

  /** The bare reading of a book entry, the old `resolveSpell(spell)`. */
  function bareOf(entry: Entry): SpellSpec {
    return resolveSpell({ uid: entry.uid, source: entry.sourceData, ...(entry.customName ? { name: entry.customName } : {}) });
  }

  /** The words, the god or the allocation: the old `sourceLine`. */
  function sourceLine(entry: Entry): string {
    const src = entry.sourceData;
    if (src.school === 'arcane') return `“${src.words.map((w) => ARCANE_WORDS[w]?.word ?? w).join(' ')}”`;
    if (src.school === 'divine') {
      const deity = DEITIES[MIRACLES[src.litany]?.deity ?? ''];
      return deity ? `an aspect of ${deity.name}` : 'received whole';
    }
    return (
      src.shape
        .filter((p) => (p.value ?? 0) > 0)
        .map((p) => `${p.axis} ${p.value}`)
        .join(' · ') || 'an empty shape'
    );
  }

  function startRename(entry: Entry, spec: SpellSpec): void {
    renaming = entry.uid;
    renameText = entry.customName ?? spec.name;
  }

  function commitRename(): void {
    if (renaming !== null) send(renameSpell({ uid: renaming, name: renameText }));
    renaming = null;
  }

  // Leaving the table closes an open rename box without renaming.
  $effect(() => {
    if (!atTable) renaming = null;
  });

  /** The rename box takes the focus when it opens, so Enter and a click away both commit. */
  function focusOnMount(el: HTMLInputElement): void {
    el.focus();
    el.select();
  }
</script>

<div class="grimoire">
  <div class="grim-head">
    <h3>📖 Grimoire</h3>
    <Tip>
      <span class="small dim" data-testid="prepared-count">{book.prepared.length}/{book.cap} prepared for combat</span>
      {#snippet tip()}
        <div class="tip-line base">Prepared spell slots</div>
        <div class="tip-line sub">
          {BASE_PREPARED} to begin with, and one more for every {PREPARED_PER_LEVELS} levels of Arcana, Psionics or Devotion — each counted on its own.
        </div>
        <div class="tip-line">A slot earned from one school can hold a spell from any school.</div>
      {/snippet}
    </Tip>
  </div>
  <p class="small gate" data-testid="grimoire-gate">
    {#if !atTable}🔒 Prepare, stand down, rename, forget, and cast a spell that is not prepared: {AT_TABLE} ({tables.join(', ')}).{/if}
  </p>
  <div class="rows" data-testid="grimoire">
    {#each book.book as entry (entry.uid)}
      {@const spec = bareOf(entry)}
      <div class="spell-row" class:prep={entry.prepared}>
        <span class="school" title={spec.school}>{SCHOOL_ICON[spec.school] ?? '📖'}</span>
        <div class="spell-main">
          {#if renaming === entry.uid}
            <input
              class="rename"
              aria-label="New name for {spec.name}"
              maxlength="40"
              bind:value={renameText}
              use:focusOnMount
              onkeydown={(e) => e.key === 'Enter' && commitRename()}
              onblur={commitRename}
            />
          {:else}
            <Tip>
              <b class="spell-name">{spec.icon} {spec.name}</b>
              {#snippet tip()}
                <div class="tip-line base">{spec.icon} {spec.name}</div>
                <div class="tip-line sub">{sourceLine(entry)}</div>
                {#each spellCardLines(spec) as line, i (i)}<div class="tip-line">{line}</div>{/each}
                <div class="tip-line sub">
                  {targetLabel(spec)}
                  {#if spec.focusCost}· 🧠 {spec.focusCost.toFixed(2)}{:else}· 💧 {spec.manaCost}{/if}
                  · ⏱️ {(spec.cooldown / 10).toFixed(1)}s
                </div>
                {#if isUtilityWorking(spec)}
                  <div class="tip-line sub">Cast now: {castLock(entry) ?? (entry.utility === null ? 'ready.' : entry.utility)}</div>
                {/if}
              {/snippet}
            </Tip>
            <span class="small dim src">{sourceLine(entry)}</span>
          {/if}
        </div>
        <div class="spell-actions">
          <button
            type="button"
            class="tiny prep-toggle"
            class:selected={entry.prepared}
            aria-pressed={entry.prepared}
            disabled={!atTable}
            title={atTable ? undefined : `Prepared and stood down ${AT_TABLE}`}
            onclick={() => send(setPrepared({ uid: entry.uid, prepared: !entry.prepared }))}
          >
            {entry.prepared ? '⚔️ prepared' : 'prepare'}
          </button>
          <!-- A working that lands on you needs no enemy: cast it between fights for the road and the workbench. -->
          {#if isUtilityWorking(spec)}
            <button
              type="button"
              class="tiny cast"
              disabled={entry.utility !== null || castLock(entry) !== null}
              title={castLock(entry) ?? (entry.utility === null ? `Cast ${spec.name} on yourself` : entry.utility)}
              onclick={() => send(castUtility({ uid: entry.uid }))}
            >
              {entry.utilityWait > 0 ? `⏳ ${(entry.utilityWait / 10).toFixed(0)}s` : '✨ cast'}
            </button>
          {/if}
          <button
            type="button"
            class="tiny"
            disabled={!atTable}
            title={atTable ? 'Rename' : `Renamed ${AT_TABLE}`}
            aria-label="Rename {spec.name}"
            onclick={() => startRename(entry, spec)}>✏️</button
          >
          <button
            type="button"
            class="tiny"
            disabled={!atTable}
            title={atTable ? 'Forget' : `Forgotten ${AT_TABLE}`}
            aria-label="Forget {spec.name}"
            onclick={() => send(forgetSpell({ uid: entry.uid }))}>🗑️</button
          >
        </div>
      </div>
    {:else}
      <div class="small dim">Empty. Spells you craft here, from any school, are added to it.</div>
    {/each}
  </div>
</div>

<style>
  .grimoire {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  .grim-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--space-3);
  }

  h3 {
    margin: 0;
    font-size: var(--text-lg);
  }

  /* The table's line: two lines laid out whether it says anything or not, so arriving at a table moves nothing. */
  .gate {
    height: 2.6em;
    margin: 0;
    overflow: hidden;
    color: var(--color-text-dim);
    line-height: 1.3em;
  }

  /* A fixed height that scrolls inside: a new spell moves nothing below it. */
  .rows {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    height: 16rem;
    overflow-y: auto;
  }

  .spell-row {
    display: flex;
    flex: none;
    align-items: center;
    gap: var(--space-2);
    min-height: 2.6rem;
    padding: var(--space-1) var(--space-2);
    border: var(--border);
    border-radius: var(--radius);
    background: var(--color-surface);
  }

  .spell-row.prep {
    border-left: 3px solid var(--color-accent);
  }

  .school {
    flex: none;
    width: 1.4rem;
    text-align: center;
  }

  .spell-main {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
  }

  .spell-name,
  .src {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .spell-actions {
    display: flex;
    flex: none;
    gap: 4px;
  }

  .tiny {
    min-width: 1.9rem;
    min-height: 1.7rem;
    padding: 0 6px;
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    font-size: var(--text-sm);
    white-space: nowrap;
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

  .tiny.selected {
    border-color: var(--color-accent);
    background: color-mix(in srgb, var(--color-accent) 20%, var(--color-surface-raised));
  }

  /* Fixed widths: the label and the clock change, the buttons do not move. */
  .prep-toggle {
    width: 7rem;
  }

  .cast {
    width: 4.6rem;
    font-variant-numeric: tabular-nums;
  }

  .rename {
    box-sizing: border-box;
    width: 100%;
    min-height: 1.7rem;
    padding: 0 var(--space-2);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
  }

  .small {
    font-size: var(--text-sm);
  }

  .dim {
    color: var(--color-text-dim);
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

  /* The focus ring (the old shared cue; docs/UI.md, U9b). */
  button:focus-visible,
  input:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  /* A box that scrolls is a tab stop when it holds no control (Chromium): its
     focus ring sits inside it (docs/UI.md, U9b). */
  .rows:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-inset);
  }
</style>
