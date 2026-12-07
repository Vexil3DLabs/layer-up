import {
  BoxGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Path,
  Plane,
  RingGeometry,
  Shape,
  SphereGeometry,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three';
import { JOB_TYPES, colourOf, type PartShape, type PrinterModelId } from '../data';
import type { PrinterState } from '../engine/types';
import {
  clamp01,
  easeOutBack,
  easeOutCubic,
  headX,
  lerp,
  needsMaintenance,
  printElapsed,
  printProgress,
  spoolAngle,
  triangle,
  visualState,
} from '../render/anim';
import { duration, money } from '../format';
import { COLOURS3D, PART3D, PRINTER3D, PRINTER_DIMS as D } from './assets3d';

const UNBOX_SECONDS = 1.6;

export interface Frame3D {
  dt: number;
  t: number;
  extra: number;
  highlight: boolean;
}

function mesh(geo: BufferGeometry, mat: Material, shadows = true): Mesh {
  const m = new Mesh(geo, mat);
  m.castShadow = shadows;
  m.receiveShadow = shadows;
  return m;
}

function box(w: number, h: number, d: number, mat: Material, x = 0, y = 0, z = 0): Mesh {
  const m = mesh(new BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}

/** Part geometry, standing on y = 0, centred on x/z. */
function partGeometries(shape: PartShape): BufferGeometry[] {
  const p = PART3D[shape];
  if (shape === 'organiser') {
    // Open-top box with one divider: an outline with two holes, extruded upwards.
    const s = new Shape();
    s.moveTo(-p.w / 2, -p.d / 2).lineTo(p.w / 2, -p.d / 2).lineTo(p.w / 2, p.d / 2).lineTo(-p.w / 2, p.d / 2);
    const wall = 0.025;
    const mid = 0.04;
    for (const [x0, x1] of [
      [-p.w / 2 + wall, mid - wall / 2],
      [mid + wall / 2, p.w / 2 - wall],
    ] as const) {
      const hole = new Path();
      hole.moveTo(x0, -p.d / 2 + wall).lineTo(x1, -p.d / 2 + wall).lineTo(x1, p.d / 2 - wall).lineTo(x0, p.d / 2 - wall);
      s.holes.push(hole);
    }
    const walls = new ExtrudeGeometry(s, { depth: p.h, bevelEnabled: false });
    walls.rotateX(-Math.PI / 2); // extrude along +y
    const floor = new BoxGeometry(p.w, 0.02, p.d);
    floor.translate(0, 0.01, 0);
    return [walls, floor];
  }
  // Keychain batch: three upright tags, each with a hole for the ring.
  const geos: BufferGeometry[] = [];
  const tw = 0.1;
  for (let i = 0; i < 3; i++) {
    const s = new Shape();
    const r = 0.025;
    s.moveTo(-tw / 2 + r, 0)
      .lineTo(tw / 2 - r, 0)
      .quadraticCurveTo(tw / 2, 0, tw / 2, r)
      .lineTo(tw / 2, p.h - 0.04)
      .quadraticCurveTo(tw / 2, p.h, 0, p.h)
      .quadraticCurveTo(-tw / 2, p.h, -tw / 2, p.h - 0.04)
      .lineTo(-tw / 2, r)
      .quadraticCurveTo(-tw / 2, 0, -tw / 2 + r, 0);
    const hole = new Path();
    hole.absarc(0, p.h - 0.04, 0.016, 0, Math.PI * 2, true);
    s.holes.push(hole);
    const g = new ExtrudeGeometry(s, { depth: p.d, bevelEnabled: false, curveSegments: 10 });
    g.translate((i - 1) * 0.13, 0, -p.d / 2);
    geos.push(g);
  }
  return geos;
}

/** A seeded tangle of filament for the "failed print" spaghetti. */
function spaghettiGeometry(seed: number): TubeGeometry {
  let s = seed * 9301 + 49297;
  const rnd = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  const pts: Vector3[] = [];
  for (let i = 0; i < 26; i++) {
    const a = i * 1.3 + rnd() * 2;
    const r = 0.06 + rnd() * 0.16;
    pts.push(new Vector3(Math.cos(a) * r, 0.01 + rnd() * 0.22, Math.sin(a) * r * 0.75));
  }
  return new TubeGeometry(new CatmullRomCurve3(pts), 220, 0.008, 5, false);
}

/**
 * One printer, drawn in 3D from engine state each frame. Origin = centre of the base on the desk top.
 * Print animation (head, bed, layer height, part reveal) comes only from job progress.
 */
export class PrinterModel {
  readonly root = new Group();
  /** Invisible box used for tap detection. */
  readonly hitBox: Mesh;
  readonly printerId: number;
  onUnboxOpen: ((worldPos: Vector3) => void) | null = null;

  private readonly scale: number;
  private readonly content = new Group();
  private readonly bed = new Group();
  private readonly xBar = new Group();
  private readonly head = new Group();
  private readonly spool = new Group();
  private readonly partHolders = new Map<PartShape, Group>();
  private readonly layerLines = new Map<PartShape, Mesh>();
  private readonly spaghetti: Mesh;
  private readonly light: Mesh;
  private readonly glow: Mesh;
  private readonly ring: Mesh;
  private readonly boxGroup = new Group();
  private readonly flapL = new Group();
  private readonly flapR = new Group();

  private readonly partMat: MeshStandardMaterial;
  private readonly spoolMat: MeshStandardMaterial;
  private readonly spagMat: MeshStandardMaterial;
  private readonly lightMat: MeshStandardMaterial;
  private readonly glowMat: MeshBasicMaterial;
  private readonly ringMat: MeshBasicMaterial;
  private readonly clip = new Plane(new Vector3(0, -1, 0), 0);
  private readonly tmp = new Vector3();
  private readonly owned: Material[] = [];

  private colour = 0xff8a3d;
  private unboxT: number | null = null;
  private unboxOpened = false;
  private failedJobId: number | null = null;

  constructor(printerId: number, modelId: PrinterModelId) {
    this.printerId = printerId;
    const art = PRINTER3D[modelId];
    this.scale = art.scale;

    const frame = new MeshStandardMaterial({ color: COLOURS3D.printerFrame, roughness: 0.55, metalness: 0.2 });
    const dark = new MeshStandardMaterial({ color: COLOURS3D.printerDark, roughness: 0.7 });
    const accent = new MeshStandardMaterial({ color: art.accent, roughness: 0.45 });
    const plate = new MeshStandardMaterial({ color: COLOURS3D.plate, roughness: 0.35, metalness: 0.3 });
    const headMat = new MeshStandardMaterial({ color: COLOURS3D.head, roughness: 0.4 });
    const brass = new MeshStandardMaterial({ color: 0xd9a441, roughness: 0.3, metalness: 0.8 });
    this.partMat = new MeshStandardMaterial({
      color: this.colour,
      roughness: 0.6,
      side: DoubleSide,
      clippingPlanes: [this.clip],
      clipShadows: true,
    });
    this.spoolMat = new MeshStandardMaterial({ color: this.colour, roughness: 0.5 });
    this.spagMat = new MeshStandardMaterial({ color: this.colour, roughness: 0.6 });
    this.lightMat = new MeshStandardMaterial({ color: 0x222222, emissive: COLOURS3D.light.idle, emissiveIntensity: 2 });
    this.glowMat = new MeshBasicMaterial({ color: COLOURS3D.good, transparent: true, opacity: 0, depthWrite: false });
    this.ringMat = new MeshBasicMaterial({ color: COLOURS3D.good, transparent: true, opacity: 0, depthWrite: false, side: DoubleSide });
    const cardboard = new MeshStandardMaterial({ color: COLOURS3D.cardboard, roughness: 0.9 });
    const cardboardDark = new MeshStandardMaterial({ color: COLOURS3D.cardboardDark, roughness: 0.9, side: DoubleSide });
    const tape = new MeshStandardMaterial({ color: COLOURS3D.tape, roughness: 0.6 });
    this.owned.push(frame, dark, accent, plate, headMat, brass, this.partMat, this.spoolMat, this.spagMat, this.lightMat, this.glowMat, this.ringMat, cardboard, cardboardDark, tape);

    // ----- frame -----
    const c = this.content;
    c.add(box(D.baseW, D.baseH, D.baseD, frame, 0, D.baseH / 2, 0));
    c.add(box(D.baseW * 0.98, 0.025, 0.02, accent, 0, D.baseH * 0.55, D.baseD / 2 + 0.005));
    for (const sx of [-1, 1]) c.add(box(0.05, D.postH, 0.06, frame, sx * D.postX, D.baseH + D.postH / 2, D.postZ));
    c.add(box(D.postX * 2 + 0.08, 0.07, 0.08, accent, 0, D.baseH + D.postH + 0.035, D.postZ));
    // screen on the base
    c.add(box(0.14, 0.06, 0.01, dark, -0.24, D.baseH * 0.5, D.baseD / 2 + 0.006));

    // ----- bed (slides front/back) with the part on it -----
    this.bed.add(box(D.plateW, 0.03, D.plateD, plate, 0, D.plateY, 0));
    c.add(this.bed);
    for (const shape of Object.keys(PART3D) as PartShape[]) {
      const holder = new Group();
      holder.position.y = D.plateY + 0.015;
      for (const g of partGeometries(shape)) holder.add(mesh(g, this.partMat));
      const p = PART3D[shape];
      const line = mesh(new BoxGeometry(p.w + 0.03, 0.008, p.d + 0.03), new MeshBasicMaterial({ color: 0xffffff }), false);
      this.owned.push(line.material as Material);
      holder.add(line);
      holder.visible = false;
      this.partHolders.set(shape, holder);
      this.layerLines.set(shape, line);
      this.bed.add(holder);
    }
    this.spaghetti = mesh(spaghettiGeometry(printerId), this.spagMat);
    this.spaghetti.visible = false;
    this.bed.add(this.spaghetti);

    // ----- X bar (moves up) with the head (sweeps left/right) -----
    this.xBar.add(box(D.postX * 2, 0.035, 0.04, frame, 0, 0, D.postZ));
    this.head.add(box(0.16, 0.15, 0.17, headMat, 0, 0.09, -0.02));
    this.head.add(box(0.1, 0.1, 0.012, accent, 0, 0.1, 0.07));
    const nozzle = mesh(new ConeGeometry(0.03, 0.05, 10), brass);
    nozzle.rotation.x = Math.PI;
    nozzle.position.y = 0.0;
    this.head.add(nozzle);
    this.xBar.add(this.head);
    c.add(this.xBar);

    // ----- spool on top -----
    const spoolAxle = D.baseH + D.postH + 0.07 + D.spoolR + 0.01;
    this.spool.position.set(0, spoolAxle, D.postZ);
    const reel = mesh(new CylinderGeometry(D.spoolR * 0.82, D.spoolR * 0.82, 0.08, 24), this.spoolMat);
    reel.rotation.z = Math.PI / 2;
    const flange = new CylinderGeometry(D.spoolR, D.spoolR, 0.012, 24);
    for (const sx of [-1, 1]) {
      const f = mesh(flange, dark);
      f.rotation.z = Math.PI / 2;
      f.position.x = sx * 0.046;
      this.spool.add(f);
    }
    const marker = box(0.1, 0.02, 0.03, dark, 0, D.spoolR * 0.82, 0); // shows the spool turning
    this.spool.add(reel, marker);
    c.add(this.spool);

    // ----- status light -----
    this.light = mesh(new SphereGeometry(0.028, 12, 8), this.lightMat, false);
    this.light.position.set(0.3, D.baseH * 0.55, D.baseD / 2 + 0.01);
    c.add(this.light);

    // ----- done glow + "pick me" ring (on the desk) -----
    this.glow = mesh(new CircleGeometry(0.62, 32), this.glowMat, false);
    this.glow.rotation.x = -Math.PI / 2;
    this.glow.position.y = 0.004;
    this.ring = mesh(new RingGeometry(0.56, 0.64, 40), this.ringMat, false);
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.006;
    this.root.add(this.glow, this.ring);

    // ----- unboxing box -----
    const bw = 0.86;
    const bh = 0.62;
    const bd = 0.66;
    this.boxGroup.add(box(bw, bh, bd, cardboard, 0, bh / 2, 0));
    this.boxGroup.add(box(0.14, bh + 0.002, bd + 0.004, tape, 0, bh / 2, 0));
    for (const [flap, side] of [
      [this.flapL, -1],
      [this.flapR, 1],
    ] as const) {
      flap.position.set((side * bw) / 2, bh, 0);
      const leaf = box(bw / 2, 0.012, bd, cardboardDark, (-side * bw) / 4, 0, 0);
      flap.add(leaf);
      this.boxGroup.add(flap);
    }
    this.boxGroup.visible = false;

    this.content.scale.setScalar(this.scale);
    this.root.add(this.content, this.boxGroup);

    // Generous tap target around the printer.
    this.hitBox = new Mesh(new BoxGeometry(1.15, 1.75, 1.0), new MeshBasicMaterial({ visible: false }));
    this.hitBox.position.y = 0.85;
    this.root.add(this.hitBox);
  }

  get isAnimating(): boolean {
    return this.unboxT !== null;
  }

  /** World position for the speech bubble above the printer. */
  bubbleWorld(out: Vector3): Vector3 {
    return this.root.localToWorld(out.set(0, D.bubbleY * this.scale, 0));
  }

  /** World position just above the part (coins, confetti). */
  topWorld(out: Vector3): Vector3 {
    return this.root.localToWorld(out.set(0, 0.7 * this.scale, 0.1));
  }

  playUnbox(): void {
    this.unboxT = 0;
    this.unboxOpened = false;
    this.boxGroup.visible = true;
    this.content.visible = false;
  }

  private setColour(hex: number): void {
    if (hex === this.colour) return;
    this.colour = hex;
    this.partMat.color.setHex(hex);
    this.spoolMat.color.setHex(hex);
    this.spagMat.color.setHex(hex);
  }

  update(p: PrinterState, f: Frame3D): void {
    const vs = visualState(p);
    const worn = needsMaintenance(p);
    const print = p.print;
    const type = print ? JOB_TYPES[print.job.typeId] : null;
    if (print && type) this.setColour(colourOf(type.material, print.job.colourId).hex);

    const elapsed = printElapsed(p, f.extra);
    const progress = printProgress(p, f.extra);

    // ----- part on the bed -----
    const shape = type?.shape ?? null;
    for (const [s, holder] of this.partHolders) holder.visible = s === shape && print !== null;
    const partH = shape ? PART3D[shape].h : 0;
    const shown = p.status === 'done' ? 1 : progress;

    // ----- motion -----
    const printing = vs === 'printing';
    const sweep = printing ? headX(elapsed, D.headTravel, 1.1) : -D.headTravel - 0.04;
    this.head.position.x = sweep;
    this.bed.position.z = printing ? (triangle(elapsed * 0.55) * 2 - 1) * D.bedTravel : 0;
    const nozzleY = D.plateY + 0.015 + partH * shown + 0.03;
    this.xBar.position.y = printing ? nozzleY : D.headParkY + (vs === 'servicing' ? 0.12 : 0);
    if (printing) this.spool.rotation.x = -spoolAngle(elapsed, 4);

    // ----- reveal: a clipping plane at the current layer height (world space) -----
    if (shape) {
      const holder = this.partHolders.get(shape)!;
      this.root.updateWorldMatrix(true, true);
      holder.getWorldPosition(this.tmp);
      const worldScale = this.content.scale.y * this.root.scale.y;
      const cut = p.status === 'done' ? 1e6 : this.tmp.y + partH * shown * worldScale + 0.0005;
      this.clip.constant = cut;
      const line = this.layerLines.get(shape)!;
      line.visible = printing;
      line.position.y = partH * shown;
    }

    // ----- failure: spaghetti at the height it failed -----
    const failed = p.status === 'failed';
    this.spaghetti.visible = failed;
    if (failed) {
      this.spaghetti.position.y = D.plateY + 0.015 + partH * shown;
      if (print && this.failedJobId !== print.job.id) {
        this.failedJobId = print.job.id;
        this.spaghetti.rotation.y = (print.job.id % 7) * 0.9;
      }
    }

    // ----- done: glow, bounce, shiny part -----
    const done = p.status === 'done';
    this.glowMat.opacity = done ? 0.18 + 0.12 * Math.sin(f.t * 5) : 0;
    this.glow.visible = done;
    this.partMat.emissive.setHex(done ? this.colour : 0x000000);
    this.partMat.emissiveIntensity = done ? 0.25 + 0.15 * Math.sin(f.t * 5) : 0;
    const bounce = done ? Math.abs(Math.sin(f.t * 4)) * 0.035 : 0;

    // ----- worn: shake while printing -----
    const jitter = worn && printing ? Math.sin(f.t * 47) * 0.006 : 0;
    if (this.unboxT === null) this.content.position.set(jitter, bounce, 0);

    // ----- status light -----
    let lightCol: number = COLOURS3D.light.idle;
    let blink = 1;
    if (vs === 'servicing') {
      lightCol = COLOURS3D.light.maintenance;
      blink = triangle(f.t * 2);
    } else if (failed) {
      lightCol = COLOURS3D.light.failed;
      blink = f.t % 0.8 < 0.45 ? 1 : 0.15;
    } else if (done) lightCol = COLOURS3D.light.done;
    else if (worn) lightCol = COLOURS3D.light.maintenance;
    else if (printing) lightCol = COLOURS3D.light.printing;
    this.lightMat.emissive.setHex(lightCol);
    this.lightMat.emissiveIntensity = 0.4 + 2.2 * blink;

    // ----- "tap me" ring when the selected job can go here -----
    this.ring.visible = f.highlight;
    this.ringMat.opacity = f.highlight ? 0.55 + 0.4 * Math.sin(f.t * 7) : 0;

    this.updateUnbox(f.dt);
  }

  private updateUnbox(dt: number): void {
    if (this.unboxT === null) return;
    this.unboxT += dt;
    const t = this.unboxT;
    if (t < 0.55) {
      this.boxGroup.rotation.z = Math.sin(t * 40) * 0.06 * (1 - t / 0.55);
      this.boxGroup.position.y = Math.abs(Math.sin(t * 20)) * 0.03;
    } else if (t < 0.9) {
      if (!this.unboxOpened) {
        this.unboxOpened = true;
        this.boxGroup.rotation.z = 0;
        this.boxGroup.position.y = 0;
        this.onUnboxOpen?.(this.topWorld(new Vector3()));
      }
      const u = easeOutCubic((t - 0.55) / 0.35);
      this.flapL.rotation.z = u * 2.2;
      this.flapR.rotation.z = -u * 2.2;
      this.content.visible = true;
      this.content.scale.setScalar(this.scale * lerp(0.2, 0.55, u));
      this.content.position.y = 0.62 * u;
    } else if (t < UNBOX_SECONDS) {
      const u = clamp01((t - 0.9) / (UNBOX_SECONDS - 0.9));
      this.content.scale.setScalar(this.scale * lerp(0.55, 1, easeOutBack(u)));
      this.content.position.y = 0.62 * (1 - easeOutCubic(u));
      this.boxGroup.scale.setScalar(1 - u * 0.9);
    } else {
      this.unboxT = null;
      this.boxGroup.visible = false;
      this.boxGroup.scale.setScalar(1);
      this.content.visible = true;
      this.content.scale.setScalar(this.scale);
      this.content.position.set(0, 0, 0);
    }
  }

  dispose(): void {
    this.root.traverse((o) => {
      if (o instanceof Mesh) o.geometry.dispose();
    });
    for (const m of this.owned) m.dispose();
    (this.hitBox.material as Material).dispose();
  }
}

/** Speech bubble for a printer (same wording as the 2D scene). */
export function bubbleFor(p: PrinterState, extra: number): { kind: string; text: string } {
  const vs = visualState(p);
  if (p.status === 'done' && p.print) return { kind: 'done', text: money(p.print.job.payout) };
  if (p.status === 'failed') return { kind: 'failed', text: 'Failed! Tap' };
  if (vs === 'servicing') return { kind: 'wrench', text: `🔧 ${Math.ceil(p.serviceRemaining)}s` };
  if (p.status === 'printing' && p.print) {
    return { kind: 'time', text: duration(p.print.duration - printElapsed(p, extra)) };
  }
  if (needsMaintenance(p)) return { kind: 'wrench', text: '🔧 Service' };
  return { kind: 'idle', text: 'z z z' };
}
