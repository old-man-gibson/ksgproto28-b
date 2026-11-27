# bonus

Banked idle time, spent as double speed. Port of the old
`systems/bonustime.ts` (64 lines). The bank: step 4 port C2
(docs/CONTENT.md section 5.3, decision Q4). Spending: UI step port U3
(docs/UI.md).

## What it does

- A tick in which the character does nothing is banked: one tick per tick,
  up to `BONUS_CAP_TICKS` (8 hours, the offline catch-up cap). Nothing is
  `isIdle`: no activity, no journey, no bench run, no fight, not knocked
  out. The old list also named a performance, which is not ported.
- Idleness is judged at the start of the tick, before anything moves
  (tick order -150: after `prestige` at -200, before `clock` at -100). The
  tick that starts or ends work is therefore not banked, as in the old
  `accrueBonusTime` at the top of `advance`.
- Catch-up banks the same way: the old offline run went through the same
  tick. The flag `ctx.catchingUp` is not read.
- `bonus/bank` (event, `{ ticks }`): bank a stretch at once, up to the cap.
  The old `bankTicks`. Sent by `prestige` from its `newRun` after the
  automatic prestige of the stronghold, which keeps the bank (a prestige by
  choice starts the next run at 0). Also the entry for a held world: the
  keeper's dare (`training`, step 3 gaps) banks one tick per held tick
  through its play hold (kernel decision 36) and the ticks a catch-up did
  not run through its catch-up hold; the Facet hold of play is port F. And
  festival time away: since step 4 port C4 the festival's catch-up hold
  banks the ticks a catch-up did not run (kernel decision 35).

## Spending

- `bonus/set-spending` (command, `{ on }`): spend the bank as double speed,
  or stop. The old `setBonusSpending`. Off on a new save and on every new
  run (the old prestige built a new state); saved.
- `secondTick` (kernel decision 39): asked after each tick that ran the
  systems. While spending is on, the bank holds a tick and the character is
  not idle after that tick, one tick is taken from the bank and the kernel
  runs a second whole tick at once, clock included. The old `Game.tick`:
  `spendsBonusTick` after `advance`, then `banked -= 1` and a second
  `advance`. An idle tick is never doubled. A held tick (the dare, an
  evolution) runs no system and is not asked. Catch-up asks the same: in the
  old build `catchUpTicks` called the same `Game.tick`.
- The second tick asks no play hold (the old second `advance` came after the
  hold check). It does run `prestige`'s tick at -200: the old second
  `advance` did not check the automatic prestige, so a stronghold wave held
  in the first of two ticks ends the run one tick sooner here.
- A hand step (the pause's +1, +1s and Next, `kernel.step`, kernel decision
  40) is the old `step`, which called `advance` and not `Game.tick`: no
  second tick, so it spends nothing, and an idle step banks one tick. While
  paused, no tick runs, so nothing is banked.

Slice version 2: `{ banked, spending }`. Version 1 had `banked` only; the
step adds `spending: false`. Fixtures `tests/fixtures/bonus/v1.json` and
`v2.json`. No modifier source, no content.

## Shown

The header's double speed control (`src/ui/BonusControl.svelte`): one row,
the bank as time, "2×" while spending, a click toggles; the mark beside it
opens the rule on a click, and the pause rules and keys after it. The pause
and step buttons stand under it (UI port U4b). The offline summary (`src/ui/offline.ts`) reads the bank
before and after the festival's catch-up hold. `view`: `banked`, `cap`,
`spending`.

## Skip reasons

None: `bonus/set-spending` always runs.
