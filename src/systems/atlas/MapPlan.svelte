<script lang="ts">
  import { districtFont, ROAD_WIDTH } from './geom';
  import { CHIP, type MapPlan, type RouteDraw } from './plan';

  /**
   * The surveyed plan drawn. MapCard owns the state; this draws a MapPlan and
   * a route over it and reports clicks. One viewBox unit is one CSS pixel, so
   * every size below is a real size. Nothing opens on hover: what the old
   * build put in hover titles is in each element's accessible name and in the
   * click card. Port of the old `ui/MapPlan.svelte`.
   */
  let {
    plan,
    route = null,
    stuck,
    selected = null,
    onpick,
    onexit,
  }: {
    plan: MapPlan;
    route?: RouteDraw | null;
    /** Travelling, recovering or in a forced fight: an exit label cannot be walked to. */
    stuck: boolean;
    /** The pin whose card is open. */
    selected?: string | null;
    /** A click, Enter or Space on a pin; `pin` is the pin's own element, which the card stands beside. */
    onpick: (id: string, pin: Element) => void;
    /** A click, Enter or Space on a region exit label: it walks, and has no card. */
    onexit: (id: string) => void;
  } = $props();

  const f = $derived(plan.frame);
  /** Enter and Space press a button; Space must not also scroll the page. */
  const pressed = (ev: KeyboardEvent) => {
    if (ev.key !== 'Enter' && ev.key !== ' ') return false;
    ev.preventDefault();
    return true;
  };
  const poly = (pts: { x: number; y: number }[]) => pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  /**
   * A finger's target for each pin (a coarse pointer only, see `.hit` below): up
   * to 44 px across, and never reaching past halfway to the nearest other pin, so
   * two close pins keep a target each. Never smaller than the pin itself.
   */
  const hitR = $derived.by(() => {
    const out = new Map<string, number>();
    for (const a of plan.nodes) {
      let near = Infinity;
      for (const b of plan.nodes) if (b !== a) near = Math.min(near, Math.hypot(a.x - b.x, a.y - b.y));
      out.set(a.id, Math.max(f.pinR, Math.min(22, near / 2 - 1)));
    }
    return out;
  });

  /** The box behind an exit label that a finger can hit: the label's width, estimated, and 36 px of height. */
  function exitHit(exit: { x: number; y: number; anchor: string; label: string }) {
    const w = (exit.label.length + 2) * f.font * 0.62 + 16;
    const x = exit.anchor === 'end' ? exit.x - w + 8 : exit.anchor === 'middle' ? exit.x - w / 2 : exit.x - 8;
    return { x, y: exit.y - f.font - 8, w, h: 36 };
  }
</script>

<svg
  viewBox="0 0 {f.w} {f.h}"
  width="100%"
  height={f.h}
  class="plan"
  class:tiled={f.tiled}
  aria-label="Region map"
>
  {#if plan.ground}
    <defs>
      {#if plan.ground === 'grass'}
        <pattern id="plan-ground" width="22" height="18" patternUnits="userSpaceOnUse">
          <path class="gline grass" d="M4 14 l2 -5 M7 14 l1 -6 M10 14 l-1 -5 M15 6 l2 -4 M18 6 l1 -5" />
        </pattern>
      {:else if plan.ground === 'cobbles'}
        <pattern id="plan-ground" width="26" height="22" patternUnits="userSpaceOnUse">
          <rect class="gline cobbles" x="1" y="1" width="11" height="9" rx="3" />
          <rect class="gline cobbles" x="14" y="2" width="10" height="9" rx="3" />
          <rect class="gline cobbles" x="6" y="12" width="12" height="9" rx="3" />
        </pattern>
      {:else if plan.ground === 'flags'}
        <pattern id="plan-ground" width="36" height="36" patternUnits="userSpaceOnUse">
          <path class="gline flags" d="M0 0H36 M0 18H36 M0 0V18 M18 18V36" />
        </pattern>
      {:else if plan.ground === 'water'}
        <pattern id="plan-ground" width="24" height="12" patternUnits="userSpaceOnUse">
          <path class="gline water" d="M0 6 q6 -5 12 0 t12 0" />
        </pattern>
      {:else if plan.ground === 'crypt'}
        <pattern id="plan-ground" width="40" height="40" patternUnits="userSpaceOnUse">
          <path class="gline crypt" d="M5 8 l7 4 l-2 8 M28 26 l-6 -5 l2 -9 M33 6 l-4 5" />
        </pattern>
      {:else}
        <pattern id="plan-ground" width="28" height="28" patternUnits="userSpaceOnUse">
          <path class="gline webs" d="M0 0 L28 28 M28 0 L0 28 M0 14 H28 M14 0 V28" />
          <circle class="gline webs" cx="14" cy="14" r="7" />
        </pattern>
      {/if}
    </defs>
    <rect class="ground" width={f.w} height={f.h} fill="url(#plan-ground)" />
  {/if}

  {#each plan.districts as d (d.area)}
    <g style="--tint: {d.tint}">
      {#each d.cells as cell}
        <polygon class="cell" points={poly(cell)} />
      {/each}
    </g>
  {/each}

  {#each plan.roads as road (road.key)}
    {#if !f.tiled}
      <!-- A drawn map shows its roads as the doors and paths in the picture;
           a line between pins would cut through its walls. The ring on a pin
           where a forced fight waits stays. -->
      {#if road.shut}
        {#each road.shut.pieces as piece}
          <line class="casing" x1={piece[0].x} y1={piece[0].y} x2={piece[1].x} y2={piece[1].y} stroke-width={ROAD_WIDTH[road.cls] + 2} />
          <line class="road {road.cls}" class:ghost={road.ghost} class:forced={road.forced} x1={piece[0].x} y1={piece[0].y} x2={piece[1].x} y2={piece[1].y} stroke-width={ROAD_WIDTH[road.cls]} />
        {/each}
        <line class="barrier" role="img" aria-label="Shut: {road.shut.terms}" x1={road.shut.bar[0].x} y1={road.shut.bar[0].y} x2={road.shut.bar[1].x} y2={road.shut.bar[1].y} />
      {:else}
        <line class="casing" x1={road.a.x} y1={road.a.y} x2={road.b.x} y2={road.b.y} stroke-width={ROAD_WIDTH[road.cls] + 2} />
        <line class="road {road.cls}" class:ghost={road.ghost} class:forced={road.forced} x1={road.a.x} y1={road.a.y} x2={road.b.x} y2={road.b.y} stroke-width={ROAD_WIDTH[road.cls]} />
      {/if}
      {#if road.head}
        <polygon class="head" class:forced={road.forced} points={poly(road.head)} role="img" aria-label="No road back" />
      {/if}
    {:else if road.shut}
      <!-- On a picture the bar stands at the road's middle, where the door is. -->
      <line class="barrier" role="img" aria-label="Shut: {road.shut.terms}" x1={road.shut.bar[0].x} y1={road.shut.bar[0].y} x2={road.shut.bar[1].x} y2={road.shut.bar[1].y} />
    {/if}
  {/each}

  {#each plan.districts as d (d.area)}
    {#if d.name}
      <text
        class="dname"
        style="--tint: {d.tint}"
        x={d.name.x}
        y={d.name.y}
        text-anchor="middle"
        font-size={districtFont(f.font)}
        aria-label={d.name.text}
      >
        {#each d.name.lines as line, i}
          <tspan x={d.name.x} dy={i === 0 ? 0 : d.name.leading}>{line}</tspan>
        {/each}
      </text>
    {/if}
  {/each}

  <!-- The route's legs lie over the roads and under the pins and names, which
       keep their outlines where a leg runs beneath them. -->
  {#if route}
    <g class="route">
      {#each route.legs as leg (leg.key)}
        <line class="leg-casing" x1={leg.a.x} y1={leg.a.y} x2={leg.b.x} y2={leg.b.y} />
        <line class="leg {leg.state}" x1={leg.a.x} y1={leg.a.y} x2={leg.b.x} y2={leg.b.y} />
      {/each}
    </g>
  {/if}

  {#each plan.exits as exit}
    {@const hit = exitHit(exit)}
    <!-- A finger's target behind the label; it takes the pointer only on a touch
         screen. The label itself is the control for a keyboard and a screen reader. -->
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <rect
      class="exit-hit"
      class:clickable={!stuck}
      role="presentation"
      aria-hidden="true"
      x={hit.x}
      y={hit.y}
      width={hit.w}
      height={hit.h}
      onclick={() => onexit(exit.to)}
    />
    <text
      x={exit.x}
      y={exit.y}
      text-anchor={exit.anchor}
      font-size={f.font}
      class="exit"
      class:clickable={!stuck}
      class:tutorial-target={exit.pointed}
      class:beacon-text={exit.pointed}
      role="button"
      tabindex="0"
      aria-label="Travel toward {exit.label}"
      onclick={() => onexit(exit.to)}
      onkeydown={(ev) => pressed(ev) && onexit(exit.to)}
    >
      → {exit.label}
    </text>
    {#if exit.arrow}
      <text x={exit.arrow.x} y={exit.arrow.y} text-anchor="middle" font-size={f.font + 4} class="beacon-arrow">▼</text>
    {/if}
  {/each}

  {#each plan.nodes as node (node.id)}
    <g
      class="node"
      class:known={node.known}
      class:selected={node.id === selected}
      class:pointed={node.pointed}
      class:tutorial-target={node.pointed}
      data-testid={`spot-${node.id}`}
      role="button"
      tabindex="0"
      aria-label="{node.aria}{node.ringed ? ': arriving starts a fight with no way out' : ''}"
      aria-haspopup="dialog"
      aria-expanded={node.id === selected}
      onclick={(ev) => onpick(node.id, ev.currentTarget)}
      onkeydown={(ev) => pressed(ev) && onpick(node.id, ev.currentTarget)}
    >
      <circle cx={node.x} cy={node.y} r={hitR.get(node.id) ?? f.pinR} class="hit" />
      {#if node.here}
        <circle cx={node.x} cy={node.y} r={f.pinR + 6} class="ring" />
        <circle cx={node.x} cy={node.y} r={f.pinR + 10} class="ring ring-outer" />
      {/if}
      <!-- Keyboard focus: drawn only on :focus-visible (the node's own outline is off). It is
           outside the here rings (+6, +10) and painted after them. -->
      <circle cx={node.x} cy={node.y} r={f.pinR + 15} class="focus-ring" />
      {#if node.pointed}
        <circle cx={node.x} cy={node.y} r={f.pinR + 4} class="beacon" />
      {/if}
      {#if node.ringed}
        <circle cx={node.x} cy={node.y} r={f.pinR + 3} class="forced-ring" />
      {/if}
      <circle cx={node.x} cy={node.y} r={f.pinR} class="dot" />
      <text x={node.x} y={node.y + f.pinR * 0.38} text-anchor="middle" font-size={f.pinR * 1.1} class="icon">
        {node.icon}
      </text>
      {#if node.arrow}
        <text x={node.arrow.x} y={node.arrow.y} text-anchor="middle" font-size={f.font + 4} class="beacon-arrow">▼</text>
      {/if}
      {#each node.chips as chip (chip.key)}
        <g class="chip" aria-label={chip.label}>
          <rect x={chip.x - CHIP / 2} y={chip.y - CHIP / 2} width={CHIP} height={CHIP} />
          <text x={chip.x} y={chip.y + 4} text-anchor="middle" font-size="11">{chip.icon}</text>
        </g>
      {/each}
      {#if node.more}
        <g class="chip">
          <rect x={node.more.x - CHIP / 2} y={node.more.y - CHIP / 2} width={CHIP} height={CHIP} />
          <text x={node.more.x} y={node.more.y + 4} text-anchor="middle" font-size="10" class="more">+{node.more.n}</text>
        </g>
      {/if}
      {#if node.menace}
        <!-- Worn by unknown "?" pins too: the ambush is knowable at the door,
             which is the entire point of warning at all. -->
        <text x={node.menaceAt.x} y={node.menaceAt.y + 5} text-anchor="middle" font-size="14" class="menace" aria-label="Entering here starts a fight with no way out">⚔️</text>
      {/if}
      {#if node.label}
        <text x={node.label.x} y={node.label.y} text-anchor={node.label.anchor} font-size={f.font} class="label">
          {node.label.name}{#if node.label.threat}<tspan class="threat">{' · ' + node.label.threat}</tspan>{/if}
        </text>
      {/if}
    </g>
  {/each}

  {#if route}
    <!-- The times, ladder marks and marker lie over the pins and names. -->
    <g class="route">
      {#each route.ladders as p, i (i)}
        <g transform="translate({p.x} {p.y})">
          <path class="ladder-casing" d="M0 0V14 M7 0V14 M0 3H7 M0 7H7 M0 11H7" />
          <path class="ladder-mark" d="M0 0V14 M7 0V14 M0 3H7 M0 7H7 M0 11H7" />
        </g>
      {/each}
      {#each route.legs as leg (leg.key)}
        <text x={leg.at.x} y={leg.at.y} text-anchor="middle" font-size="11" class="leg-time">{leg.time}</text>
      {/each}
      {#if route.marker}
        <rect
          class="marker"
          x="-6"
          y="-6"
          width="12"
          height="12"
          transform="translate({route.marker.x} {route.marker.y}) rotate(45)"
        />
      {/if}
    </g>
  {/if}
</svg>

<style>
  .plan {
    display: block;
    max-width: 100%;
  }

  /* Over tiles the SVG is transparent; the picture is the ground. */
  .plan.tiled {
    position: absolute;
    inset: 0;
    height: 100%;
  }

  .gline {
    fill: none;
    stroke-width: 1.2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .gline.grass {
    stroke: color-mix(in srgb, var(--pool-xp) 24%, var(--map-ground));
  }
  .gline.cobbles {
    stroke: color-mix(in srgb, var(--color-border) 38%, var(--map-ground));
  }
  .gline.flags {
    stroke: color-mix(in srgb, var(--color-border) 34%, var(--map-ground));
  }
  .gline.water {
    stroke: color-mix(in srgb, var(--pool-mana) 30%, var(--map-ground));
  }
  .gline.crypt {
    stroke: color-mix(in srgb, var(--color-text-dim) 24%, var(--map-ground));
  }
  .gline.webs {
    stroke: color-mix(in srgb, var(--color-text-dim) 18%, var(--map-ground));
    stroke-width: 0.8;
  }

  /* The tint is a theme colour mixed half with the border colour, so a
     district is a faint wash over the ground and the roads stay the strongest
     lines. */
  .cell {
    fill: color-mix(in srgb, var(--tint) 50%, var(--color-border));
    fill-opacity: 0.22;
    stroke: color-mix(in srgb, var(--tint) 50%, var(--color-border));
    stroke-opacity: 0.28;
    stroke-width: 1;
  }

  .dname {
    fill: color-mix(in srgb, var(--tint) 55%, var(--color-text));
    font-family: var(--font-display);
    font-weight: var(--display-weight);
    letter-spacing: 0.12em;
    paint-order: stroke;
    stroke: var(--map-ground);
    stroke-width: 4px;
    stroke-linejoin: round;
    pointer-events: none;
  }

  .casing {
    stroke: var(--map-ground);
    stroke-linecap: round;
  }

  .road {
    stroke: var(--map-road);
    stroke-linecap: round;
  }

  .road.ghost {
    stroke-dasharray: 6 5;
    opacity: 0.7;
  }

  /* A road that walks into a fight with no way out is red. */
  .road.forced {
    stroke: var(--color-danger);
  }

  .head {
    fill: var(--map-road);
    stroke: var(--map-ground);
    stroke-width: 1;
  }
  .head.forced {
    fill: var(--color-danger);
  }

  .barrier {
    stroke: var(--color-text-dim);
    stroke-width: 3;
    stroke-linecap: butt;
  }

  .exit {
    fill: var(--color-text-dim);
    font-style: italic;
    paint-order: stroke;
    stroke: var(--map-ground);
    stroke-width: 3px;
    stroke-linejoin: round;
  }

  .exit.clickable {
    cursor: pointer;
  }

  /* A finger's targets: a pin's circle (up to 44 px) and a box behind an exit
     label. Painted nothing; they take the pointer on a touch screen only, so a
     mouse still lands on the pin and the text as before. */
  .hit,
  .exit-hit {
    fill: transparent;
    stroke: none;
    pointer-events: none;
  }

  @media (pointer: coarse) {
    .hit,
    .exit-hit.clickable {
      pointer-events: all;
    }
  }

  .exit.clickable:hover {
    fill: var(--color-accent);
  }

  /* The focus ring draws the box (the old global ring); the underline and the
     ring colour make it readable on a text label over tiles. */
  .exit:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
    fill: var(--ring);
    text-decoration: underline;
    text-decoration-thickness: var(--ring-w);
  }

  /* An exit is the only way off a drawn region (floor 0's gate is the
     tutorial's last step), and dim italic grey vanishes into grass tiles.
     Same halo as the names; the hover accent above still wins. */
  .plan.tiled .exit {
    fill: var(--color-text);
    font-weight: 600;
    stroke: var(--color-bg);
    stroke-width: 4px;
  }

  .plan.tiled .exit:focus-visible {
    fill: var(--ring);
  }

  .node .dot {
    fill: var(--color-surface-raised);
    stroke: var(--color-border);
    stroke-width: 2;
  }

  /* A place not visited yet: a dashed outline and a "?" icon, not a faded pin. */
  .node:not(.known) .dot {
    fill: var(--map-ground);
    stroke-dasharray: 3 3;
  }

  /* Every pin is clickable: the first click opens its card. Hover only
     highlights; it opens nothing. */
  .node {
    cursor: pointer;
  }

  .node:hover .dot {
    fill: var(--color-surface);
  }

  .node:hover .label {
    text-decoration: underline;
  }

  /* The pin's own outline is off: the focus ring is the circle drawn around it. */
  .node:focus {
    outline: none;
  }

  .focus-ring {
    display: none;
    fill: none;
    stroke: var(--ring);
    stroke-width: var(--ring-w);
    pointer-events: none;
  }

  .node:focus-visible .focus-ring {
    display: inline;
  }

  /* The pin whose card is open: --sel-bg fill, a thick accent outline, an underlined label. */
  .node.selected .dot {
    fill: var(--pressed-fill);
    stroke: var(--color-accent);
    stroke-width: 3.5;
  }

  .plan .node.selected .label {
    fill: var(--color-accent);
    text-decoration: underline;
  }

  .icon {
    pointer-events: none;
  }

  .label {
    fill: var(--color-text);
    paint-order: stroke;
    stroke: var(--map-ground);
    stroke-width: 3px;
    stroke-linejoin: round;
    pointer-events: none;
  }

  .node:not(.known) .label {
    fill: var(--color-text-dim);
  }

  .plan.tiled .label {
    fill: var(--color-text);
    stroke: var(--color-bg);
    stroke-width: 4px;
  }

  .threat {
    fill: var(--color-text-dim);
  }

  .plan.tiled .threat {
    fill: var(--color-text);
  }

  .chip rect {
    fill: var(--color-surface-raised);
    stroke: var(--color-border);
    stroke-width: 1;
  }

  .chip .more {
    fill: var(--color-accent);
    font-weight: 700;
  }

  /* You are here: two solid rings in --here (the inner one pulses). Selected,
     hovered and pointed pins use other shapes. */
  .ring {
    fill: none;
    stroke: var(--map-here);
    stroke-width: 2;
    animation: pulse 1.6s ease-in-out infinite;
    pointer-events: none;
  }

  .ring-outer {
    stroke-width: 1.5;
    animation: none;
  }

  @media (prefers-reduced-motion: reduce) {
    .ring {
      animation: none;
    }
  }

  /* A fight with no way out waits here: a dashed ring in the danger colour. */
  .forced-ring {
    fill: none;
    stroke: var(--color-danger);
    stroke-width: 2;
    stroke-dasharray: 4 3;
  }

  @keyframes pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.3; }
  }

  /* Floor 0's pointer (systems/tutorial/focus.ts). A ❓ pin is drawn dashed until
     visited; the one the step names has an accent outline and a widening ring. */
  .node.pointed .dot {
    stroke: var(--color-accent);
    stroke-width: 2.5;
  }

  .beacon {
    fill: none;
    stroke: var(--color-accent);
    stroke-width: 2.5;
    pointer-events: none;
    transform-box: fill-box;
    transform-origin: center;
    animation: beacon 1.4s ease-out infinite;
  }

  @keyframes beacon {
    0% { transform: scale(0.7); opacity: 1; }
    100% { transform: scale(1.5); opacity: 0; }
  }

  /* The ring alone matches the "you are here" ring; the arrow says which. */
  .beacon-arrow {
    fill: var(--color-accent);
    paint-order: stroke;
    stroke: var(--map-ground);
    stroke-width: 2px;
    pointer-events: none;
    animation: beacon-bob 0.9s ease-in-out infinite alternate;
  }

  @keyframes beacon-bob {
    from { transform: translateY(-3px); }
    to { transform: translateY(2px); }
  }

  .plan .exit.beacon-text {
    fill: var(--color-accent);
    font-weight: 700;
    font-style: normal;
    animation: pulse 1.4s ease-in-out infinite;
  }

  /* The route: accent over a dark casing. Walked legs and the leg under way
     are solid, legs still to walk are dashed. */
  .route {
    pointer-events: none;
  }

  .leg-casing {
    stroke: var(--map-ground);
    stroke-width: 9;
    stroke-linecap: round;
  }

  .leg {
    stroke: var(--color-accent);
    stroke-width: 5;
    stroke-linecap: round;
  }

  .leg.todo {
    stroke-dasharray: 10 7;
    stroke-linecap: butt;
  }

  .leg.done {
    opacity: 0.55;
  }

  .leg-time {
    fill: var(--color-accent);
    font-weight: 600;
    paint-order: stroke;
    stroke: var(--map-ground);
    stroke-width: 4px;
    stroke-linejoin: round;
  }

  .ladder-casing {
    fill: none;
    stroke: var(--map-ground);
    stroke-width: 5;
    stroke-linecap: round;
  }

  .ladder-mark {
    fill: none;
    stroke: var(--color-accent);
    stroke-width: 2;
    stroke-linecap: round;
  }

  .marker {
    fill: var(--color-accent);
    stroke: var(--map-ground);
    stroke-width: 2;
  }

  .menace {
    pointer-events: none;
  }
</style>
