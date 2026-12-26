// Draws the avalanches: warning boards beside the slopes, the crack, tumbling blocks and a cloud of snow, the heap that stays behind, and airbags.
import * as THREE from '../vendor/three.module.js';
import { PATHS, half, spot } from './avaline.js';
import { areas, getTerrainHeight, surfaceHeight } from './world.js';
import { COLORS, RELOAD } from './avalanche.js';
import { addCullable, canvasTexture, merge, pillow } from './scenery.js';
import { METAL, SNOW, WOOD, painted } from './surfaces.js';

const BLOCKS = 320, ROWS = 26, COLS = 19, PUFFS = 520, POOL = 3, CELL = 4, PI = Math.PI, box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), frac = (v) => v - Math.floor(v);
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();

/** Heights of one slope, asked for once each. */
class Ground {
  constructor(p) { this.p = p; this.h = new Map(); }
  node(i, j) { const k = i * 64 + j; let h = this.h.get(k); if (h === undefined) { const q = spot(this.p, i * CELL, j * CELL); this.h.set(k, (h = getTerrainHeight(q.x, q.z))); } return h; }
  at(s, w) { const u = s / CELL, v = w / CELL, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; return (this.node(i, j) * (1 - a) + this.node(i + 1, j) * a) * (1 - b) + (this.node(i, j + 1) * (1 - a) + this.node(i + 1, j + 1) * a) * b; }
}
/** The edge runs ahead in tongues. */
const tongue = (w, n) => 2.6 * Math.sin(w * 0.31 + n * 2) + 1.7 * Math.sin(w * 0.83 + n);
/** A lump of wind-packed snow with flat broken sides. */
function lump() {
  const g = new THREE.IcosahedronGeometry(0.5, 2), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), k = 0.86 + 0.2 * frac(Math.sin(Math.round(x * 50) * 12.9898 + Math.round(y * 50) * 78.233 + Math.round(z * 50) * 37.719) * 43758.5453); a.setXYZ(i, x * k * 1.25, y * k * 0.8, z * k); } g.computeVertexNormals();
  const m = g.attributes.normal; for (let i = 0; i < m.count; i++) { P.fromBufferAttribute(a, i).normalize().multiplyScalar(5).add(S.fromBufferAttribute(m, i)).normalize(); m.setXYZ(i, P.x, P.y, P.z); } // worn round, with a hint of broken sides
  return g;
}
function boardTexture(level) {
  return canvasTexture(256, (g, n) => {
    g.fillStyle = '#ffd21f'; g.fillRect(0, 0, n, n); g.strokeStyle = '#15161c'; g.lineWidth = 9; g.strokeRect(9, 9, n - 18, n - 18); g.fillStyle = '#15161c'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.beginPath(); g.moveTo(28, 40); g.lineTo(212, 128); g.lineTo(28, 128); g.fill(); g.fillStyle = '#ffd21f'; for (const [x, y, r] of [[96, 92, 9], [122, 106, 11], [150, 118, 8], [78, 104, 10]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } // snow coming down a slope
    g.strokeStyle = '#15161c'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(186, 66); g.lineTo(200, 92); g.lineTo(184, 108); g.moveTo(200, 92); g.lineTo(216, 104); g.moveTo(178, 82); g.lineTo(208, 74); g.stroke(); g.fillStyle = '#15161c'; g.beginPath(); g.arc(182, 52, 10, 0, 7); g.fill();
    g.font = 'bold 25px Verdana, sans-serif'; g.fillText('LAVINSKA OPASNOST', n / 2, 152, n - 36);
    const w = (n - 40) / 5; for (let i = 1; i <= 5; i++) { g.fillStyle = `#${COLORS[i].toString(16).padStart(6, '0')}`; g.globalAlpha = i === level ? 1 : 0.35; g.fillRect(20 + (i - 1) * w + 2, 174, w - 4, 56); g.globalAlpha = 1; if (i === level) { g.lineWidth = 6; g.strokeStyle = '#15161c'; g.strokeRect(20 + (i - 1) * w + 2, 174, w - 4, 56); } g.fillStyle = i > 3 && i === level ? '#ffffff' : '#15161c'; g.font = `bold ${i === level ? 44 : 26}px Verdana, sans-serif`; g.fillText(String(i), 20 + (i - 0.5) * w, 204); }
  });
}

/** One avalanche on the screen: blocks, and the wall of snow where it broke off. */
class Fall {
  constructor(scene, geo, snow) {
    this.blocks = new THREE.InstancedMesh(geo, snow, BLOCKS); this.blocks.castShadow = this.blocks.receiveShadow = true; this.blocks.frustumCulled = false; this.blocks.visible = false; scene.add(this.blocks);
    const n = 41, pos = new Float32Array(n * 4 * 3), idx = []; for (let i = 0; i < n - 1; i++) for (let r = 0; r < 3; r++) { const a = i * 4 + r; idx.push(a, a + 4, a + 1, a + 1, a + 4, a + 5); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); const c = new Float32Array(n * 4 * 3); for (let i = 0; i < n; i++) [[0.93, 0.96, 1], [0.8, 0.87, 0.96], [0.42, 0.52, 0.68], [0.72, 0.8, 0.92]].forEach((q, r) => c.set(q, (i * 4 + r) * 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 12), 3));
    this.wall = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide })); this.wall.frustumCulled = false; this.wall.visible = false; this.wall.receiveShadow = true; scene.add(this.wall); this.slide = null;
    // The moving snow itself: a churned blanket under the blocks.
    const turf = []; for (let r = 0; r < ROWS - 1; r++) for (let k = 0; k < COLS - 1; k++) { const a = r * COLS + k; turf.push(a, a + 1, a + COLS, a + 1, a + COLS + 1, a + COLS); } const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ROWS * COLS * 3), 3)); b.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(ROWS * COLS * 3), 3)); b.setIndex(turf);
    this.body = new THREE.Mesh(b, snow); this.body.receiveShadow = true; this.body.frustumCulled = this.body.visible = false; scene.add(this.body);
  }
  /** The crack across the slope at s: high is 0.05 for the warning, 1 once it has gone. */
  crown(ground, s, high) {
    const { p } = ground, a = this.wall.geometry.attributes.position, wide = half(p, s) - 1; for (let i = 0; i < 41; i++) {
      const k = i / 20 - 1, w = k * wide, h = (0.35 + 0.75 * (1 - k * k)) * high, jag = Math.sin(i * 1.7) * 0.9 + Math.sin(i * 4.1 + 1) * 0.5 + 5 * k * k, up = Math.max(0, s + jag); [[-0.6, 0.03], [0, 0.05 + 0.1 * high], [0.1 + 0.1 * high, 0.04 - h * 0.1], [0.5 + 1.6 * high, 0.035]].forEach(([d, y], r) => { const q = spot(p, up + d, w); a.setXYZ(i * 4 + r, q.x, ground.at(up + d, w) + y + (r < 2 ? h * 0.9 : 0), q.z); });
    } a.needsUpdate = true; this.wall.geometry.computeVertexNormals(); this.wall.visible = true;
  }
  set(slide, ground) { this.slide = slide; this.ground = ground; this.done = false; this.crown(ground, slide.s0, 1); this.blocks.visible = true; }
  clear() { this.slide = null; this.blocks.visible = this.wall.visible = this.body.visible = false; }
  /** Blocks t seconds after it broke off; they roll with the front and lie still in the end. */
  draw(t, cam) {
    const { slide, ground } = this, { p } = slide, now = slide.t0 + t, end = t >= slide.end, front = slide.front(now), q = spot(p, front), far = Math.hypot(q.x - cam.x, q.z - cam.z); this.blocks.visible = this.wall.visible = this.body.visible = far < 1400; if (far > 1400 || this.done) return; const grown = Math.min(1, (front - slide.s0) / 40), slow = 1 - Math.min(1, slide.speed(now) / 13), long = (46 - 24 * slow) * grown; // it piles up where it stops
    const v = this.body.geometry.attributes.position, drift = front * 0.75; for (let r = 0; r < ROWS; r++) { const f = r / (ROWS - 1), s = Math.max(slide.s0, front + 0.6 - (long + 7) * f), rise = Math.min(1, f * 7) * (1 - f) ** 0.7 * (1.5 - 0.95 * slow) * grown; for (let k = 0; k < COLS; k++) {
      const u = k / (COLS - 1) * 2 - 1, w = u * (half(p, s) - 1), lobe = tongue(w, p.n) * (1 - f), at = spot(p, s + lobe, w), rough = 0.62 + 0.38 * Math.sin((s - drift) * 0.9 + k * 2.3) * Math.sin(k * 1.31 + s * 0.35); v.setXYZ(r * COLS + k, at.x, ground.at(Math.max(0, s + lobe), w) - 0.12 + rise * Math.sqrt(Math.max(0, 1 - u * u)) * rough, at.z); } } v.needsUpdate = true; this.body.geometry.computeVertexNormals();
    for (let i = 0; i < BLOCKS; i++) {
      const a = frac(i * 0.618034), b = frac(i * 0.754878), c = frac(i * 0.56984), back = 0.5 + a * a * (long / Math.max(0.01, grown)), w = (b * 2 - 1) * (half(p, front) - 2) * (1 - 0.15 * (1 - a)), s = front - back * grown + tongue(w, p.n) * (1 - a) * grown, born = s > slide.s0 ? 1 : 0, size = (0.45 + 1.8 * c * c * c) * born * grown, turn = (s - slide.s0) / Math.max(0.6, size) * 0.9, hop = end ? 0 : Math.abs(Math.sin(turn * 0.7 + i)) * Math.min(1.7, slide.speed(now) * 0.09), at = spot(p, s, w);
      P.set(at.x, ground.at(Math.max(0, s), w) + size * 0.16 + hop, at.z); Q.setFromEuler(E.set(turn + c * 6, p.yaw[Math.max(0, Math.min(p.L, Math.round(s)))] + b * 2.4, c * 9 + turn * 0.3)); this.blocks.setMatrixAt(i, M.compose(P, Q, S.setScalar(Math.max(0.0001, size))));
    }
    this.blocks.instanceMatrix.needsUpdate = true; this.done = end;
  }
}

/** Two red cushions that rise from the backpack, around the head. */
function bagShape() {
  const parts = []; for (const e of [1, -1]) { const g = new THREE.SphereGeometry(0.5, 18, 14); g.scale(0.52, 0.98, 0.5).rotateZ(e * -0.28).translate(e * 0.3, 0.28, -0.3); parts.push([g, 0xe3202c]); } parts.push([new THREE.SphereGeometry(0.4, 16, 10).scale(1.15, 0.5, 0.6).translate(0, 0.62, -0.34), 0xe3202c], [box(0.3, 0.1, 0.02, 0, 0.62, -0.585), 0xffffff], ...[1, -1].map((e) => [box(0.05, 0.5, 0.02, e * 0.3, 0.26, -0.556), 0xffffff])); return merge(parts);
}

export class AvaView {
  constructor(scene, effects) {
    this.scene = scene; this.effects = effects; this.grounds = PATHS.map((p) => new Ground(p)); const geo = lump(); this.snow = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, emissive: 0xa3b4cc }); this.falls = Array.from({ length: POOL }, () => new Fall(scene, geo, this.snow)); this.crackAt = null; this.warm = 0;
    const c = document.createElement('canvas'); c.width = c.height = 64; const h = c.getContext('2d'); for (let i = 0; i < 30; i++) { const a = i * 2.4, r = 16 * Math.sqrt(i / 30), x = 32 + Math.cos(a) * r, y = 32 + Math.sin(a) * r, q = h.createRadialGradient(x, y, 0, x, y, 14); q.addColorStop(0, 'rgba(255,255,255,.28)'); q.addColorStop(1, 'rgba(255,255,255,0)'); h.fillStyle = q; h.fillRect(0, 0, 64, 64); }
    const map = new THREE.CanvasTexture(c); this.clouds = Array.from({ length: 2 }, () => { const g = new THREE.BufferGeometry(), shade = new Float32Array(PUFFS * 3); for (let i = 0; i < PUFFS; i++) { const l = 0.7 + 0.3 * frac(i * 0.3819); shade.set([l * 0.93, l * 0.97, l], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(shade, 3)); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PUFFS * 3), 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ map, size: 13, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false })); m.frustumCulled = false; m.visible = false; scene.add(m); return m; });
    this.boards = Array.from({ length: 6 }, (_, i) => (i ? new THREE.MeshStandardMaterial({ map: boardTexture(i), roughness: 0.6 }) : null)); this.signs = areas.map(() => []);
    const stand = merge([[new THREE.CylinderGeometry(0.06, 0.07, 3.1, 10).translate(-0.62, 1.15, -0.05), 0x6b4a2c, WOOD], [new THREE.CylinderGeometry(0.06, 0.07, 3.1, 10).translate(0.62, 1.15, -0.05), 0x6b4a2c, WOOD], [box(1.56, 1.56, 0.05, 0, 1.86, 0), 0x2b2f38, METAL], [box(1.62, 0.07, 0.12, 0, 2.66, 0), 0x2b2f38, METAL], [pillow(1.7, 0.16, 0.3, 4).translate(0, 2.72, 0), 0xffffff, SNOW], ...[-0.62, 0.62].flatMap((x) => [1.3, 2.4].map((y) => [new THREE.CylinderGeometry(0.03, 0.03, 0.02, 8).rotateX(PI / 2).translate(x, y, 0.035), 0x9aa4b5, METAL]))]);
    // Bamboo poles with a yellow and black rope across the way in.
    const poles = (list) => merge(list.flatMap(([x, y, z], i) => { const out = [[new THREE.CylinderGeometry(0.025, 0.03, 1.9, 8).translate(x, y + 0.6, z), 0xc9a558, WOOD], [box(0.2, 0.13, 0.02, x, y + 1.48, z), i % 2 ? 0x15161c : 0xffd21f]], n = list[i + 1]; if (n) for (let k = 0; k < 8; k++) { const a = k / 8, b = (k + 1) / 8, sag = (t) => 1.2 - 0.32 * 4 * t * (1 - t), A = new THREE.Vector3(x + (n[0] - x) * a, y + (n[1] - y) * a + sag(a), z + (n[2] - z) * a), B = new THREE.Vector3(x + (n[0] - x) * b, y + (n[1] - y) * b + sag(b), z + (n[2] - z) * b); out.push([new THREE.TubeGeometry(new THREE.LineCurve3(A, B), 1, 0.018, 5), k % 2 ? 0x15161c : 0xffd21f]); } return out; }));
    for (const p of PATHS) {
      const a = areas.findIndex((o) => o.id === p.area); for (const [s, e] of [[-3, 1], [-3, -1], [p.L * 0.42, 1], [p.L * 0.42, -1]]) {
        const w = e * (s < 0 ? 7 : half(p, s) + 2.5), q = spot(p, s, w), g = new THREE.Group(), post = new THREE.Mesh(stand, painted()), face = new THREE.Mesh(new THREE.PlaneGeometry(1.48, 1.48), this.boards[2]); post.castShadow = true; face.position.set(0, 1.86, 0.03); g.add(post, face); g.position.set(q.x, surfaceHeight(q.x, q.z), q.z); g.rotation.y = s < 0 ? q.yaw + PI : q.yaw - e * PI / 2 + PI; if (s > 0) g.rotation.y = q.yaw + e * PI / 2; this.signs[a].push(face); addCullable(scene, g, q.x, q.z, 420);
      }
      for (const e of [1, -1]) { const list = [9.5, 14, 18.5].map((w) => { const q = spot(p, -2.5, e * w); return [q.x, surfaceHeight(q.x, q.z), q.z]; }), o = list[0], m = new THREE.Mesh(poles(list.map((q) => q.map((v, i) => v - o[i]))), painted()); m.position.set(...o); m.castShadow = true; addCullable(scene, m, o[0], o[2], 320); }
    }
    const bag = bagShape(); this.bags = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(bag, painted()); m.castShadow = true; m.visible = false; scene.add(m); return m; }); this.shown = [];
  }
  /** ava: the rules; bags: [{ joints, k }], who has an open airbag and how full it is; levels: danger on every mountain */
  update(dt, ava, cam, now, levels, bags) {
    levels.forEach((l, i) => { if (this.shown[i] !== l) { this.shown[i] = l; for (const f of this.signs[i]) f.material = this.boards[l]; } });
    // The heights of a slope are gathered while somebody is only coming near.
    if (ava.here?.p && ava.zone) { const g = this.grounds[ava.here.p.n]; for (let k = 0; k < 24 && this.warm < 4000; k++, this.warm++) { const n = this.warm, w = Math.ceil(36 / CELL); g.node(Math.floor(n / (2 * w + 1)), n % (2 * w + 1) - w); } if (this.last !== g) { this.last = g; this.warm = 0; } }
    const on = [...ava.slides.values()].filter((s) => now < s.t0 + RELOAD); for (const f of this.falls) if (f.slide && !on.includes(f.slide)) f.clear();
    for (const s of on) if (!this.falls.some((f) => f.slide === s)) { const free = this.falls.find((f) => !f.slide) || this.falls.reduce((a, b) => (a.slide.t0 < b.slide.t0 ? a : b)); if (!free.slide || free.slide.t0 < s.t0) free.set(s, this.grounds[s.p.n]); }
    const spare = this.falls.find((f) => !f.slide), crack = ava.warned && ava.here.p; if (spare) { if (crack) { if (this.crackAt !== ava.warned) { this.crackAt = ava.warned; spare.crown(this.grounds[ava.here.p.n], Math.max(0, ava.here.s - 14), 0.12); } } else if (this.crackAt) { this.crackAt = null; for (const f of this.falls) if (!f.slide) f.wall.visible = false; } }
    // The glow is light that comes through the snow, gone at night
    let n = 0; const tone = this.effects.points.material.color; this.snow.emissiveIntensity = 0.42 * Math.min(1, tone.g);
    for (const f of this.falls) if (f.slide) { const t = now - f.slide.t0; f.draw(t, cam); if (t < f.slide.end + 5 && n < 2) this.cloud(this.clouds[n++], f, t, tone, cam); } for (; n < 2; n++) this.clouds[n].visible = false;
    this.bags.forEach((m, i) => { const o = bags[i]; m.visible = !!o && o.k > 0.02; if (!m.visible) return; const { pelvis: a, neck: b, shL, shR } = o.joints; Y.copy(b).sub(a).normalize(); X.copy(shL).sub(shR); X.addScaledVector(Y, -X.dot(Y)).normalize(); Z.crossVectors(X, Y); m.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z)); m.position.copy(b); m.scale.setScalar(o.k); });
  }
  cloud(m, f, t, tone, cam) {
    const { slide: s, ground } = f, { p } = s, now = s.t0 + t, front = s.front(now), v = s.speed(now), q = spot(p, front), a = m.geometry.attributes.position; m.visible = Math.hypot(q.x - cam.x, q.z - cam.z) < 1400; if (!m.visible) return; m.material.color.copy(tone); m.material.opacity = 0.9 * Math.min(1, t * 1.4) * Math.min(1, Math.max(0, (s.end + 5 - t) / 7));
    const tall = 0.35 + Math.min(1, v / 20) * 0.8; for (let i = 0; i < PUFFS; i++) {
      const r = frac(i * 0.618034), u = frac(i * 0.754878), roll = frac(t * (0.3 + 0.3 * r) + u), back = 2 + r * r * 62 - Math.sin(roll * PI) * 4, x = Math.max(s.s0, front - back), w = (frac(i * 0.56984) * 2 - 1) * (half(p, x) + 5), at = spot(p, x, w); a.setXYZ(i, at.x, ground.at(x, w) + 0.6 + Math.sin(roll * PI) * (4 + 11 * (1 - Math.abs(r - 0.3))) * tall * (1 - 0.5 * Math.abs(w) / 32), at.z);
    } a.needsUpdate = true;
  }
}
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
