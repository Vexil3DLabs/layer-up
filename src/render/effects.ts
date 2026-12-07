import { Container, Graphics, Text } from 'pixi.js';
import { easeOutCubic } from './anim';
import { PALETTE } from './assets';

/** One-off visual events the UI asks the scene to play. They are not game state. */
export type SceneEffect = { id: number; kind: 'collect'; printerId: number; amount: number };

interface Coin {
  g: Graphics;
  t: number;
  dur: number;
  x0: number;
  y0: number;
  cx: number;
  cy: number;
  x1: number;
  y1: number;
}
interface Floater {
  text: Text;
  t: number;
  dur: number;
  y0: number;
  rise: number;
}
interface Puff {
  g: Graphics;
  t: number;
  dur: number;
  vx: number;
  vy: number;
  grow: number;
}
interface Spark {
  g: Graphics;
  t: number;
  dur: number;
  vx: number;
  vy: number;
  spin: number;
}

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** Coins, floating numbers, smoke and sparkles. Everything fades out on its own. */
export class EffectsLayer {
  readonly container = new Container();
  private coins: Coin[] = [];
  private floaters: Floater[] = [];
  private puffs: Puff[] = [];
  private sparks: Spark[] = [];

  get active(): boolean {
    return this.coins.length + this.floaters.length + this.puffs.length + this.sparks.length > 0;
  }

  /** Coins fly from (x, y) toward the cash counter (top-left of the scene). */
  coinBurst(x: number, y: number, count: number, target: { x: number; y: number }): void {
    for (let i = 0; i < count; i++) {
      const g = new Graphics();
      g.circle(0, 0, 6).fill(PALETTE.coin).stroke({ width: 1.5, color: PALETTE.coinEdge });
      g.rect(-1, -3.5, 2, 7).fill({ color: PALETTE.coinEdge, alpha: 0.7 });
      g.position.set(x, y);
      this.container.addChild(g);
      const spread = (Math.random() - 0.5) * 110;
      this.coins.push({
        g,
        t: -i * 0.045,
        dur: 0.75 + Math.random() * 0.25,
        x0: x + (Math.random() - 0.5) * 16,
        y0: y,
        cx: x + spread,
        cy: y - 60 - Math.random() * 50,
        x1: target.x,
        y1: target.y,
      });
    }
  }

  floatText(x: number, y: number, str: string, fill: number = PALETTE.good): void {
    const text = new Text({
      text: str,
      style: {
        fontFamily: FONT,
        fontSize: 22,
        fontWeight: '800',
        fill,
        stroke: { color: 0x10141c, width: 4 },
      },
    });
    text.anchor.set(0.5);
    text.position.set(x, y);
    this.container.addChild(text);
    this.floaters.push({ text, t: 0, dur: 1.2, y0: y, rise: 46 });
  }

  smoke(x: number, y: number): void {
    const g = new Graphics();
    g.circle(0, 0, 6).fill({ color: 0x9aa1ad, alpha: 0.7 });
    g.position.set(x + (Math.random() - 0.5) * 16, y);
    this.container.addChild(g);
    this.puffs.push({
      g,
      t: 0,
      dur: 1.1,
      vx: (Math.random() - 0.5) * 10,
      vy: -22 - Math.random() * 12,
      grow: 2.2,
    });
  }

  /** Little confetti pieces, e.g. when a new printer is unboxed. */
  burst(x: number, y: number, colours: number[]): void {
    for (let i = 0; i < 14; i++) {
      const g = new Graphics();
      g.rect(-3, -2, 6, 4).fill(colours[i % colours.length]!);
      g.position.set(x, y);
      this.container.addChild(g);
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
      const sp = 70 + Math.random() * 90;
      this.sparks.push({
        g,
        t: 0,
        dur: 0.9 + Math.random() * 0.4,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        spin: (Math.random() - 0.5) * 12,
      });
    }
  }

  update(dt: number): void {
    for (const c of this.coins) {
      c.t += dt;
      if (c.t < 0) {
        c.g.visible = false;
        continue;
      }
      c.g.visible = true;
      const k = easeOutCubic(c.t / c.dur) * 0.6 + (c.t / c.dur) * 0.4;
      const u = Math.min(1, k);
      // quadratic bezier toward the counter
      c.g.x = (1 - u) * (1 - u) * c.x0 + 2 * (1 - u) * u * c.cx + u * u * c.x1;
      c.g.y = (1 - u) * (1 - u) * c.y0 + 2 * (1 - u) * u * c.cy + u * u * c.y1;
      c.g.alpha = u > 0.85 ? (1 - u) / 0.15 : 1;
      c.g.scale.set(1 - u * 0.4);
    }
    this.coins = this.coins.filter((c) => (c.t >= c.dur ? (c.g.destroy(), false) : true));

    for (const f of this.floaters) {
      f.t += dt;
      const u = Math.min(1, f.t / f.dur);
      f.text.y = f.y0 - easeOutCubic(u) * f.rise;
      f.text.alpha = u < 0.6 ? 1 : 1 - (u - 0.6) / 0.4;
    }
    this.floaters = this.floaters.filter((f) => (f.t >= f.dur ? (f.text.destroy(), false) : true));

    for (const p of this.puffs) {
      p.t += dt;
      const u = Math.min(1, p.t / p.dur);
      p.g.x += p.vx * dt;
      p.g.y += p.vy * dt;
      p.g.scale.set(1 + p.grow * u);
      p.g.alpha = 0.7 * (1 - u);
    }
    this.puffs = this.puffs.filter((p) => (p.t >= p.dur ? (p.g.destroy(), false) : true));

    for (const s of this.sparks) {
      s.t += dt;
      s.vy += 220 * dt;
      s.g.x += s.vx * dt;
      s.g.y += s.vy * dt;
      s.g.rotation += s.spin * dt;
      s.g.alpha = Math.max(0, 1 - s.t / s.dur);
    }
    this.sparks = this.sparks.filter((s) => (s.t >= s.dur ? (s.g.destroy(), false) : true));
  }

  destroy(): void {
    this.container.destroy({ children: true });
  }
}
