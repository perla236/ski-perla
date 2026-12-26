// Furniture that only stands in a cabin of your own. Mixed into Interior (interior.js): each draws itself at the origin facing +z.
import * as THREE from '../vendor/three.module.js';
import { WOOD, METAL, CLOTH } from './surfaces.js';
import { CUPS } from './trophies.js';

const PI = Math.PI, box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), cyl = (a, b, h, x = 0, y = 0, z = 0, n = 16) => new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z), ball = (r, x, y, z) => new THREE.SphereGeometry(r, 14, 10).translate(x, y, z);
const METALS = [0x4a4238, 0xb06a3a, 0xc4ccd6, 0xe2ab2e], legs = (w, d, h, t = 0.07, c = 0x5c3a22) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => [box(t, h, t, a * (w / 2 - t), h / 2, b * (d / 2 - t)), c, WOOD]);
/** A cup with two handles; every size has its own shape on top. */
function cupParts(tier, i) {
  const c = METALS[tier], s = 0.8 + tier * 0.12, y = 0.09, bowl = new THREE.LatheGeometry([[0.018, 0], [0.026, 0.05], [0.02, 0.09], [0.075, 0.14], [0.1, 0.21], [0.108, 0.29], [0.1, 0.29], [0.09, 0.21], [0, 0.17]].map(([x, h]) => new THREE.Vector2(x * s, h * s)), 22).translate(0, y, 0), out = [[box(0.2, 0.09, 0.2, 0, 0.045, 0), 0x2a1a10, WOOD], [bowl, c, METAL], [cyl(0.06 * s, 0.075, 0.02, 0, y + 0.01, 0), c, METAL]];
  for (const k of [-1, 1]) out.push([new THREE.TorusGeometry(0.05 * s, 0.011, 7, 14).scale(0.8, 1.15, 1).translate(k * 0.125 * s, y + 0.215 * s, 0), c, METAL]);
  if (tier > 1) out.push([ball(0.05 * s, 0, y + 0.31 * s, 0), c, METAL]); if (tier > 2) out.push(i % 2 ? [new THREE.ConeGeometry(0.03, 0.14, 5).translate(0, y + 0.46 * s, 0), c, METAL] : [new THREE.OctahedronGeometry(0.055).translate(0, y + 0.45 * s, 0), c, METAL]); return out;
}
export const homeFurniture = {
  /** Two boards of cups along the back wall, race medals above them. */
  shelf(o, room) {
    const { cups, medals } = room.stop.who, half = o.half, step = (half * 2 - 0.2) / 6;
    this.add(o, [box(half * 2 + 0.1, 1.72, 0.05, 0, 1.72, -0.16), 0x8a6238, WOOD], [box(half * 2 + 0.1, 0.62, 0.34, 0, 0.31, 0), 0x5c3a22, WOOD], [box(half * 2 + 0.2, 0.05, 0.4, 0, 0.64, 0), 0x3a2417, WOOD]);
    for (let i = 0; i < 6; i++) this.add({ ...o, x: o.x - half + 0.1 + step * (i + 0.5), z: o.z + 0.175 }, [box(step - 0.08, 0.46, 0.03, 0, 0.32, 0), 0x6b4226, WOOD], [ball(0.022, 0, 0.42, 0.025), 0xb8862d, METAL]);
    for (const y of [1.1, 1.78]) { this.add(o, [box(half * 2 + 0.1, 0.05, 0.34, 0, y, 0), 0x3a2417, WOOD]); this.lit(o, [box(half * 2 - 0.1, 0.018, 0.03, 0, y + 0.62, -0.12), 0xffe2b0]); }
    const lamp = new THREE.PointLight(0xfff0d8, 5, 4.5, 1.6); lamp.position.set(o.x, 2.2, o.z + 1.1); this.group.add(lamp);
    CUPS.forEach((cup, i) => {
      const x = o.x - half + 0.1 + step * ((i % 6) + 0.5), y = i < 6 ? 1.805 : 1.125, tier = cups[i] || 0; if (tier) this.add({ x, z: o.z + 0.02, y }, ...cupParts(tier, i)); else this.add({ x, z: o.z + 0.02, y }, [box(0.2, 0.05, 0.2, 0, 0.025, 0), 0x2a1a10, WOOD]);
      this.sign(cup.name, Math.min(step - 0.06, 0.8), 0.11, x, y - 0.03, o.z + 0.178, 0, tier ? { bg: '#c9962f', fg: '#1b120a' } : { bg: '#2a1a10', fg: '#9a8468' });
    });
    const all = medals.flatMap((n, i) => Array(n).fill(3 - i)).slice(0, 48), gap = Math.min(0.24, (half * 2 - 0.2) / Math.max(1, all.length)); this.add(o, [new THREE.CylinderGeometry(0.014, 0.014, half * 2, 8).rotateZ(PI / 2).translate(0, room.h - 0.42, -0.06), 0xb8862d, METAL]);
    all.forEach((tier, i) => this.add({ x: o.x - half + 0.15 + i * gap, z: o.z - 0.05, y: room.h - 0.42 }, [box(0.045, 0.2, 0.012, 0, -0.1, 0), i % 2 ? 0x26548c : 0xb3202c, CLOTH], [new THREE.CylinderGeometry(0.052, 0.052, 0.016, 18).rotateX(PI / 2).translate(0, -0.245, 0.004), METALS[tier], METAL]));
  },
  /** Double bed; the owner's skis and board hang behind it. */
  cot(o, room, L) {
    this.add(o, [box(1.6, 0.3, 2.15, 0, 0.3, 0), 0x7a4e2e, WOOD], [box(1.7, 1.05, 0.1, 0, 0.62, -1.06), 0x5c3a22, WOOD], [box(1.7, 0.6, 0.1, 0, 0.4, 1.06), 0x5c3a22, WOOD], [box(1.5, 0.2, 2, 0, 0.53, 0), 0xf0ece2, CLOTH], [box(1.6, 0.09, 1.3, 0, 0.64, 0.32), L.cloth, CLOTH], [box(1.62, 0.1, 0.22, 0, 0.655, -0.36), 0xf0ece2, CLOTH], ...[-0.38, 0.38].map((x) => [new THREE.SphereGeometry(0.3, 14, 8).scale(1.1, 0.35, 0.66).translate(x, 0.7, -0.74), 0xffffff, CLOTH]));
    const x = o.x, z = o.z - 1.13, P = this.gear(room.stop.who); if (P.ski) for (const s of [-1, 1]) this.hang(s < 0 ? P.ski.skiL : P.ski.skiR, x - 0.28 + s * 0.07, 2.08, z + 0.02, -PI / 2, PI); if (P.board) this.hang(P.board.board, x + 0.33, 2.02, z + 0.03, -PI / 2, PI);
  },
  plan(o) {
    this.add(o, [box(1.5, 0.05, 0.62, 0, 0.75, 0), 0x8a5a34, WOOD], ...legs(1.45, 0.6, 0.74), [box(0.5, 0.012, 0.36, -0.2, 0.782, 0.05), 0xe9e4d8, 0], [box(0.36, 0.013, 0.02, -0.2, 0.784, 0.05), 0x2f5a8c, 0], [box(0.02, 0.013, 0.26, -0.1, 0.784, 0.05), 0x2f5a8c, 0], [cyl(0.045, 0.04, 0.1, 0.38, 0.825, -0.05), 0x2f6b45, 0], [cyl(0.006, 0.006, 0.16, 0.37, 0.9, -0.05, 5), 0xffc531, 0], [cyl(0.006, 0.006, 0.17, 0.4, 0.9, -0.04, 5), 0xd8202f, 0], [cyl(0.08, 0.1, 0.03, 0.6, 0.79, -0.12), 0x30343f, METAL], [cyl(0.012, 0.012, 0.3, 0.6, 0.94, -0.12, 8), 0x30343f, METAL], [cyl(0.05, 0.12, 0.13, 0.6, 1.12, -0.12), 0x2f6b45, 0]); this.lit(o, [ball(0.04, 0.6, 1.06, -0.12), 0xffe2b0]);
  },
  chairs(o) { for (const s of [-0.62, 0.62]) this.add({ ...o, x: o.x + s * Math.cos(o.yaw), z: o.z - s * Math.sin(o.yaw) }, [box(0.72, 0.26, 0.72, 0, 0.3, 0), 0x4f6b4a, CLOTH], [box(0.72, 0.62, 0.18).rotateX(-0.14).translate(0, 0.68, -0.32), 0x4f6b4a, CLOTH], [box(0.15, 0.42, 0.72, -0.38, 0.4, 0), 0x435c3f, CLOTH], [box(0.15, 0.42, 0.72, 0.38, 0.4, 0), 0x435c3f, CLOTH], [box(0.42, 0.14, 0.4, 0, 0.48, 0.04), 0xe0c9a0, CLOTH], ...legs(0.7, 0.7, 0.18)); },
  fur(o) { this.add(o, [box(1.9, 0.08, 0.5, 0, 0.42, 0), 0x7a4e2e, WOOD], ...legs(1.8, 0.48, 0.4, 0.1), ...[-0.55, 0, 0.55].map((x, i) => [new THREE.SphereGeometry(0.42, 14, 8).scale(1, 0.13, 0.8).translate(x, 0.48 + i * 0.004, 0.02), [0xe9e2d2, 0xd9cdb6, 0xefe9dc][i], CLOTH])); },
  pool(o) {
    this.add(o, [box(2.6, 0.2, 1.46, 0, 0.72, 0), 0x5a2f1c, WOOD], [box(2.3, 0.03, 1.16, 0, 0.825, 0), 0x1f7a4a, CLOTH], ...[-1, 1].flatMap((s) => [[box(2.6, 0.09, 0.15, 0, 0.86, s * 0.655), 0x6b3a22, WOOD], [box(0.15, 0.09, 1.46, s * 1.225, 0.86, 0), 0x6b3a22, WOOD], [box(2.3, 0.05, 0.03, 0, 0.85, s * 0.57), 0x176038, CLOTH]]), ...[-1, 0, 1].flatMap((x) => [-1, 1].map((z) => [cyl(0.062, 0.062, 0.012, x * 1.13, 0.909, z * 0.6), 0x0c0c0e, 0])), ...[-1, 1].flatMap((x) => [-1, 1].map((z) => [cyl(0.09, 0.06, 0.64, x * 1.05, 0.32, z * 0.52, 12), 0x5a2f1c, WOOD])));
    const C = [0xffc531, 0x1c4fa8, 0xd8202f, 0x7a3fd1, 0xff7a1a, 0x1f7a4a, 0x8c2030, 0x15161c, 0xffc531, 0x1c4fa8]; let n = 0; for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) this.add(o, [ball(0.03, 0.5 + r * 0.053, 0.87, (i - r / 2) * 0.062), C[n++], 0]); this.add(o, [ball(0.03, -0.6, 0.87, 0.08), 0xffffff, 0], [new THREE.CylinderGeometry(0.008, 0.016, 1.4, 8).rotateZ(PI / 2 - 0.05).translate(-0.55, 0.96, 0.25), 0xd9b27a, WOOD]);
  },
  tree(o) {
    this.add(o, [cyl(0.05, 0.06, 0.4, 0, 0.2, 0, 8), 0x5c3a22, WOOD], [cyl(0.24, 0.2, 0.22, 0, 0.11, 0), 0x8c2030, 0]); for (let i = 0; i < 6; i++) { const r = 0.62 - i * 0.095, y = 0.5 + i * 0.27; for (let k = 0; k < 9; k++) this.add({ ...o, yaw: k * 0.7 + i * 0.4 }, [new THREE.ConeGeometry(r * 0.34, r * 1.05, 5).rotateX(1.95).translate(0, y, r * 0.42), (k + i) % 3 ? 0x1f5a34 : 0x2b6e42, 0]); }
    for (let i = 0; i < 30; i++) { const y = 0.45 + i * 0.052, r = 0.62 - i * 0.0185, a = i * 2.4, at = [Math.sin(a) * r, y, Math.cos(a) * r]; if (i % 2) this.add(o, [ball(0.036, ...at), [0xd8202f, 0xffc531, 0x3a8cd8][i % 3], METAL]); else this.lit(o, [ball(0.018, ...at), [0xffe08a, 0xff8a7a, 0x8ad8ff][i % 3]]); }
    this.lit(o, [new THREE.OctahedronGeometry(0.1).scale(1, 1.3, 0.5).translate(0, 2.17, 0), 0xffd84a]); for (const [x, z, c, b] of [[-0.3, 0.42, 0xd8202f, 0xffc531], [0.34, 0.34, 0x26548c, 0xffffff], [0.05, 0.55, 0x2f7d46, 0xd8202f]]) this.add({ ...o, x: o.x + x, z: o.z + z }, [box(0.24, 0.18, 0.2, 0, 0.09, 0), c, 0], [box(0.05, 0.185, 0.205, 0, 0.0925, 0), b, 0], [box(0.245, 0.185, 0.04, 0, 0.0925, 0), b, 0]);
  },
  gramo(o) {
    this.add(o, [box(0.52, 0.72, 0.46, 0, 0.36, 0), 0x6b4226, WOOD], [box(0.44, 0.16, 0.42, 0, 0.8, 0), 0x7a3a22, WOOD], [cyl(0.17, 0.17, 0.014, 0, 0.89, 0.02, 24), 0x15161c, 0], [cyl(0.055, 0.055, 0.016, 0, 0.892, 0.02), 0xd8202f, 0], [cyl(0.018, 0.018, 0.34, -0.16, 1.03, -0.15, 8), 0xb8862d, METAL], [new THREE.LatheGeometry([[0.02, 0], [0.035, 0.12], [0.075, 0.22], [0.16, 0.32], [0.27, 0.38]].map(([x, y]) => new THREE.Vector2(x, y)), 20).rotateX(1.05).translate(-0.14, 1.17, -0.17), 0xc9962f, METAL]);
    this.lit(o, [new THREE.CircleGeometry(0.03, 12).translate(0, 0.8, 0.212), 0xffd98a]); const m = new THREE.Mesh(new THREE.LatheGeometry([[0.02, 0], [0.034, 0.12], [0.074, 0.22], [0.158, 0.32], [0.268, 0.38]].map(([x, y]) => new THREE.Vector2(x, y)), 20), this.brass ??= new THREE.MeshStandardMaterial({ color: 0x7a5418, roughness: 0.4, metalness: 0.4, side: THREE.BackSide })), g = new THREE.Group(); m.rotation.x = 1.05; m.position.set(-0.14, 1.17, -0.17); g.add(m); g.position.set(o.x, 0, o.z); g.rotation.y = o.yaw; this.group.add(g);
  },
  homebar(o) {
    this.add(o, [box(2.8, 1.02, 0.5, 0, 0.51, 0), 0x6b4226, WOOD], [box(2.95, 0.08, 0.72, 0, 1.06, 0.02), 0x3a2417, WOOD], [new THREE.CylinderGeometry(0.025, 0.025, 2.7, 8).rotateZ(PI / 2).translate(0, 0.2, 0.36), 0xb8862d, METAL], [cyl(0.06, 0.08, 0.36, 0.5, 1.28, 0), 0xc9962f, METAL], [new THREE.CylinderGeometry(0.028, 0.028, 0.26, 8).rotateZ(PI / 2).translate(0.5, 1.44, 0), 0xc9962f, METAL], [cyl(0.018, 0.026, 0.17, 0.4, 1.54, 0, 8), 0x15161c, 0], [cyl(0.018, 0.026, 0.17, 0.6, 1.54, 0, 8), 0xb3202c, 0]);
    for (let x = -1.2; x < 1.3; x += 0.6) this.add(o, [box(0.5, 0.7, 0.03, x, 0.55, 0.255), 0x7a4e2e, WOOD]); const C = [0x2f6b45, 0x7a4a24, 0xc9d8de, 0x8c2030, 0x2f5a8c, 0xd9a441]; for (let i = 0; i < 6; i++) this.add(o, [cyl(0.04, 0.04, 0.2, -1.15 + i * 0.14, 1.2, -0.12, 10), C[i], 0], [cyl(0.013, 0.032, 0.1, -1.15 + i * 0.14, 1.35, -0.12, 8), C[i], 0]);
    for (const x of [-0.1, 0.95]) this.mug({ ...o, x: o.x - x, y: 1.1 }, 0xe8a531);
  },
  foos(o) {
    this.add(o, [box(1.45, 0.26, 0.8, 0, 0.8, 0), 0x26364f, WOOD], [box(1.32, 0.02, 0.68, 0, 0.935, 0), 0x2b8a50, 0], ...[-1, 1].flatMap((s) => [[box(1.45, 0.08, 0.05, 0, 0.97, s * 0.375), 0x15161c, 0], [box(0.05, 0.08, 0.8, s * 0.7, 0.97, 0), 0x15161c, 0], [box(0.01, 0.012, 0.66, 0, 0.947, 0), 0xffffff, 0]]), ...legs(1.4, 0.76, 0.7, 0.1, 0x15161c), [ball(0.018, 0.1, 0.96, 0.08), 0xffffff, 0]);
    for (let i = 0; i < 8; i++) { const x = -0.58 + i * 0.166, red = [0, 1, 3, 5].includes(i), s = red ? 1 : -1; this.add(o, [new THREE.CylinderGeometry(0.009, 0.009, 1.16, 8).rotateX(PI / 2).translate(x, 1.02, s * 0.1), 0xc7ccd6, METAL], [new THREE.CylinderGeometry(0.02, 0.02, 0.13, 8).rotateX(PI / 2).translate(x, 1.02, s * 0.66), 0x15161c, 0]); const n = [1, 2, 3, 5, 5, 3, 2, 1][i]; for (let k = 0; k < n; k++) this.add(o, [box(0.022, 0.1, 0.034, x, 0.995, (k - (n - 1) / 2) * (0.6 / Math.max(3, n))), red ? 0xd8202f : 0x3a8cd8, 0], [ball(0.017, x, 1.06, (k - (n - 1) / 2) * (0.6 / Math.max(3, n))), 0xe0ac7e, 0]); }
  },
  pingpong(o) {
    this.add(o, [box(2.74, 0.04, 1.52, 0, 0.75, 0), 0x1c4a86, 0], [box(2.74, 0.043, 0.02, 0, 0.75, 0), 0xffffff, 0], ...[-1, 1].flatMap((s) => [[box(2.74, 0.043, 0.03, 0, 0.75, s * 0.745), 0xffffff, 0], [box(0.03, 0.043, 1.52, s * 1.355, 0.75, 0), 0xffffff, 0], [box(0.05, 0.05, 1.2, s * 0.8, 0.05, 0), 0x30343f, METAL], [box(0.05, 0.72, 0.05, s * 0.8, 0.38, 0.5), 0x30343f, METAL], [box(0.05, 0.72, 0.05, s * 0.8, 0.38, -0.5), 0x30343f, METAL], [cyl(0.012, 0.012, 0.18, 0, 0.85, s * 0.8, 6), 0x30343f, METAL]]), [box(0.012, 0.02, 1.6, 0, 0.925, 0), 0xffffff, 0], ...Array.from({ length: 15 }, (_, i) => [box(0.006, 0.13, 0.012, 0, 0.845, -0.76 + i * 0.1086), 0x15161c, 0]), ...[0.8, 0.82, 0.86, 0.9].map((y) => [box(0.006, 0.006, 1.58, 0, y, 0), 0x15161c, 0]));
    for (const [x, z, c] of [[-1, 0.3, 0xd8202f], [0.95, -0.35, 0x15161c]]) this.add(o, [cyl(0.08, 0.08, 0.014, x, 0.78, z, 18), c, 0], [box(0.1, 0.02, 0.028, x + 0.12, 0.78, z), 0xd9b27a, WOOD]); this.add(o, [ball(0.02, -0.8, 0.79, 0.12), 0xffffff, 0]);
  },
  /** The dog's basket with a cushion, his bowls and a bone. */
  basket(o) {
    for (let i = 0; i < 5; i++) this.add(o, [new THREE.TorusGeometry(0.5 + i * 0.012, 0.032, 7, 30).rotateX(PI / 2).scale(1.0, 1, 1.12).translate(0, 0.03 + i * 0.05, 0), i % 2 ? 0x9a6a3c : 0xb98a55, WOOD]); this.add(o, [new THREE.SphereGeometry(0.5, 24, 10).scale(1, 0.16, 1.12).translate(0, 0.06, 0), 0xb3202c, CLOTH]);
    for (const [x, c, f] of [[-0.22, 0xc4ccd6, 0x4a90b8], [0.16, 0x26548c, 0x6b3f22]]) this.add(o, [new THREE.LatheGeometry([[0, 0.012], [0.09, 0.012], [0.115, 0.075], [0.125, 0.075], [0.145, 0], [0, 0]].map(([a, b]) => new THREE.Vector2(a, b)), 20).translate(x, 0, 0.88), c, METAL], [cyl(0.108, 0.1, 0.012, x, 0.058, 0.88, 18), f, 0]);
    this.add(o, [new THREE.CapsuleGeometry(0.014, 0.12, 4, 8).rotateZ(PI / 2 - 0.4).translate(0.48, 0.02, 0.78), 0xf0e8d6, 0], ...[[-1, 0], [1, 0]].flatMap(([s]) => [0.016, -0.016].map((d) => [ball(0.02, 0.48 + s * 0.065, 0.02 + s * 0.026, 0.78 + d), 0xf0e8d6, 0])));
  },
  /** Finnish sauna: a wooden box with a glass door and a glowing stove. */
  cabin(o) {
    this.add(o, [box(2.3, 2.25, 0.07, 0, 1.125, -0.9), 0xb98a55, WOOD], [box(0.07, 2.25, 1.9, -1.115, 1.125, 0), 0xb98a55, WOOD], [box(0.07, 2.25, 1.9, 1.115, 1.125, 0), 0xb98a55, WOOD], [box(2.4, 0.09, 2, 0, 2.29, 0), 0x9a6a3c, WOOD], [box(0.75, 2.25, 0.07, -0.76, 1.125, 0.91), 0xb98a55, WOOD], [box(0.55, 2.25, 0.07, 0.86, 1.125, 0.91), 0xb98a55, WOOD], [box(1, 0.25, 0.07, 0.1, 2.12, 0.91), 0xb98a55, WOOD], [box(2.1, 0.07, 0.55, 0, 0.5, -0.35), 0xd9b27a, WOOD], [box(2.1, 0.07, 0.5, 0, 0.95, -0.62), 0xd9b27a, WOOD], [box(0.42, 0.55, 0.36, 0.78, 0.28, 0.42), 0x30343f, METAL], ...Array.from({ length: 12 }, (_, i) => [new THREE.IcosahedronGeometry(0.065).translate(0.65 + (i % 4) * 0.085, 0.58 + Math.floor(i / 8) * 0.06, 0.32 + (Math.floor(i / 4) % 2) * 0.13), 0x6d717a, 0]), [cyl(0.02, 0.02, 0.32, 0.52, 1.1, 0.96, 8), 0x3a2417, WOOD]);
    this.lit(o, [box(0.3, 0.05, 0.02, 0.78, 0.2, 0.61), 0xff6a1a], [box(1.6, 0.03, 0.03, 0, 2.15, -0.8), 0xffc27a]); const m = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 1.98), this.pane ??= new THREE.MeshStandardMaterial({ color: 0xffd9a8, roughness: 0.05, transparent: true, opacity: 0.2, depthWrite: false })); m.position.set(o.x + 0.09, 1, o.z + 0.92); this.group.add(m);
  },
};
