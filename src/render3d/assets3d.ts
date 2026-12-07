/**
 * 3D asset manifest (trial). All sizes are in metres-ish world units, all colours sRGB hex.
 * Everything is built from simple shapes in code; final models can later replace entries here.
 */
import { PRINTER_BRANDS, PRINTERS, type PartShape, type PrinterModelId } from '../data';
import { hexToNumber } from '../render/assets';

/** The bedroom as a dollhouse cutaway: back wall at z = backZ, left wall at x = −halfW, open front. */
export const ROOM3D = {
  halfW: 2.6,
  backZ: -1.8,
  frontZ: 1.1,
  wallH: 2.7,
  wallT: 0.12,
  /** Where each desk stands (centre of the desk on the floor). */
  deskSlots: [
    { x: 0.15, z: -1.32 },
    { x: 1.72, z: -1.32 },
  ],
  desk: { w: 1.42, d: 0.8, h: 0.76, top: 0.06 },
  bed: { x: -1.88, z: -0.78, w: 1.12, l: 2.0 },
  window: { x: -1.05, y: 1.62, w: 1.1, h: 1.0 },
  clock: { x: 0.95, y: 2.2 },
  poster: { z: -0.2, y: 1.75, w: 0.62, h: 0.82 },
  rug: { x: 0.8, z: 0.15, rx: 1.15, rz: 0.62 },
  /**
   * Camera looks at `target` from direction `from`, backing off until a `frameW × frameH` box
   * around the target fits the screen (works for portrait phones and tablets).
   */
  camera: { fov: 34, from: [0.42, 0.5, 1] as const, target: [0.55, 1.02, -0.95] as const, frameW: 3.55, frameH: 2.75 },
} as const;

export const COLOURS3D = {
  wall: 0x8291b8,
  wallSide: 0x8a98c0,
  baseboard: 0x55618a,
  floor: 0xb88458,
  floorLine: 0x9d6d46,
  rug: 0x3f4c74,
  rugStripe: 0x5c6c98,
  deskTop: 0xdcae73,
  deskBody: 0xb88550,
  deskLeg: 0x8f6336,
  drawerKnob: 0xe9e2d2,
  bedFrame: 0x55447a,
  mattress: 0xf1ece2,
  blanket: 0x3fae9f,
  blanketStripe: 0x2f8f82,
  pillow: 0xfaf6ee,
  windowFrame: 0xf3ecdf,
  curtain: 0xd9667a,
  posterFrame: 0xf5e6c8,
  printerFrame: 0x343b4c,
  printerDark: 0x232836,
  plate: 0x262a35,
  head: 0xd9dee8,
  cardboard: 0xc9954f,
  cardboardDark: 0xa97a3d,
  tape: 0xe8c88a,
  coin: 0xffc83d,
  smoke: 0x9aa3b2,
  good: 0x3ecf8e,
  bad: 0xff5a5a,
  warn: 0xf5a524,
  light: {
    idle: 0x8a93a6,
    printing: 0x3ecf8e,
    done: 0x5ba8ff,
    failed: 0xff4d4d,
    maintenance: 0xf5a524,
  },
} as const;

export interface Printer3DArt {
  scale: number;
  accent: number;
}

export const PRINTER3D: Record<PrinterModelId, Printer3DArt> = {
  nib: { scale: 1.2, accent: hexToNumber(PRINTER_BRANDS[PRINTERS.nib.brand].accent) },
  nibPlus: { scale: 1.32, accent: 0x4ea8ff },
};

/** Printed parts: footprint and height on the bed (before the printer's scale). */
export const PART3D: Record<PartShape, { w: number; d: number; h: number }> = {
  keychain: { w: 0.36, d: 0.05, h: 0.17 },
  organiser: { w: 0.36, d: 0.24, h: 0.19 },
};

/** Printer geometry (Nib at scale 1). */
export const PRINTER_DIMS = {
  baseW: 0.82,
  baseH: 0.12,
  baseD: 0.62,
  plateY: 0.15,
  plateW: 0.6,
  plateD: 0.5,
  postX: 0.37,
  postZ: -0.2,
  postH: 0.9,
  headParkY: 0.62,
  headTravel: 0.2,
  bedTravel: 0.09,
  spoolY: 1.12,
  spoolR: 0.15,
  /** Height above the base where speech bubbles sit. */
  bubbleY: 1.42,
} as const;
