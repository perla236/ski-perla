// The snow groomer in every detail: belts whose bars run round, blade, tiller, cabin with work lights.
import * as THREE from '../vendor/three.module.js';
import { merge, hull } from './scenery.js';
import { glow, METAL } from './surfaces.js';
import { textPlane } from './buildings.js';

const PI = Math.PI, box = (w, h, d, x = 0, y = 0, z = 0, rx = 0) => new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z);
const lie = (r, w, x, y, z, n = 18) => new THREE.CylinderGeometry(r, r, w, n).rotateZ(PI / 2).translate(x, y, z); // across
const rod = (r, a, b, n = 8) => { const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p), g = new THREE.CylinderGeometry(r, r, d.length(), n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); return g.translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2); };
const RED = 0xd0121f, DARK = 0x16181f, BLACK = 0x0d0e12, STEEL = 0x8c97a8, GREY = 0x3a3f4c, WHITE = 0xe9ecf2, YELLOW = 0xffb300;

// ---- Belts: a long loop with round ends. s: metres along it.
const R = 0.46, BACK = -2.05, FRONT = 1.95, LEN = 2 * (FRONT - BACK) + 2 * PI * R; export const BARS = 40, BELT = 1.52;
/** [z, y, angle] on the loop. */
function loop(s) {
  s = ((s % LEN) + LEN) % LEN; const L = FRONT - BACK;
  if (s < L) return [FRONT - s, 0.03, 0]; s -= L; if (s < PI * R) { const a = s / R; return [BACK - Math.sin(a) * R, 0.03 + R - Math.cos(a) * R, a]; } s -= PI * R;
  if (s < L) return [BACK + s, 0.03 + 2 * R, PI]; s -= L; const a = s / R; return [FRONT + Math.sin(a) * R, 0.03 + R + Math.cos(a) * R, PI + a];
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), X = new THREE.Vector3(1, 0, 0);
/** Moves the bars; way: metres each side has run, left and right. */
export function runBelts(bars, way) { let i = 0; for (const side of [1, -1]) for (let k = 0; k < BARS; k++) { const [z, y, a] = loop(k / BARS * LEN + way[side > 0 ? 0 : 1]); bars.setMatrixAt(i++, M.compose(P.set(side * BELT, y, z), Q.setFromAxisAngle(X, a), ONE)); } bars.instanceMatrix.needsUpdate = true; }
const bar = () => merge([[box(1.32, 0.05, 0.07, 0, -0.045, 0), STEEL], [box(1.32, 0.02, 0.16, 0, -0.015, 0), 0x596078], ...[-0.45, 0, 0.45].map((x) => [box(0.05, 0.05, 0.13, x, -0.055, 0), 0xaab2c0, METAL])]);
function belt(x) {
  const shape = new THREE.Shape(), out = [];
  shape.absarc(FRONT, R, R - 0.02, -PI / 2, PI / 2, false); shape.absarc(BACK, R, R - 0.02, PI / 2, PI * 1.5, false);
  const hole = new THREE.Path(); hole.absarc(FRONT, R, R - 0.09, -PI / 2, PI / 2, false); hole.absarc(BACK, R, R - 0.09, PI / 2, PI * 1.5, false); shape.holes.push(hole);
  out.push([new THREE.ExtrudeGeometry(shape, { depth: 1.26, bevelEnabled: false, curveSegments: 14 }).rotateY(-PI / 2).translate(x + 0.63, 0.03, 0), BLACK]);
  for (let i = 0; i < 5; i++) { const z = 1.12 - i * 0.62; out.push([lie(0.34, 0.9, x, 0.44, z, 22), 0x20232c], [lie(0.24, 0.94, x, 0.44, z, 18), GREY], [lie(0.08, 1.0, x, 0.44, z, 10), YELLOW]); for (let k = 0; k < 5; k++) { const a = k / 5 * PI * 2; for (const s of [1, -1]) out.push([lie(0.022, 0.03, x + s * 0.48, 0.44 + Math.sin(a) * 0.16, z + Math.cos(a) * 0.16, 6), STEEL]); } }
  for (const [z, r] of [[FRONT, 0.33], [BACK, 0.37]]) { out.push([lie(r, 0.5, x, 0.49, z, 20), RED], [lie(r * 0.45, 0.62, x, 0.49, z, 14), GREY]); for (let k = 0; k < 12; k++) { const a = k / 12 * PI * 2; out.push([box(0.4, 0.09, 0.05, x, 0.49 + Math.cos(a) * (r + 0.015), z + Math.sin(a) * (r + 0.015), a), 0x596078]); } }
  out.push([box(0.5, 0.16, 3.3, x, 0.62, -0.1), GREY]);
  return out;
}

// ---- Body
function body() {
  const parts = [
    ...belt(BELT), ...belt(-BELT),
    [box(1.66, 0.62, 4.5, 0, 0.78, -0.1), DARK], [box(1.2, 0.2, 4.7, 0, 0.42, -0.1), BLACK],
    // Wings over the belts, with grip plates
    ...[1, -1].flatMap((s) => [[box(1.36, 0.07, 3.7, s * 1.5, 1.13, -0.25), RED], [box(1.36, 0.06, 0.55, s * 1.5, 1.05, 1.84, 0.32), RED], [box(1.36, 0.06, 0.5, s * 1.5, 1.05, -2.28, -0.36), RED], [box(0.06, 0.2, 3.7, s * 2.16, 1.06, -0.25), DARK],
      ...Array.from({ length: 9 }, (_, i) => [box(0.9, 0.018, 0.05, s * 1.52, 1.173, 1.3 - i * 0.16), GREY])]),
    // Bed behind the cabin: engine cover, tank, cooler, winch mount
    [box(2.1, 0.12, 2.6, 0, 1.18, -1.15), DARK], [hull([[-0.28, 0.98, 1.22, 2.02], [-0.6, 1.02, 1.22, 2.1], [-1.7, 1.0, 1.22, 1.98], [-2.2, 0.9, 1.22, 1.72], [-2.32, 0.84, 1.24, 1.6]], 18, 0.42), RED],
    ...Array.from({ length: 7 }, (_, i) => [box(1.3, 0.03, 0.045, 0, 1.36 + i * 0.05, -2.33 + i * 0.012), BLACK]), ...[1, -1].flatMap((s) => Array.from({ length: 6 }, (_, i) => [box(0.03, 0.035, 0.75, s * 1.02, 1.5 + i * 0.065, -1.1), BLACK])),
    [box(0.5, 0.42, 1.5, 1.5, 1.4, -1.1), GREY], [lie(0.06, 0.08, 1.77, 1.5, -0.6, 10), YELLOW], [box(0.5, 0.36, 0.9, -1.5, 1.37, -1.0), GREY], [box(0.42, 0.03, 0.8, -1.5, 1.565, -1.0), DARK],
    [rod(0.075, [0.78, 1.95, -0.5], [0.78, 2.95, -0.55], 14), STEEL], [rod(0.1, [0.78, 2.0, -0.5], [0.78, 2.55, -0.53], 14), BLACK], [rod(0.07, [0.78, 2.94, -0.55], [0.78, 3.06, -0.7], 12), STEEL],
    ...[1, -1].flatMap((s) => [[rod(0.025, [s * 1.02, 1.2, -2.3], [s * 1.02, 2.2, -2.3]), YELLOW], [rod(0.025, [s * 1.02, 2.2, -2.3], [s * 1.02, 2.2, -0.35]), YELLOW]]),
    // Cabin: lower shell, frame, roof
    [hull([[2.06, 0.72, 1.18, 1.5], [1.94, 0.98, 1.14, 1.86], [1.5, 1.05, 1.14, 1.95], [0.2, 1.05, 1.14, 1.95], [-0.16, 0.98, 1.14, 1.95]], 22, 0.4), RED],
    [hull([[1.32, 0.86, 2.98, 3.1], [1.12, 1.02, 2.94, 3.16], [0, 1.04, 2.94, 3.18], [-0.22, 0.94, 2.96, 3.12]], 20, 0.42), RED], [box(1.86, 0.04, 1.3, 0, 2.94, 0.5), DARK],
    ...[1, -1].flatMap((s) => [[rod(0.045, [s * 0.92, 1.84, 1.92], [s * 0.86, 3.0, 1.2], 10), BLACK], [rod(0.045, [s * 1.02, 1.9, 0.42], [s * 0.98, 3.0, 0.42], 10), BLACK], [rod(0.055, [s * 0.98, 1.9, -0.12], [s * 0.94, 3.0, -0.12], 10), BLACK],
      [box(0.03, 0.05, 0.22, s * 1.07, 1.84, 0.62), STEEL], [box(0.02, 0.62, 0.02, s * 1.06, 1.5, 0.42), BLACK], [box(0.02, 0.62, 0.02, s * 1.06, 1.5, 1.5), BLACK],
      // Mirrors, steps, handles
      [rod(0.022, [s * 0.95, 2.75, 1.32], [s * 1.5, 2.62, 1.55]), BLACK], [box(0.24, 0.42, 0.06, s * 1.56, 2.42, 1.56), BLACK], [box(0.19, 0.36, 0.01, s * 1.56, 2.42, 1.525), 0xb9c8d6, METAL], [rod(0.018, [s * 1.1, 1.95, 0.28], [s * 1.1, 2.6, 0.28]), YELLOW],
      [box(0.44, 0.04, 0.24, s * 2.26, 0.86, 0.75), STEEL], [box(0.44, 0.04, 0.24, s * 2.26, 0.52, 0.75), STEEL], [box(0.03, 0.62, 0.03, s * 2.4, 0.82, 0.86), STEEL], [box(0.03, 0.62, 0.03, s * 2.4, 0.82, 0.64), STEEL]]),
    [rod(0.012, [-0.3, 1.94, 1.93], [0.12, 2.62, 1.47]), BLACK], [rod(0.012, [0.42, 1.94, 1.93], [0.76, 2.62, 1.45]), BLACK], [rod(0.01, [-0.8, 3.1, -0.1], [-0.8, 4.0, -0.35]), BLACK],
    // Inside: two seats, dashboard, wheel, screen
    ...[0.38, -0.42].flatMap((x) => [[box(0.52, 0.14, 0.5, x, 1.72, 0.55), BLACK], [box(0.5, 0.72, 0.13, x, 2.1, 0.24, -0.12), BLACK], [box(0.3, 0.2, 0.1, x, 2.54, 0.18, -0.12), BLACK]]),
    [box(1.7, 0.26, 0.32, 0, 1.88, 1.6, 0.35), DARK], [new THREE.TorusGeometry(0.17, 0.018, 8, 24).rotateX(-0.9).translate(0.38, 2.12, 1.28), BLACK], [rod(0.02, [0.38, 2.1, 1.28], [0.38, 1.95, 1.5]), BLACK], [box(0.3, 0.2, 0.03, -0.02, 2.16, 1.45, -0.3), BLACK],
    // Roof rack with lamps, beacons' feet, horn
    [box(1.9, 0.05, 0.08, 0, 3.2, 1.16), BLACK], [box(1.7, 0.05, 0.08, 0, 3.2, -0.16), BLACK], ...[-0.8, -0.48, -0.16, 0.16, 0.48, 0.8].flatMap((x) => [[box(0.25, 0.2, 0.13, x, 3.31, 1.16), BLACK]]), ...[-0.62, 0, 0.62].map((x) => [box(0.25, 0.2, 0.13, x, 3.31, -0.16), BLACK]),
    [lie(0.05, 0.3, 0, 3.24, 0.86, 10), STEEL],
    // Arms to the blade and hydraulics
    ...[0.62, -0.62].flatMap((x) => [[rod(0.085, [x, 0.7, 1.9], [x * 1.3, 0.55, 3.2], 10), GREY], [rod(0.05, [x * 0.6, 1.15, 1.95], [x * 0.9, 0.98, 3.12], 10), DARK], [rod(0.03, [x * 0.75, 1.07, 2.5], [x * 0.92, 0.97, 3.18], 10), 0xc8d0da, METAL]]),
    ...[0.55, -0.55].map((x) => [rod(0.08, [x, 0.75, -2.2], [x * 1.4, 0.62, -3.3], 10), GREY]),
  ];
  return merge(parts);
}
const glass = () => { const g = hull([[1.95, 0.8, 1.86, 1.95], [1.9, 0.92, 1.86, 2.02], [1.55, 0.96, 1.86, 2.55], [1.22, 0.95, 1.86, 2.99], [0.3, 0.99, 1.86, 2.99], [-0.14, 0.95, 1.88, 2.97]], 18, 0.38); return g; };
/** The blade: a curved plate with side wings, cutting edge and teeth. Hinge at z 3.2, y 0.55. */
function blade() {
  const out = [], W = 2.55, N = 9, plate = (w, x, yaw) => { for (let i = 0; i < N; i++) { const a = -0.62 + i / (N - 1) * 1.28, r = 0.74, y = 0.52 + Math.sin(a) * r, z = 0.62 - Math.cos(a) * r + 0.14; out.push([box(w, 0.135, 0.035, 0, 0, 0, -a).translate(0, y, z).rotateY(yaw).translate(x, 0, 0), i === N - 1 ? DARK : RED]); } out.push([box(w, 0.09, 0.05, 0, 0.03, 0.16, 0.5).rotateY(yaw).translate(x, 0, 0), STEEL]); };
  plate(3.7, 0, 0); for (const s of [1, -1]) { out.push([lie(0.05, 0.05, s * 1.86, 0.5, 0, 8).rotateX(0), GREY]); const n = out.length; plate(0.86, 0, 0); for (const p of out.slice(n)) p[0].translate(s * 0.43, 0, 0).rotateY(-s * 0.42).translate(s * 1.86, 0, 0.02); }
  for (let i = 0; i < 24; i++) out.push([box(0.075, 0.13, 0.03, -1.76 + i * 0.153, -0.03, 0.22, 0.4), 0x596078]);
  for (const x of [-1.5, -0.75, 0, 0.75, 1.5]) out.push([box(0.06, 0.8, 0.14, x, 0.5, -0.1), DARK]); out.push([box(3.6, 0.1, 0.12, 0, 0.32, -0.16), DARK], [box(3.6, 0.1, 0.12, 0, 0.72, -0.16), DARK]);
  for (const s of [1, -1]) out.push([rod(0.018, [s * 2.45, 0.9, 0.35], [s * 2.45, 1.75, 0.35]), YELLOW]); return merge(out);
}
/** The tiller with its comb. Hinge at z -3.3. */
function tiller() {
  const out = [[lie(0.26, 5.1, 0, 0.36, -0.42, 20), DARK], [box(5.3, 0.06, 0.6, 0, 0.62, -0.42), RED], [box(5.3, 0.06, 0.34, 0, 0.53, -0.84, 0.6), RED], [box(5.3, 0.26, 0.05, 0, 0.5, -0.1), RED], [box(5.36, 0.05, 0.05, 0, 0.67, -0.12), YELLOW], [box(1.5, 0.22, 0.3, 0, 0.75, -0.3), GREY], [box(0.9, 0.12, 0.14, 0, 0.62, 0), STEEL]];
  for (const s of [1, -1]) out.push([box(0.06, 0.52, 0.86, s * 2.66, 0.4, -0.46), RED], [box(0.02, 0.12, 0.5, s * 2.7, 0.4, -0.46), WHITE], [lie(0.12, 0.08, s * 2.7, 0.36, -0.42, 12), STEEL], [rod(0.035, [s * 0.5, 0.95, 0.05], [s * 1.6, 0.68, -0.4]), STEEL]);
  for (let i = 0; i < 30; i++) out.push([box(0.15, 0.03, 0.62, -2.55 + i * 0.176, 0.14, -1.16, 0.32), 0x23262e]); for (let i = 0; i < 60; i++) out.push([box(0.03, 0.05, 0.3, -2.58 + i * 0.0875, 0.045, -1.42, 0.06), BLACK]);
  for (let i = 0; i < 34; i++) out.push([box(0.05, 0.1, 0.05, -2.45 + i * 0.1485, 0.36 + Math.cos(i * 1.9) * 0.27, -0.42 + Math.sin(i * 1.9) * 0.27, i * 1.9), STEEL]); return merge(out);
}
const LAMPS = [...[-0.8, -0.48, -0.16, 0.16, 0.48, 0.8].map((x) => [x, 3.31, 1.23, 1]), ...[-0.62, 0, 0.62].map((x) => [x, 3.31, -0.23, -1]), [0.62, 1.55, 2.06, 1], [-0.62, 1.55, 2.06, 1]];
const lamps = () => merge([...LAMPS.map(([x, y, z, s]) => [box(0.2, 0.15, 0.012, x, y, z + s * 0.004), 0xfff3d0, 1]), ...[1, -1].map((s) => [box(0.16, 0.08, 0.02, s * 0.9, 1.4, -2.33), 0xff3b30, 1]), [box(0.27, 0.17, 0.01, -0.02, 2.16, 1.43, -0.3), 0x7fe0ff, 1]]);
const beacon = () => merge([1, -1].flatMap((s) => [[new THREE.CylinderGeometry(0.075, 0.085, 0.17, 14).translate(s * 0.78, 3.3, 0.35), 0xff8a10, 1], [new THREE.SphereGeometry(0.075, 14, 8, 0, 7, 0, PI / 2).translate(s * 0.78, 3.385, 0.35), 0xff8a10, 1]]));
let kit = null;
const parts = () => (kit ??= { body: body(), glass: glass(), blade: blade(), tiller: tiller(), lamps: lamps(), beacon: beacon(), bar: bar() });

/** Adds a groomer to a group and keeps its moving parts. */
export class CatBody {
  constructor(root, paint, glassMaterial) {
    const k = parts(), add = (g, m, shade = true) => { const o = new THREE.Mesh(g, m); o.castShadow = shade; o.receiveShadow = shade; root.add(o); return o; };
    add(k.body, paint); add(k.glass, glassMaterial, false); add(k.lamps, glow, false); add(k.beacon, glow, false);
    this.blade = add(k.blade, paint); this.tiller = add(k.tiller, paint); this.tiller.position.z = -3.3; this.blade.position.z = 3.25; this.bars = new THREE.InstancedMesh(k.bar, paint, BARS * 2); this.bars.castShadow = true; this.bars.frustumCulled = false; root.add(this.bars);
    this.signs = []; for (const s of [1, -1]) for (const [text, w, h, y, z, bg, fg] of [['PistenBully 600', 1.45, 0.26, 1.55, 0.95, '#d0121f', '#ffffff'], ['KÄSSBOHRER', 1.05, 0.18, 1.28, 0.95, '#d0121f', '#ffd23a']]) { const t = textPlane(text, w, h, { bg, fg, raw: true }); t.position.set(s * 1.068, y, z); t.rotation.y = s * PI / 2; root.add(t); this.signs.push(t); }
    this.way = [0, 0]; this.last = null; this.low = 0; this.push = 0; runBelts(this.bars, this.way);
  }
  update(dt, pos, yaw, down, power) {
    const l = this.last; this.last = { x: pos.x, z: pos.z, yaw };
    if (l) { const go = (pos.x - l.x) * Math.sin(yaw) + (pos.z - l.z) * Math.cos(yaw), turn = Math.atan2(Math.sin(yaw - l.yaw), Math.cos(yaw - l.yaw)) * BELT; if (Math.abs(go) < 3 && Math.abs(go) + Math.abs(turn) > 1e-4) { this.way[0] += go - turn; this.way[1] += go + turn; runBelts(this.bars, this.way); } }
    this.low += ((down ? 1 : 0) - this.low) * Math.min(1, dt * 3); this.push += ((down && power > 0.5 ? 1 : 0.35) - this.push) * Math.min(1, dt * 2);
    this.tiller.position.y = 0.42 * (1 - this.low); this.tiller.rotation.x = 0.3 * (1 - this.low); this.blade.position.y = 0.32 * (1 - this.push); this.blade.rotation.x = -0.16 * (1 - this.push);
  }
  dispose() { this.bars.dispose(); }
}
