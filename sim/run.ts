/**
 * Balance simulator: `npm run sim`
 * Runs the real engine headless with four bot play styles and compares pacing with GAME_DESIGN §5.
 * Exits with an error if a pacing target is missed by more than 50% either way.
 */
import {
  JOB_TYPES,
  JOB_TYPE_IDS,
  NEXT_ROOM_PREVIEW,
  SECOND_PRINTER_TARGET_MINUTES,
  START,
  TIME,
} from '../src/data';
import { catchUp, createInitialState, grantOfflineBonus, tick, type GameState } from '../src/engine';
import { BOTS, adWatcher, noAdsNoIap, playCheckIn, type Bot } from './bots';

const SEEDS = 20;
const MAX_ACTIVE_MINUTES = 90;
const TOLERANCE = 0.5;
const STALL_LIMIT_SECONDS = 10 * 60;
/** Session pattern for the ad comparison: play a few minutes, put the phone down, come back. */
const SESSION_ACTIVE_SECONDS = 5 * 60;
const SESSION_AWAY_SECONDS = 40 * 60;
const AD_TARGET = { min: 1.5, max: 2.5 };

const goalMet = (s: GameState): boolean =>
  s.cash >= NEXT_ROOM_PREVIEW.requirement.cash && s.stats.jobsDone >= NEXT_ROOM_PREVIEW.requirement.jobsDone;

interface RunResult {
  secondPrinterAt: number | null;
  goalAt: number | null;
  minuteCash: number[];
  longestStall: number;
  printerSeconds: { printing: number; service: number; waiting: number; idle: number };
  state: GameState;
}

/** Continuous active play: the bot checks in every few seconds until the Garage goal is met. */
function runActive(bot: Bot, seed: number): RunResult {
  const state = createInitialState(seed);
  const res: RunResult = {
    secondPrinterAt: null,
    goalAt: null,
    minuteCash: [],
    longestStall: 0,
    printerSeconds: { printing: 0, service: 0, waiting: 0, idle: 0 },
    state,
  };
  let sinceCheckIn = bot.checkInSeconds;
  let peakCash = state.cash;
  let peakAt = 0;
  for (let t = 0; t < MAX_ACTIVE_MINUTES * 60; t++) {
    if (sinceCheckIn >= bot.checkInSeconds) {
      playCheckIn(state, bot);
      sinceCheckIn = 0;
    }
    tick(state, 1);
    sinceCheckIn += 1;

    for (const p of state.printers) {
      if (p.status === 'printing') res.printerSeconds.printing++;
      else if (p.serviceRemaining > 0) res.printerSeconds.service++;
      else if (p.status === 'done' || p.status === 'failed') res.printerSeconds.waiting++;
      else res.printerSeconds.idle++;
    }
    // A stall = time without the player's total wealth (cash + money spent on growth) going up.
    const wealth = state.cash + state.stats.spentPrinters + state.stats.spentSlots;
    if (wealth > peakCash) {
      peakCash = wealth;
      peakAt = t;
    }
    res.longestStall = Math.max(res.longestStall, t - peakAt);
    if (res.secondPrinterAt === null && state.printers.length >= 2) res.secondPrinterAt = t + 1;
    if ((t + 1) % 60 === 0) res.minuteCash.push(state.cash);
    if (goalMet(state)) {
      res.goalAt = t + 1;
      break;
    }
  }
  return res;
}

/** Real-life sessions: 5 min of play, 40 min away (offline catch-up), repeat. Returns active seconds to goal. */
function runSessions(bot: Bot, seed: number): number | null {
  const state = createInitialState(seed);
  let active = 0;
  for (let session = 0; session < 60; session++) {
    let sinceCheckIn = bot.checkInSeconds;
    for (let t = 0; t < SESSION_ACTIVE_SECONDS; t++) {
      if (sinceCheckIn >= bot.checkInSeconds) {
        playCheckIn(state, bot);
        sinceCheckIn = 0;
      }
      tick(state, 1);
      sinceCheckIn += 1;
      active += 1;
      if (goalMet(state)) return active;
    }
    const away = catchUp(state, SESSION_AWAY_SECONDS);
    if (bot.watchesAds && away.payout > 0) grantOfflineBonus(state, away.payout);
  }
  return null;
}

const median = (xs: number[]): number => {
  const s = xs.filter((x) => !Number.isNaN(x)).sort((a, b) => a - b);
  const n = s.length;
  if (n === 0) return NaN;
  return n % 2 ? s[(n - 1) / 2]! : (s[n / 2 - 1]! + s[n / 2]!) / 2;
};
const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / (xs.length || 1);
const fmtMin = (sec: number | null): string =>
  sec === null || Number.isNaN(sec) ? 'not reached' : `${(sec / 60).toFixed(1)} min`;
const pct = (x: number): string => `${(x * 100).toFixed(1)}%`;
const money = (x: number): string => `$${x.toFixed(2)}`;

let failed = false;
function check(label: string, medianSec: number, targetMin: number): void {
  const lo = targetMin * 60 * (1 - TOLERANCE);
  const hi = targetMin * 60 * (1 + TOLERANCE);
  const ok = !Number.isNaN(medianSec) && medianSec >= lo && medianSec <= hi;
  if (!ok) failed = true;
  console.log(
    `${label}: median ${fmtMin(medianSec)} vs target ~${targetMin} min ` +
      `(${(lo / 60).toFixed(1)}–${(hi / 60).toFixed(1)} allowed) -> ${ok ? 'PASS' : 'FAIL'}`,
  );
}

console.log('Layer Up balance sim');
console.log(`${SEEDS} seeds per bot, up to ${MAX_ACTIVE_MINUTES} minutes of active play each.\n`);

for (const bot of BOTS) {
  const runs: RunResult[] = [];
  for (let i = 0; i < SEEDS; i++) runs.push(runActive(bot, 1000 + i));
  console.log(`=== ${bot.name} (checks in every ${bot.checkInSeconds}s${bot.watchesAds ? ', watches every ad' : ''}) ===`);

  check('2nd printer', median(runs.map((r) => r.secondPrinterAt ?? NaN)), SECOND_PRINTER_TARGET_MINUTES);
  const goal = NEXT_ROOM_PREVIEW.requirement;
  const reached = runs.filter((r) => r.goalAt !== null).length;
  check(
    `${NEXT_ROOM_PREVIEW.name} goal ($${goal.cash} + ${goal.jobsDone} jobs, ${reached}/${runs.length} reached)`,
    reached === runs.length ? median(runs.map((r) => r.goalAt!)) : NaN,
    NEXT_ROOM_PREVIEW.targetMinutes,
  );
  console.log('Rooms 3+ and first prestige: not built yet (Milestones 2–3).');

  const curve = [3, 6, 10, 15, 20].map((m) => {
    const vals = runs.map((r) => r.minuteCash[m - 1]).filter((v): v is number => v !== undefined);
    return `${m}min ${vals.length ? money(median(vals)) : 'done'}`;
  });
  console.log(`Median cash: start ${money(START.cash)} | ${curve.join(' | ')}`);

  const worstStall = Math.max(...runs.map((r) => r.longestStall));
  if (worstStall > STALL_LIMIT_SECONDS) failed = true;
  let explosions = 0;
  let windows = 0;
  for (const r of runs) {
    const deltas = r.minuteCash.map((c, i) => c - (i === 0 ? START.cash : r.minuteCash[i - 1]!));
    const med = median(deltas);
    for (const d of deltas) {
      windows++;
      if (med > 0 && d > 4 * med) explosions++;
    }
  }
  console.log(
    `Longest stall (no growth): ${fmtMin(worstStall)} (limit 10 min) -> ${worstStall > STALL_LIMIT_SECONDS ? 'FAIL' : 'PASS'}; ` +
      `runaway minutes (>4× typical): ${explosions}/${windows}`,
  );

  const sum = { printing: 0, service: 0, waiting: 0, idle: 0 };
  for (const r of runs) for (const k of Object.keys(sum) as Array<keyof typeof sum>) sum[k] += r.printerSeconds[k];
  const total = sum.printing + sum.service + sum.waiting + sum.idle;
  console.log(
    `Printer time: printing ${pct(sum.printing / total)}, idle ${pct(sum.idle / total)}, ` +
      `waiting to collect/retry ${pct(sum.waiting / total)}, in maintenance ${pct(sum.service / total)}`,
  );

  const fails = runs.reduce((a, r) => a + r.state.stats.printFailures, 0);
  const finishes = runs.reduce((a, r) => a + r.state.stats.printsFinished, 0);
  const refunds = runs.reduce((a, r) => a + r.state.stats.refunds, 0);
  const adRetries = runs.reduce((a, r) => a + r.state.stats.adRetries, 0);
  console.log(
    `Failure rate: ${pct(fails / Math.max(1, fails + finishes))} of attempts; ${refunds} refunds, ${adRetries} free ad retries`,
  );

  console.log('Profit per job (revenue − filament − power):');
  for (const id of JOB_TYPE_IDS) {
    let completed = 0;
    let revenue = 0;
    let cost = 0;
    for (const r of runs) {
      const js = r.state.stats.byJob[id];
      if (!js) continue;
      completed += js.completed;
      revenue += js.revenue;
      cost += js.filamentCost + js.electricity;
    }
    if (completed === 0) {
      console.log(`  ${JOB_TYPES[id].name.padEnd(16)} never completed`);
      continue;
    }
    const profit = (revenue - cost) / completed;
    const printMin = (JOB_TYPES[id].baseHours * TIME.SECONDS_PER_PRINT_HOUR) / 60;
    console.log(
      `  ${JOB_TYPES[id].name.padEnd(16)} ${completed} done, ${money(profit)} each, ${money(profit / printMin)} per print-minute`,
    );
  }
  console.log('Resale vs new printer value: resale not built yet (Milestone 2).');
  console.log(`Avg jobs per run: ${mean(runs.map((r) => r.state.stats.jobsDone)).toFixed(0)}\n`);
}

// Ad watcher vs no-ads player, in real-life sessions (offline doubling only matters across breaks).
const adTimes: number[] = [];
const noAdTimes: number[] = [];
for (let i = 0; i < SEEDS; i++) {
  adTimes.push(runSessions(adWatcher, 2000 + i) ?? NaN);
  noAdTimes.push(runSessions(noAdsNoIap, 2000 + i) ?? NaN);
}
const speedUp = median(noAdTimes) / median(adTimes);
const inBand = speedUp >= AD_TARGET.min && speedUp <= AD_TARGET.max;
console.log(
  `=== Ads (sessions: ${SESSION_ACTIVE_SECONDS / 60} min play, ${SESSION_AWAY_SECONDS / 60} min away) ===\n` +
    `Active play to ${NEXT_ROOM_PREVIEW.name} goal: ad watcher ${fmtMin(median(adTimes))}, no ads ${fmtMin(median(noAdTimes))} ` +
    `-> ad watcher is ${speedUp.toFixed(2)}× faster (target ${AD_TARGET.min}–${AD_TARGET.max}×). ` +
    (inBand
      ? 'IN BAND'
      : 'INFO ONLY: Milestone 1 has just two ad placements; the band is enforced once boosts arrive (Milestone 4).'),
);

if (failed) {
  console.error('\nSIM FAILED: a pacing target was missed by more than 50%. Rebalance /src/data.');
  process.exit(1);
}
console.log('\nSIM PASSED: all pacing targets within tolerance.');
