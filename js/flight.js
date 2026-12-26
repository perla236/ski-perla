// Jumping, flying and landing as the player meets it: what is on your back, which key does what, circles to land in and their pay.
import { Player } from './physics.js';
import { Rider } from './rider.js';
import { randomLook } from './profile.js';
import { byId } from './catalog.js';
import { mulberry32, surfaceHeight } from './world.js';
import { above } from './craft.js';
import { CANOPY, FREE, LOW, PAY, RINGS, SAFE, closeCanopy, exitAt, exits, flying, high, openCanopy, startFall, stepFall, stepFly, targetAt, targets } from './fly.js';

const KNOW = 8, TEACH = 3, // seconds and flights the keys are shown for
  flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const whole = (d) => (d >= 995 ? `${(d / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(d)} m`);

/** Somebody who soars in front of a cliff all day; where follows from the clock, so everyone sees the same. */
class Soarer {
  constructor(e, k) {
    this.e = e; this.k = k; this.p = new Player('ski'); this.p.onFoot = true; this.p.mode = 'fly'; this.p.fly = { kind: 'chute', open: 1, time: 99 }; this.rider = new Rider(); this.rider.dress('ski', { ...randomLook(mulberry32(e.n * 31 + k * 7 + 5)), pack: 'none', head: 'helmet' });
    const { jacket, accent } = this.rider.look; Object.assign(this.rider.look, { wing: ['rings', 'peaks', 'bolts', 'stripe'][(e.n + k) % 4], wing1: jacket, wing2: accent, tagWing: null }); this.noGear = true; this.soft = true; this.scale = 1; this.bubble = null; this.y = surfaceHeight(e.x, e.z);
  }
  get down() { return false; }
  /** A lying eight along the wall. */
  spot(t) { const a = t * 0.19 + this.k * 2.9 + this.e.n, s = 95 + this.k * 45 + 26 * Math.sin(2 * a), w = 95 * Math.sin(a), { x, z } = this.e.at(s, w); return { x, z, y: this.y + 14 + this.k * 13 + 6 * Math.sin(t * 0.083 + this.k) }; }
  move(t) {
    const { p } = this, a = this.spot(t), b = this.spot(t + 0.3), c = this.spot(t + 0.6), y0 = Math.atan2(b.x - a.x, b.z - a.z), y1 = Math.atan2(c.x - b.x, c.z - b.z), turn = Math.atan2(Math.sin(y1 - y0), Math.cos(y1 - y0)) / 0.3;
    p.prev.copy(p.pos); p.pos.set(a.x, a.y, a.z); if (flat(p.prev, p.pos) > 6) p.prev.copy(p.pos); p.yaw = y0; p.yawRate = turn; p.vel.set((b.x - a.x) / 0.3, (b.y - a.y) / 0.3, (b.z - a.z) / 0.3);
    const bank = Math.atan2(p.speed * turn, 10); p.up.set(Math.cos(y0) * Math.sin(bank), Math.cos(bank), -Math.sin(y0) * Math.sin(bank)); // leaning into the turn
  }
  update() {}
}

export class Flight {
  /** ctx: { player, profile, friends, vehicles, message(big, small, kind), sound, gain(pay), clear(), race(), busy(), touch() } */
  constructor(ctx) { Object.assign(this, ctx); this.kit = ''; this.lent = false; this.here = null; this.away = 0; this.was = false; this.peak = 0; this.shown = 0; this.flights = 0; this.fresh(); this.soarers = []; this.near = []; }
  fresh() { this.top = 0; this.dist = 0; this.time = 0; this.scored = false; }
  make() { for (const e of exits) for (const k of [0, 1]) this.soarers.push(new Soarer(e, k)); }
  get on() { return flying(this.player); }
  /** The wing from the shop that is worn, or null. */
  get own() { return byId[this.profile.gear.wing] || null; }
  /** What would open now. On foot always the big one. */
  get kind() { return this.player.onFoot ? 'chute' : this.kit; }
  name(kind = this.kind) { return kind === 'wing' ? (this.own ? this.own.model : 'krilo za speedriding') : 'padobran'; }
  get inRace() { return this.race()?.course.kind === 'wing'; }

  // ---- Keys
  /** Key 3: changes what is on your back. */
  swap() {
    const p = this.player; if (this.on) { this.stow(); return; }
    if (p.inside || p.craft || !(p.mode === 'ground' || p.mode === 'walk')) return;
    if (this.inRace) { this.message('KRILO', 'u ovoj utrci je krilo obavezno', 'warn'); return; }
    if (this.here) {
      if (p.onFoot) { this.message('PADOBRAN', 'krilo traži skije ili board na nogama', 'warn'); return; }
      this.kit = this.kit === 'wing' ? 'chute' : 'wing'; this.lent = true; this.sound.hit(0.4, 420); this.message(CANOPY[this.kit].name, this.kit === 'wing' ? 'malo i brzo, leti tik uz padinu' : 'veliko i mirno, dugo jedri', 'good'); return;
    }
    if (!this.own) { this.message('NEMAŠ SVOJE KRILO', 'kupi ga u dućanu, na liticama ga dobiješ na posudbu', 'warn'); return; }
    this.kit = this.kit === 'wing' && !this.lent ? '' : 'wing'; this.lent = false; this.sound.hit(0.4, 420); this.message(this.kit ? 'KRILO JE NA LEĐIMA' : 'KRILO JE SPREMLJENO', this.kit ? (this.touch() ? 'skoči u vožnji pa Otvori' : 'skoči u vožnji pa još jednom Space') : '', 'good');
  }
  /** Out of a helicopter that is high enough. */
  get canJump() { const c = this.player.craft; return !!c && c.kind !== 'sled' && !c.race && !this.vehicles.rental?.duty && !this.race() && above(this.player) > FREE; }
  jump() {
    const p = this.player, { foot } = p.craft, { x, y, z } = p.pos, vel = p.vel.clone(), yaw = p.yaw; this.vehicles.drop();
    p.onFoot = !!foot; p.pos.set(x + Math.cos(yaw) * 2.1, y - 1, z - Math.sin(yaw) * 2.1); p.prev.copy(p.pos); p.vel.copy(vel); p.vel.y = Math.min(p.vel.y, -1); p.yaw = yaw; p.up.set(0, 1, 0); p.flip = 0.6; startFall(p); this.fresh(); this.vehicles.left(yaw); this.shown = 0;
    this.message('SLOBODAN PAD', this.touch() ? 'gumb Otvori, sam se otvara blizu tla' : 'Space otvara, sam se otvara blizu tla', 'good');
  }
  /** Key F in the air. */
  stow() {
    const p = this.player; if (p.mode !== 'fly') return; const h = high(p);
    if (p.fly.snow || h < 1.5 || h > SAFE + 25) closeCanopy(p); else this.message('NE OVDJE', 'previsoko za skok, prenisko za slobodan pad', 'warn');
  }
  open(auto = false) {
    const p = this.player, fell = p.mode === 'fall', kind = fell ? (!p.onFoot && this.kit === 'wing' && !this.lent ? 'wing' : 'chute') : this.kind; if (!fell) this.fresh(); this.flights++; this.shown = 0;
    openCanopy(p, kind, kind === 'wing' ? this.own?.stats : null); this.was = true; this.peak = 0; if (auto) this.message('AUTOMATSKO OTVARANJE', fell ? 'zadnji čas' : this.touch() ? 'gumb Otvori otvara i ranije' : 'Space otvara i ranije', 'warn');
  }

  /** One step of physics. True when I fly, then the ride does not move me. */
  step(dt, keys) {
    const p = this.player, press = keys.jump && !this.was; this.was = keys.jump;
    if (p.mode === 'fall') { if ((press && p.fly.time > 0.7) || high(p) < SAFE) this.open(!press); else { this.count(dt); stepFall(p, dt, keys); return true; } }
    if (p.mode === 'fly') { this.count(dt); stepFly(p, dt, { ...keys, roll: keys.jump && p.fly.time > 0.8 }); return true; }
    const air = p.mode === 'air' || (p.mode === 'walk' && p.footAir); if (!air || !this.kit || p.inside) { this.peak = 0; return false; }
    const h = high(p); this.peak = Math.max(this.peak, h);
    if (press && this.ready(h)) this.open(); else if (this.peak > LOW + 7 && p.vel.y < -9 && h / -p.vel.y < (this.kind === 'wing' ? 1.2 : 1.5)) this.open(true); else return false;
    return true;
  }
  ready(h = high(this.player)) { const p = this.player; return this.kind === 'wing' ? h > 0.3 && (h > 6 || Math.hypot(p.vel.x, p.vel.z) > 6) : h > 6; }
  count(dt) { const p = this.player; this.top = Math.max(this.top, high(p)); this.dist += Math.hypot(p.vel.x, p.vel.z) * dt; this.time += dt; }

  /** What happened in the air. */
  event(e) {
    const { player: p } = this;
    if (e.type === 'open') this.sound.canopy(e.kind === 'wing' ? 0.8 : 1);
    else if (e.type === 'roll') this.sound.hit(0.3, 900);
    else if (e.type === 'touch') {
      if (e.first) this.sound.hit(0.25 + Math.min(0.6, e.impact * 0.08), 240); const hit = !this.scored && this.top > 35 && !this.race() && targetAt(p.pos.x, p.pos.z);
      if (hit) { this.scored = true; const money = PAY[hit.ring]; this.gain({ money, xp: money }); this.message(hit.ring ? 'U KRUGU!' : 'PUN POGODAK!', `${hit.off.toFixed(1).replace('.', ',')} m od sredine · +${money} €`, 'good'); this.sound.hit(0.8, 900); }
    } else if (e.type === 'close') { this.sound.hit(0.3, 520); if (this.dist > 150 && !this.scored && !this.race()) this.message('SLETIO SI', `${whole(this.dist)} · ${Math.round(this.time)} s`, 'good'); if (this.top > 5) this.fresh(); }
  }

  /** Every frame. t: the shared clock. */
  update(dt, t) {
    const p = this.player, still = !p.inside && !p.craft && (p.mode === 'ground' || p.mode === 'walk'), e = still ? exitAt(p.pos.x, p.pos.z) : null; this.shown += dt;
    if (e && this.here !== e) { this.here = e; if (!this.kit) { this.kit = p.onFoot ? 'chute' : 'wing'; this.lent = true; } if (!this.race()) { this.message(e.name, p.onFoot ? 'padobran je na leđima, zatrči se i skoči' : 'krilo je na leđima, zaleti se preko ruba', 'good'); this.sound.hit(0.4, 420); } }
    if (this.inRace && this.kit !== 'wing') { this.kit = 'wing'; this.lent = !this.own; }
    this.away = still && !e && !p.footAir ? this.away + dt : 0; if (this.away > 1.5) { this.here = null; if (this.lent && !this.inRace) { this.kit = ''; this.lent = false; } }
    if (!this.lent && this.kit && !this.own) this.kit = '';
    if (!this.on) this.shown = 0;
    this.near = this.soarers.filter((s) => flat(s.e, p.pos) < 1100); for (const s of this.near) s.move(t);
  }
  /** People in the air for the crowd to draw. */
  get people() { return this.near.filter((s) => flat(s.p.pos, this.player.pos) < 260); }

  get hint() {
    const p = this.player, touch = this.touch(); if (this.canJump) return touch ? 'F: iskoči' : 'F: iskoči s padobranom';
    if (p.mode === 'fall') return touch ? '' : 'Space: otvori padobran';
    if (p.mode === 'fly') { if (p.fly.snow) return touch ? '' : 'S: poleti · F: sklopi krilo'; return touch || this.shown > KNOW || this.flights > TEACH ? '' : p.fly.kind === 'wing' ? 'A D skreći · W obruši se · S gore · Space + A D okret' : 'A D skreći · W brže dolje · S koči prije slijetanja'; }
    if (p.craft || p.inside || !this.kit) return ''; if (p.mode === 'air' || p.footAir) return this.ready() && !touch ? `Space: otvori ${this.kind === 'wing' ? 'krilo' : 'padobran'}` : '';
    return this.here && this.away === 0 && !p.onFoot && !this.race() ? `3: uzmi ${this.kit === 'wing' ? 'padobran' : 'krilo'}` : '';
  }
  text() { const p = this.player; return p.mode === 'fall' ? `SLOBODAN PAD · ${Math.round(high(p))} m` : p.mode === 'fly' ? `${CANOPY[p.fly.kind].name} · ${p.fly.snow ? 'na snijegu' : Math.max(0, Math.round(high(p))) + ' m'}` : null; }
  /** Circles to land in, for the radar. */
  marks() { if (!this.on || this.race()) return []; const t = [...targets].sort((a, b) => flat(a, this.player.pos) - flat(b, this.player.pos))[0]; return [{ x: t.x, z: t.z, name: t.name }]; }
  /** Every open canopy: { key, p, at, look }. */
  list(at, look) { const out = []; if (this.player.mode === 'fly') out.push({ key: 'me', p: this.player, at, look }); for (const f of this.friends.list) if (f.here && f.p.mode === 'fly') out.push({ key: f.peer.id, p: f.p, at: f.p.pos, look: f.peer.look }); for (const s of this.near) out.push({ key: 'npc' + s.e.n + s.k, p: s.p, at: s.p.pos, look: s.rider.look }); return out; }
}
export { RINGS };
