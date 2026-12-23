// Builds the visible world from world.js. Low-poly, flat shaded, foggy: PS2 style.
import * as THREE from '../vendor/three.module.js';
import {
  WORLD, SEED, mulberry32, noise2, smoothstep, getTerrainHeight,
  combedDist, nearestRun, runs, features, PIPE, CHUNK, CHUNKS_X, CHUNKS_Z, chunkCorner, natureAt, lakeDist,
} from './world.js';
import { gates } from './places.js';

export const FOG_COLOR = 0xbcd3ea;
// Beyond these distances the fog hides them anyway.
const TERRAIN_RANGE = 1700, NATURE_RANGE = 850;
// Simpler versions take over from here (distance to the middle of a map square).
const TERRAIN_FAR = 480, NATURE_FAR = 330;
const cullable = [];
export const addCullable = (scene, mesh, x, z, range, from = 0) => { cullable.push({ mesh, x, z, range, from }); scene.add(mesh); };

export function canvasTexture(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function snowTexture(groomed) {
  const rnd = mulberry32(SEED + (groomed ? 1 : 2));
  return canvasTexture(256, (g, s) => {
    g.fillStyle = '#f4f7fc'; g.fillRect(0, 0, s, s);
    if (groomed) {
      for (let x = 0; x < s; x += 8) {
        g.fillStyle = 'rgba(120,150,195,.30)'; g.fillRect(x, 0, 3, s);
        g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(x + 4, 0, 2, s);
      }
    }
    for (let i = 0; i < (groomed ? 500 : 1100); i++) {
      const r = groomed ? 1 + rnd() * 2 : 1 + rnd() * 6;
      g.fillStyle = rnd() < 0.5 ? 'rgba(140,168,210,.16)' : 'rgba(255,255,255,.5)';
      g.beginPath(); g.ellipse(rnd() * s, rnd() * s, r * 1.8, r, 0, 0, 7); g.fill();
    }
  });
}

const POWDER = new THREE.Color(0xffffff), BLUE = new THREE.Color(0xc9dcf5), RUN = new THREE.Color(0xe9f2ff), ICE = new THREE.Color(0x8fbfe6);
let snowMats = null;
/** Snow of one map square. A generator, so the work can be spread over many frames; returns the mesh. */
function* snowSquare(i0, j0, QUADS) {
  snowMats ??= [snowTexture(false), snowTexture(true)].map((map) => new THREE.MeshLambertMaterial({ map, vertexColors: true, flatShading: true }));
  const { x: x0, z: z0 } = chunkCorner(i0, j0), STEP = CHUNK / QUADS, color = new THREE.Color(), icy = lakeDist(x0 + CHUNK / 2, z0 + CHUNK / 2) < 160;
  const pos = [], uv = [], col = [], soft = [], hard = [], row = QUADS + 1;
  const add = (x, y, z, u, v, combed) => {
    pos.push(x, y, z); uv.push(u / 8, v / 8);
    if (combed) color.copy(RUN);
    else color.copy(POWDER).lerp(BLUE, noise2(x / 60, z / 60, 21) * 0.5 + 0.5);
    if (icy) color.lerp(ICE, 0.75 * smoothstep(3, -5, lakeDist(x, z)));
    col.push(color.r, color.g, color.b);
    return pos.length / 3 - 1;
  };
  for (let j = 0; j <= QUADS; j++) {
    for (let i = 0; i <= QUADS; i++) { const x = x0 + i * STEP, z = z0 + j * STEP; add(x, getTerrainHeight(x, z), z, x, z, false); }
    if (j % 4 === 0) yield;
  }
  for (let j = 0; j < QUADS; j++) {
    for (let i = 0; i < QUADS; i++) {
      const ids = [j * row + i, j * row + i + 1, (j + 1) * row + i, (j + 1) * row + i + 1];
      const mx = x0 + (i + 0.5) * STEP, mz = z0 + (j + 0.5) * STEP;
      if (combedDist(mx, mz) < 0) {
        // Combed quads get their own corners so the grooves can follow the run.
        const near = nearestRun(mx, mz), r = near.dist < 0 ? near.run : null;
        const [a, b, c, d] = ids.map((k) => { const x = pos[k * 3], z = pos[k * 3 + 2], v = r ? r.v(x, z) : z; return add(x, pos[k * 3 + 1], z, r ? r.u(x, z) - r.x(v) : x, v, true); });
        hard.push(a, c, b, b, c, d);
      } else { const [a, b, c, d] = ids; soft.push(a, c, b, b, c, d); }
    }
    if (j % 4 === 0) yield;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex([...soft, ...hard]);
  if (soft.length) g.addGroup(0, soft.length, 0);
  if (hard.length) g.addGroup(soft.length, hard.length, 1);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, snowMats);
  m.receiveShadow = QUADS === DETAIL; m.matrixAutoUpdate = false;
  return m;
}

const DETAIL = 50, COARSE = 20;
/** Snow, trees and rocks around the camera. Squares are made as they come near and thrown away far behind. */
class Ground {
  constructor(scene) { this.scene = scene; this.squares = new Map(); this.jobs = []; this.nature = natureParts(); this.wait = 0; }
  square(i, j) {
    const k = i * 100 + j;
    if (!this.squares.has(k)) { const c = chunkCorner(i, j); this.squares.set(k, { i, j, x: c.x + CHUNK / 2, z: c.z + CHUNK / 2, far: null, near: null, nature: null }); }
    return this.squares.get(k);
  }
  /** Squares whose middle is within r, closest first. */
  around(x, z, r) {
    const list = [], c = chunkCorner(0, 0), i0 = Math.floor((x - r - c.x) / CHUNK), i1 = Math.floor((x + r - c.x) / CHUNK), j0 = Math.floor((z - r - c.z) / CHUNK), j1 = Math.floor((z + r - c.z) / CHUNK);
    for (let i = Math.max(0, i0); i <= Math.min(CHUNKS_X - 1, i1); i++) for (let j = Math.max(0, j0); j <= Math.min(CHUNKS_Z - 1, j1); j++) { const q = this.square(i, j); q.d = Math.hypot(q.x - x, q.z - z); if (q.d < r) list.push(q); }
    return list.sort((a, b) => a.d - b.d);
  }
  *make(q, what) {
    if (what === 'nature') { q.nature = yield* this.plant(q); return; }
    const m = yield* snowSquare(q.i, q.j, what === 'near' ? DETAIL : COARSE);
    m.visible = false; q[what] = m; this.scene.add(m);
  }
  *plant(q) {
    const { trees, rocks } = natureAt(q.i, q.j), { pine, simple, rock, mat } = this.nature, out = { near: null, far: null, rocks: null };
    yield;
    if (trees.length) { out.near = planted(trees, pine, mat, 0.25); out.far = planted(trees, simple, mat, 0.25, true); }
    if (rocks.length) out.rocks = planted(rocks, rock, mat, 0.1);
    for (const m of Object.values(out)) if (m) { m.visible = false; this.scene.add(m); }
    return out;
  }
  /** What is missing around a place, most urgent first. */
  missing(x, z, scale = 1) {
    const out = [];
    for (const q of this.around(x, z, (TERRAIN_RANGE + 150) * scale)) {
      if (!q.far) out.push([q.d * 0.8, q, 'far']);
      if (!q.near && q.d < TERRAIN_FAR + 130) out.push([q.d, q, 'near']);
      if (!q.nature && q.d < NATURE_RANGE + 150) out.push([q.d * 0.9, q, 'nature']);
    }
    return out.sort((a, b) => a[0] - b[0]);
  }
  /** Makes everything close to a place at once: at the start and after a jump. */
  fill(x, z, scale) { this.job = null; for (const [, q, what] of this.missing(x, z, scale)) if (!q[what]) for (const _ of this.make(q, what)); this.wait = 0; }
  update(cam, seen) {
    const last = this.last || (this.last = { x: cam.x, z: cam.z });
    if (Math.hypot(cam.x - last.x, cam.z - last.z) > 250) this.fill(cam.x, cam.z, 0.35);
    last.x = cam.x; last.z = cam.z;
    if (--this.wait < 0 && !this.job) { this.wait = 20; this.todo = this.missing(cam.x, cam.z).reverse(); this.tidy(cam); }
    // A few milliseconds a frame, more while a lot is missing.
    const end = performance.now() + (this.todo.length > 60 ? 8 : 3.5);
    while (performance.now() < end) {
      if (!this.job) { const next = this.todo.pop(); if (!next) break; if (next[1][next[2]]) continue; this.job = this.make(next[1], next[2]); }
      if (this.job.next().done) this.job = null;
    }
    for (const q of this.squares.values()) {
      const d = Math.hypot(q.x - cam.x, q.z - cam.z), on = d < TERRAIN_RANGE && d < seen, close = on && d < TERRAIN_FAR && !!q.near;
      if (q.near) q.near.visible = close;
      if (q.far) q.far.visible = on && !close;
      const n = q.nature; if (!n) continue;
      const wood = on && d < NATURE_RANGE;
      if (n.near) { n.near.visible = wood && d < NATURE_FAR; n.far.visible = wood && d >= NATURE_FAR; }
      if (n.rocks) n.rocks.visible = wood;
    }
  }
  tidy(cam) {
    const drop = (m, geo) => { if (m) { this.scene.remove(m); if (geo) m.geometry.dispose(); else m.dispose(); } };
    for (const q of this.squares.values()) {
      const d = Math.hypot(q.x - cam.x, q.z - cam.z);
      if (q.near && d > 1000) { drop(q.near, true); q.near = null; }
      if (q.far && d > 2600) { drop(q.far, true); q.far = null; }
      if (q.nature && d > 1500) { Object.values(q.nature).forEach((m) => drop(m, false)); q.nature = null; }
    }
  }
}

/** Joins coloured parts into one vertex-coloured geometry. */
export function merge(parts) {
  const pos = [], col = [];
  for (const [geo, hex] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, c = new THREE.Color(hex);
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); col.push(c.r, c.g, c.b); }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.computeVertexNormals();
  return out;
}

const cone = (r, h, y, rot = 0) => new THREE.ConeGeometry(r, h, 6, 1, true).rotateY(rot).translate(0, y, 0);

function planted(list, geo, mat, sink, far = false) {
  const d = new THREE.Object3D(), tint = new THREE.Color(), m = new THREE.InstancedMesh(geo, mat, list.length);
  list.forEach((o, i) => {
    d.position.set(o.x, o.y - sink * o.s, o.z);
    d.rotation.set(0, o.rot, 0); d.scale.setScalar(o.s); d.updateMatrix();
    m.setMatrixAt(i, d.matrix);
    m.setColorAt(i, tint.setScalar(0.82 + 0.18 * Math.sin(o.rot * 7)));
  });
  m.castShadow = m.receiveShadow = !far;
  m.computeBoundingSphere();
  return m;
}

function natureParts() {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const pine = merge([
    [new THREE.CylinderGeometry(0.2, 0.32, 1.7, 5, 1, true).translate(0, 0.6, 0), 0x5b3a24],
    [cone(2.0, 3.0, 2.6), 0x1f5a3a], [cone(1.6, 2.7, 4.2, 0.5), 0x276b45], [cone(1.1, 2.5, 5.9, 1), 0x2f7a4f],
    [cone(1.18, 1.5, 3.42), 0xeef5ff], [cone(0.92, 1.4, 4.92, 0.5), 0xf4f9ff], [cone(0.68, 1.45, 6.5, 1), 0xffffff],
  ]);
  const simple = (r, h, y, c) => [new THREE.ConeGeometry(r, h, 4, 1, true).translate(0, y, 0), c];
  const plain = merge([simple(2.0, 3.6, 2.6, 0x1f5a3a), simple(1.5, 3.8, 5, 0x2b714a), simple(0.72, 1.7, 6.45, 0xf4f9ff)]);
  const rnd = mulberry32(77), base = new THREE.IcosahedronGeometry(1, 0), p = base.attributes.position, seen = new Map();
  for (let i = 0; i < p.count; i++) {
    const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join();
    if (!seen.has(k)) seen.set(k, 0.8 + rnd() * 0.4);
    const s = seen.get(k);
    p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s);
  }
  const cap = base.clone().scale(0.8, 0.5, 0.8).translate(0, 0.55, 0);
  return { pine, simple: plain, rock: merge([[base, 0x747b88], [cap, 0xf4f9ff]]), mat };
}

/** Snow and wood shapes drawn from the same height functions the physics uses. */
function buildFeatures(scene) {
  const mats = {
    snow: new THREE.MeshLambertMaterial({ color: 0xdcebff, flatShading: true, side: THREE.DoubleSide }),
    wild: new THREE.MeshLambertMaterial({ color: 0xf4f8ff, flatShading: true, side: THREE.DoubleSide }),
    blue: new THREE.MeshBasicMaterial({ color: 0x1557ff, side: THREE.DoubleSide }),
    pink: new THREE.MeshBasicMaterial({ color: 0xff3d8f, side: THREE.DoubleSide }),
    flag: new THREE.MeshLambertMaterial({ color: 0xff3d7f, side: THREE.DoubleSide }),
    painted: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
  };
  // Sheets sharing a material and map square become one mesh, which keeps draw calls low.
  const batches = new Map();
  const sheet = (f, rows, mat) => {
    const key = `${mat.uuid}|${Math.floor(f.x / CHUNK)}|${Math.floor(f.z / CHUNK)}`;
    if (!batches.has(key)) batches.set(key, { mat, v: [], idx: [], x: (Math.floor(f.x / CHUNK) + 0.5) * CHUNK, z: (Math.floor(f.z / CHUNK) + 0.5) * CHUNK });
    const { v, idx } = batches.get(key), n = rows[0].length, first = v.length / 3;
    for (const r of rows) for (const p of r) v.push(...p);
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = first + i * n + j; idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); }
  };
  for (const f of features) {
    if (f.kind === 'log' || f.kind === 'logjam') { buildLog(scene, f, mats.painted); continue; }
    if (f.kind === 'rail' || f.kind === 'box') { buildRail(scene, f, mats.painted); continue; }
    const W = f.W / 2, paint = f.kind === 'lip' ? null : f.kind === 'kicker' ? mats.blue : mats.pink, snow = f.kind === 'lip' ? mats.wild : mats.snow;
    // ref picks the side of an edge to sample, see Feature.height.
    const pt = (s, w, lift = 0.04, ref) => { const p = f.toWorld(s, w); return [p.x, f.height(p.x, p.z, ref) + lift, p.z]; };
    const foot = (s, w) => { const p = f.toWorld(s, w); return [p.x, getTerrainHeight(p.x, p.z) - 0.5, p.z]; };
    const range = (a, b, n) => [...Array(n + 1).keys()].map((i) => a + ((b - a) * i) / n);
    const cross = f.kind === 'pipe' ? [-W, -PIPE.deck, -PIPE.lip, ...range(-PIPE.lip, -PIPE.floor, 6).slice(1), ...range(-PIPE.floor, PIPE.floor, 2).slice(1), ...range(PIPE.floor, PIPE.lip, 6).slice(1), PIPE.deck, W] : range(-W, W, 2);
    const parts = f.up ? [[0, f.up, 10], [f.up, f.up + f.flat, 3], [f.up + f.flat, f.L, 5]] : [[0, f.L, f.kind === 'pipe' ? 84 : 10]];
    for (const [a, b, n] of parts) {
      const mid = (a + b) / 2, rows = range(a, b, n);
      sheet(f, rows.map((s) => cross.map((w) => pt(s, w, 0.05, f.up ? { s: mid, w } : undefined))), snow);
      if (f.kind === 'pipe') continue;
      for (const w of [-W, W]) {
        sheet(f, rows.map((s) => [pt(s, w, 0.05, { s: f.up ? mid : s, w }), foot(s, w)]), snow);
        if (paint) sheet(f, rows.map((s) => [pt(s, w, 0.08, { s: f.up ? mid : s, w }), pt(s, w * 0.93, 0.08, { s: f.up ? mid : s, w })]), paint);
      }
    }
    if (f.kind === 'pipe') {
      for (const w of [-PIPE.lip - 0.25, PIPE.lip + 0.25]) sheet(f, range(14, f.L - 10, 60).map((s) => [pt(s, w - 0.18, 0.09), pt(s, w + 0.18, 0.09)]), paint);
      continue;
    }
    const lip = f.up || f.L, ref = { s: lip - 0.1, w: 0 };
    sheet(f, [cross.map((w) => pt(lip, w, 0.05, ref)), cross.map((w) => foot(lip, w))], snow);
    if (!paint) continue;
    sheet(f, [cross.map((w) => pt(lip - 0.5, w, 0.09, ref)), cross.map((w) => pt(lip - 0.05, w, 0.09, ref))], paint);
    for (const w of [-W * 1.2, W * 1.2]) {
      const b = foot(lip, w), t = [b[0], b[1] + 3.6 + f.H * 0.5, b[2]];
      sheet(f, [[b, [b[0] + 0.1, b[1], b[2]]], [t, [t[0] + 0.1, t[1], t[2]]]], paint);
      sheet(f, [[t, [t[0], t[1] - 0.8, t[2]]], [[t[0] + 1.1, t[1] - 0.4, t[2]], [t[0] + 1.1, t[1] - 0.4, t[2]]]], mats.flag);
    }
  }
  for (const b of batches.values()) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.v, 3));
    g.setIndex(b.idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, b.mat);
    m.castShadow = b.mat === mats.snow || b.mat === mats.wild; m.receiveShadow = true;
    addCullable(scene, m, b.x, b.z, NATURE_RANGE);
  }
}

/** Group laid along a feature, tilted to the snow, with its local z running along it. */
function along(scene, f, geo, mat, lift) {
  const a = f.toWorld(0, 0), b = f.toWorld(f.L, 0), m = new THREE.Mesh(geo, mat);
  const ya = getTerrainHeight(a.x, a.z), yb = getTerrainHeight(b.x, b.z);
  m.position.set((a.x + b.x) / 2, (ya + yb) / 2 + lift, (a.z + b.z) / 2);
  m.lookAt(b.x, yb + lift, b.z);
  m.castShadow = m.receiveShadow = true;
  addCullable(scene, m, f.x, f.z, NATURE_RANGE);
}

function buildLog(scene, f, mat) {
  const r = f.H * 0.55, parts = [
    [new THREE.CylinderGeometry(r * 0.85, r, f.L, 7).rotateX(Math.PI / 2), 0x6b4529],
    [new THREE.BoxGeometry(r * 1.1, 0.1, f.L * 0.9).translate(0, r * 0.93, 0), 0xf4f9ff],
  ];
  for (const [z, side] of [[-0.3, 1], [0.1, -1], [0.33, 1]]) parts.push([new THREE.CylinderGeometry(0.05, 0.09, 0.8, 5).rotateZ(side * -1.1).translate(side * (r + 0.25), r * 0.4, z * f.L), 0x5b3a24]);
  along(scene, f, merge(parts), mat, f.H - r);
}

function buildRail(scene, f, mat) {
  const box = f.kind === 'box', parts = [], L = f.L;
  if (box) parts.push([new THREE.BoxGeometry(f.W, 0.44, L - 0.8).translate(0, -0.24, 0.3), 0x7a3fd1], [new THREE.BoxGeometry(f.W * 0.86, 0.06, L - 0.8).translate(0, 0, 0.3), 0xf4f4fa],
    [new THREE.BoxGeometry(0.08, 0.1, L - 0.8).translate(f.W / 2, 0, 0.3), 0xffc531], [new THREE.BoxGeometry(0.08, 0.1, L - 0.8).translate(-f.W / 2, 0, 0.3), 0xffc531]);
  else {
    parts.push([new THREE.CylinderGeometry(0.08, 0.08, L - 0.8, 7).rotateX(Math.PI / 2).translate(0, -0.05, 0.3), 0xffc531]);
    for (let i = 0; i <= 3; i++) parts.push([new THREE.BoxGeometry(0.5, 0.07, 0.07).translate(0, -0.45, -L / 2 + 1 + ((L - 1.4) * i) / 3), 0x596078], [new THREE.BoxGeometry(0.07, 0.45, 0.07).translate(0, -0.25, -L / 2 + 1 + ((L - 1.4) * i) / 3), 0x596078]);
  }
  parts.push([new THREE.BoxGeometry(f.W + 0.3, 0.12, 1.3).rotateX(-0.39).translate(0, -0.3, -L / 2 + 0.6), 0xdcebff]);
  along(scene, f, merge(parts), mat, f.H);
}

function buildMarkers(scene) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  // Coloured by run, orange-tipped on the skier's right as on real European runs.
  // All stakes in a map square share one mesh.
  const squares = new Map();
  for (const run of runs) for (const side of [-1, 1]) {
    for (let v = Math.max(run.area.V[0] + 100, run.z0 + 70); v < run.z1 - (run.to ? 70 : 5); v += 22) {
      const { x, z } = run.at(v, side, side * 1.2);
      if (combedDist(x, z) <= 0.2) continue;
      const i = Math.floor(x / CHUNK), j = Math.floor(z / CHUNK), k = i + ',' + j, y = getTerrainHeight(x, z);
      if (!squares.has(k)) squares.set(k, { x: (i + 0.5) * CHUNK, z: (j + 0.5) * CHUNK, parts: [] });
      squares.get(k).parts.push([new THREE.CylinderGeometry(0.07, 0.07, 1.6, 5, 1, true).translate(x, y + 0.8, z), run.color], [new THREE.CylinderGeometry(0.085, 0.085, 0.45, 5).translate(x, y + 1.7, z), side < 0 ? 0xff7a00 : run.color]);
    }
  }
  for (const q of squares.values()) addCullable(scene, new THREE.Mesh(merge(q.parts), mat), q.x, q.z, NATURE_RANGE);
  for (const g of gates) buildGate(scene, g);
}

function buildGate(scene, { x, y, z, yaw, half: w, label, color }) {
  const g = new THREE.Group();
  const steel = new THREE.MeshLambertMaterial({ color: 0x2a2f45, flatShading: true });
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, 9, 0.5), steel);
    post.position.set(s * w, getTerrainHeight(x + s * w * Math.cos(yaw), z - s * w * Math.sin(yaw)) - y + 3.5, 0); post.castShadow = true; g.add(post);
  }
  const map = canvasTexture(1024, (c, s) => {
    c.fillStyle = '#12142a'; c.fillRect(0, 0, s, s);
    c.strokeStyle = color; c.lineWidth = 40; c.strokeRect(0, 20, s, s - 40);
    c.font = '900 500px Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.setTransform((1.45 * 3) / (w * 2), 0, 0, 1.45, s / 2, s / 2); // undo the stretch of the wide sign
    c.shadowColor = color; c.shadowBlur = 40; c.fillStyle = '#fff'; c.fillText(label, 0, 0); c.fillText(label, 0, 0);
  });
  const dark = new THREE.MeshBasicMaterial({ color: 0x12142a }), face = new THREE.MeshBasicMaterial({ map });
  const sign = new THREE.Mesh(new THREE.BoxGeometry(w * 2 + 0.5, 3, 0.4), [dark, dark, dark, dark, face, face]);
  sign.position.y = 7.5; sign.castShadow = true; g.add(sign);
  g.position.set(x, y, z); g.rotation.y = yaw;
  addCullable(scene, g, x, z, 1200);
}

function buildSky(scene) {
  const dome = new THREE.SphereGeometry(3800, 24, 40); // painted by atmosphere.js
  dome.setAttribute('color', new THREE.BufferAttribute(new Float32Array(dome.attributes.position.count * 3), 3));
  const sky = new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  sky.renderOrder = 2; // last, so only uncovered pixels are filled
  const parts = [], rnd = mulberry32(SEED + 5);
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2 + rnd() * 0.1, r = 2700 + rnd() * 600, h = 700 + rnd() * 750, w = 420 + rnd() * 330, turn = rnd() * 6;
    const at = (g, y, c) => parts.push([g.rotateY(turn).translate(Math.sin(a) * r, y, Math.cos(a) * r), c]);
    at(new THREE.ConeGeometry(w, h, 5), h / 2 - 420, 0x8fa9cc);
    at(new THREE.ConeGeometry(w * 0.46, h * 0.44, 5), h * 0.79 - 420, 0xe6effb);
  }
  const peaks = new THREE.Mesh(merge(parts), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, fog: false, transparent: true }));
  peaks.renderOrder = 4; // in front of the sun and stars; clouds make them fade
  peaks.frustumCulled = false;
  scene.add(sky, peaks);
  return { sky, peaks };
}

export function buildScenery(scene) {
  scene.fog = new THREE.FogExp2(FOG_COLOR, 0.0013);
  scene.background = new THREE.Color(FOG_COLOR);
  const hemi = new THREE.HemisphereLight(0xb4d4ff, 0xc9d6ee, 1.55); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d0, 2.3);
  sun.castShadow = true;
  const size = globalThis.matchMedia?.('(hover: none) and (pointer: coarse)').matches ? 1024 : 1536; sun.shadow.mapSize.set(size, size);
  const c = sun.shadow.camera;
  c.left = c.bottom = -42; c.right = c.top = 42; c.near = 10; c.far = 320;
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target);
  const ground = new Ground(scene); buildFeatures(scene); buildMarkers(scene);
  const { sky, peaks } = buildSky(scene);
  const offset = new THREE.Vector3(75, 115, -60);
  return {
    sun, hemi, sky, peaks, ground, lightDir: offset,
    /** Keeps sun shadows and the backdrop centred on what the camera sees. */
    follow(p, cam) {
      const snap = 2; // coarse steps stop shadow edges from crawling
      sun.target.position.set(Math.round(p.x / snap) * snap, Math.round(p.y / snap) * snap, Math.round(p.z / snap) * snap);
      sun.position.copy(sun.target.position).add(offset);
      const seen = 2.7 / scene.fog.density + 150; // nothing shows through thick fog
      ground.update(cam, seen);
      for (const c of cullable) { const d = Math.hypot(c.x - cam.x, c.z - cam.z); c.mesh.visible = d < c.range && d < seen && d >= c.from; }
      sky.position.copy(cam);
      peaks.position.set(cam.x, cam.y * 0.8, cam.z);
    },
  };
}
