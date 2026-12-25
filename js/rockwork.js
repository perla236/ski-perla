// Shapes of raw rock, ice and crystal, shared by the mouths of the caves and what is inside.
import * as THREE from '../vendor/three.module.js';
import { noise2 } from './world.js';

const V = new THREE.Vector3();
/** Boulder about one metre in radius, no two alike. rough: how far it bulges; fine: corners. */
export function boulder(w, h, d, seed, rough = 0.3, fine = 3) {
  const g = new THREE.IcosahedronGeometry(1, fine), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    V.fromBufferAttribute(p, i); const { x, y, z } = V, n = noise2(x * 1.3 + seed * 7.1, y * 1.3 + z * 1.1, 21) + 0.5 * noise2(x * 3.1 - seed * 3.3, z * 2.9 + y * 2.3, 22) + 0.22 * noise2(x * 7 + seed, y * 6.5 - z * 6, 23);
    const k = 1 + rough * n, flat = (v) => Math.sign(v) * Math.min(Math.abs(v), 0.8 + 0.1 * noise2(x * 2 + seed, z * 2, 24)); p.setXYZ(i, flat(x * k) * w, flat(y * k) * h, flat(z * k) * d);
  }
  g.computeVertexNormals(); return smoothed(g);
}
/** Triangles without an index get soft normals back where they meet, but keep the hard edges of broken stone. */
export function smoothed(g, limit = 0.55) {
  const p = g.attributes.position, n = g.attributes.normal, at = new Map(), key = (i) => `${Math.round(p.getX(i) * 500)},${Math.round(p.getY(i) * 500)},${Math.round(p.getZ(i) * 500)}`, own = [], sum = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(n, i), k = key(i); own.push(v); if (!at.has(k)) at.set(k, []); at.get(k).push(v); }
  for (let i = 0; i < p.count; i++) { sum.set(0, 0, 0); for (const v of at.get(key(i))) if (v.dot(own[i]) > limit) sum.add(v); sum.normalize(); n.setXYZ(i, sum.x, sum.y, sum.z); }
  return g;
}
/** Icicle or stalactite hanging from y = 0, wavy and a little bent. */
export function spike(r, h, seed, sides = 7) {
  const g = new THREE.CylinderGeometry(r, 0.006, h, sides, 5).translate(0, -h / 2, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), t = -y / h, k = 1 + 0.28 * Math.sin(t * 17 + seed) * (1 - t) - 0.35 * t * (1 - t); p.setXYZ(i, p.getX(i) * k + 0.12 * r * Math.sin(seed * 3) * t * 3, y, p.getZ(i) * k + 0.12 * r * Math.cos(seed * 5) * t * 3); }
  g.computeVertexNormals(); return g;
}
/** Six-sided crystal standing on y = 0. */
export function crystal(r, h) { const g = new THREE.CylinderGeometry(r * 0.86, r, h * 0.76, 6, 1).translate(0, h * 0.38, 0).toNonIndexed(), t = new THREE.ConeGeometry(r * 0.86, h * 0.24, 6).translate(0, h * 0.88, 0).toNonIndexed(); g.computeVertexNormals(); t.computeVertexNormals(); return [g, t]; }
/** A chest with iron bands; open: the lid is up. Parts as [geometry, colour, kind], and what shines in it. */
export function chestParts(open, { WOOD, METAL }) {
  const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), W = 0.57, D = 0.36, solid = [], lit = [], lid = [];
  solid.push([box(W * 2, 0.08, D * 2, 0, 0.08, 0), 0x5c3a22, WOOD]); for (const s of [-1, 1]) solid.push([box(W * 2, 0.44, 0.05, 0, 0.3, s * (D - 0.025)), 0x7a4e2e, WOOD], [box(0.05, 0.44, D * 2 - 0.1, s * (W - 0.025), 0.3, 0), 0x7a4e2e, WOOD]);
  for (const x of [-0.44, 0, 0.44]) { for (const s of [-1, 1]) solid.push([box(0.07, 0.47, 0.03, x, 0.3, s * (D + 0.005)), 0xb8862d, METAL]); lid.push([new THREE.CylinderGeometry(D + 0.025, D + 0.025, 0.07, 18, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(x, 0, 0), 0xb8862d, METAL]); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) solid.push([new THREE.SphereGeometry(0.055, 8, 6).translate(x * (W - 0.04), 0.05, z * (D - 0.04)), 0x30343f, METAL]);
  lid.push([new THREE.CylinderGeometry(D, D, W * 2, 18, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), 0x8a5a34, WOOD]); const lock = [[box(0.17, 0.19, 0.05, 0, open ? -0.02 : -0.05, D + 0.02), 0xc9962f, METAL], [box(0.03, 0.07, 0.02, 0, open ? -0.03 : -0.06, D + 0.05), 0x15161c, 0]]; lid.push(...lock); if (open) lid.push([box(W * 2 - 0.02, 0.02, D * 2 - 0.02, 0, 0.012, 0), 0x4a2f1c, WOOD], [box(W * 2 - 0.16, 0.012, D * 2 - 0.16, 0, 0, 0), 0x8c2230, WOOD]); // the lining of the lid
  for (const [g, c, k] of lid) solid.push([open ? g.translate(0, 0, D).rotateX(-1.75).translate(0, 0.53, -D) : g.translate(0, 0.53, 0), c, k]);
  if (open) { solid.push([new THREE.SphereGeometry(0.5, 18, 8).scale(0.98, 0.22, 0.58).translate(0, 0.42, 0), 0xb8862d, METAL]); for (let i = 0; i < 46; i++) { const a = i * 2.4, r = 0.46 * Math.sqrt(i / 46), x = Math.sin(a) * r, z = Math.cos(a) * r * 0.6; (i % 3 ? solid : lit).push([new THREE.CylinderGeometry(0.045, 0.045, 0.012, 12).rotateX(Math.sin(i * 7) * 0.7).rotateZ(Math.cos(i * 5) * 0.6).translate(x, 0.44 + 0.1 * (1 - (r / 0.46) ** 2), z), i % 3 ? 0xe2ab2e : 0xffd45a, METAL]); } }
  return { solid, lit };
}
