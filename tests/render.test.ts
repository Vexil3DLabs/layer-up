import { describe, expect, it } from 'vitest';
import {
  createInitialState,
  assignJob,
  type BoardJob,
  type PrinterState,
} from '../src/engine';
import {
  fitWorld,
  headX,
  lerpColour,
  needsMaintenance,
  printProgress,
  revealPx,
  skyPalette,
  triangle,
  visualState,
} from '../src/render/anim';

function printing(): PrinterState {
  const s = createInitialState(1);
  const job: BoardJob = {
    id: 999,
    typeId: 'organiser',
    customer: 'T',
    colourId: 'mint',
    payout: 20,
    expiresAt: 1e9,
  };
  s.board.push(job);
  assignJob(s, job.id, s.printers[0]!.id);
  const p = s.printers[0]!;
  p.print!.failAt = null;
  return p;
}

describe('room scene animation maths', () => {
  it('maps engine state to the printer states the scene draws', () => {
    expect(visualState({ status: 'idle', serviceRemaining: 0 })).toBe('idle');
    expect(visualState({ status: 'printing', serviceRemaining: 0 })).toBe('printing');
    expect(visualState({ status: 'done', serviceRemaining: 0 })).toBe('done');
    expect(visualState({ status: 'failed', serviceRemaining: 0 })).toBe('failed');
    expect(visualState({ status: 'idle', serviceRemaining: 4 })).toBe('servicing');
    expect(needsMaintenance({ wear: 59 })).toBe(false);
    expect(needsMaintenance({ wear: 60 })).toBe(true);
  });

  it('progress comes from the print, smoothed between ticks and never past the end', () => {
    const p = printing(); // 18 s print
    expect(printProgress(p, 0)).toBe(0);
    p.print!.elapsed = 9;
    expect(printProgress(p, 0)).toBeCloseTo(0.5);
    expect(printProgress(p, 0.9)).toBeCloseTo(0.55);
    expect(printProgress(p, 100)).toBe(1);
  });

  it('does not animate past the point where a print will fail', () => {
    const p = printing();
    p.print!.failAt = 6;
    p.print!.elapsed = 5.9;
    expect(printProgress(p, 1)).toBeCloseTo(6 / 18);
  });

  it('a failed print shows how far it got; a done print is complete', () => {
    const p = printing();
    p.status = 'failed';
    p.print!.elapsed = 4.5;
    expect(printProgress(p, 5)).toBeCloseTo(0.25);
    p.status = 'done';
    expect(printProgress(p, 0)).toBe(1);
    p.print = null;
    p.status = 'idle';
    expect(printProgress(p, 0)).toBe(0);
  });

  it('reveals the part bottom-up in proportion to progress', () => {
    expect(revealPx(0, 40)).toBe(0);
    expect(revealPx(0.25, 40)).toBe(10);
    expect(revealPx(1, 40)).toBe(40);
    expect(revealPx(2, 40)).toBe(40);
  });

  it('the head sweeps side to side within its travel', () => {
    for (let t = 0; t < 10; t += 0.13) {
      const x = headX(t, 20, 0.8);
      expect(x).toBeGreaterThanOrEqual(-20 - 1e-9);
      expect(x).toBeLessThanOrEqual(20 + 1e-9);
    }
    expect(triangle(0)).toBe(0);
    expect(triangle(1)).toBe(1);
    expect(triangle(2)).toBe(0);
    expect(triangle(-0.5)).toBeCloseTo(0.5);
  });

  it('the window sky follows the real time of day', () => {
    const noon = skyPalette(12);
    const midnight = skyPalette(0);
    expect(noon.night).toBe(0);
    expect(noon.sun).toBeCloseTo(0.5);
    expect(noon.moon).toBeNull();
    expect(midnight.night).toBe(1);
    expect(midnight.sun).toBeNull();
    expect(midnight.moon).not.toBeNull();
    expect(skyPalette(7).night).toBeGreaterThan(0);
    expect(skyPalette(7).night).toBeLessThan(1);
  });

  it('blends colours and fits the world to the container', () => {
    expect(lerpColour(0x000000, 0xffffff, 0.5)).toBe(0x808080);
    const fit = fitWorld(390, 880, 390, 440);
    expect(fit.scale).toBe(1);
    expect(fit.y).toBeCloseTo(220);
    const narrow = fitWorld(360, 440, 390, 440);
    expect(narrow.scale).toBeCloseTo(360 / 390);
  });
});
