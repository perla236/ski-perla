// The yeti: two and a half metres of white fur. The body is made once, on loading; here is also how it moves.
import * as THREE from '../vendor/three.module.js';
import { merge } from './scenery.js';
import { painted, PLASTER, CLOTH } from './surfaces.js';
import { mulberry32, noise2 } from './world.js';

const FUR = 0xe6edf4, DEEP = 0x9fb2c6, SKIN = 0x5c6f8c, DARK = 0x39465c, HORN = 0xcdbb95, V = new THREE.Vector3(), N = new THREE.Vector3(), D = new THREE.Vector3(), S = new THREE.Vector3(), B = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), C = new THREE.Color(), C2 = new THREE.Color();
const mix = (a, b, t) => C.set(a).lerp(C2.set(b), Math.max(0, Math.min(1, t))).getHex();
/** A lock of hair lying on the body, bent downwards; lit like the body under it, so the coat looks soft. */
function lock(p, n, len, w, fall, side) {
  D.copy(n).multiplyScalar(0.5 - 0.3 * fall).addScaledVector(UP, -0.4 - 0.6 * fall).normalize(); S.crossVectors(D, n); if (S.lengthSq() < 0.01) S.set(1, 0, 0); S.normalize().applyAxisAngle(n, side); B.crossVectors(S, D).normalize();
  const pos = [], nor = [], at = (t, a) => { const r = w * (1 - t) * (1 + 0.5 * t), bend = -0.22 * len * t * t; return [0, 1, 2].map((k) => p.getComponent(k) + D.getComponent(k) * len * t + UP.getComponent(k) * bend + S.getComponent(k) * Math.sin(a) * r + B.getComponent(k) * Math.cos(a) * r * 0.45); }, ring = [0, 2.1, 4.2];
  for (const [t0, t1] of [[-0.08, 0.5], [0.5, 1]]) for (let i = 0; i < 3; i++) { const a = ring[i], b = ring[(i + 1) % 3], q = [at(t0, a), at(t0, b), at(t1, b), at(t1, a)]; for (const k of t1 === 1 ? [0, 1, 2] : [0, 1, 2, 0, 2, 3]) { pos.push(...q[k]); nor.push(n.x, n.y + 0.12 * t0, n.z); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g;
}
/** A lump of the body with its coat: half sizes, place, how many locks and how long. bare(n): no hair there. */
function furry([w, h, d], [x, y, z], count, len, seed, bare = null) {
  const g = new THREE.SphereGeometry(1, 22, 16), p = g.attributes.position, out = [], rnd = mulberry32(seed); for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i); const k = 1 + 0.05 * noise2(V.x * 3 + seed, V.y * 3 + V.z * 2, 71); p.setXYZ(i, V.x * w * k + x, V.y * h * k + y, V.z * d * k + z); } g.computeVertexNormals(); out.push([g, mix(FUR, DEEP, 0.35), CLOTH]);
  for (let i = 0; i < count; i++) { const v = 1 - 2 * (i + 0.5) / count, a = i * 2.39996 + rnd() * 0.4, r = Math.sqrt(1 - v * v); N.set(Math.sin(a) * r, v, Math.cos(a) * r); if (bare?.(N)) continue; const q = new THREE.Vector3(N.x * w + x, N.y * h + y, N.z * d + z), n = new THREE.Vector3(N.x / w, N.y / h, N.z / d).normalize(), l = len * (0.75 + rnd() * 0.5); out.push([lock(q, n, l, l * 0.3, 0.45 + 0.4 * rnd(), (rnd() - 0.5) * 0.7), mix(FUR, DEEP, 0.12 + 0.55 * rnd() ** 2 + (v < -0.4 ? 0.2 : 0)), PLASTER]); }
  return out;
}
const ball = (w, h, d, x, y, z, c, n = 16) => [new THREE.SphereGeometry(1, n, Math.round(n * 0.7)).scale(w, h, d).translate(x, y, z), c, PLASTER];
const cone = (r, h, x, y, z, rx, rz, c) => [new THREE.ConeGeometry(r, h, 9).translate(0, h / 2, 0).rotateX(rx).rotateZ(rz).translate(x, y, z), c, 0];

function headParts() {
  const p = furry([0.27, 0.32, 0.27], [0, 0.17, 0], 260, 0.17, 5, (n) => n.z > 0.52 && Math.abs(n.x) < 0.72 && n.y > -0.75 && n.y < 0.5);
  // Bare face: brow, cheeks, muzzle, nose and a friendly mouth with two teeth
  p.push(ball(0.2, 0.22, 0.12, 0, 0.13, 0.17, SKIN, 22), ball(0.145, 0.095, 0.1, 0, 0.03, 0.27, mix(SKIN, 0xffffff, 0.18), 20), ball(0.06, 0.038, 0.045, 0, 0.115, 0.335, DARK)); for (const s of [-1, 1]) {
    p.push([new THREE.CapsuleGeometry(0.036, 0.11, 5, 12).rotateZ(Math.PI / 2 - s * 0.16).translate(s * 0.092, 0.276, 0.262), mix(SKIN, DARK, 0.45), PLASTER], ball(0.052, 0.05, 0.035, s * 0.088, 0.202, 0.262, DARK), ball(0.04, 0.04, 0.03, s * 0.088, 0.202, 0.279, 0xf2f5f8, 14), ball(0.023, 0.025, 0.014, s * 0.084, 0.2, 0.3, 0x2a7fc4, 12), ball(0.012, 0.014, 0.008, s * 0.083, 0.2, 0.312, 0x0b0c10, 10), ball(0.005, 0.005, 0.004, s * 0.083 + 0.007, 0.21, 0.319, 0xffffff, 6));
    p.push([new THREE.CapsuleGeometry(0.012, 0.07, 4, 8).rotateZ(Math.PI / 2 - s * 0.22).translate(s * 0.092, 0.258, 0.292), mix(SKIN, DARK, 0.2), PLASTER], ball(0.062, 0.05, 0.045, s * 0.12, 0.08, 0.225, mix(SKIN, 0xd88a98, 0.12)), ball(0.014, 0.011, 0.01, s * 0.024, 0.108, 0.374, 0x161a22, 8), ball(0.055, 0.075, 0.03, s * 0.285, 0.16, 0.03, SKIN), ball(0.035, 0.05, 0.02, s * 0.3, 0.16, 0.045, mix(SKIN, 0xd88a98, 0.35)));
    const c = new THREE.CatmullRomCurve3([[0.15, 0.4, 0.02], [0.25, 0.5, 0.03], [0.3, 0.62, 0.0], [0.26, 0.73, -0.05]].map(([x, y, z]) => new THREE.Vector3(s * x, y, z))), g = new THREE.TubeGeometry(c, 18, 0.052, 10), q = g.attributes.position; for (let i = 0; i <= 18; i++) { const m = c.getPointAt(i / 18), k = (1 - 0.93 * i / 18) * (1 + 0.07 * Math.sin(i * 2.4)); for (let j = 0; j <= 10; j++) { const n = i * 11 + j; q.setXYZ(n, m.x + (q.getX(n) - m.x) * k, m.y + (q.getY(n) - m.y) * k, m.z + (q.getZ(n) - m.z) * k); } } g.computeVertexNormals(); p.push([g, HORN, PLASTER]);
    p.push(cone(0.013, 0.045, s * 0.052, -0.022, 0.352, 0.1, 0, 0xf6f1e2)); // teeth point up, from under the lip
  }
  p.push([new THREE.TorusGeometry(0.085, 0.009, 7, 20, Math.PI * 0.8).rotateZ(Math.PI * 1.1).scale(1, 0.62, 1).rotateX(-0.2).translate(0, 0.022, 0.357), 0x20283a, 0]);
  const rnd = mulberry32(12); for (let i = 0; i < 34; i++) { const a = (rnd() - 0.5) * 2.2; p.push([lock(new THREE.Vector3(Math.sin(a) * 0.17, -0.02 - rnd() * 0.05, 0.12 + Math.cos(a) * 0.13), new THREE.Vector3(Math.sin(a) * 0.7, -0.2, Math.cos(a)).normalize(), 0.2 + rnd() * 0.13, 0.045, 0.9, 0), mix(FUR, DEEP, 0.5 * rnd()), PLASTER]); } // beard
  for (let i = 0; i < 16; i++) p.push([lock(new THREE.Vector3((rnd() - 0.5) * 0.2, 0.46, 0.06 + rnd() * 0.12), new THREE.Vector3((rnd() - 0.5) * 0.9, 0.7, 0.8).normalize(), 0.16 + rnd() * 0.08, 0.04, 0.2, 0), mix(FUR, DEEP, 0.4 * rnd()), PLASTER]);
  return p;
}
function handParts(s) { const p = [ball(0.105, 0.12, 0.065, 0, -0.1, 0, SKIN), ball(0.085, 0.09, 0.03, -s * 0.045, -0.1, 0, mix(SKIN, 0xffffff, 0.15))]; for (let i = 0; i < 4; i++) { const z = -0.075 + i * 0.05, l = 0.09 + (i === 1 || i === 2 ? 0.02 : 0); p.push([new THREE.CapsuleGeometry(0.026, l, 5, 10).rotateZ(-s * 0.16).translate(-s * 0.012, -0.235, z), SKIN, PLASTER], [new THREE.CapsuleGeometry(0.023, l * 0.55, 5, 10).rotateZ(-s * 0.7).translate(-s * 0.055, -0.32, z), SKIN, PLASTER], ball(0.014, 0.02, 0.016, -s * 0.07, -0.362, z, DARK, 8)); } p.push([new THREE.CapsuleGeometry(0.029, 0.09, 5, 10).rotateX(-0.75).translate(-s * 0.03, -0.14, 0.11), SKIN, PLASTER]); return p; }
function footPart() { const p = [ball(0.135, 0.085, 0.2, 0, 0.06, 0.06, SKIN)]; for (let i = 0; i < 5; i++) p.push(ball(0.036, 0.034, 0.05, (i - 2) * 0.056, 0.036, 0.255 - Math.abs(i - 1.6) * 0.02, mix(SKIN, 0xffffff, 0.1), 12), ball(0.02, 0.012, 0.018, (i - 2) * 0.056, 0.058, 0.285 - Math.abs(i - 1.6) * 0.02, DARK, 8)); return p.concat(furry([0.15, 0.09, 0.15], [0, 0.13, 0], 60, 0.13, 9, (n) => n.y < -0.3)); }

let shapes = null;
/** All lumps, shared by the one outside and the one at home. */
function made() {
  if (shapes) return shapes; const m = (list) => merge(list);
  return shapes = {
    hips: m(furry([0.37, 0.3, 0.31], [0, 0.02, 0], 210, 0.22, 1)), chest: m([...furry([0.43, 0.44, 0.34], [0, 0.42, 0.01], 380, 0.24, 2), ...furry([0.36, 0.26, 0.3], [0, 0.12, 0.05], 160, 0.22, 3), ...furry([0.25, 0.16, 0.22], [0, 0.8, 0], 90, 0.2, 4)]), head: m(headParts()),
    upper: m(furry([0.165, 0.31, 0.165], [0, -0.22, 0], 170, 0.21, 6)), lower: m(furry([0.14, 0.29, 0.14], [0, -0.22, 0], 170, 0.22, 7)), hands: [-1, 1].map((s) => m(handParts(s))),
    thigh: m(furry([0.2, 0.3, 0.21], [0, -0.2, 0], 150, 0.2, 8)), shin: m(furry([0.155, 0.27, 0.16], [0, -0.2, 0], 140, 0.21, 10)), foot: m(footPart()),
  };
}

export class Yeti {
  constructor() {
    const g = made(), mat = painted(), mesh = (geo) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; return m; }, node = (parent, x, y, z, geo) => { const o = new THREE.Group(); o.position.set(x, y, z); if (geo) o.add(mesh(geo)); parent.add(o); return o; };
    this.root = new THREE.Group(); this.hips = node(this.root, 0, 1.02, 0, g.hips); this.chest = node(this.hips, 0, 0.2, 0, g.chest); this.head = node(this.chest, 0, 0.9, 0.06, g.head);
    this.arms = [-1, 1].map((s, i) => { const a = node(this.chest, s * 0.45, 0.68, 0, g.upper), b = node(a, 0, -0.48, 0, g.lower), h = node(b, 0, -0.45, 0, g.hands[i]); return { s, a, b, h }; });
    this.legs = [-1, 1].map((s) => { const a = node(this.hips, s * 0.2, -0.12, 0, g.thigh), b = node(a, 0, -0.42, 0, g.shin), f = node(b, 0, -0.44, 0.02, g.foot); return { s, a, b, f }; });
    this.time = 0; this.step = 0; this.pace = 0; this.up = 0; this.wave = 0; this.throwing = 0;
  }
  /** p: { speed, aim }, look: yaw the head turns by, wave: glad to see somebody, toss: 0..1 of a throw or -1, smack: just been hit, sit: at home. */
  update(dt, { speed = 0, aim = false, look = 0, wave = false, toss = -1, smack = 0, sit = false } = {}) {
    const t = this.time += dt, soft = (k) => 1 - Math.exp(-k * dt), run = Math.max(0, Math.min(1, (speed - 2) / 5)); this.pace += (Math.min(1, speed / 1.2) - this.pace) * soft(7); this.step += dt * (speed * (2.5 - run * 1.0) + 0.001); this.up += ((aim ? 1 : 0) - this.up) * soft(9); this.wave += ((wave ? 1 : 0) - this.wave) * soft(6);
    const { pace: k, step: w } = this, breath = Math.sin(t * 1.7), swing = Math.sin(w), fling = toss >= 0 && toss < 1 ? Math.sin(toss * Math.PI) : 0;
    if (sit) {
      this.hips.position.set(0, 0.3 + 0.008 * breath, 0); this.hips.rotation.set(-0.12, 0, 0); this.chest.rotation.set(0.14 + 0.02 * breath, 0, 0); this.legs.forEach(({ s, a, b, f }) => { a.rotation.set(-1.42, s * 0.42, 0); b.rotation.set(0.62, 0, 0); f.rotation.set(-0.35, 0, 0); });
      this.arms.forEach(({ s, a, b }) => { a.rotation.set(-0.5, 0, s * 0.24); b.rotation.set(-0.75, 0, 0); }); const hi = Math.max(0, Math.sin(t * 0.42)) ** 6; this.arms[1].a.rotation.set(-0.5 - 1.9 * hi, 0, 0.24 + 0.3 * hi); this.arms[1].b.rotation.set(-0.75 + 0.2 * hi, 0, 0.35 * hi * Math.sin(t * 9)); this.head.rotation.set(0.02 + 0.03 * breath, look || 0.35 * Math.sin(t * 0.37), 0.05 * Math.sin(t * 0.6)); return;
    }
    const bob = k * (0.045 + 0.05 * run) * Math.abs(Math.cos(w)), hop = this.wave * Math.abs(Math.sin(t * 6.5)) * 0.1; this.hips.position.set(0, 0.99 + bob - 0.05 * run + 0.01 * breath + hop, 0); this.hips.rotation.set(0.06 + 0.32 * run, 0.1 * k * swing, 0.035 * k * swing);
    this.chest.rotation.set(0.12 + 0.14 * run + 0.02 * breath - 0.4 * smack, -0.2 * k * swing - 0.35 * this.up + 0.6 * fling, 0.05 * this.wave * Math.sin(t * 6.5)); this.head.rotation.set(-0.12 - 0.3 * run + 0.03 * breath + 0.3 * smack, Math.max(-0.9, Math.min(0.9, look)), 0.14 * this.wave * Math.sin(t * 6.5));
    this.legs.forEach(({ s, a, b, f }) => { const q = Math.sin(w + (s > 0 ? Math.PI : 0)), lift = Math.max(0, Math.cos(w + (s > 0 ? Math.PI : 0))); a.rotation.set(-0.08 - k * (0.5 + 0.35 * run) * q - 0.3 * k * lift, 0, s * 0.05); b.rotation.set(0.16 + k * (0.8 + 0.5 * run) * lift, 0, 0); f.rotation.set(-0.08 - 0.1 * k * q, 0, 0); });
    this.arms.forEach(({ s, a, b }) => { const q = Math.sin(w + (s > 0 ? 0 : Math.PI)), right = s > 0 ? 1 : 0, up = right * this.up, hi = this.wave; let x = 0.05 - k * (0.5 + 0.5 * run) * q, z = s * (0.16 + 0.02 * breath), e = -0.28 - 0.3 * k - 0.6 * run; x += (-2.5 - x) * up; e += (-1.25 - e) * up; if (right) { x += -1.4 * fling; e *= 1 - 0.7 * fling; } x += (-2.75 - x) * hi * (1 - up); z += (s * (0.35 + 0.22 * Math.sin(t * 9 + s)) - z) * hi; e += (-0.35 - e) * hi; a.rotation.set(x, 0, z); b.rotation.set(e, 0, 0); });
  }
  /** Where the right hand is, in the world. */
  hand(out) { return this.arms[1].h.localToWorld(V.set(0, -0.25, 0.08)) && out && Object.assign(out, { x: V.x, y: V.y, z: V.z }); }
}
