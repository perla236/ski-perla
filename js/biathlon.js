// Biathlon on the lake: three laps, five shots lying down, five standing, a small round for every miss. Four teams of two;
// points go by place. The bots follow a timetable made from the start time, so every computer sees the same without asking.
import { Npc, seeded } from './crowd.js';
import { wrapAngle } from './physics.js';
import { AGAIN, HALF, HIGH, ICE, LAPS, RADIUS, RANGE, ROUND, SHOOT_AT, SHOTS, START, TOTAL, TRACK, UP, discs, laneAt } from './lakepark.js';
import { TEAMS, r2 } from './teamgame.js';
import { clamp, mulberry32 } from './world.js';

const POINTS = [10, 8, 6, 5, 4, 3, 2, 1];

// ---- On skis across the flat, with sticks
export const NORDIC = { top: 7.9, sprint: 10.2, pull: 3.4 };
/** Heading by A and D, legs by W. ground: 1 on the track, less beside it. */
export function stride(p, dt, keys, ground = 1, dash = false) {
  p.prev.copy(p.pos); const s = Math.sin(p.yaw), c = Math.cos(p.yaw); let go = p.vel.x * s + p.vel.z * c, side = p.vel.x * c - p.vel.z * s; const top = (dash ? NORDIC.sprint : NORDIC.top) * ground;
  p.push = keys.fwd && !keys.back; if (p.push && go < top) go = Math.min(top, go + NORDIC.pull * (1.25 - go / top) * dt * (dash ? 1.5 : 1)); else go -= Math.sign(go) * Math.min(Math.abs(go), (keys.back ? 7 : 0.55 + 0.02 * go * go) * dt + (go > top ? 3 * dt : 0));
  side *= Math.exp(-7 * dt); const rate = keys.steer * (keys.back ? 2.4 : 1.65); p.yawRate += (rate - p.yawRate) * Math.min(1, 9 * dt); p.yaw += p.yawRate * dt; const s2 = Math.sin(p.yaw), c2 = Math.cos(p.yaw), k = 1 - 0.05 * Math.abs(p.yawRate) * dt * 4;
  p.vel.set((s2 * go + c2 * side) * k, 0, (c2 * go - s2 * side) * k); p.pos.x += p.vel.x * dt; p.pos.z += p.vel.z * dt; flat(p, 2);
}
export function flat(p, sport) { p.pos.y = ICE + UP; p.vel.y = 0; p.up.set(0, 1, 0); p.normal.set(0, 1, 0); p.mode = 'ground'; p.sport = sport; p.airTime = 0; p.tuck = p.braking = p.pushing = p.powder = p.manual = false; p.charge = 0; p.jumpHeld = false; }

// ---- Bots: a timetable
/** [{ kind: 'ski' | 'shoot' | 'round', t0, t1, s0, s1, hits }] and the time at the finish. */
export function timetable(rnd, skill) {
  const out = []; let t = 0, s = 0, miss = 0; const ski = (to, v) => { out.push({ kind: 'ski', t0: t, t1: t += (to - s) / v, s0: s, s1: to }); s = to; };
  for (let lap = 0; lap < LAPS; lap++) {
    const v = (6.7 + 0.8 * skill) * (0.97 + rnd() * 0.06); if (lap === 0 || lap === 1) {
      ski(lap * TRACK.L + SHOOT_AT, v); const hits = Array.from({ length: SHOTS }, () => (rnd() < 0.7 + 0.2 * skill - (lap ? 0.08 : 0) ? 1 : 0)), n = hits.filter((h) => !h).length, long = 13 + rnd() * 6; out.push({ kind: 'shoot', t0: t, t1: t += long, s0: s, s1: s, hits, lap }); miss += n;
      if (n) out.push({ kind: 'round', t0: t, t1: t += n * ROUND.L / v, s0: 0, s1: n * ROUND.L }); s = lap * TRACK.L + AGAIN; }
  }
  ski(TOTAL, 7.1 + 0.8 * skill); return { list: out, time: t, miss };
}
const JACKET = (T) => ({ jacket: T.color, accent: 0xffffff, pants: T.dark, pattern: 'block', head: 'headband', lid: T.color, pack: 'none', neck: 'none', gloves: 0x15161c, gear: 0xffffff, gear2: T.color });
class BiathlonBot extends Npc {
  constructor(side, n) { super('racer'); this.side = side; this.n = n; this.soft = true; this.scale = 1; this.rider.dress('ski', { ...this.rider.look, ...JACKET(TEAMS[side]) }); this.p.sport = 2; this.lane0 = side * 2 + n; }
  /** Where it is, t seconds after the start. */
  show(t, dt) {
    const { p, plan } = this, l = plan.list, seg = l.find((s) => t < s.t1) || l.at(-1), k = clamp((t - seg.t0) / (seg.t1 - seg.t0), 0, 1), x0 = p.pos.x, z0 = p.pos.z, y0 = p.yaw; let q; p.prev.copy(p.pos);
    if (t < 0) q = TRACK.at(START - 2 - Math.floor(this.lane0 / 2) * 2.6, this.lane0 % 2 ? 1.6 : -1.6); else if (seg.kind === 'shoot') q = laneAt(this.lane0); else if (seg.kind === 'round') q = ROUND.at(seg.s1 * k, 0.5); else { const s = seg.s0 + (seg.s1 - seg.s0) * k; q = TRACK.at(START + s, (this.lane0 / 7 - 0.5) * 4.4 + 0.5 * Math.sin(s / 23 + this.lane0)); }
    if (t > plan.time) q = TRACK.at(START + Math.min(24, (t - plan.time) * 5) + this.lane0, 3 - this.lane0 * 0.8);
    const jump = Math.hypot(q.x - x0, q.z - z0), ease = jump > 60 || dt === 0 ? 1 : jump > 0.3 ? Math.min(1, 12 * dt / jump) : 1; p.pos.x += (q.x - x0) * ease; p.pos.z += (q.z - z0) * ease; if (ease === 1 && jump > 60) p.prev.copy(p.pos);
    p.yaw += wrapAngle((ease < 1 ? Math.atan2(q.x - x0, q.z - z0) : q.yaw) - p.yaw) * (dt ? Math.min(1, 8 * dt) : 1); if (dt) { p.vel.set((p.pos.x - x0) / dt, 0, (p.pos.z - z0) / dt); if (jump > 60) p.vel.set(0, 0, 0); p.yawRate = wrapAngle(p.yaw - y0) / dt; } const aim = seg.kind === 'shoot' && t >= 0 && ease === 1 && t < plan.time;
    if (aim) { const n = Math.min(SHOTS, Math.floor(clamp((k - 0.25) / 0.7, 0, 1) * SHOTS)); if (n !== this.shot) { if (n > (this.shot || 0) && dt) this.fire?.(this.lane0, seg.hits[n - 1] ? n - 1 : -1); this.shot = n; } } else if (this.shot) { this.shot = 0; this.fire?.(this.lane0, -2); }
    p.push = p.vel.length() > 2; flat(p, aim ? (seg.lap ? 3 : 4) : 2); this.seg = seg; this.at = k;
  }
  update() {}
}

export class Biathlon {
  static title = 'BIATLON'; static how = 'tri kruga i dva gađanja, promašaj je kazneni krug'; static sides = [0, 1, 2, 3]; static size = 2;
  static field() { return 'lake'; } static fits(f) { return f === 'lake'; }
  constructor(m, at) {
    this.m = m; const seed = Math.floor(at * 10) % 2147483647; this.all = seeded(seed, () => this.constructor.sides.flatMap((s) => [0, 1].map((n) => new BiathlonBot(s, n)))); const rnd = mulberry32(seed + 9); for (const b of this.all) b.plan = timetable(rnd, clamp(rnd() * 1.15 - 0.1, 0, 1));
    this.bots = this.all; const g = this; for (const b of this.all) b.fire = (lane, i) => { if (i === -2) this.lit[lane].fill(0); else this.mark(lane, i); }; this.pack = { get bots() { return g.bots; }, step: (dt) => g.step60(dt), collide: () => false };
    this.lit = Array.from({ length: 8 }, () => [0, 0, 0, 0, 0]); this.s = 0; this.k = START; this.state = 'ski'; this.done = 0; this.miss = 0; this.rounds = 0; this.wind = 1; this.pulse = 0.3; this.aim = { x: 0, y: 0, hits: [], left: SHOTS, wait: 0 }; this.log = [null, null]; this.theirs = new Map(); this.said = 0; this.fired = [];
  }
  seats() { return this.list || this.m.roster(); }
  ready() {
    const l = this.seats(); this.bots = this.all.filter((b) => { const x = l.find((x) => x.side === b.side && x.n === b.n); b.id = x?.id; b.name = x?.name; return x?.bot !== undefined; }); for (const b of this.bots) b.show(-1, 0);
    const me = l.find((x) => x.me); if (!me) return; this.lane = me.side * 2 + me.n; const q = TRACK.at(START - 2 - Math.floor(this.lane / 2) * 2.6, this.lane % 2 ? 1.6 : -1.6); this.m.place(q.x, q.z, q.yaw, 0); flat(this.m.player, 2);
  }
  idle() { const key = this.seats().map((x) => x.id).join(); if (key !== this.key) { this.key = key; this.ready(); } }
  begin() { this.ready(); this.k = this.k0 = START - 2 - Math.floor(this.lane / 2) * 2.6; this.s = this.k - START; this.m.message('KRENI!', 'W odguruj, Shift sprint', 'good'); }
  step60(dt) { const t = this.m.now() - this.at; for (const b of this.bots) b.show(this.list ? t : -1, dt); }
  get lap() { return clamp(Math.floor(this.s / TRACK.L), 0, LAPS - 1); }

  step(dt, keys) {
    const { m } = this, p = m.player, t = m.now(); p.prev.copy(p.pos); if (this.state === 'shoot') { this.shooting(dt, keys, t); return true; }
    const free = this.state !== 'done', dash = free && keys.run && keys.fwd && this.wind > 0.04; this.wind = clamp(this.wind + (dash ? -0.13 : keys.fwd ? 0.035 : 0.09) * dt, 0, 1); this.pulse += ((keys.fwd ? (dash ? 1 : 0.62) : 0.2) - this.pulse) * (1 - Math.exp(-dt / (dash ? 5 : 9)));
    const way = this.state === 'round' ? ROUND : TRACK, q = way.near(p.pos.x, p.pos.z, this.k, 14); this.off = q.off; stride(p, dt, keys, q.off > HALF + 1.2 ? 0.55 : 1, dash);
    if (q.off > 26) { const b = way.at(this.k); m.place(b.x, b.z, b.yaw, 4); flat(p, 2); return true; }
    if (this.state === 'round') { if (q.s > this.k) this.k = Math.min(q.s, this.k + 1.5); if (this.k - this.k0 >= this.rounds * ROUND.L - 5) { this.rounds = 0; this.back(); } return true; }
    if (q.s > this.k - 6 && q.off < 14) this.k = clamp(q.s, this.k - 0.5, this.k + 1.5); this.s = this.k - START; if (this.state === 'done') return true;
    const n = this.log[0] ? (this.log[1] ? 2 : 1) : 0; if (n < 2 && this.s >= n * TRACK.L + SHOOT_AT) { this.lieDown(n); return true; }
    if (this.s >= TOTAL) { this.state = 'done'; this.done = r2(t - this.at); m.sound(1, 1100); m.message('CILJ!', `${this.placeOf(m.id)}. mjesto · ${clock(this.done)}`, 'good'); m.net.tell({ k: 'tz', at: this.at, s: this.status() }); }
    else if (this.said < this.lap) { this.said = this.lap; m.message(this.lap === LAPS - 1 ? 'ZADNJI KRUG' : `${this.lap + 1}. KRUG`, `${this.placeOf(m.id)}. mjesto`); m.sound(0.6, 900); } return true;
  }
  /** Back on the track after the range. */
  back() { this.state = 'ski'; const n = this.log[1] ? 1 : 0; this.k = START + n * TRACK.L + AGAIN; this.s = this.k - START; const p = this.m.player, q = TRACK.near(p.pos.x, p.pos.z, this.k, 20); this.k = Math.max(q.s, this.k - 14); this.s = this.k - START; this.m.message('NATRAG NA STAZU', '', 'good'); }
  lieDown(n) { const { m } = this, q = laneAt(this.lane); this.lit[this.lane].fill(0); this.state = 'shoot'; this.n = n; m.place(q.x, q.z, q.yaw, 0); flat(m.player, n ? 3 : 4); this.aim = { x: (this.lane % 2 ? 1 : -1) * 0.7, y: 0.4, hits: [0, 0, 0, 0, 0], left: SHOTS, wait: 1, t: 0, kick: 0, held: true }; m.message(n ? 'STOJEĆI' : 'LEŽEĆI', 'smiri nišan pa pucaj', 'good'); }
  look(dx, dy) { if (this.state !== 'shoot') return false; this.aim.x += dx * 0.0016; this.aim.y -= dy * 0.0016; return true; }
  /** Where the barrel really points: the hand, the heart and the breath. */
  sight() { const a = this.aim, k = (0.05 + 0.26 * this.pulse) * (this.n ? 1.25 : 0.85), t = a.t; return { x: a.x + k * (Math.sin(t * 1.35) * 0.7 + Math.sin(t * 2.7 + 1) * 0.3), y: a.y + k * (Math.sin(t * 1.9 + 2) * 0.6 + Math.sin(t * (4 + 4 * this.pulse)) * 0.22) + a.kick }; }
  shooting(dt, keys, t) {
    const { m } = this, a = this.aim, p = m.player; p.vel.set(0, 0, 0); p.push = false; p.yaw = Math.PI; p.yawRate = 0; flat(p, this.n ? 3 : 4); a.t += dt; a.wait -= dt; a.kick *= Math.exp(-6 * dt); this.pulse += (0.12 - this.pulse) * (1 - Math.exp(-dt / 6)); this.wind = clamp(this.wind + 0.1 * dt, 0, 1);
    a.x = clamp(a.x - keys.steer * 0.7 * dt, -1.6, 1.6); a.y = clamp(a.y + ((keys.fwd ? 1 : 0) - (keys.back ? 1 : 0)) * 0.6 * dt, -0.8, 1);
    if (keys.jump && !a.held && a.wait <= 0 && a.left) {
      const s = this.sight(), i = discs.findIndex((d, i) => !a.hits[i] && Math.hypot(d - s.x, s.y) < RADIUS[this.n] + 0.015); a.left--; a.wait = 0.75; a.kick = 0.16; m.tone('shot'); if (i >= 0) { a.hits[i] = 1; m.sound(0.6, 1700); } else this.miss++; m.event('s', this.n, this.lane, i); this.mark(this.lane, i);
      if (!a.left) a.end = 1.1;
    } a.held = keys.jump;
    if (a.end && (a.end -= dt) <= 0) {
      const miss = SHOTS - a.hits.reduce((x, y) => x + y, 0); this.log[this.n] = a.hits; this.lit[this.lane].fill(0); this.state = 'ski'; if (!miss) { const q = TRACK.at(START + this.n * TRACK.L + AGAIN); m.place(q.x, q.z, q.yaw, 4); flat(p, 2); this.back(); m.message('ČISTO GAĐANJE!', 'bez kaznenog kruga', 'good'); }
      else { this.state = 'round'; this.rounds = miss; this.k = this.k0 = 0; const q = ROUND.at(this.k); m.place(q.x, q.z, q.yaw, 4); flat(p, 2); m.message('KAZNENI KRUG', miss === 1 ? 'jedan krug' : `${miss} kruga`.replace('5 kruga', '5 krugova'), 'warn'); }
    }
  }

  /** A shot from a lane: the disc turns white and the rifle flashes. */
  mark(lane, i) { if (i >= 0) this.lit[lane][i] = 1; this.fired.push(lane); if (this.fired.length > 12) this.fired.shift(); }
  /** On the mat: through the sight. Otherwise the ordinary view. */
  camera() { if (this.state !== 'shoot') return null; const l = laneAt(this.lane), s = this.sight(), y = ICE + (this.n ? 1.45 : 0.55); return { x: l.x, y, z: l.z - 0.8, to: { x: l.x + s.x * 0.45, y: ICE + HIGH + s.y * 0.4, z: RANGE.z - RANGE.far }, yaw: Math.PI, fov: 6.2, alone: true }; }
  // ---- Who is where
  /** Metres to go and time at the finish of everybody: { id, name, side, s, done, miss }. */
  rows() {
    const t = this.m.now() - this.at; return this.list.map((x) => {
      if (x.me) return { ...x, s: this.s + (this.state === 'round' ? (this.k - this.k0) * 0.01 : 0), done: this.done, miss: this.miss }; if (x.bot === undefined) { const [s, done, miss] = this.theirs.get(x.id) || [0, 0, 0]; return { ...x, s, done, miss }; }
      const b = this.all.find((b) => b.side === x.side && b.n === x.n), { list, time } = b.plan, seg = list.find((q) => t < q.t1) || list.at(-1), k = clamp((t - seg.t0) / (seg.t1 - seg.t0), 0, 1), ski = seg.kind === 'ski' ? seg : list[list.indexOf(seg) - (seg.kind === 'round' ? 2 : 1)];
      return { ...x, s: seg.kind === 'ski' ? seg.s0 + (seg.s1 - seg.s0) * k : ski.s1, done: t > time ? time : 0, plan: time, miss: list.filter((q) => q.hits && t > q.t1).reduce((n, q) => n + q.hits.filter((h) => !h).length, 0) };
    }).sort((a, b) => (a.done || 1e6 - a.s) - (b.done || 1e6 - b.s) || a.side * 2 + a.n - b.side * 2 - b.n);
  }
  placeOf(id) { return this.rows().findIndex((x) => x.id === id) + 1; }
  update() {}
  get over() { const t = this.m.now() - this.at, real = this.rows().filter((x) => x.bot === undefined), first = this.done || Math.min(...real.map((x) => x.done || 1e9)); return t > 480 || (this.done && t > this.done + 3 && (real.every((x) => x.done) || t > first + 60)); }
  /** The bots still out there finish by their timetable; a real rider who is not in yet comes after them. */
  final() { return this.rows().map((x) => ({ ...x, end: x.done || x.plan || 1e6 - x.s })).sort((a, b) => a.end - b.end); }
  result() {
    const l = this.final(), sum = this.constructor.sides.map((s) => ({ s, p: l.reduce((n, x, i) => n + (x.side === s ? POINTS[i] : 0), 0) })).sort((a, b) => b.p - a.p || l.findIndex((x) => x.side === a.s) - l.findIndex((x) => x.side === b.s)), me = l.findIndex((x) => x.me) + 1, place = sum.findIndex((q) => q.s === this.side) + 1;
    return { place, size: 4, more: Math.max(0, 5 - me) * 12 + (this.miss ? 0 : 40), beaten: l.slice(me).filter((x) => x.bot === undefined && x.side !== this.side).length, line: `ti ${me}. · ${this.miss} ${this.miss === 1 ? 'promašaj' : 'promašaja'}`, table: sum.map((q) => `${TEAMS[q.s].name} ${q.p}`).join(' · ') };
  }
  status() { return [r2(this.s), this.done, this.miss]; }
  take(id, s) { if (s.length !== 3 || s[0] > TOTAL + 200 || s[1] < 0 || s[2] < 0 || s[2] > 10) return; const old = this.theirs.get(id); this.theirs.set(id, old?.[1] ? old : s); }
  happen(id, e) { if (e[0] === 's' && [e[1], e[2], e[3]].every(Number.isInteger) && e[2] >= 0 && e[2] < 8 && e[3] < 5) this.mark(e[2], e[3]); }
  text(rows) {
    const l = this.rows(), me = l.findIndex((x) => x.me), t = this.m.now() - this.at, a = this.aim, head = this.state === 'shoot' ? `${this.n ? 'stojeći' : 'ležeći'} · ${a.left} ${a.left === 1 ? 'metak' : 'metaka'}` : this.state === 'round' ? `kazneni krug · još ${Math.max(1, Math.ceil(this.rounds - (this.k - this.k0) / ROUND.L))}` : this.done ? 'u cilju' : `${this.lap + 1}. krug od ${LAPS}`, row = (x, i) => `${i + 1}. ${x.name}${x.done ? ' ' + clock(x.done) : ''}`;
    if (this.state === 'shoot') return [Biathlon.title, `${clock(t)} · ${head}`].join('\n');
    return [Biathlon.title, `${clock(t)} · ${head}`, ...l.slice(0, Math.max(1, rows - 2)).map(row), ...(me >= rows - 2 ? [row(l[me], me)] : [])].join('\n');
  }
  help(touch) { return this.state === 'shoot' ? (touch ? '' : 'miš ili A D W S: ciljaj · Space: pucaj') : this.off > HALF + 1.2 ? 'VRATI SE NA STAZU' : ''; }
  /** The next thing to ride to, on the radar. */
  marks() { const n = this.log[0] ? (this.log[1] ? 2 : 1) : 0, q = this.state === 'round' ? ROUND.at(this.k + 12) : TRACK.at(this.k + 25); return [{ x: q.x, z: q.z, name: n < 2 ? 'streljana' : 'cilj', event: true }]; }
  get look3() { return this.state === 'shoot'; }
  /** The way ahead, for the arrows on the snow. */
  way() { const w = this.state === 'round' ? ROUND : TRACK; return this.list && this.state !== 'shoot' && this.state !== 'done' ? Array.from({ length: 5 }, (_, i) => w.at(this.k + 9 + i * 6)) : []; }
  end() { const p = this.m.player; p.sport = 0; p.push = false; }
}
export const clock = (t) => { t = Math.max(0, t); return `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`; };
