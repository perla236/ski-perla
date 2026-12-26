// What hide and seek looks like: the snowmen, firs, barrels, crates and haystacks, flags around the field and the dark while the eyes are shut.
import * as THREE from '../vendor/three.module.js';
import { merge, pillow } from './scenery.js';
import { CLOTH, METAL, SNOW, WOOD, painted } from './surfaces.js';
import { DECOYS, MASKS, RADIUS } from './hidefield.js';
import { MOST } from './hide.js';
import { surfaceHeight } from './world.js';

const PI = Math.PI, $ = (id) => document.getElementById(id), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), FLAGS = 44, ROOM = Math.ceil(DECOYS / MASKS.length) + MOST;
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), cyl = (a, b, h, x = 0, y = 0, z = 0, n = 20) => new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z), ball = (r, x, y, z, n = 22) => new THREE.SphereGeometry(r, n, Math.round(n * 0.7)).translate(x, y, z), ring = (r, k, y, x = 0, z = 0) => new THREE.TorusGeometry(r, k, 8, 28).rotateX(PI / 2).translate(x, y, z);
/** Snow lying on something and drifted against it. */
const cap = (w, h, d, y, n, x = 0, z = 0) => [pillow(w, h, d, n).translate(x, y, z), 0xf6faff, SNOW], drift = (r, n) => [pillow(r * 2.5, 0.2, r * 2.3, n).translate(0.05, 0, -0.04), 0xf4f8fd, SNOW];

const make = [
  () => {
    const p = [[ball(0.52, 0, 0.42, 0), 0xf4f8fd, SNOW], [ball(0.38, 0, 1.04, 0), 0xf4f8fd, SNOW], [ball(0.27, 0, 1.53, 0), 0xf4f8fd, SNOW], [new THREE.ConeGeometry(0.042, 0.3, 12).rotateX(PI / 2).translate(0, 1.52, 0.39), 0xff7a1a, 0], [ring(0.25, 0.06, 1.32), 0xd8202f, CLOTH], [box(0.12, 0.42, 0.05, 0.13, 1.13, 0.34), 0xd8202f, CLOTH], [box(0.12, 0.05, 0.055, 0.13, 0.97, 0.345), 0xf4f4f4, CLOTH]];
    for (const s of [-1, 1]) { p.push([ball(0.034, s * 0.1, 1.61, 0.24, 10), 0x15161c, 0], [new THREE.CylinderGeometry(0.014, 0.028, 0.78, 8).rotateZ(s * 1.05).translate(s * -0.64, 1.24, 0), 0x4a3423, WOOD]); for (const a of [0.5, -0.4]) p.push([new THREE.CylinderGeometry(0.008, 0.013, 0.2, 6).rotateZ(s * (1.05 + a)).translate(s * -0.98, 1.46 + a * 0.09, 0), 0x4a3423, WOOD]); }
    for (let i = -2; i <= 2; i++) p.push([ball(0.019, i * 0.052, 1.43 + 0.012 * i * i, 0.255, 8), 0x15161c, 0]); for (const y of [0.9, 1.04, 1.18]) p.push([ball(0.03, 0, y, 0.365, 10), 0x15161c, 0]);
    p.push([cyl(0.29, 0.29, 0.035, 0, 1.75, 0, 28), 0x20242e, CLOTH], [cyl(0.18, 0.19, 0.3, 0, 1.91, 0, 28), 0x20242e, CLOTH], [cyl(0.195, 0.195, 0.06, 0, 1.8, 0, 28), 0xd8202f, CLOTH], cap(0.38, 0.05, 0.38, 2.05, 3), drift(0.55, 1)); return p;
  },
  () => {
    const p = [[cyl(0.06, 0.085, 0.5, 0, 0.22, 0, 12), 0x5a3f28, WOOD]]; for (let r = 0; r < 7; r++) { const y = 0.42 + r * 0.235, big = 0.72 * (1 - r / 7.6), n = 13 - r; for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2 + r * 0.7, l = big * (0.9 + 0.14 * Math.sin(i * 5 + r * 3)); p.push([new THREE.ConeGeometry(0.085 + 0.05 * (1 - r / 7), l, 7).scale(1.25, 1, 0.62).rotateX(PI / 2 + 0.34).translate(0, y, l / 2).rotateY(a), (i + r) % 3 ? 0x1f5a37 : 0x2a6d44, 0]); if ((i + r) % 2) p.push([pillow(0.15, 0.05, l * 0.62, i + r * 9).rotateX(0.34).translate(0, y + 0.035, l * 0.56).rotateY(a), 0xf6faff, SNOW]); } }
    p.push([new THREE.ConeGeometry(0.1, 0.42, 9).translate(0, 2.1, 0), 0x2a6d44, 0], [ball(0.05, 0, 2.27, 0, 12), 0xf6faff, SNOW], drift(0.45, 2)); return p;
  },
  () => {
    const wall = [[0, 0], [0.33, 0], [0.4, 0.28], [0.425, 0.55], [0.4, 0.82], [0.33, 1.1], [0.3, 1.1], [0.3, 1.05], [0, 1.05]].map(([x, y]) => new THREE.Vector2(x, y)), p = [[new THREE.LatheGeometry(wall, 32), 0x8a5a32, WOOD]]; for (let i = 0; i < 16; i++) { const a = (i / 16) * PI * 2; for (const [y, r, t] of [[0.27, 0.402, -0.19], [0.55, 0.428, 0], [0.83, 0.402, 0.19]]) p.push([box(0.012, 0.29, 0.01).rotateX(-t).translate(0, y, r).rotateY(a), 0x5b3a1f, WOOD]); }
    for (const [y, r] of [[0.1, 0.362], [0.36, 0.414], [0.74, 0.414], [1.0, 0.362]]) p.push([cyl(r + 0.012, r + 0.012, 0.055, 0, y, 0, 32), 0x3a3f4a, METAL]); p.push([new THREE.CylinderGeometry(0.035, 0.03, 0.14, 12).rotateX(PI / 2).translate(0, 0.3, 0.46), 0xb98a4a, WOOD], [cyl(0.014, 0.014, 0.12, 0, 0.37, 0.5, 8), 0xc9a24a, METAL], cap(0.66, 0.13, 0.66, 1.06, 5), drift(0.42, 3)); return p;
  },
  () => {
    const p = [[box(0.92, 0.9, 0.92, 0, 0.5, 0), 0x6d4a2c, WOOD]]; for (const a of [0, 1, 2, 3]) { const put = (g, c, k = WOOD) => p.push([g.rotateY(a * PI / 2), c, k]); for (let i = 0; i < 5; i++) put(box(0.94, 0.165, 0.03, 0, 0.14 + i * 0.18, 0.47), i % 2 ? 0xa97a48 : 0xb8874f); for (const s of [-1, 1]) { put(box(0.1, 0.96, 0.035, s * 0.44, 0.5, 0.495), 0x8a5f36); for (const y of [0.14, 0.5, 0.86]) put(ball(0.013, s * 0.44, y, 0.515, 8), 0x3a3f4a, METAL); } put(box(1.12, 0.09, 0.03).rotateZ(0.77).translate(0, 0.5, 0.495), 0x8a5f36); }
    for (let i = 0; i < 5; i++) p.push([box(0.175, 0.035, 0.99, -0.39 + i * 0.195, 0.97, 0), i % 2 ? 0xb8874f : 0xa97a48, WOOD]); p.push(cap(0.95, 0.16, 0.95, 0.97, 7), drift(0.62, 4)); return p;
  },
  () => {
    // Heaped by hand in layers, each hanging over the one below, straw sticking out everywhere.
    const p = [], rows = [[0, 0.66, 0.34], [0.28, 0.74, 0.36], [0.58, 0.72, 0.36], [0.88, 0.6, 0.34], [1.15, 0.44, 0.32], [1.4, 0.26, 0.3]];
    rows.forEach(([y, r, h], n) => { const wall = [[0, 0.02], [r * 0.82, 0], [r, 0.05], [r * 0.99, 0.12], [r * 0.86, h * 0.8], [r * 0.6, h * 1.08], [0, h * 1.15]].map(([x, v]) => new THREE.Vector2(x, v)), g = new THREE.LatheGeometry(wall, 46), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i), a = Math.atan2(z, x), k = 1 + 0.05 * Math.sin(a * 5 + n * 2.1) + 0.035 * Math.sin(a * 13 + n * 4); q.setXYZ(i, x * k, q.getY(i) + 0.035 * Math.sin(a * 7 + n * 3) * Math.hypot(x, z) / r, z * k); } g.computeVertexNormals(); p.push([g.translate(0.03 * Math.sin(n * 5), y, 0.03 * Math.cos(n * 3)), [0xb8913f, 0xc49b47, 0xad8638][n % 3], CLOTH]); });
    for (let i = 0; i < 560; i++) { const n = i % rows.length, [y, r, h] = rows[n], a = i * 2.39996, up = (i * 0.618) % 1, l = 0.16 + 0.2 * ((i * 0.37) % 1), out = r * (1.02 - up * 0.2); p.push([box(0.011, l, 0.008).translate(0, -l * 0.35, 0).rotateX(-0.3 - 0.55 * ((i * 0.73) % 1)).rotateZ(0.7 * Math.sin(i * 3.3)).translate(0, y + 0.06 + up * h * 0.8, out).rotateY(a), [0xe2c36c, 0xa67c31, 0xeed68e, 0xcaa24e][(i * 7) % 4], CLOTH]); }
    p.push([cyl(0.025, 0.03, 0.5, 0, 1.85, 0, 10), 0x6b4a2e, WOOD], cap(0.62, 0.17, 0.62, 1.55, 9), drift(0.72, 5)); return p;
  },
];
export class HideView {
  constructor(scene) {
    const mat = painted(); this.kinds = make.map((f) => { const m = new THREE.InstancedMesh(merge(f()), mat, ROOM); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.visible = false; scene.add(m); return m; });
    const flag = [[cyl(0.022, 0.026, 1.5, 0, 0.7, 0, 10), 0xf4f4f4, 0], [ball(0.04, 0, 1.46, 0, 10), 0xffc531, 0]], cloth = new THREE.PlaneGeometry(0.55, 0.36, 8, 4).translate(0.29, 1.24, 0), q = cloth.attributes.position; for (let i = 0; i < q.count; i++) { const k = q.getX(i) / 0.56; q.setY(i, 1.24 + (q.getY(i) - 1.24) * (1 - 0.9 * k)); q.setZ(i, 0.05 * Math.sin(k * 6)); } cloth.computeVertexNormals(); flag.push([cloth, 0xff4f9a, CLOTH]);
    this.flags = new THREE.InstancedMesh(merge(flag), painted(THREE.DoubleSide), FLAGS); this.flags.castShadow = true; this.flags.frustumCulled = false; this.flags.visible = false; scene.add(this.flags); this.time = 0; this.field = null; this.dark = null;
  }
  update(dt, hide) {
    const m = hide.match, blind = hide.blind, t = hide.now(); this.time += dt; this.shade(hide, blind);
    if (!m) { if (this.field) { this.field = null; this.flags.visible = false; for (const k of this.kinds) k.visible = false; } return; }
    if (this.field !== m) { this.field = m; const { f } = m.ground; for (let i = 0; i < FLAGS; i++) { const a = (i / FLAGS) * PI * 2, x = f.x + Math.sin(a) * RADIUS, z = f.z + Math.cos(a) * RADIUS; this.flags.setMatrixAt(i, M.compose(P.set(x, surfaceHeight(x, z) - 0.05, z), Q.setFromEuler(E.set(0, a, 0)), S.set(1, 1, 1))); } this.flags.instanceMatrix.needsUpdate = true; this.flags.visible = true; }
    const n = this.kinds.map(() => 0), put = (o, kind, fall = 0, shake = 0) => { const k = this.kinds[kind - 1]; if (n[kind - 1] >= ROOM) return; const s = 1 - Math.max(0, fall - 0.5) * 2; k.setMatrixAt(n[kind - 1]++, M.compose(P.set(o.x, o.y - 0.03, o.z), Q.setFromEuler(E.set(0, o.yaw, shake + Math.min(1, fall * 2) ** 2 * 1.4)), S.set(1, 1, 1).multiplyScalar(Math.max(0.01, s)))); };
    for (const o of m.decoys) { const fall = o.gone ? (t - o.gone) / 0.9 : 0; if (fall < 1) put(o, o.mask, Math.max(0, fall)); }
    // Whoever breathes inside moves a little now and then: that is what gives them away.
    for (const w of hide.masks()) { const p = (t + w.x * 1.7 + w.z * 0.9) % 6.5; put(w, w.m, 0, p < 0.7 ? 0.05 * Math.sin(p * 27) * Math.sin(p / 0.7 * PI) : 0); }
    this.kinds.forEach((k, i) => { k.count = n[i]; k.visible = n[i] > 0; if (n[i]) k.instanceMatrix.needsUpdate = true; });
  }
  /** Hands over the eyes. */
  shade(hide, blind) {
    const e = $('blind'); if (blind !== this.dark) { this.dark = blind; e.classList.toggle('on', blind); } if (blind) { const n = String(Math.max(1, Math.ceil(hide.begin - hide.now()))); if (n !== this.count) { this.count = n; $('blindCount').textContent = n; } }
  }
}
