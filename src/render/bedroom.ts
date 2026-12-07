import { Container, Graphics } from 'pixi.js';
import { lerpColour, skyPalette } from './anim';
import { PALETTE, ROOM_ART } from './assets';

const WIN = { x: 22, y: 48, w: 120, h: 124, inset: 6 } as const;
const CLOCK = { x: 218, y: 82, r: 17 } as const;
const STARS: Array<[number, number, number]> = [
  [42, 76, 1.4],
  [66, 100, 1],
  [92, 70, 1.6],
  [118, 104, 1.1],
  [54, 130, 1],
  [104, 138, 1.3],
  [126, 82, 1],
];

/** The bedroom: wall, floor, bed, window with a real-time sky, poster, clock. Drawn in code. */
export class BedroomBackdrop {
  readonly container = new Container();
  /** Dims the room at night. Add this above the desks and below the printers. */
  readonly nightOverlay = new Graphics();

  private readonly sky = new Graphics();
  private readonly skyMask = new Graphics();
  private readonly bodies = new Graphics();
  private readonly clockHands = new Graphics();
  private lastSkyKey = '';
  private lastClockMinute = -1;

  constructor() {
    const c = this.container;
    this.drawWallAndFloor(c);
    this.drawWindow(c);
    this.drawPoster(c);
    this.drawClock(c);
    this.drawBed(c);
    this.drawRug(c);
  }

  private drawWallAndFloor(c: Container): void {
    const g = new Graphics();
    // Oversized so any letterbox area is filled with wall and floor.
    g.rect(-600, -400, 1600, 730).fill(PALETTE.wall);
    g.rect(-600, 262, 1600, 68).fill({ color: PALETTE.wallShade, alpha: 0.55 });
    g.rect(-600, 262, 1600, 3).fill({ color: 0xffffff, alpha: 0.12 });
    g.rect(-600, 322, 1600, 10).fill(PALETTE.baseboard);
    g.rect(-600, 330, 1600, 400).fill(PALETTE.floor);
    for (const y of [346, 362, 379, 397, 416, 436]) {
      g.rect(-600, y, 1600, 1.5).fill({ color: PALETTE.floorLine, alpha: 0.7 });
    }
    for (let i = 0; i < 18; i++) {
      const x = (i * 97) % 520;
      const row = [346, 362, 379, 397, 416][i % 5]!;
      g.rect(x - 60 + ((i * 31) % 40), row, 1.5, 17).fill({ color: PALETTE.floorLine, alpha: 0.55 });
    }
    c.addChild(g);
  }

  private drawWindow(c: Container): void {
    const { x, y, w, h, inset } = WIN;
    const gx = x + inset;
    const gy = y + inset;
    const gw = w - inset * 2;
    const gh = h - inset * 2;

    this.skyMask.rect(gx, gy, gw, gh).fill(0xffffff);
    this.sky.mask = this.skyMask;
    this.bodies.mask = this.skyMask;

    const frame = new Graphics();
    frame.roundRect(x - 4, y - 4, w + 8, h + 8, 6).fill(PALETTE.windowFrame);
    c.addChild(frame);
    c.addChild(this.skyMask);
    c.addChild(this.sky);
    c.addChild(this.bodies);

    const bars = new Graphics();
    bars.rect(x + w / 2 - 2, gy, 4, gh).fill(PALETTE.windowFrame);
    bars.rect(gx, y + h / 2 - 2, gw, 4).fill(PALETTE.windowFrame);
    // sill
    bars.roundRect(x - 10, y + h + 2, w + 20, 8, 3).fill(PALETTE.windowFrame);
    // curtains
    bars.poly([x - 6, y - 8, x + 24, y - 8, x + 12, y + h + 4, x - 6, y + h + 4]).fill({
      color: PALETTE.curtain,
      alpha: 0.95,
    });
    bars.poly([x + w + 6, y - 8, x + w - 24, y - 8, x + w - 12, y + h + 4, x + w + 6, y + h + 4]).fill({
      color: PALETTE.curtain,
      alpha: 0.95,
    });
    bars.rect(x - 8, y - 12, w + 16, 5).fill(0x8c5a3c);
    c.addChild(bars);
  }

  /** Redraw the window sky for a local hour of the day (only when it visibly changes). */
  setSky(hour: number): void {
    const key = `${Math.round(hour * 12)}`; // every 5 minutes
    if (key === this.lastSkyKey) return;
    this.lastSkyKey = key;
    const sky = skyPalette(hour);
    const { x, y, w, h, inset } = WIN;
    const gx = x + inset;
    const gy = y + inset;
    const gw = w - inset * 2;
    const gh = h - inset * 2;

    this.sky.clear();
    const bands = 10;
    for (let i = 0; i < bands; i++) {
      this.sky
        .rect(gx, gy + (gh / bands) * i, gw, gh / bands + 1)
        .fill(lerpColour(sky.top, sky.bottom, i / (bands - 1)));
    }

    this.bodies.clear();
    if (sky.night > 0.5) {
      for (const [sx, sy, r] of STARS) this.bodies.circle(sx, sy, r).fill({ color: 0xffffff, alpha: sky.night });
    }
    if (sky.sun !== null) {
      const sx = gx + 10 + sky.sun * (gw - 20);
      const sy = gy + gh - 8 - Math.sin(Math.PI * sky.sun) * (gh - 44);
      this.bodies.circle(sx, sy, 17).fill({ color: 0xffe27a, alpha: 0.28 });
      this.bodies.circle(sx, sy, 10).fill(0xffe27a);
    }
    if (sky.moon !== null) {
      const mx = gx + 10 + sky.moon * (gw - 20);
      const my = gy + gh - 8 - Math.sin(Math.PI * sky.moon) * (gh - 44);
      this.bodies.circle(mx, my, 9).fill(0xf4f1d8);
      this.bodies.circle(mx + 4, my - 2, 8).fill(lerpColour(sky.top, sky.bottom, 0.4));
    }

    // Dim the whole room a little at night.
    this.nightOverlay.clear();
    if (sky.night > 0.02) {
      this.nightOverlay.rect(-600, -400, 1600, 900).fill({ color: 0x0a1030, alpha: 0.38 * sky.night });
    }
  }

  private drawPoster(c: Container): void {
    const g = new Graphics();
    g.roundRect(300, 38, 58, 74, 3).fill(PALETTE.posterFrame);
    g.rect(305, 43, 48, 64).fill(0x2a3358);
    g.circle(329, 68, 11).fill(0xffb347);
    g.poly([305, 107, 322, 80, 334, 96, 343, 84, 353, 107]).fill(0x3fae9f);
    g.poly([305, 123, 316, 108, 326, 123]).fill(0x2f8f82);
    c.addChild(g);
  }

  private drawClock(c: Container): void {
    const g = new Graphics();
    g.circle(CLOCK.x, CLOCK.y, CLOCK.r + 3).fill(0x4b3a2e);
    g.circle(CLOCK.x, CLOCK.y, CLOCK.r).fill(0xf6f1e4);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const len = i % 3 === 0 ? 4 : 2;
      g.moveTo(CLOCK.x + Math.sin(a) * (CLOCK.r - 2), CLOCK.y - Math.cos(a) * (CLOCK.r - 2))
        .lineTo(CLOCK.x + Math.sin(a) * (CLOCK.r - 2 - len), CLOCK.y - Math.cos(a) * (CLOCK.r - 2 - len))
        .stroke({ width: 1, color: 0x4b3a2e });
    }
    c.addChild(g);
    c.addChild(this.clockHands);
  }

  /** Move the clock hands to the real time. */
  setClock(now: Date): void {
    const minute = now.getHours() * 60 + now.getMinutes();
    if (minute === this.lastClockMinute) return;
    this.lastClockMinute = minute;
    const m = now.getMinutes();
    const h = (now.getHours() % 12) + m / 60;
    const g = this.clockHands;
    g.clear();
    const hand = (angle: number, len: number, width: number) =>
      g
        .moveTo(CLOCK.x, CLOCK.y)
        .lineTo(CLOCK.x + Math.sin(angle) * len, CLOCK.y - Math.cos(angle) * len)
        .stroke({ width, color: 0x2b2118, cap: 'round' });
    hand((h / 12) * Math.PI * 2, CLOCK.r * 0.5, 2.2);
    hand((m / 60) * Math.PI * 2, CLOCK.r * 0.78, 1.5);
    g.circle(CLOCK.x, CLOCK.y, 1.6).fill(0x2b2118);
  }

  private drawBed(c: Container): void {
    const g = new Graphics();
    // headboard + frame
    g.roundRect(12, 266, 132, 74, 7).fill(PALETTE.bedFrame);
    g.roundRect(18, 272, 120, 8, 4).fill({ color: 0xffffff, alpha: 0.12 });
    // pillow
    g.ellipse(52, 328, 30, 12).fill(PALETTE.pillow);
    g.ellipse(52, 330, 30, 10).fill({ color: 0x000000, alpha: 0.06 });
    // mattress + blanket
    g.roundRect(6, 330, 144, 56, 9).fill(0xe9e3d8);
    g.roundRect(6, 342, 144, 46, 9).fill(PALETTE.blanket);
    g.rect(6, 356, 144, 6).fill(PALETTE.blanketStripe);
    g.rect(6, 372, 144, 4).fill(PALETTE.blanketStripe);
    g.roundRect(6, 342, 144, 8, 4).fill({ color: 0xffffff, alpha: 0.18 });
    // legs
    g.rect(16, 386, 9, 12).fill(PALETTE.bedFrame);
    g.rect(131, 386, 9, 12).fill(PALETTE.bedFrame);
    c.addChild(g);
  }

  private drawRug(c: Container): void {
    const art = ROOM_ART.bedroom;
    const g = new Graphics();
    const cx = (art.deskSlots[0]!.x + art.deskSlots[1]!.x) / 2;
    g.ellipse(cx, 418, 150, 20).fill({ color: PALETTE.rug, alpha: 0.9 });
    g.ellipse(cx, 418, 130, 14).stroke({ width: 2, color: PALETTE.rugStripe, alpha: 0.9 });
    c.addChild(g);
  }
}

/** Draw a desk: top, front drawer panel and legs. `cx` is the centre, `topY` the desktop surface. */
export function drawDesk(g: Graphics, cx: number, topY: number, width: number, floorY: number, alpha = 1): void {
  const left = cx - width / 2;
  g.ellipse(cx, floorY + 2, width / 2 + 8, 7).fill({ color: 0x000000, alpha: 0.18 * alpha });
  g.rect(left + 6, topY + 8, 7, floorY - topY - 8).fill({ color: PALETTE.deskLeg, alpha });
  g.rect(left + width - 13, topY + 8, 7, floorY - topY - 8).fill({ color: PALETTE.deskLeg, alpha });
  g.rect(left + 13, topY + 8, width - 26, 30).fill({ color: PALETTE.deskEdge, alpha });
  g.roundRect(cx - 9, topY + 20, 18, 4, 2).fill({ color: 0xf0d9a8, alpha });
  g.roundRect(left, topY, width, 10, 3).fill({ color: PALETTE.deskTop, alpha });
  g.rect(left, topY + 7, width, 3).fill({ color: PALETTE.deskEdge, alpha });
}
