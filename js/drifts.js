// Heaps of snow: banks the groomer leaves along the runs, and drifts the wind has made in the open.
// Only for the eye, around the camera; riding through one knocks it flat.
import * as THREE from '../vendor/three.module.js';
import { offPiste, surfaceHeight, surfaceNormal, noise2, contact, featureAt, lakeDist, runOut, smoothstep } from './world.js';
import { snowMaterial } from './surfaces.js';

const CELL = 5, MAX = 1100, n = new THREE.Vector3(), M = new THREE.Matrix4(), P = new THREE.Vector3(), S = new THREE.Vector3(), Q2 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
const hash = (i, j, k) => { const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
/** The heap in one square of the map, or null. The same everywhere and always. */
export function heapAt(i, j) {
  const x = (i + 0.15 + 0.7 * hash(i, j, 1)) * CELL, z = (j + 0.15 + 0.7 * hash(i, j, 2)) * CELL, off = offPiste(x, z), pick = hash(i, j, 3);
  if (off < 0.5 || lakeDist(x, z) < 3 || runOut(x, z)) return null;
  const bank = off < 4.5; if (pick > (bank ? 0.85 : 0.26 + 0.36 * noise2(x / 60, z / 60, 71))) return null;
  if (featureAt(x, z) || contact(x, surfaceHeight(x, z) + 0.3, z, 0.8)) return null;
  const size = hash(i, j, 4), e = 1; let yaw;
  if (bank) { const gx = offPiste(x + e, z) - offPiste(x - e, z), gz = offPiste(x, z + e) - offPiste(x, z - e); yaw = Math.atan2(gx, gz) + Math.PI / 2 + (hash(i, j, 5) - 0.5) * 0.7; } else yaw = 0.9 + (hash(i, j, 5) - 0.5) * 0.8; // drifts lie along the usual wind
  return { x, y: surfaceHeight(x, z), z, yaw, w: bank ? 0.45 + 0.5 * size : 0.7 + 1.3 * size, l: bank ? 1 + 1.7 * size : 1.5 + 3.2 * size, h: bank ? 0.22 + 0.42 * size : 0.24 + 0.5 * size, hit: 0 };
}
export class Drifts {
  constructor(scene) {
    // Steep on the lee side, long on the other, as wind builds them.
    const g = new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z), a = Math.atan2(x, z), k = 1 + 0.13 * Math.sin(a * 3 + 1) + 0.08 * Math.sin(a * 5); p.setXYZ(i, x * k, Math.max(-0.35, (y ** 1.5) * (1 + 0.14 * Math.sin(x * 5 + z * 3)) - 0.35 * smoothstep(0.8, 1, r)), (z > 0 ? z * 0.65 : z * 1.25) * k); }
    g.computeVertexNormals(); this.mesh = new THREE.InstancedMesh(g, snowMaterial(true, { color: 0xf5f8fd }, true), MAX); this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.count = 0; scene.add(this.mesh);
    this.cells = new Map(); this.range = 60; this.last = null; this.todo = []; this.near = [];
  }
  update(dt, cam, at, rider, vfx) {
    if (!this.last || Math.hypot(cam.x - this.last.x, cam.z - this.last.z) > 4) { this.last = { x: cam.x, z: cam.z }; this.plan(cam); this.stale = true; }
    // A few new squares every frame.
    const end = performance.now() + 1.2; let made = 0;
    while (this.todo.length && (made < 6 || performance.now() < end) && made < 160) { const [i, j, k] = this.todo.pop(); this.cells.set(k, heapAt(i, j)); made++; if (this.cells.get(k)) this.stale = true; }
    if (rider) for (const o of this.near) if (!o.hit && Math.hypot(o.x - at.x, o.z - at.z) < 0.35 + o.w * 0.8) { o.hit = 1; this.stale = true; P.set(o.x, o.y + o.h * 0.5, o.z); vfx.burst(P, rider.vel, 10 + 46 * o.h); }
    if (this.stale && (this.wait = (this.wait || 0) - dt) <= 0) { this.stale = false; this.wait = 0.06; this.draw(cam); }
  }
  plan(cam) {
    const R = this.range, i0 = Math.floor((cam.x - R) / CELL), j0 = Math.floor((cam.z - R) / CELL), N = Math.ceil((R * 2) / CELL); this.todo = [];
    for (let a = 0; a <= N; a++) for (let b = 0; b <= N; b++) { const i = i0 + a, j = j0 + b, k = i * 8192 + j; if (!this.cells.has(k)) { const d = Math.hypot((i + 0.5) * CELL - cam.x, (j + 0.5) * CELL - cam.z); if (d < R) this.todo.push([i, j, k, d]); } }
    this.todo.sort((a, b) => b[3] - a[3]);
    if (this.cells.size > 5000) for (const [k, o] of this.cells) { const x = (Math.floor(k / 8192) + 0.5) * CELL; if (!o || Math.hypot(x - cam.x, o.z - cam.z) > R * 2) this.cells.delete(k); }
  }
  draw(cam) {
    let c = 0; this.near = []; const R = this.range;
    for (const o of this.cells.values()) {
      if (!o) continue; const d = Math.hypot(o.x - cam.x, o.z - cam.z); if (d > R || c >= MAX) continue;
      if (d < 22) this.near.push(o);
      const k = 1 - smoothstep(R * 0.72, R, d), h = o.h * k * (o.hit ? 0.22 : 1); // they grow out of the snow as you come
      M.compose(P.set(o.x, o.y - 0.02, o.z), o.turn ??= new THREE.Quaternion().setFromUnitVectors(UP, surfaceNormal(o.x, o.z, n)).multiply(Q2.setFromAxisAngle(UP, o.yaw)), S.set(o.w * (0.6 + 0.4 * k), Math.max(0.001, h), o.l * (0.6 + 0.4 * k))); this.mesh.setMatrixAt(c++, M);
    }
    this.mesh.count = c; this.mesh.instanceMatrix.needsUpdate = true;
  }
}
