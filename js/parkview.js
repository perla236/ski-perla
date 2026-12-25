// The snowparks by the cabins, drawn: gate, pieces and what else their owners bought.
import * as THREE from '../vendor/three.module.js';
import { STRIP, STRIPS, getTerrainHeight } from './world.js';
import { laid, merge, pillow, shapeFeature } from './scenery.js';
import { still, stills } from './fast.js';
import { painted, glow, snowMaterial, METAL, SNOW, WOOD } from './surfaces.js';
import { car } from './cars.js';
import { textPlane } from './buildings.js';
import { LAMPS, pieceOf, spot } from './parks.js';
import { TINTS } from './parksave.js';

const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), cyl = (a, b, h, x, y, z, n = 10) => new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z);
const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n), loose = ([g, ...o]) => [g.index ? g.toNonIndexed() : g, ...o];
let mats = null; const paints = {};
const surfaces = () => (mats ??= { snow: snowMaterial(true, { color: 0xeaf1fb, side: THREE.DoubleSide }, true), flag: new THREE.MeshLambertMaterial({ color: 0xff3d7f, side: THREE.DoubleSide }), solid: painted() });
const paintOf = (color) => (paints[color] ??= new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));

/** Collects surfaces, so a whole park is a handful of meshes. */
class Pile {
  constructor() { this.sheets = new Map(); this.solids = []; this.glass = []; }
  sheet = (f, rows, mat) => {
    if (!this.sheets.has(mat)) this.sheets.set(mat, { v: [], idx: [] }); const { v, idx } = this.sheets.get(mat), n = rows[0].length, first = v.length / 3;
    for (const r of rows) for (const p of r) v.push(...p); for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = first + i * n + j; idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); }
  };
  solid = (f, geo, lift, to = this.solids) => { const m = laid(f, geo, null, lift); m.updateMatrix(); geo.applyMatrix4(m.matrix); to.push(geo); };
  /** Parts that stand upright on the snow, turned by yaw. */
  put(parts, x, y, z, yaw, to = this.solids) { to.push(merge(parts.map(loose)).rotateY(yaw).translate(x, y, z)); }
  add(f) {
    const m = { ...surfaces(), wild: mats.snow, blue: paintOf(f.tint), pink: paintOf(f.tint) }, at = (s, w, lift = 0.05) => { const p = f.toWorld(s, w); return [p.x, f.height(p.x, p.z) + lift, p.z]; };
    if (f.kind === 'waves') { this.sheet(f, range(0, f.L, 42).map((s) => range(-f.W / 2, f.W / 2, 14).map((w) => at(s, w, 0.03))), m.snow); for (const i of [0, 1, 2]) this.sheet(f, range(-0.22, 0.22, 1).map((d) => range(-f.W / 2 + 1.7, f.W / 2 - 1.7, 6).map((w) => at((i + 0.5) * f.L / f.waves + d, w, 0.07))), m.pink); return; }
    if (f.id === 'bow') { this.bow(f, at); return; }
    if (f.id === 'van') { this.van(f, m); return; }
    shapeFeature(f, m, this.sheet, this.solid);
  }
  bow(f, at) {
    const pts = range(1, f.L - 0.05, 16).map((s) => new THREE.Vector3(...at(s, 0, -0.06))), parts = [[new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.08, 12), f.tint]], yaw = Math.atan2(f.dx, f.dz);
    for (const s of [1.6, 4, 7.6, 10.6]) { const [x, y, z] = at(s, 0, 0), g = getTerrainHeight(x, z), h = y - g; parts.push([box(0.07, h + 0.2, 0.07).rotateY(yaw).translate(x, g + h / 2 - 0.14, z), 0x596078, METAL], [box(0.62, 0.07, 0.1).rotateY(yaw).translate(x, g + 0.04, z), 0x596078, METAL]); }
    this.solids.push(merge(parts.map(loose))); this.solid(f, merge([[box(0.9, 0.12, 1.3).rotateX(-0.39).translate(0, -0.3, -f.L / 2 + 0.6), 0xdcebff, SNOW]].map(loose)), f.H);
  }
  /** An old van that never left: snow up to its windows and a ramp to the roof. */
  van(f, m) {
    const v = car({ type: 'van', color: f.tint, yaw: 0 }), lift = f.H - 2.06, z = 2.4; for (const [parts, to] of [[v.solid, this.solids], [v.glass, this.glass]]) if (parts.length) this.solid(f, merge(parts.map(loose)).translate(0, 0, z), lift, to);
    const W = 1.15, half = (s) => W + 0.35 * (1 - s / f.up), top = (s, w) => { const p = f.toWorld(s, w); return [p.x, getTerrainHeight(p.x, p.z) + (f.H * s) / f.up + 0.05, p.z]; }, foot = (s, w) => { const p = f.toWorld(s, w); return [p.x, getTerrainHeight(p.x, p.z) - 0.4, p.z]; };
    const rows = range(0, f.up, 8); this.sheet(f, rows.map((s) => range(-half(s), half(s), 4).map((w) => top(s, w))), m.snow); for (const k of [-1, 1]) this.sheet(f, rows.map((s) => [top(s, k * half(s)), foot(s, k * (half(s) + 0.5 * s / f.up))]), m.snow);
    this.sheet(f, [range(-W, W, 2).map((w) => top(f.up, w)), range(-W, W, 2).map((w) => foot(f.up, w))], m.snow); this.sheet(f, [f.up - 0.4, f.up - 0.05].map((s) => range(-W, W, 2).map((w) => { const p = top(s, w); p[1] += 0.04; return p; })), m.pink);
    // Snow banked up around it.
    this.solid(f, merge([[-1, 0.62, 5], [1, 0.62, 5]].map(([k, w, l]) => loose([pillow(w * 2, 0.9, l, 4).translate(k * 1.15, 0.12, z), 0xf4f9ff, SNOW])).concat([loose([pillow(2.3, 0.8, 1.2, 4).translate(0, 0.1, z + 2.5), 0xf4f9ff, SNOW])])), 0);
  }
  /** All of it as meshes. */
  into(group) {
    const show = (g, mat, shadow) => { const m = new THREE.Mesh(g, mat); m.receiveShadow = shadow; if (shadow) still(m); group.add(m); };
    for (const [mat, { v, idx }] of this.sheets) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx); g.computeVertexNormals(); show(g, mat, mat === mats.snow); }
    for (const [list, mat, shadow] of [[this.solids, surfaces().solid, true], [this.glass, glow, false]]) if (list.length) {
      const g = new THREE.BufferGeometry(); for (const [k, n] of [['position', 3], ['normal', 3], ['color', 3], ['kind', 1]]) { const all = new Float32Array(list.reduce((s, o) => s + o.attributes[k].array.length, 0)); let i = 0; for (const o of list) { all.set(o.attributes[k].array, i); i += o.attributes[k].array.length; } g.setAttribute(k, new THREE.BufferAttribute(all, n)); }
      for (const o of list) o.dispose(); show(g, mat, shadow);
    }
  }
}
/** One piece alone, for the pictures in the window. */
export function piecePicture(id, tint = 'blue') {
  const q = STRIPS[0], pile = new Pile(), g = new THREE.Group(), at = spot(q, 60, 0); pile.add(pieceOf(q, [id, 60, 0, 0], tint)); pile.into(g); g.traverse((o) => stills.delete(o)); const y = getTerrainHeight(at.x, at.z);
  g.position.set(-at.x, -y, -at.z); const turn = new THREE.Group(); turn.add(g); turn.rotation.y = -q.yaw - 2.2; const out = new THREE.Group(); out.add(turn); return out;
}

/** Lights, flags or the grill alone, without the park around them. */
export function extraPicture(id) {
  const q = STRIPS[0], pile = new Pile(), g = new THREE.Group(), only = { lights: 130, flags: 45, grill: 3 }[id], at = spot(q, only, id === 'grill' ? 11.5 : 0); extras(q, { tint: 'pink', extra: [id] }, pile, null, null, id); pile.into(g); g.traverse((o) => stills.delete(o));
  g.position.set(-at.x, -getTerrainHeight(at.x, at.z), -at.z); const turn = new THREE.Group(); turn.add(g); turn.rotation.y = -q.yaw + (id === 'lights' ? 0.9 : id === 'grill' ? 0.5 : 0.9); const out = new THREE.Group(); out.add(turn); return out;
}
/** alone: for a picture, only one of each. */
function extras(q, park, pile, group, sky, alone = false) {
  const color = TINTS[park.tint].color, stand = (s, w) => { const p = spot(q, s, w); return [p.x, getTerrainHeight(p.x, p.z), p.z]; }, turn = (w) => q.yaw + (w > 0 ? -Math.PI / 2 : Math.PI / 2);
  if (park.extra.includes('flags')) for (let i = alone ? 3 : 0; i < (alone ? 4 : 14); i++) {
    const w = (i % 2 ? 1 : -1) * (STRIP.half + 0.7), [x, y, z] = stand(18 + Math.floor(i / 2) * 27, w), c = i % 4 < 2 ? color : 0xf4f4fa, blade = []; for (let k = 0; k < 7; k++) blade.push(box(0.03, 0.42, 0.2 + 0.52 * Math.sin(0.5 + k * 0.34)).translate(0, 1.5 + k * 0.41, 0.14 + 0.26 * Math.sin(0.5 + k * 0.34)));
    pile.put([[cyl(0.025, 0.04, 4.6, 0, 2, 0, 8), 0xdfe5ee, METAL], ...blade.map((g, k) => [g, k === 3 ? 0x15171d : c, 0])], x, y, z, q.yaw + (alone ? 0.7 : Math.PI + (i % 2 ? 0.2 : -0.2)));
  }
  if (park.extra.includes('grill')) {
    const [x, y, z] = stand(3, 11.5), p = [], lit = []; for (const [dx, dz] of [[0, 0], [2.6, 0.4]]) { p.push([box(1.7, 0.09, 0.85, dx, 0.78, dz), 0xb97645, WOOD], [box(0.12, 1.1, 0.6, dx - 0.6, 0.25, dz), 0x5c3a22, WOOD], [box(0.12, 1.1, 0.6, dx + 0.6, 0.25, dz), 0x5c3a22, WOOD]); for (const k of [-0.88, 0.88]) p.push([box(1.7, 0.07, 0.34, dx, 0.42, dz + k), 0x9c5a34, WOOD], [box(0.1, 0.8, 0.28, dx - 0.6, 0.02, dz + k), 0x5c3a22, WOOD], [box(0.1, 0.8, 0.28, dx + 0.6, 0.02, dz + k), 0x5c3a22, WOOD]); p.push([cyl(0.05, 0.045, 0.16, dx - 0.3, 0.9, dz + 0.1, 8), 0xe8a531, 0], [cyl(0.05, 0.045, 0.16, dx + 0.35, 0.9, dz - 0.15, 8), 0xf4f4f4, 0]); }
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; p.push([cyl(0.025, 0.025, 1.3, -2.1 + Math.sin(a) * 0.28, 0.35, Math.cos(a) * 0.28, 6), 0x30343f, METAL]); }
    p.push([new THREE.SphereGeometry(0.42, 18, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).translate(-2.1, 1.02, 0), 0xb3202c, METAL], [new THREE.TorusGeometry(0.42, 0.02, 6, 24).rotateX(Math.PI / 2).translate(-2.1, 1.02, 0), 0xc4ccd6, METAL]); for (let i = -3; i <= 3; i++) p.push([box(0.012, 0.012, 2 * Math.sqrt(0.17 - (i * 0.11) ** 2), -2.1 + i * 0.11, 1.03, 0), 0xc4ccd6, METAL]); for (const [a, b] of [[-0.12, 0.1], [0.05, -0.12], [0.15, 0.12]]) p.push([new THREE.CapsuleGeometry(0.035, 0.16, 3, 8).rotateZ(1.57).translate(-2.1 + a, 1.07, b), 0x8a3a1c, 0]);
    lit.push([cyl(0.36, 0.3, 0.03, -2.1, 0.94, 0, 18), 0xff6a2a, 1]); pile.put(p, x, y, z, q.yaw); pile.put(lit, x, y, z, q.yaw, pile.glass);
  }
  if (!park.extra.includes('lights')) return [];
  const heads = [], pos = [], col = [], idx = [], tips = [];
  for (const [s, w] of alone ? [LAMPS[2]] : LAMPS) {
    const [x, y, z] = stand(s, w), yaw = turn(w); pile.put([[cyl(0.09, 0.15, 8.6, 0, 3.8, 0, 8), 0x596b86, METAL], [box(1.5, 0.12, 0.12, 0, 8.05, 0.1), 0x596b86, METAL], [box(0.5, 0.42, 0.26, -0.5, 8, 0.2), 0x2a2f45, METAL], [box(0.5, 0.42, 0.26, 0.5, 8, 0.2), 0x2a2f45, METAL]], x, y, z, yaw); pile.put([[box(0.4, 0.32, 0.04, -0.5, 8, 0.35), 0xfff0c8, 1], [box(0.4, 0.32, 0.04, 0.5, 8, 0.35), 0xfff0c8, 1]], x, y, z, yaw, pile.glass); if (alone) return [];
    const c = spot(q, s, w * 0.35), first = pos.length / 3; heads.push({ x, y: y + 8, z, px: c.x, pz: c.z }); tips.push(x, y + 8, z);
    for (let i = 0; i <= 6; i++) for (let j = 0; j < 18; j++) { const r = 24 * i / 6, a = (j / 18) * Math.PI * 2, px = c.x + Math.cos(a) * r, pz = c.z + Math.sin(a) * r, b = (1 - i / 6) ** 1.4; pos.push(px, getTerrainHeight(px, pz) + 0.14, pz); col.push(0.3 * b, 0.215 * b, 0.1 * b); if (i < 6) { const n = (j + 1) % 18, k = first + i * 18; idx.push(k + j, k + n, k + 18 + j, k + n, k + 18 + n, k + 18 + j); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); const pool = new THREE.Mesh(g, sky.pool); pool.renderOrder = 1; const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute(tips, 3)); group.add(pool, new THREE.Points(t, sky.glow.material)); return heads;
}

export class ParkView {
  /** sky: the Atmosphere, which knows when lamps burn. */
  constructor(scene, sky) {
    this.scene = scene; this.sky = sky; this.jobs = new Map();
    this.list = STRIPS.map((q) => {
      const g = new THREE.Group(), pile = new Pile(); scene.add(g);
      const at = (s, w) => { const p = spot(q, s, w); return [p.x, getTerrainHeight(p.x, p.z), p.z]; }, a = at(9, -8), b = at(9, 8), top = Math.max(a[1], b[1]) + 4.9;
      for (const [x, y, z] of [a, b]) { pile.put([[cyl(0.16, 0.2, top - y + 0.6, 0, (top - y) / 2 - 0.3, 0, 14), 0x5c3a22, WOOD], [cyl(0.34, 0.42, 0.5, 0, 0.1, 0, 14), 0x8b8f99], [pillow(0.5, 0.2, 0.5).translate(0, top - y + 0.06, 0), 0xf6faff, SNOW]], x, y, z, q.yaw); }
      const m = spot(q, 9, 0); pile.put([[box(16.6, 0.16, 0.2, 0, -0.08, 0), 0x5c3a22, WOOD], [box(16.6, 0.12, 0.16, 0, -1.55, 0), 0x5c3a22, WOOD], [pillow(16.4, 0.14, 0.34).translate(0, 0.05, 0), 0xf6faff, SNOW]], m.x, top, m.z, q.yaw);
      // Bamboo poles down both sides and at the end.
      for (let s = 20; s <= STRIP.L; s += 20) for (const w of [-STRIP.half - 0.2, STRIP.half + 0.2]) { const [x, y, z] = at(s, w); pile.put([[cyl(0.03, 0.035, 1.7, 0, 0.75, 0, 7), 0xd9b56a, WOOD], [cyl(0.045, 0.045, 0.34, 0, 1.45, 0, 7), 0xff4f9a, 0]], x, y, z, 0); }
      pile.into(g); return { q, g, body: null, sign: null, heads: [], x: q.mx, z: q.mz, board: { x: m.x, y: top - 0.82, z: m.z } };
    });
    for (const o of this.list) this.name(o, null);
  }
  name(o, owner) {
    const says = owner ? `SNOWPARK · ${owner.nick}` : 'MJESTO ZA SNOWPARK'; if (o.says === says) return; o.says = says;
    if (o.sign) { o.g.remove(o.sign); for (const m of o.sign.children) { m.geometry.dispose(); m.material.map.dispose(); m.material.dispose(); } }
    o.sign = new THREE.Group(); const w = Math.min(15.4, says.length * 0.62 + 1.4); for (const k of [0, Math.PI]) { const p = textPlane(says, w, 1.25, owner ? { raw: true, bg: '#1b1038', fg: '#ffd23f', edge: '#ff4f9a' } : { bg: '#0d5c36', edge: '#ffffff' }); p.rotation.y = k; p.position.z = k ? -0.12 : 0.12; o.sign.add(p); }
    o.sign.position.set(o.board.x, o.board.y, o.board.z); o.sign.rotation.y = o.q.yaw; o.g.add(o.sign);
  }
  /** What to draw next on this strip; made over several frames and shown when whole, unless there is no time for that. */
  build(q, hurry) { const o = this.list.find((l) => l.q === q), job = this.make(o); if (hurry) { this.jobs.delete(o); while (!job.next().done); } else this.jobs.set(o, job); }
  *make(o) {
    const { q } = o, { owner } = q, pile = new Pile(), g = new THREE.Group(); let heads = [];
    if (owner) { for (const f of [...q.pieces]) { pile.add(f); yield; } heads = extras(q, owner.park, pile, g, this.sky); yield; pile.into(g); }
    if (o.body) { o.g.remove(o.body); o.body.traverse((m) => { if (m.isMesh || m.isPoints) { stills.delete(m); m.geometry.dispose(); } }); }
    o.body = g; o.g.add(g); o.heads = heads; this.sky.more = this.list.flatMap((l) => l.heads); this.name(o, owner);
  }
  update(cam) {
    const job = this.jobs.entries().next().value; if (job && job[1].next().done) this.jobs.delete(job[0]);
    for (const o of this.list) o.g.visible = Math.hypot(o.x - cam.x, o.z - cam.z) < 950;
  }
}
