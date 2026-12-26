// Mass races: twenty riders, several disciplines in one run, shortcuts through the woods. No rendering here.
import { runById, areaById, getTerrainHeight, clamp, smoothstep } from './world.js';
import { TRACKS } from './areas.js';
import { Race, courseById, gridSpot } from './races.js';

export const FIELD = 20, PLAYERS = 8; // riders on the start line, and how many of them can be real
export const GEAR = { ski: 'skije', board: 'snowboard', foot: 'trčanje', sled: 'sanjke' };
/** Places on the start line for real players: the back row first, the bots fill the rest. */
const SLOTS = [14, 16, 15, 18, 17, 19, 12, 11];

// Legs in order. run: from, to along a run; via: corners in the frame of the mountain, or world: corners on the map.
// gates: where along the run, or the share of the way for a via; swing: how far they go from side to side.
const LIST = [
  { id: 'mass-kronplatz', name: 'KRONPLATZ KAOS', area: 'kronplatz', cuts: ['kronForest', 'kronGully'], legs: [
    { gear: 'ski', name: 'SPUST', run: 'sylvester', from: -1330, to: -905, gates: [-1130, -930] },
    { gear: 'ski', name: 'SPUST', via: [[20, -830], [-90, -780], [-208, -735], [-186, -640], [-184, -605]], gates: [] },
    { gear: 'board', name: 'SKAKAONICE', run: 'panorama', from: -590, to: -25, gates: [-585, -30] },
    { gear: 'foot', name: 'TRČANJE', via: [[-222, 10], [-196, 62]], gates: [1] },
    { gear: 'board', name: 'SNOWPARK', via: [[-178, 110], [-178, 600], [-178, 640]], gates: [0.5, 0.97], room: 3.5 },
    { gear: 'ski', name: 'SLALOM', via: [[-120, 700], [-10, 735]], gates: [] },
    { gear: 'ski', name: 'SLALOM', run: 'sylvester', from: 800, to: 1300, gates: [830, 900, 970, 1040, 1110, 1180, 1290], swing: 0.4 },
    { gear: 'sled', name: 'KROZ SELO', world: [[-12, 1370], [-8, 1440], [-8, 1700], [0, 1790], [20, 1870]], gates: [0.55, 1] },
  ] },
  { id: 'mass-jahorina', name: 'OLIMPIJSKI KAOS', area: 'jahorina', cuts: ['jahForest', 'jahField'], legs: [
    { gear: 'board', name: 'SKAKAONICE', run: 'ogorjelica2', from: -930, to: -365, gates: [-790, -660] },
    { gear: 'ski', name: 'OLIMPIK', via: [[-60, -290], [-188, -185]], gates: [] },
    { gear: 'ski', name: 'OLIMPIK', run: 'olimpik', from: -150, to: 110, gates: [-125, 60] },
    { gear: 'ski', name: 'SPUST', run: 'rajska', from: 140, to: 560, gates: [350, 540] },
    { gear: 'ski', name: 'SLALOM', run: 'rajska', from: 580, to: 1000, gates: [610, 680, 750, 820, 890, 995], swing: 0.4 },
    { gear: 'sled', name: 'PREKO DOLINE', world: [[-930, 1590], [-900, 1530], [-820, 1497], [-520, 1480], [-345, 1472], [-275, 1522], [-240, 1590], [-215, 1650], [-236, 1750], [-226, 1810], [-205, 1875], [20, 1872]], gates: [0.03, 1] },
  ] },
  { id: 'mass-krvavec', name: 'KRVAVEC KAOS', area: 'krvavec', cuts: ['krvForest', 'krvField'], legs: [
    { gear: 'ski', name: 'SLALOM', run: 'gospinca', from: -930, to: -340, gates: [-840, -770, -690], swing: 0.35 },
    { gear: 'ski', name: 'STRMA', run: 'strma', from: -230, to: 330, gates: [-95, 120, 320] },
    { gear: 'foot', name: 'TRČANJE', run: 'strma', from: 330, to: 385, gates: [385] },
    { gear: 'board', name: 'FREERIDE', run: 'strma', from: 400, to: 1000, gates: [600, 800, 995] },
    { gear: 'sled', name: 'PREKO DOLINE', world: [[925, 1440], [890, 1475], [800, 1496], [520, 1482], [270, 1471], [165, 1480], [150, 1540], [150, 1690], [135, 1790], [30, 1872]], gates: [0.03, 1] },
  ] },
  { id: 'mass-vogel', name: 'VOGELSKI KAOS', area: 'vogel', cuts: ['vogWall'], legs: [
    { gear: 'board', name: 'SKAKAONICE', run: 'orlove', from: -930, to: -110, gates: [-700, -430, -110] },
    { gear: 'foot', name: 'TRČANJE', run: 'orlove', from: -100, to: -20, gates: [-25] },
    { gear: 'ski', name: 'SPUST', run: 'orlove', from: -10, to: 250, gates: [150] },
    { gear: 'ski', name: 'ŽAGARJEV GRABEN', run: 'graben', from: 330, to: 985, gates: [345, 865, 980] },
    { gear: 'sled', name: 'NA JEZERO', world: [[-90, 2215], [-100, 2160], [-185, 2070], [-236, 1992], [-207, 1928], [-150, 1882], [-78, 1870], [20, 1872]], gates: [0.62, 1] },
  ] },
  { id: 'mass-nassfeld', name: 'NASSFELDSKI KAOS', area: 'nassfeld', reach: 150, cuts: ['nasForest'], legs: [
    { gear: 'ski', name: 'SPUST', run: 'leitern', from: -1330, to: -985, gates: [-1130, -1000] },
    { gear: 'board', name: 'SKAKAONICE', via: [[385, -920], [470, -860], [605, -770]], gates: [] },
    { gear: 'board', name: 'SKAKAONICE', run: 'scheibel', from: -740, to: -90, gates: [-160, -95] },
    { gear: 'foot', name: 'TRČANJE', run: 'scheibel', from: -80, to: -25, gates: [-25] },
    { gear: 'ski', name: 'LEITERN', run: 'scheibel', from: -10, to: 290, gates: [130] },
    { gear: 'ski', name: 'SLALOM', run: 'leitern', from: 350, to: 780, gates: [400, 470, 540, 610, 680, 775], swing: 0.4 },
    { gear: 'sled', name: 'U TRÖPOLACH', run: 'leitern', from: 800, to: 1345, gates: [1050, 1340] },
  ] },
  { id: 'mass-sillian', name: 'SILLIANSKI KAOS', area: 'sillian', reach: 150, cuts: ['silForest'], legs: [
    { gear: 'ski', name: 'SPUST', run: 'gipfel', from: -1030, to: -770, gates: [-880] },
    { gear: 'ski', name: 'DRUGA STRANA', via: [[350, -695], [440, -645], [556, -580]], gates: [] },
    { gear: 'ski', name: 'DRUGA STRANA', run: 'gipfel2', from: -540, to: 20, gates: [] },
    { gear: 'ski', name: 'DRUGA STRANA', run: 'gipfel', from: 60, to: 115, gates: [110] },
    { gear: 'foot', name: 'TRČANJE', run: 'gipfel', from: 125, to: 180, gates: [180] },
    { gear: 'board', name: 'SKAKAONICE', run: 'gipfel', from: 195, to: 600, gates: [340, 590] },
    { gear: 'sled', name: 'U SILLIAN', run: 'gipfel', from: 615, to: 1015, gates: [800, 1010] },
  ] },
];

const STEP = 8, flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** Even points along corners, with the corners rounded. */
function smooth(pts, step = STEP) {
  for (let r = 0; r < 3; r++) { const out = [pts[0]]; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], at = (k) => ({ ...(k < 0.5 ? a : b), x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k }); if (i) out.push(at(0.25)); if (i < pts.length - 2) out.push(at(0.75)); } out.push(pts.at(-1)); pts = out; }
  const out = [pts[0]]; let left = step;
  for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], L = flat(a, b); let t = left; for (; t < L; t += step) out.push({ ...a, x: a.x + ((b.x - a.x) * t) / L, z: a.z + ((b.z - a.z) * t) / L }); left = t - L; }
  if (flat(out.at(-1), pts.at(-1)) > 1) out.push(pts.at(-1));
  return out;
}
/** Nearest place on a line of points, as { i, t, off }, looking only at some of it. */
export function nearest(line, x, z, from = 0, to = line.length) {
  let best = { i: 0, t: 0, off: Infinity };
  for (let i = Math.max(0, from); i < Math.min(line.length - 1, to); i++) {
    const a = line[i], b = line[i + 1], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / l2, 0, 1), off = Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
    if (off < best.off) best = { i, t, off };
  }
  return best;
}
const along = (line, { i, t }) => line[i].s + (line[i + 1].s - line[i].s) * t;

function build(d) {
  const area = areaById[d.area], pts = [], marks = [];
  d.legs.forEach((leg, n) => {
    if (leg.run) {
      const run = runById[leg.run], turns = leg.gates.map((v, i) => [v, leg.swing ? (i % 2 ? -1 : 1) * leg.swing * (i === leg.gates.length - 1 ? 0 : 1) : 0]);
      const side = (v) => { if (!leg.swing) return 0; if (v <= turns[0][0]) return turns[0][1] * smoothstep(leg.from - 1, turns[0][0], v); for (let i = 1; i < turns.length; i++) if (v <= turns[i][0]) { const [a, p] = turns[i - 1], [b, q] = turns[i]; return p + (q - p) * smoothstep(a, b, v); } return turns.at(-1)[1]; };
      for (let v = leg.from; v <= leg.to; v += 12) { const p = run.at(v, side(v)); pts.push({ x: p.x, z: p.z, leg: n, room: run.half(v) - 5 }); }
      for (const [v, s] of turns) { const p = run.at(v, s); marks.push({ leg: n, x: p.x, z: p.z, half: leg.swing ? 9 : Math.min(15, run.half(v) - 3) }); }
    } else {
      const world = leg.world ? leg.world.map(([x, z]) => ({ x, z })) : leg.via.map(([u, v]) => area.toWorld(u, v)), from = pts.at(-1), all = [from, ...world];
      let total = 0; const at = all.map((p, i) => (total += i ? flat(all[i - 1], p) : 0));
      for (const p of world) pts.push({ x: p.x, z: p.z, leg: n, room: leg.room || 7 });
      for (const k of leg.gates) { const s = k * total; let i = 1; while (at[i] < s - 1e-6) i++; const q = (s - at[i - 1]) / (at[i] - at[i - 1]), a = all[i - 1], b = all[i]; marks.push({ leg: n, x: a.x + (b.x - a.x) * q, z: a.z + (b.z - a.z) * q, half: 12 }); }
    }
  });
  const line = smooth(pts); let s = 0;
  line.forEach((p, i) => { if (i) s += flat(line[i - 1], p); p.s = s; });
  const gates = []; let from = 0;
  for (const m of marks) {
    const n = nearest(line, m.x, m.z, from, from + (d.reach || 90)), a = line[Math.max(0, n.i - 1)], b = line[Math.min(line.length - 1, n.i + 2)], x = line[n.i].x + (line[n.i + 1].x - line[n.i].x) * n.t, z = line[n.i].z + (line[n.i + 1].z - line[n.i].z) * n.t;
    gates.push({ x, z, yaw: Math.atan2(b.x - a.x, b.z - a.z), half: m.half, s: along(line, n), leg: m.leg, last: false }); from = n.i;
  }
  gates.at(-1).last = true;
  // What to ride from each gate on: the leg of the next one.
  gates.forEach((g, i) => { const leg = d.legs[gates[Math.min(gates.length - 1, i + 1)].leg]; g.gear = leg.gear; g.name = leg.name; });
  for (const p of line) p.gear = (gates.find((g) => g.s > p.s) ? d.legs[gates.find((g) => g.s > p.s).leg] : d.legs.at(-1)).gear;
  const cuts = d.cuts.map((id) => {
    const [a, half, ...c] = TRACKS[id], f = areaById[a || 'kronplatz'], p = smooth(c.map(([u, v]) => f.toWorld(u, v)), 6), n0 = nearest(line, p[0].x, p[0].z), n1 = nearest(line, p.at(-1).x, p.at(-1).z);
    let L = n0.off + n1.off; for (let i = 1; i < p.length; i++) L += flat(p[i - 1], p[i]);
    return { id, half, points: p, s0: along(line, n0), s1: along(line, n1), length: L };
  });
  const run = runById[d.legs[0].run], z0 = d.legs[0].from, length = s, saved = cuts.reduce((t, c) => t + Math.max(0, c.s1 - c.s0 - c.length), 0);
  return { id: d.id, name: d.name, mass: true, area, run, z0, first: d.legs[0], legs: d.legs, line, gates, cuts, length, least: (length - saved) / 46, medals: null, marker: { ...run.at(z0, -0.68), v: z0 } };
}
export const massCourses = LIST.map(build);
for (const c of massCourses) courseById[c.id] = c; // records and messages know them like any other race

/** The way one rider takes: the main line with the chosen shortcuts in it. */
export function wayOf(course, take = []) {
  let way = course.line;
  for (const c of course.cuts) if (take.includes(c.id)) {
    const inside = c.points.map((p, i) => ({ ...p, s: c.s0 + ((c.s1 - c.s0) * (i + 0.5)) / c.points.length, room: c.half - 1.6, cut: true, gear: course.line[nearest(course.line, p.x, p.z).i].gear }));
    way = [...way.filter((p) => p.s < c.s0 - 2), ...inside, ...way.filter((p) => p.s > c.s1 + 2)];
  }
  return way;
}
/** Follows somebody along the course; s is how far they have come. */
export class Tracker {
  constructor(course) { this.course = course; this.line = course.line; this.i = 0; this.s = 0; }
  update(x, z) {
    const { line } = this, n = nearest(line, x, z, this.i - 6, this.i + 32); let off = n.off, s = along(line, n);
    // On a shortcut the main line can be far away.
    for (const c of this.course.cuts) if (this.s > c.s0 - 120 && this.s < c.s1 + 20) { const q = nearest(c.points, x, z); if (q.off < off) { off = q.off; s = c.s0 + ((c.s1 - c.s0) * (q.i + q.t)) / (c.points.length - 1); } }
    if (off < 150) this.jump(s); else { const all = nearest(line, x, z, this.i); if (all.off < 60) this.jump(along(line, all)); }
    return this.s;
  }
  jump(s) { this.s = s; const { line } = this; let i = clamp(this.i, 0, line.length - 2); while (i > 0 && line[i].s > s) i--; while (i < line.length - 2 && line[i + 1].s < s) i++; this.i = i; }
}
/** Start place of a real player (rank from 0 among them) or of a bot (number from 0). */
export const playerSpot = (course, rank) => gridSpot(course, SLOTS[rank % SLOTS.length]);
export const botSpot = (course, n) => gridSpot(course, [...Array(FIELD).keys()].filter((s) => !SLOTS.includes(s)).concat([...SLOTS].reverse())[n]);

/** Wide gates have to be passed; whoever misses one is put back in front of it. */
export class MassRace extends Race {
  constructor(course, at) { super(course, at); this.tracker = new Tracker(course); }
  /** What to ride now: ski, board, foot or sled. */
  get gear() { return this.next ? this.course.gates[this.next - 1].gear : this.course.first.gear; }
  get part() { return this.next ? this.course.gates[this.next - 1].name : this.course.first.name; }
  miss(g) { this.events.push({ type: 'back', gate: g }); this.missed++; return false; }
  get total() { return this.time; }
  step(dt, p) { if (this.started && !this.done) { super.step(dt, p); this.tracker.update(p.pos.x, p.pos.z); } }
}
const PLACE = [500, 380, 290, 230, 190, 160, 140, 120, 110, 100];
export const massPay = (place) => { const money = PLACE[place - 1] ?? 60; return { money, xp: Math.round(money * 0.9) + 60 }; };
export const drop = (course) => getTerrainHeight(course.line[0].x, course.line[0].z) - getTerrainHeight(course.line.at(-1).x, course.line.at(-1).z);
