/**
 * The box sampler (`docs/BOXES.md`). Every 200 ms a window reads every element the page lays out: its DOM path, its
 * laid-out box (offset sums) and its drawn box (sub-pixel client rect), and whether it is drawn. A box counts as moved
 * when both boxes changed by more than 0.5 px between two samples that draw it.
 */
import { sleep } from './cdp.mjs';

/**
 * In-page: one sample. Each element laid out (a client rect; not inside an SVG, a tooltip, a dialog or a
 * presentation layer; not past the summary of a closed details, which Chromium lays out without drawing) gives
 * `[path {kind}, x, y, w, h, rx, ry, rw, rh, d|h]`:
 * - path: tag names, test ids and child indexes from the body down (so a box whose index changes reads as gone and
 *   come, not moved);
 * - kind: `fill` (a bar's fill), `transient` (floating numbers and the like), `log`, `scroll` (inside a box that
 *   scrolls, other than the main frame), `text` (display inline) or `box`; only `box` is counted;
 * - x, y, w, h: the offset sums up the offsetParent chain (the laid-out box; a scroll does not change it);
 * - rx, ry, rw, rh: the client rect in page coordinates (the drawn box). Both are needed: a disabled button's
 *   `filter` makes it the offsetParent of what it holds, so the rounded offsets of its contents move 1 px with nothing
 *   laid out anew;
 * - d|h: drawn, or laid out and not drawn (`visibility: hidden`, the room kept for a later state).
 */
export const SAMPLE = `(() => {
  const layout = (e) => {
    if (!(e instanceof HTMLElement)) return null;
    let x = 0, y = 0;
    for (let n = e; n; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; if (getComputedStyle(n).position === 'fixed') break; }
    return [x, y, e.offsetWidth, e.offsetHeight];
  };
  const pathOf = (e) => { const path = []; for (let n = e; n && n !== document.body; n = n.parentElement) path.unshift(n.tagName.toLowerCase() + (n.dataset.testid ? '[' + n.dataset.testid + ']' : '') + ':' + [...(n.parentElement?.children ?? [])].indexOf(n)); return path.join('>'); };
  const round = (v) => Math.round(v * 10) / 10;
  const shut = (e) => { const d = e.parentElement?.closest('details:not([open])'); if (!d) return false; const s = d.querySelector(':scope > summary'); return !(s && (s === e || s.contains(e))); };
  const page = [...document.querySelectorAll('body *')].filter((e) => e.getClientRects().length > 0 && !shut(e) && !e.closest('svg') && !e.closest('[role=tooltip]') && !e.closest('[role=dialog]') && !e.closest('[role=presentation]'));
  const mainBody = document.querySelector('[data-testid=main] > .body');
  const kindOf = (e) => {
    const cls = (e.className?.baseVal ?? e.className ?? '') + '';
    if (/\\bfill\\b|q-fill/.test(cls) || e.closest('[class*=fill]')) return 'fill';
    if (e.closest('.floater, .dying, .banner, .float, .ghost')) return 'transient';
    if (e.closest('[data-testid=log-rail] ul')) return 'log';
    for (let n = e.parentElement; n; n = n.parentElement) { const o = getComputedStyle(n).overflowY; if ((o === 'auto' || o === 'scroll') && n.scrollHeight > n.clientHeight && n !== mainBody) return 'scroll'; }
    if (getComputedStyle(e).display === 'inline') return 'text';
    return 'box';
  };
  const rect = (e) => { const r = e.getBoundingClientRect(); return [r.x + scrollX, r.y + scrollY, r.width, r.height].map(round); };
  return page.map((e) => { const l = layout(e); return [pathOf(e) + ' {' + kindOf(e) + '}', ...(l ? l.map(round) : [null, null, null, null]), ...rect(e), getComputedStyle(e).visibility === 'hidden' ? 'h' : 'd']; });
})()`;

/**
 * In-page: the foes on the battle stage. The actor's transform scales what it holds, which moves no offset sum, so
 * the sampler cannot see a foe's parts move; this reads each part's client rect against the stage's own box (the
 * panel scrolls, the stage keeps its size), and whether the actor runs an animation (its arrival) at the sample.
 */
export const FOE = `(() => {
  const out = {};
  const stage = document.querySelector('[data-testid=battle-stage]');
  const s = stage?.getBoundingClientRect();
  const r = (e) => { if (!e || !s) return null; const b = e.getBoundingClientRect(); return [b.x - s.x, b.y - s.y, b.width, b.height].map((v) => Math.round(v * 2) / 2); };
  for (const a of document.querySelectorAll('[data-testid=battle-stage] [data-testid^=stage-foe-]')) {
    if (!/^stage-foe-\\d+$/.test(a.dataset.testid)) continue;
    out[a.dataset.testid] = {
      anim: a.getAnimations().length > 0,
      name: a.querySelector('.name')?.textContent.replace(/\\s+/g, ' ').trim() ?? '',
      hud: r(a.querySelector('.hud')), title: r(a.querySelector('.name')), hp: r(a.querySelector('.meter.hp')), act: r(a.querySelector('.meter.act')), did: r(a.querySelector('.did')),
    };
  }
  return out;
})()`;

/** The part of the page a path is in, for the log line. */
export function regionOf(p) {
  if (/log-rail|\[log/.test(p)) return 'log';
  if (/header/.test(p)) return 'header';
  if (/footer/.test(p)) return 'footer';
  if (/vitals|combat-stats|\[worn|rail\b/.test(p)) return 'rail';
  if (/nav-|navbar|\[nav/.test(p)) return 'nav';
  if (/ticker|job-strip/.test(p)) return 'status';
  return 'main';
}

/** Kinds left out of every count: a bar's fill, floating text, the log, what scrolls inside a box, inline text. */
const UNCOUNTED = /\{(fill|text|transient|scroll|log)\}$/;
const changed = (a, b, from, to) => a.slice(from, to).some((v, k) => Math.abs(v - b[from + k]) > 0.5);

/**
 * A window's samples compared.
 * - `moves`: each counted box drawn in a sample whose laid-out box and drawn box both differ from the last sample
 *   that drew it (gone or laid out only between the two, as during a walk, is no break): its first such change.
 *   This is the count docs/UI.md gives as "moved" since U9g.
 * - `againstFirst`: counted boxes whose laid-out box differs from the window's first sample and whose drawn box too,
 *   drawn or not; `offsetOnly` those whose drawn box kept its place (the disabled button's offsetParent); `appeared`
 *   paths not in the first sample.
 */
export function compareSamples(samples) {
  const first = new Map(samples[0].map(([p, ...r]) => [p, r]));
  let appeared = 0;
  let againstFirst = 0;
  const offsetOnly = new Map();
  const counted = new Set();
  for (const s of samples.slice(1)) {
    for (const [p, ...r] of s) {
      const f = first.get(p);
      if (!f) {
        appeared++;
        first.set(p, r);
        continue;
      }
      if (r[0] === null || UNCOUNTED.test(p) || counted.has(p) || !changed(r, f, 0, 4)) continue;
      if (changed(r, f, 4, 8)) {
        counted.add(p);
        offsetOnly.delete(p);
        againstFirst++;
      } else if (!offsetOnly.has(p)) offsetOnly.set(p, { from: f.slice(0, 4), to: r.slice(0, 4), rect: f.slice(4, 8) });
    }
  }
  const lastDrawn = new Map();
  const moves = new Map();
  for (const s of samples) {
    for (const [p, ...r] of s) {
      if (r[8] !== 'd' || r[0] === null) continue;
      const l = lastDrawn.get(p);
      if (l && !moves.has(p) && !UNCOUNTED.test(p) && changed(r, l, 0, 4) && changed(r, l, 4, 8)) moves.set(p, { from: l.slice(0, 4), to: r.slice(0, 4) });
      lastDrawn.set(p, r);
    }
  }
  return { appeared, againstFirst, offsetOnly, moves };
}

/**
 * Sample one window: a first sample, then one every 200 ms for `ms`. `action` (optional): `{ after, run, next }` —
 * `run()` is called once `after` ms have passed and gives its result; 'walking' or 'pressed' keeps the window going,
 * any other result ends it (an action that did not happen). `next` is a second step of the same shape, timed from the
 * window's start. `until` (an in-page expression) is asked after each sample once the action and its next step ran,
 * and ends the window when it holds. Logs the `SAMPLES` line and a `SEEN` line per moved box; returns the moves.
 */
export async function sampleWindow(ctx, label, ms, until = null, action = null) {
  const { b, log } = ctx;
  const samples = [await b.ev(SAMPLE)];
  ctx.foe?.track(label, await b.ev(FOE));
  const start = Date.now();
  let acted = !action;
  let ended = null;
  while (Date.now() - start < ms) {
    await sleep(200);
    if (!acted && Date.now() - start >= action.after) {
      acted = true;
      action.result = await action.run();
      if (action.result !== 'walking' && action.result !== 'pressed') {
        ended = action.result;
        break;
      }
    }
    if (acted && action?.next && !action.next.result && Date.now() - start >= action.next.after) {
      action.next.result = await action.next.run();
      if (action.next.result !== 'walking' && action.next.result !== 'pressed') {
        ended = action.next.result;
        break;
      }
    }
    samples.push(await b.ev(SAMPLE));
    ctx.foe?.track(label, await b.ev(FOE));
    if (acted && (!action?.next || action.next.result) && until && (await b.ev(until))) break;
  }
  const { appeared, againstFirst, offsetOnly, moves } = compareSamples(samples);
  const stats = { label, samples: samples.length, boxes: samples[0].length, appeared, seen: moves.size, againstFirst, offsetOnly: offsetOnly.size };
  if (action) stats.acted = [action.result ?? 'not run', ...(action.next ? [action.next.result ?? 'not run'] : [])];
  if (ended !== null) stats.ended = ended;
  log(`SAMPLES ${JSON.stringify(stats)}`);
  for (const [p, m] of moves) log(`  SEEN ${regionOf(p)} ${p} ${JSON.stringify(m)}`);
  for (const [p, m] of [...offsetOnly].slice(0, 3)) log(`  OFFSET ONLY ${regionOf(p)} ${p} ${JSON.stringify(m)}`);
  return moves;
}

/**
 * The foe tracker of a theme: each foe slot's parts (the name box, the name, the HP and action bars, the last move's
 * line) against the stage, over every sample of every window but the arrival animation's frames. A part drawn at more
 * than one place in a slot moved.
 */
export function foeTracker() {
  const slots = {};
  return {
    track(label, sample) {
      for (const [slot, f] of Object.entries(sample)) {
        const t = (slots[slot] ??= { samples: 0, arrivalFrames: 0, monsters: new Set(), places: new Map(), where: [] });
        t.samples++;
        if (f.anim) {
          t.arrivalFrames++;
          continue;
        }
        t.monsters.add(f.name.replace(/ Lv \d+$/, ''));
        for (const part of ['hud', 'title', 'hp', 'act', 'did']) {
          const key = part + ' ' + JSON.stringify(f[part]);
          if (t.places.has(key)) continue;
          t.places.set(key, f.name);
          if (t.where.length < 6) t.where.push(`${label}: ${part} ${JSON.stringify(f[part])} (${f.name})`);
        }
      }
    },
    report(theme, log) {
      for (const [slot, t] of Object.entries(slots)) {
        const parts = {};
        for (const key of t.places.keys()) parts[key.split(' ')[0]] = (parts[key.split(' ')[0]] ?? 0) + 1;
        const moved = Object.values(parts).some((n) => n > 1);
        log(`FOE ${theme} ${slot} ${JSON.stringify({ samples: t.samples, arrivalFrames: t.arrivalFrames, monsters: [...t.monsters], placesPerPart: parts, moved })}${moved ? ' ' + t.where.join(' || ') : ''}`);
      }
    },
  };
}
