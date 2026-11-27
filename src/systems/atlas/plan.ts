/**
 * The surveyed plan: everything `MapPlan.svelte` draws for one region or
 * floor, worked out in frame pixels from the published views and a width.
 * Pure: the same views and width give the same plan, and nothing here reads
 * the DOM, so `tests/map.test.ts` checks it directly. Port of the old
 * `ui/lib/mapPlan.ts`; the state reads of the old `buildPlan` are the world
 * view's `chart` and this system's view.
 *
 * What the plan may say follows the secret-content law: a place is named,
 * tinted, given a level or counted into a district only once discovered. A
 * "?" pin one road past known ground is a pin, a road and a ring where its
 * arrival is a forced fight, and nothing else.
 */
import type { DeepReadonly } from '../../kernel';
import { AREAS, REGIONS, SPOTS, type ChartView, type SpotDef } from '../world';
import {
  arrowhead,
  diagramFrame,
  FULL_LABELS_MIN_W,
  labelBox,
  pinBox,
  placeDistrictName,
  placeLabels,
  roadClasses,
  shutGap,
  textWidth,
  tiledFrame,
  voronoiCell,
  type DistrictName,
  type LabelPin,
  type MapBox,
  type MapFrame,
  type Pt,
  type RoadClass,
} from './geom';
import { condsText, threatText, type FeatureView, type LevelLine } from './index';

type Chart = DeepReadonly<ChartView>;

// ---------- Nodes ----------

/** The places of each region that have a map position, in registry order. Content, so built once. */
const BY_REGION = new Map<string, SpotDef[]>();
for (const spot of Object.values(SPOTS)) {
  if (!spot.map) continue;
  const region = AREAS[spot.areaId].regionId;
  const list = BY_REGION.get(region) ?? [];
  list.push(spot);
  BY_REGION.set(region, list);
}

/**
 * The places a map of `region` draws: known places and places one visible
 * road past known ground, scoped to one area when `area` is given (a tower's
 * floor). The old `mapNodes`.
 */
export function mapNodes(chart: Chart, region: string, area: string | null): { spot: SpotDef; known: boolean }[] {
  return (BY_REGION.get(region) ?? [])
    .filter((spot) => chart.spots[spot.id] && (!area || spot.areaId === area))
    .map((spot) => ({ spot, known: chart.spots[spot.id].known }));
}

// ---------- Ground ----------

/** What a diagram's ground is drawn as, in code. */
export type GroundKind = 'grass' | 'cobbles' | 'flags' | 'water' | 'crypt' | 'webs';

const SCENE_GROUND: Record<string, GroundKind> = {
  town: 'cobbles',
  hall: 'flags',
  crypt: 'crypt',
  cistern: 'water',
  webs: 'webs',
};

/** Areas whose ground is not the one their scene gives (old `AREA_GROUND`). */
const AREA_GROUND: Record<string, GroundKind> = {
  ascent_f4_area: 'grass',
};

/**
 * Which backdrop a place is painted against: its own `scene`, then its
 * area's, then the place tags (old `sceneFor`).
 */
export function sceneFor(spot: SpotDef): string {
  if (spot.scene) return spot.scene;
  const area = AREAS[spot.areaId];
  if (area?.scene) return area.scene;
  const region = REGIONS[area?.regionId ?? ''];
  const tags = new Set([...(region?.tags ?? []), ...(area?.tags ?? []), ...(spot.tags ?? [])]);
  if (tags.has('dark')) return 'crypt';
  if (tags.has('indoor')) return 'hall';
  return 'town';
}

export function groundFor(spot: SpotDef): GroundKind {
  return AREA_GROUND[spot.areaId] ?? SCENE_GROUND[sceneFor(spot)] ?? 'cobbles';
}

// ---------- The model ----------

/** A feature chip: one icon of what stands at a place, centred at (x, y). */
export interface PlanChip {
  key: string;
  icon: string;
  label: string;
  x: number;
  y: number;
}

export const CHIP = 16;
const CHIP_GAP = 2;
const CHIPS_MAX = 4;

export interface PlanNode {
  id: string;
  known: boolean;
  x: number;
  y: number;
  /** The glyph in the pin: the place's icon, or a question mark for a place not yet visited. */
  icon: string;
  aria: string;
  /** Underfoot. */
  here: boolean;
  /** The tutorial's pointer is on this pin. */
  pointed: boolean;
  /** Arriving here starts a fight with no way out, by any road or by the road drawn to it. */
  ringed: boolean;
  /** The spot itself forces the fight (crossed swords on the pin). */
  menace: boolean;
  chips: PlanChip[];
  /** Features past the chips drawn. */
  more: { x: number; y: number; n: number } | null;
  /** The name, or null when the frame is too narrow to label this pin. */
  label: { name: string; threat: string | null; x: number; y: number; anchor: 'start' | 'middle' | 'end' } | null;
  /** The tutorial's arrow over the pin. */
  arrow: Pt | null;
  menaceAt: Pt;
}

export interface PlanRoad {
  key: string;
  a: Pt;
  b: Pt;
  from: string;
  to: string;
  cls: RoadClass;
  /** One end is a "?" pin. */
  ghost: boolean;
  /** Arriving by this road, from either end, starts a fight with no way out. */
  forced: boolean;
  /** No road back: the triangle at the pin it leads into. */
  head: Pt[] | null;
  /** Shut: the pieces of road on either side of the gap and the bar across it. */
  shut: { pieces: [Pt, Pt][]; bar: [Pt, Pt]; terms: string } | null;
}

export interface PlanExit {
  to: string;
  label: string;
  x: number;
  y: number;
  anchor: 'start' | 'end';
  pointed: boolean;
  arrow: Pt | null;
}

export interface PlanDistrict {
  area: string;
  tint: string;
  cells: Pt[][];
  name: DistrictName | null;
}

export interface MapPlan {
  frame: MapFrame;
  ground: GroundKind | null;
  districts: PlanDistrict[];
  roads: PlanRoad[];
  exits: PlanExit[];
  nodes: PlanNode[];
  /** Everything drawn that text must keep clear of: pins, chips, names, exits. */
  occupied: MapBox[];
}

/** What the plan reads from the published views. */
export interface PlanSource {
  chart: Chart;
  /** The atlas view's features, by spot. */
  features: Readonly<Record<string, readonly DeepReadonly<FeatureView>[]>>;
  /** Level text by known spot ("L7-9"). */
  threats: ReadonlyMap<string, string>;
  /** The spot underfoot. */
  here: string;
}

export interface PlanOptions {
  region: string;
  area: string | null;
  /** The measured width of the column. */
  width: number;
  /** The frame's height for a diagram, px (PLAN_HEIGHT when absent). A tiled region ignores it. */
  height?: number;
  tiled: boolean;
  /** The spot the map is about; a frame too narrow for every name labels it and its neighbours. */
  focus: string;
  /**
   * Name every pin whatever the width: a tower floor beside its section (UI
   * port U2). A floor holds few pins, and tests/map.test.ts holds every floor
   * to zero overlaps at the widths that layout gives.
   */
  everyName?: boolean;
  /** The tutorial's pointer (`spot:<id>`, `exit:<id>`), or null. */
  target: string | null;
}

/**
 * District tints, taken in the order the region lists its areas. Theme
 * tokens (`--district-a` to `--district-i`, tokens.css), drawn at a low
 * opacity.
 */
export const TINTS = [
  'var(--district-a)',
  'var(--district-b)',
  'var(--district-c)',
  'var(--district-d)',
  'var(--district-e)',
  'var(--district-f)',
  'var(--district-g)',
  'var(--district-h)',
  'var(--district-i)',
];

export function districtTint(areaId: string): string {
  const mates = Object.values(AREAS).filter((a) => a.regionId === AREAS[areaId].regionId);
  const i = mates.findIndex((a) => a.id === areaId);
  return TINTS[Math.max(0, i) % TINTS.length];
}

/**
 * The features a pin shows. A quest ready to turn in shows only on the place
 * underfoot (the old `canTurnIn` needed the player at the giver), and a rest
 * at a haven says so.
 */
export function shownFeatures(src: Pick<PlanSource, 'chart' | 'features' | 'here'>, id: string): DeepReadonly<FeatureView>[] {
  const list = src.features[id] ?? [];
  const haven = src.chart.havens.includes(id);
  return list
    .filter((f) => f.kind !== 'turnin' || id === src.here)
    .map((f) => (f.kind === 'rest' && haven ? { ...f, label: `${f.label} (your haven)` } : f));
}

/**
 * The level text of each known place of a region that prints one ("L7-9"):
 * the atlas view's level lines read at the hour (`night`) and under the sky
 * over each place (`skyOf`, null under a roof). The old `planThreats`.
 */
export function planThreats(
  chart: Chart,
  levels: Readonly<Record<string, readonly DeepReadonly<LevelLine>[]>>,
  region: string,
  night: boolean,
  skyOf: (spotId: string) => string | null,
): Map<string, string> {
  const out = new Map<string, string>();
  for (const [id, lines] of Object.entries(levels)) {
    if (!chart.spots[id]?.known || AREAS[SPOTS[id].areaId].regionId !== region) continue;
    const text = threatText(lines, night, skyOf(id));
    if (text) out.set(id, text);
  }
  return out;
}

/** `next`, or `prev` itself when it holds the same entries, so a derived map does not change for nothing. */
export function stableThreats(prev: ReadonlyMap<string, string>, next: ReadonlyMap<string, string>): ReadonlyMap<string, string> {
  if (prev.size !== next.size) return next;
  for (const [id, text] of next) if (prev.get(id) !== text) return next;
  return prev;
}

/** How far a district's tint reaches from a pin of it, px, along either axis. */
const TINT_REACH = 130;

export function buildPlan(src: PlanSource, opts: PlanOptions): MapPlan {
  const { chart } = src;
  const nodes = mapNodes(chart, opts.region, opts.area);
  const frame = opts.tiled ? tiledFrame(opts.width) : diagramFrame(nodes.map((n) => n.spot.map!), opts.width, opts.height);
  const at = new Map(nodes.map((n) => [n.spot.id, frame.project(n.spot.map!)]));
  const known = new Map(nodes.map((n) => [n.spot.id, n.known]));
  const r = frame.pinR;
  const font = frame.font;

  // ---------- Roads and exits, from the roads the player can see ----------
  const ringed = new Set<string>();
  const drawn = chart.roads.filter((road) => at.has(road.a) && at.has(road.b));
  for (const road of drawn) {
    if (road.intoB) ringed.add(road.b);
    if (road.intoA) ringed.add(road.a);
  }
  const classes = roadClasses(drawn.map((d): [string, string] => [d.a, d.b]));
  const roads: PlanRoad[] = drawn.map((d, i) => {
    const a = at.get(d.a)!;
    const b = at.get(d.b)!;
    return {
      key: d.a < d.b ? `${d.a}|${d.b}` : `${d.b}|${d.a}`,
      a,
      b,
      from: d.a,
      to: d.b,
      cls: classes[i],
      ghost: !known.get(d.a) || !known.get(d.b),
      forced: d.intoA || d.intoB,
      head: d.oneWay ? arrowhead(a, b, r) : null,
      shut: d.shut ? { ...shutGap(a, b), terms: condsText(d.shut) } : null,
    };
  });
  const exitList: { from: string; to: string; label: string; offset: number }[] = [];
  for (const n of nodes) {
    if (!n.known) continue;
    let offset = 0;
    for (const e of chart.exits) if (e.from === n.spot.id) exitList.push({ from: e.from, to: e.to, label: e.region, offset: offset++ });
  }

  // ---------- Pins, with what stands on them ----------
  const taken: MapBox[] = [];
  const pinNodes: PlanNode[] = nodes.map((n) => {
    const p = at.get(n.spot.id)!;
    const feats = n.known ? shownFeatures(src, n.spot.id) : [];
    const shown = feats.slice(0, CHIPS_MAX);
    const extra = feats.length - shown.length;
    const cells = shown.length + (extra > 0 ? 1 : 0);
    const rowW = cells * CHIP + (cells - 1) * CHIP_GAP;
    const rowY = p.y - r - 3 - CHIP / 2;
    const chips: PlanChip[] = shown.map((f, i) => ({
      key: f.key,
      icon: f.icon,
      label: f.label,
      x: p.x - rowW / 2 + CHIP / 2 + i * (CHIP + CHIP_GAP),
      y: rowY,
    }));
    const more = extra > 0 ? { x: p.x - rowW / 2 + CHIP / 2 + shown.length * (CHIP + CHIP_GAP), y: rowY, n: extra } : null;
    const pointed = opts.target === `spot:${n.spot.id}`;
    const menace = !!chart.spots[n.spot.id]?.menace;
    const lift = cells > 0 ? CHIP + 3 : 0;
    return {
      id: n.spot.id,
      known: n.known,
      x: p.x,
      y: p.y,
      icon: n.known ? n.spot.icon : '❓',
      aria: n.known ? n.spot.name : 'Unexplored place',
      here: n.spot.id === src.here,
      pointed,
      ringed: menace || ringed.has(n.spot.id),
      menace,
      chips,
      more,
      label: null,
      arrow: pointed ? { x: p.x, y: p.y - r - 6 - lift } : null,
      menaceAt: { x: p.x - r * 0.85, y: p.y - r * 0.85 },
    };
  });

  // ---------- Region exits: right of the pin, left when that runs off the frame ----------
  const exits: PlanExit[] = exitList.map((e) => {
    const p = at.get(e.from)!;
    const text = `→ ${e.label}`;
    const w = textWidth(text, font);
    const right = p.x + r + 6 + w <= frame.w - 4;
    const x = right ? p.x + r + 6 : p.x - r - 6;
    const y = p.y - 3 + e.offset * (font + 4);
    const pointed = opts.target === `exit:${e.to}`;
    return {
      to: e.to,
      label: e.label,
      x,
      y,
      anchor: right ? 'start' : 'end',
      pointed,
      arrow: pointed ? { x: right ? x + 8 : x - 8, y: y - font - 3 } : null,
    };
  });

  // ---------- Names: every pin, or the pin underfoot and its neighbours in a narrow frame ----------
  const near = new Set<string>([opts.focus, ...chart.roads.flatMap((road) => (road.a === opts.focus ? [road.b] : road.b === opts.focus ? [road.a] : []))]);
  const labelled = frame.tiled || frame.w >= FULL_LABELS_MIN_W || opts.everyName ? null : near; // null: label every pin
  const textOf = (n: PlanNode) => ({ name: n.known ? SPOTS[n.id].name : '???', threat: src.threats.get(n.id) ?? null });
  const labelText = (n: PlanNode) => {
    const t = textOf(n);
    return t.threat ? `${t.name} · ${t.threat}` : t.name;
  };
  const boxOfNode = (n: PlanNode): MapBox[] => {
    const out: MapBox[] = [];
    const cells = n.chips.length + (n.more ? 1 : 0);
    if (cells > 0) {
      const w = cells * CHIP + (cells - 1) * CHIP_GAP;
      out.push({ x0: n.x - w / 2, x1: n.x + w / 2, y0: n.y - r - 3 - CHIP, y1: n.y - r - 3 });
    }
    if (n.menace) out.push({ x0: n.menaceAt.x - 8, x1: n.menaceAt.x + 8, y0: n.menaceAt.y - 8, y1: n.menaceAt.y + 8 });
    if (n.arrow) out.push({ x0: n.arrow.x - 8, x1: n.arrow.x + 8, y0: n.arrow.y - 14, y1: n.arrow.y + 2 });
    return out;
  };
  const exitBoxes = exits.map((e) => labelBox(`→ ${e.label}`, { x: e.x, y: e.y, anchor: e.anchor }, font));
  const pins: LabelPin[] = pinNodes
    .filter((n) => !labelled || labelled.has(n.id))
    .map((n) => {
      const avoid = boxOfNode(n);
      const lift = Math.max(0, ...avoid.filter((b) => b.y1 <= n.y - r).map((b) => n.y - r - b.y0));
      return { id: n.id, x: n.x, y: n.y, r, text: labelText(n), avoid, lift };
    });
  // Pins with no name still stand in the way of the names that are drawn.
  const bare = pinNodes.filter((n) => labelled && !labelled.has(n.id)).flatMap((n) => [pinBox(n, r), ...boxOfNode(n)]);
  const spots = placeLabels(pins, [...exitBoxes, ...bare], frame);
  for (const n of pinNodes) {
    const place = spots.get(n.id);
    if (!place) continue;
    n.label = { ...textOf(n), x: place.x, y: place.y, anchor: place.anchor };
    taken.push(labelBox(labelText(n), place, font));
  }
  for (const n of pinNodes) taken.push(pinBox(n, r), ...boxOfNode(n));
  taken.push(...exitBoxes);

  // ---------- Districts: a cell per known pin, named inside their own cells ----------
  const districts: PlanDistrict[] = [];
  const knownPins = pinNodes.filter((n) => n.known);
  const areaOf = (id: string) => SPOTS[id].areaId;
  const areas = [...new Set(knownPins.map((n) => areaOf(n.id)))];
  if (!frame.tiled && areas.length > 1) {
    const pts = knownPins.map((n) => ({ x: n.x, y: n.y }));
    const cellOf = pts.map((_, i) => voronoiCell(pts, i, frame.w, frame.h, TINT_REACH));
    const middle = {
      x: pts.reduce((s, p) => s + p.x, 0) / pts.length,
      y: pts.reduce((s, p) => s + p.y, 0) / pts.length,
    };
    for (const area of areas) {
      const idx = knownPins.map((n, i) => (areaOf(n.id) === area ? i : -1)).filter((i) => i >= 0);
      const cells = idx.map((i) => cellOf[i]).filter((c) => c.length > 2);
      const name = AREAS[area].name;
      // A district of one pin is named by that pin.
      const named = idx.length > 1 ? placeDistrictName(name.toUpperCase(), idx.map((i) => pts[i]), cells, middle, taken, frame) : null;
      districts.push({ area, tint: districtTint(area), cells, name: named });
    }
  }

  return {
    frame,
    ground: frame.tiled || !nodes.length ? null : groundFor(nodes[0].spot),
    districts,
    roads,
    exits,
    nodes: pinNodes,
    occupied: taken,
  };
}

// ---------- The route drawn over a plan ----------

export type LegState = 'preview' | 'done' | 'now' | 'todo';

/** One hop of a route: a road, or a ladder ride between two stops of a tower. */
export interface RouteLeg {
  from: string;
  to: string;
  ticks: number;
  ride: boolean;
}

export interface RouteDrawLeg {
  key: string;
  a: Pt;
  b: Pt;
  state: LegState;
  time: string;
  /** Where the time is written, clear of pins and names where it can be. */
  at: Pt;
}

/** A route as it lies on one plan: only the legs whose two ends are both on it. */
export interface RouteDraw {
  legs: RouteDrawLeg[];
  /** The ladder mark (7 x 14 px) on each pin a ride leaves from: its top-left corner. */
  ladders: Pt[];
  /** The travel marker on the leg under way. */
  marker: Pt | null;
}

export interface RouteProgress {
  /** The index of the leg under way; legs before it are done. */
  current: number;
  /** How far along that leg, 0 to 1. */
  fraction: number;
}

/**
 * Lays a route over a plan. Legs between two pins of the plan are drawn; a
 * ride leg draws no line and marks the pin it leaves from; a leg with an end
 * on another map or floor is not drawn. `time` writes a leg's time in text.
 */
export function buildRouteDraw(
  plan: MapPlan,
  legs: readonly RouteLeg[],
  time: (ticks: number) => string,
  progress: RouteProgress | null,
): RouteDraw {
  const pin = new Map(plan.nodes.map((n) => [n.id, { x: n.x, y: n.y }]));
  const font = 11;
  const out: RouteDraw = { legs: [], ladders: [], marker: null };
  const placed: MapBox[] = [];
  legs.forEach((leg, i) => {
    const a = pin.get(leg.from);
    const b = pin.get(leg.to);
    const state: LegState = !progress ? 'preview' : i < progress.current ? 'done' : i === progress.current ? 'now' : 'todo';
    if (leg.ride) {
      if (a) {
        // Above and right of the pin, clear of its icon.
        const mark = { x: a.x + plan.frame.pinR * 0.7, y: a.y - plan.frame.pinR * 0.7 - 14 };
        out.ladders.push(mark);
        if (state === 'now') out.marker = { x: mark.x + 3.5, y: mark.y + 7 };
      }
      return;
    }
    if (!a || !b) return;
    const text = time(leg.ticks);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    // Beside the road, far enough off that the text clears its width.
    const size = labelBox(text, { x: 0, y: 0, anchor: 'middle' }, font);
    const clear = 7 + (Math.abs(nx) * (size.x1 - size.x0)) / 2 + (Math.abs(ny) * (size.y1 - size.y0)) / 2;
    let best: { at: Pt; cost: number } | null = null;
    search: for (const extra of [0, 10]) {
      for (const t of [0.5, 0.38, 0.62, 0.28, 0.72]) {
        for (const side of [1, -1]) {
          const off = (clear + extra) * side;
          const at = { x: a.x + dx * t + nx * off, y: a.y + dy * t + ny * off + font * 0.35 };
          const box = labelBox(text, { ...at, anchor: 'middle' }, font);
          const cost = [...plan.occupied, ...placed].reduce((s, o) => {
            const w = Math.min(box.x1, o.x1) - Math.max(box.x0, o.x0);
            const h = Math.min(box.y1, o.y1) - Math.max(box.y0, o.y0);
            return s + (w > 0 && h > 0 ? w * h : 0);
          }, 0);
          if (!best || cost < best.cost) best = { at, cost };
          if (cost === 0) break search;
        }
      }
    }
    const at = best!.at;
    placed.push(labelBox(text, { ...at, anchor: 'middle' }, font));
    out.legs.push({ key: `${leg.from}>${leg.to}`, a, b, state, time: text, at });
    if (state === 'now' && progress) out.marker = { x: a.x + dx * progress.fraction, y: a.y + dy * progress.fraction };
  });
  return out;
}
