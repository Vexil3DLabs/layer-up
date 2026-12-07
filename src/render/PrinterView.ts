import { Container, Graphics, Rectangle, Text } from 'pixi.js';
import { JOB_TYPES, colourOf, type PrinterModelId } from '../data';
import type { PrinterState } from '../engine/types';
import { duration, money } from '../format';
import {
  clamp01,
  easeOutBack,
  easeOutCubic,
  headX,
  lerp,
  needsMaintenance,
  printElapsed,
  printProgress,
  revealPx,
  spoolAngle,
  visualState,
} from './anim';
import { PALETTE, PART_ART, PRINTER_ART, drawSpaghetti, shade, type PrinterArt } from './assets';

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const UNBOX_SECONDS = 1.5;

export interface PrinterFrameContext {
  /** Seconds since the last frame. */
  dt: number;
  /** Render clock in seconds (only for idle/bounce flourishes, never for print progress). */
  t: number;
  /** Seconds since the engine's last tick, used to smooth progress between ticks. */
  extra: number;
  /** Pulse a ring around this printer: it can take the job the player has selected. */
  highlight: boolean;
}

type BubbleKind = 'idle' | 'time' | 'done' | 'failed' | 'wrench';

const BUBBLE_STYLE: Record<BubbleKind, { bg: number; text: number }> = {
  idle: { bg: 0x2a3042, text: 0xb9c1d1 },
  time: { bg: 0x1b2029, text: 0xffffff },
  done: { bg: PALETTE.good, text: 0x07281a },
  failed: { bg: PALETTE.bad, text: 0xffffff },
  wrench: { bg: PALETTE.warn, text: 0x2b1c00 },
};

/**
 * One printer in the room. Draws every state from GAME_DESIGN §3.2 and reads only engine state.
 * Origin = centre of the printer's base, on the desk surface.
 */
export class PrinterView extends Container {
  readonly printerId: number;
  /** Called once, when the box opens during the unboxing animation. */
  onUnboxOpen: (() => void) | null = null;

  private readonly art: PrinterArt;
  private readonly content = new Container();
  private readonly body = new Graphics();
  private readonly bedC = new Container();
  private readonly plate = new Graphics();
  private readonly partLayer = new Container();
  private readonly halo = new Graphics();
  private readonly partG = new Graphics();
  private readonly partMask = new Graphics();
  private readonly layerLine = new Graphics();
  private readonly spaghetti = new Graphics();
  private readonly rail = new Container();
  private readonly head = new Graphics();
  private readonly spool = new Container();
  private readonly spoolDisc = new Graphics();
  private readonly light = new Graphics();
  private readonly ring = new Graphics();
  private readonly bubble = new Container();
  private readonly bubbleBg = new Graphics();
  private readonly bubbleIcon = new Graphics();
  private readonly bubbleText: Text;
  private readonly box = new Container();
  private readonly flapL = new Graphics();
  private readonly flapR = new Graphics();

  private partKey = '';
  private spaghettiKey = '';
  private spoolColour = -1;
  private lastColour: number;
  private headXCur: number;
  private railYCur: number;
  private bubbleKey = '';
  private unboxT: number | null = null;
  private unboxOpened = false;

  constructor(printerId: number, modelId: PrinterModelId, defaultColour: number) {
    super();
    this.printerId = printerId;
    this.art = PRINTER_ART[modelId];
    this.lastColour = defaultColour;
    this.headXCur = -(this.art.postX - 18);
    this.railYCur = this.art.bedTopY - 40;

    this.bubbleText = new Text({
      text: '',
      style: { fontFamily: FONT, fontSize: 15, fontWeight: '800', fill: 0xffffff },
    });
    this.bubbleText.anchor.set(0.5);

    this.drawStatic();
    this.buildTree();

    this.eventMode = 'static';
    this.cursor = 'pointer';
    this.hitArea = new Rectangle(-62, -178, 124, 190);
  }

  // ---------- construction ----------

  private drawStatic(): void {
    const a = this.art;
    const b = this.body;
    b.roundRect(-a.baseHalfW, -12, a.baseHalfW * 2, 12, 3).fill(PALETTE.printerFrame);
    b.rect(-a.baseHalfW + 3, -4, a.baseHalfW * 2 - 6, 3).fill(a.accent);
    for (const sx of [-1, 1]) {
      b.roundRect(sx * a.postX - 3, a.topBarY, 6, -a.topBarY - 10, 2).fill(PALETTE.printerFrame);
    }
    b.rect(a.spool.x - 2, a.spool.y, 4, 16).fill(PALETTE.printerDark);
    b.roundRect(-a.postX - 6, a.topBarY - 6, a.postX * 2 + 12, 9, 3).fill(a.accent);

    this.plate.roundRect(-a.bedHalfW, 0, a.bedHalfW * 2, 6, 2).fill(PALETTE.bed);
    this.plate.rect(-a.bedHalfW + 2, 0, a.bedHalfW * 2 - 4, 1.5).fill({ color: 0xffffff, alpha: 0.18 });

    // rail (rod across the posts) and head, drawn once and moved
    const rod = new Graphics();
    rod.roundRect(-a.postX + 3, -2, (a.postX - 3) * 2, 4, 2).fill(shade(a.accent, 0.8));
    this.rail.addChild(rod);
    this.head.roundRect(-9, -7, 18, 11, 2).fill(PALETTE.printerFrame);
    this.head.rect(-9, -7, 18, 3).fill(a.accent);
    this.head.roundRect(-6, 4, 12, 8, 1.5).fill(0x39404f);
    this.head.poly([-3, 12, 3, 12, 0, 17]).fill(0xd9a441);
    this.rail.addChild(this.head);

    // spool: coloured disc with hub and spokes (redrawn when the colour changes)
    this.drawSpool(this.lastColour);

    // unboxing box
    const box = new Graphics();
    box.roundRect(-36, -48, 72, 48, 3).fill(0xc9954f);
    box.rect(-36, -14, 72, 14).fill({ color: 0x000000, alpha: 0.12 });
    box.rect(-6, -48, 12, 48).fill(0xe8c88a);
    this.flapL.rect(0, -9, 36, 9).fill(0xd8a35c);
    this.flapL.position.set(-36, -48);
    this.flapR.rect(-36, -9, 36, 9).fill(0xd8a35c);
    this.flapR.position.set(36, -48);
    this.box.addChild(box, this.flapL, this.flapR);
    this.box.visible = false;
  }

  private drawSpool(colour: number): void {
    const { r } = this.art.spool;
    const d = this.spoolDisc;
    d.clear();
    d.circle(0, 0, r).fill(colour);
    d.circle(0, 0, r).stroke({ width: 1.5, color: shade(colour, 0.65) });
    d.circle(0, 0, r * 0.45).fill(0x1f2430);
    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2;
      d.moveTo(0, 0)
        .lineTo(Math.cos(ang) * r * 0.9, Math.sin(ang) * r * 0.9)
        .stroke({ width: 1.6, color: shade(colour, 0.65), alpha: 0.9 });
    }
    d.circle(0, 0, 2).fill(0x8a93a6);
    this.spoolColour = colour;
  }

  private buildTree(): void {
    const a = this.art;
    this.partLayer.addChild(this.halo, this.partG, this.spaghetti, this.layerLine, this.partMask);
    this.partG.mask = this.partMask;
    this.halo.circle(0, -16, 36).fill(0xfff3b0);
    this.halo.visible = false;
    this.bedC.addChild(this.plate, this.partLayer);
    this.bedC.y = a.bedTopY;

    this.spool.position.set(a.spool.x, a.spool.y);
    this.spool.addChild(this.spoolDisc);
    this.light.position.set(a.baseHalfW - 9, -6);

    this.content.scale.set(a.scale);
    this.content.addChild(this.body, this.bedC, this.rail, this.spool, this.light);

    this.bubble.addChild(this.bubbleBg, this.bubbleIcon, this.bubbleText);
    this.ring.visible = false;
    this.addChild(this.ring, this.content, this.box, this.bubble);
  }

  // ---------- public ----------

  /** Play the "new printer arrives in a box" animation. */
  playUnbox(): void {
    this.unboxT = 0;
    this.unboxOpened = false;
    this.box.visible = true;
    this.content.alpha = 0;
  }

  get isAnimating(): boolean {
    return this.unboxT !== null;
  }

  update(p: PrinterState, ctx: PrinterFrameContext): void {
    const a = this.art;
    const vs = visualState(p);
    const worn = needsMaintenance(p);
    const print = p.print;
    const type = print ? JOB_TYPES[print.job.typeId] : null;
    const jobColour = print && type ? colourOf(type.material, print.job.colourId).hex : null;
    if (jobColour !== null) this.lastColour = jobColour;
    if (this.spoolColour !== this.lastColour) this.drawSpool(this.lastColour);

    const elapsed = printElapsed(p, ctx.extra);
    const progress = printProgress(p, ctx.extra);
    const partArt = type ? PART_ART[type.shape] : null;
    const partH = partArt?.height ?? 30;

    // ----- the part on the bed -----
    const showPart = !!type && (p.status === 'printing' || p.status === 'done');
    const showSpaghetti = !!type && p.status === 'failed';
    if (showPart && type && print && jobColour !== null) {
      const key = `${print.job.id}-${jobColour}`;
      if (key !== this.partKey) {
        this.partKey = key;
        this.partG.clear();
        PART_ART[type.shape].draw(this.partG, jobColour);
      }
    }
    if (showSpaghetti && print && jobColour !== null) {
      const key = `${print.job.id}-${print.attempts}-${jobColour}`;
      if (key !== this.spaghettiKey) {
        this.spaghettiKey = key;
        this.spaghetti.clear();
        drawSpaghetti(this.spaghetti, jobColour, this.printerId * 31 + print.attempts);
      }
    }
    this.partG.visible = showPart;
    this.spaghetti.visible = showSpaghetti;

    const reveal = p.status === 'done' ? partH : p.status === 'printing' ? revealPx(progress, partH) : 0;
    if (showPart) {
      this.partMask.clear();
      this.partMask.rect(-40, -reveal, 80, reveal + 1).fill(0xffffff);
    }
    // bright line at the layer being printed
    this.layerLine.clear();
    if (p.status === 'printing' && reveal > 0.5 && reveal < partH - 0.5 && partArt) {
      this.layerLine
        .rect(-partArt.width / 2 - 2, -reveal - 1, partArt.width + 4, 2)
        .fill({ color: 0xffffff, alpha: 0.9 });
    }
    // done: the part glows and bounces
    this.halo.visible = p.status === 'done';
    if (p.status === 'done') {
      this.halo.alpha = 0.16 + 0.12 * Math.sin(ctx.t * 4);
      this.partLayer.y = -Math.abs(Math.sin(ctx.t * 5)) * 3.5;
    } else {
      this.partLayer.y = 0;
    }

    // ----- head, bed, spool -----
    const parkX = -(a.postX - 18);
    let targetX = this.headXCur;
    let targetY = this.railYCur;
    const jitter = worn && vs !== 'servicing' ? Math.sin(ctx.t * 70) * 0.8 : 0;
    if (p.status === 'printing' && vs !== 'servicing') {
      targetX = headX(elapsed, a.headTravel, a.sweepsPerSecond);
      targetY = a.bedTopY - reveal - 17;
      this.headXCur = targetX;
      this.railYCur = targetY;
    } else {
      if (p.status === 'done') {
        targetX = parkX;
        targetY = a.bedTopY - partH - 30;
      } else if (p.status === 'failed') {
        targetY = a.bedTopY - revealPx(progress, partH) - 17;
      } else {
        targetX = parkX;
        targetY = a.bedTopY - 40;
      }
      const k = 1 - Math.exp(-ctx.dt * 9);
      this.headXCur = lerp(this.headXCur, targetX, k);
      this.railYCur = lerp(this.railYCur, targetY, k);
    }
    this.rail.y = this.railYCur;
    this.head.x = this.headXCur;
    this.head.y = jitter;

    const bedTarget = p.status === 'printing' ? Math.sin(elapsed * a.sweepsPerSecond * Math.PI) * a.bedTravel : 0;
    this.bedC.x = p.status === 'printing' ? bedTarget : lerp(this.bedC.x, 0, 1 - Math.exp(-ctx.dt * 8));
    if (p.status === 'printing') this.spool.rotation = spoolAngle(elapsed);

    // ----- status light -----
    let lightColour: number = PALETTE.light.idle;
    let lightAlpha = 0.85;
    if (p.status === 'failed') {
      lightColour = PALETTE.light.failed;
      lightAlpha = Math.sin(ctx.t * 14) > 0 ? 1 : 0.25;
    } else if (p.status === 'done') {
      lightColour = PALETTE.light.done;
      lightAlpha = 1;
    } else if (vs === 'servicing') {
      lightColour = PALETTE.light.maintenance;
      lightAlpha = 0.6 + 0.4 * Math.sin(ctx.t * 8);
    } else if (p.status === 'printing') {
      lightColour = worn ? PALETTE.light.maintenance : PALETTE.light.printing;
      lightAlpha = 0.65 + 0.35 * Math.sin(ctx.t * 6);
    } else if (worn) {
      lightColour = PALETTE.light.maintenance;
      lightAlpha = 1;
    }
    this.light.clear();
    this.light.circle(0, 0, 6).fill({ color: lightColour, alpha: 0.25 * lightAlpha });
    this.light.circle(0, 0, 3.6).fill({ color: lightColour, alpha: lightAlpha });

    // ----- selectable ring -----
    this.ring.visible = ctx.highlight;
    if (ctx.highlight) {
      this.ring.clear();
      this.ring
        .ellipse(0, -62 * a.scale, 60, 80 * a.scale)
        .stroke({ width: 3, color: PALETTE.good, alpha: 0.55 + 0.4 * Math.sin(ctx.t * 7) });
    }

    // ----- bubble -----
    this.updateBubble(p, vs, worn, elapsed, ctx.t);

    // ----- unboxing -----
    this.updateUnbox(ctx.dt);
  }

  // ---------- bubble ----------

  private updateBubble(
    p: PrinterState,
    vs: ReturnType<typeof visualState>,
    worn: boolean,
    elapsed: number,
    t: number,
  ): void {
    let kind: BubbleKind;
    let label: string;
    let wrench = false;
    if (p.status === 'done' && p.print) {
      kind = 'done';
      label = money(p.print.job.payout);
    } else if (p.status === 'failed') {
      kind = 'failed';
      label = 'Failed! Tap';
    } else if (vs === 'servicing') {
      kind = 'wrench';
      label = `${Math.ceil(p.serviceRemaining)}s`;
      wrench = true;
    } else if (p.status === 'printing' && p.print) {
      kind = 'time';
      label = duration(p.print.duration - elapsed);
    } else if (worn) {
      kind = 'wrench';
      label = 'Service';
      wrench = true;
    } else {
      kind = 'idle';
      label = 'z z z';
    }

    const key = `${kind}|${label}|${wrench}`;
    if (key !== this.bubbleKey) {
      this.bubbleKey = key;
      const style = BUBBLE_STYLE[kind];
      this.bubbleText.text = label;
      this.bubbleText.style.fill = style.text;
      this.bubbleText.style.fontSize = kind === 'done' ? 18 : 15;
      const tw = this.bubbleText.width;
      const iconW = wrench ? 20 : 0;
      const w = tw + iconW + 20;
      const h = kind === 'done' ? 30 : 26;
      this.bubbleBg.clear();
      this.bubbleBg.roundRect(-w / 2, -h / 2, w, h, h / 2).fill({ color: style.bg, alpha: kind === 'idle' ? 0.85 : 0.95 });
      this.bubbleBg.poly([-5, h / 2 - 1, 5, h / 2 - 1, 0, h / 2 + 6]).fill({
        color: style.bg,
        alpha: kind === 'idle' ? 0.85 : 0.95,
      });
      this.bubbleText.x = iconW / 2;
      this.bubbleIcon.clear();
      if (wrench) {
        const ix = -w / 2 + 16;
        this.bubbleIcon
          .moveTo(ix - 5, 5)
          .lineTo(ix + 3, -3)
          .stroke({ width: 3.5, color: style.text, cap: 'round' });
        this.bubbleIcon.circle(ix + 4, -4, 4.6).fill(style.text);
        this.bubbleIcon.circle(ix + 5.8, -5.8, 1.9).fill(style.bg);
      }
    }
    const a = this.art;
    const bob = kind === 'done' || kind === 'failed' ? Math.sin(t * 5) * 3 : Math.sin(t * 2) * 1.2;
    this.bubble.position.set(0, -(124 * a.scale) - 22 + bob);
  }

  // ---------- unboxing ----------

  private updateUnbox(dt: number): void {
    if (this.unboxT === null) {
      this.content.scale.set(this.art.scale);
      return;
    }
    this.unboxT += dt;
    const t = this.unboxT;
    const base = this.art.scale;
    if (t < 0.5) {
      // box wobbles
      this.box.rotation = Math.sin(t * 48) * 0.07 * (1 - t / 0.5);
      this.flapL.rotation = 0;
      this.flapR.rotation = 0;
      this.content.alpha = 0;
    } else if (t < 0.8) {
      if (!this.unboxOpened) {
        this.unboxOpened = true;
        this.onUnboxOpen?.();
      }
      const u = easeOutCubic((t - 0.5) / 0.3);
      this.box.rotation = 0;
      this.flapL.rotation = -u * 1.9;
      this.flapR.rotation = u * 1.9;
      this.content.alpha = u;
      this.content.scale.set(base * (0.3 + u * 0.3));
    } else if (t < UNBOX_SECONDS) {
      const u = clamp01((t - 0.8) / (UNBOX_SECONDS - 0.8));
      this.content.alpha = 1;
      this.content.scale.set(base * lerp(0.6, 1, easeOutBack(u)));
      this.box.alpha = 1 - u;
      this.box.scale.set(1 - u * 0.12);
    } else {
      this.unboxT = null;
      this.box.visible = false;
      this.box.alpha = 1;
      this.box.scale.set(1);
      this.content.alpha = 1;
      this.content.scale.set(base);
    }
  }
}
