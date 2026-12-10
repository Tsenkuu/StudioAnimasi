// Full 73.80 s (2214 frames @ 30 fps) timeline synced to voice/words.json & the SRT transcript.
import { RocketState } from "./rocket";
import { W as FW, H as FH } from "./format";

export const FPS = 30;
export const TOTAL = 2214; // 73.80 s (VO 73.74 s + 0.06 s tail)
export const D0 = 0;
export const PAD_Y = 0.25;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };

// ---------------- stage locations ----------------
export const SCIENTIST_AT: V3 = [-1.85, PAD_Y, 0.55];
export const BUTTON_AT: V3 = [-1.25, PAD_Y, 0.85];
export const CABBAGE_AT: V3 = [3.6, D0, 0.4];

export const PRESS_AT: V3 = [42, D0, 0];        // Shot 5: The New York Times 1920
export const DEMO_AT: V3 = [82, D0, 0];         // Shot 6: Physics explanation (3D Earth globe)
export const EARTH_AT: V3 = [82.8, D0 + 2.35, -0.4];
export const APOLLO_AT: V3 = [125, D0, 0];      // Shot 7: Apollo 11 & 1969 correction

// Key timestamps (seconds, synced to SRT)
export const HOOK_CRASH_T = 4.25;  // "jatuh ke kebun kubis" (4.1..6.1 s)
export const PRESS_T = 12.6;       // "menyalakan roket" (12.8 s)
export const IGNITE_T = 13.0;
export const LIFTOFF_T = 16.4;     // "Roket itu melesat ke langit" (16.7 s)
export const STALL_T = 25.5;       // "bahan bakarnya habis, mesinnya mati" (25.7 s)
export const APOGEE_T = 26.8;      // peak & flip
export const CRASH_T = 29.2;       // "menghantam tanah" (29.5 s)
export const RELIEF_T = 33.4;      // "Untungnya, tidak ada yang terluka" (33.6 s)
export const APOLLO_IGNITE_T = 61.8; // "roket Apollo 11" (62.8 s)
export const APOLLO_LIFT_T = 62.6;

/** Rocket 1 (Goddard's rocket) state */
export const rocketAt = (id: number, t: number): RocketState => {
  // Shot 1 (Hook): quick 2.5 s hop into the cabbage patch!
  if (id === 1) {
    if (t < 1.2) return { x: 0, y: PAD_Y, z: 0, pitch: 0, roll: 0, flame: smooth(t / 0.5) * 0.8 };
    if (t < HOOK_CRASH_T) {
      const u = clamp01((t - 1.2) / (HOOK_CRASH_T - 1.2));
      const x = CABBAGE_AT[0] * u;
      const y = PAD_Y + 4.8 * Math.sin(u * Math.PI);
      const pitch = -u * Math.PI * 0.85;
      return { x, y, z: CABBAGE_AT[2] * u, pitch, roll: 0, flame: u < 0.55 ? 0.9 : 0 };
    }
    const dt = t - HOOK_CRASH_T;
    const sh = dt < 0.4 ? 0.06 * Math.exp(-6 * dt) * Math.sin(dt * 45) : 0;
    return { x: CABBAGE_AT[0], y: D0 + 2.6, z: CABBAGE_AT[2], pitch: -Math.PI + sh, roll: 0, flame: 0 };
  }
  // Shot 2 (Pad): waiting, then ignites at 13.0 s
  if (id === 2) {
    const ign = t >= IGNITE_T ? smooth((t - IGNITE_T) / 0.4) : 0;
    const shake = ign * 0.03 * Math.sin(t * 70);
    return { x: shake, y: PAD_Y, z: 0, pitch: 0, roll: 0, flame: ign * 0.9 };
  }
  // Shot 3 (Sky): climbs to 16 m
  if (id === 3) {
    const u = clamp01((t - LIFTOFF_T) / (STALL_T - LIFTOFF_T));
    const y = PAD_Y + 15.5 * (1 - (1 - u) ** 1.6);
    return { x: 0, y, z: 0, pitch: 0.015 * Math.sin(t * 35), roll: 0, flame: 1.0 };
  }
  // Shot 4 (Crash): stalls, flips, plummets to CRASH_T (29.2 s)
  if (id === 4) {
    if (t < APOGEE_T) {
      const u = clamp01((t - STALL_T) / (APOGEE_T - STALL_T));
      return { x: 0, y: 15.75 + 1.8 * Math.sin(u * Math.PI * 0.5), z: 0, pitch: 0.08 * Math.sin(t * 16), roll: 0, flame: Math.max(0, 1 - u * 2) };
    }
    if (t < CRASH_T) {
      const u = clamp01((t - APOGEE_T) / (CRASH_T - APOGEE_T));
      const x = CABBAGE_AT[0] * u;
      const y = 17.55 - (17.55 - (D0 + 2.7)) * (u * u);
      const pitch = -Math.PI * smooth((t - APOGEE_T) / 0.7);
      return { x, y, z: CABBAGE_AT[2] * u, pitch, roll: 0, flame: 0 };
    }
    const dt = t - CRASH_T;
    const sh = dt < 0.45 ? 0.07 * Math.exp(-6 * dt) * Math.sin(dt * 45) : 0;
    return { x: CABBAGE_AT[0], y: D0 + 2.7, z: CABBAGE_AT[2], pitch: -Math.PI + sh, roll: 0, flame: 0 };
  }
  // Shot 6 (Demo): mini rocket orbiting/pushing off beside Earth globe
  if (id === 6) {
    const dt = t - 46.1;
    const u = clamp01((t - 56.0) / 4.5);
    const orbitA = dt * 0.45 + u * 2.2;
    const rad = 1.9 + u * 2.8;
    return {
      x: EARTH_AT[0] + Math.cos(orbitA) * rad,
      y: EARTH_AT[1] + Math.sin(orbitA) * rad * 0.65,
      z: EARTH_AT[2] + 0.3,
      pitch: -orbitA + Math.PI * 0.1,
      roll: 0,
      flame: t > 49.0 ? 0.9 : 0.35,
      scale: 0.36,
    };
  }
  return { x: 0, y: -50, z: 0, pitch: 0, roll: 0, flame: 0 };
};

/** Apollo 11 Saturn V state (Shot 7) */
export const apolloAt = (t: number): RocketState => {
  if (t < APOLLO_LIFT_T) {
    const ign = t >= APOLLO_IGNITE_T ? smooth((t - APOLLO_IGNITE_T) / 0.5) : 0;
    return { x: APOLLO_AT[0] + 1.8 + ign * 0.03 * Math.sin(t * 60), y: PAD_Y, z: APOLLO_AT[2] - 1.5, pitch: 0, roll: 0, flame: ign, scale: 1.35 };
  }
  const u = Math.max(0, t - APOLLO_LIFT_T);
  return { x: APOLLO_AT[0] + 1.8, y: PAD_Y + 1.8 * (u ** 1.7), z: APOLLO_AT[2] - 1.5, pitch: 0, roll: 0, flame: 1.2, scale: 1.35 };
};

// ---------------- shots ----------------
export type Light = "day" | "golden";
export type Crowd = "hook" | "pad" | "sky" | "crash" | "press" | "demo" | "apollo";
export type ShotDef = { id: number; a: number; b: number; light: Light; crowd: Crowd; tau: (t: number) => number };
const T0 = (t: number) => t;
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 192, light: "day", crowd: "hook", tau: T0 },       // 0.00 - 6.40 s: Hook -> cabbage crash
  { id: 2, a: 192, b: 495, light: "day", crowd: "pad", tau: T0 },      // 6.40 - 16.50 s: 1926 Massachusetts pad
  { id: 3, a: 495, b: 762, light: "day", crowd: "sky", tau: T0 },      // 16.50 - 25.40 s: climb 12.5 m
  { id: 4, a: 762, b: 1074, light: "day", crowd: "crash", tau: T0 },   // 25.40 - 35.80 s: fuel out, 56 m crash, relief
  { id: 5, a: 1074, b: 1383, light: "golden", crowd: "press", tau: T0 }, // 35.80 - 46.10 s: NYT 1920 mockery
  { id: 6, a: 1383, b: 1839, light: "day", crowd: "demo", tau: T0 },   // 46.10 - 61.30 s: physics & 40,000 km/h
  { id: 7, a: 1839, b: TOTAL, light: "golden", crowd: "apollo", tau: T0 }, // 61.30 - 73.80 s: Apollo 11 & 1969 correction
];

export const XFADE: Record<number, number> = { 5: 10, 6: 10, 7: 12 };
export const FLASH_AT = 190; // 4-frame white flash right after hook

export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- camera ----------------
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
const full = (c: Shot): Cam => ({ fov: 46, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mixC(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
const T = (f: number) => f / FPS;
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 30) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });

const CAMS: Record<number, Key[]> = {
  1: [
    { f: 0, s: (f) => dolly([1.4, 2.3, 11.2], [1.2, 2.0, 0], pushK(f, 0, 0.002), { fov: 50, roll: -0.02 }) },
    { f: 118, dur: 24, s: (f) => dolly([3.2, 1.7, 7.6], [3.3, 1.4, 0.4], pushK(f, 118, 0.0025, 0.006, 26), { fov: 44, roll: 0.035 }) },
  ],
  2: [
    { f: 192, s: (f) => dolly([-0.3, 2.2, 10.6], [-0.7, 2.1, 0], pushK(f, 192, 0.0018), { fov: 48, roll: 0.02 }) },
    { f: 365, dur: 26, s: (f) => dolly([-0.6, 2.0, 8.4], [-0.8, 2.0, 0], pushK(f, 365, 0.0022, 0.005, 28), { fov: 46, roll: -0.03 }) },
  ],
  3: [
    {
      f: 495,
      s: (f) => {
        const r = rocketAt(3, T(f));
        return dolly([3.4, 2.2, 12.6], [-0.1, Math.min(14.5, Math.max(3.0, r.y * 0.8 + 1.0)), 0], pushK(f, 495, 0.0018), { fov: 52, roll: -0.025 });
      },
    },
  ],
  4: [
    { f: 762, s: (f) => dolly([2.2, 3.0, 14.0], [1.6, 4.0, 0], pushK(f, 762, 0.0015), { fov: 52, roll: 0.03 }) },
    { f: 865, dur: 22, s: (f) => dolly([3.1, 2.0, 9.6], [3.1, 1.5, 0.3], pushK(f, 865, 0.0022, 0.006, 26), { fov: 50, roll: -0.035 }) },
    { f: 995, cut: true, s: (f) => dolly([-1.0, 1.65, 5.2], [-1.7, 1.55, 0.5], pushK(f, 995, 0.0022), { fov: 42, roll: 0.02 }) },
  ],
  5: [
    { f: 1068, s: (f) => dolly([PRESS_AT[0] + 0.1, 2.1, 11.5], [PRESS_AT[0], 1.7, 0], pushK(f, 1068, 0.002), { fov: 52, roll: -0.025 }) },
    { f: 1230, dur: 24, s: (f) => dolly([PRESS_AT[0] + 0.5, 1.95, 9.2], [PRESS_AT[0] + 0.2, 1.65, 0], pushK(f, 1230, 0.0025, 0.005, 26), { fov: 48, roll: 0.035 }) },
  ],
  6: [
    { f: 1378, s: (f) => dolly([DEMO_AT[0] - 0.1, 2.4, 11.8], [DEMO_AT[0] - 0.1, 2.1, 0], pushK(f, 1378, 0.0018), { fov: 54, roll: 0.02 }) },
    { f: 1675, dur: 24, s: (f) => dolly([DEMO_AT[0] + 0.4, 2.5, 12.6], [DEMO_AT[0] + 0.1, 2.2, 0], pushK(f, 1675, 0.0022, 0.006, 28), { fov: 52, roll: -0.035 }) },
  ],
  7: [
    { f: 1833, s: (f) => dolly([APOLLO_AT[0] + 0.2, 2.4, 12.6], [APOLLO_AT[0] + 0.8, 3.8, -1.0], pushK(f, 1833, 0.0018), { fov: 52, roll: 0.02 }) },
    { f: 2005, cut: true, s: (f) => dolly([APOLLO_AT[0] - 2.6, 1.8, 6.8], [APOLLO_AT[0] - 2.8, 1.65, 0.4], pushK(f, 2005, 0.0024, 0.005, 26), { fov: 44, roll: -0.03 }) },
  ],
};

// impact kicks: hook crash, main crash, apollo ignition
const KICKS: [number, number][] = [[HOOK_CRASH_T, 0.9], [IGNITE_T, 0.35], [CRASH_T, 1.15], [APOLLO_LIFT_T, 0.5]];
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

// ---------------- lens ----------------
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
  { f: 0, cInf: 6 },
  { f: 192, cInf: 8, focus: () => [SCIENTIST_AT[0], PAD_Y + 1.6, SCIENTIST_AT[2]] },
  { f: 495, cInf: 0 },
  { f: 762, cInf: 6 },
  { f: 995, cInf: 12, focus: () => [SCIENTIST_AT[0], PAD_Y + 1.55, SCIENTIST_AT[2]] },
  { f: 1074, cInf: 10, focus: () => [PRESS_AT[0], D0 + 1.6, PRESS_AT[2]] },
  { f: 1383, cInf: 8, focus: () => [DEMO_AT[0], D0 + 1.8, DEMO_AT[2]] },
  { f: 1839, cInf: 0 },
  { f: 2005, cInf: 11, focus: () => [APOLLO_AT[0] - 2.8, D0 + 1.6, APOLLO_AT[2] + 0.4] },
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
export type Fg = { a: number; b: number; kit: string; pos: V3; s?: number; yaw?: number };
export const FOREGROUND: Fg[] = [];
