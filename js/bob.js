// Four in a bob: pushing to a beat, jumping in, steering, leaning, braking. Friends sit together, bots fill the seats and the other bobs.
// The driver's computer rides the bob; the others ride along with the same rules and are pulled to where it really is. No page here.
import { cleanBob, looksOf, partsOf, readBob } from './bobsave.js';
import { BEAT, JUMP, LATE, NORMAL, PUSH, STAND, TRACKS, bend, drive, fresh, levelAt, place, push, rest, rideOf, slide, splitsOf, stroke, trackById, upOf, wall } from './bobtrack.js';
import { Npc, seeded } from './crowd.js';
import { Vector3 } from '../vendor/three.module.js';
import { courseById } from './races.js';
import { TEAMS } from './teamgame.js';
import { clamp, mulberry32, surfaceHeight } from './world.js';

export const JOBS = ['VOZAČ', 'GURAČ', 'GURAČ', 'KOČNIČAR'], GAP = 11, AHEAD = 7;
const HANG = 2.4, SEND = 0.09, X = {}, side = (t, s, w) => { place(t, s, 0, X); return { x: X.x + Math.cos(X.yaw) * w, z: X.z - Math.sin(X.yaw) * w, yaw: X.yaw }; };
for (const t of TRACKS) courseById['bob-' + t.id] = { id: 'bob-' + t.id, name: `Bob, ${t.name}`, least: 36, bob: true, marker: side(t, STAND, 8.5), gates: [], start: side(t, STAND, 8.5) }; // the records know them like any race
export const bobCourses = TRACKS.map((t) => courseById['bob-' + t.id]);
/** Where a ride begins with E: beside the start, and beside the finish for another go. shop: where my own bob stands. */
export const BOBS = TRACKS.flatMap((t) => [{ kind: 'bob', field: t.id, ...side(t, STAND + 1, 8.5), name: `Bob staza, ${t.name}` }, { kind: 'bob', field: t.id, ...side(t, t.L - 8, 8), name: `Bob, još jednom gore`, low: true }]);
export const SHEDS = TRACKS.map((t) => ({ field: t.id, ...side(t, STAND + 9, 8.5), name: 'Radionica boba' }));
export const clock = (t) => `${t.toFixed(2).replace('.', ',')} s`, gapText = (d) => `${d < 0 ? '−' : '+'}${Math.abs(d).toFixed(2).replace('.', ',')} s`;

class BobBot extends Npc {
  constructor(s, n) { super('racer'); const T = TEAMS[s]; this.side = s; this.n = n; this.soft = this.noGear = true; this.scale = 1; this.rider.dress('ski', { ...this.rider.look, jacket: T.color, accent: 0xffffff, pants: T.dark, pattern: 'stripes', head: 'helmet', lid: T.color, lid2: 0xffffff, pack: 'none', neck: 'none', gloves: 0x15161c, boots: 0x15161c }); this.p.mode = 'drive'; this.p.riding = true; }
  update() {}
}
/** One bob on the track: its ride, and the body everybody in it is drawn by. */
const sled = (s) => ({ side: s, start: 0, o: fresh(), pos: new Vector3(), prev: new Vector3(), up: new Vector3(0, 1, 0), vel: new Vector3(), yaw: 0, aboard: [false, false, false, false], power: [0, 0, 0, 0], lean: [0.8, 0.8, 0.8, 0.8], late: [0, 0, 0, 0], steer: 0, brake: 0, time: 0, splits: [], code: null, ride: null, roll: 0 });

export class Bob {
  static title = 'BOB'; static how = 'guraj u ritmu, uskoči i vozi'; static sides = [0, 1, 2, 3]; static size = 4; static together = true; static jobs = JOBS; static order = [0, 3, 1, 2];
  static field(area, at) { return Object.hasOwn(trackById, area) ? area : area === 'jahorina' ? 'trebevic' : area === 'kronplatz' ? 'kronplatz' : TRACKS[Math.floor(at) % 2].id; } static fits(f) { return typeof f === 'string' && Object.hasOwn(trackById, f); }
  constructor(m, at, field) {
    this.m = m; this.t = trackById[field]; this.sleds = this.constructor.sides.map(sled); const seed = Math.floor(at * 10) % 2147483647, rnd = mulberry32(seed + 7); this.all = seeded(seed, () => this.constructor.sides.flatMap((s) => [0, 1, 2, 3].map((n) => new BobBot(s, n)))); this.bots = this.all;
    this.form = this.constructor.sides.map(() => [0.45 + Math.round(rnd() * 5) / 10, 0.35 + Math.round(rnd() * 5) / 10]); // how calm the hand and how strong the legs of a bot crew
    const g = this; this.pack = { get bots() { return g.bots; }, step: (dt) => g.step60(dt), collide: () => false }; this.sent = 0; this.told = 0; this.beat = -1; this.tap = false; this.mine = null; this.best = m.bob?.().best?.[field] || null; this.note = '';
  }
  seats() { return this.list || this.m.roster(); }
  crew(s) { return this.seats().filter((x) => x.side === s); }
  /** Whose computer rides this bob: the driver, or the first real one while a bot steers; undefined for a crew of bots. */
  pilot(s) { const l = this.crew(s).filter((x) => x.bot === undefined); return (l.find((x) => x.n === 0) || l.sort((a, b) => (a.id < b.id ? -1 : 1))[0])?.id; }
  /** Everybody to the start: crews of bots go first, one after the other, then the real ones. */
  ready() {
    const real = [], bots = []; for (const s of this.constructor.sides) (this.crew(s).some((x) => x.bot === undefined) ? real : bots).push(s);
    real.forEach((s, i) => { this.sleds[s].start = this.at + i * GAP; this.sleds[s].ride = null; }); bots.forEach((s, i) => { this.sleds[s].start = this.at - AHEAD * (bots.length - i) - 2; this.sleds[s].ride = rideOf(this.t, ...this.form[s]); this.sleds[s].aboard.fill(false); });
    this.queue = [...bots, ...real]; const me = this.seats().find((x) => x.me); if (me) { this.side = me.side; this.n = me.n; } this.mine = this.sleds[this.side];
    for (const b of this.all) { const x = this.seats().find((x) => x.side === b.side && x.n === b.n); b.on = x?.bot !== undefined; b.name = x?.name; } this.bots = this.all.filter((b) => b.on);
    const { player } = this.m, q = side(this.t, STAND, 0); this.m.place(q.x, q.z, q.yaw, 0); player.onFoot = false; this.settle(this.m.now()); this.sit();
  }
  idle(dt) { const key = this.seats().map((x) => x.id + x.side + x.n).join(); if (key !== this.key) { this.key = key; this.ready(); } this.run(dt, this.m.now(), true); this.sit(); }
  begin() {
    this.ready(); this.code = this.m.bob ? this.m.bob().code : null; if (this.code) this.m.event('c', ...this.code); this.mine.code = this.pilot(this.side) === this.m.id ? this.code : this.mine.code;
    const wait = this.mine.start - this.at; this.m.message(wait > 1 ? 'PRIPREMI SE' : 'GURAJ!', wait > 1 ? `krećete za ${Math.ceil(wait)} s` : JOBS[this.n], 'good');
  }
  /** What the bob of a side looks like, and what its parts do. */
  look(s) { const b = this.sleds[s]; return looksOf(b.code ? readBob(b.code) : cleanBob(null), TEAMS[s].color); }
  parts(b) { return b.code ? partsOf(readBob(b.code)) : NORMAL; }

  // ---- The ride
  /** Moves a bob on by dt. */
  advance(b, dt, t) {
    const { o } = b, on = t - b.start, was = o.s; if (on < 0) return;
    if (b.ride) { const q = b.ride.at(on); o.s = q.s; o.q = q.q; o.v = q.v; o.over = q.over; for (let n = 0; n < 4; n++) b.aboard[n] = o.s > JUMP + n * 1.1; if (!b.time && on >= b.ride.time) this.home(b, b.ride.time, b.ride.splits); return; }
    const parts = this.parts(b), l = this.crew(b.side), hang = b.late.filter((x) => x > 0).length; b.late = b.late.map((x) => Math.max(0, x - dt));
    for (const x of l) if (x.bot !== undefined) { b.power[x.n] = 0.62; if (o.s > JUMP + 1 + x.n) b.aboard[x.n] = true; b.lean[x.n] = 0.75; } else if (!b.aboard[x.n]) { if (x.me ? !b.late[x.n] && o.s > LATE : o.s > LATE + 90) { if (x.me) this.miss(); else b.aboard[x.n] = true; } }
    const lean = (b.lean[1] + b.lean[2] + b.lean[3]) / 3; if (o.s < PUSH) push(o, this.t, dt, b.power.reduce((n, x) => n + x, 0) / 4, parts); else slide(o, this.t, dt, b.steer, Math.min(1, b.brake + hang * 0.09), parts, lean);
    if (b.time) return; const marks = splitsOf(this.t); marks.forEach((s, i) => { if (was < s && o.s >= s && b.splits.length === i) { b.splits.push(on - (o.s - s) / Math.max(1, o.v)); if (b === this.mine) this.split(i); } });
    if (o.s >= this.t.finish && this.pilot(b.side) === this.m.id) { const time = Math.round((on - (o.s - this.t.finish) / Math.max(1, o.v)) * 100) / 100; this.home(b, time, b.splits); this.m.event('f', b.side, time); }
  }
  split(i) { const b = this.mine, base = this.best || this.sleds.find((x) => x.ride)?.ride.splits, d = base && b.splits[i] - base[i]; this.m.message(`MEĐUVRIJEME ${i + 1}`, d === undefined || !base ? clock(b.splits[i]) : this.best ? `${gapText(d)} prema tvom rekordu` : `${gapText(d)} prema prvom bobu`, d > 0 ? 'warn' : 'good'); this.m.sound(0.5, d > 0 ? 420 : 950); }
  home(b, time, splits) {
    if (b.time) return; b.time = time; if (splits.length === 3) b.splits = [...splits]; if (b !== this.mine) { if (this.list) this.m.message(TEAMS[b.side].name, `u cilju · ${clock(time)}`); return; }
    const place = this.sleds.filter((x) => x.time && x.time < time).length + 1, fresh = this.m.timed?.(this.t.id, time, b.splits); this.m.message('CILJ!', fresh ? `${clock(time)} · ${place}. mjesto · tvoj rekord` : `${clock(time)} · ${place}. mjesto`, 'good'); this.m.sound(0.9, 1100); this.m.tone('cheer');
  }
  /** I stood there too long and now hang on behind. */
  miss() { const b = this.mine; b.late[this.n] = HANG; this.m.event('h', HANG); this.m.message('VISIŠ!', 'prekasno, posada te vuče za bobom', 'warn'); this.m.sound(0.7, 240); this.hung = true; }
  climb() { const b = this.mine; b.aboard[this.n] = true; this.m.event('j'); }

  /** Everything but my own bob, sixty times a second with the crowd. */
  step60(dt) { const t = this.m.now(); for (const b of this.sleds) { b.prev.copy(b.pos); if (b === this.mine) continue; if (this.list || b.ride) this.advance(b, dt, t); this.body(b, t); } for (const x of this.bots) if (x.side !== this.side) this.board(x.p, this.sleds[x.side], x.n); }
  run(dt, t, still) { const b = this.mine; if (!still) this.advance(b, dt, t); this.body(b, t); }
  settle(t) { for (const b of this.sleds) { this.body(b, t); b.prev.copy(b.pos); } for (const x of this.all) { this.board(x.p, this.sleds[x.side], x.n); x.p.prev.copy(x.p.pos); } }
  /** Where the bob stands in the world. Those who wait stand beside the track. */
  body(b, t) {
    const { o } = b, i = this.queue?.indexOf(b.side) ?? -1, row = i < 0 ? 0 : this.queue.slice(0, i).filter((s) => t < this.sleds[s].start + 4).length; if (row) { const q = side(this.t, STAND - 1, -3.6 - row * 2.4); b.pos.set(q.x, surfaceHeight(q.x, q.z) + 0.05, q.z); b.yaw = q.yaw; b.up.set(0, 1, 0); b.vel.set(0, 0, 0); b.lifted = true; return; }
    b.lifted = false; const q = place(this.t, o.s, o.q, X); upOf(q, b.up); const over = o.over ? clamp(o.over * 5, 0, 1) * clamp((2.6 - o.over) * 3, 0, 1) : 0; b.roll = over; b.yaw = q.yaw + clamp(o.w / Math.max(6, o.v), -0.3, 0.3); b.pos.set(q.x, q.y, q.z).addScaledVector(b.up, 0.03 + over * 0.42);
    b.vel.set(Math.sin(b.yaw) * o.v, -q.slope * o.v, Math.cos(b.yaw) * o.v); if (over) b.up.applyAxisAngle(X2.set(Math.sin(q.yaw), -q.slope, Math.cos(q.yaw)).normalize(), over * 1.9 * (o.side || Math.sign(o.q) || 1));
  }
  /** Puts somebody on his seat, or beside it while the bob is pushed. */
  board(p, b, n, host = 0) { p.prev.copy(p.pos); p.pos.copy(b.pos); p.up.copy(b.up); p.yaw = b.yaw; p.yawRate = 0; p.vel.copy(b.vel); const c = p.craft?.kind === 'bob' ? p.craft : (p.craft = { kind: 'bob' }); c.seat = n; c.host = host; c.air = !b.aboard[n]; c.hang = !!b.late[n]; p.mode = 'drive'; p.riding = true; }
  /** The same for me. */
  sit() { const p = this.m.player, b = this.mine; this.board(p, b, this.n, this.m.num?.(this.pilot(this.side)) || 0); p.onFoot = p.tuck = p.braking = p.pushing = false; p.flip = p.flipRate = 0; }
  /** The bots in my own bob are drawn with me, not a moment later. */
  glue(at) { for (const x of this.bots) if (x.side === this.side) { this.board(x.p, this.mine, x.n); x.p.pos.copy(at); x.p.prev.copy(at); } }
  /** Where a real player in one of the bobs is drawn; at: where my own bob is, k: how far between two steps. */
  hold(id, at, k) { const x = this.seats().find((x) => x.id === id); if (!x || x.bot !== undefined) return null; const b = this.sleds[x.side], pos = b === this.mine ? HOLD.copy(at) : HOLD.lerpVectors(b.prev, b.pos, k); return { pos, up: b.up, yaw: b.yaw, vel: b.vel, craft: { kind: 'bob', seat: x.n, host: 0, air: !b.aboard[x.n], hang: !!b.late[x.n] } }; }

  /** steer, space: my part of the work. */
  step(dt, keys) {
    const { m } = this, t = m.now(), b = this.mine, { o } = b, on = t - b.start, press = keys.jump && !this.tap; this.tap = !!keys.jump; if (on < 0) { this.run(dt, t, true); this.sit(); return true; }
    if (!this.off) { this.off = true; if (b.start > this.at + 1) { m.message('GURAJ!', JOBS[this.n], 'good'); m.sound(0.9, 1000); } }
    const me = this.n, in1 = b.aboard[me], running = o.s < PUSH; if (!in1 && !b.late[me]) {
      if (press && o.s >= JUMP) { this.climb(); this.note = o.s > PUSH + 2 ? 'u zadnji čas' : 'SAVRŠEN USKOK'; m.sound(0.6, 300); }
      else if (press) { const q = stroke(on); this.good = q; b.power[me] += (q - b.power[me]) * 0.45; this.struck = on; m.event('p', Math.round(b.power[me] * 100) / 100); m.sound(0.25 + q * 0.3, 160 + q * 120); this.note = q === 1 ? 'SAVRŠENO' : q > 0.5 ? 'dobro' : 'van ritma'; }
      if (on - (this.struck || 0) > BEAT * 2.4) b.power[me] *= 1 - 1.6 * dt;
    } else if (!in1 && b.late[me] < 0.1) { b.late[me] = 0; this.climb(); this.note = ''; }
    if (running) { const n = Math.floor(on / BEAT); if (n !== this.beat) { this.beat = n; m.sound(n % 4 ? 0.12 : 0.22, n % 4 ? 900 : 1300); } }
    const mine = this.pilot(this.side) === m.id, driver = me === 0, done = o.s >= this.t.finish;
    if (mine) b.steer = driver ? (b.aboard[0] ? keys.steer || 0 : 0) : drive(o, this.t, 0.75);
    if (!driver && in1 && !running) { const k = bend(this.t, o.s), turn = Math.abs(k) > 0.012, s = keys.steer || 0, good = turn ? (s * k > 0 ? 1 : s ? 0.15 : 0.55) : s ? 0.5 : 1; b.lean[me] += (good - b.lean[me]) * Math.min(1, 4 * dt); this.good = good; if ((this.leant = (this.leant || 0) - dt) < 0 && Math.abs(b.lean[me] - (this.saidLean ?? 0.8)) > 0.12) { this.leant = 0.3; this.saidLean = b.lean[me]; m.event('l', Math.round(b.lean[me] * 100) / 100); } }
    // The brake: whoever sits last pulls it, bots at once, and nobody runs into the end
    const last = this.crew(this.side).find((x) => x.n === 3); if (last.me) { const pull = in1 && !running && (keys.jump || keys.back) || o.s > this.t.finish + 32 ? 1 : 0; if (pull !== b.brake) { b.brake = pull; m.event('b', pull); } } else if (last.bot !== undefined || o.s > this.t.finish + 32) b.brake = done ? 1 : 0;
    this.run(dt, t); this.sit(); if (o.hit > 1) this.bang(o); if (o.over && !this.fell) { this.fell = true; m.message('PREVRTANJE!', 'držite se, posada diže bob', 'bad'); m.sound(1, 110); } if (!o.over) this.fell = false;
    if (mine && b.start && this.real.size && (this.sent -= dt) < 0) { this.sent = SEND; m.event('s', ...[t, o.s, o.v, o.q, o.w, o.over, b.steer].map((v) => Math.round(v * 1000) / 1000)); }
    if (done && !this.pulled) { this.pulled = true; if (last.me && !b.brake) m.message('KOČI!', 'Space ili S', 'warn'); }
    return true;
  }
  bang(o) { this.m.sound(Math.min(1, 0.15 + o.hit * 0.11), 90 + 40 / o.hit); this.m.shake?.(Math.min(0.5, o.hit * 0.07)); this.knock = Math.max(this.knock || 0, o.hit); }
  update(dt) { this.knock = Math.max(0, (this.knock || 0) - dt * 12); }

  // ---- What the others say
  happen(id, e) {
    const x = this.list?.find((x) => x.id === id); if (!x || !e.slice(1).every(Number.isFinite)) return; const b = this.sleds[x.side], [what, a] = e, far = b !== this.mine;
    if (what === 'c') { if (this.pilot(x.side) === id) b.code = e.slice(1, 8).map((v) => (Number.isInteger(v) ? v : 0)); return; }
    if (what === 'p') b.power[x.n] = clamp(a, 0, 1); else if (what === 'j') { if (b.o.s > JUMP - 12) { b.aboard[x.n] = true; b.late[x.n] = 0; } } else if (what === 'h') b.late[x.n] = clamp(a, 0, HANG); else if (what === 'l') b.lean[x.n] = clamp(a, 0, 1); else if (what === 'b') { if (x.n === 3) b.brake = a ? 1 : 0; }
    else if (what === 'f') { if (this.pilot(x.side) === id && a === x.side && e[2] > courseById['bob-' + this.t.id].least && e[2] < 300) this.home(b, e[2], b.splits); }
    else if (what === 's' && this.pilot(x.side) === id && e.length === 8) this.pull(b, e.slice(1), far);
  }
  /** Towards where the driver says it is: his moment, carried on to now. */
  pull(b, [t, s, v, q, w, over, steer]) {
    const { L } = this.t, long = this.m.now() - t; if (s < 0 || s > L || v < 0 || v > 50 || Math.abs(q) > 6 || Math.abs(w) > 20 || long < -1 || long > 2) return; b.steer = clamp(steer, -1, 1); const p = { ...fresh(), s, v, q, w, over: clamp(over, 0, 3) }, { o } = b;
    for (let n = Math.min(60, Math.round(long * 60)); n > 0; n--) if (p.s < PUSH) push(p, this.t, 1 / 60, b.power.reduce((n, x) => n + x, 0) / 4, this.parts(b)); else slide(p, this.t, 1 / 60, b.steer, b.brake, this.parts(b), 0.7);
    const k = Math.abs(p.s - o.s) > 14 ? 1 : 0.22; o.s += (p.s - o.s) * k; o.v += (p.v - o.v) * Math.max(k, 0.5); o.q += (p.q - o.q) * Math.max(k, 0.4); o.w += (p.w - o.w) * Math.max(k, 0.5); if (!!o.over !== !!p.over) o.over = p.over;
  }
  status() { const b = this.mine; return [this.side, b.time || 0]; }
  take(id, s) { const x = this.list?.find((x) => x.id === id); if (x && s[0] === x.side && s[1] > courseById['bob-' + this.t.id].least && s[1] < 300 && this.pilot(x.side) === id) this.home(this.sleds[x.side], s[1], this.sleds[x.side].splits); }
  /** Somebody left: a bot takes his seat. */
  lost(id) { const x = this.list?.find((x) => x.id === id); if (!x) return; x.id = `b${x.side}${x.n}`; x.bot = x.n; const b = this.all[x.side * 4 + x.n]; b.on = true; b.name = x.name; this.bots = this.all.filter((b) => b.on); if (this.sleds[x.side].o.s > PUSH) this.sleds[x.side].aboard[x.n] = true; }

  // ---- Views and the end
  /** Behind the bob, in the channel. */
  camera(at) {
    const b = this.mine, { o } = b, w = this.watch(); if (w || !at) return null; const run = clamp((o.s - 20) / 40, 0, 1), back = 4.6 + 0.7 * run; this.eye = (this.eye ?? o.q) + (o.q - (this.eye ?? o.q)) * 0.1; const q = place(this.t, o.s - back, this.eye * 0.62, EYE), up = upOf(q, UP2), high = 1.75 - 0.05 * run, shift = (1 - run) * -1.7;
    const mid = 0.45, ux = up.x * mid, uy = 1 - mid + up.y * mid, uz = up.z * mid; if (b.lifted) return { x: at.x - Math.sin(b.yaw) * 6 - Math.cos(b.yaw) * 2, y: at.y + 2.2, z: at.z - Math.cos(b.yaw) * 6 + Math.sin(b.yaw) * 2, to: { x: at.x, y: at.y + 0.8, z: at.z }, yaw: b.yaw, fov: 62, rate: 9 };
    const dx = at.x - b.pos.x, dy = at.y - b.pos.y, dz = at.z - b.pos.z; // drawn between two steps
    const f = place(this.t, Math.min(this.t.L, o.s + 5 + o.v * 0.1), o.q * 0.55, AIM); return { x: q.x + ux * high + Math.cos(q.yaw) * shift + dx, y: q.y + uy * high + dy, z: q.z + uz * high - Math.sin(q.yaw) * shift + dz, to: { x: f.x + dx, y: f.y + 0.75 + dy, z: f.z + dz }, yaw: q.yaw, fov: 64 + clamp(o.v / 36, 0, 1) * 17, rate: Infinity, roll: clamp(-q.lean * 0.3, -0.42, 0.42) };
  }
  /** When my bob has stopped I watch the next one still on its way. */
  watch() { const b = this.mine; if (!this.list || !b.time || b.o.v > 0.2 || this.m.now() < b.start + b.time + 7) return null; return this.sleds.find((x) => x !== b && !x.time && !x.ride && this.m.now() > x.start) || null; }
  get over() { const b = this.mine, t = this.m.now(), end = b.start + b.time; return b.time ? (b.o.v < 0.2 || t > end + 14) && t > end + 6 && (this.sleds.every((x) => x.time) || t > end + 55) : t > b.start + 170; }
  order() { return this.sleds.map((b) => ({ s: b.side, d: b.time, e: b.time || 1e4 - b.o.s })).sort((a, b) => a.e - b.e); }
  result() { const l = this.order(), place = l.findIndex((x) => x.s === this.side) + 1, me = l[place - 1], c = (x) => clock(x.d); return { place, size: 4, more: this.hung ? 0 : 15, beaten: l.slice(place).reduce((n, q) => n + this.list.filter((x) => x.side === q.s && x.bot === undefined).length, 0), line: me.d ? c(me) : 'nije stigao', table: l.map((x, i) => `${i + 1}. ${TEAMS[x.s].name}${x.d ? ` ${c(x)}` : ''}`).join(' · ') }; }
  text() {
    const b = this.mine, { o } = b, t = clamp((this.m.now() - b.start), 0, b.time || 1e4), bend1 = this.t.bends.find((x) => o.s > x.a - 14 && o.s < x.b), l = this.order(), done = l.filter((x) => x.d);
    return [`${Bob.title} · ${this.t.name}`, `${t.toFixed(1).replace('.', ',')} s · ${Math.round(o.v * 3.6)} km/h · ${o.g.toFixed(1).replace('.', ',')} G`, bend1 ? `zavoj ${bend1.name}` : JOBS[this.n], ...done.map((x, i) => `${i + 1}. ${TEAMS[x.s].name} ${clock(x.d)}`)].join('\n');
  }
  help(touch) {
    const b = this.mine, { o } = b, on = this.m.now() - b.start, tap = touch ? 'Skok' : 'Space'; if (on < 0) return `start za ${Math.ceil(-on)} s · ${tap} u ritmu, pa uskoči`; if (b.late[this.n]) return 'drži se!'; if (!b.aboard[this.n]) return o.s >= JUMP ? `${tap}: USKOČI!` : touch && on > 3 ? '' : this.note ? `${tap} u ritmu · ${this.note}` : `${tap} u ritmu`;
    if (o.s > this.t.finish) return this.n === 3 && !b.brake ? `${tap}: koči` : ''; if (on > (touch ? 10 : 16)) return ''; // on a phone the hint would hide the bob return this.n === 0 ? (touch ? 'palicom upravljaj, drži se zelene crte' : 'A i D: upravljaj, drži se zelene crte') : this.n === 3 ? (touch ? 'naginji se u zavoj, u cilju koči' : 'A i D: naginji se u zavoj · u cilju Space: koči') : touch ? 'naginji se u zavoj' : 'A i D: naginji se u zavoj';
  }
  /** For the gauge: where the bob is across the ice and where it would like to be, −1 left … 1 right, and the beat. */
  gauge() {
    const b = this.mine, { o } = b, on = this.m.now() - b.start; if (!this.list || on < -3 || b.time) return null; if (o.s < PUSH + 4 && !b.aboard[this.n]) { const f = on / BEAT, near = Math.abs(f - Math.round(f)) * 2; return { beat: 1 - near, power: b.power.reduce((n, x) => n + x, 0) / 4, jump: o.s >= JUMP }; }
    if (o.s < PUSH) return null; const far = 4.2, want = rest(this.t, o.s + o.v * 0.3, o.v); return { at: clamp(-o.q / far, -1, 1), want: clamp(-want / far, -1, 1), left: clamp(-wall(this.t, o.s, 1).long / far, -1, 0), right: clamp(wall(this.t, o.s, -1).long / far, 0, 1), knock: this.knock > 1 };
  }
  marks() { return this.sleds.filter((b) => b !== this.mine && !b.time).map((b) => ({ x: b.pos.x, z: b.pos.z, name: TEAMS[b.side].name, event: true })); }
  end() { const p = this.m.player, s = clamp(this.mine.o.s, STAND, this.t.L), q = side(this.t, s, s < 40 ? 8.5 : 6.5); p.craft = null; p.riding = false; this.m.place(q.x, q.z, q.yaw, 0); p.pos.y = Math.max(p.pos.y, surfaceHeight(q.x, q.z)); }
}
const X2 = new Vector3(), HOLD = new Vector3(), EYE = {}, AIM = {}, UP2 = { x: 0, y: 1, z: 0 };
