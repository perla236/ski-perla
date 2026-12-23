// Ski patrol huts, where a rescue shift starts, and emergency stations on the mountain. Layout and collision only.
import { addRound, addSolid, clamp, combedDist, contact, featureAt, getTerrainHeight, runById, surfaceHeight } from './world.js';
import { buildings, stops, SUNK } from './places.js';
import { freeWay, landing, openGround, stands } from './craft.js';

const W = 9.5, D = 7.5, taken = [];
const local = (o, x, z) => ({ x: o.x + x * Math.cos(o.yaw) + z * Math.sin(o.yaw), z: o.z - x * Math.sin(o.yaw) + z * Math.cos(o.yaw) });
/** How uneven the ground under and in front of a house is. */
function uneven(o) {
  let lo = Infinity, hi = -Infinity;
  for (const x of [-W / 2, 0, W / 2]) for (const z of [-D / 2, 0, D / 2, D / 2 + 3]) { const p = local(o, x, z), h = getTerrainHeight(p.x, p.z); lo = Math.min(lo, h); hi = Math.max(hi, h); }
  return hi - lo;
}
/** The most level free ground beside a run, door towards it. */
function ground(id, v0, side) {
  const run = runById[id]; let best = null;
  for (let i = 0; i < 50 && !(best?.cost < 0.75 + i * 0.03); i++) for (const s of [side, -side]) for (const off of [14, 20, 27, 35]) {
    const v = v0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 12, p = run.at(v, s, s * off), o = { x: p.x, z: p.z, yaw: p.yaw - (s * Math.PI) / 2 };
    if ([taken, stands, buildings].some((l) => l.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 32)) || combedDist(p.x, p.z) < 8) continue;
    const rough = uneven(o); if (rough > (best?.cost ?? 9) || !openGround(p.x, p.z, 7.5)) continue;
    const cost = rough + i * 0.03 + (s === side ? 0 : 0.2);
    if (!best || cost < best.cost) best = { ...o, cost };
  }
  return best;
}
/** The same on the open summit, around x, z. */
function open(x, z, yaw) {
  let best = null;
  for (let r = 0; r < 110; r += 9) for (let i = 0; i < (r ? 12 : 1); i++) { const o = { x: x + Math.sin(i / 2) * r, z: z + Math.cos(i / 2) * r, yaw }; if (openGround(o.x, o.z, 9) && ![...taken, ...stands, ...buildings].some((q) => Math.hypot(q.x - o.x, q.z - o.z) < 30)) { o.cost = uneven(o) + r * 0.004; if (!best || o.cost < best.cost) best = o; } }
  return best;
}
/** places: [run, metres along it, side] to choose from, or [x, z, yaw] on open ground. */
function build(kind, name, ...places) {
  const all = places.map(([a, b, c]) => (typeof a === 'string' ? ground(a, b, c) : open(a, b, c))).filter(Boolean).sort((a, b) => a.cost - b.cost), o = all[0], id = typeof places[0][0] === 'string' ? places[0][0] : 'sylvester'; if (!o) return null;
  taken.push(o);
  Object.assign(o, { w: W, d: D, floors: 1, wall: 0xf0f2f5, roof: 0xb3202c, sign: name, neon: '#ff4b4b', h: 0.9 + 2.9 });
  let low = Infinity; for (const x of [-W / 2, W / 2]) for (const z of [-D / 2, D / 2]) { const p = local(o, x, z); low = Math.min(low, getTerrainHeight(p.x, p.z)); }
  o.y = clamp(getTerrainHeight(o.x, o.z) - SUNK, low - 0.75, low + 1.4); // the footing reaches 2,5 m down
  buildings.push(o); addSolid({ x: o.x, z: o.z, y: o.y - 2, yaw: o.yaw, hw: W / 2, hd: D / 2, top: o.h + 2 + W * 0.2, kind: 'building' });
  const door = local(o, 0, D / 2 + 2.6), s = { ...door, y: getTerrainHeight(door.x, door.z), yaw: o.yaw, kind, name, area: runById[id].area.id };
  if (kind === 'clinic') stops.push(s);
  bay(s, o, [-6.6, 6.6], [1, 4]);
  const f = local(o, W / 2 + 1, D / 2 + 0.6); addRound({ x: f.x, z: f.z, y: getTerrainHeight(f.x, f.z), r: 0.1, top: 5, kind: 'pylon' });
  s.flag = { ...f, y: getTerrainHeight(f.x, f.z), yaw: o.yaw };
  return s;
}
/** Where the snowmobile of a station waits: the clear spot beside o with the longest way out. */
function bay(s, o, across, ahead) {
  let way = -1;
  for (const u of across) for (const w of ahead) for (const a of [0, 0.6, -0.6, 1.3, -1.3]) { const q = local(o, u, w), d = openish(q) ? freeWay(q.x, q.z, o.yaw + a) - Math.abs(a) * 4 : -1; if (d > way) { way = d; s.sled = { ...q, yaw: o.yaw + a }; } }
  s.sled ||= { x: s.x, z: s.z, yaw: o.yaw };
}
const openish = (p) => !featureAt(p.x, p.z) && !contact(p.x, surfaceHeight(p.x, p.z) + 0.4, p.z, 1.3);

const HELP = 'SKI POMOĆ', ER = 'HITNA';
/** Where a shift starts. sled, heli: where the vehicles wait. */
export const helps = [
  build('rescue', HELP, [-150, -1440, 0], [150, -1420, 0]), build('rescue', HELP, ['herrnegg', 130, 1], ['panorama', 40, 1]), build('rescue', HELP, ['olang', 640, -1]),
  build('rescue', HELP, ['ogorjelica', -900, 1]), build('rescue', HELP, ['poljice', 120, -1], ['trnovo', 60, 1], ['partizan', 200, 1]),
  build('rescue', HELP, ['krvavec', -880, 1]), build('rescue', HELP, ['gospinca', 90, -1], ['krzisce', 60, 1], ['gospinca', -350, 1]),
  build('rescue', HELP, ['orlove', -880, 1]), build('rescue', HELP, ['graben', 120, 1]),
  build('rescue', HELP, ['leitern', -1290, 1], ['familien', -1290, 1]), build('rescue', HELP, ['laerchen', -120, -1], ['tressdorfer', 150, 1], ['leitern', 200, 1]), build('rescue', HELP, ['gipfel', -1000, 1], ['thurntaler', -980, -1]), build('rescue', HELP, ['gipfel', 60, -1], ['skiweg', 60, 1], ['talabfahrt', 250, 1]),
].filter(Boolean);
/** Emergency stations; the clinics in the villages take patients too. */
export const wards = [
  build('clinic', ER, ['sylvester', 60, -1]), build('clinic', ER, ['graziani', -330, 1], ['graziani', 300, -1], ['erta', -100, 1]), build('clinic', ER, ['erta', 700, -1]),
  build('clinic', ER, ['rajska', 180, 1], ['skocine', 0, 1], ['rajska', -500, -1]), build('clinic', ER, ['krvavec', 240, -1], ['kriska', 300, 1], ['krvavec', 600, 1]), build('clinic', ER, ['orlove', 260, -1], ['zadnji', 300, 1], ['orlove', 600, 1]),
  build('clinic', ER, ['tressdorfer', -30, -1], ['leitern', 60, 1], ['troegl', -200, -1]), build('clinic', ER, ['trogkofel', -120, -1], ['carnia', 60, -1], ['schnittlauch', -200, -1]), build('clinic', ER, ['fis', -200, -1], ['familien', -250, 1]), build('clinic', ER, ['skiweg', 120, 1], ['gipfel', 200, -1], ['talabfahrt', 150, 1]),
].filter(Boolean);
/** Everywhere a patient can be handed over, you can be patched up and a shift can start. */
export const clinics = () => stops.filter((s) => s.kind === 'clinic');
for (const s of clinics()) if (!s.sled) bay(s, s, [-4, 4, -6.5, 6.5, -9, 9], [0, 2.5, 5]);
for (const s of [...helps, ...clinics()]) { const h = landing(s.x, s.z, { clear: 7, reach: 150, from: 21 }); s.heli = h && { ...h, yaw: s.yaw }; }
export const helpAt = (x, z) => helps.find((s) => Math.hypot(x - s.x, z - s.z) < 3) || null;
