/**
 * Counters: the named numbers that gates, quests, achievements and prestige
 * read. Port of the counter half of the old `systems/achievements.ts`
 * (`state.stats`, `bumpStat`, `raiseStat`, `setStat`) and of
 * `systems/conditions.ts`. See README.md in this folder.
 */
import { answer, defineCommand, defineEvent, defineRequest, defineSystem, handle, OK, on, skipped, type DeepReadonly } from '../../kernel';
import { migrations } from './migrations';

export * from './conditions';

// ---- slice ----

export interface CountersState {
  /** Counter key to value. A key that was never written is absent and reads 0. */
  counts: Record<string, number>;
}

// ---- events ----

/** Request: add `amount` (default 1) to a counter. */
export const bumpCounter = defineEvent<{ key: string; amount?: number }>('counters/bump');
/** Request: raise a counter to `value` if it is lower. For level-style counters. */
export const raiseCounter = defineEvent<{ key: string; value: number }>('counters/raise');
/** Request: overwrite a counter. The reset path. */
export const setCounter = defineEvent<{ key: string; value: number }>('counters/set');
/** Request: remove a counter, so it reads 0 and is absent from the save. */
export const clearCounter = defineEvent<{ key: string }>('counters/clear');
/** A counter was written. `value` is the new value, 0 after a clear. */
export const counterChanged = defineEvent<{ key: string; value: number }>('counters/changed');
/**
 * Overwrite a counter now, inside the caller's handler. For a caller that
 * reads the counter again before its own events are delivered: two kills of
 * one tick are two deliveries of `combat/kill` before either handler's
 * events (`sea`, the leg's kill count). `counters/changed` is still sent.
 */
export const setCounterNow = defineRequest<{ key: string; value: number }, void>('counters/set-now');

/**
 * DEBUG, not a player action (UI port U11; the old debug panel's direct
 * writes of `state.stats`): `set` overwrites counters ("Open locked
 * systems", "Unlock every word"), `add` adds to them ("+1k counters"). Each
 * write sends `counters/changed`. Refused in a production build.
 */
export const debugWriteCounters = defineCommand<{ set?: Record<string, number>; add?: Record<string, number> }>('counters/debug-write');

/** A production build of the page: the debug command is refused. Tests, scripts and the dev server run it. */
const PRODUCTION = (import.meta as { env?: { PROD?: boolean } }).env?.PROD === true;

// ---- reads ----

export function counterValue(state: DeepReadonly<CountersState>, key: string): number {
  return state.counts[key] ?? 0;
}

/** The `flag:*` namespace: a counter that is 0 or 1. */
export function flagKey(name: string): string {
  return `flag:${name}`;
}

export function hasFlag(state: DeepReadonly<CountersState>, name: string): boolean {
  return counterValue(state, flagKey(name)) > 0;
}

export interface CountersView {
  counts: Record<string, number>;
}

// ---- the declaration ----

export default defineSystem<CountersState, CountersView>({
  id: 'counters',
  version: 1,
  migrations,
  initial: () => ({ counts: {} }),

  commands: [
    handle(debugWriteCounters, (ctx, { set = {}, add = {} }) => {
      if (PRODUCTION) return skipped('the debug counters are refused in a production build');
      const bad = [...Object.entries(set), ...Object.entries(add)].find(([, value]) => !Number.isFinite(value));
      if (bad) return skipped(`the counter "${bad[0]}" takes a number, not ${bad[1]}`);
      for (const [key, value] of Object.entries(set)) {
        ctx.state.counts[key] = value;
        ctx.emit(counterChanged, { key, value });
      }
      for (const [key, amount] of Object.entries(add)) {
        ctx.state.counts[key] = (ctx.state.counts[key] ?? 0) + amount;
        ctx.emit(counterChanged, { key, value: ctx.state.counts[key] });
      }
      return OK;
    }),
  ],

  events: [
    on(bumpCounter, (ctx, event) => {
      const { key, amount = 1 } = event.payload;
      ctx.state.counts[key] = (ctx.state.counts[key] ?? 0) + amount;
      ctx.emit(counterChanged, { key, value: ctx.state.counts[key] });
    }),
    on(raiseCounter, (ctx, event) => {
      const { key, value } = event.payload;
      // Not a skip: a raise to a value already reached is the normal case.
      if ((ctx.state.counts[key] ?? 0) >= value) return;
      ctx.state.counts[key] = value;
      ctx.emit(counterChanged, { key, value });
    }),
    on(setCounter, (ctx, event) => {
      const { key, value } = event.payload;
      ctx.state.counts[key] = value;
      ctx.emit(counterChanged, { key, value });
    }),
    on(clearCounter, (ctx, event) => {
      const { key } = event.payload;
      if (!(key in ctx.state.counts)) return ctx.skip('counters/clear', `counter "${key}" is not set`);
      delete ctx.state.counts[key];
      ctx.emit(counterChanged, { key, value: 0 });
    }),
  ],

  requests: [
    answer(setCounterNow, (ctx, { key, value }) => {
      ctx.state.counts[key] = value;
      ctx.emit(counterChanged, { key, value });
    }),
  ],

  view: ({ state }) => ({ counts: { ...state.counts } }),
});
