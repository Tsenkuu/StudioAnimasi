// Procedural 3D cartoon rockets: Goddard/classic red-white rocket & Saturn V / Apollo 11 rocket.
import * as THREE from "three";
import { lam } from "./build";
import { NOINK } from "./ink";

export type RocketState = {
  x: number;
  y: number;
  z: number;
  pitch: number; // 0 = upright, Math.PI = nose-down
  roll: number;
  flame: number; // 0..1 exhaust flame scale
  scale?: number;
};

export class Rocket {
  group = new THREE.Group();
  private body = new THREE.Group();
  private flameMesh: THREE.Mesh;

  constructor(apollo = false) {
    this.group.add(this.body);

    const white = lam(apollo ? "apWhite" : "rktWhite", () => ({ color: "#f2efe9" }));
    const accent = lam(apollo ? "apBlack" : "rktRed", () => ({ color: apollo ? "#262832" : "#d63b2b" }));
    const dark = lam("rktDark", () => ({ color: "#343b48" }));
    const glass = lam("rktGlass", () => ({ color: "#6ec5ff" }));

    if (apollo) {
      // Taller, sleeker Saturn V-style rocket
      const s1 = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.72, 3.2, 18).translate(0, 2.0, 0), white);
      const s1b = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.73, 0.9, 18).translate(0, 0.9, 0), accent);
      const s2 = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.65, 2.0, 18).translate(0, 4.6, 0), white);
      const s2b = new THREE.Mesh(new THREE.CylinderGeometry(0.53, 0.53, 0.35, 18).translate(0, 3.7, 0), accent);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.52, 1.35, 18).translate(0, 6.27, 0), white);
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.7, 10).translate(0, 7.1, 0), accent);
      const noz = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 0.5, 14).translate(0, 0.25, 0), dark);
      this.body.add(s1, s1b, s2, s2b, cone, tip, noz);
      for (let i = 0; i < 4; i++) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.0, 0.6), accent);
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        fin.position.set(Math.sin(a) * 0.78, 0.9, Math.cos(a) * 0.78);
        fin.rotation.y = a;
        this.body.add(fin);
      }
    } else {
      const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.58, 2.8, 18).translate(0, 1.9, 0), white);
      const bandTop = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.28, 18).translate(0, 3.05, 0), accent);
      const bandBot = new THREE.Mesh(new THREE.CylinderGeometry(0.59, 0.59, 0.25, 18).translate(0, 0.72, 0), accent);
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.56, 1.25, 18).translate(0, 3.92, 0), accent);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.12, 16).rotateX(Math.PI / 2).translate(0, 2.25, 0.53), dark);
      const win = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.14, 16).rotateX(Math.PI / 2).translate(0, 2.25, 0.54), glass);
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.45, 0.5, 14).translate(0, 0.25, 0), dark);
      this.body.add(fuse, bandTop, bandBot, nose, rim, win, nozzle);
      for (let i = 0; i < 4; i++) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.95, 0.55), accent);
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        fin.position.set(Math.sin(a) * 0.65, 0.75, Math.cos(a) * 0.65);
        fin.rotation.y = a;
        this.body.add(fin);
      }
    }

    this.body.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; }
    });

    const flameMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 1.3, 0.28) });
    this.flameMesh = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.5, 12).rotateX(Math.PI).translate(0, -0.75, 0), flameMat);
    this.flameMesh.layers.set(NOINK);
    this.body.add(this.flameMesh);
  }

  pose(s: RocketState) {
    const sc = s.scale ?? 1;
    this.group.position.set(s.x, s.y, s.z);
    this.group.scale.setScalar(sc);
    this.body.rotation.set(0, 0, 0);
    this.group.rotation.set(s.roll, 0, s.pitch);
    this.flameMesh.visible = s.flame > 0.02;
    if (s.flame > 0.02) {
      const pulse = 0.85 + 0.3 * Math.sin(s.y * 17 + s.flame * 40);
      this.flameMesh.scale.set(s.flame * pulse, s.flame * (0.9 + 0.35 * pulse), s.flame * pulse);
    }
  }
}
