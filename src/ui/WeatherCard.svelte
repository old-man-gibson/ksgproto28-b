<script lang="ts">
  import type { DeepReadonly } from '../kernel';
  import type { WeatherView } from '../systems/weather';
  import GlyphText from './icons/GlyphText.svelte';

  /**
   * The card of the header's weather chip (`Header.svelte`): the sky over the
   * spot and its feel, from Weathersense 5 the prognosis heading, and one row
   * per forecast row the level opens. The old header chip's tooltip
   * (`App.svelte`), the one place the old desktop showed the forecast. Props
   * only, so a test renders it with a view.
   */
  interface Props {
    chip: NonNullable<DeepReadonly<WeatherView['chip']>>;
    forecast: DeepReadonly<WeatherView['forecast']>;
  }

  let { chip, forecast }: Props = $props();
</script>

<div class="tip-head" data-testid="weather-card"><GlyphText text="{chip.icon} {chip.kind} · feels {chip.band}" /></div>
{#if forecast?.prognosis}
  <div class="tip-sub"><GlyphText text="🌦 Prognosis — {forecast.region}" /></div>
{/if}
{#each forecast?.rows ?? [] as row (row.label)}
  <div class="wx-row" class:rough={row.quality === 'rough'}>
    <span class="wx-when">{row.label}</span>
    <span><GlyphText text="{row.text}{row.quality === 'rough' ? ' (?)' : ''}" /></span>
  </div>
{/each}

<style>
  .tip-head {
    font-weight: 600;
  }

  .tip-sub {
    margin-top: var(--space-1);
    color: var(--color-text-dim);
  }

  .wx-row {
    display: grid;
    grid-template-columns: 6.5em minmax(0, 1fr);
    gap: var(--space-2);
  }

  .wx-when {
    color: var(--color-text-dim);
    white-space: nowrap;
  }

  .wx-row.rough {
    color: var(--color-text-dim);
  }
</style>
