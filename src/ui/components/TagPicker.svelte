<script lang="ts">
  /**
   * One category's tag filter, folded into a dropdown. Port of old
   * `ui/lib/TagPicker.svelte` (UI port U7). A single-pick category closes on a
   * choice; a multi-pick one stays open so a whole OR-set can be built in one
   * go. "Any" clears the category. The list opens on a click and closes on a
   * second click, Escape, or a press outside it.
   *
   * Options are structural: anything with an id, a name and a glyph (monster
   * tags, deity aspects).
   */
  interface TagOption {
    id: string;
    name: string;
    icon: string;
    desc?: string;
  }

  interface Props {
    label: string;
    options: readonly TagOption[];
    selected: readonly string[];
    multi?: boolean;
    onchange: (next: string[]) => void;
  }

  let { label, options, selected, multi = false, onchange }: Props = $props();

  let open = $state(false);
  let root: HTMLElement | undefined = $state();

  // While open: Escape closes the list (and stops there, so a window around it
  // stays open), and a press outside it closes it.
  $effect(() => {
    if (!open) return;
    const key = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      open = false;
    };
    const away = (event: PointerEvent) => {
      if (root && event.target instanceof Node && !root.contains(event.target)) open = false;
    };
    window.addEventListener('keydown', key, true);
    window.addEventListener('pointerdown', away, true);
    return () => {
      window.removeEventListener('keydown', key, true);
      window.removeEventListener('pointerdown', away, true);
    };
  });

  function choose(id: string): void {
    if (!multi) {
      onchange(selected.includes(id) ? [] : [id]);
      open = false;
      return;
    }
    onchange(selected.includes(id) ? selected.filter((t) => t !== id) : [...selected, id]);
  }

  const chosen = $derived(options.filter((o) => selected.includes(o.id)));
</script>

<div class="picker" bind:this={root}>
  <button type="button" class="trigger" class:active={chosen.length > 0} aria-expanded={open} onclick={() => (open = !open)}>
    <span class="label">{label}</span>
    {#if chosen.length === 0}
      <span class="dim">Any</span>
    {:else if chosen.length <= 3}
      <span class="value">{chosen.map((c) => c.icon).join('')}</span>
      {#if chosen.length === 1}<span class="value">{chosen[0].name}</span>{/if}
    {:else}
      <span class="value">{chosen.length} picked</span>
    {/if}
    <span class="caret dim" aria-hidden="true">▾</span>
  </button>

  {#if open}
    <div class="menu" role="listbox" aria-label={label} aria-multiselectable={multi}>
      <button
        type="button"
        class="opt"
        class:on={selected.length === 0}
        role="option"
        aria-selected={selected.length === 0}
        onclick={() => {
          onchange([]);
          open = false;
        }}
      >
        <span class="tick">{selected.length === 0 ? '●' : ''}</span> Any
      </button>
      {#each options as opt (opt.id)}
        <button
          type="button"
          class="opt"
          class:on={selected.includes(opt.id)}
          role="option"
          aria-selected={selected.includes(opt.id)}
          title={opt.desc ?? ''}
          onclick={() => choose(opt.id)}
        >
          <span class="tick">{selected.includes(opt.id) ? (multi ? '✓' : '●') : ''}</span>
          {opt.icon} {opt.name}
        </button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .picker {
    position: relative;
  }

  .trigger {
    display: flex;
    align-items: center;
    gap: 5px;
    max-width: 100%;
    min-height: var(--tap);
    padding: 0 var(--space-3);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    font-size: var(--text-sm);
    cursor: pointer;
  }

  .trigger.active {
    border-color: var(--color-accent);
  }

  .label {
    color: var(--color-text-dim);
  }

  .value {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .caret {
    font-size: 10px;
  }

  .dim {
    color: var(--color-text-dim);
  }

  .menu {
    position: absolute;
    top: calc(100% + 4px);
    left: 0;
    z-index: 10;
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 160px;
    /* Never taller than the room under the head on a short window. */
    max-height: min(300px, 46vh);
    padding: 4px;
    overflow-y: auto;
    border: var(--border);
    border-radius: var(--radius);
    background: var(--color-surface);
    box-shadow: var(--shadow);
  }

  .opt {
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 2em;
    padding: 3px 6px;
    border: 1px solid transparent;
    border-radius: var(--radius);
    background: transparent;
    color: var(--color-text);
    font: inherit;
    font-size: var(--text-sm);
    text-align: left;
    white-space: nowrap;
    cursor: pointer;
  }

  .opt:hover {
    background: var(--color-surface-raised);
  }

  .opt.on {
    color: var(--color-accent);
  }

  .tick {
    flex-shrink: 0;
    width: 10px;
    font-size: 10px;
  }

  /* The focus ring (the old shared cue; docs/UI.md, U9b). */
  button:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  /* A box that scrolls is a tab stop when it holds no control (Chromium): its
     focus ring sits inside it (docs/UI.md, U9b). */
  .menu:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-inset);
  }
</style>
