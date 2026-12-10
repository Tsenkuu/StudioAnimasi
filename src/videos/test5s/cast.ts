// Cast & 2D effects for the 5-second "Balon Raksasa di Taman" test concept.
import * as THREE from "three";
import { Pen, bodyFront, SKINS, fxBurst, fxPuff, fxStars, fxShadow, fxContact, Outfit, Expr, FrontOpts } from "./toon";
import { FPS, D0, SHOTS, clamp01, LIFT_T, POP_T, LAND_T, charYAt, balloonStateAt } from "./story";
import { NOINK } from "./ink";
import { cardShade, blobMaterial, CARD_K } from "./cardshade";

type Entry = { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; w: number; h: number };
export type Req = { key: string; w: number; h: number; k: number; draw: (p: Pen) => void; tex?: THREE.CanvasTexture };
const makeEntry = (w: number, h: number): Entry => {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { cv, tex, w, h };
};
export class Pool {
  private live = new Map<string, Entry>();
  private free: Entry[] = [];
  private reqs: Req[] = [];
  req(key: string, w: number, h: number, k: number, draw: (p: Pen) => void) {
    const r: Req = { key: `${w}x${h}|${key}`, w, h, k, draw };
    this.reqs.push(r);
    return r;
  }
  flush() {
    const want = new Map<string, Req[]>();
    for (const r of this.reqs) { const l = want.get(r.key); if (l) l.push(r); else want.set(r.key, [r]); }
    for (const [key, e] of this.live) if (!want.has(key)) { this.live.delete(key); this.free.push(e); }
    for (const [key, rs] of want) {
      let e = this.live.get(key);
      if (!e) {
        const r = rs[0], i = this.free.findIndex((x) => x.w === r.w && x.h === r.h);
        e = i >= 0 ? this.free.splice(i, 1)[0] : makeEntry(r.w, r.h);
        const g = e.cv.getContext("2d")!;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, e.w, e.h); g.setTransform(r.k, 0, 0, r.k, 0, 0);
        r.draw(new Pen(g));
        e.tex.needsUpdate = true;
        this.live.set(key, e);
      }
      for (const r of rs) r.tex = e.tex;
    }
    this.reqs = [];
  }
}

const blank = (() => { const c = document.createElement("canvas"); c.width = c.height = 2; return new THREE.CanvasTexture(c); })();
export const SU = 0.00216;
const BODY = (() => { const g = new THREE.PlaneGeometry(600 * SU, 1000 * SU); g.translate(0, (975 - 500) * SU, 0); return g; })();
const CARD = new THREE.PlaneGeometry(1, 1);
const ROOTS = new Set<THREE.Object3D>();
export class Actor {
  mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry = BODY) {
    this.mat = cardShade(new THREE.MeshLambertMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.mat.alphaToCoverage = false;
    this.dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.customDepthMaterial = this.dmat;
    this.mesh.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = rt ? Math.min(rt.width, rt.height) / 1080 : Math.min(r.domElement.width, r.domElement.height) / 1080; };
    this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.visible = false;
    this.mesh.rotation.order = "YXZ"; this.mesh.renderOrder = 1; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
    ROOTS.add(parent);
  }
  bind() { const t = this.r?.tex; if (t) { this.mat.map = t; this.dmat.map = t; } }
}
export class Fx {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; soft: THREE.MeshBasicMaterial; blob: THREE.MeshBasicMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mat.alphaToCoverage = false;
    this.soft = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.blob = blobMaterial(blank);
    this.mesh = new THREE.Mesh(CARD, this.mat);
    this.mesh.visible = false; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }
  use(soft: boolean) { this.mesh.material = soft ? this.soft : this.mat; }
  bind() {
    const t = this.r?.tex;
    if (!t) return;
    if (this.r!.key.includes("|blob|")) {
      if (t.generateMipmaps) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
      this.blob.map = t; this.mesh.material = this.blob; this.mesh.renderOrder = 0.5;
    } else { this.mat.map = t; this.soft.map = t; this.mesh.renderOrder = 0; }
  }
}

export type Place = { key: string; draw: (p: Pen) => void; x: number; y: number; z: number; scale?: number; mirror?: boolean; yaw?: number; roll?: number; size?: [number, number, number] };
export type FxPlace = { key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number; flat?: boolean; rot?: number; soft?: boolean };
export type CamInfo = { pos: THREE.Vector3; right: THREE.Vector3; fwd: THREE.Vector3; sun?: THREE.Vector3 };
export type Stage = { places: Place[]; fx: FxPlace[] };

const q = (v: number, n = 120) => Math.round(v * n) / n;
const tier = (d: number): [number, number, number] =>
  d < 3.2 ? [1800, 3000, 3.0] : d < 6.5 ? [1080, 1800, 1.8] : d < 16 ? [480, 800, 0.8] : [240, 400, 0.4];

const HERO: Outfit = { jacket: "#f08a2c", pants: "#2f4f9a", boots: "#3a2a22", hat: "cap", cap: "#d63b2b", skin: SKINS[0] };
const SUN = new THREE.Vector3(0.5, 0.75, -0.4).normalize();
const tmp = new THREE.Vector3();
const findSun = (cam: CamInfo, out: THREE.Vector3) => out.copy(cam.sun ?? SUN).normalize();
const light2D = (cam: CamInfo) => Math.round(Math.atan2(-SUN.y, SUN.dot(cam.right)) / (Math.PI / 4)) * (Math.PI / 4);
const fkey = (o: object) => JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));
const cue = <T,>(t: number, list: [number, T][]): T => { let e = list[0][1]; for (const [ts, x] of list) if (t >= ts - 2 / FPS) e = x; return e; };

export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  findSun(cam, SUN);
  const y = charYAt(t);
  const expr = cue<Expr>(t, [[0, "grin"], [LIFT_T, "shock"], [POP_T, "shock"], [LAND_T, "dazed"]]);
  const arms = cue<FrontOpts["arms"] | undefined>(t, [[0, "up"], [LAND_T, "shrug"]]);
  const mode = t >= LAND_T ? "sit" : t >= LIFT_T && t < POP_T ? "march" : "stand";
  const phase = mode === "march" ? q((t * 3.5) % 1, 30) : 0;
  const fo: FrontOpts = { mode, phase, expr, arms, wave: q(Math.sin(t * 12), 20), blink: 0 };
  const [w, h, k] = tier(cam.pos.distanceTo(tmp.set(0, y + 1.2, 0)));
  const f2: FrontOpts = { ...fo, light: light2D(cam), seed: 3 };
  out.places.push({ key: `F|hero|${fkey(f2)}`, x: 0, y, z: 0, scale: 1, draw: (p) => bodyFront(p, HERO, f2), size: [w, h, k] });

  // Contact shadow shrinks as he floats up
  const shScale = Math.max(0.35, 1 - (y - D0) * 0.14);
  out.fx.push({ key: `blob|contact|#333554`, cw: 128, ch: 128, draw: (p) => fxContact(p, "#333554"), x: 0, y: D0 + 0.02, z: 0, w: 0.55 * shScale, h: 0.42 * shScale, flat: true, rot: 0 });

  // Pop burst + puff at POP_T
  if (t >= POP_T && t < POP_T + 0.5) {
    const u = q((t - POP_T) / 0.5, 25);
    const by = balloonStateAt(POP_T - 0.02).y;
    out.fx.push({ key: `burst${u}`, cw: 500, ch: 500, draw: (p) => fxBurst(p, u, "#ffe08a"), x: 0, y: by, z: 0.2, w: 3.2, h: 3.2 });
    out.fx.push({ key: `puff${u}`, cw: 400, ch: 400, draw: (p) => fxPuff(p, u), x: 0, y: by, z: 0.1, w: 2.6, h: 2.6 });
  }

  // Ground impact puff + dizzy stars
  if (t >= LAND_T && t < LAND_T + 0.45) {
    const u = q((t - LAND_T) / 0.45, 25);
    out.fx.push({ key: `lpuff${u}`, cw: 400, ch: 400, draw: (p) => fxPuff(p, u), x: 0, y: D0 + 0.3, z: 0.3, w: 2.0, h: 2.0 });
  }
  if (t >= LAND_T + 0.05) {
    const u = q((t * 1.6) % 1, 30);
    out.fx.push({ key: `stars${u}`, cw: 400, ch: 200, draw: (p) => fxStars(p, u), x: 0, y: D0 + 1.85, z: 0.1, w: 0.9, h: 0.45 });
  }
  return out;
};
export { FPS };
