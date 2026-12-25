// Messing about with the crew between runs: snowballs, gestures and raised glasses. The thrower decides who was hit,
// the one who was hit decides what it does to them. No page and no scene here; see funview.js.
import { Snowballs, FILL, REST, lob, pickTarget, readBall, speedOf } from './snowball.js';
import { GESTURES } from './gesture.js';
import { clamp } from './world.js';

export const GLASS = 90, UP = 6, CLOSE = 2.7, CHEER = 180, SHY = 4; // seconds a drink stays in hand and a glass stays up; metres; seconds of the bonus; seconds before a ball can knock you down again
const HIT = ['Ej!', 'Čekaj samo!', 'Pogodio si me!', 'Sad ću ja tebe!', 'Haha, hladno!'], MISS = ['Promašaj!', 'Haha!', 'Evo ti!'], WET = ['Hrana mi je mokra!', 'Ej, pazi čaj!', 'Hladno!'], GROWL = ['GRRR!', 'UAAARGH!', 'HRRR!'];
const pick = (l) => l[Math.floor(Math.random() * l.length)], r2 = (v) => Math.round(v * 100) / 100;
export const PUBS = ['pub', 'pizzeria', 'bakery', 'home'];

export class Fun {
  /** ctx: { player, rider, body, net, friends(): [Friend], people(): [NPCs who can be hit], guests(): people in the room, ray(): { from, dir }, touch(), no(): why no throwing now or '', soft(): true when nobody may fall, open(): settings, room(): my room,
   *  message, sound, say(npc, text), splat(pos, vel, n), splash(k), shake(k), sip(), cheered() } */
  constructor(ctx) { Object.assign(this, ctx); this.balls = new Snowballs(); this.power = -1; this.rest = 0; this.safe = 0; this.glass = 0; this.up = 0; this.with = new Map(); this.left = 0; this.fights = []; this.answers = []; this.target = null; this.thrown = new Map(); }
  get aiming() { return this.power >= 0; }

  // ---- Snowballs
  hands() { const { pos } = this.player, h = this.rider.joints.haR; return h.lengthSq() ? { x: h.x, y: Math.max(h.y, pos.y + 1.2), z: h.z } : { x: pos.x, y: pos.y + 1.5, z: pos.z }; }
  marks() { return [...this.friends().filter((f) => f.here && f.p.mode !== 'crash').map((f) => ({ pos: f.p.pos, vel: f.p.vel, friend: f })), ...this.people().filter((o) => !o.down).map((o) => ({ pos: o.p.pos, vel: o.p.vel, npc: o }))]; }
  /** Every frame. held: the throwing button is down. */
  aim(dt, held) {
    const { player } = this; this.rest -= dt; const no = this.no();
    if (!held || no) { if (this.aiming && !no) this.throw(); else if (held && no && !this.told && no !== true) { this.told = true; this.message('BEZ GRUDA', no, 'warn'); } if (!held) this.told = false; this.power = -1; this.target = null; player.aim = false; return; }
    if (this.rest > 0) return; this.power = this.power < 0 ? 0 : Math.min(1, this.power + dt / FILL); player.aim = true; player.gesture = 0;
    const { from, dir } = this.ray(); this.target = pickTarget(from, dir, this.marks(), this.touch() ? 0.3 : 0.13);
  }
  throw() {
    const { player } = this, a = this.hands(), speed = speedOf(this.power), { from, dir } = this.ray(), o = this.target; this.rest = REST; this.rider.toss = 0;
    const far = 14 + 26 * Math.max(0, this.power), to = o ? { x: o.pos.x, y: o.pos.y + 1.15, z: o.pos.z } : { x: from.x + dir.x * far, y: from.y + dir.y * far, z: from.z + dir.z * far }, v = lob(a, to, o ? Math.max(speed, Math.hypot(to.x - a.x, to.z - a.z) * 0.75) : speed, o?.vel);
    const k = Math.min(1, 40 / Math.hypot(v.x, v.y, v.z)); v.x *= k; v.y *= k; v.z *= k; this.balls.add('me', a, v); this.sound(0.16, 700); this.body.spend(1.5);
    this.net.tell({ k: 'sb', p: [a.x, a.y, a.z].map(r2), v: [v.x, v.y, v.z].map(r2) }); if (player.onFoot && player.speed < 0.6) player.yaw = Math.atan2(v.x, v.z);
  }
  fly(dt) {
    const marks = this.balls.list.length ? this.marks() : [], me = { pos: this.player.pos, me: true };
    this.balls.step(dt, (b) => (b.by === 'me' ? marks : b.by?.p ? (b.t < 0.1 ? [] : [me]) : [me, ...marks.filter((o) => o.friend !== b.friend)]), (b, o) => {
      this.splat(b.pos, b.vel, o ? 26 : 12); const d = Math.hypot(b.pos.x - this.player.pos.x, b.pos.z - this.player.pos.z); if (d < 50) this.sound(0.35 / (1 + d / 8), 330);
      if (b.by === 'me' && o?.friend) { this.message('POGODAK!', o.friend.peer.nick, 'good'); this.net.tell({ k: 'sh', to: o.friend.peer.id, v: [b.vel.x, b.vel.z].map(r2) }); o.friend.rider.smack = 1; }
      else if (b.by === 'me' && o?.npc) this.angry(o.npc, b.vel);
      else if (b.by?.p && o?.me) { this.smacked(b.vel, false); if (b.by.yeti) { this.shake(0.3); this.message('YETI TE POGODIO!', 'on ima veće grude', 'bad'); } } // one of the crowd got me
      else if (b.by?.p && !o && d < 25 && Math.random() < 0.3) this.say(b.by, pick(b.by.yeti ? GROWL : MISS));
    });
  }
  /** Somebody of the crowd was hit: those who stand about throw back. */
  angry(o, vel) {
    const { p } = o; o.rider.smack = 1; if (o.mode === 'sit') { this.say(o, pick(WET)); return; } this.say(o, pick(o.yeti ? GROWL : HIT));
    if (p.mode === 'ground' && p.speed > 9 && Math.random() < 0.3 && p.crash && !o.soft) { p.crash(''); return; } p.vel.x += vel.x * 0.05; p.vel.z += vel.z * 0.05;
    const f = this.fights.find((f) => f.o === o); if (f) f.n = Math.min(4, f.n + 1); else if (this.fights.length < 5 && !o.soft) this.fights.push({ o, n: 1 + Math.floor(Math.random() * 3), t: 1.1 });
  }
  /** Thrown back, sometimes well. */
  fight(dt) {
    const { player } = this;
    for (const f of [...this.fights]) {
      const { p, rider } = f.o, d = Math.hypot(p.pos.x - player.pos.x, p.pos.z - player.pos.z), over = f.n <= 0 || d > 38 || f.o.down || player.inside || player.mode === 'crash'; f.t -= dt;
      if (over) { p.aim = false; this.fights.splice(this.fights.indexOf(f), 1); continue; } if (this.no() === true) { p.aim = false; continue; }
      const yaw = Math.atan2(player.pos.x - p.pos.x, player.pos.z - p.pos.z); p.aimYaw = yaw; if (p.speed < 0.5) { const e = Math.atan2(Math.sin(yaw - p.yaw), Math.cos(yaw - p.yaw)); p.yaw += e * Math.min(1, dt * 6); }
      p.aim = f.t < 0.6; if (f.t > 0) continue; f.n--; f.t = 1.4 + Math.random(); p.aim = false; rider.toss = 0;
      const off = 0.35 + d * 0.035, to = { x: player.pos.x + (Math.random() - 0.5) * off * 2, y: player.pos.y + 1.1 + (Math.random() - 0.5) * off, z: player.pos.z + (Math.random() - 0.5) * off * 2 }, a = { x: p.pos.x + Math.sin(yaw) * 0.4, y: p.pos.y + (f.o.yeti ? 2.4 : 1.6), z: p.pos.z + Math.cos(yaw) * 0.4 };
      this.balls.add(f.o, a, lob(a, to, Math.max(16, d * 0.8), player.vel));
    }
  }
  /** A ball got me. real: from another player, only then it can knock you over. */
  smacked(vel, real, nick) {
    const { player } = this, l = Math.hypot(vel.x, vel.z) || 1; this.rider.smack = 1; this.splash(1); this.shake(0.12); this.sound(0.5, 240); if (nick) this.message('GRUDA!', `pogodak: ${nick}`, 'bad');
    if (player.mode === 'crash' || player.mode === 'lift' || player.mode === 'drive' || this.soft()) return;
    const fast = player.mode === 'ground' && player.speed > 16; player.vel.x += (vel.x / l) * 1.6; player.vel.z += (vel.z / l) * 1.6; player.yaw += (Math.random() - 0.5) * 0.25;
    if (real && fast && this.safe <= 0 && Math.random() < 0.35) { this.safe = SHY; player.crash('Pogodila te gruda'); }
  }

  // ---- Gestures
  show(n) {
    const g = GESTURES[n], { player } = this; if (!g) return ''; if (player.mode === 'crash' || player.mode === 'drive' || player.airborne) return 'ne sad'; if (g.still && player.speed > 2) return 'prvo stani';
    if (this.up > 0) this.lower(); player.gesture = n; this.left = g.time; this.sound(0.12, 900);
    const near = this.room() ? this.guests().filter((o) => !o.still) : this.people().filter((o) => o.mode !== 'sit' && !o.down && o.p.speed < 3), d = (o) => Math.hypot(o.p.pos.x - player.pos.x, o.p.pos.z - player.pos.z);
    near.filter((o) => d(o) < 12 && !this.fights.some((f) => f.o === o)).sort((a, b) => d(a) - d(b)).slice(0, 5).forEach((o, i) => { const as = ['wave', 'come'].includes(g.id) ? 1 : g.id === 'bow' ? 6 : o.p.mode === 'lift' && g.still ? 4 : n; this.answers = this.answers.filter((a) => a.o !== o); this.answers.push({ o, n: as, wait: 0.5 + i * 0.25 + Math.random() * 0.4, t: Math.min(6, GESTURES[as].time) }); });
    return '';
  }
  gestures(dt) {
    const { player } = this;
    if (player.gesture && ((this.left -= dt) <= 0 || player.mode === 'crash' || player.mode === 'drive' || player.airborne || (GESTURES[player.gesture].still && player.speed > 2.5))) player.gesture = 0;
    for (const a of [...this.answers]) { if (a.wait > 0) { if ((a.wait -= dt) <= 0) a.o.p.gesture = a.n; } else if ((a.t -= dt) <= 0 || a.o.down) { a.o.p.gesture = 0; this.answers.splice(this.answers.indexOf(a), 1); } }
  }

  // ---- Raising a glass
  /** Bought something to drink. */
  poured() { this.glass = GLASS; }
  get inPub() { return PUBS.includes(this.room()?.kind); }
  mates() { const { pos } = this.player; return this.friends().filter((f) => f.here && f.p.toast && f.p.pos.distanceTo(pos) < CLOSE); }
  get hint() { if (!this.inPub || this.up > 0) return ''; const m = this.mates()[0]; return m ? `Q: nazdravi s ${m.peer.nick}` : this.glass > 0 || (this.atHome && this.friends().some((f) => f.here && f.p.pos.distanceTo(this.player.pos) < 5)) ? 'Q: nazdravi' : ''; }
  /** In a cabin there is always something in the cupboard. */
  get atHome() { return this.room()?.kind === 'home'; }
  /** Just bought one, or a friend is waiting with a raised glass: goes before what the place itself offers. */
  get eager() { return this.glass > GLASS - 12 || this.mates().length > 0; }
  raise() {
    if (!this.inPub || this.up > 0) return; if (this.glass <= 0 && !this.atHome && !this.mates().length) { this.message('PRVO NARUČI PIĆE', 'šank je tu', 'warn'); return; }
    this.up = UP; this.player.toast = true; this.player.gesture = 0; this.sound(0.2, 1500);
    const { pos } = this.player, d = (o) => Math.hypot(o.p.pos.x - pos.x, o.p.pos.z - pos.z); this.guests().filter((o) => !o.still && d(o) < CLOSE + 0.6).sort((a, b) => d(a) - d(b)).slice(0, 3).forEach((o, i) => { this.with.set(o, { wait: 0.7 + i * 0.5 }); });
  }
  lower() { this.up = 0; this.player.toast = false; for (const o of this.with.keys()) if (o.p) o.p.toast = false; if ([...this.with.values()].some((w) => w.done)) this.sip(); this.with.clear(); }
  toasts(dt) {
    if (this.glass > 0) this.glass -= dt; if (this.up <= 0) return; if (!this.room()) { this.lower(); return; }
    for (const [o, w] of this.with) if (w.wait !== undefined && !w.done) { w.wait -= dt; if (w.wait < 0.5) o.p.toast = true; if (w.wait < 0) { w.done = true; this.clink(null); } }
    for (const f of this.mates()) if (!this.with.get(f.peer.id)) { this.with.set(f.peer.id, { done: true }); this.net.tell({ k: 'cl' }, f.peer); this.clink(f.peer.nick); }
    if ((this.up -= dt) <= 0) this.lower();
  }
  clink(nick) {
    this.sound(0.32, 2600, 0.12); this.rider.clink = 1; const { body } = this;
    if (!nick) { body.stamina = Math.min(body.max.stamina, body.stamina + 10); if (![...this.with.keys()].some((k) => typeof k === 'string')) this.message('ŽIVJELI!', 'stamina +10', 'good'); return; }
    const old = body.cheer?.left > 0 ? body.cheer.pay : 1; body.cheer = { pay: Math.min(1.15, old + (old > 1 && this.last === nick ? 0 : 0.05)), left: CHEER }; this.last = nick; body.stamina = body.max.stamina;
    this.message('ŽIVJELI!', `${nick} · zarada od trikova +${Math.round((body.cheer.pay - 1) * 100)} %, 3 min`, 'good'); this.cheered();
  }

  /** held: the throwing button; everything else that goes on by itself. */
  update(dt, held) {
    this.safe -= dt; if (this.player.mode === 'crash') this.safe = SHY; const { body } = this; if (body.cheer && (body.cheer.left -= dt) <= 0) body.cheer = null;
    this.aim(dt, held); this.fight(dt); this.fly(dt); this.gestures(dt); this.toasts(dt);
  }
  /** Whatever was going on ends, e.g. on the way to the menu. */
  stop() { this.power = -1; this.target = null; this.player.aim = false; this.player.gesture = 0; if (this.up > 0) this.lower(); this.glass = 0; this.balls.list.length = 0; for (const f of this.fights) f.o.p.aim = false; this.fights.length = 0; }

  /** sb a throw, sh a hit, cl two glasses. f: the Friend it came from. */
  hear(f, m, now) {
    if (!f) return; const id = f.peer.id;
    if (m.k === 'sb') { const b = readBall(m), last = this.thrown.get(id); if (!b || !f.here || (last && now - last.t < 300) || Math.hypot(b.pos.x - f.p.pos.x, b.pos.z - f.p.pos.z) > 25) return; this.thrown.set(id, { t: now, hit: false }); f.rider.toss = 0; f.p.aim = false; if (!this.open()) return; this.balls.add(id, b.pos, b.vel).friend = f; return; }
    if (m.k === 'sh') {
      const last = this.thrown.get(id); if (!last || last.hit || now - last.t > 6000 || !Array.isArray(m.v) || m.v.length !== 2 || !m.v.every((v) => Number.isFinite(v) && Math.abs(v) < 60)) return; last.hit = true;
      if (m.to !== this.net.id) { const o = this.friends().find((o) => o.peer.id === m.to); if (o) o.rider.smack = 1; return; }
      if (!this.open() || this.no() === true || this.player.inside || Math.hypot(f.p.pos.x - this.player.pos.x, f.p.pos.z - this.player.pos.z) > 130) return; this.smacked({ x: m.v[0], z: m.v[1] }, true, f.peer.nick); return;
    }
    if (m.k === 'cl' && this.up > 0 && f.p.pos.distanceTo(this.player.pos) < CLOSE + 1.5 && !this.with.get(id)) { this.with.set(id, { done: true }); this.clink(f.peer.nick); }
  }
}
