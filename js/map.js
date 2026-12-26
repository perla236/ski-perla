// The big map: drawn once for the radar too. Click a place and arrows on the snow lead there.
import * as THREE from '../vendor/three.module.js';
import { WORLD, runs, forestDensity, combedDist, getTerrainHeight, surfaceHeight, surfaceNormal, smoothstep, nearestRun, clamp, offPiste } from './world.js';
import { VALLEY, LAKE, WILDS } from './areas.js';
import { BOBS } from './bob.js';
import { TRACKS as BOB_TRACKS } from './bobline.js';
import { RINGS } from './lakepark.js';
import { PATHS, half, spot } from './avaline.js';
import { COLORS } from './avalanche.js';
import { BOARDS } from './relayrace.js';
import { buildings, stops, STREET } from './places.js';
import { markets } from './winter.js';
import { exits, targets } from './fly.js';
import { areas } from './world.js';
import { lifts, liftWord } from './lifts.js';
import { courses } from './races.js';
import { KIND } from './special.js';
import { massCourses } from './mass.js';
import { stands } from './craft.js';
import { garages } from './groom.js';
import { helps, clinics } from './firstaid.js';
import { plots } from './homes.js';
import { pubPlots } from './pubs.js';
import { stripOf } from './parks.js';
import { givers, NAMES } from './missions.js';
import { blocked, findRoute, peaks } from './route.js';

export const PX = 0.4; // map pixels per metre
const RUN = { green: '#2fd873', blue: '#3d7bff', red: '#ff3b47', black: '#15161c' };
const W = WORLD.halfW * 2, H = WORLD.maxZ - WORLD.minZ;

let drawn = null;
/** North side down, as the radar wants it: right is -x, up is +z. */
export function mapPicture() {
  if (drawn) return drawn;
  const c = drawn = document.createElement('canvas'); c.width = W * PX; c.height = H * PX;
  const g = c.getContext('2d'), u = (x) => (WORLD.halfW - x) * PX, v = (z) => (WORLD.maxZ - z) * PX;
  // Shaded relief and forest from a coarse grid, smoothed by stretching.
  const CELL = 50, nx = W / CELL, nz = H / CELL, small = document.createElement('canvas'); small.width = nx; small.height = nz;
  const s = small.getContext('2d'), img = s.createImageData(nx, nz), hs = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) hs.push(getTerrainHeight(WORLD.halfW - i * CELL, WORLD.maxZ - j * CELL));
  // Woods averaged with their neighbours, so the edges come out soft.
  const woods = []; for (let j = -1; j <= nz; j++) for (let i = -1; i <= nx; i++) woods.push(forestDensity(WORLD.halfW - (i + 0.5) * CELL, WORLD.maxZ - (j + 0.5) * CELL));
  const density = (i, j) => { let t = 0; for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) t += woods[(j + b) * (nx + 2) + i + a] * (a === 1 ? 2 : 1) * (b === 1 ? 2 : 1); return t / 16; };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * (nx + 1) + i, h = hs[k], light = clamp(0.5 + ((hs[k + 1] - h) * 0.8 + (h - hs[k + nx + 1]) * 0.6) / CELL, 0, 1), x = WORLD.halfW - (i + 0.5) * CELL, z = WORLD.maxZ - (j + 0.5) * CELL;
    const wood = combedDist(x, z) > 12 ? Math.min(0.8, density(i, j) * 1.1) * (1 - smoothstep(465, 560, h)) : 0, base = [176 + 72 * light, 194 + 56 * light, 220 + 34 * light], tree = [58, 104, 88];
    for (let q = 0; q < 3; q++) img.data[(j * nx + i) * 4 + q] = base[q] + (tree[q] * (0.7 + 0.6 * light) - base[q]) * wood;
    img.data[(j * nx + i) * 4 + 3] = 255;
  }
  s.putImageData(img, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(small, 0, 0, c.width, c.height);
  g.fillStyle = '#7fb6e6'; g.beginPath(); g.ellipse(u(LAKE.x), v(LAKE.z), LAKE.rx * PX, LAKE.rz * PX, 0, 0, 7); g.fill();
  g.lineJoin = g.lineCap = 'round';
  g.strokeStyle = '#ffffff'; g.lineWidth = 7; for (const [ax, az, bx, bz] of VALLEY) { g.beginPath(); g.moveTo(u(ax), v(az)); g.lineTo(u(bx), v(bz)); g.stroke(); }
  for (const [extra, pick] of [[4, () => '#ffffff'], [0, (r) => RUN[r.level]]]) for (const r of runs) {
    g.strokeStyle = pick(r); g.beginPath();
    for (let t = r.z0; t <= r.z1; t += 10) { const p = r.at(t); g.lineTo(u(p.x), v(p.z)); }
    g.lineWidth = 7 + extra; g.stroke();
  }
  g.strokeStyle = '#7d8798'; g.lineWidth = 5; g.beginPath(); g.moveTo(u(STREET.x0), v(STREET.z)); g.lineTo(u(STREET.x1), v(STREET.z)); g.stroke();
  g.fillStyle = '#6b3f2a';
  for (const b of buildings) { g.save(); g.translate(u(b.x), v(b.z)); g.rotate(b.yaw); g.fillRect((-b.w * PX) / 2, (-b.d * PX) / 2, b.w * PX, b.d * PX); g.restore(); }
  g.lineWidth = 2; g.setLineDash([6, 4]);
  for (const t of BOB_TRACKS) for (const [w, c] of [[3.4, '#2a5f8f'], [1.6, '#d8f1ff']]) { const was = g.lineWidth; g.lineWidth = w; g.strokeStyle = c; g.beginPath(); t.x.forEach((x, s) => { if (s % 6 === 0) g.lineTo(u(x), v(t.z[s])); }); g.stroke(); g.lineWidth = was; }
  for (const l of lifts) { g.strokeStyle = l.both ? '#7a3fd1' : '#20242e'; g.beginPath(); g.moveTo(u(l.a.x), v(l.a.z)); g.lineTo(u(l.b.x), v(l.b.z)); g.stroke(); }
  return c;
}

const ICON = { home: ['#7dff6b', 'house'], pub: ['#ffd23a', 'mug'], park: ['#ff4f9a', 'ramp'], shop: ['#19e0ff', '€'], food: ['#ff9d2e', 'cup'], clinic: ['#ff4b4b', '+'], lift: ['#f4f4f4', '↑'], race: ['#ff4f9a', 'flag'], 'race-sled': ['#b06bff', 'flag'], 'race-heli': ['#ffe28a', 'flag'], 'race-free': ['#7fd6a0', 'flag'], 'race-jump': ['#19e0ff', 'flag'], 'race-wing': ['#ff5a36', 'flag'], exit: ['#ff5a36', 'canopy'], target: ['#ffffff', 'target'], mass: ['#ffc531', 'flag'], rent: ['#b06bff', 'H'], rescue: ['#ffffff', '+'], job: ['#ffc531', '!'], cave: ['#c9b8ff', 'cave'], legend: ['#ff7a1a', 'ramp'], bell: ['#ffd84a', 'bell'], market: ['#ff5a4a', 'fir'], cat: ['#ff3b30', 'cat'], game: ['#7dff6b', 'stick'], wild: ['#d8b98c', 'paw'] };
/** Marker at the origin of a 2D context. */
export function drawIcon(g, kind) {
  const [color, sign] = ICON[kind];
  g.fillStyle = color; g.strokeStyle = '#0c0e1d'; g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, 7, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#0c0e1d';
  if (sign === 'cup') { g.fillRect(-3.5, -3, 5, 6); g.strokeRect(1.5, -1.6, 2, 3); }
  else if (sign === 'mug') { g.fillRect(-3.4, -3.6, 5, 7.4); g.strokeStyle = g.fillStyle; g.lineWidth = 1.3; g.strokeRect(1.6, -2, 2.4, 3.8); }
  else if (sign === 'house') { g.beginPath(); g.moveTo(-4.6, -0.4); g.lineTo(0, -4.6); g.lineTo(4.6, -0.4); g.fill(); g.fillRect(-3, -0.4, 6, 4); }
  else if (sign === 'ramp') { g.beginPath(); g.moveTo(-5, 3.4); g.quadraticCurveTo(2, 3, 4, -4); g.lineTo(4, 3.4); g.fill(); }
  else if (sign === 'canopy') { g.beginPath(); g.arc(0, -0.6, 4.4, Math.PI, 0); g.quadraticCurveTo(0, -2.6, -4.4, -0.6); g.fill(); g.lineWidth = 1; g.beginPath(); for (const x of [-4, 0, 4]) { g.moveTo(x, -0.8); g.lineTo(0, 4.2); } g.stroke(); }
  else if (sign === 'target') { for (const [r, c] of [[4.8, '#d8202f'], [3, '#ffffff'], [1.5, '#d8202f']]) { g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); } }
  else if (sign === 'cave') { g.beginPath(); g.moveTo(-3.6, 3.6); g.lineTo(-3.6, 0); g.arc(0, 0, 3.6, Math.PI, 0); g.lineTo(3.6, 3.6); g.fill(); }
  else if (sign === 'bell') { g.beginPath(); g.moveTo(-3.8, 2.4); g.quadraticCurveTo(-2.4, 1, -2.2, -1.4); g.quadraticCurveTo(0, -5.4, 2.2, -1.4); g.quadraticCurveTo(2.4, 1, 3.8, 2.4); g.fill(); g.beginPath(); g.arc(0, 3.3, 1.2, 0, 7); g.fill(); }
  else if (sign === 'fir') { for (const [y, w] of [[-4.8, 2.4], [-2.6, 3.4], [-0.2, 4.4]]) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 3.6); g.lineTo(-w, y + 3.6); g.fill(); } g.fillRect(-0.8, 3, 1.6, 2); }
  else if (sign === 'cat') { g.fillRect(-1.8, -4.4, 4, 3.4); g.fillRect(-3.4, -1.2, 6.4, 2); g.beginPath(); g.roundRect(-4.4, 1.2, 8.4, 2.8, 1.4); g.fill(); g.fillRect(4.2, -0.6, 1.2, 4.4); }
  else if (sign === 'stick') { g.lineWidth = 1.7; g.lineCap = 'round'; g.beginPath(); g.moveTo(3.4, -4.6); g.lineTo(-0.8, 3); g.lineTo(-4, 3); g.stroke(); g.beginPath(); g.ellipse(2.8, 3.2, 1.7, 1, 0, 0, 7); g.fill(); }
  else if (sign === 'paw') { g.beginPath(); g.ellipse(0, 1.9, 2.6, 2.1, 0, 0, 7); g.fill(); for (const [x, y] of [[-3.3, -0.6], [-1.2, -2.7], [1.2, -2.7], [3.3, -0.6]]) { g.beginPath(); g.ellipse(x, y, 1, 1.4, 0, 0, 7); g.fill(); } }
  else if (sign === 'flag') { g.fillRect(-3, -4, 1.4, 8); g.beginPath(); g.moveTo(-2, -4); g.lineTo(4, -1.8); g.lineTo(-2, 0.4); g.fill(); }
  else { g.font = 'bold 11px Verdana, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(sign, 0, 0.5); }
}
export const places = [
  ...[...stops, ...stands, ...helps].map((s) => ({ x: s.x, z: s.z, kind: s.kind, name: s.name })),
  ...plots.map((p) => ({ x: p.door.x, z: p.door.z, kind: 'home', name: `Koliba, ${p.mountain}` })), ...pubPlots.map((p) => ({ x: p.door.x, z: p.door.z, kind: 'pub', name: `Birtija na prodaju ili tvoja, ${p.mountain}` })), ...plots.map((p) => ({ x: stripOf(p.area).gate.x, z: stripOf(p.area).gate.z, kind: 'park', name: `Snowpark kraj kolibe, ${p.mountain}` })),
  ...lifts.flatMap((l) => [{ x: l.load.x, z: l.load.z, kind: 'lift', name: `${liftWord(l, 1)} ${l.name}` }, ...(l.back ? [{ x: l.back.load.x, z: l.back.load.z, kind: 'lift', name: `Gondola ${l.name}` }] : [])]),
  ...courses.map((c) => ({ x: c.marker.x, z: c.marker.z, kind: c.kind ? 'race-' + c.kind : 'race', name: c.kind ? `${c.name}, ${KIND[c.kind].name.toLowerCase()}` : c.name })),
  ...massCourses.map((c) => ({ x: c.marker.x, z: c.marker.z, kind: 'mass', name: c.name })),
  ...exits.map((e) => ({ x: e.at(-70, 0).x, z: e.at(-70, 0).z, kind: 'exit', name: `Skok s litice, ${e.mountain}` })), ...targets.map((t) => ({ x: t.x, z: t.z, kind: 'target', name: `Meta za padobrance, ${areas[t.n].name}` })),
  ...markets.map((m) => ({ x: m.arch.x, z: m.arch.z, kind: 'market', name: `Božićni sajam, ${m.mountain}` })),
  ...[...RINGS, ...BOARDS, ...BOBS.filter((o) => !o.low)].map((o) => ({ x: o.x, z: o.z, kind: 'game', name: o.name })),
  ...garages.map((g) => ({ x: g.ring.x, z: g.ring.z, kind: 'cat', name: `Garaža ratraka, ${g.area.name}` })),
  ...givers.map((g) => ({ x: g.x, z: g.z, kind: 'job', name: `${g.name}, ${NAMES[g.kind]}` })),
];
export const metres = (d) => (d >= 995 ? `${(d / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(d / 10) * 10} m`);

/** The chosen goal and the way there. */
export class Guide {
  constructor(scene) {
    const shape = new THREE.Shape([[0, 1.5], [1.25, 0], [1.25, -0.95], [0, 0.55], [-1.25, -0.95], [-1.25, 0]].map(([x, y]) => new THREE.Vector2(x, y)));
    this.mesh = new THREE.InstancedMesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).rotateY(Math.PI), new THREE.MeshBasicMaterial({ color: 0xffb300, side: THREE.DoubleSide, transparent: true, opacity: 0.92, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 16);
    this.mesh.frustumCulled = false; this.mesh.visible = false; scene?.add(this.mesh);
    this.goal = null; this.route = null; this.wait = 0; this.flow = 0; this.by = 'ski';
  }
  set(goal) { this.goal = goal; this.route = null; this.wait = 0; this.mesh.visible = false; }
  /** Returns 'there' on arrival. */
  update(dt, p, { riding = false, hidden = false, by = 'ski' } = {}) {
    if (by !== this.by) { this.by = by; this.route = null; this.wait = 0; } // other ways lead there now
    if (!this.goal) return '';
    this.wait -= dt; this.flow = (this.flow + dt * 5) % 9;
    const left = Math.hypot(this.goal.x - p.x, this.goal.z - p.z);
    if (left < 14 && !riding) { this.set(null); return 'there'; }
    if (riding) { this.mesh.visible = false; this.route = null; this.wait = 0.3; return ''; }
    const at = this.route && this.along(p);
    // Setting off beside a house, a snowmobile may come round its other side.
    const shut = at && this.by === 'sled' && !at.leg && this.wait <= 0 && (this.wait = 1.5) && blocked(p, this.route.points[1]);
    if (shut || ((!at || at.off > 40) && this.wait <= 0)) { this.find(p); this.wait = 1.5; }
    this.draw(p, hidden);
    return '';
  }
  /** The way from here, at once. */
  find(p) { this.route = findRoute(p, this.goal, this.by); this.leg = 0; }
  /** Closest spot on the part of the way right ahead. */
  along(p) {
    const { points } = this.route; let best = { off: Infinity, leg: 0, t: 0 }, walked = 0;
    for (let i = this.leg; i < points.length - 1 && (i < this.leg + 3 || walked < 220); i++) {
      const a = points[i], b = points[i + 1], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1, t = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / l2, 0, 1), off = Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t);
      if (off < best.off) best = { off, leg: i, t };
      if (b.lift) break; // from there it goes up
      walked += Math.sqrt(l2);
    }
    this.leg = best.leg; return best;
  }
  draw(p, hidden) {
    this.mesh.visible = !hidden && !!this.route;
    if (!this.mesh.visible) return;
    const { points } = this.route, at = this.along(p), N = new THREE.Vector3(), F = new THREE.Vector3(), R = new THREE.Vector3(), M = new THREE.Matrix4();
    let n = 0, next = 14 - this.flow + 0, gone = -at.t * Math.hypot(points[at.leg + 1].x - points[at.leg].x, points[at.leg + 1].z - points[at.leg].z);
    for (let i = at.leg; i < points.length - 1 && n < 16; i++) {
      const a = points[i], b = points[i + 1], L = Math.hypot(b.x - a.x, b.z - a.z);
      for (; next < gone + L && n < 16; next += 9) {
        const t = (next - gone) / L, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
        surfaceNormal(x, z, N); F.set((b.x - a.x) / L, 0, (b.z - a.z) / L); F.addScaledVector(N, -F.dot(N)).normalize(); R.crossVectors(N, F);
        M.makeBasis(R.multiplyScalar(1.15), N, F.multiplyScalar(2.1)).setPosition(x + N.x * 0.14, surfaceHeight(x, z) + 0.14, z + N.z * 0.14);
        this.mesh.setMatrixAt(n++, M);
      }
      gone += L;
      if (b.lift) break;
    }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true;
  }
  text(p) {
    if (!this.goal) return '';
    const lift = this.route?.points.slice(this.leg).find((q) => q.lift)?.lift;
    return `Cilj: ${this.goal.name} · ${metres(Math.hypot(this.goal.x - p.x, this.goal.z - p.z))}${lift ? `\n${liftWord(lift)} ${lift.name}` : ''}`;
  }
}

const $ = (id) => document.getElementById(id);
/** Full-screen map. ctx: { guide, me() -> { x, z, yaw }, friends() -> [{ x, z, name }], marks() the same, noTaxi(goal) -> why not or '', callTaxi(goal) -> what is wrong or '', toggled(open) } */
export class BigMap {
  constructor(ctx) {
    Object.assign(this, ctx); this.open = false; this.canvas = $('mapView'); this.g = this.canvas.getContext('2d'); this.fingers = new Map();
    const c = this.canvas, at = (e) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    c.addEventListener('pointerdown', (e) => { try { c.setPointerCapture(e.pointerId); } catch { /* gone already */ } this.fingers.set(e.pointerId, at(e)); if (this.fingers.size === 1) this.moved = 0; });
    c.addEventListener('pointermove', (e) => {
      const was = this.fingers.get(e.pointerId); if (!was) return;
      const now = at(e), others = [...this.fingers].filter(([id]) => id !== e.pointerId).map(([, q]) => q);
      if (others.length) { const o = others[0], k = Math.hypot(now[0] - o[0], now[1] - o[1]) / Math.max(20, Math.hypot(was[0] - o[0], was[1] - o[1])); this.zoom(k, (now[0] + o[0]) / 2, (now[1] + o[1]) / 2); this.moved = 99; }
      else { this.x -= (now[0] - was[0]) / this.scale; this.z -= (now[1] - was[1]) / this.scale; this.moved += Math.hypot(now[0] - was[0], now[1] - was[1]); }
      this.fingers.set(e.pointerId, now); this.keep(); this.draw();
    });
    const up = (e) => { const had = this.fingers.delete(e.pointerId); if (had && e.type === 'pointerup' && this.moved < 7) this.pick(...at(e)); };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom(Math.exp(-e.deltaY * 0.0015), ...at(e)); }, { passive: false });
    $('mapIn').addEventListener('click', () => this.zoom(1.5)); $('mapOut').addEventListener('click', () => this.zoom(1 / 1.5));
    $('mapClear').addEventListener('click', () => { this.guide.set(null); this.draw(); });
    $('mapTaxi').addEventListener('click', () => this.taxi());
    $('mapHelp').addEventListener('click', () => this.help());
    $('mapClose').addEventListener('click', () => this.show(false));
    addEventListener('resize', () => { if (this.open) this.draw(); });
    addEventListener('keydown', (e) => { if (this.open && ['Escape', 'KeyK'].includes(e.code) && !e.repeat) { e.preventDefault(); e.stopImmediatePropagation(); this.show(false); } if (this.open && ['KeyV', 'Enter'].includes(e.code) && !e.repeat && !/BUTTON/.test(e.target.tagName)) { e.preventDefault(); e.stopImmediatePropagation(); this.taxi(); } }, true);
  }
  show(open) {
    if (open === this.open) return;
    this.open = open; $('map').hidden = !open; this.fingers.clear(); this.toggled(open);
    if (!open) return;
    const p = this.me(), w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    this.least = Math.min(w / W, h / H); this.scale = Math.max(this.least, Math.min(w, h) / 3600); this.x = p.x; this.z = p.z; this.keep(); this.draw();
  }
  /** Arrows to the closest place that patches you up and gives you work. */
  help() {
    const me = this.me(), s = [...helps, ...clinics()].reduce((a, b) => (Math.hypot(a.x - me.x, a.z - me.z) < Math.hypot(b.x - me.x, b.z - me.z) ? a : b));
    this.guide.set({ x: s.x, z: s.z, name: s.name }); this.guide.find(me); this.x = (s.x + me.x) / 2; this.z = (s.z + me.z) / 2; this.keep(); this.draw();
  }
  taxi() { const { goal } = this.guide, no = goal ? this.callTaxi(goal) : 'Prvo klikni kamo taxi da te odvede.'; if (no) $('mapNote').textContent = no; else this.show(false); }
  zoom(k, px = this.canvas.clientWidth / 2, py = this.canvas.clientHeight / 2) {
    const old = this.scale, w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    this.scale = clamp(old * k, this.least, 1.6);
    this.x += (px - w / 2) * (1 / old - 1 / this.scale); this.z += (py - h / 2) * (1 / old - 1 / this.scale); this.keep(); this.draw();
  }
  keep() {
    const w = this.canvas.clientWidth / 2 / this.scale, h = this.canvas.clientHeight / 2 / this.scale;
    this.x = w > W / 2 ? 0 : clamp(this.x, -WORLD.halfW + w, WORLD.halfW - w); this.z = h > H / 2 ? (WORLD.minZ + WORLD.maxZ) / 2 : clamp(this.z, WORLD.minZ + h, WORLD.maxZ - h);
  }
  screen(o) { return [this.canvas.clientWidth / 2 + (o.x - this.x) * this.scale, this.canvas.clientHeight / 2 + (o.z - this.z) * this.scale]; }
  pick(px, py) {
    const far = (o) => { const s = this.screen(o); return Math.hypot(s[0] - px, s[1] - py); };
    const goal = this.guide.goal;
    if (goal && far(goal) < 14) { this.guide.set(null); this.draw(); return; }
    const near = [...this.friends(), ...this.marks(), ...places].map((o) => [far(o), o]).filter(([d]) => d < 17).sort((a, b) => a[0] - b[0])[0]?.[1];
    const x = this.x + (px - this.canvas.clientWidth / 2) / this.scale, z = this.z + (py - this.canvas.clientHeight / 2) / this.scale;
    if (near) this.guide.set({ x: near.x, z: near.z, name: near.name });
    else {
      if (Math.abs(x) > WORLD.halfW - 20 || z < WORLD.backZ || z > WORLD.maxZ - 20) return;
      const r = nearestRun(x, z), wild = WILDS.find((w) => x > w.x0 && x < w.x1 && z > w.z0 && z < w.z1);
      this.guide.set({ x, z, name: r.dist < 12 / this.scale ? r.run.name : offPiste(x, z) > 40 && wild ? wild.name : 'oznaka' });
    }
    // Shown at once, before the way is followed.
    this.guide.find(this.me()); this.draw();
  }
  draw() {
    const c = this.canvas, d = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight, { g, scale } = this;
    if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
    g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = '#8ea6c4'; g.fillRect(0, 0, w, h);
    // The picture has the radar's orientation; here Kronplatz is on top, so it goes in turned around.
    const [x0, y0] = this.screen({ x: WORLD.halfW, z: WORLD.maxZ });
    g.save(); g.translate(x0, y0); g.rotate(Math.PI); g.scale(scale / PX, scale / PX); g.drawImage(mapPicture(), 0, 0); g.restore();
    const text = (o, dy, s, size, color = '#fff') => { let [x, y] = this.screen(o); if (x < -80 || y < -20 || x > w + 80 || y > h + 20) return; g.font = `${size}px Impact, 'Arial Narrow', sans-serif`; const half = g.measureText(s).width / 2 + 6; x = clamp(x, half, w - half); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = 'rgba(12,14,29,.85)'; g.strokeText(s, x, y + dy); g.fillStyle = color; g.fillText(s, x, y + dy); };
    // Avalanche slopes, coloured by how dangerous they are today
    const levels = this.danger(), css = (l) => `#${COLORS[l].toString(16).padStart(6, '0')}`;
    for (const p of PATHS) { const l = levels[areas.findIndex((a) => a.id === p.area)]; g.beginPath(); for (const e of [1, -1]) for (let i = 0; i <= 8; i++) { const s = p.L * (e > 0 ? i : 8 - i) / 8; g.lineTo(...this.screen(spot(p, s, e * half(p, s)))); } g.closePath(); g.globalAlpha = 0.5; g.fillStyle = css(l); g.fill(); g.globalAlpha = 1; g.strokeStyle = css(l); g.lineWidth = 1.5; g.stroke(); }
    const { route, goal } = this.guide;
    if (route) {
      g.lineJoin = g.lineCap = 'round';
      for (const [width, color] of [[7, '#0c0e1d'], [4, '#ffb300']]) { g.strokeStyle = color; g.lineWidth = width; g.beginPath(); for (const p of route.points) g.lineTo(...this.screen(p)); g.stroke(); }
    }
    const wide = scale > 0.27;
    if (wide) for (const r of runs) { const p = r.at((r.z0 * 0.55 + r.z1 * 0.45)); text(p, 0, r.name, 12, r.level === 'black' ? '#d9deea' : r.level === 'red' ? '#ffb3b8' : r.level === 'blue' ? '#bcd0ff' : '#b6ffd3'); }
    for (const p of places) {
      if (!wide && p.kind !== 'lift' && !p.kind.startsWith('race') && p.kind !== 'mass' && p.kind !== 'job' && scale < 0.16) continue;
      const [x, y] = this.screen(p); if (x < -20 || y < -20 || x > w + 20 || y > h + 20) continue;
      g.save(); g.translate(x, y); if (scale < 0.16) g.scale(0.7, 0.7); drawIcon(g, p.kind); g.restore();
      if (scale > 0.5) text(p, 15, p.name.toUpperCase(), 11);
    }
    for (const p of WILDS) text({ x: (Math.max(p.x0, -3000) + Math.min(p.x1, 3000)) / 2, z: (p.z0 + p.z1) / 2 }, 0, p.name, 14, '#c8f5dc');
    for (const p of PATHS) { const l = levels[areas.findIndex((a) => a.id === p.area)], o = spot(p, p.L * 0.45), [x, y] = this.screen(o), r = scale < 0.16 ? 6.5 : 9; g.fillStyle = css(l); g.strokeStyle = '#0c0e1d'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y - r * 1.25); g.lineTo(x + r * 1.25, y); g.lineTo(x, y + r * 1.25); g.lineTo(x - r * 1.25, y); g.closePath(); g.fill(); g.stroke(); g.fillStyle = l > 3 ? '#fff' : '#0c0e1d'; g.font = `${Math.round(r * 1.35)}px Impact, 'Arial Narrow', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(l), x, y + 0.5); if (scale > 0.4) text(o, 20, p.name, 11, '#ffe08a'); }
    for (const p of peaks) text(p, -16, p.name, 20);
    text({ x: -40, z: 1500 }, 0, 'SELO', 14); text(LAKE, 0, 'JEZERO', 13, '#dff1ff');
    const pin = (o, color, r) => { const [x, y] = this.screen(o); g.fillStyle = color; g.strokeStyle = '#0c0e1d'; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); };
    for (const f of this.friends()) { pin(f, '#ffc531', 6); text(f, -15, f.name, 13, '#ffe08a'); }
    for (const f of this.marks()) { pin(f, f.event ? '#7dff6b' : '#b06bff', 7); text(f, -15, f.name, 13, f.event ? '#d6ffce' : '#e2ccff'); }
    if (goal) { pin(goal, '#ff2e88', 8); text(goal, 19, goal.name, 14, '#ffd0e4'); }
    const m = this.me(), [x, y] = this.screen(m);
    g.save(); g.translate(x, y); g.rotate(-m.yaw + Math.PI); g.fillStyle = '#fff'; g.strokeStyle = '#0c0e1d'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -12); g.lineTo(8.5, 9); g.lineTo(0, 4.5); g.lineTo(-8.5, 9); g.closePath(); g.stroke(); g.fill(); g.restore();
    $('mapClear').hidden = !goal; $('mapTaxi').disabled = !goal || !!this.noTaxi(goal); $('mapTaxi').title = this.noTaxi(goal);
    $('mapNote').textContent = !goal ? 'Dodirni mjesto na karti i strelice na snijegu vode do njega. Heli taxi te može odvesti besplatno. Broj u rombu je opasnost od lavina, od 1 do 5.' : `${goal.name}: ${metres(Math.hypot(goal.x - m.x, goal.z - m.z))} zračno, oko ${Math.max(1, Math.round((route?.time || 0) / 60))} min${route?.lifts.length ? ` · ${[...new Set(route.lifts.map((l) => l.name))].join(', ')}` : ''}`;
  }
}
