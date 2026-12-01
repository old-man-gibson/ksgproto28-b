<script lang="ts">
  import GradeBadge from '../../ui/components/GradeBadge.svelte';
  import { QUALITY_TIERS } from '../materials';
  import { tierColour, type Plate } from './bookView';
  import { ink } from '../../ui/ink';

  /**
   * What came off the bench, under the Cook button when a cook lands: the
   * grade it rolled, how many of the dish the Book now counts and the best
   * grade made, and what this cook changed (a new best, the cook time shown,
   * a Signature dish) with the range it could have rolled. Port of old
   * `ui/lib/PlateCard.svelte` (UI port U7). Everything is in `plate`
   * (`bookView.ts` `plateFor`); this only draws it.
   */
  let { plate }: { plate: Plate } = $props();

  /** "made 26 · best Fine": the Book's count of the dish and the best grade made. */
  const made = $derived(`made ${plate.made}${plate.best ? ` · best ${QUALITY_TIERS[plate.best].name}` : ''}`);
  /** What this cook changed, in the accent colour. */
  const news = $derived(
    [plate.news.newBest && 'new best', plate.news.timeShown && "cook time shown in the Cook's Book", plate.signature && 'Signature dish'].filter(
      (n): n is string => !!n,
    ),
  );
  /** The plain facts, dim. */
  const facts = $derived(
    [plate.range && `could have been ${plate.range}`, plate.cooks > 1 && `${plate.cooks} cooked with this layout`].filter(
      (n): n is string => !!n,
    ),
  );
</script>

<div class="plate-card" style:--tint={ink(tierColour(plate.quality))} role="status">
  <span class="pc-dish" aria-hidden="true">{plate.icon}</span>
  <div class="pc-title">
    <GradeBadge tier={plate.quality} />
    <span class="pc-stamp">{QUALITY_TIERS[plate.quality].name}</span>
    <span class="pc-name">{plate.name}</span>
  </div>
  {#if news.length || facts.length}
    <div class="pc-notes">
      {#each news as note (note)}<span class="pc-news">{note}</span>{/each}
      {#each facts as note (note)}<span>{note}</span>{/each}
    </div>
  {/if}
  <div class="pc-made">{made}</div>
</div>

<style>
  .plate-card {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 12px;
    padding: 4px 10px;
    border: 1px solid var(--tint);
    border-radius: var(--radius);
    background: color-mix(in srgb, var(--tint) 12%, var(--color-surface-raised));
  }

  .pc-dish {
    display: grid;
    flex: none;
    place-items: center;
    width: 32px;
    height: 32px;
    border: 1px solid var(--tint);
    background: var(--color-bg);
    font-size: 17px;
    line-height: 1;
  }

  .pc-title {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 8px;
  }

  .pc-stamp {
    color: var(--tint);
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }

  .pc-name {
    font-weight: 600;
  }

  /* Short notes, each its own run, so a long set wraps between them. */
  .pc-notes {
    display: flex;
    flex: 1 1 0;
    flex-wrap: wrap;
    gap: 0 14px;
    min-width: 0;
    color: var(--color-text-dim);
    font-size: 12.5px;
  }

  .pc-news {
    color: var(--color-accent);
  }

  .pc-made {
    flex: none;
    margin-left: auto;
    font-size: 13px;
    text-align: right;
    white-space: nowrap;
  }
</style>
