<script lang="ts">
  import { ICONS, type IconName } from '../icons';

  interface Props {
    name: IconName;
    /** Pixels. A whole multiple of 16 keeps the strokes on the pixel grid. */
    size?: number;
  }

  let { name, size = 16 }: Props = $props();
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 16 16"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="square"
  stroke-linejoin="miter"
  shape-rendering="crispEdges"
  aria-hidden="true"
  focusable="false"
>
  <path d={ICONS[name]} />
</svg>

<style>
  svg {
    display: block;
    flex: none;
  }
</style>
