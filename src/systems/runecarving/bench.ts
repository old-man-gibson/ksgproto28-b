/**
 * The Rune Table's words: the carving half of the old
 * `panels/BenchPanel.svelte` (UI port U7b). A placed piece's card (old
 * `describePiece`), an empty slot's card, a picker option's facts (the old
 * option card), what a placed cell says about stock (old `stockNote`), the
 * preview's card and the card of a carving on the pile. Pure: the panel
 * passes the view's lists and the layout on the bench.
 */
import type { DeepReadonly } from '../../kernel';
import { slotConsumes, slotPicks, type GradedStack, type Placement, type SlotDef } from '../benches';
import { fmt, pct, type RuneContext, type RuneDef } from '../items';
import { MATERIALS, QUALITY_TIERS, type QualityTier } from '../materials';
import { adornmentEffectAt, countPatterns, describeRuneEffect, patternEffectAt, RUNE_PATTERNS } from './defs';
import type { HeldRuneView, StockView } from './index';

/** A context's glyph, as the old switch and the old pile card drew it. */
export const CONTEXT_GLYPH: Record<RuneContext, string> = { weapon: '⚔️', armor: '🛡️', accessory: '💍' };

/** A context's button on the old switch ("Showing effects in a"). */
export const CONTEXT_BUTTON: Record<RuneContext, string> = { weapon: '⚔️ weapon', armor: '🛡️ armor', accessory: '💍 accessory' };

/** A context's head on the old preview card. */
export const CONTEXT_IN: Record<RuneContext, string> = { weapon: '⚔️ In a weapon', armor: '🛡️ In armor', accessory: '💍 In an accessory' };

/** A card: its head, the line under it, then its lines. */
export interface Card {
  head: string;
  sub: string;
  lines: string[];
}

/**
 * A station's caption. Slot names are written for cards ("Second
 * Adornment"), so the ordinal is dropped and the rest lower-cased (old
 * `stationName`). Several slots of a station share the first one's.
 */
export function stationName(slot: DeepReadonly<SlotDef>): string {
  return slot.name.replace(/^(First|Second|Third|Fourth)\s+/i, '').toLowerCase();
}

/** The cuts around the slab: the open centre slots other than the slab, in bench order (old `cuts`). */
export function cutsOf<S extends DeepReadonly<SlotDef>>(open: readonly S[]): S[] {
  return open.filter((s) => s.station === 'centre' && s.role !== 'base');
}

/**
 * What the bench opens with: the layout last left at it, the open slots only
 * (old `startingLayout`; carving is never a run, so there is no running
 * layout to open with). A closed slot's part would count in the carve's XP.
 */
export function startingPlacement(from: Placement | undefined, open: readonly string[]): Placement {
  const placement: Placement = {};
  for (const [slotId, stack] of Object.entries(from ?? {})) {
    if (stack && open.includes(slotId)) placement[slotId] = { id: stack.id, quality: stack.quality };
  }
  return placement;
}

/** The slab's grade, which scales every cut; Fair with no slab laid (old `slabGrade`). */
export function slabGradeOf(bench: Placement): QualityTier {
  return bench.slab?.quality ?? 'c';
}

/** How many times the bench's cuts hold this pattern; 1 when it is not among them. */
function copiesOf(id: string, bench: Placement, open: readonly DeepReadonly<SlotDef>[]): number {
  const ids = cutsOf(open)
    .map((c) => bench[c.id]?.id)
    .filter((x): x is string => !!x);
  return countPatterns(ids).get(id) ?? 1;
}

/**
 * A placed piece's card: what it is, then what it puts into the rune, read
 * in the context the switch shows (old `describePiece`, the carving half).
 */
export function pieceCard(
  slot: DeepReadonly<SlotDef>,
  held: GradedStack,
  bench: Placement,
  open: readonly DeepReadonly<SlotDef>[],
  context: RuneContext,
): Card {
  if (slotPicks(slot as SlotDef) === 'design') {
    // A cut's worth depends on the slab under it and how many times it repeats.
    const p = RUNE_PATTERNS[held.id];
    const slab = slabGradeOf(bench);
    const copies = copiesOf(held.id, bench, open);
    const lines = [p?.desc ?? ''].filter(Boolean);
    lines.push(`On a ${QUALITY_TIERS[slab].name} slab: ${describeRuneEffect(patternEffectAt(held.id, slab, context, copies))}`);
    if (copies > 1) lines.push(`Cut ${copies}×: the copies add up, with a small bonus on top`);
    return { head: `${p?.icon ?? '🔷'} ${p?.name ?? held.id}`, sub: slot.name, lines };
  }
  const mat = MATERIALS[held.id];
  const grade = QUALITY_TIERS[held.quality];
  const lines = [`${grade.name} · ×${grade.mult} strength`];
  if (slot.picks === 'tool') {
    lines.push('Tool: needed for the cut, never used up');
    lines.push('A better tool lowers the chance the slab splits');
  } else if (slot.role === 'adornment') {
    lines.push(`Adds: ${describeRuneEffect(adornmentEffectAt(held.id, held.quality, context))}`);
  } else {
    lines.push('Scales everything cut into it');
  }
  if (mat?.desc) lines.push(mat.desc);
  return { head: `${mat?.icon ?? '📦'} ${mat?.name ?? held.id}`, sub: slot.name, lines };
}

/** An empty slot's card. */
export function emptyCard(slot: DeepReadonly<SlotDef>): Card {
  return { head: slot.name, sub: `${slot.optional ? 'Optional' : 'Required'} · select to fill`, lines: [] };
}

/**
 * What a placed cell says about stock: how many of that grade are held, and
 * whether that covers the layout. Slots that spend the same material at the
 * same grade draw on one stack (old `stockNote`). Null for a cut.
 */
export function stockNote(
  slot: DeepReadonly<SlotDef>,
  held: GradedStack | undefined,
  bench: Placement,
  open: readonly DeepReadonly<SlotDef>[],
  heldOf: (id: string, quality: QualityTier) => number,
): { held: number; short: boolean } | null {
  if (!held || slotPicks(slot as SlotDef) === 'design') return null;
  const have = heldOf(held.id, held.quality);
  const need = open.filter((s) => slotConsumes(s as SlotDef) && bench[s.id]?.id === held.id && bench[s.id]?.quality === held.quality).length;
  return { held: have, short: have < Math.max(1, need) };
}

/** One choice in a slot's picker, with the old option card's facts. */
export interface PickOption {
  stack: GradedStack;
  icon: string;
  name: string;
  /** A material's grade; null for a cut. */
  grade: QualityTier | null;
  /** The old card's second line: the grade and the count held, or a cut's text. */
  sub: string;
  /** The old card's last line: what it adds in the context, or its strength. */
  line: string;
}

/** What may legally go in a slot: the cuts open at the level, else every held grade of a material it takes, best first (old `optionsFor`). */
export function pickOptions(
  slot: DeepReadonly<SlotDef>,
  stock: readonly DeepReadonly<StockView>[],
  patterns: readonly DeepReadonly<{ id: string; name: string; icon: string; desc: string | null }>[],
  bench: Placement,
  context: RuneContext,
): PickOption[] {
  if (slotPicks(slot as SlotDef) === 'design') {
    const slab = slabGradeOf(bench);
    return patterns.map((p) => ({
      stack: { id: p.id, quality: 'c' as QualityTier },
      icon: p.icon,
      name: p.name,
      grade: null,
      sub: p.desc ?? '',
      line: describeRuneEffect(patternEffectAt(p.id, slab, context)),
    }));
  }
  const out: PickOption[] = [];
  for (const m of stock) {
    if (!slot.accepts.some((t) => m.tags.includes(t))) continue;
    for (const g of m.grades) {
      out.push({
        stack: { id: m.id, quality: g.quality },
        icon: m.icon,
        name: m.name,
        grade: g.quality,
        sub: `${QUALITY_TIERS[g.quality].name} · ${g.qty} held`,
        line:
          slot.role === 'adornment'
            ? describeRuneEffect(adornmentEffectAt(m.id, g.quality, context))
            : `×${QUALITY_TIERS[g.quality].mult} strength`,
      });
    }
  }
  return out;
}

/** The preview's card: the rune, its text, each context it works in, the split chance and its worth (old preview card). */
export interface PreviewCard {
  head: string;
  desc: string | null;
  contexts: { head: string; text: string }[];
  split: string;
  worth: string;
}

export function previewCard(rune: DeepReadonly<RuneDef>, failure: number): PreviewCard {
  const contexts: { head: string; text: string }[] = [];
  for (const c of ['weapon', 'armor', 'accessory'] as const) {
    const effect = rune.effects.find((e) => e.context === c);
    if (effect) contexts.push({ head: `${CONTEXT_IN[c]}:`, text: describeRuneEffect(effect) });
  }
  return {
    head: `${rune.icon} ${rune.name}`,
    desc: rune.desc ?? null,
    contexts,
    split: `💥 ${pct(failure)} chance the slab splits`,
    worth: `Worth about ${fmt(rune.value)} gold`,
  };
}

/** The split chance on the preview's face (old `💥 n%`). Over 35% it reads in the danger colour. */
export const RISKY_SPLIT = 0.35;

/** A carving on the pile: its name, its cuts and slab, and a line per context it works in (old carved pile card). */
export function carvedCard(rune: DeepReadonly<HeldRuneView>): Card {
  const cuts = rune.cuts;
  return {
    head: `${rune.icon} ${rune.name}`,
    sub: `${cuts} cut${cuts > 1 ? 's' : ''} · ${rune.grade ?? ''} slab`,
    lines: rune.effects.filter((l) => l.has).map((l) => `${CONTEXT_GLYPH[l.context]} ${l.text}`),
  };
}
