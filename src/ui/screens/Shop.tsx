import {
  FILAMENT_PACKS,
  MATERIALS,
  MATERIAL_IDS,
  NEXT_ROOM_PREVIEW,
  PRINTERS,
  PRINTER_BRANDS,
  PRINTER_MODEL_IDS,
  ROOMS,
} from '../../data';
import {
  buyFilament,
  buyPrinter,
  buyPrinterBlockReason,
  buySlot,
  buySlotBlockReason,
  nextSlotCost,
  printerSlotsFree,
} from '../../engine';
import { kg, money, percent } from '../../format';
import { PrinterIcon } from '../components/PrinterIcon';
import { useStore } from '../store';

export function Shop() {
  const game = useStore((s) => s.game);
  const act = useStore((s) => s.act);
  const setTab = useStore((s) => s.setTab);
  const resetGame = useStore((s) => s.resetGame);
  const room = ROOMS[game.roomId];
  const slotReason = buySlotBlockReason(game);
  const roomFull = game.slots >= room.slotsMax;
  const freeDesks = printerSlotsFree(game);
  const goal = NEXT_ROOM_PREVIEW.requirement;

  return (
    <div className="screen scroll">
      <h2 className="section">Filament</h2>
      {MATERIAL_IDS.map((id) => {
        const m = MATERIALS[id];
        return (
          <section key={id} className="card">
            <div>
              <div className="title">{m.name}</div>
              <div className="muted small">
                {money(m.costPerKg)} per kg · you have {kg(game.filamentKg[id])}
              </div>
            </div>
            <div className="row">
              {FILAMENT_PACKS.map((amount) => (
                <button
                  key={amount}
                  className="btn primary grow"
                  aria-disabled={game.cash < m.costPerKg * amount}
                  onClick={() => act((g) => buyFilament(g, id, amount), () => `Bought ${amount} kg ${m.name}`)}
                >
                  Buy {amount} kg · {money(m.costPerKg * amount)}
                </button>
              ))}
            </div>
          </section>
        );
      })}

      <h2 className="section">
        Desks <span className="muted small">{room.name}: {game.slots}/{room.slotsMax}</span>
      </h2>
      <section className="card">
        <div className="small muted">Each desk holds one printer.</div>
        {roomFull ? (
          <div className="small">The {room.name} is full. Bigger rooms come next.</div>
        ) : (
          <button
            className="btn primary"
            aria-disabled={slotReason !== null}
            onClick={() => act((g) => buySlot(g), () => 'New desk set up!')}
          >
            Buy a desk · {money(nextSlotCost(game))}
          </button>
        )}
        {slotReason && !roomFull && <div className="small blocked">{slotReason}</div>}
      </section>

      <h2 className="section">
        Printers <span className="muted small">{freeDesks > 0 ? `${freeDesks} free desk${freeDesks === 1 ? '' : 's'}` : 'no free desk'}</span>
      </h2>
      {PRINTER_MODEL_IDS.map((id) => {
        const model = PRINTERS[id];
        const brand = PRINTER_BRANDS[model.brand];
        const reason = buyPrinterBlockReason(game, id);
        return (
          <section key={id} className="card">
            <div className="printer-head">
              <PrinterIcon accent={brand.accent} />
              <div className="grow">
                <div className="title">{model.name}</div>
                <span className="pill" style={{ borderColor: brand.accent, color: brand.accent }}>
                  {brand.name}
                </span>
              </div>
              <div className="payout">{money(model.price)}</div>
            </div>
            <div className="row wrap small">
              <span className="pill">Speed ×{model.speed}</span>
              <span className="pill">Fails {percent(model.baseFail)}</span>
              <span className="pill">{model.materials.map((m) => MATERIALS[m].name).join(', ')}</span>
            </div>
            <button
              className="btn primary"
              aria-disabled={reason !== null}
              onClick={() => {
                const res = act((g) => buyPrinter(g, id), () => `Your ${model.name} has arrived!`);
                if (res.ok) setTab('floor'); // watch it unbox
              }}
            >
              Buy {model.name} · {money(model.price)}
            </button>
            {reason && <div className="small blocked">{reason}</div>}
          </section>
        );
      })}

      <h2 className="section">Coming next</h2>
      <section className="card goal">
        <div className="title">{NEXT_ROOM_PREVIEW.name}</div>
        <div className="small muted">
          Needs {money(goal.cash)} and {goal.jobsDone} jobs done. Moving arrives in the next update.
        </div>
        <div className="row between small">
          <span>Cash</span>
          <span>
            {money(Math.max(0, game.cash))} / {money(goal.cash)}
          </span>
        </div>
        <div className="bar thin" aria-hidden="true">
          <div className="fill" style={{ width: `${Math.min(100, (Math.max(0, game.cash) / goal.cash) * 100)}%` }} />
        </div>
        <div className="row between small">
          <span>Jobs done</span>
          <span>
            {game.stats.jobsDone} / {goal.jobsDone}
          </span>
        </div>
        <div className="bar thin" aria-hidden="true">
          <div className="fill" style={{ width: `${Math.min(100, (game.stats.jobsDone / goal.jobsDone) * 100)}%` }} />
        </div>
      </section>

      <h2 className="section">Game</h2>
      <section className="card">
        <div className="small muted">Your game saves automatically on this device.</div>
        <button
          className="btn danger"
          onClick={() => {
            if (window.confirm('Delete your save and start over?')) resetGame();
          }}
        >
          Reset game
        </button>
      </section>
    </div>
  );
}
