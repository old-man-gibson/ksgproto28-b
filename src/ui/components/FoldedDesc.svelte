<script lang="ts">
  /**
   * The explanation line under a window's title (a bench's description). Port
   * of old `ui/lib/FoldedDesc.svelte`.
   *
   * Wide, it is the whole text, as in the old build. Folded (`fold`), it is
   * one line, cut with an ellipsis, at a fixed height whatever the text, and
   * a click shows the rest; only that click changes the height. The old one
   * folded on the phone layout and read the viewport for it; the caller
   * passes that here, from port U10 on (docs/UI.md D3).
   *
   * It takes a row of its own: put it as the last child of a flex row with
   * `flex-wrap: wrap` (the head row of a window's title).
   */
  interface Props {
    text: string;
    /** Fold the text to one line that a click opens. Default false: the whole text. */
    fold?: boolean;
  }

  let { text, fold = false }: Props = $props();

  let open = $state(false);
  const folds = $derived(fold);
</script>

{#if folds}
  <button type="button" class="fold" class:open aria-expanded={open} onclick={() => (open = !open)}>
    <span class="line">{text}</span>
    <span class="chevron" aria-hidden="true">{open ? '▴' : '▾'}</span>
  </button>
{:else}
  <div class="plain">{text}</div>
{/if}

<style>
  .plain,
  .fold {
    flex: 1 0 100%;
    min-width: 0;
    color: var(--color-text-dim);
    font-family: var(--font-body);
    font-size: var(--text-sm);
    font-weight: 400;
    line-height: 1.4;
  }

  .fold {
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: var(--tap);
    padding: 0;
    border: none;
    border-radius: 0;
    background: none;
    text-align: left;
    cursor: pointer;
  }

  .fold:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  .line {
    flex: 1;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .fold.open .line {
    padding: var(--space-1) 0;
    white-space: normal;
    overflow: visible;
  }

  .chevron {
    flex: 0 0 1rem;
    text-align: center;
  }
</style>
