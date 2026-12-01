<script lang="ts">
  import { send, viewOf } from '../../ui/game.svelte';
  import { STYLES } from '../styles';
  import martial, { learnFromTeacher, learnSchool, POSITIONS, type LessonRow } from './index';

  /**
   * The martial panel: the lessons of the teachers who stand at the player's
   * spot. The old build showed them in that person's card on the Location
   * panel ("🥋 Training"); the rebuild lists people elsewhere, so they stand
   * here. Each lesson as the old row: a technique's positions, its
   * description and what holds it; a school's stance.
   *
   * What the old build placed elsewhere is there (UI port U6): the stance
   * and the concealment on the Combat panel's style block, the technique
   * slots, drills, bench switches and the Honed fork in the Skills panel and
   * on the Active Skills cards, the positions on the style block's strip and
   * the position planner, which stands on the Combat panel under the Active
   * Skills list with the loadouts.
   */
  const view = $derived(viewOf(martial));

  const positionLabel = (id: string): string => {
    const p = POSITIONS[id];
    return p ? `${p.icon} ${p.name}` : id;
  };

  /** The lessons by teacher, in the order the view lists them. */
  const byTeacher = $derived.by(() => {
    const out: { npc: string; name: string; lessons: (typeof view.lessons)[number][] }[] = [];
    for (const l of view.lessons) {
      let group = out.find((g) => g.npc === l.npc);
      if (!group) out.push((group = { npc: l.npc, name: l.npcName, lessons: [] }));
      group.lessons.push(l);
    }
    return out;
  });

  const stanceOf = (school: string | null) => (school ? Object.values(STYLES).find((s) => s.skill === school) : undefined);

  function learn(l: Pick<LessonRow, 'npc' | 'technique' | 'school'>): void {
    send(l.technique ? learnFromTeacher({ npc: l.npc, technique: l.technique }) : learnSchool({ npc: l.npc, school: l.school ?? '' }));
  }
</script>

<section class="panel" aria-label="Martial">
  <h2>Teachers here</h2>
  {#each byTeacher as teacher (teacher.npc)}
    <div class="card teacher">
      <div class="teacher-head"><b>{teacher.name}</b> <span class="small">🥋 Training</span></div>
      {#each teacher.lessons as l (l.technique ?? l.school)}
        <div class="lesson">
          <div class="lesson-text">
            {#if l.school}
              {@const stance = stanceOf(l.school)}
              <b>{l.icon} {l.name}</b>
              <span class="dim small">School{stance ? ` · ${stance.name} stance` : ''}</span>
              {#if stance}<div class="dim small">{stance.desc}</div>{/if}
              {#if l.state === 'held' && l.requires}<div class="dim small">Needs {l.requires}</div>{/if}
            {:else}
              <b>{l.icon} {l.name}</b>
              <span class="dim small">
                {l.from === 'any' ? 'Any position' : (l.from ?? []).map(positionLabel).join(' or ')}
                → {l.to ? positionLabel(l.to) : ''}
              </span>
              <div class="dim small">{l.desc}</div>
              {#if l.state === 'held'}
                {#if l.requires && !l.requiresMet}<div class="dim small">Needs {l.requires}</div>{/if}
                {#if l.missing.length}
                  <div class="dim small">Needs a technique that leads into {l.missing.map(positionLabel).join(' or ')} first</div>
                {/if}
              {/if}
            {/if}
          </div>
          {#if l.state === 'taught'}
            <span class="met small">✓ learned</span>
          {:else}
            <button type="button" class="small act" disabled={l.state === 'held'} onclick={() => learn(l)}>
              {l.refine ? 'Refine' : 'Learn'}
            </button>
          {/if}
        </div>
      {/each}
    </div>
  {:else}
    <p class="card dim">No teacher stands here.</p>
  {/each}
</section>

<style>
  .panel {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    max-width: 40rem;
  }

  h2 {
    margin: var(--space-2) 0 0;
    font-size: var(--text-lg);
  }

  .card {
    margin: 0;
    padding: var(--space-3);
    border: var(--border);
    border-radius: var(--radius);
    background: var(--color-surface);
  }

  .teacher {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  .teacher-head {
    display: flex;
    align-items: baseline;
    gap: var(--space-2);
  }

  .lesson {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    padding-top: var(--space-2);
    border-top: var(--border);
  }

  .lesson-text {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  /* The action slot has one width, button or "✓ learned": a lesson taught moves nothing in its row. */
  .act,
  .met {
    flex: none;
    width: 6.5rem;
    text-align: center;
  }

  .act {
    min-height: var(--tap);
    padding: 0 var(--space-4);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    cursor: pointer;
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

  .met {
    color: var(--color-ok);
  }

  .small {
    font-size: var(--text-sm);
  }

  .dim {
    color: var(--color-text-dim);
  }

  /* The focus ring (the old shared cue; docs/UI.md, U9b). */
  button:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }
</style>
