// Draws the wild animals near the eye, their tracks in the snow and the dry trunk of the owl. What they do is in wildlife.js.
import * as THREE from '../vendor/three.module.js';
import { Beast, Bird, animalModel, coatOf, snag, warmAnimal } from './wildmodel.js';
import { paw } from './dogview.js';
import { sinkOf, snowAt } from './snow.js';
import { contact, getTerrainHeight, nearestRun, surfaceHeight, surfaceNormal } from './world.js';

const SEEN = 300, FEW = 14, FOLLOW = 240, MOST = 420, UP = new THREE.Vector3(0, 1, 0), N = new THREE.Vector3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), M = new THREE.Matrix4(), S = new THREE.Vector3(1, 1, 1), P = new THREE.Vector3(), SNOW = {};
/** Two halves of a hoof, the pad and toes of a paw, the four of a hare that hops. */
const FEET = { hoof: [[-0.017, 0, 0.012, 0.034], [0.017, 0, 0.012, 0.034]], paw: undefined, hare: [[-0.055, 0.1, 0.026, 0.062], [0.055, 0.1, 0.026, 0.062], [0.005, -0.06, 0.02, 0.026], [-0.005, -0.15, 0.02, 0.026]] };
/** Which prints they leave, how large, and metres from one to the next. */
const GAIT = { srna: ['hoof', 1, 0.42], jelen: ['hoof', 1.75, 0.68], bijeli: ['hoof', 1.8, 0.68], divokoza: ['hoof', 1.2, 0.45], kozorog: ['hoof', 1.45, 0.5], zec: ['hare', 1, 0.95], lisica: ['paw', 0.85, 0.36], ris: ['paw', 1.35, 0.46] };
/** Where the herd came from: a line of prints from the side of the nearest run, so one can follow it. */
export function trackOf(p) {
  const [, , step] = GAIT[p.kind], x = p.x, z = p.z, out = []; let best = 0, least = Infinity; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, d = nearestRun(x + Math.sin(a) * 110, z + Math.cos(a) * 110, true).dist; if (d < least) { least = d; best = a; } }
  const at = (s) => { const a = best + 0.34 * Math.sin(s / 17 + p.seed); return { x: x + Math.sin(a) * s, z: z + Math.cos(a) * s }; }, wide = p.kind === 'zec' ? 0 : p.kind === 'lisica' ? 0.03 : 0.075;
  for (let i = 0, s = 130; s > 4; i++, s -= step) { const a = at(s), b = at(s - 0.5), yaw = Math.atan2(b.x - a.x, b.z - a.z), w = i % 2 ? wide : -wide; if (contact(a.x, surfaceHeight(a.x, a.z) + 0.3, a.z, 0.2)) continue; out.push({ x: a.x + Math.cos(yaw) * w, z: a.z - Math.sin(yaw) * w, yaw }); }
  return out;
}
export class WildView {
  /** snow: the material of tracks in the snow */
  constructor(scene, snow, effects) {
    this.scene = scene; this.effects = effects; this.all = new Map(); this.spare = new Map(); this.snags = new Map(); this.left = {}; this.wait = 0;
    this.prints = Object.fromEntries(Object.entries(FEET).map(([k, parts]) => { const m = new THREE.InstancedMesh(paw(parts), snow, MOST * 2); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.renderOrder = 1; scene.add(m); return [k, m]; })); this.next = { hoof: 0, paw: 0, hare: 0 }; this.lines = new Map();
  }
  warm() { return warmAnimal(); }
  press(kind, i, x, z, yaw) { const [foot, size] = GAIT[kind], m = this.prints[foot]; surfaceNormal(x, z, N); Q.setFromUnitVectors(UP, N).multiply(Q2.setFromAxisAngle(UP, yaw)); m.setMatrixAt(i, M.compose(P.set(x, surfaceHeight(x, z) + 0.022, z), Q, S.setScalar(size))); m.count = Math.max(m.count, i + 1); m.instanceMatrix.needsUpdate = true; }
  /** The nearest herd of each foot has its line; the other half of the prints is for fresh steps. */
  tracks(near) {
    for (const foot of Object.keys(FEET)) { const p = near.find((q) => GAIT[q.kind]?.[0] === foot && q.d < FOLLOW && !q.run), id = p ? p.n * 100 + p.i : -1; if (id === this.lines.get(foot) || !p) continue; this.lines.set(foot, id); trackOf(p).slice(0, MOST).forEach((s, i) => this.press(p.kind, i, s.x, s.z, s.yaw)); }
  }
  take(kind, m) { const id = coatOf(kind, m), l = this.spare.get(id); return l?.length ? l.pop() : animalModel(kind, m); }
  give(o) { o.model.root.removeFromParent(); const l = this.spare.get(o.model.id) || []; if (l.length < 3) l.push(o.model); else o.model.dispose(); this.spare.set(o.model.id, l); }
  /** wild: Wildlife; cam: the eye; on: drawn at all. */
  update(dt, wild, cam, on) {
    const seen = new Set(); let few = 0;
    if (on) for (const p of wild.near) for (let i = 0; i < p.members.length; i++) {
      const a = p.members[i], far = Math.hypot(a.x - cam.x, a.y - cam.y, a.z - cam.z), key = p.n * 1000 + p.i * 10 + i; if (far > (wild.zoomed ? 420 : SEEN) || few >= FEW || a.fresh) continue; few++; seen.add(key);
      let o = this.all.get(key); if (!o) { this.all.set(key, o = { model: this.take(p.kind, i), up: new THREE.Vector3(0, 1, 0), step: 0, way: 0 }); this.scene.add(o.model.root); surfaceNormal(a.x, a.z, o.up); }
      const { model: m } = o, r = m.root; if (m.mesh) m.mesh.castShadow = far < 90; if (m instanceof Bird) { r.position.set(a.x, a.y, a.z); r.rotation.set(0, a.yaw, 0); } else { surfaceNormal(a.x, a.z, N); N.lerp(UP, 0.45).normalize(); o.up.lerp(N, 1 - Math.exp(-8 * dt)).normalize(); const deep = sinkOf(snowAt(a.x, a.z, SNOW), a.speed); r.position.set(a.x, a.y - Math.min(m.stand * 0.22, deep * 0.55), a.z); r.quaternion.setFromUnitVectors(UP, o.up).multiply(Q2.setFromAxisAngle(UP, a.yaw)); }
      m.update(dt, { speed: a.speed, turn: a.turn, pose: a.pose === 'run' && m instanceof Beast ? 'go' : a.pose, look: a.look, special: a.special });
      const g = GAIT[p.kind]; if (g && a.speed > 0.3 && (o.way += a.speed * dt) > g[2] * (a.speed > 4 ? 2.4 : 1) && far < 130) { o.way = 0; o.step++; const w = (o.step % 2 ? 1 : -1) * (g[0] === 'hare' ? 0 : 0.08), n = this.next[g[0]]; this.press(p.kind, MOST + n, a.x + Math.cos(a.yaw) * w, a.z - Math.sin(a.yaw) * w, a.yaw); this.next[g[0]] = (n + 1) % MOST; if (a.speed > 5 && this.effects) this.effects.burst(P.set(a.x, a.y + 0.1, a.z), { x: -Math.sin(a.yaw) * 1.6, y: 1.6, z: -Math.cos(a.yaw) * 1.6 }, p.way.size > 1 ? 5 : 3); }
    }
    for (const [k, o] of this.all) if (!seen.has(k)) { this.give(o); this.all.delete(k); }
    const owls = on ? wild.near.filter((p) => p.kind === 'sova') : []; for (const [k, s] of this.snags) if (!owls.some((p) => p.seed === k)) { s.removeFromParent(); this.snags.delete(k); }
    for (const p of owls) if (!this.snags.has(p.seed)) { const { x, z } = p.run && p.home ? p.home : p, s = snag(); p.home ??= { x, z }; s.position.set(x, getTerrainHeight(x, z), z); s.rotation.y = p.seed; this.scene.add(s); this.snags.set(p.seed, s); }
    if (on && (this.wait -= dt) < 0) { this.wait = 1; this.tracks(wild.near); }
  }
}
/** One of them alone, for the album. */
export function animalPicture(kind) { const m = animalModel(kind); for (let i = 0; i < 40; i++) m.update(0.05, { pose: kind === 'sova' ? 'perch' : kind === 'orao' ? 'soar' : 'stand' }); m.root.rotation.y = 0.9; m.root.updateMatrixWorld(true); return m.root; }
