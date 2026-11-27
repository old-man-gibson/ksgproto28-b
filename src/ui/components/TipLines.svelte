<script lang="ts" module>
  /** A card line: `base` (the formula or heading, dim), `line`, `total` (ruled off), `sub` (a section label). */
  export type TipLineKind = 'base' | 'line' | 'total' | 'sub';
  export type TipLine = string | { text: string; kind: TipLineKind };
</script>

<script lang="ts">
  /**
   * The lines of a breakdown card (a stat, an attribute, a pool). Port of the
   * old `.tip-line` classes of `ui/lib/Tip.svelte`. A plain string list reads
   * its first line as the base and its last as the total (`ends`); a line
   * with a kind says its own.
   */
  let { lines, ends = true }: { lines: readonly TipLine[]; ends?: boolean } = $props();

  function kindOf(line: TipLine, i: number): TipLineKind {
    if (typeof line !== 'string') return line.kind;
    if (!ends) return 'line';
    return i === 0 ? 'base' : i === lines.length - 1 ? 'total' : 'line';
  }
</script>

{#each lines as line, i (i)}
  <div class="tip-line {kindOf(line, i)}">{typeof line === 'string' ? line : line.text}</div>
{/each}

<style>
  .tip-line {
    overflow-wrap: anywhere;
  }

  .base {
    margin-bottom: 2px;
    color: var(--color-text-dim);
  }

  .total {
    margin-top: 3px;
    padding-top: 3px;
    border-top: var(--border);
    color: var(--color-accent);
    font-weight: 600;
  }

  .sub {
    margin-top: var(--space-1);
    color: var(--color-text-dim);
  }
</style>
