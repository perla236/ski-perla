// Deterministic world: pure functions of (x, z) and a fixed seed. No rendering here.
// Axes: +y is up, +z is downhill on Kronplatz with +x to the left. Units are metres.
// The other mountains (areas.js) face other ways: each has a frame with v downhill and u to the left.
import { PATHS, nearPath, onPath } from './avaline.js';
import { PUSH, TRACKS as BOB_TRACKS, bobNear } from './bobline.js';
import { AREAS, BRIDGES, LAKE, VALLEY, WILDS, levelName, TRACKS, DRAGS } from './areas.js';
export const SEED = 20031027;
export const WORLD = { halfW: 3200, minZ: -1700, maxZ: 8100, backZ: -1545, startZ: -1436, finishZ: 1330 };
export const START = { x: 0, z: WORLD.startZ };

export function mulberry32(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const smoothstep = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;

function hash2(ix, iz, salt) {
  let h = SEED ^ Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ Math.imul(salt, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

// Value noise in [-1, 1] with quintic smoothing, so slopes have no visible creases.
export function noise2(x, z, salt) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const v = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  const a = hash2(ix, iz, salt), b = hash2(ix + 1, iz, salt);
  const c = hash2(ix, iz + 1, salt), d = hash2(ix + 1, iz + 1, salt);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}

// ---- Runs ----------------------------------------------------------------
// Modelled on Kronplatz: everything fans out from a bald round summit, and the mountain
// drops in steps. Between the steep walls lie benches with lift stations and huts.
const BENCH_Z = [-1430, -770, -10, 710, 1420];
const BENCH_H = [650, 490, 295, 150, 0];
const BENCH_GRADE = 0.05;

// How a run spends the drop between two benches: [share of the way, relative steepness].
const PITCH = {
  even: [[0.15, 1], [0.85, 1]],
  soft: [[0.05, 1], [0.95, 1]],
  double: [[0.12, 1.3], [0.32, 1.3], [0.44, 0.25], [0.56, 0.25], [0.68, 1.4], [0.88, 1.4]],
  steps: [[0.1, 1], [0.2, 1], [0.3, 0.2], [0.38, 0.2], [0.48, 1.1], [0.6, 1.1], [0.7, 0.2], [0.77, 0.2], [0.86, 1]],
  late: [[0.2, 0.5], [0.5, 0.5], [0.62, 1.9], [0.86, 1.9]],
  early: [[0.12, 1.9], [0.36, 1.9], [0.48, 0.55], [0.86, 0.55]],
  cup: [[0.2, 0.5], [0.3, 2.8], [0.48, 2.8], [0.58, 0.5], [0.88, 0.5]],
  wall: [[0.36, 0.3], [0.44, 4.2], [0.58, 4.2], [0.66, 0.3], [0.9, 0.3]],
};

/** Height along a run: grade is piecewise linear, so height is exact and has no kinks. */
function heightProfile(pitches, BENCH_Z, BENCH_H) {
  const seg = [];
  const last = BENCH_Z.length - 1;
  for (let i = 0; i < last; i++) {
    const z0 = BENCH_Z[i], len = BENCH_Z[i + 1] - z0, shape = [[0, 0], ...PITCH[pitches[i]], [1, 0]];
    let area = 0;
    for (let k = 1; k < shape.length; k++) area += ((shape[k][0] - shape[k - 1][0]) * (shape[k][1] + shape[k - 1][1])) / 2;
    const scale = ((BENCH_H[i] - BENCH_H[i + 1]) / len - BENCH_GRADE) / area;
    let h = BENCH_H[i];
    for (let k = 1; k < shape.length; k++) {
      const a = z0 + shape[k - 1][0] * len, b = z0 + shape[k][0] * len;
      const g0 = BENCH_GRADE + shape[k - 1][1] * scale, g1 = BENCH_GRADE + shape[k][1] * scale;
      seg.push({ a, b, g0, g1, h });
      h -= ((g0 + g1) / 2) * (b - a);
    }
  }
  return (z) => {
    // The summit levels off behind the start and the village below the last bench.
    if (z <= BENCH_Z[0]) return BENCH_H[0] + 1.5 * Math.tanh((BENCH_Z[0] - z) / 30);
    if (z >= BENCH_Z[last]) return BENCH_H[last] - 2.5 * Math.tanh((z - BENCH_Z[last]) / 50);
    let i = 0;
    while (seg[i].b < z) i++;
    const s = seg[i], t = z - s.a;
    return s.h - s.g0 * t - ((s.g1 - s.g0) * t * t) / (2 * (s.b - s.a));
  };
}

/** Natural cubic spline through [z, x] points, flat beyond the ends. */
function spline(pts) {
  const n = pts.length, m = new Array(n).fill(0), c = new Array(n).fill(0), d = new Array(n).fill(0);
  const h = (i) => pts[i + 1][0] - pts[i][0], slope = (i) => (pts[i + 1][1] - pts[i][1]) / h(i);
  for (let i = 1; i < n - 1; i++) {
    const w = 2 * (h(i - 1) + h(i)) - h(i - 1) * c[i - 1];
    c[i] = h(i) / w;
    d[i] = (6 * (slope(i) - slope(i - 1)) - h(i - 1) * d[i - 1]) / w;
  }
  for (let i = n - 2; i > 0; i--) m[i] = d[i] - c[i] * m[i + 1];
  return (z) => {
    if (z <= pts[0][0]) return pts[0][1];
    if (z >= pts[n - 1][0]) return pts[n - 1][1];
    let i = 0;
    while (pts[i + 1][0] < z) i++;
    const H = h(i), a = (pts[i + 1][0] - z) / H, b = 1 - a;
    return a * pts[i][1] + b * pts[i + 1][1] + (((a * a * a - a) * m[i] + (b * b * b - b) * m[i + 1]) * H * H) / 6;
  };
}

export const LEVELS = { green: 0x18a957, blue: 0x1557ff, red: 0xe3202c, black: 0x15161c };
const JOIN = 150;

/** One mountain: its frame, its runs and the ground under them. polys: convex outlines it shapes. */
class Area {
  constructor({ id, name, frame: [ox, oz, turns], polys, V, H, start, finish, clearings }) {
    Object.assign(this, { id, name, ox, oz, V, H, finish, clearings, yaw: (turns * Math.PI) / 2, sin: [0, 1, 0, -1][turns & 3], cos: [1, 0, -1, 0][turns & 3], runs: [], rows: new Map() });
    this.polys = polys.map((p) => outline(p.map(([u, v]) => { const w = this.toWorld(u, v); return [w.x, w.z]; })));
    this.start = { ...this.toWorld(...start), yaw: this.yaw };
  }
  toWorld(u, v) { return { x: this.ox + u * this.cos + v * this.sin, z: this.oz - u * this.sin + v * this.cos }; }
  u(x, z) { return (x - this.ox) * this.cos - (z - this.oz) * this.sin; }
  v(x, z) { return (x - this.ox) * this.sin + (z - this.oz) * this.cos; }
  near(x, z) { return this.polys.some((p) => frameDist(p, x, z) < 90 && polyDist(p, x, z, 90) < 90); }

  /** from/to name the run a branch leaves and rejoins; without them it goes from the top to the bottom. */
  addRun({ id, no, name, note, level, half, pitches, path, from, to, H }) {
    const z0 = path[0][0], z1 = path.at(-1)[0], area = this;
    if (from) path[0][1] = runById[from].x(z0);
    if (to) path.at(-1)[1] = runById[to].x(z1);
    const x = spline(path), height = heightProfile(pitches, this.V, H || this.H), slopeX = (z) => x(z + 0.5) - x(z - 0.5);
    const run = {
      // x, height, half and slopeX are functions of v; z0 and z1 are the first and last v.
      id, no, name, level, area, note: `${levelName(level)} ${no} · ${note}`, color: LEVELS[level], z0, z1, from, to, x, height, slopeX,
      half: () => half,
      presence: (z) => (from ? smoothstep(z0, z0 + JOIN, z) : 1) * (to ? 1 - smoothstep(z1 - JOIN, z1, z) : 1),
      v: (wx, wz) => area.v(wx, wz),
      u: (wx, wz) => area.u(wx, wz),
      yaw: (v) => area.yaw + Math.atan(slopeX(v)),
      /** World place at v. side: -1..1 across the run, plus metres beyond that. */
      at(v, side = 0, metres = 0) { return { ...area.toWorld(x(v) + (side * half + metres) * Math.hypot(1, slopeX(v)), v), yaw: area.yaw + Math.atan(slopeX(v)) }; },
    };
    runById[id] = run; this.runs.push(run);
  }

  // Everything about the runs that depends on v only; neighbouring lookups share it.
  row(v) {
    let r = this.rows.get(v);
    if (r) return r;
    if (this.rows.size > 900) this.rows.clear();
    r = [];
    for (const run of this.runs) {
      const on = v < run.z0 && run.from || v > run.z1 && run.to ? 0 : run.presence(v);
      if (!on) continue;
      // A branch starts and ends level with the run it leaves and rejoins.
      const parent = v < (run.z0 + run.z1) / 2 ? run.from : run.to;
      r.push({ run, on, x: run.x(v), half: run.half(v), cos: 1 / Math.hypot(1, run.slopeX(v)), h: parent ? mix(runById[parent].height(v), run.height(v), on) : run.height(v) });
    }
    this.rows.set(v, r);
    return r;
  }

  /** Ground shaped by the runs alone: closer runs count more. */
  base(u, v) {
    let sum = 0, h = 0;
    for (const o of this.row(v)) {
      const d = Math.max(0, runDist(o, u)), w = o.on / (d * d + 64) ** 2;
      sum += w; h += w * o.h;
    }
    return h / sum;
  }
  natural(x, z) {
    const u = this.u(x, z), v = this.v(x, z), top = this.V[0], calm = 1 - smoothstep(this.finish - 80, this.finish + 10, v);
    let h = this.base(u, v) + (0.1 + 0.35 * calm) * noise2(x / 45, z / 45, 1);
    const off = smoothstep(2, 75, offPiste(x, z)) * calm * smoothstep(top, top + 260, v);
    if (off > 0) h += off * (4 + 12 * noise2(x / 170, z / 170, 2) + 2 * noise2(x / 48, z / 48, 3) + 1.1 * noise2(x / 26, z / 26, 4));
    const back = Math.max(0, top - 65 - v) / 170;
    return h - 70 * back * back;
  }
}
export const runById = {};
const rect = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
export const kronplatz = new Area({
  id: 'kronplatz', name: 'KRONPLATZ', frame: [0, 0, 0], polys: [rect(-690, 690, -1900, 1390), rect(-345, 265, -1900, 1592)],
  V: BENCH_Z, H: BENCH_H, start: [START.x, START.z], finish: WORLD.finishZ, clearings: [],
});
const Z0 = -1430, Z1 = WORLD.finishZ;
const addRun = (id, no, name, note, level, half, pitches, path, from, to) => kronplatz.addRun({ id, no, name, note, level, half, pitches, path, from, to });
addRun('olang', 23, 'OLANG', 'duga i blaga do doline', 'green', 25, ['even', 'even', 'even', 'even'],
  [[Z0, -70], [-1200, -260], [-900, -490], [-500, -600], [-10, -622], [400, -630], [750, -615], [1000, -500], [1200, -330], [Z1, -190]]);
addRun('panorama', 8, 'PANORAMA', 'vijugava, puna skakaonica', 'blue', 26, ['steps', 'double', 'steps', 'double'],
  [[Z0, -35], [-1150, -130], [-850, -300], [-600, -190], [-300, -330], [-10, -230], [250, -335], [500, -365], [750, -250], [1000, -260], [Z1, -110]]);
addRun('sylvester', 1, 'SYLVESTER', 'široka i beskrajna', 'black', 27, ['double', 'late', 'double', 'double'],
  [[Z0, 5], [-1150, 40], [-850, 20], [-500, 60], [-10, 60], [350, 110], [710, 60], [1000, -5], [Z1, -25]]);
addRun('herrnegg', 4, 'HERRNEGG', 'strme stijenke i odmorišta', 'black', 27, ['late', 'double', 'early', 'early'],
  [[Z0, 40], [-1150, 150], [-850, 200], [-500, 230], [-10, 220], [350, 270], [710, 220], [1000, 120], [Z1, 40]]);
addRun('graziani', 12, 'GRAZIANI', 'sunčana strana', 'blue', 24, ['even', 'steps', 'double', 'even'],
  [[Z0, 80], [-1200, 260], [-950, 470], [-700, 560], [-400, 600], [-10, 545], [300, 600], [710, 590], [1000, 480], [1200, 300], [Z1, 140]]);
addRun('lorenzi', 24, 'LORENZI', 'brza, kroz šumu', 'red', 20, ['even', 'even', 'steps', 'even'],
  [[-10, 0], [160, -485], [400, -485], [600, -440], [790, 0]], 'olang', 'panorama');
addRun('erta', 40, 'ERTA', 'svjetski kup', 'black', 17, ['even', 'cup', 'even', 'even'],
  [[-770, 0], [-560, 370], [-330, 400], [-130, 310], [50, 0]], 'herrnegg', 'herrnegg');
addRun('peres', 32, 'PRE DA PERES', 'tehnička i uska', 'black', 16, ['even', 'even', 'wall', 'even'],
  [[-10, 0], [200, 425], [450, 415], [620, 440], [800, 0]], 'graziani', 'graziani');
addRun('piculin', 45, 'PICULIN', 'najstrmija od svih', 'black', 16, ['even', 'even', 'even', 'wall'],
  [[690, 0], [860, 285], [1050, 230], [1200, 145], [Z1, 0]], 'herrnegg', 'herrnegg');
export const areas = [kronplatz, ...AREAS.map((d) => {
  const a = new Area(d);
  for (const r of d.runs) a.addRun(r);
  a.peak = d.peak;
  return a;
})];
export const areaById = Object.fromEntries(areas.map((a) => [a.id, a]));
export const runs = Object.values(runById);
export const mainRuns = runs.filter((r) => !r.from && r.area === kronplatz);

function runDist(o, u) { return Math.abs(u - o.x) * o.cos - o.half; }

/** Distance to a convex outline, 0 inside. The nearest point is left in `spot`. Beyond `limit` a rough answer will do. */
const spot = { x: 0, z: 0 };
function polyDist(p, x, z, limit = Infinity) {
  let out = -Infinity;
  for (let i = 0; i < p.length; i++) { const e = p[i], d = (x - e[0]) * e[4] + (z - e[1]) * e[5]; if (d > out) out = d; }
  if (out <= 0) { spot.x = x; spot.z = z; return 0; }
  if (out > limit) return out;
  let best = Infinity;
  for (let i = 0; i < p.length; i++) {
    const e = p[i], ax = e[0], az = e[1], dx = e[2], dz = e[3], len2 = e[6], t = clamp(((x - ax) * dx + (z - az) * dz) / len2, 0, 1), cx = ax + dx * t, cz = az + dz * t, d = (x - cx) ** 2 + (z - cz) ** 2;
    if (d < best) { best = d; spot.x = cx; spot.z = cz; }
  }
  return Math.sqrt(best);
}
/** Never more than the distance to the outline: how far x, z is from the upright frame around it. Quick. */
function frameDist(p, x, z) {
  const f = p.frame, dx = Math.max(f[0] - x, 0, x - f[1]), dz = Math.max(f[2] - z, 0, z - f[3]);
  return dx && dz ? Math.sqrt(dx * dx + dz * dz) : dx + dz;
}
/** Edges with outward normals from corner points, in either order. */
function outline(points) {
  let area = 0;
  points.forEach(([ax, az], i) => { const [bx, bz] = points[(i + 1) % points.length]; area += ax * bz - bx * az; });
  const s = Math.sign(area);
  const xs = points.map((p) => p[0]), zs = points.map((p) => p[1]), edges = points.map(([ax, az], i) => { const [bx, bz] = points[(i + 1) % points.length], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz); return [ax, az, dx, dz, (s * dz) / l, (-s * dx) / l, l * l]; });
  edges.frame = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  return edges;
}
/** The mountain somebody is on, or the closest one. */
export function areaAt(x, z) {
  let best = kronplatz, dist = Infinity;
  for (const a of areas) for (const p of a.polys) { if (frameDist(p, x, z) >= dist) continue; const d = polyDist(p, x, z); if (d < dist) { dist = d; best = a; } }
  return best;
}

/** Closest run and the distance outside it (negative while on it). far: look for one from anywhere. */
export function nearestRun(x, z, far = false) {
  let run = runs[0], dist = Infinity, second = Infinity;
  const only = far && areaAt(x, z);
  for (const a of areas) {
    if (only ? a !== only : !a.near(x, z)) continue;
    const u = a.u(x, z);
    for (const o of a.row(a.v(x, z))) {
      const d = runDist(o, u);
      if (d < dist) { second = dist; dist = d; run = o.run; } else if (d < second) second = d;
    }
  }
  return { run, dist, second };
}

// ---- Other prepared ground -----------------------------------------------
export const PARK = { x: -195, halfW: 42, z0: 90, z1: 660 };
export const VILLAGE = { x0: -320, x1: 240, z0: 1380, z1: 1575 };
/** Combed strips near the cabins, where owners build snowparks of their own: the middle of the upper edge and the way down.
 *  Looked for once and written down, like the places of the cabins; tests/parks.test.mjs checks them. */
export const STRIP = { L: 200, half: 15 };
export const STRIPS = Object.entries({ kronplatz: [-183.67, 772, 6.15], jahorina: [-2166, 2295.22, 2.09], krvavec: [1596, 894.91, 5.24], vogel: [-335.58, 3256, 3.4], nassfeld: [-1627.86, 6556, 5.63], sillian: [535.36, 6932, 0.92] })
  .map(([area, [x, z, yaw]]) => ({ area, x, z, yaw, dx: Math.sin(yaw), dz: Math.cos(yaw), mx: x + Math.sin(yaw) * STRIP.L / 2, mz: z + Math.cos(yaw) * STRIP.L / 2 }));
/** Metres down the strip and across it. */
export const onStrip = (q, x, z) => ({ s: (x - q.x) * q.dx + (z - q.z) * q.dz, w: (x - q.x) * q.dz - (z - q.z) * q.dx });
const NEAR_STRIP = STRIP.L / 2 + STRIP.half + 85;
const stripBox = (q, x, z) => { const { s, w } = onStrip(q, x, z); return boxDist(s, w, 0, STRIP.L, -STRIP.half, STRIP.half); };
function stripDist(x, z) { let d = Infinity; for (const q of STRIPS) if (Math.abs(x - q.mx) < NEAR_STRIP && Math.abs(z - q.mz) < NEAR_STRIP) d = Math.min(d, stripBox(q, x, z)); return d; }
/** The strip a point lies on, or null. */
export const stripAt = (x, z, more = 0) => STRIPS.find((q) => Math.abs(x - q.mx) < NEAR_STRIP && Math.abs(z - q.mz) < NEAR_STRIP && stripBox(q, x, z) <= more) || null;
/** Cliffs to jump off: a level spine of combed snow that ends in the air. The middle of the edge, the way out over it, and where the track to it
 *  leaves a run. Looked for once and written down; tests/fly.test.mjs checks them. */
export const CLIFF = { L: 120, half: 11, comb: 7 };
export const CLIFFS = Object.entries({ kronplatz: [500, -450, 0.393, 379, -565], jahorina: [-2045, 2525, 1.963, -2220, 2524], krvavec: [1870, 750, 4.32, 2025, 830], vogel: [-675, 2945, 3.142, -661, 3110], nassfeld: [-525, 5390, 0, -467, 5235], sillian: [625, 6595, 0, 587, 6415] })
  .map(([area, [x, z, yaw, ...from]]) => ({ area, x, z, yaw, dx: Math.sin(yaw), dz: Math.cos(yaw), from }));
const NEAR_CLIFF = CLIFF.L + 95;
/** Metres past the edge (negative before it) and across. */
export const onCliff = (q, x, z) => onStrip(q, x, z);
function cliffDist(x, z) { let d = Infinity; for (const q of CLIFFS) if (Math.abs(x - q.x) < NEAR_CLIFF && Math.abs(z - q.z) < NEAR_CLIFF) { const { s, w } = onStrip(q, x, z); d = Math.min(d, boxDist(s, w, -CLIFF.L, 2, -CLIFF.comb, CLIFF.comb)); } return d; }
/** The cliff whose spine a point is on, or null. */
export const cliffAt = (x, z) => CLIFFS.find((q) => { if (Math.abs(x - q.x) > NEAR_CLIFF || Math.abs(z - q.z) > NEAR_CLIFF) return false; const { s, w } = onStrip(q, x, z); return s > -CLIFF.L && s < 4 && Math.abs(w) < CLIFF.half; }) || null;
export const nearCliff = (x, z) => CLIFFS.some((q) => { if (Math.abs(x - q.x) > NEAR_CLIFF || Math.abs(z - q.z) > NEAR_CLIFF) return false; const { s, w } = onStrip(q, x, z); return s > -CLIFF.L - 6 && s < 75 && Math.abs(w) < (s < 14 ? CLIFF.half + 32 : 24); });
/** Lift lines, bottom to top. */
export const LIFT_LINES = [
  { name: 'KRONPLATZ I', kind: 'gondola', a: { x: -75, z: 1402 }, b: { x: -75, z: 8 } },
  { name: 'KRONPLATZ II', kind: 'gondola', a: { x: -92, z: -52 }, b: { x: -60, z: -1468 } },
  { name: 'PLATEAU', kind: 'chair', a: { x: -150, z: -745 }, b: { x: -140, z: -1468 } },
  { name: 'SONNE', kind: 'chair', a: { x: 430, z: -735 }, b: { x: 150, z: -1466 } },
  { name: 'LORENZI', kind: 'chair', a: { x: -540, z: 700 }, b: { x: -535, z: -60 } },
  { name: 'PRE DA PERES', kind: 'chair', a: { x: 340, z: 695 }, b: { x: 402, z: -62 } },
  { name: 'PICULIN', kind: 'chair', a: { x: 232, z: 1185 }, b: { x: 425, z: 690 } },
  ...AREAS.flatMap((d) => d.lifts.map((l) => ({ name: l.name, kind: l.kind, a: areaById[d.id].toWorld(...l.a), b: areaById[d.id].toWorld(...l.b), area: areaById[d.id] }))),
  ...BRIDGES.map(({ name, a, b }) => { const at = ([id, u, v]) => (id ? areaById[id] : kronplatz).toWorld(u, v); return { name, kind: 'gondola', a: at(a), b: at(b), both: true }; }),
];
const beside = (id, v, side, name, neon) => {
  const r = runById[id], { x, z } = r.at(v, side, side * 15);
  return { name, neon, x, z, yaw: r.area.yaw - (side * Math.PI) / 2, run: r, v };
};
/** Pubs along the runs, door towards the snow. */
export const HUTS = [
  beside('herrnegg', 38, -1, 'HERZLALM', '#ff9d2e'),
  { name: 'LORENZI HÜTTE', neon: '#ffd23f', x: -482, z: -78, yaw: 0 },
  beside('olang', 955, 1, 'OBEREGGER ALM', '#ff9d2e'),
  beside('graziani', -690, -1, 'GRAZIANI', '#ff4f9a'),
  beside('peres', 175, 1, 'PICIO PRÉ', '#7dff6b'),
  beside('panorama', -430, 1, 'BIVACCO', '#19e0ff'),
  beside('panorama', 335, -1, 'PANORAMA ALM', '#ffd23f'),
  beside('sylvester', 735, -1, 'SONNALM', '#ff9d2e'),
  beside('olang', -480, 1, 'MARCHNER', '#7dff6b'),
  ...AREAS.flatMap((d) => d.huts.map((h) => beside(...h))),
];
/** Ski shops halfway down, so nobody has to go to the valley for gear. */
export const SHOPS = [
  beside('sylvester', -440, 1, 'SPORT SHOP SYLVESTER', '#19e0ff'), beside('graziani', -230, 1, 'SKI SHOP GRAZIANI', '#7dff6b'),
  beside('ogorjelica', -40, 1, 'SKI SHOP OGORJELICA', '#19e0ff'), beside('kriska', -340, -1, 'SKI SHOP KRVAVEC', '#ffd23f'), beside('zadnji', -430, -1, 'SPORT SHOP VOGEL', '#19e0ff'),
  beside('garnitzen', -680, -1, 'SPORT SHOP NASSFELD', '#19e0ff'), beside('watschiger', -420, 1, 'SKI SHOP WATSCHIGER', '#ff9d2e'), beside('ausser', 100, -1, 'SPORT SHOP SILLIAN', '#19e0ff'),
];
export const LINKS = [ // tracks across the benches: x, z, x, z, half width
  [20, -800, -260, -745, 9], [205, -800, 540, -735, 9],
  [-620, -40, -240, 5, 9], [-240, -30, 60, 15, 10], [60, -30, 222, 10, 10], [222, -35, 545, 10, 9],
  [-80, 20, -190, 100, 10], [-195, 650, -90, 720, 10], [-265, 700, 60, 735, 9], [60, 690, 222, 730, 9], [222, 690, 590, 735, 9],
  ...VALLEY,
  ...CLIFFS.map((q) => [...q.from, q.x - q.dx * (CLIFF.L - 4), q.z - q.dz * (CLIFF.L - 4), 6]),
  ...LIFT_LINES.filter((l) => DRAGS.includes(l.kind)).map(({ a, b }) => [a.x, a.z, b.x, b.z, 4.5]), // the snow under a drag lift
  ...Object.values(TRACKS).flatMap(([id, half, ...pts]) => pts.slice(1).map((b, i) => { const a = areaById[id || 'kronplatz'], p = a.toWorld(...pts[i]), q = a.toWorld(...b); return [p.x, p.z, q.x, q.z, half]; })),
];

function segmentDist(x, z, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
  const ex = x - ax - dx * t, ez = z - az - dz * t;
  return Math.sqrt(ex * ex + ez * ez);
}
const boxDist = (x, z, x0, x1, z0, z1) => {
  const dx = Math.max(x0 - x, x - x1), dz = Math.max(z0 - z, z - z1);
  return dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz);
};
const parkDist = (x, z) => boxDist(x, z, PARK.x - PARK.halfW, PARK.x + PARK.halfW, PARK.z0, PARK.z1);
const villageDist = (x, z) => boxDist(x, z, VILLAGE.x0, VILLAGE.x1, VILLAGE.z0, VILLAGE.z1);
const summitDist = (x, z) => (z < -1395 ? Math.hypot(x, Math.min(0, z + 1470)) - 240 : Infinity);

const clearDist = (x, z) => {
  let d = summitDist(x, z);
  for (const a of areas) if (a.clearings.length && a.near(x, z)) { const u = a.u(x, z), v = a.v(x, z); for (const c of a.clearings) d = Math.min(d, boxDist(u, v, ...c)); }
  return d;
};

// Level ground under stations and huts, blended into the slope around it.
const PADS = [
  ...LIFT_LINES.filter((l) => DRAGS.includes(l.kind)).flatMap((l) => [l.a, l.b]).map((p) => ({ x: p.x, z: p.z, r: 9, outer: 28 })),
  ...LIFT_LINES.filter((l) => !DRAGS.includes(l.kind)).flatMap((l) => [l.a, l.b]).filter((p) => !(Math.abs(p.x) < 300 && (p.z <= -1400 || p.z >= 1380 && p.z < 1600))).map((p) => ({ x: p.x, z: p.z, r: 19, outer: 44 })),
  ...[...HUTS, ...SHOPS].map((h) => ({ x: h.x, z: h.z, r: 14, outer: 34 })),
];
/** Things sorted into squares, so a lookup only sees the few around it. */
class Squares {
  constructor(list, size, reach) {
    this.size = size; this.map = new Map();
    for (const o of list) { const r = reach(o); for (let i = Math.floor((o.x - r) / size); i <= Math.floor((o.x + r) / size); i++) for (let j = Math.floor((o.z - r) / size); j <= Math.floor((o.z + r) / size); j++) { const k = i * 4096 + j; if (!this.map.has(k)) this.map.set(k, []); this.map.get(k).push(o); } }
  }
  at(x, z) { return this.map.get(Math.floor(x / this.size) * 4096 + Math.floor(z / this.size)) || NOTHING; }
}
const NOTHING = [];
const padSquares = new Squares(PADS, 60, () => 120);
function padDist(x, z) {
  let d = Infinity;
  for (const p of padSquares.at(x, z)) d = Math.min(d, Math.hypot(x - p.x, z - p.z) - p.r);
  return d;
}
// Every station and hut on the new mountains gets a track to the nearest run.
for (const p of PADS) {
  const a = areaAt(p.x, p.z);
  if (a === kronplatz && Math.abs(p.x) < 620) continue;
  const v = a.v(p.x, p.z);
  if (v > a.finish || v < a.V[0]) continue;
  const near = nearestRun(p.x, p.z).run, to = near.at(clamp(v + 45, near.z0, near.z1));
  LINKS.push([p.x, p.z, to.x, to.z, 7]);
}
// So does every strip for a park, from its end: a gentle way back among the others.
for (const q of STRIPS) {
  const ex = q.x + q.dx * (STRIP.L - 6), ez = q.z + q.dz * (STRIP.L - 6), { run } = nearestRun(ex, ez); let best = null;
  for (let d = 45; d <= 130; d += 5) { const v = clamp(run.v(ex, ez) + d, run.z0, run.z1), to = run.at(v), l = Math.hypot(to.x - ex, to.z - ez), turn = Math.acos(clamp(((to.x - ex) * q.dx + (to.z - ez) * q.dz) / l, -1, 1)), cost = turn * 60 + l * 0.3; if (!best || cost < best.cost) best = { cost, to, turn }; }
  q.out = best; LINKS.push([ex, ez, best.to.x, best.to.z, 8]);
}
/** Room to slow down behind the end of a strip. */
export const runOut = (x, z) => STRIPS.some((q) => { if (Math.abs(x - q.mx) > NEAR_STRIP || Math.abs(z - q.mz) > NEAR_STRIP) return false; const { s, w } = onStrip(q, x, z); return s > 0 && s < STRIP.L + 45 && Math.abs(w) < STRIP.half + 2; });
const linkSquares = new Squares(LINKS.map((l) => ({ l, x: (l[0] + l[2]) / 2, z: (l[1] + l[3]) / 2, r: Math.hypot(l[2] - l[0], l[3] - l[1]) / 2 + 110 })), 100, (o) => o.r);
function linkDist(x, z) {
  let d = Infinity;
  for (const { l } of linkSquares.at(x, z)) d = Math.min(d, segmentDist(x, z, l[0], l[1], l[2], l[3]) - l[4]);
  return d;
}

/** Combed snow: runs, park, links and the strips for parks. */
export const combedDist = (x, z) => Math.min(nearestRun(x, z).dist, parkDist(x, z), linkDist(x, z), stripDist(x, z), cliffDist(x, z));

export const lakeDist = (x, z) => (Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) - 1) * LAKE.rz;

/** Metres outside any prepared ground; negative while on it. */
export function offPiste(x, z) {
  return Math.min(combedDist(x, z), villageDist(x, z), padDist(x, z), clearDist(x, z), lakeDist(x, z));
}

function kronplatzHeight(x, z) {
  const calm = 1 - smoothstep(1250, 1400, z);
  let h = kronplatz.base(x, z) + (0.1 + 0.35 * calm) * noise2(x / 45, z / 45, 1);
  const off = smoothstep(2, 75, offPiste(x, z)) * calm;
  if (off > 0) {
    const wild = smoothstep(-1430, -1150, z); // the dome itself stays smooth
    h += off * wild * (4 + 12 * noise2(x / 170, z / 170, 2) + 2 * noise2(x / 48, z / 48, 3) + 1.1 * noise2(x / 26, z / 26, 4));
  }
  // Round summit: the ground falls away to both sides and behind.
  h -= 85 * smoothstep(210, 720, Math.abs(x)) * (1 - smoothstep(-1380, -900, z));
  const back = Math.max(0, -1530 - z) / 170;
  return h - 70 * back * back;
}
kronplatz.natural = kronplatzHeight;

// Every mountain shapes its own outline; between them the ground is a blend of the edges around.
const SHAPES = [...areas.flatMap((a) => a.polys.map((poly) => ({ poly, dist: (x, z) => polyDist(poly, x, z), h: (x, z) => a.natural(x, z), d: 0, x: 0, z: 0 }))),
  { dist(x, z) { spot.x = x; spot.z = z; return Math.max(0, lakeDist(x, z)); }, h: () => LAKE.h, d: 0, x: 0, z: 0 }];
function naturalHeight(x, z) {
  let near = Infinity;
  for (const s of SHAPES) {
    if (s.poly && frameDist(s.poly, x, z) * 0.119 > near) { s.d = Infinity; continue; } // too far to count, see below
    s.d = s.dist(x, z);
    if (s.d <= 0) return s.h(x, z);
    s.x = spot.x; s.z = spot.z; near = Math.min(near, s.d);
  }
  let sum = 0, h = 0;
  for (const s of SHAPES) {
    const w = Math.max(0, 1 / s.d - 0.12 / near) ** 2;
    if (w) { sum += w; h += w * s.h(s.x, s.z); }
  }
  h /= sum;
  let track = Infinity;
  for (const l of VALLEY) track = Math.min(track, segmentDist(x, z, l[0], l[1], l[2], l[3]) - l[4]);
  const rough = smoothstep(0, 280, near) * smoothstep(5, 130, track);
  if (rough) h += rough * (26 * noise2(x / 290, z / 290, 5) + 10 * noise2(x / 110, z / 110, 6) + 2 * noise2(x / 48, z / 48, 3) + 1.1 * noise2(x / 26, z / 26, 4));
  // The rim of the world rises, so nobody sees past it.
  const rim = Math.max(0, 150 - Math.min(WORLD.halfW - Math.abs(x), WORLD.maxZ - z, z - WORLD.minZ)) / 150;
  return h + 60 * rim * rim * smoothstep(0, 250, near);
}

for (const p of PADS) p.h = naturalHeight(p.x, p.z);
for (const p of PADS) { const a = areaAt(p.x, p.z); p.sin = a.sin; p.cos = a.cos; }
// A strip is shaped by the groomer: level from side to side and one even slope, as close to the natural ground as that allows.
for (const q of STRIPS) {
  const S = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], V = [0, 0, 0];
  for (let s = -10; s <= STRIP.L + 10; s += 10) {
    let y = 0; for (const w of [-14, -7, 0, 7, 14]) y += naturalHeight(q.x + q.dx * s + q.dz * w, q.z + q.dz * s - q.dx * w) / 5;
    const t = s / STRIP.L, f = [1, t, t * (1 - t)]; for (let i = 0; i < 3; i++) { V[i] += f[i] * y; for (let j = 0; j < 3; j++) S[i][j] += f[i] * f[j]; }
  }
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (j !== i) { const k = S[j][i] / S[i][i]; for (let n = 0; n < 3; n++) S[j][n] -= k * S[i][n]; V[j] -= k * V[i]; }
  q.y = V.map((v, i) => v / S[i][i]);
}
for (const q of CLIFFS) { q.y = Infinity; for (let s = 0; s <= 32; s += 4) q.y = Math.min(q.y, naturalHeight(q.x - q.dx * (CLIFF.L - s), q.z - q.dz * (CLIFF.L - s)) + s * 0.085 + 0.4); } // never uphill on the way in
/** The spine of a cliff: gently down on top, steep at both sides and a wall in front. */
function cliffed(x, z, h) {
  for (const q of CLIFFS) {
    if (Math.abs(x - q.x) > NEAR_CLIFF || Math.abs(z - q.z) > NEAR_CLIFF) continue;
    const { s, w } = onStrip(q, x, z), side = Math.abs(w) - CLIFF.half; if (s < -CLIFF.L || s > 16 || side > 32) continue;
    const jag = noise2(x / 11, z / 11, 41) * 2.6 * smoothstep(5, 10, Math.abs(w)), k = smoothstep(-CLIFF.L, -CLIFF.L + 40, s) * (1 - smoothstep(3, 9.5, s + jag)) * (1 - smoothstep(0, 30, side + jag));
    if (k > 0) h = mix(h, q.y - 0.085 * (s + CLIFF.L), k);
  }
  return h;
}
// The bob tracks: the snow under them is graded, a little below the ice. They follow the slope, never uphill, and begin almost level.
for (const t of BOB_TRACKS) {
  const h = t.x.map((x, s) => naturalHeight(x, t.z[s])), at = (s) => h[Math.max(0, Math.min(t.L, s))] - (s > t.L ? (s - t.L) * 0.1 : 0);
  let y = h.map((_, s) => { let n = 0, w = 0; for (let d = -34; d <= 34; d += 2) { const c = Math.exp(-(d * d) / 500); n += c * at(s + d); w += c; } return n / w; });
  for (let s = 1; s <= t.L; s++) y[s] = Math.min(y[s], y[s - 1] - 0.03); for (let s = PUSH + 10; s > 0; s--) y[s - 1] = Math.min(y[s - 1], y[s] + 0.045 + 0.09 * smoothstep(PUSH - 18, PUSH + 10, s));
  for (let n = 0; n < 40; n++) y = y.map((v, s) => (s && s < t.L ? (y[s - 1] + 2 * v + y[s + 1]) / 4 : v)); t.y = y.map((v) => v + 0.75);
}
const yOf = (t, s) => { const i = Math.min(t.L - 1, Math.floor(s)); return mix(t.y[i], t.y[i + 1], s - i); };
/** How much wider the level ground is: beside the start for the rings and the workshop, and around the finish for its houses. */
function room({ t, s, w }) { const start = 1 - smoothstep(20, 34, s), fin = 1 - smoothstep(9, 24, Math.abs(s - t.finish)), end = smoothstep(t.L - 28, t.L - 16, s); return Math.max(11 * start * (w > 0 ? 1 : 0.8), 8 * fin, w > 0 ? 7 * end : 0); }
function graded(x, z, h) { const n = bobNear(x, z); if (!n || n.d > 28) return h; const d = n.d - Math.min(Math.max(0, n.d - 4), room(n)); return d > 17 ? h : mix(yOf(n.t, n.s) - 0.75, h, smoothstep(4.6, 17, d)); }
/** On, or close beside, a bob track. */
export const nearBob = (x, z, far = 9) => { const n = bobNear(x, z); return !!n && n.d - room(n) < far; };
const EDGE = 26; // over this many metres it runs out into the ground around, never into a run
function shaped(x, z, h) {
  for (const q of STRIPS) {
    if (Math.abs(x - q.mx) > NEAR_STRIP || Math.abs(z - q.mz) > NEAR_STRIP) continue;
    const { s, w } = onStrip(q, x, z), d = boxDist(s, w, 0, STRIP.L, -STRIP.half, STRIP.half); if (d >= EDGE) continue;
    const t = s / STRIP.L, k = (1 - smoothstep(0, EDGE, d)) * (d <= 0 ? 1 : smoothstep(0, 6, nearestRun(x, z).dist));
    h = mix(h, q.y[0] + q.y[1] * t + q.y[2] * t * (1 - t), k);
  }
  return cliffed(x, z, graded(x, z, h));
}
export function getTerrainHeight(x, z) {
  let h = shaped(x, z, naturalHeight(x, z));
  for (const p of padSquares.at(x, z)) {
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
    if (d < p.outer) h = mix(p.h - (dx * p.sin + dz * p.cos) * 0.04, h, smoothstep(p.r, p.outer, d));
  }
  return h;
}

// ---- Rideable features ---------------------------------------------------
export const PIPE = { floor: 3.5, lip: 10, deck: 12.5, H: 4.2 };

// Height above the snow at (s along, w across). s0/w0 pick the branch, so a slope can be
// sampled right at an edge without reading the other side of it.
const PROFILES = {
  kicker: (f) => (s) => f.H * Math.max(0, s / f.L) ** 2,
  table: (f) => (s, w, s0) => {
    const deck = f.H * 0.8;
    if (s0 <= f.up) return f.H * Math.max(0, s / f.up) ** 2;
    if (s0 <= f.up + f.flat) return deck;
    return deck * (1 - (s - f.up - f.flat) / (f.L - f.up - f.flat));
  },
  slab: (f) => (s, w, s0) => (s0 < 1.2 ? (f.H * s) / 1.2 : f.H),
  // Up a snow ramp and over a roof.
  roof: (f) => (s, w, s0) => (s0 < f.up ? (f.H * s) / f.up : f.H),
  // A bent rail: up to the middle and down again.
  bow: (f) => (s, w, s0) => (s0 < 1.2 ? (f.H * s) / 1.2 : f.H + f.arc * Math.sin((Math.PI * (s - 1.2)) / (f.L - 1.2))),
  waves: (f) => (s, w) => f.H * (0.5 - 0.5 * Math.cos((s / f.L) * f.waves * Math.PI * 2)) * (1 - smoothstep(f.W / 2 - 1.7, f.W / 2, Math.abs(w))),
  log: (f) => () => f.H,
  // Bumps in rows, each row shifted against the next; the field rises gently out of the run.
  moguls: (f) => (s, w) => {
    const edge = smoothstep(0, 7, s) * (1 - smoothstep(f.L - 7, f.L, s)) * (1 - smoothstep(f.W / 2 - 2.2, f.W / 2, Math.abs(w)));
    return edge * f.H * (0.5 - 0.5 * Math.cos((s / 7.4) * Math.PI * 2) * Math.cos((w / 4.4) * Math.PI * 2));
  },
  pipe: (f) => (s, w, s0, w0) => {
    const a = Math.abs(w), b = Math.abs(w0), ends = smoothstep(0, 18, s) * (1 - smoothstep(f.L - 12, f.L, s));
    if (b < PIPE.floor) return 0;
    if (b < PIPE.lip) return ends * PIPE.H * (Math.max(0, a - PIPE.floor) / (PIPE.lip - PIPE.floor)) ** 2.1;
    if (b < PIPE.deck) return ends * PIPE.H;
    return ends * PIPE.H * (1 - (a - PIPE.deck) / (f.W / 2 - PIPE.deck));
  },
};

export class Feature {
  constructor(kind, shape, x, z, yaw, L, W, H, extra) {
    Object.assign(this, { kind, x, z, L, W, H, dx: Math.sin(yaw), dz: Math.cos(yaw), reach: Math.hypot(L, W / 2) }, extra);
    this.profile = PROFILES[shape](this);
  }
  local(x, z) {
    const rx = x - this.x, rz = z - this.z;
    return { s: rx * this.dx + rz * this.dz, w: rx * this.dz - rz * this.dx };
  }
  toWorld(s, w) {
    return { x: this.x + this.dx * s + this.dz * w, z: this.z + this.dz * s - this.dx * w };
  }
  contains(x, z) {
    if (Math.abs(x - this.x) > this.reach || Math.abs(z - this.z) > this.reach) return false;
    const { s, w } = this.local(x, z);
    return s >= 0 && s <= this.L && Math.abs(w) <= this.W / 2;
  }
  height(x, z, ref) {
    const p = this.local(x, z), r = ref || p;
    return getTerrainHeight(x, z) + this.profile(p.s, p.w, r.s, r.w);
  }
}

const onRun = (id, list) => list.map(([v, side, L, W, H]) => {
  const r = runById[id], p = r.area.toWorld(r.x(v) + side, v);
  return Object.assign(new Feature('kicker', 'kicker', p.x, p.z, r.yaw(v), L, W, H), { run: r, v });
});
export const kickers = onRun('panorama', [
  [-1190, 6, 11, 8, 1.5], [-1010, -8, 12, 8, 2.0], [-880, 7, 13, 9, 2.4], [-620, -6, 12, 8, 2.0],
  [-500, 8, 14, 9, 2.8], [-200, -7, 13, 9, 2.4], [130, 5, 14, 9, 2.8], [440, -8, 13, 9, 2.5],
  [610, 7, 15, 10, 3.2], [930, -4, 15, 10, 3.2],
]);
const redKickers = [
  ...onRun('lorenzi', [[230, 5, 13, 8, 2.2], [500, -5, 14, 8, 2.4]]), ...onRun('herrnegg', [[-640, 12, 14, 8, 2.4], [430, -12, 14, 8, 2.4]]),
  ...onRun('sylvester', [[-1100, 12, 14, 8, 2.4], [250, -12, 14, 8, 2.6], [960, 12, 15, 9, 2.8]]), ...onRun('graziani', [[-350, 8, 12, 8, 1.8], [420, -8, 13, 8, 2.2]]),
  ...onRun('partizan', [[-640, 7, 12, 8, 2], [-160, -7, 13, 9, 2.4], [560, 7, 14, 9, 2.6]]), ...onRun('ogorjelica2', [[-480, 7, 13, 8, 2.2], [240, -7, 14, 8, 2.4]]),
  ...onRun('gospinca', [[-560, 7, 12, 8, 2], [-60, -8, 13, 9, 2.4], [480, 8, 14, 9, 2.8]]), ...onRun('krzisce', [[-420, -6, 13, 8, 2.2], [220, 6, 14, 8, 2.4]]),
  ...onRun('orlove', [[-840, 8, 12, 8, 2], [-640, -8, 13, 9, 2.4], [-380, 9, 15, 10, 3], [-200, -9, 14, 9, 2.6]]),
  ...onRun('familien', [[-1190, 9, 12, 8, 2], [-1020, -9, 13, 9, 2.4], [-860, 9, 14, 9, 2.8], [-700, -8, 14, 9, 2.6], [-420, 8, 13, 8, 2.2]]), ...onRun('scheibel', [[-620, 7, 12, 8, 2], [-430, -7, 13, 8, 2.2]]), ...onRun('tressdorfer', [[-900, 7, 13, 8, 2.2], [-480, -7, 14, 8, 2.4]]), ...onRun('leitern', [[900, 7, 13, 8, 2.2]]),
  ...onRun('gipfel', [[-660, -8, 13, 9, 2.4], [-480, 9, 14, 9, 2.8], [-300, -8, 14, 9, 2.6], [280, 8, 13, 8, 2.2], [460, -8, 13, 8, 2.2]]), ...onRun('talabfahrt', [[-640, 7, 12, 8, 2], [520, -7, 14, 8, 2.4]]),
];

const table = (z, up, flat, down, W, H, kind = 'table') => new Feature(kind, 'table', PARK.x + 29, z + 40, 0, up + flat + down, W, H, { up, flat });
const slab = (kind, z, L, W = 1.2, H = 0.5, turn = 0) => new Feature(kind, 'slab', PARK.x + 8, z + 40, turn, L, W, H);
export const park = [
  table(75, 11, 6, 12, 8, 1.6), table(160, 13, 9, 15, 9, 2.4), table(285, 22, 15, 28, 11, 4.6, 'bigair'), table(430, 13, 9, 15, 9, 2.6), table(530, 12, 7, 13, 8, 2),
  slab('box', 75, 8), slab('rail', 105, 10, 0.6), slab('box', 140, 9, 1.2, 0.5, 0.12), slab('rail', 180, 12, 0.6),
  new Feature('funbox', 'table', PARK.x + 8, 265, 0, 18, 5, 1.3, { up: 6, flat: 6 }),
  slab('rail', 275, 10, 0.6, 0.5, -0.1), slab('box', 315, 10), slab('rail', 360, 14, 0.6), slab('box', 410, 8),
  new Feature('funbox', 'table', PARK.x + 7, 495, 0, 20, 5, 1.5, { up: 7, flat: 6 }), slab('rail', 510, 12, 0.6), slab('box', 555, 10),
  new Feature('pipe', 'pipe', PARK.x - 22, 230, 0, 250, 38, PIPE.H),
];
export const pipe = park.at(-1);

const nearLift = (x, z) => Math.min(...LIFT_LINES.map((l) => segmentDist(x, z, l.a.x, l.a.z, l.b.x, l.b.z)));

const home = (x, z) => Math.abs(x) < 800 && z < 1700; // the square Kronplatz has always filled
/** 0 on the bald summits, 1 where the forest is full. */
export const treeline = (x, z) => (home(x, z) ? smoothstep(-1080, -760, z + 60 * noise2(x / 90, z / 90, 12)) : 1 - smoothstep(465, 560, getTerrainHeight(x, z) + 35 * noise2(x / 90, z / 90, 12)));

/** Hidden wind lips and fallen logs in the wild. */
function wildFeatures(seed, want, spot, yaw) {
  const rnd = mulberry32(SEED + seed), out = [];
  for (let i = 0; i < want * 19 && out.length < want; i++) {
    const { x, z } = spot(rnd), turn = yaw(x, z) + (rnd() - 0.5) * 0.6, pick = rnd(), size = rnd();
    if (pick >= 0.5 && treeline(x, z) < 0.4) continue; // no fallen trees above the forest
    if (offPiste(x, z) < 14 || offPiste(x + 25 * Math.sin(turn), z + 25 * Math.cos(turn)) < 8 || nearLift(x, z) < 14) continue;
    if (out.some((f) => Math.hypot(f.x - x, f.z - z) < 45)) continue;
    if (pick < 0.5) out.push(new Feature('lip', 'kicker', x, z, turn, 7 + size * 4, 6 + size * 2, 1.2 + size * 0.9));
    else if (pick < 0.75) out.push(new Feature('log', 'log', x, z, turn, 7 + size * 4, 0.8, 0.5));
    else out.push(new Feature('logjam', 'log', x, z, Math.PI / 2 + turn, 7 + size * 4, 0.9, 0.8));
  }
  return out;
}
/** Which way the big slope falls, ignoring bumps. */
const fall = (x, z) => Math.atan2(getTerrainHeight(x - 60, z) - getTerrainHeight(x + 60, z), getTerrainHeight(x, z - 60) - getTerrainHeight(x, z + 60));
export const wild = [
  ...wildFeatures(31, 84, (rnd) => ({ x: -660 + rnd() * 1320, z: -1050 + rnd() * 2200 }), () => 0),
  ...areas.slice(1).flatMap((a, i) => wildFeatures(40 + i, 60, (rnd) => a.toWorld(-1150 + rnd() * 2300, -650 + rnd() * 1450), () => a.yaw)),
  ...WILDS.flatMap((w, i) => wildFeatures(50 + i, 45, (rnd) => ({ x: w.x0 + 200 + rnd() * (w.x1 - w.x0 - 400), z: w.z0 + 300 + rnd() * (w.z1 - w.z0 - 500) }), fall)),
].filter((f) => !nearCliff(f.x, f.z));
/** The six legendary jumps, one hidden on every mountain: far from the runs, with a long clear run-in and landing. */
export const legends = [
  ['kronplatz', 970, 275, 0.92], ['jahorina', -1885, 1596, 1.43], ['krvavec', 1913, 629, -1.46], ['vogel', 453, 2947, -3.12], ['nassfeld', -2387, 5579, 0.24], ['sillian', 277, 6505, -0.1],
].map(([area, x, z, yaw], n) => new Feature('legend', 'kicker', x, z, yaw, 15, 9, 3.4, { area, n }));
const nearLegend = (x, z) => legends.some((f) => { if (Math.abs(x - f.x) > 150 || Math.abs(z - f.z) > 150) return false; const { s, w } = f.local(x, z); return s > -100 && s < 135 && Math.abs(w) < (s > f.L ? 12 : 9); });
/** Mouths of the caves, facing down the slope: mountain, x, z, yaw. */
export const CAVES = [['kronplatz', 337, -353, 1], ['jahorina', -1830.5, 2242.5, 0.74], ['krvavec', 2160, 946.5, 0.3], ['vogel', -363.5, 3869.5, 2.63], ['nassfeld', -540.5, 5536.5, 1.11], ['sillian', 609.5, 6679.5, -0.5]];
export const nearCave = (x, z) => CAVES.some(([, cx, cz, yaw]) => { const rx = x - cx, rz = z - cz; if (Math.abs(rx) > 32 || Math.abs(rz) > 32) return false; const s = rx * Math.sin(yaw) + rz * Math.cos(yaw), w = rx * Math.cos(yaw) - rz * Math.sin(yaw); return s > -17 && s < 22 && Math.abs(w) < 9; });
/** Christmas markets: mountain, u and v on it, on level snow beside the villages. */
export const MARKETS = [['kronplatz', -245, 1410], ['jahorina', -90, 1070], ['krvavec', 5, 1055], ['vogel', -25, 1055], ['nassfeld', -65, 1405], ['sillian', 85, 1075]];
export const squares = MARKETS.map(([area, u, v]) => areaById[area].toWorld(u, v));
const nearMarket = (x, z) => squares.some((m) => Math.abs(x - m.x) < 21 && Math.abs(z - m.z) < 21);
/** Mogul fields along one edge of steep runs, clear of races and lifts. */
export const moguls = [['sylvester', -300, 1], ['herrnegg', -1030, -1], ['lorenzi', 330, -1], ['ogorjelica', 140, 1], ['rajska', -610, 1], ['skocine', 90, -1], ['skocine2', -40, -1], ['zvoh', -860, 1], ['krvavec', -30, -1], ['krzisce', 790, 1], ['njivice', -820, 1], ['graben', 240, 1], ['konta', -630, 1], ['zadnji', -660, -1], ['hohe', -960, 1], ['hohe', -860, -1], ['trogkofel', -520, 1], ['garnitzen', -500, -1], ['kamm', -330, 1], ['thurntaler', -330, -1]].map(([id, v, side]) => {
  const r = runById[id], a = r.at(v), b = r.at(v + 70), w = side * (r.half(v + 35) - 8), yaw = Math.atan2(b.x - a.x, b.z - a.z);
  return Object.assign(new Feature('moguls', 'moguls', a.x + Math.cos(yaw) * w, a.z - Math.sin(yaw) * w, yaw, 70, 12, 0.62), { run: r, v });
});
export const features = [...kickers, ...redKickers, ...park, ...wild, ...moguls, ...legends];

/** What owners have built on their strips just now. */
let laid = [];
export function layPieces(area, pieces) { STRIPS.find((q) => q.area === area).pieces = pieces; laid = STRIPS.filter((q) => q.pieces?.length); }

const featureSquares = new Squares(features, 40, (f) => f.reach);
export function featureAt(x, z) {
  for (const f of featureSquares.at(x, z)) if (f.contains(x, z)) return f;
  for (const q of laid) if (Math.abs(x - q.mx) < 130 && Math.abs(z - q.mz) < 130) for (const f of q.pieces) if (f.contains(x, z)) return f;
  return null;
}

export function surfaceHeight(x, z) {
  const f = featureAt(x, z);
  return f ? f.height(x, z) : getTerrainHeight(x, z);
}

export function surfaceNormal(x, z, out) {
  const f = featureAt(x, z), e = 0.4, ref = f && f.local(x, z);
  const h = f ? (a, b) => f.height(a, b, ref) : getTerrainHeight;
  out.set(h(x - e, z) - h(x + e, z), 2 * e, h(x, z - e) - h(x, z + e));
  return out.normalize();
}

// ---- Obstacles -----------------------------------------------------------
const CELL = 10;
const cellKey = (cx, cz) => cx * 4096 + cz;
const roundGrid = new Map();
export const solids = []; // boxes: x, z, yaw, hw, hd, top

/** Upright cylinder: { x, z, y, r, top, kind }, top measured from y. */
export function addRound(o) {
  const k = cellKey(Math.floor(o.x / CELL), Math.floor(o.z / CELL));
  if (!roundGrid.has(k)) roundGrid.set(k, []);
  roundGrid.get(k).push(o);
  return o;
}
export function addSolid(o) {
  Object.assign(o, { sin: Math.sin(o.yaw), cos: Math.cos(o.yaw), reach: Math.hypot(o.hw, o.hd) });
  solids.push(o);
  return o;
}

/** Overlap with an obstacle as { nx, nz, depth, kind }, or null. The normal points out of it. */
export function contact(x, y, z, radius, boxesOnly = false) {
  for (const o of solids) {
    const rx = x - o.x, rz = z - o.z, far = o.reach + radius;
    if (Math.abs(rx) > far || Math.abs(rz) > far || y > o.y + o.top) continue;
    const lx = rx * o.cos - rz * o.sin, lz = rx * o.sin + rz * o.cos;
    const px = o.hw + radius - Math.abs(lx), pz = o.hd + radius - Math.abs(lz);
    if (px <= 0 || pz <= 0) continue;
    const ax = px < pz ? Math.sign(lx) || 1 : 0, az = px < pz ? 0 : Math.sign(lz) || 1;
    return { nx: ax * o.cos + az * o.sin, nz: -ax * o.sin + az * o.cos, depth: Math.min(px, pz), kind: o.kind };
  }
  if (boxesOnly) return null;
  for (let i = chunkI(x - 12); i <= chunkI(x + 12); i++) for (let j = chunkJ(z - 12); j <= chunkJ(z + 12); j++) natureAt(i, j);
  const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const list = roundGrid.get(cellKey(cx + i, cz + j));
    if (!list) continue;
    for (const o of list) {
      const r = o.r + radius, dx = x - o.x, dz = z - o.z, d2 = dx * dx + dz * dz;
      if (d2 >= r * r || y > o.y + o.top) continue;
      const d = Math.sqrt(d2) || 1e-3;
      return { nx: d2 ? dx / d : 1, nz: dz / d, depth: r - d, kind: o.kind };
    }
  }
  return null;
}

export const forestDensity = (x, z) => smoothstep(0.3, 0.72, noise2(x / 130, z / 130, 9) * 0.5 + 0.5);

function scatter(rnd, gx0, gx1, gz0, gz1) {
  const trees = [], rocks = [], X0 = gx0 * CELL - 80, X1 = gx1 * CELL + 80, Z0 = gz0 * CELL - 80, Z1 = gz1 * CELL + 80;
  const close = wild.filter((f) => f.x > X0 && f.x < X1 && f.z > Z0 && f.z < Z1);
  const blocked = (x, z) => close.some((f) => {
    if (Math.abs(x - f.x) > 70 || Math.abs(z - f.z) > 70) return false;
    const { s, w } = f.local(x, z);
    // Lips need a clear run-in and landing; logs just need room.
    return f.kind === 'lip' ? s > -18 && s < f.L + 48 && Math.abs(w) < 6 : s > -4 && s < f.L + 4 && Math.abs(w) < 5;
  });
  for (let gx = gx0; gx < gx1; gx++) {
    for (let gz = gz0; gz < gz1; gz++) {
      // Always draw the same count per cell so one rule change cannot shift the rest.
      const a = rnd(), b = rnd(), c = rnd(), d = rnd(), e = rnd();
      if (c >= 0.62 && c <= 0.985) continue;
      const x = (gx + 0.1 + 0.8 * a) * CELL, z = (gz + 0.1 + 0.8 * b) * CELL, dense = c > 0.985 ? 0 : forestDensity(x, z) * 0.6 + 0.02;
      if (c <= 0.985 && c >= dense) continue;
      if (offPiste(x, z) < 5 || nearLift(x, z) < 8 || blocked(x, z) || runOut(x, z) || nearLegend(x, z) || nearCave(x, z) || nearMarket(x, z) || nearCliff(x, z) || nearBob(x, z) || onPath(x, z, 3)) continue;
      if (c <= 0.985) {
        if (c >= dense * treeline(x, z)) continue;
        const s = 0.8 + d * 0.9;
        trees.push({ x, z, y: getTerrainHeight(x, z), s, rot: e * 6.283, r: 0.4 * s, top: 7.5 * s, kind: 'tree' });
      } else {
        const s = 0.7 + d * 1.6;
        rocks.push({ x, z, y: getTerrainHeight(x, z), s, rot: e * 6.283, r: 0.85 * s, top: 0.9 * s, kind: 'rock' });
      }
    }
  }
  trees.forEach(addRound); rocks.forEach(addRound);
  return { trees, rocks };
}
// The world is cut into squares. Forest away from Kronplatz is planted when somebody first comes near;
// each square has its own seed, so everyone gets the same trees whatever the order.
export const CHUNK = 200, CHUNKS_X = (WORLD.halfW * 2) / CHUNK, CHUNKS_Z = (WORLD.maxZ - WORLD.minZ) / CHUNK;
const chunkI = (x) => Math.floor((x + WORLD.halfW) / CHUNK), chunkJ = (z) => Math.floor((z - WORLD.minZ) / CHUNK);
export const chunkCorner = (i, j) => ({ x: i * CHUNK - WORLD.halfW, z: j * CHUNK + WORLD.minZ });
const planted = new Map();
export const { trees, rocks } = scatter(mulberry32(SEED), -79, 79, -165, 166);
for (const [kind, list] of [['trees', trees], ['rocks', rocks]]) for (const o of list) {
  const k = chunkI(o.x) * 100 + chunkJ(o.z);
  if (!planted.has(k)) planted.set(k, { trees: [], rocks: [] });
  planted.get(k)[kind].push(o);
}
export const natureKnown = (i, j) => planted.has(i * 100 + j);
/** Takes a square planted elsewhere (groundworker.js); it is the same as natureAt would make here. */
export function adoptNature(i, j, n) { if (natureKnown(i, j)) return; n.trees.forEach(addRound); n.rocks.forEach(addRound); planted.set(i * 100 + j, n); }
export function natureAt(i, j) {
  const k = i * 100 + j;
  let n = planted.get(k);
  if (!n) {
    const c = chunkCorner(i, j), known = home(c.x + 1, c.z + 1) && c.x >= -800, out = i < 0 || j < 0 || i >= CHUNKS_X || j >= CHUNKS_Z;
    n = known || out ? { trees: [], rocks: [] } : scatter(mulberry32(SEED + 1000 + k), c.x / CELL, (c.x + CHUNK) / CELL, c.z / CELL, (c.z + CHUNK) / CELL);
    planted.set(k, n);
  }
  return n;
}

for (const t of BOB_TRACKS) for (let s = 1; s < t.L; s += 2.5) { const i = Math.floor(s); addRound({ x: t.x[i], z: t.z[i], y: t.y[i] - 1, r: 1.75, top: 2.1 + 1.6 * Math.min(1, Math.abs(t.k[i]) * 34), kind: 'bob' }); } // nobody skis through the ice

// ---- Zones ---------------------------------------------------------------
const ZONES = {
  village: { name: 'SELO', note: 'podnožje planine', color: 0xffc531 },
  summit: { name: 'KRONPLATZ', note: 'vrh · 2275 m', color: 0xffffff },
  park: { name: 'SNOWPARK', note: 'Big Air, half-pipe, raili i boxevi', color: 0xff4f9a },
  forest: { name: 'DIVLJA ŠUMA', note: 'dubok snijeg, čuvaj se drveća', color: 0x7fd6a0 },
  wild: { name: 'OFF-PISTE', note: 'netaknut snijeg', color: 0xbfe3ff },
};
const altitude = (p) => Math.round(getTerrainHeight(p.x, p.z) + 1625);
for (const a of areas.slice(1)) {
  a.zone = { name: a.peak, note: `vrh, ${a.name} · ${altitude(a.start)} m`, color: 0xffffff };
  a.foot = { name: a.name, note: 'dolina, dućan i birtija', color: 0xffc531 };
}
const BOB_ZONES = Object.fromEntries(BOB_TRACKS.map((t) => [t.id, { name: 'BOB STAZA', note: t.name, color: 0x9fd8ff }]));
const AVA_ZONES = PATHS.map((p) => ({ name: 'LAVINSKA PADINA', note: p.name, color: 0xffd21f }));
const LAKE_ZONE = { name: 'JEZERO', note: 'zaleđeno, drži se pravca', color: 0x9fd8ff };
for (const w of WILDS) w.zone = { name: w.name, note: 'bez staza, samo snijeg', color: 0x7fd6a0 };
for (const q of STRIPS) q.zone = { name: 'SNOWPARK KRAJ KOLIBE', note: 'mjesto za tvoj park', color: 0xff4f9a };
for (const h of HUTS) h.zone = { name: h.name, note: 'birtija uz stazu', color: 0xffc531 };
for (const h of SHOPS) h.zone = { name: h.name, note: 'dućan uz stazu', color: 0x19e0ff };
const STATION_ZONES = LIFT_LINES.flatMap((l) => [[l.a, 'donja stanica'], [l.b, 'gornja stanica']]).filter(([p]) => Math.abs(p.x) > 300 || p.z > -1400 && p.z < 1380).map(([p, note]) => ({ p, zone: null, note }));
STATION_ZONES.forEach((s) => { s.zone = { name: LIFT_LINES.find((l) => l.a === s.p || l.b === s.p).name, note: s.note, color: 0xffc531 }; });
/** Zone under the player, or null where it is ambiguous and the last one should stay. */
export function zoneAt(x, z) {
  if (villageDist(x, z) < 0) return ZONES.village;
  if (summitDist(x, z) < -20) return ZONES.summit;
  if (lakeDist(x, z) < 0) return LAKE_ZONE;
  for (const a of areas) if (a.zone && Math.hypot(x - a.start.x, z - a.start.z) < 45) return a.zone; else if (a.foot && a.near(x, z) && a.v(x, z) > a.finish + 30 && Math.abs(a.u(x, z)) < 450) return a.foot;
  for (const h of [...HUTS, ...SHOPS]) if (Math.hypot(x - h.x, z - h.z) < 15) return h.zone;
  for (const s of STATION_ZONES) if (Math.hypot(x - s.p.x, z - s.p.z) < 17) return s.zone;
  if (parkDist(x, z) < 0) return ZONES.park;
  const strip = stripAt(x, z); if (strip) return strip.zone;
  const bob = bobNear(x, z); if (bob && bob.d < 14) return BOB_ZONES[bob.t.id];
  const { run: r, dist, second } = nearestRun(x, z);
  if (dist < 0) return second < 0 ? null : r;
  if (offPiste(x, z) < 14) return null;
  if (onPath(x, z)) return AVA_ZONES[nearPath(x, z).p.n];
  const wilds = !areas.some((a) => a.near(x, z)) && WILDS.find((w) => x > w.x0 && x < w.x1 && z > w.z0 && z < w.z1);
  if (wilds) return wilds.zone;
  return forestDensity(x, z) * treeline(x, z) > 0.3 ? ZONES.forest : ZONES.wild;
}
