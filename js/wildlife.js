// Wild animals: where they are at this hour, what frightens them and how a whole herd runs. Everybody in a room works out the same herds from the clock; only a flight has to be told. No rendering.
import { areaAt, areas, clamp, contact, forestDensity, getTerrainHeight, lakeDist, mulberry32, nearBob, nearCave, nearCliff, offPiste, surfaceHeight, treeline, WORLD } from './world.js';
import { nearPath } from './avaline.js';
import { weatherAt } from './sky.js';
import { windAt } from './snow.js';
import { WALK } from './config.js';
import { KINDS, kindOf } from './wildsave.js';

export const SHIFT = 480, SEEN = 420, NEAR = 260, FLIGHTS = 3, LEAVE = 16; // seconds a herd stays (a third of a day), metres: how far they are worked out and drawn, how close the tracks and the dog; flights before they are gone for good; seconds they walk off before the next shift
/** n: how many; home: 'wood' | 'high' | 'edge'; when: how likely in the morning, in the afternoon, at night; shy: metres a person on foot is noticed; run: m/s; size: height with the head up; r: how far apart they stand. */
export const WAYS = {
  srna: { n: [2, 4], home: 'wood', when: [3, 2, 1], shy: 27, run: 13, size: 1.05, r: 7 }, jelen: { n: [3, 4], home: 'wood', when: [2, 1, 2], shy: 32, run: 13.5, size: 1.75, r: 9 },
  divokoza: { n: [3, 5], home: 'high', when: [2, 3, 0], shy: 30, run: 12, size: 1.1, r: 8 }, kozorog: { n: [2, 3], home: 'high', when: [0.35, 0.35, 0], shy: 23, run: 9, size: 1.3, r: 7 },
  zec: { n: [1, 2], home: 'edge', when: [1, 1, 3], shy: 17, run: 14, size: 0.42, r: 4 }, lisica: { n: [1, 1], home: 'wood', when: [1, 1, 3], shy: 23, run: 12, size: 0.62, r: 5 },
  ris: { n: [1, 1], home: 'wood', when: [0, 0, 0.13], shy: 29, run: 13, size: 0.8, r: 5 }, orao: { n: [1, 1], home: 'high', when: [1.4, 1.6, 0], shy: 0, run: 14, size: 1.7, r: 46 },
  sova: { n: [1, 1], home: 'wood', when: [0, 0, 2], shy: 15, run: 9, size: 0.68, r: 0 }, bijeli: { n: [1, 1], home: 'wood', when: [0, 0, 0], shy: 30, run: 15, size: 1.8, r: 6 },
};
const hash = (n) => { const s = Math.sin(n * 91.7 + 47.3) * 24634.6345; return s - Math.floor(s); }, flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), wrap = (a) => a - Math.PI * 2 * Math.round(a / Math.PI / 2), round = (v) => Math.round(v * 100) / 100;
const PER = 6; // herds on every mountain
export const PACKS = areas.length * PER + 1; // and one place for the white stag
const slope = (x, z) => Math.hypot(getTerrainHeight(x + 3, z) - getTerrainHeight(x - 3, z), getTerrainHeight(x, z + 3) - getTerrainHeight(x, z - 3)) / 6;
/** Whether such an animal would stand here: away from people, lifts and places of their own. */
export function suits(home, x, z) {
  if (Math.abs(x) > WORLD.halfW - 60 || z < WORLD.minZ + 60 || z > WORLD.maxZ - 60 || offPiste(x, z) < 38) return false;
  const t = treeline(x, z), wood = forestDensity(x, z); if (home === 'high' ? t > 0.25 : home === 'wood' ? t < 0.8 || wood < 0.25 || wood > 0.95 : t < 0.3 || wood > 0.6) return false;
  if (slope(x, z) > (home === 'high' ? 0.85 : 0.5) || lakeDist(x, z) < 20 || nearBob(x, z, 25) || nearCliff(x, z) || nearCave(x, z) || nearPath(x, z)) return false; return !contact(x, surfaceHeight(x, z) + 0.6, z, 1.2);
}
function place(area, home, rnd) { for (let i = 0; i < 90; i++) { const p = area.toWorld((rnd() - 0.5) * 2000, -1560 + rnd() * 2900); if (areaAt(p.x, p.z) === area && suits(home, p.x, p.z)) return p; } return null; }
/** Herd i of shift n, or null when nothing fitting was found. */
export function packOf(n, i) {
  const rnd = mulberry32(n * 7001 + i * 131 + 5), part = ((n % 3) + 3) % 3, white = i === PACKS - 1; let kind = 'bijeli', area;
  if (white) { if (rnd() > (part === 1 ? 0.12 : 0.4)) return null; area = areas[Math.floor(rnd() * areas.length)]; }
  else { // drawn by how likely they are now; common ones can live in two places of a mountain, rare ones only in one
    const a = Math.floor(i / PER), pick = mulberry32(n * 313 + a * 17 + 3), left = Object.entries(WAYS).map(([id, w]) => [id, w.when[part]]).filter(([, v]) => v > 0); area = areas[a];
    for (let k = 0; k <= i % PER; k++) { let r = pick() * left.reduce((s, [, v]) => s + v, 0), j = 0; while (j < left.length - 1 && (r -= left[j][1]) > 0) j++; kind = left[j][0]; if (['srna', 'zec', 'jelen', 'divokoza'].includes(kind) && left[j][1] > 0.3) left[j][1] *= 0.4; else left.splice(j, 1); if (!left.length) return null; }
  }
  const way = WAYS[kind], p = place(area, way.home, rnd); if (!p) return null; const count = way.n[0] + Math.floor(rnd() * (way.n[1] - way.n[0] + 1));
  return { n, i, kind, way, area: area.id, x: round(p.x), z: round(p.z), seed: n * 41 + i * 7, count, born: n * SHIFT, flights: 0, run: null };
}
/** Where they run: away from yaw, around trees, not over a cliff and rather not across a piste. Points five metres apart. */
export function pathFrom(x, z, yaw, seed, far) {
  const out = [{ x, z }]; let a = yaw, y = getTerrainHeight(x, z);
  for (let k = 0; k * 5 < far; k++) {
    let best = null, least = Infinity; for (const t of [0, 0.3, -0.3, 0.65, -0.65, 1.1, -1.1, 1.7, -1.7]) {
      const b = a + t, nx = x + Math.sin(b) * 5, nz = z + Math.cos(b) * 5, g = getTerrainHeight(nx, nz), h = contact(nx, g + 0.6, nz, 0.9) || contact((x + nx) / 2, (g + y) / 2 + 0.6, (z + nz) / 2, 0.8);
      let c = Math.abs(t) * 1.4 + Math.abs(wrap(b - yaw)) * 0.7 + (h ? 12 : 0) + Math.max(0, Math.abs(g - y) / 5 - 0.6) * 9 + (offPiste(nx, nz) < 12 ? 2.5 : 0) + 0.5 * hash(seed + k * 3 + t); if (Math.abs(nx) > WORLD.halfW - 30 || nz < WORLD.minZ + 30 || nz > WORLD.maxZ - 30) c += 50; if (c < least) { least = c; best = [b, nx, nz, g]; }
    }
    [a, x, z, y] = best; out.push({ x, z });
  }
  return out;
}
const along = (path, s) => { const f = clamp(s / 5, 0, path.length - 1.0001), i = Math.floor(f), a = path[i], b = path[i + 1], k = f - i, l = flat(a, b) || 1; return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, dx: (b.x - a.x) / l, dz: (b.z - a.z) / l }; };
/** Sends the herd running from now on. */
export function flee(p, x, z, yaw, t) { p.flights++; const far = 110 + 70 * hash(p.seed + p.flights), path = pathFrom(x, z, yaw, p.seed + p.flights, far); p.run = { t, x, z, yaw, path, far: (path.length - 1) * 5, time: (path.length - 1) * 5 / p.way.run }; p.x = path.at(-1).x; p.z = path.at(-1).z; p.born = t + p.run.time; }
export const running = (p, t) => !!p.run && t < p.run.time + p.run.t + 2.5;
export const gone = (p, t) => p.flights >= (['bijeli', 'ris', 'sova'].includes(p.kind) ? 1 : FLIGHTS) && t > p.run.t + p.run.time - 0.5;
const STILL = { x: 0, z: 0, y: 0, walk: false, pose: 'graze', special: false };
/** Where animal m of the herd wants to be at time t and what it does there. */
export function wants(p, m, t, out = { ...STILL }) {
  const w = p.way; out.special = false; out.y = 0;
  if (p.kind === 'orao') { const a = t * 0.2 + p.seed, r = w.r + 14 * Math.sin(t * 0.043 + p.seed), x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; out.x = x; out.z = z; out.y = 20 + 7 * Math.sin(t * 0.071); out.walk = true; out.pose = 'soar'; out.special = hash(p.seed + Math.floor(t / 19)) < 0.4 && t % 19 < 1.6; return out; }
  if (p.run && t < p.run.t + p.run.time) { const s = (t - p.run.t - m * 0.16) * w.run, q = along(p.run.path, s), o = m === 0 ? 0 : ((m % 2 ? 1 : -1) * Math.ceil(m / 2) * 1.9) * clamp(s / 14, 0, 1), k = 1 + 0.4 * hash(p.seed + m); out.x = q.x + q.dz * o * k; out.z = q.z - q.dx * o * k; out.walk = true; out.pose = 'run'; if (p.kind === 'sova') out.y = 3 + Math.min(13, Math.max(0, s) * 0.2); return out; }
  if (p.kind === 'sova') { out.x = p.x; out.z = p.z; out.y = 3.05; out.walk = false; out.pose = 'perch'; out.special = hash(p.seed + Math.floor(t / 9)) < 0.3; return out; }
  // Grazing: from one spot to the next, then a while there.
  const step = 13 + 4 * hash(p.seed + m * 5), k = Math.floor((t + m * 3.1) / step), u = t + m * 3.1 - k * step, spot = (i) => { const a = hash(p.seed + m * 13 + i * 1.7) * 6.283, r = (m ? 0.35 + 0.65 * hash(p.seed + m * 29 + i * 2.3) : 0.3 * hash(p.seed + i * 3.3)) * w.r; return { x: p.x + Math.sin(a) * r, z: p.z + Math.cos(a) * r }; };
  const b = hash(p.seed + m * 3 + k) < 0.4 ? spot(k) : spot(k + 1), a = spot(k), d = flat(a, b), go = Math.min(1, u * (p.kind === 'zec' ? 1.6 : 0.95) / Math.max(0.1, d)); out.x = a.x + (b.x - a.x) * go; out.z = a.z + (b.z - a.z) * go; out.walk = go < 1 && d > 0.3;
  const q = hash(p.seed + m * 71 + k * 5.1); out.pose = out.walk ? 'go' : q < 0.2 ? 'lie' : q < 0.42 ? 'stand' : 'graze'; if (!out.walk && u > step - 5.5 && q > 0.62) { out.pose = 'special'; out.special = true; }
  const y = surfaceHeight(out.x, out.z), h = contact(out.x, y + 0.5, out.z, 0.5); if (h) { out.x += h.nx * h.depth; out.z += h.nz * h.depth; } return out;
}
/** How far my presence carries, as a share of the distance a walker is noticed at. o: { mode, speed, onFoot, sneak, craft, wind, snow, dog } and the way to them. */
export function noise(o, dx, dz) {
  const v = o.speed, base = o.craft ? (o.craft === 'heli' || o.craft === 'taxi' ? 4.2 : 3.3) : o.mode === 'crash' ? 2.4 : o.onFoot ? (v < 0.35 ? 0.58 : o.sneak ? 0.72 : v > WALK.speed * 1.2 ? 1.9 : 1) : v < 0.6 ? 0.65 : Math.min(3, 0.8 + v / 9);
  const d = Math.hypot(dx, dz) || 1, smell = (dx * Math.sin(o.wind.dir) + dz * Math.cos(o.wind.dir)) / d; return base * (1 + 0.4 * Math.min(1, o.wind.power * 2) * smell) * (1 - 0.18 * o.snow) * (o.dog ? 1.2 : 1);
}

export class Wildlife {
  /** ctx: { player, net, now(), on(): nature notices me, sneak(): camera up, dog(): pos of a running dog or null, craft(), dogSeek(), say(t), message, heard(kind, m), puff(x, z, n) } */
  constructor(ctx) { Object.assign(this, ctx); this.n = -1; this.packs = new Map(); this.todo = []; this.near = []; this.told = -1; this.wind = { dir: 0, power: 0 }; this.kept = []; this.version = 0; }
  shift(n) {
    this.n = n; this.packs.clear(); this.todo = Array.from({ length: PACKS }, (_, i) => i); this.near = []; this.version++; const late = this.kept.filter((m) => m[1].n === n); this.kept = []; this.late = late;
    const at = this.player.pos, a = areas.indexOf(areaAt(at.x, at.z)); this.todo.sort((x, y) => Math.abs(Math.floor(x / PER) - a) - Math.abs(Math.floor(y / PER) - a) || x - y); // the mountain I am on first
  }
  /** One herd is found per frame, so a new shift costs nothing one can feel. */
  find(i) { const p = packOf(this.n, i); this.packs.set(i, p); if (!p) return null; const { pos } = this.player; if (this.started && flat(p, pos) < 75) p.wait = true; p.members = Array.from({ length: p.count }, () => ({ x: 0, y: 0, z: 0, yaw: 0, speed: 0, turn: 0, pose: 'graze', look: 0, special: false, fresh: true })); p.fear = 0; p.want = { ...STILL }; for (const [who, m] of this.late || []) if (m.i === i) this.flown(m, who); return p; }
  update(dt) {
    const t = this.now(), n = Math.floor(t / SHIFT); if (n !== this.n) this.shift(n); if (this.todo.length) { this.find(this.todo.shift()); if (!this.todo.length) { this.late = null; this.started = true; this.version++; } }
    const { pos } = this.player, w = weatherAt(t), o = this.me ??= {}, wind = windAt(t, w.snow), on = this.on(), dog = on && this.dog(), left = (n + 1) * SHIFT - t; Object.assign(this.wind, wind);
    Object.assign(o, { mode: this.player.mode, speed: this.player.speed, onFoot: this.player.onFoot, sneak: this.sneak(), craft: this.craft(), wind, snow: w.snow, dog: false }); this.near.length = 0; let scared = 0; this.alert = null;
    for (const p of this.packs.values()) {
      if (!p) continue; const d = flat(p, pos), start = p.run ? flat(p.run, pos) : d; p.d = d; if (p.wait && d > 110) p.wait = false; if (Math.min(d, start) > SEEN || p.wait || gone(p, t)) { if (p.shown) { p.shown = false; for (const m of p.members) m.fresh = true; } if (gone(p, t) && p.run && !p.puffed) { p.puffed = true; if (p.kind === 'bijeli' && d < 200) this.puff(p.x, p.z, 60); } continue; }
      p.shown = true; this.near.push(p); if (left < LEAVE && !p.leaving && !running(p, t) && p.kind !== 'orao') { p.leaving = true; const yaw = hash(p.seed + 9) * 6.283; p.flights = Math.min(p.flights, 1); flee(p, round(p.x), round(p.z), yaw, (n + 1) * SHIFT - LEAVE); }
      const run = running(p, t); let close = Infinity, first = null; for (let i = 0; i < p.members.length; i++) { const m = p.members[i]; this.move(dt, p, m, i, t, run); const f = Math.hypot(m.x - pos.x, m.z - pos.z); if (f < close) { close = f; first = m; } } p.close = close; p.first = first;
      if (run || !p.way.shy || !on) { p.fear = Math.max(0, p.fear - dt * 0.4); continue; }
      const dx = first.x - pos.x, dz = first.z - pos.z; o.dog = !!dog && flat(dog, first) < 45; const reach = Math.max(8, p.way.shy * noise(o, dx, dz) * (0.85 + 0.15 * (1 - forestDensity(first.x, first.z)))); p.reach = reach;
      p.fear = close < reach ? p.fear + dt * (0.3 + 1.5 * (1 - close / reach)) : Math.max(0, p.fear - dt * 0.2); if (p.fear > scared) { scared = p.fear; this.alert = p; }
      if (p.fear > 1) this.spook(p, Math.atan2(dx, dz));
    }
    this.fear = Math.min(1, scared); this.near.sort((a, b) => a.close - b.close); this.gossip(t);
  }
  move(dt, p, m, i, t, run) {
    const w = wants(p, i, t, p.want), { pos } = this.player; const alarm = p.fear > 0.35 && !run && w.pose !== 'soar' && w.pose !== 'perch';
    if (m.fresh) { m.fresh = false; m.x = w.x; m.z = w.z; m.speed = 0; m.yaw = hash(p.seed + i) * 6.283; m.y = surfaceHeight(m.x, m.z) + w.y; }
    const dx = w.x - m.x, dz = w.z - m.z, d = Math.hypot(dx, dz), top = w.pose === 'soar' ? 40 : run ? p.way.run * 1.35 : Math.max(p.kind === 'zec' ? 2 : 1.3, d > 6 ? p.way.run * 0.5 : 0), s = alarm ? 0 : Math.min(top, d / Math.max(dt, 1e-4)); if (d > 1e-4 && s > 0) { m.x += dx / d * s * dt; m.z += dz / d * s * dt; }
    const ground = surfaceHeight(m.x, m.z); m.y = w.y ? m.y + (ground + w.y - m.y) * Math.min(1, dt * (w.pose === 'soar' ? 1.2 : 3)) : ground; m.speed += (s - m.speed) * Math.min(1, dt * 7);
    if (s > 0.25) { const e = wrap(Math.atan2(dx, dz) - m.yaw), r = clamp(e, -7 * dt, 7 * dt); m.yaw = wrap(m.yaw + r); m.turn += (clamp(e * 1.4, -1, 1) - m.turn) * Math.min(1, dt * 6); } else m.turn *= 0.9;
    const to = wrap(Math.atan2(pos.x - m.x, pos.z - m.z) - m.yaw); if (alarm && Math.abs(to) > 1.5) m.yaw = wrap(m.yaw + clamp(to, -1.4 * dt, 1.4 * dt));
    m.pose = run && s > 0.4 ? 'run' : alarm ? 'alert' : w.pose; m.look = alarm || w.pose === 'perch' ? to : 0; if (w.special && !m.special && !alarm) this.heard(p.kind, m); m.special = w.special && !alarm && !run;
  }
  /** I scared them: they run, and the room is told. */
  spook(p, yaw) { if (p.kind === 'orao') return; const t = round(this.now()); p.fear = 0; flee(p, round(p.first?.x ?? p.x), round(p.first?.z ?? p.z), round(yaw), t); this.last = { p, t }; this.net.tell(this.letter(p)); this.heard(p.kind, p.first, true); }
  /** A bang or a ball of snow among them. */
  startle(x, z, r) { const t = this.now(); for (const p of this.near) if (!running(p, t) && p.way.shy && p.first && Math.hypot(p.first.x - x, p.first.z - z) < r) this.spook(p, Math.atan2(p.first.x - x, p.first.z - z)); }
  letter(p) { const { t, x, z, yaw } = p.run; return { k: 'wl', n: p.n, i: p.i, c: p.flights, t, p: [x, z, yaw] }; }
  tell(to) { for (const p of this.packs.values()) if (p?.run && this.now() < (p.n + 1) * SHIFT - LEAVE) this.net.tell(this.letter(p), to); }
  /** Somebody else scared a herd. */
  hear(who, m) {
    if (!Number.isInteger(m.n) || !Number.isInteger(m.i) || m.i < 0 || m.i >= PACKS || !Number.isInteger(m.c) || m.c < 1 || m.c > FLIGHTS || !Number.isFinite(m.t) || !Array.isArray(m.p) || m.p.length !== 3 || !m.p.every(Number.isFinite)) return; const now = this.now(); if (m.t > now + 3 || Math.floor(m.t / SHIFT) !== m.n || Math.abs(m.n - Math.floor(now / SHIFT)) > 1) return;
    if (m.n !== this.n || !this.packs.has(m.i)) { if (this.late && m.n === this.n) this.late.push([who, m]); else if (this.kept.length < 80) this.kept.push([who, m]); return; } this.flown(m);
  }
  flown(m) { const p = this.packs.get(m.i); if (!p || p.kind === 'orao' || m.c < p.flights || (m.c === p.flights && m.t >= p.run.t) || Math.hypot(m.p[0] - p.x, m.p[1] - p.z) > 260 * m.c + 200) return; p.flights = m.c - 1; p.fear = 0; flee(p, m.p[0], m.p[1], m.p[2], m.t); }
  /** The white stag is worth a rumour. */
  gossip(t) { if (this.told === this.n || t < this.n * SHIFT + 20 || this.todo.length) return; this.told = this.n; const p = this.packs.get(PACKS - 1); if (p && !gone(p, t)) this.say(`Priča se: bijeli jelen viđen je na planini ${areas.find((a) => a.id === p.area).name}`); }
  /** The herd nearest to a place, for the nose of a dog. */
  scent(pos, far = NEAR) { const t = this.now(); let best = null, least = far; for (const p of this.near) { if (p.kind === 'orao' || running(p, t)) continue; const d = flat(p, pos); if (d < least) { least = d; best = p; } } return best; }
  /** What the magazine asks for in this shift: a kind that is out now, but never the rarest. */
  get order() { if (this.todo.length || this.n < 0) return null; if (this.orderOf !== this.n) { this.orderOf = this.n; const l = [...new Set([...this.packs.values()].filter((p) => p && !['bijeli', 'ris', 'kozorog'].includes(p.kind)).map((p) => p.kind))]; this.wanted = l.length ? l[Math.floor(hash(this.n * 3 + 1) * l.length)] : null; } return this.wanted; }
  get left() { return Math.max(0, (this.n + 1) * SHIFT - this.now()); }
  /** Where the ranger saw them: one place on every mountain, and whatever I have met myself. */
  places() { const t = this.now(); return [...this.packs.values()].filter((p) => p && !gone(p, t) && (p.i % PER === 0 && p.kind !== 'bijeli' || p.met)).map((p) => ({ x: p.x, z: p.z, kind: 'wild', name: KINDS[kindOf[p.kind].i].name, pack: p })); }
}
