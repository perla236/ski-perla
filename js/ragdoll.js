// Verlet ragdoll over the same joints the rider is drawn from.
import { Vector3 } from '../vendor/three.module.js';
import { surfaceHeight, surfaceNormal, contact } from './world.js';

const BONES = [
  ['pelvis', 'neck'], ['neck', 'head'], ['neck', 'shL'], ['neck', 'shR'], ['shL', 'shR'], ['pelvis', 'shL'], ['pelvis', 'shR'],
  ['pelvis', 'hipL'], ['pelvis', 'hipR'], ['hipL', 'hipR'], ['neck', 'hipL'], ['neck', 'hipR'], ['shL', 'hipR'], ['shR', 'hipL'],
  ['shL', 'elL'], ['elL', 'haL'], ['shR', 'elR'], ['elR', 'haR'],
  ['hipL', 'knL'], ['knL', 'anL'], ['hipR', 'knR'], ['knR', 'anR'],
];
// Pairs that may not fold closer than this.
const LIMITS = [['head', 'pelvis', 0.55], ['head', 'shL', 0.22], ['head', 'shR', 0.22], ['knL', 'knR', 0.14], ['anL', 'anR', 0.16], ['neck', 'knL', 0.3], ['neck', 'knR', 0.3], ['hipL', 'anL', 0.3], ['hipR', 'anR', 0.3]];
const RADIUS = { head: 0.15, pelvis: 0.14, neck: 0.13 };
const n = new Vector3(), d = new Vector3(), v = new Vector3();

export class Ragdoll {
  constructor(joints, vel, dt) {
    this.p = {}; this.old = {}; this.time = 0; this.speed = vel.length();
    const spin = 1.5 + this.speed * 0.16, axis = new Vector3(vel.z, (Math.random() - 0.5) * this.speed, -vel.x).normalize();
    for (const k in joints) {
      const p = this.p[k] = joints[k].clone();
      p.y = Math.max(p.y, surfaceHeight(p.x, p.z) + 0.08);
      // Tumble forwards around the hips on top of the travel speed.
      v.copy(p).sub(joints.pelvis);
      d.crossVectors(axis, v).multiplyScalar(spin).add(vel);
      d.x += (Math.random() - 0.5) * 1.5; d.y += Math.random() * 1.8; d.z += (Math.random() - 0.5) * 1.5;
      this.old[k] = p.clone().addScaledVector(d, -dt);
    }
    this.len = BONES.map(([a, b]) => joints[a].distanceTo(joints[b]));
  }

  step(dt, gravity) {
    this.time += dt;
    let sum = 0, count = 0;
    for (const k in this.p) {
      const p = this.p[k], o = this.old[k], r = RADIUS[k] || 0.08;
      v.copy(p).sub(o).multiplyScalar(0.9995);
      if (v.length() > 60 * dt) v.setLength(60 * dt);
      o.copy(p);
      p.add(v); p.y -= gravity * dt * dt;
      const h = surfaceHeight(p.x, p.z) + r;
      if (p.y < h) {
        surfaceNormal(p.x, p.z, n);
        p.y = h;
        v.copy(p).sub(o);
        const vn = v.dot(n);
        v.addScaledVector(n, -vn);
        const s = v.length(), keep = s > 0 ? Math.max(0, s - 7 * dt * dt) / s : 0; // sliding friction
        v.multiplyScalar(keep * 0.998);
        if (vn < 0) v.addScaledVector(n, -vn * 0.25);
        o.copy(p).sub(v);
      }
      sum += p.distanceTo(o) / dt; count++;
    }
    for (const k of ['pelvis', 'head']) {
      const p = this.p[k], c = contact(p.x, p.y, p.z, 0.2);
      if (c) { p.x += c.nx * c.depth; p.z += c.nz * c.depth; }
    }
    for (let i = 0; i < 6; i++) {
      BONES.forEach(([a, b], j) => this.keep(a, b, this.len[j], false));
      for (const [a, b, min] of LIMITS) this.keep(a, b, min, true);
    }
    this.speed = sum / count;
  }

  keep(a, b, len, onlyMin) {
    const A = this.p[a], B = this.p[b];
    d.copy(B).sub(A);
    const l = d.length() || 1e-4;
    if (onlyMin && l > len) return;
    d.multiplyScalar(((l - len) / l) * 0.5);
    A.add(d); B.sub(d);
  }

  get settled() { return (this.time > 1.3 && this.speed < 1.1) || this.time > 5; }
}
