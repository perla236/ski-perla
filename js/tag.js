// Tag on skis: one hunts, whoever is touched hunts next, the least time as the hunter wins. The field of play slides down a run,
// so nobody can simply ride away. Everybody in it follows the same list of touches; one computer rides the bots for all.
import { Npc, seeded } from './crowd.js';
import { wrapAngle } from './physics.js';
import { WORLD, clamp, mulberry32, runById, surfaceNormal } from './world.js';
import { BEATEN_PAY } from './economy.js';
import { Timeline } from './net.js';

export const TAG = { name: 'LOVICE', how: 'tko najkraće lovi, pobjeđuje' };
export const LENGTH = 150, PACE = 11.5, REACH = 75, SIZE = 5, MOST = 8, READY = 5, TOUCH = 2.3, SAFE = 2.5, BACK = 6; // seconds; m/s; metres either way; at least and at most riders; metres; seconds until the new hunter may touch, and touch back
const PAY = [230, 150, 100, 70, 50, 45, 40, 35], RATE = 125, ROW = 8, SILENT = 1800, MODES = ['ground', 'air', 'crash'];
/** Long runs without moguls and jumps. */
export const FIELDS = ['graziani', 'poljice', 'trnovo', 'partizan', 'ogorjelica2', 'gospinca', 'kriska', 'krzisce2', 'carnia', 'leitern', 'talabfahrt', 'gipfel'];
const NAMES = ['Kika', 'Brzi Gonzo', 'Baka Mara', 'Medo', 'Turbo Tin', 'Vjeverica', 'Stipe', 'Lavina'], same = (a, b) => Math.abs(a - b) < 0.02;
const r2 = (v) => Math.round(v * 100) / 100;

export const tagPay = (place, beaten = 0) => { const money = (PAY[place - 1] ?? 35) + beaten * BEATEN_PAY; return { money, xp: Math.round(money * 0.8) + 40 }; };
/** The run for a match: on this mountain if it has one. */
export function fieldFor(area, at) { const here = FIELDS.filter((id) => runById[id].area.id === area), l = here.length ? here : FIELDS; return l[Math.floor(mulberry32(Math.floor(at * 10) % 2147483647)() * l.length)]; }

class TagBot extends Npc {
  constructor(n) { super('carver'); this.n = n; this.id = 'bot' + n; this.style0 = this.lane; this.keen = 0.88 + ((n * 5) % 4) * 0.05; this.prey = null; this.think0 = 0; }
  ride(dt, tag, crowd, player) {
    const { p } = this, { run } = tag.match, c = tag.centre, near = Math.hypot(p.pos.x - player.pos.x, p.pos.z - player.pos.z) < 160;
    if (this.down) { super.update(dt, crowd, player, near); if (!this.down) p.events.length = 0; return; }
    const v = run.v(p.pos.x, p.pos.z), u = (o) => run.area.u(o.x, o.z) - run.x(run.v(o.x, o.z)), off = u(p.pos), half = run.half(v) - 4, input = { steer: 0, fwd: false, back: false, jump: false };
    if (Math.abs(v - c) > REACH + 25 || Math.abs(off) > half + 25) { this.put(run, c - 40, clamp(off / (half + 4), -0.6, 0.6), 11); return; }
    if (p.mode !== 'air' && this.rider.blend >= 1) {
      let tv, to, want; const others = tag.bodies().filter((o) => o.id !== this.id);
      if (tag.it === this.id) { // after the easiest one, and stay on that one for a while
        if ((this.think0 -= dt) < 0 || !others.some((o) => o.id === this.prey)) { this.think0 = 2.5; const cost = (o) => { const w = run.v(o.p.pos.x, o.p.pos.z) - v; return Math.hypot(o.p.pos.x - p.pos.x, o.p.pos.z - p.pos.z) + (w < 0 ? 30 : 0) + (o.p.mode === 'crash' ? 40 : 0) + (tag.barred(o.id) ? 500 : 0); }; this.prey = others.sort((a, b) => cost(a) - cost(b))[0]?.id; }
        const o = others.find((o) => o.id === this.prey), q = o ? o.p.pos : p.pos, ahead = o ? run.v(q.x, q.z) - v : 10, lead = clamp(ahead / 16, 0.05, 0.8); tv = Math.max(v + 5, v + ahead + (o ? o.p.vel.length() * lead : 0)); to = o ? u({ x: q.x + o.p.vel.x * lead, z: q.z + o.p.vel.z * lead }) : 0;
        want = ahead < 0 ? 5 : clamp((o ? o.p.vel.length() : 11) + ahead * 0.5, 8, 22 * this.keen); if (tag.fresh) want = Math.min(want, 9);
      } else {
        const h = others.find((o) => o.id === tag.it), q = h?.p.pos, dv = q ? v - run.v(q.x, q.z) : 99, du = q ? off - u(q) : 99, close = Math.hypot(dv, du);
        to = (this.style0 * 1.5 + 0.45 * Math.sin(v / 60 + this.phase)) * half; want = PACE + clamp((c + 18 * Math.sin(this.phase + v / 200) - v) * 0.2, -5, 6);
        if (close < (Math.sin(tag.now() * 0.7 + this.phase) > -0.2 ? 15 : 5)) { // away from the hunter, but not into the trees
          const side = Math.sign(du) || 1, room = side > 0 ? half - off : off + half; to = off + side * Math.min(9, room); if (room < 5 && dv > 2) to = off - side * 10; want += dv > 0 ? 2.5 : -5;
        }
        tv = v + Math.max(9, p.speed * 0.8);
      }
      to = clamp(to, -half, half); const ahead = Math.min(tv, v + Math.max(8, p.speed * 0.8)), k = clamp((ahead - v) / Math.max(1, tv - v), 0.25, 1), t = run.at(ahead, 0), side = off + (to - off) * k;
      const err = wrapAngle(Math.atan2(t.x + Math.cos(run.area.yaw) * side - p.pos.x, t.z - Math.sin(run.area.yaw) * side - p.pos.z) - p.yaw);
      input.steer = clamp(err * 2.6, -1, 1); if (p.speed > want * 1.06) input.back = true; else if (p.speed < want) input.fwd = true;
    } else input.back = p.mode !== 'air';
    p.step(dt, input); for (const e of p.events) if (e.type === 'land') this.rider.landDip = 0.2; if (!this.down) p.events.length = 0;
  }
  put(run, v, side, speed = 0) { const q = run.at(v, side), { p } = this; p.placeAt(q.x, q.z); p.yaw = q.yaw; p.vel.set(Math.sin(q.yaw) * speed, 0, Math.cos(q.yaw) * speed); p.events.length = 0; this.ragdoll = null; this.fallen = 0; this.rider.reset(); }
  follow(now, crowd, player, dt) {
    const s = this.line?.at(now), { p } = this; if (!s) return; const n = s.n; p.prev.copy(p.pos);
    if (s.mode === 'crash') { if (!this.fell) { this.fell = true; p.pos.set(n[0], n[1], n[2]); p.vel.set(n[3], n[4], n[5]); p.mode = 'crash'; this.fallen = 0; } if (this.down) super.update(dt, crowd, player, Math.hypot(p.pos.x - player.pos.x, p.pos.z - player.pos.z) < 160); return; }
    if (this.fell) { this.fell = false; if (this.ragdoll) this.rider.endCrash(); this.ragdoll = null; this.fallen = 0; }
    p.mode = s.mode; p.pos.set(n[0], n[1], n[2]); p.vel.set(n[3], n[4], n[5]); p.yaw = n[9]; surfaceNormal(n[0], n[2], p.normal); p.up.copy(p.normal); p.airTime = s.mode === 'air' ? p.airTime + dt : 0;
    if (Math.hypot(p.pos.x - p.prev.x, p.pos.z - p.prev.z) > 6) p.prev.copy(p.pos);
  }
}

/** The bots, drawn and stepped by the crowd. */
class Show {
  constructor(tag) { this.tag = tag; this.all = []; this.bots = []; }
  collide() { return false; }
  step(dt, crowd, player) {
    const { tag } = this, m = tag.match; if (!m) { this.bots = []; return; }
    this.bots = tag.standing.filter((x) => x.bot !== undefined).map((x) => m.bots[x.bot]);
    const held = tag.now() < m.at, now = performance.now();
    for (const b of this.bots) if (held) b.p.prev.copy(b.p.pos); else if (tag.leading) b.ride(dt, tag, crowd, player); else b.follow(now, crowd, player, dt);
  }
}

export class Tag {
  /** ctx: { player, net, now(), nick(), area(), touch(), friends(): [{ id, p }], message(big, small, kind), say(text), gain(pay), sound(volume, pitch), place(x, z, yaw, speed), started(), done(place, size) } */
  constructor(ctx) { Object.assign(this, ctx); this.match = null; this.invite = null; this.known = new Map(); this.show = new Show(this); }
  get on() { return !!this.match; }
  get id() { return this.net.id; }
  get holding() { return !!this.match && this.now() < this.match.at; }
  get live() { const m = this.match, t = this.now(); return !!m && t >= m.at && t < m.at + LENGTH; }
  /** Middle of the field, along the run. */
  get centre() { const m = this.match; return m.v0 + PACE * clamp(this.now() - m.at, 0, LENGTH); }

  start() {
    if (this.on) return; const at = Math.round((this.now() + (this.net.list.length ? 20 : 6)) * 100) / 100, run = fieldFor(this.area(), at);
    this.net.tell({ k: 'lu', at, r: run }); this.enter(at, run);
  }
  enter(at, id) {
    this.started(); const run = runById[id], m = this.match = { at, run, v0: run.z0 + 110, real: new Map(this.known.get(at)), list: null, log: [], out: new Map(), away: 0, side: null, lamp: 0, wait: 0, heard: new Map(), sent: 0, told: 0, warned: 0 };
    m.bots = seeded(Math.floor(at * 10) % 2147483647, () => Array.from({ length: SIZE - 1 }, (_, i) => new TagBot(i))); this.invite = null; this.net.tell({ k: 'lj', at });
    this.message(TAG.name, TAG.how, 'good'); this.sound(0.6, 800); this.line();
  }
  join() { const i = this.invite; if (i && this.now() < i.at - 0.8) this.enter(i.at, i.run); }
  leave(note) { const m = this.match; if (!m) return; this.match = null; this.net.tell({ k: 'lq', at: m.at }); if (note) this.message(TAG.name, note, 'warn'); }

  /** Everybody in it, in the same order on every computer. */
  roster() {
    const m = this.match, real = [[this.id, this.nick()], ...m.real].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([id, name]) => ({ id, name, me: id === this.id })), n = Math.max(0, SIZE - real.length), first = Math.floor(m.at) % NAMES.length;
    return [...real, ...Array.from({ length: n }, (_, i) => ({ id: 'bot' + i, bot: i, name: NAMES[(first + i * 3) % NAMES.length] }))];
  }
  get standing() { return this.match.list || this.roster(); }
  nameOf(id) { return this.standing.find((x) => x.id === id)?.name || ''; }
  first() { const l = this.standing; return l[Math.floor(this.match.at) % l.length].id; }
  /** Who hunts now, and for how long already. */
  get last() { const { log } = this.match; return log.length ? log.at(-1) : { n: 0, id: this.first(), t: this.match.at, from: null }; }
  get it() { return this.last.id; }
  get fresh() { return this.now() - this.last.t < SAFE; }
  /** The one who was just hunting cannot be touched straight back. */
  barred(id) { const l = this.last; return this.standing.length > 2 && l.from === id && this.now() - l.t < BACK; }
  /** Of those still here the first one rides the bots. */
  get leading() { return this.boss() === this.id; }
  boss() { const m = this.match, now = performance.now(); return this.standing.filter((x) => x.bot === undefined && (x.me || (m.real.has(x.id) && now - (m.heard.get(x.id) ?? m.born) < SILENT)))[0]?.id; }
  bodies() {
    const m = this.match, near = this.friends(); return this.standing.map((x) => ({ id: x.id, p: x.me ? this.player : x.bot !== undefined ? m.bots[x.bot].p : near.find((f) => f.id === x.id)?.p })).filter((o) => o.p);
  }
  line() {
    const m = this.match, l = this.standing, hunter = this.first(), key = l.map((x) => x.id).join() + hunter; if (key === m.side) return; m.side = key; let k = 0; const n = l.length - 1;
    for (const x of l) { const it = x.id === hunter, side = it ? 0 : ((k++ - (n - 1) / 2) * 5) / m.run.half(m.v0), v = m.v0 + (it ? -26 : 0); if (x.me) { const q = m.run.at(v, side); this.place(q.x, q.z, q.yaw, 0); } else if (x.bot !== undefined) m.bots[x.bot].put(m.run, v, side); }
  }
  /** Somebody was touched. */
  touched(id, from, n = this.last.n + 1, t = this.now()) {
    const m = this.match, old = this.last; if (n < old.n || (n === old.n && t >= old.t)) return false; if (n === old.n) m.log.pop();
    m.log.push({ n, id, t, from }); this.sound(0.6, id === this.id ? 420 : 900);
    if (id === this.id) this.message('SAD TI LOVIŠ!', `ulovio te ${this.nameOf(from)}`, 'bad'); else if (from === this.id) this.message('ULOVLJEN!', `${this.nameOf(id)} sad lovi`, 'good'); else this.message(this.nameOf(id), 'sad lovi');
    return true;
  }
  pass(from, id) { const n = this.last.n + 1, t = r2(this.now()); this.touched(id, from, n, t); this.net.tell({ k: 'lt', at: this.match.at, n, to: id, t, f: from }); }
  /** Looks for a touch by whoever I answer for: myself, and the bots if I ride them. */
  hunt() {
    const { it } = this, x = this.standing.find((x) => x.id === it); if (this.fresh) return; const gone = !x || (x.bot === undefined && !x.me && !this.match.real.has(it));
    if (gone) { if (this.leading) this.pass(it, this.standing.find((x) => x.id !== it && (x.bot !== undefined || x.me || this.match.real.has(x.id))).id); return; }
    if (!(x.me || (x.bot !== undefined && this.leading))) return;
    const all = this.bodies(), me = all.find((o) => o.id === it)?.p; if (!me || me.mode === 'crash') return;
    for (const o of all) { if (o.id === it || o.p.mode === 'crash' || this.barred(o.id)) continue; if (Math.hypot(o.p.pos.x - me.pos.x, o.p.pos.z - me.pos.z) < TOUCH && Math.abs(o.p.pos.y - me.pos.y) < 1.8) { this.pass(it, o.id); return; } }
  }
  /** Outside the field the clock runs as if hunting; far behind you are brought back. */
  bounds(dt) {
    const m = this.match, { pos } = this.player, d = m.run.v(pos.x, pos.z) - this.centre, u = Math.abs(m.run.area.u(pos.x, pos.z) - m.run.x(m.run.v(pos.x, pos.z))), out = Math.abs(d) > REACH || u > m.run.half(m.run.v(pos.x, pos.z)) + 12;
    m.off = out ? (d < -REACH ? 'back' : d > REACH ? 'ahead' : 'side') : ''; if (!out) { m.away = 0; return; }
    if (this.it !== this.id) m.out.set(this.id, (m.out.get(this.id) || 0) + dt); m.away += dt;
    if (m.away > 4 && this.player.mode !== 'crash') { m.away = 0; const q = m.run.at(this.centre - 45, 0); this.place(q.x, q.z, q.yaw, 11); this.message('NATRAG U IGRU', 'drži se između crta'); }
  }
  /** Seconds each one hunted or was away, least first. */
  table() {
    const m = this.match, end = Math.min(Math.max(this.now(), m.at), m.at + LENGTH), sum = new Map(); let id = this.first(), t = m.at;
    for (const e of [...m.log, { t: end, id: null }]) { const until = clamp(e.t, t, end); sum.set(id, (sum.get(id) || 0) + until - t); id = e.id; t = until; }
    return this.standing.map((x, n) => ({ ...x, n, s: (sum.get(x.id) || 0) + (m.out.get(x.id) || 0) })).sort((a, b) => a.s - b.s || a.n - b.n);
  }

  update(dt) {
    const t = this.now(); if (this.invite && t > this.invite.at - 0.8) this.invite = null; for (const at of this.known.keys()) if (t > at + 5) this.known.delete(at);
    const m = this.match; if (!m) return;
    if (t < m.at) { this.line(); const left = Math.ceil(m.at - t); if (left <= 3 && left !== m.lamp) { m.lamp = left; this.message(String(left), this.it === this.id ? 'ti prvi loviš' : `prvi lovi ${this.nameOf(this.it)}`); this.sound(0.5, 500); } return; }
    if (!m.list) { const l = this.roster(); if (l.findIndex((x) => x.me) >= MOST) { this.leave('najviše 8 igrača'); return; } m.list = l.slice(0, MOST); m.born = performance.now(); this.message(this.it === this.id ? 'LOVI!' : 'BJEŽI!', this.it === this.id ? 'dotakni nekoga' : `lovi ${this.nameOf(this.it)}`, 'good'); this.sound(0.9, 1000); }
    if (t < m.at + LENGTH) {
      this.bounds(dt); this.hunt();
      const now = performance.now(); if (m.real.size && this.leading && now - m.sent > RATE) { m.sent = now; this.net.bots(this.pack(now), m.real.keys()); }
      if (m.real.size && (m.wait -= dt) < 0) { m.wait = 0.5; this.net.tell({ k: 'lz', at: m.at, o: r2(m.out.get(this.id) || 0) }); }
      return;
    }
    if (!m.closed) { m.closed = true; this.message('KRAJ LOVA', ''); this.sound(0.7, 400); this.net.tell({ k: 'lz', at: m.at, o: r2(m.out.get(this.id) || 0) }); }
    if (t > m.at + LENGTH + 2) this.judge();
  }
  judge() {
    const list = this.table(), place = list.findIndex((x) => x.me) + 1, beaten = list.slice(place).filter((x) => x.bot === undefined).length, pay = tagPay(place, beaten); this.match = null; this.gain(pay);
    this.message(place === 1 ? 'POBJEDA!' : `${place}. MJESTO`, `lovio si ${Math.round(list[place - 1].s)} s · +${pay.money} €`, place === 1 ? 'good' : ''); this.sound(0.9, place === 1 ? 1100 : 600);
    this.say(`${TAG.name}: ` + list.slice(0, 3).map((x, i) => `${i + 1}. ${x.name} ${Math.round(x.s)} s`).join(', ')); this.done(place, list.length);
  }

  pack(now) { const m = this.match, l = this.last, rows = []; for (const b of this.standing.filter((x) => x.bot !== undefined).map((x) => m.bots[x.bot])) { const { p } = b; rows.push(Math.max(0, MODES.indexOf(p.mode)), ...[p.pos.x, p.pos.y, p.pos.z, p.vel.x, p.vel.y, p.vel.z, p.yaw].map(r2)); } return { l: m.at, t: Math.round(now), b: rows, s: [l.n, l.id, r2(l.t), l.from] }; }
  hearBots(p, d, now) {
    const m = this.match; if (!m?.list || !d || !same(d.l ?? -1, m.at) || !m.real.has(p.id) || !Number.isFinite(d.t) || !Array.isArray(d.b) || d.b.length !== ROW * this.standing.filter((x) => x.bot !== undefined).length || !d.b.every(Number.isFinite)) return;
    m.heard.set(p.id, now); if (this.boss() !== p.id) return; if (m.from !== p.id) { m.from = p.id; for (const b of m.bots) b.line = new Timeline(230); }
    this.standing.filter((x) => x.bot !== undefined).forEach((x, i) => { const [mode, px, py, pz, ...v] = d.b.slice(i * ROW, i * ROW + ROW), c = (q) => clamp(q, -80, 80); m.bots[x.bot].line.add({ t: d.t, mode: MODES[mode] || 'ground', n: [clamp(px, -WORLD.halfW, WORLD.halfW), clamp(py, -300, 1500), clamp(pz, WORLD.minZ, WORLD.maxZ), c(v[0]), c(v[1]), c(v[2]), 0, 1, 0, v[3] % 100, 0, 0, 0] }, now); });
    if (Array.isArray(d.s) && d.s[0] > this.last.n) this.take(d.s[0], d.s[1], d.s[2], d.s[3]); // a touch I missed
  }
  take(n, id, t, from) { const m = this.match, ids = (q) => this.standing.some((x) => x.id === q); if (Number.isInteger(n) && n > 0 && n <= this.last.n + 40 && Number.isFinite(t) && t >= m.at && t < this.now() + 2 && ids(id) && ids(from) && id !== from) this.touched(id, from, n, t); }
  /** lu a new game, lj somebody is in, lq left, lt a touch, lz seconds outside the field. */
  hear(p, m) {
    if (!Number.isFinite(m.at)) return; const wait = m.at - this.now(), mine = this.match && same(this.match.at, m.at) ? this.match : null;
    if (m.k === 'lu') { if (FIELDS.includes(m.r) && wait > 1 && wait < 25 && !this.on) { this.invite = { at: m.at, run: m.r, nick: p.nick }; this.sound(0.4, 800); this.say(`${p.nick} zove na lovice`); } return; }
    if (m.k === 'lj') {
      if (wait < 0 || wait > 25) return; if (!mine) { if (!this.known.has(m.at)) { if (this.known.size > 5) return; this.known.set(m.at, new Map()); } this.known.get(m.at).set(p.id, p.nick); }
      else if (!mine.list && !mine.real.has(p.id)) { mine.real.set(p.id, p.nick); this.net.tell({ k: 'lj', at: mine.at }, p); } return;
    }
    if (m.k === 'lq') { this.known.get(m.at)?.delete(p.id); if (mine) this.gone(p.id); return; }
    if (!mine?.list || !mine.real.has(p.id)) return; mine.heard.set(p.id, performance.now());
    if (m.k === 'lt' && (m.f === p.id || m.f === this.it || String(m.f).startsWith('bot'))) this.take(m.n, m.to, m.t, m.f);
    if (m.k === 'lz' && m.o >= 0 && m.o <= LENGTH) mine.out.set(p.id, Math.max(m.o, mine.out.get(p.id) || 0));
  }
  gone(id) { for (const l of this.known.values()) l.delete(id); this.match?.real.delete(id); }

  text(rows = 4) {
    const m = this.match; if (!m) return ''; const t = this.now(), out = [TAG.name, `${m.run.name} · ${t < m.at ? 'za ' : ''}${Math.max(0, Math.ceil((t < m.at ? m.at : m.at + LENGTH) - t))} s`];
    if (t < m.at) { out.push(`${m.real.size + 1} ${m.real.size ? 'igrača' : 'igrač'}, ostalo botovi`); return out.join('\n'); }
    out.push(this.it === this.id ? 'TI LOVIŠ' : `lovi ${this.nameOf(this.it)}`); if (m.off) out.push(m.off === 'ahead' ? 'USPORI, izvan polja' : m.off === 'back' ? 'POŽURI, izvan polja' : 'VRATI SE NA STAZU');
    const list = this.table(), me = list.findIndex((x) => x.me), row = (x, i) => `${i + 1}. ${x.name} ${Math.round(x.s)} s`; out.push(...list.slice(0, rows).map(row)); if (me >= rows) out.push(row(list[me], me)); return out.join('\n');
  }
  get hint() { const i = this.invite; return i && !this.on ? `G: ${TAG.name} (${i.nick}), za ${Math.max(0, Math.ceil(i.at - this.now()))} s` : ''; }
  /** On the radar: the hunter if it is somebody else, everybody if it is me. */
  marks() { if (!this.match?.list) return []; const it = this.it; return this.bodies().filter((o) => o.id !== this.id && (it === this.id || o.id === it)).map((o) => ({ x: o.p.pos.x, z: o.p.pos.z, name: this.nameOf(o.id), event: true })); }
}
