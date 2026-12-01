<script lang="ts">
  import FoldedDesc from '../../ui/components/FoldedDesc.svelte';
  import Tip from '../../ui/components/Tip.svelte';
  import { send, viewOf } from '../../ui/game.svelte';
  import ArtIcon from '../../ui/icons/ArtIcon.svelte';
  import { spellCardLines, spellStatBits } from '../../ui/spellLines';
  import { fmt, sumMods } from '../items';
  import { SKILLS } from '../skills';
  import Grimoire from '../spellcraft/Grimoire.svelte';
  import type { SpellSpec } from '../spellcraft';
  import arcane, {
    ARCANE_WORDS,
    checkSentenceFor,
    foldItem,
    inscribe,
    insertItem,
    mergeTarget,
    moveItem,
    peelLayer,
    sentenceKey,
    splitWordId,
    tierFromUses,
    tokenAt,
    tokenLabel,
    WORD_MASTERY,
    WORD_MILESTONE_LEVELS,
    WORD_POWER_PER_LEVEL,
    wordSkillId,
    type ArcaneWordDef,
    type ArcaneWordKind,
  } from './index';

  /**
   * The arcane bench of the Spellcrafting Table, and the grimoire under it.
   * Port of the old Spellcraft panel's Arcane tab (UI port U6): a sentence
   * strip the player builds by dragging word tiles, because word order is the
   * mechanic. A palette word is clicked or dragged in; a tile is dragged to
   * reorder, dropped on its twin to merge (once mastered), clicked to remove,
   * right-clicked to peel a layer. A word's card opens from its mark (the old
   * card opened on hover; a click on the word speaks it).
   *
   * Not here: the finger's pick-and-place path of the strip (the pick bar,
   * End, the arrows): the phone, U10.
   */
  const view = $derived(viewOf(arcane));

  let sentence = $state<string[]>([]);
  const level = $derived(view.level);
  const cap = $derived(view.maxWords);

  /** The deepest tier earned of a word, from the published facts. The old `masteredTier`. */
  const mastered = (id: string): number => tierFromUses(id, view.facts.uses[id] ?? 0);

  /** Legal speech and not already in the book: the old `checkInscription`. */
  const check = $derived.by(() => {
    if (sentence.length === 0) return null;
    const c = checkSentenceFor(view.facts, sentence);
    if (c.ok && view.bookKeys.includes(`arcane:${sentenceKey(sentence)}`)) {
      return { ...c, ok: false, reason: 'Already in your grimoire. Change or add a word to inscribe a new spell' };
    }
    return c;
  });

  /** A sentence the pool cannot pay for inscribes fine and then never casts. */
  const overPool = $derived.by(() => {
    const cost = check?.ok ? (check.spec?.manaCost ?? 0) : 0;
    return cost > view.manaMax ? { cost, pool: view.manaMax } : null;
  });

  const KIND_ORDER: ArcaneWordKind[] = ['noun', 'verb', 'adverb', 'conjunction', 'target'];
  const KIND_LABEL: Record<ArcaneWordKind, string> = {
    noun: 'Nouns — the substance',
    verb: 'Verbs — what it does',
    adverb: 'Adverbs — how it is spoken',
    conjunction: 'Conjunctions — how clauses relate',
    target: 'Targets — where it is sent',
  };

  /** The unlocked lexicon, locked levels included (a word above the Arcana level is a goal), by kind and level. */
  const lexicon = $derived(
    KIND_ORDER.map((kind) => ({
      kind,
      words: view.words
        .filter((w) => w.kind === kind)
        .map((row) => ({ row, def: ARCANE_WORDS[row.id] }))
        .filter((w): w is { row: (typeof view.words)[number]; def: ArcaneWordDef } => !!w.def)
        .sort((a, b) => (a.def.minLevel ?? 0) - (b.def.minLevel ?? 0)),
    })).filter((g) => g.words.length > 0),
  );

  const known = (w: ArcaneWordDef): boolean => (w.minLevel ?? 0) <= level;

  /** How deep a word is worn, in numerals. Tier 1 wears nothing. */
  const TIER_MARK: Record<number, string> = { 2: 'II', 3: 'III' };

  /** What practising a word gives at each of its milestones (all three give the same). */
  function wordGift(wordId: string): string | null {
    const bonus = SKILLS[wordSkillId(wordId)]?.milestones?.[0]?.bonus;
    return bonus?.length ? sumMods(bonus) : null;
  }

  /** "flame ✓ · blaze (7/15)": what folding the word further would take. */
  function masteryLine(w: ArcaneWordDef, deep: number, uses: number): string {
    return (w.stacked ?? []).map((name, i) => `${name} ${deep >= i + 2 ? '✓' : `(${uses}/${WORD_MASTERY[i]})`}`).join(' · ');
  }

  // Drag state: a tile in the sentence (its index) or a palette word (its id). `overIndex` is where it would land.
  let dragIndex = $state<number | null>(null);
  let dragWord = $state<string | null>(null);
  let overIndex = $state<number | null>(null);

  const dragged = (): string | null => (dragIndex !== null ? (sentence[dragIndex] ?? null) : dragWord);
  const mergeAt = (index: number) => mergeTarget(sentence, index, dragged(), dragIndex, mastered);

  function endDrag(): void {
    dragIndex = null;
    dragWord = null;
    overIndex = null;
  }

  function speak(id: string): void {
    if (sentence.length >= cap) return;
    sentence = [...sentence, id];
  }

  function unspeak(index: number): void {
    sentence = sentence.filter((_, i) => i !== index);
  }

  /** Fold the dragged word into the tile at `index`, deepening it. */
  function merge(index: number, into: { id: string; tier: number }): void {
    sentence = foldItem(sentence, index, tokenAt(into.id, into.tier), dragIndex);
    endDrag();
  }

  /** Drop at `index` (`sentence.length` appends): move a tile or place a word. */
  function dropAt(index: number): void {
    if (dragIndex !== null) sentence = moveItem(sentence, dragIndex, index);
    else if (dragWord) sentence = insertItem(sentence, index, dragWord, cap);
    endDrag();
  }

  function doInscribe(): void {
    if (send(inscribe({ words: [...sentence] })).ok) sentence = [];
  }
</script>

{#snippet spellStats(spec: SpellSpec)}
  <div class="stat-row small">
    {#each spellStatBits(spec) as bit, i (i)}<span>{bit}</span>{/each}
  </div>
  {#each spellCardLines(spec) as line, i (i)}
    <div class="small spec-line">{line}</div>
  {/each}
{/snippet}

<section class="panel" aria-label="Arcane">
  <div class="head">
    <h2>🔮 Spellcrafting Table</h2>
    <span class="dim">🪄 Arcane Lv {level}</span>
  </div>
  <FoldedDesc text="One table for every school of magic you have unlocked. Crafted spells are added to your grimoire." />

  {#if view.atTable}
    <div class="small dim">
      A spell is a sentence. Word order matters: <i>fire pierce</i> starts with the noun, <i>pierce fire</i> with the verb — same words,
      different spells. Repeating a word deepens it: <i>fire fire</i> is <i>flame</i>, a third makes <i>blaze</i> — stronger than the sum,
      and costlier still. A numeral on a word tile says how deep you have mastered it. Targets and conjunctions never deepen; a word counts
      at most three times.
    </div>
    <div class="small dim arrange">
      <div>Add: tap a word below to put it last.</div>
      <div>Move: a mouse drags a tile.</div>
      <div>Merge: put a tile onto the same word (a mouse drops it) once your mastery is deep enough.</div>
      <div>Remove: a mouse clicks a tile, or right-clicks a merged one to peel one layer.</div>
    </div>

    <div
      class="strip"
      role="group"
      aria-label="Spell sentence"
      data-testid="sentence"
      ondragover={(e) => {
        e.preventDefault();
        overIndex = sentence.length;
      }}
      ondrop={(e) => {
        e.preventDefault();
        dropAt(overIndex ?? sentence.length);
      }}
    >
      {#each sentence as token, i (i)}
        {@const tok = splitWordId(token)}
        {@const w = ARCANE_WORDS[tok.id]}
        {@const fuses = overIndex === i ? mergeAt(i) : null}
        <button
          type="button"
          class="tile kind-{w?.kind}"
          class:drop-before={overIndex === i && !fuses}
          class:fusing={!!fuses}
          class:dragging={dragIndex === i}
          draggable="true"
          ondragstart={() => (dragIndex = i)}
          ondragend={endDrag}
          ondragover={(e) => {
            e.preventDefault();
            e.stopPropagation();
            overIndex = i;
          }}
          ondrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            // Dropped onto its own twin: deepen instead of reordering.
            const fold = mergeAt(i);
            if (fold) merge(i, fold);
            else dropAt(i);
          }}
          onclick={() => unspeak(i)}
          oncontextmenu={(e) => {
            e.preventDefault();
            sentence = peelLayer(sentence, i);
          }}
          title={tok.tier > 1
            ? 'Right-click or long-press to remove one layer · select to remove the word · drag to reorder'
            : 'Select to remove · drag to reorder, or onto the same word to deepen'}
        >
          {#if w}<ArtIcon of={w} />{/if}
          {tokenLabel(token)}
          {#if tok.tier > 1}<span class="tier-mark">{TIER_MARK[tok.tier]}</span>{/if}
        </button>
      {/each}
      {#if sentence.length === 0}
        <span class="small dim strip-hint">tap a word below to add it</span>
      {/if}
      <span class="cap-note small dim">{sentence.length}/{cap} words</span>
    </div>

    <div class="result" aria-live="polite" data-testid="sentence-result">
      {#if check?.ok && check.spec}
        <div class="preview">
          <b>{check.spec.icon} {check.spec.name}</b>
          {@render spellStats(check.spec)}
        </div>
      {:else if check}
        <div class="small dim">🔒 {check.reason}</div>
      {:else}
        <div class="small dim">No words on the strip yet.</div>
      {/if}
      {#if overPool}
        <div class="small too-wide">
          💧 Costs <b>{fmt(overPool.cost)}</b> mana and your pool holds <b>{fmt(overPool.pool)}</b>. It can be inscribed, but it will not
          cast until Intelligence raises the pool.
        </div>
      {/if}
    </div>

    <div class="bench-actions">
      <button type="button" class="act primary" disabled={!check?.ok} onclick={doInscribe}>🪄 Inscribe</button>
      <button type="button" class="act" onclick={() => (sentence = [])}>Clear</button>
    </div>

    <div class="palette" data-testid="palette">
      {#each lexicon as group (group.kind)}
        <div class="group">
          <div class="small dim group-head">{KIND_LABEL[group.kind]}</div>
          <div class="words">
            {#each group.words as { row, def: w } (w.id)}
              {@const isKnown = known(w)}
              <span class="word">
                <button
                  type="button"
                  class="tile kind-{w.kind}"
                  class:locked={!isKnown}
                  disabled={!isKnown || sentence.length >= cap}
                  draggable={isKnown}
                  ondragstart={() => (dragWord = w.id)}
                  ondragend={endDrag}
                  onclick={() => speak(w.id)}
                  data-testid="word-{w.id}"
                >
                  <ArtIcon of={w} />
                  {isKnown ? w.word : `Lv ${w.minLevel}`}
                  <!-- The numeral is how deep this word is mastered: how far it may be folded. -->
                  {#if isKnown && row.tier > 1}<span class="tier-mark">{TIER_MARK[row.tier]}</span>{/if}
                  <!-- The badge is how well it is practised: how hard it lands. A slot of its own, laid out at 0. -->
                  <span class="word-lv">{isKnown && row.level > 0 ? row.level : ''}</span>
                </button>
                <span class="mark">
                  <Tip>
                    <span aria-label="About {w.word}">ⓘ</span>
                    {#snippet tip()}
                      <div class="tip-line base"><ArtIcon of={w} /> {w.word}</div>
                      <div class="tip-line sub">{w.kind}{w.mana ? ` · ${w.mana} mana` : ''}{!isKnown ? ` · needs Arcana ${w.minLevel}` : ''}</div>
                      {#if w.desc}<div class="tip-line">{w.desc}</div>{/if}
                      {#if isKnown}
                        {@const lv = row.level}
                        {@const next = WORD_MILESTONE_LEVELS.find((m) => m > lv)}
                        {@const gift = wordGift(w.id)}
                        <div class="tip-line sub">Practice {lv} — this word lands {Math.round(lv * WORD_POWER_PER_LEVEL * 100)}% harder</div>
                        {#if gift}
                          <div class="tip-line sub">
                            {next ? `Practice ${next}: ${gift}` : `Fully practised — ${gift} from each of the three milestones`}
                          </div>
                        {/if}
                      {/if}
                      {#if w.stacked && isKnown}
                        {@const deep = row.tier}
                        <div class="tip-line sub">Mastery {TIER_MARK[deep] ?? 'I'} — {masteryLine(w, deep, row.uses)}</div>
                        <div class="tip-line">
                          {deep > 1
                            ? `Drag one onto another in the sentence to merge them into ${w.stacked[0]}.`
                            : `Inscribe with "${w.word}" in ${WORD_MASTERY[0]} different sentences to learn to merge it.`}
                        </div>
                      {/if}
                    {/snippet}
                  </Tip>
                </span>
              </span>
            {/each}
          </div>
        </div>
      {/each}
    </div>
  {:else}
    <p class="note dim">A sentence is inscribed at a Spellcrafting Table: {view.tables.join(', ')}.</p>
  {/if}

  <Grimoire atTable={view.atTable} tables={view.tables} />
</section>

<style>
  /* The word tints are tokens (--kind-*, tokens.css). */
  .panel {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    max-width: 40rem;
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

  .arrange {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  /* The sentence strip: two rows of tiles reserved. */
  .strip {
    display: flex;
    flex-wrap: wrap;
    align-content: flex-start;
    align-items: center;
    gap: 6px;
    min-height: 4.6rem;
    padding: var(--space-2);
    border: 1px dashed var(--color-border);
    border-radius: var(--radius);
    background: var(--color-surface);
  }

  .strip-hint {
    padding: 4px;
  }

  .cap-note {
    margin-left: auto;
    align-self: flex-end;
  }

  .tile {
    --tint: var(--edge);
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 4px 10px;
    border: 1px solid var(--tint);
    border-radius: min(14px, var(--radius-pill));
    background: color-mix(in srgb, var(--tint) 12%, var(--color-surface-raised));
    color: var(--color-text);
    font: inherit;
    white-space: nowrap;
    cursor: grab;
  }

  /* A word not learned yet (it reads Lv N) or one the sentence has no room for. */
  .tile:disabled {
    border-style: dashed;
    border-color: var(--text-off);
    background: transparent;
    color: var(--text-off);
    cursor: not-allowed;
    filter: grayscale(1);
    opacity: 1;
  }

  .tile.dragging {
    opacity: 0.4;
  }

  .tile.drop-before {
    box-shadow: -3px 0 0 0 var(--color-accent);
  }

  /* About to fold into its twin: the tile is outlined rather than making room. */
  .tile.fusing {
    box-shadow: 0 0 0 2px var(--color-accent);
  }

  .kind-noun {
    --tint: var(--kind-noun);
  }

  .kind-verb {
    --tint: var(--kind-verb);
  }

  .kind-adverb {
    --tint: var(--kind-adverb);
  }

  .kind-target {
    --tint: var(--kind-target);
  }

  .kind-conjunction {
    --tint: var(--kind-conjunction);
  }

  .tier-mark {
    margin-left: 1px;
    font-size: 9.5px;
    font-weight: 700;
    letter-spacing: 0.5px;
    opacity: 0.75;
    vertical-align: super;
  }

  /* Practice sits low and quiet, in a slot of two digits whether shown or not. */
  .word-lv {
    display: inline-block;
    min-width: 2ch;
    font-size: 9px;
    font-weight: 700;
    opacity: 0.6;
    vertical-align: sub;
  }

  /* A fixed box that scrolls inside: the preview's lines and the warnings move nothing below. */
  .result {
    height: 9rem;
    overflow-y: auto;
  }

  .preview {
    display: flex;
    flex-direction: column;
    gap: 3px;
    padding: var(--space-2) var(--space-3);
    border: var(--border);
    border-left: 3px solid var(--color-accent);
    border-radius: var(--radius);
  }

  .stat-row {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 12px;
    color: var(--color-text-dim);
  }

  .too-wide {
    margin-top: var(--space-1);
    color: var(--color-warn);
  }

  .bench-actions {
    display: flex;
    gap: var(--space-2);
  }

  .act {
    min-height: var(--tap);
    padding: var(--space-2) var(--space-4);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    cursor: pointer;
  }

  .act.primary {
    border-color: var(--color-accent);
    background: var(--color-accent);
    color: var(--color-accent-text);
  }

  .act:disabled {
    border-style: dashed;
    border-color: var(--text-off);
    background: transparent;
    color: var(--text-off);
    cursor: not-allowed;
    filter: grayscale(1);
    opacity: 1;
  }

  .palette {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    height: 20rem;
    padding: var(--ring-reach);
    overflow-y: auto;
    /* A tile at the box's edge keeps its focus ring (docs/UI.md, U9b). */
    scroll-padding-block: var(--ring-reach);
  }

  .group-head {
    margin-bottom: 4px;
  }

  .words {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .word {
    display: inline-flex;
    align-items: center;
    gap: 2px;
  }

  .mark {
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }

  .note {
    margin: 0;
    padding: var(--space-3);
    border: var(--border);
    border-radius: var(--radius);
    background: var(--color-surface);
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
  button:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  /* A box that scrolls is a tab stop when it holds no control (Chromium): its
     focus ring sits inside it (docs/UI.md, U9b). */
  .result:focus-visible,
  .palette:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-inset);
  }
</style>
