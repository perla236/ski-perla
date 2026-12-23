import { wrapAngle } from '../js/physics.js';
export const DT = 1 / 120;
export const none = { steer: 0, fwd: false, back: false, jump: false };
/** Steers along a run a bit ahead of the player. */
export function pilot(p, run, extra = {}) {
  const t = run.at(run.v(p.pos.x, p.pos.z) + Math.max(10, p.speed * 0.9)), err = wrapAngle(Math.atan2(t.x - p.pos.x, t.z - p.pos.z) - p.yaw);
  return { ...none, steer: p.mode === 'air' ? 0 : Math.max(-1, Math.min(1, err * 3)), ...extra };
}
/** Player a few metres before a feature, moving along it. */
export function approach(p, f, speed, w = 0, back = 3) {
  const s = f.toWorld(-back, w);
  p.placeAt(s.x, s.z);
  p.yaw = Math.atan2(f.dx, f.dz);
  p.vel.set(f.dx * speed, 0, f.dz * speed);
  p.vel.addScaledVector(p.normal, -p.vel.dot(p.normal));
  return p;
}
