<script lang="ts">
  import cooking, { cancelMeal, dishHeading, dishRows, queuedRow } from '../systems/cooking';
  import meals from '../systems/meals';
  import Tip from './components/Tip.svelte';
  import { send, viewOf } from './game.svelte';

  /**
   * The dishes holding a slot, and the one waiting for the fight to end, in
   * the Vitals box. Port of the old `lib/DishSlots.svelte` as the sidebar drew
   * it. The old block was absent with no dish; here every slot is drawn (an
   * empty one reads "Free") and the queued line is always there, so a dish
   * eaten or run out moves nothing. The Provisions panel has the full list.
   */
  const slots = $derived(viewOf(meals));
  const kitchen = $derived(viewOf(cooking));
  const rows = $derived(dishRows(slots.active));
  const queued = $derived(queuedRow(kitchen.queued, kitchen.recovering, kitchen.fight));
  let refused = $state<string | null>(null);

  function cancel() {
    const result = send(cancelMeal(undefined));
    refused = result.ok ? null : (result.reason ?? 'refused');
  }
</script>

<div class="dishes" data-testid="vitals-dishes">
  <div class="head">
    <span class="dim">{dishHeading(slots.active)}</span>
    <span class="queued clip" class:dim={!queued}>
      {#if queued}{queued.label} {queued.icon} {queued.name}{:else if refused}Not done: {refused}.{/if}
    </span>
    <!-- Laid out with or without a queued dish, so the line keeps its columns. -->
    <button type="button" class="cancel" class:none={!queued} disabled={!queued} onclick={cancel}>Cancel</button>
  </div>
  <ol class="list">
    {#each { length: slots.limit } as _, i (i)}
      {@const r = rows[i]}
      <li class="slot">
        {#if r}
          <Tip block>
            <span class="dish">
              <span class="clip">{r.icon} {r.name}</span>
              <span class="time num">{r.time}</span>
            </span>
            {#snippet tip()}
              <div class="tip-head">{r.icon} {r.name}</div>
              {#each r.conditions as line (line)}
                <div>{line}</div>
              {/each}
              {#if r.replacedFirst}
                <div class="dim">Least time left: the next new dish replaces this one.</div>
              {/if}
            {/snippet}
          </Tip>
        {:else}
          <span class="dim">Free</span>
        {/if}
      </li>
    {/each}
  </ol>
</div>

<style>
  .dishes {
    margin-top: var(--space-1);
    font-size: 0.75rem;
  }

  .head {
    display: grid;
    grid-template-columns: 5.5rem minmax(0, 1fr) auto;
    gap: var(--space-2);
    align-items: center;
    height: 1.375rem;
  }

  .queued {
    text-align: right;
  }

  .cancel {
    height: 1.125rem;
    padding: 0 var(--space-2);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    cursor: pointer;
  }

  .cancel.none {
    visibility: hidden;
  }

  .list {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .slot {
    height: 1.25rem;
    line-height: 1.25rem;
  }

  .dish {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 7ch;
    gap: var(--space-2);
  }

  .time {
    overflow: hidden;
    text-align: right;
    white-space: nowrap;
  }

  .clip {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .num {
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
  }

  .dim {
    color: var(--color-text-dim);
  }

  .tip-head {
    font-weight: 600;
  }

  /* The focus ring (the old shared cue; docs/UI.md, U9b). */
  .cancel:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }
</style>
