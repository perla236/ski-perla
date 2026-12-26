// Everything of the flying one can see: canopies with cells and lines, cliff exits with a deck and rocks, circles to land in, wind socks.
import * as THREE from '../vendor/three.module.js';
import { addCullable, merge, pillow } from './scenery.js';
import { painted, CLOTH, METAL, ROCK, SNOW, WOOD } from './surfaces.js';
import { boulder } from './rockwork.js';
import { textPlane } from './buildings.js';
import { sailMaterial } from './brands.js';
import { getTerrainHeight, surfaceHeight, clamp, mulberry32 } from './world.js';
import { CANOPY, CLIFF, RINGS, exits, targets } from './fly.js';

const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), M = new THREE.Matrix4(), side = V(), front = V(), up = V();
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), cyl = (a, b, h, x = 0, y = 0, z = 0, n = 12) => new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z);
const SHAPE = { chute: { cells: 30, R: 6.3, A: 0.95, chord: 2.7, thick: 0.17, tip: 0.42 }, wing: { cells: 22, R: 4.5, A: 0.84, chord: 2.05, thick: 0.15, tip: 0.5 } }, RISER = 1.95;

// ---- Canopy
/** Inflated cells between ribs; the middle hangs `high` metres over the feet. Two morphs pull the trailing edge down, left and right. */
function sail(kind) {
  const c = SHAPE[kind], SUB = 5, AROUND = 26, nx = c.cells * SUB, pos = [], uv = [], idx = [], brake = [[], []];
  const chordAt = (t) => c.chord * (c.tip + (1 - c.tip) * Math.sqrt(Math.max(0, 1 - Math.abs(t) ** 2.6))), place = (t, f, h) => { const a = t * c.A, l = chordAt(t), r = c.R + h; return [Math.sin(a) * r, Math.cos(a) * r - c.R, l * (0.42 - f)]; };
  const thick = (f, l) => 5 * c.thick * l * (0.2969 * Math.sqrt(f) - 0.126 * f - 0.3516 * f * f + 0.2843 * f ** 3 - 0.1036 * f ** 4);
  for (let i = 0; i <= nx; i++) {
    const t = (i / nx) * 2 - 1, rib = Math.abs(Math.sin((i / SUB) * PI)), l = chordAt(t), full = Math.sqrt(Math.max(0, 1 - Math.abs(t) ** 10));
    for (let j = 0; j <= AROUND; j++) {
      const v = j / AROUND, top = v <= 0.5, f = (1 + Math.cos(v * 2 * PI)) / 2, puff = (0.84 + 0.3 * rib) * full, open = !top && f < 0.09 && f > 0.004 ? 0.5 : 1; // f: 0 nose to 1 tail; the mouths of the cells sit just under the nose
      const h = thick(f, l) * puff * (top ? 1.2 : -0.62 * open) + (top ? 1 : 0) * 0.018 * rib, p = place(t, f, h); pos.push(...p); uv.push(i / nx, 1 - v);
      const pull = clamp((f - 0.62) / 0.38, 0, 1) ** 1.6 * 0.24 * l * (1 - 0.4 * Math.abs(t)); for (const s of [0, 1]) { const mine = clamp((s ? -t : t) * 2.4 + 0.35, 0, 1); brake[s].push(0, -pull * mine, pull * mine * 0.35); }
      if (i < nx && j < AROUND) { const a = i * (AROUND + 1) + j, b = a + AROUND + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  g.morphAttributes.position = brake.map((b) => new THREE.Float32BufferAttribute(b, 3)); g.morphTargetsRelative = true; g.boundingSphere = new THREE.Sphere(V(0, -1, 0), 8);
  // Lines: from the ribs together in twos and threes, then down to the shoulders.
  const { high } = CANOPY[kind], lines = [], add = (a, b) => lines.push(...a, ...b), mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k), low = -(high - RISER);
  for (const s of [-1, 1]) for (const [f, z] of [[0.08, 0.05], [0.32, 0.02], [0.6, -0.02], [0.97, -0.06]]) {
    const n = Math.floor(c.cells / 4), ends = Array.from({ length: n }, (_, k) => place(s * ((k + 0.7) / n) * 0.97, f, f > 0.9 ? 0 : -0.62 * thick(f, chordAt(s * k / n)) * 0.84)), hand = [s * (f > 0.9 ? 0.3 : 0.21), low + (f > 0.9 ? 0.12 : 0), z];
    for (let k = 0; k < n; k += 3) { const group = ends.slice(k, k + 3), mean = group.reduce((a, b) => a.map((x, i) => x + b[i] / group.length), [0, 0, 0]), knot = mix(hand, mean, 0.62); add(hand, knot); for (const e of group) { const fork = mix(knot, e, 0.45); add(knot, fork); add(fork, e); } }
  }
  const l = new THREE.BufferGeometry(); l.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3)); l.boundingSphere = g.boundingSphere;
  const straps = []; for (const s of [-1, 1]) { straps.push([box(0.028, 0.5, 0.008, s * 0.205, low - 0.27, 0.02), 0x23283a, CLOTH], [box(0.028, 0.44, 0.008, s * 0.2, low - 0.25, -0.02), 0xd8202f, CLOTH], [new THREE.TorusGeometry(0.026, 0.007, 6, 14).translate(s * 0.205, low + 0.005, 0), 0x8c97a8, METAL], [new THREE.TorusGeometry(0.035, 0.009, 6, 14).translate(s * 0.3, low + 0.1, -0.06), 0x15161c, 0]); }
  return { sail: g, lines: l, straps: merge(straps) };
}

/** One canopy ready to be hung over somebody. */
class Canopy {
  constructor(scene, kind, kit, rope) {
    this.kind = kind; this.root = new THREE.Group(); this.root.visible = false; this.shape = new THREE.Mesh(kit.sail, sailMaterial(0xd8202f, 0xffd21f, 'stripe', null)); this.shape.morphTargetInfluences = [0, 0]; this.shape.castShadow = true;
    this.lines = new THREE.LineSegments(kit.lines, rope); this.straps = new THREE.Mesh(kit.straps, painted()); this.high = new THREE.Group(); this.high.position.y = CANOPY[kind].high; this.high.add(this.shape, this.lines); this.straps.position.y = CANOPY[kind].high; this.root.add(this.high, this.straps); scene.add(this.root);
    this.key = null; this.open = 0; this.dead = 0; this.time = Math.random() * 9; this.pull = [0, 0];
  }
  hang(key, look) { this.key = key; this.open = 0.02; this.dead = 0; this.pull = [0, 0]; this.dress(look); this.root.visible = true; }
  dress(look) { const m = wingMaterial(look); if (this.shape.material !== m) this.shape.material = m; }
  fly(dt, p, at) {
    this.time += dt; this.open = Math.min(1, this.open + dt / CANOPY[this.kind].open); if (p.fly?.open >= 1) this.open = Math.max(this.open, p.fly.time > 90 ? 1 : this.open);
    up.copy(p.up).normalize(); front.set(Math.sin(p.yaw), 0, Math.cos(p.yaw)); side.crossVectors(up, front).normalize(); front.crossVectors(side, up); this.root.position.copy(at); this.root.quaternion.setFromRotationMatrix(M.makeBasis(side, up, front));
    const steer = clamp((p.yawRate || 0) * 0.9, -1, 1), brake = p.braking ? 1 : 0; [Math.max(brake, steer), Math.max(brake, -steer)].forEach((w, i) => { this.pull[i] += (Math.max(0, w) - this.pull[i]) * (1 - Math.exp(-7 * dt)); this.shape.morphTargetInfluences[i] = this.pull[i]; });
    this.pose(1 - (1 - this.open) ** 2, p.vel.length());
  }
  /** k: 0 a rope of cloth behind the head, 1 fully open. */
  pose(k, speed) {
    const { high, time } = this, wild = 1 - k, shake = 0.012 + 0.0009 * speed; high.scale.set(0.1 + 0.9 * k, 0.72 + 0.28 * Math.min(1, k * 1.6), 0.35 + 0.65 * k); high.position.y = CANOPY[this.kind].high * (0.78 + 0.22 * k) - (1 - k) * 0.4;
    high.rotation.set(-0.75 * wild + Math.sin(time * 3.1) * shake * 0.6, Math.sin(time * 9) * 0.3 * wild, Math.sin(time * 2.3) * shake + Math.sin(time * 17) * 0.22 * wild); this.lines.visible = k > 0.2;
  }
  /** Nobody holds it any more: it folds and sinks. */
  fall(dt) { this.dead += dt; const k = Math.max(0, 1 - this.dead / 0.9); this.pose(k * 0.8, 6); this.root.position.y -= dt * (1.5 + this.dead * 5); this.straps.visible = false; if (this.dead > 1) { this.root.visible = false; this.key = null; this.straps.visible = true; } }
}
export const wingMaterial = (look) => sailMaterial(look?.wing1 ?? 0xd8202f, look?.wing2 ?? 0xffd21f, look?.wing || 'stripe', look?.tagWing || null);
let kits = null; const kitOf = (kind) => (kits ??= {})[kind] ||= sail(kind);
/** A small wing alone, for the shop. */
export function wingPicture(look) { const g = new THREE.Group(), k = kitOf('wing'), m = new THREE.Mesh(k.sail, wingMaterial(look)); m.position.y = 0.6; g.add(m); g.scale.setScalar(0.17); g.rotation.set(-0.62, 0.42, 0); return new THREE.Group().add(g); }

// ---- Exits
function exit(scene, e) {
  const { q } = e, y0 = getTerrainHeight(q.x, q.z), down = Math.atan(0.085), h = (s, w) => { const p = e.at(s, w); return getTerrainHeight(p.x, p.z) - y0; }, group = new THREE.Group(), solid = [], rock = []; group.position.set(q.x, y0, q.z); group.rotation.y = q.yaw;
  const tilt = (g) => g.rotateX(down), put = (g, color, kind) => solid.push([tilt(g), color, kind]);
  // Deck: boards across, carried by two trunks that stick out over the drop.
  for (let i = 0; i < 24; i++) put(box(7.8 + 0.1 * Math.sin(i * 5), 0.07, 0.66, 0.04 * Math.sin(i * 7), 0.0, -13.6 + i * 0.7), i % 3 ? 0x8a6238 : 0x7a5230, WOOD); for (const x of [-3.1, 0, 3.1]) put(new THREE.CylinderGeometry(0.19, 0.21, 17.6, 12).rotateX(PI / 2).translate(x, -0.24, -5.95), 0x5c4028, WOOD);
  for (let i = 0; i < 13; i++) put(box(0.6, 0.012, 0.42, -3.6 + i * 0.6, 0.043, 2.3), i % 2 ? 0xf4f4f4 : 0xd8202f, 0); for (const z of [-9, -5.5, -2]) for (const s of [-1, 1]) put(box(0.16, 0.012, 1.3).rotateY(s * 0.7).translate(s * 0.42, 0.043, z), 0xffd21f, 0);
  // Struts from the wall to the front of the deck
  for (const x of [-3.1, 3.1]) { const a = V(x, -0.4, 2.5), b = V(x, -3.6, 0.9), d = a.clone().sub(b), g = new THREE.CylinderGeometry(0.12, 0.13, d.length(), 10); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); put(g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), 0x5c4028, WOOD); }
  // Railings with ropes on both sides
  for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) { const z = -13.4 + i * 2.5; put(cyl(0.06, 0.07, 1.25, s * 4.05, 0.55, z), 0x6b4a2e, WOOD); put(new THREE.SphereGeometry(0.1, 12, 6, 0, PI * 2, 0, PI / 2).translate(s * 4.05, 1.17, z), 0xf6faff, SNOW); } for (const y of [0.55, 1.0]) for (let i = 0; i < 5; i++) { const k = new THREE.QuadraticBezierCurve3(V(s * 4.05, y, -13.4 + i * 2.5), V(s * 4.05, y - 0.16, -12.15 + i * 2.5), V(s * 4.05, y, -10.9 + i * 2.5)); put(new THREE.TubeGeometry(k, 8, 0.018, 6), i % 2 ? 0xf4f4f4 : 0xd8202f, CLOTH); } }
  // A locker with folded wings and helmets
  const y = h(-13, 6.2) + 0.1, at = (g, x, yy, z) => g.translate(x + 6.2, yy + y, z - 13); solid.push([at(box(2.6, 1.7, 0.9), 0, 0.95, 0), 0x7a4e2e, WOOD], [at(box(2.9, 0.1, 1.25).rotateX(-0.12), 0, 1.92, 0), 0x5c3a22, WOOD], [at(pillow(2.9, 0.34, 1.25, e.n), 0, 2.08, 0), 0xf6faff, SNOW]);
  [0xd8202f, 0x19b5e8, 0xffd21f].forEach((c, i) => { solid.push([at(new THREE.CapsuleGeometry(0.24, 0.3, 6, 16).scale(1, 1, 0.8), -0.8 + i * 0.8, 0.75, -0.47), c, CLOTH], [at(new THREE.SphereGeometry(0.17, 18, 12).scale(1, 0.95, 1.15), -0.8 + i * 0.8, 1.45, -0.5), i % 2 ? 0x23283a : 0xf4f4f4, 0]); for (const s of [-1, 1]) solid.push([at(box(0.05, 0.62, 0.03), -0.8 + i * 0.8 + s * 0.12, 0.75, -0.68), 0x15161c, CLOTH]); });
  // Gate at the start of the way in
  const zg = -CLIFF.L + 22; for (const x of [-7.5, 7.5]) solid.push([cyl(0.13, 0.17, 6, x, h(zg, x) + 2.3, zg), 0x6b4a2e, WOOD], [new THREE.SphereGeometry(0.22, 12, 7, 0, PI * 2, 0, PI / 2).translate(x, h(zg, x) + 5.3, zg), 0xf6faff, SNOW]); const yg = h(zg, 0) + 4.5; solid.push([box(9.4, 1.35, 0.14, 0, yg, zg), 0x5c3a22, WOOD], [pillow(9.5, 0.24, 0.4, e.n + 4).translate(0, yg + 0.74, zg), 0xf6faff, SNOW]);
  for (const s of [-1, 1]) solid.push([box(2.9, 0.05, 0.05, s * 6.1, yg + 0.35, zg), 0x30343f, METAL]);
  // Rock: ledges in the wall, and blocks where the snow breaks off
  const rnd = mulberry32(e.n * 77 + 13); for (let i = 0; i < 64; i++) {
    const w = (rnd() - 0.5) * 50, t = h(1.5, w), b = h(11, w), k = (i % 16 + rnd()) / 16, a = 1.5 + 2.9 * rnd() ** 1.5, tall = a * (1 + 1.3 * rnd()), deck = Math.abs(w) < 5.5 + a, y = Math.min(t + (b - t) * k, t - (deck ? tall + 0.7 : tall * 0.55)); if (t - b < 6) continue;
    rock.push([boulder(a, tall, a * (0.6 + 0.3 * rnd()), i + e.n * 90, 0.36, 2).rotateY((rnd() - 0.5) * 1.1).rotateZ((rnd() - 0.5) * 0.35).translate(w, y, 3.9 + k * 4.6), [0x7b7f88, 0x868a92, 0x70747d][i % 3], ROCK]);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const w = s * (7.5 + i * 4.2), z = 0.4 - (i % 2) * 2.6, a = 1.2 + 0.5 * Math.abs(Math.sin(i * 3 + e.n)); rock.push([boulder(a * 1.3, a, a, i * 7 + e.n + (s > 0 ? 40 : 0), 0.3, 2).translate(w, h(z, w) + 0.2, z), 0x80848c, ROCK]); if (i % 2) solid.push([pillow(a * 1.8, 0.4, a * 1.4, i).translate(w, h(z, w) + a * 0.9, z), 0xf6faff, SNOW]); }
  for (const list of [solid, rock]) { const m = new THREE.Mesh(merge(list), painted()); m.castShadow = m.receiveShadow = true; group.add(m); }
  for (const [z, yaw] of [[-0.09, PI], [0.09, 0]]) { const s = textPlane(e.name, 9, 1.12, { bg: '#4a2e1a', fg: '#ffd98a', edge: '#c9962f' }); s.position.set(0, yg, zg + z); s.rotation.y = yaw; group.add(s); }
  const info = textPlane('SKOK · PADOBRAN · SPEEDRIDING', 2.5, 0.3, { bg: '#d8202f', fg: '#ffffff' }); info.position.set(6.2, y + 1.72, -13.66); info.rotation.y = PI; group.add(info); addCullable(scene, group, q.x, q.z, 900);
}

// ---- Circles to land in
function circle(scene, t) {
  const pos = [], col = [], idx = [], c = new THREE.Color(), SEG = 72, edge = [0, ...RINGS], TINT = [0xffb300, 0xf6f8fc, 0xd8202f, 0xf6f8fc], y0 = surfaceHeight(t.x, t.z);
  for (let r = 0; r < 4; r++) { c.set(TINT[r]); for (let k = 0; k < 4; k++) for (let i = 0; i < SEG; i++) { const first = pos.length / 3; for (const [a, b] of [[k, i], [k, i + 1], [k + 1, i], [k + 1, i + 1]]) { const d = edge[r] + (edge[r + 1] - edge[r]) * (a / 4), q = (b / SEG) * PI * 2, x = Math.sin(q) * d, z = Math.cos(q) * d; pos.push(x, surfaceHeight(t.x + x, t.z + z) - y0 + 0.06, z); col.push(c.r, c.g, c.b); } idx.push(first, first + 2, first + 1, first + 1, first + 2, first + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('kind', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3), 1)); g.setIndex(idx); g.computeVertexNormals();
  const all = new THREE.Group(), m = new THREE.Mesh(g, painted(THREE.DoubleSide, true)); m.receiveShadow = true; all.position.set(t.x, y0, t.z); all.add(m); const solid = [], at = (x, z) => surfaceHeight(t.x + x, t.z + z) - y0;
  for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2, x = Math.sin(a) * 20.7, z = Math.cos(a) * 20.7, y = at(x, z); solid.push([cyl(0.025, 0.03, 1.1, x, y + 0.5, z, 8), 0xf4f4f4, 0], [new THREE.PlaneGeometry(0.5, 0.3).translate(0.25, 0, 0).rotateY(a).translate(x, y + 0.9, z), i % 2 ? 0xd8202f : 0xffb300, CLOTH]); }
  const y = at(0, 23); solid.push([cyl(0.07, 0.08, 2.6, -1.5, y + 1.1, 23), 0x6b4a2e, WOOD], [cyl(0.07, 0.08, 2.6, 1.5, y + 1.1, 23), 0x6b4a2e, WOOD], [box(3.6, 0.8, 0.09, 0, y + 1.9, 23), 0x5c3a22, WOOD], [pillow(3.6, 0.2, 0.3, t.n).translate(0, y + 2.36, 23), 0xf6faff, SNOW]);
  const s = new THREE.Mesh(merge(solid), painted(THREE.DoubleSide)); s.castShadow = true; all.add(s); for (const [z, yaw] of [[-0.06, PI], [0.06, 0]]) { const b = textPlane(t.name, 3.4, 0.64, { bg: '#4a2e1a', fg: '#ffd98a' }); b.position.set(0, y + 1.9, 23 + z); b.rotation.y = yaw; all.add(b); } addCullable(scene, all, t.x, t.z, 1100);
}

// ---- Wind socks
function sockParts() {
  const cloth = [], R = [0.34, 0.3, 0.27, 0.24, 0.21, 0.18]; for (let i = 0; i < 5; i++) cloth.push([new THREE.CylinderGeometry(R[i], R[i + 1], 0.42, 20, 1, true).rotateX(-PI / 2).translate(0, 0, 0.21 + i * 0.42), i % 2 ? 0xf6f8fc : 0xff5a1f, CLOTH]); cloth.push([new THREE.TorusGeometry(0.34, 0.015, 6, 24), 0x30343f, METAL]);
  return [merge(cloth), merge([[cyl(0.045, 0.06, 5.2, 0, 2.4, 0), 0xd9dee8, METAL], [new THREE.SphereGeometry(0.08, 12, 8).translate(0, 5.03, 0), 0xffb300, METAL]])];
}

export class FlyView {
  constructor(scene) {
    this.socks = []; for (const e of exits) exit(scene, e); for (const t of targets) circle(scene, t);
    const [cloth, pole] = sockParts(); for (const p of [...exits.map((e) => e.at(-4, 5.6)), ...targets.map((t) => ({ x: t.x + 21.5, z: t.z + 8 }))]) { const g = new THREE.Group(), s = new THREE.Mesh(cloth, painted(THREE.DoubleSide)), m = new THREE.Mesh(pole, painted()); s.position.y = 4.75; s.rotation.order = 'YXZ'; m.castShadow = true; g.position.set(p.x, surfaceHeight(p.x, p.z), p.z); g.add(s, m); addCullable(scene, g, p.x, p.z, 420); this.socks.push({ s, g }); }
    const rope = new THREE.LineBasicMaterial({ color: 0x2c3040, transparent: true, opacity: 0.7 }); this.pool = [...Array(15)].map(() => new Canopy(scene, 'chute', kitOf('chute'), rope)).concat([...Array(10)].map(() => new Canopy(scene, 'wing', kitOf('wing'), rope))); this.time = 0;
  }
  /** Paints a wing before it is needed. */
  ready(look) { wingMaterial(look); }
  /** list from Flight.list, wind { x, z, power }. */
  update(dt, list, cam, wind) {
    this.time += dt; const used = new Set();
    for (const o of list) {
      if (o.at.distanceTo(cam) > 1300) continue; const { kind } = o.p.fly; let c = this.pool.find((c) => c.key === o.key && !c.dead && c.kind === kind); if (!c) { c = this.pool.find((c) => c.key === null && c.kind === kind); if (!c) continue; c.hang(o.key, o.look); } else c.dress(o.look);
      used.add(c); c.fly(dt, o.p, o.at);
    }
    for (const c of this.pool) if (c.key !== null && !used.has(c)) c.fall(dt);
    const a = Math.atan2(wind.x, wind.z), t = this.time; this.socks.forEach(({ s, g }, i) => { if (!g.visible) return; const f = clamp(wind.power * 1.6 + 0.2, 0, 1); s.rotation.y = a + Math.sin(t * 1.7 + i) * 0.12; s.rotation.x = 1.25 * (1 - f) + Math.sin(t * 5 + i * 2) * 0.06 * f; });
  }
}
