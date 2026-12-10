// Cast & 2D effects for the full 73.8 s Goddard & Apollo 11 3D Stickman film.
import * as THREE from "three";
import { Pen, bodyFront, INK, SKINS, fxBurst, fxPuff, fxStars, fxShadow, fxContact, Outfit, Expr, FrontOpts } from "./toon";
import {
  FPS, SHOTS, clamp01, D0, PAD_Y, SCIENTIST_AT, CABBAGE_AT, PRESS_AT, DEMO_AT, APOLLO_AT,
  HOOK_CRASH_T, PRESS_T, IGNITE_T, LIFTOFF_T, STALL_T, CRASH_T, RELIEF_T, APOLLO_IGNITE_T,
  rocketAt, apolloAt,
} from "./story";
import { NOINK } from "./ink";
import { cardShade, blobMaterial, CARD_K } from "./cardshade";

// ---------------- canvas pool ----------------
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

// ---------------- sprite meshes ----------------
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

// ---------------- placements ----------------
export type Place = {
  key: string; draw: (p: Pen) => void; x: number; y: number; z: number;
  scale?: number; mirror?: boolean; yaw?: number; roll?: number; size?: [number, number, number];
};
export type FxPlace = { key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number; flat?: boolean; rot?: number; soft?: boolean };
export type CamInfo = { pos: THREE.Vector3; right: THREE.Vector3; fwd: THREE.Vector3; sun?: THREE.Vector3 };
export type Stage = { places: Place[]; fx: FxPlace[] };

const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 120) => Math.round(v * n) / n;
const tier = (d: number): [number, number, number] =>
  d < 3.2 ? [1800, 3000, 3.0] : d < 6.5 ? [1080, 1800, 1.8] : d < 16 ? [480, 800, 0.8] : d < 45 ? [240, 400, 0.4] : [150, 250, 0.25];

const GODDARD: Outfit = {
  jacket: "#f2efe9",
  pants: "#3b4f7a",
  boots: "#3a2a22",
  hat: "hair",
  hair: "#4a3222",
  skin: SKINS[0],
  buttons: "#c9a24a",
  moustache: "#4a3222",
};
const EDITOR_A: Outfit = {
  jacket: "#2e2a36",
  pants: "#26222e",
  boots: INK,
  hat: "tophat",
  hatCol: "#1e1c24",
  cap: "#c9a24a",
  moustache: "#8a8078",
  skin: SKINS[1],
  build: "stout",
};
const EDITOR_B: Outfit = {
  jacket: "#6b4732",
  pants: "#3b3f52",
  boots: "#2a201a",
  hat: "cap",
  cap: "#4a3b2c",
  moustache: "#3a281e",
  skin: SKINS[2],
};

const SUN = new THREE.Vector3(0.5, 0.75, -0.4).normalize();
const tmp = new THREE.Vector3();
let LNAME: "day" | "golden" = "day";
const sunOf = (root: THREE.Object3D) => {
  let s: THREE.DirectionalLight | null = null;
  root.traverse((o) => { if (!s && o instanceof THREE.DirectionalLight && o.castShadow) s = o; });
  return s as THREE.DirectionalLight | null;
};
const findSun = (cam: CamInfo, out: THREE.Vector3) => {
  if (cam.sun) return out.copy(cam.sun).normalize();
  let best: THREE.DirectionalLight | null = null, err = Infinity;
  for (const r of ROOTS) {
    if (!r.parent) continue;
    const s = sunOf(r);
    if (!s) continue;
    const d = tmp.copy(s.target.position).sub(cam.pos), e = Math.abs(d.dot(cam.right)) / (d.length() || 1);
    if (e < err) { err = e; best = s; }
  }
  return best ? out.copy(best.position).sub(best.target.position).normalize() : out;
};
const light2D = (cam: CamInfo, mirror: boolean) => {
  const sx = SUN.dot(cam.right) * (mirror ? -1 : 1), sy = -SUN.y;
  return Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) * (Math.PI / 4);
};

const LEAD = 2 / FPS;
const LID = [0.5, 1, 1, 0.5];
const lidAt = (t: number, i: number) => {
  const f = Math.round(t * FPS);
  let s = Math.round(-60 * hh(i, 9));
  for (let n = 0; s <= f && n < 400; n++) {
    const k = f - s;
    if (k >= 0 && k < 4) return LID[k];
    s += Math.round(15 + 54 * hh(i * 31 + n, 13));
  }
  return 0;
};
const fkey = (o: object) => JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));
const cue = <T,>(t: number, list: [number, T][]): T => { let e = list[0][1]; for (const [ts, x] of list) if (t >= ts - LEAD) e = x; return e; };

type Who = { i: number; o: Outfit; okey: string };
const person = (cam: CamInfo, who: Who, x: number, y: number, z: number, fo: FrontOpts, scale = 1, roll = 0): Place => {
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / scale;
  const [w, h, k] = tier(d);
  const light = light2D(cam, false), seed = (who.i * 5 + 3) % 7 + 1;
  const f2: FrontOpts = { ...fo, light, seed };
  return { key: `F|${who.okey}|${fkey(f2)}`, x, y, z, scale, mirror: false, roll, draw: (p) => bodyFront(p, who.o, f2), size: [w, h, k] };
};

const CONTACT: Record<"day" | "golden", [number, number, number]> = { day: [0.2, 0.21, 0.33], golden: [0.24, 0.2, 0.33] };
const TAIL: [number, number, number] = [0.42, 0.44, 0.62];
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const blob = (out: Stage, x: number, y: number, z: number, sc = 1, k = 1) => {
  const hl = Math.hypot(SUN.x, SUN.z) || 1, ox = -SUN.x / hl, oz = -SUN.z / hl, rot = Math.atan2(-ox, -oz);
  if (LNAME === "day") {
    const el = Math.asin(Math.min(0.99, Math.max(0.1, SUN.y)));
    const len = Math.min(2.4, Math.max(0.5, 1.6 / Math.tan(el))) * sc, h = len + 0.55 * sc, c = 0.3 * h;
    const tc = hexOf(TAIL, k);
    out.fx.push({ key: `blob|shadow|${tc}`, cw: 128, ch: 256, draw: (p) => fxShadow(p, tc), x: x + ox * c, y: y + 0.018, z: z + oz * c, w: 0.72 * sc, h, flat: true, rot });
  }
  const cc = hexOf(CONTACT[LNAME], k);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p) => fxContact(p, cc), x: x + ox * 0.03 * sc, y: y + 0.022, z: z + oz * 0.03 * sc, w: 0.52 * sc, h: 0.4 * sc, flat: true, rot });
};

const fxSmoke = (p: Pen, t: number) => {
  const a = Math.min(1, 1.5 * (1 - t) ** 0.6);
  for (let i = 0; i < 7; i++) {
    const ang = (i / 7) * Math.PI * 2 + 0.4, d = 40 + 120 * t, r = (70 + 30 * (i % 3)) * (0.6 + 0.6 * t);
    p.ell(250 + d * Math.cos(ang), 260 + d * 0.6 * Math.sin(ang) - 60 * t, r, r * 0.82, `rgba(236,232,226,${a.toFixed(3)})`, 0);
  }
  p.ell(250, 260 - 60 * t, 110 * (0.7 + 0.5 * t), 90 * (0.7 + 0.5 * t), `rgba(250,248,244,${a.toFixed(3)})`, 0);
};

const crashFx = (out: Stage, t: number, t0: number, x: number, y: number, z: number) => {
  if (t < t0 || t >= t0 + 1.3) return;
  const u = q((t - t0) / 1.3, 30);
  if (u < 0.22) {
    const bu = q(u / 0.22, 15);
    out.fx.push({ key: `burst${bu}`, cw: 500, ch: 500, draw: (p) => fxBurst(p, bu, "#ffb84d"), x, y: y + 0.5, z: z + 0.3, w: 3.4, h: 3.4 });
  }
  for (let k = 0; k < 3; k++) {
    const su = q(Math.min(1, u + k * 0.08), 30);
    out.fx.push({ key: `csmoke${su}`, cw: 500, ch: 500, draw: (p) => fxSmoke(p, su), x: x + (k - 1) * (0.9 + 1.4 * u), y: y + 0.5 + 1.1 * u, z: z + 0.3, w: 2.6 + 2.8 * u, h: 2.6 + 2.8 * u, soft: true });
  }
};

export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);

  // Shots 1..4: Pad & Cabbage Patch
  if (id <= 4) {
    const expr = cue<Expr>(t, [
      [0, "grin"],
      [HOOK_CRASH_T, "shock"],
      [5.1, "nervous"],
      [6.4, "grin"],
      [IGNITE_T, "laugh"],
      [STALL_T, "nervous"],
      [26.8, "shock"],
      [CRASH_T, "dazed"],
      [RELIEF_T, "relief_open"],
    ]);
    const arms = cue<FrontOpts["arms"] | undefined>(t, [
      [0, undefined],
      [HOOK_CRASH_T, "up"],
      [6.4, undefined],
      [PRESS_T - 0.15, "point"],
      [LIFTOFF_T, "cheer"],
      [STALL_T, undefined],
      [26.8, "up"],
      [CRASH_T, undefined],
      [RELIEF_T, "shrug"],
    ]);
    const hop = t >= LIFTOFF_T && t < STALL_T ? Math.max(0, Math.sin(t * 10)) * 0.09 : 0;
    const [sx, sy, sz] = SCIENTIST_AT;
    out.places.push(
      person(cam, { i: 1, o: GODDARD, okey: "god" }, sx, sy + hop, sz, {
        mode: "stand", expr, arms, wave: q(Math.sin(t * 10), 20), look: 1, blink: lidAt(t, 1),
      })
    );
    blob(out, sx, sy, sz, 1, hop > 0.02 ? 0.65 : 1);

    if (t >= CRASH_T + 0.15 && t < RELIEF_T) {
      const u = q((t * 1.4) % 1, 30);
      out.fx.push({ key: `stars${u}`, cw: 400, ch: 200, draw: (p) => fxStars(p, u), x: sx, y: sy + 2.25, z: sz + 0.05, w: 0.9, h: 0.45 });
    }

    const r = rocketAt(id, t);
    if ((id === 1 && t < 3.0) || (id === 2 && t >= IGNITE_T) || id === 3) {
      for (let k = 0; k < 3; k++) {
        const u = q((t * 1.8 + k * 0.33) % 1, 30);
        out.fx.push({ key: `smoke${u}`, cw: 500, ch: 500, draw: (p) => fxSmoke(p, u), x: r.x + (k % 2 ? 0.2 : -0.2) * u, y: Math.max(PAD_Y + 0.3, r.y - 0.5 - u * 1.3), z: r.z + 0.1, w: 1.7 + 1.6 * u, h: 1.7 + 1.6 * u, soft: true });
      }
    }
    if (id === 4 && t >= STALL_T && t < STALL_T + 0.6) {
      const u = q((t - STALL_T) / 0.6, 25);
      out.fx.push({ key: `puff${u}`, cw: 400, ch: 400, draw: (p) => fxPuff(p, u), x: r.x, y: r.y - 0.3, z: 0.2, w: 2.2, h: 2.2 });
    }
    crashFx(out, t, HOOK_CRASH_T, CABBAGE_AT[0], D0, CABBAGE_AT[2]);
    crashFx(out, t, CRASH_T, CABBAGE_AT[0], D0, CABBAGE_AT[2]);
  }

  // Shot 5: The New York Times 1920 mockery
  if (id === 5) {
    const gx = PRESS_AT[0] - 1.55;
    out.places.push(person(cam, { i: 1, o: GODDARD, okey: "god" }, gx, D0, 0.3, { mode: "stand", expr: t < 41 ? "nervous" : "pained", arms: t > 41 ? "shrug" : undefined, look: 1, blink: lidAt(t, 1) }));
    blob(out, gx, D0, 0.3);

    const ax = PRESS_AT[0] + 0.85, bx = PRESS_AT[0] + 1.75;
    out.places.push(person(cam, { i: 10, o: EDITOR_A, okey: "eda" }, ax, D0, 0.1, { mode: "stand", expr: "laugh", arms: "point", wave: q(Math.sin(t * 11), 20), look: -1, blink: lidAt(t, 10) }));
    out.places.push(person(cam, { i: 11, o: EDITOR_B, okey: "edb" }, bx, D0, 0.35, { mode: "stand", expr: "grin", arms: "cheer", wave: q(Math.sin(t * 9 + 1), 20), look: -1, blink: lidAt(t, 11) }));
    blob(out, ax, D0, 0.1); blob(out, bx, D0, 0.35);
  }

  // Shot 6: Physics demo beside 3D Earth globe
  if (id === 6) {
    const gx = DEMO_AT[0] - 1.5;
    const expr = cue<Expr>(t, [[46.0, "stern"], [52.0, "grin"], [56.0, "laugh"]]);
    const arms = cue<FrontOpts["arms"] | undefined>(t, [[46.0, "point"], [52.5, "fist"], [56.5, "cheer"]]);
    out.places.push(person(cam, { i: 1, o: GODDARD, okey: "god" }, gx, D0, 0.4, { mode: "stand", expr, arms, wave: q(Math.sin(t * 8), 20), look: 1, blink: lidAt(t, 1) }));
    blob(out, gx, D0, 0.4);

    const dr = rocketAt(6, t);
    for (let k = 0; k < 2; k++) {
      const u = q((t * 2.2 + k * 0.5) % 1, 25);
      out.fx.push({ key: `dsmoke${u}`, cw: 400, ch: 400, draw: (p) => fxSmoke(p, u), x: dr.x, y: dr.y - 0.3, z: dr.z, w: 0.9 + 0.8 * u, h: 0.9 + 0.8 * u, soft: true });
    }
  }

  // Shot 7: Apollo 11 & 1969 correction
  if (id === 7) {
    const gx = APOLLO_AT[0] - 1.2;
    out.places.push(person(cam, { i: 1, o: GODDARD, okey: "god" }, gx, D0, 0.5, { mode: "stand", expr: t > 63 ? "laugh" : "smile", arms: t > 63 ? "cheer" : undefined, wave: q(Math.sin(t * 8), 20), look: 1, blink: lidAt(t, 1) }));
    blob(out, gx, D0, 0.5);

    const ex1 = APOLLO_AT[0] - 3.3, ex2 = APOLLO_AT[0] - 2.3;
    out.places.push(person(cam, { i: 10, o: EDITOR_A, okey: "eda" }, ex1, D0, 0.4, { mode: "stand", expr: "nervous", arms: "shrug", look: 0, blink: lidAt(t, 10) }));
    out.places.push(person(cam, { i: 11, o: EDITOR_B, okey: "edb" }, ex2, D0, 0.55, { mode: "stand", expr: "dazed", look: -1, blink: lidAt(t, 11) }));
    blob(out, ex1, D0, 0.4); blob(out, ex2, D0, 0.55);

    const ap = apolloAt(t);
    if (t >= APOLLO_IGNITE_T) {
      for (let k = 0; k < 4; k++) {
        const u = q((t * 1.6 + k * 0.25) % 1, 30);
        out.fx.push({ key: `asmoke${u}`, cw: 500, ch: 500, draw: (p) => fxSmoke(p, u), x: ap.x + (k - 1.5) * 0.6 * u, y: Math.max(PAD_Y + 0.4, ap.y - 0.6 - u * 1.4), z: ap.z + 0.3, w: 3.0 + 3.2 * u, h: 3.0 + 3.2 * u, soft: true });
      }
    }
  }

  return out;
};
export { FPS };
