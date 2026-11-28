<script lang="ts">
  import { send, viewOf } from '../../ui/game.svelte';
  import martial, { applyLoadout, deleteLoadout, saveLoadout } from './index';

  /**
   * Loadouts: a whole fighting identity under one name (order, bench
   * switches, drills, firing conditions, prepared spells and worn gear).
   * Applying one grants nothing. Port of the old Combat panel's loadouts row,
   * which stood in the Active Skills list under its head (UI port U6). Shown
   * once the martial shutter is open, as the old.
   */
  const mart = $derived(viewOf(martial));

  let loadoutName = $state('');

  function save(): void {
    if (send(saveLoadout({ name: loadoutName })).ok) loadoutName = '';
  }
</script>

{#if mart.unlocked}
  <div class="loadouts small" data-testid="loadouts">
    <span class="dim">Loadouts:</span>
    {#each mart.loadouts as name (name)}
      <span class="loadout-chip">
        <button type="button" class="tiny" title="Apply this plan" onclick={() => send(applyLoadout({ name }))}>{name}</button>
        <button type="button" class="tiny x" aria-label="Delete loadout" onclick={() => send(deleteLoadout({ name }))}>✕</button>
      </span>
    {/each}
    <input
      class="loadout-name"
      placeholder="name…"
      aria-label="Loadout name"
      maxlength="40"
      bind:value={loadoutName}
      onkeydown={(e) => {
        if (e.key === 'Enter') save();
      }}
    />
    <button type="button" class="tiny" disabled={!loadoutName.trim()} onclick={save}>Save current</button>
  </div>
{/if}

<style>
  .loadouts {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 6px;
    margin: 0 0 var(--space-2);
  }

  .loadout-chip {
    display: inline-flex;
    overflow: hidden;
    border: var(--border);
    border-radius: var(--radius);
  }

  .loadout-chip .tiny {
    border: none;
    border-radius: 0;
  }

  .loadout-chip .x {
    border-left: var(--border);
    color: var(--color-text-dim);
  }

  .tiny {
    min-height: 1.6rem;
    padding: 0 8px;
    border: var(--border);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    font-size: var(--text-sm);
    cursor: pointer;
  }

  .tiny:disabled {
    cursor: default;
    opacity: 0.45;
  }

  .loadout-name {
    width: 7.5rem;
    min-height: 1.6rem;
    padding: 0 6px;
    border: var(--border);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    font-size: var(--text-sm);
  }

  .small {
    font-size: var(--text-sm);
  }

  .dim {
    color: var(--color-text-dim);
  }
</style>
