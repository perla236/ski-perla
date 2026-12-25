// What the winter night looks like: market stalls, the great tree, bonfires, torches and fireworks.
import * as THREE from '../vendor/three.module.js';
import { addCullable, merge, pillow } from './scenery.js';
import { painted, glow, firNear, firMaterial, U, WOOD, SNOW, METAL, CLOTH } from './surfaces.js';
import { textPlane } from './buildings.js';
import { getTerrainHeight, mulberry32, surfaceHeight, surfaceNormal } from './world.js';
import { ARCH, FLARE, RISE, TREE, fires, markets } from './winter.js';

const PI = Math.PI, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), N = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), E = new THREE.Euler();
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), cyl = (a, b, h, x = 0, y = 0, z = 0, n = 12) => new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z), ball = (r, x, y, z, n = 10) => new THREE.SphereGeometry(r, n, Math.max(6, n - 3)).translate(x, y, z);
const BULB = [0xffd27a, 0xff4a3a, 0x7dff6b, 0x4ab8ff, 0xffd27a, 0xff6ad0], RED = 0xb8202a, CREAM = 0xf4ead6;
const move = (parts, o, y = o.y) => parts.map(([g, c, k]) => [(g.index ? g.toNonIndexed() : g).rotateY(o.yaw || 0).translate(o.x, y, o.z), c, k]);

// ---- Stalls
/** What lies on the counter and hangs behind it. */
const GOODS = {
  'KUHANO VINO'(put, lit) {
    for (const x of [-1, -0.25]) { put(cyl(0.27, 0.27, 0.4, x, 1.26, 0.62, 24), 0x9a5a34, METAL); put(new THREE.TorusGeometry(0.27, 0.022, 8, 26).rotateX(PI / 2).translate(x, 1.46, 0.62), 0xd08a4e, METAL); put(cyl(0.245, 0.245, 0.02, x, 1.43, 0.62, 24), 0x5e1226, 0); for (let i = 0; i < 5; i++) put(cyl(0.05, 0.05, 0.012, x + Math.sin(i * 2.4) * 0.14, 1.445, 0.62 + Math.cos(i * 2.4) * 0.14, 12), 0xff9d2e, 0); put(cyl(0.012, 0.012, 0.42, x + 0.12, 1.62, 0.62, 6).rotateZ(-0.03), 0xb9c2d6, METAL); }
    for (let i = 0; i < 11; i++) mug(put, 0.28 + (i % 4) * 0.17, 1.06 + Math.floor(i / 4) * 0.115, 0.52 + (Math.floor(i / 4) % 2) * 0.1, i % 3 ? RED : 0x2f6a3c); for (let i = 0; i < 8; i++) put(cyl(0.045, 0.05, 0.3, -1.2 + i * 0.34, 1.95, -0.78, 12), [0x3a1020, 0x1f3a24, 0x5a3a14][i % 3], 0); void lit;
  },
  MEDENJACI(put) {
    for (let i = 0; i < 9; i++) { const x = -1.3 + i * 0.325, y = 2.02 + 0.05 * (i % 2); put(heart(0.15), 0x9a5524, 0, [x, y, 0.98]); put(heart(0.115), 0x7a3d18, 0, [x, y, 1.0]); put(new THREE.TorusGeometry(0.045, 0.012, 6, 14).translate(x, y, 1.03), [0xffffff, 0xff7ab8, 0x7ac943][i % 3], 0); put(cyl(0.006, 0.006, 0.26, x, y + 0.24, 0.98, 5), RED, 0); }
    for (const [x, c] of [[-1.1, 0xc9803a], [-0.55, 0x8a4a1c]]) { put(cyl(0.24, 0.2, 0.05, x, 1.09, 0.66, 22), CREAM, 0); for (let i = 0; i < 16; i++) put(ball(0.062, x + Math.sin(i * 2.4) * 0.04 * Math.sqrt(16 - i), 1.14 + i * 0.013, 0.66 + Math.cos(i * 2.4) * 0.04 * Math.sqrt(16 - i), 9), c, 0); }
    for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) put(cyl(0.062, 0.062, 0.025, 0.05 + i * 0.145, 1.08 + (i % 2) * 0.026, 0.5 + r * 0.15, 14), [0x9a5524, 0xe6c79a, 0x6b3315][(i + r) % 3], 0); house(put, 1.2, 1.06, 0.62);
  },
  KOBASICE(put) {
    put(cyl(0.52, 0.52, 0.07, -0.85, 1.12, 0.62, 28), 0x20242e, METAL); for (let i = 0; i < 7; i++) put(new THREE.CapsuleGeometry(0.035, 0.42 - Math.abs(i - 3) * 0.06, 5, 10).rotateZ(PI / 2).rotateY(0.1 * Math.sin(i)).translate(-0.85, 1.19, 0.38 + i * 0.085), i % 2 ? 0x8f3a1c : 0xa84a22, 0);
    put(cyl(0.3, 0.24, 0.26, 0.15, 1.18, 0.62, 22), 0x2a2d36, METAL); for (let i = 0; i < 26; i++) put(ball(0.045, 0.15 + Math.sin(i * 2.4) * 0.052 * Math.sqrt(i), 1.33 - 0.0022 * i, 0.62 + Math.cos(i * 2.4) * 0.052 * Math.sqrt(i), 8), i % 4 ? 0x5a2c14 : 0xd9a860, 0);
    for (let i = 0; i < 9; i++) put(new THREE.SphereGeometry(0.1, 12, 8).scale(1.5, 0.7, 0.8).translate(0.75 + (i % 3) * 0.24, 1.1 + Math.floor(i / 6) * 0.1, 0.5 + (Math.floor(i / 3) % 2) * 0.2), 0xc98a45, 0); for (let i = 0; i < 10; i++) put(new THREE.TorusGeometry(0.13, 0.028, 7, 16, PI * 1.5).rotateZ(PI * 0.75 + PI / 2).translate(-1.25 + i * 0.28, 1.98, -0.74), 0x8f3a1c, 0);
  },
  KUGLICE(put) {
    const C = [0xd8202f, 0xf2b21c, 0x1c6fd1, 0x2f9a4c, 0xc9d2e0, 0xb0389a]; for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) { const x = -1.25 + i * 0.31, y = 1.13 + r * 0.17, z = 0.86 - r * 0.2; if (!i) put(box(2.8, 0.04, 0.2, 0, y - 0.09, z), 0x7a5232, WOOD); put(ball(0.074, x, y, z, 14), C[(i + r * 2) % 6], METAL); put(cyl(0.018, 0.018, 0.03, x, y + 0.08, z, 8), 0xf2d06a, METAL); }
    for (let i = 0; i < 8; i++) { const x = -1.2 + i * 0.34; put(cyl(0.004, 0.004, 0.3, x, 2.16, 0.95, 4), 0xf4f4f4, 0); put(ball(0.09, x, 1.94 - 0.04 * (i % 2), 0.95, 14), C[(i * 5) % 6], METAL); put(new THREE.TorusGeometry(0.091, 0.008, 5, 18).rotateX(PI / 2).translate(x, 1.94 - 0.04 * (i % 2), 0.95), 0xffffff, 0); }
  },
  'IGRAČKE'(put) {
    [[-1.05, 0xd8202f], [-0.72, 0x2f9a4c], [-0.4, 0xf2b21c]].forEach(([x, c], i) => { put(box(0.24, 0.12, 0.17, x, 1.16, 0.66), c, 0); if (!i) { put(box(0.11, 0.12, 0.17, x - 0.06, 1.28, 0.66), 0x1c4fa8, 0); put(cyl(0.028, 0.02, 0.1, x + 0.07, 1.27, 0.66, 10), 0x20242e, 0); } for (const dx of [-0.07, 0.07]) for (const dz of [-0.09, 0.09]) put(cyl(0.04, 0.04, 0.025).rotateX(PI / 2).translate(x + dx, 1.08, 0.66 + dz), 0x5a3a20, WOOD); });
    for (const [x, c] of [[0.05, 0x8a5a34], [0.42, 0xc79a62]]) { put(ball(0.11, x, 1.17, 0.64, 14), c, CLOTH); put(ball(0.08, x, 1.33, 0.66, 14), c, CLOTH); for (const s of [-1, 1]) { put(ball(0.03, x + s * 0.06, 1.4, 0.65, 8), c, CLOTH); put(ball(0.04, x + s * 0.09, 1.12, 0.74, 8), c, CLOTH); put(ball(0.035, x + s * 0.11, 1.2, 0.69, 8), c, CLOTH); put(ball(0.009, x + s * 0.03, 1.35, 0.735, 6), 0x15161c, 0); } put(ball(0.028, x, 1.31, 0.735, 8), 0xe6cfa8, CLOTH); }
    for (const x of [0.82, 1.2]) { put(cyl(0.055, 0.06, 0.2, x, 1.24, 0.64, 14), RED, 0); put(cyl(0.056, 0.05, 0.05, x, 1.09, 0.64, 14), 0x15161c, 0); put(ball(0.052, x, 1.4, 0.64, 12), 0xf0c8a0, 0); put(cyl(0.056, 0.056, 0.13, x, 1.5, 0.64, 14), 0x15161c, 0); put(cyl(0.062, 0.062, 0.02, x, 1.28, 0.64, 14), 0xf2b21c, METAL); for (const s of [-1, 1]) put(cyl(0.02, 0.02, 0.19, x + s * 0.075, 1.23, 0.64, 8), RED, 0); }
    for (let i = 0; i < 6; i++) { const x = -1.2 + i * 0.48; put(cyl(0.004, 0.004, 0.3, x, 2.18, 0.95, 4), 0xf4f4f4, 0); put(star(0.12), [0xf2b21c, 0xd8202f, 0xf4f4f4][i % 3], 0, [x, 1.96, 0.95]); }
  },
  RAKETE(put) {
    for (let i = 0; i < 14; i++) { const x = -1.25 + i * 0.13, c = [RED, 0xf2b21c, 0x1c6fd1, 0x2f9a4c][i % 4], h = 0.26 + 0.08 * (i % 3), z = 0.7 - 0.12 * (i % 2), y = 1.22; put(cyl(0.036, 0.036, h, x, y + h / 2, z, 10), c, 0); put(new THREE.ConeGeometry(0.046, 0.11, 10).translate(x, y + h + 0.055, z), CREAM, 0); put(cyl(0.007, 0.007, 0.5, x + 0.03, y, z - 0.03, 5), 0xc9a26a, WOOD); put(cyl(0.038, 0.038, 0.04, x, y + h * 0.4, z, 10), CREAM, 0); }
    put(box(1.95, 0.16, 0.34, -0.4, 1.1, 0.64), 0x7a5232, WOOD); for (let r = 0; r < 3; r++) for (let i = 0; i < 3 - r; i++) { const x = 0.82 + i * 0.27 + r * 0.13, y = 1.13 + r * 0.17; put(box(0.24, 0.16, 0.26, x, y, 0.64), [0xb06bff, 0xff7a1a, 0x19b5e8][(r + i) % 3], 0); put(box(0.245, 0.03, 0.265, x, y, 0.64), 0xffd21f, 0); }
    put(cyl(0.05, 0.05, 1.05, -1.2, 1.9, -0.75), RED, 0); put(cyl(0.05, 0.05, 1.05, 1.2, 1.9, -0.75), 0x1c4fa8, 0);
  },
};
function heart(r) { const s = new THREE.Shape(); s.moveTo(0, -r); s.bezierCurveTo(-r * 1.5, -r * 0.1, -r * 0.9, r * 1.15, 0, r * 0.5); s.bezierCurveTo(r * 0.9, r * 1.15, r * 1.5, -r * 0.1, 0, -r); return new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false, curveSegments: 10 }); }
function star(r, deep = 0.03) { const s = new THREE.Shape(); for (let i = 0; i <= 10; i++) { const a = (i / 10) * PI * 2, q = i % 2 ? r * 0.42 : r; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * q, Math.cos(a) * q); } return new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: true, bevelSize: r * 0.06, bevelThickness: deep * 0.5, bevelSegments: 1 }).translate(0, 0, -deep / 2); }
function mug(put, x, y, z, c) { put(cyl(0.05, 0.043, 0.105, x, y + 0.05, z, 14), c, 0); put(new THREE.TorusGeometry(0.032, 0.008, 6, 12).translate(x + 0.055, y + 0.05, z), c, 0); }
function house(put, x, y, z) { put(box(0.3, 0.2, 0.24, x, y + 0.12, z), 0x9a5524, 0); for (const s of [-1, 1]) put(box(0.23, 0.025, 0.3).rotateZ(s * -0.75).translate(x + s * 0.085, y + 0.29, z), 0xf8f4ee, SNOW); put(box(0.07, 0.11, 0.01, x, y + 0.08, z + 0.125), 0x5e2c10, 0); for (const s of [-1, 1]) put(box(0.05, 0.05, 0.01, x + s * 0.095, y + 0.15, z + 0.125), 0xffd86a, 0); }
/** A wooden hut with a gable roof, an awning, a full counter and bulbs along the eaves. Front is +z. */
function stall(s, seed) {
  const solid = [], lit = [], put = (g, c, k, at) => solid.push([at ? g.translate(...at) : g, c, k]), W = 3.4, D = 2.1, dark = 0x5c3a22, plank = 0x9a6a40;
  put(box(W + 0.3, 0.5, D + 0.3, 0, -0.17, 0), dark, WOOD);
  for (const x of [-W / 2, W / 2]) for (const z of [-D / 2, D / 2]) put(box(0.14, 2.5, 0.14, x, 1.25, z), dark, WOOD);
  put(box(W, 2.2, 0.07, 0, 1.2, -D / 2), plank, WOOD); for (const x of [-1, 1]) { put(box(0.07, 0.95, D, x * W / 2, 0.55, 0), plank, WOOD); put(box(0.07, 0.6, D, x * W / 2, 2.15, 0), plank, WOOD); }
  put(box(W, 0.95, 0.08, 0, 0.55, D / 2 - 0.12), plank, WOOD); put(box(W + 0.24, 0.07, 0.75, 0, 1.04, D / 2 - 0.35), 0xb98a58, WOOD); put(box(W - 0.2, 0.05, 0.3, 0, 1.78, -D / 2 + 0.2), 0xb98a58, WOOD);
  for (let i = 0; i < 6; i++) { const x = -1.4 + i * 0.56; put(new THREE.TorusGeometry(0.1, 0.035, 6, 14).translate(x, 0.76, D / 2 - 0.06), 0x24583c, CLOTH); put(ball(0.03, x, 0.67, D / 2 - 0.02, 8), RED, 0); }
  // Roof: two slopes, a ridge along x, snow on top
  const slope = 0.62, L = 1.62; for (const k of [-1, 1]) { put(box(W + 0.8, 0.07, L).rotateX(k * slope).translate(0, 2.92, k * 0.62), dark, WOOD); put(pillow(W + 0.86, 0.26, L + 0.06, seed + k).rotateX(k * slope).translate(0, 3.06, k * 0.65), 0xf6faff, SNOW); }
  for (const x of [-1, 1]) { const g = new THREE.Shape(); g.moveTo(-D / 2, 0); g.lineTo(D / 2, 0); g.lineTo(0, 0.86); put(new THREE.ExtrudeGeometry(g, { depth: 0.05, bevelEnabled: false }).rotateY(PI / 2).translate(x * W / 2 - 0.025, 2.45, 0), plank, WOOD); }
  // Awning with stripes and scallops
  for (let i = 0; i < 10; i++) { const w = (W + 0.3) / 10, x = -(W + 0.3) / 2 + w * (i + 0.5), c = i % 2 ? CREAM : s.color; put(box(w, 0.03, 0.72).rotateX(0.42).translate(x, 2.36, D / 2 + 0.3), c, CLOTH); put(new THREE.CylinderGeometry(w / 2, w / 2, 0.03, 16, 1, false, -PI / 2, PI).rotateX(PI / 2).scale(1, 0.95, 1).translate(x, 2.22, D / 2 + 0.63), c, CLOTH); }
  for (let i = 0; i < 15; i++) { const x = -1.9 + i * 0.271, y = 2.5 - 0.06 * Math.sin(i * PI / 2) ** 2; lit.push([ball(0.036, x, y, D / 2 + 0.42, 8), BULB[i % 6], 1]); }
  for (const x of [-0.8, 0.8]) { put(cyl(0.01, 0.01, 0.3, x, 2.5, 0.1, 5), 0x20242e, METAL); lit.push([ball(0.08, x, 2.3, 0.1, 12), 0xffc46a, 1]); put(new THREE.ConeGeometry(0.15, 0.1, 14, 1, true).translate(x, 2.38, 0.1), 0x2f5a46, METAL); }
  GOODS[s.sign]((g, c, k, at) => put(g, c, k, at), lit);
  return { solid, lit };
}

// ---- Sleigh, logs, poles and the way in
function sleigh() {
  const p = [], put = (g, c, k = 0) => p.push([g, c, k]);
  for (const s of [-1, 1]) { const k = new THREE.CatmullRomCurve3([[s * 0.5, 0.1, -1.3], [s * 0.5, 0.06, 0], [s * 0.5, 0.08, 1], [s * 0.5, 0.3, 1.5], [s * 0.5, 0.65, 1.55], [s * 0.5, 0.72, 1.32]].map((v) => new THREE.Vector3(...v))); put(new THREE.TubeGeometry(k, 30, 0.035, 8), 0xf2b21c, METAL); for (const z of [-0.8, 0.5]) put(cyl(0.025, 0.025, 0.36, s * 0.5, 0.25, z), 0xf2b21c, METAL); const side = new THREE.Shape(); side.moveTo(-1.2, 0); side.lineTo(1.0, 0); side.bezierCurveTo(1.35, 0.05, 1.4, 0.7, 1.15, 0.72); side.bezierCurveTo(0.9, 0.4, 0.2, 0.35, -0.3, 0.42); side.bezierCurveTo(-0.7, 0.5, -0.9, 1.1, -1.3, 1.05); put(new THREE.ExtrudeGeometry(side, { depth: 0.05, bevelEnabled: false, curveSegments: 14 }).rotateY(-PI / 2).translate(s * 0.58 + 0.025, 0.42, 0), RED); }
  put(box(1.14, 0.06, 2.2, 0, 0.45, -0.1), 0x7a1620); put(box(1.14, 0.62, 0.07).rotateX(-0.25).translate(0, 1.1, -1.22), RED); put(new THREE.CapsuleGeometry(0.05, 1.05, 4, 8).rotateZ(PI / 2).translate(0, 1.42, -1.3), CREAM, CLOTH); put(box(1.1, 0.14, 0.5, 0, 0.72, -0.85), 0x5c3a22, CLOTH);
  // A sack and presents
  put(new THREE.SphereGeometry(0.42, 18, 14).scale(1, 1.15, 0.9).translate(-0.12, 0.92, -0.25), 0x8a5a34, CLOTH); put(cyl(0.12, 0.2, 0.2, -0.12, 1.42, -0.25, 14), 0x8a5a34, CLOTH); put(new THREE.TorusGeometry(0.13, 0.025, 6, 16).rotateX(PI / 2).translate(-0.12, 1.38, -0.25), 0xf2b21c, CLOTH);
  [[0.35, 0.2, 0.3, 0x2f9a4c, 0.3], [-0.25, 0.55, 0.34, 0x1c6fd1, -0.2], [0.28, 0.7, 0.26, 0xf4f4f4, 0.6], [0.32, 0.25, 0.22, 0xff7ab8, 0.1]].forEach(([x, z, a, c, r], i) => { const y = 0.48 + a * 0.4 + (i === 3 ? 0.26 : 0), g = (q) => q.rotateY(r).translate(x, y, z); put(g(box(a, a * 0.8, a)), c); for (const [w, d] of [[a * 0.18, a * 1.02], [a * 1.02, a * 0.18]]) put(g(box(w, a * 0.83, d)), i % 2 ? 0xf2b21c : RED); for (const s of [-1, 1]) put(g(new THREE.TorusGeometry(a * 0.13, a * 0.04, 5, 10).rotateY(0.6 * s).translate(s * a * 0.11, a * 0.5, 0)), i % 2 ? 0xf2b21c : RED); });
  return p;
}
function pyre(big) {
  const p = [], r = mulberry32(77); for (let i = 0; i < 9; i++) { const a = (i / 9) * PI * 2, l = 1.25 + 0.2 * r(); p.push([new THREE.CylinderGeometry(0.075, 0.095, l, 9).translate(0, l / 2, 0).rotateX(-0.62).translate(0, 0.02, 0.62).rotateY(a), i % 3 ? 0x4a2f1c : 0x2c1c12, WOOD]); }
  for (let i = 0; i < 13; i++) { const a = (i / 13) * PI * 2; p.push([new THREE.IcosahedronGeometry(0.17 + 0.05 * r(), 1).scale(1.2, 0.8, 1).translate(Math.sin(a) * 0.98, 0.07, Math.cos(a) * 0.98), 0x6b6f78, 3]); } p.push([cyl(0.85, 0.95, 0.08, 0, 0.0, 0, 20), 0x17110e, 0]);
  if (big) for (let i = 0; i < 10; i++) { const row = i < 4 ? 0 : i < 7 ? 1 : i < 9 ? 2 : 3, k = i - [0, 4, 7, 9][row]; p.push([new THREE.CylinderGeometry(0.12, 0.125, 1.1, 10).rotateZ(PI / 2).translate(-2.1, 0.12 + row * 0.21, (k - (3 - row) / 2) * 0.25), 0x6b4a2e, WOOD]); }
  return p;
}
const seat = () => { const p = [[new THREE.CylinderGeometry(0.2, 0.22, 1.7, 14).rotateZ(PI / 2).translate(0, 0.24, 0), 0x6b4a2e, WOOD]]; for (const s of [-1, 1]) p.push([cyl(0.18, 0.18, 0.02).rotateZ(PI / 2).translate(s * 0.86, 0.24, 0), 0xd0a46c, WOOD]); return p; };
/** Bulbs on a hanging wire from a to b. */
function garland(a, b, sag, solid, lit, from) { const n = Math.max(4, Math.round(a.distanceTo(b) / 0.62)), at = (k) => new THREE.Vector3().lerpVectors(a, b, k).setY(a.y + (b.y - a.y) * k - sag * 4 * k * (1 - k)), pts = Array.from({ length: 13 }, (_, i) => at(i / 12)); solid.push([new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, 0.012, 4), 0x1a1d26, 0]); for (let i = 1; i < n; i++) { const p = at(i / n); lit.push([ball(0.055, p.x, p.y - 0.06, p.z, 8), BULB[(i + from) % 6], 1]); } }

// ---- Fire
const NOISE = 'float h1(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); } float n1(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1.0, 0.0)), f.x), mix(h1(i + vec2(0.0, 1.0)), h1(i + 1.0), f.x), f.y); }';
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
/** Tongues of fire that always face the camera. */
class Flames {
  constructor(scene, most) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4); this.size = new THREE.InstancedBufferAttribute(new Float32Array(most * 2), 2); this.at.setUsage(THREE.DynamicDrawUsage); this.size.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aAt', this.at); g.setAttribute('aSize', this.size); g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'attribute vec4 aAt; attribute vec2 aSize; varying vec2 vUv; varying float vSeed; void main() { vec3 to = cameraPosition - aAt.xyz; vec2 d = normalize(to.xz + vec2(1e-4)); vec3 p = aAt.xyz + vec3(d.y, 0.0, -d.x) * position.x * aSize.x + vec3(0.0, position.y * aSize.y, 0.0) + vec3(d.x, 0.0, d.y) * 0.12 * aSize.x; vUv = vec2(position.x * 2.0, position.y); vSeed = aAt.w; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }',
      fragmentShader: `uniform float uTime; varying vec2 vUv; varying float vSeed; ${NOISE} void main() { float y = vUv.y, t = mod(uTime, 600.0); vec2 q = vec2(vUv.x * 1.6 + vSeed * 7.3, y * 1.9 - t * 1.75); float n = n1(q * 1.7) * 0.6 + n1(q * 3.9 + 5.0) * 0.4; float x = vUv.x + (n1(vec2(vSeed * 3.0, y * 2.2 - t * 1.5)) - 0.5) * 0.95 * y; float w = 0.92 * pow(max(1.0 - y, 0.0), 0.62) * smoothstep(-0.12, 0.16, y); float f = 1.0 - abs(x) / max(w, 1e-3); f = f * 1.5 + (n - 0.62) * (0.7 + 2.1 * y); float a = smoothstep(0.0, 0.38, f); if (a < 0.01) discard; float hot = clamp(f * 0.95 - y * 0.55, 0.0, 1.0); vec3 c = mix(vec3(1.0, 0.13, 0.01), vec3(1.0, 0.45, 0.04), smoothstep(0.0, 0.45, hot)); c = mix(c, vec3(1.0, 0.88, 0.42), smoothstep(0.35, 0.95, hot)); gl_FragColor = vec4(c * 1.25, a * (0.96 - 0.35 * y));${END}` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.most = most; scene.add(this.mesh); this.n = 0;
  }
  begin() { this.n = 0; }
  add(x, y, z, w, h, seed) { if (this.n >= this.most) return; this.at.setXYZW(this.n, x, y, z, seed); this.size.setXY(this.n++, w, h); }
  end() { this.mesh.geometry.instanceCount = this.n; this.mesh.visible = this.n > 0; this.at.needsUpdate = this.size.needsUpdate = true; }
}
/** Sparks and smoke over the nearest fire. */
class Embers {
  constructor(scene) {
    const n = 150, r = mulberry32(5), a = new Float32Array(n * 4).map(() => r()), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aR', new THREE.BufferAttribute(a, 4)); g.setAttribute('aK', new THREE.Float32BufferAttribute(Array.from({ length: n }, (_, i) => +(i < 44)), 1));
    this.u = { uTime: U.uTime, uAt: { value: new THREE.Vector3() }, uBoost: { value: 0 }, uHigh: { value: 700 }, uLight: { value: 1 } };
    this.mesh = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: 'attribute vec4 aR; attribute float aK; uniform float uTime, uBoost, uHigh; uniform vec3 uAt; varying float vA, vK, vT; void main() { float smoke = aK, life = mix(1.1 + aR.x * 1.6, 5.5, smoke), k = fract(uTime / life + aR.y), age = k * life; vec3 p = uAt; float turn = aR.z * 6.283; p.xz += vec2(sin(turn), cos(turn)) * (0.1 + 0.4 * aR.w); if (smoke > 0.5) { p.y += 1.5 + age * 1.15; p.xz += vec2(0.42, 0.2) * age * (0.6 + 0.5 * aR.x) + vec2(sin(age * 1.7 + turn), cos(age * 1.3 + turn)) * 0.16 * age; } else { p.y += 0.5 + age * (1.6 + 1.5 * aR.x) * (1.0 + 0.5 * uBoost); p.xz += vec2(sin(age * 5.0 + turn * 3.0), cos(age * 4.0 + turn)) * 0.24 * age + vec2(0.4, 0.2) * age; } vec4 v = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v; float size = smoke > 0.5 ? 0.5 + 0.42 * age : 0.035 + 0.03 * aR.w; gl_PointSize = clamp(size * uHigh * projectionMatrix[1][1] * 0.5 / -v.z, 1.0, 420.0); vK = smoke; vT = k; vA = smoke > 0.5 ? 0.17 * smoothstep(0.0, 0.12, k) * (1.0 - k) : (aR.w < 0.3 + 0.7 * uBoost ? 1.0 - k * k : 0.0); }',
      fragmentShader: `varying float vA, vK, vT; uniform float uLight; void main() { vec2 d = gl_PointCoord - 0.5; float r = 1.0 - smoothstep(vK > 0.5 ? 0.0 : 0.25, 0.5, length(d)); if (r * vA < 0.004) discard; vec3 c = vK > 0.5 ? mix(vec3(0.5, 0.36, 0.28), vec3(0.62, 0.65, 0.7), min(1.0, vT * 3.0)) * uLight : mix(vec3(1.0, 0.8, 0.35), vec3(1.0, 0.25, 0.04), vT) * 1.5; gl_FragColor = vec4(c, r * vA);${END}` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.visible = false; scene.add(this.mesh);
  }
}

// ---- Fireworks: every rocket is one slot of points, moved by the graphics card
const SLOTS = 40, SPARKS = 595, LIFE = [2.6, 2.4, 4.6, 3.2, 2.5, 2.7, 3.0];
/** Where the sparks of each kind fly: unit direction and how far behind each point of a trail follows. */
class Sky {
  constructor(scene) {
    const total = SLOTS * SPARKS, slot = new Float32Array(total), rnd = new Float32Array(total * 4), r = mulberry32(19); for (let i = 0; i < total; i++) { slot[i] = Math.floor(i / SPARKS); rnd.set([(i % SPARKS) / SPARKS, r(), r(), r()], i * 4); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(total * 3), 3)); g.setAttribute('aSlot', new THREE.BufferAttribute(slot, 1)); g.setAttribute('aR', new THREE.BufferAttribute(rnd, 4));
    const v4 = () => Array.from({ length: SLOTS }, () => new THREE.Vector4(0, 0, 0, -1)); this.u = { uAt: { value: v4() }, uHow: { value: v4() }, uA: { value: v4() }, uB: { value: v4() }, uHigh: { value: 700 } }; this.age = new Float32Array(SLOTS).fill(99); this.info = Array(SLOTS).fill(null); this.next = 0; this.flash = 0; this.tint = new THREE.Color();
    this.mesh = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float aSlot; attribute vec4 aR; uniform vec4 uAt[${SLOTS}], uHow[${SLOTS}], uA[${SLOTS}], uB[${SLOTS}]; uniform float uHigh; varying vec3 vC; varying float vA;
        // uAt: ground and age; uHow: height, kind, size, turn; uA, uB: colours, life, seed
        vec3 aim(float kind, float d, float turn) { float n = 85.0, i = floor(d * n), y = 1.0 - 2.0 * (i + 0.5) / n, a = i * 2.39996, s = sqrt(1.0 - y * y); vec3 v = vec3(cos(a) * s, y, sin(a) * s);
          if (kind > 0.5 && kind < 1.5) { a = (i - 24.0) / 61.0 * 6.28318; v = i < 24.0 ? v * 0.38 : vec3(cos(a), 0.34 * sin(a + turn), sin(a)); }
          else if (kind > 2.5 && kind < 3.5) { float b = mod(i, 11.0); a = b / 11.0 * 6.28318 + turn; v = vec3(cos(a) * 0.85, 0.55 + 0.25 * sin(b * 2.0), sin(a) * 0.85) * (1.0 - 0.05 * floor(i / 11.0)); }
          else if (kind > 3.5 && kind < 4.5) { float b = i / n * 10.0, k = fract(b), c = floor(b), r0 = mod(c, 2.0) < 0.5 ? 1.0 : 0.42, r1 = mod(c, 2.0) < 0.5 ? 0.42 : 1.0, a0 = c * 0.628318, a1 = a0 + 0.628318; vec2 q = mix(vec2(sin(a0), cos(a0)) * r0, vec2(sin(a1), cos(a1)) * r1, k); v = vec3(q.x * cos(turn), q.y, q.x * sin(turn)); }
          else if (kind > 4.5 && kind < 5.5) { a = i / n * 6.28318; float x = 16.0 * pow(sin(a), 3.0), h = 13.0 * cos(a) - 5.0 * cos(2.0 * a) - 2.0 * cos(3.0 * a) - cos(4.0 * a); v = vec3(x * cos(turn), h + 2.0, x * sin(turn)) / 16.5; }
          return v; }
        void main() { int s = int(aSlot + 0.5); vec4 at = uAt[s], how = uHow[s], ca = uA[s], cb = uB[s]; float t = at.w; vA = 0.0; vC = vec3(0.0); gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; if (t < 0.0 || t > ${RISE.toFixed(1)} + ca.w) return;
          vec3 p = at.xyz; float size, kind = how.y;
          if (t < ${RISE.toFixed(1)}) { if (aR.x > 0.3) return; float late = aR.x * 1.6, u = t - late * 0.5; if (u < 0.0) return; float k = u / ${RISE.toFixed(1)}, e = 1.0 - (1.0 - k) * (1.0 - k); p.y += how.x * e; p.x += sin(u * 9.0 + how.w) * 0.35 + (aR.y - 0.5) * 1.6 * late; p.z += cos(u * 8.0 + how.w) * 0.35 + (aR.z - 0.5) * 1.6 * late; p.y -= late * late * 7.0; vC = vec3(1.0, 0.72, 0.34) * 1.4; vA = (1.0 - late / 0.48) * (0.5 + 0.5 * aR.w); size = 1.5; }
          else { float b = t - ${RISE.toFixed(1)}, lag = floor(fract(aR.x * 85.0 + 0.001) * 7.0), u = max(0.0, b - lag * (kind > 1.5 && kind < 3.5 ? 0.085 : 0.034)); vec3 d = aim(kind, aR.x, how.w); float out0 = (kind > 1.5 && kind < 2.5 ? 26.0 : 40.0) * how.z, drag = kind > 1.5 && kind < 2.5 ? 0.95 : 1.75; if (kind < 0.5 || kind > 5.5) out0 *= mod(floor(aR.x * 85.0), 3.0) < 0.5 ? 0.55 : 1.0; d += (aR.zwy - 0.5) * 0.06;
            p.y += how.x; p += d * out0 * (1.0 - exp(-drag * u)) / drag; p.y -= (kind > 1.5 && kind < 2.5 ? 2.3 : 2.9) * u * u / (1.0 + 0.35 * u); float k = b / ca.w; vA = pow(1.0 - k, 1.35) * (1.0 - 0.125 * lag); vec3 one = mod(floor(aR.x * 85.0), 3.0) < 0.5 ? cb.rgb : ca.rgb; vC = mix(one, vec3(1.0, 0.95, 0.85), exp(-b * 6.0)) * 2.6; if (kind > 1.5 && kind < 2.5) vC = mix(vC, vec3(1.0, 0.35, 0.08), k * 0.7);
            if (kind > 5.5 && k > 0.35) { float f = fract(sin(dot(vec2(aR.z * 91.0, floor(b * 14.0)), vec2(12.9898, 78.233))) * 43758.5453); vA *= f > 0.62 ? 2.4 : 0.1; vC = mix(vC, vec3(1.6), 0.6); } else vA *= 0.75 + 0.25 * sin(b * 31.0 + aR.w * 40.0); size = 3.1 - 0.3 * lag; if (aR.x < 0.0016) { p = at.xyz + vec3(0.0, how.x, 0.0); size = 75.0 * how.z; vA = 0.85 * exp(-b * 6.5); } }
          vec4 v = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v; float px = size * uHigh * projectionMatrix[1][1] * 0.5 / -v.z; vA *= min(1.0, px / 1.6); gl_PointSize = clamp(px, 1.6, uHigh * 0.4); }`,
      fragmentShader: `varying vec3 vC; varying float vA; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; float a = vA * (exp(-r * r * 5.0) + 0.5 * exp(-r * r * 26.0)) * smoothstep(1.0, 0.75, r); if (a < 0.003) discard; gl_FragColor = vec4(vC * a, a);${END}` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.visible = false; scene.add(this.mesh); this.c = new THREE.Color();
  }
  fire(s) {
    let i = this.next, old = -1; for (let k = 0; k < SLOTS; k++) { const j = (this.next + k) % SLOTS; if (!this.info[j]) { i = j; break; } if (this.age[j] > old) { old = this.age[j]; i = j; } } this.next = (i + 1) % SLOTS; const { uAt, uHow, uA, uB } = this.u, a = this.c.setHex(s.a);
    uA.value[i].set(a.r, a.g, a.b, LIFE[s.kind]); this.c.setHex(s.b); uB.value[i].set(this.c.r, this.c.g, this.c.b, s.seed); uAt.value[i].set(s.x, s.y, s.z, s.late); uHow.value[i].set(s.h, s.kind, s.size, s.turn); this.age[i] = s.late; this.info[i] = s;
  }
  update(dt, cam) {
    let any = false; this.flash *= Math.exp(-5 * dt); for (let i = 0; i < SLOTS; i++) { const s = this.info[i]; if (!s) continue; const was = this.age[i]; this.age[i] += dt; this.u.uAt.value[i].w = this.age[i]; any = true; if (was < RISE && this.age[i] >= RISE) { const d = Math.hypot(s.x - cam.x, s.y + s.h - cam.y, s.z - cam.z), k = Math.min(1, 260 / (d + 90)) * s.size; if (k > this.flash * 0.6) { this.flash = Math.max(this.flash, k); this.tint.setHex(s.a); } } if (this.age[i] > RISE + LIFE[s.kind]) { this.info[i] = null; this.u.uAt.value[i].w = -1; } }
    this.mesh.visible = any;
  }
}

const TORCHES = 44;
export class WinterView {
  /** ctx: { scene, scenery, atmosphere, renderer } */
  constructor(ctx) {
    Object.assign(this, ctx); const { scene } = this; for (const m of markets) this.market(m);
    for (const f of fires) if (!f.market) { const o = new THREE.Mesh(merge(move(pyre(true), f, f.y - 0.05)), painted()); o.castShadow = o.receiveShadow = true; addCullable(scene, o, f.x, f.z, 380); }
    this.flames = new Flames(scene, 3 * fires.length + TORCHES * 2); this.embers = new Embers(scene); this.sky = new Sky(scene); this.time = 0; this.high = 1;
    const wood = merge([[cyl(0.02, 0.026, 0.62, 0, 0.1, 0, 8), 0x7a5232, WOOD], [cyl(0.04, 0.028, 0.16, 0, 0.44, 0, 10), 0x2a1a10, CLOTH], [new THREE.TorusGeometry(0.037, 0.007, 5, 12).rotateX(PI / 2).translate(0, 0.38, 0), 0x9aa4b5, METAL]]); this.sticks = this.many(wood, painted(), TORCHES);
    this.mugs = this.many(merge((() => { const p = []; mug((g, c, k) => p.push([g, c, k]), 0, -0.05, 0, RED); p.push([cyl(0.044, 0.044, 0.01, 0, 0.045, 0, 14), 0x4a0f1e, 0], [new THREE.TorusGeometry(0.047, 0.004, 4, 14).rotateX(PI / 2).translate(0, 0.02, 0), CREAM, 0]); return p; })()), painted(), 8);
    const disc = new THREE.CircleGeometry(1, 26).rotateX(-PI / 2), col = []; for (let i = 0; i < disc.attributes.position.count; i++) col.push(...(i ? [0, 0, 0] : [0.62, 0.3, 0.09])); disc.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    this.poolMat = new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); this.pools = this.many(disc, this.poolMat, TORCHES); this.pools.castShadow = false; this.pools.renderOrder = 2;
    this.baubles = this.many(merge([[new THREE.SphereGeometry(0.13, 16, 12), 0xffffff, METAL], [cyl(0.03, 0.03, 0.05, 0, 0.14, 0, 8), 0xf2d06a, METAL]]), painted(), 60); this.shown = '';
  }
  many(geo, mat, n) { const m = new THREE.InstancedMesh(geo, mat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = true; this.scene.add(m); return m; }
  market(m) {
    const solid = [], lit = [], all = new THREE.Group();
    m.stalls.forEach((s, i) => { const o = stall(s, m.n * 7 + i); solid.push(...move(o.solid, s)); lit.push(...move(o.lit, s)); const t = textPlane(s.sign, 2.2, 0.42, { bg: '#4a2a18', fg: '#ffe2a8', edge: '#e8b45a' }), f = (z, y) => { t.position.set(s.x + Math.sin(s.yaw) * z, s.y + y, s.z + Math.cos(s.yaw) * z); t.rotation.y = s.yaw; }; f(1.5, 2.78); all.add(t); });
    // The tree: a real fir, a chain of lights around it, baubles and a star
    const { tree } = m, fir = this.fir ??= (() => { const g = firNear(); g.computeBoundingBox(); return { g, mat: firMaterial(), h: g.boundingBox.max.y, r: g.boundingBox.max.x }; })(), k = TREE.high / fir.h, one = new THREE.InstancedMesh(fir.g, fir.mat, 1); one.setMatrixAt(0, M.compose(P.set(tree.x, tree.y - 0.2, tree.z), Q.identity(), S.set(k * 1.12, k, k * 1.12))); one.setColorAt(0, new THREE.Color(0.86, 0.92, 0.86)); one.castShadow = one.receiveShadow = true; one.computeBoundingSphere(); all.add(one);
    m.wide = (y) => fir.r * k * 1.12 * 0.8 * Math.pow(Math.max(0.02, 1 - y / TREE.high), 0.85); const BALL = [0xd8202f, 0xf2b21c, 0x1c6fd1, 0xc9d2e0];
    for (let i = 0; i < 150; i++) { const y = 1.6 + (i / 150) * (TREE.high - 2), a = i * 0.47, r = m.wide(y) + 0.05; lit.push([ball(0.06, tree.x + Math.sin(a) * r, tree.y + y, tree.z + Math.cos(a) * r, 7), BULB[i % 6], 1]); } for (let i = 0; i < 64; i++) { const y = 1.5 + Math.pow(i / 64, 1.15) * (TREE.high - 2.4), a = i * 2.39996 + 0.4, r = m.wide(y) * 0.97, x = tree.x + Math.sin(a) * r, z = tree.z + Math.cos(a) * r; solid.push([ball(0.12, x, tree.y + y, z, 12), BALL[i % 4], METAL], [cyl(0.03, 0.03, 0.05, x, tree.y + y + 0.13, z, 7), 0xf2d06a, METAL]); }
    for (const t of [0, PI / 2]) lit.push([star(0.55, 0.1).rotateY(t + m.yaw).translate(tree.x, tree.y + TREE.high + 0.35, tree.z), 0xffd24a, 1]);
    for (let i = 0; i < 9; i++) { const a = i * 0.7, r = 1.55 + 0.3 * Math.sin(i * 3), s = 0.3 + 0.12 * Math.sin(i * 5), x = tree.x + Math.sin(a) * r, z = tree.z + Math.cos(a) * r, y = getTerrainHeight(x, z) + s * 0.38, g = (q) => q.rotateY(i).translate(x, y, z), c = [RED, 0x2f9a4c, 0x1c6fd1, 0xf4f4f4, 0xff7ab8][i % 5], b = i % 5 === 0 || i % 5 === 4 ? 0xf2b21c : RED; solid.push([g(box(s, s * 0.8, s)), c, 0], [g(box(s * 0.16, s * 0.82, s * 1.02)), b, 0], [g(box(s * 1.02, s * 0.82, s * 0.16)), b, 0]); }
    // Poles, wires, the arch, sleigh, logs and the fire
    const top = new THREE.Vector3(tree.x, tree.y + TREE.high * 0.72, tree.z), ends = []; for (const q of m.poles) { solid.push([cyl(0.06, 0.09, 4.9, q.x, q.y + 2.25, q.z), 0x5c3a22, WOOD], [ball(0.12, q.x, q.y + 4.75, q.z, 12), 0xf2b21c, METAL], [pillow(0.34, 0.14, 0.34, q.x).translate(q.x, q.y + 4.88, q.z), 0xf6faff, SNOW]); ends.push(new THREE.Vector3(q.x, q.y + 4.55, q.z)); }
    for (const q of m.arch.legs) { solid.push([box(0.26, 4.5, 0.26, q.x, q.y + 2, q.z), 0x5c3a22, WOOD]); for (let i = 0; i < 22; i++) solid.push([ball(0.1, q.x + Math.sin(i * 1.9) * 0.19, q.y + 0.4 + i * 0.17, q.z + Math.cos(i * 1.9) * 0.19, 6), i % 5 ? 0x24583c : RED, CLOTH]); ends.push(new THREE.Vector3(q.x, q.y + 4.1, q.z)); }
    const [a0, a1] = m.arch.legs, high = Math.max(a0.y, a1.y) + 4.1, bow = new THREE.CatmullRomCurve3([0, 0.25, 0.5, 0.75, 1].map((k) => new THREE.Vector3(a0.x + (a1.x - a0.x) * k, high + 0.85 * Math.sin(k * PI), a0.z + (a1.z - a0.z) * k))); solid.push([new THREE.TubeGeometry(bow, 24, 0.13, 8), 0x24583c, CLOTH]); for (let i = 1; i < 20; i++) { const p = bow.getPoint(i / 20); lit.push([ball(0.06, p.x, p.y - 0.08, p.z + 0.02, 7), BULB[i % 6], 1]); }
    const sign = textPlane(m.name, ARCH.half * 1.75, 0.8, { bg: '#7a1620', fg: '#fff2d0', edge: '#f2b21c', glow: '#ffb84a' }); sign.position.set(m.arch.x, high - 0.2, m.arch.z); sign.rotation.y = m.yaw; const back = sign.clone(); back.rotation.y += PI; sign.position.addScaledVector(N.set(Math.sin(m.yaw), 0, Math.cos(m.yaw)), 0.03); all.add(sign, back);
    ends.push(...m.stalls.map((s) => new THREE.Vector3(s.x + Math.sin(s.yaw) * 1.45, s.y + 2.95, s.z + Math.cos(s.yaw) * 1.45))); ends.forEach((e, i) => garland(top, e, 0.9, solid, lit, i));
    solid.push(...move(sleigh(), m.sleigh, m.sleigh.y - 0.04)); for (const q of m.logs) solid.push(...move(seat(), q, q.y - 0.05)); const f = fires[m.n]; solid.push(...move(pyre(false), f, f.y - 0.05));
    const s = new THREE.Mesh(merge(solid), painted()), g = new THREE.Mesh(merge(lit), glow); s.castShadow = s.receiveShadow = true; all.add(s, g); addCullable(this.scene, all, m.x, m.z, 460);
  }
  /** Everything that moves. holders: [{ rider, p }] who may hold a torch or a mug; me: the player's own, whose torch throws real light. */
  update(dt, winter, holders, me, cam) {
    this.time += dt; const { flames, embers, scenery, atmosphere, time } = this, night = atmosphere.state?.night ?? 0, close = (o, d) => Math.abs(o.x - cam.x) < d && Math.abs(o.z - cam.z) < d; this.renderer.getDrawingBufferSize(this.buf ??= new THREE.Vector2()); embers.u.uHigh.value = this.sky.u.uHigh.value = this.buf.y;
    for (const s of winter.up.splice(0)) this.sky.fire(s); this.sky.update(dt, cam); if (this.sky.flash > 0.01) { const f = this.sky.flash * (0.25 + 0.75 * night); scenery.hemi.intensity += f * 0.6; scenery.hemi.color.lerp(this.sky.tint, Math.min(0.4, f * 0.6)); atmosphere.wait = 0; } // the sky paints itself anew before the next picture, so nothing adds up
    flames.begin(); let best = null, far = 160; for (const f of fires) { if (!close(f, 900)) continue; const b = Math.max(0, winter.flare[f.i]) / FLARE, up = 1 + 0.75 * Math.sqrt(b); for (let i = 0; i < 3; i++) { const a = i * 2.1 + f.i; flames.add(f.x + Math.sin(a) * 0.2, f.y + 0.1, f.z + Math.cos(a) * 0.2, (i ? 1.05 : 1.5) * (0.85 + 0.15 * up), (i ? 1.45 : 2.1) * up * (1 + 0.06 * Math.sin(time * 7 + i * 2)), f.i * 0.37 + i * 0.61); } const d = Math.hypot(f.x - cam.x, f.z - cam.z); if (d < far) { far = d; best = f; embers.u.uBoost.value = Math.min(1, b * 1.4); } }
    embers.mesh.visible = !!best; if (best) { embers.u.uAt.value.set(best.x, best.y, best.z); embers.u.uLight.value = 0.35 + 0.65 * (1 - night); }
    // Torches and mugs in people's hands
    let n = 0, k = 0, mine = null; this.poolMat.color.setScalar(0.12 + 0.88 * night); for (const { rider, p } of holders) {
      if (p.mug && k < 8 && rider.root?.visible !== false && close(p.pos, 45)) { const h = rider.joints.haR; this.mugs.setMatrixAt(k++, M.compose(P.set(h.x, h.y + 0.03, h.z), Q.setFromEuler(E.set(p.sip ? -0.6 : 0, p.yaw, 0, 'YXZ')), S.setScalar(1))); }
      if (!p.torch || n >= TORCHES || !close(p.pos, 900)) continue; const h = rider.joints.haR, sway = Math.sin(time * 2 + n) * 0.06; Q.setFromEuler(E.set(-0.12 + sway, p.yaw, 0.1, 'YXZ')); P.set(h.x, h.y, h.z); this.sticks.setMatrixAt(n, M.compose(P, Q, S.setScalar(1))); N.set(0, 0.5, 0).applyQuaternion(Q).add(P); const v = 0.92 + 0.12 * Math.sin(time * 11 + n * 3), lean = Math.min(0.4, (p.speed || 0) * 0.03); flames.add(N.x - Math.sin(p.yaw) * lean * 0.3, N.y - 0.07, N.z - Math.cos(p.yaw) * lean * 0.3, 0.3, 0.58 * v, n * 0.31 + 0.13); if (p === me) mine = N.clone();
      const y = surfaceHeight(P.x, P.z); surfaceNormal(P.x, P.z, N); this.pools.setMatrixAt(n++, M.compose(P.set(P.x, y + 0.1, P.z), Q.setFromUnitVectors(UP, N), S.setScalar(4.2 * v)));
    }
    flames.end(); for (const [m, c] of [[this.sticks, n], [this.pools, n], [this.mugs, k]]) { m.count = c; m.visible = c > 0; if (c) m.instanceMatrix.needsUpdate = true; }
    // The one real lamp follows my torch; without one it goes to the nearest lamp or fire, see atmosphere.js.
    const { near } = atmosphere; if (mine && night > 0.05) { near.position.copy(mine).y += 0.35; near.intensity = (15 + 3 * Math.sin(time * 13) + 2 * Math.sin(time * 29)) * night; near.color.setHex(0xffa04a); this.held = true; } else if (this.held) { this.held = false; near.intensity = 0; near.color.setHex(0xffdfa8); } else if (best && far < 30 && near.intensity > 1 && Math.hypot(near.position.x - best.x, near.position.z - best.z) < 0.1) { near.intensity *= 0.93 + 0.1 * Math.sin(time * 9) + 0.05 * Math.sin(time * 23); near.color.setHex(0xffa552); this.warm = true; } else if (this.warm) { this.warm = false; near.color.setHex(0xffdfa8); }
    this.hang(winter.hung, cam);
  }
  /** Baubles players have hung on the tree of the nearest market. */
  hang(hung, cam) {
    const m = markets.find((o) => Math.abs(o.x - cam.x) < 300 && Math.abs(o.z - cam.z) < 300), key = m ? m.n + ',' + hung[m.n] : ''; if (key === this.shown) return; this.shown = key; const b = this.baubles, n = m ? Math.min(60, hung[m.n]) : 0; b.count = n; b.visible = n > 0; if (!n) return;
    const C = [0xffd21f, 0xff4f9a, 0x19e0ff, 0x7dff6b, 0xffffff, 0xff7a1a]; for (let i = 0; i < n; i++) { const y = 1.5 + ((i * 0.618) % 1) * 2.6, a = m.yaw + (i * 2.39996) % 6.283, r = m.wide(y) + 0.16; b.setMatrixAt(i, M.compose(P.set(m.tree.x + Math.sin(a) * r, m.tree.y + y, m.tree.z + Math.cos(a) * r), Q.identity(), S.setScalar(1))); b.setColorAt(i, this.sky.c.setHex(C[i % 6])); } b.instanceMatrix.needsUpdate = b.instanceColor.needsUpdate = true;
  }
}
