// Pylons, stations, chairs and cabins of the lifts. All in metres; people sit HANG below the rope.
import * as THREE from '../vendor/three.module.js';
import { HANG } from './lifts.js';
import { pillow } from './scenery.js';
import { METAL, PLASTER, SNOW, STONE } from './surfaces.js';

const STEEL = 0x596b86, LIGHT = 0x8c97a8, DARK = 0x1d212b, RUBBER = 0x15171c, RED = 0xd8202f, WHITE = 0xe9edf3, PAD = 0x1f3f78, YELLOW = 0xffc531, { PI, sin, cos, sqrt, abs, sign, max, min } = Math;
const box = (w, h, d, x = 0, y = 0, z = 0, rx = 0) => new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z);
const cyl = (r0, r1, h, x, y, z, n = 14) => new THREE.CylinderGeometry(r0, r1, h, n).translate(x, y, z);
const wheel = (r, w, x, y, z, n = 12) => new THREE.CylinderGeometry(r, r, w, n).rotateZ(PI / 2).translate(x, y, z);
/** Bent tube through points. */
export const pipe = (points, r, n = 12, sides = 7) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), n, r, sides);
const between = (a, b, r, sides = 6) => { const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p), g = new THREE.CylinderGeometry(r, r, d.length(), sides); return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); };
/** Box with round edges, for cushions and housings. */
export function soft(w, h, d, r, x = 0, y = 0, z = 0, rx = 0, n = 3) {
  const g = new THREE.BoxGeometry(w, h, d, n * 2, n * 2, n * 2), p = g.attributes.position, v = new THREE.Vector3(), c = new THREE.Vector3(), H = [w / 2, h / 2, d / 2];
  const spread = (t, half) => { const k = t / half, a = abs(k); return sign(k) * (a > 0.999 ? half : (half - r) + r * max(0, (a * n - (n - 1)))) * (a < 1 / n - 1e-6 ? 0 : 1); };
  const N = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { v.set(spread(p.getX(i), H[0]), spread(p.getY(i), H[1]), spread(p.getZ(i), H[2])); c.set(max(-H[0] + r, min(H[0] - r, v.x)), max(-H[1] + r, min(H[1] - r, v.y)), max(-H[2] + r, min(H[2] - r, v.z))); v.sub(c); if (v.lengthSq() < 1e-9) v.set(N.getX(i), N.getY(i), N.getZ(i)); v.normalize(); N.setXYZ(i, v.x, v.y, v.z); c.addScaledVector(v, r); p.setXYZ(i, c.x, c.y, c.z); }
  return g.rotateX(rx).translate(x, y, z);
}
/** Rounded square column through rows [y, half width, half depth]; keep(angle, y) may leave openings; inward: seen from inside. */
function shell(rows, keep = null, inward = false, sides = 48, power = 0.42, cz = 0.1) {
  const pos = [], idx = [], sq = (v) => sign(v) * abs(v) ** power;
  for (const [y, rx, rz] of rows) for (let j = 0; j < sides; j++) { const a = ((j + 0.5) / sides) * PI * 2; pos.push(sq(sin(a)) * rx, y, sq(cos(a)) * rz + cz); }
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < sides; j++) {
    if (keep && !keep(((j + 1) / sides) * PI * 2, (rows[i][0] + rows[i + 1][0]) / 2)) continue;
    const a = i * sides + j, b = i * sides + ((j + 1) % sides), c = a + sides, d = b + sides; if (inward) idx.push(a, d, b, a, c, d); else idx.push(a, b, d, a, d, c);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/** h: from the snow to the rope. */
export function pylon(h, number) {
  const p = [], arm = h + 0.62;
  p.push([cyl(0.95, 1.1, 1.1, 0, -0.25, 0, 16), 0x9a9ea8, STONE], [pillow(1.5, 0.22, 1.5, number).translate(0, 0.34, 0), 0xf6faff, SNOW], [cyl(0.58, 0.58, 0.07, 0, 0.35, 0, 16), LIGHT, METAL]);
  p.push([cyl(0.27, 0.42, arm - 0.3, 0, (arm - 0.3) / 2 + 0.3, 0, 18), 0x8c97a8, METAL]);
  for (const y of [h * 0.36, h * 0.7]) p.push([cyl(0.4 - y * 0.0125 * 10 / h, 0.41 - y * 0.0125 * 10 / h, 0.09, 0, y, 0, 16), STEEL, METAL]); // joints
  // Ladder up the back and a number for the rescue team
  for (const x of [-0.17, 0.17]) p.push([box(0.035, arm - 1.7, 0.035, x, (arm + 1.7) / 2, -0.53), LIGHT, METAL]);
  for (let y = 1.8; y < arm; y += 0.62) p.push([box(0.34, 0.03, 0.03, 0, y, -0.53), LIGHT, METAL]);
  p.push([box(0.5, 0.42, 0.03, 0, 2.5, 0.43), YELLOW, 0]);
  // Cross arm, thinner outside, with braces
  for (const s of [-1, 1]) {
    p.push([new THREE.CylinderGeometry(0.12, 0.21, 2.95, 4, 1).rotateY(PI / 4).rotateZ(-s * PI / 2).translate(s * 1.47, arm, 0), STEEL, METAL], [between([0, arm - 1.0, 0], [s * 1.7, arm - 0.12, 0], 0.075, 8), STEEL, METAL]);
    p.push([box(0.12, 0.82, 0.2, s * 2.9, arm - 0.32, 0), STEEL, METAL], [box(0.07, 0.16, 3.1, s * 2.86, h - 0.24, 0), DARK, METAL]); // carrier of the wheels
    for (let i = 0; i < 6; i++) { const z = -1.4 + i * 0.56; p.push([wheel(0.21, 0.09, s * 2.62, h - 0.25, z, 12), RUBBER, 0], [wheel(0.12, 0.1, s * 2.62, h - 0.25, z, 8), i % 2 ? RED : YELLOW, 0], [box(0.24, 0.05, 0.05, s * 2.74, h - 0.25, z), LIGHT, METAL]); }
    // Walkway with a rail
    p.push([box(0.62, 0.05, 3.3, s * 3.3, h - 0.42, 0), LIGHT, METAL]);
    for (const z of [-1.6, 0, 1.6]) p.push([box(0.04, 1.02, 0.04, s * 3.6, h + 0.08, z), YELLOW, 0]);
    for (const y of [0.18, 0.58]) p.push([box(0.04, 0.04, 3.26, s * 3.6, h + y, 0), YELLOW, 0]);
    p.push([pillow(1.9, 0.12, 0.34, number + s).translate(s * 1.75, arm + 0.19, 0), 0xf6faff, SNOW]);
  }
  p.push([box(0.09, 0.95, 0.09, 0, arm + 0.55, 0), STEEL, METAL], [box(1.0, 0.08, 0.08, 0, arm + 1.0, 0), STEEL, METAL]);
  return p;
}

/** Station: origin on the snow under the big wheel, the line leaves along +z (dir 1) or arrives from -z (dir -1). glass goes into the material of windows. */
export function station(dir, gondola) {
  const p = [], glass = [], body = gondola ? 0xd6dbe3 : 0xe9edf3, y0 = 6.15;
  for (const x of [-6.2, 6.2]) for (const z of [-4, 4]) {
    p.push([soft(0.42, 7.6, 0.42, 0.06, x, 2.45, z), STEEL, METAL], [cyl(0.55, 0.62, 0.55, x, 0.05, z, 14), 0x9a9ea8, STONE], [box(0.7, 0.05, 0.7, x, 0.35, z), LIGHT, METAL], [between([x, 4.4, z], [x * 0.77, y0 + 0.1, z], 0.09, 8), STEEL, METAL], [between([x, 4.4, z], [x, y0 + 0.1, z * 0.55], 0.09, 8), STEEL, METAL]);
    p.push([box(0.45, 0.32, 0.45, x, 1.25, z), YELLOW, 0], [box(0.46, 0.09, 0.46, x, 1.25, z), DARK, 0]);
  }
  // Curved roof: arches, a white skin above, a red edge all around
  const N = 18, half = 7.25, len = 5.35, rise = (x) => y0 + 1.75 * sqrt(max(0, 1 - (x / 7.9) ** 2)) - 0.45, roof = (lift, inset, z0, z1, flip) => {
    const pos = [], idx = []; for (let i = 0; i <= N; i++) { const x = -half + inset + ((half - inset) * 2 * i) / N; pos.push(x, rise(x) + lift, z0, x, rise(x) + lift, z1); }
    for (let i = 0; i < N; i++) { const a = i * 2; if (flip) idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); else idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  p.push([roof(0.3, 0, -len, len), body, 0], [roof(0, 0, -len, len, true), 0xb9a27c, 0]);
  for (const z of [-len, len]) for (let i = 0; i < N; i++) { const x0 = -half + (half * 2 * i) / N, x1 = -half + (half * 2 * (i + 1)) / N, a = [x0, rise(x0) + 0.15, z], b = [x1, rise(x1) + 0.15, z], g = box(Math.hypot(x1 - x0, b[1] - a[1]) + 0.03, 0.36, 0.12).rotateZ(Math.atan2(b[1] - a[1], x1 - x0)).translate((x0 + x1) / 2, (a[1] + b[1]) / 2, z); p.push([g, RED, 0]); }
  for (const s of [-1, 1]) p.push([box(0.12, 0.4, len * 2 + 0.12, s * half, rise(half) + 0.14, 0), RED, 0]);
  for (let k = 0; k < 7; k++) { const x = -5.4 + k * 1.8, w = 1.86, a = Math.atan2(rise(x + 0.1) - rise(x - 0.1), 0.2); p.push([pillow(w, 0.34, len * 2 - 0.7, k + dir).rotateZ(a).translate(x, rise(x) + 0.45, 0), 0xf6faff, SNOW]); }
  for (const z of [-4, 0, 4]) p.push([pipe(Array.from({ length: 9 }, (_, i) => { const x = -6.4 + i * 1.6; return [x, rise(x) - 0.16, z]; }), 0.1, 16, 6), STEEL, METAL]);
  // Big wheel with spokes, its motor and the beam that holds them
  p.push([new THREE.TorusGeometry(2.6, 0.1, 8, 40).rotateX(PI / 2).translate(0, 4.3, 0), RUBBER, 0], [new THREE.TorusGeometry(2.48, 0.09, 8, 40).rotateX(PI / 2).translate(0, 4.3, 0), YELLOW, 0], [cyl(0.42, 0.42, 0.5, 0, 4.3, 0, 18), YELLOW, 0], [cyl(0.2, 0.2, 1.4, 0, 5.1, 0, 14), LIGHT, METAL]);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2; p.push([between([sin(a) * 0.35, 4.3, cos(a) * 0.35], [sin(a) * 2.45, 4.3, cos(a) * 2.45], 0.065, 6), YELLOW, 0]); }
  p.push([soft(2.5, 0.95, 6.6, 0.3, 0, 5.72, dir * -0.4), WHITE, 0], [box(2.52, 0.14, 6.0, 0, 5.62, dir * -0.4), RED, 0], [soft(1.1, 0.7, 1.7, 0.12, 0, 5.1, dir * -2.2), 0x2f6f52, 0], [cyl(0.34, 0.34, 0.9, 0, 5.05, dir * -3.3, 14), LIGHT, METAL]);
  for (const z of [-1.7, -0.6, 0.5]) p.push([box(2.54, 0.4, 0.55, 0, 5.92, z), 0x39404d, 0]);
  // Rails with tyres that carry chairs through
  for (const s of [-1, 1]) {
    p.push([box(0.16, 0.24, 7.8, s * 2.6, 5.05, 0), STEEL, METAL]); for (const z of [-3, 0, 3]) p.push([box(1.6, 0.12, 0.12, s * 1.9, 5.3, z), STEEL, METAL]);
    for (let i = 0; i < 9; i++) p.push([wheel(0.2, 0.1, s * 2.6, 4.82, -3.7 + i * 0.92, 12), RUBBER, 0], [wheel(0.1, 0.11, s * 2.6, 4.82, -3.7 + i * 0.92, 8), LIGHT, METAL]);
    // Mats to stand on, a yellow line where to wait
    p.push([box(3.0, 0.05, 7.4, s * 3.3, 0.02, 0), 0x2c313c, 0], [box(3.0, 0.056, 0.16, s * 3.3, 0.02, dir * -2.2), YELLOW, 0], [box(0.12, 0.056, 7.4, s * 1.8, 0.02, 0), RED, 0]);
  }
  // Light gates and rails, low and near the wheel so nobody gets caught
  for (const x of [-1.1, 1.1]) p.push([pipe([[x, 0, -1.6], [x, 1.0, -1.6], [x, 1.05, 0], [x, 1.0, 1.6], [x, 0, 1.6]], 0.035, 24, 7), LIGHT, METAL]);
  p.push([soft(1.3, 1.15, 0.6, 0.08, 0, 0.55, 0), 0x39404d, 0], [box(1.0, 0.06, 0.5, 0, 1.14, 0, 0.3), LIGHT, METAL], [box(0.1, 0.1, 0.05, -0.3, 1.2, 0.02), 0x32d96b, 0], [cyl(0.05, 0.05, 0.08, 0.3, 1.21, 0, 10), RED, 0]);
  for (const x of [-4.4, 4.4]) for (const z of [-2.4, 2.4]) glass.push([box(1.5, 0.07, 0.22, x, rise(x) - 0.12, z), 0xfff0c8, 1]);
  return { solid: p, glass };
}

/** Cabin of the lift attendant, front along +z. */
export function booth(o) {
  const p = [], glass = [], W = 1.6, D = 2;
  p.push([box(3.5, 1.7, 4.3, 0, -0.65, 0), 0x9a9ea8, STONE], [box(W * 2, 1.05, D * 2, 0, 0.7, 0), 0x9c5a34], [box(W * 2, 0.5, D * 2, 0, 2.95, 0), 0x9c5a34], [box(W * 2 - 0.5, 1.5, D * 2 - 0.5, 0, 1.96, 0), DARK, 0]);
  for (const x of [-1, 1]) for (const z of [-1, 0, 1]) p.push([box(0.16, 1.6, 0.16, x * (W - 0.08), 1.95, z * (D - 0.08)), 0x5c3a22]);
  for (const z of [-1, 1]) p.push([box(0.12, 1.6, 0.12, 0, 1.95, z * (D - 0.06)), 0x5c3a22], [box(3.3, 0.09, 0.2, 0, 1.24, z * D), 0xf0ece2, 0]);
  for (const x of [-1, 1]) { p.push([box(0.2, 0.09, 4.1, x * W, 1.24, 0), 0xf0ece2, 0]); glass.push([box(0.05, 1.42, D * 2 - 0.4, x * (W - 0.12), 1.98, 0), 0xffd9a0, 0.6]); }
  for (const z of [-1, 1]) glass.push([box(W * 2 - 0.4, 1.42, 0.05, 0, 1.98, z * (D - 0.12)), 0xffd9a0, 0.6]);
  p.push([box(4.0, 0.16, 4.9, 0, 3.28, 0), 0x7b2d26], [pillow(3.9, 0.42, 4.8, o.x).translate(0, 3.56, 0), 0xf6faff, SNOW], [box(0.9, 0.06, 0.06, W + 0.04, 1.0, 1.1), LIGHT, METAL], [cyl(0.16, 0.2, 0.5, 0.9, 3.9, -1.2, 10), 0x7d5a4a], [box(1.1, 0.62, 0.05, -0.75, 0.72, D + 0.03), RED, 0], [box(0.92, 0.44, 0.06, -0.75, 0.72, D + 0.03), 0xf4f6fa, PLASTER]);
  return { solid: p, glass };
}

const grip = () => [[soft(0.2, 0.24, 0.56, 0.05, 0, 0.02, 0), 0x3a414e, METAL], [box(0.1, 0.12, 0.7, 0, -0.1, 0), LIGHT, METAL], ...[-0.2, 0.2].map((z) => [wheel(0.085, 0.09, 0.1, 0.17, z, 10), RUBBER, 0]), [box(0.12, 0.05, 0.4, 0.12, 0.05, 0), YELLOW, 0]];
/** Two padded seats in a bent frame, bar and footrest folded up. */
export function chair() {
  const s = -HANG, p = grip(), T = (pts, r = 0.034, n = 14) => p.push([pipe(pts, r, n, 8), STEEL, METAL]);
  T([[0, -0.1, 0], [0, -0.7, -0.05], [0, -1.5, -0.46], [0, s + 1.25, -0.74], [0, s + 0.86, -0.7]], 0.05, 18);
  const hung = p.length;
  T([[-0.92, s - 0.02, 0.12], [-1.0, s - 0.09, 0.02], [-1.0, s - 0.06, -0.24], [-1.0, s + 0.4, -0.38], [-0.96, s + 0.8, -0.44], [-0.6, s + 0.87, -0.46], [0, s + 0.88, -0.46], [0.6, s + 0.87, -0.46], [0.96, s + 0.8, -0.44], [1.0, s + 0.4, -0.38], [1.0, s - 0.06, -0.24], [1.0, s - 0.09, 0.02], [0.92, s - 0.02, 0.12]], 0.034, 46);
  p.push([box(1.9, 0.05, 0.06, 0, s - 0.12, 0.06), STEEL, METAL], [box(1.9, 0.05, 0.06, 0, s - 0.12, -0.2), STEEL, METAL]);
  for (const x of [-0.47, 0.47]) {
    p.push([soft(0.9, 0.12, 0.44, 0.05, x, s - 0.06, -0.09), PAD, 0], [soft(0.9, 0.62, 0.1, 0.045, x, s + 0.42, -0.34, -0.13), PAD, 0], [box(0.9, 0.62, 0.03, x, s + 0.42, -0.405, -0.13), DARK, 0], [box(0.62, 0.035, 0.012, x, s + 0.6, -0.267, -0.13), 0xd8dde6, 0]);
    for (const y of [0.3, 0.46]) p.push([box(0.84, 0.012, 0.012, x, s + y, -0.284 - (y - 0.3) * 0.13), 0x142a52, 0]);
  }
  for (const x of [-1, 1]) p.push([pipe([[x * 0.99, s + 0.42, -0.38], [x * 1.0, s + 0.38, -0.05], [x * 1.0, s + 0.34, 0.26]], 0.03, 8, 7), STEEL, METAL], [soft(0.09, 0.06, 0.4, 0.025, x, s + 0.39, 0.02), RUBBER, 0]);
  // Bar up
  T([[-0.98, s + 0.72, -0.42], [-0.96, s + 1.1, -0.2], [-0.92, s + 1.42, 0.12], [-0.5, s + 1.46, 0.16], [0.5, s + 1.46, 0.16], [0.92, s + 1.42, 0.12], [0.96, s + 1.1, -0.2], [0.98, s + 0.72, -0.42]], 0.026, 30);
  for (const x of [-0.46, 0.46]) p.push([pipe([[x, s + 1.46, 0.16], [x, s + 1.72, 0.42], [x, s + 1.78, 0.6]], 0.02, 8, 6), STEEL, METAL], [pipe([[x - 0.26, s + 1.78, 0.6], [x + 0.26, s + 1.78, 0.6]], 0.026, 3, 6), RUBBER, 0]);
  for (const q of p.slice(hung)) q[0].translate(0, 0, -0.24); // backs of the riders rest at the cushion
  return p;
}
/** Cabin with windows all around. Returns painted parts and the panes. */
export function cabin(color = RED) {
  const s = -HANG, p = grip(), sill = s + 0.36, head = s + 1.5, near = (a, b, w) => abs(Math.atan2(sin(a - b), cos(a - b))) < w, post = (a) => [PI / 4, -PI / 4, PI * 0.75, -PI * 0.75].some((b) => near(a, b, 0.17)) || near(a, PI / 2, 0.05) || near(a, -PI / 2, 0.05);
  const low = [[s - 0.66, 0.7, 0.68], [s - 0.62, 0.86, 0.84], [s - 0.5, 0.97, 0.93], [s - 0.2, 1.01, 0.97], [sill, 1.0, 0.96]], band = [[sill, 1.0, 0.96], [s + 0.9, 0.985, 0.945], [head, 0.94, 0.9]], top = [[head, 0.94, 0.9], [s + 1.62, 0.92, 0.88], [s + 1.76, 0.8, 0.77], [s + 1.84, 0.5, 0.48], [s + 1.86, 0.02, 0.02]];
  p.push([shell(low), color, 0], [shell(band, post), 0x242935, 0], [shell(top), color, 0], [shell(low.slice(1).map(([y, a, b]) => [y, a - 0.05, b - 0.05]), null, true, 32), 0xaeb6c2, 0], [shell(band.map(([y, a, b]) => [y, a - 0.03, b - 0.03]), post, true), 0x39404d, 0], [shell(top.map(([y, a, b]) => [y - 0.04, max(0.01, a - 0.03), max(0.01, b - 0.03)]), null, true, 32), 0xd6dbe3, 0]);
  p.push([shell([[s + 0.08, 1.018, 0.978], [s + 0.2, 1.016, 0.976]]), 0xf4f6fa, PLASTER], [shell([[s - 0.03, 1.018, 0.978], [s + 0.02, 1.018, 0.978]]), 0x242935, 0], [box(1.62, 0.06, 1.56, 0, s - 0.43, 0.1), 0x2b3040, 0], [pillow(1.45, 0.16, 1.4, 3).translate(0, s + 1.9, 0.1), 0xf6faff, SNOW]);
  // Benches, door joint and rail, rubber bumper, racks for skis on the outside
  for (const z of [-1, 1]) p.push([soft(1.6, 0.11, 0.42, 0.045, 0, s - 0.06, 0.1 + z * 0.6), PAD, 0], [soft(1.6, 0.36, 0.08, 0.035, 0, s + 0.18, 0.1 + z * 0.84), PAD, 0]);
  for (const x of [-1, 1]) {
    for (const z of [-0.42, 0, 0.42]) p.push([box(0.02, z ? 0.86 : 0.94, 0.022, x * 1.012, s - 0.1, 0.1 + z), DARK, 0]);
    p.push([box(0.05, 0.05, 1.5, x * 0.985, head + 0.06, 0.1), LIGHT, METAL], [box(0.07, 0.16, 0.03, x * 1.015, s + 0.02, 0.18), LIGHT, METAL]);
    for (const z of [-0.68, 0.88]) { p.push([soft(0.16, 0.12, 0.34, 0.03, x * 1.07, s - 0.42, z), DARK, 0], [box(0.12, 0.05, 0.34, x * 1.05, s + 0.3, z), DARK, 0]); if (x > 0) for (const [k, ink] of [[-0.09, 0x19b5e8], [0.03, 0xffd21f], [0.12, 0xe9edf3]]) p.push([box(0.03, 1.5, 0.075, 1.07, s + 0.35, z + k), ink, 0]); }
  }
  p.push([shell([[s - 0.74, 0.74, 0.72], [s - 0.6, 0.9, 0.88]], null, false, 32), RUBBER, 0], [pipe([[0, -0.1, 0], [0, -0.6, -0.12], [0, -1.15, -0.14], [0, -1.5, 0.02], [0, s + 1.88, 0.1]], 0.065, 16, 9), STEEL, METAL], [box(0.9, 0.1, 0.16, 0, s + 1.92, 0.1), STEEL, METAL]);
  return { solid: p, panes: shell(band.map(([y, a, b]) => [y, a - 0.012, b - 0.012]), (a) => !post(a)) };
}

// ---- Drag lifts: a low rope, people stay on the snow
/** h: from the snow to the rope. */
export function dragPylon(h, number) {
  const p = [], arm = h + 0.42;
  p.push([cyl(0.5, 0.62, 0.7, 0, -0.1, 0, 14), 0x9a9ea8, STONE], [pillow(0.95, 0.16, 0.95, number).translate(0, 0.28, 0), 0xf6faff, SNOW], [cyl(0.34, 0.34, 0.05, 0, 0.27, 0, 14), LIGHT, METAL]);
  p.push([cyl(0.13, 0.2, arm - 0.2, 0, (arm - 0.2) / 2 + 0.2, 0, 14), LIGHT, METAL], [cyl(0.215, 0.23, 1.5, 0, 1.15, 0, 14), YELLOW, 0], [cyl(0.232, 0.232, 0.16, 0, 1.15, 0, 14), DARK, 0]); // padded where skis pass
  for (let y = 2.2; y < arm - 0.3; y += 0.45) p.push([box(0.4, 0.03, 0.03, 0, y, -0.17), LIGHT, METAL]);
  p.push([box(0.34, 0.28, 0.03, 0, 2.35, 0.2), WHITE, 0], [box(0.2, 0.05, 0.04, 0, 2.35, 0.205), RED, 0]);
  for (const s of [-1, 1]) {
    p.push([new THREE.CylinderGeometry(0.06, 0.1, 1.72, 4, 1).rotateY(PI / 4).rotateZ(-s * PI / 2).translate(s * 0.86, arm, 0), STEEL, METAL], [between([0, arm - 0.6, 0], [s * 1.0, arm - 0.05, 0], 0.04, 8), STEEL, METAL]);
    p.push([box(0.07, 0.42, 0.1, s * 1.76, arm - 0.18, 0), STEEL, METAL], [box(0.045, 0.1, 1.2, s * 1.74, h - 0.16, 0), DARK, METAL]);
    for (const z of [-0.45, 0, 0.45]) p.push([wheel(0.15, 0.07, s * 1.6, h - 0.17, z, 14), RUBBER, 0], [wheel(0.08, 0.08, s * 1.6, h - 0.17, z, 8), YELLOW, 0]);
    p.push([pillow(1.2, 0.08, 0.24, number + s).translate(s * 0.95, arm + 0.12, 0), 0xf6faff, SNOW]);
  }
  return p;
}
/** Drive (dir 1, bottom) or return wheel (dir -1, top) of a drag lift; origin on the snow under the wheel. */
export function dragStation(dir) {
  const p = [], glass = [], W = 1.6, y = 4;
  p.push([soft(0.62, 4.6, 0.62, 0.08, 0, 1.9, 0), STEEL, METAL], [cyl(0.85, 1.0, 0.7, 0, 0, 0, 16), 0x9a9ea8, STONE], [pillow(1.6, 0.18, 1.6, dir).translate(0, 0.4, 0), 0xf6faff, SNOW]);
  p.push([new THREE.TorusGeometry(W, 0.075, 8, 36).rotateX(PI / 2).translate(0, y, 0), RUBBER, 0], [new THREE.TorusGeometry(W - 0.09, 0.07, 8, 36).rotateX(PI / 2).translate(0, y, 0), YELLOW, 0], [cyl(0.36, 0.36, 0.32, 0, y, 0, 16), YELLOW, 0]);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; p.push([between([sin(a) * 0.3, y, cos(a) * 0.3], [sin(a) * (W - 0.1), y, cos(a) * (W - 0.1)], 0.045, 6), YELLOW, 0]); }
  // Raking leg and a white housing with the motor
  p.push([between([0, 3.6, -dir * 0.2], [0, 0, -dir * 3.1], 0.13, 10), STEEL, METAL], [cyl(0.34, 0.42, 0.4, 0, 0, -dir * 3.1, 12), 0x9a9ea8, STONE]);
  p.push([soft(1.5, 0.62, 2.3, 0.18, 0, y + 0.62, -dir * 0.15), WHITE, 0], [box(1.52, 0.1, 1.9, 0, y + 0.5, -dir * 0.15), RED, 0], [pillow(1.45, 0.24, 2.2, 3 + dir).translate(0, y + 1.0, -dir * 0.15), 0xf6faff, SNOW]);
  for (const z of [-0.5, 0, 0.5]) p.push([box(1.53, 0.26, 0.05, 0, y + 0.72, z - dir * 0.15), 0x39404d, 0]);
  // Rail between the queue and those already on their way, light gate at the bottom, a let-go board at the top
  for (const x of [-0.62, -2.7]) p.push([pipe([[x, 0, dir * 1.4], [x, 0.95, dir * 1.4], [x, 1.0, dir * 3], [x, 0.95, dir * 4.6], [x, 0, dir * 4.6]], 0.035, 24, 7), LIGHT, METAL]);
  if (dir > 0) { p.push([soft(0.42, 1.2, 0.36, 0.06, -3.15, 0.7, 1.2), 0x39404d, 0], [box(0.1, 0.1, 0.04, -3.08, 1.12, 1.4), 0x32d96b, 0], [cyl(0.05, 0.05, 0.06, -3.24, 1.32, 1.2, 10), RED, 0]); }
  else for (const x of [-0.5, -3.4]) p.push([cyl(0.05, 0.05, 2.6, x, 1.3, -5.5, 8), YELLOW, 0], [box(0.7, 0.42, 0.04, x, 2.35, -5.55), 0xffc531, 0], [box(0.5, 0.08, 0.05, x, 2.35, -5.56), DARK, 0]);
  glass.push([soft(0.5, 0.16, 0.3, 0.05, 0, y + 0.2, dir * 0.95), 0xfff0c8, 1]);
  return { solid: p, glass };
}
/** Hanger of a drag lift: the drum at the rope, one metre of stick (stretched to fit) and what one leans on, origin where the stick ends. */
export function hanger(kind) {
  const drum = [...grip(), [box(0.07, 0.4, 0.07, 0, -0.3, 0), STEEL, METAL], [wheel(0.21, 0.17, 0, -0.62, 0, 20), kind === 'tbar' ? RED : 0x1c4fa8, 0], [wheel(0.12, 0.2, 0, -0.62, 0, 12), LIGHT, METAL], [box(0.1, 0.22, 0.12, 0, -0.86, 0.02), DARK, 0]];
  const stick = kind === 'tbar' ? [[cyl(0.021, 0.021, 1, 0, 0.5, 0, 8), 0xc9a06a, 0]] : [[cyl(0.016, 0.016, 1, 0, 0.5, 0, 8), LIGHT, METAL]], end = [];
  if (kind === 'tbar') {
    end.push([pipe([[-0.62, 0.05, 0.02], [-0.56, 0, 0], [-0.3, -0.015, 0], [0, 0, 0], [0.3, -0.015, 0], [0.56, 0, 0], [0.62, 0.05, 0.02]], 0.034, 26, 9), 0xc9a06a, 0]);
    for (const x of [-0.62, 0.62]) end.push([new THREE.SphereGeometry(0.045, 10, 8).translate(x, 0.05, 0.02), RED, 0]);
    end.push([between([0, 0.42, 0], [-0.22, 0, 0], 0.016), 0xc9a06a, 0], [between([0, 0.42, 0], [0.22, 0, 0], 0.016), 0xc9a06a, 0], [cyl(0.03, 0.03, 0.12, 0, 0.44, 0, 10), DARK, 0]);
  } else end.push([new THREE.SphereGeometry(0.16, 20, 12).scale(1, 0.32, 1), 0xd8202f, 0], [cyl(0.03, 0.05, 0.12, 0, 0.07, 0, 12), DARK, 0], [new THREE.TorusGeometry(0.155, 0.018, 8, 24).rotateX(PI / 2), DARK, 0]);
  return { drum, stick, end };
}
