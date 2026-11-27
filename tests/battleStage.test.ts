/**
 * UI port U4: the battle stage's pure half (`src/systems/combat/stage.ts`)
 * and the views it reads. The old stage (`lib/BattleStage.svelte`) had no
 * tests; these hold the port to the old `observe`, the old idle block and
 * the old raid track case by case.
 */
import { describe, expect, it } from 'vitest';
import { actionShown, ACTION_SHOWN_TICKS, hunt, type CombatView } from '../src/systems/combat';
import {
  anyLineRolls,
  glyphOf,
  idleLine,
  NARROW_SLOTS,
  PLAYER_ACTOR,
  raidPips,
  scatter,
  SCENES,
  sizeOf,
  slotsFor,
  StageWatch,
  WIDE_SLOTS,
  type IdleInput,
  type StageFoe,
  type StageFrame,
} from '../src/systems/combat/stage';
import { sceneFor } from '../src/systems/atlas/plan';
import { SPOTS, type WorldView } from '../src/systems/world';
import { SITES } from './combatHelpers';
import { makeGame, patch } from './helpers';

const foe = (entity: string, hp: number, bar = 0, name = 'Rat'): StageFoe => ({ entity, hp, bar, icon: '🐀', art: null, name });

function frame(over: Partial<StageFrame> = {}): StageFrame {
  return {
    spot: 'woods_edge',
    spotName: 'Woods Edge',
    inFight: true,
    foes: [foe('m1', 20), null, null, null, null],
    hp: 50,
    bar: 0.2,
    acted: false,
    dodges: 0,
    limit: 0,
    fights: 0,
    lastWon: false,
    damage: 10,
    ...over,
  };
}

describe('StageWatch: the old observe', () => {
  it('draws no spawn on the first frame it sees, and a spawn for a monster that enters later', () => {
    const w = new StageWatch();
    expect(w.observe(frame())).toEqual([]);
    const next = w.observe(frame({ foes: [foe('m1', 20), foe('m2', 15), null, null, null] }));
    expect(next).toEqual([{ kind: 'spawn', entity: 'm2' }]);
  });

  it('a blow: a number over the slot and the hit pose; over 1.6 times the damage stat it is a crit', () => {
    const w = new StageWatch();
    w.observe(frame());
    expect(w.observe(frame({ foes: [foe('m1', 12), null, null, null, null] }))).toEqual([
      { kind: 'float', slot: 0, amount: 8, style: 'dmg' },
      { kind: 'pose', actor: 'm1', pose: 'hit', ms: 260 },
    ]);
    expect(w.observe(frame({ foes: [foe('m1', 12 - 17), null, null, null, null], inFight: true }))[0]).toMatchObject({ style: 'crit', amount: 17 });
  });

  it('a heal reads as a plus number, and a bar that drops by more than half is a lunge', () => {
    const w = new StageWatch();
    w.observe(frame({ foes: [foe('m1', 10, 0.9), null, null, null, null] }));
    expect(w.observe(frame({ foes: [foe('m1', 14, 0.05), null, null, null, null] }))).toEqual([
      { kind: 'float', slot: 0, amount: 4, style: 'heal' },
      { kind: 'pose', actor: 'm1', pose: 'lunge', ms: 320 },
    ]);
  });

  it('a monster gone while the fight goes on died: the rest of its HP as a number and a ghost', () => {
    const w = new StageWatch();
    w.observe(frame({ foes: [foe('m1', 5), foe('m2', 9), null, null, null] }));
    const out = w.observe(frame({ foes: [null, foe('m2', 9), null, null, null] }));
    expect(out).toEqual([
      { kind: 'float', slot: 0, amount: 5, style: 'dmg' },
      { kind: 'ghost', entity: 'm1', slot: 0, icon: '🐀', art: null, name: 'Rat' },
    ]);
  });

  it('a fight that closes won buries the last monster; one that closes otherwise lets them leave', () => {
    const won = new StageWatch();
    won.observe(frame());
    expect(won.observe(frame({ inFight: false, foes: [null, null, null, null, null], lastWon: true })).map((e) => e.kind)).toContain('ghost');
    const fled = new StageWatch();
    fled.observe(frame());
    expect(fled.observe(frame({ inFight: false, foes: [null, null, null, null, null], lastWon: false })).map((e) => e.kind)).not.toContain('ghost');
  });

  it('the player: HP lost reads over the player with the hit pose; the bar firing is a lunge; a dodge is a note', () => {
    const w = new StageWatch();
    w.observe(frame({ bar: 0.95 }));
    const out = w.observe(frame({ hp: 44, bar: 0.02, dodges: 1 }));
    expect(out).toEqual([
      { kind: 'float', slot: null, amount: 6, style: 'hurt' },
      { kind: 'pose', actor: PLAYER_ACTOR, pose: 'hit', ms: 260 },
      { kind: 'pose', actor: PLAYER_ACTOR, pose: 'lunge', ms: 320 },
      { kind: 'float', slot: null, amount: null, style: 'note' },
    ]);
  });

  it('the frame that closes a fight: a lunge when an action spent the bar, none when a condition tick won it', () => {
    // The old read the closed fight's bar: emptied by the blow that won,
    // untouched when a poison or a bleed killed the last foe.
    const closed = { inFight: false, foes: [null, null, null, null, null], lastWon: true, bar: 0 } as const;
    const lunges = (out: ReturnType<StageWatch['observe']>) =>
      out.some((e) => e.kind === 'pose' && e.actor === PLAYER_ACTOR && e.pose === 'lunge');
    const blow = new StageWatch();
    blow.observe(frame({ bar: 0.9 }));
    expect(lunges(blow.observe(frame({ ...closed, acted: true })))).toBe(true);
    const tick = new StageWatch();
    tick.observe(frame({ bar: 0.9 }));
    expect(lunges(tick.observe(frame({ ...closed, acted: false })))).toBe(false);
    // A knockout in the tick the player acted: the bar was spent, as in the old.
    const ko = new StageWatch();
    ko.observe(frame({ bar: 0.9 }));
    expect(lunges(ko.observe(frame({ ...closed, lastWon: false, acted: true })))).toBe(true);
    // An open fight reads the bar, not `acted`.
    const open = new StageWatch();
    open.observe(frame({ bar: 0.3 }));
    expect(lunges(open.observe(frame({ bar: 0.4, acted: true })))).toBe(false);
  });

  it('nothing is read off the player between fights', () => {
    const w = new StageWatch();
    w.observe(frame({ inFight: false, foes: [null, null, null, null, null] }));
    expect(w.observe(frame({ inFight: false, foes: [null, null, null, null, null], hp: 10, dodges: 4 }))).toEqual([]);
  });

  it('a fight budget spent says so once, and not on the first frame', () => {
    const w = new StageWatch();
    w.observe(frame({ limit: 6, fights: 6 }));
    expect(w.observe(frame({ limit: 6, fights: 6 }))).toEqual([]);
    const fresh = new StageWatch();
    fresh.observe(frame({ limit: 6, fights: 5 }));
    expect(fresh.observe(frame({ limit: 6, fights: 6 }))).toContainEqual({ kind: 'banner', text: 'Woods Edge cleared' });
    expect(fresh.observe(frame({ limit: 6, fights: 6 })).some((e) => e.kind === 'banner')).toBe(false);
  });

  it('a new spot is a new stage: the monster seen before is forgotten, with no ghost', () => {
    const w = new StageWatch();
    w.observe(frame());
    const out = w.observe(frame({ spot: 'f1_storerooms', foes: [foe('m9', 30), null, null, null, null] }));
    expect(out).toEqual([{ kind: 'spawn', entity: 'm9' }]);
  });
});

describe('the idle line: the old block, case for case', () => {
  const base: IdleInput = {
    spotName: 'Woods Edge',
    recovering: false,
    hunting: false,
    resting: false,
    hpShare: 0.5,
    restAt: 1,
    cleared: false,
    nobodyLeft: false,
    respawnTicks: 0,
    startBelow: null,
    canHunt: true,
  };
  it('in the old order', () => {
    expect(idleLine({ ...base, recovering: true, hunting: true })).toBe('💫 Recovering from a knockout. Hunting resumes when recovery ends.');
    expect(idleLine({ ...base, hunting: true, resting: true, hpShare: 0.437, restAt: 0.8 })).toBe('🛌 Resting before the next fight: HP 43% of 80%.');
    expect(idleLine({ ...base, cleared: true, hunting: true })).toBe('🏞️ Woods Edge is cleared. Nothing here fights any more.');
    expect(idleLine({ ...base, nobodyLeft: true, hunting: true })).toBe('🍃 No monsters are available at Woods Edge right now.');
    expect(idleLine({ ...base, hunting: true, respawnTicks: 34 })).toBe('🔍 Searching for the next fight — 3s');
    expect(idleLine({ ...base, hunting: true })).toBe('🔍 Searching for the next fight…');
    expect(idleLine({ ...base, startBelow: { icon: '🗡️', name: 'Hunt Rats' } })).toBe('Not hunting. Start 🗡️ Hunt Rats below.');
    expect(idleLine(base)).toBe('Choose a hunt in the Location panel to fight here.');
    expect(idleLine({ ...base, canHunt: false })).toBe('Nothing to fight at Woods Edge.');
  });

  it('a standing line rolls only under its daypart and its sky', () => {
    expect(anyLineRolls([{ daypart: 'night', sky: null }], false, null)).toBe(false);
    expect(anyLineRolls([{ daypart: 'night', sky: null }], true, null)).toBe(true);
    expect(anyLineRolls([{ daypart: null, sky: ['rain'] }], false, 'clear')).toBe(false);
    expect(anyLineRolls([{ daypart: null, sky: ['rain'] }, { daypart: null, sky: null }], false, 'clear')).toBe(true);
    expect(anyLineRolls([], false, null)).toBe(false);
  });
});

describe('the raid track', () => {
  it('pips: won, the next, the rest; cleared at the limit', () => {
    expect(raidPips(4, 1)).toEqual({ won: 1, cleared: false, pips: ['won', 'next', 'open', 'open'] });
    expect(raidPips(3, 5)).toEqual({ won: 3, cleared: true, pips: ['won', 'won', 'won'] });
    expect(raidPips(2, 0).pips).toEqual(['next', 'open']);
  });
});

describe('the stage layout', () => {
  it('five slots each side of the narrow width, the front first', () => {
    expect(slotsFor(800)).toBe(WIDE_SLOTS);
    expect(slotsFor(560)).toBe(NARROW_SLOTS);
    expect(WIDE_SLOTS).toHaveLength(5);
    expect(NARROW_SLOTS).toHaveLength(5);
  });

  it('a goblin draws as a goblin and wears its job; size follows the tags', () => {
    const goblin = Object.values(SITES).flatMap((s) => s.encounters).find((e) => e.monsterId.includes('goblin'));
    if (goblin) expect(glyphOf(goblin.monsterId, '🏹', 'ranged').badge).toBe('🏹');
    expect(glyphOf('forest_rat', '🐀', 'melee')).toEqual({ body: '🐀', badge: null });
    expect(sizeOf('no_such_monster')).toBe(1);
  });

  it('every spot has a backdrop the stage paints', () => {
    for (const spot of Object.values(SPOTS)) expect(SCENES, spot.id).toContain(sceneFor(spot));
  });

  it('the scatter stream is the old one: the same seed, the same numbers', () => {
    const a = scatter(61);
    const b = scatter(61);
    const first = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(first);
    expect(first.every((n) => n >= 0 && n < 1)).toBe(true);
  });
});

describe('the views the stage reads', () => {
  it('the combat view publishes the last action with its tick; the reader shows it for 30 ticks', () => {
    const action = { name: 'Bite', icon: '🦷', at: 100 };
    expect(actionShown(action, 100 + ACTION_SHOWN_TICKS)).toEqual({ name: 'Bite', icon: '🦷' });
    expect(actionShown(action, 101 + ACTION_SHOWN_TICKS)).toBeNull();
    expect(actionShown(null, 0)).toBeNull();
  });

  it('an enemy carries tier, rarity, modifier and an untouched mind', () => {
    const k = makeGame({ seed: 3 });
    k.dispatch(hunt({ site: SITES.woods_edge }));
    for (let i = 0; i < 200 && !(k.view().systems.combat as CombatView).inFight; i++) k.tick(1);
    const v = k.view().systems.combat as CombatView;
    expect(v.inFight).toBe(true);
    const e = v.enemies[0]!;
    expect(typeof e.tier).toBe('string');
    expect(typeof e.rarity).toBe('string');
    expect(typeof e.modifier).toBe('string');
    expect(e.mana).toBeNull();
    expect(e.mindMax).toBe(0);
  });

  it('out of a fight and not hunting, the combat view is kept from one tick to the next (it reads no clock)', () => {
    const k = makeGame({ seed: 3 });
    const a = k.view().systems.combat;
    k.tick(1);
    expect(k.view().systems.combat).toBe(a);
  });

  it('the world view lists the standing lines of a hunt spot, and none for a spot without lines', () => {
    const k = makeGame({ seed: 3 });
    const at = (spot: string) => {
      patch(k, (s) => {
        s.world.spot = spot;
      });
      return (k.view().systems.world as WorldView).standing;
    };
    const quiet = Object.values(SPOTS).find((s) => !s.encounters?.length)!;
    expect(at(quiet.id)).toBeNull();
    const hunted = Object.values(SPOTS).find((s) => (s.encounters?.length ?? 0) > 0 && !s.encounters!.some((e) => e.once || e.requires))!;
    const lines = at(hunted.id);
    expect(lines?.length).toBe(hunted.encounters!.length);
    expect(lines!.every((l) => 'daypart' in l && 'sky' in l)).toBe(true);
  });
});
