<script lang="ts">
  import combat from '../systems/combat';
  import quests from '../systems/quests';
  import resources from '../systems/resources';
  import world from '../systems/world';
  import Frame from './components/Frame.svelte';
  import { viewOf } from './game.svelte';

  // One line of three fixed cells: what the character is doing, the state of
  // the fight or of the pools, and the next open quest objective. A cell that
  // outgrows its box is cut with an ellipsis; no cell changes size.
  const w = $derived(viewOf(world));
  const c = $derived(viewOf(combat));
  const pools = $derived(viewOf(resources).pools);
  const book = $derived(viewOf(quests));

  const whole = (value: number) => Math.max(0, Math.ceil(value)).toLocaleString('en-US');

  const activity = $derived(
    w.recovering
      ? 'Knocked out. Resting.'
      : w.travel
        ? `Travelling to ${w.travel.endName}`
        : w.inForcedFight
          ? 'Forced fight'
          : c.inFight
            ? `Fighting at ${c.site?.name ?? 'the site'}`
            : c.hunting
              ? `Hunting at ${c.site?.name ?? 'the site'}`
              : w.activity
                ? `Activity: ${w.activity.name}`
                : 'Idle',
  );

  const status = $derived.by(() => {
    const hp = pools.find((p) => p.id === 'hp');
    const stamina = pools.find((p) => p.id === 'stamina');
    const foes = c.enemies.filter((e) => e !== null);
    if (c.inFight && foes.length > 0 && hp) {
      const first = foes[0]!;
      const more = foes.length > 1 ? ` +${foes.length - 1}` : '';
      return `You ${whole(hp.value)}/${whole(hp.max)} HP · ${first.name} ${whole(first.hp)}/${whole(first.maxHp)}${more}`;
    }
    if (!hp || !stamina) return '';
    return `HP ${whole(hp.value)}/${whole(hp.max)} · STA ${whole(stamina.value)}/${whole(stamina.max)}`;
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
    <span class="cell">{activity}</span>
    <span class="cell num">{status}</span>
    <span class="cell next">{next}</span>
  </div>
</Frame>

<style>
  .inner {
    display: grid;
    grid-template-columns: minmax(0, 3fr) minmax(0, 3fr) minmax(0, 4fr);
    gap: var(--space-4);
    align-items: center;
    height: 1.25rem;
    padding: 0 var(--space-1);
  }

  .cell {
    overflow: hidden;
    font-size: var(--text-sm);
    line-height: 1.25rem;
    text-overflow: ellipsis;
    white-space: nowrap;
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

    .next {
      display: none;
    }
  }
</style>
