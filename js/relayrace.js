// The relay: three teams of three, a run cut in three, the next one waits at the line. Bots ride a timetable worked out by one quick
// ride of the run on the start, so a leg needs only the moment it began. No page here.
import { Npc, seeded } from './crowd.js';
import { Player, wrapAngle } from './physics.js';
import { FIELDS, fieldFor } from './tag.js';
import { TEAMS, r2 } from './teamgame.js';
import { clamp, mulberry32, runById, surfaceHeight, surfaceNormal } from './world.js';

export const LEGS = 3, ZONE = 24, LONG = 430;
const LANE = [5, 0, -5];
/** Runs for a relay: where tag is played, and one on Vogel. */
const RUNS = [...FIELDS, 'konta'];
/** Boards beside the runs where a relay begins with E, one or more on every mountain. */
export const BOARDS = RUNS.map((id) => { const run = runById[id], v = legsOf(run)[0] - 16, q = run.at(v, 0.72); return { kind: 'relay', field: id, x: q.x, z: q.z, yaw: q.yaw, name: `Štafeta, ${run.name}` }; });
/** Where the legs of a run begin and the last one ends. */
export function legsOf(run) { const v0 = run.z0 + 70, len = Math.min(LONG, (Math.min(run.z1, run.area.finish) - 45 - v0) / LEGS); return Array.from({ length: LEGS + 1 }, (_, i) => v0 + i * len); }
const rides = new Map();
/** One ride down each leg by the plainest of riders: metres along the run for every tenth of a second. */
export function rideOf(run) {
  if (rides.has(run.id)) return rides.get(run.id); const lines = legsOf(run), out = [];
  for (let k = 0; k < LEGS; k++) { const p = new Player('ski'), q = run.at(lines[k]), list = []; p.placeAt(q.x, q.z); p.yaw = q.yaw; p.vel.set(Math.sin(q.yaw) * 8, 0, Math.cos(q.yaw) * 8); let v = lines[k];
    for (let i = 0; i < 60 * 90 && v < lines[k + 1]; i++) { if (i % 6 === 0) list.push(v); const t = run.at(v + Math.max(9, p.speed * 0.8)), err = wrapAngle(Math.atan2(t.x - p.pos.x, t.z - p.pos.z) - p.yaw); p.step(1 / 60, { steer: clamp(err * 2.6, -1, 1), fwd: p.speed < 25, back: p.speed > 27, jump: false }); p.events.length = 0; if (p.mode === 'crash') { p.placeAt(p.pos.x, p.pos.z); p.yaw = run.at(v).yaw; } v = Math.max(v + 0.02, run.v(p.pos.x, p.pos.z)); }
    list.push(lines[k + 1]); out.push(list); }
  rides.set(run.id, out); return out;
}
class RelayBot extends Npc {
  constructor(side, n) { super(n === 1 ? 'freestyler' : 'racer'); const T = TEAMS[side]; this.side = side; this.n = n; this.soft = true; this.scale = 1; this.rider.dress(this.p.style, { ...this.rider.look, jacket: T.color, accent: 0xffffff, pattern: 'stripes', head: 'helmet', lid: T.color, lid2: 0xffffff, pack: 'none' }); }
  put(q, vx = 0, vz = 0) { const { p } = this; p.prev.copy(p.pos); const far = Math.hypot(q.x - p.pos.x, q.z - p.pos.z) > 7; const y = p.yaw; p.placeAt(q.x, q.z); if (!far) { p.prev.x = this.px; p.prev.y = this.py; p.prev.z = this.pz; } this.px = p.pos.x; this.py = p.pos.y; this.pz = p.pos.z; p.vel.set(vx, 0, vz); p.yaw = q.yaw; p.yawRate = far ? 0 : clamp(wrapAngle(q.yaw - y) * 60, -2, 2); surfaceNormal(q.x, q.z, p.normal); p.up.copy(p.normal); }
  update() {}
}

export class Relay {
  static title = 'ŠTAFETA'; static how = 'tri dionice, predaj na crti'; static sides = [0, 1, 2]; static size = 3;
  static field(area, at) { return RUNS.includes(area) ? area : area === 'vogel' ? 'konta' : fieldFor(area, at); } static fits(f) { return RUNS.includes(f); }
  constructor(m, at, field) {
    this.m = m; this.run = runById[field]; this.lines = legsOf(this.run); this.ride = rideOf(this.run); const seed = Math.floor(at * 10) % 2147483647, rnd = mulberry32(seed + 3); this.all = seeded(seed, () => this.constructor.sides.flatMap((s) => [0, 1, 2].map((n) => new RelayBot(s, n))));
    this.slow = this.constructor.sides.map(() => Array.from({ length: LEGS }, () => 1.08 + rnd() * 0.2)); this.times = this.constructor.sides.map(() => []); this.bots = this.all; const g = this; this.pack = { get bots() { return g.bots; }, step: (dt) => g.step60(dt), collide: () => false }; this.leg = -1; this.said = -1; this.boost = 0; this.tip = '';
  }
  seats() { return this.list || this.m.roster(); }
  /** Who rides a leg: with one friend in the team he takes the first and the last. */
  runner(side, k) { const l = this.seats().filter((x) => x.side === side), h = l.filter((x) => x.bot === undefined), b = l.filter((x) => x.bot !== undefined); return h.length === 0 ? l[k] : h.length === 1 ? (k === 1 ? b[0] : h[0]) : h[k % h.length]; }
  /** Beginning of a leg, or undefined while nobody has handed over. */
  began(side, k) { return k ? this.times[side][k - 1] : this.at; }
  /** The leg a team is on; 3 when it is home. */
  legOf(side) { return this.times[side].length; }
  spot(side, k, back = 1.5) { const v = this.lines[k] - back, q = this.run.at(v, LANE[side] / this.run.half(v)); return q; }
  ready() {
    for (const b of this.all) b.on = false; for (const s of this.constructor.sides) for (let k = 0; k < LEGS; k++) { const x = this.runner(s, k), b = this.all[s * 3 + k]; b.name = x.name; b.on = x.bot !== undefined; b.leg = k; if (b.on) b.put(this.spot(s, k)); }
    this.bots = this.all.filter((b) => b.on); this.side = (this.seats().find((x) => x.me) || this).side; this.stand(this.mine(0) ?? 0);
  }
  mine(from) { for (let k = from; k < LEGS; k++) if (this.runner(this.side, k)?.me) return k; return undefined; }
  stand(k) { const q = this.spot(this.side, k); this.leg = k; this.m.place(q.x, q.z, q.yaw, 0); this.tip = ''; this.early = false; this.waiting = true; }
  idle() { const key = this.seats().map((x) => x.id).join(); if (key !== this.key) { this.key = key; this.ready(); } }
  begin() { this.ready(); this.m.message('KRENI!', this.runner(this.side, 0).me ? 'voziš prvu dionicu' : `prvi vozi ${this.runner(this.side, 0).name}`, 'good'); }

  /** Metres along the run of a team, and the body that rides for it now. */
  front(side) {
    const k = this.legOf(side); if (k >= LEGS) return { v: this.lines[LEGS], done: this.times[side][LEGS - 1] }; const x = this.runner(side, k), t = this.m.now();
    if (x.bot !== undefined) return { v: this.botAt(side, k, t - this.began(side, k)).v, p: this.all[side * 3 + k].p, x }; const p = this.m.body(x.id); return { v: p ? clamp(this.run.v(p.pos.x, p.pos.z), this.lines[k], this.lines[k + 1]) : this.lines[k], p, x };
  }
  botTime(side, k) { return (this.ride[k].length - 1) * 0.1 * this.slow[side][k]; }
  botAt(side, k, t) { const l = this.ride[k], i = clamp(t / this.slow[side][k] * 10, 0, l.length - 1), a = Math.floor(i), v = l[a] + ((l[a + 1] ?? l[a]) - l[a]) * (i - a), part = clamp((v - this.lines[k]) / 40, 0, 1) * clamp((this.lines[k + 1] - v) / 40, 0, 1); return { v, u: LANE[side] / this.run.half(v) + part * 0.3 * Math.sin((v - this.lines[k]) / 30 + side * 2 + k) }; }
  step60(dt) {
    const t = this.m.now(); if (!this.list) { for (const b of this.bots) b.p.prev.copy(b.p.pos); return; }
    for (const b of this.bots) {
      const s = b.side, k = b.leg, from = this.began(s, k); if (from === undefined) { b.p.prev.copy(b.p.pos); continue; } const n = t - from, long = this.botTime(s, k);
      if (n >= long && this.times[s].length === k) this.hand(s, k, r2(from + long)); if (n > long + 4) { b.p.prev.copy(b.p.pos); b.p.vel.set(0, 0, 0); continue; }
      const at = (n) => { const q = this.botAt(s, k, n), over = Math.max(0, n - long); return this.run.at(q.v + 14 * (1 - Math.exp(-over * 1.2)), q.u + over * 0.05); }, a = at(Math.max(0, n - 0.06)), c = at(n + 0.06), q = at(n), l = Math.hypot(c.x - a.x, c.z - a.z) / 0.12; if (l > 0.5) q.yaw = Math.atan2(c.x - a.x, c.z - a.z); b.put(q, (c.x - a.x) / 0.12, (c.z - a.z) / 0.12);
    }
  }
  /** A leg is over. Told by whoever rode it; the bots' legs everybody knows. */
  hand(side, k, t) {
    const l = this.times[side]; if (l.length !== k || (k && t <= l[k - 1])) return false; l.push(t); const mine = side === this.side, next = k + 1 < LEGS ? this.runner(side, k + 1) : null;
    if (!next) { const place = this.times.filter((x) => x.length === LEGS && x[LEGS - 1] <= t).length; this.m.message(mine ? 'CILJ!' : TEAMS[side].name, `${place}. mjesto · ${(t - this.at).toFixed(1).replace('.', ',')} s`, mine ? 'good' : ''); this.m.sound(0.9, mine ? 1100 : 500); }
    else if (mine) { this.m.message(next.me ? 'TI SI NA REDU!' : 'PREDAJA!', next.me ? this.tip : `vozi ${next.name}`, 'good'); this.m.sound(0.9, 950); if (next.me && this.leg === k + 1) this.go(); }
    return true;
  }
  /** Out of the line, faster after a good handover. */
  go() { this.waiting = false; const p = this.m.player, v = this.boost || 8; p.vel.set(Math.sin(p.yaw) * v, 0, Math.cos(p.yaw) * v); }

  step(dt, keys) {
    const { m } = this, p = m.player, t = m.now(), k = this.leg; if (this.waiting) {
      p.prev.copy(p.pos); p.vel.set(0, 0, 0); if (k === 0) { this.boost = 7; this.go(); return false; } if (this.legOf(this.side) === k) { this.go(); return false; }
      const f = this.front(this.side), d = this.lines[k] - f.v; if (keys.jump && !this.held && !this.tip && this.legOf(this.side) === k - 1 && d < 90) { const sec = d / Math.max(6, f.p?.vel.length() || 15); this.boost = sec < 0.35 ? 14 : sec < 0.8 ? 11 : 5; this.tip = sec < 0.35 ? 'SAVRŠENA PREDAJA' : sec < 0.8 ? 'dobra predaja' : 'prerano'; m.message(this.tip.toUpperCase(), '', this.boost > 10 ? 'good' : 'warn'); } this.held = keys.jump; return true;
    }
    this.held = keys.jump; if (this.legOf(this.side) !== k || p.mode === 'crash') return false; const v = this.run.v(p.pos.x, p.pos.z);
    if (v >= this.lines[k + 1] && v < this.lines[k + 1] + 60) { this.boost = 0; const at = r2(t); if (this.hand(this.side, k, at)) { m.event('h', this.side, k, at); this.rode = t; } }
    return false;
  }
  update(dt) {
    const k = this.legOf(this.side); if (!this.waiting && k > this.leg && k < LEGS && this.m.now() > this.rode + 1.6 && this.m.player.mode !== 'crash') { const n = this.mine(this.leg + 1); if (n !== undefined && n !== this.leg) { this.stand(n); if (this.legOf(this.side) === n) this.go(); } }
    if (this.said !== k && k < LEGS) { this.said = k; }
    if (this.waiting) this.near = this.lines[this.leg] - this.front(this.side).v;
  }
  /** While I wait the camera rides with my team. */
  watch() { if (!this.list || !this.waiting && !(this.rode && this.legOf(this.side) > this.leg && this.legOf(this.side) < LEGS && this.m.now() > this.rode + 1.6)) return null; const f = this.front(this.side), d = this.waiting ? this.lines[this.leg] - f.v : 99; return f.p && !f.x.me && d > 55 ? f.p : null; }
  /** At the line I look back up the run, to see how near my team is. */
  camera() { if (!this.waiting || !this.leg || !(this.near < 58) || this.legOf(this.side) !== this.leg - 1) return null; const v = this.lines[this.leg], u = LANE[this.side] / this.run.half(v), c = this.run.at(v + 8, u + 0.12), l = this.run.at(v - 9, u); return { x: c.x, y: surfaceHeight(c.x, c.z) + 3.1, z: c.z, to: { x: l.x, y: surfaceHeight(l.x, l.z) + 1.2, z: l.z }, yaw: c.yaw + Math.PI, fov: 58 }; }
  get over() { const t = this.m.now(), all = this.times.every((l) => l.length === LEGS), mine = this.times[this.side][LEGS - 1]; return all ? t > Math.max(...this.times.map((l) => l[2])) + 2.5 : (mine && t > mine + 5 && this.constructor.sides.every((s) => this.times[s].length === LEGS || !this.real1(s) || t > mine + 45)) || t > this.at + 420; }
  real1(s) { return this.list.some((x) => x.side === s && x.bot === undefined); }
  /** Teams by time; those still out by how far they got. */
  order() { return this.constructor.sides.map((s) => { const d = this.times[s][LEGS - 1]; return { s, d, e: d ? d - this.at : 1e6 - this.front(s).v }; }).sort((a, b) => a.e - b.e); }
  result() { const l = this.order(), place = l.findIndex((x) => x.s === this.side) + 1, me = l[place - 1]; return { place, size: 3, more: 0, beaten: l.slice(place).reduce((n, q) => n + this.list.filter((x) => x.side === q.s && x.bot === undefined).length, 0), line: me.d ? `${(me.d - this.at).toFixed(1).replace('.', ',')} s` : 'nije stigla', table: l.map((x, i) => `${i + 1}. ${TEAMS[x.s].name}${x.d ? ` ${(x.d - this.at).toFixed(1).replace('.', ',')} s` : ''}`).join(' · ') }; }
  status() { return this.times[this.side].flatMap((t, k) => (this.runner(this.side, k).me ? [this.side, k, t] : [])); }
  take(id, s) { for (let i = 0; i + 2 < s.length; i += 3) this.hear(id, s[i], s[i + 1], s[i + 2]); }
  hear(id, side, k, t) { if (this.times[side] && Number.isInteger(k) && k >= 0 && k < LEGS && Number.isFinite(t) && t > this.at && t < this.m.now() + 2 && this.runner(side, k)?.id === id) this.hand(side, k, t); }
  happen(id, e) { if (e[0] === 'h') this.hear(id, e[1], e[2], e[3]); }
  /** Somebody left: a bot rides on for him. */
  lost(id) { const x = this.list?.find((x) => x.id === id); if (!x) return; x.id = `b${x.side}9`; x.bot = 9; for (let k = this.legOf(x.side); k < LEGS; k++) { const b = this.all[x.side * 3 + k], r = this.runner(x.side, k); if (r.bot !== undefined && !b.on) { b.on = true; b.leg = k; b.name = r.name; b.put(this.spot(x.side, k)); } } this.bots = this.all.filter((b) => b.on); }
  text() {
    const l = this.order(), t = this.m.now() - this.at, k = this.legOf(this.side); return [`${Relay.title} · ${this.run.name}`, `${t.toFixed(1).replace('.', ',')} s · ${k < LEGS ? `${k + 1}. dionica: ${this.runner(this.side, k).me ? 'ti' : this.runner(this.side, k).name}` : 'u cilju'}`, ...l.map((x, i) => `${i + 1}. ${TEAMS[x.s].name}${x.d ? '' : i ? ` ${Math.round(this.front(l[0].s).v - this.front(x.s).v)} m` : ''}`)].join('\n');
  }
  help(touch) { return this.waiting && this.leg && this.legOf(this.side) === this.leg - 1 && this.near < 90 ? (this.tip ? '' : `${touch ? 'Skok kad stigne do crte' : 'Space: kad stigne do crte'} · ${Math.max(0, Math.round(this.near))} m`) : ''; }
  marks() { return this.constructor.sides.map((s) => ({ f: this.front(s), s })).filter(({ f }) => f.p && !f.x.me).map(({ f, s }) => ({ x: f.p.pos.x, z: f.p.pos.z, name: TEAMS[s].name, event: true })); }
  end() {}
}
