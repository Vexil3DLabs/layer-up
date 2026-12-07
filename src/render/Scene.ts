import { Container, Graphics, Rectangle, Text, type Application, type Ticker } from 'pixi.js';
import { MATERIALS, PRINTERS, ROOMS } from '../data';
import { nextSlotCost, type GameState } from '../engine';
import { money } from '../format';
import { easeOutBack, fitWorld } from './anim';
import { PALETTE, ROOM_ART, WORLD_H, WORLD_W } from './assets';
import { BedroomBackdrop, drawDesk } from './bedroom';
import { EffectsLayer, type SceneEffect } from './effects';
import { PrinterView } from './PrinterView';

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** Everything the scene reads. It never writes game state. */
export interface SceneSource {
  game(): GameState;
  /** Seconds since the engine's last tick (for smooth progress between ticks). */
  extraSeconds(): number;
  /** Printers that can take the job the player has selected (they get a pulsing ring). */
  highlighted(): ReadonlySet<number>;
  /** One-off effects (e.g. coins after a collect) queued by the UI since the last frame. */
  drainEffects(): SceneEffect[];
}

export interface SceneHandlers {
  onPrinterTap(printerId: number): void;
  /** Tapped an empty desk ("buy a printer") or the ghost desk ("buy a desk"). */
  onDeskTap(kind: 'empty' | 'locked'): void;
}

type DeskMode = 'none' | 'built' | 'ghost';

class DeskView extends Container {
  private mode: DeskMode = 'none';
  private readonly g = new Graphics();
  private readonly pill = new Container();
  private readonly pillBg = new Graphics();
  private readonly pillText: Text;
  private labelKey = '';
  private pillW = 0;
  private appearT: number | null = null;
  private tappable: 'empty' | 'locked' | null = null;

  constructor(
    private readonly slotIndex: number,
    onTap: (kind: 'empty' | 'locked') => void,
  ) {
    super();
    this.pillText = new Text({
      text: '',
      style: { fontFamily: FONT, fontSize: 15, fontWeight: '800', fill: 0xffffff },
    });
    this.pillText.anchor.set(0.5);
    this.pill.addChild(this.pillBg, this.pillText);
    this.addChild(this.g, this.pill);
    this.visible = false;
    this.hitArea = new Rectangle(-62, -110, 124, 200);
    this.on('pointertap', () => {
      if (this.tappable) onTap(this.tappable);
    });
    void this.slotIndex;
  }

  get animating(): boolean {
    return this.appearT !== null;
  }

  /** `label` is the tap prompt over the desk, or null when the desk has a printer on it. */
  setState(mode: DeskMode, label: string | null, animateIn: boolean): void {
    if (mode !== this.mode) {
      const art = ROOM_ART.bedroom;
      this.g.clear();
      if (mode !== 'none') {
        drawDesk(this.g, 0, 0, art.deskWidth, art.floorY - art.deskSlots[this.slotIndex]!.y, mode === 'ghost' ? 0.28 : 1);
      }
      this.visible = mode !== 'none';
      if (mode === 'built' && this.mode !== 'built' && animateIn) this.appearT = 0;
      this.mode = mode;
      this.labelKey = '';
    }
    this.tappable = label === null ? null : mode === 'ghost' ? 'locked' : 'empty';
    this.eventMode = this.tappable ? 'static' : 'none';
    this.cursor = this.tappable ? 'pointer' : 'default';

    const key = `${mode}|${label}`;
    if (key !== this.labelKey) {
      this.labelKey = key;
      this.pill.visible = label !== null && mode !== 'none';
      if (label !== null) {
        this.pillText.text = label;
        const w = this.pillText.width + 24;
        this.pillW = w;
        const bg = mode === 'ghost' ? PALETTE.warn : PALETTE.good;
        this.pillBg.clear();
        this.pillBg.roundRect(-w / 2, -15, w, 30, 15).fill({ color: bg, alpha: 0.95 });
        this.pillBg.poly([-5, 14, 5, 14, 0, 21]).fill({ color: bg, alpha: 0.95 });
        this.pillText.style.fill = 0x10141c;
      }
    }
  }

  update(dt: number, t: number): void {
    // Keep the label inside the room even when the desk sits near the edge.
    const half = this.pillW / 2;
    const shift = Math.min(0, WORLD_W - 6 - (this.x + half)) + Math.max(0, 6 - (this.x - half));
    this.pill.position.set(shift, -78 + Math.sin(t * 3) * 2);
    if (this.appearT === null) {
      this.scale.set(1);
      this.alpha = 1;
      return;
    }
    this.appearT += dt;
    const u = Math.min(1, this.appearT / 0.65);
    this.scale.set(0.55 + 0.45 * easeOutBack(u));
    this.alpha = Math.min(1, u * 2.2);
    if (u >= 1) this.appearT = null;
  }
}

/**
 * The animated room. Draws the room, desks and printers from engine state every frame.
 * Print animation is computed from job progress (see anim.ts), never from its own timers.
 */
export class RoomScene {
  readonly effects = new EffectsLayer();
  private readonly world = new Container();
  private readonly backdrop = new BedroomBackdrop();
  private readonly desksLayer = new Container();
  private readonly printersLayer = new Container();
  private readonly desks: DeskView[] = [];
  private readonly views = new Map<number, PrinterView>();
  private readonly smokeTimers = new Map<number, number>();
  private started = false;
  private t = 0;

  constructor(
    private readonly app: Application,
    private readonly source: SceneSource,
    private readonly handlers: SceneHandlers,
  ) {
    // Only desks and printers take taps. A 'static' stage would make every shape (e.g. the full-room
    // night overlay) hit-testable and swallow taps meant for the desks underneath.
    app.stage.eventMode = 'passive';
    this.backdrop.container.eventMode = 'none';
    this.backdrop.nightOverlay.eventMode = 'none';
    this.effects.container.eventMode = 'none';
    app.stage.addChild(this.world);
    this.world.addChild(
      this.backdrop.container,
      this.desksLayer,
      this.backdrop.nightOverlay,
      this.printersLayer,
      this.effects.container,
    );
    ROOM_ART.bedroom.deskSlots.forEach((slot, i) => {
      const desk = new DeskView(i, (kind) => handlers.onDeskTap(kind));
      desk.position.set(slot.x, slot.y);
      this.desks.push(desk);
      this.desksLayer.addChild(desk);
    });
    this.resize(app.renderer.width / app.renderer.resolution, app.renderer.height / app.renderer.resolution);
    app.ticker.add(this.onTick);
  }

  resize(width: number, height: number): void {
    const fit = fitWorld(width, height, WORLD_W, WORLD_H);
    this.world.scale.set(fit.scale);
    this.world.position.set(fit.x, fit.y);
  }

  /** Stop or restart drawing (hidden tab, app in the background). */
  setActive(active: boolean): void {
    if (active) this.app.ticker.start();
    else this.app.ticker.stop();
  }

  destroy(): void {
    this.app.ticker.remove(this.onTick);
    this.effects.destroy();
  }

  private readonly onTick = (ticker: Ticker): void => {
    const dt = Math.min(0.1, ticker.deltaMS / 1000);
    this.t += dt;
    const game = this.source.game();
    this.sync(game);

    const extra = this.source.extraSeconds();
    const highlighted = this.source.highlighted();
    let busy = false;
    game.printers.forEach((p, i) => {
      const view = this.views.get(p.id);
      const slot = ROOM_ART[game.roomId].deskSlots[i];
      if (!view || !slot) return;
      view.position.set(slot.x, slot.y);
      view.update(p, { dt, t: this.t, extra, highlight: highlighted.has(p.id) });
      if (p.status !== 'idle' || p.serviceRemaining > 0 || view.isAnimating) busy = true;
      this.smoke(p.id, p.status === 'failed', slot, dt);
    });
    for (const desk of this.desks) {
      desk.update(dt, this.t);
      if (desk.animating) busy = true;
    }

    for (const effect of this.source.drainEffects()) this.playEffect(effect, game);
    this.effects.update(dt);
    if (this.effects.active) busy = true;

    const now = new Date();
    this.backdrop.setSky(now.getHours() + now.getMinutes() / 60);
    this.backdrop.setClock(now);

    // 60 fps while something moves, 30 when the room is quiet.
    this.app.ticker.maxFPS = busy ? 60 : 30;
  };

  /** Make sure there is a desk and a printer view for everything in the game state. */
  private sync(game: GameState): void {
    const art = ROOM_ART[game.roomId];
    const room = ROOMS[game.roomId];
    this.desks.forEach((desk, i) => {
      const hasPrinter = i < game.printers.length;
      if (i < game.slots) {
        desk.setState('built', hasPrinter ? null : '+ Printer', this.started);
      } else if (i === game.slots && game.slots < room.slotsMax) {
        desk.setState('ghost', `+ Desk ${money(nextSlotCost(game))}`, false);
      } else {
        desk.setState('none', null, false);
      }
    });

    const present = new Set<number>();
    game.printers.forEach((p, i) => {
      present.add(p.id);
      if (this.views.has(p.id)) return;
      const model = PRINTERS[p.modelId];
      const colour = MATERIALS[model.materials[0]!].colours[0]!.hex;
      const view = new PrinterView(p.id, p.modelId, colour);
      const slot = art.deskSlots[i];
      if (slot) view.position.set(slot.x, slot.y);
      view.on('pointertap', () => this.handlers.onPrinterTap(p.id));
      view.onUnboxOpen = () => {
        this.effects.burst(view.x, view.y - 40, [0xff8a3d, 0x3ecf8e, 0x4ea8ff, 0xffc83d, 0xff6b9a]);
      };
      if (this.started) view.playUnbox();
      this.views.set(p.id, view);
      this.printersLayer.addChild(view);
    });
    for (const [id, view] of this.views) {
      if (!present.has(id)) {
        view.destroy({ children: true });
        this.views.delete(id);
      }
    }
    this.started = true;
  }

  private smoke(printerId: number, failed: boolean, slot: { x: number; y: number }, dt: number): void {
    if (!failed) {
      this.smokeTimers.delete(printerId);
      return;
    }
    const acc = (this.smokeTimers.get(printerId) ?? 0) + dt;
    if (acc >= 0.35) {
      this.effects.smoke(slot.x, slot.y - 40);
      this.smokeTimers.set(printerId, 0);
    } else {
      this.smokeTimers.set(printerId, acc);
    }
  }

  private playEffect(effect: SceneEffect, game: GameState): void {
    if (effect.kind === 'collect') {
      const idx = game.printers.findIndex((p) => p.id === effect.printerId);
      const slot = ROOM_ART[game.roomId].deskSlots[Math.max(0, idx)] ?? ROOM_ART.bedroom.deskSlots[0]!;
      const coins = Math.max(6, Math.min(14, 6 + Math.round(effect.amount / 12)));
      this.effects.coinBurst(slot.x, slot.y - 60, coins, { x: 34, y: 4 });
      this.effects.floatText(slot.x, slot.y - 150, `+${money(effect.amount)}`);
    }
  }
}
