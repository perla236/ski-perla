// Builds the visible world from world.js: snow, woods, rocks, ramps, stakes, far peaks and the sky.
import * as THREE from '../vendor/three.module.js';
import {
  WORLD, noise2, smoothstep, getTerrainHeight,
  combedDist, runs, features, PIPE, CHUNK, CHUNKS_X, CHUNKS_Z, chunkCorner, natureAt, natureKnown, adoptNature,
} from './world.js';
import { gates } from './places.js';
import { still, stills } from './fast.js';
import { manyNumbers } from './groundwork.js';
import { U, snowMaterial, painted, kindOf, firNear, firFar, firMaterial, treeShade, peakMaterial, ROCK, SNOW } from './surfaces.js';

export const FOG_COLOR = 0xbcd3ea;
// Beyond these distances the fog hides them anyway.
const TERRAIN_RANGE = 1700, NATURE_RANGE = 850;
/** How far one sees (1 on phones), and from where simple trees will do. */
export const view = { reach: 1, trees: 170 };
// Simpler versions take over from here (distance to the middle of a map square).
const TERRAIN_FAR = 480;
const cullable = [];
export const addCullable = (scene, mesh, x, z, range, from = 0) => { mesh.traverse((o) => { if (o.castShadow) still(o); }); cullable.push({ mesh, x, z, range, from }); scene.add(mesh); };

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

let snowMat = null;
/** The mesh of one map square from its numbers (groundwork.js). */
function snowMesh(n, near) {
  snowMat ??= snowMaterial(false);
  const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv', 'color', 'groom', 'wood']) g.setAttribute(k, new THREE.BufferAttribute(n[k], k === 'uv' ? 2 : k === 'groom' || k === 'wood' ? 1 : 3));
  g.setIndex(new THREE.BufferAttribute(n.index, 1)); const [x, y, z, r] = n.ball; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, y, z), r);
  const m = new THREE.Mesh(g, snowMat); m.receiveShadow = near; m.matrixAutoUpdate = false;
  return m;
}
/** A helper on another core, or null where browsers do not allow it. */
function helper(done) {
  try {
    const w = new Worker(new URL('./groundworker.js', import.meta.url), { type: 'module' }), h = { ready: false, dead: false, busy: 0, ask(m) { h.busy++; w.postMessage(m); } };
    w.onmessage = ({ data }) => { if (data.ready) { h.ready = true; return; } h.busy--; done(data); };
    w.onerror = () => { h.dead = true; w.terminate(); }; return h;
  } catch { return null; }
}

const DETAIL = 50, COARSE = 20, ROCKY = [270, 560]; // where rocks get simpler, metres to the middle of a square
const BLOCK = 4; // far away this many squares each way are one piece, which is much less work to draw
/** Snow, trees and rocks around the camera. Squares are made as they come near and thrown away far behind. */
class Ground {
  constructor(scene) { this.scene = scene; this.squares = new Map(); this.blocks = new Map(); this.jobs = []; this.nature = natureParts(); this.wait = 0; this.todo = []; this.asked = new Map(); this.came = []; this.helper = globalThis.Worker ? helper((d) => this.came.push(d)) : null; }
  square(i, j) {
    const k = i * 100 + j;
    if (!this.squares.has(k)) { const c = chunkCorner(i, j); this.squares.set(k, { i, j, x: c.x + CHUNK / 2, z: c.z + CHUNK / 2, far: null, near: null, nature: null, block: this.block(Math.floor(i / BLOCK), Math.floor(j / BLOCK)) }); }
    return this.squares.get(k);
  }
  block(a, b) { const k = a * 100 + b; if (!this.blocks.has(k)) this.blocks.set(k, { a, b, squares: null, whole: null, d: 0 }); return this.blocks.get(k); }
  /** All squares of a block and how far its closest one is. */
  measure(b, x, z) {
    if (!b.squares) { b.squares = []; for (let i = b.a * BLOCK; i < Math.min(CHUNKS_X, (b.a + 1) * BLOCK); i++) for (let j = b.b * BLOCK; j < Math.min(CHUNKS_Z, (b.b + 1) * BLOCK); j++) b.squares.push(this.square(i, j)); }
    b.d = Infinity; for (const q of b.squares) b.d = Math.min(b.d, Math.hypot(q.x - x, q.z - z)); return b;
  }
  /** Squares whose middle is within r, closest first. */
  around(x, z, r) {
    const list = [], c = chunkCorner(0, 0), i0 = Math.floor((x - r - c.x) / CHUNK), i1 = Math.floor((x + r - c.x) / CHUNK), j0 = Math.floor((z - r - c.z) / CHUNK), j1 = Math.floor((z + r - c.z) / CHUNK);
    for (let i = Math.max(0, i0); i <= Math.min(CHUNKS_X - 1, i1); i++) for (let j = Math.max(0, j0); j <= Math.min(CHUNKS_Z - 1, j1); j++) { const q = this.square(i, j); q.d = Math.hypot(q.x - x, q.z - z); if (q.d < r) list.push(q); }
    return list.sort((a, b) => a.d - b.d);
  }
  *make(q, what) {
    if (what === 'nature') { q.nature = yield* this.plant(q); return; }
    this.lay(q, what, yield* manyNumbers(this.parts(q, what), what === 'near' ? DETAIL : COARSE));
  }
  parts(q, what) { return what === 'whole' ? q.squares.map((s) => [s.i, s.j]) : [[q.i, q.j]]; }
  lay(q, what, numbers) { if (q[what]) return; const m = snowMesh(numbers, what === 'near'); m.visible = false; q[what] = m; this.scene.add(m); }
  *plant(q) {
    const { trees, rocks } = natureAt(q.i, q.j), { near, far, fir, rock, stone, shade } = this.nature, out = { near: null, far: null, rocks: null, rocks2: null, rocks3: null, shade: null };
    yield;
    if (trees.length) { out.near = yield* planted(trees, near, fir, 0.25); yield; out.far = yield* planted(trees, far, fir, 0.25, true); yield; out.shade = yield* shaded(trees, shade); out.shade.boundingSphere = out.near.boundingSphere.clone(); out.shade.boundingSphere.radius += 40; out.shade.frustumCulled = true; }
    if (rocks.length) { out.rocks = yield* planted(rocks, rock[0], stone, 0.25); for (const k of [1, 2]) out['rocks' + (k + 1)] = alike(out.rocks, rock[k]); }
    for (const m of Object.values(out)) if (m) { m.visible = false; this.scene.add(m); }
    return out;
  }
  /** What is missing around a place, most urgent first. */
  missing(x, z, scale = 1) {
    const out = [], list = this.around(x, z, (TERRAIN_RANGE * view.reach + 150) * scale), blocks = new Set(list.map((q) => q.block));
    for (const b of blocks) if (this.measure(b, x, z).d >= TERRAIN_FAR && !b.whole) out.push([b.d * 0.8, b, 'whole']);
    for (const q of list) {
      if (!q.far && q.block.d < TERRAIN_FAR + 150) out.push([q.d * 0.8, q, 'far']);
      if (!q.near && q.d < TERRAIN_FAR + 130) out.push([q.d, q, 'near']);
      if (!q.nature && q.d < NATURE_RANGE * view.reach + 150) out.push([q.d * 0.9, q, 'nature']);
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
    const h = this.helper?.ready && !this.helper.dead ? this.helper : null, end = performance.now() + (h ? 1.5 : this.todo.length > 60 ? 8 : 3.5);
    if (this.helper?.dead) { this.asked.clear(); this.came.length = 0; }
    // Squares that came back from the helper, one a frame because each goes to the graphics card.
    const got = this.came.shift(); if (got && this.asked.has(got.id)) { const [q, what] = this.asked.get(got.id); this.asked.delete(got.id); if (what === 'nature') { adoptNature(q.i, q.j, got.n); if (!q.nature) this.todo.push([0, q, what]); } else if ((what === 'whole' ? this.measure(q, cam.x, cam.z).d : Math.hypot(q.x - cam.x, q.z - cam.z)) < (what === 'near' ? 1000 : 2600 * view.reach)) this.lay(q, what, got.n); }
    while (performance.now() < end) {
      if (!this.job) {
        const next = this.todo.pop(); if (!next) break; const [, q, what] = next; if (q[what]) continue;
        if (h && !(what === 'nature' && natureKnown(q.i, q.j))) { const id = what === 'whole' ? `${q.a},${q.b},b` : `${q.i},${q.j},${what}`; if (this.asked.has(id)) continue; if (h.busy > 2) { this.todo.push(next); break; } this.asked.set(id, [q, what]); if (what === 'nature') h.ask({ id, nature: [q.i, q.j] }); else h.ask({ id, list: this.parts(q, what), quads: what === 'near' ? DETAIL : COARSE }); continue; }
        this.job = this.make(q, what);
      }
      if (this.job.next().done) this.job = null;
    }
    const range = Math.min(TERRAIN_RANGE * view.reach, seen);
    for (const b of this.blocks.values()) {
      this.measure(b, cam.x, cam.z); b.one = false; if (!b.whole) continue;
      // In one piece from afar, and until its squares are ready when coming close.
      b.one = b.d >= TERRAIN_FAR || b.squares.some((q) => !q.far && !(q.near && Math.hypot(q.x - cam.x, q.z - cam.z) < TERRAIN_FAR));
      b.whole.visible = b.one && b.d < range; b.whole.renderOrder = 0.1 + b.d * 1e-4;
    }
    for (const q of this.squares.values()) {
      const d = Math.hypot(q.x - cam.x, q.z - cam.z), on = d < range, close = on && d < TERRAIN_FAR && !!q.near && !q.block.one;
      if (q.near) q.near.visible = close;
      // Closest first, so nothing is painted that a nearer slope covers again.
      if (close) q.near.renderOrder = 0.1 + d * 1e-4; else if (on && q.far) q.far.renderOrder = 0.1 + d * 1e-4;
      if (q.far) q.far.visible = on && !close && !q.block.one;
      const n = q.nature; if (!n) continue;
      const wood = on && d < NATURE_RANGE * view.reach;
      if (n.near) { n.near.visible = wood && d < view.trees; n.far.visible = wood && d >= view.trees; n.shade.visible = wood; }
      if (n.rocks) { n.rocks.visible = wood && d < ROCKY[0]; n.rocks2.visible = wood && d >= ROCKY[0] && d < ROCKY[1]; n.rocks3.visible = wood && d >= ROCKY[1]; }
    }
  }
  tidy(cam) {
    const drop = (m, geo) => { if (m) { this.scene.remove(m); stills.delete(m); if (geo) m.geometry.dispose(); else m.dispose(); } };
    for (const q of this.squares.values()) {
      const d = Math.hypot(q.x - cam.x, q.z - cam.z);
      if (q.near && d > 1000) { drop(q.near, true); q.near = null; }
      if (q.far && (d > 2600 * view.reach || (q.block.whole && this.measure(q.block, cam.x, cam.z).d > TERRAIN_FAR + 350))) { drop(q.far, true); q.far = null; }
      if (q.nature && d > 1500 * view.reach) { q.nature.shade?.geometry.dispose(); Object.values(q.nature).forEach((m) => drop(m, false)); q.nature = null; }
    }
    for (const b of this.blocks.values()) if (b.whole && (b.d > 2600 * view.reach || b.d < 120)) { drop(b.whole, true); b.whole = null; }
  }
}

/** Joins coloured parts [geometry, colour, kind] into one. The kind of surface follows from the colour unless given. */
export function merge(parts) {
  const pos = [], nor = [], col = [], kind = [], c = new THREE.Color();
  for (const [geo, hex, what = kindOf(hex)] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo; if (!g.attributes.normal) g.computeVertexNormals();
    const p = g.attributes.position.array, n = g.attributes.normal.array; c.set(hex);
    for (let i = 0; i < p.length; i += 3) { pos.push(p[i], p[i + 1], p[i + 2]); nor.push(n[i], n[i + 1], n[i + 2]); col.push(c.r, c.g, c.b); kind.push(what); }
  }
  const out = new THREE.BufferGeometry(), set = (k, v, n) => out.setAttribute(k, new THREE.Float32BufferAttribute(v, n));
  set('position', pos, 3); set('normal', nor, 3); set('color', col, 3); set('kind', kind, 1);
  return out;
}
/** A long smooth shape through cross-sections: [z, half width, bottom, top]. */
export function hull(rows, sides = 14, square = 0.65) {
  const pos = [], idx = [], sq = (v) => Math.sign(v) * Math.abs(v) ** square, g = new THREE.BufferGeometry();
  for (const [z, w, y0, y1] of rows) for (let i = 0; i < sides; i++) { const a = (i / sides) * Math.PI * 2; pos.push(sq(Math.cos(a)) * w, (y0 + y1) / 2 + sq(Math.sin(a)) * (y1 - y0) / 2, z); }
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < sides; i++) { const n = (i + 1) % sides, a = r * sides + i, b = r * sides + n; if (rows[r + 1][0] > rows[r][0]) idx.push(a, b, a + sides, b, b + sides, a + sides); else idx.push(a, a + sides, b, b, a + sides, b + sides); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Snow lying on something flat: round edges and an uneven top. */
export function pillow(w, h, d, seed = 0) {
  const g = new THREE.BoxGeometry(w, h, d, Math.max(3, Math.min(10, Math.round(w / 0.9))), 2, Math.max(3, Math.min(12, Math.round(d / 0.9)))), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), e = Math.max(0, Math.min(1, Math.min(w / 2 - Math.abs(x), d / 2 - Math.abs(z)) / 0.5)), up = y / h + 0.5;
    p.setXYZ(i, x * (1 - 0.05 / w * 2 * up), y + (up > 0.4 ? h * up * ((Math.sqrt(1 - (1 - e) ** 2) - 1) * 0.75 + 0.3 * noise2(x * 0.7 + seed, z * 0.7, 31)) : 0), z);
  }
  g.computeVertexNormals(); return g;
}

const part = (o, k) => { const v = Math.sin(o.rot * k) * 43758.5; return v - Math.floor(v); };
function* planted(list, geo, mat, sink, far = false) {
  const d = new THREE.Object3D(), tint = new THREE.Color(), m = new THREE.InstancedMesh(geo, mat, list.length);
  for (const [i, o] of list.entries()) {
    if (i % 80 === 79) yield; // a thick forest is more than one frame can take
    const w = o.kind === 'tree' ? 0.8 + 0.34 * part(o, 91) : 1, h = o.kind === 'tree' ? 0.9 + 0.3 * part(o, 57) : 1, t = 0.74 + 0.3 * part(o, 33);
    d.position.set(o.x, o.y - sink * o.s, o.z);
    d.rotation.set(o.kind === 'tree' ? 0 : part(o, 71) * 0.5, o.rot, 0); d.scale.set(o.s * w, o.s * h, o.s * w); d.updateMatrix();
    m.setMatrixAt(i, d.matrix);
    m.setColorAt(i, o.kind === 'tree' ? tint.setRGB(t * (0.94 + 0.12 * part(o, 13)), t, t * (0.92 + 0.12 * part(o, 17))) : tint.setScalar(0.8 + 0.3 * part(o, 33)));
  }
  m.receiveShadow = !far; if (!far) still(m);
  m.computeBoundingSphere(); m.matrixAutoUpdate = false;
  return m;
}
/** The same things in the same places in another shape. */
function alike(m, geo) {
  const o = new THREE.InstancedMesh(geo, m.material, m.count); o.instanceMatrix = m.instanceMatrix; o.instanceColor = m.instanceColor; o.boundingSphere = m.boundingSphere; o.receiveShadow = true; o.matrixAutoUpdate = false;
  return o;
}
function* shaded(list, { geo, mat }) {
  const g = new THREE.BufferGeometry(), slope = new Float32Array(list.length * 2), M = new THREE.Matrix4(); g.setAttribute('position', geo.attributes.position); g.setIndex(geo.index);
  const m = new THREE.InstancedMesh(g, mat, list.length);
  for (const [i, o] of list.entries()) { if (i % 40 === 39) yield; m.setMatrixAt(i, M.makeScale(o.s, o.s, o.s).setPosition(o.x, o.y, o.z)); slope[i * 2] = (getTerrainHeight(o.x + 4, o.z) - getTerrainHeight(o.x - 4, o.z)) / 8; slope[i * 2 + 1] = (getTerrainHeight(o.x, o.z + 4) - getTerrainHeight(o.x, o.z - 4)) / 8; }
  g.setAttribute('slope', new THREE.InstancedBufferAttribute(slope, 2)); m.frustumCulled = false; m.renderOrder = 1; return m;
}

/** detail: how often each side of a twenty-sided stone is split. */
function boulder(detail) {
  const rock = new THREE.IcosahedronGeometry(1, detail), p = rock.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = noise2(x * 1.3 + y, z * 1.3 - y * 0.7, 51) * 0.3 + noise2(x * 3.1 - y * 2, z * 3.1 + y, 52) * 0.16 + noise2(x * 7 + y * 5, z * 7 - y * 4, 53) * 0.06, k = 1 + n, flat = Math.max(-0.75, Math.min(0.7, y * k));
    p.setXYZ(i, x * k * 1.05, flat, z * k);
  }
  rock.computeVertexNormals();
  const n = rock.attributes.normal, sums = new Map(), key = (i) => [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join();
  for (let i = 0; i < p.count; i++) { const k = key(i), v = sums.get(k) || new THREE.Vector3(); sums.set(k, v.add(new THREE.Vector3(n.getX(i), n.getY(i), n.getZ(i)))); }
  for (let i = 0; i < p.count; i++) { const v = sums.get(key(i)).clone().normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return merge([[rock, 0x82807e, ROCK]]);
}
function natureParts() {
  return { near: firNear(), far: firFar(), fir: firMaterial(), rock: [6, 3, 1].map(boulder), stone: painted(), shade: treeShade() };
}

/** One jump, pipe, rail or log. sheet(f, rows, mat) takes surfaces in world places, solid(f, geometry, lift) things that lie along the feature. */
export function shapeFeature(f, mats, sheet, solid) {
  if (f.kind === 'log' || f.kind === 'logjam') { solid(f, logParts(f), f.H - f.H * 0.55); return; }
  if (f.kind === 'rail' || f.kind === 'box') { solid(f, railParts(f), f.H); return; }
  if (f.kind === 'moguls') { const at = (s, w) => { const p = f.toWorld(s, w); return [p.x, f.height(p.x, p.z) + 0.03, p.z]; }; sheet(f, [...Array(101).keys()].map((i) => [...Array(25).keys()].map((j) => at(i * 0.7, (j / 24 - 0.5) * f.W))), mats.snow); return; }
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
    return;
  }
  const lip = f.up || f.L, ref = { s: lip - 0.1, w: 0 };
  sheet(f, [cross.map((w) => pt(lip, w, 0.05, ref)), cross.map((w) => foot(lip, w))], snow);
  if (!paint) return;
  sheet(f, [cross.map((w) => pt(lip - 0.5, w, 0.09, ref)), cross.map((w) => pt(lip - 0.05, w, 0.09, ref))], paint);
  for (const w of [-W * 1.2, W * 1.2]) {
    const b = foot(lip, w), t = [b[0], b[1] + 3.6 + f.H * 0.5, b[2]];
    sheet(f, [[b, [b[0] + 0.1, b[1], b[2]]], [t, [t[0] + 0.1, t[1], t[2]]]], paint);
    sheet(f, [[t, [t[0], t[1] - 0.8, t[2]]], [[t[0] + 1.1, t[1] - 0.4, t[2]], [t[0] + 1.1, t[1] - 0.4, t[2]]]], mats.flag);
  }
}

/** Snow and wood shapes drawn from the same height functions the physics uses. */
function buildFeatures(scene) {
  const mats = {
    snow: snowMaterial(true, { color: 0xeaf1fb, side: THREE.DoubleSide }, true),
    wild: snowMaterial(true, { color: 0xf6f8fc, side: THREE.DoubleSide }, true),
    blue: new THREE.MeshBasicMaterial({ color: 0x1557ff, side: THREE.DoubleSide }),
    pink: new THREE.MeshBasicMaterial({ color: 0xff3d8f, side: THREE.DoubleSide }),
    flag: new THREE.MeshLambertMaterial({ color: 0xff3d7f, side: THREE.DoubleSide }),
    painted: painted(),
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
  for (const f of features) shapeFeature(f, mats, sheet, (f, geo, lift) => { const m = laid(f, geo, mats.painted, lift); addCullable(scene, m, f.x, f.z, NATURE_RANGE); });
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
export function laid(f, geo, mat, lift) {
  const a = f.toWorld(0, 0), b = f.toWorld(f.L, 0), m = new THREE.Mesh(geo, mat);
  const ya = getTerrainHeight(a.x, a.z), yb = getTerrainHeight(b.x, b.z);
  m.position.set((a.x + b.x) / 2, (ya + yb) / 2 + lift, (a.z + b.z) / 2);
  m.lookAt(b.x, yb + lift, b.z);
  m.castShadow = m.receiveShadow = true; return m;
}

function logParts(f) {
  const r = f.H * 0.55, parts = [
    [new THREE.CylinderGeometry(r * 0.85, r, f.L, 14).rotateX(Math.PI / 2), 0x6b4529],
    [pillow(r * 1.2, 0.16, f.L * 0.92).translate(0, r * 0.92, 0), 0xf4f9ff],
  ];
  for (const [z, side] of [[-0.3, 1], [0.1, -1], [0.33, 1]]) parts.push([new THREE.CylinderGeometry(0.05, 0.09, 0.8, 5).rotateZ(side * -1.1).translate(side * (r + 0.25), r * 0.4, z * f.L), 0x5b3a24]);
  return merge(parts);
}

function railParts(f) {
  const box = f.kind === 'box', parts = [], L = f.L;
  if (box) parts.push([new THREE.BoxGeometry(f.W, 0.44, L - 0.8).translate(0, -0.24, 0.3), f.tint ?? 0x7a3fd1], [new THREE.BoxGeometry(f.W * 0.86, 0.06, L - 0.8).translate(0, 0, 0.3), 0xf4f4fa],
    [new THREE.BoxGeometry(0.08, 0.1, L - 0.8).translate(f.W / 2, 0, 0.3), 0xffc531], [new THREE.BoxGeometry(0.08, 0.1, L - 0.8).translate(-f.W / 2, 0, 0.3), 0xffc531]);
  else {
    parts.push([new THREE.CylinderGeometry(0.08, 0.08, L - 0.8, 14).rotateX(Math.PI / 2).translate(0, -0.05, 0.3), f.tint ?? 0xffc531]);
    for (let i = 0; i <= 3; i++) parts.push([new THREE.BoxGeometry(0.5, 0.07, 0.07).translate(0, -0.45, -L / 2 + 1 + ((L - 1.4) * i) / 3), 0x596078], [new THREE.BoxGeometry(0.07, 0.45, 0.07).translate(0, -0.25, -L / 2 + 1 + ((L - 1.4) * i) / 3), 0x596078]);
  }
  parts.push([new THREE.BoxGeometry(f.W + 0.3, 0.12, 1.3).rotateX(-0.39).translate(0, -0.3, -L / 2 + 0.6), 0xdcebff, SNOW]);
  return merge(parts);
}

function buildMarkers(scene) {
  const mat = painted();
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
  const steel = new THREE.MeshStandardMaterial({ color: 0x2a2f45, roughness: 0.45 });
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

/** Colours are set by atmosphere.js. Clouds drift on a flat ceiling high above. */
export const skyMaterial = () => new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { ...U, uTop: { value: new THREE.Color() }, uMiddle: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uWarm: { value: 0 }, uCloud: { value: 0 }, uTrueSun: { value: new THREE.Vector3(0, 1, 0) } },
  vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec3 vDir; uniform sampler2D uDetail; uniform vec3 uTop, uMiddle, uLow, uGlow, uTrueSun; uniform float uWarm, uCloud, uTime, uNight, uSunLight;
    void main() {
      vec3 d = normalize(vDir); float y = d.y, s = max(0.0, dot(d, uTrueSun));
      vec3 c = y < 0.24 ? mix(uLow, uMiddle, smoothstep(0.0, 0.24, y)) : mix(uMiddle, uTop, clamp((y - 0.24) / 0.55, 0.0, 1.0));
      c += uGlow * (1.0 - uCloud) * (pow(s, 6.0) * uWarm * 0.55 + (1.0 - uNight) * (pow(s, 40.0) * 0.16 + pow(s, 400.0) * 0.6));
      if (y > 0.015) {
        vec2 p = d.xz / (y + 0.16), w = vec2(uTime * 0.0011, uTime * 0.0004); vec4 a = texture2D(uDetail, p * 0.05 + w), b = texture2D(uDetail, p.yx * 0.17 - w * 1.6), e = texture2D(uDetail, p * 0.55 + w * 2.0), st = texture2D(uDetail, vec2(p.x * 0.03 + p.y * 0.012, p.y * 0.16) + w * 0.5);
        float n = a.a * 0.58 + b.a * 0.3 + e.a * 0.14, puff = smoothstep(0.62 - uCloud * 0.32, 0.86 - uCloud * 0.2, n), veil = smoothstep(0.5, 1.0, st.a * 0.7 + e.b * 0.12 + b.a * 0.18) * 0.3;
        float shade = smoothstep(0.5, 0.95, n + (b.g - 0.5) * 0.3); vec3 lit = mix(uLow, vec3(1.0), 0.6 * (1.0 - uNight)) * mix(1.12, 0.78, shade) + uGlow * uWarm * 0.35 * pow(s, 3.0);
        lit = mix(lit, uMiddle * 1.5 + 0.004, uNight); c = mix(c, lit, max(puff * 0.9, veil) * smoothstep(0.015, 0.17, y) * (1.0 - 0.6 * uCloud));
      }
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

/** Ranges of real mountains all around: ridged noise on a ring that travels with the camera. */
function buildPeaks() {
  const N = 420, M = 30, pos = [], idx = [], ridge = (x, z) => { let h = 0, k = 0.5, f = 1, w = 1; for (let o = 0; o < 6; o++) { const n = (1 - Math.abs(noise2(x * f, z * f, 61 + o))) ** 2; h += n * k * w; w = Math.min(1, n * 1.6); f *= 2.07; k *= 0.5; } return h; };
  for (let j = 0; j <= M; j++) for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, r = 2350 + 1350 * (j / M) ** 0.9, x = Math.sin(a) * r, z = Math.cos(a) * r, t = j / M, env = smoothstep(0, 0.5, t) * (0.72 + 0.28 * smoothstep(0.95, 0.5, t)), big = 0.62 + 0.5 * noise2(x / 1500, z / 1500, 71);
    pos.push(x, -460 + env * (180 + 1500 * ridge(x / 1050, z / 1050) * big), z);
  }
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const n = (i + 1) % N, a = j * N + i, b = j * N + n; idx.push(a, a + N, b, b, a + N, b + N); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, peakMaterial());
}

function buildSky(scene) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(3800, 32, 24), skyMaterial());
  sky.renderOrder = 2; // last, so only uncovered pixels are filled
  const peaks = buildPeaks();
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
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.06;
  scene.add(sun, sun.target);
  const ground = new Ground(scene); buildFeatures(scene); buildMarkers(scene);
  const { sky, peaks } = buildSky(scene);
  const offset = new THREE.Vector3(75, 115, -60), held = offset.clone();
  return {
    sun, hemi, sky, peaks, ground, lightDir: offset,
    /** level: 0 plain, 1 phones, 2 computers, 3 the best. */
    detail(level) {
      view.reach = [0.9, 1, 1.25, 1.5][level]; view.trees = [60, 130, 210, 290][level]; U.uWood.value = NATURE_RANGE * view.reach;
      const size = [1024, 1024, 2048, 3072][level], half = [42, 42, 52, 64][level]; U.uShadow.value.w = half;
      if (sun.shadow.mapSize.x !== size || c.right !== half) { sun.shadow.mapSize.set(size, size); sun.shadow.map?.dispose(); sun.shadow.map = null; c.left = c.bottom = -half; c.right = c.top = half; c.updateProjectionMatrix(); }
    },
    /** Keeps sun shadows and the backdrop centred on what the camera sees. */
    follow(p, cam) {
      const snap = 4; // coarse steps stop shadow edges from crawling, and still shadows last until the next one
      sun.target.position.set(Math.round(p.x / snap) * snap, Math.round(p.y / snap) * snap, Math.round(p.z / snap) * snap);
      // The sun creeps on all the time; shadows follow once that would show.
      if (Math.hypot(offset.x / offset.y - held.x / held.y, offset.z / offset.y - held.z / held.y) > 0.008) held.copy(offset);
      sun.position.copy(sun.target.position).add(held);
      U.uShadow.value.set(p.x, p.y, p.z, U.uShadow.value.w); U.uSun.value.copy(offset).normalize(); ground.nature.shade.mat.uniforms.uFog.value = scene.fog.density;
      const seen = 2.7 / scene.fog.density + 150; // nothing shows through thick fog
      ground.update(cam, seen);
      for (const c of cullable) { const d = Math.hypot(c.x - cam.x, c.z - cam.z); c.mesh.visible = d < c.range && d < seen && d >= c.from; }
      sky.position.copy(cam);
      peaks.position.set(cam.x, cam.y * 0.72, cam.z);
    },
  };
}
