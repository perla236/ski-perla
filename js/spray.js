// SnowSprayVFX: everything that flies. Fine snow is points, lumps are small solid pieces that stay
// on the ground for a while. Fixed numbers of both, reused round and round.
import * as THREE from '../vendor/three.module.js';
import { surfaceHeight, surfaceNormal, smoothstep, clamp } from './world.js';
import { TUNE } from './config.js';
import { snowAt, sinkOf } from './snow.js';
import { snowMaterial } from './surfaces.js';

const MAX = 2600, LUMPS = 170, n = new THREE.Vector3(), v = new THREE.Vector3(), a = new THREE.Vector3(), snow = {}, rnd = () => Math.random() - 0.5;
/** Particles a second for a rider. Grows with speed, edge, sliding and braking; ice gives chips, deep snow a cloud. */
export function sprayAmount(kind, sink, speed, yawRate, skid, braking) {
  if (speed < 1.5) return 0;
  const edge = Math.min(1, Math.abs(yawRate) * speed / 22), slide = Math.min(1, skid / 3), k = { groomed: 1, moguls: 1.1, ice: 0.35, crust: 0.7, powder: 1.5 }[kind];
  return (0.05 + edge * 0.8 + slide + (braking ? 0.9 : 0) + Math.min(1, sink / 0.18) * 0.7) * k * Math.min(speed, 26) * 15 * TUNE.spray;
}

export class SnowSprayVFX {
  constructor(scene) {
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const g = c.getContext('2d'), grad = g.createRadialGradient(16, 16, 1, 16, 16, 16);
    grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = grad; g.fillRect(0, 0, 32, 32);
    this.pos = new Float32Array(MAX * 3).fill(-9999); this.vel = new Float32Array(MAX * 3); this.life = new Float32Array(MAX * 3); this.next = 0; // life: left, size, weight
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); pg.setAttribute('life', this.age = new THREE.BufferAttribute(this.life, 3));
    const m = new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: 0.5, transparent: true, opacity: 0.8, depthWrite: false });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 life; varying float vLife;').replace('gl_PointSize = size;', 'vLife = clamp(life.x, 0.0, 1.0); gl_PointSize = size * life.y * (0.35 + 0.9 * fract(float(gl_VertexID) * 0.618)) * (0.6 + 2.6 * (1.0 - vLife));')
        // Close to the camera snow thins out and never covers the view.
        .replace('#include <fog_vertex>', '#include <fog_vertex>\nfloat near = -mvPosition.z; vLife *= smoothstep(1.0, 4.2, near); gl_PointSize = min(gl_PointSize, 90.0);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLife;').replace('#include <opaque_fragment>', 'diffuseColor.a *= vLife * vLife * 1.6;\n#include <opaque_fragment>');
    };
    this.points = new THREE.Points(pg, m); this.points.frustumCulled = false; scene.add(this.points);

    const lump = new THREE.IcosahedronGeometry(1, 1), p = lump.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.8 + 0.35 * Math.abs(Math.sin(p.getX(i) * 9 + p.getY(i) * 7 + p.getZ(i) * 5)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.8, p.getZ(i) * k); } lump.computeVertexNormals();
    this.lumps = new THREE.InstancedMesh(lump, snowMaterial(true, { color: 0xf3f7fd }, true), LUMPS); this.lumps.frustumCulled = false; this.lumps.castShadow = true; scene.add(this.lumps);
    this.lump = Array.from({ length: LUMPS }, () => ({ pos: new THREE.Vector3(0, -9999, 0), vel: new THREE.Vector3(), size: 0, left: 0, lies: true, spin: 0 })); this.nextLump = 0; this.busy = 0;
    for (let i = 0; i < LUMPS; i++) this.lumps.setMatrixAt(i, ZERO);
    this.slides = []; this.wind = { dir: 0, power: 0, x: 0, z: 0 }; this.wet = 0; this.carry = 0;
  }
  emit(at, vel, spread, up, size = 1, last = 1, weight = 1) {
    const i = this.next; this.next = (i + 1) % MAX;
    this.pos.set([at.x + rnd() * 0.5, at.y + 0.05, at.z + rnd() * 0.5], i * 3);
    this.vel.set([vel.x + rnd() * spread, vel.y + Math.random() * up, vel.z + rnd() * spread], i * 3);
    this.life.set([(0.5 + Math.random() * 0.6) * last, size, weight], i * 3);
  }
  throwLump(at, vel, size) {
    const o = this.lump[this.nextLump]; this.nextLump = (this.nextLump + 1) % LUMPS;
    o.pos.set(at.x + rnd() * 0.4, at.y + 0.08, at.z + rnd() * 0.4); o.vel.copy(vel); o.size = size * (0.5 + Math.random()); o.left = 26 + Math.random() * 14; o.lies = false; o.spin = Math.random() * 6; this.busy = 40;
  }
  burst(at, vel, count) {
    snowAt(at.x, at.z, snow); const soft = snow.kind === 'powder', k = TUNE.spray; v.copy(vel).multiplyScalar(0.4);
    for (let i = 0; i < count * k * (soft ? 1.4 : 1); i++) this.emit(at, v, soft ? 9 : 7, soft ? 5.5 : 4.5, soft ? 1.5 : 1, soft ? 1.5 : 1, soft ? 0.7 : 1);
    if (snow.kind !== 'ice') for (let i = 0; i < Math.min(16, count * 0.2 * k); i++) this.throwLump(at, a.set(vel.x * 0.35 + rnd() * 5, 1.5 + Math.random() * 3, vel.z * 0.35 + rnd() * 5), 0.06);
  }

  /** Snow thrown up by one rider; `s` keeps the count between frames. */
  rider(dt, p, at, s) {
    const speed = p.mode === 'ground' ? Math.hypot(p.vel.x, p.vel.y, p.vel.z) : 0;
    if (speed < 1.5) { s.carry = 0; return; }
    snowAt(at.x, at.z, snow); const sink = sinkOf(snow, speed), { kind } = snow, skid = p.skid || 0;
    s.carry = (s.carry || 0) + sprayAmount(kind, sink, speed, p.yawRate, skid, p.braking) * dt;
    const turn = Math.abs(p.yawRate) * speed, out = -Math.sign(p.yawRate) * Math.min(6, turn * 0.24), dry = 1 - 0.45 * this.wet, chips = kind === 'ice', cloud = kind === 'powder';
    v.copy(p.vel).multiplyScalar(cloud ? 0.55 : 0.42); v.x += Math.cos(p.yaw) * out; v.z -= Math.sin(p.yaw) * out;
    for (let i = 0; s.carry >= 1 && i < 40; s.carry--, i++) {
      // Rooster tail: at speed snow rises behind the tails.
      const tail = cloud && speed > 9 && i % 2, back = tail ? 0.9 : 0.2; a.set(at.x - Math.sin(p.yaw) * back, at.y, at.z - Math.cos(p.yaw) * back);
      this.emit(a, v, chips ? 3.5 : 2.2, chips ? 1.6 : tail ? 2.4 + speed * 0.13 : 2.6, chips ? 0.3 : (cloud ? 1.3 : 0.95) * dry, chips ? 0.6 : (cloud ? 1.5 : 1) * dry, chips ? 1.6 : (cloud ? 0.6 : 1) + this.wet * 0.7);
    }
    if (s.carry > 1) s.carry = 0;
    // Lumps break loose from edges.
    const rough = (kind === 'crust' ? 9 : kind === 'ice' ? 0 : 4) * (Math.min(1, turn / 20) + Math.min(1, skid / 3) + (p.braking ? 0.8 : 0)) * Math.min(1, speed / 12) * (1 + this.wet) * TUNE.spray;
    if (Math.random() < rough * dt) this.throwLump(at, a.set(v.x + rnd() * 2, 1 + Math.random() * 2.2, v.z + rnd() * 2), kind === 'crust' ? 0.09 : 0.05);
    // Sluff: loose snow set moving on a steep slope runs down beside the rider.
    if (cloud && snow.depth > 0.14 && (turn > 8 || skid > 2) && this.slides.length < 7 && Math.random() < dt * 3) {
      surfaceNormal(at.x, at.z, n); const steep = Math.hypot(n.x, n.z);
      if (steep > 0.36) this.slides.push({ x: at.x + rnd() * 3, z: at.z + rnd() * 3, vx: n.x / steep * 4, vz: n.z / steep * 4, left: 2.2 + Math.random() * 2, carry: 0 });
    }
  }
  /** Behind a snowmobile and under a helicopter. */
  craft(dt, { kind, pos, yaw, power }, vel, s) {
    const h = pos.y - surfaceHeight(pos.x, pos.z), speed = vel.length();
    if (kind === 'cat') { if (speed < 1) return; s.carry = (s.carry || 0) + Math.min(speed, 9) * 7 * dt * TUNE.spray; for (; s.carry >= 1; s.carry--) { const w = (Math.random() - 0.5) * 5, back = Math.random() < 0.8 ? -4.6 : 3.7; a.set(pos.x + Math.sin(yaw) * back + Math.cos(yaw) * w, pos.y + 0.1, pos.z + Math.cos(yaw) * back - Math.sin(yaw) * w); v.copy(vel).multiplyScalar(back > 0 ? 1 : 0.25); this.emit(a, v, 1.3, 1.4); } return; }
    if (kind === 'sled' ? h > 0.3 || speed < 2 : h > 13 || power < 0.7) { s.carry = 0; return; }
    s.carry = (s.carry || 0) + (kind === 'sled' ? Math.min(speed, 28) * 5 : 210 * (1 - h / 13)) * dt * TUNE.spray;
    for (; s.carry >= 1; s.carry--) {
      if (kind === 'sled') { a.set(pos.x - Math.sin(yaw) * 1.4, pos.y, pos.z - Math.cos(yaw) * 1.4); v.copy(vel).multiplyScalar(0.35); this.emit(a, v, 2.4, 3.4); }
      else { const w = Math.random() * 7, r = 2 + Math.random() * 3.5; a.set(pos.x + Math.sin(w) * r, 0, pos.z + Math.cos(w) * r); a.y = surfaceHeight(a.x, a.z); v.set(Math.sin(w) * 9, 0.4, Math.cos(w) * 9); this.emit(a, v, 2, 2); }
    }
  }

  /** Dry snow the wind carries low over the ground, around the camera. */
  drift(dt, cam, storm) {
    const { power, x, z } = this.wind; if (power < 0.3) return;
    this.carry += dt * (power - 0.25) * (170 + 200 * storm) * TUNE.spray;
    for (let i = 0; this.carry >= 1; this.carry--) {
      if (++i > 12) { this.carry = 0; break; }
      const w = Math.random() * Math.PI * 2, r = 5 + Math.sqrt(Math.random()) * 38; a.set(cam.x + Math.sin(w) * r - x * 0.8, 0, cam.z + Math.cos(w) * r - z * 0.8); a.y = surfaceHeight(a.x, a.z);
      const speed = 0.8 + Math.random() * 0.5; v.set(x * speed, 0.2, z * speed); this.emit(a, v, 1, 0.5, 1.2 + Math.random(), 1.8, 0);
    }
  }

  update(dt, cam, storm) {
    if (cam) this.drift(dt, cam, storm);
    for (const s of this.slides) {
      s.left -= dt; surfaceNormal(s.x, s.z, n); s.vx += n.x * 13 * dt; s.vz += n.z * 13 * dt; const k = Math.exp(-0.45 * dt); s.vx *= k; s.vz *= k; s.x += s.vx * dt; s.z += s.vz * dt;
      s.carry += 85 * dt * TUNE.spray; a.set(s.x, surfaceHeight(s.x, s.z), s.z); v.set(s.vx * 0.8, 0.3, s.vz * 0.8);
      for (; s.carry >= 1; s.carry--) this.emit(a, v, 2.6, 0.9, 1.1, 1.2, 1.2);
    }
    this.slides = this.slides.filter((s) => s.left > 0);

    const { pos, vel, life } = this, wx = this.wind.x, wz = this.wind.z;
    for (let i = 0; i < MAX; i++) {
      const j = i * 3; if (life[j] <= 0) continue;
      life[j] -= dt; if (life[j] <= 0) { pos[j + 1] = -9999; continue; }
      const w = life[j + 2], air = (1.2 - Math.min(1, w)) * dt * 1.6;
      vel[j] += (wx - vel[j]) * air; vel[j + 2] += (wz - vel[j + 2]) * air; vel[j + 1] -= w ? (3 + 4 * w) * dt : 0; if (!w) vel[j + 1] *= 1 - dt * 2;
      pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt;
    }
    this.points.geometry.attributes.position.needsUpdate = this.age.needsUpdate = true;

    if (this.busy <= 0) return; // nothing thrown lately
    this.busy -= dt; const eye = cam || AX;
    this.lump.forEach((o, i) => {
      if (o.left <= 0) return;
      o.left -= dt; const near = Math.hypot(o.pos.x - eye.x, o.pos.y - eye.y, o.pos.z - eye.z);
      if (!o.lies) {
        o.vel.y -= 11 * dt; o.pos.addScaledVector(o.vel, dt); o.spin += dt * 9;
        const h = surfaceHeight(o.pos.x, o.pos.z); if (o.pos.y < h + o.size * 0.3) { o.pos.y = h + o.size * 0.3; if (Math.hypot(o.vel.x, o.vel.z) > 2.2) { o.vel.multiplyScalar(0.55); o.vel.y = Math.abs(o.vel.y) * 0.3; } else { o.lies = true; } }
      } else if (o.left > 1.1 && o.still && near > 7) return;
      o.still = o.lies; const k = o.size * clamp(o.left, 0, 1) * smoothstep(1.4, 5, near); M.compose(o.pos, Q.setFromAxisAngle(AX, o.spin), v.setScalar(Math.max(0.0001, k))); this.lumps.setMatrixAt(i, M); this.lumps.instanceMatrix.needsUpdate = true;
    });
  }
  tint(k) { this.points.material.color.setScalar(k); }
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), AX = new THREE.Vector3(0.6, 0.7, 0.39).normalize(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
