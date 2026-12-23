// The last twenty seconds, kept as they were drawn: every body part of the riders around, vehicles and what throws snow.
// Everything lives in one fixed block of memory, so keeping it costs next to nothing.
import { clamp, wrap } from './replaymath.js';

export const SECONDS = 20, FPS = 30;
const PARTS = ['pelvis', 'torso', 'head', ...['up', 'fo', 'ha', 'th', 'sh', 'bo'].flatMap((k) => [k + 'L', k + 'R']), 'skiL', 'skiR', 'poL', 'poR', 'board'];
const WIDTH = PARTS.length * 7 + 4, FRAMES = SECONDS * FPS; // per part: place and turn; then the ground under the body and whether the poles show

export class Tape {
  /** bodies: how many people around me are kept too */
  constructor(bodies = 14) {
    this.bodies = bodies; this.data = new Float32Array(FRAMES * bodies * WIDTH);
    this.frames = Array.from({ length: FRAMES }, () => ({ t: 0, clock: 0, cut: false, who: new Array(bodies).fill(null), n: 0, p: null, crafts: [] })); this.clear();
  }
  clear() { this.head = 0; this.count = 0; this.time = 0; this.wait = 0; this.gap = true; for (const f of this.frames ?? []) f.who.fill(null); }
  /** The next moment starts somewhere else. */
  cut() { this.gap = true; }
  frame(i) { return this.frames[(this.head - this.count + i + FRAMES * 2) % FRAMES]; }
  get start() { return this.count ? this.frame(0).t : 0; }
  get end() { return this.count ? this.frame(this.count - 1).t : 0; }

  /** riders: [{ key, rider, base }], me first. p: what my riding does to the snow. crafts: vehicles around. */
  add(dt, clock, riders, p, crafts) {
    this.time += dt; if ((this.wait -= dt) > 0) return; if (this.count && this.frame(this.count - 1).who[0]?.parts !== riders[0].rider.parts) this.clear(); /* changed clothes */ this.wait = Math.max(0, this.wait + 1 / FPS);
    const f = this.frames[this.head], at = this.head * this.bodies * WIDTH, last = this.count ? this.frame(this.count - 1) : null; f.t = this.time; f.clock = clock; f.n = Math.min(riders.length, this.bodies); f.who.fill(null);
    for (let i = 0; i < f.n; i++) {
      const { key, rider, base } = riders[i], { parts } = rider; let o = at + i * WIDTH; f.who[i] = { key, rider, parts };
      for (const k of PARTS) { const q = parts[k]; if (q) { const a = q.position, b = q.quaternion, d = this.data; d[o] = a.x; d[o + 1] = a.y; d[o + 2] = a.z; d[o + 3] = b.x; d[o + 4] = b.y; d[o + 5] = b.z; d[o + 6] = b.w; } o += 7; }
      this.data[o] = base.x; this.data[o + 1] = base.y; this.data[o + 2] = base.z; this.data[o + 3] = parts.poL?.visible ? 1 : 0;
    }
    f.p = p; f.crafts = crafts; f.cut = this.gap || (last?.p ? Math.hypot(p.x - last.p.x, p.y - last.p.y, p.z - last.p.z) > 5 : false); this.gap = false;
    this.head = (this.head + 1) % FRAMES; this.count = Math.min(FRAMES, this.count + 1);
  }

  /** The moments around time t: { a, b, k, i } */
  find(t) {
    let lo = 0, hi = this.count - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (this.frame(m).t <= t) lo = m; else hi = m; }
    const a = this.frame(lo), b = this.frame(hi); let k = b.t > a.t ? clamp((t - a.t) / (b.t - a.t), 0, 1) : 0; if (b.cut) k = k < 1 ? 0 : 1; return { a, b, k, i: lo };
  }
  /** Puts everyone where they were at that moment. Returns [{ key, rider, base }] of those who are there. */
  pose({ a, b, k }) {
    const out = [], { data } = this, ai = this.frames.indexOf(a) * this.bodies * WIDTH, bi = this.frames.indexOf(b) * this.bodies * WIDTH;
    for (let i = 0; i < a.n; i++) {
      const w = a.who[i]; if (!w || w.rider.parts !== w.parts) continue; // changed clothes since
      let j = b.who.findIndex((o) => o?.key === w.key && o.parts === w.parts), x = ai + i * WIDTH, y = bi + j * WIDTH; if (j < 0) y = x;
      for (const name of PARTS) {
        const q = w.parts[name]; if (q) {
          const side = data[x + 3] * data[y + 3] + data[x + 4] * data[y + 4] + data[x + 5] * data[y + 5] + data[x + 6] * data[y + 6] < 0 ? -k : k, m = 1 - k;
          q.position.set(data[x] * m + data[y] * k, data[x + 1] * m + data[y + 1] * k, data[x + 2] * m + data[y + 2] * k);
          q.quaternion.set(data[x + 3] * m + data[y + 3] * side, data[x + 4] * m + data[y + 4] * side, data[x + 5] * m + data[y + 5] * side, data[x + 6] * m + data[y + 6] * side).normalize();
        }
        x += 7; y += 7;
      }
      if (w.parts.poL) w.parts.poL.visible = w.parts.poR.visible = data[x + 3] > 0;
      out.push({ key: w.key, rider: w.rider, base: { x: data[x] + (data[y] - data[x]) * k, y: data[x + 1] + (data[y + 1] - data[x + 1]) * k, z: data[x + 2] + (data[y + 2] - data[x + 2]) * k } });
    }
    return out;
  }
  /** What I did then, for the snow and the camera. */
  me({ a, b, k }, out) {
    const p = a.p, q = b.p, m = (u, v) => u + (v - u) * k; out.pos.set(m(p.x, q.x), m(p.y, q.y), m(p.z, q.z)); out.vel.set(m(p.vx, q.vx), m(p.vy, q.vy), m(p.vz, q.vz));
    out.yaw = p.yaw + wrap(q.yaw - p.yaw) * k; out.yawRate = m(p.yawRate, q.yawRate); out.skid = p.skid; out.mode = p.mode; out.braking = p.braking; out.airborne = p.airborne; return out;
  }
  /** Vehicles then, matched by their key. */
  crafts({ a, b, k }) { return a.crafts.map((o) => { const n = b.crafts.find((c) => c.key === o.key && c.kind === o.kind); return n ? { ...o, pos: o.pos.clone().lerp(n.pos, k), up: o.up.clone().lerp(n.up, k).normalize(), yaw: o.yaw + wrap(n.yaw - o.yaw) * k } : o; }); }
  /** Longer jumps and falls, as [from, to, kind], for the camera and slow motion. */
  moments() {
    const out = []; let now = null;
    for (let i = 0; i < this.count; i++) {
      const { p, t } = this.frame(i), kind = p.mode === 'crash' ? 'crash' : p.airborne && !p.craft ? 'air' : '';
      if (now && kind !== now[2]) { if (now[1] - now[0] > 0.45) out.push(now); now = null; } if (kind) { now ??= [t, t, kind]; now[1] = t; }
    }
    if (now && now[1] - now[0] > 0.45) out.push(now); return out;
  }
}
/** How fast the film runs at time t: slower in the air and at the start of a fall. */
export function autoSpeed(moments, t) {
  for (const [from, to, kind] of moments) { const end = kind === 'air' ? to + 0.15 : Math.min(to, from + 1.6), a = from - 0.12; if (t > a && t < end) return 1 - 0.65 * Math.min(1, (t - a) / 0.15, (end - t) / 0.15); }
  return 1;
}
