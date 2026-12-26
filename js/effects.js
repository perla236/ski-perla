// Everything a rider does to the snow, in one place: tracks, spray, drifts and the landing shadow.
import * as THREE from '../vendor/three.module.js';
import { surfaceHeight, surfaceNormal } from './world.js';
import { SkiTrailDeformation } from './trails.js';
import { SnowSprayVFX } from './spray.js';
import { Drifts } from './drifts.js';
import { press, snowClock, windAt } from './snow.js';
import { U } from './surfaces.js';

const n = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
export class Effects {
  constructor(scene) {
    this.trails = new SkiTrailDeformation(scene); this.vfx = new SnowSprayVFX(scene); this.drifts = new Drifts(scene); this.points = this.vfx.points; this.wind = this.vfx.wind; this.storm = 0;
    this.blob = new THREE.Mesh(new THREE.CircleGeometry(0.75, 16), new THREE.MeshBasicMaterial({ color: 0x20355c, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }));
    scene.add(this.blob); this.mine = {};
  }
  /** Snow is only as bright as the day. */
  tint(k) { this.vfx.tint(k); }
  /** now: shared clock; wet 0..1: snow warmed by the sun. */
  weather(dt, now, storm, wet) {
    const w = windAt(now, storm); this.storm = storm; this.vfx.wet = wet;
    const speed = 1.5 + 13 * w.power; Object.assign(this.wind, w, { x: Math.sin(w.dir) * speed, z: Math.cos(w.dir) * speed }); U.uWind.value.set(Math.sin(w.dir), Math.cos(w.dir), w.power);
    snowClock.step(dt, storm, w.power);
  }
  burst(at, vel, count) { this.vfx.burst(at, vel, count); }
  spray(dt, p, at, s) { this.vfx.rider(dt, p, at, s); }
  craft(dt, o, vel, s) { this.vfx.craft(dt, o, vel, s); }
  mark(at, yaw, size) { this.trails.mark(at, yaw, size); }
  /** Tracks of somebody else. */
  follow(key, p, at) { this.trails.follow(key, p, at, (p.mode === 'ground' && p.sport !== 1) || (p.mode === 'drive' && p.craft?.kind === 'sled' && !p.craft.air)); }

  update(dt, p, at, cam) {
    const sled = p.craft?.kind === 'sled' && p.craft.seat === 0 && !p.craft.air, riding = !p.inside && (p.mode === 'ground' || sled);
    if (!p.inside) { this.spray(dt, p, at, this.mine); this.drifts.update(dt, cam || at, at, riding && p.speed > 3 ? p : null, this.vfx); }
    this.vfx.update(dt, p.inside ? null : cam, this.storm);
    if (riding && p.sport !== 1) { const l = this.pressed; if (!l || Math.hypot(at.x - l.x, at.z - l.z) > 1.6) { this.pressed = { x: at.x, z: at.z }; press(at.x, at.z, sled ? 0.7 : 0.35); } }
    this.trails.follow('me', p, at, riding && p.sport !== 1); this.trails.update();
    this.under(p, at);
  }
  /** The shadow below somebody in the air. */
  under(p, at) {
    const h = surfaceHeight(at.x, at.z), gap = at.y - h;
    this.blob.material.opacity = (p.airborne || p.mode === 'fly' || p.mode === 'fall') && !p.inside ? 0.5 / (1 + gap * 0.12) : 0;
    this.blob.position.set(at.x, h + 0.06, at.z); this.blob.quaternion.setFromUnitVectors(Z, surfaceNormal(at.x, at.z, n));
  }
  /** A jump to another place: the next track starts there. */
  clearTracks() { this.trails.forget('me'); this.pressed = null; }
}
