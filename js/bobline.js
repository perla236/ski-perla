// The two bob tracks as lines on the map: straights and bends, looked for once by a search over the whole mountain and written down.
// No terrain here; world.js lays them on the ground, bobtrack.js knows how they are ridden.

/** list: [metres, degrees], to the left with a plus. names: of the bends, one after the other. */
export const LINES = [
  { id: 'kronplatz', area: 'kronplatz', name: 'KRONPLATZ', x: 773.7, z: -12, yaw: 0.024, bends: ['PRVA', 'LISIČJA', 'KRUŽNA', 'DUGA', 'LABIRINT 1', 'LABIRINT 2', 'LABIRINT 3', 'OLIMPIJA', 'VJETROVITA', 'GROM', 'CILJNA'],
    list: [[62, 0], [42, 60.1], [25, 0], [82.3, -140.1], [31.3, 0], [73.8, 133.5], [63, 0], [57.2, -110.5], [38, 0], [19, -25], [8, 0], [19, 16], [8, 0], [19, -25], [8, 0], [88.8, 151.1], [59, 0], [59.5, -112.8], [26, 0], [87.7, 140.5], [40.7, 0], [78.5, -124], [125, 0]] },
  { id: 'trebevic', area: 'jahorina', name: 'TREBEVIĆ 1984', x: -1446.8, z: 2312.7, yaw: 1.825, bends: ['VUČKO', 'BISTRIK', 'KOVAČI', 'VIDIKOVAC', 'LABIRINT 1', 'LABIRINT 2', 'LABIRINT 3', 'OMEGA', 'BRUS', 'GROFOVA', 'CILJNA'],
    list: [[62, 0], [37.6, -53.9], [16.7, 0], [84.8, 139.8], [56.9, 0], [91.9, -162.2], [22.1, 0], [64, 129.5], [40.9, 0], [19, 25], [8, 0], [19, -16], [8, 0], [19, 25], [8, 0], [92.4, -162.1], [64, 0], [78.2, 127.6], [36, 0], [65.5, -114.8], [27.3, 0], [31, 49.1], [125, 0]] },
];
/** Metres to push along, and to brake after the finish. */
export const PUSH = 46, BRAKE = 98;
const WIDE = 5; // a bend begins and ends over so many metres to both sides

/** A point for every metre: x, z, the way it heads and how much it bends (1 / radius, plus to the left). */
function lay(line) {
  const raw = [], ends = []; let at = 0; for (const [l, deg] of line.list) { if (deg) ends.push([at, at + l, Math.sign(deg)]); at += l; }
  const L = Math.floor(at); let i = 0, end = line.list[0][0]; for (let s = 0; s <= L; s++) { while (s > end && i < line.list.length - 1) end += line.list[++i][0]; raw.push((line.list[i][1] * Math.PI) / 180 / line.list[i][0]); }
  const k = raw.map((_, s) => { let n = 0, w = 0; for (let d = -WIDE; d <= WIDE; d++) { const c = WIDE + 1 - Math.abs(d); n += c * (raw[Math.max(0, Math.min(L, s + d))]); w += c; } return n / w; });
  const x = [line.x], z = [line.z], yaw = [line.yaw]; for (let s = 1; s <= L; s++) { yaw[s] = yaw[s - 1] + (k[s - 1] + k[s]) / 2; const m = (yaw[s] + yaw[s - 1]) / 2; x[s] = x[s - 1] + Math.sin(m); z[s] = z[s - 1] + Math.cos(m); }
  return { ...line, L, k, x, z, yaw, y: null, finish: L - BRAKE, bends: ends.map(([a, b, side], n) => ({ a, b, side, name: line.bends[n] || '' })), box: [Math.min(...x) - 40, Math.max(...x) + 40, Math.min(...z) - 40, Math.max(...z) + 40] };
}
export const TRACKS = LINES.map(lay);
export const trackById = Object.fromEntries(TRACKS.map((t) => [t.id, t]));

// ---- Which metre is near a point: squares of ten metres, so a lookup costs next to nothing far from the tracks
const CELL = 10, REACH = 30;
for (const t of TRACKS) { t.map = new Map(); for (let s = 0; s <= t.L; s += 2) { const i = Math.floor(t.x[s] / CELL), j = Math.floor(t.z[s] / CELL), r = Math.ceil(REACH / CELL); for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const k = (i + a) * 4096 + j + b; let l = t.map.get(k); if (!l) t.map.set(k, (l = [])); l.push(s); } } }
const NEAR = { t: null, s: 0, w: 0, d: 0 };
/** The closest place on a track within about 20 metres: { t, s, w: metres to the left, d: distance }, or null. The same object every time. */
export function bobNear(x, z) {
  for (const t of TRACKS) {
    const b = t.box; if (x < b[0] || x > b[1] || z < b[2] || z > b[3]) continue; const l = t.map.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)); if (!l) continue;
    let best = 1e9, at = 0; for (const s of l) { const dx = x - t.x[s], dz = z - t.z[s], d = dx * dx + dz * dz; if (d < best) { best = d; at = s; } }
    const c = Math.cos(t.yaw[at]), n = Math.sin(t.yaw[at]), dx = x - t.x[at], dz = z - t.z[at], f = dx * n + dz * c; NEAR.t = t; NEAR.s = Math.max(0, Math.min(t.L, at + f)); NEAR.w = dx * c - dz * n; NEAR.d = at === 0 && f < 0 || at >= t.L - 1 && f > 0 ? Math.sqrt(best) : Math.abs(NEAR.w); return NEAR;
  }
  return null;
}
