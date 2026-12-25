// Finds the way to a place: down the runs, up the lifts, across the tracks. No rendering here.
import { runs, LINKS, WORLD, areas, squares as markets, getTerrainHeight, surfaceHeight, contact, clamp } from './world.js';
import { lifts } from './lifts.js';

const STEP = 25, REACH = 75, GRID = 200, WIDE = 290;
/** Seconds it takes to get from a to b without a run: slides down, pushes along the flat, trudges up. */
const effort = (a, b) => { const d = Math.hypot(b.x - a.x, b.z - a.z), up = b.y - a.y; return up > 0 ? d / 5.5 + up * 1.5 : d / clamp(5.5 + (-up / (d || 1)) * 30, 5.5, 11); };

/** The same for a snowmobile, which climbs whatever is in its way. */
const drive = (a, b) => { const d = Math.hypot(b.x - a.x, b.z - a.z), up = Math.abs(b.y - a.y) / (d || 1); return d / (17 - 9 * clamp(up / 0.6, 0, 1)); };

/** True when the straight way from p to q goes through a Christmas market in which neither of them is. */
const FAIR = 18;
export function crosses(p, q) {
  for (const m of markets) {
    if (Math.min(p.x, q.x) > m.x + FAIR || Math.max(p.x, q.x) < m.x - FAIR || Math.min(p.z, q.z) > m.z + FAIR || Math.max(p.z, q.z) < m.z - FAIR) continue;
    const dx = q.x - p.x, dz = q.z - p.z, t = clamp(((m.x - p.x) * dx + (m.z - p.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    if (Math.hypot(p.x + dx * t - m.x, p.z + dz * t - m.z) < FAIR && Math.hypot(p.x - m.x, p.z - m.z) > FAIR && Math.hypot(q.x - m.x, q.z - m.z) > FAIR) return true;
  }
  return false;
}
const round = (p, q) => (crosses(p, q) ? 40 : 0);

let nodes = null, squares = null, driven = false;
const key = (x, z) => Math.floor(x / WIDE) * 1000 + Math.floor(z / WIDE);
function around(x, z, r) {
  const out = [];
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const n of squares.get(key(x + i * WIDE, z + j * WIDE)) || []) if (Math.hypot(n.x - x, n.z - z) < r) out.push(n);
  return out;
}
function build() {
  nodes = []; squares = new Map();
  const add = (x, z, more) => {
    if (more.track && markets.some((m) => Math.hypot(x - m.x, z - m.z) < FAIR + 2)) return null; // the way leads round a market, not through it
    const n = { i: nodes.length, x, z, y: getTerrainHeight(x, z), to: [], ...more }, k = key(x, z);
    nodes.push(n); if (!squares.has(k)) squares.set(k, []); squares.get(k).push(n);
    return n;
  };
  for (const r of runs) {
    let last = null;
    const end = r.to ? r.z1 : r.area.finish + 45;
    for (let v = r.z0; v <= end; v += STEP) {
      const p = r.at(v), n = add(p.x, p.z, { run: r });
      if (last) last.to.push([n, Math.hypot(n.x - last.x, n.z - last.z) / 13, r]);
      last = n;
    }
  }
  for (const l of lifts) {
    const ride = (from, exit) => { const a = add(from.x, from.z, { lift: l }), b = add(exit.x, exit.z, { lift: l }); a.to.push([b, l.L / l.speed + 6, l]); };
    ride(l.load, l.exit); if (l.back) ride(l.back.load, l.back.exit);
  }
  for (const [ax, az, bx, bz] of LINKS) { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 40); for (let i = 0; i <= n; i++) add(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n, { track: true }); }
  // Level ground at the foot of the mountains and through the village.
  for (const a of areas) for (let u = a.id !== 'kronplatz' ? -400 : -300; u <= (a.id !== 'kronplatz' ? 400 : 230); u += 50) { const p = a.toWorld(u, a.finish + (a.id !== 'kronplatz' ? 55 : 139)); add(p.x, p.z, { track: true }); }
  for (const m of markets) for (let i = 0; i < 8; i++) { const x = m.x + Math.sin((i * Math.PI) / 4) * 26, z = m.z + Math.cos((i * Math.PI) / 4) * 26; if (!contact(x, surfaceHeight(x, z) + 0.4, z, 2)) add(x, z, { track: true }); }
  // Open country: a coarse net of places, so every corner can be reached.
  for (let x = -WORLD.halfW + 100; x < WORLD.halfW; x += GRID) for (let z = -1500; z < WORLD.maxZ - 60; z += GRID) if (!around(x, z, 110).length) add(x, z, { wild: true });
  for (const n of nodes) for (const m of around(n.x, n.z, n.wild ? WIDE - 1 : WIDE)) {
    if (m === n || (n.run && m.run === n.run)) continue;
    if (!n.wild && !m.wild && Math.hypot(m.x - n.x, m.z - n.z) > REACH) continue;
    if (crosses(n, m)) continue;
    n.to.push([m, effort(n, m) * (n.wild || m.wild ? 1.8 : 1) + 1, null]);
  }
}

/** Where a snowmobile gets from each place: runs both ways, tracks and open country, never a lift. */
function buildDrive() {
  driven = true; let last = null;
  for (const n of nodes) n.by = [];
  for (const n of nodes) {
    if (n.lift) continue;
    if (n.run && last?.run === n.run) { last.by.push([n, drive(last, n)]); n.by.push([last, drive(n, last)]); }
    last = n;
    for (const m of around(n.x, n.z, n.wild ? WIDE - 1 : WIDE)) {
      if (m === n || m.lift || (n.run && m.run === n.run) || (!n.wild && !m.wild && Math.hypot(m.x - n.x, m.z - n.z) > REACH) || crosses(n, m)) continue;
      n.by.push([m, drive(n, m) * (n.wild || m.wild ? 2.4 : 1.3) + 1]);
    }
  }
}

/** Seconds lost because houses or trees stand between p and q, looked at up to 45 m from p. */
export function blocked(p, q) {
  const d = Math.hypot(q.x - p.x, q.z - p.z), end = Math.min(d, 45); let hits = 0;
  for (let s = 1.5; s < end; s += 1.5) { const x = p.x + ((q.x - p.x) * s) / d, z = p.z + ((q.z - p.z) * s) / d; if (contact(x, surfaceHeight(x, z) + 0.4, z, 0.9)) hits++; }
  return hits ? 15 + hits * 8 : 0;
}

/** Smallest first. */
class Heap {
  constructor() { this.a = []; }
  push(v) { const { a } = this; let i = a.push(v) - 1; while (i) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }
  pop() {
    const { a } = this, top = a[0], last = a.pop();
    if (a.length) { a[0] = last; for (let i = 0; ;) { let k = 2 * i + 1; if (k >= a.length) break; if (k + 1 < a.length && a[k + 1][0] < a[k][0]) k++; if (a[i][0] <= a[k][0]) break; [a[k], a[i]] = [a[i], a[k]]; i = k; } }
    return top;
  }
}

/** Way from one place to another: { points: [{ x, z, lift }], time, lifts }. A point with `lift` is where that lift is boarded.
 *  by: 'ski' also on foot, 'sled' without lifts, 'heli' straight through the air. */
export function findRoute(from, to, by = 'ski') {
  if (by === 'heli') return { points: [{ x: from.x, z: from.z }, { x: to.x, z: to.z }], time: Math.hypot(from.x - to.x, from.z - to.z) / 28, lifts: [] };
  if (!nodes) build();
  const sled = by === 'sled', work = sled ? drive : effort, edges = sled ? 'by' : 'to'; if (sled && !driven) buildDrive();
  const a = { x: from.x, z: from.z, y: getTerrainHeight(from.x, from.z) }, b = { x: to.x, z: to.z, y: getTerrainHeight(to.x, to.z) };
  const deep = (p, q) => work(p, q) * (Math.hypot(p.x - q.x, p.z - q.z) > REACH ? 1.8 : 1); // rather onto a run first
  const ends = new Map(around(b.x, b.z, WIDE).filter((n) => !sled || !n.lift).map((n) => [n, deep(n, b) + round(n, b) + (sled ? blocked(b, n) : 0)])), cost = new Float64Array(nodes.length).fill(Infinity), via = new Array(nodes.length), heap = new Heap();
  const straight = Math.hypot(a.x - b.x, a.z - b.z) < WIDE ? deep(a, b) + round(a, b) + (sled ? blocked(a, b) : 0) : Infinity;
  for (const n of around(a.x, a.z, WIDE)) { if (sled && n.lift) continue; cost[n.i] = deep(a, n) + round(a, n) + (sled ? blocked(a, n) : 0); heap.push([cost[n.i], n]); }
  let best = straight, last = null;
  while (heap.a.length) {
    const [c, n] = heap.pop();
    if (c >= best) break;
    if (c > cost[n.i]) continue;
    const end = ends.get(n);
    if (end !== undefined && c + end < best) { best = c + end; last = n; }
    for (const [m, w, how] of n[edges]) if (c + w < cost[m.i]) { cost[m.i] = c + w; via[m.i] = [n, how]; heap.push([c + w, m]); }
  }
  const points = [{ x: b.x, z: b.z }], used = [];
  for (let n = last; n;) {
    const v = via[n.i], p = { x: n.x, z: n.z, lift: null, run: n.run };
    if (points.nextLift) p.lift = points.nextLift;
    points.nextLift = v && v[1]?.load ? v[1] : null;
    if (points.nextLift) used.unshift(v[1]);
    points.unshift(p); n = v?.[0];
  }
  points.unshift({ x: a.x, z: a.z });
  // The search shuns deep snow; the time shown is what the way really takes.
  let time = 0;
  for (let i = 1; i < points.length; i++) {
    const p = points[i - 1], q = points[i], d = Math.hypot(q.x - p.x, q.z - p.z);
    time += p.lift ? p.lift.L / p.lift.speed + 6 : !sled && p.run && p.run === q.run ? d / 13 : work({ ...p, y: getTerrainHeight(p.x, p.z) }, { ...q, y: getTerrainHeight(q.x, q.z) });
  }
  return { points, time, lifts: used };
}
/** Works the ways out ahead, so nobody waits for it on the snow. */
export function prepare() { if (!nodes) build(); if (!driven) buildDrive(); }
/** Mountain names with their places, for the map. */
export const peaks = areas.map((a) => ({ name: a.name, x: a.start.x, z: a.start.z }));
