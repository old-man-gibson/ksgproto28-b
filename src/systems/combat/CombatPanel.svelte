<script module lang="ts">
  import { soleCombatActivity, SPOTS } from '../world';

  /** The hunt button's mark while the hunt runs (old `CombatPanel.svelte` 664). */
  export const RUNNING = ' · running';

  /**
   * Every text the hunt button can show: the sole hunt of every spot in
   * content, each with the running mark. They are the hidden sizers of the
   * button's one grid cell (the old build's hidden sizer, as
   * `Figure.svelte`), so the button keeps one width at every spot, running
   * or not, and nothing in it moves on a walk (UI port U9c).
   */
  export const HUNT_WIDEST: readonly string[] = [
    ...new Set(
      Object.values(SPOTS).flatMap((spot) => {
        const hunt = soleCombatActivity(spot);
        return hunt ? [`${hunt.icon} ${hunt.name}${RUNNING}`] : [];
      }),
    ),
  ];
</script>

<script lang="ts">
  import Button from '../../ui/components/Button.svelte';
  import { send, viewOf } from '../../ui/game.svelte';
  import { targetNow } from '../../ui/tutorialScreen';
  import martial from '../martial';
  import MartialPlanner from '../martial/MartialPlanner.svelte';
  import { MONSTER_LIST } from '../monsters';
  import world, { selectActivity } from '../world';
  import ActiveSkills from './ActiveSkills.svelte';
  import BattleStage from './BattleStage.svelte';
  import CombatStyle from './CombatStyle.svelte';
  import FightFeed from './FightFeed.svelte';
  import combat, { hunt, setHuntRest, stopHunt, type EncounterSite } from './index';

  // The combat panel: the stage first (it is what the panel is for), the
  // hunt row under it, the fight feed last. Port of the old CombatPanel.
  // Layout rule: nothing here changes size or position with per-tick or
  // per-fight state. The stage, the status line and the feed are reserved at
  // fixed heights whether a fight is open or not.
  const view = $derived(viewOf(combat));
  const place = $derived(viewOf(world));
  /** The position planner shows once the martial shutter is open, as the old. */
  const martialOpen = $derived(viewOf(martial).unlocked);
  /** Floor 0's fight steps bring the stage into view (`systems/tutorial/focus.ts`); no glow over a running fight. */
  const stageTarget = $derived(targetNow() === 'stage');

  /**
   * The spot's one hunt (the old `soleCombatActivity`): the Location panel's
   * activity, same toggle and locks, so a fight starts without leaving this
   * panel. None while walking.
   */
  const soleHunt = $derived(place.travel ? null : soleCombatActivity(SPOTS[place.spot.id]));
  const huntRunning = $derived(!!soleHunt && place.activity?.id === soleHunt.id);

  /** The rest rule's thresholds: off, then 10% to 90%. */
  const REST_AT = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];

  // Dev encounter: a dev build only. The panel builds a site from a monster
  // and a level picked here. A production build has no picker; hunts start
  // from the world's spots.
  const DEV = import.meta.env.DEV;
  let monsterId = $state('forest_rat');
  let level = $state(1);
  let lastReason = $state<string | null>(null);

  const monsters = DEV ? [...MONSTER_LIST].sort((a, b) => a.name.localeCompare(b.name)) : [];

  /** Send, and keep the reason when it was not done. */
  function run(result: { ok: boolean; reason?: string }): void {
    lastReason = result.ok ? null : (result.reason ?? 'not done');
  }

  function start() {
    const def = MONSTER_LIST.find((m) => m.id === monsterId);
    const lv = Math.max(1, Math.floor(level) || 1);
    const site: EncounterSite = {
      id: `dev_${monsterId}`,
      name: `Dev: ${def?.name ?? monsterId}`,
      encounters: [{ monsterId, weight: 1, level: [lv, lv] }],
    };
    run(send(hunt({ site })));
  }

  const status = $derived(
    lastReason
      ? `Not done: ${lastReason}.`
      : view.inFight
        ? view.forced
          ? 'Forced fight. It cannot be left.'
          : `Fighting at ${view.site?.name ?? 'the site'}.`
        : view.resting
          ? 'Resting before the next fight.'
          : view.hunting
            ? `Hunting at ${view.site?.name ?? 'the site'}. Next fight in ${view.respawnIn.toFixed(1)} s.`
            : 'No hunt is on.',
  );
</script>

<section class="panel" aria-label="Combat">
  <!-- The fight, drawn. Between fights it stays up, showing the place and what it waits on. -->
  <div class="stage-box" class:tutorial-target={stageTarget} data-testid="stage-box">
    <BattleStage startBelow={soleHunt} />
  </div>

  <!-- The player's own rule between fights. It applies to hunts only: forced fights start regardless. -->
  <div class="hunt-row" data-testid="hunt-row">
    <!-- The hunt's own line, laid out whether the place has a hunt or not: the button comes and goes as the
         player walks, and a row that wrapped with it moved the panel under it (UI port U9's box sampling). -->
    <div class="hunt-slot" data-testid="hunt-slot">
      {#if soleHunt}
        <Button
          pressed={huntRunning}
          disabled={place.recovering || view.forced}
          title={huntRunning ? 'Running. Click to stop.' : 'Start this hunt.'}
          onclick={() => run(send(selectActivity({ activity: huntRunning ? null : soleHunt.id })))}
        >
          <span class="hunt-label">
            {#each HUNT_WIDEST as sizer (sizer)}<span class="hunt-sizer" aria-hidden="true">{sizer}</span>{/each}
            <span class="hunt-name" data-testid="hunt-name"
              >{soleHunt.icon} {soleHunt.name}{#if huntRunning}<span class="run-mark">{RUNNING}</span>{/if}</span
            >
          </span>
        </Button>
      {/if}
    </div>
    <label class="rest">
      Rest before the next fight when HP is below
      <select
        value={String(view.huntRest.at)}
        onchange={(e) => run(send(setHuntRest({ at: Number(e.currentTarget.value), toFull: view.huntRest.toFull })))}
        data-testid="hunt-rest-at"
      >
        <option value="0">off</option>
        {#each REST_AT as v (v)}
          <option value={String(v)}>{Math.round(v * 100)}%</option>
        {/each}
      </select>
    </label>
    <label class="rest">
      <span class:unset={view.huntRest.at <= 0}>until</span>
      <select
        value={view.huntRest.toFull ? 'full' : 'at'}
        disabled={view.huntRest.at <= 0}
        onchange={(e) => run(send(setHuntRest({ at: view.huntRest.at, toFull: e.currentTarget.value === 'full' })))}
        data-testid="hunt-rest-until"
      >
        <option value="full">full HP</option>
        <option value="at">the threshold</option>
      </select>
    </label>
    <span class="grow"></span>
    <Button onclick={() => run(send(stopHunt()))}>Abandon</Button>
  </div>

  <p class="status" role="status" data-testid="combat-status">{status}</p>

  <!-- The stance and the actives side by side; they stack on a narrow panel (the panel's width, not the window's). -->
  <div class="loadout-box">
    <div class="loadout">
      <CombatStyle />
      <ActiveSkills />
    </div>
  </div>

  <!-- The same plan, arranged on the position graph instead of in a list. Folded by default: the list above is the working surface. -->
  {#if martialOpen}<MartialPlanner />{/if}

  <FightFeed />

  {#if DEV}
    <div class="card controls">
      <label class="field">
        <span class="dim">Monster (dev build)</span>
        <select bind:value={monsterId} data-testid="combat-monster">
          {#each monsters as m (m.id)}
            <option value={m.id}>{m.name} ({m.tier})</option>
          {/each}
        </select>
      </label>
      <label class="field narrow">
        <span class="dim">Level</span>
        <input type="number" min="1" max="99" bind:value={level} data-testid="combat-level" />
      </label>
      <div class="buttons">
        <Button variant="primary" onclick={start}>Start</Button>
      </div>
    </div>
  {/if}
</section>

<style>
  .panel {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    max-width: 56rem;
  }

  .card {
    padding: var(--space-3);
    border: var(--border);
    border-radius: var(--radius);
    background: var(--color-surface);
  }

  .loadout-box {
    container-type: inline-size;
  }

  .loadout {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: var(--space-3);
    align-items: start;
  }

  @container (max-width: 640px) {
    .loadout {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  /* The rest rule, a slim row under the stage it governs. */
  .hunt-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2) var(--space-3);
    font-size: var(--text-sm);
  }

  /* One button tall (a button's padding, line and border, or the tap size), with or without the button. */
  .hunt-slot {
    flex: 0 0 100%;
    display: flex;
    min-height: max(var(--tap), calc(2 * var(--space-2) + 1.4em + 2px));
  }

  .rest {
    display: flex;
    align-items: center;
    gap: var(--space-1);
  }

  /* "until" is there with the rule off, greyed: setting the rule moves
     nothing. The word only; the select carries the disabled look (U9b). */
  .unset {
    opacity: 0.5;
  }

  /* The hunt's name in a slot as wide as the widest text the button can show,
     running mark included (the hidden sizers): one width at every spot,
     running or not (UI port U9c). The name starts at the slot's start, the
     mark follows it, as the old button read. */
  .hunt-label {
    display: inline-grid;
  }

  .hunt-sizer,
  .hunt-name {
    grid-area: 1 / 1;
    text-align: start;
    white-space: nowrap;
  }

  .hunt-sizer {
    visibility: hidden;
  }

  .run-mark {
    opacity: 0.8;
  }

  .grow {
    flex: 1;
  }

  .controls {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: var(--space-3);
  }

  .field {
    display: flex;
    flex: 1 1 12rem;
    flex-direction: column;
    gap: var(--space-1);
    min-width: 0;
  }

  .field.narrow {
    flex: 0 0 5rem;
  }

  select,
  input {
    box-sizing: border-box;
    min-height: var(--tap);
    padding: 0 var(--space-2);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
  }

  .field select,
  .field input {
    width: 100%;
  }

  .buttons {
    display: flex;
    gap: var(--space-2);
  }

  /* One line, always present: the text changes, the height does not. */
  .status {
    height: 1.5rem;
    margin: 0;
    overflow: hidden;
    color: var(--color-text-dim);
    font-size: var(--text-sm);
    line-height: 1.5rem;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .dim {
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }

  /* Disabled (the old shared cue): a dashed edge, no fill, the disabled ink,
     greyscale, full opacity. */
  select:disabled {
    border-style: dashed;
    border-color: var(--text-off);
    background: transparent;
    color: var(--text-off);
    cursor: not-allowed;
    filter: grayscale(1);
    opacity: 1;
  }

  /* The focus ring (the old shared cue; docs/UI.md, U9b). */
  select:focus-visible,
  input:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }
</style>
