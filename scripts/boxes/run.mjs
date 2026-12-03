/**
 * The box-sampling harness: does a box the player can see move when the game's state changes? `docs/BOXES.md` says
 * what it measures, how to run it and how to read its report.
 *
 *   node scripts/boxes/run.mjs sample --build [options]   sample the build served by `vite preview` (default port 5601)
 *   node scripts/boxes/run.mjs sample --dev [options]     sample the dev server (default port 5600)
 *   node scripts/boxes/run.mjs report <log>... [--against dev|build]
 *   node scripts/boxes/run.mjs list                       the windows, in order
 *   node scripts/boxes/run.mjs baseline dev|build <log>... --name <text>
 *                                                         rewrite one build's baseline in baseline.json
 *
 * Sample options:
 *   --base <url>      the page to sample (default http://localhost:5600/ with --dev, http://localhost:5601/ with --build)
 *   --themes <list>   comma list of gothic, iron, dark, light, parchment (default all five)
 *   --only <list>     comma list of window name prefixes (u9i/clear,u9h/sign): only the runs that hold such a window
 *   --jobs <n>        themes sampled side by side, one browser each (default 1)
 *   --port <n>        the first DevTools port (default 9861; job i takes port + i)
 *   --edge <path>     the browser program (default Edge's place on Windows; any Chromium browser works)
 *   --out <dir>       where the logs go (default .scratch-boxes/<dev|build>-<time>/ under the repository, ignored by git)
 *
 * The harness writes nothing into the repository but its logs, and starts no server: start `npm run dev`, or
 * `npm run build` then `npm run preview`, first. Its browser has a profile of its own, so the storage of a browser a
 * person uses is never read or written.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { launch } from './cdp.mjs';
import { foeTracker } from './sampler.mjs';
import { runRun } from './steps.mjs';
import { RUNS, SEEDS_USED, windowsOf } from './windows.mjs';
import { baselineOf, readLogs, report, account } from './classes.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..');
const THEMES = ['gothic', 'iron', 'dark', 'light', 'parchment'];
const EDGE = {
  win32: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  darwin: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  linux: 'microsoft-edge',
};

const [command, ...rest] = process.argv.slice(2);
const { values: opt, positionals } = parseArgs({
  args: rest,
  allowPositionals: true,
  options: {
    dev: { type: 'boolean' },
    build: { type: 'boolean' },
    base: { type: 'string' },
    themes: { type: 'string', default: THEMES.join(',') },
    only: { type: 'string', default: '' },
    jobs: { type: 'string', default: '1' },
    port: { type: 'string', default: '9861' },
    edge: { type: 'string', default: EDGE[process.platform] ?? 'microsoft-edge' },
    out: { type: 'string' },
    log: { type: 'string' },
    against: { type: 'string' },
    name: { type: 'string' },
  },
});

const stamp = () => new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
const BASELINE = join(HERE, 'baseline.json');

/** The runs to do: all, or those holding a window whose name starts with one of `--only`'s prefixes. */
function runsWanted() {
  const only = opt.only.split(',').filter(Boolean);
  return only.length ? RUNS.filter((r) => windowsOf(r).some((w) => only.some((o) => w.startsWith(o)))) : RUNS;
}

function seeds() {
  const dir = join(HERE, 'seeds');
  const out = {};
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.json'))) out[f.slice(0, -5)] = JSON.parse(readFileSync(join(dir, f), 'utf8'));
  for (const s of SEEDS_USED) if (!out[s]) throw new Error(`no seed ${s} in ${dir}`);
  return out;
}

/** Sample some themes in this process, one after the other, into one log. */
async function sampleHere({ mode, base, themes, port, logFile }) {
  const write = (line) => appendFileSync(logFile, line + '\n');
  const ctx = { mode, base, seeds: seeds(), failures: 0, log: write };
  const runs = runsWanted();
  write(`START ${JSON.stringify({ mode, base, themes, windows: runs.flatMap(windowsOf).length, at: new Date().toISOString() })}`);
  const b = await launch({ edge: opt.edge, port, log: write });
  ctx.b = b;
  // Ctrl+C: close the browser and delete its profile before leaving.
  process.once('SIGINT', () => b.stop().then(() => process.exit(130)));
  try {
    for (const theme of themes) {
      ctx.theme = theme;
      ctx.foe = foeTracker();
      write(`== theme ${theme}`);
      for (const run of runs) {
        try {
          await runRun(ctx, run);
        } catch (e) {
          // One run that cannot go on (the page did not start, a control was not there): the next run loads anew.
          ctx.failures++;
          write(`ERROR ${theme} ${windowsOf(run).join(' ')}: ${e.stack ?? e}`);
        }
        process.stdout.write(`${theme}: ${windowsOf(run).join(', ')}\n`);
      }
      ctx.foe.report(theme, write);
    }
    if (b.errors.length) ctx.failures++;
    write(`${b.errors.length ? 'FAIL' : 'OK  '} no page exceptions or console errors: ${b.errors.length}`);
  } finally {
    await b.stop();
  }
  write(`DONE failures=${ctx.failures} at ${new Date().toISOString()}`);
  return ctx.failures;
}

/** Sample: in this process, or one child process per theme, `--jobs` at a time; then the report over the logs. */
async function sample() {
  if (!!opt.dev === !!opt.build) throw new Error('say --dev or --build');
  const mode = opt.dev ? 'development' : 'production';
  const base = opt.base ?? (opt.dev ? 'http://localhost:5600/' : 'http://localhost:5601/');
  const themes = opt.themes.split(',').filter(Boolean);
  for (const t of themes) if (!THEMES.includes(t)) throw new Error(`no theme ${t} (${THEMES.join(', ')})`);
  const port = Number(opt.port);
  if (opt.log) return sampleHere({ mode, base, themes, port, logFile: opt.log });
  const out = resolve(opt.out ?? join(ROOT, '.scratch-boxes', `${opt.dev ? 'dev' : 'build'}-${stamp()}`));
  mkdirSync(out, { recursive: true });
  const jobs = Math.max(1, Number(opt.jobs) || 1);
  console.log(`sampling ${base} (${mode}), themes ${themes.join(', ')}, ${runsWanted().flatMap(windowsOf).length} windows a theme, ${jobs} at a time; logs in ${out}`);
  const logs = themes.map((t) => join(out, `${t}.log`));
  let failures = 0;
  if (jobs === 1) {
    for (let i = 0; i < themes.length; i++) failures += await sampleHere({ mode, base, themes: [themes[i]], port, logFile: logs[i] });
  } else {
    const queue = themes.map((t, i) => i);
    const one = (i) =>
      new Promise((done) => {
        const args = [fileURLToPath(import.meta.url), 'sample', opt.dev ? '--dev' : '--build', '--base', base, '--themes', themes[i], '--port', String(port + i), '--edge', opt.edge, '--log', logs[i], ...(opt.only ? ['--only', opt.only] : [])];
        const child = spawn(process.execPath, args, { stdio: ['ignore', 'ignore', 'inherit'] });
        child.on('exit', (code) => done(code ?? 1));
      });
    await Promise.all(
      Array.from({ length: Math.min(jobs, themes.length) }, async () => {
        while (queue.length) failures += (await one(queue.shift())) ? 1 : 0;
      }),
    );
  }
  const lines = [];
  report(readLogs(logs), { name: opt.dev ? 'dev' : 'build', baseline: loadBaseline(opt.dev ? 'dev' : 'build'), log: (l) => lines.push(l) });
  writeFileSync(join(out, 'report.txt'), lines.join('\n') + '\n');
  console.log(lines.join('\n'));
  console.log(`report in ${join(out, 'report.txt')}`);
  return failures;
}

function loadBaseline(build) {
  try {
    const all = JSON.parse(readFileSync(BASELINE, 'utf8'));
    return all[build] ? { name: all[build].name, themes: all[build].themes } : null;
  } catch {
    return null;
  }
}

async function main() {
  if (command === 'sample') return sample();
  if (command === 'report') {
    if (!positionals.length) throw new Error('report: name the logs');
    report(readLogs(positionals), { name: 'report', baseline: opt.against ? loadBaseline(opt.against) : null });
    return 0;
  }
  if (command === 'list') {
    for (const run of RUNS) for (const w of windowsOf(run)) console.log(`${w}  (seed ${run.seed})`);
    console.log(`${RUNS.flatMap(windowsOf).length} windows a theme in ${RUNS.length} runs`);
    return 0;
  }
  if (command === 'baseline') {
    const [build, ...logs] = positionals;
    if (!['dev', 'build'].includes(build) || !logs.length) throw new Error('baseline: dev|build <log>...');
    let all = {};
    try {
      all = JSON.parse(readFileSync(BASELINE, 'utf8'));
    } catch {
      // A first baseline.
    }
    all[build] = { name: opt.name ?? `${build} baseline`, themes: baselineOf(account(readLogs(logs))) };
    writeFileSync(BASELINE, JSON.stringify(all, null, 2) + '\n');
    console.log(`wrote ${build} into ${BASELINE}`);
    return 0;
  }
  console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('*/')[0]);
  return command ? 1 : 0;
}

main().then(
  (code) => process.exit(code ? 1 : 0),
  (e) => {
    console.error(e.message ?? e);
    process.exit(1);
  },
);
