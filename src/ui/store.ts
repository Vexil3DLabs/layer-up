import { create } from 'zustand';
import { TIME, type AdPlacementId } from '../data';
import {
  assignBlockReason,
  assignJob,
  catchUp,
  collectAll,
  collectJob,
  createInitialState,
  eligiblePrinters,
  freeRetryBlockReason,
  freeRetryJob,
  grantOfflineBonus,
  jobBlockReason,
  tick,
  type ActionResult,
  type AwaySummary,
  type GameState,
} from '../engine';
import type { SceneEffect } from '../render/effects';
import { clearSave, loadGame, saveGame, type StorageLike } from '../save';
import { services } from '../services';
import { money } from '../format';
import { localDay } from './day';

export type Tab = 'floor' | 'jobs' | 'shop';
/** How the room is drawn. 3D is a trial; the choice is remembered on this device. */
export type RoomViewMode = '2d' | '3d';
const VIEW_KEY = 'layerup.view';
export interface Toast {
  id: number;
  text: string;
  kind: 'ok' | 'bad';
}

/** localStorage, with an in-memory fallback if the browser blocks it (private mode etc.). */
function getStorage(): StorageLike {
  try {
    const s = window.localStorage;
    s.getItem('layerup.probe');
    return s;
  } catch {
    const mem = new Map<string, string>();
    return {
      getItem: (k) => mem.get(k) ?? null,
      setItem: (k, v) => void mem.set(k, v),
      removeItem: (k) => void mem.delete(k),
    };
  }
}
const storage = getStorage();

function initialView(): RoomViewMode {
  const fromUrl = new URLSearchParams(window.location.search).get('view');
  if (fromUrl === '2d' || fromUrl === '3d') return fromUrl;
  const saved = storage.getItem(VIEW_KEY);
  return saved === '2d' ? '2d' : '3d';
}

interface UiState {
  game: GameState;
  tab: Tab;
  away: AwaySummary | null;
  toast: Toast | null;
  lastMs: number;
  /** Job the player tapped; eligible printers glow until one is tapped. */
  selectedJobId: number | null;
  /** Printer whose bottom sheet is open. */
  selectedPrinterId: number | null;
  /** Queue of visual effects for the room scene (coins etc.). Not game state. */
  effects: SceneEffect[];
  adBusy: boolean;
  view: RoomViewMode;

  setView: (view: RoomViewMode) => void;
  setTab: (tab: Tab) => void;
  dismissAway: () => void;
  advance: (nowMs: number) => void;
  /** Run an engine action on a copy of the state; commits and saves if it succeeds. */
  act: (fn: (g: GameState) => ActionResult, okText?: (r: ActionResult) => string | null) => ActionResult;
  save: () => void;
  resetGame: () => void;
  showToast: (text: string, kind: Toast['kind']) => void;

  tapJob: (jobId: number) => void;
  tapPrinter: (printerId: number) => void;
  selectPrinter: (printerId: number | null) => void;
  start: (jobId: number, printerId: number) => ActionResult;
  collect: (printerId: number) => void;
  collectEverything: () => void;
  watchAdForRetry: (printerId: number) => Promise<void>;
  collectAway: (double: boolean) => Promise<void>;
}

const awayWorthShowing = (a: AwaySummary | null): AwaySummary | null =>
  a && a.seconds >= TIME.AWAY_SUMMARY_MIN_SECONDS && (a.finished > 0 || a.failed > 0) ? a : null;

const initial = loadGame(storage, Date.now());
let toastId = 0;
let effectId = 0;
let toastTimer: ReturnType<typeof setTimeout> | undefined;

export const useStore = create<UiState>()((set, get) => ({
  game: initial.game,
  tab: 'floor',
  away: awayWorthShowing(initial.away),
  toast: null,
  lastMs: Date.now(),
  selectedJobId: null,
  selectedPrinterId: null,
  effects: [],
  adBusy: false,
  view: initialView(),

  setView: (view) => {
    storage.setItem(VIEW_KEY, view);
    set({ view });
  },
  setTab: (tab) => set({ tab, selectedJobId: null, selectedPrinterId: null }),
  dismissAway: () => set({ away: null }),

  advance: (nowMs) => {
    const { lastMs, game, selectedJobId } = get();
    const dt = (nowMs - lastMs) / 1000;
    if (dt <= 0) {
      set({ lastMs: nowMs });
      return;
    }
    const next = structuredClone(game);
    let away: AwaySummary | null = null;
    if (dt >= TIME.AWAY_SUMMARY_MIN_SECONDS) {
      // The tab was asleep: same offline logic as closing and reopening the app.
      away = awayWorthShowing(catchUp(next, dt));
    } else {
      tick(next, dt);
    }
    const jobGone = selectedJobId !== null && !next.board.some((j) => j.id === selectedJobId);
    set({
      game: next,
      lastMs: nowMs,
      ...(away && !get().away ? { away } : {}),
      ...(jobGone ? { selectedJobId: null } : {}),
    });
  },

  act: (fn, okText) => {
    const next = structuredClone(get().game);
    const res = fn(next);
    if (res.ok) {
      set({ game: next });
      saveGame(storage, next, Date.now());
      const text = okText?.(res);
      if (text) get().showToast(text, 'ok');
    } else {
      get().showToast(res.reason, 'bad');
    }
    return res;
  },

  save: () => saveGame(storage, get().game, Date.now()),

  resetGame: () => {
    clearSave(storage);
    set({
      game: createInitialState(Date.now()),
      away: null,
      tab: 'floor',
      lastMs: Date.now(),
      selectedJobId: null,
      selectedPrinterId: null,
      effects: [],
    });
    get().save();
  },

  showToast: (text, kind) => {
    toastId += 1;
    set({ toast: { id: toastId, text, kind } });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => set({ toast: null }), 2600);
  },

  // ----- tapping jobs and printers -----

  tapJob: (jobId) => {
    const { game, selectedJobId } = get();
    const job = game.board.find((j) => j.id === jobId);
    if (!job) return;
    const eligible = eligiblePrinters(game, job);
    if (eligible.length === 0) {
      get().showToast(jobBlockReason(game, job) ?? 'Cannot start this job', 'bad');
      return;
    }
    if (eligible.length === 1) {
      get().start(jobId, eligible[0]!.id);
      return;
    }
    if (selectedJobId === jobId) {
      set({ selectedJobId: null });
    } else {
      set({ selectedJobId: jobId });
      get().showToast('Tap a printer to print on', 'ok');
    }
  },

  tapPrinter: (printerId) => {
    const { game, selectedJobId } = get();
    const printer = game.printers.find((p) => p.id === printerId);
    if (!printer) return;
    if (selectedJobId !== null) {
      const job = game.board.find((j) => j.id === selectedJobId);
      if (job) {
        const reason = assignBlockReason(game, job, printer);
        if (reason) get().showToast(reason, 'bad');
        else get().start(selectedJobId, printerId);
        return;
      }
    }
    if (printer.status === 'done') {
      get().collect(printerId);
      return;
    }
    set({ selectedPrinterId: printerId });
  },

  selectPrinter: (printerId) => set({ selectedPrinterId: printerId }),

  start: (jobId, printerId) => {
    const res = get().act((g) => assignJob(g, jobId, printerId), () => 'Printing started');
    if (res.ok) set({ selectedJobId: null, selectedPrinterId: null });
    return res;
  },

  collect: (printerId) => {
    const res = get().act((g) => collectJob(g, printerId));
    if (res.ok) {
      effectId += 1;
      set((s) => ({
        effects: [...s.effects, { id: effectId, kind: 'collect', printerId, amount: res.amount ?? 0 }],
        selectedPrinterId: null,
      }));
    }
  },

  collectEverything: () => {
    const before = get().game.printers.filter((p) => p.status === 'done' && p.print);
    const amounts = before.map((p) => ({ id: p.id, amount: p.print!.job.payout }));
    const res = get().act((g) => collectAll(g), (r) => `+${money(r.ok ? (r.amount ?? 0) : 0)}`);
    if (res.ok) {
      set((s) => ({
        effects: [
          ...s.effects,
          ...amounts.map((a) => ({ id: ++effectId, kind: 'collect' as const, printerId: a.id, amount: a.amount })),
        ],
      }));
    }
  },

  // ----- rewarded ads -----

  watchAdForRetry: async (printerId) => {
    if (get().adBusy) return;
    const day = localDay(Date.now());
    const reason = freeRetryBlockReason(get().game, printerId, day);
    if (reason) {
      get().showToast(reason, 'bad');
      return;
    }
    set({ adBusy: true });
    try {
      const placement: AdPlacementId = 'failedRetry';
      const result = await services.ads.showRewarded(placement);
      if (!result.rewarded) {
        get().showToast('Ad was not finished — no reward', 'bad');
        return;
      }
      const res = get().act((g) => freeRetryJob(g, printerId, localDay(Date.now())), () => 'Free retry started!');
      if (res.ok) set({ selectedPrinterId: null });
    } finally {
      set({ adBusy: false });
    }
  },

  collectAway: async (double) => {
    const { away, adBusy } = get();
    if (!away || adBusy) return;
    let bonus = 0;
    if (double) {
      set({ adBusy: true });
      try {
        const result = await services.ads.showRewarded('offlineDouble');
        if (!result.rewarded) {
          get().showToast('Ad was not finished — no bonus', 'bad');
          return;
        }
        bonus = away.payout;
      } finally {
        set({ adBusy: false });
      }
    }
    const done = get().game.printers.filter((p) => p.status === 'done' && p.print);
    const amounts = done.map((p) => ({ id: p.id, amount: p.print!.job.payout }));
    if (amounts.length === 0 && bonus === 0) {
      set({ away: null }); // only failures happened: nothing to pay out
      return;
    }
    get().act(
      (g) => {
        const collected = collectAll(g);
        if (bonus > 0) grantOfflineBonus(g, bonus);
        return collected.ok || bonus > 0 ? { ok: true as const } : collected;
      },
      () => (bonus > 0 ? `Doubled! +${money(bonus)} bonus` : null),
    );
    set((s) => ({
      away: null,
      effects: [
        ...s.effects,
        ...amounts.map((a) => ({ id: ++effectId, kind: 'collect' as const, printerId: a.id, amount: a.amount })),
      ],
    }));
  },
}));

/** What the PixiJS scene reads each frame. Reads store state; never writes game state. */
export const sceneSource = {
  game: () => useStore.getState().game,
  extraSeconds: () => Math.min(0.6, Math.max(0, (Date.now() - useStore.getState().lastMs) / 1000)),
  highlighted: (): ReadonlySet<number> => {
    const { game, selectedJobId } = useStore.getState();
    if (selectedJobId === null) return EMPTY;
    const job = game.board.find((j) => j.id === selectedJobId);
    return job ? new Set(eligiblePrinters(game, job).map((p) => p.id)) : EMPTY;
  },
  drainEffects: (): SceneEffect[] => {
    const queued = useStore.getState().effects;
    if (queued.length === 0) return queued;
    useStore.setState({ effects: [] });
    return queued;
  },
};
const EMPTY: ReadonlySet<number> = new Set();
