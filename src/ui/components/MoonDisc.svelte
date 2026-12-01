<script lang="ts">
  /**
   * One moon at a phase, as a flat two-colour disc: the lit part in
   * `--moon-lit`, the dark part in `--moon-dark`, the rim in `--moon-rim` (at
   * 3:1 on the ground, so a new moon reads). Waxing lights the right side,
   * waning the left. A vector shape with hard edges, so it needs no art file.
   */
  interface Props {
    /** 0 to 1 through the cycle: 0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter. */
    phase: number;
    /** Pixels. */
    size?: number;
    label?: string;
  }

  let { phase, size = 16, label }: Props = $props();

  const R = 8;

  // The lit area is the right half of the limb plus the terminator, an
  // ellipse with the same height and a width of R * |cos(2 pi q)|. q counts
  // from the nearest new moon, so a waning phase is the mirror of a waxing one.
  const waning = $derived(phase > 0.5);
  const lit = $derived.by(() => {
    const q = waning ? 1 - phase : phase;
    const k = Math.cos(2 * Math.PI * q);
    const rx = Math.abs(k) * R;
    return `M0 ${-R} A${R} ${R} 0 0 1 0 ${R} A${rx} ${R} 0 0 ${k > 0 ? 0 : 1} 0 ${-R} Z`;
  });
</script>

<svg
  width={size}
  height={size}
  viewBox="-9 -9 18 18"
  shape-rendering="crispEdges"
  role={label ? 'img' : undefined}
  aria-label={label}
  aria-hidden={label ? undefined : true}
>
  <circle r={R} fill="var(--moon-dark)" stroke="var(--moon-rim)" stroke-width="1" />
  <path d={lit} fill="var(--moon-lit)" transform={waning ? 'scale(-1 1)' : undefined} />
</svg>

<style>
  svg {
    display: block;
    flex: none;
  }
</style>
