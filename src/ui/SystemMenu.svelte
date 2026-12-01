<script lang="ts">
  import Modal from './components/Modal.svelte';
  import { AUTOSAVE_MS, exportSave, importSaveFile, persists, resetGame, save } from './game.svelte';
  import { MENU_ROWS, MenuState, RESET_ASKED } from './menuState.svelte';
  import { setTheme, theme, THEMES, themeLabel, type ThemeName } from './theme.svelte';

  /**
   * The Menu button and its window: Save, Export, Import, Reset and the theme,
   * one fact line each. Port of the old `ui/SystemMenu.svelte` (UI ports U8b,
   * U9); the presses are `menuState.svelte.ts`. The button sits in the footer,
   * at its right end. The old window also held the keys (the double speed
   * control's card, U4b), the art pack and the phone's step buttons (U10).
   *
   * Floor 0: the old button waited for the end of the tutorial (`{#if
   * !screen}`); the floor 0 card offers Import a save instead. Here the
   * button keeps its place and is not drawn, and a reset or an import that
   * lands on floor 0 closes the window.
   *
   * Layout: each row is a fact line and its button; the button column is one
   * width. The line under the Save row and the status line are laid out
   * whether they say something or not, so a press moves nothing in the
   * window.
   */
  let { waits }: { waits: boolean } = $props();

  const menu = new MenuState({
    save,
    exportFile: exportSave,
    reset: resetGame,
    persists,
    autosaveMs: AUTOSAVE_MS,
    clock: (at: number) => new Date(at).toLocaleTimeString(),
  });

  // Outside the window, as the old one: the browser reports the picked file
  // after the picker closes, and the input must still be there.
  let fileInput: HTMLInputElement | undefined = $state();

  $effect(() => {
    if (waits) menu.close();
  });

  function pickFile(): void {
    menu.pressImport();
    fileInput?.click();
  }

  async function onFile(event: Event & { currentTarget: HTMLInputElement }): Promise<void> {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    // No file: the picker was closed without one, and nothing was asked.
    if (!file) return;
    menu.imported(await importSaveFile(file));
  }
</script>

<button
  type="button"
  class="open"
  class:waits
  aria-hidden={waits ? 'true' : undefined}
  aria-haspopup="dialog"
  title="Save, export, import, reset and theme"
  data-testid="menu-open"
  onclick={() => menu.show()}
>
  Menu
</button>
<input type="file" accept="application/json" hidden bind:this={fileInput} onchange={onFile} data-testid="menu-file" />

{#if menu.open}
  <Modal onclose={() => menu.close()}>
    {#snippet title()}Menu{/snippet}
    <div class="rows" data-testid="menu-window">
      <div class="row">
        <div class="fact">
          <span>{menu.saveRow}</span>
          <span class="after dim" data-testid="menu-saved">{menu.saved ?? ''}</span>
        </div>
        <button type="button" class="act" onclick={() => menu.pressSave()}>Save</button>
      </div>
      <div class="row">
        <span class="fact">{MENU_ROWS.export}</span>
        <button type="button" class="act" onclick={() => menu.pressExport()}>Export</button>
      </div>
      <div class="row">
        <span class="fact">{MENU_ROWS.import}</span>
        <button type="button" class="act" onclick={pickFile}>Import</button>
      </div>
      <div class="row">
        <span class="fact">{MENU_ROWS.reset}</span>
        <button type="button" class="act danger" data-testid="menu-reset" onclick={() => menu.pressReset()}>Reset</button>
      </div>
      <div class="row">
        <span class="fact">{MENU_ROWS.theme}</span>
        <select
          aria-label="Theme"
          data-testid="menu-theme"
          value={theme.current}
          onchange={(event) => setTheme(event.currentTarget.value as ThemeName)}
        >
          {#each THEMES as name (name)}
            <option value={name}>{themeLabel(name)}</option>
          {/each}
        </select>
      </div>
      <div class="status" role="status" data-testid="menu-status">
        {#if menu.armed}
          <span>{RESET_ASKED}</span>
          <button type="button" class="act" data-testid="menu-cancel" onclick={() => menu.cancelReset()}>Cancel</button>
        {:else}
          {menu.line ?? ''}
        {/if}
      </div>
    </div>
  </Modal>
{/if}

<style>
  .open,
  .act {
    box-sizing: border-box;
    min-height: 1.5rem;
    padding: 0 var(--space-2);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    font-family: var(--font-ui);
    cursor: pointer;
  }

  .open:focus-visible,
  .act:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  /* Floor 0: laid out, not drawn, not in the tab order. */
  .open.waits {
    visibility: hidden;
  }

  .rows {
    display: flex;
    flex-direction: column;
  }

  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    padding: 6px 0;
    border-bottom: 1px solid var(--color-border);
  }

  .fact {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  /* One line, there before the first press. */
  .after {
    min-height: 1.4em;
  }

  .act {
    flex: none;
    min-width: 78px;
  }

  .act.danger {
    border-color: color-mix(in srgb, var(--color-danger) 50%, var(--edge));
    color: var(--color-danger);
  }

  select {
    flex: none;
    min-height: 1.5rem;
    padding: 0 var(--space-2);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    font-family: var(--font-ui);
  }

  select:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  .dim {
    color: var(--color-text-dim);
  }

  /* Room for the longest reason (an old build's save) on four lines, so a line
     coming or going does not grow the window, which the page keeps centred. */
  .status {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    min-height: calc(4 * 1.4em);
    padding-top: var(--space-2);
    overflow-wrap: anywhere;
  }
</style>
