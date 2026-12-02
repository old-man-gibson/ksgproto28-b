<script lang="ts">
  import type { DeepReadonly } from '../../kernel';
  import Button from '../../ui/components/Button.svelte';
  import { SEA_SIDE_LIST, type SeaAction, type SeaView } from './index';

  /**
   * The harbor band's readout (old `SeaPanel.svelte`): the run's side, crates
   * won, at a water the convoy in progress, the battery the next leg fires,
   * and the merchants' port price. Props only, so a test renders it with a
   * view; `SeaPanel.svelte` passes the game's view and `send`.
   *
   * Layout rule: every line is present at a fixed height while the block is
   * shown. A leg ending, a kill or a count changes text, never the height.
   * The harbor's card holds what every harbor place shows: one height at
   * every place for a side (the port price is the merchants' only, at the
   * card's end), changed only by the player's pick of a side. The side's
   * words stand in one cell with every side's and the words for none, laid
   * out and not drawn, so the cell is as tall as the longest and the lines
   * under it stay where they stood when the player picks a side (UI port
   * U9g; the old drew the side's words alone). What comes and goes with the place
   * stands after it, in boxes of its own (UI port U9g): a berth's sign
   * controls in a row, a water's convoy block and sail control in a card.
   * Nothing is drawn after them, so their coming and going moves no box.
   * The old drew all of it in one card, the convoy block above the battery.
   *
   * `away`: the player walks. The old drew the readout only while standing;
   * walking, it keeps its room, laid out, not drawn, inert (UI port U9g).
   */
  interface Props {
    view: DeepReadonly<SeaView>;
    onAction: (action: DeepReadonly<SeaAction>) => void;
    away?: boolean;
  }

  let { view, onAction, away = false }: Props = $props();

  const DEAL_NAMES: Record<string, string> = { duty: 'Duty waived', buyer: 'A broker', price: 'Haggled price' };

  /** The side's words before a side is picked (old `SeaPanel.svelte`). */
  const NO_SIDE = 'Accept a join quest at one of the four berths on floor 11 to pick a side. One side a run: the other berths withdraw their offers.';
  /** Every words the side's cell can show: its height is the longest's. */
  const SIDE_WORDS = [NO_SIDE, ...SEA_SIDE_LIST.map((s) => s.desc)];

  /** A berth's offers to join a side; the water's sail control (only with a convoy) goes in the convoy's card. */
  const signs = $derived(view.actions.filter((a) => a.id === 'sign'));
  const sails = $derived(view.actions.filter((a) => a.id !== 'sign'));

  const time = (s: number) => (s >= 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s} s`);

  const convoyLine = $derived.by(() => {
    const c = view.convoy;
    if (!c) return '';
    return c.leg === null
      ? `Convoy ${c.number}: in port, the next sails in ${time(c.secondsToNext)}.`
      : `Convoy ${c.number}: leg ${c.leg} of ${c.legs}, ends in ${time(c.secondsToNext)}.`;
  });

  const rollLine = $derived.by(() => {
    const c = view.convoy;
    const flow = view.side?.flow;
    const label = flow === 'convoy' ? 'Threat' : flow === 'escort' ? 'Monsters' : flow === 'raid' ? 'Guard' : 'Pirate crew';
    if (!c?.roll) return `${label}: none in port.`;
    const r = c.roll;
    if (flow === 'convoy') return `${label}: ${r.raiders + r.monsters} (raiders ${r.raiders}, monsters ${r.monsters}).`;
    if (flow === 'escort') return `${label}: ${r.monsters}.`;
    if (flow === 'raid') return `${label}: ${r.guard}.`;
    return `${label}: ${r.raiders}.`;
  });

  const cargoLine = $derived.by(() => {
    const c = view.convoy;
    if (!c) return '';
    return view.side?.flow === 'recover'
      ? `Cargo: ${c.carried} crates aboard the pirate ships.`
      : `Cargo: ${c.crates} of 8 crates aboard the convoy.`;
  });
</script>

{#if view.shown}
  <div class="sea" class:away inert={away} data-testid="sea-readout">
    <div class="card" data-testid="sea-harbor">
      <h3>The harbor</h3>
      {#if view.side}
        <p class="line"><strong>Side: {view.side.icon} {view.side.name}</strong></p>
      {:else}
        <p class="line"><strong>Side: none.</strong></p>
      {/if}
      <!-- The side's words, then every words the cell can show, laid out and not drawn: one height for every side. -->
      <div class="descs">
        <p class="desc dim">{view.side ? view.side.desc : NO_SIDE}</p>
        {#each SIDE_WORDS as words, i (i)}
          <p class="desc dim off" aria-hidden="true">{words}</p>
        {/each}
      </div>
      <p class="line">Crates won this run: {view.won.toLocaleString('en-US')}</p>
      <p class="line dim">Crates credited offline: {view.offline.toLocaleString('en-US')}, paid as cargo at 1 in {view.offlineShare}</p>

      <h4>Battery, fired once a leg</h4>
      <p class="line">
        Rating: volleys {view.battery.volleys} x hit {view.battery.hit} + morale {view.battery.morale} = <strong>{view.battery.rating}</strong>
      </p>
      <ul class="hold">
        {#each view.hold as h (h.id)}
          <li><span class="item">{h.icon} {h.name}: {h.held}</span> <span class="dim">({h.note})</span></li>
        {/each}
      </ul>

      {#if view.deal}
        <h4>Port price</h4>
        <p class="line"><strong>{view.deal.price}</strong> gold a crate, Speechcraft {view.deal.level}</p>
        <ul class="hold">
          {#each view.deal.terms as t (t.id)}
            <li class:dim={!t.met}>{DEAL_NAMES[t.id] ?? t.id} at {t.level}: +{t.gold}, {t.met ? 'met' : 'not met'}</li>
          {/each}
        </ul>
      {/if}
    </div>

    {#if signs.length > 0}
      <div class="acts" data-testid="sea-actions">
        {#each signs as a (a.id + a.label)}
          <Button variant="primary" disabled={a.blocked !== null} title={a.blocked ?? a.label} onclick={() => onAction(a)}>
            <span data-action={a.id}>{a.label}</span>
          </Button>
        {/each}
      </div>
    {/if}

    {#if view.convoy}
      <div class="card convoy" data-testid="sea-convoy-card">
        <h4>Convoy</h4>
        <p class="line" data-testid="sea-convoy">{convoyLine}</p>
        <p class="line">{rollLine}</p>
        <p class="line">Kills this leg: {view.convoy.kills}</p>
        <p class="line">{cargoLine}</p>
        <p class="line" class:warn={!view.convoy.present}>
          {view.convoy.present ? 'Sailing: yes.' : 'Sailing: no. Idle or away, a leg passes without you.'}
        </p>
        {#if sails.length > 0}
          <div class="acts" data-testid="sea-actions">
            {#each sails as a (a.id + a.label)}
              <Button variant="primary" disabled={a.blocked !== null} title={a.blocked ?? a.label} onclick={() => onAction(a)}>
                <span data-action={a.id}>{a.label}</span>
              </Button>
            {/each}
          </div>
        {/if}
      </div>
    {/if}
  </div>
{/if}

<style>
  /* The harbor's card, then what comes with the place: a berth's sign row, a water's convoy card. */
  .sea {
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

  /* Walking: kept in its place, laid out, not drawn, inert. */
  .away {
    visibility: hidden;
  }

  h3 {
    margin: 0 0 var(--space-2);
    font-size: var(--text-md);
  }

  h4 {
    margin: var(--space-3) 0 var(--space-1);
    font-size: var(--text-sm);
  }

  .convoy h4 {
    margin-top: 0;
  }

  .dim {
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }

  .desc {
    margin: 0 0 var(--space-2);
  }

  /* One cell for the side's words and every side's: the longest sets its height (UI port U9g). */
  .descs {
    display: grid;
  }

  .descs > .desc {
    grid-area: 1 / 1;
  }

  /* Another side's words: laid out, not drawn. */
  .off {
    visibility: hidden;
  }

  /* One line each, always present while shown: the text changes, the height does not. */
  .line {
    height: 1.5rem;
    margin: 0;
    overflow: hidden;
    line-height: 1.5rem;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .warn {
    color: var(--color-danger);
  }

  .acts {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }

  .convoy .acts {
    margin-top: var(--space-2);
  }

  .hold {
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: var(--text-sm);
  }

  .hold li {
    min-height: 1.5rem;
    line-height: 1.5rem;
  }

  /* A narrow screen: the item and its count, then its note on its own line. A
     count growing a digit then moves nothing. */
  @media (max-width: 640px) {
    .hold li > .dim {
      display: block;
    }
  }
</style>
