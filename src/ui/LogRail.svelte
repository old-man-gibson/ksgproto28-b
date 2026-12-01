<script lang="ts">
  import log from '../systems/log';
  import Box from './components/Box.svelte';
  import { viewOf } from './game.svelte';
  import LogList from './LogList.svelte';
  import { setLogFolded } from './logPlace.svelte';

  // The log in its column: every kept line, newest first, in a box of fixed
  // size whose lines scroll inside it. Fold puts the log in one row under
  // the open panel (LogTicker.svelte) and gives the column to the panel.
  // Floor 0 keeps the column and no Fold (`fold` false): the old tutorial
  // gave the log column no actions.
  let { fold = true }: { fold?: boolean } = $props();
  const entries = $derived(viewOf(log).log);
</script>

<Box title="Log" scroll data-testid="log-rail">
  {#snippet bar()}
    {#if fold}
      <button type="button" class="action" title="Fold the log into one row under the panel" onclick={() => setLogFolded(true)}>Fold</button>
    {/if}
  {/snippet}
  <LogList {entries} />
</Box>

<style>
  .action {
    height: 1.25rem;
    margin-left: auto;
    padding: 0 var(--space-2);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: transparent;
    color: var(--color-text-dim);
    font-family: var(--font-ui);
    font-size: 0.75rem;
    cursor: pointer;
  }

  .action:hover {
    color: var(--color-text);
  }

  .action:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }
</style>
