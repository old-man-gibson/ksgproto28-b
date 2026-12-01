<script lang="ts">
  import FoldedDesc from '../../ui/components/FoldedDesc.svelte';
  import TagPicker from '../../ui/components/TagPicker.svelte';
  import { send, viewOf } from '../../ui/game.svelte';
  import { spellCardLines, spellStatBits } from '../../ui/spellLines';
  import Grimoire from '../spellcraft/Grimoire.svelte';
  import type { SpellSpec } from '../spellcraft';
  import divine, {
    assignFavor,
    DEITY_LIST,
    DEITY_TAG_CATEGORIES,
    DEITY_TAGS,
    deitiesInRelation,
    deityGroups,
    learnMiracle,
    miracleSpec,
    miraclesOf,
    queryDeities,
  } from './index';

  /**
   * The divine bench of the Spellcrafting Table: the shelf of powers. Port of
   * the old Spellcraft panel's Divine tab (UI port U6). Filters, then a
   * pantheon at a time; a god opens in place on a click and pushes the gods
   * after it down the shelf; a second click on its portrait closes it.
   * Miracles are received, and unassigned favour is placed, at a
   * Spellcrafting Table; away from one the shelf reads the same and the
   * Receive and +1 favor buttons say where (a UI gate: the commands do not
   * check the spot, as the old ones did not).
   *
   * Filters fold each axis into a dropdown (`TagPicker.svelte`, the old
   * `TagPicker`, UI port U7); a tag ORs within its axis and ANDs across them.
   */
  const view = $derived(viewOf(divine));

  let openGod = $state<string | null>(null);
  let chosen = $state<string[]>([]);
  let search = $state('');

  const known = $derived(DEITY_LIST.filter((d) => view.known.includes(d.id)));

  /** The axes in the old order, with the old names. */
  const AXIS_NAMES: { id: (typeof DEITY_TAG_CATEGORIES)[number]; name: string }[] = [
    { id: 'scope', name: 'Worship' },
    { id: 'membership', name: 'Pantheon' },
    { id: 'nature', name: 'Nature' },
    { id: 'alignment', name: 'Alignment' },
    { id: 'temperament', name: 'Temperament' },
    { id: 'domain', name: 'Domain' },
  ];

  /** Per axis, the aspects some power carries (any god, known or not, as the old `axisOptions`). */
  const AXES = AXIS_NAMES.map((axis) => {
    const carried = new Set(DEITY_LIST.flatMap((d) => d.tags));
    const tags = Object.values(DEITY_TAGS).filter((t) => t.category === axis.id && carried.has(t.tag));
    return { axis: axis.id, name: axis.name, options: tags.map((t) => ({ id: t.tag, name: t.name, icon: t.icon, desc: t.desc })) };
  }).filter((a) => a.options.length > 0);

  // Unknown gods are absent from the shelf; favour only accrues with known gods.
  const groups = $derived(deityGroups(queryDeities({ search, tags: chosen }, known)));
  const filtering = $derived(chosen.length > 0 || search.trim() !== '');

  /** Swap one axis's picks, leaving the other axes alone (old `setAxisTags`). */
  function setAxisTags(axis: string, next: string[]): void {
    chosen = [...chosen.filter((t) => DEITY_TAGS[t]?.category !== axis), ...next];
  }

  const favorOf = (id: string): number => view.favor[id] ?? 0;
</script>

{#snippet spellStats(spec: SpellSpec)}
  <div class="stat-row small">
    {#each spellStatBits(spec) as bit, i (i)}<span>{bit}</span>{/each}
  </div>
  {#each spellCardLines(spec) as line, i (i)}
    <div class="small spec-line">{line}</div>
  {/each}
{/snippet}

<section class="panel" aria-label="Divine">
  <div class="head">
    <h2>🔮 Spellcrafting Table</h2>
    <span class="dim">🙏 Divine Lv {view.devotion}</span>
  </div>
  <FoldedDesc text="One table for every school of magic you have unlocked. Crafted spells are added to your grimoire." />

  <div class="small dim">
    Miracles cannot be composed. Each is one deity's power, bought with that deity's favor. Deeds done for others earn favor today;
    deity-aligned deeds and altars will earn it later. Miracles of hostile deities cannot be <i>prepared</i> together.
  </div>
  {#if view.floating > 0}
    <div class="small floating">🕯️ Unassigned favor: <b>{view.floating}</b>. Open a god below and press "+1 favor" to place it.</div>
  {/if}
  {#if !view.atTable}
    <p class="note dim">Miracles are received at a Spellcrafting Table: {view.tables.join(', ')}.</p>
  {/if}

  <!-- Filters in the Bestiary's idiom: a tag ORs within its axis and ANDs across them; the search reads names, epithets and character. -->
  <div class="shelf-filters">
    {#each AXES as a (a.axis)}
      <TagPicker label={a.name} options={a.options} multi selected={chosen.filter((t) => DEITY_TAGS[t]?.category === a.axis)} onchange={(next) => setAxisTags(a.axis, next)} />
    {/each}
    <input class="god-search" type="search" placeholder="Search the powers…" aria-label="Search the powers" bind:value={search} />
    <!-- Shown while a filter is on, as the old; its place is kept so nothing moves. -->
    <button type="button" class="tiny" class:hidden={!filtering} onclick={() => ((chosen = []), (search = ''))}>clear</button>
  </div>

  <div class="shelf" data-testid="god-shelf">
    {#each groups as group (group.pantheon?.id ?? 'alone')}
      <div class="pantheon">
        {#if group.pantheon}
          <div class="pantheon-head small">
            <b>{group.pantheon.icon} {group.pantheon.name}</b>
            {#if group.pantheon.desc}<span class="dim">{group.pantheon.desc}</span>{/if}
          </div>
        {:else if groups.length > 1}
          <div class="pantheon-head small"><span class="dim">No pantheon</span></div>
        {/if}

        <div class="god-grid">
          {#each group.deities as deity (deity.id)}
            {#if openGod === deity.id}
              {@const friends = deitiesInRelation(deity.id, 'synergy')}
              {@const foes = deitiesInRelation(deity.id, 'hostile')}
              <div class="god-open">
                <div class="god-open-head">
                  <button type="button" class="god-portrait open" title="Close" aria-label="Close {deity.name}" onclick={() => (openGod = null)}>
                    <span class="god-glyph">{deity.icon}</span>
                  </button>
                  <div class="god-ident">
                    <div class="god-name">
                      <b>{deity.name}</b>
                      <span class="dim epithet">{deity.epithet}</span>
                    </div>
                    <div class="chips">
                      {#each deity.tags as t (t)}
                        <span class="chip">{DEITY_TAGS[t]?.icon ?? ''} {DEITY_TAGS[t]?.name ?? t}</span>
                      {/each}
                    </div>
                    <div class="standing small">
                      <span>🕊️ Favor <b>{favorOf(deity.id)}</b></span>
                      {#if view.floating > 0}
                        <!-- Placed at a Spellcrafting Table only, as the old table's window allowed; away from one it says so. -->
                        <button type="button" class="tiny" disabled={!view.atTable} onclick={() => send(assignFavor({ deity: deity.id }))}>
                          {view.atTable ? '+1 favor (unassigned)' : '🔒 +1 favor at a Spellcrafting Table'}
                        </button>
                      {/if}
                      <span class="dim">·</span>
                      <span>🙏 Devotion <b>Lv {view.devotion}</b></span>
                    </div>
                    <div class="small dim">{deity.desc}</div>
                    {#if friends.length || foes.length}
                      <div class="small relations">
                        {#if friends.length}<span class="rel-good">✨ {friends.map((d) => d.name).join(', ')}</span>{/if}
                        {#if foes.length}<span class="rel-bad">⚡ {foes.map((d) => d.name).join(', ')}</span>{/if}
                      </div>
                    {/if}
                  </div>
                </div>

                <div class="miracles">
                  {#each miraclesOf(deity.id) as miracle (miracle.id)}
                    {@const reason = view.checks[miracle.id]}
                    {@const spec = miracleSpec(miracle.id)}
                    <div class="card" class:owned={reason === 'Already received'}>
                      <div class="card-head">
                        <b>{miracle.icon} {miracle.name}</b>
                        <span class="small dim">{miracle.favorCost} favor{miracle.minLevel ? ` · Devotion ${miracle.minLevel}` : ''}</span>
                      </div>
                      <div class="small dim">{miracle.desc}</div>
                      {#if spec}{@render spellStats(spec)}{/if}
                      {#if reason === 'Already received'}
                        <div class="small owned-note">✅ In your grimoire</div>
                      {:else}
                        <button
                          type="button"
                          class="tiny receive"
                          disabled={reason !== null || !view.atTable}
                          onclick={() => send(learnMiracle({ miracle: miracle.id }))}
                        >
                          {#if reason !== null}🔒 {reason}{:else if !view.atTable}🔒 Received at a Spellcrafting Table{:else}🙏 Receive{/if}
                        </button>
                      {/if}
                    </div>
                  {/each}
                </div>
              </div>
            {:else}
              <button type="button" class="god-tile" onclick={() => (openGod = deity.id)}>
                <span class="god-portrait"><span class="god-glyph">{deity.icon}</span></span>
                <span class="god-label">
                  <b>{deity.name}</b>
                  <span class="dim epithet small">{deity.epithet}</span>
                </span>
                <span class="god-favor small">🕊️ {favorOf(deity.id)}</span>
              </button>
            {/if}
          {/each}
        </div>
      </div>
    {/each}

    {#if groups.length === 0}
      <div class="small dim">No deity matches that search.</div>
    {/if}
  </div>

  <Grimoire atTable={view.atTable} tables={view.tables} />
</section>

<style>
  .panel {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    max-width: 48rem;
  }

  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--space-3);
  }

  h2 {
    margin: var(--space-2) 0 0;
    font-size: var(--text-lg);
  }

  .note {
    margin: 0;
    padding: var(--space-3);
    border: var(--border);
    border-radius: var(--radius);
    background: var(--color-surface);
  }

  .shelf-filters {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }
  .hidden {
    visibility: hidden;
  }






  .god-search {
    flex: 1;
    min-width: 140px;
    padding: 3px 8px;
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    font-size: var(--text-sm);
  }

  .shelf {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }

  .pantheon {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .pantheon-head {
    display: flex;
    align-items: baseline;
    gap: var(--space-2);
  }

  /* An opened god replaces its tile with a panel across every column: the gods after it move down the shelf, nothing else. */
  .god-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
    align-items: start;
    gap: var(--space-2);
  }

  .god-tile {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 8px 6px 6px;
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface);
    color: var(--color-text);
    font: inherit;
    text-align: center;
    cursor: pointer;
  }

  .god-tile:hover {
    border-color: var(--color-accent);
    background: var(--color-surface-raised);
  }

  .god-portrait {
    display: grid;
    place-items: center;
    width: 100%;
    aspect-ratio: 1;
    overflow: hidden;
    border: var(--border);
    border-radius: var(--radius);
    background: var(--color-bg);
  }

  .god-glyph {
    font-size: 34px;
    line-height: 1;
  }

  .god-label {
    display: flex;
    flex-direction: column;
    line-height: 1.25;
  }

  .god-favor {
    color: var(--color-text-dim);
    font-variant-numeric: tabular-nums;
  }

  .god-open {
    display: flex;
    flex-direction: column;
    grid-column: 1 / -1;
    gap: 10px;
    padding: 12px;
    border: 1px solid var(--color-accent);
    border-radius: var(--radius);
    background: var(--color-surface);
  }

  .god-open-head {
    display: flex;
    align-items: flex-start;
    gap: 12px;
  }

  .god-portrait.open {
    flex-shrink: 0;
    width: 132px;
    color: var(--color-text);
    font: inherit;
    border-color: var(--edge);
    cursor: pointer;
  }

  .god-portrait.open:hover {
    border-color: var(--color-accent);
  }

  .god-portrait.open .god-glyph {
    font-size: 56px;
  }

  .god-ident {
    display: flex;
    flex-direction: column;
    gap: 5px;
    min-width: 0;
  }

  .god-name {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--space-2);
  }

  .epithet {
    font-style: italic;
  }

  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }

  .chip {
    padding: 0 var(--space-2);
    border: var(--border);
    border-radius: var(--radius-pill);
    font-size: var(--text-sm);
    line-height: 1.8;
  }

  .standing {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 6px;
  }

  .relations {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-3);
  }

  .rel-good {
    color: var(--color-ok);
  }

  .rel-bad {
    color: var(--color-danger);
  }

  .miracles {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
    gap: var(--space-2);
  }

  .card {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: var(--space-2);
    border: var(--border);
    border-radius: var(--radius);
  }

  .card.owned {
    border-color: var(--pool-xp);
  }

  .card-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-2);
  }

  .stat-row {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 12px;
    color: var(--color-text-dim);
  }

  .owned-note {
    color: var(--color-ok);
  }

  .tiny {
    align-self: flex-start;
    min-height: 1.7rem;
    padding: 0 8px;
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

  .floating {
    margin-top: 2px;
  }

  .small {
    font-size: var(--text-sm);
  }

  .dim {
    color: var(--color-text-dim);
  }

  /* The focus ring (the old shared cue; docs/UI.md, U9b). */
  button:focus-visible,
  input:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }
</style>
