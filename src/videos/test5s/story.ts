// 5-second (150 frames @ 30 fps) test concept: "Balon Raksasa di Taman"
// A character holds 3 giant balloons, floats into the air, they POP at 3.5 s, and he plops onto the grass.
import { W as FW, H as FH } from "./format";

export const FPS = 30;
export const TOTAL = 150; // 5.00 s
export const D0 = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };

export const LIFT_T = 1.5;
export const POP_T = 3.5;
export const LAND_T = 4.05;

/** Character height y(t) */
export const charYAt = (t: number) => {
  if (t < LIFT_T) return D0;
  if (t < POP_T) {
    const u = smooth((t - LIFT_T) / (POP_T - LIFT_T));
    return D0 + 3.8 * u;
  }
  if (t < LAND_T) {
    const u = clamp01((t - POP_T) / (LAND_T - POP_T));
    return D0 + 3.8 * (1 - u * u);
  }
  return D0;
};

/** Balloon scale (expands 0.6 -> 1.35, then disappears on POP_T) */
export const balloonStateAt = (t: number) => {
  if (t >= POP_T) return { visible: false, scale: 0, y: charYAt(t) + 2.4 };
  const grow = t < LIFT_T ? 0.65 + 0.55 * smooth(t / LIFT_T) : 1.2 + 0.15 * Math.sin((t - LIFT_T) * 14);
  return { visible: true, scale: grow, y: charYAt(t) + 2.35 };
};

export type Light = "day" | "golden";
export type ShotDef = { id: number; a: number; b: number; light: Light; tau: (t: number) => number };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 90, light: "day", tau: (t) => t },     // 0.0 - 3.0 s: holding balloons & floating up
  { id: 2, a: 90, b: TOTAL, light: "day", tau: (t) => t }, // 3.0 - 5.0 s: pop & plop onto grass
];

export const XFADE: Record<number, number> = {};
export const FLASH_AT = -999;

export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => [{ id: shotAt(f).id, alpha: 1 }];

export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mixC = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3,
  look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k,
  roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 48, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mixC(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 20)));
  }
  return cur;
};
const T = (f: number) => f / FPS;
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 25) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });

const CAMS: Record<number, Key[]> = {
  1: [
    {
      f: 0,
      s: (f) => {
        const y = charYAt(T(f));
        return dolly([0.4, 2.0 + y * 0.55, 8.8], [0, 2.2 + y * 0.75, 0], pushK(f, 0, 0.002), { fov: 50, roll: -0.025 });
      },
    },
  ],
  2: [
    {
      f: 90,
      s: (f) => {
        const y = charYAt(T(f));
        return dolly([-0.8, 1.8 + y * 0.65, 8.2], [0, 1.4 + y * 0.7, 0], pushK(f, 90, 0.0025, 0.005, 22), { fov: 48, roll: 0.03 });
      },
    },
    {
      f: 120,
      dur: 16,
      s: (f) => dolly([-0.5, 1.4, 5.4], [0, 1.15, 0], pushK(f, 120, 0.0028), { fov: 44, roll: -0.03 }),
    },
  ],
};

const KICKS: [number, number][] = [[POP_T, 0.85], [LAND_T, 1.0]];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(T(f));
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / (360 * FH / Math.min(FW, FH))) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.004 };
};

export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
  { f: 0, cInf: 8, focus: (f) => [0, charYAt(T(f)) + 1.5, 0] },
  { f: 120, cInf: 12, focus: () => [0, 1.1, 0] },
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
export type Fg = { a: number; b: number; kit: string; pos: V3; s?: number; yaw?: number };
export const FOREGROUND: Fg[] = [];
