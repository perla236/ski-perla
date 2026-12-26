// Races of other kinds, next to the ordinary gates down a run: snowmobiles uphill and round, a helicopter through rings in the air,
// lines through untouched snow, and a run where every gate hangs behind a jump. Rules are in races.js.
import { CLIFFS, CLIFF, areaById, clamp, contact, features, getTerrainHeight, kickers, nearestRun, runById, surfaceHeight } from './world.js';

/** What a kind is called and what it wants. */
export const KIND = {
  sled: { name: 'MOTORNE SANJKE', how: 'sanjke dobiješ na startu', color: 0xb06bff }, heli: { name: 'HELIKOPTER', how: 'kroz prstenove, Space gore, Shift dolje', touch: 'kroz prstenove, gumbi za gore i dolje', color: 0xffc531 },
  wing: { name: 'SPEEDRIDING', how: 'skoči s litice, Space otvara krilo, pa kroz prstenove', touch: 'skoči s litice, gumb Otvori, pa kroz prstenove', color: 0xff5a36 },
  free: { name: 'FREERIDE', how: 'izvan staze, između stabala', color: 0x7fd6a0 }, jump: { name: 'SKAKAONICE', how: 'kroz vrata samo u zraku', color: 0x19e0ff },
};
const HALF = { sled: 6.5, heli: 9, wing: 8, free: 8 };
/** Gates look halfway between the way in and the way out. */
function aim(list, closed) {
  return list.map((g, i) => { if (g.yaw !== undefined) return g; const a = list[i - 1] || closed, b = list[i + 1] || g, l = Math.hypot(g.x - a.x, g.z - a.z) || 1, m = Math.hypot(b.x - g.x, b.z - g.z) || 1; return { ...g, yaw: Math.atan2((g.x - a.x) / l + (b.x - g.x) / m, (g.z - a.z) / l + (b.z - g.z) / m) }; });
}
const spread = (x, z, yaw, w) => ({ x: x + Math.cos(yaw) * w, z: z - Math.sin(yaw) * w });
const clear = (g, half) => { for (let w = -half; w <= half; w += 2) { const q = spread(g.x, g.z, g.yaw, w); if (contact(q.x, surfaceHeight(q.x, q.z) + 0.4, q.z, 0.6) || features.some((f) => Math.hypot(f.x - q.x, f.z - q.z) < 4)) return false; } return true; };
/** The same gate, moved aside until nothing stands in it. */
function free(g, half) { for (let r = 0; r <= 26; r += 2) for (const s of [1, -1]) { const q = { ...g, ...spread(g.x, g.z, g.yaw, r * s) }; if (clear(q, half)) return q; } return g; }

function make(kind, id, name, medals, start, list, marker) {
  const gates = list.map((g, i) => ({ half: HALF[kind], ...g, last: i === list.length - 1 })); let length = 0; const steps = []; let from = start;
  for (const g of gates) { const y = g.y ?? getTerrainHeight(g.x, g.z), y0 = from.y ?? getTerrainHeight(from.x, from.z); length += Math.hypot(g.x - from.x, g.z - from.z, y - y0); steps.push({ a: from, b: g, at: length - Math.hypot(g.x - from.x, g.z - from.z) }); from = g; }
  /** How far along somebody is, in metres; next: the gate they are heading for, if known. */
  const along = (x, z) => { let best = Infinity, out = 0; for (const { a, b, at } of steps) { const dx = b.x - a.x, dz = b.z - a.z, l = dx * dx + dz * dz || 1, k = clamp(((x - a.x) * dx + (z - a.z) * dz) / l, 0, 1), d = Math.hypot(x - a.x - dx * k, z - a.z - dz * k); if (d < best) { best = d; out = at + k * Math.sqrt(l); } } return out; };
  const run = nearestRun(start.x, start.z).run;
  return { id, name, kind, run, z0: run.v(start.x, start.z), start, gates, medals, length, least: length / (kind === 'heli' ? 75 : kind === 'wing' ? 34 : 46), marker, along };
}
const UP = Math.PI;
/** Straight up a run on a snowmobile. */
function climb(id, name, runId, low, top, gap, medals) {
  const run = runById[runId], n = Math.round((low - top) / gap), list = []; for (let i = 1; i <= n; i++) { const v = low - ((low - top) * i) / n, q = run.at(v, i === n ? 0 : (i % 2 ? 1 : -1) * 0.42); list.push(free({ x: q.x, z: q.z, yaw: q.yaw + UP }, 7)); }
  const s = run.at(low + 6, 0), m = run.at(low + 6, 0.68); return make('sled', id, name, medals, { x: s.x, z: s.z, yaw: s.yaw + UP }, list, { x: m.x, z: m.z, yaw: m.yaw + UP });
}
/** Up one side of a run, round at the top and down the other side. */
function round(id, name, runId, low, top, gap, medals) {
  const run = runById[runId], n = Math.round((low - top) / gap), list = [], put = (v, side, turn) => { const q = run.at(v, side); return free({ x: q.x, z: q.z, yaw: q.yaw + turn }, 7); };
  for (let i = 1; i < n; i++) list.push(put(low - ((low - top) * i) / n, -0.5 - (i % 2 ? 0.14 : -0.14), UP));
  const t = run.at(top - 25, 0); list.push({ x: t.x, z: t.z, yaw: t.yaw + Math.PI / 2 }); // side grows along +90 degrees
  for (let i = n - 1; i > 0; i--) list.push(put(low - ((low - top) * i) / n, 0.5 + (i % 2 ? 0.14 : -0.14), 0));
  const e = run.at(low, 0.4); list.push({ x: e.x, z: e.z, yaw: e.yaw });
  const s = run.at(low + 6, -0.45), m = run.at(low + 24, 0.72); return make('sled', id, name, medals, { x: s.x, z: s.z, yaw: s.yaw + UP }, list, { x: m.x, z: m.z, yaw: m.yaw + UP });
}
/** Rings round a mountain, high and low by turns, and back to where it began. */
function rings(id, name, x, z, yaw, rx, rz, n, heights, medals) {
  const c = { x: x + Math.sin(yaw) * rz, z: z + Math.cos(yaw) * rz }, at = (k) => { const a = (k / n) * Math.PI * 2, f = -Math.cos(a) * rz, s = Math.sin(a) * rx; return { x: c.x + Math.sin(yaw) * f + Math.cos(yaw) * s, z: c.z + Math.cos(yaw) * f - Math.sin(yaw) * s }; };
  const high = (q, h) => { let y = getTerrainHeight(q.x, q.z); for (let i = 0; i < 8; i++) y = Math.max(y, getTerrainHeight(q.x + Math.cos(i * 0.785) * 9, q.z + Math.sin(i * 0.785) * 9)); y += h; while (contact(q.x, y - 8, q.z, 8)) y += 4; return y; };
  const s = { ...at(0), yaw: yaw + Math.PI / 2 }; s.y = getTerrainHeight(s.x, s.z) + 14; const list = []; for (let i = 1; i <= n; i++) { const q = at(i); list.push({ ...q, y: high(q, i === n ? 14 : heights[i % heights.length]) }); }
  list[n - 1].yaw = s.yaw; const m = spread(s.x, s.z, s.yaw, 16); return make('heli', id, name, medals, s, aim(list, s), { ...m, yaw: s.yaw });
}
/** Off a cliff with a small wing and through rings low over the slope. pts: x, z and height of every ring, flown out beforehand by a search. */
function wings(id, name, area, medals, pts) {
  const q = CLIFFS.find((c) => c.area === area), at = (s, w) => ({ x: q.x + q.dx * s + q.dz * w, z: q.z + q.dz * s - q.dx * w }), s = { ...at(-88, 0), yaw: q.yaw };
  return make('wing', id, name, medals, s, aim(pts.map(([x, z, y], i) => ({ x, z, y: Math.max(getTerrainHeight(x, z) + 17, y - ([24, 20, 11, 4][i] || 0)) })), s), { ...at(-72, 8.4), yaw: q.yaw });
}
/** A line through snow without runs; the points lie about 90 metres apart. */
function wild(id, name, medals, pts) {
  const p = pts.map(([x, z]) => ({ x, z })), s = { ...p[0], yaw: Math.atan2(p[1].x - p[0].x, p[1].z - p[0].z) };
  const list = aim(p.slice(1), s).map((g, i, l) => free({ ...g, ...spread(g.x, g.z, g.yaw, i === l.length - 1 ? 0 : i % 2 ? 11 : -11) }, 8)); return make('free', id, name, medals, s, list, { ...spread(s.x, s.z, s.yaw, 7), yaw: s.yaw });
}
/** Every gate stands just behind the lip of a jump. */
function jumps(id, name, runId, z0, z1, medals) {
  const run = runById[runId], s = run.at(z0), m = run.at(z0, 0.62), list = kickers.filter((k) => k.run === run && k.v > z0 + 20 && k.v < z1).sort((a, b) => a.v - b.v).map((k) => { const q = k.toWorld(k.L + 2.5, 0); return { x: q.x, z: q.z, yaw: Math.atan2(k.dx, k.dz), half: k.W / 2 + 1.5, air: true }; }), e = run.at(z1);
  return make('jump', id, name, medals, { x: s.x, z: s.z, yaw: s.yaw }, [...list, { x: e.x, z: e.z, yaw: e.yaw, half: 9 }], { x: m.x, z: m.z, yaw: m.yaw });
}
const K = areaById.kronplatz, N = areaById.nassfeld, V = areaById.vogel, at = (a, u, v) => { const p = a.toWorld(u, v); return [p.x, p.z, a.yaw]; };
export const special = [
  climb('uspon', 'USPON SYLVESTER', 'sylvester', 1240, -1290, 150, [94, 108, 136]),
  climb('uspon-zvoh', 'USPON ZVOH', 'zvoh', 930, -890, 130, [78, 90, 113]),
  round('krug-poljice', 'KRUG POLJICE', 'poljice', 900, 60, 120, [68, 79, 99]),
  round('krug-carnia', 'KRUG CARNIA', 'carnia', 1200, 250, 135, [83, 96, 121]),
  round('krug-sillian', 'KRUG SILLIAN', 'ausser', 960, 170, 110, [66, 76, 96]),
  rings('heli-kronplatz', 'HELI KRUG KRONPLATZ', ...at(K, 40, -1395), 520, 560, 14, [70, 22, 55, 18], [84, 97, 122]),
  rings('heli-vogel', 'HELI KRUG VOGEL', ...at(V, 0, -900), 620, 640, 16, [60, 20, 90, 18], [109, 125, 157]),
  rings('heli-nassfeld', 'HELI KRUG NASSFELD', ...at(N, 200, -1300), 760, 620, 16, [85, 20, 50, 18], [102, 118, 148]),
  wild('free-kronplatz', 'FREERIDE KRONPLATZ', [89, 103, 130], [[-804, -259], [-766, -177], [-753, -88], [-723, -4], [-702, 81], [-700, 171], [-698, 261], [-699, 351], [-701, 441], [-705, 531], [-713, 620], [-735, 707], [-808, 755], [-882, 805], [-924, 882]]),
  wild('free-jahorina', 'FREERIDE JAHORINA', [88, 102, 128], [[-2946, 14], [-2858, 35], [-2774, 65], [-2692, 102], [-2614, 146], [-2527, 166], [-2437, 176], [-2348, 185], [-2258, 193], [-2168, 191], [-2078, 189], [-1988, 189], [-1913, 236], [-1849, 299], [-1786, 364]]),
  wild('free-kotlina', 'FREERIDE KOTLINA', [96, 111, 140], [[2908, 107], [2817, 101], [2727, 102], [2641, 121], [2554, 142], [2464, 150], [2377, 169], [2289, 187], [2199, 189], [2109, 190], [2019, 190], [1936, 215], [1868, 274], [1803, 336], [1737, 397]]),
  wild('free-lijeb', 'FREERIDE ŽLIJEB', [98, 113, 143], [[1383, 4180], [1375, 4094], [1414, 4015], [1497, 3982], [1575, 3937], [1647, 3883], [1704, 3815], [1756, 3741], [1830, 3693], [1884, 3621], [1912, 3538], [1892, 3451], [1932, 3374], [1943, 3289], [1874, 3239]]),
  wild('free-sillian', 'FREERIDE SILLIAN', [98, 113, 143], [[1955, 6469], [1952, 6558], [1962, 6648], [1980, 6736], [2002, 6823], [2016, 6908], [1973, 6987], [1934, 7068], [1893, 7148], [1854, 7229], [1817, 7311], [1791, 7397], [1818, 7481], [1823, 7571], [1810, 7659]]),
  wings('wing-kronplatz', 'KRILO KRONPLATZ', 'kronplatz', [104, 120, 150], [[529, -381, 420], [547, -287, 380], [565, -194, 353], [564, -99, 326], [564, -4, 311], [526, 83, 296], [507, 176, 275], [506, 271, 260], [524, 364, 239], [542, 457, 224], [542, 552, 203], [560, 646, 176], [578, 739, 161], [615, 827, 146], [633, 920, 125], [651, 1013, 110], [650, 1108, 95], [650, 1203, 68]]),
  wings('wing-krvavec', 'KRILO KRVAVEC', 'krvavec', [52, 60, 76], [[1801, 721, 308], [1707, 703, 267], [1620, 741, 226], [1533, 778, 193], [1455, 833, 172], [1377, 887, 139], [1290, 925, 124], [1197, 944, 103], [1102, 945, 76]]),
  wings('wing-vogel', 'KRILO VOGEL', 'vogel', [39, 45, 57], [[-675, 2870, 351], [-621, 2792, 310], [-568, 2713, 270], [-549, 2620, 229], [-586, 2533, 188], [-654, 2466, 161], [-691, 2379, 120]]),
  wings('wing-nassfeld', 'KRILO NASSFELD', 'nassfeld', [134, 152, 186], [[-525, 5465, 631], [-562, 5553, 591], [-599, 5640, 550], [-653, 5718, 509], [-706, 5797, 494], [-743, 5884, 467], [-780, 5972, 446], [-780, 6067, 425], [-761, 6160, 410], [-743, 6253, 389], [-706, 6341, 363], [-706, 6436, 347], [-724, 6529, 327], [-724, 6624, 306], [-743, 6717, 285], [-762, 6810, 264], [-762, 6905, 237], [-743, 6998, 204], [-743, 7093, 189], [-743, 7188, 174], [-762, 7281, 158], [-781, 7374, 132], [-818, 7462, 117], [-855, 7549, 90], [-874, 7642, 69], [-911, 7730, 48]]),
  wings('wing-sillian', 'KRILO SILLIAN', 'sillian', [63, 73, 92], [[625, 6670, 394], [644, 6763, 353], [644, 6858, 320], [644, 6953, 305], [607, 7041, 272], [588, 7134, 238], [569, 7227, 205], [569, 7322, 184], [569, 7417, 169], [550, 7510, 148], [531, 7603, 107], [531, 7698, 74]]),
  jumps('skakaonice', 'PANORAMA SKAKAONICE', 'panorama', -1310, 1180, [150, 175, 220]),
];
