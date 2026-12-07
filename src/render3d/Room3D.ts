import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Points,
  PointsMaterial,
  Raycaster,
  Scene,
  SRGBColorSpace,
  Sprite,
  SpriteMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Material,
  type Object3D,
} from 'three';
import { ROOMS } from '../data';
import { nextSlotCost, type GameState } from '../engine';
import { money } from '../format';
import { easeOutBack, skyPalette } from '../render/anim';
import type { SceneHandlers, SceneSource } from '../render/Scene';
import { COLOURS3D, ROOM3D } from './assets3d';
import { PrinterModel, bubbleFor } from './PrinterModel';

const R = ROOM3D;

function std(color: number, roughness = 0.8): MeshStandardMaterial {
  return new MeshStandardMaterial({ color, roughness });
}

function box(w: number, h: number, d: number, mat: Material, x = 0, y = 0, z = 0, shadows = true): Mesh {
  const m = new Mesh(new BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = shadows;
  m.receiveShadow = true;
  return m;
}

function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d')!);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const css = (hex: number): string => `#${hex.toString(16).padStart(6, '0')}`;

// ---------------- desks ----------------

type DeskMode = 'none' | 'built' | 'ghost';

class Desk3D {
  readonly group = new Group();
  readonly hitBox: Mesh;
  readonly label: HTMLButtonElement;
  mode: DeskMode = 'none';
  tappable: 'empty' | 'locked' | null = null;
  private readonly solid: MeshStandardMaterial[];
  private appearT: number | null = null;
  private labelText = '';

  constructor(
    readonly index: number,
    overlay: HTMLElement,
    onTap: (kind: 'empty' | 'locked') => void,
  ) {
    const D = R.desk;
    const top = std(COLOURS3D.deskTop, 0.6);
    const body = std(COLOURS3D.deskBody, 0.7);
    const leg = std(COLOURS3D.deskLeg, 0.7);
    const knob = std(COLOURS3D.drawerKnob, 0.4);
    this.solid = [top, body, leg, knob];
    this.group.add(box(D.w, D.top, D.d, top, 0, D.h - D.top / 2, 0));
    const legH = D.h - D.top;
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) this.group.add(box(0.07, legH, 0.07, leg, sx * (D.w / 2 - 0.07), legH / 2, sz * (D.d / 2 - 0.07)));
    // drawer unit on the right
    this.group.add(box(0.46, 0.34, D.d - 0.08, body, D.w / 2 - 0.3, D.h - D.top - 0.17, 0));
    this.group.add(box(0.12, 0.025, 0.03, knob, D.w / 2 - 0.3, D.h - D.top - 0.17, D.d / 2 - 0.02));
    // back rail
    this.group.add(box(D.w - 0.14, 0.1, 0.03, body, 0, D.h - 0.2, -D.d / 2 + 0.06));
    this.group.position.set(R.deskSlots[index]!.x, 0, R.deskSlots[index]!.z);
    this.group.visible = false;

    this.hitBox = new Mesh(new BoxGeometry(D.w, 2.4, D.d + 0.3), new MeshBasicMaterial({ visible: false }));
    this.hitBox.position.y = 1.2;
    this.group.add(this.hitBox);

    this.label = document.createElement('button');
    this.label.className = 'pill3d';
    this.label.style.display = 'none';
    this.label.addEventListener('click', () => {
      if (this.tappable) onTap(this.tappable);
    });
    overlay.appendChild(this.label);
  }

  get animating(): boolean {
    return this.appearT !== null;
  }

  setState(mode: DeskMode, label: string | null, animateIn: boolean): void {
    if (mode !== this.mode) {
      if (mode === 'built' && this.mode !== 'built' && animateIn) this.appearT = 0;
      this.group.visible = mode !== 'none';
      const ghost = mode === 'ghost';
      for (const m of this.solid) {
        m.transparent = ghost;
        m.opacity = ghost ? 0.3 : 1;
        m.depthWrite = !ghost;
      }
      this.group.traverse((o) => {
        if (o instanceof Mesh) o.castShadow = !ghost;
      });
      this.mode = mode;
    }
    this.tappable = label === null ? null : mode === 'ghost' ? 'locked' : 'empty';
    const text = label ?? '';
    if (text !== this.labelText) {
      this.labelText = text;
      this.label.textContent = text;
      this.label.classList.toggle('ghost', mode === 'ghost');
    }
    this.label.style.display = label && mode !== 'none' ? '' : 'none';
  }

  update(dt: number): void {
    if (this.appearT === null) return;
    this.appearT += dt;
    const u = Math.min(1, this.appearT / 0.65);
    const s = 0.4 + 0.6 * easeOutBack(u);
    this.group.scale.set(s, s, s);
    this.group.position.y = (1 - u) * 0.6;
    if (u >= 1) {
      this.appearT = null;
      this.group.scale.set(1, 1, 1);
      this.group.position.y = 0;
    }
  }

  dispose(): void {
    this.label.remove();
  }
}

// ---------------- particles ----------------

interface Particle {
  obj: Object3D;
  vel: Vector3;
  spin: Vector3;
  life: number;
  max: number;
  kind: 'coin' | 'smoke' | 'confetti';
}

// ---------------- the room ----------------

/**
 * The 3D bedroom (trial). Same contract as the 2D RoomScene: reads the game state every frame and
 * never changes it; taps are passed to `handlers`.
 */
export class Room3D {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(R.camera.fov, 1, 0.1, 60);
  private readonly overlay: HTMLDivElement;
  private readonly desks: Desk3D[] = [];
  private readonly printers = new Map<number, PrinterModel>();
  private readonly bubbles = new Map<number, HTMLDivElement>();
  private readonly particles: Particle[] = [];
  private readonly smokeTimers = new Map<number, number>();
  private readonly raycaster = new Raycaster();
  private readonly v = new Vector3();
  private width = 1;
  private height = 1;
  private active = true;
  private raf = 0;
  private last = 0;
  private lastRender = 0;
  private t = 0;
  private started = false;
  private down: { x: number; y: number; time: number } | null = null;

  // lighting + sky
  private readonly sun: DirectionalLight;
  private readonly hemi: HemisphereLight;
  private readonly lamp: PointLight;
  private readonly lampBulb: MeshStandardMaterial;
  private readonly skyGeo: BufferGeometry;
  private readonly sunDisc: Mesh;
  private readonly moonDisc: Mesh;
  private readonly stars: Points;
  private readonly starMat: PointsMaterial;
  private readonly hourHand: Mesh;
  private readonly minuteHand: Mesh;
  private skyKey = '';

  // shared particle resources
  private readonly coinGeo = new CylinderGeometry(0.06, 0.06, 0.018, 16);
  private readonly coinMat = new MeshStandardMaterial({ color: COLOURS3D.coin, roughness: 0.3, metalness: 0.7, emissive: 0x6b4a00, emissiveIntensity: 0.4 });
  private readonly confettiGeo = new PlaneGeometry(0.05, 0.03);

  constructor(
    host: HTMLElement,
    private readonly source: SceneSource,
    private readonly handlers: SceneHandlers,
  ) {
    this.renderer = new WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFSoftShadowMap;
    this.renderer.localClippingEnabled = true;
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.setClearColor(0x1d2230);
    host.appendChild(this.renderer.domElement);

    this.overlay = document.createElement('div');
    this.overlay.className = 'room3d-overlay';
    host.appendChild(this.overlay);

    // ----- lights -----
    this.hemi = new HemisphereLight(0xe8eeff, 0x7a5a40, 1.2);
    this.scene.add(this.hemi);
    this.sun = new DirectionalLight(0xfff1dc, 2.4);
    this.sun.position.set(2.6, 5.2, 4.6);
    this.sun.target.position.set(0.4, 0.6, -1);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    const sc = this.sun.shadow.camera;
    sc.left = -4;
    sc.right = 4;
    sc.top = 4;
    sc.bottom = -3;
    sc.near = 1;
    sc.far = 14;
    this.sun.shadow.bias = -0.0008;
    this.sun.shadow.normalBias = 0.02;
    this.scene.add(this.sun, this.sun.target);

    // ----- room shell -----
    const wallMat = std(COLOURS3D.wall, 0.95);
    const sideMat = std(COLOURS3D.wallSide, 0.95);
    const base = std(COLOURS3D.baseboard, 0.7);
    const floorTex = canvasTexture(512, 512, (c) => {
      c.fillStyle = css(COLOURS3D.floor);
      c.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 8; i++) {
        c.fillStyle = i % 2 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.04)';
        c.fillRect(0, i * 64, 512, 64);
        c.fillStyle = css(COLOURS3D.floorLine);
        c.fillRect(0, i * 64, 512, 3);
        const off = (i * 157) % 512;
        c.fillRect(off, i * 64, 3, 64);
      }
    });
    const floorW = R.halfW * 2;
    const floorD = R.frontZ - R.backZ;
    const floor = box(floorW, 0.1, floorD, new MeshStandardMaterial({ map: floorTex, roughness: 0.75 }), 0, -0.05, (R.frontZ + R.backZ) / 2, false);
    this.scene.add(floor);
    this.scene.add(box(floorW + R.wallT, R.wallH, R.wallT, wallMat, R.wallT / 2 * -1 + 0.0, R.wallH / 2, R.backZ - R.wallT / 2, false));
    this.scene.add(box(R.wallT, R.wallH, floorD + R.wallT, sideMat, -R.halfW - R.wallT / 2, R.wallH / 2, (R.frontZ + R.backZ) / 2 - R.wallT / 2, false));
    this.scene.add(box(floorW, 0.12, 0.03, base, 0, 0.06, R.backZ + 0.015, false));
    this.scene.add(box(0.03, 0.12, floorD, base, -R.halfW + 0.015, 0.06, (R.frontZ + R.backZ) / 2, false));
    // wall top trim (dollhouse cut edge)
    const trim = std(0xf3ecdf, 0.6);
    this.scene.add(box(floorW + R.wallT * 2, 0.06, R.wallT + 0.04, trim, 0, R.wallH, R.backZ - R.wallT / 2, false));
    this.scene.add(box(R.wallT + 0.04, 0.06, floorD + R.wallT, trim, -R.halfW - R.wallT / 2, R.wallH, (R.frontZ + R.backZ) / 2, false));

    // ----- window with a real-time sky -----
    const W = R.window;
    const win = new Group();
    win.position.set(W.x, W.y, R.backZ + 0.005);
    this.skyGeo = new PlaneGeometry(W.w, W.h);
    this.skyGeo.setAttribute('color', new BufferAttribute(new Float32Array(4 * 3), 3));
    win.add(new Mesh(this.skyGeo, new MeshBasicMaterial({ vertexColors: true })));
    this.sunDisc = new Mesh(new CircleGeometry(0.09, 24), new MeshBasicMaterial({ color: 0xffe08a }));
    this.moonDisc = new Mesh(new CircleGeometry(0.07, 24), new MeshBasicMaterial({ color: 0xf2efe0 }));
    this.sunDisc.position.z = this.moonDisc.position.z = 0.002;
    win.add(this.sunDisc, this.moonDisc);
    const starPos = new Float32Array(14 * 3);
    for (let i = 0; i < 14; i++) {
      starPos[i * 3] = ((i * 0.37) % 1) * W.w - W.w / 2;
      starPos[i * 3 + 1] = ((i * 0.61) % 1) * W.h * 0.8 - W.h * 0.3;
      starPos[i * 3 + 2] = 0.003;
    }
    const starGeo = new BufferGeometry();
    starGeo.setAttribute('position', new BufferAttribute(starPos, 3));
    this.starMat = new PointsMaterial({ color: 0xffffff, size: 3, sizeAttenuation: false, transparent: true });
    this.stars = new Points(starGeo, this.starMat);
    win.add(this.stars);
    const frameMat = std(COLOURS3D.windowFrame, 0.5);
    const ft = 0.07;
    win.add(box(W.w + ft * 2, ft, 0.08, frameMat, 0, W.h / 2 + ft / 2, 0.03));
    win.add(box(W.w + ft * 2, ft * 1.6, 0.16, frameMat, 0, -W.h / 2 - ft * 0.8, 0.06));
    for (const sx of [-1, 1]) win.add(box(ft, W.h, 0.08, frameMat, sx * (W.w / 2 + ft / 2), 0, 0.03));
    win.add(box(0.035, W.h, 0.05, frameMat, 0, 0, 0.02));
    win.add(box(W.w, 0.035, 0.05, frameMat, 0, 0.05, 0.02));
    const curtain = std(COLOURS3D.curtain, 0.9);
    for (const sx of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        win.add(box(0.11, W.h + 0.35, 0.05, curtain, sx * (W.w / 2 + 0.1 + k * 0.09), -0.12, 0.12 + (k % 2) * 0.03));
      }
    }
    win.add(box(W.w + 0.8, 0.04, 0.04, std(0x6b4b35, 0.5), 0, W.h / 2 + 0.2, 0.15));
    this.scene.add(win);

    // ----- wall clock with real time -----
    const clock = new Group();
    clock.position.set(R.clock.x, R.clock.y, R.backZ + 0.02);
    const face = new Mesh(new CylinderGeometry(0.2, 0.2, 0.04, 32), std(0xf6f2ea, 0.5));
    face.rotation.x = Math.PI / 2;
    const rim = new Mesh(new CylinderGeometry(0.225, 0.225, 0.035, 32), std(0x3a3f4d, 0.4));
    rim.rotation.x = Math.PI / 2;
    rim.position.z = -0.01;
    clock.add(rim, face);
    const handMat = std(0x2a2f3a, 0.5);
    this.hourHand = new Mesh(new BoxGeometry(0.025, 0.11, 0.01), handMat);
    this.hourHand.geometry.translate(0, 0.045, 0);
    this.minuteHand = new Mesh(new BoxGeometry(0.016, 0.16, 0.01), handMat);
    this.minuteHand.geometry.translate(0, 0.07, 0);
    this.hourHand.position.z = 0.025;
    this.minuteHand.position.z = 0.032;
    clock.add(this.hourHand, this.minuteHand);
    this.scene.add(clock);

    // ----- poster on the left wall -----
    const P = R.poster;
    const posterTex = canvasTexture(256, 340, (c) => {
      c.fillStyle = '#2a3358';
      c.fillRect(0, 0, 256, 340);
      c.fillStyle = '#ffb347';
      c.beginPath();
      c.arc(128, 120, 46, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#3fae9f';
      c.beginPath();
      c.moveTo(0, 340);
      c.lineTo(80, 200);
      c.lineTo(130, 270);
      c.lineTo(180, 215);
      c.lineTo(256, 340);
      c.fill();
    });
    const poster = new Group();
    poster.position.set(-R.halfW + 0.01, P.y, P.z);
    poster.rotation.y = Math.PI / 2;
    poster.add(box(P.w + 0.06, P.h + 0.06, 0.025, std(COLOURS3D.posterFrame, 0.6), 0, 0, 0.012, false));
    const art = new Mesh(new PlaneGeometry(P.w, P.h), new MeshStandardMaterial({ map: posterTex, roughness: 0.8 }));
    art.position.z = 0.027;
    poster.add(art);
    this.scene.add(poster);

    // ----- bed -----
    const B = R.bed;
    const bed = new Group();
    bed.position.set(B.x, 0, B.z);
    const bedFrame = std(COLOURS3D.bedFrame, 0.7);
    bed.add(box(B.w, 0.28, B.l, bedFrame, 0, 0.2, 0));
    bed.add(box(B.w, 0.85, 0.1, bedFrame, 0, 0.42, -B.l / 2 + 0.05));
    for (const sx of [-1, 1]) bed.add(box(0.08, 0.1, 0.08, bedFrame, sx * (B.w / 2 - 0.05), 0.05, B.l / 2 - 0.05));
    bed.add(box(B.w - 0.06, 0.16, B.l - 0.14, std(COLOURS3D.mattress, 0.9), 0, 0.42, 0.04));
    const pillow = box(B.w * 0.7, 0.12, 0.32, std(COLOURS3D.pillow, 0.95), 0, 0.55, -B.l / 2 + 0.3);
    pillow.rotation.x = -0.15;
    bed.add(pillow);
    const blanket = std(COLOURS3D.blanket, 0.95);
    const stripe = std(COLOURS3D.blanketStripe, 0.95);
    bed.add(box(B.w + 0.04, 0.08, B.l * 0.62, blanket, 0, 0.5, B.l * 0.17));
    for (let i = 0; i < 3; i++) bed.add(box(B.w + 0.05, 0.085, 0.07, stripe, 0, 0.5, B.l * 0.0 + i * 0.22 + 0.15));
    this.scene.add(bed);

    // ----- nightstand + lamp (lights up at night) -----
    const ns = new Group();
    ns.position.set(B.x + B.w / 2 + 0.3, 0, R.backZ + 0.3);
    ns.add(box(0.42, 0.5, 0.4, std(COLOURS3D.deskBody, 0.7), 0, 0.25, 0));
    ns.add(box(0.12, 0.03, 0.12, std(0x3a3f4d), 0, 0.515, 0));
    ns.add(box(0.025, 0.28, 0.025, std(0x3a3f4d), 0, 0.66, 0));
    this.lampBulb = new MeshStandardMaterial({ color: 0xfff3d6, emissive: 0xffc677, emissiveIntensity: 0 });
    const shade = new Mesh(new CylinderGeometry(0.09, 0.15, 0.17, 20, 1, true), this.lampBulb);
    shade.position.y = 0.85;
    ns.add(shade);
    this.lamp = new PointLight(0xffc27a, 0, 6, 1.6);
    this.lamp.position.set(0, 0.85, 0.1);
    ns.add(this.lamp);
    this.scene.add(ns);

    // ----- rug + plant -----
    const rugTex = canvasTexture(256, 256, (c) => {
      c.fillStyle = css(COLOURS3D.rug);
      c.beginPath();
      c.arc(128, 128, 126, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = css(COLOURS3D.rugStripe);
      c.lineWidth = 10;
      for (const r of [100, 70]) {
        c.beginPath();
        c.arc(128, 128, r, 0, Math.PI * 2);
        c.stroke();
      }
    });
    const rug = new Mesh(new PlaneGeometry(2, 2), new MeshStandardMaterial({ map: rugTex, transparent: true, roughness: 1 }));
    rug.rotation.x = -Math.PI / 2;
    rug.scale.set(R.rug.rx, R.rug.rz, 1);
    rug.position.set(R.rug.x, 0.004, R.rug.z);
    rug.receiveShadow = true;
    this.scene.add(rug);
    const plant = new Group();
    plant.position.set(2.32, 0, -0.75);
    plant.add(box(0.26, 0.28, 0.26, std(0xd9775a, 0.8), 0, 0.14, 0));
    const leaf = std(0x3f9e5a, 0.8);
    for (let i = 0; i < 5; i++) {
      const l = box(0.08, 0.42, 0.03, leaf, Math.cos(i * 1.3) * 0.05, 0.45, Math.sin(i * 1.3) * 0.05);
      l.rotation.z = Math.cos(i * 1.3) * 0.4;
      l.rotation.x = Math.sin(i * 1.3) * 0.4;
      plant.add(l);
    }
    this.scene.add(plant);

    // ----- desks -----
    R.deskSlots.forEach((_, i) => {
      const desk = new Desk3D(i, this.overlay, (kind) => this.handlers.onDeskTap(kind));
      this.desks.push(desk);
      this.scene.add(desk.group);
    });

    // ----- input -----
    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', this.onDown);
    el.addEventListener('pointerup', this.onUp);

    this.resize(host.clientWidth, host.clientHeight);
    this.setSky(new Date());
    this.loop(performance.now());
  }

  // ---------------- public ----------------

  resize(width: number, height: number): void {
    if (width < 2 || height < 2) return;
    this.width = width;
    this.height = height;
    this.renderer.setSize(width, height, false);
    const cam = this.camera;
    cam.aspect = width / height;
    // Back off until the frame box fits both ways.
    const tanV = Math.tan((cam.fov * Math.PI) / 360);
    const tanH = tanV * cam.aspect;
    const dist = Math.max(R.camera.frameW / 2 / tanH, R.camera.frameH / 2 / tanV);
    const dir = new Vector3(...R.camera.from).normalize();
    const target = new Vector3(...R.camera.target);
    cam.position.copy(target).addScaledVector(dir, dist);
    cam.lookAt(target);
    cam.updateProjectionMatrix();
    this.lastRender = 0;
  }

  setActive(active: boolean): void {
    if (active === this.active) return;
    this.active = active;
    if (active) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.loop);
    } else {
      cancelAnimationFrame(this.raf);
    }
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    const el = this.renderer.domElement;
    el.removeEventListener('pointerdown', this.onDown);
    el.removeEventListener('pointerup', this.onUp);
    for (const p of this.printers.values()) p.dispose();
    for (const d of this.desks) d.dispose();
    this.scene.traverse((o) => {
      if (o instanceof Mesh || o instanceof Points || o instanceof Sprite) {
        o.geometry.dispose();
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          (m as MeshStandardMaterial).map?.dispose();
          m.dispose();
        }
      }
    });
    this.renderer.dispose();
    el.remove();
    this.overlay.remove();
  }

  // ---------------- frame loop ----------------

  private readonly loop = (now: number): void => {
    if (!this.active) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.1, Math.max(0, (now - (this.last || now)) / 1000));
    this.last = now;
    this.t += dt;

    const game = this.source.game();
    this.sync(game);
    const extra = this.source.extraSeconds();
    const highlighted = this.source.highlighted();
    let busy = false;

    game.printers.forEach((p, i) => {
      const model = this.printers.get(p.id);
      const slot = R.deskSlots[i];
      if (!model || !slot) return;
      model.root.position.set(slot.x - 0.12, R.desk.h, slot.z + 0.02);
      model.update(p, { dt, t: this.t, extra, highlight: highlighted.has(p.id) });
      if (p.status !== 'idle' || p.serviceRemaining > 0 || model.isAnimating) busy = true;
      this.updateBubble(p.id, model, bubbleFor(p, extra));
      this.smoke(p.id, p.status === 'failed', model, dt);
    });
    for (const d of this.desks) {
      d.update(dt);
      if (d.animating) busy = true;
    }
    for (const e of this.source.drainEffects()) {
      if (e.kind !== 'collect') continue;
      const model = this.printers.get(e.printerId);
      if (!model) continue;
      model.topWorld(this.v);
      const coins = Math.max(6, Math.min(14, 6 + Math.round(e.amount / 12)));
      for (let i = 0; i < coins; i++) this.spawnCoin(this.v);
      this.floatText(model.bubbleWorld(new Vector3()), `+${money(e.amount)}`);
    }
    this.updateParticles(dt);
    if (this.particles.length > 0) busy = true;

    const date = new Date();
    this.setSky(date);
    this.positionLabels();

    // 60 fps while something moves, ~30 when the room is quiet.
    if (!busy && now - this.lastRender < 32) return;
    this.lastRender = now;
    this.renderer.render(this.scene, this.camera);
  };

  private sync(game: GameState): void {
    const room = ROOMS[game.roomId];
    this.desks.forEach((desk, i) => {
      const hasPrinter = i < game.printers.length;
      if (i < game.slots) desk.setState('built', hasPrinter ? null : '+ Printer', this.started);
      else if (i === game.slots && game.slots < room.slotsMax) desk.setState('ghost', `+ Desk ${money(nextSlotCost(game))}`, false);
      else desk.setState('none', null, false);
    });

    const present = new Set<number>();
    for (const p of game.printers) {
      present.add(p.id);
      if (this.printers.has(p.id)) continue;
      const model = new PrinterModel(p.id, p.modelId);
      model.onUnboxOpen = (pos) => this.confetti(pos);
      if (this.started) model.playUnbox();
      this.printers.set(p.id, model);
      this.scene.add(model.root);
      const bubble = document.createElement('div');
      bubble.className = 'bubble3d';
      this.overlay.appendChild(bubble);
      this.bubbles.set(p.id, bubble);
    }
    for (const [id, model] of this.printers) {
      if (present.has(id)) continue;
      this.scene.remove(model.root);
      model.dispose();
      this.printers.delete(id);
      this.bubbles.get(id)?.remove();
      this.bubbles.delete(id);
    }
    this.started = true;
  }

  // ---------------- sky, lights, clock ----------------

  private setSky(date: Date): void {
    const hour = date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;
    this.minuteHand.rotation.z = -((date.getMinutes() + date.getSeconds() / 60) / 60) * Math.PI * 2;
    this.hourHand.rotation.z = -(((hour % 12) / 12) * Math.PI * 2);
    const key = `${date.getHours()}:${date.getMinutes()}`;
    if (key === this.skyKey) return;
    this.skyKey = key;
    const sky = skyPalette(hour);
    const col = this.skyGeo.getAttribute('color') as BufferAttribute;
    const top = new Color(sky.top);
    const bottom = new Color(sky.bottom);
    col.setXYZ(0, top.r, top.g, top.b);
    col.setXYZ(1, top.r, top.g, top.b);
    col.setXYZ(2, bottom.r, bottom.g, bottom.b);
    col.setXYZ(3, bottom.r, bottom.g, bottom.b);
    col.needsUpdate = true;
    const W = R.window;
    const arc = (u: number, m: Mesh) => m.position.set((u - 0.5) * W.w * 0.8, -W.h * 0.3 + Math.sin(Math.PI * u) * W.h * 0.6, 0.002);
    this.sunDisc.visible = sky.sun !== null;
    if (sky.sun !== null) arc(sky.sun, this.sunDisc);
    this.moonDisc.visible = sky.moon !== null;
    if (sky.moon !== null) arc(sky.moon, this.moonDisc);
    this.starMat.opacity = sky.night;
    this.stars.visible = sky.night > 0.2;

    const n = sky.night;
    this.sun.intensity = 2.4 * (1 - n) + 0.35 * n;
    this.sun.color.set(new Color(0xfff1dc).lerp(new Color(0x8fa6ff), n));
    this.hemi.intensity = 1.2 * (1 - n) + 0.45 * n;
    this.lamp.intensity = n * 4.5;
    this.lampBulb.emissiveIntensity = n * 1.6;
    this.lastRender = 0;
  }

  // ---------------- labels (HTML over the canvas) ----------------

  private project(world: Vector3): { x: number; y: number; visible: boolean } {
    const p = this.v.copy(world).project(this.camera);
    return { x: ((p.x + 1) / 2) * this.width, y: ((1 - p.y) / 2) * this.height, visible: p.z < 1 };
  }

  private updateBubble(id: number, model: PrinterModel, b: { kind: string; text: string }): void {
    const el = this.bubbles.get(id);
    if (!el) return;
    if (el.textContent !== b.text) el.textContent = b.text;
    const cls = `bubble3d ${b.kind}`;
    if (el.className !== cls) el.className = cls;
    el.style.visibility = model.isAnimating ? 'hidden' : '';
    const bob = b.kind === 'done' || b.kind === 'failed' ? Math.sin(this.t * 5) * 3 : 0;
    const s = this.project(model.bubbleWorld(new Vector3()));
    el.style.transform = `translate(-50%, -100%) translate(${s.x.toFixed(1)}px, ${(s.y + bob).toFixed(1)}px)`;
  }

  private positionLabels(): void {
    for (const d of this.desks) {
      if (d.label.style.display === 'none') continue;
      const s = this.project(new Vector3(d.group.position.x - 0.1, R.desk.h + 0.95, d.group.position.z));
      const half = d.label.offsetWidth / 2;
      const x = Math.min(this.width - half - 6, Math.max(half + 6, s.x));
      const bob = Math.sin(this.t * 3) * 2;
      d.label.style.transform = `translate(-50%, -100%) translate(${x.toFixed(1)}px, ${(s.y + bob).toFixed(1)}px)`;
    }
  }

  private floatText(world: Vector3, text: string): void {
    const s = this.project(world);
    const el = document.createElement('div');
    el.className = 'float3d';
    el.textContent = text;
    el.style.left = `${s.x}px`;
    el.style.top = `${s.y - 10}px`;
    this.overlay.appendChild(el);
    setTimeout(() => el.remove(), 1300);
  }

  // ---------------- particles ----------------

  private spawnCoin(at: Vector3): void {
    const m = new Mesh(this.coinGeo, this.coinMat);
    m.position.copy(at);
    m.castShadow = true;
    const a = Math.random() * Math.PI * 2;
    const sp = 0.6 + Math.random() * 0.8;
    this.scene.add(m);
    this.particles.push({
      obj: m,
      vel: new Vector3(Math.cos(a) * sp * 0.6, 2.4 + Math.random() * 1.2, Math.sin(a) * sp * 0.4 + 0.5),
      spin: new Vector3(Math.random() * 10, Math.random() * 6, 0),
      life: 0,
      max: 1.1 + Math.random() * 0.3,
      kind: 'coin',
    });
  }

  private confetti(at: Vector3): void {
    const colours = [0xff8a3d, 0x3ecf8e, 0x4ea8ff, 0xffc83d, 0xff6b9a];
    for (let i = 0; i < 40; i++) {
      const mat = new MeshBasicMaterial({ color: colours[i % colours.length]!, side: DoubleSide, transparent: true });
      const m = new Mesh(this.confettiGeo, mat);
      m.position.copy(at);
      this.scene.add(m);
      const a = Math.random() * Math.PI * 2;
      this.particles.push({
        obj: m,
        vel: new Vector3(Math.cos(a) * (0.6 + Math.random()), 2 + Math.random() * 1.5, Math.sin(a) * (0.6 + Math.random())),
        spin: new Vector3(Math.random() * 12, Math.random() * 12, Math.random() * 12),
        life: 0,
        max: 1.4 + Math.random() * 0.6,
        kind: 'confetti',
      });
    }
  }

  private smoke(id: number, failed: boolean, model: PrinterModel, dt: number): void {
    if (!failed) {
      this.smokeTimers.delete(id);
      return;
    }
    const acc = (this.smokeTimers.get(id) ?? 0) + dt;
    if (acc < 0.3) {
      this.smokeTimers.set(id, acc);
      return;
    }
    this.smokeTimers.set(id, 0);
    const mat = new SpriteMaterial({ color: COLOURS3D.smoke, transparent: true, opacity: 0.55, depthWrite: false });
    const s = new Sprite(mat);
    model.root.localToWorld(s.position.set((Math.random() - 0.5) * 0.2, 0.45, 0.05));
    s.scale.setScalar(0.12);
    this.scene.add(s);
    this.particles.push({ obj: s, vel: new Vector3((Math.random() - 0.5) * 0.1, 0.45, 0.05), spin: new Vector3(), life: 0, max: 1.6, kind: 'smoke' });
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]!;
      p.life += dt;
      const u = p.life / p.max;
      if (p.kind === 'coin') {
        p.vel.y -= 7 * dt;
        p.obj.position.addScaledVector(p.vel, dt);
        if (p.obj.position.y < R.desk.h + 0.02 && p.vel.y < 0) {
          p.obj.position.y = R.desk.h + 0.02;
          p.vel.multiplyScalar(0.4);
          p.vel.y = Math.abs(p.vel.y);
        }
        p.obj.rotation.x += p.spin.x * dt;
        p.obj.rotation.y += p.spin.y * dt;
        p.obj.scale.setScalar(u > 0.75 ? Math.max(0.01, (1 - u) * 4) : 1);
      } else if (p.kind === 'confetti') {
        p.vel.y -= 3.5 * dt;
        p.vel.multiplyScalar(1 - 1.2 * dt);
        p.obj.position.addScaledVector(p.vel, dt);
        p.obj.rotation.x += p.spin.x * dt;
        p.obj.rotation.y += p.spin.y * dt;
        ((p.obj as Mesh).material as MeshBasicMaterial).opacity = 1 - Math.max(0, u - 0.6) * 2.5;
      } else {
        p.obj.position.addScaledVector(p.vel, dt);
        p.obj.scale.setScalar(0.12 + u * 0.35);
        ((p.obj as Sprite).material as SpriteMaterial).opacity = 0.55 * (1 - u);
      }
      if (u >= 1) {
        this.scene.remove(p.obj);
        if (p.kind !== 'coin') ((p.obj as Mesh).material as Material).dispose();
        this.particles.splice(i, 1);
      }
    }
  }

  // ---------------- input ----------------

  private readonly onDown = (e: PointerEvent): void => {
    this.down = { x: e.clientX, y: e.clientY, time: performance.now() };
  };

  private readonly onUp = (e: PointerEvent): void => {
    const d = this.down;
    this.down = null;
    if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12 || performance.now() - d.time > 800) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const targets: Object3D[] = [...[...this.printers.values()].map((p) => p.hitBox)];
    const hitPrinter = this.raycaster.intersectObjects(targets, false)[0];
    if (hitPrinter) {
      for (const [id, model] of this.printers) {
        if (model.hitBox === hitPrinter.object) {
          this.handlers.onPrinterTap(id);
          return;
        }
      }
    }
    const deskHit = this.raycaster.intersectObjects(
      this.desks.filter((dk) => dk.tappable).map((dk) => dk.hitBox),
      false,
    )[0];
    if (deskHit) {
      const desk = this.desks.find((dk) => dk.hitBox === deskHit.object);
      if (desk?.tappable) this.handlers.onDeskTap(desk.tappable);
    }
  };
}
