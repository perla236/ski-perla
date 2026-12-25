// Snowballs: how they fly, what they hit, and how to aim one. No page and no rendering.
import { contact, surfaceHeight, clamp } from './world.js';

export const GRAVITY = 9.8, SLOW = 15, FAST = 27, FILL = 0.75, REST = 0.55, RANGE = 60; // m/s² and m/s; seconds until full strength and between throws; metres
const LIFE = 4.5, STEP = 1 / 60, MOST = 60, BODY = 0.42;

export const speedOf = (power) => SLOW + (FAST - SLOW) * clamp(power, 0, 1);
/** Velocity that takes a ball from a to somebody at b who moves with v. */
export function lob(a, b, speed, v = null) {
  let t = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / speed, x = b.x, y = b.y, z = b.z;
  for (let i = 0; i < 4 && v; i++) { x = b.x + v.x * t; y = b.y + v.y * t; z = b.z + v.z * t; t = Math.min(3, Math.hypot(x - a.x, y - a.y, z - a.z) / speed); }
  t = Math.max(t, 0.05); return { x: (x - a.x) / t, y: (y - a.y) / t + GRAVITY * t / 2, z: (z - a.z) / t };
}
/** Whether a ball at q is inside somebody standing at p. */
export const strikes = (q, p, tall = 1.8) => { const y = q.y - p.y; return y > -0.1 && y < tall && (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < BODY * BODY; };
/** The one closest to where somebody looks: from, unit direction, list of { pos, vel }, widest angle. */
export function pickTarget(from, dir, list, cone, near = RANGE) {
  let best = null, least = cone;
  for (const o of list) { const x = o.pos.x - from.x, y = o.pos.y + 1.1 - from.y, z = o.pos.z - from.z, d = Math.hypot(x, y, z); if (d < 1 || d > near) continue; const a = Math.acos(clamp((x * dir.x + y * dir.y + z * dir.z) / d, -1, 1)) - Math.min(0.2, 0.4 / d); if (a < least) { least = a; best = o; } }
  return best;
}
const num = (l, most) => Array.isArray(l) && l.length === 3 && l.every((v) => Number.isFinite(v) && Math.abs(v) < most);
/** A throw heard from somebody else, or null. */
export const readBall = (m) => (num(m?.p, 9000) && num(m?.v, 60) && Math.hypot(...m.v) < 45 ? { pos: { x: m.p[0], y: m.p[1], z: m.p[2] }, vel: { x: m.v[0], y: m.v[1], z: m.v[2] } } : null);

export class Snowballs {
  constructor() { this.list = []; this.acc = 0; }
  add(by, pos, vel) { if (this.list.length >= MOST) this.list.shift(); const b = { by, pos: { ...pos }, vel: { ...vel }, t: 0 }; this.list.push(b); return b; }
  /** bodies(ball): who it can hit, [{ pos, … }]; hit(ball, body or null) once for each that ends. */
  step(dt, bodies, hit) {
    for (this.acc = Math.min(this.acc + dt, 0.1); this.acc >= STEP; this.acc -= STEP) for (const b of [...this.list]) {
      const who = bodies(b); let end = false, body = null; b.t += STEP; b.vel.y -= GRAVITY * STEP;
      for (let k = 0; k < 2 && !end; k++) { // twice, so a quick one does not pass through anybody
        const { pos, vel } = b; pos.x += vel.x * STEP / 2; pos.y += vel.y * STEP / 2; pos.z += vel.z * STEP / 2;
        body = who.find((o) => strikes(pos, o.pos)) || null; end = !!body || surfaceHeight(pos.x, pos.z) > pos.y || !!contact(pos.x, pos.y, pos.z, 0.06);
      }
      if (end || b.t > LIFE) { this.list.splice(this.list.indexOf(b), 1); if (end) hit(b, body); }
    }
  }
}
