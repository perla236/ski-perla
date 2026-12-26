// Draws the dogs of everybody, their paw prints and the one lying at home. What they do is in dog.js.
import * as THREE from '../vendor/three.module.js';
import { COAT_NAMES, DogModel, skinOf } from './dogmodel.js';
import { sinkOf, snowAt } from './snow.js';
import { surfaceNormal } from './world.js';

const SEEN = 240, PRINTS = 220, UP = new THREE.Vector3(0, 1, 0), N = new THREE.Vector3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), M = new THREE.Matrix4(), S = new THREE.Vector3(1, 1, 1), P = new THREE.Vector3(), V = new THREE.Vector3(), SNOW = {};
/** Shapes pressed into the snow, drawn like the tracks of skis (trails.js): [x, z, half width, half length] of each; without any the paw of a dog, a pad and four toes. */
export function paw(parts = [[0, -0.012, 0.036, 0.03], [-0.04, 0.032, 0.014, 0.02], [-0.014, 0.05, 0.014, 0.021], [0.014, 0.05, 0.014, 0.021], [0.04, 0.032, 0.014, 0.02]]) {
  const pos = [], nor = [], cut = [], idx = [], rings = [[0, 0, 0.55, 1], [0.75, 0, 0.62, 1], [1.05, 0.03, 0.95, 0.9], [1.4, 0, 1, 0]], slope = [0, -0.4, 0.4, 0.1], T = 10;
  for (const [x, z, a, b] of parts) {
    const first = pos.length / 3; rings.forEach(([r, h, shade, o], k) => { for (let i = 0; i < T; i++) { const w = i / T * Math.PI * 2, s = Math.sin(w), c = Math.cos(w), l = Math.hypot(1, slope[k]); pos.push(x + s * a * r, 0, z + c * b * r); nor.push(s * slope[k] / l, 1 / l, c * slope[k] / l); cut.push(h * 0.4, shade, o, slope[k]); } });
    for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < T; i++) { const j = (i + 1) % T, p = first + k * T + i, q = first + k * T + j; idx.push(p, p + T, q, q, p + T, q + T); }
  }
  const g = new THREE.BufferGeometry(), n = pos.length / 3; g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('cut', new THREE.Float32BufferAttribute(cut, 4)); g.setAttribute('born', new THREE.Float32BufferAttribute(new Float32Array(n * 2).fill(1e9), 2)); g.setIndex(idx); return g;
}
export class DogView {
  /** snow: the material of tracks in the snow */
  constructor(scene, snow, effects) {
    this.scene = scene; this.effects = effects; this.all = new Map(); this.home = null; this.next = 0; this.made = 0;
    this.prints = new THREE.InstancedMesh(paw(), snow, PRINTS); this.prints.count = 0; this.prints.frustumCulled = false; this.prints.receiveShadow = true; this.prints.renderOrder = 1; scene.add(this.prints);
  }
  /** One more coat ahead of time, so nothing is made while somebody rides. False when all are there. */
  warm() { if (this.made >= COAT_NAMES.length) return false; skinOf(COAT_NAMES[this.made++]); return true; }
  print(o, k) {
    const { hound: h } = o, side = k % 2 ? 0.13 : -0.13, front = k % 4 < 2 ? 0.3 : -0.36, x = h.pos.x + Math.sin(h.yaw) * front + Math.cos(h.yaw) * side, z = h.pos.z + Math.cos(h.yaw) * front - Math.sin(h.yaw) * side;
    surfaceNormal(x, z, N); Q.setFromUnitVectors(UP, N).multiply(Q2.setFromAxisAngle(UP, h.yaw)); this.prints.setMatrixAt(this.next, M.compose(P.set(x, h.pos.y + 0.022, z), Q, S.set(1.5, 1, 1.5))); this.next = (this.next + 1) % PRINTS; this.prints.count = Math.max(this.prints.count, this.next, this.prints.count === PRINTS ? PRINTS : 0); this.prints.instanceMatrix.needsUpdate = true;
  }
  /** list: [{ key, hound, dog }] of everybody who has one, cam: the eye. */
  update(dt, list, cam) {
    for (const [k, o] of this.all) if (!list.some((d) => d.key === k)) { o.model.dispose(); this.all.delete(k); }
    for (const d of list) {
      const { hound: h } = d, far = Math.hypot(h.pos.x - cam.x, h.pos.y - cam.y, h.pos.z - cam.z), show = h.shown && far < SEEN; let o = this.all.get(d.key); if (!o) { if (!show) continue; this.all.set(d.key, o = { model: new DogModel(this.scene), barks: h.barks, up: new THREE.Vector3(0, 1, 0), step: 0, carry: 0 }); }
      const { model: m } = o; m.root.visible = show; if (!show) { o.barks = h.barks; continue; } m.dress(d.dog); if (h.barks !== o.barks) { o.barks = h.barks; m.bark(); }
      if (h.seated) N.copy(UP); else surfaceNormal(h.pos.x, h.pos.z, N); o.up.lerp(N, 1 - Math.exp(-9 * dt)).normalize(); const deep = h.seated ? 0 : sinkOf(snowAt(h.pos.x, h.pos.z, SNOW), h.speed);
      m.root.position.set(h.pos.x, h.pos.y - Math.min(0.24, deep * 0.6), h.pos.z); m.root.quaternion.setFromUnitVectors(UP, o.up).multiply(Q2.setFromAxisAngle(UP, h.yaw)); m.update(dt, { speed: h.speed, turn: h.turn, pose: h.pose, look: h.look });
      if (h.seated || far > 70) continue; const n = Math.floor(m.step / (Math.PI / 2)); if (n !== o.step) { o.step = n; if (h.speed > 0.4) { this.print(d, n); if (h.speed > 4 && this.effects) { V.set(-Math.sin(h.yaw) * 1.2, 1.1, -Math.cos(h.yaw) * 1.2); this.effects.burst(P.set(h.pos.x, h.pos.y + 0.05, h.pos.z), V, 3); } } }
      if (h.pose === 'dig' && this.effects && (o.carry += dt) > 0.09) { o.carry = 0; V.set(-Math.sin(h.yaw) * 3.2, 2.4, -Math.cos(h.yaw) * 3.2); this.effects.burst(P.set(h.pos.x + Math.sin(h.yaw) * 0.3, h.pos.y + 0.05, h.pos.z + Math.cos(h.yaw) * 0.3), V, 5); }
    }
  }
  /** The one in his basket. o: { x, y, z, yaw, dog, petted, look } or null; scene: where the room is. */
  indoors(dt, o, scene) {
    if (!o) { if (this.home) { this.home.dispose(); this.home = null; } return; } const m = (this.home ??= new DogModel(scene)); if (m.root.parent !== scene) scene.add(m.root);
    m.dress(o.dog); m.root.position.set(o.x, o.y, o.z); m.root.rotation.set(0, o.yaw, 0); this.nap = (this.nap || 0) + dt; m.update(dt, { pose: o.petted ? 'pet' : o.near ? 'lie' : Math.sin(this.nap * 0.05) > 0.2 ? 'sleep' : 'lie', look: o.look });
  }
}
/** Him alone, for the cards in the window. */
export function dogPicture(dog) { const m = new DogModel(); m.dress(dog); for (let i = 0; i < 80; i++) m.update(0.05, { pose: 'sit' }); m.root.rotation.y = 0.65; m.root.updateMatrixWorld(true); return m.root; }
