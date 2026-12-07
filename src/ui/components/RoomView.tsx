import { useEffect, useRef, useState } from 'react';
import { Application } from 'pixi.js';
import { PRINTERS } from '../../data';
import { buySlot } from '../../engine';
import { RoomScene } from '../../render/Scene';
import { sceneSource, useStore } from '../store';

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

/**
 * Mounts the PixiJS room scene. The scene reads the store every frame and never writes game state.
 * It keeps running only while the Floor tab is showing and the app is in the foreground.
 */
export function RoomView({ active }: { active: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<RoomScene | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let cancelled = false;
    let app: Application | null = null;
    let scene: RoomScene | null = null;
    let observer: ResizeObserver | null = null;

    const fit = () => {
      if (!app || !scene) return;
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w < 2 || h < 2) return; // hidden tab
      app.renderer.resize(w, h);
      scene.resize(w, h);
    };

    (async () => {
      try {
        const a = new Application();
        await a.init({
          width: Math.max(2, el.clientWidth),
          height: Math.max(2, el.clientHeight),
          backgroundAlpha: 0,
          antialias: true,
          autoDensity: true,
          resolution: Math.min(2, window.devicePixelRatio || 1),
          preference: 'webgl',
          powerPreference: 'low-power',
        });
        if (cancelled) {
          a.destroy(true, { children: true });
          return;
        }
        app = a;
        if (import.meta.env.DEV) (globalThis as { __PIXI_APP__?: Application }).__PIXI_APP__ = a; // PixiJS devtools
        el.appendChild(a.canvas);
        scene = new RoomScene(a, sceneSource, handlers);
        sceneRef.current = scene;
        observer = new ResizeObserver(fit);
        observer.observe(el);
        fit();
        setReady(true);
      } catch (err) {
        console.error('Room scene failed to start', err);
        if (!cancelled) setFailed(true);
      }
    })();

    return () => {
      cancelled = true;
      observer?.disconnect();
      scene?.destroy();
      sceneRef.current = null;
      app?.destroy(true, { children: true });
      setReady(false);
    };
  }, []);

  // Pause drawing when another tab is open or the app is in the background.
  useEffect(() => {
    if (!ready) return;
    const apply = () => sceneRef.current?.setActive(active && document.visibilityState === 'visible');
    apply();
    document.addEventListener('visibilitychange', apply);
    return () => document.removeEventListener('visibilitychange', apply);
  }, [active, ready]);

  return (
    <div className="room" ref={host} aria-label="Your bedroom workshop">
      {failed && <FallbackRoom />}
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
