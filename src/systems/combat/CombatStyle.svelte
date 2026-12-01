<script lang="ts">
  import type { DeepReadonly } from '../../kernel';
  import Tip from '../../ui/components/Tip.svelte';
  import { send, viewOf } from '../../ui/game.svelte';
  import ArtIcon from '../../ui/icons/ArtIcon.svelte';
  import { ink } from '../../ui/ink';
  import facet, { chooseOption } from '../facet';
  import { pct, statName } from '../items/format';
  import martial, { toggleSheathe } from '../martial';
  import resources, { setExerting } from '../resources';
  import skills, { type SkillNodeView } from '../skills';
  import spellcraft from '../spellcraft';
  import stats from '../stats';
  import styles, { pickStyle, STYLES } from '../styles';
  import combat from './index';
  import { exertDetail, exertionLines, STANCE_GRID, styleTipRows } from './styleText';

  /**
   * The Combat panel's style block. Port of the old Combat panel's "Combat
   * Style": the stance wheel (a click picks; the card of a stance opens from
   * its mark), the ability's choice over it, the forced stance, the exert
   * switch, the dagger's concealment, what the stance does, the stamina
   * lock, momentum, and the position strip with its reflexes, the held
   * working and the weapon left behind.
   *
   * A stance button cannot also open a card (a click on a control is the
   * control's: `Tip.svelte`), so each cell has a mark beside the button.
   */
  const style = $derived(viewOf(styles));
  const pools = $derived(viewOf(resources));
  const fight = $derived(viewOf(combat));
  const mart = $derived(viewOf(martial));
  const player = $derived(viewOf(stats).stats);
  const tree = $derived(viewOf(skills).categories);
  const book = $derived(viewOf(spellcraft).book);
  const ability = $derived(viewOf(facet).held);

  /** A skill's level from the skills view's tree, 0 when not held. */
  function levelOf(id: string | undefined): number {
    if (!id) return 0;
    const walk = (nodes: readonly DeepReadonly<SkillNodeView>[]): number | null => {
      for (const n of nodes) {
        if (n.id === id) return n.level;
        const below = walk(n.children);
        if (below !== null) return below;
      }
      return null;
    };
    for (const c of tree) {
      const found = walk(c.nodes);
      if (found !== null) return found;
    }
    return 0;
  }

  const effective = $derived(STYLES[style.effective.id]);
  const effectiveLevel = $derived(levelOf(effective?.skill));
  const stamina = $derived(pools.pools.find((p) => p.id === 'stamina'));
  const lock = $derived(stamina?.lock ?? null);
  const forced = $derived(style.forced);
  const forcedColor = $derived(ink(forced?.condition.color ?? 'var(--color-danger)'));
  const ramp = $derived(effective?.exertion?.ramp);
  const knownTechs = $derived(mart.known);
  const anywhere = $derived(knownTechs.filter((t) => t.from === 'any'));
  const entrantsOf = (pos: string) => knownTechs.filter((t) => t.from !== 'any' && t.from.includes(pos));
  const posName = (id: string) => mart.positions.find((p) => p.id === id)?.name ?? id;
  const readied = $derived(mart.readied !== null ? (book.find((s) => s.uid === mart.readied) ?? null) : null);
  const slots = $derived(STANCE_GRID.map((id) => style.slots.find((s) => s.stance === id)).filter((s) => !!s));
</script>

<section class="card" aria-label="Combat style">
  <h2>Combat Style</h2>
  <!-- The wheel: aggression up, defence down, heavy left, fast right, Neutral in the middle. -->
  <div class="grid">
    {#each slots as slot (slot.stance)}
      {@const isForced = forced?.stance === slot.stance}
      {@const picked = style.stance === slot.stance}
      <div class="cell">
        <button
          type="button"
          class="stance"
          class:selected={picked}
          class:school={slot.active !== slot.stance}
          class:forced={isForced}
          class:overridden={!!forced && !isForced && !picked}
          style:--forced={isForced ? forcedColor : null}
          disabled={!slot.unlocked}
          aria-pressed={picked}
          onclick={() => send(pickStyle({ style: slot.stance }))}
          data-testid="stance-{slot.stance}"
        >
          <span class="stance-icon">{#if slot.unlocked}<ArtIcon of={{ icon: slot.activeIcon }} size={32} />{:else}🔒{/if}</span>
          <span class="stance-name">{slot.activeName}</span>
          <span class="forced-mark">{#if isForced && forced}<ArtIcon of={forced.condition} />{/if}</span>
        </button>
        <span class="mark">
          <Tip>
            <span aria-label="About {slot.activeName}">ⓘ</span>
            {#snippet tip()}
              {#each styleTipRows(STYLES[slot.stance], STYLES[slot.active] ?? STYLES[slot.stance], slot.unlocked, levelOf(STYLES[slot.active]?.skill)) as row, i (i)}
                <div class="tip-line {row.kind}">{row.text}</div>
              {/each}
            {/snippet}
          </Tip>
        </span>
      </div>
    {/each}
  </div>

  <!-- The run's ability may add a choice over the wheel. The two combine. -->
  {#each ability.filter((a) => a.choice) as ab (ab.name)}
    {@const choice = ab.choice!}
    <div class="dim small choice-label">
      {ab.icon} {ab.name}: {choice.label}{choice.want !== choice.active && fight.inFight ? '. Applies at your next swing.' : ''}
    </div>
    <div class="grid choice">
      {#each choice.options as o (o.v)}
        <div class="cell">
          <button type="button" class="stance" class:selected={choice.want === o.v} aria-pressed={choice.want === o.v} onclick={() => send(chooseOption({ v: o.v }))}>
            <span class="stance-icon">{o.icon}</span>
            <span class="stance-name">{o.name}</span>
            <span class="forced-mark"></span>
          </button>
          <span class="mark">
            <Tip>
              <span aria-label="About {o.name}">ⓘ</span>
              {#snippet tip()}
                <div class="tip-line base">{o.icon} {o.name}</div>
                <div class="tip-line line">{o.desc}</div>
              {/snippet}
            </Tip>
          </span>
        </div>
      {/each}
    </div>
  {/each}

  {#if forced}
    <div class="forced-note" style:--forced={forcedColor} data-testid="stance-forced-note">
      <ArtIcon of={forced.condition} /> {forced.condition.name}: you are locked into {STYLES[forced.stance]?.name ?? forced.stance}. Your stance returns when it does.
    </div>
  {/if}

  <!-- Fighting always costs a trickle; this switch spends real reserves on what the stance buys. -->
  <div class="switch-row">
    <button type="button" class="exert" class:on={pools.exerting} aria-pressed={pools.exerting} onclick={() => send(setExerting({ on: !pools.exerting }))} data-testid="exert">
      <span class="exert-mark">{pools.exerting ? '🔥' : '🍃'}</span>
      <span><b>{pools.exerting ? 'Exerting' : 'Holding back'}</b> <span class="dim small">{exertDetail(effective?.exertion, pools.exerting)}</span></span>
    </button>
    <span class="mark">
      <Tip>
        <span aria-label="About exerting">ⓘ</span>
        {#snippet tip()}
          <div class="tip-line base">
            Swinging always costs a little stamina, less than you recover, so plain fighting keeps pace. Exerting spends real reserves for what your stance can buy.
          </div>
          {#each exertionLines(effective?.exertion, effectiveLevel) as line, i (i)}
            <div class="tip-line line">{line}</div>
          {/each}
          <div class="tip-line total">Payoff ×{player.staminaPower.toFixed(2)} · cost ×{player.staminaEff.toFixed(2)}</div>
        {/snippet}
      </Tip>
    </span>
  </div>

  <!-- Concealed carry: only daggers sheathe. While hidden you fight unarmed. -->
  {#if mart.canSheathe}
    <div class="switch-row">
      <button type="button" class="exert" class:on={!!mart.sheathed} aria-pressed={!!mart.sheathed} onclick={() => send(toggleSheathe())} data-testid="sheathe">
        <span class="exert-mark">{mart.sheathed ? '🫥' : '🔪'}</span>
        <span>
          <b>{mart.sheathed ? 'Concealed' : 'Carrying openly'}</b>
          <span class="dim small">{mart.sheathed ? `— ${mart.sheathed} hidden; you fight unarmed` : '— click to sheathe the dagger and fight as unarmed'}</span>
        </span>
      </button>
    </div>
  {/if}

  <p class="dim small desc">
    {style.effective.desc}
    {#if effective?.replaces}<span class="fallback">— this stance has become {effective.name} in your hands.</span>{/if}
  </p>

  <!-- The stamina bargain now: what the stance is or is not buying. One line, always there. -->
  <p class="small lockline" class:exhausted={lock === 'empty'} class:winded={lock === 'low'} data-testid="stamina-lock">
    {#if lock === 'empty'}
      🥵 Exhausted — every action bar fills 15% slower, and nothing can be spent until your stamina is full.
    {:else if lock === 'low'}
      😮‍💨 Winded — your stance gives no exertion bonuses until your stamina bar fills back up.
    {/if}
  </p>
  <p class="small momentum" data-testid="momentum">
    {#if ramp && fight.momentum > 0}
      ⏫ Momentum: +{pct(fight.momentum)} {statName(ramp.stat)} this fight (cap +{pct(ramp.cap)})
    {/if}
  </p>

  <!-- The position strip: where the last exchange left you, and which known techniques enter from each position. -->
  {#if knownTechs.length > 0}
    <div class="pos-strip">
      {#each mart.positions as p (p.id)}
        {@const entrants = entrantsOf(p.id)}
        <Tip>
          <span class="pos-chip" class:current={fight.inFight && fight.position === p.id} style:--posc={ink(p.color)}>
            <span class="pos-icon">{p.icon}</span>
            <span class="pos-name">{p.name}</span>
            <span class="pos-badges">{#each entrants as t (t.id)}{t.icon}{/each}</span>
          </span>
          {#snippet tip()}
            <div class="tip-line base">{p.desc}</div>
            {#each entrants as t (t.id)}
              <div class="tip-line line">{t.icon} {t.name} fires from here → {posName(t.to)}</div>
            {/each}
            {#if entrants.length === 0}
              <div class="tip-line sub">No known technique enters from here.</div>
            {/if}
            {#if fight.inFight && fight.position === p.id}
              <div class="tip-line total">You are here. A plain swing recovers to Neutral.</div>
            {/if}
          {/snippet}
        </Tip>
      {/each}
    </div>
    {#if anywhere.length > 0}
      <p class="dim small">
        reflexes from anywhere:
        {#each anywhere as t (t.id)}<span title={t.name}> {t.icon}</span>{/each}
      </p>
    {/if}
    {#if readied}
      <p class="small held">🔮 Holding <b>{readied.name}</b> — a plain swing loses it; the mana is already spent.</p>
    {/if}
    {#if mart.impaled}
      <p class="small grounded">🗡 Your {mart.impaled} is stuck in the enemy.</p>
    {/if}
    {#if mart.grounded}
      <p class="small grounded">🤲 Your {mart.grounded} is on the ground.</p>
    {/if}
  {/if}
</section>

<style>
  .card {
    min-width: 0;
    padding: var(--space-3);
    border: var(--border);
    border-radius: var(--radius);
    background: var(--color-surface);
  }

  h2 {
    margin: 0 0 var(--space-2);
    font-size: var(--text-lg);
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-1);
  }

  .grid.choice {
    margin-top: var(--space-1);
  }

  .cell {
    position: relative;
    min-width: 0;
  }

  .stance {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    box-sizing: border-box;
    width: 100%;
    height: 4.5rem;
    padding: var(--space-1);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    cursor: pointer;
  }

  .stance:disabled {
    border-style: dashed;
    border-color: var(--text-off);
    background: transparent;
    color: var(--text-off);
    cursor: not-allowed;
    filter: grayscale(1);
    opacity: 1;
  }

  .stance.selected {
    border-color: var(--color-accent);
    box-shadow: inset 0 0 0 1px var(--color-accent);
  }

  .stance.school {
    background: color-mix(in srgb, var(--color-accent) 12%, var(--color-surface-raised));
  }

  .stance.forced {
    border-color: var(--forced);
    box-shadow: inset 0 0 0 2px var(--forced);
  }

  .stance.overridden {
    opacity: 0.45;
  }

  .stance-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 32px;
    font-size: 24px;
  }

  .stance-name {
    max-width: 100%;
    overflow: hidden;
    font-size: var(--text-sm);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .forced-mark {
    position: absolute;
    top: 4px;
    left: 6px;
  }

  .mark {
    position: absolute;
    top: 2px;
    right: 6px;
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }

  .choice-label {
    margin-top: var(--space-2);
  }

  .forced-note {
    margin-top: var(--space-2);
    padding: var(--space-1) var(--space-2);
    border-left: 3px solid var(--forced);
    font-size: var(--text-sm);
  }

  .switch-row {
    position: relative;
    margin-top: var(--space-2);
  }

  .exert {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    box-sizing: border-box;
    width: 100%;
    min-height: var(--tap);
    padding: var(--space-1) 2rem var(--space-1) var(--space-2);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .exert.on {
    border-color: var(--color-warn);
  }

  .exert-mark {
    flex: none;
    width: 1.5rem;
    font-size: 1.2rem;
    text-align: center;
  }

  .switch-row .mark {
    top: 50%;
    transform: translateY(-50%);
  }

  .desc {
    margin: var(--space-2) 0 0;
  }

  /* One line each, always there: a lock or momentum appearing moves nothing. */
  .lockline,
  .momentum {
    height: 2.6em;
    margin: var(--space-1) 0 0;
    overflow: hidden;
    line-height: 1.3em;
  }

  .exhausted {
    color: var(--color-danger);
  }

  .winded {
    color: var(--color-warn);
  }

  .pos-strip {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
    margin-top: var(--space-2);
  }

  .pos-chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 8px;
    border: 1px solid color-mix(in srgb, var(--posc) 60%, transparent);
    border-radius: var(--radius-pill);
    background: color-mix(in srgb, var(--posc) 12%, transparent);
    font-size: var(--text-sm);
  }

  .pos-chip.current {
    box-shadow: 0 0 0 2px var(--posc);
  }

  .held {
    color: var(--color-accent);
  }

  .grounded {
    color: var(--color-warn);
  }

  .dim {
    color: var(--color-text-dim);
  }

  .small {
    font-size: var(--text-sm);
  }

  p {
    margin: var(--space-1) 0 0;
  }

  .tip-line {
    font-size: var(--text-sm);
  }

  .tip-line.base {
    font-weight: 600;
  }

  .tip-line.sub {
    margin-top: 2px;
    color: var(--color-text-dim);
  }

  .tip-line.total {
    margin-top: 2px;
    font-weight: 600;
  }

  /* The focus ring (the old shared cue; docs/UI.md, U9b). */
  button:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }
</style>
