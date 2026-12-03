/**
 * The box-sampling windows, as data (`docs/BOXES.md`). A run is one page load: a seed from `seeds/`, a patch of its
 * save, and steps (`steps.mjs` says what each step field does). A step with `sample` is a window: every box sampled
 * every 200 ms for `ms`, or until `until` holds once the window's `action` (and its `next` step) ran.
 *
 * These are the 102 windows a theme of UI ports U9b to U9i (docs/UI.md section 2 says what each port's windows are
 * for), in the order they ran. A window's name is `<port>/<what>`; the log puts the theme in front.
 *
 * Seed patches are JavaScript run in the page on the parsed save `env` before it is stored. They only seed a state:
 * what follows (a kill, a clear, an arrival) happens by the game's own rules.
 */
import { readFileSync } from 'node:fs';

const q = JSON.stringify;

// ---- seed patches ----

/** The player standing at a place, discovered, no activity, no walk, no fight, not hunting. Declares `w` for patches after it. */
const standAt = (spot) => `const w = env.slices.world.data; w.spot = ${q(spot)}; if (!w.discovered.includes(${q(spot)})) w.discovered.push(${q(spot)}); w.activity = null; w.travel = null; w.travelPlan = []; env.slices.combat.data.fight = null; env.slices.combat.data.hunting = false;`;
/** Floor 15's places past the festival door, discovered (after `standAt`). */
const F15 = ` env.slices.counters.data.counts['festival:door'] = 1; for (const id of ['f15_dark_room', 'f15_hall', 'f15_workshop', 'f15_stores']) if (!w.discovered.includes(id)) w.discovered.push(id);`;
/** A walk under way, the share `left` of its ticks to go (after `standAt`). */
const walking = (from, to, ticksLeft, total) => ` w.travel = { from: ${q(from)}, to: ${q(to)}, ticksLeft: ${ticksLeft}, total: ${total} };`;
const hp = (n) => `env.slices.resources.data.values.hp = ${n};`;
const atTicks = (t) => ` env.slices.clock.data.totalTicks = ${t};`;
/** Sidestep learned (on a hit, +40% dodge for 3 s) and the Rite of the Aegis prepared (self, 30 s): both cast in the fight by the game's rules. */
const BUFFS = `
  env.slices.martial.data.techniques.sidestep = { executions: 40, form: 'canonical' };
  const sc = env.slices.spellcraft.data;
  sc.grimoire.push({ uid: sc.nextUid, source: { school: 'divine', litany: 'litany_aegis' }, prepared: true });
  sc.nextUid += 1;`;
/** A Mend of 8 s before a Ward of 60 s at the front of the fight's buffs; the legionaries kept alive, the player at full health. */
const MEND_WARD = `
  const f = env.slices.combat.data.fight;
  for (const e of f.enemies) if (e) e.hp = 1e6;
  env.slices.resources.data.values.hp = 851;
  f.buffs.unshift({ name: 'Mend', mods: [], ticksLeft: 80 }, { name: 'Ward', mods: [], ticksLeft: 600 });`;
/** Four conditions on the player that end one after another (the fight goes on and may add more). */
const CONDITIONS = `
  env.slices.statuses.data.held.player = [
    { id: 'poison', intensity: 2, peak: 2, stacks: 1, ticksLeft: 60, source: 'seed', data: {} },
    { id: 'dazed', intensity: 1, peak: 1, stacks: 1, ticksLeft: 140, source: 'seed', data: {} },
    { id: 'bleeding', intensity: 2, peak: 2, stacks: 3, ticksLeft: 260, source: 'seed', data: {} },
    { id: 'chilled', intensity: 1, peak: 1, stacks: 1, ticksLeft: 380, source: 'seed', data: {} },
  ];`;
/** The royale field down to one survivor 6 units from the player, walking at the player, at 0.3 hp. */
const ROYALE_WIN = ` { const f = env.slices.festival.data.run.field; const p = f.player; const one = { ...f.fighters[0], x: p.x + 6, y: p.y + 6, goal: { x: p.x, y: p.y }, hp: 0.3, wins: 0 }; delete one.engaged; delete one.duel; f.fighters = [one]; }`;
/**
 * Down in one blow, as the festival tests' `weaken` (level, attributes and hp at 1), walking into a live den: the
 * player 40 units from its centre, the centre as the walk's target. The serpent's pool of the seed fest16royale's
 * field (`royaleMap(354369778).dens.serpent_pool` in `src/systems/festival/royaleMap.ts`).
 */
const KO_AT_POOL = ((den) =>
  ` { const s = env.slices; s.resources.data.values.hp = 1; s.levels.data.level = 1; s.levels.data.levelXp = 0; for (const at of Object.values(s.attributes.data.attrs)) at.level = 1; const f = s.festival.data.run.field; f.player.x = ${den.x}; f.player.y = ${den.y + 40}; delete f.player.goal; f.player.target = { x: ${den.x}, y: ${den.y} }; for (const o of f.fighters) delete o.engaged; f.cleared = (f.cleared ?? []).filter((id) => id !== 'serpent_pool'); }`)({ x: 96.5, y: 16.5 });

/** Each floor's clear counter, in floor order (the gates of the floors above it read them). */
const FLOOR_COUNTERS = [
  [1, { 'boss:f1_toll_hall': 1 }], [2, { 'fights:f2_hall_4': 3 }], [3, { 'slain:f3_hearing_room:puppet_bureaucrat': 1 }],
  [4, { 'slain:f4_ravine_floor:goblin_raid_leader': 1 }], [5, { 'slain:f5_back_door:hobgoblin_champion': 1 }], [6, { 'slain:f6_great_hall:goblin_warchief': 1 }],
  [7, { 'ward:f7:done': 1 }], [8, { 'fights:f8_lodge': 1 }], [9, { 'fights:f9_ossuary': 1 }], [10, { 'fights:f10_foundry': 1 }],
  [11, { 'fights:f11_roadstead': 1 }], [12, { 'fights:f12_far_water': 1 }], [13, { 'fights:f13_blockade': 1 }], [14, { 'flag:sea:14:done': 1 }],
  [15, { 'boss:f15_dark_room': 1 }], [16, { 'boss:f16_arena': 1 }], [17, { 'boss:f17_keeper': 1 }], [18, { 'boss:f18_forecourt': 1 }],
  [19, { 'boss:f19_door': 1 }], [20, { 'fights:f20_roadstead': 1 }],
];
/** A first run at floor n: every floor under n cleared and its gate met, the floors from n up not cleared, no floor seen in an earlier run. */
const runAt = (n) => ` { const c = env.slices.counters.data.counts; const rows = ${q(FLOOR_COUNTERS)};
  for (const [i, set] of rows) for (const [k, v] of Object.entries(set)) c[k] = i < ${n} ? v : 0;
  c['gold:earned'] = Math.max(c['gold:earned'] ?? 0, 99999); c['kills:tag:goblin'] = Math.max(c['kills:tag:goblin'] ?? 0, 99);
  c['sea:crates:won'] = ${n} > 13 ? 999 : 0; c['kills:tag:desert'] = ${n} > 20 ? 999 : 0;
  for (const k of Object.keys(c)) if (k.startsWith('legacy:floor_seen:')) c[k] = 0; }`;

/** The world's places (`src/systems/world/content/spots.json`), for a clear's fight site. */
const SPOTS = Object.fromEntries(JSON.parse(readFileSync(new URL('../../src/systems/world/content/spots.json', import.meta.url), 'utf8')).filter(Boolean).map((s) => [s.id, s]));
/** The fight site of a place, as the world builds it (`siteOf`; the band's level step left out: spawns only). */
const siteOf = (id) => {
  const s = SPOTS[id];
  if (!s) throw new Error(`windows.mjs: no place ${id} in spots.json`);
  return { id: s.id, name: s.name, encounters: s.encounters ?? [], ...(s.groupWeights ? { groupWeights: s.groupWeights } : {}), ...(s.modifierWeights ? { modifierWeights: s.modifierWeights } : {}), ...(s.fightLimit ? { fightLimit: s.fightLimit } : {}), ...(s.stampOnClear ? { stampOnClear: s.stampOnClear } : {}), ...(s.clearedMsg ? { clearedMsg: s.clearedMsg } : {}) };
};
/**
 * A first run at a band's top floor: the player on the clear's site in a fight with its foe at 1 hp, held by a 9 s
 * intro, the hunt off; `side` accepts a sea side's mission (floor 14's boss is the merchants').
 */
const clearAt = (c) =>
  ` const tplF = JSON.parse(JSON.stringify(env.slices.combat.data.fight));` +
  standAt(c.spot) +
  runAt(c.floor) +
  ` { const cb = env.slices.combat.data; const cn = env.slices.counters.data.counts;
    for (const k of Object.keys(cn)) if (k === 'fights:${c.spot}' || k.startsWith('slain:${c.spot}:')) cn[k] = 0;
    ${c.side ? `cn['flag:quest:${c.side}:accepted'] = 1;` : ''}
    const one = { ...tplF.enemies.find(Boolean), defId: ${q(c.monsterId)}, name: ${q(c.name)}, icon: ${q(c.icon)}, level: ${c.level}, hp: 1, rarity: 'common', modifier: 'normal' };
    tplF.enemies = [one, null, null, null, null]; tplF.buffs = []; tplF.introTicks = 90;
    cb.fight = tplF; cb.site = ${q(siteOf(c.spot))}; cb.hunting = false; cb.respawnTimer = 0;
    env.slices.resources.data.values.hp = 851; }`;

// ---- conditions (in-page expressions that end a window) ----

const STATUS = "document.querySelector('[data-testid=location-status]')?.textContent ?? ''";
/** `cond` has held for 3 s. */
const settled = (name, cond) => `(() => { const ok = ${cond}; if (!ok) { window.__boxes${name} = 0; return false; } window.__boxes${name} ||= Date.now(); return Date.now() - window.__boxes${name} > 3000; })()`;
/** Arrived (no journey line, the status not travelling), 3 s since. */
const arrived = settled('Arrived', `!document.querySelector('[data-testid=map-journey] .j-now') && !/Travelling/.test(${STATUS})`);
const journeyGone = "!document.querySelector('[data-testid=map-journey] .j-now')";
const returnGone = "!document.querySelector('[data-testid=stations-return]') && !/Recovering|Knocked/.test(document.querySelector('[data-testid=ticker]')?.textContent ?? '')";
/** The festival's door open (the readout reads the preparation), 3 s since. */
const doorOpen = settled('Door', "!!document.querySelector('[data-testid=festival-day]')");
/** On the royale's field, its readout drawn, 3 s since. */
const onField = settled('Field', `!!document.querySelector('[data-testid=royale-field]') && !/Travelling/.test(${STATUS})`);
const placeIs = (name) => `(document.querySelector('[data-testid=location-place] strong')?.textContent ?? '').includes(${q(name)}) && !/Travelling/.test(${STATUS})`;
const noFestival = "!document.querySelector('[data-testid=festival-readout]') || document.querySelector('[data-testid=festival-readout]').dataset.phase === 'none'";
/** The band's line marks the player's band as the location, standing. */
const ownLine = (band) => `document.querySelector('[data-testid=band-line-${band}]')?.getAttribute('aria-current') === 'location' && !/Travelling/.test(${STATUS})`;

// ---- windows ----

const ASCENT = '[data-testid=ascent-panel]';
const SECTIONS = '[data-testid=clone-activities], [data-testid=ascent-panel]';
const SEA = '[data-testid=sea-readout]';

/** U9b: six screens a seed, sampled while the game runs. */
const u9b = ['fight17', 'floor6'].map((seed) => ({
  seed,
  steps: [
    ['nav-combat', 'panel-combat', 12000],
    ['nav-world', 'panel-world', 8000],
    ['nav-character', 'panel-attributes', 15000],
    ['nav-craft', null, 5000],
    ['nav-gear', null, 5000],
    ['nav-magic', null, 5000],
  ].map(([group, chip, ms]) => ({ screen: [group, chip], sample: `u9b/${seed}/${chip ?? group}`, ms })),
}));

/** U9c: floor 17's hunts across four walks (the hunt button's width), floor 6's forced fight, a knockout from 3 HP. */
const u9c = [
  {
    seed: 'fight17',
    steps: [
      { open: 'combat', sample: 'u9c/fight17/combat', ms: 15000 },
      ...['f17_central_caves', 'f17_west_peak', 'f17_path', 'f17_keeper'].flatMap((spot) => [
        { freeToWalk: true },
        { walkTo: spot, sample: `u9c/fight17/world-walk-${spot}`, ms: 4000 },
        { open: 'combat', sample: `u9c/fight17/walk-${spot}`, ms: 12000 },
        { hunt: true, sample: `u9c/fight17/hunt-${spot}`, ms: 12000 },
      ]),
    ],
  },
  { seed: 'floor6', steps: [{ open: 'combat', sample: 'u9c/floor6/combat', ms: 15000 }] },
  {
    seed: 'floor6',
    patch: hp(3),
    steps: [
      { open: 'combat', sample: 'u9c/floor6-ko/combat', ms: 20000 },
      { freeToWalk: true },
      { hunt: true, sample: 'u9c/floor6-ko/after', ms: 15000 },
    ],
  },
];

/** U9d: a fight that casts buffs, walks with the journey line in view, a knockout and the Stations row's return, floor 6's arrivals. */
const u9d = [
  {
    seed: 'fight17',
    patch: BUFFS,
    steps: [
      { open: 'combat', probe: 'fight', sample: 'u9d/buffs/combat', ms: 45000 },
      ...['f17_west_peak', 'f17_keeper'].map((spot) => ({ walkWhenFree: spot, onlyIf: 'walking', sample: `u9d/journey-${spot}`, ms: 60000, until: journeyGone })),
    ],
  },
  {
    seed: 'fight17',
    patch: hp(3),
    steps: [
      { open: 'world', sample: 'u9d/ko17/world-first', ms: 8000 },
      { sample: 'u9d/ko17/world', ms: 120000, until: returnGone },
    ],
  },
  { seed: 'floor6', steps: [{ open: 'combat', sample: 'u9d/floor6/arrivals', ms: 30000 }] },
];

/** U9e: walks between floor 17's places whose Activities rows differ, from 1.2 s before the walk to 3 s after the arrival. */
const u9e = [
  {
    seed: 'fight17',
    steps: ['f17_hamlet_forge', 'f17_base', 'f17_hamlet_square', 'f17_keeper'].map((spot) => ({ retry: 6, sample: `u9e/walk-${spot}`, ms: 150000, until: arrived, action: { after: 1200, walkMap: spot } })),
  },
];

/** U9f: the walks at the ladder places with Workbenches, each way, and floor 11's road to the quay. */
const LADDER_WALKS = ['f15_hall>f15_workshop', 'f15_workshop>f15_hall', 'f15_hall>f15_stores', 'f15_stores>f15_hall', 'f17_hamlet_forge>f17_hamlet_square', 'f17_hamlet_square>f17_hamlet_forge', 'f11_road>f11_quay', 'f11_quay>f11_road'].map((w) => w.split('>'));

/** U9f: a buff that ends while others run, conditions that end, the ladder walks, a panel opened and a page loaded during a walk. */
const u9f = [
  { seed: 'fight17', patch: BUFFS + MEND_WARD, steps: [{ open: 'combat', scroll: '[data-testid=fight-buffs]', block: 'center', sample: 'u9f/buffend/combat', ms: 30000 }] },
  { seed: 'fight17', patch: CONDITIONS, steps: [{ open: 'character', scroll: 'ul[aria-label=Conditions]', block: 'center', sample: 'u9f/conditions/character', ms: 45000 }] },
  { seed: 'fight17', patch: CONDITIONS, steps: [{ open: 'combat', sample: 'u9f/conditions/combat', ms: 45000 }] },
  ...LADDER_WALKS.map(([from, to]) => ({
    seed: 'fight17',
    patch: standAt(from) + F15,
    steps: [{ open: 'world', scrollTop: 0, wait: 400, probe: 'parts', sample: `u9f/ladder/${from}>${to}`, ms: 120000, until: arrived, action: { after: 1200, walk: to } }],
  })),
  {
    seed: 'fight17',
    patch: standAt('f17_hamlet_forge'),
    steps: [
      { open: 'world', walk: 'f17_base' },
      { open: 'combat', wait: 400 },
      { open: 'world', expect: { probe: 'parts', name: "a World panel opened during a walk keeps the room of the Anvil's sections", test: (p) => /Travelling/.test(p.status ?? '') && p.benches === 'kept' && p.ascent === 'kept' } },
      { probe: 'parts', sample: 'u9f/reopened-walk', ms: 150000, until: arrived },
    ],
  },
  { seed: 'fight17', patch: standAt('f17_hamlet_square') + walking('f17_hamlet_square', 'f17_hamlet_forge', 60, 200), steps: [{ open: 'world', probe: 'parts', sample: 'u9f/loaded-walk', ms: 120000, until: arrived }] },
];

/** U9g: walks with the sections drawn: floor 11's clone row and Sea readout, floor 17's clone row, floor 15's Festival readout in the preparation. */
const WALKS_9G = ['clone17:f11_yard>f11_roadstead', 'clone17:f11_roadstead>f11_quay', 'clone17:f17_base>f17_hamlet_square', 'clonefest15prep:f15_hall>f15_stores', 'clonefest15prep:f15_stores>f15_hall', 'floor6:f11_merchant_berth>f11_quay', 'floor6:f11_quay>f11_merchant_berth'];
/** U9g: a page loaded during a walk (the walk 40% done), then the arrival. */
const LOADED_9G = ['fest15prep:f15_stores>f15_hall:300', 'clone17:f11_quay>f11_roadstead:300', 'clone17:f17_hamlet_square>f17_hamlet_forge:200', 'floor6:f11_merchant_berth>f11_quay:200'];
const parse9g = (s) => {
  const [seed, walk, total] = s.split(':');
  const [from, to] = walk.split('>');
  return { seed, from, to, total: Number(total) };
};

/** U9g: the dark room's last wave won (the door opens), the walk to the Hall and the climb into the royale, the walks, the pages loaded during a walk, a berth's sign. */
const u9g = [
  {
    seed: 'fest15last',
    steps: [
      { open: 'world', scroll: ASCENT, probe: 'sections', sample: 'u9g/door/fest15last', ms: 150000, until: doorOpen },
      { scrollTop: 0, probe: 'sections', sample: 'u9g/door-to-hall', ms: 60000, until: arrived, action: { after: 1200, walk: 'f15_hall' } },
      { scroll: '[data-testid=festival-readout]', probe: 'sections', sample: 'u9g/royale-climb', ms: 90000, until: onField, action: { after: 1200, enterRoyale: true } },
    ],
  },
  { seed: 'clonefest15last', steps: [{ open: 'world', scroll: ASCENT, probe: 'sections', sample: 'u9g/door/clonefest15last', ms: 150000, until: doorOpen }] },
  ...WALKS_9G.map(parse9g).map(({ seed, from, to }) => ({
    seed,
    patch: standAt(from) + F15,
    steps: [{ open: 'world', scroll: SECTIONS, probe: 'sections', sample: `u9g/walk/${seed}/${from}>${to}`, ms: 150000, until: arrived, action: { after: 1200, walk: to } }],
  })),
  ...LOADED_9G.map(parse9g).map(({ seed, from, to, total }) => ({
    seed,
    patch: standAt(from) + F15 + walking(from, to, Math.round(total * 0.6), total),
    steps: [{ open: 'world', scroll: SECTIONS, probe: 'sections', sample: `u9g/loaded/${seed}/${from}>${to}`, ms: 150000, until: arrived }],
  })),
  {
    seed: 'floor6',
    patch: standAt('f11_merchant_berth'),
    steps: [{ open: 'world', scroll: SEA, probe: ['sections', 'words'], sample: 'u9g/sign', ms: 30000, until: settled('Signed', "/Side: .*Merchants/.test(document.querySelector('[data-testid=sea-harbor]')?.textContent ?? '')"), action: { after: 1200, sign: true } }],
  },
];

/** U9h: the window shape of U9h and U9i: the World panel, a build's before-step, the scroll, half a second, then the window. */
const ascentWindow = (port, name, seed, patch, scroll, ms, until, action, probe, before = null) => ({
  seed,
  patch,
  steps: [{ open: 'world', before, scroll, wait: 500, probe, sample: `${port}/${name}`, ms, until, action }],
});
/** U9h: the walks and routes between the Foot, Kystel's Anvil and the Granary's Kitchens and Gate (U9h's final runs). */
const WALKS_9H = ['ascent_foot>granary_kitchens', 'ascent_foot>granary_gate', 'granary_kitchens>ascent_foot', 'granary_gate>ascent_foot', 'f17_hamlet_forge>granary_kitchens', 'granary_kitchens>f17_hamlet_forge'].map((w) => w.split('>'));

/** U9h: the attempt's start, the royale's end, day ten, the clone row, the sea, three signs, the walks to city places. */
const u9h = [
  ...['clone17', 'fight17'].flatMap((seed) =>
    ['f17_hamlet_forge', 'ascent_foot'].map((from) =>
      ascentWindow('u9h', `attempt/${seed}/${from}`, seed, standAt(from), ASCENT, 120000, settled('Attempt', `${placeIs('Dark Room')} && !!document.querySelector('[data-testid=festival-readout][data-phase=dark]')`), { after: 1500, ride: 'ascent_f15' }, ['sections', 'ascent'], { showAndOpen: 'ascent_f15' }),
    ),
  ),
  ascentWindow('u9h', 'royale/win', 'fest16royale', ROYALE_WIN, ASCENT, 120000, settled('Win', noFestival), null, ['sections', 'ascent']),
  ascentWindow('u9h', 'royale/ko', 'fest16royale', KO_AT_POOL, ASCENT, 120000, settled('Ko', placeIs('Foot')), null, ['sections', 'ascent']),
  ascentWindow('u9h', 'royale/forfeit', 'fest16royale', '', ASCENT, 60000, settled('Forfeit', placeIs('Foot')), { after: 1500, ride: 'hub', floor: null, confirm: true }, ['sections', 'ascent']),
  {
    seed: 'fest16royale',
    patch: ROYALE_WIN,
    steps: [
      { open: 'world', scroll: ASCENT, wait: 500, probe: ['sections', 'ascent'], sample: 'u9h/royale/after-win', ms: 120000, until: settled('Win2', noFestival) },
      // After the win, the ride to floor 17 on the same page (on a build the map's first closed band group opened, the presses not paused).
      { before: { openFirstGroup: true }, scroll: ASCENT, probe: 'ascent', sample: 'u9h/royale/ride-17', ms: 120000, until: settled('R17', `${placeIs('Malgeri')} || ${placeIs('Landing')}`), action: { after: 1500, ride: 'ascent_f17', paused: false } },
    ],
  },
  // Day ten: the preparation's clock 4 s short of its end, the forced ride into the royale.
  ascentWindow('u9h', 'dayten', 'fest15prep', ' env.slices.festival.data.run.clock = 143960;', ASCENT, 120000, onField, null, ['sections', 'ascent']),
  ascentWindow('u9h', 'clone', 'clone17', standAt('f17_base'), '[data-testid=clone-activities]', 15000, null, { after: 1500, press: '[data-testid=clone-activities-box] button' }, ['sections', 'cloneStatus']),
  ascentWindow('u9h', 'sail', 'clone17', standAt('f11_roadstead') + atTicks(115220), SEA, 15000, null, { after: 1500, press: '[data-testid=sea-convoy-card] [data-testid=sea-actions] button' }, ['sections', 'convoy']),
  ascentWindow('u9h', 'leg-end', 'clone17', standAt('f11_roadstead') + atTicks(115470), SEA, 10000, null, null, ['sections', 'convoy']),
  ascentWindow('u9h', 'convoy-end', 'clone17', standAt('f11_roadstead') + atTicks(116370), SEA, 10000, null, null, ['sections', 'convoy']),
  ...['f11_navy_berth', 'f11_smugglers_berth', 'f11_privateer_berth'].map((berth) =>
    ascentWindow('u9h', `sign/${berth}`, 'floor6', standAt(berth), SEA, 30000, settled('Sign', "/Side: (?!none)/.test(document.querySelector('[data-testid=sea-harbor]')?.textContent ?? '')"), { after: 1500, press: '[data-testid=sea-actions] [data-action=sign]' }, ['sections', 'harborLine']),
  ),
  ...WALKS_9H.map(([from, to]) => ascentWindow('u9h', `walk/${from}>${to}`, 'clone17', standAt(from), '[data-testid=clone-activities]', 300000, arrived, { after: 1500, walk: to }, ['sections', 'parts'])),
];

/** U9i: each band's top floor and the foe whose kill clears it (floor 16's is the royale's win, U9h's window). */
const CLEARS = [
  { floor: 3, next: 'ascent_middle', spot: 'f3_hearing_room', monsterId: 'puppet_bureaucrat', name: 'The Puppet Bureaucrat', icon: '🎭', level: 12 },
  { floor: 6, next: 'ascent_upper', spot: 'f6_great_hall', monsterId: 'goblin_warchief', name: 'Goblin Warchief', icon: '👹', level: 11 },
  { floor: 10, next: 'ascent_harbor', spot: 'f10_foundry', monsterId: 'ph_ore_eater_1', name: 'Ore Eater, Stage 1', icon: '🪲', level: 14 },
  { floor: 14, next: 'ascent_festival', spot: 'f14_closed_port', monsterId: 'ph_port_warden', name: 'Warden of the Closed Port', icon: '🚧', level: 33, side: 'f11_join_merchants' },
  { floor: 17, next: 'ascent_desert', spot: 'f17_keeper', monsterId: 'malgeri_slime_king', name: 'Slime Regent', icon: '👑', level: 45 },
  { floor: 20, next: null, spot: 'f20_roadstead', monsterId: 'ph_roadstead_crew', name: 'Roadstead Crew', icon: '🚣', level: 45 },
];
/** U9i: rides across a band boundary, each way, in a first run with the upper floor open. */
const RIDES = [
  { label: 'f6>f7', run: 7, from: 'f6_great_hall', to: 'ascent_f7', band: 'ascent_upper' },
  { label: 'f7>f6', run: 7, from: 'f7_docks', to: 'ascent_f6', band: 'ascent_middle' },
  { label: 'f10>f11', run: 11, from: 'f10_foundry', to: 'ascent_f11', band: 'ascent_harbor' },
  { label: 'f11>f10', run: 11, from: 'f11_road', to: 'ascent_f10', band: 'ascent_upper' },
];

/** U9i: each band's top floor cleared, the rides across band boundaries, a press on another band's line and the slot's return. */
const u9i = [
  ...CLEARS.map((c) =>
    ascentWindow('u9i', `clear/f${c.floor}`, 'fight17', clearAt(c), ASCENT, 60000, settled('Clear', c.next ? `document.querySelector('[data-testid=band-line-${c.next}]')?.tagName === 'BUTTON'` : "!!document.querySelector('[data-testid=ascent-panel] > div.dim:not(.off)')"), null, ['ascent', 'parts']),
  ),
  ...RIDES.map((r) => ascentWindow('u9i', `ride/${r.label}`, 'fight17', standAt(r.from) + runAt(r.run), ASCENT, 120000, settled('Ride', ownLine(r.band)), { after: 1500, ride: r.to }, ['ascent', 'parts'], { showAndOpen: r.to })),
  // A press on another band's line, then on the player's own band's line.
  ascentWindow('u9i', 'line/return', 'fight17', standAt('f7_docks') + runAt(8), ASCENT, 12000, null, { after: 1500, press: '[data-testid=band-line-ascent_middle]', next: { after: 7000, press: '[data-testid=band-line-ascent_upper]', logFirst: 'ascent' } }, ['ascent', 'parts']),
  // A press on another band's line, then a ride to floor 8 (the player's own band): the arrival gives the slot back.
  ascentWindow('u9i', 'line/arrive', 'fight17', standAt('f7_docks') + runAt(8), ASCENT, 150000, settled('Arrive', `${placeIs('The Forest Gate')} && document.querySelector('[data-testid=band-line-ascent_upper]')?.getAttribute('aria-current') === 'location'`), { after: 1500, press: '[data-testid=band-line-ascent_middle]', next: { after: 5000, ride: 'ascent_f8', logFirst: 'ascent' } }, ['ascent', 'parts'], { openBand: 'ascent_f8' }),
];

/** Every run, in order: U9b to U9i. */
export const RUNS = [...u9b, ...u9c, ...u9d, ...u9e, ...u9f, ...u9g, ...u9h, ...u9i];

/** The window names of a run's steps. */
export const windowsOf = (run) => run.steps.filter((s) => s.sample).map((s) => s.sample);

/** The seeds the runs load. */
export const SEEDS_USED = [...new Set(RUNS.map((r) => r.seed))];
