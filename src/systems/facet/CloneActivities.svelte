<script lang="ts">
  import Button from '../../ui/components/Button.svelte';
  import { send, viewOf } from '../../ui/game.svelte';
  import world from '../world';
  import FactLines from './FactLines.svelte';
  import facet, { sendCloneCommand } from './index';

  // Shadow Clone in the Location panel (docs/KERNEL.md decision 29): one
  // "Clone" button per gathering or job activity of the spot, and the clones
  // already working here (old `LocationPanel.svelte`). Shown while the held
  // ability has clones. The status line is one line, always present.
  const clones = $derived(viewOf(facet).clones);
  let refused = $state<string | null>(null);

  /**
   * The old drew the clone buttons and the "Here" line in the standing strip
   * only. Walking, the row keeps its room, laid out, not drawn, inert (UI
   * port U9g), as the Location panel's place sections.
   */
  const away = $derived(!!viewOf(world).travel);

  function sendTo(activity: string) {
    const result = send(sendCloneCommand({ activity }));
    refused = result.ok ? null : (result.reason ?? 'refused');
  }

  const status = $derived.by(() => {
    if (!clones) return '';
    if (refused) return `Not done: ${refused}.`;
    if (clones.blocked) return `Cannot send: ${clones.blocked}.`;
    return clones.atSpot.length ? `Here: ${clones.atSpot.join(', ')}.` : 'Here: none.';
  });
</script>

{#if clones}
  <h2 class:away inert={away}>Shadow clones</h2>
  <div class="card" class:away inert={away} data-testid="clone-activities">
    <!-- One row of buttons at every place (UI port U9g): more scroll inside. -->
    <div class="acts-box" data-testid="clone-activities-box">
      <div class="acts">
        {#each clones.here as a (a.id)}
          <Button disabled={clones.blocked !== null} onclick={() => sendTo(a.id)}>👥 Clone: {a.icon} {a.name}</Button>
        {:else}
          <span class="dim">No job or gathering here.</span>
        {/each}
      </div>
    </div>
    <p class="status dim" role="status">{status}</p>
    <FactLines
      text={[
        `Yield: A clone works the task on its own for ${clones.yieldPct}% of the materials or pay, and ${clones.xpPct}% of the skill XP.`,
        `Count: ${clones.out.length} of ${clones.max} out. With every clone out, the next one replaces the oldest.`,
      ].join('\n')}
    />
  </div>
{/if}

<style>
  h2 {
    margin: var(--space-2) 0 0;
    font-size: var(--text-lg);
  }
  .card {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: var(--space-3);
    border: var(--border);
    border-radius: var(--radius);
    background: var(--color-surface);
  }
  /* A section the old drew only while standing, kept in its place while walking: laid out, not drawn, inert. */
  .away {
    visibility: hidden;
  }
  /* The buttons' box is one button row tall at every place: a place with no job or gathering, one with one, the
     Mountain Base with six (UI port U9g). A button is its padding, one line and its border, and at least --tap
     (Button.svelte), as the Location panel's Activities box. More buttons scroll inside, the scrollbar's gutter
     always kept, so a scrollbar coming narrows nothing. The box reaches past the card's content by a ring's reach
     on every side, with as much padding, so the buttons keep their place and a focus ring is not cut. */
  .acts-box {
    --act-h: max(var(--tap), calc(2 * var(--space-2) + 1.4em + 2px));
    box-sizing: content-box;
    height: var(--act-h);
    margin: calc(-1 * var(--ring-reach));
    padding: var(--ring-reach);
    overflow-y: auto;
    scrollbar-gutter: stable;
    scrollbar-width: thin;
    /* Room for a focused button's ring when it is scrolled into view. */
    scroll-padding-block: var(--ring-reach);
  }
  /* A box that scrolls is a tab stop when it holds no control (Chromium): its
     focus ring sits inside it (docs/UI.md, U9b). */
  .acts-box:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-inset);
  }
  /* The row fills the box: one line of buttons, or the dim line, centred in it. */
  .acts {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    align-items: center;
    min-height: 100%;
  }
  p {
    margin: 0;
  }
  .dim {
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }
  /* One line, always present: the text changes, the height does not. */
  .status {
    height: 1.5rem;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
</style>
