// Where hide and seek is played: a village and a wood on every mountain, what can be walked there, the doors to hide behind,
// and the snowmen, firs, barrels, crates and haystacks that stand around. Everything follows from the place and the seed. No rendering.
import { clamp, contact, mulberry32, surfaceHeight } from './world.js';
import { buildings } from './places.js';

export const RADIUS = 50, CELL = 2, DECOYS = 26, MASKS = ['snjegović', 'jelkica', 'bačva', 'sanduk', 'stog sijena'];
export const FIELDS = [
  ['kronplatz', 'selo', 'SELO KRONPLATZ', -260, 1460], ['kronplatz', 'suma', 'ŠUMA KOD LORENZI HÜTTE', -507, -76],
  ['jahorina', 'selo', 'SELO JAHORINA', -930, 1635], ['jahorina', 'suma', 'ŠUMA KOD RAJSKIH VRATA', -2040, 1837],
  ['krvavec', 'selo', 'SELO KRVAVEC', 930, 1650], ['krvavec', 'suma', 'ŠUMA KRVAVEC', 1678, 1971],
  ['vogel', 'selo', 'SELO VOGEL', 140, 2190], ['vogel', 'suma', 'ŠUMA KOD RJAVE SKALE', 86, 3245],
  ['nassfeld', 'selo', 'SELO NASSFELD', -1720, 7880], ['nassfeld', 'suma', 'ŠUMA KOD TRESSDORFER ALM', -1343, 6370],
  ['sillian', 'selo', 'SELO SILLIAN', 1300, 7890], ['sillian', 'suma', 'ŠUMA SILLIAN', 1703, 6890],
].map(([area, kind, name, x, z], n) => ({ n, area, kind, name, x, z }));
/** On this mountain, one or the other. */
export const fieldFor = (area, at) => { const l = FIELDS.filter((f) => f.area === area), all = l.length ? l : FIELDS; return all[Math.floor(mulberry32(Math.floor(at * 10) % 2147483647)() * all.length)].n; };

const SIDE = Math.floor((RADIUS * 2) / CELL) + 1, made = new Map();
const free = (x, z, r = 0.55) => { const y = surfaceHeight(x, z); return !contact(x, y + 0.5, z, r); };
/** The ground of a field: which squares can be reached on foot from the middle. */
export function groundOf(n) {
  let g = made.get(n); if (g) return g; const f = FIELDS[n], open = new Uint8Array(SIDE * SIDE), at = (i) => ({ x: f.x - RADIUS + (i % SIDE) * CELL, z: f.z - RADIUS + Math.floor(i / SIDE) * CELL });
  for (let i = 0; i < open.length; i++) { const { x, z } = at(i); if (Math.hypot(x - f.x, z - f.z) < RADIUS - 2 && free(x, z)) open[i] = 1; }
  g = { f, open, at, index: (x, z) => clamp(Math.round((x - f.x + RADIUS) / CELL), 0, SIDE - 1) + clamp(Math.round((z - f.z + RADIUS) / CELL), 0, SIDE - 1) * SIDE };
  let best = -1, near = 1e9; for (let i = 0; i < open.length; i++) if (open[i]) { const p = at(i), d = Math.hypot(p.x - f.x, p.z - f.z); if (d < near) { near = d; best = i; } }
  g.middle = best; g.from = flood(g, best); g.home = at(best);
  g.doors = buildings.map((o) => ({ x: o.x + Math.sin(o.yaw) * (o.d / 2 + 1.7), z: o.z + Math.cos(o.yaw) * (o.d / 2 + 1.7), yaw: o.yaw, name: o.sign || 'KUĆA' })).filter((d) => Math.hypot(d.x - f.x, d.z - f.z) < RADIUS - 5 && near1(g, d.x, d.z) >= 0).map((d) => ({ ...d, y: surfaceHeight(d.x, d.z) }));
  made.set(n, g); return g;
}
const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
/** For every square the one before it on the way from a start; -1 where nobody gets to. */
function flood(g, start) {
  const from = new Int32Array(SIDE * SIDE).fill(-1), cost = new Float32Array(SIDE * SIDE).fill(1e9), todo = [start]; from[start] = start; cost[start] = 0;
  for (let k = 0; k < todo.length; k++) {
    const i = todo[k], a = i % SIDE, b = Math.floor(i / SIDE);
    for (const [da, db] of STEPS) {
      const x = a + da, z = b + db, j = x + z * SIDE; if (x < 0 || z < 0 || x >= SIDE || z >= SIDE || !g.open[j]) continue; if (da && db && !(g.open[a + da + b * SIDE] && g.open[a + z * SIDE])) continue;
      const c = cost[i] + (da && db ? 1.414 : 1); if (c < cost[j] - 0.01) { cost[j] = c; from[j] = i; todo.push(j); }
    }
  }
  return from;
}
/** The reachable square beside a place, or -1. */
function near1(g, x, z) { let best = -1, near = 3.2; const c = g.index(x, z); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const i = c + a + b * SIDE; if (g.from[i] === undefined || g.from[i] < 0) continue; const p = g.at(i), d = Math.hypot(p.x - x, p.z - z); if (d < near) { near = d; best = i; } } return best; }
/** Points to walk from a to b around everything, both ends included. */
export function wayTo(g, a, b) {
  const s = near1(g, b.x, b.z), e = near1(g, a.x, a.z); if (s < 0 || e < 0) return [a, b]; const from = s === g.middle ? g.from : flood(g, s), out = [{ x: a.x, z: a.z }];
  if (from[e] < 0) return [a, b]; for (let i = e, k = 0; i !== s && k < 4000; i = from[i], k++) out.push(g.at(i)); out.push(g.at(s), { x: b.x, z: b.z });
  for (let i = 0; i < out.length - 2; i++) for (let j = Math.min(out.length - 1, i + 9); j > i + 1; j--) if (sees(g, out[i], out[j])) { out.splice(i + 1, j - i - 1); break; } // cuts corners where nothing stands
  return out;
}
function sees(g, a, b) { const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.8); for (let i = 1; i < n; i++) { const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n; if (!g.open[g.index(x, z)]) return false; } return true; }
/** Nothing standing between two people. */
export function inSight(a, b) { const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 1.2), y0 = surfaceHeight(a.x, a.z) + 1.6, y1 = surfaceHeight(b.x, b.z) + 1.3; for (let i = 1; i < n; i++) { const k = i / n, x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k, y = y0 + (y1 - y0) * k; if (y < surfaceHeight(x, z) || contact(x, y, z, 0.1)) return false; } return true; }
export const longOf = (way) => way.reduce((s, p, i) => (i ? s + Math.hypot(p.x - way[i - 1].x, p.z - way[i - 1].z) : 0), 0);
/** Where on the way after so many metres: { x, z, yaw, there }. */
export function along(way, d) {
  for (let i = 1; i < way.length; i++) { const a = way[i - 1], b = way[i], l = Math.hypot(b.x - a.x, b.z - a.z); if (d <= l && l > 0) return { x: a.x + (b.x - a.x) * d / l, z: a.z + (b.z - a.z) * d / l, yaw: Math.atan2(b.x - a.x, b.z - a.z), there: false }; d -= l; }
  const b = way.at(-1), a = way.at(-2) || b; return { x: b.x, z: b.z, yaw: Math.atan2(b.x - a.x, b.z - a.z), there: true };
}

/** What stands around in a game, and free places for the bots: the same for everybody with the same seed. */
export function layout(n, seed, more = 8) {
  const g = groundOf(n), rnd = mulberry32((Math.floor(seed * 10) + n * 7919) % 2147483647), list = [], cells = []; for (let i = 0; i < g.from.length; i++) if (g.from[i] >= 0) cells.push(i);
  for (let k = 0; k < 3000 && list.length < DECOYS + more; k++) {
    const p = g.at(cells[Math.floor(rnd() * cells.length)]), x = p.x + (rnd() - 0.5) * 0.8, z = p.z + (rnd() - 0.5) * 0.8, yaw = rnd() * Math.PI * 2, d = Math.hypot(x - g.f.x, z - g.f.z);
    if (d < 9 || d > RADIUS - 5 || !free(x, z, 0.8) || list.some((o) => Math.hypot(o.x - x, o.z - z) < 4.4) || g.doors.some((o) => Math.hypot(o.x - x, o.z - z) < 3.4)) continue;
    list.push({ x, z, y: surfaceHeight(x, z), yaw, mask: Math.floor(rnd() * MASKS.length) + 1 });
  }
  const spots = list.splice(Math.max(0, list.length - more)); list.forEach((o, i) => { o.i = i; o.mask = (i % MASKS.length) + 1; }); return { ground: g, decoys: list, spots, doors: g.doors };
}
