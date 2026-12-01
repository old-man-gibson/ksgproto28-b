/**
 * The Menu's file actions (UI port U8b): Export, Import and Reset over a
 * kernel and a store (`src/ui/saveFile.ts`), as `src/ui/game.svelte.ts` runs
 * them on the page. Port of the old `exportSave`, `importSave` and
 * `hardReset` (old `ui/state.svelte.ts`). The old export cases
 * (`tests/exportSave.dom.test.ts`) were the Android share sheet (UI port
 * U10) and the download's dated name, here `exportFileName`.
 *
 * An import goes through the kernel's own load and migration path. A refused
 * import leaves the running game and the stored save as they were: each case
 * compares the state hash (`digestOf`, the hash of `tests/outcomeDigests.ts`)
 * and the stored text before and after.
 *
 * The trial is the first place two kernels run in one page, and the systems
 * keep module state: identity-keyed caches, the open practice scope, the
 * Facet core's attached documents. A trial that throws mid-tick leaves that
 * state where its kernel set it. So each refusal is also run beside a control
 * game: the same game, built and run on before the import, so the trial
 * cannot touch it. The running game must follow it: the state hash and the
 * published view at the import, after one tick and after 200.
 */
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  createKernel,
  MemoryStorage,
  orderSystems,
  SaveStore,
  storageKey,
  TPS,
  type AnySystem,
  type Kernel,
  type SaveEnvelope,
} from '../src/kernel';
import { systems } from '../src/systems';
import { isPracticeFight, type CombatState } from '../src/systems/combat';
import { CORE, grantFacet, switchFacet } from '../src/systems/facet';
import { skipTutorial, type TutorialView } from '../src/systems/tutorial';
import { selectActivity, travelTo, type WorldState } from '../src/systems/world';
import { exportFileName, importLine, importSaveText, readSaveFile, resetSave, saveFileText, type SaveDesk } from '../src/ui/saveFile';
import { digestOf } from './budgetRuns';
import { slice } from './helpers';
import { runJohn } from './john';

const KEY = storageKey('test');

/** A game past floor 0 that has run `ticks` ticks: a sky drawn, a clock and a bank moved. */
function played(seed: number, ticks: number): Kernel {
  const kernel = createKernel({ systems, seed });
  expect(kernel.dispatch(skipTutorial()).ok).toBe(true);
  kernel.tick(ticks);
  return kernel;
}

/** The page's desk over `kernel`, with a store of its own whose storage the test reads. */
function deskOf(kernel: Kernel, storage = new MemoryStorage()): SaveDesk & { storage: MemoryStorage } {
  return { kernel, store: new SaveStore(storage, 'test'), trial: () => createKernel({ systems, validateContent: false }), storage };
}

/** The state hash of the outcome digests: the kernel block and every slice. */
const hash = (kernel: Kernel): string => digestOf(kernel.save(0)).state;
const storedHash = (storage: MemoryStorage): string => digestOf(JSON.parse(storage.getItem(KEY)!) as SaveEnvelope).state;
const fixture = (id: string, version: number): unknown => JSON.parse(readFileSync(`tests/fixtures/${id}/v${version}.json`, 'utf8'));
const envelopeOf = (kernel: Kernel): SaveEnvelope => JSON.parse(saveFileText(kernel.save(1_000))) as SaveEnvelope;

/** Ticks the running game and its control run on after the import. */
const RUN_ON = 200;
const MARKS = ['at the import', 'after 1 tick', `after ${RUN_ON} ticks`];
interface Course {
  hashes: string[];
  views: string[];
}

/** The state hash and the published view now, after one tick and after `RUN_ON` ticks. */
function course(kernel: Kernel): Course {
  const out: Course = { hashes: [], views: [] };
  const mark = () => {
    out.hashes.push(hash(kernel));
    out.views.push(JSON.stringify(kernel.view()));
  };
  mark();
  kernel.tick(1);
  mark();
  kernel.tick(RUN_ON - 1);
  mark();
  return out;
}

/** The running game went the control's way: each hash and each view alike. */
function sameCourse(running: Course, control: Course): void {
  expect(running.hashes).toEqual(control.hashes);
  // A view is up to hundreds of kilobytes: compared as text, named by its mark.
  MARKS.forEach((mark, i) => expect(running.views[i] === control.views[i], `the view ${mark}`).toBe(true));
}

describe('Export', () => {
  it('names the file after this build and the UTC date, as the old name had the date', () => {
    expect(exportFileName(new Date(Date.UTC(2026, 10, 30, 23, 59)))).toBe('ksgproto28-b-save-2026-11-30.json');
    expect(exportFileName(new Date(Date.UTC(2027, 0, 2, 0, 1)))).toBe('ksgproto28-b-save-2027-01-02.json');
  });

  it('writes the text the store writes: a file and the stored save are one text', () => {
    const game = played(11, 300);
    const desk = deskOf(game);
    expect(desk.store.write(game.save(5_000)).ok).toBe(true);
    expect(saveFileText(game.save(5_000))).toBe(desk.storage.getItem(KEY));
    expect(JSON.parse(saveFileText(game.save(5_000))).format).toBe(1);
  });
});

describe('Import', () => {
  it('an export and an import give back the same state hash, and the two games run on alike', () => {
    const exported = played(1, 900);
    const text = saveFileText(exported.save(1_234));
    const running = played(2, 300);
    const desk = deskOf(running);
    expect(desk.store.write(running.save(0)).ok).toBe(true);
    expect(hash(running)).not.toBe(hash(exported));

    const outcome = importSaveText(desk, text, 5_000);
    expect(outcome).toMatchObject({ ok: true, warnings: [], backupKey: null, write: { ok: true } });
    expect(hash(running)).toBe(hash(exported));
    // The imported game is the stored save, stamped with the import's time.
    expect(storedHash(desk.storage)).toBe(hash(exported));
    expect((JSON.parse(desk.storage.getItem(KEY)!) as SaveEnvelope).savedAt).toBe(5_000);
    // The generator came along: the two games stay one game.
    exported.tick(200);
    running.tick(200);
    expect(hash(running)).toBe(hash(exported));
  });

  it('brings slices of an older version of this build forward through their migrations', () => {
    const base = envelopeOf(createKernel({ systems }));
    // Every slice with an older fixture, at its first version.
    const old = ['bonus', 'combat', 'counter', 'divine', 'festival', 'martial', 'prestige', 'resources', 'spellcraft'];
    for (const id of old) base.slices[id] = { version: 1, data: fixture(id, 1) as never };
    const running = played(3, 300);
    const desk = deskOf(running);
    const outcome = importSaveText(desk, JSON.stringify(base), 6_000);
    expect(outcome.ok, outcome.ok ? '' : outcome.reason).toBe(true);
    const slices = running.snapshot().slices;
    for (const id of old) {
      const current = systems.find((s) => s.id === id)!.version;
      expect(current, id).toBeGreaterThan(1);
      expect(slices[id], id).toEqual(fixture(id, current));
    }
    expect(importLine(outcome)).toBe('💾 Save imported.');
  });

  /** Each file the old build or a careless hand could give the Import, and the reason the player reads. */
  const refused: { name: string; text: () => string; reason: RegExp }[] = [
    {
      name: 'a save of the old build',
      text: () => JSON.stringify({ version: 65, gold: 120, spot: 'ascent_foot', totalTicks: 5_000, createdAt: 1_700_000_000_000 }),
      reason: /^this is a save of the old Frontier Idle build \(save version 65\); this build reads only its own saves$/,
    },
    {
      name: 'a slice of a newer build',
      text: () => {
        const env = envelopeOf(played(4, 100));
        env.slices.world.version = 2;
        return JSON.stringify(env);
      },
      reason: /^slice "world" is at version 2; this build reads up to 1$/,
    },
    {
      name: 'a kernel block of a newer build',
      text: () => {
        const env = envelopeOf(played(4, 100));
        env.kernel.version = 2;
        return JSON.stringify(env);
      },
      reason: /^kernel slice is at version 2; this build reads up to 1$/,
    },
    {
      name: 'an envelope of a newer format',
      text: () => JSON.stringify({ ...envelopeOf(played(4, 100)), format: 2 }),
      reason: /^save format 2 is not supported \(expected 1\)$/,
    },
    { name: 'cut-off JSON', text: () => saveFileText(played(4, 100).save(0)).slice(0, 500), reason: /^save is not valid JSON: / },
    { name: 'an empty file', text: () => '', reason: /^save is not valid JSON: / },
    { name: 'text that is not JSON', text: () => 'my save', reason: /^save is not valid JSON: / },
    { name: 'a list', text: () => '[1, 2]', reason: /^save is not an object$/ },
    { name: 'null', text: () => 'null', reason: /^save is not an object$/ },
    { name: 'an object of another shape', text: () => '{"hello": 1}', reason: /^save format undefined is not supported \(expected 1\)$/ },
    {
      name: 'a slice entry with no version',
      text: () => {
        const env = envelopeOf(played(4, 100)) as unknown as { slices: Record<string, unknown> };
        env.slices.world = { data: {} };
        return JSON.stringify(env);
      },
      reason: /^slice "world" has no valid version and data$/,
    },
    {
      name: 'a slice the systems cannot read (caught by the trial kernel)',
      text: () => {
        const env = envelopeOf(played(4, 100)) as unknown as { slices: Record<string, { data: unknown }> };
        env.slices.world.data = null;
        return JSON.stringify(env);
      },
      reason: /^the game cannot run on this save: /,
    },
    {
      name: 'a slice of the wrong type (caught by the trial kernel)',
      text: () => {
        const env = envelopeOf(played(4, 100)) as unknown as { slices: Record<string, { data: unknown }> };
        env.slices.world.data = 42;
        return JSON.stringify(env);
      },
      reason: /^the game cannot run on this save: /,
    },
  ];

  it.each(refused)('refuses $name; the game and the stored save stay as they were, and the game runs on as its control', ({ text, reason }) => {
    const file = text();
    // The control first, so the trial cannot touch it: the same game, run on with no import.
    const control = course(played(5, 400));
    const running = played(5, 400);
    const desk = deskOf(running);
    expect(desk.store.write(running.save(2_000)).ok).toBe(true);
    const before = { hash: hash(running), stored: desk.storage.getItem(KEY), tick: running.tickCount };

    const outcome = importSaveText(desk, file, 9_000);
    expect(outcome.ok).toBe(false);
    if (outcome.ok) return;
    expect(outcome.reason).toMatch(reason);
    expect(hash(running)).toBe(before.hash);
    expect(running.tickCount).toBe(before.tick);
    expect(desk.storage.getItem(KEY)).toBe(before.stored);
    expect([...desk.storage.items.keys()]).toEqual([KEY]);
    expect(desk.store.locked).toBeNull();
    // The old words, and the reason.
    expect(importLine(outcome)).toBe(`❌ Could not read that save file: ${outcome.reason}.`);
    // The game goes on as if nothing was asked.
    sameCourse(course(running), control);
  });

  it('reads the file before it reads the save: an old build save is named before the envelope is checked', () => {
    expect(readSaveFile('{"version": 12}')).toEqual({
      ok: false,
      reason: 'this is a save of the old Frontier Idle build (save version 12); this build reads only its own saves',
    });
    // An envelope that names a version is this build's, whatever else it holds.
    expect(readSaveFile(JSON.stringify({ ...envelopeOf(played(4, 10)), version: 12 })).ok).toBe(true);
  });

  it('says the warnings of the load after the old line: a slice the file lacks starts new', () => {
    const env = envelopeOf(played(6, 200));
    delete env.slices.sea;
    const outcome = importSaveText(deskOf(played(7, 10)), JSON.stringify(env), 1_000);
    expect(outcome).toMatchObject({ ok: true, warnings: ['slice "sea" was not in the save; it starts new'] });
    expect(importLine(outcome)).toBe('💾 Save imported. Slice "sea" was not in the save; it starts new.');
  });

  it('over a stored save that would not load: a refusal keeps the lock; an import keeps the broken text under a backup key and saves', () => {
    const storage = new MemoryStorage();
    storage.setItem(KEY, '{"format": 1, broken');
    const running = createKernel({ systems, seed: 8 });
    const desk = deskOf(running, storage);
    // The boot: the read fails and locks the store; a new game runs, unsaved.
    expect(desk.store.read().ok).toBe(false);
    expect(desk.store.locked).not.toBeNull();

    const refusedOutcome = importSaveText(desk, 'not a save', 10_000);
    expect(refusedOutcome.ok).toBe(false);
    expect(desk.store.locked).not.toBeNull();
    expect(storage.getItem(KEY)).toBe('{"format": 1, broken');
    expect([...storage.items.keys()]).toEqual([KEY]);

    const exported = played(9, 300);
    const outcome = importSaveText(desk, saveFileText(exported.save(0)), 11_000);
    expect(outcome).toMatchObject({ ok: true, backupKey: `${KEY}.broken.11000`, write: { ok: true } });
    expect(storage.getItem(`${KEY}.broken.11000`)).toBe('{"format": 1, broken');
    expect(storedHash(storage)).toBe(hash(exported));
    expect(desk.store.locked).toBeNull();
  });
});

/**
 * The same comparison from states where the systems' module state is live,
 * with trial files that throw in the middle of a tick, after other systems
 * ticked in the trial kernel. The states are John's (seed 42, Skip tutorial)
 * through floor 17, as `scripts/view-cost.ts` builds its own. The festival
 * runs on floors 15 and 16: its state is the close of floor 15, the run in
 * its days before the royale.
 */
describe('a refused import beside a control game, from states where module state is live', () => {
  type JohnState = 'floor6' | 'floor15' | 'floor17';
  const john: Partial<Record<JohnState, string>> = {};
  beforeAll(() => {
    runJohn({
      seed: 42,
      weapon: 'skip',
      through: 17,
      onRecord: (seg, _t, k) => {
        if ((seg === 'floor6' || seg === 'floor15' || seg === 'floor17') && john[seg] === undefined) john[seg] = JSON.stringify(k.save(0));
      },
    });
  }, 180_000);

  const state = (name: JohnState): string => {
    const text = john[name];
    if (text === undefined) throw new Error(`John did not close ${name}`);
    return text;
  };
  const loaded = (text: string): Kernel => {
    const kernel = createKernel({ systems, seed: 1, validateContent: false });
    const result = kernel.load(JSON.parse(text) as SaveEnvelope);
    if (!result.ok) throw new Error(result.error);
    return kernel;
  };
  type Slices = Record<string, { version: number; data: Record<string, unknown> }>;
  const edited = (text: string, edit: (slices: Slices) => void): string => {
    const env = JSON.parse(text) as { slices: Slices };
    edit(env.slices);
    return JSON.stringify(env);
  };
  /** `text` after the game's own commands: Facet abilities on, `id` held, 300 ticks run. */
  const holding = (text: string, id: string): string => {
    const kernel = loaded(text);
    expect(kernel.dispatch(switchFacet({ on: true }))).toEqual({ ok: true });
    expect(kernel.dispatch(grantFacet({ id }))).toEqual({ ok: true });
    kernel.tick(300);
    return JSON.stringify(kernel.save(0));
  };

  /** The post on The Sand, hit, by the game's own commands: a practice fight. Then its combat style taken out. */
  function practiceFile(): string {
    const kernel = played(4, 100);
    expect(kernel.dispatch(travelTo({ to: 'the_sand' }))).toEqual({ ok: true });
    const world = () => slice<WorldState>(kernel, 'world');
    for (let i = 0; i < 600 && (world().travel || world().travelPlan.length > 0); i++) kernel.tick(TPS);
    expect(world().spot).toBe('the_sand');
    expect(kernel.dispatch(selectActivity({ activity: 'hunt' }))).toEqual({ ok: true });
    for (let i = 0; i < 60 && !slice<CombatState>(kernel, 'combat').fight; i++) kernel.tick(10);
    kernel.tick(30);
    expect(isPracticeFight(slice<CombatState>(kernel, 'combat').fight)).toBe(true);
    return edited(JSON.stringify(kernel.save(0)), (slices) => (slices.combat.data.style = null));
  }

  /** The systems with a tick, in tick order. */
  const TICKERS = orderSystems(systems)
    .filter((s) => s.tick)
    .map((s) => s.id);

  /** A maker of trial kernels whose systems write their id to `ticked` as each one's tick starts. */
  function watchedTrial(ticked: string[]): () => Kernel {
    const watched = systems.map((s): AnySystem => {
      const tick = s.tick;
      if (!tick) return s;
      return {
        ...s,
        tick: (ctx: Parameters<typeof tick>[0]) => {
          ticked.push(s.id);
          return tick(ctx);
        },
      } as AnySystem;
    });
    return () => createKernel({ systems: watched, validateContent: false });
  }

  interface TrialFile {
    name: string;
    text: () => string;
    reason: RegExp;
    /** The system whose tick threw in the trial; null when the file was refused before a kernel ran. */
    threwIn: string | null;
  }
  const NEWER: TrialFile = {
    name: 'a floor 17 save with a slice of a newer build',
    text: () => edited(state('floor17'), (slices) => (slices.world.version = 2)),
    reason: /^slice "world" is at version 2; this build reads up to 1$/,
    threwIn: null,
  };
  const FESTIVAL: TrialFile = {
    name: 'a floor 17 save holding a festival run with nothing in it',
    text: () => edited(state('floor17'), (slices) => (slices.festival.data.run = {})),
    reason: /^the game cannot run on this save: /,
    threwIn: 'festival',
  };
  const PRACTICE: TrialFile = {
    name: 'a practice fight with no combat style',
    text: practiceFile,
    reason: /^the game cannot run on this save: /,
    threwIn: 'combat',
  };

  /** The control first, then the running game, the refused import, and the two courses compared. */
  function refusedBeside(start: string, file: TrialFile): void {
    const text = file.text();
    const control = course(loaded(start));
    const running = loaded(start);
    const ticked: string[] = [];
    const desk: SaveDesk = { kernel: running, store: new SaveStore(new MemoryStorage(), 'test'), trial: watchedTrial(ticked) };

    const outcome = importSaveText(desk, text, 9_000);
    expect(outcome.ok).toBe(false);
    if (outcome.ok) return;
    expect(outcome.reason).toMatch(file.reason);
    // Where the trial stopped: every system before the one that threw had ticked.
    const upTo = file.threwIn === null ? 0 : TICKERS.indexOf(file.threwIn) + 1;
    expect(ticked).toEqual(TICKERS.slice(0, upTo));
    sameCourse(course(running), control);
  }

  it('starts from live states: a fight on floor 6, the festival run on floor 15, a hunt and a fight on floor 17', () => {
    const at = (name: JohnState) => (JSON.parse(state(name)) as { slices: Slices }).slices;
    expect(at('floor6').combat.data.fight).not.toBeNull();
    expect(at('floor15').festival.data.run).not.toBeNull();
    expect(at('floor17').world.data.activity).toBe('hunt');
    expect(at('floor17').combat.data.fight).not.toBeNull();
    // Combat opens the practice scope and practice, next in the order, closes it: a throw in combat's tick leaves it open.
    expect(TICKERS.indexOf('practice')).toBe(TICKERS.indexOf('combat') + 1);
    expect(TICKERS.indexOf('practice')).toBeLessThan(TICKERS.indexOf('festival'));
  });

  const STARTS: { name: string; text: () => string }[] = [
    { name: "floor 6, in the great hall's fight", text: () => state('floor6') },
    { name: "floor 15, the festival's run under way", text: () => state('floor15') },
    { name: 'floor 17, hunting, a fight on', text: () => state('floor17') },
  ];
  for (const start of STARTS) {
    for (const file of [NEWER, FESTIVAL, PRACTICE]) {
      it(`from ${start.name}: refuses ${file.name}, and the game runs on as its control`, () => {
        refusedBeside(start.text(), file);
      });
    }
  }

  describe.skipIf(!CORE)('with a Facet ability held', () => {
    let solar: string | undefined;
    const holdingSolar = (): string => (solar ??= holding(state('floor17'), 'solar_charge'));
    const ZENKAI: TrialFile = {
      name: 'a floor 17 save holding Zenkai and a festival run with nothing in it',
      text: () => edited(holding(state('floor17'), 'zenkai'), (slices) => (slices.festival.data.run = {})),
      reason: /^the game cannot run on this save: /,
      threwIn: 'festival',
    };
    for (const file of [ZENKAI, FESTIVAL, PRACTICE]) {
      it(`from floor 17 holding Solar Charge: refuses ${file.name}, and the game runs on as its control`, () => {
        refusedBeside(holdingSolar(), file);
      });
    }
  });
});

describe('Reset', () => {
  it('starts a new game with the seed given and writes it over the stored save', () => {
    const running = played(12, 600);
    const desk = deskOf(running);
    expect(desk.store.write(running.save(0)).ok).toBe(true);
    const outcome = resetSave(desk, 99, 12_000);
    expect(outcome).toEqual({ backupKey: null, write: { ok: true } });
    expect(running.tickCount).toBe(0);
    // A new game is on floor 0, at the first step.
    expect((running.view().systems.tutorial as TutorialView).step?.index).toBe(1);
    expect(hash(running)).toBe(hash(createKernel({ systems, seed: 99 })));
    expect(storedHash(desk.storage)).toBe(hash(running));
    expect((JSON.parse(desk.storage.getItem(KEY)!) as SaveEnvelope).savedAt).toBe(12_000);
  });

  it('over a stored save that would not load, keeps its text under a backup key first', () => {
    const storage = new MemoryStorage();
    storage.setItem(KEY, 'broken');
    const desk = deskOf(createKernel({ systems, seed: 13 }), storage);
    expect(desk.store.read().ok).toBe(false);
    const outcome = resetSave(desk, 14, 13_000);
    expect(outcome).toEqual({ backupKey: `${KEY}.broken.13000`, write: { ok: true } });
    expect(storage.getItem(`${KEY}.broken.13000`)).toBe('broken');
    expect(desk.store.locked).toBeNull();
  });
});

describe('the page before its boot', () => {
  it('refuses Save, Export, Import and Reset with the reason, and changes nothing (no silent return)', async () => {
    const page = await import('../src/ui/game.svelte');
    const before = page.game.view;
    expect(page.save()).toEqual({ ok: false, reason: 'the game has not started' });
    expect(page.exportSave()).toEqual({ ok: false, reason: 'the game has not started' });
    expect(page.importSave(saveFileText(played(15, 10).save(0)))).toEqual({ ok: false, reason: 'the game has not started' });
    expect(page.resetGame()).toEqual({ ok: false, reason: 'the game has not started' });
    expect(page.game.view).toBe(before);
    expect(page.game.savedAt).toBeNull();
  });
});
