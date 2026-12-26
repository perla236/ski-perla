// Ice hockey on the frozen lake: three skaters and a goalkeeper on each side, two and a half minutes, sudden death after that.
// Whoever has the puck answers for it; loose, it slides the same way on every computer. One computer thinks for the bots.
import { Npc, seeded } from './crowd.js';
import { wrapAngle } from './physics.js';
import { RINK } from './lakepark.js';
import { TEAMS, near, r2, whole } from './teamgame.js';
import { clamp, mulberry32 } from './world.js';

export const LENGTH = 150, SUDDEN = 45, PAUSE = 5.5;
const toA = (x) => x - RINK.x, toB = (z) => z - RINK.z, ICE = -7;
export const spotAt = (a, b) => ({ x: RINK.x + a, z: RINK.z + b });
/** Keeps something round inside the boards. o: { a, b, va, vb }. Returns how hard it hit. */
export function fence(o, r, bounce) {
  const { L, W } = RINK, R = RINK.r; let hit = 0; const push = (na, nb, d) => { o.a += na * d; o.b += nb * d; const into = -(o.va * na + o.vb * nb); if (into > 0) { hit = Math.max(hit, into); o.va += na * into * (1 + bounce); o.vb += nb * into * (1 + bounce); } };
  const ca = Math.max(0, Math.abs(o.a) - (L - R)), cb = Math.max(0, Math.abs(o.b) - (W - R));
  if (ca > 0 && cb > 0) { const d = Math.hypot(ca, cb); if (d > R - r) push(-Math.sign(o.a) * ca / d, -Math.sign(o.b) * cb / d, d - R + r); }
  else { if (Math.abs(o.a) > L - r) push(-Math.sign(o.a), 0, Math.abs(o.a) - L + r); if (Math.abs(o.b) > W - r) push(0, -Math.sign(o.b), Math.abs(o.b) - W + r); }
  return hit;
}
/** Out of the goals, which are closed for bodies on all sides. */
function cages(o, r) {
  const s = Math.sign(o.a) || 1, a = Math.abs(o.a) - RINK.goal, da = Math.min(a + r, RINK.deep + r - a), db = RINK.half + 0.08 + r - Math.abs(o.b); if (da <= 0 || db <= 0) return;
  if (da < db) { const n = a + r < RINK.deep + r - a ? -s : s; o.a += n * da; if (o.va * n < 0) o.va = 0; } else { const n = Math.sign(o.b) || 1; o.b += n * db; if (o.vb * n < 0) o.vb = 0; }
}
/** Where to skate first when a net stands in the way. */
export function round(a, b, ta, tb) {
  const s = Math.sign(a + ta) || 1, near = RINK.goal - 0.5, far = RINK.goal + RINK.deep + 0.5, w = RINK.half + 0.5, x0 = a * s, x1 = ta * s; let lo = 0, hi = 1;
  for (const [p, d, l, h] of [[x0, x1 - x0, near, far], [b, tb - b, -w, w]]) { if (Math.abs(d) < 1e-6) { if (p < l || p > h) return [ta, tb]; continue; } const u = (l - p) / d, v = (h - p) / d; lo = Math.max(lo, Math.min(u, v)); hi = Math.min(hi, Math.max(u, v)); }
  if (lo >= hi) return [ta, tb]; const side = Math.sign(b) || Math.sign(tb) || 1, out = side * (w + 0.55); if (Math.abs(b) > w) return [s * (x1 > (near + far) / 2 ? far + 0.4 : near - 0.4), out]; return [s * (x0 < near + 0.3 ? near - 0.35 : far + 0.35), out];
}
/** The loose puck a little further. Returns 'goal' (in the net of side o.net), 'post', 'board' or ''. */
export function slide(o, dt) {
  const v = Math.hypot(o.va, o.vb), k = v > 0 ? Math.max(0, v - (0.7 + 0.16 * v) * dt) / v : 0, a0 = o.a, b0 = o.b; o.va *= k; o.vb *= k; o.a += o.va * dt; o.b += o.vb * dt;
  const s = Math.sign(o.a), G = RINK.goal, H = RINK.half, now = Math.abs(o.a), was = Math.abs(a0) * (Math.sign(a0) === s ? 1 : -1);
  if (was < G && now >= G) { const b = b0 + (o.b - b0) * ((G - was) / (now - was || 1)); if (Math.abs(b) < H - 0.04) { o.net = s < 0 ? 0 : 1; return 'goal'; } if (Math.abs(b) < H + 0.12) { o.a = s * (G - 0.05); o.va *= -0.6; o.vb = o.vb * 0.6 + (b > 0 ? 1.5 : -1.5); return 'post'; } }
  if (now > G - 0.02 && now < G + RINK.deep && Math.abs(o.b) < H + 0.06) { if (was >= G + RINK.deep) { o.a = s * (G + RINK.deep + 0.02); o.va *= -0.5; } else { o.b = Math.sign(b0 || 1) * (H + 0.08); o.vb *= -0.5; } return 'board'; }
  return fence(o, 0.06, 0.68) > 2.5 ? 'board' : '';
}

// ---- Skating
export const SKATE = { top: 8.3, sprint: 10.6, pull: 13, glide: 1.1, bot: 8 };
const o = { a: 0, b: 0, va: 0, vb: 0 };
/** dx, dz: where to, up to length 1; none at all glides on. */
export function skate(p, dt, dx, dz, top) {
  p.prev.copy(p.pos); const l = Math.hypot(dx, dz), stun = p.stun > 0; if (stun) p.stun -= dt; if (l > 1) { dx /= l; dz /= l; }
  if (l > 0.05 && !stun) { const wx = dx * top - p.vel.x, wz = dz * top - p.vel.z, w = Math.hypot(wx, wz), go = Math.min(w, SKATE.pull * dt); if (w > 1e-4) { p.vel.x += wx / w * go; p.vel.z += wz / w * go; } }
  else { const v = Math.hypot(p.vel.x, p.vel.z), k = v > 0 ? Math.max(0, v - (stun ? 5 : SKATE.glide) * dt) / v : 0; p.vel.x *= k; p.vel.z *= k; }
  const want = l > 0.05 ? Math.atan2(dx, dz) : p.yaw, old = p.yaw; p.yaw += wrapAngle(want - p.yaw) * (1 - Math.exp(-9 * dt)); p.yawRate += ((p.yaw - old) / dt - p.yawRate) * Math.min(1, 10 * dt); p.push = l > 0.05 && !stun;
  o.a = toA(p.pos.x + p.vel.x * dt); o.b = toB(p.pos.z + p.vel.z * dt); o.va = p.vel.x; o.vb = p.vel.z; cages(o, 0.42); const hit = fence(o, 0.45, 0.15); p.vel.x = o.va; p.vel.z = o.vb; p.pos.x = RINK.x + o.a; p.pos.z = RINK.z + o.b; onIce(p); return hit;
}
function onIce(p) { p.pos.y = ICE; p.vel.y = 0; p.up.set(0, 1, 0); p.normal.set(0, 1, 0); p.mode = 'ground'; p.sport = 1; p.airTime = 0; p.tuck = p.braking = p.pushing = p.powder = p.manual = false; p.charge = 0; p.jumpHeld = false; p.swing = Math.max(0, (p.swing || 0) - 1 / 26); }
/** The blade of the stick. */
export const blade = (p, out = {}) => { const s = Math.sin(p.yaw), c = Math.cos(p.yaw); out.x = p.pos.x + s * 1.05 - c * 0.28; out.z = p.pos.z + c * 1.05 + s * 0.28; return out; };

export class HockeyBot extends Npc {
  constructor(side, n) {
    super('racer'); const T = TEAMS[side], keep = n < 0; this.side = side; this.n = n; this.noGear = true; this.soft = true; this.scale = keep ? 1.06 : 1; this.keep = keep;
    this.rider.dress('ski', { ...this.rider.look, jacket: T.color, accent: 0xffffff, pants: T.dark, pattern: 'stripes', head: 'visor', lid: T.color, lid2: 0xffffff, pack: 'none', neck: 'none', gloves: T.dark, boots: 0x15161c, goggles: 0xbfd8e8 }); this.p.sport = 1; this.p.keeper = keep;
    this.think0 = 0; this.shot = 0; this.i = undefined; this.wide = 0; this.r = null; this.skill = 0.9 + 0.05 * (n % 3);
  }
  put(a, b, yaw) { const q = spotAt(a, b), { p } = this; p.placeAt(q.x, q.z); p.yaw = yaw; p.stun = 0; onIce(p); this.r = null; }
  /** Between two messages: straight on, and gently towards where it really is. */
  follow(dt) { const { p, r } = this; p.prev.copy(p.pos); if (!r) return; if ((r.age = (r.age || 0) + dt) > 0.7) r.vx = r.vz = 0; r.x += r.vx * dt; r.z += r.vz * dt; const k = Math.min(1, 9 * dt); p.vel.set(r.vx, 0, r.vz); p.pos.x += r.vx * dt + (r.x - p.pos.x) * k; p.pos.z += r.vz * dt + (r.z - p.pos.z) * k; const y = p.yaw; p.yaw += wrapAngle(r.yaw - p.yaw) * k; p.yawRate = (p.yaw - y) / dt; p.push = Math.hypot(r.vx, r.vz) > 3; onIce(p); }
  update() {}
}

export class Hockey {
  static title = 'HOKEJ'; static how = 'tri na tri, zabij što više'; static sides = [0, 1]; static size = 3;
  static field() { return 'lake'; } static fits(f) { return f === 'lake'; }
  constructor(m, at) {
    this.m = m; this.seed = Math.floor(at * 10) % 2147483647; this.rnd = mulberry32(this.seed + 5); this.goals = []; this.puck = { n: 0, o: '', a: 0, b: 0, va: 0, vb: 0, t: at, from: '' }; this.mine = 0; this.wind = 1; this.power = -1; this.held = false; this.sent = 0; this.called = null; this.saved = -1; this.placed = 0; this.bar = 0; this.ran = 0;
    this.all = seeded(this.seed, () => [0, 1].flatMap((s) => [0, 1, 2, -1].map((n) => new HockeyBot(s, n)))); this.bots = this.all; const g = this; this.pack = { get bots() { return g.bots; }, step: (dt) => g.step60(dt), collide: () => false }; // drawn by the crowd as the pack
  }
  sgn(side = this.m.game.side) { return side ? -1 : 1; }
  get yaw() { return (Math.PI / 2) * this.sgn(this.side); }
  get faceAt() { return this.goals.length ? this.goals.at(-1).t + PAUSE : this.at; }
  get end0() { return this.at + LENGTH + this.goals.length * PAUSE; }
  score() { const s = [0, 0]; for (const g of this.goals) s[g.side]++; return s; }
  get tied() { const [a, b] = this.score(); return a === b; }
  get over() { const t = this.m.now(), late = this.goals.at(-1); return t > this.end0 && (!this.tied || t > this.end0 + SUDDEN) && !(late && t < late.t + 2.5); }

  /** Where somebody stands for the face-off. n: 0 centre, 1 and 2 the wings. */
  spot(side, n) { const s = this.sgn(side); return n < 0 ? { a: -s * (RINK.goal - 1.3), b: 0 } : { a: -s * (n ? 5 : 1.7), b: n ? (n === 1 ? -6 : 6) : 0 }; }
  seats() { return this.list || this.m.roster(); }
  botOf(id) { return this.all.find((b) => id === (b.keep ? `k${b.side}` : `b${b.side}${b.i}`)); }
  /** Everybody to their places. */
  ready() {
    const l = this.seats(); this.bots = this.all.filter((b) => { if (b.keep) return true; const x = l.find((x) => x.side === b.side && x.n === b.n); b.i = x?.bot; b.name = x?.name; return b.i !== undefined; });
    for (const b of this.bots) { const q = this.spot(b.side, b.n); b.put(q.a, q.b, Math.PI / 2 * this.sgn(b.side)); }
    const me = l.find((x) => x.me); if (!me) return; const q = this.spot(me.side, me.n), w = spotAt(q.a, q.b), p = this.m.player; this.m.place(w.x, w.z, Math.PI / 2 * this.sgn(me.side), 0); p.stun = 0; onIce(p);
  }
  idle() { const key = this.seats().map((x) => x.id).join(); if (key !== this.key) { this.key = key; this.ready(); } }
  begin() { this.ready(); this.m.message('IGRA!', 'pak je na sredini', 'good'); this.m.tone('whistle'); }

  // ---- The puck
  bodies() { const b = this.bots.map((b) => ({ id: b.keep ? `k${b.side}` : `b${b.side}${b.i}`, side: b.side, p: b.p, bot: b, keep: b.keep })); for (const x of this.list) if (x.bot === undefined) { const p = this.m.body(x.id); if (p) b.push({ id: x.id, side: x.side, p, me: x.me }); } return b; }
  sideOf(id) { return id[0] === 'k' && id.length === 2 ? +id[1] : this.list.find((x) => x.id === id)?.side ?? this.botOf(id)?.side; }
  nameOf(id) { return this.list.find((x) => x.id === id)?.name || this.botOf(id)?.name || ''; }
  /** A change of hands or a shot. Newer wins; of two at once the earlier. */
  turn(q) { const u = this.puck; if (q.n < u.n || (q.n === u.n && (q.t > u.t || (q.t === u.t && q.o >= u.o)))) return false; this.puck = { from: '', a: 0, b: 0, va: 0, vb: 0, ...q }; this.saved = -1; this.took = this.m.now(); return true; }
  send() { const u = this.puck; this.m.event('p', u.n, u.o, r2(u.a), r2(u.b), r2(u.va), r2(u.vb), r2(u.t), u.from); }
  grab(id) { const t = r2(this.m.now()); if (this.turn({ n: this.puck.n + 1, o: id, t, from: id })) { this.since = t; this.send(); if (id === this.m.id) this.m.sound(0.35, 900); } }
  /** Lets go of the puck from a stick towards a point. */
  shoot(id, p, to, speed, spread = 0) { const q = blade(p), a = toA(q.x), b = toB(q.z), d = Math.atan2(to.b - b, to.a - a) + (this.rnd() - 0.5) * spread; p.swing = 1; o.a = a; o.b = b; o.va = Math.cos(d) * speed; o.vb = Math.sin(d) * speed; fence(o, 0.1, 0); if (this.turn({ n: this.puck.n + 1, o: '', a: o.a, b: o.b, va: Math.cos(d) * speed, vb: Math.sin(d) * speed, t: r2(this.m.now()), from: id })) this.send(); this.m.sound(clamp(speed / 34, 0.3, 0.8), 420); }
  goal(side, by, t, n) {
    if (this.goals.some((g) => Math.abs(g.t - t) < 3) || t < this.at) return; this.goals.push({ side, by, t }); this.goals.sort((x, y) => x.t - y.t); const own = this.sideOf(by) !== side, s = this.score(); if (by === this.m.id && !own) this.mine++;
    this.puck = { n, o: '', a: 0, b: 0, va: 0, vb: 0, t: t + PAUSE, from: '' }; this.net0 = { side, t }; this.m.message('GOOOL!', `${this.nameOf(by)}${own ? ', autogol' : ''} · ${s[0]} : ${s[1]}`, side === this.side ? 'good' : 'bad'); this.m.sound(1, side === this.side ? 700 : 260); this.m.tone('whistle'); this.m.tone('cheer');
  }
  /** Loose puck: slides, and the leading computer sees goals and saves. */
  roll(dt, lead) {
    const u = this.puck, t = this.m.now(); if (u.o) { const p = this.bodies().find((x) => x.id === u.o)?.p; if (p) { const q = blade(p); u.a = toA(q.x); u.b = toB(q.z); u.va = p.vel.x; u.vb = p.vel.z; } else if (lead) this.drop(); return; }
    if (t < u.t) return; u.run ??= u.t; for (let k = 0; u.run < t && k < 150; k++) { u.run += 1 / 120; const what = slide(u, 1 / 120);
      if (what === 'goal') { if (lead) { const side = 1 - u.net, n = u.n + 1, by = u.from || 'k' + side; this.m.event('g', side, by, r2(t), n); this.goal(side, by, r2(t), n); } else { u.va = u.vb = 0; u.a = Math.sign(u.a) * (RINK.goal + 0.6); } return; }
      if (what) this.m.sound(what === 'post' ? 0.7 : 0.25, what === 'post' ? 1500 : 160);
      if (lead && this.save(u)) return; }
  }
  drop(va = 0, vb = 0) { const u = this.puck; if (this.turn({ n: u.n + 1, o: '', a: clamp(u.a, -26, 26), b: clamp(u.b, -13, 13), va, vb, t: r2(this.m.now()), from: u.from })) this.send(); }
  /** A goalkeeper in the way: one try for every shot. */
  save(u) {
    if (this.saved === u.n) return false; const v = Math.hypot(u.va, u.vb); if (v < 3) return false;
    for (const b of this.bots) { if (!b.keep || u.from === `k${b.side}`) continue; const da = u.a - toA(b.p.pos.x), db = u.b - toB(b.p.pos.z); if (Math.abs(da) > 0.35 || Math.abs(db) > 0.95 || u.va * this.sgn(b.side) > 0) continue;
      this.saved = u.n; if (this.rnd() > clamp(1.0 - v * 0.011 - Math.abs(db) * 0.45, 0.25, 0.95)) return false; b.p.swing = 1; this.m.sound(0.6, 200);
      const s = this.sgn(b.side); if (v < 15 || this.rnd() < 0.45) { this.grab(`k${b.side}`); b.shot = 0.9; } else if (this.turn({ n: u.n + 1, o: '', a: u.a + s * 0.5, b: u.b, va: s * (4 + this.rnd() * 4), vb: (this.rnd() - 0.5) * 13, t: r2(this.m.now()), from: `k${b.side}` })) this.send(); return true; }
    return false;
  }
  /** May this one take the puck now, and is it within reach? */
  reach(x, far) { const u = this.puck, t = this.m.now(); if (x.p.stun > 0 || t < u.t || u.o === x.id || (u.from === x.id && !u.o && t - u.t < 0.35)) return false; if (u.o && (this.sideOf(u.o) === x.side || u.o[0] === 'k' && u.o.length === 2 || t - (this.took ?? 0) < (x.me ? 0.6 : 1.3))) return false; const q = blade(x.p), d = Math.hypot(toA(q.x) - u.a, toB(q.z) - u.b), e = Math.hypot(toA(x.p.pos.x) - u.a, toB(x.p.pos.z) - u.b); return Math.min(d, e + 0.25) < far; }
  /** Bodies do not pass through each other; a hard hit costs the puck. */
  bump(x, all) {
    const { p } = x; for (const y of all) { if (y.id === x.id) continue; const dx = p.pos.x - y.p.pos.x, dz = p.pos.z - y.p.pos.z, d = Math.hypot(dx, dz); if (d > 0.95 || d < 1e-4) continue; const nx = dx / d, nz = dz / d, into = -((p.vel.x - y.p.vel.x) * nx + (p.vel.z - y.p.vel.z) * nz), theirs = y.p.vel.x * nx + y.p.vel.z * nz; p.pos.x += nx * (0.95 - d) * 0.6; p.pos.z += nz * (0.95 - d) * 0.6;
      if (into > 0) { p.vel.x += nx * into * 0.7; p.vel.z += nz * into * 0.7; } if (into > 5 && theirs > 3.5 && y.side !== x.side && !x.keep && !(p.stun > 0)) { p.stun = 0.75; this.m.sound(0.7, 120); if (this.puck.o === x.id) this.drop(y.p.vel.x * 0.9, y.p.vel.z * 0.9); } }
  }
  /** The mate who can be passed to best. */
  mate(x, all, ha, hb) { const a = toA(x.p.pos.x), b = toB(x.p.pos.z); let best = null; for (const y of all) { if (y.side !== x.side || y.id === x.id || y.keep) continue; const da = toA(y.p.pos.x) - a, db = toB(y.p.pos.z) - b, d = Math.hypot(da, db); if (d < 2) continue; const foe = Math.min(9, ...all.filter((z) => z.side !== x.side).map((z) => near(z.p.pos, y.p.pos))), s = (ha || hb ? (da * ha + db * hb) / d * 8 : da * this.sgn(x.side) * 0.3) + foe * 0.6 - d * 0.12 + (y.bot ? 0 : 1.5); if (!best || s > best.s) best = { s, y, d, foe }; } return best; }
  pass(x, y, d) { const v = clamp(9 + d * 0.55, 11, 19), t = d / v; this.shoot(x.id, x.p, { a: toA(y.p.pos.x + y.p.vel.x * t + Math.sin(y.p.yaw) * 0.7), b: toB(y.p.pos.z + y.p.vel.z * t + Math.cos(y.p.yaw) * 0.7) }, v, 0.05); }

  /** The eye behind the player and above the boards, always towards the other goal. */
  camera(at) { const s = this.sgn(this.side), u = this.puck, a = clamp(toA(at.x), -27, 27), pa = clamp((u.a - a) * 0.25, -4, 4), pb = clamp((u.b - toB(at.z)) * 0.25, -3, 3); return { x: RINK.x + a - s * 8.2, y: ICE + 5.6, z: at.z * 0.85 + RINK.z * 0.15, to: { x: RINK.x + a + s * 4.5 + pa, y: ICE + 0.4, z: at.z + pb }, yaw: this.yaw, fov: 60 }; }

  // ---- Me
  step(dt, keys) {
    const { m } = this, p = m.player, t = m.now(), x = { id: m.id, side: this.side, p, me: true }; if (t < this.faceAt && t > this.faceAt - PAUSE + 2.4) { p.prev.copy(p.pos); p.vel.set(0, 0, 0); onIce(p); this.held = keys.jump; return true; }
    const dir = this.yaw + Math.atan2(keys.steer, (keys.fwd ? 1 : 0) - (keys.back ? 1 : 0)), go = keys.steer || keys.fwd || keys.back ? 1 : 0, dash = keys.run && go && this.wind > 0.05; this.wind = clamp(this.wind + (dash ? -0.24 : 0.13) * dt, 0, 1); const has = this.puck.o === m.id;
    if (skate(p, dt, Math.sin(dir) * go, Math.cos(dir) * go, (dash ? SKATE.sprint : SKATE.top) * (has ? 0.93 : 1) * (this.power >= 0 ? 0.8 : 1)) > 5) m.sound(0.5, 110); const all = this.bodies(); this.bump(x, all);
    if (t < this.faceAt) return true;
    if (has) { if (keys.jump) this.power = Math.min(1, Math.max(0, this.power) + dt / 0.7); else if (this.power >= 0) { this.fire(x, keys); this.power = -1; } } else { this.power = -1; if (this.reach(x, 0.95)) this.grab(m.id); }
    const pass = keys.pass; if (pass && !this.passing) { if (has) { const y = this.mate(x, all, go ? Math.sin(dir) : 0, go ? Math.cos(dir) : 0); if (y) this.pass(x, y.y, y.d); } else if (this.sideOf(this.puck.o || '-') === this.side) { this.called = { id: m.id, t }; m.event('c'); m.sound(0.3, 1200); } } this.passing = pass; p.wind = Math.max(0, this.power);
    return true;
  }
  /** Towards the goal when I face it at all, into the corner I lean to; otherwise straight ahead. */
  fire(x, keys) {
    const s = this.sgn(this.side), a = toA(x.p.pos.x), b = toB(x.p.pos.z), G = s * RINK.goal, look = Math.abs(wrapAngle(Math.atan2(G - a, -b) - x.p.yaw)), far = Math.hypot(G - a, b), k = Math.max(0, this.power), side = keys.steer ? -Math.sign(keys.steer) * s * -1 : 0; // left on the screen is up for the reds
    if (look < 1.9 && (G - a) * s > 0) this.shoot(x.id, x.p, { a: G, b: side ? -side * 1.0 : (this.rnd() - 0.5) * 1.7 }, 13 + 13 * k, 0.06 + far * 0.004 + 0.06 * k); else this.shoot(x.id, x.p, { a: a + Math.sin(x.p.yaw) * 10, b: b + Math.cos(x.p.yaw) * 10 }, 9 + 13 * k, 0.05);
  }

  // ---- The bots, on the leading computer
  think(b, dt, all) {
    const { p } = b, s = this.sgn(b.side), u = this.puck, a = toA(p.pos.x), c = toB(p.pos.z), id = b.keep ? `k${b.side}` : `b${b.side}${b.i}`, x = { id, side: b.side, p, bot: b, keep: b.keep }, t = this.m.now(), has = u.o === id; let ta, tb, top = SKATE.bot * b.skill;
    if (b.keep) {
      const G = -s * RINK.goal, ang = Math.atan2(u.b, (u.a - G) * s), far = clamp(Math.hypot(u.a - G, u.b) * 0.12, 0.65, 1.9); ta = G + s * Math.max(0.5, Math.cos(ang) * far); tb = clamp(Math.sin(ang) * far * 0.9, -1.15, 1.15); const da = ta - a, db = tb - c, d = Math.hypot(da, db);
      skate(p, dt, 0, 0, 0); const v = Math.min(d / dt, 3.9); p.pos.x += d > 0.01 ? da / d * v * dt : 0; p.pos.z += d > 0.01 ? db / d * v * dt : 0; p.vel.set(0, 0, d > 0.05 ? db / d * v : 0); p.yaw += wrapAngle(Math.atan2(u.a - a, u.b - c) - p.yaw) * Math.min(1, 8 * dt); p.push = false;
      if (has) { if ((b.shot -= dt) < 0) { const y = this.mate(x, all, 0, 0); if (y) this.pass(x, y.y, y.d); else this.shoot(id, p, { a: 0, b: c > 0 ? 10 : -10 }, 14); } } else if (!u.o && Math.hypot(u.va, u.vb) < 6 && t > u.t && Math.hypot(u.a - a, u.b - c) < 1.3) { this.grab(id); b.shot = 0.9; } return;
    }
    const team = u.o ? this.sideOf(u.o) : -1, foes = all.filter((y) => y.side !== b.side && !y.keep), rush = Math.min(...foes.map((y) => near(y.p.pos, p.pos)), 9);
    if (has) {
      const G = s * RINK.goal, d = Math.hypot(G - a, c); if (!b.shot || b.owned !== u.n) { b.owned = u.n; b.shot = 0.7 + this.rnd() * 1.6; b.wide = (this.rnd() - 0.5) * 12; } b.shot -= dt; const call = this.called && t - this.called.t < 1.2 && this.sideOf(this.called.id) === b.side && all.find((y) => y.id === this.called.id);
      if (call && t - u.t > 0.25) { this.called = null; this.pass(x, call, near(call.p.pos, p.pos)); return; }
      if (d < 15 && (G - a) * s > 1.5 && (b.shot < 0 || d < 6.5)) { this.shoot(id, p, { a: G, b: (this.rnd() < 0.5 ? -1 : 1) * (0.6 + this.rnd() * 0.6) }, 18 + this.rnd() * 7, 0.08); b.shot = 0; return; }
      if (rush < 2.4 && t - u.t > 0.7 && this.rnd() < dt * 2.2) { const y = this.mate(x, all, 0, 0); if (y && y.foe > 2.5) { this.pass(x, y.y, y.d); return; } }
      ta = G - s * 6; tb = b.wide; const y = foes.sort((f, g) => near(f.p.pos, p.pos) - near(g.p.pos, p.pos))[0]; if (y && rush < 4 && (toA(y.p.pos.x) - a) * s > -0.5) tb = c + (c > toB(y.p.pos.z) ? 6 : -6); top *= 0.94;
    } else {
      const mates = this.bots.filter((q) => q.side === b.side && !q.keep).sort((f, g) => Math.hypot(toA(f.p.pos.x) - u.a, toB(f.p.pos.z) - u.b) - Math.hypot(toA(g.p.pos.x) - u.a, toB(g.p.pos.z) - u.b));
      if (team !== b.side && mates[0] === b) { const h = Math.hypot(u.a - a, u.b - c), lead = clamp(h / 12, 0, 0.7); ta = u.a + u.va * lead; tb = u.b + u.vb * lead; if (u.o) ta -= s * 0.4; if ((b.think0 -= dt) < 0 && this.reach(x, u.o ? 1.35 : 0.8)) { if (!u.o || this.rnd() < 0.42) this.grab(id); b.think0 = u.o ? 0.6 : 0; } }
      else if (team === b.side) { ta = clamp(u.a + s * (b.n === 1 ? 8 : 3), -20, 20); tb = (u.b > 0 ? -1 : 1) * (b.n === 1 ? 6 : 8.5); }
      else { ta = clamp(u.a - s * 8, -21, 21); tb = u.b * 0.5 + (b.n - 1) * 3; if (this.reach(x, 0.75) && !u.o) this.grab(id); }
    }
    const far = Math.hypot(ta - a, tb - c); [ta, tb] = round(a, c, ta, tb); const da = ta - a, db = tb - c, d = Math.hypot(da, db), k = clamp(far / 2.5, 0, 1), ga = da / (d || 1), gb = db / (d || 1);
    skate(p, dt, ga * k, gb * k, top); this.bump(x, all);
  }
  /** Called by the crowd sixty times a second. */
  step60(dt) {
    if (!this.list) { for (const b of this.bots) b.p.prev.copy(b.p.pos); return; } for (const x of this.list) if (x.bot === undefined && !x.me) { const p = this.m.body(x.id); if (p?.swing) p.swing = Math.max(0, p.swing - 1 / 26); } const t = this.m.now(), lead = this.m.leading, still = t < this.faceAt && t > this.faceAt - PAUSE + 2.4;
    if (t < this.faceAt && this.goals.length && this.placed !== this.goals.length && still) { this.placed = this.goals.length; this.ready(); }
    if (still || t < this.faceAt) { for (const b of this.bots) { b.p.prev.copy(b.p.pos); if (!still) skate(b.p, dt, 0, 0, 0); } if (still) this.puck.run = undefined; return; }
    if (lead) { const all = this.bodies(); for (const b of this.bots) this.think(b, dt, all); } else for (const b of this.bots) b.follow(dt); this.roll(dt, lead);
  }
  update() {
    const m = this.m, t = m.now(), now = t * 1000; if (this.real.size && m.leading && Math.abs(now - this.sent) > 110) { this.sent = now; m.net.bots(this.wire(), this.real.keys()); }
    if (!this.warned && t > this.end0 && this.tied) { this.warned = true; m.message('PRODUŽETAK', 'tko prvi zabije, pobjeđuje', 'good'); m.tone('whistle'); }
  }
  wire() { const u = this.puck; return { g: this.at, b: this.bots.flatMap(({ p }) => [p.pos.x, p.pos.z, p.vel.x, p.vel.z, wrapAngle(p.yaw)].map(r2)), q: this.goals.flatMap((g) => [g.side, r2(g.t)]), w: this.goals.map((g) => g.by), p: [u.n, u.o, r2(u.a), r2(u.b), r2(u.va), r2(u.vb), r2(u.t), u.from] }; }
  hearBots(d) {
    if (!whole(d.b, 40) || d.b.length !== this.bots.length * 5) return; this.bots.forEach((b, i) => { const [x, z, vx, vz, yaw] = d.b.slice(i * 5, i * 5 + 5); b.r = { x: clamp(x, RINK.x - 31, RINK.x + 31), z: clamp(z, RINK.z - 16, RINK.z + 16), vx: clamp(vx, -14, 14), vz: clamp(vz, -14, 14), yaw: clamp(yaw, -7, 7) }; });
    if (whole(d.q, 80) && Array.isArray(d.w)) for (let i = 0; i * 2 < d.q.length; i++) this.hearGoal(d.q[i * 2], d.w[i], d.q[i * 2 + 1], this.puck.n + 1); if (Array.isArray(d.p) && d.p[0] > this.puck.n) this.hearPuck(d.p);
  }
  hearGoal(side, by, t, n) { if ((side === 0 || side === 1) && typeof by === 'string' && this.sideOf(by) !== undefined && Number.isFinite(t) && Math.abs(t - this.m.now()) < 400 && Number.isInteger(n) && n < this.puck.n + 60) this.goal(side, by, t, Math.max(n, this.puck.n + 1)); }
  hearPuck(q) { const [n, who, a, b, va, vb, t, from] = q; if (!Number.isInteger(n) || n > this.puck.n + 400 || typeof who !== 'string' || (who && this.sideOf(who) === undefined) || ![a, b, va, vb, t].every(Number.isFinite) || Math.abs(t - this.m.now()) > 8) return; const c = (v, k) => clamp(v, -k, k); if (this.turn({ n, o: who, a: c(a, 30), b: c(b, 15), va: c(va, 30), vb: c(vb, 30), t, from: typeof from === 'string' ? from : '' }) && !who && from) { const p = this.list.some((x) => x.id === from && !x.me) && this.m.body(from); if (p) p.swing = 1; } }
  happen(id, e) { if (e[0] === 'p') this.hearPuck(e.slice(1)); else if (e[0] === 'g' && id === this.m.boss()) this.hearGoal(e[1], e[2], e[3], e[4]); else if (e[0] === 'c') this.called = { id, t: this.m.now() }; }
  status() { return []; } take() {}
  lost(id) { const x = this.list?.find((x) => x.id === id); if (!x) return; x.id = `b${x.side}${x.bot = 7}`; const b = this.all.find((b) => b.side === x.side && b.n === x.n); b.i = 7; b.name = x.name; if (!this.bots.includes(b)) { this.bots = this.all.filter((q) => q === b || this.bots.includes(q)); const q = this.spot(b.side, b.n); b.put(q.a, q.b, Math.PI / 2 * this.sgn(b.side)); } if (this.puck.o === id) this.drop(); }

  result() { const s = this.score(), my = s[this.side], op = s[1 - this.side]; return { place: my >= op ? 1 : 2, draw: my === op, size: 2, more: Math.min(80, this.mine * 20) - (my === op ? 80 : 0), beaten: my > op ? this.list.filter((x) => x.side !== this.side && x.bot === undefined).length : 0, line: `${s[0]} : ${s[1]}`, table: `${TEAMS[0].name} ${s[0]} : ${s[1]} ${TEAMS[1].name}` }; }
  text() { const s = this.score(), t = this.m.now(), left = Math.max(0, Math.ceil(this.end0 - t)), u = this.puck; return [Hockey.title, `${TEAMS[0].name} ${s[0]} : ${s[1]} ${TEAMS[1].name}`, left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : this.tied ? 'zlatni gol' : 'kraj', u.o === this.m.id ? 'IMAŠ PAK' : u.o ? `pak: ${this.nameOf(u.o) || 'golman'}` : ''].filter(Boolean).join('\n'); }
  help(touch) { return touch || this.m.now() > this.at + 25 ? '' : this.puck.o === this.m.id ? 'Space: drži i pusti za udarac · Q: dodaj' : 'Q: traži pak · Shift: ubrzaj'; }
  marks() { return this.list.filter((x) => x.bot === undefined && !x.me).map((x) => ({ p: this.m.body(x.id), x })).filter((o) => o.p).map(({ p, x }) => ({ x: p.pos.x, z: p.pos.z, name: x.name, event: true })); }
  end() { const p = this.m.player; p.sport = 0; p.swing = p.wind = p.stun = 0; p.push = false; this.m.place(113, RINK.z, Math.PI / 2, 0); }
}
