// What of the secrets one can see on the mountain: golden bells, mouths of the caves, what lies under the legendary jumps, footprints and the yeti.
import * as THREE from '../vendor/three.module.js';
import { addCullable, canvasTexture, merge, pillow } from './scenery.js';
import { painted, glow, WOOD, SNOW, METAL, ROCK, PLASTER, CLOTH } from './surfaces.js';
import { boulder, crystal, spike } from './rockwork.js';
import { textPlane } from './buildings.js';
import { car } from './cars.js';
import { cabin } from './liftmodels.js';
import { getTerrainHeight, surfaceHeight, surfaceNormal } from './world.js';
import { bells, caves, jumps, tracksOf } from './secrets.js';
import { Yeti } from './yeti.js';

const PI = Math.PI, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler(), UP = new THREE.Vector3(0, 1, 0), NEAR = 230;
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), cyl = (a, b, h, x = 0, y = 0, z = 0, n = 14) => new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z), ball = (r, x, y, z) => new THREE.SphereGeometry(r, 20, 14).translate(x, y, z);

// ---- Bells
/** Swiss cowbell on a leather strap, 60 cm: large enough to be seen from a run. */
function bellParts() {
  const wall = [[0.05, 0.2], [0.13, 0.2], [0.17, 0.16], [0.185, 0.06], [0.2, -0.08], [0.225, -0.2], [0.255, -0.25], [0.24, -0.255], [0.2, -0.19], [0.17, -0.05], [0.14, 0.13]].map(([x, y]) => new THREE.Vector2(x, y)), body = new THREE.LatheGeometry(wall, 30).scale(1, 1, 0.78);
  const gold = [[body, 0xffb21f, METAL], [new THREE.TorusGeometry(0.215, 0.012, 8, 32).rotateX(PI / 2).scale(1, 1, 0.78).translate(0, -0.13, 0), 0xffe08a, METAL], [new THREE.TorusGeometry(0.19, 0.008, 8, 32).rotateX(PI / 2).scale(1, 1, 0.78).translate(0, 0.02, 0), 0xffe08a, METAL], [new THREE.TorusGeometry(0.06, 0.018, 8, 18).translate(0, 0.24, 0), 0xe0a828, METAL], [new THREE.SphereGeometry(0.05, 14, 10).translate(0, -0.25, 0), 0xb8862d, METAL], [cyl(0.012, 0.012, 0.3, 0, -0.08, 0, 6), 0xb8862d, METAL]];
  for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2; for (let k = 0; k < 6; k++) gold.push([new THREE.SphereGeometry(0.013, 8, 6).scale(1, 1.9, 0.6).translate(0, 0.024, 0).rotateZ(k * PI / 3).rotateX(-0.09).translate(0, -0.055, 0.196).rotateY(a).scale(1, 1, 0.78), 0xffe9a0, METAL]); } // a flower on every side
  const strap = [[new THREE.TorusGeometry(0.17, 0.02, 6, 28, PI * 1.25).scale(1, 1.15, 2.6).rotateZ(-PI * 0.125).translate(0, 0.42, 0), 0x8c2030, CLOTH]]; for (const s of [-1, 1]) strap.push([new THREE.SphereGeometry(0.07, 12, 8).scale(1.3, 0.75, 0.55).rotateZ(s * 0.5).translate(s * 0.085, 0.27, 0.05), 0xd8202f, CLOTH]); strap.push([new THREE.SphereGeometry(0.032, 10, 8).translate(0, 0.27, 0.08), 0xff6a5a, CLOTH]);
  return [merge(gold), merge(strap)];
}

// ---- Mouths of the caves
const RIM = ['#2a6aa8', '#7a4a20', '#7a3ab0', '#6a4a24', '#4a6a88', '#5a5048'], STONE = [0x8c9db0, 0x7d7468, 0x7a7488, 0x7c7872, 0x85888e, 0x787f8a];
function mouth(c) {
  const list = [], put = (g, s, y, w, color = STONE[c.n], kind = ROCK) => list.push([g.translate(w, y, s), color, kind]), at = (s, w) => { const { x, z } = c.mouth, dx = Math.sin(c.yaw), dz = Math.cos(c.yaw); return getTerrainHeight(x + dx * s + dz * w, z + dz * s - dx * w) - c.mouth.y; };
  // An arch of blocks, with the hill behind them turned into rock.
  for (const side of [-1, 1]) { [[1.15, 0.75, 1.0, 2.35, 0.25], [1.0, 0.85, 0.95, 2.45, 1.45], [0.95, 0.75, 0.9, 2.15, 2.55]].forEach(([a, b, d, w, y], i) => put(boulder(a, b, d, c.n * 9 + i + side * 3, 0.24), 0.1 + 0.1 * i, y + at(0, side * w) * 0.6, side * w)); put(boulder(1.9, 2.3, 1.9, c.n + side * 5 + 20, 0.3), -1.1, 1.1 + at(-1, side * 4) * 0.7, side * 4.1); put(boulder(1.3, 1.0, 1.2, c.n + side * 7 + 30, 0.32), 0.7, 0.2 + at(0.7, side * 4.9), side * 4.9); put(boulder(0.55, 0.45, 0.5, c.n + side * 2 + 40, 0.35, 2), 1.7, 0.1 + at(1.7, side * 2.9), side * 2.9); }
  put(boulder(2.5, 0.85, 1.15, c.n + 50, 0.22), 0.15, 3.5, 0); put(boulder(2.9, 1.7, 2.2, c.n + 60, 0.28), -1.9, 4.1, 0.3); for (const [s, w, a] of [[-4.6, -2.8, 1], [-4.9, 2.6, 2], [-7, 0.2, 3]]) put(boulder(2.6, 1.9, 2.4, c.n * 3 + a + 70, 0.3), s, at(s, w) + 0.5, w);
  // Snow on the ledges and icicles over the way in
  for (const [w, s, y, a, b] of [[0, 0.25, 4.22, 3.2, 1.4], [-4.1, -0.9, 3.1, 1.9, 1.8], [4.1, -0.9, 3.1, 1.9, 1.8]]) put(pillow(a, 0.4, b, c.n + w), s, y + (w ? at(-1, w) * 0.7 : 0), w, 0xf6faff, SNOW);
  const ice = c.n === 0 ? 26 : 13; for (let i = 0; i < ice; i++) { const w = (i / (ice - 1) - 0.5) * 3.1, l = 0.3 + 0.75 * Math.abs(Math.sin(i * 2.7 + c.n)); put(spike(0.05 + 0.05 * l, l, i + c.n, 7), 0.75 + 0.2 * Math.sin(i * 5), 3.1 - 0.35 * (w / 1.6) ** 2, w, 0xcfe8fa, 0); }
  // A hint of what waits inside
  const lit = [];
  ({
    0() { for (const [w, h] of [[-1.9, 1.3], [-1.55, 0.8], [2.0, 1.1]]) for (const g of crystal(0.13, h)) put(g, 1.0, at(1, w), w, 0x9fdcff, 0); },
    1() { for (const [w, s] of [[2.05, 1.2], [2.75, 1.5]]) { const y = at(s, w); put(cyl(0.27, 0.27, 0.8, 0, 0.4, 0, 18), s, y, w, 0x7a4e2e, WOOD); for (const h of [0.22, 0.58]) put(cyl(0.3, 0.3, 0.05, 0, h, 0, 18), s, y, w, 0x30343f, METAL); } },
    2() { [[-2.0, 1.4], [-1.7, 0.8], [2.1, 1.2], [1.8, 0.7]].forEach(([w, h], i) => { for (const g of crystal(0.14, h)) if (i % 2) lit.push([g.translate(w, at(1.1, w), 1.1), 0xff7adf, 1]); else put(g, 1.1, at(1.1, w), w, i ? 0x6ab4ff : 0xc86af0, 0); }); },
    3() { for (const w of [-1.6, 1.6]) put(box(0.26, 3.0, 0.26, 0, 1.4, 0), 0.95, 0, w, 0x5c4028, WOOD); put(box(3.8, 0.3, 0.3), 0.95, 2.95, 0, 0x5c4028, WOOD); for (const w of [-0.45, 0.45]) put(box(0.07, 0.1, 3), 1.6, 0.1 + at(1.6, w) * 0.5, w, 0x596078, METAL); },
    4() { for (const s of [-1, 1]) { const k = new THREE.CatmullRomCurve3([[1.95, -0.2, 1.2], [2.25, 1.2, 1.5], [1.7, 2.3, 1.6], [0.75, 2.75, 1.45]].map(([x, y, z]) => new THREE.Vector3(s * x, y, z))), g = new THREE.TubeGeometry(k, 26, 0.15, 10), q = g.attributes.position; for (let i = 0; i <= 26; i++) { const m = k.getPointAt(i / 26), f = 1 - 0.85 * (i / 26) ** 1.5; for (let j = 0; j <= 10; j++) { const n = i * 11 + j; q.setXYZ(n, m.x + (q.getX(n) - m.x) * f, m.y + (q.getY(n) - m.y) * f, m.z + (q.getZ(n) - m.z) * f); } } g.computeVertexNormals(); put(g, 0, 0, 0, 0xe8dcc0, PLASTER); } },
    5() { [[-2.2, 0xd8202f, -0.16], [-2.05, 0x19b5e8, 0.1], [2.15, 0xffd21f, 0.2]].forEach(([w, color, a]) => put(new THREE.CapsuleGeometry(0.05, 1.55, 4, 10).scale(1, 1, 0.3).rotateZ(a), 1.25, at(1.25, w) + 0.7, w, color, 0)); },
  })[c.n]();
  // The dark: deep in the middle, with some colour at the edge.
  const map = canvasTexture(128, (g) => { const r = g.createRadialGradient(64, 78, 8, 64, 70, 76); r.addColorStop(0, '#020306'); r.addColorStop(0.55, '#05070c'); r.addColorStop(1, RIM[c.n]); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }), dark = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.2).translate(0, 1.7, -0.35), new THREE.MeshBasicMaterial({ map }));
  const all = new THREE.Group(), rock = new THREE.Mesh(merge(list), painted()); rock.castShadow = rock.receiveShadow = true; all.add(rock, dark); if (lit.length) all.add(new THREE.Mesh(merge(lit), glow)); all.position.set(c.mouth.x, c.mouth.y, c.mouth.z); all.rotation.y = c.yaw; return all;
}

// ---- Jumps
function snowman(x, k, hat) {
  const p = [[ball(0.5 * k, x, 0.38 * k, 0), 0xf4f8fd, SNOW], [ball(0.36 * k, x, 1.02 * k, 0), 0xf4f8fd, SNOW], [ball(0.25 * k, x, 1.5 * k, 0), 0xf4f8fd, SNOW], [new THREE.ConeGeometry(0.04 * k, 0.26 * k, 9).rotateX(-PI / 2).translate(x, 1.5 * k, -0.35 * k), 0xff7a1a, 0], [new THREE.TorusGeometry(0.24 * k, 0.055 * k, 8, 20).rotateX(PI / 2).translate(x, 1.3 * k, 0), hat, CLOTH], [box(0.1 * k, 0.36 * k, 0.05 * k, x + 0.12 * k, 1.13 * k, -0.33 * k), hat, CLOTH]];
  for (const s of [-1, 1]) p.push([ball(0.032 * k, x + s * 0.09 * k, 1.58 * k, -0.225 * k), 0x15161c, 0], [new THREE.CylinderGeometry(0.015, 0.028, 0.75 * k, 6).rotateZ(s * 1.05).translate(x + s * 0.62 * k, 1.22 * k, 0), 0x4a3423, WOOD]); for (const y of [0.95, 1.08, 1.2]) p.push([ball(0.03 * k, x, y * k, -0.345 * k), 0x15161c, 0]);
  p.push([cyl(0.27 * k, 0.27 * k, 0.04 * k, x, 1.71 * k, 0, 20), 0x20242e, CLOTH], [cyl(0.17 * k, 0.18 * k, 0.26 * k, x, 1.85 * k, 0, 20), 0x20242e, CLOTH], [cyl(0.185 * k, 0.185 * k, 0.05 * k, x, 1.76 * k, 0, 20), hat, CLOTH]); return p;
}
const under = [
  () => { const solid = [], glass = []; [[-2.75, 0xf4f4f4], [0, 0xff7a1a], [2.75, 0x19b5e8]].forEach(([x, color], i) => { const m = car({ type: 'van', color, load: i === 1 ? 'box' : 'skis', x: 0, z: 0 }); for (const [from, to] of [[m.solid, solid], [m.glass, glass]]) for (const [g, c, k] of from) to.push([g.translate(x, 0, i % 2 ? 0.15 : 0), c, k]); }); return { solid, glass }; },
  () => { const solid = []; for (let r = 0; r < 4; r++) for (let i = 0; i < 4 - r; i++) { const y = 0.3 + r * 0.46, z = (i - (3 - r) / 2) * 0.62, l = 7.6 + 0.4 * Math.sin(r * 3 + i * 5), x = 0.2 * Math.sin(i * 7 + r); solid.push([new THREE.CylinderGeometry(0.29, 0.31, l, 16).rotateZ(PI / 2).translate(x, y, z), i % 2 ? 0x6b4529 : 0x7a5232, WOOD]); for (const s of [-1, 1]) solid.push([new THREE.CylinderGeometry(0.285, 0.285, 0.02, 16).rotateZ(PI / 2).translate(x + s * l / 2, y, z), 0xd2aa78, 0], [new THREE.TorusGeometry(0.16, 0.012, 5, 18).rotateY(PI / 2).translate(x + s * (l / 2 + 0.012), y, z), 0xa87c4c, 0]); } for (const x of [-3.2, 3.2]) for (const s of [-1, 1]) solid.push([box(0.14, 2.1, 0.14, x, 0.95, s * 1.4), 0x4a3423, WOOD]); solid.push([pillow(6.8, 0.3, 0.8, 3).translate(0, 2.05, 0), 0xf6faff, SNOW], [pillow(6, 0.22, 0.5, 5).translate(0.2, 1.55, 0.72), 0xf6faff, SNOW], [pillow(6, 0.22, 0.5, 6).translate(-0.2, 1.55, -0.72), 0xf6faff, SNOW]); return { solid }; },
  () => { const solid = []; for (let r = 0; r < 7; r++) { const y = 0.35 + r * 0.24; for (const s of [-1, 1]) solid.push([new THREE.CylinderGeometry(0.115, 0.12, 5, 10).rotateZ(PI / 2).translate(0, y, s * 1.8), r % 2 ? 0x6b4a2e : 0x7a5636, WOOD], [new THREE.CylinderGeometry(0.115, 0.12, 4, 10).rotateX(PI / 2).translate(s * 2.25, y + 0.12, 0), r % 2 ? 0x7a5636 : 0x634428, WOOD]); } solid.push([box(1.2, 1.35, 0.06, 0, 0.95, -1.95), 0x3a2417, WOOD], [box(5, 1.5, 4, 0, -0.5, 0), 0x8b8f99, 3]); for (const s of [-1, 1]) for (let r = 0; r < 4; r++) solid.push([new THREE.CylinderGeometry(0.115, 0.12, 3.5 - r * 0.95, 10).rotateX(PI / 2).translate(s * 2.25, 2.1 + r * 0.22, 0), r % 2 ? 0x7a5636 : 0x634428, WOOD]); for (let i = 0; i < 60; i++) solid.push([new THREE.CylinderGeometry(0.012, 0.012, 0.6 + 0.3 * Math.sin(i), 4).rotateX(1.1 + 0.6 * Math.sin(i * 7)).rotateZ(1.4 * Math.sin(i * 3)).translate(0.5 * Math.sin(i * 5), 0.55 + 0.5 * Math.abs(Math.sin(i * 11)), -2 - 0.1 * Math.abs(Math.sin(i * 2))), 0xd8b860, 0]); for (const s of [-1, 1]) solid.push([box(5.7, 0.1, 2.55).rotateX(s * 0.42).translate(0, 2.42, s * 1.1), 0x5c4028, WOOD], [pillow(5.7, 0.34, 2.45, s + 4).rotateX(s * 0.42).translate(0, 2.62, s * 1.12), 0xf6faff, SNOW]); return { solid }; },
  () => { const solid = [], glass = [], m = cabin(0xd8202f), lay = (g, x, turn) => g.rotateY(turn).rotateZ(1.32).translate(x, 1.2, 0); for (const [g, c, k] of m.solid) solid.push([lay(g.index ? g.toNonIndexed() : g, -3.4, 0.5), c, k]); glass.push([lay(m.panes.index ? m.panes.toNonIndexed() : m.panes, -3.4, 0.5), 0x2b3648, 0]); solid.push([pillow(4.6, 0.7, 2.1, 8).translate(1.4, 0.15, 0.1), 0xf6faff, SNOW], [pillow(2.2, 0.4, 1.3, 9).translate(0.2, 1.7, 0), 0xf6faff, SNOW], [boulder(0.8, 0.6, 0.7, 5).translate(-3, 0.2, 0.3), 0x82807e, ROCK], [boulder(0.6, 0.5, 0.6, 6).translate(3.1, 0.2, -0.2), 0x82807e, ROCK]); return { solid, glass }; },
  () => ({ solid: [[-3.5, 0.92, 0xd8202f], [-1.75, 1.05, 0x19b5e8], [0, 1.18, 0xffd21f], [1.75, 1.02, 0x7ac943], [3.5, 0.9, 0xff4f9a]].flatMap((o) => snowman(...o)) }),
  () => { const solid = []; for (let i = 0; i < 11; i++) { const x = -4.3 + i * 0.86, h = 0.95 + 0.45 * Math.sin(i * 2.3); solid.push([boulder(0.8, h, 0.95, i + 3, 0.26).translate(x, h * 0.55, 0.3 * Math.sin(i * 4)), 0x82807e, ROCK]); } for (let i = 0; i < 6; i++) solid.push([boulder(0.4, 0.32, 0.4, i + 30, 0.3, 2).translate(-4 + i * 1.6, 0.12, (i % 2 ? 1 : -1) * 1.35), 0x82807e, ROCK]); return { solid }; },
];
/** Two posts with a carved board across the run-in. */
function gate(j) {
  const { f } = j, g = new THREE.Group(), a = f.toWorld(-4, 0), y0 = getTerrainHeight(a.x, a.z), solid = []; g.position.set(a.x, y0, a.z); g.rotation.y = Math.atan2(f.dx, f.dz);
  for (const w of [-7.4, 7.4]) { const p = f.toWorld(-4, w), y = getTerrainHeight(p.x, p.z) - y0; solid.push([cyl(0.13, 0.17, 5.8, w, y + 1.9, 0, 12), 0x6b4a2e, WOOD], [new THREE.SphereGeometry(0.24, 14, 8, 0, PI * 2, 0, PI / 2).translate(w, y + 4.78, 0), 0xf6faff, SNOW]); for (let i = 0; i < 3; i++) solid.push([new THREE.TorusGeometry(0.18, 0.03, 6, 14).rotateX(PI / 2 + 0.2).translate(w, y + 3.4 + i * 0.07, 0), 0xd8c49a, CLOTH]); }
  solid.push([new THREE.CylinderGeometry(0.02, 0.02, 14.8, 6).rotateZ(PI / 2).translate(0, 4.65, 0), 0xd8c49a, CLOTH], [box(6.4, 1.05, 0.12, 0, 4.1, 0), 0x5c3a22, WOOD], [pillow(6.5, 0.2, 0.3, j.n).translate(0, 4.7, 0), 0xf6faff, SNOW]); for (const x of [-2.8, 2.8]) solid.push([new THREE.TorusGeometry(0.06, 0.015, 6, 12).translate(x, 4.66, 0), 0x596078, METAL]);
  const m = new THREE.Mesh(merge(solid), painted()); m.castShadow = m.receiveShadow = true; g.add(m); for (const [z, yaw] of [[-0.07, PI], [0.07, 0]]) { const s = textPlane(j.name, 6.1, 0.82, { bg: '#4a2e1a', fg: '#ffd98a', edge: '#c9962f' }); s.position.set(0, 4.1, z); s.rotation.y = yaw; g.add(s); } return g;
}

// ---- Footprints
/** A sole and five toes pressed into the snow, in the way the tracks of skis are drawn (trails.js). */
function footprint() {
  const pos = [], nor = [], cut = [], idx = [], RINGS = [[0, 0, 0.55, 1], [0.72, 0, 0.6, 1], [0.95, 0.04, 0.86, 1], [1.16, 0.07, 1.04, 0.9], [1.5, 0, 1, 0]], SLOPE = [0, -0.25, -0.9, 0.45, 0.1], T = 20;
  for (const [x, z, a, b, waist] of [[0, 0, 0.135, 0.23, 0.18], ...[-2, -1, 0, 1, 2].map((i) => [i * 0.058, 0.29 - Math.abs(i - 0.4) * 0.024, 0.03, 0.045, 0])]) { const first = pos.length / 3; RINGS.forEach(([r, h, shade, o], k) => { for (let i = 0; i < T; i++) { const w = (i / T) * PI * 2, sx = Math.sin(w), cz = Math.cos(w), grow = waist ? r : 1 + (r - 1) * 0.8 + (r < 1 ? r - 1 - (r - 1) * 0.8 : 0), n = 1 - waist * Math.exp(-((cz + 0.2) ** 2) * 6) + (waist ? 0.16 * cz : 0); pos.push(x + sx * a * grow * n, 0, z + cz * b * grow); const l = Math.hypot(1, SLOPE[k]); nor.push(sx * SLOPE[k] / l, 1 / l, cz * SLOPE[k] / l); cut.push(h * (waist ? 1 : 0.35), shade, o, SLOPE[k]); } }); for (let k = 0; k < RINGS.length - 1; k++) for (let i = 0; i < T; i++) { const j = (i + 1) % T, p = first + k * T + i, q = first + k * T + j; idx.push(p, p + T, q, q, p + T, q + T); } }
  const g = new THREE.BufferGeometry(), n = pos.length / 3; g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('cut', new THREE.Float32BufferAttribute(cut, 4)); g.setAttribute('born', new THREE.Float32BufferAttribute(new Float32Array(n * 2).fill(1e9), 2)); g.setIndex(idx); return g;
}

export class SecretView {
  /** snow: the material of tracks in the snow */
  constructor(scene, snow) {
    this.time = 0; this.swing = new Map();
    this.bells = bellParts().map((g, i) => { const m = new THREE.InstancedMesh(g, i ? painted() : new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.22, emissive: 0x9a4c00, emissiveIntensity: 0.5 }), bells.length); m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = true; scene.add(m); return m; });
    const shine = canvasTexture(64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,225,140,0.9)'); r.addColorStop(0.3, 'rgba(255,200,80,0.35)'); r.addColorStop(1, 'rgba(255,180,40,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
    this.halos = Array.from({ length: 4 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: shine, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.visible = false; scene.add(s); return s; });
    for (const c of caves) addCullable(scene, mouth(c), c.mouth.x, c.mouth.z, 700);
    for (const j of jumps) {
      const o = j.under, m = under[j.n](), g = new THREE.Group(), body = new THREE.Mesh(merge(m.solid), painted()); body.castShadow = body.receiveShadow = true; g.add(body); if (m.glass?.length) g.add(new THREE.Mesh(merge(m.glass), glow)); surfaceNormal(o.x, o.z, P); g.quaternion.setFromUnitVectors(UP, P.set(P.x * 0.8, P.y, P.z * 0.8).normalize()).multiply(Q.setFromAxisAngle(UP, o.yaw)); g.position.set(o.x, o.y - 0.12, o.z);
      addCullable(scene, g, o.x, o.z, 800); const p = gate(j); addCullable(scene, p, p.position.x, p.position.z, 800);
    }
    this.prints = new THREE.InstancedMesh(footprint(), snow, 90); this.prints.count = 0; this.prints.visible = false; this.prints.frustumCulled = false; this.prints.receiveShadow = true; this.prints.renderOrder = 1; scene.add(this.prints); this.printed = null;
    this.yeti = new Yeti(); this.yeti.root.visible = false; scene.add(this.yeti.root);
  }
  /** secrets: the logic; me: { pos, on } the player and whether secrets are to be shown at all. */
  update(dt, secrets, cam, me) {
    this.time += dt; const { data } = secrets, t = this.time; let n = 0;
    for (const h of this.halos) h.visible = false;
    if (me.on) for (const b of bells) {
      if (data.bells[b.a] >> b.i & 1) continue; const d = Math.hypot(b.x - cam.x, b.z - cam.z); if (d > NEAR) continue;
      const k = Math.sin(t * 5 + b.x) * (0.35 + 0.65 * Math.max(0, 1 - d / 60)), size = b.air ? 1.9 : 1.15, y = b.y + 0.1 * Math.sin(t * 1.8 + b.z); M.compose(P.set(b.x, y, b.z), Q.setFromEuler(E.set(0, t * 0.9 + b.x, 0.3 * k, 'YXZ')), S.setScalar(size)); for (const m of this.bells) m.setMatrixAt(n, M);
      const h = this.halos[n]; if (h) { h.visible = true; h.position.set(b.x, y, b.z); h.scale.setScalar(size * (1.9 + 0.25 * Math.sin(t * 3))); h.material.opacity = 0.3; } n++;
    }
    for (const m of this.bells) { m.count = n; m.visible = n > 0; if (n) m.instanceMatrix.needsUpdate = true; }
    // Footprints: all placed when the yeti moves to a new place.
    const { haunt } = secrets; if (haunt && this.printed !== haunt.n) { this.printed = haunt.n; const list = tracksOf(haunt); list.forEach((o, i) => { surfaceNormal(o.x, o.z, P); Q.setFromUnitVectors(UP, P).multiply(Q2.setFromAxisAngle(UP, o.yaw)); this.prints.setMatrixAt(i, M.compose(P.set(o.x, surfaceHeight(o.x, o.z) + 0.025, o.z), Q, S.set(1.35, 1, 1.35))); }); this.prints.count = list.length; this.prints.instanceMatrix.needsUpdate = true; }
    this.prints.visible = me.on && !!haunt && Math.hypot(haunt.x - cam.x, haunt.z - cam.z) < 260;
    const o = secrets.yeti, { p, rider } = o, { root } = this.yeti; root.visible = me.on && o.here && p.pos.y > -999; if (!root.visible) return;
    root.position.set(p.pos.x, p.pos.y - 0.04, p.pos.z); root.rotation.y = p.yaw; if (rider.toss >= 0 && (rider.toss += dt * 2.2) >= 1) rider.toss = -1; const dx = me.pos.x - p.pos.x, dz = me.pos.z - p.pos.z, turn = Math.atan2(dx, dz) - p.yaw, look = Math.hypot(dx, dz) < 32 && p.speed < 3 ? Math.atan2(Math.sin(turn), Math.cos(turn)) : 0;
    this.yeti.update(dt, { speed: p.speed, aim: p.aim, look: Math.abs(look) < 2 ? look : 0, wave: secrets.dance > 0 || p.gesture > 0, toss: rider.toss, smack: rider.smack }); root.updateMatrixWorld(true); this.yeti.hand(rider.joints.haR);
  }
}
