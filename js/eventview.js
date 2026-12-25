// Draws the random events: beacon, crate, golden skier, speed trap and avalanche.
import * as THREE from '../vendor/three.module.js';
import { surfaceHeight, surfaceNormal, getTerrainHeight } from './world.js';
import { merge } from './scenery.js';
import { painted } from './surfaces.js';
import { Label } from './labels.js';
import { Rider } from './rider.js';
import { DEFAULT_LOOK } from './profile.js';
import { PHYS } from './config.js';
import { neonGate } from './races.js';
import { goldAt, frontAt, columnAt, SAFE } from './events.js';

const PUFFS = 520, box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), GOLD = 0xf2b21c;
const LOOK = { ...DEFAULT_LOOK, jacket: GOLD, accent: 0xfff0b0, pants: GOLD, gloves: 0xfff0b0, boots: GOLD, head: 'helmet', lid: GOLD, lid2: 0xfff0b0, goggles: 0x15161c, gear: GOLD, gear2: 0xfff0b0, poles: GOLD, pattern: 'plain', pack: 'none', neck: 'none' };

export class EventView {
  constructor(scene, effects) {
    this.scene = scene; this.effects = effects; this.time = 0;
    const beam = document.createElement('canvas'); beam.width = 4; beam.height = 64; const g = beam.getContext('2d'), grad = g.createLinearGradient(0, 0, 0, 64); grad.addColorStop(0, 'rgba(255,255,255,0)'); grad.addColorStop(1, 'rgba(255,255,255,1)'); g.fillStyle = grad; g.fillRect(0, 0, 4, 64);
    this.beacon = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 170, 20, 1, true).translate(0, 85, 0), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(beam), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, fog: false }));
    this.beacon.visible = false; scene.add(this.beacon);
    this.label = new Label(scene); this.gate = neonGate(); scene.add(this.gate.g);
    this.crate = new THREE.Group(); this.crate.visible = false; scene.add(this.crate);
    const paint = painted(), body = new THREE.Mesh(merge([[box(1.5, 1.2, 1.5, 0, 0.6), 0x8a5a2e], [box(1.56, 0.16, 1.56, 0, 0.2), 0x5c3a1c], [box(1.56, 0.16, 1.56, 0, 1.05), 0x5c3a1c], [box(0.24, 1.26, 1.6, 0, 0.62), 0x32d96b], [box(1.6, 1.26, 0.24, 0, 0.62), 0x32d96b]]), paint); body.castShadow = true;
    this.chute = new THREE.Group();
    const dome = new THREE.Mesh(new THREE.SphereGeometry(3.4, 16, 6, 0, Math.PI * 2, 0, 1.25).translate(0, 4.6, 0), new THREE.MeshStandardMaterial({ color: 0xff4f9a, roughness: 0.8, side: THREE.DoubleSide })); dome.castShadow = true;
    const ropes = []; for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; ropes.push(new THREE.Vector3(0, 1.2, 0), new THREE.Vector3(Math.sin(a) * 3.2, 5.7, Math.cos(a) * 3.2)); }
    this.chute.add(dome, new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(ropes), new THREE.LineBasicMaterial({ color: 0x30343f }))); this.crate.add(body, this.chute);
    const c = document.createElement('canvas'); c.width = c.height = 64; const h = c.getContext('2d');
    for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 15 * Math.sqrt(i / 26), x = 32 + Math.cos(a) * r, y = 32 + Math.sin(a) * r, q = h.createRadialGradient(x, y, 0, x, y, 15); q.addColorStop(0, 'rgba(255,255,255,.3)'); q.addColorStop(1, 'rgba(255,255,255,0)'); h.fillStyle = q; h.fillRect(0, 0, 64, 64); }
    this.puffs = new Float32Array(PUFFS * 3); const pg = new THREE.BufferGeometry(), shade = new Float32Array(PUFFS * 3);
    for (let i = 0; i < PUFFS; i++) { const l = 0.42 + 0.58 * ((i * 0.3819) % 1); shade.set([l * 0.93, l * 0.97, l], i * 3); } // grey and white, or it is lost on the snow
    pg.setAttribute('color', new THREE.BufferAttribute(shade, 3)); pg.setAttribute('position', new THREE.BufferAttribute(this.puffs, 3));
    this.cloud = new THREE.Points(pg, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: 19, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false })); this.cloud.frustumCulled = false; this.cloud.visible = false; scene.add(this.cloud);
    this.rider = null; this.p = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), normal: new THREE.Vector3(0, 1, 0), mode: 'ground', style: 'ski', yaw: 0, yawRate: 0, flip: 0, flipRate: 0, skid: 0, grab: 0, speed: 0 };
  }
  /** e: event to show or null; t: seconds since its start; mine: my score; cam: where the camera is */
  update(dt, e, t, mine, cam) {
    this.time += dt;
    const live = e && t >= 0, done = e && t > e.end - e.start, show = e && !done, kind = show ? e.kind : '';
    let at = null;
    if (kind) at = kind === 'gold' && live ? goldAt(e, t) : kind === 'torch' ? columnAt(e, t, 0) : kind === 'slide' ? e.spot : kind === 'race' ? e.from : e.spot;
    const far = at ? Math.hypot(at.x - cam.x, at.z - cam.z) : 1e9;
    this.beacon.visible = far < 2600 && far > 14 && kind !== 'jam' && !(kind === 'torch' && live && far < 260);
    if (kind === 'jam') this.beacon.visible = far < 2600 && far > 60;
    if (this.beacon.visible) { this.beacon.position.set(at.x, surfaceHeight(at.x, at.z), at.z); this.beacon.material.color.setHex(e.color); this.beacon.scale.setScalar(1 + Math.sin(this.time * 2.4) * 0.08); this.beacon.scale.y = 1; }
    if (at && far < 900 && kind !== 'race') this.label.at(at.x, surfaceHeight(at.x, at.z) + (kind === 'speed' ? 7 : kind === 'gold' ? 2.2 : 4), at.z, cam, 1.3), this.label.set(kind === 'slide' ? 'CILJ' : e.name); else this.label.hide();
    if (kind === 'speed' && far < 900) this.gate.set({ ...e.spot }, e.color); else if (kind === 'slide' && far < 900) this.gate.set({ ...e.spot, half: e.run.half(e.v + SAFE) - 2 }, 0x32d96b); else this.gate.g.visible = false;
    this.crate.visible = kind === 'crate' && live && mine === null && far < 1500;
    if (this.crate.visible) { const high = Math.max(0, 8 - t); this.crate.position.set(at.x + Math.sin(t) * high * 0.5, surfaceHeight(at.x, at.z) + high * 9, at.z); this.crate.rotation.set(Math.sin(t * 1.7) * 0.03 * high, 0.6, Math.cos(t * 1.4) * 0.03 * high); this.chute.visible = high > 0 || t < 9; this.chute.scale.setScalar(high > 0 ? 1 : Math.max(0.01, 9 - t)); }
    this.gold(dt, kind === 'gold' && mine === null && far < 900 ? e : null, t);
    this.slide(dt, kind === 'slide' && live ? e : null, t, cam);
  }
  gold(dt, e, t) {
    if (!e) { if (this.rider) this.rider.root.visible = false; return; }
    if (!this.rider) { this.rider = new Rider(this.scene); this.rider.dress('ski', LOOK); }
    const { p } = this, g = goldAt(e, t); this.rider.root.visible = true;
    p.pos.set(g.x, surfaceHeight(g.x, g.z), g.z); p.yaw = g.yaw; p.speed = g.speed; p.vel.set(Math.sin(g.yaw) * g.speed, 0, Math.cos(g.yaw) * g.speed); p.yawRate = g.turn * 0.75; p.skid = Math.abs(g.turn); surfaceNormal(g.x, g.z, p.normal); p.up.copy(p.normal);
    this.rider.animate(dt, p, p.pos, PHYS.gravity); this.spray ??= { carry: 0 }; this.effects.spray(dt, p, p.pos, this.spray);
  }
  /** A wall of snow across the run: dense at the front, thinning out behind. */
  slide(dt, e, t, cam) {
    this.cloud.visible = !!e; if (!e) return;
    const { run } = e, front = Math.min(frontAt(t), SAFE + 20), v0 = e.v + front, a = run.at(v0), side = run.half(v0) + 26, s = Math.sin(run.area.yaw), c = Math.cos(run.area.yaw);
    this.cloud.visible = Math.hypot(a.x - cam.x, a.z - cam.z) < 1100;
    this.cloud.material.color.copy(this.effects.points.material.color); this.cloud.material.opacity = 0.95 * Math.min(1, Math.max(0, (e.end - e.start - t) / 4));
    if (!this.cloud.visible) return;
    for (let i = 0; i < PUFFS; i++) {
      const r = (i * 0.618034) % 1, q = (i * 0.754878) % 1, roll = (t * (0.35 + 0.3 * r) + q) % 1, back = 4 + r * r * 70 - Math.sin(roll * Math.PI) * 5, w = (((i * 0.569840) % 1) * 2 - 1) * side, x = a.x + w * c - back * s, z = a.z - w * s - back * c;
      this.puffs[i * 3] = x; this.puffs[i * 3 + 1] = getTerrainHeight(x, z) + 1 + Math.sin(roll * Math.PI) * (7 + 17 * (1 - Math.abs(r - 0.35))) * (1 - 0.55 * Math.abs(w) / side); this.puffs[i * 3 + 2] = z;
    }
    this.cloud.geometry.attributes.position.needsUpdate = true;
  }
}
