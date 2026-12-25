// Secrets of the mountains: golden bells, caves, legendary jumps and the yeti. Where they are, when they count and what they pay. No rendering.
import './places.js';
import { CAVES, addRound, addSolid, areaById, clamp, forestDensity, getTerrainHeight, legends, nearestRun, surfaceHeight, treeline } from './world.js';
import { AREAS, BELLS, FULL, NEEDS, PAY, due, jumped, tally } from './secretsave.js';
import { THEMES } from './caves.js';
import { WALK } from './config.js';

const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }, flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// ---- Bells
const SPOTS = {
  kronplatz: [[-98, 1142], [752, 665.5], [-732.5, 395], [-514, -1325], [385.5, -1299]], jahorina: [[-2807.5, 425], [-2899.5, 2599], [-1509.5, 551], [-1063.5, 2078.5], [-1086, 1279]], krvavec: [[2517, 717], [2907.5, 2450], [1928, 2589], [2456.5, 1649], [1700.5, 641.5]],
  vogel: [[45.5, 2317.5], [844.5, 3468], [-812, 2753.5], [167.5, 3090.5], [593, 4158]], nassfeld: [[-686.5, 6049], [-1538.5, 7046.5], [-488.5, 7683], [-2493, 6724.5], [-973.5, 5210]], sillian: [[151.5, 7625.5], [1944.5, 5756], [418, 5784.5], [1469, 7712.5], [239.5, 6726.5]],
};
/** Fifth of a mountain: over the edge of its legendary jump. */
export const bells = AREAS.flatMap((area, a) => [...SPOTS[area].map(([x, z], i) => ({ area, a, i, x, z, y: getTerrainHeight(x, z) + 1.15, r: 1.7 })), (() => { const f = legends[a], p = f.toWorld(f.L + 9, 0), e = f.toWorld(f.L - 0.1, 0); return { area, a, i: BELLS - 1, ...p, y: f.height(e.x, e.z) + 1.9, r: 4.2, air: true }; })()]);
// ---- Caves
export const caves = CAVES.map(([area, x, z, yaw], n) => {
  const dx = Math.sin(yaw), dz = Math.cos(yaw), at = (s, w) => ({ x: x + dx * s + dz * w, z: z + dz * s - dx * w }), y = getTerrainHeight(x, z), low = y - 3;
  for (const [s, w, hw, hd, top] of [[-5.1, 0, 6.4, 4.6, 6], [-0.3, -4.1, 2.3, 1.8, 4.6], [-0.3, 4.1, 2.3, 1.8, 4.6]]) addSolid({ ...at(s, w), y: low, yaw, hw, hd, top: top + 3, kind: 'rock' });
  const p = at(3, 0); return { ...p, y: getTerrainHeight(p.x, p.z), yaw, kind: 'cave', theme: n, n, area, name: THEMES[n].name, mouth: { x, y, z } };
});
export const caveAt = (x, z) => caves.find((c) => Math.hypot(x - c.x, z - c.z) < 2.8) || null;
// ---- Legendary jumps: what lies under each of them, and how far one has to fly
export const JUMPS = ['TRI KOMBIJA', 'DRVARSKI SKOK', 'PREKO SJENIKA', 'STARA GONDOLA', 'PET SNJEGOVIĆA', 'KAMENA BRANA'];
export const jumps = legends.map((f, n) => ({ f, n, area: f.area, name: JUMPS[n], need: NEEDS[n], ...f.toWorld(-60, 0) }));
/** Half width, half length and height of what lies there. */
const UNDER = [[4.2, 2.5, 2.1], [4, 1.5, 1.9], [2.6, 2.1, 2.9], [3.4, 1.3, 1.9], [4.4, 0.7, 1.9], [4.6, 1.4, 2.2]];
for (const j of jumps) { const [hw, hd, top] = UNDER[j.n], p = j.f.toWorld(j.f.L + 17, 0); j.under = { ...p, yaw: Math.atan2(j.f.dx, j.f.dz), y: getTerrainHeight(p.x, p.z) }; addSolid({ ...j.under, y: j.under.y - 1.5, hw, hd, top: top + 1.5, kind: ['car', 'log', 'building', 'building', 'bench', 'rock'][j.n] }); for (const w of [-7.4, 7.4]) { const q = j.f.toWorld(-4, w); addRound({ ...q, y: getTerrainHeight(q.x, q.z), r: 0.16, top: 3.4, kind: 'pylon' }); } }
// ---- Yeti
export const SLOT = 600, STAY = 510, RUN = 5; // seconds: how often he moves, how long he stays, how long he runs before he is gone
const HAUNTS = [['kronplatz', 782, 685], ['jahorina', -1641, 1614.5], ['krvavec', 2549.5, 2175.5], ['vogel', 464.5, 3435], ['nassfeld', -2110, 6941], ['sillian', 2118.5, 6942.5], ['kronplatz', 761, 1251], ['jahorina', -1401.5, 2355], ['krvavec', 2409.5, 461.5], ['vogel', -846, 3524], ['nassfeld', -852, 6597.5], ['sillian', 1596.5, 6818]];
/** Everybody works out the same place from the time alone. */
export function hauntAt(now) {
  const n = Math.floor(now / SLOT), t = now - n * SLOT, round = Math.floor(n / HAUNTS.length), k = ((n % HAUNTS.length) * 5 + round * 7) % HAUNTS.length, [area, x, z] = HAUNTS[k]; return { n, t, area, x, z, out: t < STAY };
}
/** Where he wanders in the time he stays: from one spot to the next, then he stands and looks about. */
export function strollAt(h) {
  const spot = (i) => { const a = hash(h.n * 31 + i) * 6.283, r = 1 + hash(h.n * 17 + i * 3) * 3.4; return { x: h.x + Math.sin(a) * r, z: h.z + Math.cos(a) * r }; }, k = Math.floor(h.t / 9), u = h.t - k * 9, a = spot(k), b = spot(k + 1), d = flat(a, b), go = Math.min(1, u * 1.3 / Math.max(0.1, d));
  return { x: a.x + (b.x - a.x) * go, z: a.z + (b.z - a.z) * go, yaw: Math.atan2(b.x - a.x, b.z - a.z), speed: go < 1 ? 1.3 : 0 };
}
/** His footprints: they lead to him from where the forest is thin, so one can follow them. */
export function tracksOf(h) {
  let best = 0, least = Infinity; for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283, d = nearestRun(h.x + Math.sin(a) * 90, h.z + Math.cos(a) * 90, true).dist; if (d < least) { least = d; best = a; } }
  const out = []; for (let i = 0, s = 96; s > 5; i++, s -= 1.15) { const a = best + 0.32 * Math.sin(s / 14 + h.n), b = best + 0.32 * Math.sin((s - 1) / 14 + h.n), x = h.x + Math.sin(a) * s, z = h.z + Math.cos(a) * s, yaw = Math.atan2(h.x + Math.sin(b) * (s - 1) - x, h.z + Math.cos(b) * (s - 1) - z), w = i % 2 ? 0.26 : -0.26; out.push({ x: x + Math.cos(yaw) * w, z: z - Math.sin(yaw) * w, yaw, left: i % 2 }); }
  return out;
}
// ---- Where to look
const SIDE = ['sjeverno', 'istočno', 'južno', 'zapadno'];
/** "90 m zapadno od staze LORENZI, u šumi" for a place. */
export function hintOf(o) {
  const { run } = nearestRun(o.x, o.z, true), p = run.at(clamp(run.v(o.x, o.z), run.z0, run.z1)), dx = o.x - p.x, dz = o.z - p.z, d = Math.max(10, Math.round(Math.hypot(dx, dz) / 10) * 10);
  return `${d} m ${SIDE[Math.abs(dz) > Math.abs(dx) ? (dz < 0 ? 0 : 2) : dx > 0 ? 1 : 3]} od staze ${run.name}${forestDensity(o.x, o.z) * treeline(o.x, o.z) > 0.35 ? ', u šumi' : ''}`;
}

export class Secrets {
  /** ctx: { player, profile, net, now(), busy(), save(), gain(pay), won(item), news(big, small), message, say, sound(v, f), ring(volume, high), burst(pos, n), changed() } */
  constructor(ctx) {
    Object.assign(this, ctx); this.wait = 0; this.fly = null; this.fled = null; this.scared = 0; this.told = -1; this.dance = 0; this.five = -1; this.version = 0;
    /** The yeti as somebody who can be hit with a snowball and throws back. */
    this.yeti = { yeti: true, mode: 'stand', soft: false, p: { pos: { x: 0, y: -9999, z: 0 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, speed: 0, mode: 'walk', aim: false, big: 3 }, rider: { smack: 0, toss: -1, joints: { haR: { x: 0, y: 0, z: 0 } }, root: { visible: true, parent: null } }, here: false };
  }
  get data() { return this.profile.secrets; }
  get free() { const m = this.player.mode; return !this.busy() && !this.player.inside && m !== 'lift' && m !== 'drive'; }
  /** Changes what is found and pays for it. */
  did(change, pay) {
    const was = tally(this.data); change(); const now = tally(this.data); this.gain(pay); for (const id of due(was, now)) this.won(id);
    if (now.found >= now.all && was.found < was.all) { this.gain(PAY.all); this.news('KRALJ PLANINE!', `sve tajne su tvoje, +${PAY.all.money} €`); this.say(`Našao si sve tajne: +${PAY.all.money} €`); }
    this.version++; this.save(); this.changed();
  }
  update(dt) {
    const { pos } = this.player; this.updateYeti(dt); if (!this.free) { this.fly = null; return; }
    // Bells: heard from afar, the louder the closer.
    let near = null, least = 75;
    for (const b of bells) { if (this.data.bells[b.a] >> b.i & 1) continue; const d = Math.hypot(b.x - pos.x, b.y - pos.y - 0.9, b.z - pos.z); if (d < b.r) { this.take(b); near = null; break; } if (d < least) { least = d; near = b; } }
    if ((this.wait -= dt) <= 0) { this.wait = near ? 0.7 + least / 40 : 0.5; if (near) this.ring(0.22 * (1 - least / 75) ** 1.6 + 0.015, 0); }
    for (const c of caves) if (!(this.data.caves >> c.n & 1) && flat(c, pos) < 22) { this.did(() => { this.data.caves |= 1 << c.n; }, PAY.cave); this.message('ŠPILJA!', `${c.name} · ${areaById[c.area].name}`, 'good'); this.sound(0.7, 180); this.tell('c', c.n); }
    this.jump();
  }
  take(b) {
    const { bells: l } = this.data; this.did(() => { l[b.a] |= 1 << b.i; }, PAY.bell); const n = tally(this.data).bells, set = l[b.a] === FULL; if (set) this.gain(PAY.set);
    this.message(set ? 'SVA ZVONA PLANINE!' : 'ZLATNO ZVONO!', set ? `${areaById[b.area].name} · +${PAY.bell.money + PAY.set.money} €` : `${areaById[b.area].name} · ${n} / ${bells.length} · +${PAY.bell.money} €`, 'good'); this.ring(0.6, 1); this.burst(b, 24); this.tell('b', b.a);
  }
  open(n) {
    if (this.data.chests >> n & 1) return false; this.did(() => { this.data.chests |= 1 << n; this.data.caves |= 1 << n; }, PAY.chest); const left = this.data.bells[n] !== FULL;
    this.message('ŠKRINJA!', left ? `+${PAY.chest.money} € i karta: zvona ove planine sad su ti na karti` : `+${PAY.chest.money} €`, 'good'); if (left) this.say(`Karta s blagom: zvona, ${areaById[AREAS[n]].name}`); this.ring(0.5, 1); return true;
  }

  // ---- Jumps
  jump() {
    const p = this.player; if (p.mode === 'crash' || p.onFoot) { this.fly = null; return; }
    if (p.mode === 'air') { if (!this.fly) { const j = jumps.find(({ f }) => { if (Math.abs(p.pos.x - f.x) > 30 || Math.abs(p.pos.z - f.z) > 30) return false; const { s, w } = f.local(p.pos.x, p.pos.z); return s > f.L - 2.5 && s < f.L + 5 && Math.abs(w) < f.W / 2 + 1; }); if (j) this.fly = { j }; } } else if (this.fly && !this.fly.down) this.fly = null;
  }
  /** Feet on the snow again, and still standing. */
  landed() {
    const { fly } = this; if (!fly) return; this.fly = null; const { j } = fly, far = Math.round(j.f.local(this.player.pos.x, this.player.pos.z).s - j.f.L), { jumps: best } = this.data, before = best[j.n], done = jumped(this.data, j.n); if (far < 8) return;
    if (far >= j.need && !done) { this.did(() => { best[j.n] = Math.min(200, far); }, PAY.jump); this.message('LEGENDARNI SKOK!', `${j.name} · ${far} m · +${PAY.jump.money} €`, 'good'); this.sound(0.9, 1200); this.ring(0.5, 1); this.tell('j', j.n, far); return; }
    if (far > before) { best[j.n] = Math.min(200, far); this.version++; this.save(); this.changed(); }
    this.message(done ? (far > before ? 'TVOJ NAJDUŽI SKOK' : j.name) : `SKOK ${far} m`, done ? `${far} m` : `${j.name}: treba ${j.need} m`, done ? 'good' : 'warn');
  }

  // ---- Yeti
  updateYeti(dt) {
    const { yeti: o, player } = this, { p } = o, now = this.now(), h = hauntAt(now), { pos } = player; this.haunt = h; if (this.dance > 0) this.dance -= dt; o.rider.smack = Math.max(0, o.rider.smack - dt * 2.5);
    if (h.n !== this.slot) { this.slot = h.n; this.fled = null; this.scared = 0; this.tracks = null; }
    if (this.data.yeti < 2 && this.told !== h.n && h.t > 25 && h.out && !this.fled) { this.told = h.n; this.say(`Priča se: golemi tragovi u šumi, ${areaById[h.area].name}`); }
    const run = this.fled && now - this.fled.t, gone = !h.out || (this.fled && run > RUN) || player.inside; o.here = !gone && Math.hypot(h.x - pos.x, h.z - pos.z) < 420;
    if (!o.here) { p.pos.y = -9999; this.hint = ''; return; }
    if (this.fled) { const s = Math.max(0, run) * 9.5; p.pos.x = this.fled.x + Math.sin(this.fled.yaw) * s; p.pos.z = this.fled.z + Math.cos(this.fled.yaw) * s; p.yaw = this.fled.yaw; p.speed = 9.5; if (run > RUN - 0.25 && !this.fled.puff) { this.fled.puff = true; this.burst(p.pos, 90); } }
    else {
      const at = strollAt(h), d = Math.hypot(at.x - pos.x, at.z - pos.z), still = p.aim || this.dance > 0 || d < 9; if (!still || p.pos.y < -999) { p.pos.x += (at.x - p.pos.x) * (p.pos.y < -999 ? 1 : Math.min(1, dt * 3)); p.pos.z += (at.z - p.pos.z) * (p.pos.y < -999 ? 1 : Math.min(1, dt * 3)); }
      p.speed = still ? 0 : at.speed; const want = d < 30 && !p.speed ? Math.atan2(pos.x - p.pos.x, pos.z - p.pos.z) : at.yaw, e = Math.atan2(Math.sin(want - p.yaw), Math.cos(want - p.yaw)); p.yaw += e * Math.min(1, dt * 4);
    }
    p.pos.y = surfaceHeight(p.pos.x, p.pos.z); const d = Math.hypot(p.pos.x - pos.x, p.pos.z - pos.z); this.far = d;
    if (d < 55 && this.data.yeti < 1 && !player.inside) { this.did(() => { this.data.yeti = 1; }, PAY.seen); this.message('YETI!!!', 'polako: skini skije i priđi mu hodajući', 'good'); this.sound(0.8, 70); this.tell('y', 1); }
    this.hint = ''; if (this.fled || !this.free) return;
    const loud = player.onFoot ? (player.speed > WALK.speed * 1.2 && d < 17) : d < 13 || (player.speed > 8 && d < 26); this.scared = loud ? this.scared + dt : Math.max(0, this.scared - dt);
    if (this.data.yeti < 2 && this.scared > 0.5) { this.flee(Math.atan2(p.pos.x - pos.x, p.pos.z - pos.z)); return; }
    if (d < 1.15 && d > 0.01) { p.pos.x += (p.pos.x - pos.x) / d * (1.15 - d); p.pos.z += (p.pos.z - pos.z) / d * (1.15 - d); } // nobody walks through him
    if (d < 3.6 && player.onFoot && player.mode !== 'air') this.hint = this.data.yeti < 2 ? 'E: pruži mu čokoladu' : this.five !== h.n ? 'E: daj pet yetiju' : '';
  }
  flee(yaw) {
    const { p } = this.yeti; this.fled = { t: this.now(), x: p.pos.x, z: p.pos.z, yaw }; p.aim = false; this.sound(0.9, 60); this.message('POBJEGAO JE', 'yeti se boji skija i trčanja', 'warn');
    this.net.tell({ k: 'ye', n: this.slot, p: [p.pos.x, p.pos.z, yaw].map((v) => Math.round(v * 100) / 100) });
  }
  /** E beside him. */
  greet() {
    if (!this.hint) return false; const { p } = this.yeti; this.dance = 6; this.five = this.slot;
    if (this.data.yeti < 2) { this.did(() => { this.data.yeti = 2; }, PAY.friend); this.message('YETI TI JE PRIJATELJ!', `+${PAY.friend.money} € · navrati u njegov brlog`, 'good'); this.ring(0.5, 1); this.tell('y', 2); } else { this.gain(PAY.five); this.message('DAJ PET!', `+${PAY.five.money} €`, 'good'); this.sound(0.8, 500); }
    this.burst(p.pos, 20); this.hint = ''; return true;
  }
  /** Somebody of the crew found something, or scared him away. */
  tell(w, n, far = 0) { this.net.tell({ k: 'se', w, n, f: far }); }
  hear(p, m) {
    if (m.k === 'ye') { const h = hauntAt(this.now()); if (m.n !== h.n || this.fled || !Array.isArray(m.p) || m.p.length !== 3 || !m.p.every(Number.isFinite) || Math.hypot(m.p[0] - h.x, m.p[1] - h.z) > 40) return; if (this.slot !== h.n) this.updateYeti(0); this.fled = { t: this.now(), x: m.p[0], z: m.p[1], yaw: m.p[2] }; return; }
    if (!Number.isInteger(m.n) || m.n < 0 || m.n > 5) return; const area = areaById[AREAS[m.n]].name, text = m.w === 'b' ? `zlatno zvono, ${area}` : m.w === 'c' ? `pronađena špilja, ${area}` : m.w === 'j' && Number.isFinite(m.f) ? `legendarni skok ${JUMPS[m.n]}, ${clamp(Math.round(m.f), 0, 200)} m` : m.w === 'y' ? (m.n === 2 ? 'novi prijatelj je yeti' : 'yeti na vidiku') : ''; if (text) this.say(`${p.nick}: ${text}`);
  }
  /** What is found, for the map; bells only once the chest of that mountain is open. */
  places() {
    const d = this.data; return [...caves.filter((c) => d.caves >> c.n & 1).map((c) => ({ x: c.x, z: c.z, kind: 'cave', name: c.name })), ...jumps.filter((j) => d.jumps[j.n] > 0).map((j) => ({ x: j.x, z: j.z, kind: 'legend', name: `Skok ${j.name}` })),
      ...bells.filter((b) => d.chests >> b.a & 1 && !(d.bells[b.a] >> b.i & 1)).map((b) => ({ x: b.x, z: b.z, kind: 'bell', name: b.air ? 'Zlatno zvono, u zraku' : 'Zlatno zvono' }))];
  }
}
