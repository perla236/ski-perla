// The bots of a mass race. They ride with the same physics as the player, take shortcuts, push and fall.
// In a room one of the racers does the thinking for all bots and tells the others where they are.
import { Npc, seeded } from './crowd.js';
import { wrapAngle } from './physics.js';
import { stepSled } from './craft.js';
import { WORLD, features, featureAt, clamp, surfaceHeight, surfaceNormal, mulberry32 } from './world.js';
import { FIELD, Tracker, botSpot, nearest, wayOf } from './mass.js';
import { Timeline } from './net.js';

const NAMES = ['Zvonko', 'Lednjak', 'Baka Mara', 'Turbo Tin', 'Joža', 'Snježna Seka', 'Brzi Gonzo', 'Medo', 'Kika', 'Štef', 'Cobra', 'Doktor Pad', 'Vjeverica', 'Hrvoje', 'Princ Praha', 'Lavina', 'Mirko Rub', 'Žuti', 'Tetka', 'Bura'];
const SAY = ['Makni se!', 'Moj prečac!', 'Hahaha!', 'Tko me gurnuo?!', 'Vidimo se na cilju!', 'Auuu!', 'Nije fer!'];
const SPEED = { ski: 29, board: 23, foot: 6.8, sled: 31 }, GEARS = ['ski', 'board', 'foot', 'sled'], MODES = ['ground', 'air', 'crash', 'walk', 'drive'];
export const RATE = 125, ROW = 10; // ms between messages about the bots; numbers per bot
const SILENT = 1300;               // ms without news before somebody else takes over
const none = () => ({ steer: 0, fwd: false, back: false, jump: false });

/** Changes what somebody rides without stopping them. False while that is not possible. */
export function equip(p, gear) {
  const now = p.mode === 'drive' ? 'sled' : p.onFoot ? 'foot' : p.style;
  if (now === gear) return true;
  if (p.mode === 'crash' || p.mode === 'lift' || (p.mode === 'air' && gear === 'foot') || p.footAir) return false;
  if (gear === 'sled') {
    p.craft = { kind: 'sled', seat: 0, host: p.num ?? -1, air: p.mode === 'air', power: 0.35, foot: false, race: true };
    p.mode = 'drive'; p.onFoot = false; p.riding = true; p.flip = 0; p.flipRate = 0; p.tuck = p.braking = p.pushing = false; p.charge = 0; p.jumpHeld = false;
    return true;
  }
  const air = p.mode === 'air' || p.craft?.air;
  p.craft = null; p.riding = false; p.onFoot = gear === 'foot';
  p.mode = gear === 'foot' ? 'walk' : air ? 'air' : 'ground'; p.footAir = false; p.charge = 0; p.jumpHeld = false; p.tuck = p.braking = p.pushing = false;
  if (gear !== 'foot') p.style = gear;
  return true;
}

/** Two racers touching: pushes `a` off and says who falls. Running into someone from behind mostly costs them, not you. */
export function clash(a, b, reach = 0.8) {
  const dx = a.pos.x - b.pos.x, dz = a.pos.z - b.pos.z, d = Math.hypot(dx, dz);
  if (d > reach || Math.abs(a.pos.y - b.pos.y) > 1.6) return null;
  const nx = d > 0.01 ? dx / d : 1, nz = d > 0.01 ? dz / d : 0, mine = -(a.vel.x * nx + a.vel.z * nz), theirs = b.vel.x * nx + b.vel.z * nz, into = mine + theirs;
  return { nx, nz, depth: reach - d, into, me: into > 13 || (into > 6.5 && theirs > mine), other: into > 13 || (into > 6.5 && mine >= theirs) };
}
const reachOf = (a, b) => (a.mode === 'drive' || b.mode === 'drive' ? 1.5 : 0.8);

class Bot extends Npc {
  constructor(n, course) {
    super('racer');
    this.n = n; this.name = NAMES[n % NAMES.length]; this.course = course; this.scale = 0.94 + ((n * 7) % 10) / 100; this.kind = { say: SAY };
    this.tracker = new Tracker(course); this.time = 0; this.line = null; this.idle = 0;
  }
  /** Everything about how this one rides. */
  tune(rnd) {
    this.skill = 0.8 + 0.27 * (((this.n * 7) % FIELD) / (FIELD - 1)) + (rnd() - 0.5) * 0.05;
    this.lane = (rnd() - 0.5) * 1.7; this.phase = rnd() * 6.28; this.wild = rnd(); this.jumps = rnd() < 0.55;
    this.way = wayOf(this.course, this.course.cuts.filter(() => rnd() < 0.42).map((c) => c.id)); this.i = 0; this.t = 0;
  }
  dressFor(gear) { if (gear !== 'foot' && gear !== 'sled' && this.worn !== gear) { this.worn = gear; this.rider.dress(gear, this.rider.look); } this.noGear = gear === 'sled'; }
  get gear() { return this.p.mode === 'drive' ? 'sled' : this.p.onFoot ? 'foot' : this.p.style; }
  put(x, z, yaw, speed = 0) {
    const { p } = this, gear = this.gear;
    p.craft = null; p.riding = false; p.onFoot = gear === 'foot'; p.placeAt(x, z); p.yaw = yaw; p.vel.set(Math.sin(yaw) * speed, 0, Math.cos(yaw) * speed);
    if (gear === 'sled') equip(p, 'sled');
    this.ragdoll = null; this.fallen = 0; this.idle = 0; p.events.length = 0;
  }
  heading(i) { const a = this.way[Math.min(i, this.way.length - 2)], b = this.way[Math.min(i + 1, this.way.length - 1)]; return Math.atan2(b.x - a.x, b.z - a.z); }

  think(dt, t, lead, bumps) {
    const { p, way } = this, input = none(), n = nearest(way, p.pos.x, p.pos.z, this.i - 3, this.i + 14); this.i = n.i; this.t = n.t;
    const here = way[n.i], gear = here.gear, speed = p.speed;
    if (this.time) { input.back = true; input.steer = clamp(this.lane, -0.4, 0.4); return input; }
    if (equip(p, gear)) this.dressFor(gear);
    if ((this.rise = Math.max(0, (this.rise || 0) - dt)) && p.mode === 'ground') { input.back = true; return input; } // getting up
    // A point ahead on the way, off to this one's side of it.
    let k = n.i, far = Math.max(gear === 'foot' ? 4 : 8, speed * 0.72);
    while (k < way.length - 2 && far > 0) { far -= Math.hypot(way[k + 1].x - way[k].x, way[k + 1].z - way[k].z); k++; }
    const q = way[k], yaw = this.heading(k), room = Math.min(q.room, 9), side = clamp(this.lane + Math.sin(q.s / 34 + this.phase) * 0.35, -1, 1) * room;
    let tx = q.x + Math.cos(yaw) * side, tz = q.z - Math.sin(yaw) * side;
    // Slower into bends; the better ones carry more speed. Those behind the real players try harder.
    const bend = Math.abs(wrapAngle(this.heading(Math.min(k + 4, way.length - 2)) - this.heading(n.i))), hurry = lead === null ? 1 : clamp(1 - (here.s - lead - 25) / 900, 0.84, 1.14);
    let want = Math.min(SPEED[gear], Math.sqrt((gear === 'sled' ? 280 : 400) / Math.max(0.2, bend)), here.cut ? 19 + this.wild * 4 : 99) * this.skill * hurry;
    if (gear !== 'foot' && gear !== 'sled') for (const f of this.course.bumps) {
      const l = f.local(p.pos.x, p.pos.z);
      if (l.s > -1 || l.s < -42 || Math.abs(l.w) > f.W / 2 + 7) continue;
      if (this.jumps && f.H < 4 && !['log', 'logjam', 'rail', 'box'].includes(f.kind)) { if (l.s < -4) ({ x: tx, z: tz } = f.toWorld(1, 0)); want = Math.min(want, f.H > 2.6 ? 21 : 19); }
      else { const w = f.local(tx, tz).w, out = f.W / 2 + 2; if (Math.abs(w) < out) ({ x: tx, z: tz } = f.toWorld(1, (w < 0 ? -1 : 1) * out)); }
      break;
    }
    // Room for the ones right ahead, unless this is one of the pushy ones.
    if (this.wild < 0.7) for (const o of bumps) {
      if (o === p) continue;
      const dx = o.pos.x - p.pos.x, dz = o.pos.z - p.pos.z, d = Math.hypot(dx, dz); if (d > 9 || d < 0.1) continue;
      const s = Math.sin(p.yaw), c = Math.cos(p.yaw), ahead = dx * s + dz * c, left = dx * c - dz * s;
      if (ahead > 0 && Math.abs(left) < 1.7) { const go = left > 0 ? -2.2 : 2.2; tx += c * go; tz -= s * go; }
    }
    const err = wrapAngle(Math.atan2(tx - p.pos.x, tz - p.pos.z) - p.yaw);
    if (gear === 'foot') { input.fwd = input.run = true; input.camYaw = p.yaw + err; return input; }
    if (p.mode === 'air') { if (this.jumps && p.airTime > 0.25 && this.wild > 0.45 && Math.abs(p.spinTotal) < 5.7) input.steer = this.lane > 0 ? 1 : -1; return input; }
    input.steer = clamp(err * (gear === 'sled' ? 2 : 2.7), -1, 1);
    if (speed > want * 1.08) input.back = true; else if (gear === 'sled' ? speed < want : speed < 5 || (speed < want && Math.abs(err) < 0.3)) input.fwd = true;
    if (gear !== 'sled' && t > 4 && Math.random() < dt * clamp(speed / 20, 0, 1.5) * (0.004 + 0.012 * this.wild)) p.crash('');
    return input;
  }

  /** Physics of one bot, done on one computer only. */
  ride(dt, t, crowd, player, lead, bumps) {
    const { p } = this, near = Math.hypot(p.pos.x - player.pos.x, p.pos.z - player.pos.z) < 160;
    if (this.down) {
      const gear = this.gearBefore; p.craft = null; p.riding = false; p.onFoot = false;
      this.noGear = gear === 'sled'; super.update(dt, crowd, player, near);
      if (!this.down) { this.rise = 0.8; const a = this.way[this.i]; if (Math.hypot(a.x - p.pos.x, a.z - p.pos.z) > 14) this.put(a.x, a.z, this.heading(this.i)); p.yaw = this.heading(this.i); p.events.length = 0; }
      return;
    }
    const input = this.think(dt, t, lead, bumps); this.gearBefore = this.gear;
    if (p.mode === 'drive') stepSled(p, dt, input); else p.step(dt, input);
    for (const e of p.events) if (e.type === 'land') this.rider.landDip = 0.2;
    if (!this.down) p.events.length = 0;
    this.tracker.jump(this.time ? this.course.length : this.way[this.i].s + (this.way[this.i + 1].s - this.way[this.i].s) * this.t);
    if (!this.time && this.tracker.s > this.course.length - 6) this.time = t;
    this.idle = p.speed < 0.8 && !this.time ? this.idle + dt : 0;
    if (this.tracker.s > (this.best ?? -9) + 6) { this.best = this.tracker.s; this.lost = 0; } else this.lost = (this.lost || 0) + dt; // going round in circles
    if (this.idle > 2.5 || (this.lost > 9 && !this.time)) { const k = Math.min(this.i + 2, this.way.length - 2), a = this.way[k]; this.i = k; this.lost = 0; this.put(a.x, a.z, this.heading(k), 5); }
  }

  /** Where another computer says this one is. */
  follow(dt, now, crowd, player) {
    const s = this.line?.at(now), { p } = this; if (!s) return;
    const n = s.n; p.prev.copy(p.pos);
    if (s.mode === 'crash') {
      if (!this.fell) { this.fell = true; p.pos.set(n[0], n[1], n[2]); p.vel.set(n[3], n[4], n[5]); p.craft = null; p.riding = p.onFoot = false; p.mode = 'crash'; this.fallen = 0; }
      if (this.down) super.update(dt, crowd, player, Math.hypot(p.pos.x - player.pos.x, p.pos.z - player.pos.z) < 160);
      return;
    }
    if (this.fell) { this.fell = false; if (this.ragdoll) this.rider.endCrash(); this.ragdoll = null; this.fallen = 0; p.mode = 'ground'; }
    if (this.gear !== s.gear) { p.mode = 'ground'; p.footAir = false; equip(p, s.gear); }
    this.dressFor(s.gear); p.mode = s.mode;
    p.pos.set(n[0], n[1], n[2]); p.vel.set(n[3], n[4], n[5]); p.yaw = n[9]; surfaceNormal(n[0], n[2], p.normal); p.up.copy(p.onFoot ? UP : p.normal);
    p.airTime = s.mode === 'air' ? p.airTime + dt : 0; if (p.craft) p.craft.air = p.pos.y - surfaceHeight(p.pos.x, p.pos.z) > 0.3;
    if (Math.hypot(p.pos.x - p.prev.x, p.pos.z - p.prev.z) > 6) p.prev.copy(p.pos);
  }
}
const UP = { x: 0, y: 1, z: 0 }, r2 = (v) => Math.round(v * 100) / 100, r1 = (v) => Math.round(v * 10) / 10;

export class BotPack {
  /** at: time of the start on the shared clock, also what the bots are made from. */
  constructor(course, at) {
    this.course = course; this.at = at; this.leading = false; this.from = null; this.heardAt = -1e9; this.sent = 0; this.real = 1; this.lead = null; this.time = -1; this.last = null; this.rams = [];
    course.bumps ??= features.filter((f) => f.kind !== 'pipe' && f.L < 70 && course.line.some((p) => Math.hypot(p.x - f.x, p.z - f.z) < 26));
    const seed = Math.floor(at * 10) % 2147483647;
    this.all = seeded(seed, (rnd) => Array.from({ length: FIELD - 1 }, (_, n) => { const b = new Bot(n, course); b.tune(rnd); return b; }));
    this.toStart();
  }
  /** Bots left over once the real players have their places. */
  get bots() { return this.all.slice(0, Math.max(0, FIELD - this.real)); }
  toStart() { for (const b of this.all) { const s = botSpot(this.course, b.n); b.p.onFoot = false; b.p.craft = null; b.p.style = this.course.first.gear; b.put(s.x, s.z, s.yaw); b.dressFor(this.course.first.gear); b.gearBefore = b.gear; } }

  step(dt, crowd, player) {
    const { bots } = this;
    if (this.time < 0) { for (const b of bots) b.p.prev.copy(b.p.pos); return; }
    if (!this.leading) { const now = performance.now(); for (const b of bots) b.follow(dt, now, crowd, player); return; }
    const bumps = [player, ...(this.others || []), ...bots.map((b) => b.p)].filter((p) => p.mode !== 'crash');
    for (const b of bots) b.ride(dt, this.time, crowd, player, this.lead, bumps);
    // Shoving among themselves.
    for (let i = 0; i < bots.length; i++) for (let j = i + 1; j < bots.length; j++) {
      const a = bots[i], b = bots[j]; if (a.down || b.down) continue;
      if (Math.abs(a.p.pos.x - b.p.pos.x) > 1.5) continue;
      const c = clash(a.p, b.p, reachOf(a.p, b.p)); if (!c) continue;
      a.p.pos.x += c.nx * c.depth / 2; a.p.pos.z += c.nz * c.depth / 2; b.p.pos.x -= c.nx * c.depth / 2; b.p.pos.z -= c.nz * c.depth / 2;
      if (c.into <= 0) continue;
      a.p.vel.x += c.nx * c.into * 0.6; a.p.vel.z += c.nz * c.into * 0.6; b.p.vel.x -= c.nx * c.into * 0.6; b.p.vel.z -= c.nz * c.into * 0.6;
      if (c.me && a.wild > 0.3) a.p.crash(''); if (c.other && b.wild > 0.3) b.p.crash('');
    }
  }
  /** Bumps with the player. True when the player falls. */
  collide(player) {
    if (this.time < 0 || player.mode === 'drive' && player.craft?.kind !== 'sled') return false;
    for (const b of this.bots) {
      if (b.down) continue;
      const c = clash(player, b.p, reachOf(player, b.p)); if (!c) continue;
      player.pos.x += c.nx * c.depth; player.pos.z += c.nz * c.depth;
      if (player.mode !== 'air' && !player.craft?.air) player.pos.y = surfaceHeight(player.pos.x, player.pos.z);
      if (c.into <= 0) continue;
      player.vel.x += c.nx * c.into * 0.55; player.vel.z += c.nz * c.into * 0.55;
      if (c.into > 2) this.shoved = c.into;
      if (this.leading) { b.p.vel.x -= c.nx * c.into * 0.8; b.p.vel.z -= c.nz * c.into * 0.8; if (c.other) b.p.crash(''); } else if (c.other) this.rams.push(b.n);
      if (c.me) return true;
    }
    return false;
  }
  /** Somebody else ran one over. */
  rammed(n) { const b = this.all[n]; if (this.leading && b && !b.down && !b.time) b.p.crash(''); }

  /** Who does the thinking. rank: my place among the racers still on the course; now: ms of this computer. */
  settle(now, rank, alone) {
    const gap = this.last === null ? 0 : now - this.last; this.last = now;
    if (alone) { this.take(); return; }
    if (this.leading && gap > 1000) { this.leading = false; this.heardAt = now; this.from = null; } // was asleep; somebody may have taken over
    if (!this.leading && now - Math.max(this.heardAt, this.begin ?? now) > SILENT * (rank + 1) * 0.6 && this.time >= 0) this.take();
    if (this.time < 0) { this.begin = now; if (rank === 0) this.take(); else this.leading = false; }
  }
  take() {
    if (this.leading) return;
    this.leading = true; this.from = null;
    // Carry on from where they were seen last.
    if (this.time > 0) for (const b of this.all) { b.i = nearest(b.way, b.p.pos.x, b.p.pos.z).i; b.gearBefore = b.gear; b.fell = false; b.p.events.length = 0; if (b.p.mode === 'air') b.p.airTime = 0; }
  }
  /** Message about all bots, or null when it is not time for one. */
  pack(now) {
    if (!this.leading || this.time < 0 || now - this.sent < RATE) return null;
    this.sent = now; const rows = [];
    for (const b of this.bots) { const { p } = b; rows.push(MODES.indexOf(p.mode) * 4 + GEARS.indexOf(b.down ? b.gearBefore || 'ski' : b.gear), r2(p.pos.x), r2(p.pos.y), r2(p.pos.z), r1(p.vel.x), r1(p.vel.y), r1(p.vel.z), r2(p.yaw), Math.round(b.tracker.s), r2(b.time)); }
    return { c: this.course.id, at: this.at, t: Math.round(now), b: rows };
  }
  /** Takes in such a message. id: who sent it; mine: my own id. */
  hear(id, mine, m, now) {
    if (!m || m.c !== this.course.id || !(Math.abs(m.at - this.at) < 0.02) || !Number.isFinite(m.t) || !Array.isArray(m.b) || m.b.length % ROW || m.b.length > ROW * (FIELD - 1) || !m.b.every(Number.isFinite)) return;
    if (this.leading && mine < id) return; // the lower id keeps the job
    if (this.from && this.from !== id && now - this.heardAt < 900 && this.from < id) return;
    if (this.from !== id) for (const b of this.all) b.line = new Timeline(230);
    this.leading = false; this.from = id; this.heardAt = now; this.real = FIELD - m.b.length / ROW;
    for (let n = 0; n < m.b.length / ROW; n++) {
      const [code, x, y, z, vx, vy, vz, yaw, s, time] = m.b.slice(n * ROW, n * ROW + ROW), b = this.all[n], v = (q) => clamp(q, -80, 80), mode = MODES[code >> 2], gear = GEARS[code & 3];
      if (!mode || !gear) continue;
      b.line.add({ t: m.t, mode, gear, n: [clamp(x, -3200, 3200), clamp(y, -300, 1500), clamp(z, WORLD.minZ, WORLD.maxZ), v(vx), v(vy), v(vz), 0, 1, 0, yaw % 100, 0, 0, 0] }, now);
      b.tracker.jump(clamp(s, 0, this.course.length)); if (time >= this.course.least && time < 3600) b.time = time;
    }
  }
}
