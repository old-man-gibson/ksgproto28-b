/**
 * Port of the old `tests/storageRefused.dom.test.ts` and
 * `tests/storagePersists.dom.test.ts` (UI port U8b). Where the browser
 * refuses its storage (site data blocked, some private or embedded views:
 * touching `localStorage` throws) the game saves to memory (`env.ts`
 * `browserStorage`), and that must not look like a save. The old boot logged
 * one danger line, and the Menu's Save row said the save does not persist
 * (here in `tests/systemMenu.test.ts`). The log is game state in this
 * rebuild, so the line is a notice above the panel, where the shell's other
 * save notices sit; the footer calls such a save "Kept in memory", the old
 * Menu's word for it.
 *
 * Node has no `window`: the page module sees a browser that refuses its
 * storage, where the old test mocked `storagePersists` false.
 */
import { readFileSync } from 'node:fs';
import type { Component } from 'svelte';
import { render } from 'svelte/server';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { MemoryStorage } from '../src/kernel';
import { browserStorage } from '../src/ui/env';
import { footerSaveLine, savedWord, STORAGE_REFUSED_LINE } from '../src/ui/saveWords';

const OLD_LINE = '⚠️ Storage: this browser refuses site data. Saves are kept in memory until the page closes. Export (Menu) writes the save to a file.';
/** Loading the page and every panel module takes seconds, more under parallel workers. */
const LOAD_MS = 120_000;

const global = globalThis as { window?: unknown };
afterEach(() => {
  delete global.window;
});

/** The notices above the panel in the page's markup, as text. */
function notices(html: string): string[] {
  return [...html.matchAll(/<div class="notice[^"]*"[^>]*>([\s\S]*?)<\/div>/g)].map((m) => m[0]);
}
const textOf = (html: string): string => html.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();

describe('the storage the game saves to (the old resolvedStorage)', () => {
  it('is memory where touching localStorage throws', () => {
    global.window = {
      get localStorage(): Storage {
        throw new Error("Failed to read the 'localStorage' property from 'Window': Access is denied for this document.");
      },
    };
    expect(browserStorage()).toBeInstanceOf(MemoryStorage);
  });

  it('is memory where reading it throws', () => {
    global.window = {
      localStorage: {
        getItem: () => {
          throw new Error('denied');
        },
      },
    };
    expect(browserStorage()).toBeInstanceOf(MemoryStorage);
  });

  it('is localStorage itself where the browser allows it, so nothing says "does not persist"', () => {
    const local = { getItem: () => null, setItem: () => {}, removeItem: () => {}, key: () => null, length: 0 };
    global.window = { localStorage: local };
    expect(browserStorage()).toBe(local);
  });
});

describe('storage the browser refuses', () => {
  let page: typeof import('../src/ui/game.svelte');
  let App: Component;
  beforeAll(async () => {
    page = await import('../src/ui/game.svelte');
    App = (await import('../src/ui/App.svelte')).default;
  }, LOAD_MS);

  it('the old boot line, word for word', () => {
    expect(STORAGE_REFUSED_LINE).toBe(OLD_LINE);
  });

  it('the page keeps its save in memory and knows it', () => {
    expect(page.persists).toBe(false);
  });

  it('shows the old boot line once, as a danger notice above the panel', () => {
    const html = render(App).body;
    const lines = notices(html).filter((n) => textOf(n).includes('Storage: this browser refuses site data'));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^<div class="notice danger[^"]*" role="alert" data-testid="storage-refused"/);
    expect(textOf(lines[0])).toBe(OLD_LINE);
    // Above the panel: the first thing in the main box's content.
    const content = /<div class="content[^"]*">((?:\s|<!--[^>]*-->)*)<div class="notice danger[^"]*" role="alert" data-testid="storage-refused"/.exec(html);
    expect(content, 'the notice opens the main box content').not.toBeNull();
    expect(html.indexOf('data-testid="main"')).toBeLessThan(html.indexOf('data-testid="storage-refused"'));
  });

  it('the footer calls a save "Kept in memory", the old Menu\'s word, and not "Saved"', () => {
    const clock = (at: number) => `t${at}`;
    expect(savedWord(false)).toBe('Kept in memory');
    expect(footerSaveLine({ loadError: null, savedAt: 5_000 }, false, clock)).toBe('Kept in memory t5000');
    expect(footerSaveLine({ loadError: null, savedAt: null }, false, clock)).toBe('Not saved yet');
    // The page's footer, a save made.
    page.game.savedAt = Date.UTC(2026, 11, 1, 9, 30, 15);
    const footer = /<footer[\s\S]*?<\/footer>/.exec(render(App).body)?.[0] ?? '';
    expect(textOf(footer)).toContain(`Kept in memory ${new Date(page.game.savedAt).toLocaleTimeString()}`);
    expect(textOf(footer)).not.toContain('Saved');
    page.game.savedAt = null;
  });

  it('the save line stands in a slot as wide as its widest line, in tabular figures: a save at another time moves nothing after it (UI port U11)', () => {
    const clock = (at: number) => new Date(at).toLocaleTimeString();
    const at = (hour: number, minute = 58) => new Date(2000, 0, 1, hour, minute, 58).getTime();
    const widest = ['Not saving', 'Not saved yet', footerSaveLine({ loadError: null, savedAt: at(10) }, false, clock), footerSaveLine({ loadError: null, savedAt: at(22) }, false, clock)];
    /** The footer's save slot: its sizers and the line shown. */
    const slot = () => {
      const footer = (/<footer[\s\S]*?<\/footer>/.exec(render(App).body)?.[0] ?? '').replace(/<!--[\s\S]*?-->/g, '');
      const m = /<span class="saved[^"]*">\s*<span class="slot[^"]*\bstart\b[^"]*">([\s\S]*?)<span class="figure[^"]*" data-testid="footer-saved">([^<]*)<\/span>\s*<\/span>\s*<\/span>/.exec(footer);
      return m ? { sizers: [...m[1].matchAll(/<span class="sizer[^"]*" aria-hidden="true">([^<]*)<\/span>/g)].map((s) => s[1]), text: m[2] } : null;
    };
    expect(slot()).toEqual({ sizers: widest, text: 'Not saved yet' });
    // Every hour of the day, its digits read as 8s (tabular figures), fits a sizer: the slot never widens.
    const shape = (text: string) => [...text.replace(/\d/g, '8')].sort().join('');
    const fits = (text: string) =>
      widest.some((w) => {
        const left = [...w.replace(/\d/g, '8')];
        return [...text.replace(/\d/g, '8')].every((ch) => {
          const i = left.indexOf(ch);
          if (i < 0) return false;
          left.splice(i, 1);
          return true;
        });
      });
    for (let hour = 0; hour < 24; hour++) {
      page.game.savedAt = at(hour, 7);
      const shown = slot()!.text;
      expect(shown).toBe(footerSaveLine({ loadError: null, savedAt: page.game.savedAt }, false, clock));
      expect(fits(shown), `${shown} (${shape(shown)})`).toBe(true);
    }
    page.game.savedAt = null;
    const css = /<style>([\s\S]*?)<\/style>/.exec(readFileSync('src/ui/App.svelte', 'utf8'))?.[1] ?? '';
    expect(/\n {2}\.saved \{([^}]*)\}/.exec(css)?.[1]).toContain('font-variant-numeric: tabular-nums;');
  });
});

describe('storage the browser allows', () => {
  it('says "Saved", and the page shows no storage notice', async () => {
    const clock = (at: number) => `t${at}`;
    expect(savedWord(true)).toBe('Saved');
    expect(footerSaveLine({ loadError: null, savedAt: 5_000 }, true, clock)).toBe('Saved t5000');
    expect(footerSaveLine({ loadError: 'bad', savedAt: 5_000 }, true, clock)).toBe('Not saving');
    vi.resetModules();
    vi.doMock('../src/ui/game.svelte', async (importOriginal) => ({ ...(await importOriginal<object>()), persists: true }));
    try {
      // The module registry is new: Svelte's server runtime too, so App and `render` share one.
      const server = await import('svelte/server');
      const { default: App } = await import('../src/ui/App.svelte');
      const html = server.render(App).body;
      expect(html).not.toContain('data-testid="storage-refused"');
      expect(textOf(html)).not.toContain('refuses site data');
    } finally {
      vi.doUnmock('../src/ui/game.svelte');
      vi.resetModules();
    }
  }, LOAD_MS);
});
