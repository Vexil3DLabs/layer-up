/**
 * Asset manifest. Milestones 1–4 use shapes drawn in code. In Milestone 5 the final art replaces
 * entries here (sprites instead of drawing functions) without touching game code.
 */
import type { Graphics } from 'pixi.js';
import { PRINTER_BRANDS, PRINTERS, type PartShape, type PrinterModelId, type RoomId } from '../data';

export const WORLD_W = 390;
export const WORLD_H = 440;

export const PALETTE = {
  wall: 0x6f7fa6,
  wallShade: 0x626f94,
  baseboard: 0x4b5679,
  floor: 0xa9784f,
  floorLine: 0x946543,
  rug: 0x3d4a6e,
  rugStripe: 0x56668f,
  deskTop: 0xd2a56b,
  deskEdge: 0xa97a45,
  deskLeg: 0x8a6034,
  bedFrame: 0x4a3b66,
  blanket: 0x3fae9f,
  blanketStripe: 0x2f8f82,
  pillow: 0xf3eee6,
  posterFrame: 0xf5e6c8,
  windowFrame: 0xf0e8d8,
  curtain: 0xd9667a,
  printerFrame: 0x2f3544,
  printerDark: 0x1f2430,
  bed: 0x20242f,
  white: 0xffffff,
  text: 0xffffff,
  good: 0x3ecf8e,
  bad: 0xff6b6b,
  warn: 0xf5a524,
  info: 0x5b8def,
  coin: 0xffc83d,
  coinEdge: 0xd9962a,
  light: {
    idle: 0x8a93a6,
    printing: 0x3ecf8e,
    done: 0x5ba8ff,
    failed: 0xff4d4d,
    maintenance: 0xf5a524,
  },
} as const;

export const hexToNumber = (hex: string): number => parseInt(hex.replace('#', ''), 16);

// ---------- Printers ----------

export interface PrinterArt {
  /** Overall size multiplier. */
  scale: number;
  /** Half width of the base, and x of the two gantry posts. */
  baseHalfW: number;
  postX: number;
  /** y of the top bar (negative = up). */
  topBarY: number;
  bedHalfW: number;
  bedTopY: number;
  /** How far the print head sweeps from the centre, and how fast. */
  headTravel: number;
  sweepsPerSecond: number;
  /** How far the bed slides on a bed-slinger. */
  bedTravel: number;
  accent: number;
  spool: { x: number; y: number; r: number };
}

export const PRINTER_ART: Record<PrinterModelId, PrinterArt> = {
  nib: {
    scale: 0.95,
    baseHalfW: 40,
    postX: 37,
    topBarY: -98,
    bedHalfW: 30,
    bedTopY: -18,
    headTravel: 20,
    sweepsPerSecond: 0.7,
    bedTravel: 5,
    accent: hexToNumber(PRINTER_BRANDS[PRINTERS.nib.brand].accent),
    spool: { x: 22, y: -112, r: 12 },
  },
  nibPlus: {
    scale: 1.08,
    baseHalfW: 42,
    postX: 39,
    topBarY: -98,
    bedHalfW: 33,
    bedTopY: -18,
    headTravel: 22,
    sweepsPerSecond: 0.95,
    bedTravel: 5,
    accent: hexToNumber(PRINTER_BRANDS[PRINTERS.nibPlus.brand].accent),
    spool: { x: 22, y: -112, r: 12 },
  },
};

// ---------- Printed parts (origin = bottom centre of the part, on the bed) ----------

export interface PartArt {
  width: number;
  height: number;
  draw(g: Graphics, colour: number): void;
}

const shade = (colour: number, factor: number): number => {
  const r = Math.round(((colour >> 16) & 255) * factor);
  const g = Math.round(((colour >> 8) & 255) * factor);
  const b = Math.round((colour & 255) * factor);
  return (Math.min(255, r) << 16) | (Math.min(255, g) << 8) | Math.min(255, b);
};
export { shade };

export const PART_ART: Record<PartShape, PartArt> = {
  keychain: {
    width: 40,
    height: 34,
    draw(g, colour) {
      for (const x of [-11, 11]) {
        // ring
        g.circle(x, -29, 4.5).stroke({ width: 2.2, color: 0xcfd5e2 });
        // tag
        g.roundRect(x - 9, -26, 18, 26, 5).fill(colour);
        g.roundRect(x - 9, -26, 18, 26, 5).stroke({ width: 1, color: shade(colour, 0.7) });
        g.circle(x, -19, 3).fill({ color: 0x1d2230, alpha: 0.55 });
        g.rect(x - 6, -10, 12, 2).fill({ color: 0xffffff, alpha: 0.28 });
      }
    },
  },
  organiser: {
    width: 52,
    height: 28,
    draw(g, colour) {
      g.roundRect(-26, -28, 52, 28, 4).fill(colour);
      g.roundRect(-26, -28, 52, 28, 4).stroke({ width: 1, color: shade(colour, 0.7) });
      for (let i = 0; i < 3; i++) {
        g.roundRect(-22 + i * 15, -24, 12, 18, 2).fill({ color: shade(colour, 0.55), alpha: 0.9 });
      }
      g.rect(-26, -4, 52, 2).fill({ color: 0xffffff, alpha: 0.22 });
    },
  },
};

/** A tangled "spaghetti" blob for a failed print. `seed` keeps each printer's blob stable. */
export function drawSpaghetti(g: Graphics, colour: number, seed: number): void {
  let s = (seed * 9301 + 49297) % 233280;
  const rnd = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  for (let i = 0; i < 11; i++) {
    const x0 = (rnd() - 0.5) * 44;
    const y0 = -rnd() * 8;
    g.moveTo(x0, y0)
      .bezierCurveTo(
        x0 + (rnd() - 0.5) * 50,
        y0 - 8 - rnd() * 30,
        x0 + (rnd() - 0.5) * 50,
        y0 - 8 - rnd() * 30,
        x0 + (rnd() - 0.5) * 40,
        y0 - rnd() * 26,
      )
      .stroke({ width: 2.2 + rnd() * 1.2, color: i % 3 === 0 ? shade(colour, 0.8) : colour, cap: 'round' });
  }
}

// ---------- Rooms ----------

export interface RoomArt {
  /** Where each desk (slot) stands: x = centre, y = top of the desk, where the printer sits. */
  deskSlots: Array<{ x: number; y: number }>;
  deskWidth: number;
  /** Floor y where desk legs end. */
  floorY: number;
}

export const ROOM_ART: Record<RoomId, RoomArt> = {
  bedroom: {
    deskSlots: [
      { x: 218, y: 282 },
      { x: 332, y: 282 },
    ],
    deskWidth: 112,
    floorY: 396,
  },
};
