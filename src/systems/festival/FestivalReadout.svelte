<script lang="ts">
  import type { Command, DeepReadonly } from '../../kernel';
  import Button from '../../ui/components/Button.svelte';
  import type { FestivalAttemptView, FestivalView } from './index';
  import { royaleMap } from './royaleMap';
  import { enterRoyaleCommand } from './royaleControls';
  import RoyaleFieldReadout from './RoyaleFieldReadout.svelte';
  import RoyaleMinimap from './RoyaleMinimap.svelte';

  /**
   * The festival attempt in progress, on floors 15 and 16 (old
   * `FestivalPanel.svelte`): where the attempt stands, the festival's own
   * clock, the hub's preview of this attempt's field, the royale's field
   * (`RoyaleFieldReadout.svelte`), the gear the door holds, and what leaving
   * costs. Shown only while an attempt holds the player. Props only, so a
   * test renders it with a view; `FestivalPanel.svelte` passes the game's
   * view, the terrain images and `send`.
   *
   * Layout rule: every line is present at a fixed height while its phase is
   * shown. A wave falling or the clock running changes text, never the
   * height. Two boxes (UI port U9g). The attempt's card is one height in
   * every phase: what every phase shows (the gear the door holds, what
   * leaving costs) first, then the phase's lines, every phase's laid out in
   * one cell and only the phase's own drawn, so the cell is as tall as the
   * tallest. A second card comes after it: the preparation's (the enter
   * row, the field's preview) or the royale's field; none in the dark room,
   * on the climb and at the end. Nothing is drawn after it, so its coming
   * and going moves no box. The old drew one card, the door's paragraph
   * last. The enter row is one line: its note is cut at the row's end. Each
   * section of the preview is one line, cut at the list's end.
   */
  interface Props {
    attempt: DeepReadonly<FestivalAttemptView> | null;
    royale?: DeepReadonly<FestivalView['royale']>;
    preview?: DeepReadonly<FestivalView['preview']>;
    plan?: DeepReadonly<FestivalView['plan']>;
    enter?: DeepReadonly<FestivalView['enter']>;
    /** The terrain images of the field and of the preview (`mapImage.ts`); '' draws none. */
    fieldImage?: string;
    previewImage?: string;
    onSend?: (command: Command) => void;
  }

  let { attempt, royale = null, preview = null, plan = null, enter = null, fieldImage = '', previewImage = '', onSend = () => {} }: Props = $props();

  /** Seconds of play as hours and minutes, as the old `msToTime` read a long span. */
  function playTime(seconds: number): string {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h > 0) return `${h} h ${String(m).padStart(2, '0')} min`;
    if (m > 0) return `${m} min ${String(s).padStart(2, '0')} s`;
    return `${s} s`;
  }

  const previewMap = $derived(preview ? royaleMap(preview.seed) : null);
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

  /** What the survey found on a section of the preview. */
  function scoutWords(r: { scouted: boolean; caches: number; dens: number }): string {
    if (!r.scouted) return 'not scouted';
    if (r.caches + r.dens === 0) return 'scouted, nothing on it';
    return `scouted, ${[r.caches ? plural(r.caches, 'cache') : '', r.dens ? plural(r.dens, 'den') : ''].filter(Boolean).join(' and ')}`;
  }
</script>

{#if attempt}
  {@const dark = attempt.phase === 'dark'}
  {@const prep = attempt.phase === 'prep'}
  {@const royal = !dark && !prep}
  {@const onField = royal && !!royale && !!plan}
  <div class="festival" data-testid="festival-readout" data-phase={attempt.phase}>
    <div class="card" data-testid="festival-attempt">
      <h3>🎪 The Vermin Festival</h3>
      <p class="line">Held at the door: {attempt.heldPieces} piece{attempt.heldPieces === 1 ? '' : 's'} of gear</p>
      <p class="desc dim">
        The door holds your gear, flasks and provisions until the attempt ends, won or lost. Leaving by the ladder before the royale ends forfeits it: you
        land outside the tower and floors 15 and 16 shut for three days or until the next prestige. A knockout does the same.
        The festival's clock runs only while the game runs with you on its floors.
      </p>
      <!-- Every phase's lines in one cell, the phase's own drawn: the cell is as tall as the tallest (UI port U9g). -->
      <div class="phases">
        <div class="phase" class:off={!dark} inert={!dark}>
          <p class="desc"><strong>The dark room.</strong> The last one fights alone. The door opens when you are the only one left.</p>
          <p class="line" data-testid={dark ? 'festival-standing' : undefined}>Still standing: {attempt.standing}</p>
          <p class="line">Waves left: {attempt.wavesLeft}</p>
        </div>
        <div class="phase" class:off={!prep} inert={!prep}>
          <p class="line" data-testid={prep ? 'festival-day' : undefined}>
            Festival day: {attempt.day} of {attempt.days}, {String(attempt.hour).padStart(2, '0')}:00
          </p>
          <p class="line">Royale opens in: {playTime(attempt.secondsLeft)} of play</p>
          <p class="line">Preparing until then: the other {attempt.survivors}</p>
          <p class="desc dim">The royale is on floor 16 and opens on its own when day {attempt.days} ends.</p>
        </div>
        <div class="phase" class:off={!royal} inert={!royal}>
          <p class="desc">
            <strong>The royale.</strong> The survivors fight each other and come at you one to three at a time; the last one
            standing is fought alone, and beating it wins the festival.
          </p>
          <p class="line" class:off={onField}>Field: on the way up; {attempt.survivors} survivors wait there.</p>
        </div>
      </div>
    </div>

    {#if prep && (enter || (preview && previewMap))}
      <div class="card" data-testid="festival-prep">
        {#if enter}
          <div class="row">
            <Button variant="primary" disabled={enter.blocked !== null} title={enter.blocked ?? undefined} onclick={() => onSend(enterRoyaleCommand())}>
              <span data-action="enter-royale">🏟️ Enter the royale now</span>
            </Button>
            <span class="dim note">{enter.blocked ?? `Jumps the festival clock to day ${attempt.days}. The survivors finish preparing either way.`}</span>
          </div>
        {/if}
        {#if preview && previewMap}
          <h4>This attempt's field</h4>
          <p class="desc dim">
            The royale opens on this field. A section you scout shows its caches and dens here, and on the royale's map before
            you walk in. Scouted: {preview.scouted} of {preview.sections.length}.
          </p>
          <div class="preview" data-testid="festival-preview">
            <div class="preview-map">
              <RoyaleMinimap
                map={previewMap}
                image={previewImage}
                features={preview.features}
                icons
                labels
                label="This attempt's field, with the caches and dens of scouted sections"
              />
            </div>
            <ul class="sections">
              {#each preview.sections as r (r.id)}
                <li class:dim={!r.scouted}>
                  <span class="cut" title="{r.icon} {r.name}: {scoutWords(r)}">{r.icon} <strong>{r.name}</strong>: {scoutWords(r)}</span>
                </li>
              {/each}
            </ul>
          </div>
        {/if}
      </div>
    {:else if onField && royale && plan}
      <div class="card" data-testid="festival-field">
        <RoyaleFieldReadout field={royale} {plan} image={fieldImage} {onSend} />
      </div>
    {/if}
  </div>
{/if}

<style>
  /* The attempt's card, then the preparation's or the field's card when the phase has one. */
  .festival {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  .card {
    padding: var(--space-3);
    border: var(--border);
    border-radius: var(--radius);
    background: var(--color-surface);
  }

  h3 {
    margin: 0 0 var(--space-2);
    font-size: var(--text-md);
  }

  h4 {
    margin: var(--space-3) 0 var(--space-1);
    font-size: var(--text-md);
  }

  /* One cell for every phase's lines: the tallest phase sets its height. */
  .phases {
    display: grid;
  }

  .phase {
    grid-area: 1 / 1;
  }

  /* Another phase's lines, or the climb's line on the field: laid out, not drawn. */
  .off {
    visibility: hidden;
  }

  .dim {
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }

  .desc {
    margin: var(--space-1) 0 var(--space-2);
  }

  /* One line in every state: the button, then its note cut at the row's end (the blocked reason or the jump's
     words; UI port U9g). A note that wrapped under the button made the row taller. */
  .row {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .note {
    flex: 1 1 0;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* One line each, always present while its phase is shown: the text changes, the height does not. */
  .line {
    height: 1.5rem;
    margin: 0;
    overflow: hidden;
    line-height: 1.5rem;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .preview {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-3);
    align-items: flex-start;
  }

  .preview-map {
    flex: 1 1 20rem;
    max-width: 30rem;
  }

  .sections {
    flex: 1 1 12rem;
    min-width: 0;
    margin: 0;
    padding-left: var(--space-4);
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    font-size: var(--text-sm);
  }

  /* One line a section, cut at the list's end (its title holds it whole): a survey find changes the words, never the
     list's height (UI port U9g). A line that wrapped made the list taller than the map in four themes. */
  .cut {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
