<script lang="ts">
  import items, { fmt, pct } from '../systems/items';
  import stats, { BASE_ACTION_BAR, RES_STAT_BY_TYPE, type DamageType, type StatKey } from '../systems/stats';
  import Box from './components/Box.svelte';
  import Tip from './components/Tip.svelte';
  import TipLines from './components/TipLines.svelte';
  import { viewOf } from './game.svelte';
  import { statTipLines } from './statTips';
  import { attackSeconds, expectedHitTaken, REFERENCE_BLOW, roughDps } from './statSummary';

  /**
   * The combat stats in four groups, each with one rough number in its head
   * (statSummary.ts says what it leaves out). A click on a group's name opens
   * its rows; a click on the summary opens its card, a click on a row's name
   * opens the row's breakdown (old `statTipLines`, `statTips.ts`, UI port U5).
   * Port of the old sidebar's Combat Stats panel (`panels/Sidebar.svelte`).
   *
   * The box sits last in the rail: a row that appears in an open group (a
   * resistance, Parry) grows it at the bottom of the column and moves
   * nothing above it.
   */
  type Group = 'offense' | 'defense' | 'growth' | 'fortune';
  let open = $state<Record<Group, boolean>>({ offense: false, defense: false, growth: false, fortune: false });

  const view = $derived(viewOf(stats));
  const s = $derived(view.stats);
  /** The weapon in hand: Damage's card lists its typed on-hit riders. */
  const weapon = $derived(viewOf(items).slots.find((row) => row.slot === 'weapon')?.item ?? null);
  const attackTime = $derived(attackSeconds(s).toFixed(1));
  const typeName = (type: string) => type.charAt(0).toUpperCase() + type.slice(1);
  const resistances = $derived(
    (Object.entries(RES_STAT_BY_TYPE) as [DamageType, StatKey][])
      .map(([type, key]) => ({ type, key, value: s[key] }))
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

  /**
   * The rows of a group, as label, value and the stat whose breakdown the
   * label opens. Rows that read only off base appear once they change.
   */
  function rows(id: Group): { label: string; value: string; key: StatKey | 'attackTime'; tone?: 'up' | 'down' }[] {
    switch (id) {
      case 'offense':
        return [
          { label: 'Damage', value: fmt(s.damage), key: 'damage' },
          { label: 'Speed', value: fmt(s.speed), key: 'speed' },
          ...(Math.round(s.actionBar) !== BASE_ACTION_BAR ? [{ label: 'Action Bar', value: `${fmt(s.actionBar)} units`, key: 'actionBar' as const }] : []),
          { label: 'Attack Time', value: `${attackTime}s${s.extraSwings > 0 ? ` (+${s.extraSwings.toFixed(1)})` : ''}`, key: 'attackTime' },
          { label: 'Crit', value: pct(s.crit), key: 'crit' },
          { label: 'Crit Damage', value: `×${s.critDamage.toFixed(2)}`, key: 'critDamage' },
          ...(s.penetration > 0 ? [{ label: 'Penetration', value: pct(s.penetration), key: 'penetration' as const }] : []),
          ...(s.splash > 0 ? [{ label: 'Splash Damage', value: pct(s.splash), key: 'splash' as const }] : []),
          { label: 'Spell Power', value: fmt(s.spellPower), key: 'spellPower' },
        ];
      case 'defense':
        return [
          { label: 'Armor', value: fmt(s.armor), key: 'armor' },
          { label: 'Dodge', value: pct(s.dodge), key: 'dodge' },
          ...(s.parry > 0
            ? [
                { label: 'Parry', value: pct(s.parry), key: 'parry' as const },
                { label: 'Riposte', value: pct(s.riposte), key: 'riposte' as const },
              ]
            : []),
          ...resistances.map((r) => ({
            label: `${typeName(r.type)} Res.`,
            value: pct(r.value),
            key: r.key,
            tone: r.value > 0 ? ('up' as const) : ('down' as const),
          })),
        ];
      case 'growth':
        return [
          { label: 'Skill XP', value: `×${s.skillXp.toFixed(2)}`, key: 'skillXp' },
          { label: 'Attribute XP', value: `×${s.trainXp.toFixed(2)}`, key: 'trainXp' },
        ];
      case 'fortune':
        return [
          { label: 'Loot Luck', value: `×${s.loot.toFixed(2)}`, key: 'loot' },
          { label: 'Gold Gain', value: `×${s.goldGain.toFixed(2)}`, key: 'goldGain' },
          { label: 'Travel Speed', value: `×${s.travelSpeed.toFixed(2)}`, key: 'travelSpeed' },
          ...(s.craftSpeed !== 1 ? [{ label: 'Craft Speed', value: `×${s.craftSpeed.toFixed(2)}`, key: 'craftSpeed' as const }] : []),
          ...(s.foodDuration !== 1 ? [{ label: 'Food Duration', value: pct(s.foodDuration), key: 'foodDuration' as const }] : []),
          ...(s.foodPotency !== 1 ? [{ label: 'Food Potency', value: pct(s.foodPotency), key: 'foodPotency' as const }] : []),
        ];
    }
  }
</script>

{#snippet statTip(key: StatKey)}
  <TipLines lines={statTipLines(view, key, weapon)} />
{/snippet}

<!-- The old Attack Time card: the formula with today's numbers, Attack Speed's breakdown, the floor's extra hits. -->
{#snippet attackTip()}
  <TipLines
    lines={[
      { text: 'Action Bar ÷ (Speed × Attack Speed)', kind: 'base' },
      { text: `${fmt(s.actionBar)} ÷ (${fmt(s.speed)} × ${s.attackSpeed.toFixed(2)})`, kind: 'line' },
      { text: `= ${attackTime}s per attack`, kind: 'total' },
    ]}
  />
  {#if s.attackSpeed !== 1}
    <TipLines lines={[{ text: `Attack Speed ×${s.attackSpeed.toFixed(2)}:`, kind: 'sub' }]} />
    {@render statTip('attackSpeed')}
  {/if}
  {#if s.extraSwings > 0}
    <TipLines lines={[{ text: `At the 0.5s floor: overflow lands as +${s.extraSwings.toFixed(2)} hits per swing`, kind: 'sub' }]} />
  {/if}
{/snippet}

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
              {@const key = row.key}
              <tr data-testid="stat-row-{key}">
                <td class="dim">
                  <Tip>
                    {row.label}
                    {#snippet tip()}
                      {#if key === 'attackTime'}
                        {@render attackTip()}
                      {:else if key === 'parry'}
                        <TipLines
                          lines={[{ text: `Turn a blow aside and cut back for ${pct(s.riposte, 0)} of your damage: free, it never touches your action bar.`, kind: 'base' }]}
                        />
                        {@render statTip('parry')}
                      {:else}
                        {@render statTip(key)}
                      {/if}
                    {/snippet}
                  </Tip>
                </td>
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
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }

  .sum {
    overflow: clip;
    /* The focus ring of the figure it holds paints past the clip (docs/UI.md, U9b). */
    overflow-clip-margin: var(--ring-reach);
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
