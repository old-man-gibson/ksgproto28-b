/**
 * The shared parts of the UI port U0 (docs/UI.md section 2): Tip, Modal,
 * FoldedDesc and the cooking GradeLedger, rendered on the server, and the tip
 * card's placement. Server rendering cannot click, so the open states are
 * reached through props (Modal `open`, GradeLedger `open`); the Tip's card,
 * which only a click opens, is checked closed. No jsdom (docs/KERNEL.md
 * decision 18).
 */
import { createRawSnippet } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { DISCIPLINES, type GradedStack, type Placement } from '../src/systems/benches';
import {
  benchReadsOf,
  cookLedger,
  gapSentence,
  gradeText,
  ledgerSummary,
  previewCook,
  scoreText,
} from '../src/systems/cooking';
import GradeLedger from '../src/systems/cooking/GradeLedger.svelte';
import { gradedUnitPrice, MATERIALS, QUALITY_TIERS, type MaterialsState, type QualityTier } from '../src/systems/materials';
import FoldedDesc from '../src/ui/components/FoldedDesc.svelte';
import Modal from '../src/ui/components/Modal.svelte';
import Tip from '../src/ui/components/Tip.svelte';
import { CARD_GAP, CARD_MARGIN, cardLeft, cardTop } from '../src/ui/tipPlace';
import { makeGame, patch, reads } from './helpers';

/** A snippet that renders `markup`, which must be one element. */
const snip = (markup: string) => createRawSnippet(() => ({ render: () => markup }));

/** Markup without Svelte's hydration comments. */
const bare = (html: string) => html.replace(/<!--[\s\S]*?-->/g, '').trim();

/** The text a reader sees: tags dropped, whitespace folded. */
const textOf = (html: string) =>
  bare(html)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const noop = () => {};

describe('Tip', () => {
  const tip = (props: { block?: boolean; touchOnly?: boolean } = {}) =>
    render(Tip, {
      props: { children: snip('<span>Strength 12</span>'), tip: snip('<div>Base 10, gear +2</div>'), ...props },
    }).body;

  it('renders the target as a closed toggle and no card', () => {
    const html = tip();
    expect(html).toContain('Strength 12');
    expect(html).toMatch(/<span[^>]*class="target[^"]*"[^>]*>/);
    expect(html).toContain('role="button"');
    expect(html).toContain('tabindex="0"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain('aria-controls');
    expect(html).not.toContain('role="tooltip"');
    expect(html).not.toContain('Base 10, gear +2');
  });

  it('a block target is a block', () => {
    expect(tip({ block: true })).toMatch(/class="target[^"]*\bblock\b/);
  });

  it('a touch-only target is no toggle: no role, no focus stop, no card', () => {
    const html = tip({ touchOnly: true });
    expect(html).toContain('Strength 12');
    expect(html).toMatch(/class="target touch-only/);
    expect(html).not.toContain('role="button"');
    expect(html).not.toContain('tabindex');
    expect(html).not.toContain('Base 10, gear +2');
  });
});

describe('the tip card’s place', () => {
  it('goes under the target when it fits there', () => {
    expect(cardTop(100, 120, 200, 900)).toBe(120 + CARD_GAP);
  });

  it('goes over the target when it does not fit under it', () => {
    expect(cardTop(700, 720, 300, 900)).toBe(700 - 300 - CARD_GAP);
  });

  it('stays inside the window when it fits neither under nor over', () => {
    // Fits neither: it starts at the top margin, over the target.
    expect(cardTop(100, 120, 700, 800)).toBe(CARD_MARGIN);
    // A target scrolled past the bottom edge: the card ends at the bottom margin.
    expect(cardTop(900, 920, 100, 800)).toBe(800 - CARD_MARGIN - 100);
    // Taller than the window: it starts at the top margin and scrolls inside itself.
    expect(cardTop(100, 120, 2000, 800)).toBe(CARD_MARGIN);
  });

  it('lines up with the target’s left edge, moved left to end inside the window', () => {
    expect(cardLeft(40, 300, 1440)).toBe(40);
    expect(cardLeft(1300, 300, 1440)).toBe(1440 - CARD_MARGIN - 300);
    expect(cardLeft(2, 300, 1440)).toBe(CARD_MARGIN);
    expect(cardLeft(100, 400, 375)).toBe(CARD_MARGIN);
  });
});

describe('Modal', () => {
  const modal = (open?: boolean) =>
    render(Modal, {
      props: {
        title: snip('<span>Kitchen Stove</span>'),
        children: snip('<p>The body of the window.</p>'),
        onclose: noop,
        ...(open === undefined ? {} : { open }),
      },
    }).body;

  it('open: the dialog role, the title, the body and the close control', () => {
    const html = modal();
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('Kitchen Stove');
    expect(html).toContain('The body of the window.');
    expect(html).toMatch(/<button[^>]*data-modal-close[^>]*>[\s\S]*?Close[\s\S]*?<\/button>/);
    // The dialog is named by its title.
    const labelledBy = html.match(/aria-labelledby="([^"]+)"/)?.[1];
    expect(labelledBy).toBeTruthy();
    expect(html).toContain(`id="${labelledBy}"`);
    expect(html.indexOf(`id="${labelledBy}"`)).toBeLessThan(html.indexOf('Kitchen Stove'));
  });

  it('open is the default: a mounted window is an open one', () => {
    expect(modal(true)).toBe(modal());
  });

  it('closed: nothing', () => {
    expect(bare(modal(false))).toBe('');
  });
});

describe('FoldedDesc', () => {
  const long = 'Heat a pan and lay the parts in at their marks. '.repeat(4).trim();
  const desc = (text: string, fold?: boolean) =>
    render(FoldedDesc, { props: { text, ...(fold === undefined ? {} : { fold }) } }).body;

  it('shows the whole text, as text and not a control, unless asked to fold (the old desktop form)', () => {
    for (const text of ['A plain stove.', long]) {
      const html = desc(text);
      expect(html).toMatch(new RegExp(`<div class="plain[^"]*">${text.replace(/\./g, '\\.')}</div>`));
      expect(html).not.toContain('<button');
    }
  });

  it('folded, it is one line that a click opens, the whole text inside it', () => {
    const html = desc(long, true);
    expect(html).toMatch(/<button[^>]*class="fold[^"]*"[^>]*aria-expanded="false"/);
    expect(html).toMatch(new RegExp(`<span class="line[^"]*">${long.replace(/\./g, '\\.')}</span>`));
    expect(html).not.toMatch(/class="plain/);
  });
});

describe('GradeLedger', () => {
  const STOVE = DISCIPLINES.cooking;
  const at = (id: string, quality: QualityTier = 'c'): GradedStack => ({ id, quality });

  /** The ledger and preview of a stove laid out with `placement`, at Cooking `level`. As tests/gradeLedger.test.ts. */
  function bench(level: number, placement: Placement, duration = 12) {
    const g = makeGame({ seed: 1 });
    patch(g, (slices) => {
      slices.skills.skills.cooking = { level, xp: 0 };
      const m = slices.materials as MaterialsState;
      for (const id of ['raw_meat', 'wild_onion', 'wild_onion_diced']) {
        m.stock[id] ??= {};
        for (const q of ['c', 'b', 'a', 's'] as const) m.stock[id][q] = (m.stock[id][q] ?? 0) + 5;
      }
    });
    const r = benchReadsOf(reads(g));
    return { ledger: cookLedger(r, placement, STOVE, duration), dish: previewCook(r, placement, STOVE, duration), duration };
  }

  const foodLines = (dishId: string, grade: QualityTier) => [`fills you (${dishId}, ${grade})`];
  const ledgerHtml = (b: ReturnType<typeof bench>, level: number, open: boolean) =>
    render(GradeLedger, { props: { disc: STOVE, ...b, level, goldGain: 1, foodLines, open } }).body;

  it('closed: the summary line as a toggle, and nothing under it', () => {
    const b = bench(1, { main: at('wild_onion'), second: at('raw_meat') });
    const html = ledgerHtml(b, 1, false);
    expect(textOf(html)).toBe(`▸ ${ledgerSummary(b.ledger)}`);
    expect(ledgerSummary(b.ledger)).toBe('Fair · 1.07 · Fine 0.53 short');
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain('<table');
  });

  it('open: one row per part, then the mean, the skill bonus and the score', () => {
    const b = bench(1, { main: at('wild_onion'), second: at('raw_meat') });
    expect(b.dish.ok).toBe(true);
    const html = ledgerHtml(b, 1, true);
    const text = textOf(html);
    expect(html).toContain('aria-expanded="true"');

    const body = html.slice(html.indexOf('<tbody'));
    const rows = [...body.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((m) => textOf(m[1]));
    expect(rows).toHaveLength(b.ledger.rows.length + 3 + (STOVE.favoredPrep ? 1 : 0));
    b.ledger.rows.forEach((r, i) => {
      const slot = STOVE.slots.find((s) => s.id === r.slotId)!;
      expect(rows[i]).toContain(MATERIALS[r.id].name);
      expect(rows[i]).toContain(slot.name.toLowerCase());
      expect(rows[i]).toContain(QUALITY_TIERS[r.quality].name);
      // Both parts cook right at 12 on the stove: ×1.00 each, adding 1.00.
      expect(rows[i]).toContain('×1.00 cooked right');
      expect(rows[i]).toMatch(/1\.00$/);
    });
    expect(rows[b.ledger.rows.length]).toBe('mean of 2 parts 1.00');
    expect(rows[b.ledger.rows.length + 1]).toBe('+ skill bonus Cooking 1: ÷ 15 up to level 15, ÷ 45 after (at most 2.00) +0.07');
    expect(rows[rows.length - 1]).toBe(`score C ${gradeText(b.ledger)} ${scoreText(b.ledger)}`);

    expect(text).toContain(gapSentence(b.ledger, 1, 'Cooking', true)!);
    // The ruler: one block per tier and the score mark.
    expect(html.match(/class="block/g)).toHaveLength(Object.keys(QUALITY_TIERS).length);
    expect(html).toMatch(/class="at[^"]*"/);
  });

  it('open: what the dish does once eaten and what it sells for, at each grade of its range', () => {
    const b = bench(1, { main: at('wild_onion'), second: at('raw_meat') });
    const dishId = b.dish.outcome!.result.id!;
    expect(b.dish.outcome!.result.kind).toBe('material');
    const text = textOf(ledgerHtml(b, 1, true));
    expect(text).toContain(`at ${QUALITY_TIERS[b.dish.quality!].name}: fills you (${dishId}, ${b.dish.quality})`);
    expect(text).toContain(`Sells for ${gradedUnitPrice(dishId, b.dish.quality!, 1)} gold.`);
  });

  it('a spread of rolls shows as ranges and two grade badges', () => {
    const b = bench(20, { main: at('wild_onion_diced', 'a'), second: at('raw_meat', 'a') });
    expect(gradeText(b.ledger)).toBe('Superb–Divine');
    const html = ledgerHtml(b, 20, true);
    const body = html.slice(html.indexOf('<tbody'));
    const rows = [...body.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((m) => textOf(m[1]));
    expect(rows[rows.length - 1]).toBe(`score A – S Superb–Divine ${scoreText(b.ledger)}`);
    expect(scoreText(b.ledger)).toMatch(/^\d\.\d\d–\d\.\d\d$/);
  });
});
