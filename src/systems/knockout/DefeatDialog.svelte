<script lang="ts">
  import { untrack } from 'svelte';
  import type { DeepReadonly } from '../../kernel';
  import { send, viewOf } from '../../ui/game.svelte';
  import combat, { dropKeptFight, keepLastFight, type FightLedger } from '../combat';
  import FightSummary from '../combat/FightSummary.svelte';
  import knockout from './index';

  // The defeat summary: opens once per lost fight, and only when no return
  // or fallback follows it (`defeatDialogDue`), as the old `App.svelte` did.
  // A knockout the return handles is marked seen without opening, so the
  // dialog does not appear later when that return ends. The fight ledger is
  // the combat system's (`lastFight`). Which fight was seen is page state, not
  // save state: the old build kept it in the UI too.
  //
  // The window is the old one (`combat/FightSummary.svelte`, the old
  // `DefeatModal`), the same the Combat panel opens for the last fight and a
  // notebook entry. It prints the cause only when the ledger has one, as the
  // old window did (UI port U4).
  const fights = $derived(viewOf(combat));
  const down = $derived(viewOf(knockout));

  let seen = $state<number | null>(untrack(() => viewOf(combat).lastFight?.endedAt ?? null));
  let shown = $state<DeepReadonly<FightLedger> | null>(null);

  $effect(() => {
    const led = fights.lastFight;
    if (!led || led.outcome === 'won' || led.endedAt === seen) return;
    seen = led.endedAt;
    if (down.defeatDialogDue) shown = led;
  });

  const kept = $derived(!!shown && fights.notebook.some((e) => e.id === shown!.endedAt));
  /** The keep command keeps the last fight: a window over an older one can only drop it. */
  const keepable = $derived(!!shown && (kept || fights.lastFight?.endedAt === shown.endedAt));

  /** The old keep button: a toggle. A kept fight is dropped from the notebook. */
  function toggleKeep(led: DeepReadonly<FightLedger>): void {
    if (kept) send(dropKeptFight({ id: led.endedAt }));
    else send(keepLastFight());
  }
</script>

{#if shown}
  <FightSummary ledger={shown} {kept} onkeep={keepable ? () => toggleKeep(shown!) : undefined} onclose={() => (shown = null)} />
{/if}
