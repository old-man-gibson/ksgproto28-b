<script lang="ts">
  import { fmt, pct } from '../systems/items';
  import stats, { BASE_ACTION_BAR, RES_STAT_BY_TYPE, type DamageType, type StatKey } from '../systems/stats';
  import Box from './components/Box.svelte';
  import Tip from './components/Tip.svelte';
  import { viewOf } from './game.svelte';
  import { attackSeconds, expectedHitTaken, REFERENCE_BLOW, roughDps } from './statSummary';

  /**
   * The combat stats in four groups, each with one rough number in its head
   * (statSummary.ts says what it leaves out). A click on a group's name opens
   * its rows; a click on the summary opens its card. Port of the old
   * sidebar's Combat Stats panel (`panels/Sidebar.svelte`). The breakdown
   * card of each row (old `statTipLines`) is UI port U5.
   *
   * The box sits last in the rail: a row that appears in an open group (a
   * resistance, Parry) grows it at the bottom of the column and moves
   * nothing above it.
   */
  type Group = 'offense' | 'defense' | 'growth' | 'fortune';
  let open = $state<Record<Group, boolean>>({ offense: false, defense: false, growth: false, fortune: false });

  const s = $derived(viewOf(stats).stats);
  const attackTime = $derived(attackSeconds(s).toFixed(1));
  const typeName = (type: string) => type.charAt(0).toUpperCase() + type.slice(1);
  const resistances = $derived(
    (Object.entries(RES_STAT_BY_TYPE) as [DamageType, StatKey][])
      .map(([type, key]) => ({ type, value: s[key] }))
      .filter((r) => r.value !== 0),
  );

  const GROUPS: { id: Group; name: string; explain: string[] }[] = [
    {
      id: 'offense',
      name: '⚔️ Offense',
      explain: [
        "Weapon damage per second, before the target's armor and resistances.",
        'Formula: damage × hits per swing × average crit bonus ÷ attack time.',
        'Not counted: spells, techniques, splash.',
      ],
    },
    {
      id: 'defense',
      name: '🛡️ Defense',
      explain: [
        `Health you lose to one ${REFERENCE_BLOW}-damage physical blow, on average.`,
        'Order: Dodge, Parry, Armor, resistance, Damage Taken, Ward.',
        'Averaged over slashing, piercing and bludgeoning.',
        'Not counted: enemy crits, your stance and position, darkness, conditions that make enemies miss.',
      ],
    },
    {
      id: 'growth',
      name: '📈 Growth',
      explain: [
        'Skill XP: multiplier on all skill XP.',
        'Attribute XP: multiplier on attribute XP from activities.',
        'Attribute XP from fighting is not multiplied.',
      ],
    },
    {
      id: 'fortune',
      name: '💰 Fortune & pace',
      explain: [
        'Loot Luck: multiplier on monster drops, gathering and exploring finds.',
        'Gold Gain: multiplier on gold from kills, paid work and selling.',
        'Also listed: Travel Speed. Craft Speed and food stats appear once they change from base.',
      ],
    },
  ];

  function summary(id: Group): string {
    switch (id) {
      case 'offense':
        return `~${fmt(roughDps(s))} dmg/s · ${pct(s.crit)} crit`;
      case 'defense':
        return `takes ~${fmt(expectedHitTaken(s))} of a ${REFERENCE_BLOW} hit`;
      case 'growth':
        return `skill ×${s.skillXp.toFixed(2)} · attribute ×${s.trainXp.toFixed(2)}`;
      case 'fortune':
        return `loot ×${s.loot.toFixed(2)} · gold ×${s.goldGain.toFixed(2)}`;
    }
  }

  /** The rows of a group, as label and value. Rows that read only off base appear once they change. */
  function rows(id: Group): { label: string; value: string; tone?: 'up' | 'down' }[] {
    switch (id) {
      case 'offense':
        return [
          { label: 'Damage', value: fmt(s.damage) },
          { label: 'Speed', value: fmt(s.speed) },
          ...(Math.round(s.actionBar) !== BASE_ACTION_BAR ? [{ label: 'Action Bar', value: `${fmt(s.actionBar)} units` }] : []),
          { label: 'Attack Time', value: `${attackTime}s${s.extraSwings > 0 ? ` (+${s.extraSwings.toFixed(1)})` : ''}` },
          { label: 'Crit', value: pct(s.crit) },
          { label: 'Crit Damage', value: `×${s.critDamage.toFixed(2)}` },
          ...(s.penetration > 0 ? [{ label: 'Penetration', value: pct(s.penetration) }] : []),
          ...(s.splash > 0 ? [{ label: 'Splash Damage', value: pct(s.splash) }] : []),
          { label: 'Spell Power', value: fmt(s.spellPower) },
        ];
      case 'defense':
        return [
          { label: 'Armor', value: fmt(s.armor) },
          { label: 'Dodge', value: pct(s.dodge) },
          ...(s.parry > 0
            ? [
                { label: 'Parry', value: pct(s.parry) },
                { label: 'Riposte', value: pct(s.riposte) },
              ]
            : []),
          ...resistances.map((r) => ({
            label: `${typeName(r.type)} Res.`,
            value: pct(r.value),
            tone: r.value > 0 ? ('up' as const) : ('down' as const),
          })),
        ];
      case 'growth':
        return [
          { label: 'Skill XP', value: `×${s.skillXp.toFixed(2)}` },
          { label: 'Attribute XP', value: `×${s.trainXp.toFixed(2)}` },
        ];
      case 'fortune':
        return [
          { label: 'Loot Luck', value: `×${s.loot.toFixed(2)}` },
          { label: 'Gold Gain', value: `×${s.goldGain.toFixed(2)}` },
          { label: 'Travel Speed', value: `×${s.travelSpeed.toFixed(2)}` },
          ...(s.craftSpeed !== 1 ? [{ label: 'Craft Speed', value: `×${s.craftSpeed.toFixed(2)}` }] : []),
          ...(s.foodDuration !== 1 ? [{ label: 'Food Duration', value: pct(s.foodDuration) }] : []),
          ...(s.foodPotency !== 1 ? [{ label: 'Food Potency', value: pct(s.foodPotency) }] : []),
        ];
    }
  }
</script>

<Box title="Combat Stats" data-testid="combat-stats">
  {#each GROUPS as group (group.id)}
    <div class="group" class:open={open[group.id]}>
      <div class="head">
        <button type="button" class="name" aria-expanded={open[group.id]} onclick={() => (open[group.id] = !open[group.id])}>
          {open[group.id] ? '▾' : '▸'} {group.name}
        </button>
        <span class="sum">
          <Tip block>
            <span class="num line">{summary(group.id)}</span>
            {#snippet tip()}
              {#each group.explain as line, i (i)}
                <div class:tip-head={i === 0}>{line}</div>
              {/each}
            {/snippet}
          </Tip>
        </span>
      </div>
      {#if open[group.id]}
        <table>
          <tbody>
            {#each rows(group.id) as row (row.label)}
              <tr>
                <td class="dim">{row.label}</td>
                <td class="num" class:up={row.tone === 'up'} class:down={row.tone === 'down'}>{row.value}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      {/if}
    </div>
  {/each}
</Box>

<style>
  .group {
    margin-top: var(--space-1);
    border: var(--border);
  }

  .group:first-child {
    margin-top: 0;
  }

  .group.open {
    border-color: var(--color-accent);
  }

  /* The head has a fixed height: the summary is cut to its column, so a changing figure never moves the rows under it. */
  .head {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: var(--space-2);
    align-items: center;
    box-sizing: border-box;
    height: 1.75rem;
    padding: 0 var(--space-2);
  }

  .name {
    padding: 0;
    border: none;
    background: none;
    color: var(--color-text);
    font: inherit;
    font-size: var(--text-sm);
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
  }

  .name:focus-visible {
    outline: 2px solid var(--color-accent);
    outline-offset: 1px;
  }

  .sum {
    overflow: hidden;
    color: var(--color-text-dim);
    font-size: 0.75rem;
    text-align: right;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* A block of the column's width: a figure changing moves no box. */
  .line {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    font-size: var(--text-sm);
  }

  td {
    padding: 2px var(--space-2);
  }

  td:last-child {
    text-align: right;
  }

  .dim {
    color: var(--color-text-dim);
  }

  .num {
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
  }

  .up {
    color: var(--color-ok);
  }

  .down {
    color: var(--color-danger);
  }

  .tip-head {
    font-weight: 600;
  }
</style>
