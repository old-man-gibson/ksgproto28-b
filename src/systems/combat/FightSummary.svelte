<script lang="ts">
  import type { DeepReadonly } from '../../kernel';
  import Button from '../../ui/components/Button.svelte';
  import Modal from '../../ui/components/Modal.svelte';
  import ArtIcon from '../../ui/icons/ArtIcon.svelte';
  import { fmt } from '../items/format';
  import { STATUSES } from '../statuses';
  import { fightDuration, HEAL_NAMES, summaryTitle } from './feedText';
  import type { FightLedger } from './types';

  /**
   * One fight's ledger, read whole: what you did, what you turned away, what
   * mended you, what hurt you (worst first, a share bar behind each row),
   * what is still on you, and the play-by-play on request. Port of the old
   * `DefeatModal.svelte`, the one window the old build opened for a
   * knockout, for the Fight Feed's Last fight and for a notebook entry.
   *
   * A fixed size: the window does not grow a row because a second condition
   * happened to be on you; the two columns scroll inside it.
   */
  let {
    ledger,
    onclose,
    onkeep,
    kept = false,
  }: { ledger: DeepReadonly<FightLedger>; onclose: () => void; onkeep?: () => void; kept?: boolean } = $props();

  /** The play-by-play is opt-in: the numbers are the point. */
  let showTranscript = $state(false);

  const took = $derived(ledger.incoming.reduce((sum, s) => sum + s.amount, 0));
  const worst = $derived(ledger.incoming[0]);
  const stopped = $derived(ledger.stopped);
  const prevented = $derived(stopped.absorbed + stopped.parried + stopped.dodged);
  const healed = $derived(Object.values(ledger.healed).reduce((a, b) => a + b, 0));
  const share = (amount: number) => (took > 0 ? (amount / took) * 100 : 0);
  const whole = (n: number) => fmt(Math.round(n));
</script>

<Modal {onclose} wide fill>
  {#snippet title()}{summaryTitle(ledger.outcome)}{/snippet}
  <div class="summary" role="document" aria-label={ledger.outcome === 'won' ? 'Fight summary' : 'Defeat summary'} data-testid="fight-summary">
    <header>
      <p class="dim">
        {#each ledger.foes as f, i (i)}{i > 0 ? ', ' : ''}{f.icon} {f.name}{f.count > 1 ? ` ×${f.count}` : ''} (Lv {f.level}){/each}{#if ledger.foes.length === 0}No encounter: this happened outside a fight.{/if}
        · {fightDuration(ledger.ticks)}
      </p>
      {#if ledger.cause}<p class="cause" data-testid="fight-cause">{ledger.cause}</p>{/if}
    </header>

    <div class="cols">
      <!-- What you did about it. -->
      <section>
        <h3>What you did</h3>
        <ul class="stats">
          <li><span>Damage dealt</span><b>{whole(ledger.outgoing.damage)}</b></li>
          <li><span>Blows landed</span><b>{fmt(ledger.outgoing.hits)}</b></li>
          <li><span>Enemies felled</span><b>{fmt(ledger.outgoing.kills)}</b></li>
        </ul>

        <h4>Damage you turned away: {whole(prevented)}</h4>
        <ul class="stats">
          <li><span>🛡️ Absorbed <em>armour, bracing, resistance</em></span><b>{whole(stopped.absorbed)}</b></li>
          <li><span>🤺 Parried <em>{stopped.parries} blows turned aside</em></span><b>{whole(stopped.parried)}</b></li>
          <li><span>💨 Dodged <em>{stopped.dodges} never arrived</em></span><b>{whole(stopped.dodged)}</b></li>
          {#if stopped.riposted > 0}
            <li><span>↩️ Riposte damage</span><b>{whole(stopped.riposted)}</b></li>
          {/if}
        </ul>

        <h4>Health you got back: {whole(healed)}</h4>
        <ul class="stats">
          {#each Object.entries(ledger.healed) as [kind, amount] (kind)}
            <li><span>{HEAL_NAMES[kind] ?? kind}</span><b>{whole(amount)}</b></li>
          {/each}
          {#if healed === 0}
            <li class="dim"><span>Nothing mended you.</span><b></b></li>
          {/if}
          {#if ledger.healRefused > 0}
            <!-- The reason a salve did nothing is worth as much as the salve. -->
            <li class="bad"><span>🚫 Refused by a condition</span><b>{whole(ledger.healRefused)}</b></li>
          {/if}
        </ul>
      </section>

      <!-- What did it to you, worst first. -->
      <section>
        <h3>Damage taken</h3>
        {#if worst}
          <p class="lead">
            Most of it was <b>{worst.icon} {worst.label}</b>: {whole(worst.amount)} of {whole(took)} ({Math.round(share(worst.amount))}%).
          </p>
        {/if}
        <ul class="sources">
          {#each ledger.incoming as s (s.key)}
            <li>
              <div class="share" style:width="{share(s.amount)}%"></div>
              <span class="who">{s.icon} {s.label}</span>
              <span class="amt">{whole(s.amount)}</span>
              <span class="hits dim">×{fmt(s.hits)}</span>
            </li>
          {/each}
          {#if ledger.incoming.length === 0}
            <li class="dim"><span class="who">No damage taken.</span></li>
          {/if}
        </ul>

        <h4>Still on you</h4>
        <div class="afflictions">
          {#each ledger.afflictions as a (a.id)}
            <span class="pill" title="Intensity {a.intensity.toFixed(2)}"><ArtIcon of={STATUSES[a.id] ?? a} /> {a.name}</span>
          {/each}
          {#if ledger.afflictions.length === 0}
            <span class="dim">Nothing lingering.</span>
          {/if}
        </div>

        {#if ledger.transcript.length > 0}
          <h4>
            <button type="button" class="linky" aria-expanded={showTranscript} onclick={() => (showTranscript = !showTranscript)}>
              {showTranscript ? '▾' : '▸'} How it went: last {ledger.transcript.length} lines
            </button>
          </h4>
          {#if showTranscript}
            <ol class="transcript">
              {#each ledger.transcript as line, i (i)}
                <li>{line.text}</li>
              {/each}
            </ol>
          {/if}
        {/if}
      </section>
    </div>

    <footer>
      {#if onkeep}
        <Button pressed={kept} disabled={kept} onclick={onkeep}>{kept ? '⭐ Kept in the notebook' : '☆ Keep this fight'}</Button>
      {/if}
      <Button variant="primary" onclick={onclose}>Continue</Button>
    </footer>
  </div>
</Modal>

<style>
  .summary {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    height: 100%;
    min-height: 0;
  }

  header p {
    margin: 0;
    font-size: var(--text-sm);
  }

  .cause {
    margin-top: var(--space-1);
    color: var(--color-danger);
  }

  .cols {
    display: grid;
    flex: 1;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-4);
    min-height: 0;
  }

  .cols section {
    min-height: 0;
    padding-right: var(--space-2);
    overflow-y: auto;
  }

  h3 {
    margin: 0 0 var(--space-2);
    color: var(--color-accent);
    font-size: var(--text-md);
  }

  h4 {
    margin: var(--space-4) 0 var(--space-2);
    color: var(--color-text-dim);
    font-size: var(--text-sm);
    font-weight: 600;
  }

  .lead {
    margin: 0 0 var(--space-2);
    font-size: var(--text-sm);
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .stats li {
    display: flex;
    justify-content: space-between;
    gap: var(--space-2);
    padding: 3px 0;
    border-bottom: var(--border);
    font-size: var(--text-sm);
  }

  .stats li em {
    color: var(--color-text-dim);
    font-size: var(--text-sm);
    font-style: normal;
  }

  .stats li.bad b {
    color: var(--color-danger);
  }

  /* The bar sits behind the row, so the numbers stay aligned however lopsided the split. */
  .sources li {
    position: relative;
    isolation: isolate;
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: 5px 8px;
    border-bottom: var(--border);
    font-size: var(--text-sm);
  }

  .share {
    position: absolute;
    inset: 0 auto 0 0;
    z-index: -1;
    border-radius: 3px;
    background: color-mix(in srgb, var(--color-danger) 26%, transparent);
  }

  .who {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .amt {
    font-weight: 600;
  }

  .hits {
    min-width: 38px;
    text-align: right;
  }

  .afflictions {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .pill {
    padding: 2px 9px;
    border: var(--border);
    border-radius: var(--radius-pill);
    font-size: var(--text-sm);
  }

  footer {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-2);
  }

  .linky {
    padding: 0;
    border: none;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }

  .transcript {
    margin: 0;
    padding-left: 22px;
    color: var(--color-text-dim);
    font-size: var(--text-sm);
    line-height: 1.6;
  }

  .dim {
    color: var(--color-text-dim);
  }

  @container fill-body (max-width: 640px) {
    .cols {
      grid-template-columns: 1fr;
    }
  }

  /* The focus ring (the old shared cue; docs/UI.md, U9b). */
  .linky:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  /* A box that scrolls is a tab stop when it holds no control (Chromium): its
     focus ring sits inside it (docs/UI.md, U9b). */
  .cols section:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-inset);
  }
</style>
