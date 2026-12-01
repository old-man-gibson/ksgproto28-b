<script lang="ts">
  import Button from '../../ui/components/Button.svelte';
  import { send, viewOf } from '../../ui/game.svelte';
  import GoButton from '../atlas/GoButton.svelte';
  import npcs, { talkTo } from '../npcs';
  import prestige from '../prestige';
  import { inMappedRegion } from '../world';
  import PeopleList from '../npcs/PeopleList.svelte';
  import type { DeepReadonly } from '../../kernel';
  import { TUTORIAL_STEP_LIST } from '../tutorial';
  import quests, { acceptQuest, turnInQuest, type QuestView } from './index';

  // The quests panel: the people here (greeting), the work they offer, the
  // quests in hand with their progress, and what is done. Every list has a
  // fixed height and scrolls inside, so progress never moves the page.
  const people = $derived(viewOf(npcs));
  const book = $derived(viewOf(quests));

  let picked = $state<string | null>(null);

  /**
   * The tutorial's steps, readable again for good (the old Guide: a one-time
   * tutorial does not count as an explanation). Folded by default; the
   * tutorial's last line points here (UI port U8).
   */
  let guideOpen = $state(false);

  /** Go links: town places always (the city has no fog), everywhere else with the Wayfinding boon. */
  const wayfinding = $derived(viewOf(prestige).wayfinding);
  const linked = (spot: string | null | undefined): spot is string => !!spot && (wayfinding || inMappedRegion(spot));
</script>

{#snippet quest(q: DeepReadonly<QuestView>, kind: 'offer' | 'active')}
  <li class="quest" data-testid="quest-{q.id}">
    <div class="row">
      <span class="name">{q.name}</span>
      {#if kind === 'offer'}
        <Button variant="primary" onclick={() => send(acceptQuest({ quest: q.id }))}>Accept</Button>
      {:else}
        <Button variant="primary" disabled={!q.canTurnIn} onclick={() => send(turnInQuest({ quest: q.id }))}>Turn in</Button>
      {/if}
    </div>
    <div class="row dim">
      <span class="name">Giver: {q.giverName}, {q.giverSpotName}</span>
      {#if kind === 'active' && linked(q.giverSpot)}<GoButton spot={q.giverSpot} />{/if}
    </div>
    {#if kind === 'active'}
      {#each q.objectives as o, i (i)}
        <div class="row dim">
          <span class="name">{o.desc}</span>
          {#if o.current < o.target && linked(o.spot)}<GoButton spot={o.spot} />{/if}
          <span class="num">{Math.min(o.current, o.target)} / {o.target}</span>
        </div>
      {/each}
      <div class="dim">
        Status: {q.canTurnIn ? 'complete, giver here' : q.complete ? `complete, return to ${q.giverSpotName}` : 'in progress'}
      </div>
    {/if}
    <Button onclick={() => (picked = picked === q.id ? null : q.id)}>{picked === q.id ? 'Hide details' : 'Details'}</Button>
    {#if picked === q.id}
      <p class="desc">{q.desc}</p>
    {/if}
  </li>
{/snippet}

<section class="panel" aria-label="Quests">
  <h2>People here</h2>
  <PeopleList people={people.here} onTalk={(npc) => send(talkTo({ npc }))} />

  <h2>Offered here</h2>
  <ul class="card list short" aria-label="Offered here">
    {#each book.offered as q (q.id)}
      {@render quest(q, 'offer')}
    {:else}
      <li class="dim">No work offered here.</li>
    {/each}
  </ul>

  <h2>Active <span class="dim num">{book.active.length}</span></h2>
  <ul class="card list" aria-label="Active quests">
    {#each book.active as q (q.id)}
      {@render quest(q, 'active')}
    {:else}
      <li class="dim">No active quest.</li>
    {/each}
  </ul>

  <h2>Done <span class="dim num">{book.done.length}</span></h2>
  <ul class="card list short" aria-label="Done quests">
    {#each book.done as q (q.id)}
      <li class="clip">{q.name}</li>
    {:else}
      <li class="dim">None.</li>
    {/each}
  </ul>

  <!-- Last in the panel: opening it grows the panel at its foot and moves nothing above. -->
  <button type="button" class="guide-toggle" aria-expanded={guideOpen} onclick={() => (guideOpen = !guideOpen)} data-testid="quests-guide">
    {guideOpen ? '▾' : '▸'} 📘 Guide — the floor 0 tutorial, step by step
  </button>
  {#if guideOpen}
    <ol class="card guide" aria-label="Guide">
      {#each TUTORIAL_STEP_LIST as step (step.id)}
        <li>
          <b>{step.title}</b>
          <div class="dim">{step.desc}</div>
        </li>
      {/each}
    </ol>
  {/if}
</section>

<style>
  .panel {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    max-width: 36rem;
  }

  h2 {
    margin: var(--space-2) 0 0;
    font-size: var(--text-lg);
  }

  .card {
    padding: var(--space-3);
    border: var(--border);
    border-radius: var(--radius);
    background: var(--color-surface);
  }

  .list {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    height: 16rem;
    margin: 0;
    overflow-y: auto;
    list-style: none;
  }

  .short {
    height: 9rem;
  }

  .quest {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    align-items: flex-start;
  }

  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    min-width: 0;
    width: 100%;
  }

  .name,
  .clip {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .num {
    flex: none;
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .dim {
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }

  .desc {
    margin: 0;
    font-size: var(--text-sm);
  }

  .guide-toggle {
    align-self: flex-start;
    padding: 0;
    border: none;
    background: none;
    color: var(--color-text);
    font: inherit;
    font-weight: 600;
    text-align: left;
    cursor: pointer;
  }

  .guide-toggle:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  .guide {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    margin: 0;
    padding-left: var(--space-6);
  }

  /* A box that scrolls is a tab stop when it holds no control (Chromium): its
     focus ring sits inside it (docs/UI.md, U9b). */
  .list:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-inset);
  }
</style>
