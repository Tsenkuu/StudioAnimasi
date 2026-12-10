// 3D world for the full 73.8 s Goddard & Apollo 11 film:
// 1) Launch pad + cabbage patch (x = 0)
// 2) The Times press stand + newspaper board (x = 42)
// 3) Physics demo with 3D Earth globe (x = 82)
// 4) Apollo 11 pad + 1969 correction board (x = 125)
import * as THREE from "three";
import { Batch, boxGeo, V, lam, Kit, prop, house } from "./build";
import { ctex, grassHD, stoneHD, cloudHD } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage } from "./cast";
import { Rocket } from "./rocket";
import { FPS, D0, PAD_Y, BUTTON_AT, CABBAGE_AT, PRESS_AT, EARTH_AT, APOLLO_AT, SHOTS, camAt, rocketAt, apolloAt, V3, ShotDef } from "./story";

export const loadKit = () => Promise.resolve({} as Kit);

const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});

const paperTex = (title: string, sub: string) => ctex("paper_" + title, 512, 640, (g) => {
  g.fillStyle = "#efe6d0"; g.fillRect(0, 0, 512, 640);
  g.strokeStyle = "#2b2622"; g.lineWidth = 8; g.strokeRect(16, 16, 480, 608);
  g.fillStyle = "#221e1b"; g.font = "bold 46px Georgia, serif"; g.textAlign = "center";
  g.fillText(title, 256, 86);
  g.fillRect(36, 108, 440, 6);
  g.font = "bold 30px Georgia, serif";
  g.fillText(sub, 256, 162);
  g.fillStyle = "#5c5349";
  for (let y = 210; y < 580; y += 34) {
    g.fillRect(42, y, 200, 14);
    g.fillRect(268, y, 200, 14);
  }
});

const SUN_SHOT: Record<number, { az?: number; el?: number }> = { 3: { az: 135, el: 44 }, 5: { az: 140, el: 16 }, 7: { az: 145, el: 16 } };

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight;
  private sun: THREE.DirectionalLight;
  private sky: THREE.Mesh;
  private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 40, 420);
  private sunDisc: THREE.Sprite;
  private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private rocket = new Rocket(false);
  private apollo = new Rocket(true);
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4();
  private v = new THREE.Vector3();
  private sph = new THREE.Sphere();

  constructor(_kit: Kit) {
    const R = this.root;
    // ---- sky + light ----
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: {
        c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() },
      },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);

    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, depthTest: true, transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }

    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    R.add(this.hemi, this.sun, this.sun.target);

    this.cloudMaps = {
      day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)),
      golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)),
    };
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + 0.25;
      const close = i >= 12;
      const d = close ? 95 + (i - 12) * 18 : 460 + (i % 3) * 55;
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1),
        new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false })
      );
      const w = close ? 28 + (i % 3) * 8 : 120 + (i % 4) * 28;
      m.position.set(close ? (i - 14) * 24 : Math.cos(a) * d, close ? 22 + (i - 12) * 6 : 95 + (i % 4) * 32, close ? -65 - (i - 12) * 12 : Math.sin(a) * d);
      m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK);
      this.clouds.push(m);
      R.add(m);
    }

    // ---- ground & sets ----
    const b = new Batch();
    const grass = lam("grassHD", () => ({ map: grassHD() }));
    const wood = lam("padWood", () => ({ color: "#b36d38" }));
    const steel = lam("padSteel", () => ({ color: "#4e5566" }));
    const yellow = lam("padWarn", () => ({ color: "#e8bc4c" }));
    const redBtn = lam("btnRed", () => ({ color: "#d63b2b" }));
    const hillMat = lam("hillMat", () => ({ color: "#689f48" }));
    const soilMat = lam("soilMat", () => ({ color: "#7a5234" }));
    const cabMat = lam("cabMat", () => ({ color: "#6bc24a" }));
    const pathMat = lam("pathStone", () => ({ map: stoneHD("pathStone", ["#c9bcaa", "#bfb19f", "#d1c5b4", "#b8aa97"], "#958776") }));

    b.add(quadUp(-400, 600, -400, 400, 250, 200), grass);

    for (const [hx, hz, rx, ry, rz] of [
      [-40, -140, 85, 16, 45],
      [60, -155, 95, 20, 50],
      [140, -150, 90, 18, 48],
    ]) {
      b.add(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(rx, ry, rz), hillMat, new THREE.Matrix4().makeTranslation(hx, D0 - 0.5, hz));
    }

    // Area 1: Launch pad + button + cabbage patch
    b.add(boxGeo(V(-2.4, D0, -2.2), V(2.4, PAD_Y, 2.2)), wood);
    b.add(boxGeo(V(-1.1, PAD_Y, -1.1), V(1.1, PAD_Y + 0.06, 1.1)), steel);
    for (const [bx, bz] of [[-2.1, -1.9], [2.1, -1.9], [-2.1, 1.9], [2.1, 1.9]]) {
      b.add(new THREE.CylinderGeometry(0.11, 0.13, 0.45, 10).translate(bx, PAD_Y + 0.225, bz), yellow);
    }
    const [px, py, pz] = BUTTON_AT;
    b.add(boxGeo(V(px - 0.16, py, pz - 0.16), V(px + 0.16, py + 0.85, pz + 0.16)), steel);
    b.add(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 14).translate(px, py + 0.9, pz), redBtn);
    b.add(boxGeo(V(-0.9, D0, 2.2), V(0.9, D0 + 0.04, 16)), pathMat);

    // Cabbage patch at CABBAGE_AT
    b.add(boxGeo(V(CABBAGE_AT[0] - 1.7, D0, CABBAGE_AT[2] - 1.3), V(CABBAGE_AT[0] + 1.7, D0 + 0.14, CABBAGE_AT[2] + 1.3)), soilMat);
    for (let cx = -1.2; cx <= 1.21; cx += 0.8) {
      for (let cz = -0.7; cz <= 0.71; cz += 0.7) {
        b.add(new THREE.SphereGeometry(0.24, 10, 8), cabMat, new THREE.Matrix4().makeTranslation(CABBAGE_AT[0] + cx, D0 + 0.28, CABBAGE_AT[2] + cz));
      }
    }

    // Area 2: The Times Press Stand (Shot 5)
    b.add(boxGeo(V(PRESS_AT[0] - 1.2, D0, -1.2), V(PRESS_AT[0] + 2.8, D0 + 0.08, 1.4)), pathMat);
    b.add(boxGeo(V(PRESS_AT[0] - 0.4, D0, -0.5), V(PRESS_AT[0] + 0.4, D0 + 1.15, 0.1)), wood);
    b.add(
      new THREE.PlaneGeometry(1.1, 1.35).translate(PRESS_AT[0], D0 + 1.65, 0.16),
      lam("nyt1920", () => ({ map: paperTex("THE TIMES", "NO AIR IN SPACE!"), side: THREE.DoubleSide }))
    );

    // Area 3: Physics Demo — 3D Earth Globe (Shot 6)
    b.add(new THREE.CylinderGeometry(0.16, 0.35, 1.1, 12).translate(EARTH_AT[0], D0 + 0.55, EARTH_AT[2]), steel);
    b.add(new THREE.SphereGeometry(1.05, 24, 18).translate(...EARTH_AT), lam("earthSea", () => ({ color: "#2d7dd2" })));
    b.add(new THREE.SphereGeometry(0.55, 14, 10).scale(1.1, 0.8, 0.6).translate(EARTH_AT[0] - 0.35, EARTH_AT[1] + 0.25, EARTH_AT[2] + 0.65), cabMat);
    b.add(new THREE.SphereGeometry(0.42, 14, 10).scale(0.9, 1.1, 0.6).translate(EARTH_AT[0] + 0.45, EARTH_AT[1] - 0.15, EARTH_AT[2] + 0.68), cabMat);

    // Area 4: Apollo 11 Pad & 1969 Correction Board (Shot 7)
    b.add(boxGeo(V(APOLLO_AT[0] - 0.6, D0, -3.5), V(APOLLO_AT[0] + 4.2, PAD_Y, 0.5)), steel);
    b.add(boxGeo(V(APOLLO_AT[0] - 3.6, D0, -0.2), V(APOLLO_AT[0] - 2.0, D0 + 1.1, 0.25)), wood);
    b.add(
      new THREE.PlaneGeometry(1.15, 1.4).translate(APOLLO_AT[0] - 2.8, D0 + 1.7, 0.3),
      lam("nyt1969", () => ({ map: paperTex("CORRECTION", "WE REGRET ERROR"), side: THREE.DoubleSide }))
    );

    // Background houses & trees
    for (const [hx, hz, w, d, h, ry, si] of [
      [-14, -26, 6, 5, 4.2, 0.18, 0],
      [15, -30, 7, 5, 4.5, -0.22, 1],
      [42, -28, 6.5, 5, 4.2, 0.12, 2],
      [82, -28, 6.5, 5, 4.4, -0.18, 3],
      [125, -32, 7.0, 5, 4.5, 0.1, 4],
    ] as [number, number, number, number, number, number, number][]) {
      house(b, hx, hz, ry, w, d, h, si, D0);
    }
    for (const [tx, tz, h] of [
      [-9, -16, 4.2], [10, -18, 4.5], [35, -16, 4.0], [50, -18, 4.4],
      [75, -16, 4.2], [90, -18, 4.5], [116, -18, 4.2], [134, -20, 4.4],
    ] as [number, number, number][]) {
      prop(b, _kit, "tree_oak", tx, D0, tz, h);
    }

    b.build(R);
    R.add(this.rocket.group, this.apollo.group);
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(SUN_SHOT[id]?.az ?? L.az), el = THREE.MathUtils.degToRad(SUN_SHOT[id]?.el ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }

  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], L = LIGHTS[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.1; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);

    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    const Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 14, 110);
    this.sun.position.copy(focus).addScaledVector(sunDir, 260); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 560; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);

    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term;
    TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);

    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar + 80;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
    }

    this.rocket.pose(rocketAt(id, t));
    this.apollo.group.visible = id === 7;
    if (id === 7) this.apollo.pose(apolloAt(t));

    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0), fwd = V(0, 0, 0);
    cam.getWorldDirection(fwd);
    const st = stage(id, t, { pos: cam.position, right, fwd });
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;

    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft);
      e2.mesh.visible = true;
      e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
      fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;

    this.pool.flush();
    for (const a of used) a.bind();
    for (const e3 of fused) e3.bind();
    return focus;
  }
}

function quadUp(x0: number, x1: number, z0: number, z1: number, u: number, v: number, dy = 0) {
  const y = D0 + dy, g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
}
export type { V3 };
