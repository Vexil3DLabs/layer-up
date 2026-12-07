import { useEffect, useState } from 'react';
import type { FakeAdState } from '../../services/ads';
import { fakeAds } from '../../services';

/** The pretend rewarded ad used on web/dev builds. Real builds show AdMob's own full-screen ad instead. */
export function AdOverlay() {
  const [ad, setAd] = useState<FakeAdState>(null);
  const [left, setLeft] = useState(0);

  useEffect(() => fakeAds.subscribe(setAd), []);

  useEffect(() => {
    if (!ad) return;
    const end = Date.now() + ad.delayMs;
    setLeft(Math.ceil(ad.delayMs / 1000));
    const t = setInterval(() => setLeft(Math.max(0, Math.ceil((end - Date.now()) / 1000))), 200);
    return () => clearInterval(t);
  }, [ad]);

  if (!ad) return null;
  return (
    <div className="ad-overlay" role="alertdialog" aria-live="assertive" aria-label="Ad playing">
      <div className="ad-box">
        <div className="small muted">TEST AD</div>
        <div className="ad-title">Your reward is coming…</div>
        <div className="ad-count">{left}</div>
        <div className="small muted">Real ads arrive in the phone app build.</div>
      </div>
    </div>
  );
}
