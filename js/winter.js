// The winter night: Christmas markets, bonfires, fireworks at midnight and rockets of your own. No page and no rendering.
// Fireworks follow from the shared clock, so everybody on the mountains sees the same ones at the same moment.
import { MARKETS, areaById, runById, addRound, addSolid, clamp, getTerrainHeight, mulberry32 } from './world.js';
import './places.js';
import { DAY } from './sky.js';
import { TORCHES } from './events.js';
import { BAUBLE, PACKS, ROCKETS } from './wintersave.js';

const PI = Math.PI, flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** A place given in metres to the left and to the front of a market or stall. */
export const spot = (o, x, z, turn = 0) => { const s = Math.sin(o.yaw), c = Math.cos(o.yaw), q = { x: o.x + x * c + z * s, z: o.z - x * s + z * c, yaw: o.yaw + turn }; q.y = getTerrainHeight(q.x, q.z); return q; };

// ---- Markets: the same layout in all six valleys, the front open towards the slope
/** x, z, turn, what is sold, sign, colour of the awning */
export const STALLS = [
  [-8.4, -8.4, 0, 'food', 'KUHANO VINO', 0xb8202a], [-2.8, -8.4, 0, 'food', 'MEDENJACI', 0xd98a1f], [2.8, -8.4, 0, 'food', 'KOBASICE', 0x2f6a3c], [8.4, -8.4, 0, 'goods', 'KUGLICE', 0x1c4fa8],
  [-13.2, -1.2, PI / 2, 'goods', 'IGRAČKE', 0x2f6a3c], [13.2, -1.2, -PI / 2, 'goods', 'RAKETE', 0xb8202a],
];
export const TREE = { x: 0, z: -1, high: 11.5, r: 1.5 }, POLES = [[-10.8, 8.6], [10.8, 8.6]], ARCH = { z: 10.4, half: 2.9 }, SLEIGH = [8.9, 4.2, -2.3], SANTA = [6.7, 4.6, -0.75], FIRE = [-6, 5.2], LOGS = [[0.5, 3], [2.6, 3], [4.7, 3]];
export const markets = MARKETS.map(([area, u, v], n) => {
  const a = areaById[area], p = a.toWorld(u, v), m = { n, area, mountain: a.name, x: p.x, z: p.z, yaw: a.yaw + PI, name: 'BOŽIĆNI SAJAM' }; m.y = getTerrainHeight(m.x, m.z);
  m.tree = spot(m, TREE.x, TREE.z); addRound({ ...m.tree, y: m.tree.y - 1, r: TREE.r, top: 12, kind: 'tree' });
  m.stalls = STALLS.map(([x, z, turn, kind, sign, color]) => { const s = { ...spot(m, x, z, turn), kind, sign, color }; addSolid({ x: s.x, z: s.z, y: s.y - 1, yaw: s.yaw, hw: 1.75, hd: 1.1, top: 4, kind: 'building' }); const d = spot(s, 0, 2.3); return Object.assign(s, { door: { ...d, kind: 'food', name: m.name, sign, goods: kind === 'goods', area } }); });
  m.poles = POLES.map(([x, z]) => { const q = spot(m, x, z); addRound({ ...q, r: 0.1, top: 4.6, kind: 'pylon' }); return q; });
  m.arch = { ...spot(m, 0, ARCH.z), legs: [-1, 1].map((s) => { const q = spot(m, s * ARCH.half, ARCH.z); addRound({ ...q, r: 0.2, top: 4.4, kind: 'pylon' }); return q; }) };
  m.sleigh = spot(m, ...SLEIGH); addSolid({ ...m.sleigh, hw: 0.75, hd: 1.35, top: 1.5, kind: 'bench' }); m.santa = spot(m, ...SANTA);
  m.logs = LOGS.map(([a, r]) => { const q = spot(m, FIRE[0] + Math.sin(a) * r, FIRE[1] + Math.cos(a) * r, a); addSolid({ ...q, hw: 0.85, hd: 0.22, top: 0.45, kind: 'bench' }); return q; });
  return m;
});
export const booths = markets.flatMap((m) => m.stalls.map((s) => s.door));

// ---- Bonfires: one at every market, one where every torch run starts
export const fires = [...markets.map((m) => ({ ...spot(m, ...FIRE), area: m.area, market: m })), ...TORCHES.map((t) => { const r = runById[t.run], p = r.at(t.v - 4, t.side, t.side * 2.6); return { x: p.x, z: p.z, y: getTerrainHeight(p.x, p.z), yaw: p.yaw, area: t.area, market: null }; })].map((f, i) => { addRound({ x: f.x, z: f.z, y: f.y, r: 0.75, top: 1, kind: 'bench' }); return { ...f, i }; });
export const WARM = 5, FLARE = 24; // metres within which a fire warms, seconds a new log burns high
/** Everything that throws light on the snow after dark, for atmosphere.js. */
export const glows = [
  ...fires.map((f) => ({ x: f.x, y: f.y + 1.7, z: f.z, px: f.x, pz: f.z, r: 13, k: 0.32 })),
  ...markets.flatMap((m) => [{ x: m.tree.x, y: m.tree.y + TREE.high + 0.5, z: m.tree.z, px: m.tree.x, pz: m.tree.z, r: 12 }, ...m.stalls.map((s) => { const p = spot(s, 0, 1.9); return { x: p.x, y: s.y + 2.25, z: p.z, px: p.x, pz: p.z, r: 5.5, k: 0.28 }; })]),
];

// ---- Fireworks
export const MIDNIGHT = 1224, SHOW = 42, BIG = 95, RISE = 1.5; // when in the game day, how long, how long at New Year, how long a rocket climbs
/** Real New Year in Zagreb around t, or null. */
export function newYear(t) { const y = new Date((t + 3600) * 1000).getUTCFullYear(); for (const n of [y, y + 1]) { const at = Date.UTC(n, 0, 1) / 1000 - 3600; if (t > at - 90 && t < at + BIG + 12) return { start: at, length: BIG, year: n }; } return null; }
/** The show that is on or comes next: { start, length, year } */
export function showAt(t) { return newYear(t) || { start: Math.floor((t - MIDNIGHT - SHOW) / DAY + 1) * DAY + MIDNIGHT, length: SHOW, year: 0 }; }
export const KINDS = ['peony', 'ring', 'willow', 'palm', 'star', 'heart', 'crackle'];
const COLORS = [0xff3b4e, 0xffc531, 0x3fd0ff, 0x7dff6b, 0xff5fd2, 0xb06bff, 0xffffff, 0xff8a2a];
/** What one rocket does, from its seed alone. */
export function burstOf(seed, big = 1) { const r = mulberry32(seed), kind = Math.floor(r() * KINDS.length), a = Math.floor(r() * COLORS.length), b = (a + 1 + Math.floor(r() * 7)) % COLORS.length; return { kind, a: kind === 2 ? 0xffc46a : COLORS[a], b: COLORS[b], size: (0.8 + 0.5 * r()) * big, turn: r() * 6.28, seed: (seed % 997) / 997 }; }
/** Rockets of a show over one valley: [{ t, x, z, h, ...burst }], x and z in metres from the market. */
const kept = new Map();
export function shotsOf(show, n) {
  const key = show.start + ',' + n; if (kept.has(key)) return kept.get(key); if (kept.size > 12) kept.clear();
  const rnd = mulberry32(Math.floor(show.start / 60) * 31 + n * 977 + 3), list = [], m = markets[n];
  for (let t = 0; t < show.length;) {
    const last = t > show.length - 9, many = last ? 2 : rnd() < 0.25 ? 3 : 1, seed = Math.floor(rnd() * 1e9);
    for (let i = 0; i < many; i++) { const p = spot(m, (rnd() - 0.5) * 130 + (i - (many - 1) / 2) * 42, -85 - rnd() * 60); list.push({ t: t + i * 0.12, x: p.x, z: p.z, y: p.y, h: 56 + rnd() * 42, ...burstOf(many === 3 ? seed : seed + i * 7, 1.25) }); }
    t += last ? 0.45 : (show.year ? 0.8 : 1) + rnd() * 1.1;
  }
  kept.set(key, list); return list;
}

/** One at a time from each player, and only what makes sense. */
const often = (map, id, now, gap) => { if (now - (map.get(id) ?? -1e9) < gap) return false; map.set(id, now); return true; };

export class Winter {
  /** ctx: { player, profile, body, net, now(), busy(), near() -> positions of friends, nick(), hour(), save(), gain(pay), won(item), message(big, small, kind), say(text), sound(v, f), shop(stop), sky(kind, far, wait) } */
  constructor(ctx) { Object.assign(this, ctx); this.flare = new Float32Array(fires.length); this.up = []; this.hung = markets.map(() => 0); this.seen = -1; this.before = null; this.cool = 0; this.warm = 0; this.felt = 0; this.shared = 0; this.told = -1; this.counted = 99; this.rates = new Map(); this.said = 0; }
  get day() { return Math.floor(this.now() / 86400); }
  /** The fire one stands at, or null. */
  get fire() { const { pos, inside } = this.player; return inside ? null : fires.find((f) => flat(f, pos) < WARM && Math.abs(pos.y - f.y) < 4) || null; }
  get booth() { const { pos, speed, inside } = this.player; return inside || speed > 5 || this.busy() ? null : booths.find((b) => flat(b, pos) < 2.6) || null; }
  get santa() { const { pos, speed, inside } = this.player; return inside || speed > 5 || this.busy() ? null : markets.find((m) => flat(m.santa, pos) < 2.7) || null; }
  /** Standing by a fire with free hands. */
  get warming() { const p = this.player; return !!this.fire && p.onFoot && p.mode === 'walk' && p.speed < 0.4 && !this.busy(); }
  get market() { const { pos } = this.player; return markets.find((m) => flat(m, pos) < 26) || null; }
  get hint() {
    const b = this.booth; if (b) return `E: ${b.sign}`;
    if (this.santa) return this.profile.winter.gift === this.day ? 'Djed Mraz: vidimo se sutra' : 'E: Djed Mraz ima nešto za tebe';
    return this.fire && !this.busy() && this.player.speed < 3 && this.flare[this.fire.i] < FLARE - 6 ? 'E: dodaj badnjak' : '';
  }
  /** Key E. False when there is nothing here. */
  act() {
    const b = this.booth; if (b) { this.shop(b); return true; }
    if (this.santa) { this.give(); return true; }
    const f = this.fire; if (!f || this.busy() || this.player.speed >= 3) return false; if (this.flare[f.i] < FLARE - 6) { this.feed(f.i); this.net.tell({ k: 'fl', i: f.i }); this.threw?.(f); } return true;
  }
  feed(i) { this.flare[i] = FLARE; this.sound(clamp(1.1 - flat(fires[i], this.player.pos) / 90, 0, 0.8), 210); this.fed?.(fires[i]); }
  give() {
    const w = this.profile.winter; if (w.gift === this.day) { this.message('HO, HO, HO!', 'vidimo se sutra', ''); return; }
    const first = !this.profile.owned.includes('helmet-santa'); w.gift = this.day; w.rockets = Math.min(ROCKETS, w.rockets + 3); if (first) this.won('helmet-santa');
    this.gain({ money: 100, xp: 40 }); this.message('HO, HO, HO!', first ? 'kapa Djeda Mraza, 3 rakete i 100 €' : '3 rakete i 100 €', 'good'); this.sound(0.7, 900);
  }
  /** Buys pack i of rockets. Returns what is wrong, or ''. */
  buy(i) { const { profile } = this, [n, price] = PACKS[i]; if (profile.winter.rockets + n > ROCKETS) return 'Nemaš više mjesta za rakete.'; if (profile.money < price) return 'Nemaš dovoljno novca.'; profile.money -= price; profile.winter.rockets += n; this.save(); return ''; }
  /** Hangs a bauble on the tree of the market one stands in. */
  hang() { const { profile, market: m } = this; if (!m) return 'Bor je na sajmu.'; if (profile.money < BAUBLE) return 'Nemaš dovoljno novca.'; profile.money -= BAUBLE; this.hung[m.n]++; this.net.tell({ k: 'ku', i: m.n }); this.gain({ money: 0, xp: 15 }); return ''; }

  /** Key Z: a rocket of my own. */
  launch() {
    const { player: p, profile: { winter: w } } = this; if (this.cool > 0) return false;
    if (p.inside || p.craft || p.mode === 'crash' || p.mode === 'lift') { this.message('RAKETA', 'ne odavde', 'warn'); return false; }
    if (!w.rockets) { this.message('NEMAŠ RAKETA', 'kupi ih na božićnom sajmu', 'warn'); return false; }
    w.rockets--; this.cool = 1.1; const x = p.pos.x + Math.sin(p.yaw) * 3, z = p.pos.z + Math.cos(p.yaw) * 3, s = Math.floor(Math.random() * 1e6); this.mine(x, z, s); this.net.tell({ k: 'fw', x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, s }); this.message('RAKETA', `ostalo ih je ${w.rockets}`, ''); this.save(); return true;
  }
  mine(x, z, s) { const y = getTerrainHeight(x, z); this.send({ x, y, z, h: 48 + (s % 17), ...burstOf(s, 0.8) }); }
  /** Stars and hearts are flat: they turn to whoever watches. */
  send(shot, late = 0) { const { pos } = this.player; this.up.push({ ...shot, late, turn: shot.kind === 4 || shot.kind === 5 ? Math.atan2(pos.x - shot.x, shot.z - pos.z) : shot.turn }); const d = Math.hypot(shot.x - pos.x, shot.y + shot.h * 0.6 - pos.y, shot.z - pos.z); this.sky(shot.kind, d, RISE - late); }

  hear(peer, m) {
    const t = this.now();
    if (m.k === 'fl' && Number.isInteger(m.i) && fires[m.i] && often(this.rates, 'l' + peer.id, t, 3)) this.feed(m.i);
    else if (m.k === 'ku' && Number.isInteger(m.i) && markets[m.i] && often(this.rates, 'k' + peer.id, t, 0.4)) { this.hung[m.i]++; if (this.market?.n === m.i) this.say(`${peer.nick} je ukrasio bor`); }
    else if (m.k === 'fw' && Number.isFinite(m.x) && Number.isFinite(m.z) && Number.isInteger(m.s) && m.s >= 0 && m.s < 1e6 && flat(m, this.player.pos) < 3500 && often(this.rates, 'r' + peer.id, t, 0.9)) this.mine(m.x, m.z, m.s);
  }

  update(dt) {
    const t = this.now(), show = showAt(t), k = t - show.start, { player: p, body } = this; this.cool -= dt; this.show = show;
    for (let i = 0; i < this.flare.length; i++) if (this.flare[i] > 0) this.flare[i] -= dt;
    // Announcement, countdown of the real New Year, rockets that are due
    if (k > -42 && k < -5 && this.told !== show.start) { this.told = show.start; this.say(show.year ? 'Uskoro je Nova godina! Pogledaj nebo iznad doline.' : 'U ponoć je vatromet iznad svakog sela.'); }
    if (show.year) { const left = Math.ceil(-k); if (left > 0 && left <= 10 && left !== this.counted) { this.counted = left; this.message(String(left), 'do Nove godine', 'good'); this.sound(0.5, 600); } if (left <= 0 && this.counted < 90) { this.counted = 99; this.message(`SRETNA ${show.year}!`, 'želi ti cijela planina', 'good'); } }
    const from = this.before === null || t - this.before > 2 || t < this.before ? t - 1 : this.before; this.before = t;
    if (k > -2 && k < show.length + 2) for (const m of markets.filter((o) => flat(o, p.pos) < 3600).sort((a, b) => flat(a, p.pos) - flat(b, p.pos)).slice(0, 2)) for (const s of shotsOf(show, m.n)) if (s.t > from - show.start && s.t <= k) this.send(s, k - s.t);
    // Warmth: strength comes back, and with company there is something to tell
    const f = this.warming ? this.fire : null; this.felt = f ? this.felt + dt : 0; if (!f) return;
    const boost = this.flare[f.i] > 0 ? 1.6 : 1; body.stamina = Math.min(body.max.stamina, body.stamina + 7 * boost * dt); body.hp = Math.min(body.max.hp, body.hp + 1.6 * boost * dt);
    if (this.felt > 1.5 && this.said !== f.i + 1) { this.said = f.i + 1; this.message('TOPLO', 'vatra vraća staminu i zdravlje', ''); }
    const n = this.near().filter((q) => flat(q, f) < WARM + 2).length; if (!n) { this.shared = 0; return; }
    if ((this.shared += dt) > 30) { this.shared = 0; const night = Math.floor(t / DAY); if (this.night !== night) { this.night = night; this.rounds = 0; } if (this.rounds++ < 6) { this.gain({ money: 0, xp: 10 * Math.min(4, n) }); this.message('DRUŽENJE UZ VATRU', `+${10 * Math.min(4, n)} XP`, 'good'); } }
  }
}
