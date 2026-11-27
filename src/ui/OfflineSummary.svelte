<script lang="ts">
  import { MS_PER_TICK } from '../kernel';
  import Button from './components/Button.svelte';
  import Modal from './components/Modal.svelte';
  import { fmt } from '../systems/items';
  import { msToTime } from './format';
  import GlyphText from './icons/GlyphText.svelte';
  import { nothingHappened, type OfflineSummary } from './offline';

  /**
   * What a catch-up of a minute or more did. Port of the old
   * `OfflineModal.svelte`. Opens after the catch-up's state is loaded; the
   * close control, Escape, a press on the backdrop or Continue close it.
   * B1 (the new return report) is not this dialog (docs/UI.md, D7).
   */
  let { summary, onclose }: { summary: OfflineSummary; onclose: () => void } = $props();

  const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
  const time = (ticks: number) => msToTime(ticks * MS_PER_TICK);
</script>

<Modal {onclose}>
  {#snippet title()}<GlyphText text="⏳ Time away" />{/snippet}
  <div class="summary" data-testid="offline-summary">
    <p class="dim">
      While you were away for {msToTime(summary.ms)}{summary.capped ? ' (capped at 8h)' : ''}:
    </p>
    <ul>
      {#if summary.kills > 0}
        <li><GlyphText text="☠️" /> Defeated <b>{fmt(summary.kills)}</b> {plural(summary.kills, 'monster', 'monsters')}</li>
      {/if}
      {#if summary.goldGained > 0}
        <li><GlyphText text="🪙" /> Earned <b>{fmt(summary.goldGained)}</b> gold</li>
      {/if}
      {#if summary.itemsGained > 0}
        <li><GlyphText text="📦" /> Found <b>{summary.itemsGained}</b> {plural(summary.itemsGained, 'item', 'items')}</li>
      {/if}
      {#each summary.attrLevels as a (a.id)}
        <li><GlyphText text="📈" /> {a.name} +{a.gained} {plural(a.gained, 'level', 'levels')}</li>
      {/each}
      {#each summary.skillLevels as s (s.id)}
        <li><GlyphText text="📜" /> {s.name} +{s.gained} {plural(s.gained, 'level', 'levels')}</li>
      {/each}
      {#if summary.firstCalm}<li><GlyphText text={summary.firstCalm} /></li>{/if}
      {#if summary.ladderEnd}<li><GlyphText text={summary.ladderEnd} /></li>{/if}
      {#if summary.festivalSkipped}
        <!-- The festival's clock runs only while the game does: that part of the absence did not happen. -->
        <li data-testid="offline-festival">
          <GlyphText text="🎪" /> The Vermin Festival held you for {time(summary.festivalSkipped)}: not simulated.
          {#if summary.festivalBanked}
            <GlyphText text="{time(summary.festivalBanked)} of it went to banked bonus time (⏩){summary.festivalBanked < summary.festivalSkipped ? '; the bank is full' : ''}." />
          {:else}
            The bonus time bank is full, so none of it was banked.
          {/if}
        </li>
      {:else if nothingHappened(summary)}
        <li class="dim">Nothing happened. Pick an activity before you leave.</li>
      {/if}
    </ul>
    <div class="actions">
      <Button variant="primary" onclick={onclose}>Continue</Button>
    </div>
  </div>
</Modal>

<style>
  .summary p {
    margin: 0 0 var(--space-2);
  }

  .dim {
    color: var(--color-text-dim);
  }

  ul {
    margin: 0 0 var(--space-3);
    padding-left: var(--space-5);
    line-height: 1.7;
  }

  .actions {
    display: flex;
    justify-content: flex-end;
  }
</style>
