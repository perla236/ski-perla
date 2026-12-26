// Rooms behind the doors: how big they are, what stands where, what blocks the way. No rendering.
// A room lies deep below its own door, so friends in the same place are really in the same room.
import { mulberry32 } from './world.js';
import { BLOCKS, CAVE, layoutOf } from './caves.js';

export const DEEP = -200, isDeep = (y) => y < -100;
export const kindOfRoom = (stop) => (stop.kind === 'home' ? 'home' : stop.kind === 'mypub' ? 'mypub' : stop.kind === 'shop' ? 'shop' : stop.kind === 'clinic' ? 'clinic' : /PEKARA/.test(stop.name) ? 'bakery' : /PIZZERIA/.test(stop.name) ? 'pizzeria' : 'pub');
const SIZE = { shop: [15, 11, 3.9], pub: [13, 10.5, 3.6], bakery: [9.5, 8, 3.3], pizzeria: [12, 10, 3.5], clinic: [10, 8.5, 3.1] };
// Half sizes on the floor and height of what cannot be walked through.
const BODY = { bar: [2.7, 0.38, 1.12], back: [2.7, 0.3, 2.2], fire: [1.15, 0.55, 3], table: [0.55, 0.85, 0.8], bench: [0.2, 0.8, 0.46], round: [0.5, 0.5, 0.8], stool: [0.2, 0.2, 0.5], jukebox: [0.34, 0.5, 1.6], stand: [0.3, 0.3, 1.8], oven: [0.95, 0.85, 1.9], case: [1.5, 0.4, 1.25], till: [1.4, 0.4, 1.05], skis: [2.3, 0.3, 2], boards: [2.1, 0.25, 2], island: [1.3, 0.65, 0.9], rail: [1.2, 0.35, 1.7], doll: [0.5, 0.5, 2], mirror: [0.6, 0.12, 2.2], sofa: [0.95, 0.42, 0.8], bed: [0.55, 1.05, 0.75], desk: [0.8, 0.4, 0.78], cabinet: [0.6, 0.25, 2], barrel: [0.36, 0.36, 0.95], plant: [0.25, 0.25, 1.2],
  shelf: [1, 0.2, 2.6], cot: [0.8, 1.1, 0.8], plan: [0.75, 0.35, 0.8], fur: [0.95, 0.35, 0.5], chairs: [1.05, 0.42, 0.8], pool: [1.3, 0.75, 0.85], tree: [0.6, 0.6, 2], gramo: [0.3, 0.3, 1.2], homebar: [1.4, 0.35, 1.12], foos: [0.75, 0.42, 0.95], pingpong: [1.37, 0.76, 0.78], cabin: [1.15, 0.95, 2.3], basket: [0.6, 0.5, 0.3], pubbar: [2.7, 0.38, 1.12], booth: [0.5, 0.75, 0.8], sofaback: [0.85, 0.24, 1.2], darts: [0.4, 0.14, 2], podium: [1.5, 1.05, 0.3], ledger: [0.55, 0.35, 1.15], webs: [0.2, 0.2, 2.6], glass: [0.3, 0.3, 0.1], heap: [0.75, 0.55, 1.1], planks: [0.5, 0.2, 1.2], broken: [0.8, 0.55, 0.7], ...BLOCKS };
const HOME = [null, [9.6, 8.6, 3.3], [12.6, 10.2, 3.5], [16, 11.6, 3.8]];
/** A cabin somebody lives in; what stands in it is their choice (homesave.js). */
function homeOf(stop) {
  const { level, set, who } = stop, [w, d, h] = HOME[level], W = w / 2, D = d / 2, items = [], spots = [], put = (type, x, z, yaw = 0, more = {}) => items.push({ type, x, z, yaw, ...more }), spot = (what, x, z, r) => spots.push({ what, x, z, r }), Q = Math.PI / 2;
  const end = level > 2 ? W - 5.6 : W - 1.9, mid = (-W + 0.5 + end) / 2; put('shelf', mid, -D + 0.2, 0, { half: (end + W - 0.5) / 2 }); spot('trophies', mid, -D + 1.2, 1.5);
  put('fire', -W + 0.55, 0.1, Q); spot('fire', -W + 1.75, 0.1, 1.1); put('cot', W - 0.85, -D + 1.15); spot('bed', W - 2.1, -D + 1.3, 1.1);
  put('mirror', W - 0.15, 1.3, -Q); spot('mirror', W - 1.2, 1.3, 1.1); if (who.mine) { put('plan', -1.95, D - 0.42, Math.PI); spot('plan', -1.95, D - 1.35, 1); }
  if (set.couch !== 'none') put(set.couch, -W + 3.05, 0.1, -Q);
  if (set.middle === 'table') { put('table', 1.1, 0); for (const s of [-1, 1]) put('bench', 1.1 + s * 0.88, 0); } else if (set.middle === 'round') { put('round', 1.1, 0); for (const s of [-1, 1]) put('stool', 1.1, s * 0.85); } else if (set.middle === 'pool') put('pool', level > 1 ? 1.1 : 1.0, 0.1, level > 1 ? 0 : Q);
  if (set.corner !== 'none') put(set.corner, -W + 0.75, D - 0.75);
  if (set.music !== 'none') { put(set.music, W - 0.4, -0.55, -Q); spot('jukebox', W - 1.3, -0.55, 0.9); }
  if (set.bar !== 'none') { put('homebar', W - 2.3, D - 1.1, Math.PI); for (const s of [-0.7, 0.7]) put('stool', W - 2.3 + s, D - 1.95); spot('bar', W - 2.3, D - 2.2, 1.2); }
  if (set.game !== 'none') put(set.game, -W + 3.3, D - 2.1);
  if (set.sauna !== 'none') { put('cabin', W - 4.1, -D + 0.98); spot('sauna', W - 4.1, -D + 2.5, 1); }
  if (who.dog) { put('basket', -W + 0.78, 2.02, Q); spot('dog', -W + 1.75, 2.02, 0.95); }
  spot('door', 0, D - 0.9, 1.35);
  return { kind: 'home', name: stop.name, stop, w, d, h, x: stop.x + stop.shift, y: DEEP - stop.sink, z: stop.z, seed: 5, items, solids: solidsOf(items), spots, guests: [], host: null, enter: { x: 0, z: D - 2.4 } };
}
const PUB = [null, [12, 10, 3.5], [15, 11.6, 3.7], [18, 13, 4]];
/** A pub somebody runs; what stands in it is their choice (pubsave.js), and before all that it has to be cleaned out. */
function pubOf(stop) {
  const { level, set, who, done, ready } = stop, [w, d, h] = PUB[level], W = w / 2, D = d / 2, items = [], spots = [], seats = [], rnd = mulberry32(stop.seed), Q = Math.PI / 2, put = (type, x, z, yaw = 0, more = {}) => items.push({ type, x, z, yaw, ...more }), spot = (what, x, z, r, more) => spots.push({ what, x, z, r, ...more });
  const base = { kind: 'mypub', name: stop.name, stop, w, d, h, x: stop.x + stop.shift, y: DEEP - stop.sink, z: stop.z, seed: stop.seed, items, spots, enter: { x: 0, z: D - 2.4 } }, bx = -1.2;
  put('pubbar', bx, -D + 2.05); put('back', bx, -D + 0.32); put('fire', -W + 0.55, 0.9, Q); const wall = () => ({ x: bx, z: -D + 0.85, hw: 2.7, hd: 0.85, top: 2.5 });
  if (!ready) { // years of dust
    const left = (n) => !(done >> n & 1), mess = (n, x, z, r = 1.25) => { if (left(n) && who.mine) spot('mess', x, z, r, { n }); };
    if (left(0)) { put('planks', -W * 0.55, D - 0.25); mess(0, -W * 0.55, D - 1.2); } if (left(1)) { put('webs', W - 0.35, D - 0.4); mess(1, W - 1.3, D - 1.3); } if (left(2)) put('glass', 1.6, 0.3); mess(2, 1.6, 0.3, 1.3); if (left(3)) { put('heap', W - 1.1, -1.6, Q); mess(3, W - 2.2, -1.6); }
    mess(4, bx, -D + 3, 1.5); mess(5, -W + 1.9, 0.9); put('broken', -1.9, 1.9, 0.5); spot('door', 0, D - 0.9, 1.35); return { ...base, solids: [...solidsOf(items.filter((i) => !['webs', 'glass'].includes(i.type))), wall()], guests: [], host: null };
  }
  const seat = (x, z, yaw, up = false) => seats.push({ x, z, yaw, up }), rows = level > 2 ? [0.3, 3.1] : [level > 1 ? 1.5 : 1.2], from = -W + (level > 1 ? 4.6 : 4), to = W - (level > 1 ? 4 : 1.4), many = Math.max(2, Math.floor((to - from) / (set.seats === 'rounds' ? 2.2 : 2.7)) + 1);
  rows.forEach((z) => { for (let i = 0; i < many; i++) {
    const x = from + (to - from) * i / Math.max(1, many - 1); if (z > D - 3.6 && Math.abs(x) < 1.7) continue; // the way in
    if (set.seats === 'rounds') { put('round', x, z); for (const s of [-1, 1]) { put('stool', x, z + s * 0.85); seat(x, z + s * 0.85, s > 0 ? Math.PI : 0); } }
    else { const b = set.seats === 'booths'; put(b ? 'booth' : 'table', x, z); for (const s of [-1, 1]) { put(b ? 'sofaback' : 'bench', x + s * 0.88, z, b ? -s * Q : 0); for (const k of [-0.4, 0.4]) seat(x + s * 0.86, z + k, -s * Q); } }
  } });
  for (const x of [-2.1, -1.1, 0.1]) put('stool', bx + x, -D + 2.85); spot('counter', bx, -D + 3, 2.3); spot('fire', -W + 1.9, 0.9, 1.2);
  put('jukebox', W - 0.4, -D + 1.1, -Q); if (who.mine) { spot('jukebox', W - 1.35, -D + 1.1, 1); put('ledger', -W + 0.8, -D + 2.2, Q); spot('ledger', -W + 1.8, -D + 2.5, 1.1); }
  if (set.game === 'darts') put('darts', W - 0.15, 1.2, -Q); else if (set.game === 'foos') put('foos', W - 1.6, D - 1.2); else if (set.game === 'pool') put('pool', W - 2, D - 1.6);
  if (set.stage !== 'none') put('podium', W - 1.3, -0.9, -Q, { band: set.stage === 'band' }); if (set.corner !== 'none') put(set.corner, -W + 0.75, D - 0.75); spot('door', 0, D - 0.9, 1.35);
  // Guests: some at the tables, some on their feet; at a party most of them dance
  const guests = [], order = seats.map((s) => [rnd(), s]).sort((a, b) => a[0] - b[0]).map(([, s]) => s), n = Math.min(stop.crowd, 16), sit = Math.min(order.length, Math.round(stop.party ? n * 0.3 : n * 0.85)), solids = [...solidsOf(items), wall()];
  for (const s of order.slice(0, sit)) guests.push(s); const free = (x, z) => Math.abs(x) < W - 0.7 && Math.abs(z) < D - 0.7 && !(Math.abs(x) < 1.1 && z > D - 3.4) && solids.every((o) => Math.abs(x - o.x) > o.hw + 0.5 || Math.abs(z - o.z) > o.hd + 0.5) && spots.every((s) => s.what === 'counter' ? Math.abs(x - bx) > 1.9 || z > -D + 4.1 : Math.hypot(x - s.x, z - s.z) > 1) && guests.every((g) => Math.hypot(x - g.x, z - g.z) > 0.85);
  for (let i = 0; i < 160 && guests.length < n; i++) { const x = (rnd() - 0.5) * (w - 2), z = (rnd() - 0.5) * (d - 2); if (free(x, z)) { guests.push({ x, z, yaw: rnd() * 6.28, up: true, dance: !!stop.party }); solids.push({ x, z, hw: 0.24, hd: 0.24, top: 1.8 }); } }
  return { ...base, solids, guests, host: stop.waiter ? { x: bx, z: -D + 1.1, yaw: 0 } : null, bar: { x: bx, z: -D + 2.05 } };
}
/** A cave: not a room somebody built, but it opens and closes like one. */
function caveOf(stop) {
  const { items, spots } = layoutOf(stop.theme), [w, d, h] = CAVE;
  return { kind: 'cave', name: stop.name, stop, w, d, h, x: stop.x, y: DEEP, z: stop.z, seed: stop.n + 31, items, solids: solidsOf(items), spots, guests: [], host: null, enter: { x: 0, z: d / 2 - 2.6 } };
}
const solidsOf = (items) => items.map((o) => { const [a, b, top] = BODY[o.type], hw = o.half || a, turned = Math.abs(Math.sin(o.yaw)) > 0.7; return { x: o.x, z: o.z, hw: turned ? b : hw, hd: turned ? hw : b, top }; });

const made = new Map();
/** { kind, w, d, h, x, y, z, seed, items, solids, spots, guests, host } in metres; the door is in the middle of the +z side. */
export function roomOf(stop) {
  if (stop.kind === 'home') return homeOf(stop);
  if (stop.kind === 'mypub') return pubOf(stop);
  if (stop.kind === 'cave') return caveOf(stop);
  if (made.has(stop)) return made.get(stop);
  const kind = kindOfRoom(stop), [w, d, h] = SIZE[kind], W = w / 2, D = d / 2, seed = Math.abs(Math.round(stop.x * 7 + stop.z * 13)) + 1, rnd = mulberry32(seed), items = [], guests = [], spots = [];
  const put = (type, x, z, yaw = 0, more = {}) => items.push({ type, x, z, yaw, ...more });
  const seat = (x, z, yaw) => { if (rnd() < 0.55) guests.push({ x, z, yaw }); };
  const table = (x, z) => { put('table', x, z); for (const s of [-1, 1]) { put('bench', x + s * 0.88, z); for (const k of [-0.4, 0.4]) seat(x + s * 0.86, z + k, -s * Math.PI / 2); } };
  let host = null;
  if (kind === 'pub' || kind === 'pizzeria') {
    put('bar', -1.4, -D + 2.05); put('back', -1.4, -D + 0.32); host = { x: -1.4, z: -D + 1.1, yaw: 0 };
    spots.push({ x: -1.4, z: -D + 2.95, r: 2.4, what: 'counter' });
    for (const x of [-3.3, -2.3, 0.6]) put('stool', x, -D + 2.85);
    if (kind === 'pub') { put('fire', -W + 0.55, 1.2, Math.PI / 2); spots.push({ x: -W + 1.9, z: 1.2, r: 1.3, what: 'fire' }); put('barrel', W - 0.6, 3.9); }
    else { put('oven', W - 1.15, -D + 1.1); put('round', -W + 1.5, 2.6); for (const s of [-1, 1]) { put('stool', -W + 1.5, 2.6 + s * 0.85); seat(-W + 1.5, 2.6 + s * 0.85, s > 0 ? Math.PI : 0); } }
    put('jukebox', W - 0.4, -1.2, -Math.PI / 2); spots.push({ x: W - 1.3, z: -1.2, r: 1.1, what: 'jukebox' });
    table(-2.5, 1.7); table(2.4, 1.9); if (kind === 'pub') table(4.8, 1.9);
    put('stand', 1.9, D - 0.5);
  } else if (kind === 'bakery') {
    put('case', -0.8, -D + 1.9); put('back', -0.8, -D + 0.32, 0, { half: 1.9 }); host = { x: -0.8, z: -D + 1.05, yaw: 0 }; spots.push({ x: -0.8, z: -D + 2.8, r: 2, what: 'counter' });
    put('oven', W - 1.1, -D + 1); for (const x of [-2.9, 2.7]) { put('round', x, 1.5); for (const s of [-1, 1]) { put('stool', x, 1.5 + s * 0.85); seat(x, 1.5 + s * 0.85, s > 0 ? Math.PI : 0); } }
    put('stand', 1.8, D - 0.5);
  } else if (kind === 'clinic') {
    put('desk', -1.6, -D + 1.9); host = { x: -1.6, z: -D + 1.15, yaw: 0 }; spots.push({ x: -1.6, z: -D + 2.8, r: 2, what: 'counter' });
    put('cabinet', -W + 0.75, -D + 0.35); put('cabinet', 0.7, -D + 0.35); for (const z of [-2.4, 0.5]) put('bed', W - 0.8, z);
    for (const z of [-0.2, 1]) { put('stool', -W + 0.5, z); seat(-W + 0.5, z, Math.PI / 2); } put('plant', -W + 0.5, D - 0.5);
  } else {
    put('till', 4.4, -D + 2); put('back', 4.4, -D + 0.32, 0, { half: 1.6, shelf: 'boxes' }); host = { x: 4.4, z: -D + 1.15, yaw: 0 }; spots.push({ x: 4.4, z: -D + 2.9, r: 2, what: 'counter' });
    put('skis', -W + 0.35, -2.2, Math.PI / 2); put('skis', -W + 0.35, 2.6, Math.PI / 2, { set: 1 }); put('boards', -2.2, -D + 0.3);
    put('island', -2.9, 0.4, 0, { goods: 'helmet' }); put('island', 0.7, 0.4, 0, { goods: 'boots' });
    put('rail', 4.2, 1.2); put('doll', -4.6, D - 1.1, Math.PI - 0.4, { n: 0 }); put('doll', 3.4, D - 1.1, Math.PI + 0.4, { n: 1 });
    put('mirror', W - 0.15, 2.9, -Math.PI / 2); spots.push({ x: W - 1.3, z: 2.9, r: 1.2, what: 'mirror' }); put('sofa', -1.9, D - 0.6, Math.PI);
    if (rnd() < 0.7) guests.push({ x: -5.6, z: 0.3, yaw: -Math.PI / 2, up: true }); if (rnd() < 0.7) guests.push({ x: 0.7, z: 1.6, yaw: Math.PI, up: true });
  }
  spots.push({ x: 0, z: D - 0.9, r: 1.35, what: 'door' });
  const solids = solidsOf(items);
  for (const g of guests) if (g.up) solids.push({ x: g.x, z: g.z, hw: 0.28, hd: 0.28, top: 1.8 });
  if (host) { const front = items[0]; solids.push({ x: front.x, z: (-D + front.z) / 2, hw: solids[0].hw, hd: (front.z + D) / 2, top: 2.5 }); } // nobody goes behind the counter
  const room = { kind, name: stop.name, stop, w, d, h, x: stop.x, y: DEEP, z: stop.z, seed, items, solids, spots, guests, host, enter: { x: 0, z: D - 2.9 } };
  made.set(stop, room); return room;
}

const R = 0.28;
/** Pushes someone at world x, z out of furniture and walls; changes p. */
export function keepInside(room, p) {
  let x = p.x - room.x, z = p.z - room.z;
  for (let turn = 0; turn < 2; turn++) for (const s of room.solids) {
    const dx = x - s.x, dz = z - s.z, ox = s.hw + R - Math.abs(dx), oz = s.hd + R - Math.abs(dz);
    if (ox <= 0 || oz <= 0) continue;
    if (ox < oz) x += dx < 0 ? -ox : ox; else z += dz < 0 ? -oz : oz;
  }
  p.x = room.x + Math.max(-room.w / 2 + R, Math.min(room.w / 2 - R, x)); p.z = room.z + Math.max(-room.d / 2 + R, Math.min(room.d / 2 - R, z));
}
/** What can be done where someone stands: 'counter', 'door', 'fire', 'jukebox', 'mirror', at home also 'plan', 'bed', 'trophies', 'bar', 'sauna', or null. */
export function spotAt(room, x, z) {
  let best = null, near = 9;
  for (const s of room.spots) { const d = Math.hypot(x - room.x - s.x, z - room.z - s.z) / s.r; if (d < 1 && d < near) { near = d; best = s; } }
  return best;
}
/** Camera between c and the rider's shoulders, moved so it stays in the room. */
export function cameraInside(room, at, c) {
  const m = 0.3, ty = at.y + 1.3; let k = 1;
  const fit = (from, to, lo, hi) => { if (to > hi) k = Math.min(k, (hi - from) / (to - from)); else if (to < lo) k = Math.min(k, (lo - from) / (to - from)); };
  fit(at.x, c.x, room.x - room.w / 2 + m, room.x + room.w / 2 - m); fit(at.z, c.z, room.z - room.d / 2 + m, room.z + room.d / 2 - m); fit(ty, c.y, room.y + 0.4, room.y + room.h - 0.45);
  // With a wall close behind, look over the shoulder from higher up.
  k = Math.max(0, k); c.x = at.x + (c.x - at.x) * k; c.y = Math.min(room.y + room.h - 0.45, ty + (c.y - ty) * k + (1 - k) * 0.5); c.z = at.z + (c.z - at.z) * k;
}
