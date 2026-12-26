// The sports ground on the frozen lake: where the rink, the biathlon track, the range, the stands and the lamps are. Numbers only.
import { LAKE } from './areas.js';
import { addSolid } from './world.js';

// ---- The rink. a: along it (the reds attack towards +a), b: across.
export const RINK = { x: 150, z: 1880, L: 30, W: 15, r: 7.5, goal: 25.6, half: 1.35, deep: 1.15 };

// ---- The biathlon track
export const ICE = LAKE.h, UP = 0.05;
/** A closed line through points, cut into metres. */
export function loop(points) {
  const n = points.length, raw = [], cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
  for (let i = 0; i < n; i++) { const [a, b, c, d] = [-1, 0, 1, 2].map((k) => points[(i + k + n) % n]); for (let k = 0; k < 40; k++) raw.push([cr(a[0], b[0], c[0], d[0], k / 40), cr(a[1], b[1], c[1], d[1], k / 40)]); }
  const out = []; let left = 0, L = 0; for (let i = 0; i < raw.length; i++) { const p = raw[i], q = raw[(i + 1) % raw.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); for (; left < l; left += 1) out.push([p[0] + (q[0] - p[0]) * left / l, p[1] + (q[1] - p[1]) * left / l]); left -= l; L += l; }
  const N = out.length, at = (s, side = 0) => { s = ((s % N) + N) % N; const i = Math.floor(s), f = s - i, p = out[i], q = out[(i + 1) % N], o = out[(i + N - 2) % N], r = out[(i + 3) % N], yaw = Math.atan2(r[0] - o[0], r[1] - o[1]); return { x: p[0] + (q[0] - p[0]) * f + Math.cos(yaw) * side, z: p[1] + (q[1] - p[1]) * f - Math.sin(yaw) * side, yaw }; };
  /** Closest metre to a place, looked for around s, and how far beside. */
  const near = (x, z, s, reach = N / 2) => { let best = 1e9, k = s; for (let d = -Math.min(reach, N / 2); d <= Math.min(reach, N / 2); d += 1) { const p = out[((Math.round(s + d) % N) + N) % N], l = Math.hypot(p[0] - x, p[1] - z); if (l < best) { best = l; k = s + d; } } return { s: k, off: best }; };
  return { L: N, at, near };
}
export const TRACK = loop([[-60, 1942], [0, 1945], [28, 1925], [30, 1885], [18, 1848], [-25, 1822], [-80, 1816], [-128, 1822], [-168, 1850], [-176, 1885], [-160, 1918], [-120, 1936]]), HALF = 4.2;
const PEN = [-42, 1902], ovalOf = (rx, rz) => Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2; return [PEN[0] + Math.sin(a) * rx, PEN[1] + Math.cos(a) * rz]; });
export const ROUND = loop(ovalOf(17, 8.5));
/** The range: ten lanes, shooting north. */
export const RANGE = { x: -78, z: 1922, lane: 2.7, far: 34, lanes: 8 };
export const laneAt = (i) => ({ x: RANGE.x + (i - (RANGE.lanes - 1) / 2) * RANGE.lane, z: RANGE.z, yaw: Math.PI });
export const discs = [-1, -0.5, 0, 0.5, 1], RADIUS = [0.14, 0.21], HIGH = 0.95; // lying, standing; height above the snow
export const LAPS = 3, SHOTS = 5, START = Math.round(TRACK.near(-120, 1936, 0).s), GATE = TRACK.near(RANGE.x - 14, 1940, 0).s, BACK = TRACK.near(-36, 1944, 0).s;
/** How far along a lap something lies from the start line. */
const along = (s) => (((s - START) % TRACK.L) + TRACK.L) % TRACK.L;
export const SHOOT_AT = along(GATE), AGAIN = along(BACK), TOTAL = LAPS * TRACK.L;

// ---- Around them
const start = TRACK.at(START, 9);
/** Rings where a game begins with E. */
export const RINGS = [{ kind: 'hockey', x: 113, z: 1880, yaw: Math.PI / 2, name: 'Hokej' }, { kind: 'biathlon', x: start.x, z: start.z, yaw: start.yaw, name: 'Biatlon' }];
/** Stands with four rows: middle, yaw towards the game, width. */
export const STANDS = [{ x: 150, z: 1901, yaw: Math.PI, w: 22 }, { x: 150, z: 1859, yaw: 0, w: 22 }, { x: -78, z: 1950, yaw: Math.PI, w: 16 }];
export const ROW = { up: 0.42, back: 0.8, n: 4 };
/** Where people sit: { x, z, yaw, up }. */
export const FANS = STANDS.flatMap((s, k) => Array.from({ length: k === 2 ? 7 : 9 }, (_, i) => { const r = (i * 5 + k) % ROW.n, a = -s.w / 2 + 1.2 + ((i * 7 + k * 3) % 10) / 10 * (s.w - 2.4) + r * 0.17, d = -r * ROW.back - 0.1; return { x: s.x + Math.cos(s.yaw) * a + Math.sin(s.yaw) * d, z: s.z - Math.sin(s.yaw) * a + Math.cos(s.yaw) * d, yaw: s.yaw, up: r * ROW.up }; }));
/** Lamp posts: head, and the spot it lights. */
export const LIGHTS = [...[-20, 0, 20].flatMap((a) => [-1, 1].map((s) => ({ x: RINK.x + a, z: RINK.z + s * 18.2, px: RINK.x + a, pz: RINK.z + s * 6, h: 8, r: 15 }))), ...[0, 0.17, 0.33, 0.5, 0.67, 0.83].map((k) => { const p = TRACK.at(START + k * TRACK.L, -6.4), q = TRACK.at(START + k * TRACK.L); return { x: p.x, z: p.z, px: q.x, pz: q.z, h: 7, r: 14 }; }), { x: RANGE.x - 13, z: RANGE.z - 6, px: RANGE.x, pz: RANGE.z - 2, h: 7, r: 14 }, { x: RANGE.x + 13, z: RANGE.z - 28, px: RANGE.x, pz: RANGE.z - 31, h: 7, r: 14 }];
const wall = (x, z, hw, hd, yaw = 0, top = 1.2) => addSolid({ x, z, y: ICE, yaw, hw, hd, top, kind: 'ograda' });
for (const s of [1, -1]) { wall(RINK.x, RINK.z + s * (RINK.W + 0.1), RINK.L - 3, 0.15); wall(RINK.x + s * (RINK.L + 0.1), RINK.z, 0.15, RINK.W - 3); for (const t of [1, -1]) wall(RINK.x + s * (RINK.L - 1.7), RINK.z + t * (RINK.W - 1.7), 2.4, 0.15, s * t * Math.PI / 4); }
for (const s of STANDS) wall(s.x - Math.sin(s.yaw) * 1.6, s.z - Math.cos(s.yaw) * 1.6, s.w / 2, 1.7, s.yaw, 1.5);
wall(RANGE.x, RANGE.z - RANGE.far - 0.6, RANGE.lanes * RANGE.lane / 2, 0.5, 0, 1.9);
for (const l of LIGHTS) wall(l.x, l.z, 0.15, 0.15, 0, l.h);
