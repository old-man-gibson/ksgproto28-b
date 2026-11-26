<script lang="ts">
  import log from '../systems/log';
  import Box from './components/Box.svelte';
  import { viewOf } from './game.svelte';

  // The newest lines of the activity log, newest first. The box has a fixed
  // size and the lines scroll inside it; no line carries a time, because the
  // clock is read through Chronosense only.
  const SHOWN = 40;
  const lines = $derived(viewOf(log).log.slice(-SHOWN).reverse());
</script>

<Box title="Log" scroll data-testid="log-rail">
  {#if lines.length === 0}
    <p class="empty">No entries yet.</p>
  {:else}
    <ul class="lines">
      {#each lines as line, i (i)}
        <li class="line" class:now={i === 0}>{line.msg}</li>
      {/each}
    </ul>
  {/if}
</Box>

<style>
  .lines {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .line {
    padding: var(--space-1);
    border-bottom: 1px solid var(--color-surface-raised);
    font-size: var(--text-sm);
    line-height: 1.35;
    overflow-wrap: anywhere;
  }

  .now {
    background: var(--color-surface-raised);
  }

  .empty {
    margin: 0;
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }
</style>
