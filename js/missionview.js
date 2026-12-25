// What the jobs need on screen: a gold mark over everybody with work, crates of rakija at their feet and on your back, broken glass.
import * as THREE from '../vendor/three.module.js';
import { givers, BOTTLES } from './missions.js';
import { surfaceNormal } from './world.js';
import { merge } from './scenery.js';
import { painted } from './surfaces.js';

const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), UP = new THREE.Vector3(0, 1, 0);
const WOOD = 0x9a6a3a, DARK = 0x6d4726;
/** Open crate with slats, a floor and rope handles. */
const crate = () => merge([
  [box(0.44, 0.03, 0.3, 0, 0.015, 0), DARK], ...[0.07, 0.17].flatMap((y) => [[box(0.46, 0.075, 0.02, 0, y, 0.15), WOOD], [box(0.46, 0.075, 0.02, 0, y, -0.15), WOOD], [box(0.02, 0.075, 0.3, 0.22, y, 0), WOOD], [box(0.02, 0.075, 0.3, -0.22, y, 0), WOOD]]),
  ...[1, -1].flatMap((s) => [1, -1].map((t) => [box(0.035, 0.22, 0.035, s * 0.205, 0.11, t * 0.13), DARK])), ...[1, -1].map((s) => [new THREE.TorusGeometry(0.05, 0.011, 6, 12, Math.PI).rotateY(Math.PI / 2).rotateX(Math.PI).translate(s * 0.235, 0.18, 0), 0xd9c79a]),
]);
/** A round bottle with a paper label and a cork. */
const bottle = () => merge([
  [new THREE.LatheGeometry([[0, 0.02], [0.038, 0.02], [0.041, 0.035], [0.041, 0.16], [0.034, 0.19], [0.015, 0.215], [0.014, 0.265], [0.018, 0.268], [0.018, 0.28], [0, 0.28]].map(([x, y]) => new THREE.Vector2(x, y)), 12), 0xb9d9c2],
  [new THREE.CylinderGeometry(0.0425, 0.0425, 0.07, 12, 1, true).translate(0, 0.1, 0), 0xf6ecd2], [new THREE.CylinderGeometry(0.012, 0.012, 0.03, 8).translate(0, 0.292, 0), 0xb98a56], [box(0.03, 0.03, 0.003, 0, 0.1, 0.0425), 0x7a3fd1],
]);
const mark = () => { const g = merge([[new THREE.CylinderGeometry(0.17, 0.07, 0.62, 14).translate(0, 0.62, 0), 0xffc531], [new THREE.SphereGeometry(0.17, 14, 8).translate(0, 0.93, 0), 0xffc531], [new THREE.SphereGeometry(0.115, 14, 10).translate(0, 0.12, 0), 0xffc531]]); return g; };
const spots = Array.from({ length: BOTTLES }, (_, i) => new THREE.Vector3(((i % 3) - 1) * 0.135, 0.03, i < 3 ? 0.07 : -0.07));

const M = new THREE.Matrix4(), N = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), F = new THREE.Vector3(), R = new THREE.Vector3(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
export class MissionView {
  constructor(scene) {
    const paint = painted(), hosts = givers.filter((g) => g.kind === 'rakija').length + 1;
    const made = (geometry, material, n) => { const m = new THREE.InstancedMesh(geometry, material, n); m.frustumCulled = false; m.count = 0; scene.add(m); return m; };
    this.crates = made(crate(), paint, hosts); this.bottles = made(bottle(), paint, hosts * BOTTLES); this.crates.castShadow = this.bottles.castShadow = true;
    this.marks = made(mark(), new THREE.MeshBasicMaterial({ color: 0xffc531 }), givers.length); this.time = 0;
    this.boxes = givers.filter((g) => g.kind === 'rakija').map((g) => { const x = g.x + Math.cos(g.yaw) * 0.75, z = g.z - Math.sin(g.yaw) * 0.75, n = new THREE.Vector3(); surfaceNormal(x, z, n); return { g, m: new THREE.Matrix4().compose(new THREE.Vector3(x, g.y, z), new THREE.Quaternion().setFromUnitVectors(UP, n).multiply(new THREE.Quaternion().setFromAxisAngle(UP, g.yaw + 0.3)), ONE) }; });
  }
  /** left: bottles I carry, 0 for none; joints: my body; show: whether people with work are marked */
  update(dt, cam, show, left, joints) {
    this.time += dt; let c = 0, b = 0, k = 0;
    const put = (m, n) => { this.crates.setMatrixAt(c++, m); for (let i = 0; i < n; i++) this.bottles.setMatrixAt(b++, N.copy(m).multiply(M.makeTranslation(spots[i].x, spots[i].y, spots[i].z))); };
    for (const o of this.boxes) if (Math.hypot(o.g.x - cam.x, o.g.z - cam.z) < 140) put(o.m, BOTTLES);
    if (left && joints) { // strapped to the back, upright between shoulders and hips
      V.subVectors(joints.neck, joints.pelvis).normalize(); R.subVectors(joints.shL, joints.shR).addScaledVector(V, -R.dot(V)).normalize(); F.crossVectors(R, V);
      P.lerpVectors(joints.pelvis, joints.neck, 0.34).addScaledVector(F, -0.31); put(new THREE.Matrix4().makeBasis(R, V, F).setPosition(P), left);
    }
    if (show) for (const g of givers) {
      const d = Math.hypot(g.x - cam.x, g.z - cam.z); if (d > 420) continue;
      const s = 0.62 * Math.max(1, d / 38); this.marks.setMatrixAt(k++, M.compose(P.set(g.x, g.y + 2.75 + Math.sin(this.time * 2.4 + g.n) * 0.09, g.z), Q.setFromAxisAngle(UP, this.time * 1.6 + g.n), V.set(s, s, s)));
    }
    for (const [m, n] of [[this.crates, c], [this.bottles, b], [this.marks, k]]) { m.count = n; m.visible = n > 0; if (n) m.instanceMatrix.needsUpdate = true; }
  }
}
