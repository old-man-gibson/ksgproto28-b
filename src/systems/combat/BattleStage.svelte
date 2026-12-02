<script lang="ts">
  import { untrack } from 'svelte';
  import { PLAYER as PLAYER_ENTITY, type DeepReadonly } from '../../kernel';
  import Figure from '../../ui/components/Figure.svelte';
  import Tip from '../../ui/components/Tip.svelte';
  import { IdSlots, type Slot } from '../../ui/slots';
  import { game, onGameEvent, viewOf } from '../../ui/game.svelte';
  import ArtIcon from '../../ui/icons/ArtIcon.svelte';
  import { enemyArtUrl } from '../../ui/licensed';
  import { sceneFor } from '../atlas/plan';
  import clock from '../clock';
  import counters from '../counters';
  import { fmt } from '../items/format';
  import { RARITIES, TIERS } from '../monsters';
  import resources from '../resources';
  import stats from '../stats';
  import statuses, { statusTipLines, type StatusView } from '../statuses';
  import styles from '../styles';
  import weather, { openSkyRegion } from '../weather';
  import world, { SPOTS } from '../world';
  import combat, { actionShown, barFilled, POSITION_MODS, restTarget, type EnemyView } from './index';
  import { nightAt } from '../atlas';
  import {
    anyLineRolls,
    glyphOf,
    hasAura,
    idleLine,
    playerPlace,
    PLAYER_ACTOR,
    sizeOf,
    slotsFor,
    StageWatch,
    type FloatKind,
    type SceneId,
    type StageEvent,
  } from './stage';
  import RaidTrack from './RaidTrack.svelte';
  import SceneBackdrop from './SceneBackdrop.svelte';

  /**
   * The fight, drawn: you on the left, the formation on the right in its
   * slots, and the fight's events as motion: a lunge when a bar fires, a
   * flash and a number when a blow lands, a fade when something dies. Port of
   * the old `lib/BattleStage.svelte`.
   *
   * Every readout is read off the published views after each publish
   * (`stage.ts` `StageWatch` compares two of them), so no animation can
   * disagree with the numbers and no view is rebuilt for the motion.
   *
   * Layout rule: nothing here moves or resizes with per-tick or per-fight
   * state. The stage has a fixed height; each actor is absolutely placed in
   * its slot with a fixed width and height (the name is cut, the body is a
   * fixed box); the bars fill by `transform`, not by width; the idle line has
   * a fixed box. Motion is `transform` and `opacity` only.
   *
   * `startBelow`: the hunt the button under the stage starts (the old
   * `soleCombatActivity`). The idle line names it instead of the Location panel.
   */
  let { startBelow = null }: { startBelow?: { icon: string; name: string } | null } = $props();

  const fight = $derived(viewOf(combat));
  const place = $derived(viewOf(world));
  const counts = $derived(viewOf(counters).counts);
  const held = $derived(viewOf(statuses).entities);
  /**
   * A foe's condition icons: each keeps its place while it lasts, one that
   * ends leaves a gap the next takes (`src/ui/slots.ts`, UI port U9f). One
   * memory per foe, dropped when the foe holds no condition. The page's
   * memory, not the fight's.
   */
  const foeMemory = new Map<string, IdSlots<DeepReadonly<StatusView>>>();
  const foeSlots = $derived.by(() => {
    const out: Record<string, Slot<DeepReadonly<StatusView>>[]> = {};
    for (const [entity, list] of Object.entries(held)) {
      let memory = foeMemory.get(entity);
      if (!memory) foeMemory.set(entity, (memory = new IdSlots((s) => s.id)));
      out[entity] = memory.place(list);
    }
    for (const entity of [...foeMemory.keys()]) if (!(entity in held)) foeMemory.delete(entity);
    return out;
  });
  /** Every place's label: the pill is as wide as the widest, so a walk changes no box on the line (UI port U9f). */
  const PLACE_WIDEST: readonly string[] = [...new Set(Object.values(SPOTS).map((s) => `${s.icon} ${s.name}`))];
  const stance = $derived(viewOf(styles).effective);
  const hpPool = $derived(viewOf(resources).pools.find((p) => p.id === 'hp')!);
  /** The clock tick, for the foe's last action. */
  const now = $derived(viewOf(clock).totalTicks);

  const spot = $derived(SPOTS[place.spot.id]);
  /** The backdrop: the spot's own scene, its area's, or one its tags pick (`sceneFor`). */
  const scene = $derived((spot ? sceneFor(spot) : 'town') as SceneId);
  const limit = $derived(spot?.fightLimit ?? 0);
  const fightsWon = $derived(limit > 0 ? (counts[`fights:${place.spot.id}`] ?? 0) : 0);
  const cleared = $derived(limit > 0 && fightsWon >= limit);
  const canHunt = $derived(!!spot?.activities?.some((a) => a.kind === 'hunt'));
  const hunting = $derived(place.activity?.kind === 'hunt');

  let stageWidth = $state(800);
  const SLOTS = $derived(slotsFor(stageWidth));
  const PLAYER = $derived(playerPlace(stageWidth));

  /** No line of the spot rolls now. The clock and the sky are read only between fights, for a spot with lines. */
  const nobodyLeft = $derived.by(() => {
    if (fight.inFight || cleared || !canHunt || !place.standing) return false;
    const lines = place.standing;
    if (lines.length === 0) return true;
    const dayparts = lines.some((l) => l.daypart);
    const night = dayparts ? nightAt(viewOf(clock).totalTicks) : false;
    const region = lines.some((l) => l.sky) ? openSkyRegion(place.spot.id) : null;
    const sky = region ? (viewOf(weather).skies[region] ?? null) : null;
    return !anyLineRolls(lines, night, sky);
  });

  const idle = $derived(
    idleLine({
      spotName: place.spot.name,
      recovering: place.recovering,
      hunting,
      resting: fight.resting,
      hpShare: hpPool.max > 0 ? hpPool.value / hpPool.max : 0,
      restAt: restTarget(fight.huntRest),
      cleared,
      nobodyLeft,
      respawnTicks: Math.round(fight.respawnIn * 10),
      startBelow,
      canHunt,
    }),
  );

  // ---- motion ----

  interface Floater {
    id: number;
    x: number;
    y: number;
    text: string;
    kind: FloatKind;
  }
  interface Ghost {
    id: string;
    slot: number;
    icon: string;
    art: string | null;
    name: string;
    defId: string;
    range: string;
  }

  let floaters = $state<Floater[]>([]);
  let ghosts = $state<Ghost[]>([]);
  /** Short-lived pose per actor (an entity id, or the player): hit, lunge, spawn. */
  let pose = $state<Record<string, string>>({});
  let banner = $state<string | null>(null);

  const watch = new StageWatch();
  let floaterSeq = 1;
  /** The last frame's monsters, for the ghost of one that died. */
  let lastFoes = new Map<string, { defId: string; range: string }>();
  const timers = new Set<ReturnType<typeof setTimeout>>();
  function later(ms: number, run: () => void): void {
    const t = setTimeout(() => {
      timers.delete(t);
      run();
    }, ms);
    timers.add(t);
  }
  $effect(() => () => {
    for (const t of timers) clearTimeout(t);
    timers.clear();
  });

  function floatText(amount: number | null, kind: FloatKind): string {
    if (kind === 'note') return 'dodge';
    const n = fmt(amount ?? 0);
    if (kind === 'crit') return `${n}!`;
    if (kind === 'heal') return `+${n}`;
    return `−${n}`;
  }

  function float(x: number, y: number, text: string, kind: FloatKind): void {
    // A small sideways spread, so two numbers in one slot do not print over each other.
    const seq = floaterSeq++;
    const f = { id: seq, x: x + (((seq * 7) % 7) - 3), y, text, kind };
    floaters = [...floaters.slice(-14), f];
    later(1100, () => (floaters = floaters.filter((o) => o.id !== f.id)));
  }

  function strike(actor: string, what: string, ms: number): void {
    pose = { ...pose, [actor]: what };
    later(ms, () => {
      if (pose[actor] === what) {
        const { [actor]: _, ...rest } = pose;
        pose = rest;
      }
    });
  }

  function play(events: StageEvent[]): void {
    for (const e of events) {
      if (e.kind === 'spawn') strike(e.entity, 'spawn', 420);
      else if (e.kind === 'pose') strike(e.actor, e.pose, e.ms);
      else if (e.kind === 'float') {
        if (e.slot === null) float(PLAYER.x, PLAYER.y + (e.style === 'note' ? 40 : 34), floatText(e.amount, e.style), e.style);
        else {
          const at = SLOTS[e.slot];
          float(at.x, at.y + 30 * at.s, floatText(e.amount, e.style), e.style);
        }
      } else if (e.kind === 'ghost') {
        const was = lastFoes.get(e.entity);
        const g: Ghost = { id: e.entity, slot: e.slot, icon: e.icon, art: e.art, name: e.name, defId: was?.defId ?? '', range: was?.range ?? 'melee' };
        ghosts = [...ghosts, g];
        later(800, () => (ghosts = ghosts.filter((o) => o.id !== g.id)));
      } else if (e.kind === 'banner') {
        banner = e.text;
        later(4200, () => {
          if (banner === e.text) banner = null;
        });
      }
    }
  }

  // The player's bar filled since the last publish: the frame that closes a
  // fight has no bar to read the lunge from (`StageFrame.acted`).
  let acted = false;
  $effect(() =>
    onGameEvent((event) => {
      if (event.type === barFilled.type && (event.payload as { entity: string }).entity === PLAYER_ENTITY) acted = true;
    }),
  );

  // After each publish: compare what stands now with what stood at the last publish.
  $effect(() => {
    void game.view;
    untrack(() => {
      const f = viewOf(combat);
      const w = viewOf(world);
      if (w.spot.id !== watchedSpot) {
        // A new place is a new stage: nothing carries across a road.
        watchedSpot = w.spot.id;
        ghosts = [];
        floaters = [];
        banner = null;
      }
      const lim = SPOTS[w.spot.id]?.fightLimit ?? 0;
      const c = viewOf(counters).counts;
      const events = watch.observe({
        spot: w.spot.id,
        spotName: w.spot.name,
        inFight: f.inFight,
        foes: f.enemies.map((m) => (m ? { entity: m.entity, hp: m.hp, bar: m.bar, icon: m.icon, art: enemyArtUrl(m.art), name: m.name } : null)),
        hp: viewOf(resources).pools.find((p) => p.id === 'hp')?.value ?? 0,
        bar: f.playerBar,
        acted,
        dodges: c['combat:dodges'] ?? 0,
        limit: lim,
        fights: lim > 0 ? (c[`fights:${w.spot.id}`] ?? 0) : 0,
        lastWon: f.lastFight?.outcome === 'won',
        damage: viewOf(stats).stats.damage,
      });
      acted = false;
      if (events.length > 0) play(events);
      lastFoes = new Map(f.enemies.flatMap((m) => (m ? [[m.entity, { defId: m.defId, range: m.range }] as const] : [])));
    });
  });
  let watchedSpot: string | null = null;

  // ---- readouts ----

  const share = (value: number, max: number) => Math.max(0, Math.min(1, max > 0 ? value / max : 0));
  const playerHp = $derived(share(hpPool.value, hpPool.max));
  const mindShare = (m: EnemyView) => Math.max(0, Math.min(1, (m.mana ?? 0) / Math.max(1, m.mindMax)));

  /** The rows of the foe card: the old `enemyTip`. */
  function placeLine(m: EnemyView, slot: number): string {
    const mod = POSITION_MODS[slot === 0 ? 'front' : 'back'][m.range];
    if (mod.damage !== 1 || mod.fill !== 1)
      return `Out of place: ${Math.round((1 - mod.damage) * 100)}% less damage, ${Math.round((1 - mod.fill) * 100)}% slower`;
    if (mod.stunPerTick > 0) return 'Ranged enemy in the front row: its attacks keep getting delayed';
    return 'Well placed: fighting at full effect';
  }
</script>

{#snippet foeCard(m: EnemyView, slot: number)}
  {@const tier = TIERS[m.tier]?.name}
  <div class="tip-line tip-base">{m.icon} {m.name}, Lv {m.level}{tier ? ` · ${tier}` : ''}</div>
  <div class="tip-line">{m.range === 'ranged' ? '🏹 Ranged' : '⚔ Melee'} · {slot === 0 ? 'front row' : 'back row'}</div>
  <div class="tip-line tip-sub">{placeLine(m, slot)}</div>
  <div class="tip-line tip-total">{fmt(Math.max(0, m.hp))} / {fmt(m.maxHp)} HP</div>
  {#if m.mana !== null}
    <!-- Only a mind something has burned is shown: untouched, it is full. -->
    <div class="tip-line tip-total">🔯 Mind {fmt(m.mana)} / {fmt(m.mindMax)}{m.mana < 0 ? ': in debt, cannot cast until it recovers' : ''}</div>
  {/if}
  <!-- What it carries, in full: the stage shows the icons only. -->
  {#each held[m.entity] ?? [] as s (s.id)}
    <div class="tip-line tip-base cond" class:primed={s.escalation > 0}>
      <ArtIcon of={s} /> {s.name}{s.stacks > 1 ? ` ×${s.stacks}` : ''}
    </div>
    <!-- The old card (statusTipLines) after its header: the foe's own resistance and max HP. -->
    {#each statusTipLines(s, m.maxHp).slice(1) as line, i (i)}
      <div class="tip-line" class:tip-sub={line.startsWith('—')}>{line}</div>
    {/each}
  {/each}
{/snippet}

<!-- The portrait (licensed art, src/ui/licensed.ts) or, without the file, the glyph. Either fills the same fixed box, so a portrait loading moves nothing. -->
{#snippet body(defId: string, icon: string, range: string, name: string, art: string | null)}
  {#if art}
    <div class="sprite portrait"><img class="art" src={art} alt={name} draggable="false" /></div>
  {:else}
    {@const g = glyphOf(defId, icon, range)}
    <div class="sprite emoji" role="img" aria-label={name}>{g.body}{#if g.badge}<span class="badge">{g.badge}</span>{/if}</div>
  {/if}
{/snippet}

<div class="stage" class:fighting={fight.inFight} bind:clientWidth={stageWidth} data-testid="battle-stage" data-scene={scene}>
  <SceneBackdrop {scene} />

  <!-- The place has half the line whatever its name's length, and each part
       after it a column of its own, so a walk to a place with a longer or a
       shorter name moves nothing on the line (docs/UI.md, U9b). The old line
       let the chip and the spacer follow the name's width. The pill is as
       wide as the widest place's label, the name at its start (UI port U9f). -->
  <div class="hud-top">
    <span class="where"><span class="place" data-testid="stage-place"><Figure text="{place.spot.icon} {place.spot.name}" widest={PLACE_WIDEST} align="start" /></span></span>
    <!-- The log says a forced fight once; this stays up for its whole length. -->
    {#if fight.forced}<span class="forced-chip" data-testid="stage-forced">⚔️ No retreat</span>{/if}
    {#if limit > 0}<span class="raid-slot"><RaidTrack spot={place.spot.id} /></span>{/if}
  </div>

  <!-- You -->
  <div
    class="actor player"
    class:hit={pose[PLAYER_ACTOR] === 'hit'}
    class:lunge={pose[PLAYER_ACTOR] === 'lunge'}
    style:left="{PLAYER.x}%"
    style:bottom="{PLAYER.y}%"
    data-testid="stage-player"
  >
    <div class="hud">
      <div class="name">You <span class="stance" title={stance.name}><ArtIcon of={stance} /></span></div>
      <div class="meter hp"><div class="fill" style:transform="scaleX({playerHp})"></div></div>
      <div class="meter act"><div class="fill" style:transform="scaleX({fight.inFight ? fight.playerBar : 0})"></div></div>
    </div>
    <div class="body">
      <svg class="hero" viewBox="0 0 64 92" aria-label="You">
        <path d="M20,32 L44,32 L52,84 L12,84 Z" fill="#7a2230" />
        <rect x="23" y="62" width="7" height="24" rx="2" fill="#39414f" />
        <rect x="34" y="62" width="7" height="24" rx="2" fill="#39414f" />
        <rect x="20" y="31" width="24" height="34" rx="5" fill="#8d98ab" />
        <rect x="20" y="52" width="24" height="4" fill="#5b4a33" />
        <circle cx="32" cy="22" r="10" fill="#b3bdcc" />
        <rect x="24" y="21" width="16" height="3" rx="1.5" fill="#1d222b" />
        <path d="M32,12 Q40,2 46,8 Q38,8 34,14 Z" fill="var(--stage-accent)" />
        <path d="M8,44 Q8,38 16,36 Q24,38 24,44 Q24,58 16,64 Q8,58 8,44 Z" fill="#4c5d7e" stroke="var(--stage-accent)" stroke-width="1.6" />
        <g class="blade">
          <path d="M44,50 L60,8" stroke="#e6edf6" stroke-width="3.2" stroke-linecap="round" />
          <path d="M40,46 L50,52" stroke="#b08a3e" stroke-width="3" stroke-linecap="round" />
          <path d="M44,50 L41,57" stroke="#5b4a33" stroke-width="3" stroke-linecap="round" />
        </g>
      </svg>
      <div class="shadow"></div>
    </div>
  </div>

  <!-- The formation -->
  {#if fight.inFight}
    {#each fight.enemies as m, slot (m ? m.entity : `empty-${slot}`)}
      {#if m}
        {@const at = SLOTS[slot]}
        {@const rarity = RARITIES[m.rarity]}
        {@const did = actionShown(m.action, now)}
        <div
          class="actor enemy"
          class:front={slot === 0}
          class:hit={pose[m.entity] === 'hit'}
          class:lunge={pose[m.entity] === 'lunge'}
          class:spawn={pose[m.entity] === 'spawn'}
          style:left="{at.x}%"
          style:bottom="{at.y}%"
          style:z-index={60 - Math.round(at.y)}
          style="--s: {at.s}; --size: {sizeOf(m.defId)}; --rar: {rarity?.color ?? 'transparent'}"
          data-testid="stage-foe-{slot}"
        >
          <Tip block>
            <div class="hud">
              <div class="name" style:color={m.rarity === 'common' || !rarity ? 'var(--art-ink)' : rarity.color}>
                {m.name} <span class="lv">Lv {m.level}</span>
              </div>
              <div class="meter hp"><div class="fill" style:transform="scaleX({share(m.hp, m.maxHp)})"></div></div>
              <!-- A burned mind: what manaburn has left of it. Below zero it cannot cast. The row is always there. -->
              <div class="meter mind" class:debt={m.mana !== null && m.mana < 0} class:unburned={m.mana === null}>
                <div class="fill" style:transform="scaleX({m.mana === null ? 0 : mindShare(m)})"></div>
              </div>
              <div class="meter act"><div class="fill" style:transform="scaleX({m.bar})"></div></div>
              <div class="chips">
                {#if m.range === 'ranged'}<span title="Ranged">🏹</span>{/if}
                {#each foeSlots[m.entity] ?? [] as slot (slot.key)}{#if slot.item}<span title={slot.item.name}><ArtIcon of={slot.item} /></span
                    >{:else}<span class="gap" aria-hidden="true"></span>{/if}{/each}
              </div>
              <!-- What it last did (the rebuild's panel line). The line is always there. -->
              <div class="did" data-testid="stage-foe-action-{slot}">{did ? `${did.icon} ${did.name}` : ''}</div>
            </div>
            <!-- The picture alone takes the monster's size (UI port U9d): the name and the bars above keep the
                 slot's size and place whatever arrives. The aura and the ring are always there, drawn or not. -->
            <div class="body">
              <div class="pic">
                <div class="aura" class:on={hasAura(m.defId, m.modifier)}></div>
                {@render body(m.defId, m.icon, m.range, m.name, enemyArtUrl(m.art))}
                <div class="ring" class:on={m.rarity !== 'common'}></div>
                <div class="shadow"></div>
              </div>
            </div>
            {#snippet tip()}{@render foeCard(m, slot)}{/snippet}
          </Tip>
        </div>
      {/if}
    {/each}
  {/if}

  {#each ghosts as g (g.id)}
    {@const at = SLOTS[g.slot]}
    <div class="actor enemy dying" style:left="{at.x}%" style:bottom="{at.y}%" style="--s: {at.s}">
      <div class="hud spacer"></div>
      <div class="body">
        <div class="pic">
          {@render body(g.defId, g.icon, g.range, g.name, g.art)}
        </div>
      </div>
    </div>
  {/each}

  {#each floaters as f (f.id)}
    <div class="floater {f.kind}" style:left="{f.x}%" style:bottom="{f.y}%">{f.text}</div>
  {/each}

  {#if !fight.inFight}
    <div class="idle" data-testid="stage-idle">{idle}</div>
  {/if}

  {#if banner}
    <div class="banner" data-testid="stage-banner">🏆 {banner}</div>
  {/if}
</div>

<style>
  /*
   * The painted stage does not change with the theme: text over the art reads
   * --art-ink over --art-halo, the same in every theme, and the theme's own
   * colours here are the --stage-* tokens, held to 4.5:1 on the stage's
   * ground (tokens.css; the old aliases).
   */
  .stage {
    container-type: inline-size;
    position: relative;
    /* Its children use z-index 20 to 90: a stacking context of its own keeps them under every window. */
    isolation: isolate;
    box-sizing: border-box;
    height: 290px;
    overflow: hidden;
    border: var(--border);
    border-radius: var(--radius);
    background: #0b0e12;
    color: var(--stage-ink);
    user-select: none;
  }

  /* Fixed columns: the place's half, the forced fight chip, the free rest,
     the raid track at the right end. No column follows the place's name. */
  .hud-top {
    position: absolute;
    top: 8px;
    right: 10px;
    left: 10px;
    z-index: 75;
    display: grid;
    grid-template-columns: 50% auto minmax(0, 1fr) auto;
    align-items: center;
    column-gap: 8px;
    height: 26px;
  }

  /* The place's slot: half the line. The pill holds the name in a Figure as
     wide as the widest place's label (UI port U9f), narrower than the slot at
     every stage width that draws it (above 560 px); the vertical padding
     leaves room for the pill's. */
  .where {
    grid-column: 1;
    min-width: 0;
    overflow: hidden;
    padding: 3px 0;
    font-size: 12px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .place {
    padding: 3px 9px;
    border-radius: var(--radius-pill);
    background: color-mix(in srgb, var(--art-halo) 50%, transparent);
    color: var(--art-ink);
  }

  .raid-slot {
    grid-column: 4;
  }

  .forced-chip {
    grid-column: 2;
    padding: 3px 9px;
    border: 1px solid var(--stage-danger);
    border-radius: var(--radius-pill);
    background: color-mix(in srgb, var(--stage-danger) 22%, #000);
    color: var(--stage-danger);
    font-size: 12px;
    font-weight: 700;
    animation: pulse 1.4s ease-in-out infinite;
  }

  @keyframes pulse {
    50% {
      filter: brightness(1.35);
    }
  }

  /* ---- actors: a fixed width and height in every state ---- */
  .actor {
    position: absolute;
    z-index: 20;
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 132px;
    transform: translateX(-50%) scale(var(--s, 1));
    transform-origin: bottom center;
  }

  .actor.player {
    z-index: 50;
  }

  .hud {
    box-sizing: border-box;
    width: 132px;
    height: 46px;
    margin-bottom: 4px;
    text-align: center;
    filter: drop-shadow(0 1px 2px #000);
  }

  .player .hud {
    height: 30px;
  }

  .name {
    height: 15px;
    overflow: hidden;
    font-size: 11.5px;
    font-weight: 600;
    line-height: 15px;
    text-overflow: ellipsis;
    text-shadow:
      0 1px 2px #000,
      0 0 6px #000;
    white-space: nowrap;
  }

  .lv {
    font-weight: 400;
    opacity: 0.75;
  }

  .stance {
    display: inline-block;
    width: 16px;
    height: 16px;
    vertical-align: -3px;
  }

  .meter {
    box-sizing: border-box;
    height: 6px;
    margin-top: 2px;
    overflow: hidden;
    border: 1px solid color-mix(in srgb, #000 70%, transparent);
    border-radius: 3px;
    background: color-mix(in srgb, #000 65%, transparent);
  }

  /* The fill is the meter's whole width, scaled: the box never changes size. */
  .meter > .fill {
    width: 100%;
    height: 100%;
    transform-origin: left center;
  }

  .meter.hp > .fill {
    background: linear-gradient(#ff7a6b, var(--pool-hp));
    transition: transform 0.18s ease-out;
  }

  .meter.act {
    height: 3px;
  }

  /* Fills every tick: easing would lag behind the reset. */
  .meter.act > .fill {
    background: var(--color-warn);
  }

  .meter.mind {
    height: 3px;
  }

  .meter.mind > .fill {
    background: var(--stage-manaburn);
  }

  .meter.mind.debt {
    border-color: var(--stage-manaburn);
  }

  /* An untouched mind draws no bar; the row keeps its height. */
  .meter.mind.unburned {
    visibility: hidden;
  }

  /* A foe's condition icons from the plate's start, each 16 px square: one
     that comes or goes moves no other (UI port U9f; the old row was centred). */
  .chips {
    display: flex;
    justify-content: flex-start;
    gap: 3px;
    height: 16px;
    margin-top: 1px;
    overflow: hidden;
    font-size: 11px;
    line-height: 16px;
  }

  .chips .gap {
    flex: none;
    width: 16px;
  }

  .did {
    height: 12px;
    overflow: hidden;
    color: var(--art-ink);
    font-size: 10px;
    line-height: 12px;
    text-overflow: ellipsis;
    text-shadow: 0 1px 2px #000;
    white-space: nowrap;
  }

  .body {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: flex-end;
    width: 132px;
    height: 104px;
  }

  /* A foe's body keeps the room of the largest picture (1.3: huge and gargantuan, `sizeOf`) above the picture's
     104 px, so its name and bars stand at one place in the slot whatever arrives (UI port U9d). The old build scaled
     the whole foe, its name and bars too, by the monster's size. */
  .enemy .body {
    height: calc(104px * 1.3);
  }

  /* The picture: the aura, the sprite, the rarity ring and the shadow, drawn at the monster's size from its floor. */
  .pic {
    position: relative;
    display: flex;
    flex: none;
    flex-direction: column;
    align-items: center;
    justify-content: flex-end;
    width: 132px;
    height: 104px;
    transform: scale(var(--size, 1));
    transform-origin: bottom center;
  }

  /* The body box: 132 x 92 for a portrait and for the glyph that stands in for one. */
  .sprite {
    position: relative;
    z-index: 2;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    width: 132px;
    height: 92px;
    filter: drop-shadow(0 4px 6px rgba(0, 0, 0, 0.6));
    animation: idle 2.6s ease-in-out infinite;
  }

  .emoji {
    font-size: 58px;
    line-height: 92px;
  }

  /* A portrait keeps its proportions inside the box and stands on its floor. */
  .art {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
    object-position: bottom center;
  }

  .badge {
    position: absolute;
    right: 18px;
    bottom: 6px;
    font-size: 24px;
    line-height: 1;
    filter: drop-shadow(0 2px 2px #000);
  }

  .hero {
    position: relative;
    z-index: 2;
    width: 64px;
    height: 92px;
    filter: drop-shadow(0 4px 6px rgba(0, 0, 0, 0.6));
    animation: idle 2.8s ease-in-out infinite;
  }

  .shadow {
    flex: none;
    width: 70px;
    height: 12px;
    margin-top: -8px;
    border-radius: 50%;
    background: radial-gradient(rgba(0, 0, 0, 0.6), transparent 70%);
  }

  .ring {
    position: absolute;
    bottom: 0;
    width: 76px;
    height: 16px;
    border: 2px solid var(--rar);
    border-radius: 50%;
    box-shadow: 0 0 10px var(--rar);
    opacity: 0.85;
  }

  .aura {
    position: absolute;
    bottom: 4px;
    width: 110px;
    height: 110px;
    border-radius: 50%;
    background: radial-gradient(color-mix(in srgb, #ffd36b 45%, transparent), transparent 65%);
    animation: aura 2s ease-in-out infinite;
  }

  /* A common foe has no ring, an ordinary one no aura: the element stays in the picture, not drawn, so the
     picture's parts keep their order whatever arrives. */
  .ring:not(.on),
  .aura:not(.on) {
    display: none;
  }

  @keyframes aura {
    50% {
      transform: scale(1.12);
      opacity: 0.7;
    }
  }

  @keyframes idle {
    0%,
    100% {
      transform: translateY(0);
    }
    50% {
      transform: translateY(-3px);
    }
  }

  /* A front-slot foe reads as the one you are fighting. */
  .enemy:not(.front) .hud {
    opacity: 0.85;
  }

  .enemy:not(.front) .sprite {
    filter: drop-shadow(0 4px 6px rgba(0, 0, 0, 0.6)) brightness(0.82);
  }

  .hud.spacer {
    visibility: hidden;
  }

  /* ---- events ---- */
  .enemy.lunge .sprite {
    animation: lunge-left 0.32s ease-out;
  }

  .player.lunge .hero {
    animation: lunge-right 0.32s ease-out;
  }

  @keyframes lunge-left {
    35% {
      transform: translateX(-30px) scale(1.06);
    }
  }

  @keyframes lunge-right {
    35% {
      transform: translateX(30px) rotate(6deg);
    }
  }

  .actor.hit .sprite,
  .actor.hit .hero {
    animation: hit 0.26s linear;
  }

  @keyframes hit {
    0% {
      filter: brightness(2.6) drop-shadow(0 0 8px #fff);
      transform: translateX(0);
    }
    25% {
      transform: translateX(5px);
    }
    50% {
      filter: brightness(1.5) sepia(1) hue-rotate(-40deg) saturate(4);
      transform: translateX(-4px);
    }
    100% {
      transform: translateX(0);
    }
  }

  .enemy.spawn {
    animation: appear 0.42s ease-out;
  }

  @keyframes appear {
    from {
      opacity: 0;
      transform: translateX(-50%) translateY(10px) scale(calc(var(--s, 1) * 0.7));
    }
  }

  .enemy.dying {
    pointer-events: none;
    animation: die 0.8s ease-in forwards;
  }

  @keyframes die {
    0% {
      opacity: 1;
      filter: brightness(2.4);
    }
    30% {
      filter: brightness(1) grayscale(0.6);
    }
    100% {
      opacity: 0;
      filter: grayscale(1) blur(2px);
      transform: translateX(-50%) translateY(16px) rotate(-8deg) scale(calc(var(--s, 1) * 0.85));
    }
  }

  .floater {
    position: absolute;
    z-index: 80;
    font-size: 17px;
    font-weight: 800;
    white-space: nowrap;
    text-shadow:
      0 2px 0 #000,
      0 0 6px #000;
    transform: translateX(-50%);
    animation: rise 1.1s ease-out forwards;
    pointer-events: none;
  }

  .floater.dmg {
    color: #fff4d6;
  }

  .floater.crit {
    color: #ffd36b;
    font-size: 24px;
  }

  .floater.hurt {
    color: #ff6b6b;
  }

  .floater.heal {
    color: #6fe39a;
  }

  .floater.note {
    color: #9fd4ff;
    font-size: 13px;
    font-style: italic;
  }

  @keyframes rise {
    0% {
      opacity: 0;
      transform: translateX(-50%) translateY(6px) scale(0.7);
    }
    15% {
      opacity: 1;
      transform: translateX(-50%) translateY(0) scale(1.15);
    }
    100% {
      opacity: 0;
      transform: translateX(-50%) translateY(-46px) scale(1);
    }
  }

  /* A fixed box: the line changes (a countdown), the box does not. */
  .idle {
    position: absolute;
    bottom: 42%;
    left: 39%;
    z-index: 70;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 55%;
    height: 48px;
    padding: 6px 12px;
    overflow: hidden;
    border-radius: 8px;
    background: color-mix(in srgb, var(--art-halo) 55%, transparent);
    color: var(--art-ink);
    font-size: 13px;
    line-height: 18px;
    text-align: center;
  }

  .banner {
    position: absolute;
    top: 34%;
    left: 50%;
    z-index: 90;
    padding: 10px 26px;
    border-top: 1px solid #ffd36b;
    border-bottom: 1px solid #ffd36b;
    border-radius: 10px;
    background: linear-gradient(
      90deg,
      transparent,
      color-mix(in srgb, #000 75%, transparent) 15%,
      color-mix(in srgb, #000 75%, transparent) 85%,
      transparent
    );
    color: #fff4d6;
    font-size: 22px;
    font-weight: 800;
    letter-spacing: 0.5px;
    white-space: nowrap;
    text-shadow: 0 0 12px #ffb347;
    transform: translate(-50%, -50%);
    animation: banner 4.2s ease-out forwards;
  }

  @keyframes banner {
    0% {
      opacity: 0;
      transform: translate(-50%, -50%) scale(1.4);
    }
    10% {
      opacity: 1;
      transform: translate(-50%, -50%) scale(1);
    }
    85% {
      opacity: 1;
    }
    100% {
      opacity: 0;
    }
  }

  /* The foe card's rows. */
  .tip-line {
    font-size: var(--text-sm);
  }

  .tip-base {
    font-weight: 600;
  }

  .tip-sub {
    color: var(--color-text-dim);
  }

  .tip-total {
    margin-top: 2px;
  }

  .cond {
    margin-top: 6px;
  }

  /* A condition one dose from turning. */
  .cond.primed {
    color: var(--color-danger);
  }

  /*
   * A phone-width stage: smaller bodies and plates, and the back rank shows
   * bars without names. The phone layout is U10 (docs/UI.md D3); these are
   * the old stage's own rules.
   */
  @container (max-width: 560px) {
    /* The place is not drawn here: its column takes no room. */
    .hud-top {
      grid-template-columns: 0 auto minmax(0, 1fr) auto;
    }

    .actor,
    .hud {
      width: 96px;
    }

    .name {
      font-size: 10.5px;
    }

    .enemy:not(.front) .name,
    .enemy:not(.front) .chips span,
    .enemy:not(.front) .did {
      visibility: hidden;
    }

    .emoji {
      font-size: 42px;
    }

    .where {
      display: none;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .sprite,
    .hero,
    .aura,
    .forced-chip,
    .enemy.spawn,
    .enemy.dying,
    .floater,
    .banner,
    .actor.hit .sprite,
    .actor.hit .hero,
    .enemy.lunge .sprite,
    .player.lunge .hero {
      animation-duration: 0.01ms;
    }
  }
</style>
