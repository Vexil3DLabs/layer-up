import { useEffect } from 'react';
import { TIME } from '../data';
import { AdOverlay } from './components/AdOverlay';
import { Header } from './components/Header';
import { JobDrawer } from './components/JobDrawer';
import { OfflineSummary } from './components/OfflineSummary';
import { PrinterSheet } from './components/PrinterSheet';
import { RoomView } from './components/RoomView';
import { TabBar } from './components/TabBar';
import { JobBoard } from './screens/JobBoard';
import { Shop } from './screens/Shop';
import { useStore } from './store';

export function App() {
  const tab = useStore((s) => s.tab);
  const toast = useStore((s) => s.toast);

  useEffect(() => {
    const { advance, save } = useStore.getState();
    // Game logic uses measured elapsed time, so a throttled timer only makes the UI less smooth.
    const loop = setInterval(() => advance(Date.now()), TIME.UI_TICK_MS);
    const autosave = setInterval(save, TIME.AUTOSAVE_MS);
    const flush = () => {
      advance(Date.now());
      save();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
      else advance(Date.now()); // returning to the app = offline catch-up
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flush);
    return () => {
      clearInterval(loop);
      clearInterval(autosave);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flush);
    };
  }, []);

  return (
    <div className="app">
      <Header />
      <main className="main">
        {/* The room stays mounted (and paused) on other tabs so it never re-initialises. */}
        <div className="floor" hidden={tab !== 'floor'}>
          <RoomView active={tab === 'floor'} />
          <JobDrawer />
        </div>
        {tab === 'jobs' && <JobBoard />}
        {tab === 'shop' && <Shop />}
      </main>
      <TabBar />
      {toast && (
        <div key={toast.id} className={`toast ${toast.kind}`} role="status">
          {toast.text}
        </div>
      )}
      <PrinterSheet />
      <OfflineSummary />
      <AdOverlay />
    </div>
  );
}
