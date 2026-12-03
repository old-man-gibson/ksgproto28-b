/**
 * The account of a box-sampling run (`docs/BOXES.md`): every moved box put in a class by its DOM path, with its kind,
 * and the totals per theme. Reads the logs `run.mjs sample` writes (and the logs of UI ports U9g to U9i, which have the
 * same `SAMPLES` and `SEEN` lines). A window in a later log replaces the window of the same name in an earlier one, so
 * a rerun of some windows is passed after the full log.
 */
import { readFileSync } from 'node:fs';

/**
 * The classes, first match wins: a name, a test on the path's last 164 characters (the path U9g to U9i logged), and
 * what the class is. Each class is a box the ports U9b to U9i left moving on purpose or found and named (docs/UI.md
 * section 2, each port's "The browser check"); a moved box in no class is new.
 */
export const CLASSES = [
  ['panel end', /section\[main\]:\d+>div:\d+>div:\d+(>section:\d+)?$/, "the Location panel's box and its holder at their end (U9f's hold); nothing is drawn after them"],
  ['ascent slot', /ascent-slot/, "the Ascent panel's slot: a band block or a card's terms cell that came or went (U9i)"],
  ['ascent panel', /ascent-panel/, 'the Ascent panel at its end as the forfeit note comes (U9h, U9i)'],
  ['workbenches', /location-benches|>h2:\d+$/, 'the Workbenches: heading, kept room, list (U9i)'],
  ['map stop rows', /tower-section/, "the map column's stop rows: a row's ride time goes while walking and its name takes the room"],
  ['map stop detail', /stop-detail/, "the map's stop detail: a line at its end; the \"you are here\" mark after the stop's word"],
  ['map title', /\[map\]:\d+>div:0>span:\d+>button/, "the map's title in its slot of one width (U9g)"],
  ['map plan width', /\[map\]:\d+>div:1>div:0/, "the map's plan and route line at the column's width where the region shown has no tower list (U9h)"],
  ['map other', /\[map\]/, 'the map card, other'],
  ['stations caption', /stations-row/, "the Stations row's caption, its text's box in the caption's slot"],
  ['activity buttons', /span\[activity-/, "the Activities row's buttons, each its text's width (found in U9i)"],
  ['place line', /p\[location-place\]/, "the place's line: another place's name"],
  ['activities dim line', /location-activities\]:\d+>span/, "the Activities row's dim line, its text's box"],
  ['sea readout end', /sea-readout\]:\d+$/, "the Sea readout's end (U9g)"],
  ['harbor card end', /sea-harbor\]:\d+$/, "the harbor card's end (U9g)"],
  ['festival readout end', /festival-readout\]:\d+$/, "the Festival readout's end (U9g)"],
  ['clone buttons', /clone-activities/, "the clone row's buttons: another place's buttons"],
  ['buff list', /fight-buffs/, 'the buff list'],
  ['footer', /footer:\d+/, "the footer's save line and the run time after it (found in U9i)"],
];

/** The path as U9g to U9i logged it: the last 170 characters of `<path> {box}`, without the kind. */
const tail = (path) => `${path} {box}`.slice(-170).replace(/ \{box\}$/, '');

export function classOf(path) {
  const t = tail(path);
  return CLASSES.find(([, test]) => test.test(t))?.[0] ?? 'unclassed';
}

/**
 * A moved box's kind: `empty` (no area before or after: it came or went), `place` (its start moved by 1 px or more)
 * or `size` (its start kept, its end moved).
 */
export function kindOf(from, to) {
  if (from[2] * from[3] === 0 || to[2] * to[3] === 0) return 'empty';
  return Math.abs(from[0] - to[0]) >= 1 || Math.abs(from[1] - to[1]) >= 1 ? 'place' : 'size';
}

/** The windows of some logs, by label: the `SAMPLES` stats and the moved boxes. */
export function readLogs(files) {
  const windows = new Map();
  for (const file of files) {
    let current = null;
    for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
      if (line.startsWith('SAMPLES ')) {
        const stats = JSON.parse(line.slice(8));
        current = { stats, moves: [] };
        windows.set(stats.label, current);
        continue;
      }
      const m = /^ {2}SEEN (\w+) (.+?) \{box\} (\{.*\})$/.exec(line);
      if (!m || !current) continue;
      const { from, to } = JSON.parse(m[3]);
      current.moves.push({ path: m[2], from, to, kind: kindOf(from, to), cls: classOf(m[2]) });
    }
  }
  return windows;
}

/** Per theme: windows, samples, the boxes a sample held (least and most), moved boxes, counts by class and kind. */
export function account(windows) {
  const themes = new Map();
  for (const [label, w] of windows) {
    const theme = label.split('/')[0];
    const t = themes.get(theme) ?? { windows: 0, samples: 0, least: Infinity, most: 0, moved: 0, classes: new Map(), notActed: [] };
    themes.set(theme, t);
    t.windows++;
    t.samples += w.stats.samples;
    t.least = Math.min(t.least, w.stats.boxes);
    t.most = Math.max(t.most, w.stats.boxes);
    t.moved += w.moves.length;
    // A window whose action did not happen samples a few times and ends: its moves say nothing about the action.
    if (w.stats.ended !== undefined || (w.stats.acted ?? []).some((r) => r !== 'walking' && r !== 'pressed')) t.notActed.push(`${label} ${JSON.stringify(w.stats.acted ?? w.stats.ended)}`);
    for (const b of w.moves) {
      const key = `${b.cls} (${b.kind})`;
      const c = t.classes.get(key) ?? { n: 0, windows: new Set() };
      c.n++;
      c.windows.add(label.split('/').slice(1).join('/'));
      t.classes.set(key, c);
    }
  }
  return themes;
}

/** The report: per theme the totals and each class's count; every box whose start moved; windows that did not act; against a baseline when given. */
export function report(windows, { name = 'run', baseline = null, log = console.log } = {}) {
  const themes = account(windows);
  for (const [theme, t] of themes) {
    log(`== ${name} ${theme}: ${t.windows} windows, ${t.samples} samples, ${t.least} to ${t.most} boxes a sample, ${t.moved} moved boxes`);
    for (const [k, c] of [...t.classes].sort((a, b) => b[1].n - a[1].n || a[0].localeCompare(b[0]))) {
      const list = c.windows.size <= 4 ? ': ' + [...c.windows].join(', ') : '';
      log(`   ${String(c.n).padStart(4)} ${k} in ${c.windows.size} windows${list}`);
    }
    for (const n of t.notActed) log(`   NOT ACTED ${n}`);
  }
  for (const [label, w] of windows) {
    for (const b of w.moves) {
      if (b.kind !== 'place' && b.cls !== 'unclassed') continue;
      const d = [0, 1, 2, 3].map((k) => Math.round(b.to[k] - b.from[k]));
      log(`${b.kind === 'place' ? 'PLACE' : 'UNCLASSED'} ${label} ${b.cls} dx ${d[0]} dy ${d[1]} dw ${d[2]} dh ${d[3]} ${b.path.slice(-110)}`);
    }
  }
  if (!baseline) return themes;
  log(`-- against ${baseline.name}`);
  for (const [theme, t] of themes) {
    const base = baseline.themes[theme];
    if (!base) {
      log(`   ${theme}: no baseline`);
      continue;
    }
    log(`   ${theme}: ${t.windows} windows (${base.windows}), ${t.moved} moved boxes (${base.moved})`);
    const keys = new Set([...t.classes.keys(), ...Object.keys(base.classes)]);
    for (const k of [...keys].sort()) {
      const now = t.classes.get(k)?.n ?? 0;
      const then = base.classes[k] ?? 0;
      if (now !== then) log(`   ${theme} ${k}: ${now} (${then})`);
    }
  }
  return themes;
}

/** A baseline from an account: per theme the windows, samples, moved boxes and the counts by class and kind. */
export function baselineOf(themes) {
  return Object.fromEntries(
    [...themes].map(([theme, t]) => [theme, { windows: t.windows, samples: t.samples, moved: t.moved, classes: Object.fromEntries([...t.classes].map(([k, c]) => [k, c.n]).sort()) }]),
  );
}
