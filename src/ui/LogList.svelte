<script lang="ts">
  import type { DeepReadonly } from '../kernel';
  import { hiddenLabels, type LogEntry } from '../systems/log';
  import Tip from './components/Tip.svelte';
  import GlyphText from './icons/GlyphText.svelte';
  import { logColor, logGlyph } from './logKinds';

  /**
   * The activity log, newest first: one line per entry, coloured by its
   * kind, with the kind's glyph in a gutter of fixed width so the kind reads
   * without colour and no line shifts. A time-boxed line that folded more
   * labels than it shows lists the rest in a tip ("Also in this line").
   * A loot tally is drawn as text: most materials have no drawing, so art
   * would leave the line half emoji. Port of the old `LogFeed.svelte` list.
   * No line carries a time: the clock is read through Chronosense only.
   */
  let { entries }: { entries: readonly DeepReadonly<LogEntry>[] } = $props();

  // Each line is keyed by what stays the same while it folds and while newer
  // lines push it down, so a tip opened on a line stays on that line. Equal
  // keys (two equal lines on one tick) get a count.
  const lines = $derived.by(() => {
    const seen = new Map<string, number>();
    return [...entries].reverse().map((entry) => {
      const base = `${entry.since ?? entry.t}|${entry.group ?? ''}|${entry.prefix ?? entry.msg}`;
      const n = seen.get(base) ?? 0;
      seen.set(base, n + 1);
      return { key: `${base}#${n}`, entry, rest: hiddenLabels(entry) };
    });
  });
</script>

{#if lines.length === 0}
  <p class="empty">No log entries yet.</p>
{:else}
  <ul class="lines">
    {#each lines as { key, entry, rest } (key)}
      <li class="line" style:color={logColor(entry.kind)} data-kind={entry.kind}>
        <span class="glyph" aria-hidden="true">{logGlyph(entry.kind)}</span>
        <span class="msg">
          {#if rest.length > 0}
            <Tip>
              <GlyphText text={entry.msg} plain={!!entry.tally} whole />
              {#snippet tip()}
                <div class="rest-head">Also in this line:</div>
                {#each rest as label, i (i)}
                  <div><GlyphText text={label} plain /></div>
                {/each}
              {/snippet}
            </Tip>
          {:else}
            <GlyphText text={entry.msg} plain={!!entry.tally} whole />
          {/if}
        </span>
      </li>
    {/each}
  </ul>
{/if}

<style>
  .lines {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .line {
    display: grid;
    grid-template-columns: 1.1em minmax(0, 1fr);
    gap: var(--space-1);
    padding: 2px var(--space-1);
    border-bottom: 1px solid var(--color-surface-raised);
    font-size: var(--text-sm);
    line-height: 1.35;
  }

  .glyph {
    font-family: var(--font-mono);
    text-align: center;
  }

  .msg {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .rest-head {
    color: var(--color-text-dim);
  }

  .empty {
    margin: 0;
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }
</style>
