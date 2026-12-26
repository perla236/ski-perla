// What the groomer job looks like: fresh corduroy, squares still to do, garages, and light on the snow in front of the machines.
import * as THREE from '../vendor/three.module.js';
import { addCullable, merge, pillow } from './scenery.js';
import { glow, painted, patch, METAL, PLASTER, SNOW, WOOD } from './surfaces.js';
import { textPlane } from './buildings.js';
import { surfaceHeight, surfaceNormal, clamp } from './world.js';
import { CAT } from './craft.js';
import { CELL, LIFE, age, middle } from './fresh.js';
import { HALL, garages, isNight, local } from './groom.js';
import { Model } from './garage.js';

const PI = Math.PI, UP = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3(), V = new THREE.Vector3();
const box = (w, h, d, x = 0, y = 0, z = 0, rx = 0) => new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z), cyl = (r, h, x, y, z, k = 14) => new THREE.CylinderGeometry(r, r, h, k).translate(x, y, z);

// ---- Fresh corduroy: pieces of ribbon in one buffer written round and round, like the ski tracks
const E = CAT.half, ACROSS = [[-E, 0, 0], [-E + 0.12, 0.075, 0.9], [-E + 0.3, 0.012, 1], [-1.2, 0, 1], [0, 0, 1], [1.2, 0, 1], [E - 0.3, 0.012, 1], [E - 0.12, 0.075, 0.9], [E, 0, 0]], ROW = ACROSS.length, MAX = 5000;
const ribbon = { uNow: { value: 0 } };
const corduroy = () => patch(new THREE.MeshStandardMaterial({ color: 0xf7fafe, roughness: 0.62, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 'corduroy', {
  uniforms: ribbon,
  vertexTop: 'attribute vec4 lane; uniform float uNow; varying vec3 vW, vSide; varying vec2 vLane; varying float vAlpha;',
  bend: `float off = length(cameraPosition - position); transformed.y += clamp((off - 60.0) * 0.003, 0.0, 1.6); vW = transformed; vLane = lane.xy; vSide = vec3(cos(lane.w), 0.0, -sin(lane.w));
    vAlpha = lane.y * (1.0 - smoothstep(${(LIFE - 200).toFixed(1)}, ${LIFE.toFixed(1)}, uNow - lane.z)) * (1.0 - smoothstep(520.0, 900.0, off));`,
  top: 'varying vec3 vW, vSide; varying vec2 vLane; varying float vAlpha; float gRib;',
  color: `float dist = length(vViewPosition), px = fwidth(vLane.x) / 0.21; gRib = (1.0 - smoothstep(0.14, 0.55, px)) * step(abs(vLane.x), ${(E - 0.3).toFixed(2)});
    vec4 lump = texture2D(uDetail, vW.xz / 1.9), soft = texture2D(uDetail, vW.zx / 27.0);
    diffuseColor.rgb *= (0.97 + 0.05 * soft.a) * (1.0 - 0.16 * gRib * (0.5 + 0.5 * sin(vLane.x / 0.21 * 6.2832))) * (1.0 - 0.1 * smoothstep(${(E - 0.5).toFixed(2)}, ${(E - 0.3).toFixed(2)}, abs(vLane.x)) * (1.0 - smoothstep(${(E - 0.3).toFixed(2)}, ${(E - 0.1).toFixed(2)}, abs(vLane.x))));
    diffuseColor.a = vAlpha * 0.96;`,
  normal: `{ vec3 turn = vSide * cos(vLane.x / 0.21 * 6.2832) * 0.42 * gRib;
    #ifdef FINE
      turn += vec3(lump.r - 0.5, 0.0, lump.g - 0.5) * (abs(vLane.x) > ${(E - 0.32).toFixed(2)} ? 0.8 : 0.1) * (1.0 - smoothstep(8.0, 40.0, dist));
    #endif
    normal = normalize(normal + (viewMatrix * vec4(turn, 0.0)).xyz); }`,
});
class Ribbon {
  constructor(scene) {
    const g = new THREE.BufferGeometry(), N = MAX * 2 * ROW, idx = new Uint32Array(MAX * (ROW - 1) * 6); let q = 0; this.parts = {};
    for (let s = 0; s < MAX; s++) for (let i = 0; i < ROW - 1; i++) { const a = s * 2 * ROW + i, b = a + ROW; idx[q++] = a; idx[q++] = b; idx[q++] = a + 1; idx[q++] = a + 1; idx[q++] = b; idx[q++] = b + 1; }
    for (const [k, size] of [['position', 3], ['normal', 3], ['lane', 4]]) { this.parts[k] = new THREE.BufferAttribute(new Float32Array(N * size), size).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, this.parts[k]); }
    g.setIndex(new THREE.BufferAttribute(idx, 1)); g.setDrawRange(0, 0); this.seq = 0; this.kept = { from: null, row: null };
    this.mesh = new THREE.Mesh(g, corduroy()); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.renderOrder = 0.5; scene.add(this.mesh);
  }
  row(o) {
    const sx = Math.cos(o.yaw), sz = -Math.sin(o.yaw), out = []; surfaceNormal(o.x, o.z, n);
    for (const [w, h, a] of ACROSS) { const x = o.x + sx * w, z = o.z + sz * w; out.push([x, surfaceHeight(x, z) + 0.03 + h, z, n.x, n.y, n.z, w, a, o.yaw]); } return out;
  }
  add(a, b, t) {
    const A = this.kept.from === a ? this.kept.row : this.row(a), B = this.row(b), s = this.seq++ % MAX, { position, normal, lane } = this.parts, from = s * 2 * ROW; this.kept = { from: b, row: B }; let v = from;
    for (const r of [A, B]) for (const q of r) { position.setXYZ(v, q[0], q[1], q[2]); normal.setXYZ(v, q[3], q[4], q[5]); lane.setXYZW(v, q[6], q[7], t, q[8]); v++; }
    for (const p of [position, normal, lane]) { p.addUpdateRange(from * p.itemSize, 2 * ROW * p.itemSize); p.needsUpdate = true; }
    this.mesh.geometry.setDrawRange(0, Math.min(this.seq, MAX) * (ROW - 1) * 6);
  }
  sent() { for (const p of Object.values(this.parts)) p.clearUpdateRanges(); }
}

// ---- Squares of my order that are still to do, laid over the snow two by two
const TODO = 2200;
class Todo {
  constructor(scene) {
    const g = new THREE.BufferGeometry(), idx = []; for (let i = 0; i < TODO; i++) idx.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3);
    this.pos = new THREE.BufferAttribute(new Float32Array(TODO * 12), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.pos); g.setIndex(idx); g.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffa400, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 0.7; this.mesh.visible = false; scene.add(this.mesh);
    this.n = 0; this.tiles = []; this.made = 0; this.look = 0;
  }
  update(dt, order) {
    if (!order) { this.mesh.visible = false; this.n = 0; return; }
    if (this.n !== order.n) {
      this.n = order.n; this.made = 0; this.look = 0; const big = new Map();
      for (const k of order.left) { const m = middle(k), i = Math.floor(m.x / (2 * CELL)), j = Math.floor(m.z / (2 * CELL)), q = i * 65536 + j; let o = big.get(q); if (!o) big.set(q, (o = { x: i * 2 * CELL, z: j * 2 * CELL, keys: [] })); o.keys.push(k); }
      this.tiles = [...big.values()].slice(0, TODO); this.mesh.geometry.setDrawRange(0, 0);
    }
    this.mesh.visible = true;
    for (let i = 0; i < 90 && this.made < this.tiles.length; i++, this.made++) { const t = this.tiles[this.made], a = 0, b = 2 * CELL; [[a, a], [b, a], [a, b], [b, b]].forEach(([x, z], c) => this.pos.setXYZ(this.made * 4 + c, t.x + x, surfaceHeight(t.x + x, t.z + z) + 0.07, t.z + z)); this.send(this.made); }
    this.mesh.geometry.setDrawRange(0, this.made * 6);
    // A few tiles at a time are looked at again; the ones done shrink to nothing.
    for (let i = 0; i < 160 && this.made; i++) { this.look = (this.look + 1) % this.made; const t = this.tiles[this.look]; if (t.gone || t.keys.some((k) => order.left.has(k))) continue; t.gone = true; for (let c = 1; c < 4; c++) this.pos.setXYZ(this.look * 4 + c, this.pos.getX(this.look * 4), this.pos.getY(this.look * 4), this.pos.getZ(this.look * 4)); this.send(this.look); }
  }
  send(i) { this.pos.addUpdateRange(i * 12, 12); this.pos.needsUpdate = true; }
  sent() { this.pos.clearUpdateRanges(); }
}

// ---- Light in front of a machine
function soft() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 1, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(0.14, 'rgba(255,255,255,.55)'); r.addColorStop(0.4, 'rgba(255,255,255,.13)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }
const LONG = 13, WIDE = 9;
class Beam {
  constructor(scene, map) {
    const g = new THREE.BufferGeometry(), idx = [], col = new Float32Array(LONG * WIDE * 3); this.grid = [];
    for (let i = 0; i < LONG; i++) for (let j = 0; j < WIDE; j++) {
      const f = i / (LONG - 1), s = j / (WIDE - 1) * 2 - 1, d = 4.2 + 36 * f ** 1.5, b = 0.42 * (1 - f) ** 1.3 * Math.min(1, f * 7 + 0.25) * (1 - s * s) ** 1.2; this.grid.push([s * (2.6 + d * 0.38), d]); col.set([b, b * 0.93, b * 0.78], (i * WIDE + j) * 3);
      if (i < LONG - 1 && j < WIDE - 1) { const a = i * WIDE + j; idx.push(a, a + WIDE, a + 1, a + 1, a + WIDE, a + WIDE + 1); }
    }
    this.pos = new THREE.BufferAttribute(new Float32Array(LONG * WIDE * 3), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.pos); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1.2; scene.add(this.mesh);
    const sprite = (color, size) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); s.scale.setScalar(size); s.renderOrder = 3; scene.add(s); return s; };
    this.lamps = [sprite(0xfff0d0, 3.4), sprite(0xfff0d0, 3.4), sprite(0xff8a10, 3)]; this.hide();
  }
  hide() { this.mesh.visible = false; for (const s of this.lamps) s.visible = false; this.last = null; }
  show(o, night, cam, time) {
    const s = Math.sin(o.yaw), c = Math.cos(o.yaw), l = this.last; this.mesh.visible = night > 0.05; this.mesh.material.color.setScalar(night);
    if (this.mesh.visible && !(l && Math.abs(l.x - o.pos.x) + Math.abs(l.z - o.pos.z) < 0.04 && Math.abs(l.yaw - o.yaw) < 0.002)) { this.last = { x: o.pos.x, z: o.pos.z, yaw: o.yaw }; this.grid.forEach(([w, d], i) => { const x = o.pos.x + s * d + c * w, z = o.pos.z + c * d - s * w; this.pos.setXYZ(i, x, surfaceHeight(x, z) + 0.16, z); }); this.pos.needsUpdate = true; }
    const at = (sprite, x, y, z) => sprite.position.set(x, y, z).applyQuaternion(Q.setFromUnitVectors(UP, o.up || UP).multiply(Q2.setFromAxisAngle(UP, o.yaw))).add(o.pos), facing = clamp(((cam.x - o.pos.x) * s + (cam.z - o.pos.z) * c) / Math.max(1, cam.distanceTo(o.pos)) * 1.6, 0, 1);
    at(this.lamps[0], 0.48, 3.33, 1.32); at(this.lamps[1], -0.48, 3.33, 1.32); at(this.lamps[2], 0, 3.45, 0.35);
    const blink = Math.max(0, Math.sin(time * 7)) ** 3; for (const [i, k] of [[0, facing], [1, facing], [2, blink]]) { const m = this.lamps[i]; m.material.opacity = k * (0.25 + 0.75 * night); m.visible = m.material.opacity > 0.02; }
  }
}
const Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion();

// ---- Garage
function hall(scene, g) {
  const { w, d, h } = HALL, root = new THREE.Group(), solid = [], lit = [], put = (geo, c, k) => solid.push([geo, c, k]), WALL = 0x39424f, TRIM = 0xd0121f; root.position.set(g.x, g.y, g.z); root.rotation.y = g.yaw;
  const doors = [[-2.6, 5.9, 4.5], [4.9, 1.1, 2.15]]; // a wide gate and a door for people: middle, width, height
  put(box(w + 0.5, 3.2, d + 0.5, 0, -1.62, 0), 0x8b8f99); put(box(6.6, 0.12, 5.4, -2.6, -0.03, d / 2 + 2.6, 0.02), 0x9a9ea8);
  // Walls of ribbed sheet on a plinth; the front stands around the openings.
  const rib = (x0, x1, y0, y1, z, out) => { put(box(x1 - x0, y1 - y0, 0.12, (x0 + x1) / 2, (y0 + y1) / 2, z), WALL, METAL); for (let x = x0 + 0.15; x < x1 - 0.05; x += 0.3) put(box(0.11, y1 - y0, 0.05, x, (y0 + y1) / 2, z + out * 0.08), 0x465061, METAL); };
  const edge = d / 2; rib(-w / 2, w / 2, 0, h, -edge, -1); rib(-w / 2, -5.55, 0, h, edge, 1); rib(0.35, 4.35, 0, h, edge, 1); rib(5.45, w / 2, 0, h, edge, 1); rib(-5.55, 0.35, 4.5, h, edge, 1); rib(4.35, 5.45, 2.15, h, edge, 1);
  for (const s of [1, -1]) { put(box(0.12, h, d, s * w / 2, h / 2, 0), WALL, METAL); for (let z = -edge + 0.2; z < edge; z += 0.3) put(box(0.05, h, 0.11, s * (w / 2 + 0.08), h / 2, z), 0x465061, METAL); put(box(0.2, 0.7, d + 0.1, s * (w / 2 + 0.05), 0.35, 0), 0x8b8f99); }
  for (const x of [-w / 2, w / 2]) for (const z of [-edge, edge]) put(box(0.3, h, 0.3, x, h / 2, z), TRIM, METAL);
  // Roof: shallow, with snow, icicles, vents and gutters
  for (const s of [1, -1]) { const a = 0.14, l = d / 2 + 0.75; put(box(w + 1.1, 0.16, l + 0.05, 0, h + 0.36, s * l / 2 * Math.cos(a), s * a), 0x23283a, METAL); put(pillow(w + 0.9, 0.42, l - 0.1, g.n + s).rotateX(s * a).translate(0, h + 0.62, s * l / 2 * Math.cos(a)), 0xf6faff, SNOW); }
  for (let i = 0; i < 26; i++) { const x = -w / 2 - 0.3 + i * (w + 0.6) / 25, l = 0.16 + 0.34 * Math.abs(Math.sin(i * 2.3 + g.n)); put(new THREE.ConeGeometry(0.035, l, 6).rotateX(PI).translate(x, h + 0.02 - l / 2, edge + 0.72), 0xcfe6f4, 0); } put(box(w + 1.2, 0.1, 0.14, 0, h + 0.1, edge + 0.74), TRIM, METAL);
  for (const x of [-4, 3.6]) { put(cyl(0.26, 0.9, x, h + 1.05, -2), 0x8c97a8); put(new THREE.ConeGeometry(0.42, 0.26, 16).translate(x, h + 1.62, -2), 0x596078); }
  // Gate: frame, rail, slats rolled up, one hanging low; stripes on the posts
  const [gx, gw, gh] = doors[0]; for (const s of [1, -1]) { for (let i = 0; i < 9; i++) put(box(0.26, 0.5, 0.26, gx + s * (gw / 2 + 0.06), 0.25 + i * 0.5, edge + 0.08), i % 2 ? 0x15161c : 0xffc531, METAL); } put(box(gw + 0.4, 0.34, 0.34, gx, gh + 0.12, edge + 0.1), TRIM, METAL); for (let i = 0; i < 4; i++) put(box(gw - 0.1, 0.2, 0.05, gx, gh - 0.14 - i * 0.215, edge - 0.02), 0xaab2c0, METAL);
  // Inside: floor, back wall with tools, workbench, tyres, a second machine is drawn apart
  put(box(w - 0.3, 0.06, d - 0.3, 0, 0.03, 0), 0x7a7e88, PLASTER); put(box(4.6, 0.09, 0.8, 3.9, 0.95, -edge + 0.6), 0x6b4a2e, WOOD); for (const x of [1.8, 3.9, 6]) put(box(0.1, 0.92, 0.7, x, 0.46, -edge + 0.6), 0x4a2e1a, WOOD);
  put(box(4.4, 1.5, 0.05, 3.9, 2.1, -edge + 0.12), 0x8a6238, WOOD); for (let i = 0; i < 13; i++) put(box(0.05, 0.35 + 0.25 * Math.abs(Math.sin(i * 1.7)), 0.04, 2 + i * 0.32, 2.1, -edge + 0.18), i % 3 ? 0xaab2c0 : 0xd0121f, i % 3 ? METAL : 0); for (let i = 0; i < 4; i++) put(new THREE.TorusGeometry(0.36, 0.13, 10, 22).rotateX(PI / 2).translate(6, 0.16 + i * 0.25, -1), 0x15161c); put(box(1.3, 1.2, 0.6, 1, 0.66, -edge + 0.5), 0xd0121f); for (let i = 0; i < 4; i++) put(box(1.2, 0.03, 0.02, 1, 0.3 + i * 0.27, -edge + 0.81), 0xc8d0da, METAL);
  // Door for people, window, shovels, bench, snow fence
  put(box(1.0, 2.1, 0.07, 4.9, 1.05, edge + 0.02), 0xd0121f); put(box(0.05, 0.05, 0.12, 5.28, 1.05, edge + 0.1), 0xc8d0da, METAL); lit.push([box(0.6, 0.62, 0.03, 4.9, 1.55, edge + 0.06), 0xffd890, 0.6], [box(1.9, 1.1, 0.04, 2.35, 1.75, edge + 0.13), 0xffd890, 0.7]); for (const [x, y, ww, hh] of [[2.35, 2.34, 2.1, 0.1], [2.35, 1.16, 2.2, 0.12], [1.36, 1.75, 0.1, 1.2], [3.34, 1.75, 0.1, 1.2], [2.35, 1.75, 0.05, 1.1]]) put(box(ww, hh, 0.12, x, y, edge + 0.16), 0xe9ecf2); put(pillow(2.2, 0.14, 0.24, 3).translate(2.35, 1.29, edge + 0.24), 0xf6faff, SNOW);
  for (const [i, x] of [0.75, 1.02].entries()) { put(box(0.035, 1.35, 0.035, x, 0.95, edge + 0.32 - i * 0.03, -0.1), 0x8a6238, WOOD); put(box(0.3, 0.4, 0.03, x, 0.24, edge + 0.42, -0.1), i ? 0xffc531 : 0x596078); } put(box(1.7, 0.07, 0.4, 6.15, 0.48, edge + 0.55), 0x8a6238, WOOD); for (const x of [5.5, 6.8]) put(box(0.08, 0.46, 0.36, x, 0.23, edge + 0.55), 0x5c4028, WOOD);
  // Lamps over the gate and along the wall
  for (const x of [gx - 1.9, gx + 1.9, 4.9]) { const y = x > 4 ? 2.6 : 5.0; put(box(0.06, 0.06, 0.62, x, y + 0.14, edge + 0.4), 0x30343f); put(new THREE.ConeGeometry(0.24, 0.2, 16, 1, true).translate(x, y + 0.08, edge + 0.68), 0x30343f); lit.push([new THREE.SphereGeometry(0.1, 12, 8).translate(x, y + 0.02, edge + 0.68), 0xffe2a8, 1]); }
  for (const x of [-5, -0.3]) lit.push([box(0.12, 0.06, 5, x, h - 0.4, -0.5), 0xe8f2ff, 1]);
  // Fuel tank beside the hall, on a cradle, with a pump
  const T = (geo) => geo.translate(-9.6, surfaceHeight(g.tank.x, g.tank.z) - g.y, 2.5); put(T(new THREE.CylinderGeometry(0.95, 0.95, 2.6, 26).rotateX(PI / 2).translate(0, 1.55, 0)), 0xe9ecf2, 0); for (const z of [1.3, -1.3]) put(T(new THREE.SphereGeometry(0.95, 24, 10, 0, PI * 2, 0, PI / 2).scale(1, 0.3, 1).rotateX(z > 0 ? PI / 2 : -PI / 2).translate(0, 1.55, z)), 0xe9ecf2, 0); for (const z of [0.8, -0.8]) put(T(box(1.7, 0.75, 0.22, 0, 0.35, z)), 0x596078); put(T(box(1.93, 0.2, 2.62, 0, 1.5, 0)), 0xd0121f, 0); put(T(pillow(1.3, 0.2, 2.6, 7).translate(0, 2.56, 0)), 0xf6faff, SNOW); put(T(box(0.45, 1.25, 0.35, 0.2, 0.62, 1.85)), 0xffc531); put(T(box(0.3, 0.2, 0.02, 0.2, 1.0, 2.03)), 0x15161c);
  const m = new THREE.Mesh(merge(solid), painted(THREE.DoubleSide)); m.castShadow = m.receiveShadow = true; root.add(m, new THREE.Mesh(merge(lit), glow));
  const sign = (text, sw, sh, x, y, z, o = {}) => { const s = textPlane(text, sw, sh, o); s.position.set(x, y, z); root.add(s); }; sign(g.name, 5.6, 0.72, gx, 5.12 + 0.05, edge + 0.31, { bg: '#d0121f', fg: '#ffffff', edge: '#ffffff' }); sign('NOĆNA SMJENA 18–6 h', 3.1, 0.36, 2.4, 3.1, edge + 0.2, { bg: '#ffc531', fg: '#15161c' }); sign('DIESEL', 1.3, 0.3, -9.6 + 0.0, surfaceHeight(g.tank.x, g.tank.z) - g.y + 1.52, 2.5 + 1.62, { bg: '#d0121f' });
  addCullable(scene, root, g.x, g.z, 900);
}

export class GroomView {
  constructor(scene) {
    this.ribbon = new Ribbon(scene); this.todo = new Todo(scene); const map = soft(); this.beams = [0, 1, 2].map(() => new Beam(scene, map)); this.time = 0; this.root = new THREE.Group(); scene.add(this.root);
    const ring = new THREE.CylinderGeometry(1.5, 1.5, 0.9, 20, 1, true), mat = new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false });
    this.yards = garages.map((g) => {
      hall(scene, g); const m = new THREE.Mesh(ring, mat); m.position.set(g.ring.x, g.ring.y + 0.35, g.ring.z); m.visible = false; scene.add(m); const up = new THREE.Vector3(), inside = local(g, -2.6, -0.4);
      return { g, ring: m, show: [[g.start, surfaceHeight(g.start.x, g.start.z)], [inside, g.y + 0.06]].map(([p, y], i) => ({ at: new THREE.Vector3(p.x, y, p.z), up: i ? UP : surfaceNormal(p.x, p.z, up).clone(), model: null })) };
    });
  }
  lay(a, b, t) { this.ribbon.add(a, b, t); }
  /** list: every vehicle out there; order of my shift; show: rings may be seen. */
  update(dt, list, order, cam, state, hour, show, taken = null) {
    this.time += dt; ribbon.uNow.value = age.now(); this.todo.update(dt, order);
    const size = 1 + Math.sin(this.time * 3) * 0.06, night = state?.night ?? 0;
    for (const y of this.yards) {
      const d = Math.hypot(y.g.x - cam.x, y.g.z - cam.z); y.ring.visible = show && d < 260 && isNight(hour); y.ring.scale.set(size, 1, size);
      for (const s of y.show) { if (d < 700 && !s.model) { s.model = new Model(this.root, 'cat'); s.model.update(0, s.at, y.g.yaw, s.up); break; } if (s.model) s.model.root.visible = d < 700 && !(taken === y.g.area && s === y.show[0]) && !list.some((o) => Math.hypot(o.pos.x - s.at.x, o.pos.z - s.at.z) < 6.5); }
    }
    const cats = list.filter((o) => o.kind === 'cat' && o.power > 0).map((o) => [o.pos.distanceTo(cam), o]).filter(([d]) => d < 900).sort((a, b) => a[0] - b[0]);
    this.beams.forEach((b, i) => { if (cats[i]) b.show(cats[i][1], night, cam, this.time); else b.hide(); });
  }
  sent() { this.ribbon.sent(); this.todo.sent(); }
}
/** Where the real light of my own groomer is: ahead of the blade, over the snow. */
export const lampOf = (at, yaw) => V.set(at.x + Math.sin(yaw) * 9, at.y + 4.2, at.z + Math.cos(yaw) * 9);
