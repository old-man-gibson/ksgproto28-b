<script lang="ts">
  import type { DeepReadonly } from '../../kernel';
  import { send, viewOf } from '../../ui/game.svelte';
  import { damageTypeName } from '../mutagens';
  import runecarving, { describeRuneEffect, socketRune, unsocketRune } from '../runecarving';
  import { HAND_SLOTS, WIELD_NAMES, wieldNote, wieldOf } from './wield';
  import { itemDefOf, resolveRune, runeContextFor, runeEffectAt, type SlotId } from './defs';
  import { describeMod, fmt } from './format';
  import type { ItemRow } from './index';

  /**
   * The body of an item's window: what it is, what it gives, what it needs,
   * and its rune slots, which a select fills and a button empties. Port of
   * the old `itemDetail` and `sockets` snippets of `panels/EquipmentPanel.svelte`.
   * `worn` is the slot it is worn in, for the hand fit note.
   */
  interface Props {
    item: DeepReadonly<ItemRow>;
    worn?: SlotId | null;
    runesOpen: boolean;
    /** The worn slot is a grip the mind holds: the line that says so (`floatingWornLine`). UI port U5b. */
    floating?: string | null;
    /** Why the last socket action was refused. */
    onreason?: (reason: string | null) => void;
  }

  let { item, worn = null, runesOpen, floating = null, onreason }: Props = $props();

  const def = $derived(itemDefOf(item));
  const context = $derived(def ? runeContextFor(def.slot) : 'armor');
  const carving = $derived(viewOf(runecarving));
  /** Everything that can go into a slot: the catalogue pile and the carvings. */
  const socketable = $derived([...carving.pile, ...carving.carved]);

  function act(result: { ok: boolean; reason?: string }): void {
    onreason?.(result.ok ? null : (result.reason ?? null));
  }

  const lineOf = (effects: readonly { context: string; text: string }[]) => effects.find((e) => e.context === context)?.text ?? 'inert';
</script>

{#if def}
  {#if def.desc}<p class="desc">{def.desc}</p>{/if}
  {#if HAND_SLOTS.includes(def.slot)}
    <div class="wield">
      {WIELD_NAMES[wieldOf(def)]}{wieldOf(def) === 'two_handed' ? ' — fills both hands' : ''}
      {#if worn && wieldNote(def, worn)}<span class="misfit">· {wieldNote(def, worn)}</span>{/if}
    </div>
    {#if floating}<div class="wield floating" data-testid="floating-line">{floating}</div>{/if}
  {/if}
  {#if def.mainHand}<div class="mod hand">🤜 Main hand — {def.mainHand.desc}</div>{/if}
  {#if def.offHand}<div class="mod hand">🤛 Off hand — {def.offHand.desc}</div>{/if}
  <div class="section">
    {#each def.mods as mod, i (i)}<div class="mod">{describeMod(mod)}</div>{/each}
    {#each item.affix?.mods ?? [] as mod, i (i)}<div class="mod affix">{describeMod(mod)} — {item.affix?.name}</div>{/each}
    {#if def.bonusDamage}<div class="mod">on hit: +{fmt(def.bonusDamage.value)} {damageTypeName(def.bonusDamage.type)}</div>{/if}
    {#if def.mods.length === 0 && !item.affix && !def.bonusDamage}<div class="dim">No stat bonuses.</div>{/if}
  </div>
  {#if item.requires}
    <div class="reqs" class:met={item.canEquip}>{item.canEquip ? '✔' : '🔒'} Requires {item.requires}</div>
  {/if}
  {#if runesOpen && item.slots > 0}
    <div class="section" data-testid="sockets">
      <div class="dim">Rune slots</div>
      {#each item.runes as ref, i (i)}
        {@const rune = resolveRune(ref)}
        <div class="socket">
          <span>{rune.icon} {rune.name}</span>
          <span class="dim">{describeRuneEffect(runeEffectAt(ref, context))}</span>
          <button type="button" class="small" onclick={() => act(send(unsocketRune({ uid: item.uid, index: i })))}>Remove</button>
        </div>
      {/each}
      {#each { length: item.slots - item.runes.length } as _, i (i)}
        <select
          class="socket-select"
          disabled={socketable.length === 0}
          onchange={(e) => {
            const picked = e.currentTarget.value;
            e.currentTarget.value = '';
            if (picked) act(send(socketRune({ uid: item.uid, ref: picked })));
          }}
        >
          <option value="">{socketable.length === 0 ? '◇ empty rune slot: no runes held' : '◇ empty rune slot'}</option>
          {#each socketable as opt (opt.ref)}
            <option value={opt.ref}>{opt.icon} {opt.name}{opt.qty > 1 ? ` ×${opt.qty}` : ''} → {lineOf(opt.effects)}</option>
          {/each}
        </select>
      {/each}
    </div>
  {/if}
{/if}

<style>
  .desc {
    margin: 0 0 var(--space-2);
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }

  .wield {
    margin-bottom: var(--space-2);
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }

  .misfit {
    color: var(--color-danger);
  }

  .wield.floating {
    color: var(--color-accent);
  }

  .section {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin: var(--space-2) 0;
  }

  .mod {
    color: var(--pool-xp-ink);
    font-size: var(--text-sm);
  }

  .mod.hand {
    color: var(--color-accent);
  }

  .dim {
    color: var(--color-text-dim);
    font-size: var(--text-sm);
  }

  .reqs {
    color: var(--color-danger);
    font-size: var(--text-sm);
  }

  .reqs.met {
    color: var(--color-ok);
  }

  .socket {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    font-size: var(--text-sm);
  }

  .socket-select,
  .small {
    padding: 2px var(--space-2);
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    background: var(--color-surface-raised);
    color: var(--color-text);
    font: inherit;
    font-size: var(--text-sm);
  }

  .small {
    cursor: pointer;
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
  button:focus-visible,
  select:focus-visible {
    outline: var(--ring-w) solid var(--ring);
    outline-offset: var(--ring-offset);
  }
</style>
