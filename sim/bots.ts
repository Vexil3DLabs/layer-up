import { JOB_TYPES, MATERIALS, PRINTERS, PRINTER_MODEL_IDS, type PrinterModelId } from '../src/data';
import {
  assignBlockReason,
  assignJob,
  buyFilament,
  buyPrinter,
  buyPrinterBlockReason,
  buySlot,
  buySlotBlockReason,
  collectAll,
  freeRetryJob,
  nextSlotCost,
  printSeconds,
  printerSlotsFree,
  refundJob,
  retryJob,
  servicePrinter,
  type GameState,
} from '../src/engine';

/** A bot is a play style. It "checks in" every `checkInSeconds` of simulated time. */
export interface Bot {
  name: string;
  /** How often the simulated player taps the screen during active play. */
  checkInSeconds: number;
  /** Cash the bot keeps in hand when buying desks and printers. */
  reserveCash: number;
  /** Service a printer when its wear reaches this (100 = only repair after a breakdown). */
  serviceAtWear: number;
  /** Takes every rewarded ad offered (free retry, double offline earnings). */
  watchesAds: boolean;
  /** Which printer to buy for an empty desk. */
  pickPrinter(state: GameState): PrinterModelId | null;
}

const affordable = (state: GameState): PrinterModelId[] =>
  PRINTER_MODEL_IDS.filter((id) => buyPrinterBlockReason(state, id) === null);

/** Buys the most expensive printer it can, the moment it can; ignores maintenance until things break. */
export const greedyUpgrader: Bot = {
  name: 'greedy upgrader',
  checkInSeconds: 4,
  reserveCash: 0,
  serviceAtWear: 100,
  watchesAds: false,
  pickPrinter: (s) => affordable(s).sort((a, b) => PRINTERS[b].price - PRINTERS[a].price)[0] ?? null,
};

/** Keeps a cash buffer, services printers early and buys the cheap, safe printer. */
export const cautiousSaver: Bot = {
  name: 'cautious saver',
  checkInSeconds: 6,
  reserveCash: 60,
  serviceAtWear: 40,
  watchesAds: false,
  pickPrinter: (s) => (affordable(s).includes('nib') ? 'nib' : null),
};

/** A sensible player who takes every rewarded ad. */
export const adWatcher: Bot = {
  name: 'ad watcher',
  checkInSeconds: 5,
  reserveCash: 20,
  serviceAtWear: 60,
  watchesAds: true,
  pickPrinter: (s) => (affordable(s).includes('nib') ? 'nib' : null),
};

/** The same sensible player who never watches an ad and never pays. The baseline. */
export const noAdsNoIap: Bot = { ...adWatcher, name: 'no ads, no IAP', watchesAds: false };

export const BOTS: Bot[] = [greedyUpgrader, cautiousSaver, adWatcher, noAdsNoIap];

/** In-game day index used for daily ad caps. */
export const simDay = (state: GameState): number => Math.floor(state.clock / 86400);

/** One "check-in": everything a player would do on the Floor, Jobs and Shop screens. */
export function playCheckIn(state: GameState, bot: Bot): void {
  collectAll(state);

  for (const p of state.printers) {
    if (p.status !== 'failed') continue;
    if (bot.watchesAds && freeRetryJob(state, p.id, simDay(state)).ok) continue;
    if (retryJob(state, p.id).ok) continue;
    if (p.wear >= 100 && servicePrinter(state, p.id).ok) continue;
    topUpFilament(state, bot);
    if (!retryJob(state, p.id).ok && p.serviceRemaining === 0) refundJob(state, p.id);
  }

  for (const p of state.printers) {
    if (p.status === 'idle' && p.serviceRemaining === 0 && p.wear >= bot.serviceAtWear) servicePrinter(state, p.id);
  }

  // Grow: an empty desk gets a printer; with no empty desk, buy the next desk (if a printer would follow soon).
  if (printerSlotsFree(state) > 0) {
    const pick = bot.pickPrinter(state);
    if (pick && state.cash - PRINTERS[pick].price >= bot.reserveCash) buyPrinter(state, pick);
  } else if (
    buySlotBlockReason(state) === null &&
    state.cash - nextSlotCost(state) >= bot.reserveCash
  ) {
    buySlot(state);
  }

  topUpFilament(state, bot);

  // Give each free printer the job with the best profit per second.
  for (const p of state.printers) {
    if (p.status !== 'idle') continue;
    let best: { id: number; score: number } | null = null;
    for (const job of state.board) {
      if (assignBlockReason(state, job, p) !== null) continue;
      const type = JOB_TYPES[job.typeId];
      const profit = job.payout - type.kg * MATERIALS[type.material].costPerKg;
      const score = profit / printSeconds(type, PRINTERS[p.modelId]);
      if (!best || score > best.score) best = { id: job.id, score };
    }
    if (best) assignJob(state, best.id, p.id);
  }
}

function topUpFilament(state: GameState, bot: Bot): void {
  const want = 0.4 * state.printers.length + 0.1;
  if (state.filamentKg.pla >= want) return;
  const price = MATERIALS.pla.costPerKg;
  if (state.cash >= price * 5 + bot.reserveCash + 150) buyFilament(state, 'pla', 5);
  else if (state.cash >= price) buyFilament(state, 'pla', 1);
}
