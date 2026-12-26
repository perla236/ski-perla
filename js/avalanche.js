// Avalanches: how dangerous it is today, a slope that breaks loose under you, being carried and buried, and the search for whoever lies under the snow.
// Whose computer sets one off tells the others when and where; from then on every computer works out the same avalanche by itself. No page here.
import { PATHS, half, nearPath, spot } from './avaline.js';
import { areas, areaAt, clamp, getTerrainHeight, mulberry32, surfaceHeight } from './world.js';
import { kindOf } from './sky.js';

export const COLORS = [0, 0x7ac943, 0xffd21f, 0xff9a1f, 0xe3202c, 0x7a1020];
export const RELOAD = 600, TAIL = 52, HEAD = 23, AIR = 70, DIG = 3.4, HEARD = 80; // seconds until there is new snow on a slope; metres of moving snow behind the front, and between the crack and whoever caused it; seconds of air; seconds of digging; how far a transceiver hears
const SLOT = 240, STEP = 0.1, FEE = 30, PAY = [0, 40, 70, 110, 160, 220], flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), num = (n, a, b) => Number.isFinite(n) && n >= a && n <= b;

/** Danger 1..5 on a mountain: fresh snow of the last half hour and what the wind has carried there. The same for a whole room. */
export function dangerAt(area, now) {
  const slot = Math.floor(now / SLOT), k = clamp((now - slot * SLOT) / 90, 0, 1); let fresh = 0; for (let i = 0; i < 9; i++) if (kindOf(slot - i) === 'snow') fresh += 0.8 ** i * (i ? 1 : k);
  const v = fresh + mulberry32(Math.floor(slot / 5) * 31 + area * 977 + 7)() * 1.3; return v < 0.75 ? 1 : v < 1.5 ? 2 : v < 2.3 ? 3 : v < 3.3 ? 4 : 5;
}
const areaOf = (p) => areas.findIndex((a) => a.id === p.area), nearestArea = (pos) => areas.indexOf(areaAt(pos.x, pos.z));

const runs = new Map();
/** Where the front is, for every tenth of a second: it follows the slope and comes to rest at the end. */
function tableOf(p, s0) {
  const key = `${p.n} ${s0}`; if (runs.has(key)) return runs.get(key); const h = []; for (let s = 0; s <= p.L; s += 5) { const q = spot(p, s); h.push(getTerrainHeight(q.x, q.z)); }
  const fall = (s) => { const i = clamp(Math.round(s / 5), 0, h.length - 1), a = Math.max(0, i - 3), b = Math.min(h.length - 1, i + 5); return (h[a] - h[b]) / ((b - a) * 5); };
  const at = [s0], speed = [0]; let s = s0, v = 0; while (at.length < 900) { const left = p.L - s, top = Math.min(Math.sqrt(Math.max(0, fall(s)) * 9.81 / 0.0080), 28), want = left < 60 ? Math.min(top, Math.max(7.5, top) * left / 60) : Math.max(7.5, top); v += clamp(want - v, -7 * STEP, 5 * STEP); if (left < 2 || (left < 60 && v < 0.6)) break; s += v * STEP; at.push(s); speed.push(v); }
  const t = { at, speed, end: (at.length - 1) * STEP, stop: s }; runs.set(key, t); if (runs.size > 40) runs.delete(runs.keys().next().value); return t;
}
/** Metres between whoever caused it and the crack: more where the ground ahead is gentle and one gets away slowly. */
export function headAt(p, s) { const a = spot(p, s), b = spot(p, Math.min(p.L, s + 60)); return HEAD + clamp((0.4 - (getTerrainHeight(a.x, a.z) - getTerrainHeight(b.x, b.z)) / 60) * 130, 0, 20); }
/** One avalanche: slope n, broke loose at t0, the crack s0 metres down. */
export class Slide {
  constructor(n, t0, s0, by = '') {
    this.p = PATHS[n]; this.t0 = t0; this.s0 = s0; this.by = by; this.table = tableOf(this.p, s0); this.end = this.table.end; const rnd = mulberry32(Math.floor(t0 * 10) % 2147483647 + n * 101);
    // Now and then somebody else was on the slope.
    const w = (rnd() * 2 - 1) * 15, s = this.table.stop - 9 - rnd() * 30; this.npc = rnd() < 0.45 ? { key: `n${n}`, npc: this, ...spot(this.p, s, w), seed: 1 + Math.floor(rnd() * 1e6), found: false } : null; this.told = false;
  }
  front(t) { const { at } = this.table, i = clamp((t - this.t0) / STEP, 0, at.length - 1), a = Math.floor(i); return at[a] + ((at[a + 1] ?? at[a]) - at[a]) * (i - a); }
  speed(t) { const { speed } = this.table, i = Math.round((t - this.t0) / STEP); return i < 0 || i >= speed.length ? 0 : speed[i]; }
  /** Still moving. */
  live(t) { return t >= this.t0 && t < this.t0 + this.end; }
}
/** What somebody else says about an avalanche, checked, or null. */
export function hearSlide(m, now) { return Number.isInteger(m.n) && PATHS[m.n] && Number.isInteger(m.s) && num(m.s, 0, PATHS[m.n].L * 0.6) && num(m.t, now - RELOAD, now + 3) ? new Slide(m.n, m.t, m.s) : null; }

export class Avalanches {
  /** ctx: { player, net, now(), calm(): nothing else is going on, free(): nor am I in or under anything that drives or flies, room(): real players near enough to help, nick(), message, say, sound(v, f), beep(k), rumble(0..1), gain(pay), note(what), airbag(): '' none, 'full' or 'empty', spend(), refill(): paid, hurt(n), crash(), bury(x, z), out(x, z), late(), puff(x, z), friends(): [{ id, nick, pos, under }], dugOut(id), call(): a buried patient of the ski patrol } */
  constructor(ctx) { Object.assign(this, ctx); this.slides = new Map(); this.stress = 0; this.warned = 0; this.here = {}; this.held = null; this.under = null; this.bag = 0; this.dig = null; this.near = null; this.wait = 0; this.run = null; this.beat = 0; this.dogs = new Map(); this.told = false; this.zone = null; this.gap = null; this.loud = 0; }
  level(n = nearestArea(this.player.pos)) { return dangerAt(n, this.now()); }
  slideOn(p) { const q = this.slides.get(p.n); return q && this.now() < q.t0 + RELOAD ? q : null; }
  /** The snow has me: carried along, or under it. */
  get caught() { return !!(this.held || this.under); }

  /** Breaks a slope loose. */
  start(n, s0, t0 = this.now()) {
    const s = Math.round(clamp(s0, 0, PATHS[n].L * 0.55)), t = Math.round(t0 * 10) / 10, q = new Slide(n, t, s, this.nick()); this.slides.set(n, q); this.run = { slide: q, close: 1e9, level: dangerAt(areaOf(q.p), t) }; this.net.tell({ k: 'av', n, t, s }); return q;
  }
  /** Standing or riding on a loaded slope wears it out. */
  load(dt) {
    const { player: p } = this, at = nearPath(p.pos.x, p.pos.z, this.here), on = at && at.s > 0 && at.s < at.p.L && Math.abs(at.w) < half(at.p, at.s) && this.free() && ['ground', 'air', 'walk'].includes(p.mode) && !p.inside;
    if (!on) { if (this.zone && !at) this.zone = null; this.stress = Math.max(0, this.stress - dt * 0.08); this.warned = 0; return; }
    const { p: path } = at, slid = this.slideOn(path), level = dangerAt(areaOf(path), this.now());
    if (this.zone !== path) { this.zone = path; this.stress = 0; if (!slid || !slid.live(this.now())) this.message(slid ? 'MIRNA PADINA' : `OPASNOST ${level} OD 5`, slid ? 'lavina je već pala' : ['', 'mala, snijeg je čvrst', 'umjerena, ne zadržavaj se', 'znatna, lavina je moguća', 'velika, lavina je vjerojatna', 'vrlo velika, bolje se vrati'][level], slid || level < 3 ? '' : 'warn'); }
    if (slid || at.s > path.up || p.mode === 'air') return;
    const rate = [0, 0, 0.026, 0.075, 0.15, 0.3][level], firm = p.mode === 'walk' ? 0.6 : 0.7 + 0.5 * Math.min(1, p.speed / 16) + 0.5 * Math.min(1, Math.abs(p.yawRate || 0)); this.stress += rate * firm * dt;
    this.crack(at);
  }
  /** A landing on it, hard: 0..1. */
  land(hard) { const at = this.here; if (this.zone && at.p === this.zone && at.s < at.p.up && !this.slideOn(at.p) && this.free()) { this.stress += [0, 0, 0.12, 0.25, 0.4, 0.6][dangerAt(areaOf(at.p), this.now())] * (0.4 + hard); } }
  crack(at) {
    const t = this.now(); if (this.stress > 0.62 && !this.warned) { this.warned = t; this.message('WHUMPF!', 'snijeg puca, makni se u stranu', 'bad'); this.sound(1.1, 48); this.rumble(0.5); }
    if (this.stress > 1 && this.warned && t - this.warned > 1.3) { this.stress = 0; this.warned = 0; this.start(at.p.n, at.s - headAt(at.p, at.s)); this.message('LAVINA!', this.airbag() === 'full' ? 'bježi u stranu ili povuci jastuk' : 'bježi u stranu', 'bad'); this.sound(1.3, 60); this.say('Lavina! Bježi u stranu ili ravno dolje.'); }
  }

  update(dt) {
    const t = this.now(), { player: p } = this; if (this.under && p.mode !== 'crash') this.free1(''); if (this.held && p.mode !== 'crash') { this.held = null; }
    for (const [n, s] of this.slides) if (t > s.t0 + RELOAD) this.slides.delete(n);
    this.bag = Math.max(0, this.bag - dt); this.load(dt); let loud = 0; this.gap = null;
    for (const s of this.slides.values()) {
      if (t > s.t0 + s.end + 160) { if (s.npc && !s.npc.found) s.npc.found = true; continue; }
      if (!s.live(t)) { if (!s.told && t > s.t0 + s.end) this.rest(s); continue; }
      const f = s.front(t), q = spot(s.p, f), d = flat(q, p.pos); loud = Math.max(loud, (1 - d / 420) * Math.min(1, 0.25 + s.speed(t) / 18)); this.meet(s, f, t);
    }
    this.loud = loud; if (loud > 0.45 && (this.beat -= dt) < 0) { this.beat = 0.26; this.rumble((loud - 0.45) * 1.7); }
    if (this.under) this.breathe(dt); else this.search(dt);
  }
  /** Has the snow reached me, or am I out of its way? */
  meet(s, f, t) {
    const { player: p } = this, at = nearPath(p.pos.x, p.pos.z, NEAR), r = this.run?.slide === s ? this.run : null, on = at?.p === s.p, side = on ? Math.abs(at.w) - half(s.p, at.s) : 99, gap = on ? at.s - f : 1e9;
    if (this.held) return; const high = p.pos.y - surfaceHeight(p.pos.x, p.pos.z), can = ['ground', 'air', 'walk', 'crash'].includes(p.mode) && !p.inside && high < 1.7 && this.free();
    if (on && side < 6 && gap > 0) this.gap = gap; if (r && on && side < 0) { r.close = Math.min(r.close, Math.max(0, gap)); r.in = true; }
    if (can && on && side < 0 && gap < 0.5 && gap > -TAIL && s.speed(t) > 2.5) { this.take(s); return; }
    if (r && !r.done && r.in && (!on || side > 5) && t > s.t0 + 0.8 && p.mode !== 'crash') this.escape(r);
  }
  escape(r) { r.done = true; const money = PAY[r.level] + (r.close < 12 ? 40 : 0); this.gain({ money, xp: Math.round(money * 0.9) + 20 }); this.message('POBJEGAO SI LAVINI!', r.close < 200 ? `najbliže ${Math.round(r.close)} m · +${money} €` : `+${money} €`, 'good'); this.sound(0.8, 1100); this.note('slides'); }
  take(s) {
    this.held = { slide: s, time: 0 }; if (this.run) this.run.done = true; this.crash(); this.sound(1.2, 90); this.hurt(this.bag > 0 ? 6 : 14);
    this.message('ZAHVATILA TE LAVINA!', this.bag > 0 ? 'jastuk te drži na površini' : this.airbag() === 'full' ? 'povuci jastuk!' : '', 'bad');
  }
  /** Pulls the airbag. */
  get canPull() { return this.airbag() === 'full' && !this.bag && (!!this.held || (this.gap !== null && this.gap < 45 && !this.under)); }
  pull() { if (!this.canPull) return false; this.bag = 40; this.spend(); this.sound(1, 700); this.sound(0.7, 220); this.message('JASTUK JE OTVOREN', 'ostaješ na površini', 'good'); this.net.tell({ k: 'ab' }); return true; }

  /** The snow carries the falling body along. body: p and old, as in ragdoll.js. */
  push(body, dt) {
    const h = this.held, t = this.now(), { slide: s } = h, v = s.speed(t); h.time += dt; const c = body.p.pelvis, at = nearPath(c.x, c.z, NEAR), u = at?.p === s.p ? clamp(at.s, 0, s.p.L) : 0, yaw = s.p.yaw[Math.round(u)], behind = at?.p === s.p ? s.front(t) - at.s : 0, go = v * clamp(1.02 - behind / 90, 0.35, 0.95), sx = Math.sin(yaw), cx = Math.cos(yaw), w = at?.p === s.p ? at.w : 0, k = 1 - Math.exp(-5 * dt), lift = this.bag > 0 ? 0.55 : 0.12;
    for (const id in body.p) {
      const p = body.p[id], o = body.old[id], n = p.x * 1.7 + p.z * 1.3 + t * 7, vx = (p.x - o.x) / dt, vy = (p.y - o.y) / dt, vz = (p.z - o.z) / dt, tx = sx * go - cx * w * 0.12 + Math.sin(n) * go * 0.22, tz = cx * go + sx * w * 0.12 + Math.cos(n * 1.3) * go * 0.22, g = surfaceHeight(p.x, p.z) + lift, ty = (g - p.y) * 3 + Math.sin(n * 0.9 + p.y) * go * 0.16;
      o.x = p.x - (vx + (tx - vx) * k) * dt; o.z = p.z - (vz + (tz - vz) * k) * dt; if (p.y < g + 0.5) o.y = p.y - (vy + (ty - vy) * k) * dt;
    }
    if (h.time > 1.2 && (v < 1.6 || behind > TAIL + 12)) { this.held = null; if (this.bag > 0) { this.message('JASTUK TE SPASIO!', 'ostao si na površini', 'good'); this.sound(0.8, 1000); this.gain({ money: 0, xp: 60 }); } else this.sink(c.x, c.z); return false; } return true;
  }
  sink(x, z) {
    this.under = { x, z, air: AIR, free: 0, tap: false, half: false }; this.hurt(12); this.bury(x, z); this.message('ZATRPAN SI!', this.room() ? 'ekipa te traži, i ti kopaj' : 'kopaj prema gore', 'bad'); this.net.tell(this.state); this.say(this.room() ? 'Zatrpan si. Ekipa na uređaju čuje gdje si.' : 'Zatrpan si. Kopaj prema gore.');
  }
  /** Digging from below: every push of the button counts, less when friends are near who can help. */
  struggle(keys) { const u = this.under; if (keys.jump && !u.tap) { u.free += this.room() ? 0.012 : 0.02; this.sound(0.25, 160 + 80 * Math.random()); this.puff(u.x, u.z, 3); } u.tap = !!keys.jump; if (u.free >= 1) this.free1('self'); }
  breathe(dt) {
    const u = this.under; u.air -= dt; u.free = Math.max(0, u.free - dt * 0.012); if ((u.lung = (u.lung || 0) - dt) < 0) { u.lung = 1.1 + 1.3 * u.air / AIR; this.sound(0.22, 90); } const call = this.callOf({ key: 'me', x: u.x, z: u.z }); if (call.dug) { this.free1('dog'); return; }
    if (u.air <= 0) { this.under = null; this.dogs.delete('me'); this.net.tell(this.state); this.late(); }
  }
  /** Out again. by: 'self', 'dog', the nickname of who dug, or '' when something else led out. */
  free1(by) {
    const u = this.under; if (!u) return; this.under = null; this.dogs.delete('me'); this.net.tell(this.state); if (!by) return; this.out(u.x, u.z); this.sound(0.8, 900); this.puff(u.x, u.z, 40);
    this.message(by === 'self' ? 'ISKOPAO SI SE!' : by === 'dog' ? 'PAS TE ISKOPAO!' : 'ISKOPAN SI!', by === 'self' ? 'sam, bez ičije pomoći' : by === 'dog' ? 'dobar pas!' : `spasio te ${by}`, 'good');
  }

  // ---- Looking for whoever lies under the snow
  /** An avalanche has come to rest: is anybody under it? */
  rest(s) { s.told = true; if (this.caught) return; if (s.npc && !s.npc.found && flat(s.npc, this.player.pos) < 900 && this.free()) { this.message('NETKO JE ZATRPAN!', 'uređaj čuje signal, traži ga', 'warn'); this.say(`Lavina, ${s.p.name}: netko je ostao pod snijegom. Prati uređaj.`); this.sound(0.7, 980); } }
  /** Everybody under the snow: { key, x, z, nick }. */
  sources() {
    const t = this.now(), l = this.friends().filter((f) => f.under).map((f) => ({ key: f.id, id: f.id, nick: f.nick, x: f.under.x, z: f.under.z })); for (const s of this.slides.values()) if (s.npc && !s.npc.found && t > s.t0 + s.end) l.push(s.npc); const c = this.call(); if (c?.buried) l.push({ key: 'sos', patrol: c, x: c.x, z: c.z }); return l;
  }
  search(dt) {
    const { player: p } = this; this.near = null; const open = this.calm() && !p.inside && !this.held && ['ground', 'air', 'walk', 'drive'].includes(p.mode) && p.pos.y - surfaceHeight(p.pos.x, p.pos.z) < 12, l = this.sources();
    for (const k of this.dogs.keys()) if (k !== 'me' && !l.some((o) => o.key === k)) this.dogs.delete(k); if (!open) { this.dig = null; return; }
    let best = null, near = HEARD; for (const o of l) { const d = flat(o, p.pos); if (d < near) { near = d; best = o; } }
    for (const o of l) if (this.dogs.get(o.key)?.dug) { this.found(o, 'dog'); return; }
    if (!best) { this.dig = null; return; } this.near = { o: best, d: Math.hypot(near, 0.9), dx: best.x - p.pos.x, dz: best.z - p.pos.z };
    if ((this.wait -= dt) < 0) { const k = 1 - near / HEARD; this.wait = 0.09 + 1.1 * (near / HEARD) ** 0.8; this.beep(k); }
    if (this.dig) { if (this.dig.key !== best.key || near > 2.6 || p.speed > 1.5 || p.mode === 'drive') { this.dig = null; return; } const was = this.dig.left; this.dig.left -= dt; if (Math.floor(was * 3) !== Math.floor(this.dig.left * 3)) { this.puff(best.x, best.z, 12); this.sound(0.35, 190 + 60 * Math.random()); } if (this.dig.left <= 0) this.found(best, 'me'); }
  }
  get canDig() { const { near: n, player: p } = this; return !!n && !this.dig && n.d < 2.3 && p.speed < 1.5 && ['ground', 'walk'].includes(p.mode); }
  shovel() { if (!this.canDig) return false; this.dig = { key: this.near.o.key, left: DIG }; this.kneel?.(); return true; }
  found(o, by) {
    this.dig = null; this.dogs.delete(o.key); if (o.patrol) { o.patrol.dug = o.patrol.mine = true; return; }
    const pay = o.npc ? { money: 150, xp: 160 } : { money: 180, xp: 220 }; if (o.npc) { if (o.found) return; o.found = true; o.up = this.now(); this.net.tell({ k: 'an', n: o.npc.p.n, t: o.npc.t0 }); } else { this.net.tell({ k: 'ad', to: o.id }); this.dugOut(o.id); }
    this.gain(pay); this.note('dug', by === 'dog'); this.puff(o.x, o.z, 50); this.sound(0.9, 1050); this.message(by === 'dog' ? 'PAS GA JE ISKOPAO!' : 'ISKOPAN!', o.nick ? `${o.nick} · +${pay.money} €` : `živ i zdrav · +${pay.money} €`, 'good'); this.near = null;
  }
  /** What the dog hears about somebody under the snow, like a call of the ski patrol. */
  callOf(o) { let c = this.dogs.get(o.key); if (!c) this.dogs.set(o.key, (c = { stage: 'go', buried: true, x: o.x, z: o.z, yaw: 0, area: { x: o.x, z: o.z } })); return c; }
  /** Whom my dog should dig out now, or null. */
  get scent() { if (this.under) return this.callOf({ key: 'me', ...this.under }); const n = this.near; return n && !n.o.patrol ? this.callOf(n.o) : null; }

  /** What G and E do here, or ''. */
  get hint() { return this.canPull ? 'E: povuci zračni jastuk' : this.under ? '' : this.canDig ? 'E: kopaj' : this.dig ? 'kopaš, ostani na mjestu' : ''; }
  act() { return this.pull() || this.shovel(); }
  text() {
    if (this.under) return `ZATRPAN · zraka za ${Math.ceil(this.under.air)} s\niskopano ${Math.round(this.under.free * 100)} %`; const n = this.near; if (this.gap !== null && this.gap < 200) return `LAVINA · ${Math.round(this.gap)} m iza tebe`;
    return !n ? '' : n.o.nick ? `LAVINSKI UREĐAJ · ${n.o.nick}` : 'LAVINSKI UREĐAJ · zatrpani skijaš';
  }
  marks() { return this.sources().filter((o) => !o.patrol).map((o) => ({ x: Math.round(o.x / 30) * 30, z: Math.round(o.z / 30) * 30, name: o.nick ? `zatrpan: ${o.nick}` : 'mjesto lavine', event: true })); }
  /** At a shop, a hut or the patrol: a new cartridge. */
  service() { if (this.airbag() === 'empty' && this.refill(FEE)) this.message('JASTUK NAPUNJEN', `nova patrona · −${FEE} €`, 'good'); }

  // ---- The others
  get state() { const u = this.under; return u ? { k: 'au', x: Math.round(u.x * 10) / 10, z: Math.round(u.z * 10) / 10 } : { k: 'au' }; }
  /** For one who has just come. */
  tell(only) { for (const s of this.slides.values()) { this.net.tell({ k: 'av', n: s.p.n, t: s.t0, s: s.s0 }, only); if (s.npc?.found) this.net.tell({ k: 'an', n: s.p.n, t: s.t0 }, only); } if (this.under) this.net.tell(this.state, only); }
  /** f: that friend as friends() gives them. */
  hear(peer, m, f) {
    if (m.k === 'av') {
      const s = hearSlide(m, this.now()); if (!s) return; const was = this.slides.get(m.n); if (was && this.now() < was.t0 + RELOAD && was.t0 <= s.t0) return; this.slides.set(m.n, s); s.by = peer.nick; const old = this.now() > s.t0 + s.end; s.told = old; // the first one counts
      if (!old && this.free() && flat(spot(s.p, s.s0), this.player.pos) < 1200) { this.message('LAVINA!', `${s.p.name} · ${peer.nick}`, 'warn'); this.run = { slide: s, close: 1e9, level: dangerAt(areaOf(s.p), s.t0) }; }
    } else if (m.k === 'an') { const s = this.slides.get(m.n); if (s?.npc && !s.npc.found && Math.abs(s.t0 - m.t) < 0.2) { s.npc.found = true; s.npc.up = this.now(); this.say(`${peer.nick}: zatrpani skijaš je iskopan.`); } }
    else if (m.k === 'ad') { if (this.under && m.to === this.net.id && f && flat(f.pos, this.under) < 95) this.free1(peer.nick); }
  }
}
const NEAR = {};
/** Where somebody else says they lie under the snow, checked: a place, null for out again, undefined for nonsense. */
export const hearUnder = (m) => (m.x === undefined && m.z === undefined ? null : num(m.x, -3200, 3200) && num(m.z, -1700, 8100) && nearPath(m.x, m.z, {}) ? { x: m.x, z: m.z } : undefined);
