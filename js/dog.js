// What a Saint Bernard does on the mountain: runs along, leads to something he smells, keeps a patient warm, digs. No rendering.
import { WORLD, areaAt, clamp, contact, surfaceHeight } from './world.js';
import { AREAS } from './secretsave.js';
import { hasBarrel } from './dogsave.js';

export const TOP = 23, FAR = 85, SNIFF = 260, SCENT = 80, LOST = 95, PET = 2.6; // m/s and metres: how fast he runs, when he is fetched, how far he smells when told to and by himself, from where he finds somebody under the snow, near enough for a hand
const WHAT = { bell: 'zvono', cave: 'špilja', wild: 'životinje' }, QUIET = 62;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), wrap = (a) => a - Math.PI * 2 * Math.round(a / Math.PI / 2);
const clear = (x, z, r = 0.45) => !contact(x, surfaceHeight(x, z) + 0.4, z, r);

/** One dog. Every computer moves the dogs of all players by itself, from where their owners are and what they told him. */
export class Hound {
  constructor() { this.pos = { x: 0, y: -9999, z: 0 }; this.vel = { x: 0, z: 0 }; this.yaw = 0; this.turn = 0; this.speed = 0; this.pose = 'sit'; this.look = 0; this.still = 0; this.order = null; this.there = 0; this.shown = false; this.stuck = 0; this.side = 1; this.gait = 0; this.barks = 0; this.woof = 2; }
  /** o: null, or { k: 'seek' | 'dig' | 'warm', x, z } */
  tell(o) { if (!o && !this.order) return; if (o && this.order && o.k === this.order.k && flat(o, this.order) < 0.2) return; this.order = o; this.there = 0; this.still = 0; this.trip = 0; this.woof = 0; this.fresh = true; }
  put(x, z, yaw = this.yaw) { this.pos.x = x; this.pos.z = z; this.pos.y = surfaceHeight(x, z); this.vel.x = this.vel.z = 0; this.speed = 0; this.yaw = yaw; this.stuck = 0; this.shown = true; }
  bark() { this.barks++; }
  /** Behind his owner, where nobody looks, and he comes running. */
  fetch(o) {
    const v = Math.hypot(o.vel.x, o.vel.z), dx = v > 2 ? o.vel.x / v : Math.sin(o.yaw), dz = v > 2 ? o.vel.z / v : Math.cos(o.yaw);
    for (const [back, w] of [[24, 2], [24, -3], [18, 0], [30, 5], [12, 1], [30, -7], [7, 2]]) { const x = o.pos.x - dx * back + dz * w, z = o.pos.z - dz * back - dx * w; if (Math.abs(surfaceHeight(x, z) - o.pos.y) < 14 && clear(x, z)) { this.put(x, z, Math.atan2(dx, dz)); this.vel.x = dx * Math.min(v, 12); this.vel.z = dz * Math.min(v, 12); return; } }
    this.put(o.pos.x - dx * 3, o.pos.z - dz * 3, o.yaw);
  }
  /** Runs towards a place; ends within `near` metres of it. */
  run(dt, x, z, top, near = 0.3) {
    const { pos, vel } = this, dx = x - pos.x, dz = z - pos.z, d = Math.hypot(dx, dz) || 1e-6, want = d < near ? 0 : Math.min(top, (d - near) * 2.6 + 0.5), k = 1 - Math.exp(-(want > this.speed ? 3.4 : 5.5) * dt);
    vel.x += (dx / d * want - vel.x) * k; vel.z += (dz / d * want - vel.z) * k; pos.x = clamp(pos.x + vel.x * dt, -WORLD.halfW + 5, WORLD.halfW - 5); pos.z = clamp(pos.z + vel.z * dt, WORLD.minZ + 5, WORLD.maxZ - 5);
    const y = surfaceHeight(pos.x, pos.z), hit = contact(pos.x, y + 0.4, pos.z, 0.38);
    if (hit) { pos.x += hit.nx * hit.depth; pos.z += hit.nz * hit.depth; const into = vel.x * hit.nx + vel.z * hit.nz; if (into < 0) { vel.x -= into * hit.nx; vel.z -= into * hit.nz; } const s = vel.x * -hit.nz + vel.z * hit.nx, t = s >= 0 ? 1 : -1; vel.x += -hit.nz * t * 5 * dt * want; vel.z += hit.nx * t * 5 * dt * want; } // slides around it
    const g = surfaceHeight(pos.x, pos.z); pos.y = g > pos.y ? g : Math.max(g, pos.y - (6 + this.speed) * dt); // down a step he jumps
    this.speed = Math.hypot(vel.x, vel.z); if (this.speed > 0.35) this.face(dt, Math.atan2(vel.x, vel.z), 7); else this.turn *= 0.9;
    if (want > 1.5 && this.speed < want * 0.25) this.stuck += dt; else this.stuck = Math.max(0, this.stuck - dt * 2);
    return d <= near + 0.25;
  }
  face(dt, yaw, rate = 5) { const d = wrap(yaw - this.yaw), s = clamp(d, -rate * dt, rate * dt); this.yaw = wrap(this.yaw + s); this.turn += (clamp(d * 1.4, -1, 1) - this.turn) * (1 - Math.exp(-8 * dt)); }
  rest(dt, o, pose) { this.vel.x = this.vel.z = 0; this.speed = 0; this.turn *= 0.9; this.pose = pose; this.pos.y = surfaceHeight(this.pos.x, this.pos.z); this.look = o ? wrap(Math.atan2(o.x - this.pos.x, o.z - this.pos.z) - this.yaw) : 0; }

  /** o: { pos, vel, yaw, away: cannot run with him now, seat: { x, y, z, yaw } or null, home: { x, z, yaw } when he stays there, petted } */
  update(dt, o) {
    if (o.home) { this.tell(null); if (flat(this.pos, o.home) > 0.5 || !this.shown) this.put(o.home.x, o.home.z, o.home.yaw); this.still += dt; this.rest(dt, flat(o.pos, this.pos) < 30 ? o.pos : null, flat(o.pos, this.pos) < 9 ? (o.petted ? 'pet' : 'sit') : Math.sin(this.still * 0.02) > 0.4 ? 'sleep' : 'lie'); return; }
    if (o.seat) { Object.assign(this.pos, { x: o.seat.x, y: o.seat.y, z: o.seat.z }); this.vel.x = this.vel.z = 0; this.yaw = o.seat.yaw; this.speed = 0; this.turn = 0; this.look = 0.5 * Math.sin((this.still += dt) * 0.4); this.pose = 'sit'; this.seated = true; this.shown = true; return; }
    if (this.seated) { this.seated = false; this.pos.y = surfaceHeight(this.pos.x, this.pos.z); if (!o.away) this.fetch(o); }
    const c = this.order;
    if (c && c.k !== 'seek') { // on his own way: to a patient, or to somebody under the snow
      this.trip += dt; if (!this.shown || (this.fresh && flat(this.pos, o.pos) > 60 && flat(this.pos, c) > 40)) this.fetch(o); const d = flat(this.pos, c); if (this.fresh) { this.fresh = false; this.trek = d; }
      if (this.there || d < 1.35) { if (!this.there) { this.there = 0.001; this.bark(); } this.there += dt; this.rest(dt, null, c.k === 'dig' ? 'dig' : 'lie'); this.face(dt, Math.atan2(c.x - this.pos.x, c.z - this.pos.z)); this.look = c.k === 'warm' ? 0.4 * Math.sin(this.there * 0.5) : 0; if ((this.woof -= dt) < 0) { this.woof = c.k === 'dig' ? 1.6 : 4; this.bark(); } return; }
      this.pose = 'go'; this.look = 0; this.run(dt, c.x, c.z, TOP, 1.1); if (this.stuck > 1.2 || this.trip > 6 + this.trek / 13) { const n = Math.min(this.trip > 6 + this.trek / 13 ? d - 1.2 : 5, d - 1.2); this.put(this.pos.x + (c.x - this.pos.x) / d * n, this.pos.z + (c.z - this.pos.z) / d * n); } return;
    }
    if (o.away) { if (this.shown) this.rest(dt, null, 'sit'); return; } const gap = flat(this.pos, o.pos); if (!this.shown || gap > FAR || this.stuck > 2.5) this.fetch(o);
    if (c) { // leads, but never too far ahead
      const d = flat(this.pos, c), mine = flat(o.pos, c); if ((this.woof -= dt) < 0) { this.woof = d < 3 ? 1.7 : 5; if (d < 3 || gap > 14) this.bark(); }
      if (d < 1.9) { this.there += dt; this.rest(dt, null, 'dig'); this.face(dt, Math.atan2(c.x - this.pos.x, c.z - this.pos.z)); return; } this.there = 0;
      if (gap > 24 && mine > d) { this.waits = true; } else if (gap < 15 || mine <= d) this.waits = false; if (this.waits) { this.rest(dt, o.pos, 'sit'); this.face(dt, Math.atan2(o.pos.x - this.pos.x, o.pos.z - this.pos.z)); return; }
      const v = Math.hypot(o.vel.x, o.vel.z); this.pose = v < 3 && Math.sin((this.still += dt) * 1.3) > 0.55 ? 'sniff' : 'go'; this.look = 0; this.run(dt, c.x, c.z, this.pose === 'sniff' ? 2.4 : Math.min(TOP, 6 + v), 1.5); return;
    }
    const v = Math.hypot(o.vel.x, o.vel.z);
    if (v > 1.3) { // beside and a little behind, on the side he is on already
      const dx = o.vel.x / v, dz = o.vel.z / v, w = (this.pos.x - o.pos.x) * dz - (this.pos.z - o.pos.z) * dx; if (Math.abs(w) > 0.6) this.side = Math.sign(w); this.still = 0; const back = 0.8 + v * 0.1, x = o.pos.x - dx * back + dz * this.side * 2 + o.vel.x * 0.32, z = o.pos.z - dz * back - dx * this.side * 2 + o.vel.z * 0.32;
      this.pose = 'go'; this.look = 0; this.run(dt, x, z, Math.min(TOP, v * 1.15 + gap * 0.9 + 1), 0.4); if (gap < 0.9) { const k = (0.9 - gap) * 4 * dt, l = gap || 1; this.pos.x += (this.pos.x - o.pos.x) / l * k; this.pos.z += (this.pos.z - o.pos.z) / l * k; } return;
    }
    if (gap > 3.4 || (this.still < 0.01 && gap > 1.8)) { this.pose = 'go'; this.still = 0; this.look = 0; this.run(dt, o.pos.x, o.pos.z, Math.min(TOP, 2 + gap * 1.2), 1.4); return; }
    if (gap < 1 && !o.petted) { this.pose = 'go'; const a = Math.atan2(this.pos.x - o.pos.x, this.pos.z - o.pos.z); this.run(dt, o.pos.x + Math.sin(a) * 1.7, o.pos.z + Math.cos(a) * 1.7, 2, 0.1); return; }
    this.still += dt; this.rest(dt, o.pos, o.petted ? 'pet' : this.still > 45 ? 'sleep' : this.still > 16 ? 'lie' : this.still > 0.8 ? 'sit' : 'go'); if (this.still < 3) this.face(dt, Math.atan2(o.pos.x - this.pos.x, o.pos.z - this.pos.z), 3);
  }
}
const num = (n, a, b) => Number.isFinite(n) && n >= a && n <= b;
/** What somebody else told their dog, checked: an order, null for none, or undefined for nonsense. */
export const hearOrder = (m) => (m.o === 0 ? null : ['seek', 'dig', 'warm'].includes(m.o) && num(m.x, -WORLD.halfW, WORLD.halfW) && num(m.z, WORLD.minZ, WORLD.maxZ) ? { k: m.o, x: m.x, z: m.z } : undefined);

/** My own dog: what he can be told, and what comes of it. */
export class DogWork {
  /** ctx: { player, body, profile, net, bells, caves, busy(): not now, free(): nothing else is going on, message, say, bark(volume), gain(pay), save(), kneel(), rescue(): the call at hand } */
  constructor(ctx) { Object.assign(this, ctx); this.hound = new Hound(); this.target = null; this.told = ''; this.nosed = new Set(); this.wait = 3; this.petted = 0; this.tea = 0; this.heard = 0; }
  get dog() { return this.profile.home ? this.profile.dog : null; }
  /** He is out with me. */
  get out() { return !!this.dog?.along; }
  /** Bells on the ground and chests that are still to be found. */
  scents(most) {
    const { pos } = this.player, s = this.profile.secrets, list = [], add = (o, kind, id) => { const d = flat(o, pos); if (d < most) list.push({ x: o.x, z: o.z, kind, id, d: d + Math.max(0, surfaceHeight(o.x, o.z) - pos.y) * 1.5 }); };
    for (const b of this.bells) if (!b.air && !(s.bells[b.a] >> b.i & 1)) add(b, 'bell', `b${b.a}.${b.i}`); for (const c of this.caves) if (!(s.chests >> c.n & 1)) add(c, 'cave', `c${c.n}`); for (const p of this.wild?.() || []) add(p, 'wild', `w${p.n}.${p.i}`); return list.sort((a, b) => a.d - b.d);
  }
  /** Told to search, or to stop. */
  search() {
    const { dog } = this; if (!dog) { this.message('NEMAŠ PSA', this.profile.home ? 'udomi ga u svojoj kolibi, uredi kolibu pa Pas' : 'treba ti koliba, u njoj ga možeš udomiti', 'warn'); return; }
    if (!dog.along) { this.message('PAS ČUVA KOLIBU', 'povedi ga sa sobom, uredi kolibu pa Pas', 'warn'); return; }
    if (this.target) { this.target = null; this.message('K NOZI!', 'pas se vraća', 'good'); this.bark(0.4); return; }
    if (this.busy() || this.rescue()) { this.message('PAS', 'sada ne može tražiti', 'warn'); return; }
    const t = this.scents(SNIFF)[0]; this.bark(0.6); this.hound.bark(); if (!t) { const { found, all } = this.left(); this.message('NIŠTA NE NJUŠI', found >= all ? 'ovdje nema ni životinja, a tajne ove planine već su tvoje' : 'nema tajni ni životinja u blizini, probaj drugdje', 'warn'); return; }
    this.target = t; this.nosed.add(t.id); this.message('NANJUŠIO JE TRAG!', `${WHAT[t.kind]} · ${Math.round(flat(t, this.player.pos))} m · prati psa`, 'good');
  }
  left() { const a = AREAS.indexOf(areaAt(this.player.pos.x, this.player.pos.z).id), s = this.profile.secrets, bells = this.bells.filter((b) => b.a === a && !b.air); return { all: bells.length + 1, found: bells.filter((b) => s.bells[a] >> b.i & 1).length + (s.chests >> a & 1) }; }
  gone(t) { if (t.kind === 'wild') return flat(t, this.player.pos) < QUIET || !(this.wild?.() || []).some((p) => t.id === `w${p.n}.${p.i}`); const s = this.profile.secrets; return t.kind === 'bell' ? this.bells.some((b) => t.id === `b${b.a}.${b.i}` && s.bells[b.a] >> b.i & 1) : this.caves.some((c) => t.id === `c${c.n}` && (s.caves >> c.n & 1) && flat(c, this.player.pos) < 6) || this.profile.secrets.chests >> +t.id.slice(1) & 1; }

  /** Near enough to be stroked, and nothing else to do. */
  get near() { const p = this.player; return !!this.dog && this.hound.shown && !this.hound.order && !this.hound.seated && !p.inside && (p.mode === 'ground' || p.mode === 'walk') && p.speed < 1 && flat(this.hound.pos, p.pos) < PET && Math.abs(this.hound.pos.y - p.pos.y) < 1.5; }
  get hint() { return this.near && this.petted <= 0 ? (this.thirsty ? 'E: čaj iz bačvice' : 'E: pomazi psa') : ''; }
  get thirsty() { return hasBarrel(this.dog) && this.tea <= 0 && this.body.hp < this.body.max.hp - 8; }
  stroke() {
    if (!this.hint) return false; const { player: p, hound: h, body } = this, tea = this.thirsty; this.petted = 3.2; p.yaw = Math.atan2(h.pos.x - p.pos.x, h.pos.z - p.pos.z); h.yaw = wrap(p.yaw + Math.PI); this.kneel(); this.bark(0.35);
    if (tea) { this.tea = 150; body.hp = Math.min(body.max.hp, body.hp + 35); this.message('ČAJ IZ BAČVICE', 'zdravlje +35', 'good'); } else { body.stamina = Math.min(body.max.stamina, body.stamina + 20); this.message('DOBAR PAS!', 'stamina +20', 'good'); }
    return true;
  }

  /** o: like Hound.update. */
  update(dt, o) {
    this.petted -= dt; this.tea -= dt; const { dog, hound: h } = this; if (!dog) { h.shown = false; this.target = null; this.send(null); return; }
    const call = this.rescue(), busy = this.busy(); if (this.target && (busy || call || !dog.along)) this.target = null;
    if (this.target && this.gone(this.target)) { const { kind } = this.target, bell = kind === 'bell'; if (kind === 'wild') { const here = flat(this.target, this.player.pos) < QUIET; this.target = null; this.save(); this.message(here ? 'PSST!' : 'POBJEGLE SU', here ? 'životinje su tu blizu, pas čeka da ih ne preplaši' : 'pas je izgubio trag', here ? 'good' : 'warn'); this.hush = here ? 40 : 0; if (here) this.gain({ money: 0, xp: 10 }); } else { this.target = null; dog.finds++; this.gain({ money: 0, xp: 15 }); this.say(bell ? 'Pas je našao zvono. Dobar pas!' : 'Pas je našao špilju. Dobar pas!'); h.bark(); this.save(); } }
    this.hush = Math.max(0, (this.hush || 0) - dt); if (this.target && flat(this.target, this.player.pos) > SNIFF * 1.7) { this.target = null; this.message('IZGUBIO JE TRAG', 'predaleko ste', 'warn'); }
    // On duty: he lies down by whoever is hurt, or finds them under the snow
    let order = this.target && !o.away ? { k: 'seek', x: this.target.x, z: this.target.z } : null; if (dog.along && call?.stage === 'go') { if (!call.buried) order = { k: 'warm', x: call.x + Math.sin(call.yaw + 1.6) * 0.95, z: call.z + Math.cos(call.yaw + 1.6) * 0.95 }; else if (flat(call.area, this.player.pos) < LOST) order = { k: 'dig', x: call.x, z: call.z }; }
    h.tell(order); this.send(order); h.update(dt, { ...o, away: o.away || (this.hush > 0 && !order), home: dog.along ? null : o.home, petted: this.petted > 0 });
    if (order?.k === 'warm' && h.there && !call.warm) { call.warm = true; if (!call.dug) this.message('PAS JE STIGAO', 'grije unesrećenog do tvog dolaska', 'good'); }
    if (order?.k === 'dig' && h.there > 3) call.dug = true;
    if (h.barks !== this.heard) { this.heard = h.barks; const d = Math.hypot(h.pos.x - this.player.pos.x, h.pos.z - this.player.pos.z); if (!this.player.inside && d < 170) this.bark(Math.min(0.8, 9 / (d + 9))); }
    // By himself he only points out that there is something
    if ((this.wait -= dt) < 0) { this.wait = 1.5; if (dog.along && !busy && !call && !this.target && !o.away) { const t = this.scents(SCENT).find((q) => !this.nosed.has(q.id)); if (t) { this.nosed.add(t.id); h.bark(); this.message('PAS JE NEŠTO NANJUŠIO', this.how(), 'good'); } } }
  }
  marks() { const { target: t, hound: h } = this; return t ? [{ x: h.pos.x, z: h.pos.z, name: 'pas', event: true }] : []; }
  text() { const { target: t } = this; return t ? `PAS TRAŽI · ${WHAT[t.kind]} ${Math.round(flat(t, this.player.pos))} m` : ''; }
  get state() { const o = this.hound.order, r = (n) => Math.round(n * 10) / 10; return o ? { k: 'dg', o: o.k, x: r(o.x), z: r(o.z) } : { k: 'dg', o: 0 }; }
  send() { const m = this.state, text = JSON.stringify(m); if (text !== this.told) { const first = !this.told; this.told = text; if (!first || m.o) this.net.tell(m); } }
  /** For one who has just come. */
  tell(only) { const m = this.state; if (m.o) this.net.tell(m, only); }
}
