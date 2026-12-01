<script lang="ts">
  import { TPS, type DeepReadonly } from '../../kernel';
  import Button from '../../ui/components/Button.svelte';
  import Tip from '../../ui/components/Tip.svelte';
  import { game, send, stepTicks, stepToLine, togglePause, viewOf } from '../../ui/game.svelte';
  import clock from '../clock';
  import log, { renderLine, type DamageReport } from '../log';
  import FightSummary from './FightSummary.svelte';
  import { alignKeys, damageTipLines, tallied } from './feedText';
  import combat, { dropKeptFight, keepLastFight, type FightLedger } from './index';

  /**
   * The fight feed, newest first, kept between fights. A line that carries a
   * damage number explains it on a click. An affliction run still going is
   * drawn at the top, updating in place; when it ends it settles onto the
   * line that was newest and travels down with it. Port of the old Combat
   * panel's Fight Feed: the stepper, the Last fight button, the notebook and
   * the feed.
   *
   * The stepper reads the fight a line at a time: Pause and Resume, +1, +1s
   * and Next line, the header's controls (docs/KERNEL.md decision 40). The
   * pause is the whole world's, so stepping the fight steps everything else
   * too. While paused it shows the world clock's tick; after a Next line, the
   * game time that line took (the old `lastStep`).
   *
   * Layout: the stepper has a row of its own under the title, its buttons
   * one width whatever they read, and the tick and the time slots laid out
   * while empty. The feed is a box of a fixed height that scrolls inside;
   * the notebook opens on a click.
   */
  const fights = $derived(viewOf(combat));
  const book = $derived(viewOf(log));
  // Read only while paused: the clock view is new on every tick.
  const tick = $derived(game.paused ? viewOf(clock).totalTicks : 0);
  /** Ticks the last Next line of this feed ran, or null before one. */
  let lastStep = $state<number | null>(null);

  function nextLine(): void {
    lastStep = stepToLine().ticks;
  }

  // Each line keeps its key while newer lines push in, so a card opened on
  // a line stays on it (`alignKeys`). Plain variables: the last answer.
  let lastTexts: string[] = [];
  let lastKeys: number[] = [];
  let keySeq = 0;
  const feed = $derived.by(() => {
    const texts = book.combatFeed.map((e) => e.text);
    const keys = alignKeys(lastTexts, lastKeys, texts, () => ++keySeq);
    lastTexts = texts;
    lastKeys = keys;
    return book.combatFeed.map((entry, i) => ({ entry, key: keys[i] })).reverse();
  });

  let notebookOpen = $state(false);
  /** The ledger in the summary window, or null. */
  let shown = $state<DeepReadonly<FightLedger> | null>(null);

  const keptIds = $derived(new Set(fights.notebook.map((e) => e.id)));
  const isKept = (led: DeepReadonly<FightLedger>) => keptIds.has(led.endedAt);

  /** The keep command keeps the last fight: a window over an older fight can only drop it. */
  const keepable = (led: DeepReadonly<FightLedger>) => isKept(led) || fights.lastFight?.endedAt === led.endedAt;

  /** The old keep button: a toggle. A kept fight is dropped, the last fight is kept. */
  function toggleKeep(led: DeepReadonly<FightLedger>): void {
    if (isKept(led)) send(dropKeptFight({ id: led.endedAt }));
    else send(keepLastFight());
  }

  // The notebook closes when its last entry is dropped.
  $effect(() => {
    if (fights.notebook.length === 0) notebookOpen = false;
  });
</script>

{#snippet damageTip(report: DeepReadonly<DamageReport>)}
  {#each damageTipLines(report) as line, i (i)}
    <div class="tip-line {line.kind}">{line.text}</div>
  {/each}
{/snippet}

<section class="card" aria-label="Fight feed">
  <div class="feed-head">
    <h2>Fight Feed</h2>
    <div class="tools">
      {#if fights.lastFight}
        <!-- Every finished fight is tallied, not only the ones that went badly. -->
        <Button onclick={() => (shown = fights.lastFight)} title="How the last fight went: what hit you, and what you stopped">📋 Last fight</Button>
      {/if}
      {#if fights.notebook.length > 0}
        <Button pressed={notebookOpen} onclick={() => (notebookOpen = !notebookOpen)} title="Fights you kept">
          📓 Notebook ({fights.notebook.length})
        </Button>
      {/if}
    </div>
    <div class="stepper" role="group" aria-label="Step the fight" data-testid="feed-stepper">
      <span class="paused" class:shown={game.paused} data-testid="feed-paused">Paused · t{tick}</span>
      <button
        type="button"
        class="pause"
        class:on={game.paused}
        aria-pressed={game.paused}
        data-testid="feed-pause"
        title="Pause the whole world (Space or P)"
        onclick={() => togglePause()}
      >
        {game.paused ? '▶ Resume' : '⏸ Pause'}
      </button>
      <button type="button" data-testid="feed-tick" title="One tick, 100 ms (right arrow)" onclick={() => stepTicks(1)}>+1</button>
      <button type="button" data-testid="feed-second" title="One second (Shift and right arrow)" onclick={() => stepTicks(TPS)}>
        +1s
      </button>
      <button type="button" class="next" data-testid="feed-next" title="Run on until the fight says something new (N)" onclick={nextLine}>
        ⏭ Next line
      </button>
      <span class="took" title="Game time the last Next line covered" data-testid="feed-took">
        {lastStep === null ? '' : `+${(lastStep / TPS).toFixed(1)}s`}
      </span>
    </div>
  </div>

  {#if notebookOpen && fights.notebook.length > 0}
    <!-- What killed you last time, read while you decide what to bring back. -->
    <ul class="notebook" data-testid="feed-notebook-list">
      {#each fights.notebook as entry (entry.id)}
        <li>
          <button type="button" class="open" onclick={() => (shown = entry.ledger)}>
            <span class="mark">{entry.outcome === 'won' ? '⚔️' : '💫'}</span>
            <span class="who">{entry.foes || 'No encounter'}</span>
            <span class="dim">{entry.worst ? `worst: ${entry.worst}` : 'untouched'}</span>
          </button>
          <button type="button" class="drop" title="Forget this fight" aria-label="Forget this fight" onclick={() => send(dropKeptFight({ id: entry.id }))}>✕</button>
        </li>
      {/each}
    </ul>
  {/if}

  <div class="feed" data-testid="fight-feed">
    {#if book.combatFeed.length === 0 && book.floating.length === 0}
      <span class="dim">Nothing yet. The feed fills as you fight.</span>
    {:else}
      {#each book.floating as run (run.group)}
        {@const rows = tallied(run.tally)}
        {#if rows.length}
          {#if run.report}
            <Tip block>
              <div class="affliction running">{renderLine(run.prefix, rows)} <span class="still">still running</span></div>
              {#snippet tip()}{@render damageTip(run.report!)}{/snippet}
            </Tip>
          {:else}
            <div class="affliction running">{renderLine(run.prefix, rows)} <span class="still">still running</span></div>
          {/if}
        {/if}
      {/each}
      {#each feed as { entry, key } (key)}
        {#if entry.damage}
          <Tip block>
            <div class="line">{entry.text}</div>
            {#snippet tip()}{@render damageTip(entry.damage!)}{/snippet}
          </Tip>
        {:else}
          <div class="line">{entry.text}</div>
        {/if}
        {#each entry.afflictions ?? [] as run, j (j)}
          {@const rows = tallied(run.tally)}
          {#if rows.length}
            {#if run.report}
              <Tip block>
                <div class="affliction">{renderLine(run.prefix, rows)}</div>
                {#snippet tip()}{@render damageTip(run.report!)}{/snippet}
              </Tip>
            {:else}
              <div class="affliction">{renderLine(run.prefix, rows)}</div>
            {/if}
          {/if}
        {/each}
      {/each}
    {/if}
  </div>
</section>

{#if shown}
  <FightSummary ledger={shown} kept={isKept(shown)} onkeep={keepable(shown) ? () => toggleKeep(shown!) : undefined} onclose={() => (shown = null)} />
{/if}

<style>
  .card {
    padding: var(--space-3);
    border: var(--border);
    border-radius: var(--radius);
    background: var(--color-surface);
  }

  .feed-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    margin-bottom: var(--space-2);
  }

  h2 {
    margin: 0;
    font-size: var(--text-lg);
  }

  .tools {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
    margin-left: auto;
  }

  /* A row of its own, last in the head, of fixed parts: nothing in it moves. */
  .stepper {
    order: 3;
    flex: 1 0 100%;
    display: flex;
    align-items: center;
    gap: var(--space-1);
    height: 1.75rem;
  }

  .stepper > * {
    flex: none;
  }

  .stepper button {
    box-sizing: border-box;
    height: 1.75rem;
    padding: 0;
    overflow: hidden;
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    font-size: var(--text-sm);
    white-space: nowrap;
    cursor: pointer;
    width: 2.5rem;
  }

  .stepper button:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  .stepper .pause {
    width: 6rem;
  }

  .stepper .pause.on {
    border-color: var(--color-accent);
    background: var(--pressed-fill);
    color: var(--pressed-ink);
    box-shadow: var(--pressed-mark);
  }

  .stepper .next {
    width: 6.5rem;
  }

  /* As wide as "Paused · t" and eight digits, laid out while running. */
  .paused {
    width: 9rem;
    overflow: hidden;
    color: var(--color-accent);
    font-family: var(--font-mono);
    font-size: 0.6875rem;
    white-space: nowrap;
    visibility: hidden;
  }

  .paused.shown {
    visibility: visible;
  }

  /* As wide as "+10.0s", empty before the first Next line. */
  .took {
    width: 3.5rem;
    overflow: hidden;
    color: var(--color-text-dim);
    font-family: var(--font-mono);
    font-size: var(--text-sm);
    white-space: nowrap;
  }

  .notebook {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    margin: 0 0 var(--space-2);
    padding: 0;
    list-style: none;
    font-size: var(--text-sm);
  }

  .notebook li {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .open {
    display: flex;
    flex: 1;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
    padding: var(--space-1) var(--space-2);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .who {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .drop {
    padding: var(--space-1) var(--space-2);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-danger);
    font: inherit;
    cursor: pointer;
  }

  /* A fixed height, scrolling inside: a new line does not move the page. */
  .feed {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
    height: 16rem;
    overflow-y: auto;
    font-size: var(--text-sm);
  }

  .line {
    line-height: 1.35;
  }

  .affliction {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    padding: 0 6px 1px;
    border: 1px solid var(--color-danger);
    border-radius: var(--radius-pill);
    background: color-mix(in srgb, var(--color-danger) 14%, transparent);
    font-size: 0.72rem;
    white-space: nowrap;
  }

  .still {
    color: var(--color-text-dim);
    font-style: italic;
  }

  .dim {
    color: var(--color-text-dim);
  }

  .tip-line {
    font-size: var(--text-sm);
  }

  .tip-line.base {
    font-weight: 600;
  }

  .tip-line.sub {
    margin-top: 2px;
    color: var(--color-text-dim);
  }

  .tip-line.note {
    padding-left: var(--space-2);
    color: var(--color-text-dim);
  }

  .tip-line.total {
    margin-top: 2px;
    font-weight: 600;
  }

  /* The focus ring (the old shared cue; docs/UI.md, U9b). */
  .open:focus-visible,
  .drop:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  /* A box that scrolls is a tab stop when it holds no control (Chromium): its
     focus ring sits inside it (docs/UI.md, U9b). */
  .feed:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-inset);
  }
</style>
