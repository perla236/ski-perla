// Renting, driving, riding along and the heli taxi: who sits in what, and when it ends.
import { garageAt } from './homes.js';
import * as THREE from '../vendor/three.module.js';
import { WORLD, clamp, surfaceHeight, surfaceNormal, contact } from './world.js';
import { KINDS, hostSeat, guestSeat, refund, above, rolls, stepCat, stepSled, stepHeli, flyTo, landing, beside, standAt } from './craft.js';
import { numberOf } from './net.js';

const WARN = 30, COOLDOWN = 45, UP = new THREE.Vector3(0, 1, 0);
const time = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const body = (kind, x, z, yaw) => ({ pos: new THREE.Vector3(x, surfaceHeight(x, z), z), prev: new THREE.Vector3(), vel: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), yaw, yawRate: 0, events: [], craft: { kind, air: false, power: 0.35 } });

export class Vehicles {
  /** ctx: { player, profile, net, friends, guide, message(big, small, kind), say(text), save(), left(yaw), entered(), busy() } */
  constructor(ctx) { Object.assign(this, ctx); this.rental = null; this.taxi = null; this.host = null; this.wait = 0; this.told = ''; this.lost = 0; this.steer = 0; this.last = new THREE.Vector3(); }
  get craft() { const c = this.player.craft; return c && c.kind !== 'bob' ? c : null; } // a bob is ridden in bob.js
  get driving() { return !!this.craft && !this.host && this.craft.kind !== 'taxi'; }
  get mine() { return numberOf(this.net.id); }

  // ---- Getting in and out
  sit(kind, x, z, yaw, more = {}) {
    const p = this.player, foot = p.onFoot;
    p.onFoot = false; p.placeAt(x, z); p.yaw = yaw; p.mode = 'drive'; p.riding = true;
    p.craft = { kind, seat: hostSeat(kind), host: this.mine, air: false, power: 0.35, foot, ...more };
    this.last.copy(p.pos); this.entered();
  }
  /** Steps out next to the vehicle. */
  out() {
    const p = this.player, { kind, foot } = p.craft, high = above(p), vel = p.vel.clone(), yaw = p.yaw, y = p.pos.y;
    if (this.driving) this.park();
    if (kind === 'taxi' && !this.host) this.finish();
    const to = beside(p, kind);
    p.craft = null; p.riding = false; this.host = null; p.onFoot = foot; p.placeAt(to.x, to.z); p.yaw = yaw;
    if (high > 0.8 && kind !== 'cat') { p.pos.y = p.prev.y = Math.max(y, p.pos.y); p.vel.copy(vel); if (foot) p.footAir = true; else p.mode = 'air'; }
    this.left(yaw);
  }
  /** Forgets the seat after a jump elsewhere, a fall or a race. The player has been moved already. */
  drop() {
    const { craft } = this; if (!craft) return;
    const p = this.player;
    if (this.driving && this.rental && !craft.race) { const s = above({ pos: this.last }) < 1 ? this.last : landing(this.last.x, this.last.z) || this.last; this.rental.at = body(craft.kind, s.x, s.z, this.lastYaw); }
    if (craft.kind === 'taxi' && !this.host) this.finish();
    p.craft = null; p.riding = false; this.host = null;
  }
  park() { const p = this.player; if (this.rental) { this.rental.at = body(p.craft.kind, p.pos.x, p.pos.z, p.yaw); this.rental.at.up.copy(p.up); } }

  // ---- Renting
  rent(kind, stand) {
    const k = KINDS[kind], { profile } = this;
    if (profile.money < k.price) return `Fali ti ${k.price - profile.money} €.`;
    const back = refund(this.rental); this.rental = null;
    profile.money += back - k.price; this.rental = { kind, left: k.time, at: null, warned: false }; this.save();
    this.sit(kind, stand[kind].x, stand[kind].z, stand[kind].yaw);
    this.message(k.short, `${time(k.time)} · −${k.price} €${back ? ` · vraćeno ${back} €` : ''}`, 'good');
    return '';
  }
  /** For the ski patrol: free, and as long as the shift lasts. */
  lend(kind, at) { this.giveBack(); this.rental = { kind, left: Infinity, duty: true, at: null }; this.sit(kind, at.x, at.z, at.yaw); }
  takeBack() { if (!this.rental?.duty) return; if (this.driving && this.craft.kind === 'heli' && above(this.player) > 1) { Object.assign(this.rental, { duty: false, left: 0.01, warned: true }); return; } this.rental = null; if (this.driving) this.out(); }
  extend() {
    if (this.rental?.duty || this.rental?.own) return;
    const { rental: r, profile } = this, k = KINDS[r.kind];
    if (profile.money < k.price) { this.message('NEMAŠ DOVOLJNO', `produženje stoji ${k.price} €`, 'bad'); return; }
    profile.money -= k.price; r.left += k.time; r.warned = false; this.save(); this.message('PRODUŽENO', `još ${time(r.left)} · −${k.price} €`, 'good');
  }
  /** Gives it back; the unused part of the rent returns. */
  giveBack() {
    const back = refund(this.rental); this.rental = null;
    if (back) { this.profile.money += back; this.save(); }
    return back;
  }

  // ---- Taxi
  /** Why the taxi cannot come now, or ''. */
  noTaxi(goal) {
    if (this.taxi) return 'Taxi je već na putu.';
    if (this.busy()) return 'Taxi sad ne može po tebe.';
    if (this.wait > 0) return `Taxi se odmara još ${Math.ceil(this.wait)} s.`;
    if (goal && Math.hypot(goal.x - this.player.pos.x, goal.z - this.player.pos.z) < 100) return 'To ti je blizu, odvezi se.';
    return '';
  }
  call(goal) {
    const no = this.noTaxi(goal); if (no) return no;
    const { x, z } = this.player.pos, here = landing(x, z, { from: 7, reach: 130 }), to = landing(goal.x, goal.z);
    if (!here) return 'Heli ovdje nema gdje sletjeti. Pomakni se malo.';
    if (!to) return 'Tamo heli nema gdje sletjeti.';
    const a = this.player.yaw + 2.4, cab = body('taxi', clamp(here.x + Math.sin(a) * 190, -3100, 3100), clamp(here.z + Math.cos(a) * 190, -1500, WORLD.maxZ - 100), 0);
    cab.pos.y = Math.max(cab.pos.y, surfaceHeight(here.x, here.z)) + 55; cab.prev.copy(cab.pos); cab.yaw = Math.atan2(here.x - cab.pos.x, here.z - cab.pos.z); cab.craft.air = true; cab.craft.power = 1;
    this.taxi = { state: 'coming', cab, here, to, name: goal.name, left: 0 };
    this.message('HELI TAXI', 'stiže za par sekundi, besplatno', 'good');
    return '';
  }
  finish() { this.taxi = null; this.wait = COOLDOWN; }

  // ---- Riding along
  /** A friend's vehicle right here with a free seat. */
  lift() {
    const { pos } = this.player;
    for (const f of this.friends.list) {
      const c = f.here && f.p.craft; if (!c || c.kind === 'bob' || c.host !== f.num || f.p.vel.length() > 3 || above(f.p) > 2) continue;
      if (f.p.pos.distanceTo(pos) < KINDS[c.kind].reach && guestSeat(c.kind, this.guests(f.num).length) > 0) return f;
    }
    return null;
  }
  /** Everyone riding with a host, in the same order for all. */
  guests(host) {
    const ids = this.friends.list.filter((f) => f.here && f.p.craft?.host === host && f.num !== host).map((f) => f.num);
    if (this.host && this.host.num === host) ids.push(this.mine);
    return ids.sort((a, b) => a - b);
  }

  /** What E does here: { text, go } or null. */
  offer() {
    const p = this.player, c = this.craft;
    if (c?.race) return null;
    if (c) {
      const kind = KINDS[c.kind].name.toLowerCase();
      if (this.host) return (rolls(c.kind) ? p.speed < 3 : above(p) < 6 && p.speed < 12) ? { text: above(p) > 1 ? 'iskoči' : 'siđi', go: () => this.out() } : null;
      if (c.kind === 'taxi') return { text: this.taxi.state === 'flying' ? 'preskoči let' : 'odustani', go: () => this.skip() };
      return (rolls(c.kind) ? p.speed < 3 && !c.air : !c.air) ? { text: `siđi (${kind})`, go: () => this.out() } : null;
    }
    if (this.busy() || p.speed > 6) return null;
    const t = this.taxi, near = (q, kind) => Math.hypot(q.x - p.pos.x, q.z - p.pos.z) < KINDS[kind].reach;
    if (t?.state === 'waiting' && near(t.cab.pos, 'taxi')) return { text: `heli taxi, ${t.name}`, go: () => { t.state = 'boarded'; t.left = this.friends.list.some((f) => f.here && f.p.pos.distanceTo(p.pos) < 40) ? 10 : 2.5; this.sit('taxi', t.cab.pos.x, t.cab.pos.z, t.cab.yaw); } };
    const r = this.rental;
    if (r?.at && near(r.at.pos, r.kind)) return { text: KINDS[r.kind].name.toLowerCase(), go: () => { const { pos, yaw } = r.at; r.at = null; this.sit(r.kind, pos.x, pos.z, yaw); } };
    const home = !r?.own && !r?.duty && garageAt(this.profile.home, p.pos.x, p.pos.z);
    if (home) return { text: 'tvoje sanjke', go: () => { this.giveBack(); this.rental = { kind: 'sled', left: Infinity, own: true, at: null }; this.sit('sled', home.sled.x, home.sled.z, home.sled.yaw); this.message('TVOJE SANJKE', 'bez najma i bez sata', 'good'); } };
    const f = this.lift();
    if (f) return { text: `suvozač, vozi ${f.peer.nick}`, go: () => { const { kind } = f.p.craft; this.sit(kind, f.p.pos.x, f.p.pos.z, f.p.yaw, { host: f.num }); this.host = f; this.lost = 0; this.player.craft.seat = guestSeat(kind, 0); } };
    return null;
  }
  get stand() { const p = this.player; return !this.craft && !this.busy() && p.speed < 6 ? standAt(p.pos.x, p.pos.z) : null; }
  skip() {
    const t = this.taxi, p = this.player;
    if (t.state !== 'flying') { this.out(); return; }
    p.pos.set(t.to.x, surfaceHeight(t.to.x, t.to.z), t.to.z); p.prev.copy(p.pos); p.vel.set(0, 0, 0); this.out();
  }

  // ---- Every step and every frame
  /** Physics of what I drive. */
  step(dt, keys) {
    const p = this.player, c = this.craft, r = this.rental;
    if (this.host) return;
    if (c.kind === 'taxi') { if (this.taxi.state === 'flying' && flyTo(p, dt, this.taxi.to)) this.arrived = true; else if (this.taxi.state !== 'flying') p.prev.copy(p.pos); return; }
    this.steer = keys.steer;
    if (c.kind === 'cat') stepCat(p, dt, keys);
    else if (c.kind === 'sled') stepSled(p, dt, c.race || r?.left > 0 ? keys : { steer: keys.steer, fwd: false, back: true });
    else if (c.race || r?.left > 0) stepHeli(p, dt, keys);
    else if (r) { r.end ??= landing(p.pos.x, p.pos.z, { reach: 600 }) || { x: p.pos.x, z: p.pos.z }; if (flyTo(p, dt, r.end)) r.done = true; }
  }
  update(dt) {
    const p = this.player, r = this.rental, t = this.taxi;
    this.wait = Math.max(0, this.wait - dt);
    if (this.driving && !r && !this.craft.race) this.out(); // given back while sitting in it
    if (r) {
      r.left -= dt;
      if (r.left < WARN && !r.warned && r.left > 0) { r.warned = true; this.message('JOŠ 30 SEKUNDI', `V produžuje, ${KINDS[r.kind].price} €`, 'warn'); }
      if (r.left <= 0) {
        if (!this.driving || this.craft.race) { this.rental = null; this.message('NAJAM ISTEKAO', KINDS[r.kind].name, 'warn'); }
        else if (!r.told) { r.told = true; this.message('NAJAM ISTEKAO', r.kind === 'heli' ? 'pilot preuzima i slijeće' : 'sanjke staju', 'warn'); }
        else if (r.kind === 'sled' ? p.speed < 1 && !p.craft.air : r.done || !p.craft.air) { this.out(); this.rental = null; }
      }
    }
    if (t) {
      if (t.state === 'coming') { this.carry = Math.min(0.1, (this.carry || 0) + dt); for (; this.carry > 1 / 60; this.carry -= 1 / 60) if (flyTo(t.cab, 1 / 60, t.here, 45)) { t.state = 'waiting'; t.left = 60; this.say('Heli taxi čeka. Priđi i uđi.'); break; } }
      else if (t.state === 'waiting') { if ((t.left -= dt) < 0) { this.finish(); this.message('TAXI JE OTIŠAO', 'nitko nije ušao na vrijeme', 'warn'); } }
      else if (t.state === 'boarded') { if ((t.left -= dt) < 0) t.state = 'flying'; }
      else if (this.arrived) { this.arrived = false; this.out(); this.message('STIGAO SI', t.name, 'good'); }
    }
    if (this.host) this.follow(dt);
    if (this.craft) { this.last.copy(p.pos); this.lastYaw = p.yaw; }
    this.tell();
  }
  /** Sits in the vehicle of a friend, wherever it is on this screen. */
  follow(dt) {
    const p = this.player, f = this.host, q = f.p, here = this.friends.all.get(f.peer.id) === f && f.here && q.craft?.host === f.num && q.craft.kind === p.craft.kind;
    if (!here) { if ((this.lost += dt) > 0.6) { const far = above(p) > 1 && landing(p.pos.x, p.pos.z); if (far) p.pos.set(far.x, surfaceHeight(far.x, far.z), far.z); p.vel.set(0, 0, 0); this.out(); this.message('VOŽNJA JE GOTOVA', f.peer.nick); } return; }
    this.lost = 0;
    const seat = guestSeat(q.craft.kind, this.guests(f.num).indexOf(this.mine));
    if (seat < 0) { this.out(); this.message('NEMA MJESTA', f.peer.nick, 'warn'); return; }
    p.pos.copy(q.pos); p.prev.copy(q.pos); p.vel.copy(q.vel); p.up.copy(q.up); p.yaw = q.yaw; p.yawRate = q.yawRate; Object.assign(p.craft, { seat, air: q.craft.air, power: q.craft.air ? 1 : 0.4 });
  }

  /** Vehicles standing around without me, for the others. */
  get parked() { const t = this.taxi, r = this.rental, [kind, b] = t?.state === 'waiting' ? ['taxi', t.cab] : r?.at ? [r.kind, r.at] : []; return kind ? { k: 'park', c: kind, x: Math.round(b.pos.x * 10) / 10, z: Math.round(b.pos.z * 10) / 10, yaw: Math.round(b.yaw * 100) / 100 } : { k: 'park', c: '' }; }
  tell(only) { const m = this.parked, text = JSON.stringify(m); if (only) { if (m.c) this.net.tell(m, only); } else if (text !== this.told) { this.told = text; this.net.tell(m); } }
  /** Somebody else parked something. */
  hear(f, m) {
    if (!f) return;
    f.parked = null;
    if (Object.hasOwn(KINDS, m.c) && [m.x, m.z, m.yaw].every(Number.isFinite) && Math.abs(m.x) < 3200 && m.z > -1700 && m.z < WORLD.maxZ) { f.parked = body(m.c, m.x, m.z, m.yaw % 7); surfaceNormal(m.x, m.z, f.parked.up); }
  }

  /** Everything to draw. at: where I am drawn this frame. */
  list(at) {
    const out = [], c = this.craft, r = this.rental, t = this.taxi, add = (key, b, kind, more) => out.push({ key, kind, pos: b.pos, yaw: b.yaw, up: b.up || UP, power: 0, steer: 0, ...more });
    if (c && !this.host) add('me', { pos: at, yaw: this.player.yaw, up: this.player.up }, c.kind, { power: c.power, steer: this.steer, down: !!c.down });
    if (r?.at) add('rental', r.at, r.kind);
    if (t && (t.state === 'coming' || t.state === 'waiting')) add('taxi', t.cab, 'taxi', { power: t.cab.craft.air ? 1 : 0.6 });
    for (const f of this.friends.list) {
      if (f.here && f.p.craft?.host === f.num && f.p.craft.kind !== 'bob') add(f.peer.id, f.p, f.p.craft.kind, { power: f.p.craft.air || rolls(f.p.craft.kind) ? 1 : 0.4, steer: clamp(f.p.yawRate, -1, 1), down: f.p.craft.kind === 'cat' && f.p.vel.length() > 1 });
      if (f.parked) add(f.peer.id + 'p', f.parked, f.parked.craft.kind, { power: f.parked.craft.kind === 'taxi' ? 0.6 : 0 });
    }
    return out;
  }
  /** My own vehicles for the maps. */
  /** How the arrows should lead: on duty always for the vehicle, also while you stand beside it. */
  get way() { const kind = this.rental?.duty ? this.rental.kind : this.driving ? this.craft.kind : ''; return kind === 'cat' ? 'sled' : kind === 'sled' || kind === 'heli' ? kind : 'ski'; }
  marks() { const r = this.rental, t = this.taxi, o = []; if (r?.at) o.push({ x: r.at.pos.x, z: r.at.pos.z, name: 'tvoje vozilo' }); if (t?.state === 'waiting') o.push({ x: t.cab.pos.x, z: t.cab.pos.z, name: 'heli taxi' }); return o; }
  /** Line for the screen, or null. */
  text() { const c = this.craft; if (!c) return null; return KINDS[c.kind].short + (this.host ? ` · ${this.host.peer.nick}` : c.kind === 'taxi' || c.race ? '' : c.kind === 'cat' ? (c.down ? ' · FREZA' : '') : this.rental?.duty ? ' · SKI POMOĆ' : this.rental?.own ? '' : ` · ${time(Math.max(0, this.rental?.left || 0))}`); }
}
