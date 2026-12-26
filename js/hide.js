// Hide and seek: everybody on foot, one keeps the eyes shut while the others run off. They hide behind things, dress up as a snowman
// or a barrel, or slip into a house. Whoever is found helps to look. One computer walks the seeking bot for all. No page here; see hideview.js.
import { Npc, seeded } from './crowd.js';
import { clamp, mulberry32, surfaceHeight, surfaceNormal } from './world.js';
import { BEATEN_PAY } from './economy.js';
import { FIELDS, MASKS, RADIUS, along, fieldFor, groundOf, inSight, layout, longOf, wayTo } from './hidefield.js';

export const HIDE = { name: 'SKRIVAČA', how: 'sakrij se ili nađi sve' };
export const COUNT = 25, SEEK = 120, SIZE = 6, MOST = 8, NEAR = 2.4, CATCH = 1.7, INSIDE = 10; // seconds to hide and to look; people; metres to look into something and to grab somebody; masks from this number on are doors
export const WHISTLE = 12, SNIFFS = [18, 42, 66, 90], SNIFF = 13; // seconds between two whistles, when the dog finds a scent, how long he shows it
const PAY = [230, 150, 100, 70, 50, 45, 40, 35], FIND = 35, HELP = 25, SAFE = 40, BLOW = 8, LOOK = 1.5, RUN = 4.3, WALK = 3, RATE = 0.125, SILENT = 1800;
const NAMES = ['Kika', 'Hrvoje', 'Baka Mara', 'Medo', 'Turbo Tin', 'Vjeverica', 'Stipe', 'Seka'], same = (a, b) => Math.abs(a - b) < 0.02, r2 = (v) => Math.round(v * 100) / 100, gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const hidePay = (place, beaten = 0) => { const money = (PAY[place - 1] ?? 35) + beaten * BEATEN_PAY; return { money, xp: Math.round(money * 0.8) + 40 }; };

class HideBot extends Npc {
  constructor(n) { super('carver'); this.n = n; this.id = 'bot' + n; this.noGear = true; this.p.onFoot = true; this.way = null; this.gone = 0; }
  /** Walks him to a place, so the legs move along. */
  go(dt, x, z, yaw) {
    const { p } = this, d = Math.hypot(x - p.pos.x, z - p.pos.z); p.onFoot = true; p.prev.copy(p.pos); if (d > 8) p.prev.set(x, surfaceHeight(x, z), z); p.pos.set(x, surfaceHeight(x, z), z);
    p.vel.set(d > 8 ? 0 : (x - p.prev.x) / dt, 0, d > 8 ? 0 : (z - p.prev.z) / dt); const e = Math.atan2(Math.sin(yaw - p.yaw), Math.cos(yaw - p.yaw)); p.yaw += e * Math.min(1, dt * 9); surfaceNormal(x, z, p.normal); p.up.copy(p.normal); p.mode = 'walk'; p.footAir = false;
  }
}

/** The bots, drawn by the crowd. */
class Show {
  constructor(game) { this.game = game; this.bots = []; }
  collide() { return false; }
  step(dt) { const { game } = this; this.bots = game.match ? game.walk(dt) : []; }
}

export class Hide {
  /** ctx: { player, net, now(), nick(), area(), friends(): [{ id, p }], message(big, small, kind), say(text), gain(pay), sound(volume, pitch), whistle(volume), place(x, z, yaw), puff(x, y, z), started(), ended(), done(place, size) } */
  constructor(ctx) { Object.assign(this, ctx); this.match = null; this.invite = null; this.known = new Map(); this.show = new Show(this); this.turn = 0; }
  get on() { return !!this.match; }
  get id() { return this.net.id; }
  get begin() { return this.match.at + COUNT; }
  get end() { const m = this.match; return Math.min(this.begin + SEEK, m.won ?? 1e12); }
  /** 'wait' for the others, 'hide', 'seek', 'over' */
  get phase() { const m = this.match, t = this.now(); return !m ? '' : t < m.at ? 'wait' : t < this.begin ? 'hide' : t < this.end ? 'seek' : 'over'; }
  get seeking() { return !!this.match && this.seeker() === this.id; }
  /** Nobody moves yet, or I keep my eyes shut. */
  get holding() { const p = this.phase; return p === 'wait' || (p === 'hide' && this.seeking); }
  get blind() { return this.phase === 'hide' && this.seeking; }
  get mask() { return this.match?.state.get(this.id)?.m || 0; }

  start() {
    if (this.on) return; const at = Math.round((this.now() + (this.net.list.length ? 20 : 6)) * 100) / 100, f = fieldFor(this.area(), at), s = this.turn++;
    this.net.tell({ k: 'hu', at, f, s }); this.enter(at, f, s);
  }
  enter(at, f, s) {
    this.started(); const m = this.match = { at, f, s, field: FIELDS[f], ...layout(f, at), real: new Map(this.known.get(at)), list: null, state: new Map(), found: new Map(), blown: new Map(), late: new Map(), left: new Set(), side: null, lamp: 0, heard: new Map(), born: performance.now(), sent: 0, wait: 0, lock: 0, marks: [], away: 0, still: 0, sniffed: -1 };
    m.decoys.forEach((o) => { o.gone = 0; }); m.bots = seeded(Math.floor(at * 10) % 2147483647, () => Array.from({ length: SIZE - 1 }, (_, i) => new HideBot(i))); this.invite = null; this.net.tell({ k: 'hj', at });
    this.message(HIDE.name, m.field.name, 'good'); this.sound(0.6, 800); this.line();
  }
  join() { const i = this.invite; if (i && this.now() < i.at - 0.8) this.enter(i.at, i.f, i.s); }
  leave(note) { const m = this.match; if (!m) return; this.net.tell({ k: 'hq', at: m.at }); this.match = null; this.ended(); if (note) this.message(HIDE.name, note, 'warn'); }

  // ---- Who plays
  roster() {
    const m = this.match, real = [[this.id, this.nick()], ...m.real].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([id, name]) => ({ id, name, me: id === this.id })), n = Math.max(0, SIZE - real.length), first = Math.floor(m.at) % NAMES.length;
    return [...real, ...Array.from({ length: n }, (_, i) => ({ id: 'bot' + i, bot: i, name: NAMES[(first + i * 3) % NAMES.length] }))];
  }
  get standing() { return this.match.list || this.roster(); }
  nameOf(id) { return this.standing.find((x) => x.id === id)?.name || ''; }
  /** People take turns; alone you and a bot do. */
  seeker() { const m = this.match, l = this.standing, real = l.filter((x) => x.bot === undefined), n = real.length > 1 ? real.length : Math.min(2, l.length); return l[m.s % n].id; }
  get hiders() { const s = this.seeker(); return this.standing.filter((x) => x.id !== s); }
  /** Still hidden, or at least not caught. */
  loose(id) { const m = this.match; return id !== this.seeker() && !m.found.has(id) && !m.left.has(id); }
  /** Whether somebody may look for the others now. */
  looks(id, t = this.now()) { const m = this.match; return t >= this.begin && (id === this.seeker() || (m.found.get(id)?.t ?? 1e12) <= t) && !m.left.has(id); }
  boss() { const m = this.match, now = performance.now(); return this.standing.filter((x) => x.bot === undefined && (x.me || (m.real.has(x.id) && now - (m.heard.get(x.id) ?? m.born) < SILENT)))[0]?.id; }
  get leading() { return this.boss() === this.id; }

  // ---- Where everybody is
  /** Where somebody is and as what: { x, z, y, yaw, m }, or null when nobody knows. */
  where(x) {
    const m = this.match, s = m.state.get(x.id);
    if (x.bot !== undefined) { const { pos, yaw } = m.bots[x.bot].p, q = this.botAt(x, this.now()); return { x: pos.x, y: pos.y, z: pos.z, yaw, m: this.loose(x.id) ? q.m : 0, ...(q.m && this.loose(x.id) ? { x: q.x, z: q.z, y: surfaceHeight(q.x, q.z), yaw: q.yaw } : {}) }; }
    const p = x.me ? this.player : this.friends().find((f) => f.id === x.id)?.p; if (s?.m) return { x: s.x, z: s.z, y: surfaceHeight(s.x, s.z), yaw: s.yaw, m: s.m }; return p ? { x: p.pos.x, y: p.pos.y, z: p.pos.z, yaw: p.yaw, m: 0 } : null;
  }
  /** What a hiding bot does, from the start time alone; never two in one house. */
  planOf(x) {
    const m = this.match, b = m.bots[x.bot]; if (b.plan) return b.plan; const rnd = mulberry32((Math.floor(m.at * 10) + x.bot * 104729) % 2147483647), delay = 0.3 + rnd() * 1.2, start = this.spotOf(x.id), most = (COUNT - 3 - delay) * RUN;
    const doors = m.doors.map((d, i) => ({ x: d.x, z: d.z, yaw: d.yaw, m: INSIDE + i })), masks = m.spots.map((o) => ({ x: o.x, z: o.z, yaw: o.yaw, m: o.mask })), own = masks[(x.bot * 3 + 1) % Math.max(1, masks.length)], pick = rnd() < 0.4 && x.bot < doors.length ? doors[(x.bot + Math.floor(m.at)) % doors.length] : own; let goal = pick, way = null;
    for (const g of [pick, own, ...masks.filter((_, i) => i % (SIZE - 1) === x.bot)]) { if (!g) continue; way = wayTo(m.ground, start, g); goal = g; if (longOf(way) <= most) break; }
    return (b.plan = { delay, way, goal, blow: 14 + rnd() * 16 });
  }
  botAt(x, t) { const { delay, way, goal } = this.planOf(x), q = along(way, Math.max(0, t - this.match.at - delay) * RUN); return { ...q, m: q.there ? goal.m : 0, yaw: q.there ? goal.yaw : q.yaw }; }
  /** Round the middle, the seeker inside. */
  spotOf(id) { const m = this.match, h = m.ground.home, l = this.hiders, i = l.findIndex((x) => x.id === id); if (i < 0) return { x: h.x, z: h.z, yaw: 0 }; const a = (i / l.length) * Math.PI * 2; return { x: h.x + Math.sin(a) * 2.6, z: h.z + Math.cos(a) * 2.6, yaw: a }; }
  line() {
    const m = this.match, key = this.standing.map((x) => x.id).join() + this.seeker(); if (key === m.side) return; m.side = key; const q = this.spotOf(this.id); this.place(q.x, q.z, q.yaw);
    for (const b of m.bots) { b.plan = null; b.way = null; } for (const x of this.standing) if (x.bot !== undefined) { const s = this.spotOf(x.id), { p } = m.bots[x.bot]; p.onFoot = true; p.placeAt(s.x, s.z); p.yaw = s.yaw; }
  }
  /** Moves the bots and says which of them can be seen. */
  walk(dt) {
    const m = this.match, t = this.now(), out = []; if (this.phase === 'wait') { for (const x of this.standing) if (x.bot !== undefined) out.push(m.bots[x.bot]); return out; }
    for (const x of this.standing) {
      if (x.bot === undefined) continue; const b = m.bots[x.bot], { p } = b;
      if (x.id === this.seeker()) { if (t >= this.begin && t < this.end) { if (this.leading) this.search(dt, x, b); else this.follow(dt, b); } else b.go(dt, p.pos.x, p.pos.z, p.yaw); out.push(b); continue; }
      if (!this.loose(x.id)) { p.gesture = 1 + (x.bot % 4); b.go(dt, p.pos.x, p.pos.z, p.yaw); out.push(b); continue; }
      const q = this.botAt(x, t); b.go(dt, q.x, q.z, q.yaw); if (!q.m) out.push(b);
    }
    return out;
  }

  // ---- The seeking bot
  search(dt, x, b) {
    const m = this.match, { p } = b, t = this.now(), s = (m.brain ??= { goal: null, way: null, d: 0, stop: 0, seen: new Map(), rnd: mulberry32(Math.floor(m.at * 7) % 2147483647), eye: 0 }), at = p.pos;
    if (s.stop > 0) { b.go(dt, at.x, at.z, p.yaw); if ((s.stop -= dt) <= 0) this.peek(x, b, s); return; }
    if ((s.eye -= dt) < 0) { // somebody running about in the open
      s.eye = 0.4; let near = 20, prey = null; for (const o of this.hiders) { if (!this.loose(o.id)) continue; const w = this.where(o); if (!w || w.m) continue; const d = gap(w, at); if (d < near && inSight(at, w)) { near = d; prey = o; } }
      if (prey) { const w = this.where(prey); s.goal = { prey }; s.way = wayTo(m.ground, at, w); s.d = 0; } else if (s.goal?.prey) s.goal = null;
    }
    if (s.goal?.prey) { const w = this.where(s.goal.prey); if (!this.loose(s.goal.prey.id) || !w) s.goal = null; else if (gap(w, at) < CATCH && !w.m) { this.catch(s.goal.prey.id, x.id); s.goal = null; s.stop = 1; return; } }
    if (!s.goal) {
      const scent = m.marks.find((k) => k.scent && k.until > t), l = [...m.decoys.filter((o) => !o.gone).map((o) => ({ x: o.x, z: o.z })), ...this.hiders.filter((o) => this.loose(o.id)).map((o) => this.where(o)).filter((w) => w?.m && w.m < INSIDE), ...m.doors.map((d) => ({ x: d.x, z: d.z, door: true }))]
        .filter((o) => t - (s.seen.get(`${Math.round(o.x)}:${Math.round(o.z)}`) ?? -99) > 45); let best = null, cost = 1e9;
      for (const o of l) { const c = gap(o, at) * (0.6 + s.rnd() * 0.8) + (scent ? gap(o, scent) * 0.5 : 0); if (c < cost) { cost = c; best = o; } }
      if (!best) { b.go(dt, at.x, at.z, p.yaw); return; } s.goal = best; s.way = wayTo(m.ground, at, best); s.d = 0;
    }
    s.d += (s.goal.prey ? RUN : WALK) * dt; const q = along(s.way, s.d), close = !s.goal.prey && gap(q, s.goal) < 1.3; b.go(dt, q.x, q.z, q.yaw); if (close) s.stop = LOOK + 1.3; else if (q.there) s.goal = null;
  }
  peek(x, b, s) { const g = s.goal; s.goal = null; if (!g || g.prey) return; s.seen.set(`${Math.round(g.x)}:${Math.round(g.z)}`, this.now()); this.check(g, x.id); }
  /** Looks into whatever is at a place, for whoever stands there. Returns how many were found. */
  check(g, by) {
    const m = this.match; let n = 0; for (const o of this.hiders) { const w = this.loose(o.id) && this.where(o); if (w && w.m && gap(w, g) < 1) { this.catch(o.id, by); n++; } }
    if (!n) { const o = m.decoys.find((o) => !o.gone && gap(o, g) < 0.8); if (o) { this.knock(o); this.net.tell({ k: 'hk', at: m.at, i: o.i }); } } return n;
  }
  knock(o) { if (o.gone) return; o.gone = this.now(); this.puff(o.x, o.y, o.z); this.sound(clamp(0.6 - gap(o, this.player.pos) / 60, 0, 0.5), 260); }
  follow(dt, b) { const m = this.match, q = m.far; if (!q) { b.go(dt, b.p.pos.x, b.p.pos.z, b.p.yaw); return; } const k = 1 - Math.exp(-7 * dt), { pos } = b.p; if (gap(q, pos) > 8) b.go(dt, q.x, q.z, q.yaw); else b.go(dt, pos.x + (q.x - pos.x) * k, pos.z + (q.z - pos.z) * k, q.yaw); }

  // ---- What I do
  /** What is right in front of a seeker: a disguise, a decoy or a door. */
  near() {
    const m = this.match, at = this.player.pos; let best = null, d = NEAR; const take = (o, kind) => { const k = gap(o, at); if (k < d) { d = k; best = { x: o.x, z: o.z, kind }; } };
    for (const o of m.decoys) if (!o.gone) take(o, 'thing'); for (const o of this.hiders) { const w = o.id !== this.id && this.loose(o.id) && this.where(o); if (w && w.m && w.m < INSIDE) take(w, 'thing'); } for (const o of m.doors) take(o, 'door'); return best;
  }
  door() { let best = -1, d = NEAR; this.match.doors.forEach((o, i) => { const k = gap(o, this.player.pos); if (k < d) { d = k; best = i; } }); return best; }
  /** The key for doing something. */
  act() {
    const m = this.match, { phase, player } = this, t = this.now(); if (!m.list || t < m.lock || player.mode === 'crash' || player.footAir) return;
    if (this.looks(this.id)) { if (phase !== 'seek') return; const g = this.near(); if (!g) return; m.lock = t + LOOK; m.looking = g; player.vel.set(0, 0, 0); player.yaw = Math.atan2(g.x - player.pos.x, g.z - player.pos.z); this.sound(0.3, 500); return; }
    if (!this.loose(this.id) || (phase !== 'hide' && phase !== 'seek')) return;
    const { mask } = this; if (mask >= INSIDE) { this.come(); return; } const d = mask ? -1 : this.door(), { pos } = player;
    if (d >= 0) { const o = m.doors[d]; this.become(INSIDE + d, o.x, o.z, o.yaw); this.message('SAKRIVEN', 'unutra te ne vide', 'good'); } else if (!mask && [...m.decoys.filter((o) => !o.gone), ...m.doors].some((o) => gap(o, pos) < 1.5)) { this.message('PREBLIZU', 'odmakni se korak', 'warn'); return; } else { m.kind = ((m.kind ?? Math.floor(t)) % MASKS.length) + 1; this.become(m.kind, pos.x, pos.z, player.yaw); this.message(MASKS[m.kind - 1].toUpperCase(), 'ne miči se', 'good'); }
    m.still = 0; this.sound(0.35, 620); this.puff(pos.x, pos.y, pos.z);
  }
  become(k, x = this.player.pos.x, z = this.player.pos.z, yaw = this.player.yaw) { const m = this.match, s = { m: k, x: r2(x), z: r2(z), yaw: r2(yaw) }; m.state.set(this.id, s); this.net.tell({ k: 'hs', at: m.at, m: k, x: s.x, z: s.z, y: s.yaw }); if (k) { const { player } = this; player.pos.set(s.x, surfaceHeight(s.x, s.z), s.z); player.prev.copy(player.pos); player.vel.set(0, 0, 0); player.yaw = s.yaw; player.gesture = 0; } }
  /** Out of the disguise or the house. */
  come() { if (!this.mask) return; const { pos } = this.player; this.become(0); this.puff(pos.x, pos.y, pos.z); this.sound(0.3, 420); }
  /** Daring: points for a whistle everybody hears. */
  whistleNow() { const m = this.match, t = this.now(); if (!m || this.phase !== 'seek' || !this.loose(this.id)) return; if (t < (m.blow ?? 0)) { this.message('ZVIŽDUK', `za ${Math.ceil(m.blow - t)} s`, 'warn'); return; } m.blow = t + WHISTLE; this.blown(this.id, t); this.net.tell({ k: 'hw', at: m.at }); this.message(`+${BLOW} BODOVA`, 'čuli su te!', 'good'); }
  blown(id, t) {
    const m = this.match, l = m.blown.get(id) || { n: 0, t: -99 }; if (t - l.t < WHISTLE - 2) return; m.blown.set(id, { n: l.n + 1, t }); const x = this.standing.find((x) => x.id === id), w = x && this.where(x); if (!w) return;
    this.whistle(clamp(1 - gap(w, this.player.pos) / 90, 0.12, 0.9)); if (id === this.id || this.loose(this.id)) return; const a = (l.n * 2.4 + m.at) % 6.283; m.marks.push({ x: w.x + Math.sin(a) * 9, z: w.z + Math.cos(a) * 9, name: 'ZVIŽDUK', until: t + 5 });
  }
  catch(id, by, t = this.now(), quiet = false) {
    const m = this.match, old = m.found.get(id); if (old && old.t <= t) return false; m.found.set(id, { t, by }); if (!quiet) this.net.tell({ k: 'hf', at: m.at, id, b: by, t: r2(t) }); if (old) return true;
    const x = this.standing.find((x) => x.id === id), w = x && this.where(x); if (w) { this.puff(w.x, w.y, w.z); if (x.bot !== undefined) m.bots[x.bot].p.yaw = Math.atan2(this.player.pos.x - w.x, this.player.pos.z - w.z); }
    if (id === this.id) { if (this.mask) this.become(0); this.message('NAĐEN SI!', 'sad i ti tražiš', 'bad'); this.sound(0.8, 420); } else if (by === this.id) { this.message('NAŠAO SI!', this.nameOf(id), 'good'); this.sound(0.8, 1000); } else { this.message(this.nameOf(id), 'je pronađen'); this.sound(0.4, 700); }
    return true;
  }
  /** Before the ordinary walking. True when I stay where I am. */
  step(keys) {
    const m = this.match, t = this.now(); if (t < m.lock) return true; if (!this.mask) return false; m.still += 1 / 60;
    if (m.still > 0.45 && (keys.fwd || keys.back || keys.jump || Math.abs(keys.steer) > 0.5)) { this.come(); return false; } return true;
  }
  /** Nobody walks through what stands around. */
  push() {
    const m = this.match, { pos } = this.player; for (const o of [...m.decoys.filter((o) => !o.gone), ...this.hiders.map((x) => x.id !== this.id && this.loose(x.id) && this.where(x)).filter((w) => w && w.m && w.m < INSIDE)]) { const dx = pos.x - o.x, dz = pos.z - o.z, d = Math.hypot(dx, dz); if (d > 0.95 || d < 0.01) continue; pos.x += dx / d * (0.95 - d); pos.z += dz / d * (0.95 - d); }
  }
  bounds(dt) {
    const m = this.match, { f } = m.ground, { pos } = this.player, d = gap(pos, f); m.off = d > RADIUS; if (!m.off) { m.away = 0; return; } if ((m.away += dt) < 4 || this.player.mode === 'crash') return;
    m.away = 0; const h = m.ground.at(m.ground.index(f.x + (pos.x - f.x) / d * (RADIUS - 8), f.z + (pos.z - f.z) / d * (RADIUS - 8))), i = m.ground.index(h.x, h.z), q = m.ground.from[i] >= 0 ? h : m.ground.home; this.place(q.x, q.z, Math.atan2(f.x - q.x, f.z - q.z)); this.message('NATRAG U IGRU', 'drži se između zastavica');
  }

  // ---- The dog
  /** The scent he has now: { x, z, name }, a few metres off, the same for everybody. */
  scent() {
    const m = this.match, t = this.now() - this.begin, i = SNIFFS.findIndex((s) => t >= s && t < s + SNIFF); if (i < 0) { m.smell = null; return null; } if (m.smell?.i === i) return m.smell;
    const l = this.hiders.filter((x) => this.loose(x.id)); if (!l.length) return null; const rnd = mulberry32(Math.floor(m.at * 10) % 2147483647 + i * 977), x = l[Math.floor(rnd() * l.length)], w = this.where(x), a = rnd() * 6.283, r = 6 + rnd() * 4; if (!w) return null;
    const c = m.ground.index(w.x + Math.sin(a) * r, w.z + Math.cos(a) * r), q = m.ground.from[c] >= 0 ? m.ground.at(c) : { x: w.x + Math.sin(a) * 3, z: w.z + Math.cos(a) * 3 };
    m.smell = { i, x: q.x, z: q.z }; m.marks.push({ ...q, name: 'PAS NJUŠI', scent: true, until: this.now() + SNIFF }); if (this.looks(this.id)) this.message('PAS NEŠTO NJUŠI', 'netko je blizu njega', 'good'); else if (this.loose(this.id) && gap(q, this.player.pos) < 14) this.message('PAS JE BLIZU!', 'miruj', 'warn'); return m.smell;
  }

  points(x) {
    const m = this.match, t = Math.min(this.now(), this.end), b = this.begin, f = m.found.get(x.id), finds = [...m.found.values()].filter((o) => o.by === x.id).length; if (t < b) return 0;
    if (x.id === this.seeker()) return finds * FIND + (m.won ? Math.max(0, Math.round((b + SEEK - m.won) / 2)) : 0);
    const until = Math.min(t, f?.t ?? 1e12, m.late.get(x.id) ?? 1e12); return Math.max(0, Math.floor(until - b)) + finds * HELP + (m.blown.get(x.id)?.n || 0) * BLOW + (!f && !m.left.has(x.id) && t >= b + SEEK ? SAFE : 0);
  }
  table() { return this.standing.map((x, n) => ({ ...x, n, s: this.points(x) })).sort((a, b) => b.s - a.s || a.n - b.n); }

  update(dt) {
    const t = this.now(); if (this.invite && t > this.invite.at - 0.8) this.invite = null; for (const at of this.known.keys()) if (t > at + 5) this.known.delete(at);
    const m = this.match; if (!m) return; const me = this.seeking;
    if (t < m.at) { this.line(); const left = Math.ceil(m.at - t); if (left <= 3 && left !== m.lamp) { m.lamp = left; this.message(String(left), me ? 'ti tražiš' : `traži ${this.nameOf(this.seeker())}`); this.sound(0.5, 500); } return; }
    if (!m.list) { const l = this.roster(); if (l.findIndex((x) => x.me) >= MOST) { this.leave('najviše 8 igrača'); return; } m.side = null; this.line(); m.list = l.slice(0, MOST); m.born = performance.now(); m.lamp = 0; this.message(me ? 'ŽMIRI!' : 'SAKRIJ SE!', me ? 'broji do 25' : 'E te maskira ili skriva u kuću', 'good'); this.sound(0.9, 1000); }
    m.marks = m.marks.filter((o) => o.until > t); const { phase } = this;
    if (phase === 'hide') { const left = Math.ceil(this.begin - t); if (left <= 5 && left !== m.lamp) { m.lamp = left; if (!me) this.message(String(left), 'sakrij se'); this.sound(0.4, 500); } }
    if (phase === 'seek' && !m.open) { m.open = true; this.message(me ? 'TRAŽI!' : 'TKO SE NIJE SKRIO', me ? 'E pregledava stvari i kuće' : 'magarac bio!', 'good'); this.sound(0.9, 1000); }
    if (phase !== 'over') this.bounds(dt);
    if (phase === 'seek') {
      this.scent(); const mine = this.looks(this.id);
      if (m.looking && t >= m.lock) { const g = m.looking; m.looking = null; if (!this.check(g, this.id)) this.message(g.kind === 'door' ? 'NEMA NIKOGA' : 'KRIVO!', g.kind === 'door' ? 'traži dalje' : 'to je samo ukras', 'warn'); }
      if (mine && this.player.mode !== 'crash') for (const x of this.hiders) { const w = x.id !== this.id && this.loose(x.id) && this.where(x); if (w && !w.m && gap(w, this.player.pos) < CATCH) this.catch(x.id, this.id); }
      for (const x of this.hiders) if (x.bot !== undefined && this.loose(x.id)) { const { blow } = this.planOf(x), n = Math.floor((t - this.begin) / (blow + 12)); if (n > (m.blown.get(x.id)?.n || 0)) this.blown(x.id, t); }
      if (this.hiders.every((x) => !this.loose(x.id))) { m.won = Math.max(this.begin, ...[...m.found.values()].map((o) => o.t), ...m.late.values()); }
      const s = this.standing.find((x) => x.id === this.seeker()); if (s?.bot !== undefined && m.real.size && this.leading && t - m.sent > RATE) { m.sent = t; const { p } = m.bots[s.bot]; this.net.bots({ h: m.at, b: [p.pos.x, p.pos.z, p.yaw].map(r2) }, m.real.keys()); }
    }
    if (m.real.size && (m.wait -= dt) < 0) { m.wait = 1; const s = m.state.get(this.id); this.net.tell({ k: 'hs', at: m.at, m: s?.m || 0, x: s?.x || 0, z: s?.z || 0, y: s?.yaw || 0 }); }
    if (phase === 'over') { if (!m.closed) { m.closed = t; if (this.mask) this.come(); this.message(m.won ? 'SVI SU NAĐENI' : 'VRIJEME!', ''); this.sound(0.7, 400); } if (t > m.closed + 2) this.judge(); }
  }
  judge() {
    const list = this.table(), place = list.findIndex((x) => x.me) + 1, beaten = list.slice(place).filter((x) => x.bot === undefined).length, pay = hidePay(place, beaten); this.match = null; this.ended(); this.gain(pay);
    this.message(place === 1 ? 'POBJEDA!' : `${place}. MJESTO`, `${list[place - 1].s} bodova · +${pay.money} €`, place === 1 ? 'good' : ''); this.sound(0.9, place === 1 ? 1100 : 600);
    this.say(`${HIDE.name}: ` + list.slice(0, 3).map((x, i) => `${i + 1}. ${x.name} · ${x.s}`).join(', ')); this.done(place, list.length);
  }

  // ---- Other computers
  hearBots(p, d) { const m = this.match; if (!m?.list || !d || !same(d.h ?? -1, m.at) || !m.real.has(p.id) || !Array.isArray(d.b) || d.b.length !== 3 || !d.b.every(Number.isFinite)) return; m.heard.set(p.id, performance.now()); if (this.boss() !== p.id || Math.hypot(d.b[0] - m.field.x, d.b[1] - m.field.z) > RADIUS + 5) return; m.far = { x: d.b[0], z: d.b[1], yaw: d.b[2] % 100 }; }
  /** hu a new game, hj somebody is in, hq left, hs how somebody hides, hf found, hk a decoy knocked over, hw a whistle. */
  hear(p, m) {
    if (!Number.isFinite(m.at)) return; const wait = m.at - this.now(), g = this.match && same(this.match.at, m.at) ? this.match : null;
    if (m.k === 'hu') { if (Number.isInteger(m.f) && FIELDS[m.f] && Number.isInteger(m.s) && m.s >= 0 && m.s < 1e6 && wait > 1 && wait < 25 && !this.on) { this.invite = { at: m.at, f: m.f, s: m.s, nick: p.nick }; this.sound(0.4, 800); this.say(`${p.nick} zove na skrivača`); } return; }
    if (m.k === 'hj') {
      if (wait < 0 || wait > 25) return; if (!g) { if (!this.known.has(m.at)) { if (this.known.size > 5) return; this.known.set(m.at, new Map()); } this.known.get(m.at).set(p.id, p.nick); }
      else if (!g.list && !g.real.has(p.id)) { g.real.set(p.id, p.nick); this.net.tell({ k: 'hj', at: g.at }, p); } return;
    }
    if (m.k === 'hq') { this.known.get(m.at)?.delete(p.id); if (g) this.gone(p.id); return; }
    if (!g?.list || !g.real.has(p.id)) return; g.heard.set(p.id, performance.now()); const t = this.now();
    if (m.k === 'hs') { if (!Number.isInteger(m.m) || m.m < 0 || (m.m > MASKS.length && (m.m < INSIDE || m.m >= INSIDE + g.doors.length)) || ![m.x, m.z, m.y].every(Number.isFinite)) return; if (m.m && (gap(m, g.field) > RADIUS + 6 || !this.loose(p.id))) return; const was = g.state.get(p.id); g.state.set(p.id, { m: m.m, x: m.x, z: m.z, yaw: m.y % 100 }); if (was && was.m !== m.m && (was.m || m.m) < INSIDE) { const o = m.m ? m : was; this.puff(o.x, surfaceHeight(o.x, o.z), o.z); } return; }
    if (m.k === 'hf') { const by = this.standing.find((x) => x.id === m.b); if (by && (m.b === p.id || by.bot !== undefined) && Number.isFinite(m.t) && m.t >= this.begin - 1 && m.t < t + 2 && this.hiders.some((x) => x.id === m.id) && m.id !== m.b && (m.b === this.seeker() || g.found.has(m.b))) this.catch(m.id, m.b, m.t, true); return; }
    if (m.k === 'hk') { const o = Number.isInteger(m.i) && g.decoys[m.i]; if (o && this.looks(p.id, t + 1)) this.knock(o); return; }
    if (m.k === 'hw' && this.phase === 'seek' && this.loose(p.id)) this.blown(p.id, t);
  }
  gone(id) {
    for (const l of this.known.values()) l.delete(id); const m = this.match; if (!m?.real.delete(id) || !m.list) return; if (id === this.seeker()) { this.leave('tragač je otišao'); return; } m.left.add(id); m.late.set(id, this.now()); m.state.delete(id);
  }

  text(rows = 4) {
    const m = this.match; if (!m) return ''; const t = this.now(), { phase } = this, left = Math.max(0, Math.ceil((phase === 'wait' ? m.at : phase === 'hide' ? this.begin : this.begin + SEEK) - t)), out = [HIDE.name, m.field.name];
    if (phase === 'wait') { out.push(`za ${left} s`, `${m.real.size + 1} ${m.real.size ? 'igrača' : 'igrač'}, ostalo botovi`); return out.join('\n'); }
    if (phase === 'hide') { out.push(this.seeking ? 'ŽMIRIŠ' : 'SAKRIJ SE', `${left} s`); if (m.off) out.push('IZVAN POLJA'); return out.join('\n'); }
    const hid = this.hiders.filter((x) => this.loose(x.id)).length; out.push(`${left} s`, this.loose(this.id) ? (this.mask ? 'SAKRIVEN SI' : 'VIDE TE') : 'TRAŽIŠ', `skriveno: ${hid} / ${this.hiders.length}`); if (m.off) out.push('IZVAN POLJA');
    const list = this.table(), me = list.findIndex((x) => x.me), row = (x, i) => `${i + 1}. ${x.name} · ${x.s}`; out.push(...list.slice(0, rows).map(row)); if (me >= rows) out.push(row(list[me], me)); return out.join('\n');
  }
  get hint() { const i = this.invite; return i && !this.on ? `G: ${HIDE.name} (${i.nick}), za ${Math.max(0, Math.ceil(i.at - this.now()))} s` : ''; }
  /** The line at the bottom. */
  help(touch) {
    const m = this.match, { phase, mask } = this; if (!m?.list || phase === 'over' || phase === 'wait' || this.blind || this.now() < m.lock) return '';
    if (this.looks(this.id)) { const g = this.near(); return g ? (g.kind === 'door' ? 'E: pretraži kuću' : 'E: pregledaj') : ''; } if (!this.loose(this.id)) return ''; const blow = phase === 'seek' && !touch;
    return mask >= INSIDE ? (blow ? 'E: izađi · Q: zazviždi' : 'E: izađi') : mask ? (blow ? 'E: druga maska · Q: zazviždi' : 'E: druga maska') : this.door() >= 0 ? 'E: sakrij se unutra' : 'E: maskiraj se';
  }
  /** On the radar: where the dog smells something and where somebody whistled, for those who look. */
  marks() { const m = this.match; return m?.list && !this.blind && !this.loose(this.id) ? m.marks.map((o) => ({ x: o.x, z: o.z, name: o.name, event: true })) : []; }
  /** How a friend is to be drawn: 'all' hidden, only the 'name', or ''. */
  veil(id) { const m = this.match; if (!m?.list || !m.real.has(id) || !this.loose(id)) return ''; return m.state.get(id)?.m ? 'all' : this.loose(this.id) && id !== this.id ? '' : 'name'; }
  with(id) { return !!this.match?.real.has(id); }
  /** Friends who may be on the radar, the map and the list with metres. */
  open(id) { const m = this.match; return !m?.list || !m.real.has(id) || !this.loose(id); }
  /** Disguises to draw: { key, m, x, y, z, yaw }. */
  masks() { const m = this.match; if (!m?.list || this.phase === 'over') return []; return this.hiders.filter((x) => this.loose(x.id)).map((x) => ({ key: x.id, ...this.where(x) })).filter((w) => w.m && w.m < INSIDE); }
}
export { FIELDS, MASKS, fieldFor, groundOf };
