<script lang="ts">
  import log from '../systems/log';
  import Frame from './components/Frame.svelte';
  import { viewOf } from './game.svelte';
  import GlyphText from './icons/GlyphText.svelte';
  import { logColor, logGlyph } from './logKinds';
  import { logPlace } from './logPlace.svelte';

  /**
   * The folded log: the newest line on one row, cut with an ellipsis, and the
   * Log button that opens the full log in the drawer (LogDrawer.svelte).
   * Shown under the open panel while the log is folded, and on a window too
   * narrow for the log column. The button carries `data-log-toggle`, so the
   * drawer's click-outside check leaves it to toggle. Port of the old
   * `LogTicker.svelte` (desktop form).
   */
  const entries = $derived(viewOf(log).log);
  const newest = $derived(entries.length > 0 ? entries[entries.length - 1] : null);
  const ink = $derived(newest ? logColor(newest.kind) : 'var(--color-text-dim)');
</script>

<Frame data-testid="log-ticker">
  <div class="row">
    <span class="glyph" aria-hidden="true" style:color={ink}>{newest ? logGlyph(newest.kind) : ''}</span>
    <span class="line" style:color={ink} title={newest?.msg}>
      {#if newest}<GlyphText text={newest.msg} plain={!!newest.tally} whole />{:else}No log entries yet.{/if}
    </span>
    <button
      type="button"
      class="toggle"
      data-log-toggle
      aria-expanded={logPlace.drawer}
      title="Open the full log. Escape, this button or a click outside closes it."
      onclick={() => (logPlace.drawer = !logPlace.drawer)}
    >
      Log
    </button>
  </div>
</Frame>

<style>
  .row {
    display: grid;
    grid-template-columns: 1.1em minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-2);
    height: 1.5rem;
    padding: 0 var(--space-2);
    font-size: var(--text-sm);
  }

  .glyph {
    font-family: var(--font-mono);
    text-align: center;
  }

  /* One line, cut with an ellipsis. The 3px of block padding keep a 16px glyph from being clipped by the line; the margin takes them back. */
  .line {
    min-width: 0;
    overflow: hidden;
    padding-block: 3px;
    margin-block: -3px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .toggle {
    height: 1.25rem;
    padding: 0 var(--space-2);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: transparent;
    color: var(--color-text);
    font-family: var(--font-ui);
    font-size: 0.75rem;
    cursor: pointer;
  }

  .toggle[aria-expanded='true'] {
    border-color: var(--color-accent);
    background: var(--pressed-fill);
    color: var(--pressed-ink);
    box-shadow: var(--pressed-mark);
  }

  .toggle:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }
</style>
