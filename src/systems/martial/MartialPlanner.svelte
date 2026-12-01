<script lang="ts">
  import { send, viewOf } from '../../ui/game.svelte';
  import combat, { moveActive } from '../combat';
  import EntryConfig from '../combat/EntryConfig.svelte';
  import { slotTarget, tuned } from '../combat/rotationText';
  import { describeCondition } from '../../ui/triggerPicker';
  import { ink } from '../../ui/ink';
  import items, { condsText, itemDefOf } from '../items';
  import martial, {
    entryPositions,
    exitOf,
    NO_RUNES,
    setSlotted,
    TECHNIQUE_LIST,
    TECHNIQUES,
    techniquesForFamilies,
    WEAPON_FAMILIES,
    type TechniqueDef,
  } from './index';
  import { plannerPrefs } from './plannerPrefs.svelte';

  /**
   * The position-graph planner: the plan arranged on the graph instead of in
   * a list. Positions are nodes, each technique an edge from its entry
   * positions to its exit. A map, never a script: the edges only show which
   * moves leave you where others start; on each swing the first eligible
   * move in the plan fires. Port of the old `MartialPlanner.svelte` (UI port
   * U6), on the Combat panel under the Active Skills list, as in the old.
   *
   * A click on a move (its edge, its chip or its row) or on a position holds
   * it on the graph and in the caption until the next click (the old also
   * showed it on hover; nothing here opens on hover). A mouse drags a plan
   * row; the order is the rotation's, moved as the Active Skills list moves
   * it (`combat/move-active`).
   *
   * A plan row's ⚙, or a double click on it, opens the move's window
   * (`EntryConfig.svelte`, UI port U7). Not here: the grip that picks a row
   * up for a finger, and its arrows (the phone, U10).
   */
  const mart = $derived(viewOf(martial));
  const fight = $derived(viewOf(combat));
  const worn = $derived(viewOf(items));

  const uid = $props.id();
  const PREFIX = 'technique:';
  const ANY_COLOR = '#6b7280';

  // ---- geometry: the five universal positions have fixed seats, anything content adds sits after them ----
  const SEATING = ['neutral', 'coiled', 'off_balance', 'guarded', 'extended'];
  const ringIds = $derived.by(() => {
    const known = new Set(mart.positions.map((p) => p.id));
    return [...SEATING.filter((id) => known.has(id)), ...[...known].filter((id) => !SEATING.includes(id))];
  });
  const posOf = (id: string) => mart.positions.find((p) => p.id === id);
  /** A position's colour as the theme draws it (the old `ink()`). */
  const colorOf = (id: string): string => ink(posOf(id)?.color ?? ANY_COLOR);
  const anyColor = ink(ANY_COLOR);
  const posName = (id: string): string => posOf(id)?.name ?? id;

  const VIEW_W = 480;
  const VIEW_H = 430;
  const CX = 240;
  const CY = 206;
  const RING = 112;
  const NODE_R = 27;
  /** The reflexes that enter from anywhere orbit outside the graph. */
  const REFLEX_RING = 186;
  const CHIP_R = 13;
  const CHIP_HIT = 20;
  const REFLEX_FAN = 0.22;
  const HEAD_GAP = 9;
  /** A to B and B to A bow to opposite sides; parallel edges fan out. */
  const BOW = 17;
  const LANE_STEP = 15;

  interface Seat {
    x: number;
    y: number;
    a: number;
  }

  const NODE_AT = $derived.by(() => {
    const seats: Record<string, Seat> = {};
    ringIds.forEach((id, i) => {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / ringIds.length;
      seats[id] = { x: CX + RING * Math.cos(a), y: CY + RING * Math.sin(a), a };
    });
    return seats;
  });

  function toward(p: { x: number; y: number }, q: { x: number; y: number }, dist: number) {
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    return { x: p.x + (dx / len) * dist, y: p.y + (dy / len) * dist };
  }

  function arcPath(a: Seat, b: Seat, lane: number, lanes: number): string {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    // Always bow to the left of travel, so the two directions of a pair split.
    const nx = dy / len;
    const ny = -dx / len;
    const off = BOW + (lane - (lanes - 1) / 2) * LANE_STEP;
    const c = { x: (a.x + b.x) / 2 + nx * off, y: (a.y + b.y) / 2 + ny * off };
    const s = toward(a, c, NODE_R);
    const e = toward(b, c, NODE_R + HEAD_GAP);
    return `M ${s.x.toFixed(1)} ${s.y.toFixed(1)} Q ${c.x.toFixed(1)} ${c.y.toFixed(1)} ${e.x.toFixed(1)} ${e.y.toFixed(1)}`;
  }

  /** A technique that exits where it entered: a loop. */
  function loopPath(n: Seat, lane: number): string {
    const ox = Math.cos(n.a);
    const oy = Math.sin(n.a);
    const px = -oy;
    const py = ox;
    const reach = (1.6 + lane * 0.5) * NODE_R;
    const at = (o: number, p: number) => ({ x: n.x + ox * o + px * p, y: n.y + oy * o + py * p });
    const s = at(NODE_R * 0.5, NODE_R * 0.87);
    const e = at(NODE_R * 0.5, -NODE_R * 0.87);
    const c1 = at(reach, NODE_R * 1.5);
    const c2 = at(reach, -NODE_R * 1.5);
    return `M ${s.x.toFixed(1)} ${s.y.toFixed(1)} C ${c1.x.toFixed(1)} ${c1.y.toFixed(1)} ${c2.x.toFixed(1)} ${c2.y.toFixed(1)} ${e.x.toFixed(1)} ${e.y.toFixed(1)}`;
  }

  // ---- what the graph shows ----

  const rowOf = (id: string) => mart.known.find((t) => t.id === id);

  /** Techniques in the rotation now, in the order they are considered: known and not benched. */
  const planned = $derived(
    fight.actives
      .filter((id) => id.startsWith(PREFIX))
      .map((id) => TECHNIQUES[id.slice(PREFIX.length)])
      .filter((t): t is TechniqueDef => !!t && !!rowOf(t.id)?.slotted),
  );

  /**
   * What the selected weapon groups would put on the graph, plus the moves of
   * no family. Anything in the plan is added back even if its group is not
   * selected: the filter narrows what you consider, never what you fight with.
   */
  const pool = $derived.by(() => {
    const byFamily = techniquesForFamilies(plannerPrefs.families);
    const seen = new Set(byFamily.map((t) => t.id));
    return [...byFamily, ...planned.filter((t) => !seen.has(t.id))];
  });

  interface Edge {
    technique: TechniqueDef;
    from: string | null;
    to: string;
  }

  /**
   * The pool's edges. A known technique's are the view's (mastery, the chosen
   * fork and runes folded in); an unknown one's are as declared. The old
   * `positionGraph` over the pool.
   */
  const edges = $derived.by((): Edge[] => {
    const out: Edge[] = [];
    for (const def of pool) {
      if (rowOf(def.id)) {
        for (const e of mart.edges) if (e.technique === def.id) out.push({ technique: def, from: e.from, to: e.to });
        continue;
      }
      const to = exitOf(def, undefined, NO_RUNES);
      const from = entryPositions(def, undefined);
      if (from === 'any') out.push({ technique: def, from: null, to });
      else for (const p of from) out.push({ technique: def, from: p, to });
    }
    return out;
  });
  const posEdges = $derived(edges.filter((e) => e.from !== null));
  const reflexEdges = $derived(edges.filter((e) => e.from === null));

  const slotCap = $derived(mart.slots.cap);
  const slotsFull = $derived(planned.length >= slotCap);

  type PlanState = 'planned' | 'benched' | 'locked';

  /** In the rotation, held back, or not yet known. */
  function planStateOf(t: TechniqueDef): PlanState {
    const row = rowOf(t.id);
    if (!row) return 'locked';
    return row.slotted ? 'planned' : 'benched';
  }

  /** The name a known move goes by now (its mastery, fork and runes), else its own. */
  const nameOf = (t: TechniqueDef): string => rowOf(t.id)?.name ?? t.name;
  const fromOf = (t: TechniqueDef): readonly string[] | 'any' => rowOf(t.id)?.from ?? entryPositions(t, undefined);
  const exitOfMove = (t: TechniqueDef): string => rowOf(t.id)?.to ?? exitOf(t, undefined, NO_RUNES);

  const drawn = $derived.by(() => {
    const total = new Map<string, number>();
    for (const e of posEdges) {
      const k = `${e.from}>${e.to}`;
      total.set(k, (total.get(k) ?? 0) + 1);
    }
    const used = new Map<string, number>();
    const out: { edge: Edge; key: string; d: string; stroke: string }[] = [];
    for (const e of posEdges) {
      const a = NODE_AT[e.from!];
      const b = NODE_AT[e.to];
      if (!a || !b) continue; // a position the ring does not seat
      const k = `${e.from}>${e.to}`;
      const lane = used.get(k) ?? 0;
      used.set(k, lane + 1);
      out.push({
        edge: e,
        key: `${e.technique.id}:${e.from}`,
        d: e.from === e.to ? loopPath(a, lane) : arcPath(a, b, lane, total.get(k)!),
        // A loop's two ends share a colour, so a gradient would not show.
        stroke: e.from === e.to ? colorOf(e.to) : `url(#${uid}-grad-${e.from}-${e.to})`,
      });
    }
    return out;
  });

  /** One gradient per ordered pair: an edge enters on its entry's colour and leaves on its exit's. */
  const gradients = $derived.by(() => {
    const seen = new Map<string, { key: string; a: Seat; b: Seat; from: string; to: string }>();
    for (const e of posEdges) {
      if (e.from === e.to) continue;
      const key = `${e.from}-${e.to}`;
      const a = NODE_AT[e.from!];
      const b = NODE_AT[e.to];
      if (!a || !b || seen.has(key)) continue;
      seen.set(key, { key, a, b, from: e.from!, to: e.to });
    }
    return [...seen.values()];
  });

  /** Reflexes answer from wherever the fight left you: they orbit and point at where they leave you. */
  const reflexChips = $derived.by(() => {
    const byExit = new Map<string, Edge[]>();
    for (const e of reflexEdges) {
      const list = byExit.get(e.to) ?? [];
      list.push(e);
      byExit.set(e.to, list);
    }
    const out: { edge: Edge; x: number; y: number; d: string; node: Seat }[] = [];
    for (const [exit, list] of byExit) {
      const node = NODE_AT[exit];
      if (!node) continue;
      list.forEach((e, i) => {
        const a = node.a + (i - (list.length - 1) / 2) * REFLEX_FAN;
        const at = { x: CX + REFLEX_RING * Math.cos(a), y: CY + REFLEX_RING * Math.sin(a) };
        const s = toward(at, node, CHIP_R + 3);
        const t = toward(node, at, NODE_R + HEAD_GAP);
        out.push({ edge: e, x: at.x, y: at.y, node, d: `M ${s.x.toFixed(1)} ${s.y.toFixed(1)} L ${t.x.toFixed(1)} ${t.y.toFixed(1)}` });
      });
    }
    return out;
  });

  // ---- a click holds a move or a position ----

  let pinned = $state<string | null>(null);
  let pinnedNode = $state<string | null>(null);
  const hotDef = $derived(pinned ? (TECHNIQUES[pinned] ?? null) : null);

  function pin(id: string): void {
    pinned = pinned === id ? null : id;
    pinnedNode = null;
  }

  function pinNode(id: string): void {
    pinnedNode = pinnedNode === id ? null : id;
    pinned = null;
  }

  function stateWords(t: TechniqueDef): string {
    const st = planStateOf(t);
    return st === 'planned' ? 'in your plan' : st === 'benched' ? 'known, benched' : 'not yet learned';
  }

  /** The player's own conditions on a move, in words, or null. The old `overlayOf` named the event by its id. */
  function overlayOf(t: TechniqueDef): string | null {
    const trigger = fight.triggers[`${PREFIX}${t.id}`];
    if (!trigger || !tuned(trigger)) return null;
    return [...(trigger.event ? [trigger.event] : []), ...(trigger.conditions ?? []).map((c) => describeCondition(c))].join(' · ');
  }

  // ---- configuring one move ----
  // The graph is where the detail lives: a double click on a plan row (or its ⚙)
  // opens the move's window: reflex, positions, mastery, and the conditions
  // that narrow when it fires (`EntryConfig.svelte`, UI port U7).
  let configId = $state<string | null>(null);

  /** The caption's one line: the held move or position, or how to hold one. */
  const caption = $derived.by(() => {
    if (hotDef) {
      const from = fromOf(hotDef);
      const names = from === 'any' ? 'anywhere' : from.map(posName).join(' or ');
      const conditions = overlayOf(hotDef);
      return `${hotDef.icon} ${nameOf(hotDef)}: ${names} to ${posName(exitOfMove(hotDef))}. ${stateWords(hotDef)}.${conditions ? ` Conditions: ${conditions}.` : ''}`;
    }
    if (pinnedNode) {
      const p = posOf(pinnedNode);
      return p ? `${p.icon} ${p.name}: ${p.desc}` : '';
    }
    return 'Tap a move or a position on the graph, or a move in the plan, to read it.';
  });
  const hotEntry = $derived.by(() => {
    if (!hotDef) return new Set<string>();
    const from = fromOf(hotDef);
    return new Set<string>(from === 'any' ? [] : from);
  });
  const hotExit = $derived(hotDef ? exitOfMove(hotDef) : null);

  // ---- commands: adding takes a known move off the bench; the group filter is a view and equips nothing ----

  let openFamily = $state<string | null>(null);

  function addToPlan(t: TechniqueDef): void {
    if (!rowOf(t.id)) return;
    send(setSlotted({ technique: t.id, on: true }));
    openFamily = null;
  }

  function discard(t: TechniqueDef): void {
    send(setSlotted({ technique: t.id, on: false }));
  }

  function toggleFamily(id: string): void {
    const at = plannerPrefs.families.indexOf(id);
    if (at >= 0) plannerPrefs.families.splice(at, 1);
    else plannerPrefs.families.push(id);
  }

  /** The filter from what is in hand: every worn piece's tags, and "unarmed" with no weapon (the old `equippedTags`). */
  function selectHeld(): void {
    const held = new Set<string>();
    for (const s of worn.slots) if (s.item) for (const t of itemDefOf(s.item)?.tags ?? []) held.add(t);
    if (!worn.slots.some((s) => s.slot === 'weapon' && s.item)) held.add('unarmed');
    plannerPrefs.families = WEAPON_FAMILIES.filter((f) => held.has(f.id)).map((f) => f.id);
  }

  const familyTechniques = (id: string): TechniqueDef[] => TECHNIQUE_LIST.filter((t) => t.family === id);

  // ---- arranging: a drag writes the whole order, as the Active Skills list does ----

  let dragging = $state<string | null>(null);
  let dropTarget = $state<string | null>(null);
  const plannedIds = $derived(planned.map((t) => `${PREFIX}${t.id}`));

  /** Put the dragged row before `beforeId`, or last when null. */
  function onDrop(beforeId: string | null): void {
    if (dragging) {
      const slot = beforeId === null ? plannedIds.length : plannedIds.indexOf(beforeId);
      const target = slotTarget(plannedIds, dragging, slot);
      // The old `moveSkillTo` (`combat/move-active`): an id the plan does not draw keeps its place.
      if (target !== undefined) send(moveActive({ id: dragging, before: target }));
    }
    dragging = null;
    dropTarget = null;
  }

  /** A press outside the open roster and its group's buttons closes it; so does Escape. */
  function outside(e: PointerEvent): void {
    if (openFamily === null) return;
    const inside = e.target instanceof Element && e.target.closest('[data-roster="open"]');
    if (!inside) openFamily = null;
  }
</script>

<svelte:window
  onpointerdown={outside}
  onkeydown={(e) => {
    if (e.key === 'Escape' && openFamily !== null) openFamily = null;
  }}
/>

<section class="planner" aria-label="Position Planner">
  <button type="button" class="planner-toggle" aria-expanded={plannerPrefs.open} onclick={() => (plannerPrefs.open = !plannerPrefs.open)}>
    {plannerPrefs.open ? '▾' : '▸'} 🕸️ Position Planner
    <span class="dim small">— your loadout, drawn on the graph</span>
  </button>

  {#if plannerPrefs.open}
    <!-- Weapon groups: a lens, not a loadout. Picking one shows what that family would put on the graph; it equips and grants nothing. -->
    <div class="families" data-testid="planner-families">
      <span class="dim small">Weapon groups:</span>
      {#each WEAPON_FAMILIES as f (f.id)}
        {@const on = plannerPrefs.families.includes(f.id)}
        <span class="fam-wrap" data-roster={openFamily === f.id ? 'open' : null}>
          <button
            type="button"
            class="fam"
            class:on
            aria-pressed={on}
            title="Select to filter · double-click or the ▾ beside it lists {f.name} techniques"
            onclick={() => toggleFamily(f.id)}
            ondblclick={() => (openFamily = openFamily === f.id ? null : f.id)}
          >
            {f.icon} {f.name}
          </button>
          <button
            type="button"
            class="fam-more"
            aria-label="List {f.name} techniques"
            aria-expanded={openFamily === f.id}
            onclick={() => (openFamily = openFamily === f.id ? null : f.id)}>▾</button
          >

          {#if openFamily === f.id}
            <!-- The family's whole roster. Known moves can join the plan; unknown ones show what makes you eligible, never how close a counter is. -->
            <div class="drop" data-testid="planner-roster">
              <div class="drop-head small">{f.icon} {f.name} techniques</div>
              {#each familyTechniques(f.id) as t (t.id)}
                {@const st = planStateOf(t)}
                <div class="drop-row" class:locked={st === 'locked'}>
                  <button type="button" class="drop-name" aria-pressed={pinned === t.id} onclick={() => pin(t.id)}>{t.icon} {nameOf(t)}</button>
                  {#if st === 'locked'}
                    <span class="dim small">🔒 {condsText(t.unlock as never) || 'not yet known'}</span>
                  {:else if st === 'planned'}
                    <span class="small in-plan">in plan</span>
                  {:else}
                    <button
                      type="button"
                      class="tiny"
                      disabled={slotsFull}
                      title={slotsFull ? `All ${slotCap} technique slots are in use. Discard a technique first.` : ''}
                      onclick={() => addToPlan(t)}>+ Add</button
                    >
                  {/if}
                </div>
              {:else}
                <div class="dim small drop-row">No techniques for this group yet.</div>
              {/each}
            </div>
          {/if}
        </span>
      {/each}
      <button type="button" class="tiny held" onclick={selectHeld}>⚔ What I'm holding</button>
      <button type="button" class="tiny" disabled={plannerPrefs.families.length === 0} onclick={() => (plannerPrefs.families = [])}>Clear</button>
    </div>

    <div class="board">
      <div class="graph-wrap">
        <svg viewBox="0 0 {VIEW_W} {VIEW_H}" class="graph" aria-label="Position graph" data-testid="position-graph">
          <defs>
            {#each ringIds as id (id)}
              <marker id="{uid}-arrow-{id}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                <path d="M 0 0 L 8 4 L 0 8 z" fill={colorOf(id)} />
              </marker>
            {/each}
            {#each gradients as g (g.key)}
              <linearGradient id="{uid}-grad-{g.key}" gradientUnits="userSpaceOnUse" x1={g.a.x} y1={g.a.y} x2={g.b.x} y2={g.b.y}>
                <stop offset="0%" stop-color={colorOf(g.from)} />
                <stop offset="100%" stop-color={colorOf(g.to)} />
              </linearGradient>
            {/each}
            {#each reflexChips as c (c.edge.technique.id)}
              <linearGradient id="{uid}-any-{c.edge.technique.id}" gradientUnits="userSpaceOnUse" x1={c.x} y1={c.y} x2={c.node.x} y2={c.node.y}>
                <stop offset="0%" stop-color={anyColor} />
                <stop offset="100%" stop-color={colorOf(c.edge.to)} />
              </linearGradient>
            {/each}
          </defs>

          <!-- The reflex orbit: everything on it fires from anywhere. -->
          {#if reflexChips.length > 0}
            <circle cx={CX} cy={CY} r={REFLEX_RING} class="orbit" />
          {/if}

          {#each drawn as e (e.key)}
            {@const st = planStateOf(e.edge.technique)}
            <path class="edge {st}" class:hot={pinned === e.edge.technique.id} d={e.d} stroke={e.stroke} marker-end="url(#{uid}-arrow-{e.edge.to})">
              <title>{nameOf(e.edge.technique)}: {posName(e.edge.from!)} → {posName(e.edge.to)}</title>
            </path>
            <!-- The same stroke, wide and unpainted: a 2 px edge is hard to hit. -->
            <path class="edge-hit" d={e.d} role="presentation" onclick={() => pin(e.edge.technique.id)} />
          {/each}

          {#each reflexChips as c (c.edge.technique.id)}
            {@const st = planStateOf(c.edge.technique)}
            {@const on = pinned === c.edge.technique.id}
            <g class="reflex {st}" class:hot={on} role="presentation" onclick={() => pin(c.edge.technique.id)}>
              <path class="edge any {st}" class:hot={on} d={c.d} stroke="url(#{uid}-any-{c.edge.technique.id})" marker-end="url(#{uid}-arrow-{c.edge.to})" />
              <circle cx={c.x} cy={c.y} r={CHIP_HIT} class="chip-hit" />
              <circle cx={c.x} cy={c.y} r={CHIP_R} class="chip" />
              <text x={c.x} y={c.y + 4} text-anchor="middle" class="chip-icon">{c.edge.technique.icon}</text>
              <title>{nameOf(c.edge.technique)}: from anywhere → {posName(c.edge.to)}</title>
            </g>
          {/each}

          {#each ringIds as id (id)}
            {@const p = posOf(id)!}
            {@const n = NODE_AT[id]}
            {@const isEntry = hotEntry.has(id)}
            {@const isExit = hotExit === id}
            <g class="node" class:entry={isEntry} class:exit={isExit} class:held={pinnedNode === id} style:--pc={ink(p.color)} role="presentation" onclick={() => pinNode(id)}>
              {#if isEntry}
                <!-- Pulses inward: where the move has to find you. -->
                <circle cx={n.x} cy={n.y} r={NODE_R} class="pulse in" />
              {/if}
              {#if isExit}
                <!-- Pulses outward: where the move throws you. -->
                <circle cx={n.x} cy={n.y} r={NODE_R} class="pulse out" />
              {/if}
              <circle cx={n.x} cy={n.y} r={NODE_R} class="disc" />
              <text x={n.x} y={n.y + 2} text-anchor="middle" class="node-icon">{p.icon}</text>
              <text x={n.x} y={n.y + NODE_R + 15} text-anchor="middle" class="node-name">{p.name}</text>
              <title>{p.name} — {p.desc}</title>
            </g>
          {/each}
        </svg>

        <!-- One line, always drawn and of a fixed height, so the board does not change size as a move is held. -->
        <p class="small caption" data-testid="planner-caption">{caption}</p>
        <p class="dim small legend">
          <b class="k planned">━</b> in your plan · <b class="k benched">╌</b> known, benched · <b class="k locked">╌</b> not yet learned · the outer
          ring answers from anywhere.
        </p>
        <p class="dim small directive">
          The graph only shows which moves leave you in a position where other moves start. It is not a sequence: on each swing, the first
          eligible move in the plan fires.
        </p>
      </div>

      <!-- The plan itself. Order is priority: the first eligible wins the swing. -->
      <div class="plan">
        <h4>
          In the plan
          <span class="small" class:full={slotsFull}>{planned.length}/{slotCap} slots</span>
          <span class="dim small">— priority: top first · ⚙ configures</span>
        </h4>
        {#if planned.length === 0}
          <p class="dim small">Nothing in the rotation. Open a weapon group above (▾ beside its name) and add what you know.</p>
        {:else}
          <div class="plan-list" role="list" ondragover={(e) => e.preventDefault()} ondrop={() => onDrop(null)} data-testid="plan-list">
            {#each planned as t (t.id)}
              {@const id = `${PREFIX}${t.id}`}
              {@const from = fromOf(t)}
              {@const exit = exitOfMove(t)}
              {@const overlay = overlayOf(t)}
              <div
                class="plan-row"
                class:dragging={dragging === id}
                class:drop-before={dropTarget === id && dragging !== id}
                class:hot={pinned === t.id}
                role="listitem"
                draggable="true"
                ondragstart={() => (dragging = id)}
                ondragend={() => {
                  dragging = null;
                  dropTarget = null;
                }}
                ondragover={(e) => {
                  e.preventDefault();
                  dropTarget = id;
                }}
                ondragleave={() => {
                  if (dropTarget === id) dropTarget = null;
                }}
                ondrop={(e) => {
                  e.stopPropagation();
                  onDrop(id);
                }}
              >
                <!-- A click on the move holds it on the graph. -->
                <button type="button" class="plan-main" aria-pressed={pinned === t.id} onclick={() => pin(t.id)} ondblclick={() => (configId = id)}>
                  <span class="plan-name">
                    {t.icon}
                    {nameOf(t)}
                    {#if overlay}<span class="tuned" title="Your conditions: {overlay}">⚡</span>{/if}
                  </span>
                  <span class="flow small">
                    {#if from === 'any'}
                      <span class="pos-pill" style:--pc={anyColor}>any</span>
                    {:else}
                      {#each from as p (p)}<span class="pos-pill" style:--pc={colorOf(p)}>{posOf(p)?.icon ?? p}</span>{/each}
                    {/if}
                    <span class="dim">→</span>
                    <span class="pos-pill" style:--pc={colorOf(exit)}>{posOf(exit)?.icon ?? exit}</span>
                  </span>
                </button>
                <button type="button" class="tiny cog" aria-label="Configure {t.name}" title="When should this fire?" onclick={() => (configId = id)}>⚙</button>
                <button
                  type="button"
                  class="tiny x"
                  aria-label="Discard {t.name} from the plan"
                  title="Bench it — keeps its reps, leaves the rotation"
                  onclick={() => discard(t)}>✕</button
                >
              </div>
            {/each}
          </div>
        {/if}
      </div>
    </div>
  {/if}
</section>

{#if configId}<EntryConfig id={configId} onclose={() => (configId = null)} />{/if}

<style>
  .planner {
    container-type: inline-size;
    padding: var(--space-3);
    border: var(--border);
    border-radius: var(--radius);
    background: var(--color-surface);
  }

  .planner-toggle {
    width: 100%;
    padding: 2px 0;
    border: none;
    background: none;
    color: var(--color-text);
    font: inherit;
    font-weight: 600;
    text-align: left;
    cursor: pointer;
  }

  .families {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 6px;
    margin: var(--space-2) 0;
  }

  .fam-wrap {
    position: relative;
    display: inline-flex;
  }

  .fam,
  .fam-more,
  .tiny {
    min-height: 1.7rem;
    padding: 0 8px;
    border: 1px solid var(--edge);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    font-size: var(--text-sm);
    cursor: pointer;
  }

  .fam {
    border-radius: var(--radius) 0 0 var(--radius);
  }

  .fam-more {
    padding: 0 5px;
    border-left: none;
    border-radius: 0 var(--radius) var(--radius) 0;
  }

  .tiny {
    border-radius: var(--radius);
  }

  .tiny:disabled {
    border-style: dashed;
    border-color: var(--text-off);
    background: transparent;
    color: var(--text-off);
    cursor: not-allowed;
    filter: grayscale(1);
    opacity: 1;
  }

  .fam.on {
    border-color: var(--color-accent);
    background: color-mix(in srgb, var(--color-accent) 22%, var(--color-surface-raised));
  }

  /* The roster: absolutely placed, so opening it moves nothing. */
  .drop {
    position: absolute;
    top: calc(100% + 4px);
    left: 0;
    z-index: 20;
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 260px;
    max-height: min(320px, 46vh);
    overflow-y: auto;
    padding: 6px;
    border: var(--border);
    border-radius: var(--radius);
    background: var(--color-surface);
    box-shadow: var(--shadow);
  }

  .drop-head {
    padding-bottom: 4px;
    font-weight: 600;
  }

  .drop-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
  }

  .drop-row.locked .drop-name {
    opacity: 0.55;
  }

  .drop-name {
    padding: 2px 4px;
    border: none;
    background: none;
    color: var(--color-text);
    font: inherit;
    font-size: var(--text-sm);
    text-align: left;
    white-space: nowrap;
    cursor: pointer;
  }

  .in-plan {
    color: var(--color-ok);
  }

  .board {
    display: grid;
    grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
    align-items: start;
    gap: var(--space-3);
  }

  @container (max-width: 640px) {
    .board {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  .graph {
    display: block;
    width: 100%;
    aspect-ratio: 480 / 430;
  }

  .orbit {
    fill: none;
    stroke: var(--color-border);
    stroke-dasharray: 3 5;
  }

  .edge {
    fill: none;
    stroke-width: 2.4;
    pointer-events: none;
  }

  .edge.benched,
  .edge.locked {
    stroke-dasharray: 5 4;
  }

  .edge.benched {
    opacity: 0.6;
  }

  .edge.locked {
    opacity: 0.28;
  }

  .edge.hot {
    stroke-width: 4;
    opacity: 1;
  }

  /* A move's stroke, wide and unpainted, over the visible one: the hit area. */
  .edge-hit {
    fill: none;
    stroke: transparent;
    stroke-width: 22;
    stroke-linecap: round;
    pointer-events: stroke;
    cursor: pointer;
  }

  .reflex {
    cursor: pointer;
  }

  .reflex.locked {
    opacity: 0.4;
  }

  .chip-hit {
    fill: transparent;
    cursor: pointer;
  }

  .chip {
    fill: var(--color-surface-raised);
    stroke: var(--color-border);
  }

  .reflex.hot .chip {
    stroke: var(--color-accent);
    stroke-width: 2;
  }

  .chip-icon {
    font-size: 13px;
    pointer-events: none;
  }

  .node {
    cursor: pointer;
  }

  .disc {
    fill: color-mix(in srgb, var(--pc) 22%, var(--color-surface));
    stroke: var(--pc);
    stroke-width: 2;
  }

  .node.held .disc {
    stroke-width: 3.5;
  }

  .node-icon {
    font-size: 18px;
    dominant-baseline: middle;
    pointer-events: none;
  }

  .node-name {
    fill: var(--color-text);
    font-size: 12px;
    pointer-events: none;
  }

  .pulse {
    fill: none;
    stroke: var(--pc);
    stroke-width: 2;
    transform-box: fill-box;
    transform-origin: center;
    pointer-events: none;
  }

  .pulse.in {
    animation: pulse-in 1.3s ease-in infinite;
  }

  .pulse.out {
    animation: pulse-out 1.3s ease-out infinite;
  }

  @keyframes pulse-in {
    from {
      opacity: 0;
      transform: scale(1.7);
    }
    to {
      opacity: 0.9;
      transform: scale(1);
    }
  }

  @keyframes pulse-out {
    from {
      opacity: 0.9;
      transform: scale(1);
    }
    to {
      opacity: 0;
      transform: scale(1.7);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .pulse.in,
    .pulse.out {
      animation: none;
    }
  }

  /* Two lines reserved: the held move's caption changes, the board's height does not. */
  .caption {
    height: 2.8em;
    margin: var(--space-1) 0 0;
    overflow: hidden;
    line-height: 1.4em;
  }

  .legend,
  .directive {
    margin: var(--space-1) 0 0;
  }

  .k {
    font-weight: 700;
  }

  .k.planned {
    color: var(--color-accent);
  }

  .k.benched {
    opacity: 0.6;
  }

  .k.locked {
    opacity: 0.3;
  }

  .plan h4 {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--space-2);
    margin: 0 0 var(--space-2);
    font-size: var(--text-md);
  }

  .full {
    color: var(--color-danger);
  }

  .plan-list {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .plan-row {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 2px 4px;
    border: var(--border);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    cursor: grab;
  }

  .plan-row.hot {
    border-color: var(--color-accent);
  }

  .plan-row.dragging {
    opacity: 0.4;
  }

  .plan-row.drop-before {
    box-shadow: 0 -3px 0 0 var(--color-accent);
  }

  .plan-main {
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    min-width: 0;
    padding: 2px 4px;
    border: none;
    background: none;
    color: var(--color-text);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .plan-name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .tuned {
    color: var(--color-warn);
  }

  .flow {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: 2px;
  }

  .pos-pill {
    padding: 0 5px;
    border: 1px solid color-mix(in srgb, var(--pc) 70%, transparent);
    border-radius: var(--radius-pill);
    background: color-mix(in srgb, var(--pc) 18%, transparent);
  }

  .x,
  .cog {
    flex: none;
  }

  .small {
    font-size: var(--text-sm);
  }

  .dim {
    color: var(--color-text-dim);
  }

  /* The focus ring (the old shared cue; docs/UI.md, U9b). */
  button:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  /* A box that scrolls is a tab stop when it holds no control (Chromium): its
     focus ring sits inside it (docs/UI.md, U9b). */
  .drop:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-inset);
  }
</style>
