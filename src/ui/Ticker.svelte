<script lang="ts">
  import combat from '../systems/combat';
  import quests from '../systems/quests';
  import resources from '../systems/resources';
  import Frame from './components/Frame.svelte';
  import { poolText } from './format';
  import { viewOf } from './game.svelte';
  import JobStrip from './JobStrip.svelte';
  import RateChip from './RateChip.svelte';
  import { screenNow } from './tutorialScreen';

  // One line of four fixed cells: the job strip (what the character is
  // doing, its bar and the time left), the state of the fight or of the
  // pools, the rate chip, and the next open quest objective. A cell that
  // outgrows its box is cut with an ellipsis; no cell changes size.
  const c = $derived(viewOf(combat));
  const pools = $derived(viewOf(resources).pools);
  const book = $derived(viewOf(quests));

  // Floor 0 (`systems/tutorial/focus.ts`): the pools arrive with the left
  // rail at the first fight (the old sidebar's bars), the rate chip at the
  // end of the tutorial (the old `JobStrip showRate={!screen}`). The cells
  // keep their places while they wait.
  const screen = $derived(screenNow());
  const poolsShown = $derived(!screen || screen.rail);
  const rateShown = $derived(screen === null);

  /** A monster's HP: whole, rounded up, as the Combat panel shows it. */
  const whole = (value: number) => Math.max(0, Math.ceil(value)).toLocaleString('en-US');

  // The player's pools read through `poolText`, as the Vitals box reads them.
  const status = $derived.by(() => {
    const hp = pools.find((p) => p.id === 'hp');
    const stamina = pools.find((p) => p.id === 'stamina');
    const foes = c.enemies.filter((e) => e !== null);
    if (c.inFight && foes.length > 0 && hp) {
      const first = foes[0]!;
      const more = foes.length > 1 ? ` +${foes.length - 1}` : '';
      return `You ${poolText(hp.value, hp.max)} HP · ${first.name} ${whole(first.hp)}/${whole(first.maxHp)}${more}`;
    }
    if (!hp || !stamina) return '';
    return `HP ${poolText(hp.value, hp.max)} · STA ${poolText(stamina.value, stamina.max)}`;
  });

  const next = $derived.by(() => {
    for (const quest of book.active) {
      const open = quest.objectives.find((o) => o.current < o.target);
      if (open) return `Next: ${open.desc}`;
    }
    return '';
  });
</script>

<Frame tag="div" fill="chrome" role="group" aria-label="Now" data-testid="ticker">
  <div class="inner">
    <span class="cell job"><JobStrip /></span>
    <span class="cell num" data-testid="ticker-status">{poolsShown ? status : ''}</span>
    <!-- Mounted and sampling while it waits, as the old strip's meter was: the rate reads floor 0 at the Foot. -->
    <span class="cell rate" class:waits={!rateShown} aria-hidden={rateShown ? undefined : 'true'}><RateChip /></span>
    <span class="cell next">{next}</span>
  </div>
</Frame>

<style>
  .inner {
    display: grid;
    grid-template-columns: minmax(0, 4fr) minmax(0, 3fr) 15.5rem minmax(0, 3fr);
    gap: var(--space-4);
    align-items: center;
    height: 1.25rem;
    padding: 0 var(--space-1);
  }

  /* One height whether a cell has text or not: an empty cell (the pools on floor 0, no open objective) does not
     collapse and grow when its text arrives. */
  .cell {
    height: 1.25rem;
    /* Clipped at the sides for the ellipsis only; the focus ring of what it
       holds paints past the side, and above and below (docs/UI.md, U9b). */
    overflow-x: clip;
    overflow-clip-margin: var(--ring-reach);
    font-size: var(--text-sm);
    line-height: 1.25rem;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .job,
  .rate {
    display: block;
    min-width: 0;
  }

  /* Floor 0: laid out, not drawn, its card closed to a press. */
  .rate.waits {
    visibility: hidden;
  }

  .num {
    font-variant-numeric: tabular-nums;
  }

  .next {
    color: var(--title-ink);
    text-align: right;
  }

  @media (max-width: 640px) {
    .inner {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    }

    .rate,
    .next {
      display: none;
    }
  }
</style>
