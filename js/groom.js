// The night job on the snow groomer: garages, stretches to comb, the trail everybody in the room sees, pay by the square metre,
// and the groomers that are out every night anyway. No rendering here.
import { Vector3 } from '../vendor/three.module.js';
import { WORLD, addRound, addSolid, areaAt, areas, clamp, combedDist, contact, featureAt, lakeDist, surfaceHeight, surfaceNormal } from './world.js';
import { DAY } from './sky.js';
import { CAT } from './craft.js';
import { CELL, LIFE, age, comb, due, keyOf, middle, tidy } from './fresh.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), M2 = CELL * CELL;
export const local = (o, x, z) => ({ x: o.x + x * Math.cos(o.yaw) + z * Math.sin(o.yaw), z: o.z - x * Math.sin(o.yaw) + z * Math.cos(o.yaw) });

// ---- Garages, one in every valley: level free ground beside the end of a run
export const HALL = { w: 14, d: 10.5, h: 5.4 };
export const garages = [['kronplatz', -352, 1512, 1.571], ['jahorina', -1000, 1401, 3.122], ['krvavec', 1000, 1400, 0], ['vogel', -58.5, 2250, 4.301], ['nassfeld', -1481.8, 7820, -1.684], ['sillian', 1213, 7820, -1.609]].map(([id, x, z, yaw], n) => {
  const g = { x, z, yaw, n, area: areas.find((a) => a.id === id), name: `RATRACI ${id.toUpperCase()}`, kind: 'cat' };
  g.y = Math.max(...[-6, 0, 6].flatMap((u) => [-4, 0, 5].map((w) => { const p = local(g, u, w); return surfaceHeight(p.x, p.z); }))) + 0.06;
  addSolid({ x, z, y: g.y - 3, yaw, hw: HALL.w / 2, hd: HALL.d / 2, top: g.y + HALL.h + 1.4, kind: 'building' });
  const at = (u, w) => { const p = local(g, u, w); return { ...p, y: surfaceHeight(p.x, p.z), yaw }; };
  g.ring = at(4.9, 8.4); g.start = at(-2.6, 19); g.tank = at(-9.6, 2.5); addRound({ ...g.tank, r: 1.35, top: 3.4, kind: 'building' });
  return g;
});
export const garageNear = (x, z) => garages.find((g) => Math.hypot(x - g.ring.x, z - g.ring.z) < 2.8) || null;
/** Hours of the night shift. */
export const OPEN = 18, SHUT = 6;
export const isNight = (h) => h >= OPEN || h < SHUT;

// ---- Stretches of a run
const SIZE = 4600, sections = new Map(); // square metres of one order
/** The stretches of a mountain: { id, run, v0, v1, mid }. */
export function sectionsOf(area) {
  if (sections.has(area.id)) return sections.get(area.id);
  const out = [];
  for (const run of area.runs) {
    const from = run.z0 + (run.from ? 60 : 45), to = Math.min(run.z1 - (run.to ? 60 : 25), area.finish + 20), n = Math.max(1, Math.round((to - from) * run.half(0) * 2 / SIZE)), len = (to - from) / n;
    for (let i = 0; i < n; i++) { const s = { id: `${run.id}:${i}`, run, v0: from + i * len, v1: from + (i + 1) * len }; s.mid = run.at((s.v0 + s.v1) / 2); out.push(s); }
  }
  sections.set(area.id, out); return out;
}
/** Every square of a stretch that a groomer can reach. */
export function squaresOf(s) {
  const out = new Set(), w = s.run.half(0) - 1.8;
  for (let v = s.v0; v < s.v1; v += 0.95) for (let u = -w; u <= w; u += 0.95) { const p = s.run.at(v, 0, u), k = keyOf(p.x, p.z); if (out.has(k) || featureAt(p.x, p.z)) continue; const m = middle(k); if (!contact(m.x, surfaceHeight(m.x, m.z) + 0.5, m.z, 1.2)) out.add(k); }
  return out;
}
/** Share of a stretch that is due, from a few places on it. */
export function dueShare(s) { let n = 0; for (let i = 0; i < 18; i++) { const p = s.run.at(s.v0 + (s.v1 - s.v0) * ((i % 6) + 0.5) / 6, (Math.floor(i / 6) - 1) * 0.6); n += due(keyOf(p.x, p.z)); } return n / 18; }

// ---- Pay
export const RATE = 0.026, BONUS = 40, DONE = 0.9, CHUNK = 500; // € for a square metre, € for a finished stretch, share that counts as finished, square metres between payments
export const groomPay = (m2, boost = 1) => { const money = Math.round(m2 * RATE * boost); return { money, xp: Math.round(money * 0.8) }; };

// ---- Groomers of the mountain itself: every night another run, up and down, the same for a whole room
const PACE = 6.5, roads = new Map();
function roadOf(area, night) {
  const key = `${area.id}:${night % area.runs.length}`; if (roads.has(key)) return roads.get(key);
  let road = null;
  for (let i = 0; i < area.runs.length && !road; i++) for (const side of [0.42, 0.25, 0.6]) {
    const run = area.runs[(night + i) % area.runs.length], w = run.half(0) * side, v0 = run.z0 + 90, v1 = Math.min(run.z1 - 70, area.finish - 40); let free = v1 - v0 > 250;
    for (let v = v0 - w; free && v < v1 + w; v += 2.5) for (const u of [-w, w]) for (const o of [-1.6, 1.6]) { const p = run.at(v, 0, u + o); if (featureAt(p.x, p.z) || contact(p.x, surfaceHeight(p.x, p.z) + 0.6, p.z, 1.6)) { free = false; break; } }
    if (free) { road = { run, w, v0, v1 }; break; }
  }
  roads.set(key, road); return road;
}
/** Where the groomer of a mountain is, as { x, z, yaw, run }, or null. */
export function patrolAt(area, now) {
  const road = roadOf(area, Math.floor((now + DAY / 2) / DAY)); if (!road) return null; // the number changes at noon
  const { run, w, v0, v1 } = road, len = v1 - v0, bend = Math.PI * w, all = 2 * (len + bend);
  const at = (d) => { d = ((d % all) + all) % all; if (d < len) return run.at(v0 + d, 0, w); d -= len; if (d < bend) return run.at(v1 + Math.sin(d / w) * w, 0, Math.cos(d / w) * w); d -= bend; if (d < len) return run.at(v1 - d, 0, -w); d -= len; return run.at(v0 - Math.sin(d / w) * w, 0, -Math.cos(d / w) * w); };
  const d = (now % (all / PACE)) * PACE, a = at(d - 0.6), b = at(d + 0.6);
  return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, yaw: Math.atan2(b.x - a.x, b.z - a.z), run };
}

// ---- Trails
const STEP = 1.4, HISTORY = 3000, PART = 140;
/** Rows of a trail from another player, checked: { start, age, rows: [{ x, z, yaw }] } or null. */
export function hearTrail(m) {
  if (!Array.isArray(m.p) || !m.p.length || m.p.length % 3 || m.p.length > PART * 3 || !m.p.every(Number.isInteger) || !Number.isFinite(m.a) || m.a < 0) return null;
  const rows = [];
  for (let i = 0; i < m.p.length; i += 3) { const r = { x: m.p[i] / 10, z: m.p[i + 1] / 10, yaw: (m.p[i + 2] % 700) / 100 }; if (Math.abs(r.x) > WORLD.halfW || r.z < WORLD.minZ || r.z > WORLD.maxZ) return null; rows.push(r); }
  return { start: !!m.s, age: Math.min(m.a, LIFE), rows };
}

export class Groom {
  /** ctx: { player, vehicles, guide, net, friends, stats, gain, boost(), message(big, small, kind), say(text), sound(v, f), hour(), now(), busy(), lay(a, b, t) -> draws a piece } */
  constructor(ctx) {
    Object.assign(this, ctx); this.duty = null; this.order = null; this.lanes = new Map(); this.out = []; this.past = []; this.sendIn = 0; this.tidyIn = 30; this.told = ''; this.shown = 0;
    this.patrols = areas.map((area) => ({ key: 'night' + area.id, kind: 'cat', area, pos: new Vector3(), vel: new Vector3(), up: new Vector3(0, 1, 0), yaw: 0, power: 0, steer: 0, on: false, night: true }));
  }
  get driving() { const v = this.vehicles; return v.driving && v.craft.kind === 'cat'; }

  // ---- The shift
  /** What E does here, like Vehicles.offer(). */
  offer() {
    const p = this.player, g = !this.duty && !this.vehicles.craft && !this.busy() && p.speed < 6 && garageNear(p.pos.x, p.pos.z); if (!g) return null;
    return { text: isNight(this.hour()) ? 'noćni posao na ratraku' : `ratraci rade od ${OPEN} do ${SHUT} h`, go: () => this.begin(g) };
  }
  begin(g) {
    if (this.duty) return;
    if (!isNight(this.hour())) { this.message('GARAŽA JE ZATVORENA', `ratraci rade od ${OPEN} do ${SHUT} h`, 'warn'); return; }
    this.player.vel.set(0, 0, 0); this.vehicles.lend('cat', g.start); this.player.craft.down = false;
    this.duty = { area: g.area, m2: 0, paid: 0, earned: 0, orders: 0 }; this.order = null; this.wait = 1.6;
    this.message('NOĆNA SMJENA', 'ravnaj stazu, plaća ide po površini', 'good'); this.sound(0.6, 300);
  }
  end(why = '') {
    const { duty: d } = this; if (!d) return; this.pay(true); this.duty = null; this.drop(); this.lanes.delete('me'); this.flush(); this.vehicles.takeBack();
    this.message('KRAJ SMJENE', [why, `uređeno ${Math.round(d.m2)} m²`, `zarada ${d.earned} €`, why ? '' : `ukupno ${this.stats().groomed} m²`].filter(Boolean).join(' · '), why ? 'warn' : 'good');
  }
  drop() { this.order = null; if (this.guide.goal?.groom) this.guide.set(null); this.tell(); }
  pay(all = false) {
    const { duty: d } = this, m2 = d.m2 - d.paid; if (m2 <= 0 || (!all && m2 < CHUNK)) return;
    const pay = groomPay(m2, this.boost()); d.paid = d.m2; d.earned += pay.money; this.stats().groomed += Math.round(m2); if (pay.money) this.gain(pay);
  }
  /** Space: lowers or lifts the tiller. */
  toggle() { const c = this.player.craft; c.down = !c.down; this.sound(0.35, c.down ? 180 : 260); }

  /** The next stretch: what a friend works on, otherwise the closest that is due. */
  next() {
    const { area } = this.duty, p = this.player.pos, list = sectionsOf(area), busy = patrolAt(area, this.now())?.run, last = this.last;
    const mates = new Set(this.friends.list.filter((f) => f.here && f.groom && f.p.pos.distanceTo(p) < 900).map((f) => f.groom)); let best = null;
    for (const s of list) { if (s === last) continue; const mate = mates.has(s.id), share = dueShare(s); if (share < (mate ? 0.35 : 0.7)) continue; const cost = flat(s.mid, p) + (s.run === last?.run ? 0 : 50) + (s.run === busy ? 260 : 0) - (mate ? 2000 : 0); if (!best || cost < best.cost) best = { s, cost, mate }; }
    if (!best) { this.end('sve je već uređeno'); return; }
    const all = squaresOf(best.s), left = new Set([...all].filter((k) => due(k)));
    this.last = best.s; this.order = { s: best.s, left, total: all.size, mine: 0, near: false, n: (this.no = (this.no || 0) + 1) };
    this.guide.set({ x: best.s.mid.x, z: best.s.mid.z, name: best.s.run.name, groom: true });
    this.message('NALOG: ' + best.s.run.name, best.mate ? 'radiš zajedno s ekipom' : `${Math.round(all.size * M2 / 10) * 10} m² · ${Math.round(flat(best.s.mid, p))} m`, 'good'); this.sound(0.5, 880); this.tell();
  }
  get done() { const o = this.order; return o ? 1 - o.left.size / o.total : 0; }

  // ---- The trail
  /** One piece of trail from a to b. Returns the squares that were due and lie on a prepared run. */
  comb(a, b, t = age.now()) {
    const len = flat(a, b), n = Math.max(1, Math.ceil(len / 0.55)), order = this.order; let paid = 0;
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n, x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k, sx = Math.cos(a.yaw), sz = -Math.sin(a.yaw);
      for (let w = -2.24; w < 2.3; w += 0.56) { const q = keyOf(x + sx * w, z + sz * w); if (order) order.left.delete(q); if (!comb(q, t)) continue; const m = middle(q); if (combedDist(m.x, m.z) < 0.5) paid++; }
    }
    this.lay(a, b, t); return paid;
  }
  /** Follows a tiller. Returns squares to be paid. */
  follow(key, p, on) {
    if (!on) { this.lanes.delete(key); return 0; }
    const c = Math.sin(p.yaw), d = Math.cos(p.yaw), row = { x: p.pos.x - c * CAT.tiller, z: p.pos.z - d * CAT.tiller, yaw: p.yaw }, last = this.lanes.get(key);
    if (!last || flat(last, row) > 7) { this.lanes.set(key, row); if (key === 'me') this.out.push({ s: 1, row }); return 0; }
    const far = flat(last, row); if (far < 0.35 || (far < STEP && Math.abs(last.yaw - row.yaw) < 0.09)) return 0;
    this.lanes.set(key, row); if (lakeDist(row.x, row.z) < 3 || featureAt(row.x, row.z)) { this.lanes.delete(key); return 0; }
    if (key === 'me') this.out.push({ s: 0, row }); return this.comb(last, row);
  }
  /** Sends what is new, as few messages as it takes. */
  flush() {
    const t = age.now();
    while (this.out.length) { const part = [this.out.shift()]; while (this.out.length && !this.out[0].s && part.length < PART) part.push(this.out.shift()); const o = { t, s: part[0].s, p: part.flatMap(({ row }) => [Math.round(row.x * 10), Math.round(row.z * 10), Math.round((row.yaw % (Math.PI * 2)) * 100)]) }; this.net.tell(this.message3(o)); this.keep(o); }
  }
  message3(o) { return { k: 'gt', s: o.s, a: Math.round((age.now() - o.t) * 10) / 10, p: o.p }; }
  /** Remembers my own trail for those who come later. */
  keep(o) {
    const last = this.past.at(-1); if (last && !o.s && last.p.length + o.p.length <= PART * 3) { last.p = last.p.concat(o.p); last.t = o.t; } else this.past.push({ ...o });
    const t = age.now(); while (this.past.length && (t - this.past[0].t > LIFE || this.past.reduce((n, q) => n + q.p.length / 3, 0) > HISTORY)) this.past.shift();
  }
  hear(p, m) {
    const f = this.friends.all.get(p.id);
    if (m.k === 'gs') { if (f) f.groom = typeof m.o === 'string' && m.o.length < 40 ? m.o : ''; return; }
    const o = hearTrail(m); if (!o) return; const key = 'f' + p.id; let last = o.start ? null : this.lanes.get(key); const t = age.now() - o.age;
    for (const row of o.rows) { if (last && flat(last, row) < 8 && flat(last, row) > 0.05) this.comb(last, row, t); last = row; } this.lanes.set(key, last);
  }
  /** Everything a newcomer has to know. */
  tell(only) {
    const m = { k: 'gs', o: this.order ? this.order.s.id : '' };
    if (only) { if (m.o) this.net.tell(m, only); for (const o of this.past) this.net.tell(this.message3(o), only); } else if (m.o !== this.told) { this.told = m.o; this.net.tell(m); }
  }

  update(dt) {
    if ((this.tidyIn -= dt) < 0) { this.tidyIn = 30; tidy(); }
    this.patrol();
    const p = this.player, c = p.craft, { duty: d, vehicles: v } = this;
    if ((this.sendIn -= dt) < 0 && this.out.length) { this.sendIn = 0.9; this.flush(); }
    if (!d) return;
    if (this.busy()) { this.end('smjena je prekinuta'); return; }
    const away = v.driving ? 0 : v.rental?.at ? flat(v.rental.at.pos, p.pos) : 999;
    if (!v.rental?.duty || v.rental.kind !== 'cat' || away > 320) { this.end('predaleko si od ratraka'); return; }
    if (c?.down) this.shown += dt;
    if (this.driving) { const got = this.follow('me', p, c.down && !c.air && p.vel.x * Math.sin(p.yaw) + p.vel.z * Math.cos(p.yaw) > 0.4) * M2; if (got) { d.m2 += got; if (this.order) this.order.mine += got; this.pay(); } }
    else this.lanes.delete('me');
    const o = this.order;
    if (!o) { if ((this.wait -= dt) < 0) { if (!isNight(this.hour())) this.end('svanulo je'); else this.next(); } return; }
    if (!o.near && this.driving) { const at = o.s.run.v(p.pos.x, p.pos.z), u = Math.abs(o.s.run.u(p.pos.x, p.pos.z) - o.s.run.x(at)); if (at > o.s.v0 - 6 && at < o.s.v1 + 6 && u < o.s.run.half(at) + 6) { o.near = true; if (this.guide.goal?.groom) this.guide.set(null); if (!c.down) this.toggle(); this.message('OVDJE UREĐUJEŠ', 'žuto je još neuređeno', 'good'); } }
    if (this.done < DONE) return;
    this.pay(true); d.orders++; const share = o.mine > 300, pay = { money: Math.round(BONUS * this.boost()), xp: BONUS }; if (share) { d.earned += pay.money; this.gain(pay); }
    this.message('STAZA JE KAO NOVA', `${o.s.run.name}${share ? ` · bonus +${pay.money} €` : ''} · smjena ${d.earned} €`, 'good'); this.sound(0.9, 1050); this.drop(); this.wait = 3;
  }

  // ---- Groomers of the mountain, and running into any of them
  patrol() {
    const night = isNight(this.hour()), t = this.now(), p = this.player.pos, area = night && areaAt(p.x, p.z);
    for (const o of this.patrols) {
      const q = night && (o.area === area || o.on) ? patrolAt(o.area, t) : null; o.on = !!q && Math.hypot(q.x - p.x, q.z - p.z) < 1100; if (!o.on) { this.lanes.delete(o.key); o.power = 0; continue; }
      o.pos.set(q.x, surfaceHeight(q.x, q.z), q.z); o.steer = clamp(Math.atan2(Math.sin(q.yaw - o.yaw), Math.cos(q.yaw - o.yaw)) * 20, -1, 1); o.yaw = q.yaw; surfaceNormal(q.x, q.z, o.up); o.vel.set(Math.sin(q.yaw) * PACE, 0, Math.cos(q.yaw) * PACE); o.power = 0.75; o.down = true;
      this.follow(o.key, o, Math.hypot(q.x - p.x, q.z - p.z) < 420);
    }
  }
  /** Groomers around me that I do not sit in: { pos, yaw, vel }. */
  others() {
    const out = this.patrols.filter((o) => o.on), r = this.vehicles.rental; if (r?.at && r.kind === 'cat') out.push(r.at);
    for (const f of this.friends.list) { if (f.here && f.p.craft?.kind === 'cat' && f.p.craft.host === f.num) out.push(f.p); if (f.parked?.craft.kind === 'cat') out.push(f.parked); } return out;
  }
  /** Keeps a rider out of them. Returns true when it hurt. */
  collide(p, pad = 0.35) {
    if (['crash', 'lift'].includes(p.mode)) return false;
    for (const o of this.others()) {
      const dx = p.pos.x - o.pos.x, dz = p.pos.z - o.pos.z; if (Math.abs(dx) > 9 || Math.abs(dz) > 9 || p.pos.y - o.pos.y > 2.9 || o.pos.y - p.pos.y > 2) continue;
      const s = Math.sin(o.yaw), c = Math.cos(o.yaw), along = dx * s + dz * c, over = dx * c - dz * s, a = 4.4 + pad - Math.abs(along + 0.2), b = 2.15 + pad - Math.abs(over); if (a <= 0 || b <= 0) continue;
      const k = b < a ? Math.sign(over) || 1 : Math.sign(along + 0.2) || 1, nx = b < a ? c * k : s * k, nz = b < a ? -s * k : c * k, push = Math.min(a, b); p.pos.x += nx * push; p.pos.z += nz * push; if (!p.airborne && p.mode !== 'air') p.pos.y = surfaceHeight(p.pos.x, p.pos.z);
      const into = -((p.vel.x - (o.vel?.x || 0)) * nx + (p.vel.z - (o.vel?.z || 0)) * nz); if (into <= 0) continue; p.vel.x += nx * into; p.vel.z += nz * into; if (into > 6.5) return true;
    }
    return false;
  }

  // ---- For the screen and the maps
  text() {
    const { duty: d, order: o } = this; if (!d) return ''; const sum = `${Math.round(d.m2)} m² · ${d.earned + groomPay(d.m2 - d.paid, this.boost()).money} €`;
    return `RATRAK · ${o ? o.s.run.name : 'čekaš nalog'}\n${o ? (o.near ? `uređeno ${Math.floor(this.done * 100)} %` : `do staze ${Math.round(flat(this.player.pos, o.s.mid))} m`) + ' · ' : ''}${sum}`;
  }
  marks() { const o = this.order; return o ? [{ x: o.s.mid.x, z: o.s.mid.z, name: o.s.run.name, event: true }] : []; }
  get hint() { return this.driving && !this.player.craft.air && (!this.duty || (this.player.craft.down ? this.shown < 9 : this.order?.near)) ? (this.player.craft.down ? 'Space: digni frezu' : 'Space: spusti frezu') : ''; }
}
