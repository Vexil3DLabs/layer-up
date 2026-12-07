/**
 * Pure animation maths for the room scene. No PixiJS imports, so it can be unit-tested.
 * Everything about a print (progress, head height, part reveal, spool turn) is derived from the
 * engine's print progress, never from separate timers.
 */
import { WEAR } from '../data';
import type { PrinterState } from '../engine/types';

export type VisualState = 'idle' | 'printing' | 'done' | 'failed' | 'servicing';

export function visualState(p: Pick<PrinterState, 'status' | 'serviceRemaining'>): VisualState {
  if (p.serviceRemaining > 0) return 'servicing';
  return p.status;
}

/** Amber light / wrench / jitter: the printer is getting worn. */
export const needsMaintenance = (p: Pick<PrinterState, 'wear'>): boolean => p.wear >= WEAR.WARN_AT;

export const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

/**
 * Seconds of the current attempt already printed, smoothed between engine ticks by `extraSeconds`
 * (time since the last tick). Never runs past the point where the engine will end the print.
 */
export function printElapsed(
  p: Pick<PrinterState, 'status' | 'print'>,
  extraSeconds: number,
): number {
  const pr = p.print;
  if (!pr) return 0;
  if (p.status === 'done') return pr.duration;
  if (p.status === 'failed') return pr.elapsed;
  if (p.status !== 'printing') return 0;
  let e = pr.elapsed + Math.max(0, extraSeconds);
  if (pr.failAt !== null) e = Math.min(e, pr.failAt);
  return Math.min(e, pr.duration);
}

/** 0..1 progress of the current attempt (for a failed print: how far it got before failing). */
export function printProgress(
  p: Pick<PrinterState, 'status' | 'print'>,
  extraSeconds: number,
): number {
  const pr = p.print;
  if (!pr || pr.duration <= 0) return 0;
  return clamp01(printElapsed(p, extraSeconds) / pr.duration);
}

/** 0 → 1 → 0 over each period of 2 input units. */
export function triangle(x: number): number {
  const m = ((x % 2) + 2) % 2;
  return m <= 1 ? m : 2 - m;
}

/** Side-to-side print head position (−halfTravel..+halfTravel), driven by elapsed print time. */
export function headX(elapsedSeconds: number, halfTravel: number, sweepsPerSecond: number): number {
  return (triangle(elapsedSeconds * sweepsPerSecond * 2) * 2 - 1) * halfTravel;
}

/** Pixels of the part that are visible so far (revealed bottom-up as progress rises). */
export const revealPx = (progress: number, partHeight: number): number => clamp01(progress) * partHeight;

export const spoolAngle = (elapsedSeconds: number, radiansPerSecond = 3): number =>
  elapsedSeconds * radiansPerSecond;

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function lerpColour(a: number, b: number, t: number): number {
  const r = Math.round(lerp((a >> 16) & 255, (b >> 16) & 255, t));
  const g = Math.round(lerp((a >> 8) & 255, (b >> 8) & 255, t));
  const bl = Math.round(lerp(a & 255, b & 255, t));
  return (r << 16) | (g << 8) | bl;
}

export function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const x = clamp01(t) - 1;
  return 1 + c3 * x * x * x + c1 * x * x;
}

export const easeOutCubic = (t: number): number => 1 - Math.pow(1 - clamp01(t), 3);

// ---------- Window sky (real-time day/night) ----------

interface SkyKey {
  hour: number;
  top: number;
  bottom: number;
  /** 0 = full daylight, 1 = deep night. Also drives the room's dim overlay. */
  night: number;
}

const SKY_KEYS: SkyKey[] = [
  { hour: 0, top: 0x0b1230, bottom: 0x1d2750, night: 1 },
  { hour: 5, top: 0x0b1230, bottom: 0x1d2750, night: 1 },
  { hour: 6.5, top: 0xff9a76, bottom: 0xffd9a0, night: 0.4 },
  { hour: 8, top: 0x6fc3ff, bottom: 0xcdeeff, night: 0 },
  { hour: 16.5, top: 0x6fc3ff, bottom: 0xcdeeff, night: 0 },
  { hour: 18.5, top: 0xff7a59, bottom: 0xffc27a, night: 0.35 },
  { hour: 20, top: 0x1a2352, bottom: 0x3a3a78, night: 0.8 },
  { hour: 21.5, top: 0x0b1230, bottom: 0x1d2750, night: 1 },
  { hour: 24, top: 0x0b1230, bottom: 0x1d2750, night: 1 },
];

export interface SkyPalette {
  top: number;
  bottom: number;
  night: number;
  /** 0..1 along the sun's arc when the sun is up, otherwise null. */
  sun: number | null;
  /** 0..1 along the moon's arc when the moon is up, otherwise null. */
  moon: number | null;
}

/** Sky colours and sun/moon position for a local hour of the day (0 ≤ hour < 24, fractional). */
export function skyPalette(hour: number): SkyPalette {
  const h = ((hour % 24) + 24) % 24;
  let i = 0;
  while (i < SKY_KEYS.length - 2 && h >= SKY_KEYS[i + 1]!.hour) i++;
  const a = SKY_KEYS[i]!;
  const b = SKY_KEYS[i + 1]!;
  const t = clamp01((h - a.hour) / (b.hour - a.hour));
  const sunT = (h - 6) / 12;
  const moonT = (((h - 18) % 24) + 24) % 24 / 12;
  return {
    top: lerpColour(a.top, b.top, t),
    bottom: lerpColour(a.bottom, b.bottom, t),
    night: lerp(a.night, b.night, t),
    sun: sunT >= 0 && sunT <= 1 ? sunT : null,
    moon: moonT >= 0 && moonT <= 1 ? moonT : null,
  };
}

/** Uniform scale and offset to fit a world of `worldW × worldH` inside a container, centred. */
export function fitWorld(
  containerW: number,
  containerH: number,
  worldW: number,
  worldH: number,
): { scale: number; x: number; y: number } {
  const scale = Math.max(0.01, Math.min(containerW / worldW, containerH / worldH));
  return { scale, x: (containerW - worldW * scale) / 2, y: (containerH - worldH * scale) / 2 };
}
