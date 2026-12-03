/**
 * The steps a run of `windows.mjs` is made of, and the page actions they use (`docs/BOXES.md`). A run loads its seed,
 * then does its steps in order. A step's parts run in this order: its action outside a window (`screen`, `open`,
 * `freeToWalk`, `walkTo`, `walk`, `hunt`, `walkWhenFree`, `standFree`, `expect`), `before` (a build only), `scroll` or
 * `scrollTop`, `wait`; then, when it names a window (`sample`), the probes before, the window, the probes after.
 *
 * On the dev server (mode `development`) a walk or a ride is the game's own command, sent through the page's modules:
 * the frame's scroll stays where the step put it. A build has no source modules, so a walk or a ride there is pressed
 * on the map card, as a player would.
 */
import { sleep } from './cdp.mjs';
import { sampleWindow } from './sampler.mjs';

/** In-page: the game's own module instances on the dev server (after an edit Vite serves them with a query string; a bare path would start a second game). */
const APP = `const app = (path) => [...performance.getEntriesByType('resource')].map((e) => e.name).find((n) => new URL(n).pathname === path) ?? path;`;

/** In-page probes, logged before and after a window that names them: what the window was about, to check it acted. */
export const PROBES = {
  /** The Location panel's Workbenches and Ascent panel (drawn, kept or absent), the place, the status, the held height, the last sections. */
  parts: `(() => { const b = document.querySelector('[data-testid=location-benches]'); const a = document.querySelector('[data-testid=ascent-panel]'); const s = (e) => (e ? (getComputedStyle(e).visibility === 'hidden' ? 'kept' : 'drawn') : 'absent'); const p = document.querySelector('section[aria-label=Location]'); return { benches: s(b), ascent: s(a), place: document.querySelector('[data-testid=location-place] strong')?.textContent, status: document.querySelector('[data-testid=location-status]')?.textContent.slice(0, 40), held: p?.style.minHeight || 'none', order: p ? [...p.children].filter((c) => c.getClientRects().length).map((c) => c.dataset.testid ?? c.className.split(' ')[0]).slice(-5) : null }; })()`,
  /** The Location panel's sections against the panel's top (drawn or kept, place and height), the festival phase, the held heights. */
  sections: `(() => {
    const p = document.querySelector('section[aria-label=Location]');
    if (!p) return null;
    const t = p.getBoundingClientRect();
    const s = (sel) => { const e = p.querySelector(sel); if (!e) return 'absent'; const r = e.getBoundingClientRect(); return (getComputedStyle(e).visibility === 'hidden' ? 'kept' : 'drawn') + '@' + Math.round((r.y - t.y) * 10) / 10 + '+' + Math.round(r.height * 10) / 10; };
    const a = p.querySelector('[data-testid=ascent-panel]');
    return { place: p.querySelector('[data-testid=location-place] strong')?.textContent, status: p.querySelector('[data-testid=location-status]')?.textContent.slice(0, 40), clones: s('[data-testid=clone-activities]'), ascent: s('[data-testid=ascent-panel]'), ascentHeld: a?.style.minHeight || 'none', sea: s('[data-testid=sea-readout]'), harbor: s('[data-testid=sea-harbor]'), convoy: s('[data-testid=sea-convoy-card]'), festival: s('[data-testid=festival-readout]'), attempt: s('[data-testid=festival-attempt]'), prep: s('[data-testid=festival-prep]'), field: s('[data-testid=festival-field]'), phase: (p.querySelector('[data-testid=festival-readout]')?.dataset.phase ?? '-') + (p.querySelector('[data-testid=royale-field]') ? ' field' : ''), benches: s('[data-testid=location-benches]'), mapTab: s('[data-testid=map] .topline .regions .tab'), panel: Math.round(t.height * 10) / 10, panelHeld: p.style.minHeight || 'none' };
  })()`,
  /** The Ascent panel: the bands in the slot, the lines (P pressed, B a button, T a named line, - blank), the counts, the line past the top rung. */
  ascent: `(() => {
    const a = document.querySelector('[data-testid=ascent-panel]');
    if (!a) return 'absent';
    const h = (e) => Math.round(e.getBoundingClientRect().height * 10) / 10;
    const slot = a.querySelector('[data-testid=ascent-slot]');
    const shown = [...(slot?.children ?? [])].filter((b) => getComputedStyle(b).visibility === 'visible').map((b) => b.dataset.band);
    const lines = [...(a.querySelector('.lines')?.children ?? [])].map((l) => (l.tagName === 'BUTTON' ? (l.getAttribute('aria-pressed') === 'true' ? 'P' : 'B') : l.classList.contains('title') ? 'T' : '-')).join('');
    const counts = [...a.querySelectorAll('.lines .count')].map((c) => c.textContent.trim()).join('|');
    const end = a.querySelector(':scope > div.dim');
    return { vis: getComputedStyle(a).visibility, height: h(a), held: a.style.minHeight || '-', slot: slot ? h(slot) : null, shown, lines, counts, end: end ? (end.classList.contains('off') ? 'kept' : 'drawn') : 'none' };
  })()`,
  /** The harbor card's side words: the cell's height and each words' box (drawn or laid out only). */
  words: `(() => { const c = document.querySelector('[data-testid=sea-harbor] .descs'); if (!c) return 'no cell'; return { cell: +c.getBoundingClientRect().height.toFixed(1), words: [...c.children].map((p) => [p.classList.contains('off') ? 'off' : 'drawn', +p.getBoundingClientRect().height.toFixed(1), p.textContent.slice(0, 20)]) }; })()`,
  convoy: "document.querySelector('[data-testid=sea-convoy-card]')?.textContent.replace(/\\s+/g, ' ').slice(0, 160)",
  cloneStatus: "document.querySelector('[data-testid=clone-activities] .status')?.textContent",
  harborLine: "document.querySelector('[data-testid=sea-harbor] .line')?.textContent",
  fight: `(() => ({ stage: !!document.querySelector('[data-testid=stage-box], .stage'), ticker: document.querySelector('[data-testid=ticker]')?.textContent.replace(/\\s+/g, ' ').trim().slice(0, 120) ?? null }))()`,
};

/**
 * Load the game with a seed: leave the page (its storage writes turned off first: under load its save on leaving
 * could land after the next seed), then write the seed's save, patched and stamped now (so no catch-up runs), and
 * the theme into the next document's storage, and wait for the game to start.
 */
export async function load(ctx, seed, patch = '') {
  const { b, base, mode, theme } = ctx;
  try {
    await b.ev('(() => { const no = function () {}; Storage.prototype.setItem = no; Storage.prototype.removeItem = no; Storage.prototype.clear = no; return true; })()');
  } catch {
    // No page to reach yet.
  }
  await b.send('Page.navigate', { url: 'about:blank' });
  await b.until("location.href === 'about:blank'", 10000);
  await sleep(700);
  const env = ctx.seeds[seed];
  if (!env) throw new Error(`no seed ${seed}`);
  const source = `if (location.origin === ${JSON.stringify(new URL(base).origin)}) {
    localStorage.clear();
    const env = ${JSON.stringify(env)};
    ${patch}
    env.savedAt = Date.now();
    localStorage.setItem(${JSON.stringify(`ksgb:${mode}:save`)}, JSON.stringify(env));
    localStorage.setItem(${JSON.stringify(`ksgb:${mode}:theme`)}, ${JSON.stringify(theme)});
  }`;
  const { identifier } = await b.send('Page.addScriptToEvaluateOnNewDocument', { source });
  await b.send('Page.navigate', { url: base });
  const started = await b.until("!!document.querySelector('[data-testid=main]') && !document.querySelector('[data-testid=catch-up]')", 60000);
  await b.send('Page.removeScriptToEvaluateOnNewDocument', { identifier });
  if (!started) throw new Error(`the page did not start (seed ${seed})`);
  await sleep(1500);
}

/** The panels a step opens: the navigation group, the panel chip in it (when it has one), the wait after. */
const PANELS = { combat: ['nav-combat', 'panel-combat', 400], world: ['nav-world', 'panel-world', 500], character: ['nav-character', 'panel-attributes', 500] };

async function open(b, group, chip, wait) {
  await b.press(`[data-testid=${group}]`);
  await sleep(300);
  if (chip && (await b.ev(`!!document.querySelector('[data-testid=${chip}]')`))) await b.press(`[data-testid=${chip}]`);
  await sleep(wait);
}

const TICKER = "document.querySelector('[data-testid=ticker]')?.textContent ?? ''";

/** Free to walk: no recovery and no dialog. */
const freeToWalk = (b) => b.until(`!/Recovering|Knocked/.test(${TICKER}) && !document.querySelector('[role=dialog]')`, 120000);

/** A walk asked on the map card: the place's node (each region tab in turn until it is drawn), then the card's walk button. */
async function walkTo(b, spot) {
  await open(b, ...PANELS.world.slice(0, 2), 700);
  const findNode = `(() => { const n = document.querySelector('[data-testid=spot-${spot}]'); if (!n) return null; n.scrollIntoView({ block: 'center' }); const r = (n.querySelector('circle') ?? n).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`;
  let node = await b.ev(findNode);
  const tabs = node ? [] : await b.ev("[...document.querySelectorAll('[data-testid^=map-region-]')].map((t) => t.dataset.testid)");
  for (const tab of tabs ?? []) {
    if (node) break;
    await b.ev(`document.querySelector('[data-testid=${tab}]')?.scrollIntoView({ block: 'center' })`);
    await sleep(200);
    try {
      await b.press(`[data-testid=${tab}]`);
    } catch {
      continue;
    }
    await sleep(500);
    node = await b.ev(findNode);
  }
  if (!node) return 'no node';
  await sleep(200);
  await b.pressAt(node.x, node.y);
  await sleep(400);
  const walk = await b.ev("(() => { const w = document.querySelector('[data-testid=map-card] .walk:not(:disabled)'); if (!w) return null; const r = w.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()");
  if (!walk) return 'no walk on the card';
  await b.pressAt(walk[0], walk[1]);
  return 'walking';
}

/** The hunt button pressed when it is on and not running. */
async function startHunt(b) {
  if (!(await b.until("!!document.querySelector('[data-testid=hunt-slot] button:not(:disabled)')", 60000))) return 'no hunt button';
  if (!(await b.ev("document.querySelector('[data-testid=hunt-slot] button').getAttribute('aria-pressed') !== 'true'"))) return 'already running';
  const r = await b.pressSel('[data-testid=hunt-slot] button');
  return r === 'pressed' ? 'running' : r;
}

/** The hunt stopped and the fight ended (the stage idle). */
async function stopHunt(b) {
  await open(b, ...PANELS.combat);
  if (await b.ev("document.querySelector('[data-testid=hunt-slot] button')?.getAttribute('aria-pressed') === 'true'")) await b.press('[data-testid=hunt-slot] button');
  await b.until("!!document.querySelector('[data-testid=stage-idle]')", 90000);
}

/** Stop the hunt, let the fight end, and ask the map card for the walk until it offers it (Escape between tries). */
async function walkWhenFree(b, spot) {
  await stopHunt(b);
  let w = 'not tried';
  for (let i = 0; i < 40 && w !== 'walking'; i++) {
    await freeToWalk(b);
    w = await walkTo(b, spot);
    if (w !== 'walking') {
      await b.key('Escape', 'Escape', 27);
      await sleep(1500);
    }
  }
  return w;
}

/** Stop the hunt and let the fight end, then the World panel at the top of its frame: free to walk, the Location panel in view. */
async function standFree(b) {
  await stopHunt(b);
  await freeToWalk(b);
  await open(b, ...PANELS.world);
  await b.ev("document.querySelector('[data-testid=main] > .body')?.scrollTo(0, 0)");
  await sleep(600);
}

/** A game command through the page's own modules (the dev server only); 'walking' when the game took it. */
async function sendGame(b, mod, call) {
  const r = await b.ev(`(async () => { ${APP} const g = await import(app('/src/ui/game.svelte.ts')); const m = await import(app(${JSON.stringify(mod)})); return g.send(m.${call}); })()`);
  return r?.ok ? 'walking' : 'refused ' + JSON.stringify(r);
}

/** A walk: the world's `travelTo` on the dev server, the map card on a build (which scrolls the frame). */
const walk = (ctx, spot) => (ctx.mode === 'development' ? sendGame(ctx.b, '/src/systems/world/index.ts', `travelTo({ to: ${JSON.stringify(spot)} })`) : walkTo(ctx.b, spot));

/** A ride by the map's tower section: the stop's row, then the detail's ride button (twice for a forfeit's confirmation). */
async function rideMap(b, key, confirm) {
  let r = await b.pressSel(`[data-testid=tower-section] [data-testid="stop-${key}"]`);
  if (r !== 'pressed') return 'row ' + r;
  await sleep(400);
  r = await b.pressSel('[data-testid=stop-ride]');
  if (r !== 'pressed') return 'ride ' + r;
  if (confirm) {
    await sleep(400);
    r = await b.pressSel('[data-testid=stop-ride]');
    if (r !== 'pressed') return 'confirm ' + r;
  }
  return 'walking';
}

/**
 * A ride: the world's `climb` on the dev server (`floor` defaults to the stop's key; null is the tower's hub); the
 * map's tower section on a build, by default with the game paused for the presses and resumed after (U9h found the
 * map card dropping a picked row while the world's view changed; fixed on main in `fc7230a`, the pause kept so the
 * windows stay as U9h and U9i ran them).
 */
async function ride(ctx, { ride: key, floor = key, confirm = false, paused = true }) {
  const { b } = ctx;
  if (ctx.mode === 'development') return sendGame(b, '/src/systems/world/index.ts', `climb({ floor: ${JSON.stringify(floor)} })`);
  if (!paused) return rideMap(b, key, confirm);
  await b.press('[data-testid=transport-pause]');
  await sleep(400);
  const r = await rideMap(b, key, confirm);
  await b.press('[data-testid=transport-pause]');
  return r;
}

/** The readout's "Enter the royale now" pressed; 'walking' when the ride started. */
async function enterRoyale(b) {
  const r = await b.pressSel('[data-action=enter-royale]', { closest: 'button' });
  if (r !== 'pressed') return r;
  await sleep(300);
  return /Travelling/.test((await b.ev("document.querySelector('[data-testid=location-status]')?.textContent ?? ''")) ?? '') ? 'walking' : 'not walking';
}

/** A window's action (or its `next` step) as data, made runnable. */
function actionOf(ctx, a) {
  if (!a) return null;
  let run;
  if (a.walk) run = () => walk(ctx, a.walk);
  else if (a.walkMap) run = () => walkTo(ctx.b, a.walkMap);
  else if (a.ride !== undefined) run = () => ride(ctx, a);
  else if (a.press) run = () => ctx.b.pressSel(a.press);
  else if (a.sign) run = () => ctx.b.pressSel('[data-action=sign]', { scroll: false, closest: 'button' });
  else if (a.enterRoyale) run = () => enterRoyale(ctx.b);
  else throw new Error('unknown action ' + JSON.stringify(a));
  const step = { after: a.after, run };
  if (a.logFirst) {
    const inner = run;
    step.run = async () => {
      ctx.log(`  PROBE ${ctx.window} between ${JSON.stringify(await ctx.b.ev(PROBES[a.logFirst]))}`);
      return inner();
    };
  }
  if (a.next) step.next = actionOf(ctx, a.next);
  return step;
}

/** A build's step before a ride's window: the ladder shown in the map's column and the stop's band group opened. */
async function before(ctx, s) {
  const { b } = ctx;
  const stop = (key) => `[data-testid=tower-section] [data-testid="stop-${key}"]`;
  const openGroup = async (key) => ((await b.ev(`!!document.querySelector('[data-testid=tower-section] details.group:not([open]) [data-testid="stop-${key}"]')`)) ? 'open ' + (await b.pressSel(`[data-testid=tower-section] details.group:not([open]):has([data-testid="stop-${key}"]) > summary`)) : 'band open');
  if (s.showAndOpen) {
    const listed = await b.ev(`!!document.querySelector('${stop(s.showAndOpen)}')`);
    const shown = listed ? 'listed' : 'show ' + (await b.pressSel('[data-testid=ascent-panel] button'));
    await sleep(600);
    return `${shown}; ${await openGroup(s.showAndOpen)}`;
  }
  if (s.openBand) {
    const listed = await b.ev(`!!document.querySelector('${stop(s.openBand)}')`);
    return `${listed ? 'listed' : 'not listed'}; ${await openGroup(s.openBand)}`;
  }
  if (s.openFirstGroup) return b.pressSel('[data-testid=tower-section] details.group:not([open]) > summary');
  throw new Error('unknown before-step ' + JSON.stringify(s));
}

/** Log the probes a step names, with the window's label and when. */
async function probe(ctx, names, when) {
  for (const name of [names].flat().filter(Boolean)) ctx.log(`  PROBE ${ctx.window} ${when} ${name} ${JSON.stringify(await ctx.b.ev(PROBES[name]))}`);
}

/** One step of a run. `ctx.last` holds the result of the last action outside a window, for `onlyIf`. */
async function step(ctx, s) {
  const { b, log } = ctx;
  const note = (what, result) => {
    ctx.last = result;
    log(`  STEP ${what} ${typeof result === 'string' ? result : JSON.stringify(result)}`);
  };
  if (s.screen) {
    const [group, chip] = s.screen;
    if (!(await b.ev(`!!document.querySelector('[data-testid=${group}]:not(:disabled)')`))) {
      note(`screen ${group}`, 'disabled: window skipped');
      return;
    }
    await open(b, group, chip, 500);
  }
  if (s.open) await open(b, ...PANELS[s.open]);
  if (s.freeToWalk) note('free to walk', await freeToWalk(b));
  if (s.walkTo) note(`walk to ${s.walkTo} on the map card`, await walkTo(b, s.walkTo));
  if (s.walk) note(`walk to ${s.walk}`, await walk(ctx, s.walk));
  if (s.hunt) note('hunt', await startHunt(b));
  if (s.walkWhenFree) note(`walk when free to ${s.walkWhenFree}`, await walkWhenFree(b, s.walkWhenFree));
  if (s.standFree) await standFree(b);
  if (s.expect) {
    const value = await b.ev(PROBES[s.expect.probe]);
    const ok = s.expect.test(value);
    if (!ok) ctx.failures++;
    log(`${ok ? 'OK  ' : 'FAIL'} ${ctx.theme}: ${s.expect.name} ${JSON.stringify(value)}`);
  }
  if (s.before && ctx.mode !== 'development') note('before', await before(ctx, s.before));
  if (s.scroll) await b.ev(`document.querySelector(${JSON.stringify(s.scroll)})?.scrollIntoView({ block: ${JSON.stringify(s.block ?? 'start')} })`);
  if (s.scrollTop !== undefined) await b.ev(`(() => { const f = document.querySelector('[data-testid=main] > .body'); f.scrollTop = ${s.scrollTop === 'end' ? 'f.scrollHeight' : Number(s.scrollTop)}; })()`);
  if (s.wait) await sleep(s.wait);
  if (!s.sample) return;
  if (s.onlyIf && ctx.last !== s.onlyIf) {
    log(`  STEP window ${s.sample} skipped: ${ctx.last}`);
    return;
  }
  ctx.window = `${ctx.theme}/${s.sample}`;
  await probe(ctx, s.probe, 'before');
  await sampleWindow(ctx, ctx.window, s.ms, s.until ?? null, actionOf(ctx, s.action));
  await probe(ctx, s.probe, 'after');
}

/** A window that walks, tried again (from a free stand, after Escape) until its walk starts: up to `retry` tries. */
async function retried(ctx, s) {
  for (let i = 0; i < s.retry; i++) {
    await standFree(ctx.b);
    const action = actionOf(ctx, s.action);
    ctx.window = `${ctx.theme}/${s.sample}${i ? '-retry' + i : ''}`;
    await sampleWindow(ctx, ctx.window, s.ms, s.until ?? null, action);
    if (action.result === 'walking') return;
    await ctx.b.key('Escape', 'Escape', 27);
    await sleep(1500);
  }
}

/** One run: the load, then its steps. */
export async function runRun(ctx, run) {
  await load(ctx, run.seed, run.patch ?? '');
  for (const s of run.steps) {
    if (s.retry) await retried(ctx, s);
    else await step(ctx, s);
  }
}
