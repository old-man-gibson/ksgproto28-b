<script lang="ts">
  import { QUALITY_TIERS, type QualityTier } from '../../systems/materials';
  import { ink } from '../ink';

  /**
   * A grade as a letter on its tier colour (F Refuse to S Divine). Port of old
   * `ui/lib/GradeBadge.svelte` (UI port U7). `corner` pins it to the top-left
   * of a cell. Decoration for the eye: the grade's name is in the text or the
   * label beside it, so the badge is hidden from assistive technology.
   */
  let { tier, corner = false }: { tier: QualityTier; corner?: boolean } = $props();
</script>

<span class="badge" class:corner class:refuse={tier === 'f'} style:--tier={ink(QUALITY_TIERS[tier].color)} aria-hidden="true"
  >{tier.toUpperCase()}</span
>

<style>
  .badge {
    display: inline-block;
    min-width: 12px;
    padding: 0 2px;
    border: 1px solid color-mix(in srgb, var(--tier) 60%, var(--color-bg));
    background: var(--tier);
    color: var(--color-bg);
    font-size: 10px;
    font-weight: 700;
    line-height: 12px;
    text-align: center;
    pointer-events: none;
  }

  /* Refuse's colour is near-black; dark text on it would vanish. */
  .badge.refuse {
    border-color: var(--color-text-dim);
    color: var(--color-text);
  }

  .badge.corner {
    position: absolute;
    top: -1px;
    left: -1px;
    min-width: 11px;
    font-size: 9px;
    line-height: 11px;
  }
</style>
