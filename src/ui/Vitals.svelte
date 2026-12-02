<script lang="ts">
  import attributes, { ATTRIBUTE_LIST } from '../systems/attributes';
  import combat from '../systems/combat';
  import facet from '../systems/facet';
  import { fmt, pct } from '../systems/items';
  import levels, { LEVEL_ATTR_BONUS } from '../systems/levels';
  import prestige from '../systems/prestige';
  import resources, {
    EXHAUSTED_REGEN_MULT,
    EXHAUSTED_SLOW_UNTIL,
    EXHAUSTED_SPEED_PENALTY,
    RECOVERY_MULT,
    RESOURCES,
    STAMINA_RESERVE,
    type PoolView,
  } from '../systems/resources';
  import stats, { STAMINA_EFF_FLOOR, STAT_NAMES, type AttributeId, type StatKey } from '../systems/stats';
  import statuses, { statusTipLines, type StatusView } from '../systems/statuses';
  import superattrs from '../systems/superattrs';
  import titles from '../systems/titles';
  import type { DeepReadonly } from '../kernel';
  import Box from './components/Box.svelte';
  import Tip from './components/Tip.svelte';
  import TipLines, { type TipLine } from './components/TipLines.svelte';
  import { poolText } from './format';
  import { viewOf } from './game.svelte';
  import ArtIcon from './icons/ArtIcon.svelte';
  import Figure from './components/Figure.svelte';
  import { IdSlots } from './slots';
  import RailDishes from './RailDishes.svelte';
  import { attackSeconds } from './statSummary';
  import { attrTipLines, effLines, MANA_EFF_FACTORS, STAMINA_EFF_FACTORS, statTipLines } from './statTips';

  // The level, the five pools, the action bar, the run's ability readouts,
  // the conditions, the dishes and the attributes, read from the published
  // views. Port of the old sidebar's resource panel (`panels/ResourceBars.svelte`)
  // and attribute chips (`panels/Sidebar.svelte`). Each bar and chip opens a
  // card on a click: a pool's card has the old breakdowns (max, regen,
  // efficiency and power by source, `statTips.ts`), an attribute's the old
  // `attrTipLines`, a condition's the old `statusTipLines` (UI port U5).
  //
  // Layout rule: every row has a fixed height and every value a fixed width,
  // so a pool changing never moves anything. The conditions are chips of one
  // width, two to a line, in a box one line high that scrolls; the ability
  // rows are one per cell of the run's ability that can act on you, blank
  // while it does not.
  const level = $derived(viewOf(levels));
  const res = $derived(viewOf(resources));
  const fight = $derived(viewOf(combat));
  const block = $derived(viewOf(stats));
  const fused = $derived(viewOf(superattrs).fused);
  const attrs = $derived(viewOf(attributes).attributes);
  const conditions = $derived(viewOf(statuses).player);
  /**
   * A condition keeps its chip's place while it lasts; one that ends leaves
   * its place empty until a new condition takes it (`slots.ts`, UI port
   * U9f). The page's memory: it starts empty with the rail.
   */
  const conditionMemory = new IdSlots<DeepReadonly<StatusView>>((s) => s.id);
  const conditionSlots = $derived.by(() => conditionMemory.place(conditions));
  /** A chip's stack count at its widest ("Stacks: 888" in the Character panel's list). */
  const STACKS_WIDEST = ['×888'];
  const worn = $derived.by(() => {
    const t = viewOf(titles);
    return t.worn ? (t.rows.find((r) => r.id === t.worn) ?? null) : null;
  });
  const startLevel = $derived(viewOf(prestige).startLevel);
  /** The run's ability cells that act on you: a fixed list per run. */
  const cells = $derived(viewOf(facet).held.flatMap((ab) => ab.cells.filter((c) => c.acts).map((cell) => ({ ab, cell }))));

  /** The bar colour of each pool id (tokens.css, --pool-*). */
  const FILL: Record<string, string> = {
    hp: 'var(--pool-hp)',
    stamina: 'var(--pool-stamina)',
    mana: 'var(--pool-mana)',
    spirit: 'var(--pool-spirit)',
    focus: 'var(--pool-focus)',
  };
  /** Pools drawn in 6px segments. */
  const SEGMENTED = new Set(['hp', 'stamina']);

  const share = (value: number, max: number) => (max > 0 ? Math.max(0, Math.min(1, value / max)) * 100 : 0);
  const whole = (value: number) => Math.floor(value).toLocaleString('en-US');

  /** Mana burned past zero: the bar reads the overdraft against true max, and turns to the danger colour. */
  const debt = (pool: DeepReadonly<PoolView>) => (pool.id === 'mana' ? Math.max(0, -pool.value) : 0);

  function fillOf(pool: DeepReadonly<PoolView>): { width: number; colour: string } {
    const owed = debt(pool);
    if (owed > 0) return { width: Math.min(100, (owed / Math.max(1, pool.trueMax)) * 100), colour: 'var(--color-danger)' };
    // Stamina reads its lockout: dulled while winded, the ok colour while exhausted.
    const colour =
      pool.lock === 'empty'
        ? 'var(--color-ok)'
        : pool.lock === 'low'
          ? 'color-mix(in srgb, var(--pool-stamina) 45%, var(--color-bg))'
          : (FILL[pool.id] ?? 'var(--color-accent)');
    return { width: share(pool.value, pool.max), colour };
  }

  function valueOf(pool: DeepReadonly<PoolView>): string {
    const owed = debt(pool);
    if (owed > 0) return `−${fmt(owed)} burned`;
    return poolText(pool.value, pool.max);
  }

  /** The mark before the stamina label while winded or exhausted. */
  function lockMark(pool: DeepReadonly<PoolView>): string {
    const reserve = RESOURCES[pool.id].reserve;
    if (!reserve || pool.lock === 'none') return '';
    return pool.lock === 'empty' ? reserve.emptyIcon : reserve.lowIcon;
  }

  /** The card of a pool: the readout and what the pool is doing now. */
  function poolNotes(pool: DeepReadonly<PoolView>): string[] {
    switch (pool.id) {
      case 'hp': {
        const { perSecond, mult, strained, resting } = res.regen;
        return [
          `Recovering ${fmt(perSecond)}/s, ×${fmt(mult)} right now`,
          ...(strained
            ? ['Halved: a fight is on and your stamina is off full']
            : resting
              ? []
              : [`Resting recovers ×${RECOVERY_MULT.rest} as fast`]),
        ];
      }
      case 'stamina':
        if (pool.lock === 'empty')
          return [
            `${RESOURCES.stamina.reserve?.emptyIcon ?? ''} Exhausted: you ran the bar to nothing.`,
            `Every action bar fills ${pct(EXHAUSTED_SPEED_PENALTY)} slower`,
            `Regen at ×${EXHAUSTED_REGEN_MULT} until the pool passes ${pct(EXHAUSTED_SLOW_UNTIL, 0)}`,
            'Nothing may be spent until the bar is full again',
          ];
        if (pool.lock === 'low')
          return [
            `${RESOURCES.stamina.reserve?.lowIcon ?? ''} Winded: spending stopped at the ${pct(STAMINA_RESERVE, 0)} reserve.`,
            'Your stance keeps its base stats, but buys no exertion bonuses',
            'Spending resumes once the bar is full again',
          ];
        return [
          'Swinging costs a trickle, less than you recover, so plain fighting keeps pace',
          res.exerting
            ? '🔥 Exerting: your stance is spending real reserves for its bonuses'
            : '🍃 Holding back: switch on Exertion in the Combat panel or the Character panel to spend for bonuses',
          `Spending stops at a ${pct(STAMINA_RESERVE, 0)} reserve until the bar refills`,
        ];
      case 'mana':
        return [`Resting recovers it ×${RESOURCES.mana.restRegenMult ?? 1} as fast`];
      case 'spirit':
        return ['Reserved for continuous spells and rituals'];
      case 'focus':
        return ['The psionic pool'];
      default:
        return [];
    }
  }

  /** A pool card's breakdowns, as the old `resTip` and `poolTip` laid them out. */
  function poolSections(id: string): { title: string; lines: TipLine[]; ends: boolean }[] {
    const stat = (key: StatKey): TipLine[] => statTipLines(block, key);
    const s = block.stats;
    const eff = (factors: typeof STAMINA_EFF_FACTORS, value: number, floor: number) =>
      effLines(block, factors, value, floor, (a) => ({ icon: attrDef(a).icon, name: attrDef(a).name }));
    switch (id) {
      case 'hp':
        return [
          { title: `${STAT_NAMES.maxHp}:`, lines: stat('maxHp'), ends: true },
          { title: 'Regen (per second):', lines: stat('hpRegen'), ends: true },
        ];
      case 'stamina':
        return [
          { title: 'Max pool:', lines: stat('maxStamina'), ends: true },
          { title: 'Regen (per second):', lines: stat('staminaRegen'), ends: true },
          { title: `Efficiency (cost ×${s.staminaEff.toFixed(3)}):`, lines: eff(STAMINA_EFF_FACTORS, s.staminaEff, STAMINA_EFF_FLOOR), ends: false },
          { title: `Power (payoff ×${s.staminaPower.toFixed(3)}):`, lines: [{ text: 'Every point of cost you no longer pay comes back as payoff', kind: 'line' }], ends: false },
          { title: '', lines: stat('staminaPower'), ends: true },
        ];
      case 'mana':
        return [
          { title: 'Max pool:', lines: stat('maxMana'), ends: true },
          { title: 'Regen (per second):', lines: stat('manaRegen'), ends: true },
          { title: `Efficiency (cost ×${s.manaEff.toFixed(3)}):`, lines: eff(MANA_EFF_FACTORS, s.manaEff, 0), ends: false },
        ];
      case 'spirit':
        return [{ title: `${STAT_NAMES.maxSpirit}:`, lines: stat('maxSpirit'), ends: true }];
      case 'focus':
        return [{ title: `${STAT_NAMES.maxFocus}:`, lines: stat('maxFocus'), ends: true }];
      default:
        return [];
    }
  }

  const attackTime = $derived(attackSeconds(block.stats).toFixed(1));

  /** An ability cell's value. Port of the old `abilityValue`. */
  function abilityValue(c: { show: string; value: number; cap: number }): string {
    if (c.show === 'signedPct') return (c.value >= 0 ? '+' : '−') + Math.round(Math.abs(c.value) * 100) + '%';
    if (c.show === 'plusPct') return '+' + Math.round(c.value) + '%';
    if (c.show === 'minusPct') return '−' + Math.round(c.value) + '%';
    if (c.show === 'bar' || c.cap < 1e9) return `${Math.floor(c.value)} / ${Math.floor(c.cap)}`;
    return `${Math.round(c.value)}`;
  }

  // Attributes as chips: a fused pair is one chip; the components of a pair have none of their own.
  const fusedParts = $derived(new Set(fused.flatMap((f) => f.components.map((c) => c.id))));
  const solo = $derived(attrs.filter((a) => !fusedParts.has(a.id)));
  const attrDef = (id: string) => ATTRIBUTE_LIST.find((a) => a.id === id)!;
  /** The names the attribute card prints. */
  const attrNames = $derived({
    attr: (id: AttributeId) => attrDef(id).name,
    fusion: (id: AttributeId) => fused.find((f) => f.components.some((c) => c.id === id))?.name ?? '',
  });
  /** An attribute's card lines: the first is its base line. */
  const attrLines = (id: AttributeId): TipLine[] => attrTipLines(block, id, attrNames).map((text, i) => ({ text, kind: i === 0 ? 'base' : 'line' }));
</script>

<Box title="Vitals" data-testid="vitals">
  {#if worn}
    <Tip block>
      <div class="worn-title clip">{worn.icon} {worn.name}</div>
      {#snippet tip()}<div>{worn.desc}</div>{/snippet}
    </Tip>
  {/if}

  <Tip block>
    <div class="level">
      <span class="name">Level <b class="num" data-testid="vitals-level">{level.level}</b></span>
      <span class="num dim">{whole(level.levelXp)} / {whole(level.xpToNext)} XP</span>
    </div>
    {#snippet tip()}
      <div class="tip-head">Level {level.level}: +{level.attrBonus} to every attribute</div>
      <div>Next level: {Math.ceil(level.xpToNext - level.levelXp)} XP, then +{LEVEL_ATTR_BONUS} more to every attribute</div>
      <div>XP from: kills (the monster's XP), quest turn-ins, a floor's first clear in the run</div>
      {#if startLevel > 1}
        <div>Resets with the run. This run started at level {startLevel} (Head Start).</div>
      {:else}
        <div>Resets with the run. The Head Start prestige boon raises the level a run starts at.</div>
      {/if}
    {/snippet}
  </Tip>

  <ul class="rows">
    <li class="row">
      <span class="icon"></span>
      <span class="label">XP</span>
      <span class="track" role="presentation">
        <span class="fill seg" style:width="{share(level.levelXp, level.xpToNext)}%" style:background={'var(--pool-xp)'}></span>
      </span>
      <span class="value"></span>
    </li>
    {#each res.pools as pool (pool.id)}
      {@const fill = fillOf(pool)}
      <li data-testid="vitals-{pool.id}">
        <Tip block>
          <span class="row">
            <span class="icon"><ArtIcon of={RESOURCES[pool.id]} /></span>
            <span class="label">{lockMark(pool)}{pool.name}</span>
            <span class="track" class:burning={debt(pool) > 0} class:exhausted={pool.lock === 'empty'} role="presentation">
              <span class="fill" class:seg={SEGMENTED.has(pool.id)} style:width="{fill.width}%" style:background={fill.colour}></span>
              {#if pool.reserve > 0}<span class="reserve" style:left="{pool.reserve * 100}%"></span>{/if}
            </span>
            <span class="value num">{valueOf(pool)}</span>
          </span>
          {#snippet tip()}
            <div class="tip-head">{pool.name} {valueOf(pool)}</div>
            {#each poolNotes(pool) as line, i (i)}
              <div>{line}</div>
            {/each}
            {#each poolSections(pool.id) as section, i (i)}
              {#if section.title}<TipLines lines={[{ text: section.title, kind: 'sub' }]} />{/if}
              <TipLines lines={section.lines} ends={section.ends} />
            {/each}
          {/snippet}
        </Tip>
      </li>
    {/each}
    <!-- The action bar: time to the next attack. It fills only in a fight. -->
    <li data-testid="vitals-action">
      <Tip block>
        <span class="row">
          <span class="icon"></span>
          <span class="label">Attack</span>
          <span class="track thin" role="presentation">
            <span class="fill" style:width="{fight.inFight ? Math.min(100, fight.playerBar * 100) : 0}%" style:background={'var(--color-accent)'}></span>
          </span>
          <span class="value num">{attackTime} s</span>
        </span>
        {#snippet tip()}
          <div class="tip-head">Action Bar: fills toward your next attack</div>
          <div>Fills at Speed × Attack Speed each tick</div>
          <div>{fmt(block.stats.actionBar)} units ≈ {attackTime}s per attack</div>
          {#if !fight.inFight}<div class="dim">Only advances during combat.</div>{/if}
        {/snippet}
      </Tip>
    </li>
    <!-- The run's ability: one row per cell that can act on you, blank while its value is zero. -->
    {#each cells as { ab, cell } (cell.key)}
      <li data-testid="vitals-ability-{cell.key}">
        <Tip block>
          <span class="row">
            <span class="icon">{cell.icon}</span>
            {#if cell.value === 0}
              <span class="ability"></span>
            {:else if cell.show === 'bar'}
              <span class="label">{cell.label}</span>
              <span class="track" role="presentation">
                <span class="fill" style:width="{cell.cap > 0 ? Math.min(100, (100 * cell.value) / cell.cap) : 0}%" style:background={'var(--color-accent)'}></span>
              </span>
              <span class="value num">{Math.floor(cell.value)} / {Math.floor(cell.cap)}</span>
            {:else if cell.line}
              <span class="ability clip">{cell.label}: {cell.line}</span>
            {:else}
              <span
                class="ability clip"
                class:low={(cell.show === 'signedPct' && cell.value < 0) || (cell.show === 'minusPct' && cell.value > 0)}
                >{cell.label} {abilityValue(cell)}</span
              >
            {/if}
          </span>
          {#snippet tip()}
            <div class="tip-head">{ab.icon} {cell.label === ab.name ? ab.name : `${ab.name}: ${cell.label}`}</div>
            <div>{cell.desc}</div>
            {#if cell.line}
              {#if cell.base}<div>{cell.base}: {Math.round(cell.value)}</div>{/if}
            {:else}
              {#each ab.cells.filter((c) => c.key !== cell.key) as other (other.key)}
                <div>{other.icon} {other.label}: {abilityValue(other)}</div>
              {/each}
              {#each ab.inputs as input (input.label)}
                <div>{input.label}: {input.show === 'pct' ? pct(input.value, 0) : input.value}</div>
              {/each}
            {/if}
            <div class="dim">More: the Ability panel.</div>
          {/snippet}
        </Tip>
      </li>
    {/each}
  </ul>

  <!-- The conditions: chips of one width, two to a line, in a box one line high; more lines scroll inside it. A
       chip's name is cut at its width, and its stack count has a slot of its own. A condition keeps its place while
       it lasts, and one that ends leaves a gap the next takes (UI port U9f). Each chip opens its card. -->
  <div class="conditions" data-testid="vitals-conditions">
    {#each conditionSlots as slot (slot.key)}
      {#if slot.item}
        {@const held = slot.item}
        <Tip block>
          <span class="condition" class:primed={held.escalation > 0} data-testid="condition-{held.id}">
            <ArtIcon of={held} /><span class="cname">{held.name}</span><span class="stacks"
              ><Figure text={held.stacks > 1 ? `×${held.stacks}` : ''} widest={STACKS_WIDEST} /></span
            >
          </span>
          {#snippet tip()}
            <!-- The old card (statusTipLines): what it does per second, its modifiers, the resistance, the ceilings, how it ends. -->
            {#each statusTipLines(held, block.stats.maxHp) as line, i (i)}
              <div class:tip-head={i === 0} class:tip-sub={line.startsWith('—')}>{#if i === 0}<ArtIcon of={held} /> {held.name}{:else}{line}{/if}</div>
            {/each}
          {/snippet}
        </Tip>
      {:else}
        <span class="gap" aria-hidden="true"></span>
      {/if}
    {:else}
      <span class="dim none">No conditions</span>
    {/each}
  </div>

  <RailDishes />

  <!-- Attributes as chips: the icon and the value; a fused pair is one chip. -->
  <ul class="attrs">
    {#each fused as sup (sup.id)}
      {@const capped = sup.formula < sup.value - 1e-9}
      <li class="pair" data-testid="vitals-attr-{sup.id}">
        <Tip block>
          <span class="attr fused">
            <ArtIcon of={sup} />
            <span class="key">{sup.name}</span>
            <span class="n num" class:capped>{capped ? Math.round(sup.formula) : Math.round(sup.value)}</span>
          </span>
          {#snippet tip()}
            <!-- The old super-attribute card, then each component's breakdown (attrTipLines). -->
            <TipLines
              lines={[
                { text: sup.desc, kind: 'base' },
                ...sup.components.map((part) => ({ text: `${part.icon} ${part.name}: ${fmt(part.effective)}`, kind: 'line' as const })),
                { text: `${sup.name}: ${fmt(sup.value)}`, kind: 'total' },
              ]}
            />
            {#each sup.components as part (part.id)}
              <TipLines lines={[{ text: `${part.name}:`, kind: 'sub' }]} />
              <TipLines lines={attrLines(part.id as AttributeId)} ends={false} />
            {/each}
          {/snippet}
        </Tip>
      </li>
    {/each}
    {#each solo as attr (attr.id)}
      {@const effective = block.effective[attr.id]}
      {@const formula = block.formula[attr.id]}
      {@const capped = formula < effective - 1e-9}
      {@const delta = Math.round(effective) - attr.level}
      <li data-testid="vitals-attr-{attr.id}">
        <Tip block>
          <span class="attr">
            <ArtIcon of={attrDef(attr.id)} />
            <span class="key">{attr.id}</span>
            <span class="n num" class:capped class:buff={!capped && delta > 0} class:debuff={!capped && delta < 0}
              >{capped ? Math.round(formula) : Math.round(effective)}</span
            >
          </span>
          {#snippet tip()}
            <div class="tip-head">{attr.name}</div>
            <TipLines lines={attrLines(attr.id)} ends={false} />
          {/snippet}
        </Tip>
      </li>
    {/each}
  </ul>
</Box>

<style>
  .worn-title {
    height: 1.25rem;
    margin-bottom: var(--space-1);
    color: var(--color-accent);
    font-weight: 600;
    line-height: 1.25rem;
  }

  .clip {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .level {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-2);
    height: 1.75rem;
    margin-bottom: var(--space-1);
  }

  .name {
    font-family: var(--font-display);
    font-size: var(--text-lg);
    white-space: nowrap;
  }

  .name b {
    margin-left: var(--space-1);
    color: var(--title-ink);
    font-size: var(--text-xl);
  }

  .dim {
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }

  .num {
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  /* The XP figures take the rest of the row and sit at its right edge: the box keeps its size whatever the numbers read. */
  .level > .num {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-align: right;
    text-overflow: ellipsis;
  }

  .rows,
  .attrs {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  /* icon, label, bar, value: the number sits beside the bar, never on it. */
  .row {
    display: grid;
    grid-template-columns: 16px 3.75rem minmax(0, 1fr) 6.25rem;
    gap: var(--space-2);
    align-items: center;
    height: 1.5rem;
  }

  .icon {
    display: flex;
    justify-content: center;
    font-size: 0.75rem;
    line-height: 1;
  }

  .label {
    overflow: hidden;
    font-size: 0.625rem;
    letter-spacing: 0.1em;
    text-overflow: ellipsis;
    text-transform: uppercase;
    white-space: nowrap;
    color: var(--color-text-dim);
  }

  .track {
    position: relative;
    display: block;
    height: 11px;
    border: 1px solid var(--color-bg);
    background: var(--color-bg);
    box-shadow: 0 0 0 1px var(--color-border);
    overflow: hidden;
  }

  .track.thin {
    height: 5px;
  }

  .track.burning {
    box-shadow: 0 0 0 1px var(--color-danger);
  }

  /* Bottomed out: the bar breathes to show the limbs are dragging. Opacity only, so nothing moves. */
  .track.exhausted {
    animation: sickly 1.8s ease-in-out infinite;
  }

  @keyframes sickly {
    50% {
      opacity: 0.55;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .track.exhausted {
      animation: none;
    }
  }

  .fill {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
  }

  /* The reserve floor: stances stop spending once the fill reaches this mark. */
  .reserve {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 1px;
    background: color-mix(in srgb, var(--color-text) 45%, transparent);
  }

  /* A 1px gap every 7px over the fill. A flat translucent stripe, no gradient. */
  .seg::after {
    content: '';
    position: absolute;
    inset: 0;
    background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='7' height='1'%3E%3Crect x='6' width='1' height='1' fill='%232e222f' fill-opacity='.7'/%3E%3C/svg%3E")
      repeat-x;
    background-size: 7px 100%;
    image-rendering: pixelated;
  }

  .value {
    overflow: hidden;
    text-align: right;
    font-size: 0.875rem;
    font-weight: 600;
    text-overflow: ellipsis;
  }

  /* An ability cell written as a line takes the label, bar and value columns. */
  .ability {
    grid-column: 2 / -1;
    font-size: var(--text-sm);
    color: var(--color-ok);
  }

  .ability.low {
    color: var(--color-danger);
  }

  /* Chips of one width, two to a line, in a box one line high: more lines
     scroll inside it, a line at a time. The box leaves room for a chip's
     focus ring on every side (docs/UI.md, U9b), and the scrollbar's gutter is
     always kept, so a fifth condition narrows no chip (UI port U9f). */
  .conditions {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-auto-rows: 1.25rem;
    gap: var(--space-1);
    box-sizing: border-box;
    height: calc(1.25rem + 2 * var(--ring-reach));
    margin-top: var(--space-1);
    padding: var(--ring-reach);
    overflow-y: auto;
    scroll-padding-top: var(--ring-reach);
    scroll-snap-type: y mandatory;
    scrollbar-gutter: stable;
    scrollbar-width: thin;
  }

  .none {
    grid-column: 1 / -1;
    align-self: center;
  }

  .condition,
  .gap {
    scroll-snap-align: start;
  }

  .condition {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-1);
    box-sizing: border-box;
    height: 1.25rem;
    padding: 0 var(--space-2);
    border: 1px solid var(--color-danger);
    border-radius: var(--radius-round);
    background: color-mix(in srgb, var(--color-danger) 14%, transparent);
    font-size: 0.75rem;
    white-space: nowrap;
  }

  .cname {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  /* One dose from turning into something worse: it looks unchanged, so it pulses. Shadow only, so nothing moves. */
  .condition.primed {
    animation: primed 1.15s ease-in-out infinite;
  }

  @keyframes primed {
    0%,
    100% {
      box-shadow: 0 0 0 0 transparent;
    }
    50% {
      box-shadow: 0 0 6px 1px color-mix(in srgb, var(--color-danger) 55%, transparent);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .condition.primed {
      animation: none;
      box-shadow: 0 0 5px 1px color-mix(in srgb, var(--color-danger) 45%, transparent);
    }
  }

  .stacks {
    opacity: 0.75;
    font-variant-numeric: tabular-nums;
  }

  /* A box that scrolls is a tab stop when it holds no control (Chromium): its ring sits inside it (docs/UI.md, U9b). */
  .conditions:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-inset);
  }

  /* Three to a row; six attributes make 3 x 2, a fused pair takes one cell. */
  .attrs {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-1);
    margin-top: var(--space-2);
  }

  .attr {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-1);
    box-sizing: border-box;
    height: 1.75rem;
    padding: 0 var(--space-2);
    border: var(--border);
    background: var(--color-surface);
  }

  .attr.fused {
    border-color: var(--color-accent);
    color: var(--color-accent);
  }

  /* A fused pair stands for two attributes: it takes two cells, so its name is not cut. */
  .pair {
    grid-column: span 2;
  }

  .key {
    overflow: hidden;
    font-size: 0.625rem;
    letter-spacing: 0.12em;
    text-overflow: ellipsis;
    text-transform: uppercase;
    white-space: nowrap;
    color: var(--color-text-dim);
  }

  .n {
    font-size: var(--text-md);
    font-weight: 700;
  }

  .n.capped {
    color: var(--color-accent);
  }

  .n.buff {
    color: var(--color-ok);
  }

  .n.debuff {
    color: var(--color-danger);
  }

  .tip-head {
    font-weight: 600;
  }
</style>
