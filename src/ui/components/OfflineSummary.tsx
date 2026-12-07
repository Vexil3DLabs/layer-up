import { TIME } from '../../data';
import { duration, money } from '../../format';
import { useStore } from '../store';

/** "While you were away" screen, with a rewarded ad to double the earnings. */
export function OfflineSummary() {
  const away = useStore((s) => s.away);
  const adBusy = useStore((s) => s.adBusy);
  const collectAway = useStore((s) => s.collectAway);
  if (!away) return null;

  return (
    <div className="modal-backdrop">
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="away-title">
        <div className="modal-emoji" aria-hidden="true">
          🌙
        </div>
        <h2 id="away-title">Welcome back!</h2>
        <p className="muted">
          You were away {duration(away.realSeconds)}.
          {away.capped && ` Printers keep working for up to ${duration(TIME.OFFLINE_CAP_SECONDS)} while you're gone.`}
        </p>
        <ul className="away-list">
          {away.finished > 0 && (
            <li>
              ✅ {away.finished} print{away.finished === 1 ? '' : 's'} finished
            </li>
          )}
          {away.failed > 0 && (
            <li>
              ❌ {away.failed} print{away.failed === 1 ? '' : 's'} failed — tap the printer to fix
            </li>
          )}
        </ul>
        {away.payout > 0 ? (
          <>
            <div className="away-payout">{money(away.payout)}</div>
            <button className="btn primary big" aria-disabled={adBusy} onClick={() => void collectAway(true)}>
              ▶ Watch ad · collect {money(away.payout * 2)}
            </button>
            <button className="btn ghost" aria-disabled={adBusy} onClick={() => void collectAway(false)}>
              Collect {money(away.payout)}
            </button>
          </>
        ) : (
          <button className="btn primary big" onClick={() => void collectAway(false)}>
            OK
          </button>
        )}
      </section>
    </div>
  );
}
