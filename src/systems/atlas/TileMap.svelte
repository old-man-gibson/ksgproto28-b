<script lang="ts">
  import { untrack } from 'svelte';
  import { tileSheetUrl } from '../../ui/licensed';
  import { drawTileMap } from './tilemaps/draw';
  import { sheetPath, type TileMapDef } from './tilemaps';

  /**
   * A drawn region's picture, painted on a canvas under the pins. The sheets
   * are licensed art under `src/assets/licensed/tilemaps/`; a checkout
   * without them paints nothing and reports `onfallback`, and the map draws
   * its diagram. Port of the old `ui/lib/tilemaps/TileMap.svelte`.
   */
  let { map, onfallback, onready }: { map: TileMapDef; onfallback?: () => void; onready?: () => void } = $props();

  let canvas = $state<HTMLCanvasElement | null>(null);

  /** One image per sheet key, kept for the page's life. */
  const images = new Map<string, Promise<HTMLImageElement | null>>();

  function sheet(key: string): Promise<HTMLImageElement | null> {
    let image = images.get(key);
    if (!image) {
      const path = sheetPath(key);
      image = (path ? tileSheetUrl(path) : Promise.resolve(null)).then(
        (url) =>
          new Promise<HTMLImageElement | null>((resolve) => {
            if (!url) return resolve(null);
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => resolve(null);
            img.src = url;
          }),
      );
      images.set(key, image);
    }
    return image;
  }

  $effect(() => {
    const el = canvas;
    const def = map;
    if (!el) return;
    let live = true;
    untrack(() => drawTileMap(el, def, { resolve: sheet })).then((ok) => {
      if (!live) return;
      if (ok) {
        onready?.();
      } else {
        el.getContext('2d')?.clearRect(0, 0, el.width, el.height);
        onfallback?.();
      }
    });
    return () => {
      live = false;
    };
  });
</script>

<canvas bind:this={canvas} class="tiles" aria-hidden="true"></canvas>

<style>
  .tiles {
    position: absolute;
    left: 0;
    top: 0;
    width: 100%;
    height: 100%;
    image-rendering: pixelated;
    pointer-events: none;
  }
</style>
