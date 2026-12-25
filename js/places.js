// What stands on the mountain and in the village. Layout and collision only; buildings.js draws it.
import './lifts.js'; // pylons first, so nothing is put on top of them
import { addRound, addSolid, getTerrainHeight, runById, runs, combedDist, featureAt, contact, HUTS, SHOPS, START, WORLD, areas, areaById } from './world.js';
import { AREAS } from './areas.js';

const S = Math.PI; // doors facing the mountain
const b = (x, z, yaw, w, d, floors, wall, roof, sign, neon) => ({ x, z, yaw, w, d, floors, wall, roof, sign, neon });
const WOOD = [0x8a4b2d, 0xa5633a, 0x9c5a34, 0xb97645], ROOF = [0x7b2d26, 0x26415e, 0x2f5a46, 0x5b2323];
export const huts = HUTS.map((h, i) => {
  // The house stands at the back of its pad so the terrace fits in front.
  const o = b(h.x - Math.sin(h.yaw) * 5, h.z - Math.cos(h.yaw) * 5, h.yaw, 14 + (i % 3) * 1.5, 9, 1 + (i % 2), WOOD[i % 4], ROOF[i % 4], h.name, h.neon);
  o.hut = h; return o;
});
export const buildings = [
  b(-262, 1496, S, 15, 12, 2, 0xc98d57, 0x7b2d26, 'PEKARA', '#ffd23f'),
  b(-228, 1498, S, 17, 13, 2, 0xe8dcc3, 0x3d4a63, 'AMBULANTA', '#ff4b4b'),
  b(-184, 1500, S, 24, 15, 2, 0xa5633a, 0x26415e, 'SKI & BOARD SHOP', '#19e0ff'),
  b(-138, 1498, S, 18, 13, 2, 0x8a4b2d, 0x5b2323, 'GIGGERALM', '#ff9d2e'),
  b(-82, 1504, S, 38, 17, 4, 0xe6d3ad, 0x7b2d26, 'HOTEL KRON', '#ff4f9a'),
  b(-28, 1498, S, 18, 13, 2, 0x9c5a34, 0x2f5a46, 'GASSL APRÈS-SKI', '#ff4f9a'),
  b(12, 1497, S, 16, 12, 2, 0xd8b98a, 0x3d4a63, 'PIZZERIA', '#7dff6b'),
  b(-292, 1438, 0, 15, 12, 2, 0xb97645, 0x26415e), b(-262, 1440, 0, 14, 12, 3, 0xe8dcc3, 0x7b2d26), b(-232, 1438, 0, 15, 11, 2, 0x8a4b2d, 0x2f5a46),
  b(-215, 1550, S, 15, 12, 2, 0xd8b98a, 0x5b2323), b(-165, 1554, S, 14, 12, 3, 0x9c5a34, 0x3d4a63), b(-110, 1552, S, 16, 12, 2, 0xe8dcc3, 0x26415e),
  b(-50, 1552, S, 15, 12, 2, 0xb97645, 0x7b2d26), b(5, 1550, S, 15, 12, 3, 0xe6d3ad, 0x2f5a46), b(70, 1502, S, 16, 12, 2, 0x9c5a34, 0x7b2d26), b(110, 1504, S, 15, 12, 3, 0xe8dcc3, 0x26415e),
  b(60, -1507, 0, 24, 12, 2, 0x8a4b2d, 0x7b2d26, 'CORONES', '#ff9d2e'),
  b(-104, -1512, 0, 20, 11, 2, 0xa5633a, 0x26415e, 'CIMA', '#ffd23f'),
  b(200, -1488, -0.35, 15, 10, 1, 0xa5633a, 0x2f5a46, 'SKI & BOARD SHOP', '#19e0ff'),
  ...huts,
  ...SHOPS.map((h, i) => b(h.x - Math.sin(h.yaw) * 4.5, h.z - Math.cos(h.yaw) * 4.5, h.yaw, 18, 10, 1 + (i % 2), WOOD[(i + 2) % 4], ROOF[(i + 1) % 4], h.name, h.neon)),
  // A small village at the foot of every other mountain, doors facing the slope.
  ...AREAS.flatMap((d) => {
    const a = areaById[d.id];
    return [...d.base, [undefined, undefined, -250], [undefined, undefined, 250]].map(([sign, neon, u], i) => { const p = a.toWorld(u, a.finish + (i % 2 ? 92 : 88)); return b(p.x, p.z, a.yaw + S, sign?.includes('SHOP') ? 22 : 17, 12, 2, WOOD[i % 4], ROOF[(i + 1) % 4], sign, neon); });
  }),
];
export const SUNK = 0.62;
for (const o of buildings) {
  o.y = getTerrainHeight(o.x, o.z) - SUNK; // the footing sits in the snow, one step up to the door
  o.h = 0.9 + o.floors * 2.9;
  addSolid({ x: o.x, z: o.z, y: o.y - 2, yaw: o.yaw, hw: o.w / 2, hd: o.d / 2, top: o.h + 2 + o.w * 0.2, kind: 'building' });
}

const post = (x, z, r, top, kind) => addRound({ x, z, y: getTerrainHeight(x, z), r, top, kind });
const local = (o, x, z) => ({ x: o.x + x * Math.cos(o.yaw) + z * Math.sin(o.yaw), z: o.z - x * Math.sin(o.yaw) + z * Math.cos(o.yaw) });

// ---- Pub terraces: tables with seats, umbrellas and a ski rack
export const tables = [], umbrellas = [], racks = [], seats = [], hangouts = [];
for (const h of [...huts, ...buildings.filter((o) => ['CORONES', 'CIMA', 'GIGGERALM', 'GASSL APRÈS-SKI'].includes(o.sign))]) {
  const front = h.d / 2;
  for (const x of [-5.2, -1.9 - (h.floors > 1 ? 0.6 : 0.2), 3.2, 6]) {
    if (Math.abs(x) > h.w / 2) continue;
    const p = local(h, x, front + 4.4), y = getTerrainHeight(p.x, p.z);
    tables.push({ ...p, y, yaw: h.yaw });
    addSolid({ ...p, y, yaw: h.yaw, hw: 0.75, hd: 1.15, top: 0.85, kind: 'bench' });
    for (const s of [-1, 1]) for (const k of [-0.42, 0.42]) seats.push({ ...local({ ...p, yaw: h.yaw }, k, s * 0.53), up: 0.03, y, yaw: h.yaw + (s > 0 ? Math.PI : 0) });
  }
  for (const x of [-3.7, 4.6]) { const p = local(h, x, front + 6.4), y = getTerrainHeight(p.x, p.z); umbrellas.push({ ...p, y, yaw: 0, color: h.neon }); post(p.x, p.z, 0.1, 2.6, 'pylon'); }
  const r = local(h, h.w / 2 + 1.2, front - 1), y = getTerrainHeight(r.x, r.z);
  racks.push({ ...r, y, yaw: h.yaw });
  addSolid({ ...r, y, yaw: h.yaw, hw: 0.4, hd: 1.6, top: 1.6, kind: 'bench' });
  hangouts.push({ ...local(h, 0.6, front + 7.6), yaw: h.yaw }, { ...local(h, -0.7, front + 8), yaw: h.yaw + 2.6 });
}

// ---- Where you can go in: a marker in front of the door
export const stops = buildings.filter((o) => o.sign && o.sign !== 'HOTEL KRON').map((o) => {
  const p = local(o, 0, o.d / 2 + 2.3), kind = o.sign.includes('SHOP') ? 'shop' : o.sign === 'AMBULANTA' ? 'clinic' : 'food';
  return { ...p, y: getTerrainHeight(p.x, p.z), yaw: o.yaw, kind, name: o.sign };
});
export const stopAt = (x, z) => stops.find((s) => Math.hypot(x - s.x, z - s.z) < 2.8) || null;

// ---- Summit landmarks: the peace bell and a concrete museum dug into the dome
export const bell = { x: 0, z: -1492, y: getTerrainHeight(0, -1492), yaw: 0 };
for (const x of [-2.6, 2.6]) for (const z of [-2.6, 2.6]) post(bell.x + x, bell.z + z, 0.35, 8, 'pylon');
export const museum = { x: -196, z: -1482, yaw: 0.35 };
museum.y = getTerrainHeight(museum.x, museum.z);
addSolid({ ...museum, y: museum.y - 1, hw: 9, hd: 6, top: 6, kind: 'building' });
export const flags = [-40, -28, 26, 38].map((x) => ({ x, z: -1486, y: getTerrainHeight(x, -1486), yaw: 0 }));
for (const f of flags) post(f.x, f.z, 0.1, 9, 'pylon');

// Snow guns along the edges of the main runs
export const guns = [['sylvester', -1040, 1], ['sylvester', -300, -1], ['sylvester', 480, 1], ['herrnegg', -520, 1], ['herrnegg', 560, 1], ['panorama', -920, -1], ['panorama', 860, -1], ['graziani', -200, 1], ['graziani', 900, 1], ['ogorjelica', -200, 1], ['rajska', 300, -1], ['trnovo', 500, 1], ['krvavec', 450, 1], ['gospinca', -500, -1], ['krzisce', 100, 1], ['orlove', -560, -1], ['konta', -600, 1], ['leitern', -500, 1], ['leitern', 900, -1], ['carnia', 500, 1], ['fis', -400, -1], ['familien', -1100, 1], ['tressdorfer', -300, -1], ['talabfahrt', 300, -1], ['gipfel', -600, 1], ['gipfel', 700, 1], ['olang', -820, 1], ['olang', 300, 1], ['erta', -300, 1], ['piculin', 1000, 1]]
  .map(([id, z, side]) => { const r = runById[id], p = r.at(z, side, side * 3.2); return { x: p.x, z: p.z, y: getTerrainHeight(p.x, p.z), yaw: r.area.yaw - side * 1.2 }; });
for (const g of guns) post(g.x, g.z, 0.5, 2.6, 'pylon');

export const STREET = { x0: -310, x1: 220, z: 1469, half: 4.5 };
export const PARKING = { x0: 98, x1: 188, z0: 1408, z1: 1452 };
const CAR_COLORS = [0xd8202f, 0x1c4fa8, 0xf0f2f5, 0x1b1d24, 0xffb21f, 0x1f7a4a, 0x8c93a1, 0x6b2a7a];
// More SUVs and pickups than anything else; most carry a ski box or skis.
const CAR_KINDS = [{ type: 'suv', load: 'box' }, { type: 'pickup', load: 'box', chest: 0xd5dae2 }, { type: 'estate', load: 'skis' }, { type: 'suv', load: 'skis' }, { type: 'van', load: 'box' }, { type: 'pickup' }, { type: 'suv', load: 'box', chest: 0xd5dae2 }, { type: 'estate', load: 'box' }, { type: 'pickup', load: 'skis' }, { type: 'suv' }];
/** Half width, half length and height of the kinds drawn in cars.js. */
const CAR_ROOM = { estate: [0.94, 2.3, 1.5], suv: [1, 2.36, 1.8], pickup: [1.02, 2.68, 1.85], van: [1.01, 2.46, 2.06] };
const carSize = (c) => { const [hw, hd, top] = CAR_ROOM[c.type]; return { hw, hd, top: top + (c.load === 'box' ? 0.5 : c.load === 'skis' ? 0.25 : 0.1) }; };
export const cars = [];
for (let i = 0; i < 20; i++) {
  const lane = i % 2, slot = i >> 1;
  if ((i * 7) % 5 === 1) continue; // a few free spots
  cars.push({ x: PARKING.x0 + 8 + slot * 8.2, z: lane ? 1443 : 1417, yaw: lane ? Math.PI : 0, color: CAR_COLORS[(i * 5) % 8], ...CAR_KINDS[cars.length % CAR_KINDS.length] });
}
cars.push({ x: -120, z: 1466.8, yaw: Math.PI / 2, color: 0xffd21f, type: 'pickup', load: 'box' }, { x: 40, z: 1471.2, yaw: -Math.PI / 2, color: 0x1c4fa8, type: 'van', load: 'skis', closed: true });
for (const c of cars) {
  c.y = getTerrainHeight(c.x, c.z);
  addSolid({ x: c.x, z: c.z, y: c.y, yaw: c.yaw, ...carSize(c), kind: 'car' });
}

export const lamps = [];
for (let x = -295; x <= 210; x += 32) for (const side of [-1, 1]) lamps.push(post(x + side * 8, STREET.z + side * 6.4, 0.12, 5, 'pylon'));
for (const [x, z] of [[-120, 1392], [-30, 1392], [30, -1484], [-80, -1494], [-52, -22], [-120, -26]]) lamps.push(post(x, z, 0.12, 5, 'pylon'));
for (const h of huts) { const p = local(h, -h.w / 2 - 1, h.d / 2 + 2); lamps.push(post(p.x, p.z, 0.12, 5, 'pylon')); }

// Floodlights beside the runs, for riding at night. px, pz: where the light falls.
export const floods = [];
for (const run of runs) {
  let side = 1;
  for (let v = Math.max(run.area.V[0] + 130, run.z0 + 70); v < run.z1 - 40; v += 105) {
    side = -side;
    const p = run.at(v, side, side * 3.4), { x, z } = p, y = getTerrainHeight(x, z), pool = run.at(v, side, side * -4.6);
    if (Math.abs(x) > WORLD.halfW - 20 || combedDist(x, z) < 1.8 || featureAt(x, z) || contact(x, y, z, 1.2) || buildings.some((b) => Math.hypot(b.x - x, b.z - z) < b.w)) continue;
    post(x, z, 0.16, 8, 'pylon');
    floods.push({ x, z, y, yaw: run.area.yaw - (side * Math.PI) / 2, px: pool.x, pz: pool.z, run, v });
  }
}

export const benches = [[-200, 1484, S], [-168, 1484, S], [-98, 1488, S], [-66, 1488, S], [14, -1482, 0], [-14, -1482, 0], [-60, -20, 0], [-104, -24, 0]]
  .map(([x, z, yaw]) => {
    const o = { x, z, yaw, y: getTerrainHeight(x, z) };
    addSolid({ x, z, y: o.y, yaw, hw: 1, hd: 0.3, top: 0.9, kind: 'bench' });
    for (const k of [-0.45, 0.45]) seats.push({ ...local(o, k, 0.33), up: 0.03, y: o.y, yaw });
    return o;
  });

// Arrow boards: text, colour, direction it points (yaw).
const to = (id, yaw) => [`${runById[id].no} ${runById[id].name}`, runById[id].color, yaw], GREY = 0x596078;
export const signposts = [
  { x: 22, z: -1420, boards: [to('graziani', 1.1), to('herrnegg', 0.5), to('sylvester', 0.1), to('panorama', -0.5), to('olang', -1)] },
  { x: 172, z: -800, boards: [to('erta', 0.8), to('herrnegg', 0.1), ['SONNE', GREY, 1.4]] },
  { x: -8, z: -806, boards: [to('sylvester', 0.1), ['PLATEAU', GREY, -1.3], to('panorama', -1.2)] },
  { x: -46, z: -10, boards: [to('herrnegg', 1.4), to('sylvester', 1), ['SNOWPARK', 0xff4f9a, -0.7], to('panorama', -1.4), ['KRONPLATZ II', GREY, -2.4]] },
  { x: 505, z: -34, boards: [to('graziani', 0.4), to('peres', -0.5)] },
  { x: -588, z: -36, boards: [to('lorenzi', 0.8), to('olang', -0.1)] },
  { x: 180, z: 684, boards: [to('piculin', 0.9), to('herrnegg', -0.2), ['PRE DA PERES', GREY, 1.5]] },
  { x: -212, z: 690, boards: [to('panorama', -0.1), ['LORENZI', GREY, -1.5]] },
  ...areas.slice(1).map((a) => {
    // At the top of every mountain, one board for each run that starts there.
    const p = a.toWorld({ krvavec: -310, vogel: 0, nassfeld: 255, sillian: 140 }[a.id] ?? 200, a.V[0] - 22), here = a.runs.filter((r) => !r.from).map((r) => ({ r, w: r.at(a.V[0] + 60) })).sort((m, n) => Math.hypot(m.w.x - p.x, m.w.z - p.z) - Math.hypot(n.w.x - p.x, n.w.z - p.z)).slice(0, 5);
    return { ...p, boards: here.map(({ r, w }) => to(r.id, Math.atan2(w.x - p.x, w.z - p.z))) };
  }),
  { x: -345, z: 1488, boards: [['JAHORINA', 0x1f7a4a, -Math.PI / 2]] }, { x: 262, z: 1488, boards: [['KRVAVEC', 0x1f7a4a, Math.PI / 2]] }, { x: -178, z: 1592, boards: [['JEZERO I VOGEL', 0x1f7a4a, -0.2]] },
  { x: -1040, z: 7868, boards: [['SILLIAN', 0x1f7a4a, Math.PI / 2]] }, { x: 742, z: 7868, boards: [['NASSFELD', 0x1f7a4a, -Math.PI / 2]] }, { ...areaById.vogel.toWorld(70, -1085), boards: [['NASSFELD', 0x1f7a4a, -0.6]] },
  { x: -48, z: 1376, boards: [['KRONPLATZ I', GREY, -0.6], ['SELO', 0xc98d57, 0]] },
];
for (const s of signposts) { s.y = getTerrainHeight(s.x, s.z); post(s.x, s.z, 0.12, 3, 'pylon'); }

// Gates; scenery.js draws them in the same spots.
export const gates = [
  { x: START.x, z: START.z + 26, half: 17, label: 'KRONPLATZ', color: '#ff2e88' },
  { x: runById.sylvester.x(WORLD.finishZ), z: WORLD.finishZ + 12, half: 18, label: 'CILJ', color: '#19e0ff' },
  { x: runById.erta.x(-655), z: -655, half: 12, label: 'ERTA', color: '#ff4b4b' },
  ...[['olimpik', -930, 'OLIMPIK', '#ff4b4b'], ['skocine2', -930, 'SKOČINE', '#ffd23f'], ['zvoh2', -930, 'ZVOH', '#ff9d2e'], ['graben', -930, 'GRABEN', '#7dff6b'], ['trogkofel', -1325, 'TROGKOFEL', '#ff4b4b'], ['fis', -1325, 'FIS', '#19e0ff'], ['gipfel', -985, 'GIPFEL', '#ffd23f']].map(([id, v, label, color]) => { const p = runById[id].at(v); return { x: p.x, z: p.z, yaw: p.yaw, half: runById[id].half(v) - 1, label, color }; }),
];
for (const g of gates) {
  g.y = getTerrainHeight(g.x, g.z);
  g.yaw ??= 0;
  for (const s of [-1, 1]) post(g.x + s * g.half * Math.cos(g.yaw), g.z - s * g.half * Math.sin(g.yaw), 0.35, 9, 'pylon');
}
