import { JOB_TYPES, MATERIALS, PRINTERS, colourOf } from '../../data';
import { assignBlockReason, jobBlockReason, printSeconds, type BoardJob, type GameState } from '../../engine';
import { duration, kg, money } from '../../format';
import { cssHex } from '../components/JobCard';
import { useStore } from '../store';

function JobCard({ job, game }: { job: BoardJob; game: GameState }) {
  const start = useStore((s) => s.start);
  const setTab = useStore((s) => s.setTab);
  const type = JOB_TYPES[job.typeId];
  const material = MATERIALS[type.material];
  const colour = colourOf(type.material, job.colourId);
  const filamentCost = type.kg * material.costPerKg;
  const timeLeft = Math.max(0, job.expiresAt - game.clock);

  const startable = game.printers
    .map((p, i) => ({ printer: p, index: i, seconds: printSeconds(type, PRINTERS[p.modelId]) }))
    .filter((o) => assignBlockReason(game, job, o.printer) === null);
  const blocker = jobBlockReason(game, job);

  return (
    <section className="card job">
      <div className="row between">
        <div className="row">
          <span className="swatch big" style={{ background: cssHex(colour.hex) }} aria-hidden="true" />
          <div>
            <div className="title">{type.name}</div>
            <div className="muted small">
              for {job.customer} · {colour.name}
            </div>
          </div>
        </div>
        <div className="payout">{money(job.payout)}</div>
      </div>
      <div className="row wrap small">
        <span className="pill">{material.name}</span>
        <span className="pill">{kg(type.kg)} filament</span>
        <span className="pill">Profit ≈ {money(job.payout - filamentCost)}</span>
        <span className="pill">Leaves in {duration(timeLeft)}</span>
      </div>

      {startable.length > 0 ? (
        <div className="row wrap">
          {startable.map((o) => (
            <button
              key={o.printer.id}
              className="btn primary grow"
              onClick={() => {
                const res = start(job.id, o.printer.id);
                if (res.ok) setTab('floor'); // go watch it print
              }}
            >
              Print on {PRINTERS[o.printer.modelId].name} #{o.index + 1} · {duration(o.seconds)}
            </button>
          ))}
        </div>
      ) : (
        <div className="row">
          <span className="grow small blocked">{blocker}</span>
          {blocker?.startsWith('Need') && (
            <button className="btn ghost" onClick={() => setTab('shop')}>
              Shop
            </button>
          )}
        </div>
      )}
    </section>
  );
}

export function JobBoard() {
  const game = useStore((s) => s.game);
  return (
    <div className="screen scroll">
      <p className="hint">Customers post jobs here. Old jobs leave the board, new ones keep arriving.</p>
      {game.board.map((job) => (
        <JobCard key={job.id} job={job} game={game} />
      ))}
      {game.board.length === 0 && <p className="muted">New jobs are on the way…</p>}
    </div>
  );
}
