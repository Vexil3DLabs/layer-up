import { JOB_BOARD, JOB_TYPES, MATERIALS, TIME, WEAR, type JobTypeId } from '../data';
import { jobStats, spawnJob } from './state';
import { modelOf, round2, wearPerSecond } from './formulas';
import type { GameState, PrinterState } from './types';

/**
 * Advance the game by `dtSeconds`. This is the ONLY place time passes.
 * Offline catch-up calls this same function with the elapsed time.
 * Mutates `state` in place (the UI store clones before calling).
 */
export function tick(state: GameState, dtSeconds: number): void {
  let remaining = Math.max(0, dtSeconds);
  while (remaining > 1e-9) {
    const dt = Math.min(remaining, TIME.TICK_STEP_MAX);
    step(state, dt);
    remaining -= dt;
  }
}

function step(state: GameState, dt: number): void {
  state.clock += dt;
  for (const printer of state.printers) {
    if (printer.serviceRemaining > 0) stepService(printer, dt);
    if (printer.status === 'printing') stepPrint(state, printer, dt);
  }
  stepBoard(state, dt);
}

function stepService(printer: PrinterState, dt: number): void {
  printer.serviceRemaining = Math.max(0, printer.serviceRemaining - dt);
  if (printer.serviceRemaining === 0) printer.serviceKind = null;
}

function stepPrint(state: GameState, printer: PrinterState, dt: number): void {
  const print = printer.print;
  if (!print) {
    printer.status = 'idle';
    return;
  }
  const wearRate = wearPerSecond();
  const tDone = print.duration - print.elapsed;
  const tFail = print.failAt === null ? Infinity : print.failAt - print.elapsed;
  const tBreak = (WEAR.MAX - printer.wear) / wearRate;
  const tEnd = Math.min(tDone, tFail, tBreak);

  const adv = Math.max(0, Math.min(dt, tEnd));
  print.elapsed += adv;
  printer.wear = Math.min(WEAR.MAX, printer.wear + adv * wearRate);

  const typeId = print.job.typeId;
  const electricity = (modelOf(printer).powerPerHour * adv) / TIME.SECONDS_PER_PRINT_HOUR;
  state.cash -= electricity;
  state.stats.spentElectricity += electricity;
  jobStats(state, typeId).electricity += electricity;

  if (tEnd > dt) return; // still printing

  const type = JOB_TYPES[typeId];
  const material = MATERIALS[type.material];

  if (tEnd === tFail || tEnd === tBreak) {
    // Failure: filament used up to this point is lost, the rest goes back to stock.
    print.failReason = tEnd === tFail ? 'random' : 'breakdown';
    if (print.failReason === 'breakdown') printer.wear = WEAR.MAX;
    const usedFraction = Math.min(1, print.elapsed / print.duration);
    const lostKg = print.filamentUsed * usedFraction;
    state.filamentKg[type.material] += print.filamentUsed - lostKg;
    const lostCost = lostKg * material.costPerKg;
    state.stats.printFailures += 1;
    jobStats(state, typeId).failures += 1;
    jobStats(state, typeId).filamentCost += lostCost;
    printer.status = 'failed';
    return;
  }

  // Success.
  print.elapsed = print.duration;
  printer.status = 'done';
  state.stats.printsFinished += 1;
  jobStats(state, typeId).filamentCost += print.filamentUsed * material.costPerKg;
}

function stepBoard(state: GameState, dt: number): void {
  state.board = state.board.filter((j) => j.expiresAt > state.clock);
  while (state.board.length < JOB_BOARD.MIN_JOBS) spawnJob(state);

  state.spawnTimer -= dt;
  if (state.spawnTimer <= 0) {
    if (state.board.length < JOB_BOARD.MAX_JOBS) spawnJob(state);
    state.spawnTimer = JOB_BOARD.SPAWN_INTERVAL;
  }
}

export interface AwaySummary {
  /** Game seconds simulated (after the offline cap). */
  seconds: number;
  /** Real seconds the player was away, before the cap. */
  realSeconds: number;
  /** True if the away time was longer than the offline cap and got cut. */
  capped: boolean;
  /** Prints that finished while away. */
  finished: number;
  /** Prints that failed while away. */
  failed: number;
  /** Total payout waiting to be collected from the prints that finished while away. */
  payout: number;
  /** One entry per finished print, for the summary list. */
  jobs: Array<{ typeId: JobTypeId; payout: number }>;
}

/**
 * Offline catch-up: simulate `elapsedSeconds` using the normal tick, capped at `capSeconds`
 * (2 hours to start). Printers finish their current job but never start a new one
 * (no queue/automation yet), so finished prints are waiting to be collected.
 */
export function catchUp(
  state: GameState,
  elapsedSeconds: number,
  capSeconds: number = TIME.OFFLINE_CAP_SECONDS,
): AwaySummary {
  const realSeconds = Math.max(0, elapsedSeconds);
  const seconds = Math.min(realSeconds, capSeconds);
  const finished0 = state.stats.printsFinished;
  const failed0 = state.stats.printFailures;
  const doneBefore = new Set(state.printers.filter((p) => p.status === 'done').map((p) => p.id));
  tick(state, seconds);

  const jobs: AwaySummary['jobs'] = [];
  for (const p of state.printers) {
    if (p.status === 'done' && p.print && !doneBefore.has(p.id)) {
      jobs.push({ typeId: p.print.job.typeId, payout: p.print.job.payout });
    }
  }
  return {
    seconds,
    realSeconds,
    capped: realSeconds > capSeconds,
    finished: state.stats.printsFinished - finished0,
    failed: state.stats.printFailures - failed0,
    payout: round2(jobs.reduce((sum, j) => sum + j.payout, 0)),
    jobs,
  };
}
