<script lang="ts">
  import type { DeepReadonly } from '../../kernel';
  import { send } from '../../ui/game.svelte';
  import { travelTo, type WorldView } from '../world';

  /**
   * Floor 1's office directory: the roads between the office rooms, drawn in
   * place of the plan while the character stands in one (the chart leaves
   * those roads out). A room is a button when a visible road from here leads
   * to it and its terms hold. Port of the old `ui/OfficeDirectory.svelte`.
   */
  let { office, busy }: { office: DeepReadonly<NonNullable<WorldView['office']>>; busy: boolean } = $props();

  let refused = $state<string | null>(null);

  function go(id: string) {
    const result = send(travelTo({ to: id }));
    refused = result.ok ? null : (result.reason ?? 'refused');
  }
</script>

<div class="office" data-testid="office-directory">
  <h3>Office section</h3>
  <p class="dim">
    Follow the daybook's sequence of named rooms. You can explore other rooms; only the collector's doorway loops back to reception when
    the sequence is wrong.
  </p>
  <p class="key">{office.key ? '' : '🔒 Explore reception to find the office key and open the doors.'}</p>
  <div class="rooms">
    {#each office.rooms as room (room.id)}
      <button
        type="button"
        class="room"
        class:here={room.here}
        disabled={busy || room.here || !room.open}
        data-testid="office-{room.id}"
        onclick={() => go(room.id)}
      >
        <span>{room.icon} {room.name}</span>
        <small>{room.here ? 'You are here' : ''}</small>
        <small>{room.noRetreat ? '⚔️ No retreat once reached' : ''}</small>
      </button>
    {/each}
  </div>
  <p class="dim">{refused ? `Not done: ${refused}.` : ''}</p>
</div>

<style>
  .office {
    box-sizing: border-box;
    height: 100%;
    padding: var(--space-3);
    overflow-y: auto;
  }

  h3 {
    margin: 0 0 var(--space-2);
    font-size: var(--text-md);
  }

  p {
    margin: 0 0 var(--space-2);
    min-height: 1.25rem;
    font-size: var(--text-sm);
  }

  .dim {
    color: var(--color-text-dim);
  }

  .rooms {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-2);
  }

  /* Each room has three lines of fixed height, filled or not. */
  .room {
    display: grid;
    grid-template-rows: 1.25rem 1rem 1rem;
    align-items: center;
    box-sizing: border-box;
    min-height: 4.25rem;
    padding: var(--space-1) var(--space-2);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    font-size: var(--text-sm);
    text-align: left;
    cursor: pointer;
  }

  /* Every room that cannot be walked to now, the one underfoot too (it reads
     "You are here"), as the old directory drew them. */
  .room:disabled {
    border-style: dashed;
    border-color: var(--text-off);
    background: transparent;
    color: var(--text-off);
    cursor: not-allowed;
    filter: grayscale(1);
    opacity: 1;
  }

  small {
    overflow: hidden;
    color: var(--color-text-dim);
    font-size: 0.6875rem;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* The focus ring (the old shared cue; docs/UI.md, U9b). */
  .room:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  /* A box that scrolls is a tab stop when it holds no control (Chromium): its
     focus ring sits inside it (docs/UI.md, U9b). */
  .office:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-inset);
  }
</style>
