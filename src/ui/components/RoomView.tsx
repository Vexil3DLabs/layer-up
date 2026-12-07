import { useEffect, useRef, useState } from 'react';
import { PRINTERS } from '../../data';
import { buySlot } from '../../engine';
import { sceneSource, useStore, type RoomViewMode } from '../store';

/** What the room scene does when the player taps things in it. */
const handlers = {
  onPrinterTap: (id: number) => useStore.getState().tapPrinter(id),
  onDeskTap: (kind: 'empty' | 'locked') => {
    const s = useStore.getState();
    if (kind === 'locked') {
      s.act((g) => buySlot(g), () => 'New desk set up!');
    } else {
      s.setTab('shop');
      s.showToast('Pick a printer for the empty desk', 'ok');
    }
  },
};

/** Either renderer: both read the store every frame and never write game state. */
interface RoomRenderer {
  resize(w: number, h: number): void;
  setActive(active: boolean): void;
  destroy(): void;
}

/** Start the 2D (PixiJS) or 3D (Three.js) room. Each is loaded only when picked, to keep start-up fast. */
async function startRenderer(view: RoomViewMode, el: HTMLElement): Promise<RoomRenderer> {
  if (view === '3d') {
    const { Room3D } = await import('../../render3d/Room3D');
    return new Room3D(el, sceneSource, handlers);
  }
  const [{ Application }, { RoomScene }] = await Promise.all([import('pixi.js'), import('../../render/Scene')]);
  const app = new Application();
  await app.init({
    width: Math.max(2, el.clientWidth),
    height: Math.max(2, el.clientHeight),
    backgroundAlpha: 0,
    antialias: true,
    autoDensity: true,
    resolution: Math.min(2, window.devicePixelRatio || 1),
    preference: 'webgl',
    powerPreference: 'low-power',
  });
  if (import.meta.env.DEV) (globalThis as { __PIXI_APP__?: unknown }).__PIXI_APP__ = app; // PixiJS devtools
  el.appendChild(app.canvas);
  const scene = new RoomScene(app, sceneSource, handlers);
  return {
    resize: (w, h) => {
      app.renderer.resize(w, h);
      scene.resize(w, h);
    },
    setActive: (a) => scene.setActive(a),
    destroy: () => {
      scene.destroy();
      app.destroy(true, { children: true });
    },
  };
}

/**
 * The room at the top of the Floor tab. Runs only while the Floor tab is showing and the app is
 * in the foreground.
 */
export function RoomView({ active }: { active: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<RoomRenderer | null>(null);
  const view = useStore((s) => s.view);
  const setView = useStore((s) => s.setView);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let cancelled = false;
    let renderer: RoomRenderer | null = null;
    let observer: ResizeObserver | null = null;
    setFailed(false);

    const fit = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (renderer && w >= 2 && h >= 2) renderer.resize(w, h); // 0 × 0 while the tab is hidden
    };

    startRenderer(view, el)
      .then((r) => {
        if (cancelled) {
          r.destroy();
          return;
        }
        renderer = r;
        rendererRef.current = r;
        observer = new ResizeObserver(fit);
        observer.observe(el);
        fit();
        setReady(true);
      })
      .catch((err: unknown) => {
        console.error('Room scene failed to start', err);
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
      observer?.disconnect();
      renderer?.destroy();
      rendererRef.current = null;
      setReady(false);
    };
  }, [view]);

  // Pause drawing when another tab is open or the app is in the background.
  useEffect(() => {
    if (!ready) return;
    const apply = () => rendererRef.current?.setActive(active && document.visibilityState === 'visible');
    apply();
    document.addEventListener('visibilitychange', apply);
    return () => document.removeEventListener('visibilitychange', apply);
  }, [active, ready]);

  return (
    <div className="room" ref={host} aria-label="Your bedroom workshop">
      {failed && <FallbackRoom />}
      <button
        className="view-toggle"
        onClick={() => setView(view === '3d' ? '2d' : '3d')}
        aria-label={view === '3d' ? 'Switch the room to 2D' : 'Switch the room to 3D'}
      >
        {view === '3d' ? '2D' : '3D'}
      </button>
    </div>
  );
}

/** Plain buttons if the phone cannot run the animated scene (no WebGL). */
function FallbackRoom() {
  const printers = useStore((s) => s.game.printers);
  const tapPrinter = useStore((s) => s.tapPrinter);
  return (
    <div className="room-fallback">
      <p className="small muted">This device could not draw the room, so here is a simple view.</p>
      {printers.map((p, i) => (
        <button key={p.id} className="btn" onClick={() => tapPrinter(p.id)}>
          {PRINTERS[p.modelId].name} #{i + 1} — {p.serviceRemaining > 0 ? 'servicing' : p.status}
        </button>
      ))}
    </div>
  );
}
