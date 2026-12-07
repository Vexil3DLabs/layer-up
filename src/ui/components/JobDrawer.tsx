import { NEXT_ROOM_PREVIEW, ROOMS, WEAR } from '../../data';
import { eligiblePrinters, nextSlotCost, printerSlotsFree, type GameState } from '../../engine';
import { money } from '../../format';
import { useStore } from '../store';
import { JobChip } from './JobCard';

/** One plain-English sentence telling the player what to do next. */
export function coachHint(game: GameState, jobSelected: boolean): string {
  const ps = game.printers;
  if (jobSelected) return 'Now tap a glowing printer to print the job on it.';
  if (ps.some((p) => p.status === 'done')) return 'A print is ready — tap the glowing printer to get paid.';
  if (ps.some((p) => p.status === 'failed')) return 'A print failed! Tap the smoking printer to fix it.';
  if (ps.some((p) => p.status === 'idle' && p.wear >= WEAR.MAX && p.serviceRemaining === 0))
    return 'A printer is worn out — tap it to repair it.';
  if (game.board.some((j) => eligiblePrinters(game, j).length > 0)) return 'Tap a job below to start printing.';
  if (printerSlotsFree(game) > 0) return 'You have an empty desk — tap it to buy a printer.';
  const room = ROOMS[game.roomId];
  if (game.slots < room.slotsMax) {
    const cost = nextSlotCost(game);
    return game.cash >= cost
      ? 'You can afford a second desk — tap the faded desk!'
      : `Printing… save ${money(cost)} for a second desk.`;
  }
  return 'Printing… new jobs keep arriving.';
}

export function JobDrawer() {
  const game = useStore((s) => s.game);
  const selectedJobId = useStore((s) => s.selectedJobId);
  const collectEverything = useStore((s) => s.collectEverything);
  const doneCount = game.printers.filter((p) => p.status === 'done').length;
  const goal = NEXT_ROOM_PREVIEW.requirement;
  const goalFrac = Math.min(1, (Math.max(0, game.cash) / goal.cash + Math.min(1, game.stats.jobsDone / goal.jobsDone)) / 2);

  return (
    <section className="drawer" aria-label="Job board">
      <div className="drawer-head">
        <p className="coach" role="status">
          {coachHint(game, selectedJobId !== null)}
        </p>
        {doneCount >= 2 && (
          <button className="btn primary slim" onClick={collectEverything}>
            Collect all ({doneCount})
          </button>
        )}
      </div>
      <div className="chips" role="list">
        {game.board.map((job) => (
          <JobChip key={job.id} job={job} game={game} selected={job.id === selectedJobId} />
        ))}
        {game.board.length === 0 && <p className="muted small chips-empty">New jobs are on the way…</p>}
      </div>
      <div className="goal-strip" aria-label="Next room goal">
        <span className="small">
          Next: <strong>{NEXT_ROOM_PREVIEW.name}</strong> · {money(Math.max(0, game.cash))}/{money(goal.cash)} ·{' '}
          {Math.min(game.stats.jobsDone, goal.jobsDone)}/{goal.jobsDone} jobs
        </span>
        <span className="bar thin goal-bar" aria-hidden="true">
          <span className="fill" style={{ width: `${goalFrac * 100}%` }} />
        </span>
      </div>
    </section>
  );
}
