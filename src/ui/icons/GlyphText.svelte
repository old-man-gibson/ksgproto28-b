<script lang="ts">
  import { hasUndrawn, splitGlyphs } from './glyphs';
  import { artUrl } from './iconArt';

  /**
   * A string drawn with pixel art in place of the emoji the glyph table names
   * (`glyphs.ts`): log lines, tip lines, button labels, anything built as
   * text. The other emoji, and every emoji when the art is not on disk, stay
   * text, so a checkout without the files reads as before. `alt` is the
   * emoji. Port of the old `src/ui/lib/icons/GlyphText.svelte`.
   *
   * Each glyph is one fixed box, `size` + 2 px wide and `size` px high,
   * whether it holds the image or the emoji, so a glyph never changes the
   * width or height of its line. The box has negative vertical margins and
   * adds no height to the line. A one-line box that clips its overflow and
   * holds a glyph gives itself 3 px of block padding and takes it back with
   * a negative margin (the old global `.clip-glyph`; each caller now does it
   * in its own style block).
   *
   * `plain` draws the string as text, every emoji included: for a line that
   * lists many kinds of thing (a loot tally) when only some have a drawing.
   * `whole` does the same only when the string holds an emoji with no
   * drawing: a line of drawn emoji only stays art.
   */
  let {
    text,
    size = 16,
    plain = false,
    whole = false,
  }: { text: string; size?: 16 | 32; plain?: boolean; whole?: boolean } = $props();

  const parts = $derived.by(() => {
    if (plain) return [{ text }];
    const split = splitGlyphs(text);
    if (whole && hasUndrawn(split)) return [{ text }];
    return split.map((part) => ('glyph' in part ? { glyph: part.glyph, url: artUrl(part.name) } : part));
  });
</script>

{#each parts as part, i (i)}{#if 'glyph' in part}<span class="glyph" style:--gs="{size}px"
      >{#if part.url}<img src={part.url} alt={part.glyph} width={size} height={size} />{:else}{part.glyph}{/if}</span
    >{:else}{part.text}{/if}{/each}

<style>
  .glyph {
    display: inline-block;
    box-sizing: border-box;
    flex: none;
    width: calc(var(--gs) + 2px);
    height: var(--gs);
    /* A margin box of 8px, centred on the line: the glyph overflows the line
       box instead of stretching it. */
    margin: calc((var(--gs) - 8px) / -2) 0;
    position: relative;
    top: -1px;
    vertical-align: middle;
    text-align: center;
    white-space: nowrap;
    font-size: calc(var(--gs) * 0.8125);
    line-height: var(--gs);
  }

  .glyph img {
    display: block;
    margin: 0 auto;
    width: var(--gs);
    height: var(--gs);
    image-rendering: pixelated;
  }
</style>
