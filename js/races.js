// Races: neon gates down a run, against the clock and against friends. The rules need no scene;
// RaceView draws the gates and the start markers.
import * as THREE from '../vendor/three.module.js';
import { runById, kickers, getTerrainHeight, features } from './world.js';
import { Label } from './labels.js';
import { KIND, special } from './special.js';

export const PENALTY = 2;   // seconds for a missed gate
export const HALF = 5.5;    // half the width of a gate
// gold, silver and bronze in seconds
const LIST = [
  ['panorama', 'PANORAMA SLALOM', 'panorama', -1320, -110, 78, 0.42, [70, 82, 105]],
  ['sylvester', 'SYLVESTER SPUST', 'sylvester', -1320, 1250, 165, 0.45, [110, 125, 155]],
  ['herrnegg', 'HERRNEGG SUPER-G', 'herrnegg', -1320, -70, 105, 0.5, [60, 70, 90]],
  ['graziani', 'GRAZIANI MARATON', 'graziani', -1320, 1250, 140, 0.45, [120, 138, 170]],
  ['erta', 'ERTA SLALOM', 'erta', -610, 0, 48, 0.5, [36, 43, 56]],
  ['lorenzi', 'LORENZI SPRINT', 'lorenzi', 165, 740, 62, 0.45, [38, 45, 58]],
  ['olimpik', 'OLIMPIK SLALOM', 'olimpik', -900, -40, 48, 0.5, [42, 50, 64]],
  ['skocine', 'SKOČINE SPUST', 'skocine2', -900, 940, 120, 0.45, [98, 112, 142]],
  ['poljice', 'POLJICE SUPER-G', 'poljice', -900, 940, 100, 0.45, [80, 92, 115]],
  ['zvoh', 'ZVOH SPUST', 'zvoh', -900, 940, 130, 0.45, [80, 92, 115]],
  ['gospinca', 'GOSPINCA SLALOM', 'gospinca', -900, 300, 70, 0.45, [54, 62, 80]],
  ['graben', 'ŽAGARJEV MARATON', 'graben', -900, 940, 120, 0.4, [100, 114, 142]],
  ['carnia', 'CARNIA MARATON', 'carnia', -1290, 1290, 150, 0.42, [118, 136, 172]],
  ['fis', 'FIS SUPER-G', 'fis', -1290, 500, 105, 0.45, [108, 124, 156]],
  ['trogkofel', 'TROGKOFEL SPUST', 'trogkofel', -1290, 290, 120, 0.4, [69, 80, 106]],
  ['gipfel', 'THURNTALER SLALOM', 'gipfel', -990, 380, 62, 0.45, [62, 71, 90]],
  ['talabfahrt', 'SILLIAN SPUST', 'talabfahrt', -990, 960, 130, 0.45, [74, 86, 112]],
  ['peres', 'PERES SLALOM', 'peres', 30, 770, 52, 0.45, [72, 84, 106]],
  ['trnovo', 'TRNOVO SUPER-G', 'trnovo', -900, 940, 95, 0.45, [84, 97, 122]],
  ['krzisce', 'KRŽIŠČE SPUST', 'krzisce', -900, 940, 125, 0.42, [110, 127, 160]],
  ['orlove', 'ORLOVE GLAVE SLALOM', 'orlove', -900, 270, 58, 0.4, [96, 111, 142]],
  ['leitern', 'LEITERN MARATON', 'leitern', -1290, 1290, 140, 0.45, [108, 125, 158]],
  ['thurntaler', 'THURNTALER SUPER-G', 'thurntaler', -990, 130, 90, 0.45, [48, 56, 71]],
];
const onRun = (run, v, side) => ({ ...run.at(v, side), v });

const downhill = LIST.map(([id, name, runId, z0, z1, gap, swing, medals]) => {
  const run = runById[runId], n = Math.round((z1 - z0) / gap), gates = [];
  let side = 1;
  for (let i = 1; i <= n; i++) {
    const z = z0 + ((z1 - z0) * i) / n, last = i === n;
    let g = onRun(run, z, last ? 0 : side * swing);
    // Not in the way of a jump: move over to the other side.
    if (!last && features.some((f) => f.up !== undefined && f.kind !== 'pipe' && (() => { const c = f.toWorld(f.L / 2, 0), dx = c.x - g.x, dz = c.z - g.z; return Math.abs(dx * Math.sin(g.yaw) + dz * Math.cos(g.yaw)) < f.L / 2 + 9 && Math.abs(dx * Math.cos(g.yaw) - dz * Math.sin(g.yaw)) < f.W / 2 + HALF; })())) { side = -side; g = onRun(run, z, side * swing); }
    gates.push({ ...g, half: last ? 9 : HALF, last });
    side = -side;
  }
  let length = 0, from = onRun(run, z0, 0);
  for (const g of gates) { length += Math.hypot(g.x - from.x, g.z - from.z, getTerrainHeight(g.x, g.z) - getTerrainHeight(from.x, from.z)); from = g; }
  return { id, name, run, z0, gates, medals, length, least: length / 46, marker: onRun(run, z0, 0.62), along: run.v.bind(run) };
});
export const courses = [...downhill, ...special];
export const courseById = Object.fromEntries(courses.map((c) => [c.id, c]));
export const medal = (c, t) => ['zlato', 'srebro', 'bronca'][c.medals.findIndex((m) => t <= m)] || '';
export const clockText = (t) => { const c = Math.round(t * 100), m = Math.floor(c / 6000); return `${m}:${String(Math.floor(c / 100) % 60).padStart(2, '0')}.${String(c % 100).padStart(2, '0')}`; };

/** Place on the start line. Slots go left and right of the middle, then a second row. */
export function gridSpot(c, slot) {
  if (c.start) { // side by side, wider apart with an engine
    const [gap, each] = { sled: [3.6, 6], heli: [22, 2] }[c.kind] || [2.2, 7], k = slot % each, row = Math.floor(slot / each), off = Math.ceil(k / 2) * (k % 2 ? 1 : -1) * gap, back = 3 + row * (c.kind === 'heli' ? 22 : c.kind === 'sled' ? 6 : 3), { x, z, y, yaw } = c.start;
    return { x: x - Math.sin(yaw) * back + Math.cos(yaw) * off, z: z - Math.cos(yaw) * back - Math.sin(yaw) * off, y, yaw };
  }
  const perRow = Math.max(1, Math.floor((c.run.half(c.z0) * 1.3) / 2.2)), k = slot % perRow, row = Math.floor(slot / perRow);
  const s = onRun(c.run, c.z0 - 3 - row * 3, 0), off = Math.ceil(k / 2) * (k % 2 ? 1 : -1) * 2.2;
  const yaw = c.run.area.yaw;
  return { x: s.x + off * Math.cos(yaw), z: s.z - off * Math.sin(yaw), yaw: s.yaw };
}

export class Race {
  /** at: shared clock time of the start */
  constructor(course, at) { Object.assign(this, { course, at, next: 0, missed: 0, time: 0, started: false, done: false, events: [] }); }
  get total() { return this.time + this.missed * PENALTY; }
  get gate() { return this.course.gates[this.next]; }

  /** A gate was passed on the wrong side. True when the race goes on anyway. */
  miss() { this.missed++; return true; }
  step(dt, p) {
    if (!this.started || this.done) return;
    this.time += dt;
    for (let g = this.gate; g; g = this.gate) {
      const dx = p.pos.x - g.x, dz = p.pos.z - g.z, s = dx * Math.sin(g.yaw) + dz * Math.cos(g.yaw);
      if (s < 0) return;
      const w = Math.abs(dx * Math.cos(g.yaw) - dz * Math.sin(g.yaw)), hit = g.y === undefined ? w <= g.half && (!g.air || p.mode === 'air' || p.mode === 'crash') : Math.hypot(w, p.pos.y + 1 - g.y) <= g.half;
      if (this.course.start && !hit && w > 70) return; // still on the way round to it
      if (!hit && !this.miss(g)) return;
      this.next++;
      this.events.push({ type: hit ? 'gate' : 'miss', gate: this.next });
    }
    this.done = true; this.events.push({ type: 'done' });
  }
}

const PINK = 0xff2e88, CYAN = 0x19e0ff, GOLD = 0xffc531;
export function neonGate() {
  const g = new THREE.Group(), glow = new THREE.MeshBasicMaterial({ color: PINK }), sheet = new THREE.MeshBasicMaterial({ color: PINK, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false });
  const posts = [-1, 1].map(() => new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 7, 8), glow));
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1, 0.3, 0.3), glow), veil = new THREE.Mesh(new THREE.PlaneGeometry(1, 5), sheet);
  g.add(...posts, bar, veil); g.visible = false;
  return { g, set(gate, color, faint) {
    const y = getTerrainHeight(gate.x, gate.z), top = y + 5.4;
    g.visible = true; glow.color.setHex(color); sheet.color.setHex(color); sheet.opacity = faint ? 0.06 : 0.2;
    g.position.set(gate.x, y, gate.z); g.rotation.y = gate.yaw;
    posts.forEach((p, i) => { const s = i ? 1 : -1; p.position.set(s * gate.half, top - y - 3.5, 0); });
    bar.position.y = top - y; bar.scale.x = gate.half * 2; veil.position.y = 2.6; veil.scale.x = gate.half * 2;
  } };
}
/** The same for the air: a ring to fly through. */
export function neonRing() {
  const g = new THREE.Group(), glow = new THREE.MeshBasicMaterial({ color: PINK }), sheet = new THREE.MeshBasicMaterial({ color: PINK, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false });
  g.add(new THREE.Mesh(new THREE.TorusGeometry(1, 0.045, 10, 48), glow), new THREE.Mesh(new THREE.CircleGeometry(1, 40), sheet)); g.visible = false;
  return { g, set(gate, color, faint) { g.visible = true; glow.color.setHex(color); sheet.color.setHex(color); sheet.opacity = faint ? 0.04 : 0.14; g.position.set(gate.x, gate.y, gate.z); g.rotation.y = gate.yaw; g.scale.setScalar(gate.half); } };
}

export class RaceView {
  constructor(scene, list = courses) {
    this.gates = [neonGate(), neonGate(), neonGate()]; this.rings = [neonRing(), neonRing(), neonRing()]; scene.add(...this.gates.map((g) => g.g), ...this.rings.map((g) => g.g));
    const ring = new THREE.CylinderGeometry(2.4, 2.4, 1.6, 24, 1, true), mat = new THREE.MeshBasicMaterial({ color: PINK, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false });
    const wide = mat.clone(); wide.color.setHex(GOLD); const other = Object.fromEntries(Object.entries(KIND).map(([k, { color }]) => { const m = mat.clone(); m.color.setHex(color); return [k, m]; }));
    this.markers = list.map((c) => {
      const m = new THREE.Mesh(ring, c.mass ? wide : other[c.kind] || mat), y = getTerrainHeight(c.marker.x, c.marker.z), label = new Label(scene);
      m.position.set(c.marker.x, y + 0.4, c.marker.z); scene.add(m); label.set(c.name);
      return { m, label, c, y };
    });
    this.time = 0; this.sign = new Label(scene);
    // Arrows over the way into a shortcut.
    const arrow = new THREE.ShapeGeometry(new THREE.Shape([[0, -1.5], [1.5, 0.1], [0.55, 0.1], [0.55, 1.5], [-0.55, 1.5], [-0.55, 0.1], [-1.5, 0.1]].map(([x, y]) => new THREE.Vector2(x, y))));
    this.cuts = [0, 1].map(() => { const m = new THREE.Mesh(arrow, new THREE.MeshBasicMaterial({ color: CYAN, side: THREE.DoubleSide })), label = new Label(scene); m.visible = false; scene.add(m); return { m, label }; });
  }
  update(dt, race, cam) {
    this.time += dt;
    for (const { m, label, c, y } of this.markers) {
      const d = Math.hypot(m.position.x - cam.x, m.position.z - cam.z);
      m.visible = !race && d < 500; m.scale.setScalar(1 + Math.sin(this.time * 3) * 0.06);
      if (m.visible && d < 160) label.at(c.marker.x, y + 2.4, c.marker.z, cam, 1.4); else label.hide();
    }
    const next = race && !race.done && race.course.mass && race.gate, was = next && race.gear;
    if (next && (next.last || next.gear !== was)) { this.sign.set(next.last ? 'CILJ' : { ski: 'SKIJE', board: 'SNOWBOARD', foot: 'TRČANJE', sled: 'SANJKE' }[next.gear]); this.sign.at(next.x, getTerrainHeight(next.x, next.z) + 6.2, next.z, cam, 1.6); } else this.sign.hide();
    this.cuts.forEach(({ m, label }, i) => {
      const c = next && race.course.cuts[i], q = c && c.points[2]; m.visible = !!c && Math.hypot(q.x - cam.x, q.z - cam.z) < 420;
      if (!m.visible) { label.hide(); return; }
      const y = getTerrainHeight(q.x, q.z), a = c.points[0]; m.position.set(q.x, y + 4.6 + Math.sin(this.time * 5) * 0.3, q.z); m.rotation.y = Math.atan2(q.x - a.x, q.z - a.z); label.set('PREČAC'); label.at(q.x, y + 6.3, q.z, cam, 1.3);
    });
    this.gates.forEach((g, i) => {
      const gate = race && !race.done && race.course.gates[race.next + i];
      g.g.visible = this.rings[i].g.visible = false; if (gate) (gate.y === undefined ? g : this.rings[i]).set(gate, gate.last ? GOLD : i ? CYAN : PINK, i > 0);
    });
  }
}
/** Course whose start marker is at this spot. */
export const courseAt = (x, z) => courses.find((c) => Math.hypot(x - c.marker.x, z - c.marker.z) < 4) || null;
