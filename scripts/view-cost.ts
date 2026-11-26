// The cost of `kernel.view()` in live play, in total and per system (docs/UI.md, decision D6).
//
// John (seed 42, Skip tutorial) climbs through floor 17; the save at the close of floors 1, 6,
// 7, 16 (standing on floor 17) and 17 is loaded into a fresh kernel. Each state runs WARM
// ticks, each followed by a view, then TICKS ticks timed, each followed by a view. The view
// is what the page publishes after a frame that ran a tick (src/ui/game.svelte.ts).
//
//   npx vite-node scripts/view-cost.ts                       John to 17, then the table
//   npx vite-node scripts/view-cost.ts -- --save states.json  also write the five saves
//   npx vite-node scripts/view-cost.ts -- --load states.json  skip John, read the saves
//   npx vite-node scripts/view-cost.ts -- --rounds 3          rounds per state (default 3)
//
// Per-system times wrap each system's `view` and are inclusive of what it calls.

import { readFileSync, writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { createKernel, type AnySystem, type Kernel } from '../src/kernel';
import { systems } from '../src/systems';
import { runJohn, type ClimbSegment } from '../tests/john';

const args = process.argv.slice(2);
const flag = (name: string): string | undefined => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const WARM = 100;
const TICKS = 300;
const ROUNDS = Number(flag('--rounds') ?? 3);
/** Also run `staleViews()` after every view of the wrapped round. */
const check = args.includes('--check');
const STATES = ['floor1', 'floor6', 'floor7', 'floor16', 'floor17'] as const satisfies readonly ClimbSegment[];
type StateName = (typeof STATES)[number];

function johnStates(): Record<StateName, string> {
  const snaps: Partial<Record<StateName, string>> = {};
  const started = performance.now();
  runJohn({
    seed: 42,
    weapon: 'skip',
    through: 17,
    onRecord: (seg, _t, k) => {
      if ((STATES as readonly string[]).includes(seg) && snaps[seg as StateName] === undefined)
        snaps[seg as StateName] = JSON.stringify(k.save(0));
    },
  });
  console.log(`John through floor 17: ${((performance.now() - started) / 1000).toFixed(1)} s`);
  for (const s of STATES) if (!snaps[s]) throw new Error(`John did not close ${s}`);
  return snaps as Record<StateName, string>;
}

const loadPath = flag('--load');
const json: Record<StateName, string> = loadPath ? JSON.parse(readFileSync(loadPath, 'utf8')) : johnStates();
const savePath = flag('--save');
if (savePath) writeFileSync(savePath, JSON.stringify(json));

/** The system list with each `view` wrapped to add its time to `spent`. */
function timed(spent: Map<string, number>): AnySystem[] {
  return systems.map((s) => {
    if (!s.view) return s;
    const view = s.view;
    return {
      ...s,
      view: (ctx: Parameters<typeof view>[0]) => {
        const a = performance.now();
        const out = view(ctx);
        spent.set(s.id, (spent.get(s.id) ?? 0) + performance.now() - a);
        return out;
      },
    } as AnySystem;
  });
}

function load(list: readonly AnySystem[], save: string): Kernel {
  const k = createKernel({ systems: list, seed: 1, validateContent: false });
  const loaded = k.load(JSON.parse(save));
  if (!loaded.ok) throw new Error(loaded.error);
  return k;
}

const fmt = (n: number, d = 0) => n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

for (const name of STATES) {
  // Plain kernel: the published figure.
  const viewUs: number[] = [];
  const tickUs: number[] = [];
  for (let round = 0; round < ROUNDS; round++) {
    const k = load(systems, json[name]);
    for (let i = 0; i < WARM; i++) {
      k.tick();
      k.view();
    }
    let t = 0;
    let v = 0;
    for (let i = 0; i < TICKS; i++) {
      const a = performance.now();
      k.tick();
      const b = performance.now();
      k.view();
      t += b - a;
      v += performance.now() - b;
    }
    tickUs.push((t / TICKS) * 1000);
    viewUs.push((v / TICKS) * 1000);
  }
  // Wrapped kernel: the share of each system.
  const spent = new Map<string, number>();
  const k = load(timed(spent), json[name]);
  for (let i = 0; i < WARM; i++) {
    k.tick();
    k.view();
  }
  spent.clear();
  // How often each system's view is built: a kept view is the same object as the call before.
  const builds = new Map<string, number>();
  let prev = k.view().systems;
  const stale = new Set<string>();
  for (let i = 0; i < TICKS; i++) {
    k.tick();
    const cur = k.view().systems;
    for (const id of Object.keys(cur)) if (cur[id] !== prev[id]) builds.set(id, (builds.get(id) ?? 0) + 1);
    prev = cur;
    if (check) for (const id of k.staleViews()) stale.add(id);
  }
  const total = [...spent.values()].reduce((a, b) => a + b, 0);
  const top = [...spent.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([id, ms]) => `${id} ${fmt((ms / TICKS) * 1000)} (${fmt((ms / total) * 100)}%, built ${builds.get(id) ?? 0})`);
  const views = Object.keys(prev).length;
  const everyTick = [...builds.entries()].filter(([, n]) => n >= TICKS * 0.9).map(([id]) => id);
  console.log(
    `${name}: view ${fmt(median(viewUs))} us [${viewUs.map((x) => fmt(x)).join(', ')}], tick ${fmt(median(tickUs), 1)} us; ` +
      `per system, us per view: ${top.join(', ')}`,
  );
  console.log(
    `  ${views} views; built per view on average ${fmt([...builds.values()].reduce((a, b) => a + b, 0) / TICKS, 1)}; ` +
      `built on 90% of ticks or more: ${everyTick.join(', ') || 'none'}` +
      (check ? `; stale views: ${[...stale].join(', ') || 'none'}` : ''),
  );
}
