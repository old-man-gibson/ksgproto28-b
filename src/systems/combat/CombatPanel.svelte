<script lang="ts">
  import Button from '../../ui/components/Button.svelte';
  import { send, viewOf } from '../../ui/game.svelte';
  import log from '../log';
  import { MONSTER_LIST } from '../monsters';
  import BattleStage from './BattleStage.svelte';
  import combat, { hunt, stopHunt, type EncounterSite } from './index';

  // The combat panel. Layout rule: nothing here changes size or position with
  // per-tick or per-fight state. The stage, the status line and the log are
  // reserved at fixed heights whether a fight is open or not.
  const view = $derived(viewOf(combat));
  const feed = $derived(viewOf(log).combatFeed);

  // Dev encounter: a dev build only. The panel builds a site from a monster
  // and a level picked here. A production build has no picker; hunts start
  // from the world's spots.
  const DEV = import.meta.env.DEV;
  let monsterId = $state('forest_rat');
  let level = $state(1);
  let lastReason = $state<string | null>(null);

  const monsters = DEV ? [...MONSTER_LIST].sort((a, b) => a.name.localeCompare(b.name)) : [];

  function start() {
    const def = MONSTER_LIST.find((m) => m.id === monsterId);
    const lv = Math.max(1, Math.floor(level) || 1);
    const site: EncounterSite = {
      id: `dev_${monsterId}`,
      name: `Dev: ${def?.name ?? monsterId}`,
      encounters: [{ monsterId, weight: 1, level: [lv, lv] }],
    };
    const result = send(hunt({ site }));
    lastReason = result.ok ? null : result.reason;
  }

  function stop() {
    const result = send(stopHunt());
    lastReason = result.ok ? null : result.reason;
  }

  const status = $derived(
    lastReason
      ? `Not done: ${lastReason}.`
      : view.inFight
        ? view.forced
          ? 'Forced fight. It cannot be left.'
          : `Fighting at ${view.site?.name ?? 'the site'}.`
        : view.resting
          ? 'Resting before the next fight.'
          : view.hunting
            ? `Hunting at ${view.site?.name ?? 'the site'}. Next fight in ${view.respawnIn.toFixed(1)} s.`
            : 'No hunt is on.',
  );

  // The log scrolls inside its box. It follows the newest line.
  let logBox: HTMLOListElement | undefined = $state();
  $effect(() => {
    void feed.length;
    void feed[feed.length - 1]?.text;
    if (logBox) logBox.scrollTop = logBox.scrollHeight;
  });
</script>

<section class="panel" aria-label="Combat">
  <div class="card controls">
    {#if DEV}
      <label class="field">
        <span class="dim">Monster (dev build)</span>
        <select bind:value={monsterId} data-testid="combat-monster">
          {#each monsters as m (m.id)}
            <option value={m.id}>{m.name} ({m.tier})</option>
          {/each}
        </select>
      </label>
      <label class="field narrow">
        <span class="dim">Level</span>
        <input type="number" min="1" max="99" bind:value={level} data-testid="combat-level" />
      </label>
    {/if}
    <div class="buttons">
      {#if DEV}
        <Button variant="primary" onclick={start}>Start</Button>
      {/if}
      <Button onclick={stop}>Abandon</Button>
    </div>
  </div>

  <p class="status" role="status" data-testid="combat-status">{status}</p>

  <BattleStage />

  <h2>Fight log</h2>
  <ol class="card log" aria-label="Fight log" bind:this={logBox}>
    {#each feed as line, i (i)}
      <li>
        {line.text}
        {#each line.afflictions ?? [] as run, j (j)}
          <span class="dim"> · {run.prefix} {run.tally.map((t) => (t.style === 'amount' ? `${Math.round(t.qty)} ${t.label}` : `${t.label} x${t.qty}`)).join(', ')}</span>
        {/each}
      </li>
    {:else}
      <li class="dim">No fight yet.</li>
    {/each}
  </ol>
</section>

<style>
  .panel {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    max-width: 48rem;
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

  .controls {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: var(--space-3);
  }

  .field {
    display: flex;
    flex: 1 1 12rem;
    flex-direction: column;
    gap: var(--space-1);
    min-width: 0;
  }

  .field.narrow {
    flex: 0 0 5rem;
  }

  select,
  input {
    box-sizing: border-box;
    min-height: var(--tap);
    padding: 0 var(--space-2);
    border: var(--border);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    width: 100%;
  }

  .buttons {
    display: flex;
    gap: var(--space-2);
  }

  /* One line, always present: the text changes, the height does not. */
  .status {
    height: 1.5rem;
    margin: 0;
    overflow: hidden;
    color: var(--color-text-dim);
    font-size: var(--text-sm);
    line-height: 1.5rem;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* Fixed height, scrolling inside: a new line does not move the page. */
  .log {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    height: 16rem;
    margin: 0;
    overflow-y: auto;
    font-size: var(--text-sm);
    list-style: none;
  }

  .dim {
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }

  @media (max-width: 640px) {
    .log {
      height: 12rem;
    }
  }
</style>
