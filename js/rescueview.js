// Draws the ski patrol: whoever lies hurt in the snow, the rescue toboggan behind a snowmobile, flags and vehicles at the huts.
import * as THREE from '../vendor/three.module.js';
import { mulberry32, surfaceHeight, surfaceNormal } from './world.js';
import { merge, hull } from './scenery.js';
import { painted } from './surfaces.js';
import { Label } from './labels.js';
import { Rider } from './rider.js';
import { randomLook } from './profile.js';
import { helps, clinics } from './firstaid.js';
import { Model, drawSeated } from './garage.js';
import { PHYS } from './config.js';

const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), PI = Math.PI, UP = new THREE.Vector3(0, 1, 0);
const ORANGE = 0xff7a1a, RED = 0xd8202f, STEEL = 0x8c97a8;
/** Shell of the toboggan, shafts to the snowmobile and a blanket over the patient. Head end at -z. */
const sledge = () => merge([
  [hull([[1.12, 0.12, 0.3, 0.42], [0.95, 0.3, 0.12, 0.4], [0.3, 0.36, 0.08, 0.34], [-0.8, 0.36, 0.08, 0.34], [-1.02, 0.3, 0.14, 0.38], [-1.08, 0.1, 0.26, 0.38]], 14), ORANGE],
  [hull([[0.98, 0.14, 0.32, 0.54], [0.72, 0.29, 0.3, 0.7], [0.1, 0.36, 0.3, 0.74], [-0.42, 0.37, 0.3, 0.68], [-0.54, 0.28, 0.34, 0.56]], 14), 0xf0c020],
  ...[-0.3, 0.12, 0.52].map((z) => [box(0.72, 0.03, 0.07, 0, 0.735 - Math.abs(z - 0.1) * 0.08, z), 0x20242e]),
  ...[1, -1].flatMap((s) => [[box(0.045, 0.045, 1.5, s * 0.2, 0.42, 1.75), STEEL], [box(0.05, 0.03, 2.0, s * 0.24, 0.05, 0), 0x20242e]]), [box(0.44, 0.045, 0.045, 0, 0.42, 2.48), STEEL],
  [box(0.2, 0.012, 0.06, 0, 0.74, 0.31), RED], [box(0.06, 0.012, 0.2, 0, 0.74, 0.31), RED],
]);
/** Two skis crossed upright in the snow: somebody needs help here. */
const cross = (c) => merge([1, -1].flatMap((s) => [[box(0.09, 1.75, 0.025, 0, 0.72, s * 0.03).rotateZ(s * 0.5), c], [box(0.07, 0.24, 0.07, 0, 0.72, s * 0.06).rotateZ(s * 0.5), 0x20242e]]));
const flag = () => merge([[new THREE.CylinderGeometry(0.045, 0.06, 5.2, 8).translate(0, 2.4, 0), 0xe9edf5], [box(1.5, 1, 0.035, 0.78, 4.4, 0), RED], [box(0.24, 0.72, 0.05, 0.78, 4.4, 0), 0xffffff], [box(0.72, 0.24, 0.05, 0.78, 4.4, 0), 0xffffff]]);

class Patient {
  constructor(scene, kit, seed) {
    this.scene = scene; this.seed = seed; const rnd = mulberry32(seed), look = { ...randomLook(rnd), pack: 'none' };
    this.rider = new Rider(scene); this.rider.dress('ski', look);
    this.p = { mode: 'lift', riding: false, onFoot: true, footAir: false, airborne: false, fakie: false, flip: -PI / 2, yaw: 0, yawRate: 0, flipRate: 0, speed: 0, grab: 0, sip: false, style: 'ski', up: new THREE.Vector3(0, 1, 0), vel: new THREE.Vector3(), pos: new THREE.Vector3(), craft: { kind: 'heli', seat: 2 } };
    this.sledge = new THREE.Mesh(kit.sledge, kit.paint); this.cross = new THREE.Mesh(kit.cross, kit.paint); for (const m of [this.sledge, this.cross]) { m.castShadow = true; m.visible = false; scene.add(m); }
    this.label = new Label(scene); this.trail = null; this.time = 0;
  }
  /** o: { stage, x, z, yaw }; host: { pos, yaw, up, craft } of the vehicle that carries them */
  update(dt, o, host, cam) {
    this.time += dt; const { p, rider } = this, lying = o.stage === 'go' || !host;
    const ref = lying ? o : host.pos, far = Math.hypot(ref.x - cam.x, ref.z - cam.z), show = far < 420, air = !lying && host.craft?.kind === 'heli';
    rider.root.visible = show; this.sledge.visible = show && !lying && !air; this.cross.visible = show && lying; this.label.hide();
    if (!show) { this.trail = null; return; }
    if (air) { p.pos.copy(host.pos); p.yaw = host.yaw; p.up.copy(host.up); p.vel.copy(host.vel); p.flip = 0; drawSeated(rider, dt, p, p.pos, PHYS.gravity); return; }
    for (const k of ['skiL', 'skiR', 'poL', 'poR']) if (rider.parts[k]) rider.parts[k].visible = false; rider.stowed = true;
    p.flip = -PI / 2;
    if (lying) {
      surfaceNormal(o.x, o.z, p.up); p.yaw = o.yaw; p.pos.set(o.x, surfaceHeight(o.x, o.z), o.z).addScaledVector(p.up, -0.66);
      const x = o.x + Math.sin(o.yaw + 1.2) * 1.6, z = o.z + Math.cos(o.yaw + 1.2) * 1.6; this.cross.position.set(x, surfaceHeight(x, z), z); this.cross.rotation.y = o.yaw + 1.2;
      if (this.time % 7 < 3.4 && far < 160) { this.label.at(o.x, surfaceHeight(o.x, o.z) + 0.9, o.z, cam, 1.5); this.label.set(call.safe ? 'Hvala!' : 'Upomoć!', 'say'); }
    } else {
      // The toboggan runs on its own behind the hitch, like a trailer.
      const s = Math.sin(host.yaw), c = Math.cos(host.yaw), hx = host.pos.x - s * 1.5, hz = host.pos.z - c * 1.5, t = (this.trail ??= { x: hx - s * 2.4, z: hz - c * 2.4 });
      let dx = hx - t.x, dz = hz - t.z, d = Math.hypot(dx, dz); if (d > 8 || d < 0.1) { dx = s; dz = c; d = 1; }
      dx /= d; dz /= d; t.x = hx - dx * 2.4; t.z = hz - dz * 2.4; const yaw = Math.atan2(dx, dz), ground = surfaceHeight(t.x, t.z), y = Math.max(ground, ground + (host.pos.y - surfaceHeight(host.pos.x, host.pos.z)) * 0.7);
      surfaceNormal(t.x, t.z, p.up); this.sledge.position.set(t.x, y, t.z); this.sledge.quaternion.setFromUnitVectors(UP, p.up).multiply(Q.setFromAxisAngle(UP, yaw));
      p.yaw = yaw; p.pos.set(t.x, y, t.z).addScaledVector(p.up, -0.44).add(V.set(dx, 0, dz).multiplyScalar(0.1));
    }
    rider.animate(dt, p, p.pos, PHYS.gravity);
  }
  dispose() { this.rider.dispose(); this.scene.remove(this.sledge, this.cross); this.label.dispose(); }
}
const Q = new THREE.Quaternion(), V = new THREE.Vector3();

export class RescueView {
  constructor(scene) {
    this.scene = scene; this.kit = { paint: painted(THREE.DoubleSide), sledge: sledge(), cross: cross(0xd8202f) }; this.patients = new Map();
    const pole = flag();
    this.posts = [...helps, ...clinics()].map((s) => {
      const root = new THREE.Group(); scene.add(root);
      if (s.flag) { const f = new THREE.Mesh(pole, this.kit.paint); f.position.set(s.flag.x, s.flag.y, s.flag.z); f.rotation.y = s.yaw; f.castShadow = true; root.add(f); }
      if (s.sled) { const m = new Model(root, 'sled'), up = new THREE.Vector3(); surfaceNormal(s.sled.x, s.sled.z, up); m.at = new THREE.Vector3(s.sled.x, surfaceHeight(s.sled.x, s.sled.z), s.sled.z); m.update(0, m.at, s.sled.yaw, up); s.shown = m; }
      return { s, root, model: s.shown };
    });
  }
  /** calls: [{ key, call, host }]; list: vehicles that are out, which take the place of those on show */
  update(dt, calls, list, cam) {
    for (const { s, root, model } of this.posts) { root.visible = Math.hypot(s.x - cam.x, s.z - cam.z) < 420; if (model && root.visible) model.root.visible = !list.some((o) => Math.hypot(o.pos.x - model.at.x, o.pos.z - model.at.z) < 2.6); }
    const now = new Set();
    for (const { key, call, host } of calls) {
      let q = this.patients.get(key); if (q && q.seed !== call.seed) { q.dispose(); q = null; }
      if (!q) this.patients.set(key, (q = new Patient(this.scene, this.kit, call.seed)));
      now.add(key); q.update(dt, call, host, cam);
    }
    for (const [k, q] of this.patients) if (!now.has(k)) { q.dispose(); this.patients.delete(k); }
  }
}
