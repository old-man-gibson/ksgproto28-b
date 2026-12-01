<script lang="ts">
  import { tick } from 'svelte';
  import Button from '../../ui/components/Button.svelte';
  import Tip from '../../ui/components/Tip.svelte';
  import { importSaveFile, send, viewOf } from '../../ui/game.svelte';
  import { ticksToTime } from '../../ui/job';
  import { reveal } from '../../ui/reveal';
  import { importLine } from '../../ui/saveFile';
  import ArtIcon from '../../ui/icons/ArtIcon.svelte';
  import { targetNow } from '../../ui/tutorialScreen';
  import { exertionLines } from '../combat/styleText';
  import { describeMod, ITEMS } from '../items';
  import { STYLES } from '../styles';
  import tutorial, { chooseSpell, chooseStance, chooseWeapon, skipTutorial, TUTORIAL_RACK, TUTORIAL_SHIELD } from './index';

  /**
   * The floor 0 card, above every panel while a step shows: the step's
   * number, title and text, and on three steps the choice it hands out. Port
   * of the old `ui/TutorialCard.svelte` (UI port U8).
   *
   * The choices send the tutorial's commands and nothing else; every step's
   * completion is read back from the view, never from a local "clicked"
   * flag, so the card is right about a player who walked ahead.
   *
   * Layout: the shell draws a banner above the panel's box, outside the part
   * that scrolls, so the card stays in view while the panel scrolls (the old
   * card stood above the tab body, which alone scrolled). It has one height
   * for the whole tutorial, so the panel never moves when the step changes. A
   * choice the step points at (`choice`, `systems/tutorial/focus.ts`) has the
   * accent outline and ring.
   *
   * A button keeps its click; its card opens from the ⓘ beside it (the old
   * card opened on hover, `Tip.svelte`).
   *
   * Height: the weapon step is the tallest, the rack on two rows at the
   * widths the log column allows (1,280 to 1,440 px in Iron Threshold, 307 px
   * of content). A theme with larger type scrolls inside the card.
   */
  const view = $derived(viewOf(tutorial));
  const step = $derived(view.step);
  const pointed = $derived(targetNow() === 'choice');

  // The rack: a weapon and, beside a one-handed pick, a shield. The old card's
  // order, the sword first and picked.
  const RACK_ORDER = ['sword', 'spear', 'dagger', 'hammer', 'unarmed'];
  const rack = $derived([...view.rack].sort((a, b) => RACK_ORDER.indexOf(a.id) - RACK_ORDER.indexOf(b.id)));
  let weapon = $state('sword');
  let shield = $state(false);
  const picked = $derived(rack.find((p) => p.id === weapon) ?? rack[0]);
  const oneHanded = $derived(picked?.hands === 'one');

  function rackLabel(pick: { icon: string; name: string } | undefined): string {
    return pick ? `${pick.icon} ${pick.name}` : '';
  }

  /** The old `rackFacts`: how many hands, then each modifier of the item. */
  function rackFacts(id: string): string[] {
    const item = TUTORIAL_RACK[id]?.item;
    const def = item ? ITEMS[item] : undefined;
    if (!def) return ['No weapon. Both hands free; damage is a flat base plus Strength.'];
    const hands = TUTORIAL_RACK[id].hands === 'two' ? 'Two-handed' : 'One-handed';
    return [hands, ...def.mods.map((m) => describeMod(m))];
  }

  const shieldDef = ITEMS[TUTORIAL_SHIELD];
  const shieldMods = shieldDef ? shieldDef.mods.map((m) => describeMod(m)).join(', ') : '';

  /** A stance's modifiers on one line, "no modifiers" for none (the old facts list). */
  function stanceMods(id: string): string {
    const mods = STYLES[id]?.mods ?? [];
    return mods.length ? mods.map((m) => describeMod(m)).join(', ') : 'no modifiers';
  }

  /**
   * The offer to a returning player, on the first step only, so it is seen
   * once, on a new save, and gone with the first pick from the rack. Two
   * presses: the second names what the player gets. Import a save is the
   * Menu's Import (`importSaveFile`, UI port U8b), here because the Menu
   * waits for the end of floor 0; its outcome is the line under the offer.
   */
  let confirmingSkip = $state(false);
  let refused = $state<string | null>(null);
  let fileInput: HTMLInputElement | undefined = $state();
  let fileLine = $state<string | null>(null);
  let fileLineEl: HTMLElement | undefined = $state();

  /**
   * The card's own state (the rack's pick, the skip's question, the lines
   * under the card) belongs to one walk through floor 0. The card is mounted
   * all along (an overlay), where the old App mounted it only while the
   * tutorial ran: when the card goes, its state goes with it, so a new game
   * from the Menu's Reset or an import starts the card afresh (UI port U8b).
   */
  const shown = $derived(view.active && step !== null);
  $effect.pre(() => {
    if (shown) return;
    weapon = 'sword';
    shield = false;
    confirmingSkip = false;
    refused = null;
    fileLine = null;
  });

  function act(result: { ok: boolean; reason?: string }): void {
    refused = result.ok ? null : (result.reason ?? 'refused');
  }

  async function onFile(event: Event & { currentTarget: HTMLInputElement }): Promise<void> {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    // No file: the picker was closed without one, and nothing was asked.
    if (!file) return;
    fileLine = importLine(await importSaveFile(file));
    // The first step fills the card's one height: the line is brought into
    // view inside the card, which scrolls (`reveal` moves no other box).
    await tick();
    if (fileLineEl?.isConnected) reveal(fileLineEl);
  }
</script>

{#if view.active && step}
  <aside class="card" aria-label="Floor 0, step {step.index} of {step.of}" data-testid="tutorial-card">
    <div class="head">
      <span class="count num">{step.index}/{step.of}</span>
      <h3 class="title">{step.title}</h3>
    </div>
    <p class="body">{step.desc}</p>

    {#if step.choice === 'weapon' && rack.length}
      <div class="choice" class:tutorial-target={pointed} class:glow={pointed} data-testid="tutorial-choice">
        <div class="row">
          {#each rack as pick (pick.id)}
            <span class="pick">
              <Button pressed={weapon === pick.id} onclick={() => (weapon = pick.id)}>{rackLabel(pick)}</Button>
              <Tip>
                <span class="mark" aria-label="About {pick.name}">ⓘ</span>
                {#snippet tip()}
                  {#each rackFacts(pick.id) as line, i (i)}<div class="tip-line">{line}</div>{/each}
                {/snippet}
              </Tip>
            </span>
          {/each}
        </div>
        <!-- The picked weapon's facts, as its card has them. -->
        <div class="small dim" data-testid="tutorial-rack-facts">{rackLabel(picked)}: {rackFacts(picked?.id ?? '').join(', ')}</div>
        <div class="row">
          <label class="shield small" class:dim={!oneHanded}>
            <input type="checkbox" bind:checked={shield} disabled={!oneHanded} />
            Take the {shieldDef?.icon} {shieldDef?.name} too ({shieldMods})
            <!-- Laid out for every pick, drawn for a two-handed one: the Take button after it never moves. -->
            <span class="need" class:off={oneHanded}>— needs a free hand</span>
          </label>
          <Button variant="primary" onclick={() => act(send(chooseWeapon({ weapon, shield: shield && oneHanded })))}>
            Take {rackLabel(picked)}{shield && oneHanded ? ' and the shield' : ''}
          </Button>
        </div>
      </div>
    {:else if step.choice === 'stance' && view.stances.length}
      <div class="choice" class:tutorial-target={pointed} class:glow={pointed} data-testid="tutorial-choice">
        <div class="row">
          {#each view.stances as st (st.id)}
            {@const def = STYLES[st.id]}
            <span class="pick">
              <!-- The stance's art when the file is there, its emoji otherwise (the old `Icon of={stance}`). -->
              <Button pressed={st.current} onclick={() => act(send(chooseStance({ style: st.id })))}><ArtIcon of={def ?? st} /> {st.name}</Button>
              <Tip>
                <span class="mark" aria-label="About {st.name}">ⓘ</span>
                {#snippet tip()}
                  <div class="tip-line base">{def?.desc ?? ''}</div>
                  {#each def?.mods ?? [] as mod, i (i)}<div class="tip-line">{describeMod(mod)}</div>{/each}
                  <div class="tip-line sub">Exertion:</div>
                  {#each exertionLines(def?.exertion) as line, i (i)}<div class="tip-line">{line}</div>{/each}
                {/snippet}
              </Tip>
            </span>
          {/each}
        </div>
        <!-- Each stance's modifiers, listed too: a press commits the pick, so its card is not the only place to read them. -->
        <ul class="facts small">
          {#each view.stances as st (st.id)}
            <li><b><ArtIcon of={STYLES[st.id] ?? st} /> {st.name}:</b> {stanceMods(st.id)}</li>
          {/each}
        </ul>
      </div>
    {:else if step.choice === 'spell' && view.spells.length}
      <div class="choice" class:tutorial-target={pointed} class:glow={pointed} data-testid="tutorial-choice">
        <div class="row">
          {#each view.spells as sp (sp.word)}
            <span class="pick">
              <Button onclick={() => act(send(chooseSpell({ word: sp.word })))}>{sp.icon} {sp.name} — {sp.mana} mana</Button>
              <Tip>
                <span class="mark" aria-label="About {sp.name}">ⓘ</span>
                {#snippet tip()}
                  <div class="tip-line base">{sp.desc}</div>
                  <div class="tip-line">Costs {sp.mana} mana, cooldown {ticksToTime(sp.cooldown)}</div>
                  {#if sp.element}<div class="tip-line">Damage type: {sp.element}</div>{/if}
                {/snippet}
              </Tip>
            </span>
          {/each}
        </div>
      </div>
    {/if}

    {#if view.canSkip}
      <div class="offer small" data-testid="tutorial-offer">
        {#if confirmingSkip}
          <span>Skip floor 0: you start at the Foot of the Ascent with a rusty sword in your pack.</span>
          <button type="button" class="tiny danger" onclick={() => act(send(skipTutorial()))}>Skip floor 0</button>
          <button type="button" class="tiny" onclick={() => (confirmingSkip = false)}>Cancel</button>
        {:else}
          <span class="dim">Played before?</span>
          <button type="button" class="tiny" onclick={() => (confirmingSkip = true)}>Skip floor 0</button>
          <button type="button" class="tiny" data-testid="tutorial-import" onclick={() => fileInput?.click()}>Import a save</button>
        {/if}
        <!-- Outside the skip toggle: one input, there when the picker reports the file. -->
        <input type="file" accept="application/json" hidden bind:this={fileInput} onchange={onFile} data-testid="tutorial-file" />
        <!-- The import's outcome, with the offer: a save that lands past the first step takes both away. -->
        {#if fileLine}<p class="file-line dim" role="status" data-testid="tutorial-file-line" bind:this={fileLineEl}>{fileLine}</p>{/if}
      </div>
    {/if}
    {#if refused}<p class="small dim">Not done: {refused}.</p>{/if}
  </aside>
{/if}

<style>
  /* Not a panel: a heavier frame, a tinted ground and the step number in a
     solid badge, so it does not read as one more block of the page (the old
     card). One height for every step; a step that needs more scrolls inside. */
  .card {
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    height: 19.5rem;
    margin-bottom: var(--space-2);
    padding: var(--space-3) var(--space-4);
    overflow-y: auto;
    border: 2px solid var(--color-accent);
    border-radius: var(--radius);
    background: color-mix(in srgb, var(--color-accent) 16%, var(--color-surface));
    box-shadow: var(--shadow);
  }

  .head {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }

  .count {
    flex: none;
    padding: 2px var(--space-2);
    border-radius: 4px;
    background: var(--color-accent);
    color: var(--color-accent-text);
    font-size: 0.8125rem;
    font-weight: 700;
  }

  .num {
    font-variant-numeric: tabular-nums;
  }

  .title {
    margin: 0;
    color: var(--color-accent);
    font-size: var(--text-lg);
  }

  .body {
    margin: 0;
    font-size: var(--text-md);
    line-height: 1.4;
  }

  .choice {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: var(--space-1);
    border-radius: var(--radius);
  }

  /* The step's pointer (old `.tutorial-glow`): a steady accent outline and a
     ring that widens off it, visible in every frame. Neither takes room. */
  .glow {
    outline: 2px solid var(--color-accent);
    outline-offset: 2px;
    animation: glow 1.4s ease-out infinite;
  }

  @keyframes glow {
    0% {
      box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-accent) 70%, transparent);
    }
    100% {
      box-shadow: 0 0 0 12px transparent;
    }
  }

  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }

  .pick {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
  }

  .mark {
    color: var(--color-text-dim);
  }

  .shield {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
  }

  .need.off {
    visibility: hidden;
  }

  .facts {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .offer {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    padding-top: var(--space-2);
    border-top: 1px solid color-mix(in srgb, var(--color-accent) 35%, transparent);
  }

  .file-line {
    flex-basis: 100%;
    margin: 0;
    overflow-wrap: anywhere;
  }

  .tiny {
    box-sizing: border-box;
    min-height: 1.5rem;
    padding: 0 var(--space-2);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    font-family: var(--font-ui);
    cursor: pointer;
  }

  .tiny.danger {
    border-color: var(--color-danger);
  }

  .tiny:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  .small {
    margin: 0;
    font-size: var(--text-sm);
  }

  .dim {
    color: var(--color-text-dim);
  }

  .tip-line {
    margin: 2px 0;
  }

  .tip-line.base {
    font-weight: 600;
  }

  .tip-line.sub {
    margin-top: var(--space-1);
    color: var(--color-text-dim);
  }

  /* The focus ring (the old shared cue; docs/UI.md, U9b). */
  input:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  /* A box that scrolls is a tab stop when it holds no control (Chromium): its
     focus ring sits inside it (docs/UI.md, U9b). */
  .card:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-inset);
  }
</style>
