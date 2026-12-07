import { JOB_TYPES, PRINTERS, colourOf } from '../../data';
import { eligiblePrinters, printSeconds, type BoardJob, type GameState } from '../../engine';
import { duration, money } from '../../format';
import { useStore } from '../store';

export const cssHex = (hex: number): string => `#${hex.toString(16).padStart(6, '0')}`;

/** Small job card for the Floor drawer. Tap to start it (or to pick a printer if several are free). */
export function JobChip({ job, game, selected }: { job: BoardJob; game: GameState; selected: boolean }) {
  const tapJob = useStore((s) => s.tapJob);
  const type = JOB_TYPES[job.typeId];
  const colour = colourOf(type.material, job.colourId);
  const eligible = eligiblePrinters(game, job);
  const model = eligible[0] ? PRINTERS[eligible[0].modelId] : PRINTERS[game.printers[0]?.modelId ?? 'nib'];
  const timeLeft = Math.max(0, job.expiresAt - game.clock);
  const urgent = timeLeft < 20;

  return (
    <button
      className={`chip${selected ? ' selected' : ''}`}
      aria-disabled={eligible.length === 0}
      aria-pressed={selected}
      onClick={() => tapJob(job.id)}
    >
      <span className="chip-top">
        <span className="swatch" style={{ background: cssHex(colour.hex) }} aria-hidden="true" />
        <span className="chip-name">{type.name}</span>
      </span>
      <span className="chip-pay">{money(job.payout)}</span>
      <span className="chip-meta">
        {colour.name} · {duration(printSeconds(type, model))}
      </span>
      <span className={`chip-expiry${urgent ? ' urgent' : ''}`}>
        {urgent ? '⏳ ' : ''}leaves in {duration(timeLeft)}
      </span>
    </button>
  );
}
