<script lang="ts">
  import Frame from './components/Frame.svelte';
  import Icon from './components/Icon.svelte';
  import type { NavSection } from './nav';

  interface Props {
    sections: NavSection[];
    /** The id of the open section. */
    active: string | undefined;
    onpick: (groupId: string) => void;
    /**
     * The sections drawn, by group id; null draws every one. A section left
     * out keeps its place, laid out and not drawn, so a section that arrives
     * moves no other tab (floor 0's tutorial, `systems/tutorial/focus.ts`).
     */
    listed?: ReadonlySet<string> | null;
  }

  let { sections, active, onpick, listed = null }: Props = $props();
</script>

<Frame tag="nav" fill="chrome" aria-label="Sections">
  <ul class="tabs">
    {#each sections as section (section.group.id)}
      {@const here = section.group.id === active}
      {@const waits = !!listed && !listed.has(section.group.id)}
      <li class:waits aria-hidden={waits ? 'true' : undefined}>
        <button
          type="button"
          class="tab"
          class:here
          aria-current={here ? 'page' : undefined}
          disabled={waits}
          data-testid="nav-{section.group.id}"
          onclick={() => onpick(section.group.id)}
        >
          <Icon name={section.group.icon} />
          <span class="label">{section.group.label}</span>
        </button>
      </li>
    {/each}
  </ul>
</Frame>

<style>
  /* The tabs share the width equally, so a new section shrinks them and never
     adds a row. */
  .tabs {
    display: flex;
    gap: var(--space-1);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    flex: 1 1 0;
    min-width: 0;
  }

  /* Laid out, not drawn, not in the tab order: floor 0 lists it later. */
  li.waits {
    visibility: hidden;
  }

  .tab {
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    width: 100%;
    min-height: 1.75rem;
    padding: 0 var(--space-1);
    border: 1px solid transparent;
    border-radius: var(--radius);
    background: transparent;
    color: var(--color-text-dim);
    font-family: var(--font-ui);
    font-size: var(--text-sm);
    font-weight: 600;
    letter-spacing: 0.04em;
    white-space: nowrap;
    cursor: pointer;
  }

  .tab:hover {
    color: var(--color-text);
  }

  .tab.here {
    border-color: var(--color-accent);
    background: var(--pressed-fill);
    color: var(--pressed-ink);
    box-shadow: var(--pressed-mark);
  }

  .tab:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  .label {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  /* Phone: a bar at the bottom. The tabs wrap into rows of four, the icon over
     the label, so every section stays on screen at any count. */
  @media (max-width: 640px) {
    .tabs {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(4.5rem, 1fr));
    }

    .tab {
      flex-direction: column;
      gap: 2px;
      min-height: var(--tap);
      padding: var(--space-1) 0;
      font-size: 0.75rem;
      letter-spacing: 0;
    }
  }
</style>
