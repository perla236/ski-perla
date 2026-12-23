// Snow spray, tracks in the snow and the landing shadow.
import * as THREE from '../vendor/three.module.js';
import { surfaceHeight, surfaceNormal } from './world.js';

const MAX = 700, SEG = 700;
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), n = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);

export class Effects {
  constructor(scene) {
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const g = c.getContext('2d'), grad = g.createRadialGradient(16, 16, 1, 16, 16, 16);
    grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 32, 32);

    this.pos = new Float32Array(MAX * 3).fill(-9999); this.vel = new Float32Array(MAX * 3); this.life = new Float32Array(MAX); this.next = 0;
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.points = new THREE.Points(pg, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: 0.42, transparent: true, opacity: 0.85, depthWrite: false }));
    this.points.frustumCulled = false;

    this.track = new Float32Array(SEG * 4 * 3); this.seg = 0; this.last = null;
    const idx = [];
    for (let i = 0; i < SEG; i++) { const a = i * 4; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(this.track, 3)); tg.setIndex(idx);
    this.tracks = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ color: 0x7f9fcb, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    this.tracks.frustumCulled = false;

    this.blob = new THREE.Mesh(new THREE.CircleGeometry(0.75, 16), new THREE.MeshBasicMaterial({ color: 0x20355c, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }));
    scene.add(this.points, this.tracks, this.blob);
    this.carry = 0;
  }

  /** Snow is only as bright as the day. */
  tint(k) { this.points.material.color.setScalar(k); this.tracks.material.color.setHex(0x7f9fcb).multiplyScalar(k * k); }

  emit(at, vel, spread, up) {
    const i = this.next, r = () => Math.random() - 0.5; this.next = (i + 1) % MAX;
    this.pos.set([at.x + r() * 0.5, at.y + 0.05, at.z + r() * 0.5], i * 3);
    this.vel.set([vel.x + r() * spread, vel.y + Math.random() * up, vel.z + r() * spread], i * 3);
    this.life[i] = 0.5 + Math.random() * 0.6;
  }

  burst(at, vel, count) { const v = vel.clone().multiplyScalar(0.4); for (let i = 0; i < count; i++) this.emit(at, v, 7, 4.5); }

  /** Snow thrown up by a rider; `s` keeps the count between frames. */
  spray(dt, p, at, s) {
    const riding = p.mode === 'ground';
    if (riding && p.speed > 2) {
      const amount = Math.min(1, Math.abs(p.yawRate) * p.speed / 22) * 0.7 + Math.min(1, p.skid / 3) + (p.braking ? 0.9 : 0) + (p.powder ? 0.5 : 0.05);
      s.carry += amount * Math.min(p.speed, 25) * 9 * dt;
      const v = p.vel.clone().multiplyScalar(0.45), out = -Math.sign(p.yawRate) * Math.min(5, Math.abs(p.yawRate) * p.speed * 0.2);
      v.x += Math.cos(p.yaw) * out; v.z -= Math.sin(p.yaw) * out;
      for (; s.carry >= 1; s.carry--) this.emit(at, v, 2.2, 2.6);
    } else s.carry = 0;
  }

  /** Snow behind a snowmobile and under a helicopter close to the ground. */
  craft(dt, { kind, pos, yaw, power }, vel, s) {
    const h = pos.y - surfaceHeight(pos.x, pos.z), speed = vel.length();
    if (kind === 'sled' ? h > 0.3 || speed < 2 : h > 13 || power < 0.7) { s.carry = 0; return; }
    s.carry = (s.carry || 0) + (kind === 'sled' ? Math.min(speed, 28) * 5 : 210 * (1 - h / 13)) * dt;
    for (; s.carry >= 1; s.carry--) {
      if (kind === 'sled') { v1.set(pos.x - Math.sin(yaw) * 1.4, pos.y, pos.z - Math.cos(yaw) * 1.4); v2.copy(vel).multiplyScalar(0.35); this.emit(v1, v2, 2.4, 3.4); }
      else { const a = Math.random() * 7, r = 2 + Math.random() * 3.5; v1.set(pos.x + Math.sin(a) * r, 0, pos.z + Math.cos(a) * r); v1.y = surfaceHeight(v1.x, v1.z); v2.set(Math.sin(a) * 9, 0.4, Math.cos(a) * 9); this.emit(v1, v2, 2, 2); }
    }
  }

  update(dt, p, at) {
    const sled = p.craft?.kind === 'sled' && p.craft.seat === 0 && !p.craft.air, riding = p.mode === 'ground' || sled;
    this.spray(dt, p, at, this);

    for (let i = 0; i < MAX; i++) {
      if (this.life[i] <= 0) continue;
      const j = i * 3; this.life[i] -= dt;
      if (this.life[i] <= 0) { this.pos[j + 1] = -9999; continue; }
      this.vel[j + 1] -= 7 * dt;
      for (let a = 0; a < 3; a++) this.pos[j + a] += this.vel[j + a] * dt;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.updateTracks(p, at, riding);

    const h = surfaceHeight(at.x, at.z), gap = at.y - h;
    this.blob.material.opacity = p.airborne ? 0.5 / (1 + gap * 0.12) : 0;
    this.blob.position.set(at.x, h + 0.06, at.z);
    this.blob.quaternion.setFromUnitVectors(Z, surfaceNormal(at.x, at.z, n));
  }

  updateTracks(p, at, riding) {
    if (!riding) { this.last = null; return; }
    if (this.last && Math.hypot(at.x - this.last.x, at.z - this.last.z) < 0.7) return;
    const sx = Math.cos(p.yaw), sz = -Math.sin(p.yaw), skid = Math.min(0.3, p.skid * 0.06) + (p.braking ? 0.14 : 0);
    const lines = p.craft ? [[-0.6, -0.44], [-0.25, 0.25], [0.44, 0.6]] : p.style === 'ski' ? [[-0.2 - skid, -0.1], [0.1, 0.2 + skid]] : [[-0.1 - skid, 0.1 + skid]];
    const edge = (w) => { const x = at.x + sx * w, z = at.z + sz * w; return [x, surfaceHeight(x, z) + 0.05, z]; };
    const now = lines.map(([a, b]) => [edge(a), edge(b)]);
    if (this.last && this.last.rows.length === now.length) now.forEach((row, i) => {
      this.track.set([...this.last.rows[i][0], ...this.last.rows[i][1], ...row[0], ...row[1]], this.seg * 12);
      this.seg = (this.seg + 1) % SEG;
    });
    this.last = { x: at.x, z: at.z, rows: now };
    this.tracks.geometry.attributes.position.needsUpdate = true;
  }

  clearTracks() { this.track.fill(0); this.last = null; this.tracks.geometry.attributes.position.needsUpdate = true; }
}
