/**
 * Bonus time: banked idle time, spent as double speed. Port of the old
 * `systems/bonustime.ts`. See README.md in this folder.
 *
 * A tick in which the character does nothing (no activity, no journey, no
 * bench run, no fight, not knocked out) is banked, one tick per tick, up to
 * the offline catch-up cap. While spending is on (the player's say-so, off
 * by default, saved), each tick that ran work earns a second tick at once
 * and takes one tick from the bank (`secondTick`, kernel decision 39). The
 * double speed control in the header sends `bonus/set-spending`.
 *
 * A prestige starts the bank at 0, except the automatic prestige of the
 * stronghold, which keeps it (`prestige` sends `bonus/bank` from its
 * `newRun`). The spending choice starts off with every new run: the old
 * prestige built a new state with `bonusTime` at its initial value.
 */
import {
  defineCommand,
  defineEvent,
  defineSystem,
  handle,
  OK,
  on,
  TPS,
  type Ctx,
  type DeepReadonly,
  type SystemDef,
} from '../../kernel';
import benches from '../benches';
import combat from '../combat';
import world from '../world';
import { migrations } from './migrations';

/** The cap: the offline catch-up cap. A night away idle is worth a night of double speed, no more. */
export const BONUS_CAP_TICKS = 8 * 60 * 60 * TPS;

export interface BonusState {
  /** Ticks banked. */
  banked: number;
  /** The bank is spent as double speed. The player's choice; off on a new save. */
  spending: boolean;
}

type B = Ctx<BonusState>;
type ReadCtx = { read<T>(system: SystemDef<T, any>): DeepReadonly<T> };

/**
 * Doing nothing: no activity, no journey, no bench run, no fight, not knocked
 * out. Being knocked out is not idleness: it is the cost of the fight, and
 * banking it would pay the player for losing. The old list also named a
 * performance, which is not ported.
 */
export function isIdle(ctx: ReadCtx): boolean {
  const w = ctx.read(world);
  return !w.activity && !w.travel && !w.recovering && !ctx.read(benches).job && !ctx.read(combat).fight;
}

/**
 * Bank a stretch at once, up to the cap. The old `bankTicks`: time a held
 * world made the player wait, festival time away, the bank a stronghold
 * prestige keeps.
 */
export const bankTicks = defineEvent<{ ticks: number }>('bonus/bank');

/** Spend the bank as double speed, or stop spending it. The old `setBonusSpending`. */
export const setSpending = defineCommand<{ on: boolean }>('bonus/set-spending');

function bank(ctx: B, ticks: number): void {
  ctx.state.banked = Math.min(BONUS_CAP_TICKS, ctx.state.banked + Math.max(0, ticks));
}

/**
 * Whether the tick just taken earns a second one: spending is on, the bank
 * holds a tick, and there is work to double. An idle tick is never doubled:
 * that would spend the bank on nothing. The old `spendsBonusTick`; the tick
 * is taken from the bank here, before the second tick runs, as the old
 * `Game.tick` did.
 */
function spendsTick(ctx: B): boolean {
  const s = ctx.state;
  if (!s.spending || s.banked < 1 || isIdle(ctx)) return false;
  s.banked -= 1;
  return true;
}

export interface BonusView {
  banked: number;
  cap: number;
  spending: boolean;
}

const bonus = defineSystem<BonusState, BonusView>({
  id: 'bonus',
  version: 2,
  migrations,
  initial: () => ({ banked: 0, spending: false }),
  // Before the clock and everything that moves: idleness is judged before
  // anything moves, so the tick that starts or ends work is not banked (the
  // old `accrueBonusTime` at the top of `advance`). After `prestige`, whose
  // automatic prestige the old tick checked first.
  order: -150,

  tick: (ctx) => {
    if (ctx.state.banked < BONUS_CAP_TICKS && isIdle(ctx)) ctx.state.banked += 1;
  },

  // Double speed: a whole second tick, clock included. The world runs
  // double, not only the bars.
  secondTick: spendsTick,

  commands: [
    handle(setSpending, (ctx, { on }) => {
      ctx.state.spending = on === true;
      return OK;
    }),
  ],

  events: [on(bankTicks, (ctx, { payload }) => bank(ctx, payload.ticks))],

  view: (ctx) => ({ banked: ctx.state.banked, cap: BONUS_CAP_TICKS, spending: ctx.state.spending }),
});

export default bonus;
