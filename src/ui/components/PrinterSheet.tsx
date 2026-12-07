import { JOB_TYPES, MATERIALS, PRINTER_BRANDS, REPUTATION, WEAR, colourOf } from '../../data';
import {
  adUsesLeft,
  assignBlockReason,
  failChance,
  modelOf,
  printSeconds,
  refundJob,
  retryJob,
  serviceCost,
  servicePrinter,
  type GameState,
  type PrinterState,
} from '../../engine';
import { duration, kg, money, percent } from '../../format';
import { localDay } from '../day';
import { useStore } from '../store';
import { cssHex } from './JobCard';

function statusText(p: PrinterState): string {
  if (p.serviceRemaining > 0) return p.serviceKind === 'repair' ? 'Repairing' : 'Maintenance';
  if (p.status === 'idle' && p.wear >= WEAR.MAX) return 'Broken';
  return { idle: 'Idle', printing: 'Printing', done: 'Done', failed: 'Failed' }[p.status];
}

/** Jobs from the board this idle printer can start, with a Print button each. */
function JobPicker({ game, printer }: { game: GameState; printer: PrinterState }) {
  const start = useStore((s) => s.start);
  const setTab = useStore((s) => s.setTab);
  const model = modelOf(printer);
  const options = game.board.map((job) => ({ job, reason: assignBlockReason(game, job, printer) }));
  const ok = options.filter((o) => o.reason === null);
  if (ok.length === 0) {
    const reason = options.find((o) => o.reason)?.reason ?? 'No jobs on the board right now.';
    return (
      <div className="row">
        <span className="grow small blocked">{reason}</span>
        {reason.startsWith('Need') && (
          <button className="btn ghost" onClick={() => setTab('shop')}>
            Shop
          </button>
        )}
      </div>
    );
  }
  return (
    <div className="stack">
      <div className="small muted">Pick a job to print:</div>
      {ok.map(({ job }) => {
        const type = JOB_TYPES[job.typeId];
        const colour = colourOf(type.material, job.colourId);
        return (
          <button key={job.id} className="btn primary job-pick" onClick={() => start(job.id, printer.id)}>
            <span className="swatch" style={{ background: cssHex(colour.hex) }} aria-hidden="true" />
            <span className="grow left">
              {type.name} <span className="ink-muted">· {duration(printSeconds(type, model))}</span>
            </span>
            <span>{money(job.payout)}</span>
          </button>
        );
      })}
    </div>
  );
}

export function PrinterSheet() {
  const game = useStore((s) => s.game);
  const id = useStore((s) => s.selectedPrinterId);
  const close = () => useStore.getState().selectPrinter(null);
  const act = useStore((s) => s.act);
  const collect = useStore((s) => s.collect);
  const watchAdForRetry = useStore((s) => s.watchAdForRetry);
  const adBusy = useStore((s) => s.adBusy);

  const index = game.printers.findIndex((p) => p.id === id);
  const printer = game.printers[index];
  if (id === null || !printer) return null;

  const model = modelOf(printer);
  const brand = PRINTER_BRANDS[model.brand];
  const print = printer.print;
  const type = print ? JOB_TYPES[print.job.typeId] : null;
  const servicing = printer.serviceRemaining > 0;
  const broken = printer.wear >= WEAR.MAX;
  const progress = print ? Math.min(1, print.elapsed / print.duration) : 0;
  const sCost = serviceCost(printer);
  const canService = printer.status !== 'printing' && !servicing && printer.wear >= 1;
  const failNow = failChance(model, MATERIALS[type?.material ?? model.materials[0]!], printer.wear);
  const freeLeft = adUsesLeft(game, 'failedRetry', localDay(Date.now()));

  return (
    <div className="sheet-backdrop" onClick={close}>
      <section
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={`${model.name} ${index + 1}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-grip" aria-hidden="true" />
        <div className="row between">
          <div>
            <div className="title">
              {model.name} <span className="muted">#{index + 1}</span>
            </div>
            <div className="small" style={{ color: brand.accent }}>
              {brand.name}
            </div>
          </div>
          <span className={`status ${servicing ? 'service' : broken && printer.status === 'idle' ? 'failed' : printer.status}`}>
            {statusText(printer)}
          </span>
          <button className="btn ghost close" onClick={close} aria-label="Close">
            ✕
          </button>
        </div>

        {print && type && (
          <div className="job-line">
            <div>
              <strong>{type.name}</strong> <span className="muted">for {print.job.customer}</span>
            </div>
            <div className="muted small">
              {colourOf(type.material, print.job.colourId).name} · pays {money(print.job.payout)}
              {print.attempts > 1 ? ` · attempt ${print.attempts}` : ''}
            </div>
          </div>
        )}

        {printer.status === 'printing' && print && (
          <div>
            <div
              className="bar"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress * 100)}
              aria-label="Print progress"
            >
              <div className="fill" style={{ width: `${progress * 100}%` }} />
            </div>
            <div className="row between small">
              <span>{percent(progress)}</span>
              <span>{duration(print.duration - print.elapsed)} left</span>
            </div>
          </div>
        )}

        {printer.status === 'done' && print && (
          <button className="btn primary big" onClick={() => collect(printer.id)}>
            Collect {money(print.job.payout)}
          </button>
        )}

        {printer.status === 'failed' && print && type && (
          <div className="stack">
            <div className="fail-note">
              {print.failReason === 'breakdown' ? 'The printer broke down' : 'Spaghetti! The print failed'} at{' '}
              {percent(print.elapsed / print.duration)}. The filament is lost.
            </div>
            <button
              className="btn primary big"
              aria-disabled={freeLeft <= 0 || adBusy || servicing || broken}
              onClick={() => void watchAdForRetry(printer.id)}
            >
              ▶ Watch ad · free retry
              <span className="btn-sub">{freeLeft > 0 ? `${freeLeft} left today` : 'none left today'}</span>
            </button>
            <div className="row">
              <button className="btn grow" onClick={() => act((g) => retryJob(g, printer.id), () => 'Retrying…')}>
                Retry · {kg(type.kg)}
              </button>
              <button
                className="btn danger grow"
                onClick={() =>
                  act(
                    (g) => refundJob(g, printer.id),
                    () => `Customer refunded (−${REPUTATION.LOSS_ON_REFUND}★)`,
                  )
                }
              >
                Refund · −{REPUTATION.LOSS_ON_REFUND}★
              </button>
            </div>
          </div>
        )}

        {servicing && (
          <div className="small">
            {printer.serviceKind === 'repair' ? 'Repairing' : 'Servicing'}… {duration(printer.serviceRemaining)} left
          </div>
        )}

        {printer.status === 'idle' && !servicing && !broken && <JobPicker game={game} printer={printer} />}

        <div className="wear">
          <div className="row between small">
            <span>
              Wear {Math.round(printer.wear)}/{WEAR.MAX}
              {printer.wear >= WEAR.WARN_AT && !broken ? ' — needs maintenance' : ''}
              {broken ? ' — BROKEN, repair it' : ''}
            </span>
            <span className="muted">Fail chance {percent(failNow)}</span>
          </div>
          <div className={printer.wear >= WEAR.WARN_AT ? 'bar thin warn' : 'bar thin'} aria-hidden="true">
            <div className="fill" style={{ width: `${(printer.wear / WEAR.MAX) * 100}%` }} />
          </div>
          {canService && (
            <button
              className={printer.wear >= WEAR.WARN_AT ? 'btn warn' : 'btn ghost'}
              aria-disabled={game.cash < sCost}
              onClick={() =>
                act(
                  (g) => servicePrinter(g, printer.id),
                  () => (broken ? 'Repair started' : 'Maintenance started'),
                )
              }
            >
              {broken ? 'Repair' : 'Maintain'} · {money(sCost)}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
