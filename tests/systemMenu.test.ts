/**
 * The Menu (UI port U8b): the old `ui/SystemMenu.svelte` window's presses
 * (`src/ui/menuState.svelte.ts`), the button in the footer and its floor 0
 * gate, and the floor 0 card's Import a save. The file actions themselves
 * are `tests/saveFile.test.ts`; the sky readouts, `tests/skyReadouts.test.ts`.
 *
 * The old window's tests (`tests/storageRefused.dom.test.ts`, the Save row
 * where the browser refuses site data; `tests/menuPortal.dom.test.ts`, the
 * phone dock's stacking, U10) pressed a mounted window. The node tests here
 * press the window's state, which the component draws as it stands, and
 * render the parts on the server over a kernel the test builds.
 */
import { readFileSync } from 'node:fs';
import { render } from 'svelte/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Command, Kernel } from '../src/kernel';
import TutorialCard from '../src/systems/tutorial/TutorialCard.svelte';
import { MENU_ROWS, MenuState, RESET_ASKED, type MenuActions } from '../src/ui/menuState.svelte';
import SystemMenu from '../src/ui/SystemMenu.svelte';
import { makeGame } from './helpers';

const page = vi.hoisted(() => ({ kernel: null as Kernel | null }));

vi.mock('../src/ui/game.svelte', () => ({
  AUTOSAVE_MS: 10_000,
  persists: true,
  save: () => ({ ok: true, at: 0 }),
  exportSave: () => ({ ok: true }),
  importSaveFile: async () => ({ ok: false, reason: 'not in this test' }),
  resetGame: () => ({ ok: true, backupKey: null, write: { ok: true } }),
  send: (command: Command) => page.kernel!.dispatch(command),
  viewOf: (system: { id: string }) => page.kernel!.view().systems[system.id],
  game: {
    paused: false,
    get view() {
      return page.kernel!.view();
    },
  },
}));

afterEach(() => {
  page.kernel = null;
});

const text = (html: string): string => html.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

/** A window over actions that count their calls. */
function menuOver(over: Partial<MenuActions> = {}) {
  const calls = { save: 0, exportFile: 0, reset: 0 };
  const actions: MenuActions = {
    save: () => {
      calls.save++;
      return { ok: true, at: 0 };
    },
    exportFile: () => {
      calls.exportFile++;
      return { ok: true };
    },
    reset: () => {
      calls.reset++;
      return { ok: true };
    },
    persists: true,
    autosaveMs: 10_000,
    clock: () => '10:41:03',
    ...over,
  };
  const menu = new MenuState(actions);
  menu.show();
  return { menu, calls };
}

describe('the Menu window: Reset asks first (the old confirmation steps)', () => {
  it('the first press asks the old question and wipes nothing; the second resets and shuts the window', () => {
    const { menu, calls } = menuOver();
    expect(menu.armed).toBe(false);
    menu.pressReset();
    expect(calls.reset).toBe(0);
    expect(menu.armed).toBe(true);
    expect(menu.open).toBe(true);
    expect(RESET_ASKED).toBe('Wipe ALL progress and start over? Press Reset again.');
    menu.pressReset();
    expect(calls.reset).toBe(1);
    expect(menu.armed).toBe(false);
    // The old `if (hardReset()) open = false`.
    expect(menu.open).toBe(false);
  });

  it('Cancel answers no: nothing is wiped, and the next press asks again', () => {
    const { menu, calls } = menuOver();
    menu.pressReset();
    menu.cancelReset();
    expect(menu.armed).toBe(false);
    expect(menu.open).toBe(true);
    menu.pressReset();
    expect(calls.reset).toBe(0);
    expect(menu.armed).toBe(true);
  });

  it('another press or a shut window drops the question: a reset always takes two presses in a row', () => {
    const presses: ((m: MenuState) => void)[] = [(m) => m.pressSave(), (m) => m.pressExport(), (m) => m.pressImport(), (m) => m.close()];
    for (const press of presses) {
      const { menu, calls } = menuOver();
      menu.pressReset();
      press(menu);
      expect(menu.armed).toBe(false);
      menu.show();
      menu.pressReset();
      expect(calls.reset).toBe(0);
    }
  });

  it('a refused reset says why and keeps the window open', () => {
    const { menu } = menuOver({ reset: () => ({ ok: false, reason: 'catch-up is running' }) });
    menu.pressReset();
    menu.pressReset();
    expect(menu.open).toBe(true);
    expect(menu.line).toBe('Not done: catch-up is running.');
  });
});

describe('the Menu window: the rows', () => {
  it('has the old rows, with this build’s autosave period', () => {
    expect(menuOver().menu.saveRow).toBe('Save: writes the game to this browser. Autosave runs every 10 s.');
    expect(MENU_ROWS).toEqual({
      export: 'Export: downloads the save as a JSON file.',
      import: 'Import: replaces the current game with a save file.',
      reset: 'Reset: deletes the save and starts a new game. Asks first.',
      theme: 'Theme: the colours and fonts of the game. Kept in this browser, not in the save.',
    });
  });

  it('holds the theme row, the old line and the select of every theme (UI port U9; the footer had the select without the line)', () => {
    // The window draws only while open, which a node render cannot press: the row is read from the component.
    const source = readFileSync('src/ui/SystemMenu.svelte', 'utf8');
    const row = source.slice(source.indexOf('{MENU_ROWS.theme}') - 60, source.indexOf('</select>'));
    expect(row).toContain('<span class="fact">{MENU_ROWS.theme}</span>');
    expect(row).toContain('aria-label="Theme"');
    expect(row).toContain('{#each THEMES as name (name)}');
    expect(row).toContain('onchange={(event) => setTheme(event.currentTarget.value as ThemeName)}');
    // After the file rows, as the old window (the art pack row between them is U10's).
    expect(source.indexOf('{MENU_ROWS.theme}')).toBeGreaterThan(source.indexOf('{MENU_ROWS.reset}'));
  });

  it('where the browser refuses site data, the Save row says the save does not persist and a save reads as kept in memory (old storageRefused case)', () => {
    const { menu } = menuOver({ persists: false });
    expect(menu.saveRow).toContain('does not persist');
    expect(menu.saveRow).not.toContain('writes the game to this browser');
    menu.pressSave();
    expect(menu.saved).toBe('Kept in memory at 10:41:03.');
  });

  it('a save says when; a refused save says why; the line stays while the window is shut, as the old', () => {
    const { menu, calls } = menuOver();
    menu.pressSave();
    expect(calls.save).toBe(1);
    expect(menu.saved).toBe('Saved at 10:41:03.');
    menu.close();
    menu.show();
    expect(menu.saved).toBe('Saved at 10:41:03.');
    const refused = menuOver({ save: () => ({ ok: false, reason: 'save is locked: bad' }) }).menu;
    refused.pressSave();
    expect(refused.saved).toBe('Not saved: save is locked: bad.');
  });

  it('an import says its outcome in the status line, the old words and the reason; the line goes when the window shuts', () => {
    const { menu } = menuOver();
    menu.imported({ ok: false, reason: 'save is not an object' });
    expect(menu.line).toBe('❌ Could not read that save file: save is not an object.');
    menu.imported({ ok: true, warnings: [], backupKey: null, write: { ok: true } });
    expect(menu.line).toBe('💾 Save imported.');
    menu.close();
    menu.show();
    expect(menu.line).toBeNull();
  });

  it('a refused export says why; a done one says nothing, as the old', () => {
    const { menu, calls } = menuOver({ exportFile: () => ({ ok: false, reason: 'catch-up is running' }) });
    menu.pressExport();
    expect(menu.line).toBe('Not done: catch-up is running.');
    const done = menuOver();
    done.menu.pressExport();
    expect(done.calls.exportFile).toBe(1);
    expect(done.menu.line).toBeNull();
    expect(calls.exportFile).toBe(0);
  });
});

describe('the Menu button', () => {
  it('waits on floor 0 in its place: laid out, not drawn, hidden from a screen reader (the old `{#if !screen}`)', () => {
    const waiting = render(SystemMenu, { props: { waits: true } }).body;
    expect(waiting).toMatch(/<button[^>]*class="open[^"]*\bwaits\b[^"]*"[^>]*aria-hidden="true"/);
    const shown = render(SystemMenu, { props: { waits: false } }).body;
    expect(shown).toContain('data-testid="menu-open"');
    expect(shown).not.toMatch(/class="open[^"]*\bwaits\b/);
    expect(text(shown)).toBe('Menu');
    // The file input is outside the window, there when the picker reports the file.
    expect(shown).toMatch(/<input type="file" accept="application\/json" hidden/);
  });

  it('sits at the footer’s right end and waits on floor 0; the theme is in its window, not in the footer', () => {
    const app = readFileSync('src/ui/App.svelte', 'utf8');
    const footer = app.slice(app.indexOf('<footer'), app.indexOf('</footer>'));
    expect(footer).toContain('<SystemMenu waits={during} />');
    expect(footer.trimEnd().endsWith('<SystemMenu waits={during} />')).toBe(true);
    expect(footer).not.toContain('<select');
  });
});

describe('Import a save on the floor 0 card', () => {
  it('stands in the first step’s offer, beside Skip floor 0, with its file input', () => {
    page.kernel = makeGame({ seed: 21 });
    const html = render(TutorialCard).body;
    const offer = html.slice(html.lastIndexOf('<', html.indexOf('data-testid="tutorial-offer"')));
    expect(text(offer)).toMatch(/^Played before\? Skip floor 0 Import a save/);
    expect(offer).toContain('data-testid="tutorial-import"');
    expect(offer).toMatch(/<input type="file" accept="application\/json" hidden/);
  });

  it('starts afresh on a new game: the card’s own state clears when the card goes (a Reset or an import brings floor 0 back)', () => {
    // The card is an overlay, mounted all along; the old App mounted it only while the tutorial ran. A
    // node test cannot mount and unmount it, so the rule is read from the component; the browser run of
    // UI port U8b presses Skip floor 0, then the Menu's Reset, and finds the offer as new.
    const source = readFileSync('src/systems/tutorial/TutorialCard.svelte', 'utf8');
    expect(source).toContain('const shown = $derived(view.active && step !== null);');
    const effect = source.slice(source.indexOf('$effect.pre(() => {'), source.indexOf('function act('));
    expect(effect).toMatch(/^\$effect\.pre\(\(\) => \{\s*if \(shown\) return;/);
    for (const cleared of ["weapon = 'sword'", 'shield = false', 'confirmingSkip = false', 'refused = null', 'fileLine = null']) {
      expect(effect).toContain(cleared);
    }
  });

  it('is the Menu’s Import: both read the picked file through one function', () => {
    for (const file of ['src/ui/SystemMenu.svelte', 'src/systems/tutorial/TutorialCard.svelte']) {
      const source = readFileSync(file, 'utf8');
      expect(source, file).toMatch(/import \{[^}]*\bimportSaveFile\b[^}]*\} from '[./]*\/?(\.\.\/)*(ui\/)?game\.svelte'/);
      expect(source, file).toContain('await importSaveFile(file)');
    }
  });
});
