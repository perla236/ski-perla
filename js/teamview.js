// What the team games look like: the rink with boards, goals and stands, the biathlon track with its range, sticks, puck, rifles, and the boards where a game begins.
import * as THREE from '../vendor/three.module.js';
import { textPlane } from './buildings.js';
import { blade } from './hockey.js';
import { HALF, ICE, LIGHTS, RANGE, RADIUS, RINGS, RINK, ROUND, ROW, STANDS, START, TRACK, discs, HIGH, laneAt } from './lakepark.js';
import { neonGate } from './races.js';
import { BOARDS } from './relayrace.js';
import { addCullable, canvasTexture, merge, pillow } from './scenery.js';
import { CLOTH, METAL, SNOW, WOOD, glow, painted } from './surfaces.js';
import { TEAMS } from './teamgame.js';
import { surfaceHeight } from './world.js';

const PI = Math.PI, box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), rod = (r, h, x = 0, y = 0, z = 0, k = 12) => new THREE.CylinderGeometry(r, r, h, k).translate(x, y, z);
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), COL = new THREE.Color();
const solid = (parts, side) => { const m = new THREE.Mesh(merge(parts), painted(side)); m.castShadow = m.receiveShadow = true; return m; };
const flat = (map, extra = {}) => new THREE.MeshStandardMaterial({ map, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, ...extra });

// ---- The rink
/** Points of the boards, evenly spaced: { a, b, na, nb } with the normal pointing out. */
function rim(step = 1.6) {
  const { L, W, r } = RINK, out = [], line = (a0, b0, a1, b1, na, nb) => { const n = Math.round(Math.hypot(a1 - a0, b1 - b0) / step); for (let i = 0; i < n; i++) out.push({ a: a0 + (a1 - a0) * i / n, b: b0 + (b1 - b0) * i / n, na, nb }); }, arc = (a, b, from) => { for (let i = 0; i < 10; i++) { const t = from + i / 10 * PI / 2; out.push({ a: a + Math.cos(t) * r, b: b + Math.sin(t) * r, na: Math.cos(t), nb: Math.sin(t) }); } };
  line(L, -W + r, L, W - r, 1, 0); arc(L - r, W - r, 0); line(L - r, W, -L + r, W, 0, 1); arc(-L + r, W - r, PI / 2); line(-L, W - r, -L, -W + r, -1, 0); arc(-L + r, -W + r, PI); line(-L + r, -W, L - r, -W, 0, -1); arc(L - r, -W + r, PI * 1.5); return out;
}
function iceTexture() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const g = c.getContext('2d'), k = 2048 / 60, x = (a) => 1024 + a * k, y = (b) => 512 + b * k, { L, W, r, goal } = RINK, line = (a, w, color, b = W) => { g.fillStyle = color; g.fillRect(x(a) - w * k / 2, y(-b), w * k, 2 * b * k); }, ring = (a, b, rad, color, w = 0.09) => { g.strokeStyle = color; g.lineWidth = w * k; g.beginPath(); g.arc(x(a), y(b), rad * k, 0, 7); g.stroke(); }, dot = (a, b, rad, color) => { g.fillStyle = color; g.beginPath(); g.arc(x(a), y(b), rad * k, 0, 7); g.fill(); };
  g.fillStyle = '#eef6fb'; g.fillRect(0, 0, 2048, 1024); for (let i = 0; i < 1500; i++) { g.strokeStyle = `rgba(${i % 3 ? '255,255,255' : '150,185,210'},${0.1 + (i % 7) * 0.03})`; g.lineWidth = 1; const px = (i * 733) % 2048, py = (i * 397) % 1024, t = i * 1.7; g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + Math.cos(t) * 40, py + Math.sin(t) * 40, px + Math.cos(t + 0.8) * 90, py + Math.sin(t + 0.8) * 90); g.stroke(); }
  line(-8.5, 0.3, '#1c5fd0'); line(8.5, 0.3, '#1c5fd0'); line(0, 0.3, '#d8202f'); g.fillStyle = '#ffffff'; for (let i = 0; i < 15; i++) g.fillRect(x(-0.05), y(-W + i * 2 + 0.7), 0.1 * k, 0.6 * k);
  for (const s of [-1, 1]) { const G = s * goal; g.fillStyle = '#9fd0f2'; g.beginPath(); g.arc(x(G), y(0), 1.9 * k, s > 0 ? PI / 2 : -PI / 2, s > 0 ? PI * 1.5 : PI / 2); g.fill(); g.strokeStyle = '#d8202f'; g.lineWidth = 0.06 * k; g.stroke(); const b = W - r + Math.sqrt(Math.max(0, r * r - (goal - L + r) ** 2)); line(G, 0.07, '#d8202f', b); for (const t of [-1, 1]) { ring(s * 18, t * 7.5, 3.9, '#d8202f'); dot(s * 18, t * 7.5, 0.32, '#d8202f'); dot(s * 7, t * 7.5, 0.28, '#d8202f'); } }
  ring(0, 0, 3.9, '#1c5fd0'); dot(0, 0, 0.22, '#1c5fd0'); g.save(); g.translate(1024, 512); g.fillStyle = 'rgba(28,95,208,.2)'; g.beginPath(); g.moveTo(-2.7 * k, 1.7 * k); g.lineTo(-0.7 * k, -2 * k); g.lineTo(0.3 * k, -0.3 * k); g.lineTo(1 * k, -1.3 * k); g.lineTo(2.8 * k, 1.7 * k); g.fill(); g.restore();
  g.font = `900 ${1.25 * k}px Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const [a, t, color] of [[-13, 'PLANINA', 'rgba(216,32,47,.32)'], [13, 'JEZERO', 'rgba(28,95,208,.32)']]) { g.save(); g.translate(x(a), y(0)); g.rotate(a < 0 ? PI / 2 : -PI / 2); g.fillStyle = color; g.fillText(t, 0, 0, 7 * k); g.restore(); }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; return map;
}
const ADS = [['ATOMIC', '#c8102e', '#fff'], ['SALOMON', '#111', '#fff'], ['OŽUJSKO', '#f4f4f4', '#c8102e'], ['RED BULL', '#12216b', '#ffcc00'], ['HEAD', '#ffb81c', '#111'], ['ROSSIGNOL', '#fff', '#d8202f'], ['JAMNICA', '#0f7dc2', '#fff'], ['BURTON', '#15161c', '#fff']];
function adTexture() { const c = document.createElement('canvas'); c.width = 512; c.height = 1024; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '88px Impact, sans-serif'; ADS.forEach(([t, bg, fg], i) => { g.fillStyle = bg; g.fillRect(0, i * 128, 512, 128); g.fillStyle = fg; g.fillText(t, 256, i * 128 + 68, 470); }); const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; m.anisotropy = 4; return m; }
function rink(root) {
  const pts = rim(), n = pts.length, solidParts = [], put = (g, c, k) => solidParts.push([g, c, k]), glass = [], shape = new THREE.Shape(pts.map((p) => new THREE.Vector2(p.a, -p.b))), ice = new THREE.ShapeGeometry(shape).rotateX(-PI / 2), uv = ice.attributes.uv, pos = ice.attributes.position;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 60 + 0.5, 0.5 - pos.getZ(i) / 30.0); ice.translate(0, 0.02, 0); const sheet = new THREE.Mesh(ice, flat(iceTexture(), { roughness: 0.1, metalness: 0.05 })); sheet.receiveShadow = true; root.add(sheet);
  const along = (g, p, q, out, y) => { const a = (p.a + q.a) / 2, b = (p.b + q.b) / 2, l = Math.hypot(q.a - p.a, q.b - p.b), yaw = Math.atan2(-(q.b - p.b), q.a - p.a); return g(l + 0.03).rotateY(yaw).translate(a + p.na * out, y, b + p.nb * out); };
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % n]; put(along((l) => box(l, 0.86, 0.09), p, q, 0.06, 0.63), 0xf7f9fc); put(along((l) => box(l, 0.2, 0.12), p, q, 0.05, 0.1), 0xffc531); put(along((l) => box(l, 0.07, 0.17), p, q, 0.07, 1.09), 0x1c5fd0); if (i % 2 === 0) put(box(0.08, 1.05, 0.1, p.a + p.na * 0.17, 0.52, p.b + p.nb * 0.17), 0x8c97a8, METAL);
    if (Math.abs(p.a) > RINK.L - RINK.r - 0.1 && Math.abs(q.a) > RINK.L - RINK.r - 0.1) { glass.push(along((l) => new THREE.PlaneGeometry(l, 1.7), p, q, 0.07, 1.95)); put(rod(0.03, 1.75, p.a + p.na * 0.07, 1.97, p.b + p.nb * 0.07, 8), 0xaab2c0, METAL); put(along((l) => box(l, 0.04, 0.05), p, q, 0.07, 2.82), 0xaab2c0, METAL); }
  });
  const g = new THREE.BufferGeometry(), all = glass.map((x) => x.toNonIndexed()); for (const [k, size] of [['position', 3], ['normal', 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(all.flatMap((x) => [...x.attributes[k].array]), size));
  const pane = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xd6ecf8, roughness: 0.05, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false })); pane.renderOrder = 2; root.add(pane);
  // Goals: round posts, a frame on the ice, a net that hangs inwards
  const net = canvasTexture(64, (c, s) => { c.clearRect(0, 0, s, s); c.strokeStyle = '#fff'; c.lineWidth = 5; c.strokeRect(0, 0, s, s); c.beginPath(); c.moveTo(s / 2, 0); c.lineTo(s / 2, s); c.moveTo(0, s / 2); c.lineTo(s, s / 2); c.stroke(); }), mesh = new THREE.MeshStandardMaterial({ map: net, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.9 });
  for (const s of [1, -1]) {
    const G = s * RINK.goal, H = RINK.half, dp = s * RINK.deep, red = 0xe01a26; for (const t of [1, -1]) { put(rod(0.05, 1.22, G, 0.61, t * H, 14), red, METAL); put(box(RINK.deep, 0.06, 0.06, G + dp / 2, 0.05, t * H), 0xf4f4f4, METAL); }
    put(rod(0.05, 2 * H + 0.1, 0, 0, 0, 14).rotateX(PI / 2).translate(G, 1.22, 0), red, METAL); put(box(0.06, 0.06, 2 * H, G + dp, 0.05, 0), 0xf4f4f4, METAL); put(box(0.05, 0.05, 2 * H, G + dp * 0.55, 1.18, 0), 0xf4f4f4, METAL); for (const t of [1, -1]) put(box(RINK.deep * 0.55, 0.05, 0.05, G + dp * 0.275, 1.2, t * H), 0xf4f4f4, METAL);
    const quad = (p, u, v) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, v], 2)); q.setIndex([0, 1, 2, 0, 2, 3]); q.computeVertexNormals(); const m = new THREE.Mesh(q, mesh); root.add(m); };
    quad([[G + dp, 0.05, -H], [G + dp, 0.05, H], [G + dp * 0.55, 1.18, H], [G + dp * 0.55, 1.18, -H]], 16, 7); quad([[G, 1.21, -H], [G, 1.21, H], [G + dp * 0.55, 1.18, H], [G + dp * 0.55, 1.18, -H]], 16, 4); for (const t of [1, -1]) quad([[G, 0.03, t * H], [G + dp, 0.05, t * H], [G + dp * 0.55, 1.18, t * H], [G, 1.21, t * H]], 7, 7);
  }
  // Team benches and the table of the timekeeper outside the boards
  for (const [a, color] of [[-7.5, TEAMS[0].color], [7.5, TEAMS[1].color]]) { put(box(7, 0.09, 0.42, a, 0.5, RINK.W + 0.9), 0x8a6238, WOOD); for (const t of [-3, 0, 3]) put(box(0.1, 0.5, 0.36, a + t, 0.25, RINK.W + 0.9), 0x4a2e1a, WOOD); put(box(7.4, 1.5, 0.08, a, 0.95, RINK.W + 1.35), color); put(box(7.4, 0.08, 1.1, a, 2.35, RINK.W + 0.95), color); for (const t of [-3.6, 3.6]) put(box(0.08, 2.35, 0.08, a + t, 1.17, RINK.W + 0.45), 0xaab2c0, METAL); for (let i = 0; i < 4; i++) put(rod(0.05, 0.24, a - 2.6 + i * 1.7, 0.66, RINK.W + 0.85), i % 2 ? 0x19e0ff : 0xf4f4f4); }
  put(box(2.6, 0.08, 0.7, 0, 0.8, RINK.W + 0.8), 0x6b4a2e, WOOD); put(box(2.6, 0.75, 0.05, 0, 0.42, RINK.W + 0.48), 0x23283a);
  root.add(solid(solidParts));
  // Advertising on the inside of the long boards
  const strips = [], uvs = []; for (const s of [1, -1]) for (let i = 0; i < 8; i++) { const a = -19.5 + i * 5.57, b = s * (RINK.W - 0.01), k = (i + (s > 0 ? 0 : 4)) % 8, w = 2.15, L = s > 0 ? [a + w, a - w] : [a - w, a + w], v0 = 1 - (k + 0.94) / 8, v1 = 1 - (k + 0.06) / 8; const P = [[L[0], 0.27, b], [L[1], 0.27, b], [L[1], 1.0, b], [L[0], 0.27, b], [L[1], 1.0, b], [L[0], 1.0, b]]; strips.push(...P.flat()); uvs.push(0, v0, 1, v0, 1, v1, 0, v0, 1, v1, 0, v1); }
  const ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.Float32BufferAttribute(strips, 3)); ag.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); ag.computeVertexNormals(); root.add(new THREE.Mesh(ag, new THREE.MeshStandardMaterial({ map: adTexture(), roughness: 0.45, side: THREE.DoubleSide })));
}
/** Four rows of planks on a steel frame, snow on the edges, a rail behind. */
function stand(s) {
  const parts = [], put = (g, c, k) => parts.push([g, c, k]), { w } = s; for (let r = 0; r < ROW.n; r++) { const z = -r * ROW.back, y = r * ROW.up; put(box(w, 0.08, 0.36, 0, y + 0.47, z), r % 2 ? 0x9a6c3e : 0x8a6238, WOOD); put(box(w, 0.06, 0.42, 0, y + 0.03, z + 0.42), 0x6b4a2e, WOOD); for (let x = -w / 2 + 0.3; x <= w / 2; x += (w - 0.6) / 6) put(box(0.07, y + 0.45, 0.07, x, (y + 0.45) / 2, z), 0x8c97a8, METAL); for (const x of [-w / 2 + 0.6, w / 2 - 0.6]) put(pillow(1, 0.12, 0.34, r + x).translate(x, y + 0.54, z), 0xf6faff, SNOW); }
  const back = -ROW.n * ROW.back + 0.3; for (let x = -w / 2; x <= w / 2 + 0.01; x += w / 8) put(rod(0.03, 2.9, x, 1.45, back, 8), 0x8c97a8, METAL); for (const y of [2.3, 2.85]) put(box(w, 0.05, 0.05, 0, y, back), 0x8c97a8, METAL); for (let i = 0; i < 8; i++) put(box(w / 8 - 0.1, 0.5, 0.02, -w / 2 + (i + 0.5) * w / 8, 2.57, back), [0xd8202f, 0xffffff, 0x1c5fd0, 0xffc531][i % 4], CLOTH);
  const m = solid(parts); m.position.set(s.x, ICE, s.z); m.rotation.y = s.yaw; return m;
}

// ---- The track
const corduroy = () => canvasTexture(256, (g, s) => { g.fillStyle = '#f4f8fd'; g.fillRect(0, 0, s, s); for (let i = 0; i < 32; i++) { g.fillStyle = i % 2 ? '#dbe6f1' : '#ffffff'; g.fillRect(i * 8, 0, 4, s); } g.fillStyle = 'rgba(120,150,185,.35)'; for (const x of [18, 30, 226, 238]) g.fillRect(x, 0, 5, s); });
function ribbon(way, half, map, y) {
  const n = Math.ceil(way.L), pos = [], uv = [], idx = []; for (let i = 0; i <= n; i++) { const s = i / n * way.L; for (const [k, w, h] of [[0, -half - 0.35, -0.05], [0, -half, y], [1, half, y], [1, half + 0.35, -0.05]]) { const p = way.at(s, w); pos.push(p.x, ICE + h, p.z); uv.push(k, s / 6); } if (i < n) for (let k = 0; k < 3; k++) { const a = i * 4 + k; idx.push(a, a + 4, a + 1, a + 1, a + 4, a + 5); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, flat(map, { roughness: 0.8, side: THREE.DoubleSide })); m.receiveShadow = true; return m;
}
function track(root) {
  const parts = [], put = (g, c, k) => parts.push([g, c, k]), at = (g, p, y = 0) => g.rotateY(p.yaw).translate(p.x, ICE + y, p.z);
  root.add(ribbon(TRACK, HALF, corduroy(), 0.05), ribbon(ROUND, 2.6, corduroy(), 0.045));
  // Marker poles, fences on the bends, a fir branch here and there
  for (let s = 0; s < TRACK.L; s += 14) for (const t of [1, -1]) { const p = TRACK.at(s, t * (HALF + 0.7)); put(at(rod(0.035, 1.3, 0, 0.65, 0, 8), p), t > 0 ? 0xd8202f : 0x1c5fd0); put(at(rod(0.038, 0.18, 0, 1.1, 0, 8), p), 0xffffff); }
  for (let s = 0; s < TRACK.L; s += 3) { const a = TRACK.at(s).yaw, b = TRACK.at(s + 9).yaw, turn = Math.atan2(Math.sin(b - a), Math.cos(b - a)); if (Math.abs(turn) < 0.2) continue; const p = TRACK.at(s + 1.5, -Math.sign(turn) * (HALF + 1.5)); put(at(box(0.03, 0.75, 3.1, 0, 0.62, 0), p), (s / 3) % 2 ? 0xff7a1a : 0xffffff, CLOTH); put(at(rod(0.03, 1.15, 0, 0.55, 1.5, 8), p), 0x8c97a8, METAL); }
  for (let s = 0; s < ROUND.L; s += 5) for (const t of [1, -1]) { const p = ROUND.at(s, t * 3); put(at(new THREE.ConeGeometry(0.13, 0.45, 12).translate(0, 0.22, 0), p), 0xff7a1a); put(at(rod(0.1, 0.07, 0, 0.2, 0, 12), p), 0xffffff); }
  // Start and finish: an arch over the track, a red line
  const g = TRACK.at(START), gate = new THREE.Group(); gate.position.set(g.x, ICE, g.z); gate.rotation.y = g.yaw; const bars = []; for (const t of [1, -1]) { bars.push([box(0.5, 4.6, 0.5, t * (HALF + 1.4), 2.3, 0), 0x1c5fd0], [box(0.9, 0.35, 0.9, t * (HALF + 1.4), 0.17, 0), 0x23283a]); for (let i = 0; i < 4; i++) bars.push([box(0.52, 0.3, 0.52, t * (HALF + 1.4), 0.9 + i, 0), 0xffffff]); } bars.push([box(2 * HALF + 3.4, 1.1, 0.5, 0, 4.9, 0), 0x1c5fd0], [pillow(2 * HALF + 3.2, 0.25, 0.5, 3).translate(0, 5.5, 0), 0xf6faff, SNOW], [box(2 * HALF, 0.015, 0.35, 0, 0.065, 0), 0xd8202f]); gate.add(solid(bars));
  for (const s of [1, -1]) { const t = textPlane(s < 0 ? 'BIATLON · START' : 'BIATLON · CILJ', 8.4, 0.85, { bg: '#1c5fd0', fg: '#ffffff' }); t.position.set(0, 4.9, s * 0.27); if (s < 0) t.rotation.y = PI; gate.add(t); } root.add(gate);
  // The range: mats, lane numbers, frames with five discs, a bank of snow behind
  const W = RANGE.lanes * RANGE.lane, z1 = RANGE.z - RANGE.far; put(box(W + 1, 0.05, 5, RANGE.x, ICE + 0.015, RANGE.z + 0.4), 0xe8eff7, SNOW);
  for (let i = 0; i < RANGE.lanes; i++) {
    const l = laneAt(i), color = TEAMS[i >> 1].color; put(box(1.5, 0.05, 2.5, l.x, ICE + 0.03, l.z + 0.6), color, CLOTH); put(box(1.3, 0.055, 0.12, l.x, ICE + 0.032, l.z - 0.5), 0xffffff, CLOTH); for (const t of [-1.2, 1.2]) put(rod(0.025, 0.7, l.x + t, ICE + 0.35, l.z - 1.1, 8), 0xffc531);
    put(box(2.56, 0.66, 0.09, l.x, ICE + HIGH, z1), 0xf7f9fc); put(box(2.64, 0.06, 0.13, l.x, ICE + HIGH + 0.35, z1), color); put(box(2.64, 0.06, 0.13, l.x, ICE + HIGH - 0.35, z1), color); for (const t of [-1.1, 1.1]) put(box(0.08, HIGH, 0.08, l.x + t, ICE + HIGH / 2 - 0.2, z1 - 0.04), 0x596078, METAL);
    const no = textPlane(String(i + 1), 0.62, 0.42, { bg: '#ffc531', fg: '#15161c' }); no.position.set(l.x, ICE + HIGH + 0.62, z1 + 0.02); root.add(no);
  }
  put(pillow(W + 7, 3.4, 4, 5).translate(RANGE.x, ICE + 1.4, z1 - 3.2), 0xf6faff, SNOW); for (const t of [-1, 1]) for (let k = 0; k < 8; k++) { put(rod(0.03, 1, RANGE.x + t * (W / 2 + 1.6), ICE + 0.5, RANGE.z - 1 - k * 4.2, 8), 0x8c97a8, METAL); if (k < 7) put(box(0.02, 0.4, 4.1, RANGE.x + t * (W / 2 + 1.6), ICE + 0.72, RANGE.z - 3.1 - k * 4.2), k % 2 ? 0xd8202f : 0xffffff, CLOTH); }
  const sign = textPlane('STRELJANA', 6, 0.9, { bg: '#15161c', fg: '#ffc531', edge: '#ffc531' }); sign.position.set(RANGE.x, ICE + 3.5, z1 - 1.4); root.add(sign); put(box(0.12, 3.4, 0.12, RANGE.x - 2.8, ICE + 1.7, z1 - 1.5), 0x596078, METAL); put(box(0.12, 3.4, 0.12, RANGE.x + 2.8, ICE + 1.7, z1 - 1.5), 0x596078, METAL);
  const pen = ROUND.at(0, -4), name = textPlane('KAZNENI KRUG', 3.4, 0.55, { bg: '#ff7a1a', fg: '#15161c', double: true }); name.position.set(pen.x, ICE + 1.7, pen.z); root.add(name); for (const t of [-1.5, 1.5]) put(rod(0.04, 1.9, pen.x + t, ICE + 0.95, pen.z, 8), 0x596078, METAL);
  root.add(solid(parts));
}
function lamps() {
  const parts = [], lit = []; for (const l of LIGHTS) { const yaw = Math.atan2(l.px - l.x, l.pz - l.z), at = (g) => g.rotateY(yaw).translate(l.x, ICE, l.z); parts.push([at(rod(0.09, l.h, 0, l.h / 2, 0, 12)), 0x596078, METAL], [at(rod(0.22, 0.3, 0, 0.15, 0, 14)), 0x23283a], [at(box(1.1, 0.1, 0.1, 0, l.h - 0.1, 0.1)), 0x596078, METAL]); for (const t of [-0.4, 0.4]) { parts.push([at(box(0.5, 0.36, 0.22, 0, 0, 0).rotateX(0.7).translate(t, l.h, 0.24)), 0x23283a]); lit.push([at(box(0.42, 0.28, 0.03, 0, 0, 0.115).rotateX(0.7).translate(t, l.h, 0.24)), 0xfff0d0, 1]); } }
  const g = new THREE.Group(); g.add(solid(parts), new THREE.Mesh(merge(lit), glow)); return g;
}

// ---- Things in hands
const stick = () => merge([[rod(0.017, 1.32, 0, 0.72, 0, 8), 0x15161c, 0], [rod(0.021, 0.3, 0, 1.3, 0, 8), 0xf4f4f4, CLOTH], [box(0.022, 0.075, 0.3, 0, 0.045, 0.12), 0xf4f4f4, 0], [box(0.026, 0.05, 0.14, 0, 0.045, 0.16), 0x15161c, CLOTH], [rod(0.018, 0.2, 0, 0.75, 0, 8), 0xffc531, 0]]);
const rifle = () => merge([[rod(0.013, 0.72, 0, 0, 0, 12).rotateX(PI / 2).translate(0, 0.02, 0.6), 0x15161c, METAL], [rod(0.02, 0.1, 0, 0, 0, 12).rotateX(PI / 2).translate(0, 0.02, 0.98), 0x15161c, METAL], [box(0.045, 0.06, 0.62, 0, -0.025, 0.22), 0x9a5a2c, WOOD], [box(0.045, 0.13, 0.26, 0, -0.06, -0.2), 0x9a5a2c, WOOD], [box(0.05, 0.15, 0.03, 0, -0.06, -0.34), 0x15161c, CLOTH], [box(0.035, 0.11, 0.05, 0, -0.1, -0.03).rotateX(-0.3), 0x9a5a2c, WOOD], [box(0.03, 0.09, 0.05, 0, -0.09, 0.16), 0x23283a, METAL], [rod(0.02, 0.07, 0, 0, 0, 12).rotateX(PI / 2).translate(0, 0.075, 0.02), 0x15161c, METAL], [box(0.01, 0.045, 0.01, 0, 0.055, 0.94), 0x15161c, METAL], [rod(0.008, 0.08, 0, 0, 0, 8).rotateZ(PI / 2).translate(-0.05, 0.02, 0.04), 0xaab2c0, METAL]]);
const skateBlade = () => merge([[box(0.012, 0.045, 0.31, 0, 0.03, 0.03), 0xd8dee8, METAL], [box(0.03, 0.05, 0.05, 0, 0.075, -0.07), 0xf4f4f4, 0], [box(0.03, 0.05, 0.05, 0, 0.075, 0.12), 0xf4f4f4, 0]]);
const padShape = () => merge([[pillow(0.3, 0.2, 0.62, 2).rotateX(PI / 2).translate(0, 0.02, 0.1), 0xffffff, CLOTH], [box(0.29, 0.03, 0.03, 0, 0.2, 0.2), 0x23283a, 0], [box(0.29, 0.03, 0.03, 0, -0.1, 0.2), 0x23283a, 0]]);

export class TeamView {
  constructor(scene) {
    this.scene = scene; this.time = 0; const way = new THREE.Group(), r = new THREE.Group(); r.position.set(RINK.x, ICE, RINK.z); rink(r); r.updateMatrixWorld(true); track(way);
    addCullable(scene, r, RINK.x, RINK.z, 900); addCullable(scene, way, -75, 1880, 900); for (const s of STANDS) addCullable(scene, stand(s), s.x, s.z, 700); addCullable(scene, lamps(), 40, 1880, 1000);
    // Scoreboard on two masts behind the west goal
    const c = document.createElement('canvas'); c.width = 1024; c.height = 384; this.board = { c, g: c.getContext('2d'), map: new THREE.CanvasTexture(c), was: '' }; this.board.map.colorSpace = THREE.SRGBColorSpace; const b = new THREE.Group(); b.position.set(RINK.x + 32.6, ICE, RINK.z); b.rotation.y = -PI / 2; const face = new THREE.Mesh(new THREE.PlaneGeometry(8, 3), new THREE.MeshBasicMaterial({ map: this.board.map, toneMapped: false })); face.position.set(0, 5.4, 0.16);
    const frame = []; for (const x of [-3.4, 3.4]) frame.push([box(0.24, 7, 0.24, x, 3.5, -0.15), 0x596078, METAL]); frame.push([box(8.4, 3.4, 0.28, 0, 5.4, 0), 0x15161c], [pillow(8.3, 0.3, 0.6, 9).translate(0, 7.2, 0), 0xf6faff, SNOW], [box(8.4, 0.6, 0.2, 0, 3.35, 0), 0x1c5fd0]); const word = textPlane('SPORTSKO JEZERO', 7.6, 0.52, { bg: '#1c5fd0' }); word.position.set(0, 3.35, 0.12); b.add(solid(frame), face, word); addCullable(scene, b, RINK.x + 32, RINK.z, 900);
    // Rings and boards where a game begins
    const ring = new THREE.CylinderGeometry(1.5, 1.5, 0.9, 20, 1, true), mat = new THREE.MeshBasicMaterial({ color: 0x7dff6b, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false });
    this.rings = [...RINGS, ...BOARDS].map((o) => { const y = surfaceHeight(o.x, o.z), m = new THREE.Mesh(ring, mat); m.position.set(o.x, y + 0.35, o.z); m.visible = false; scene.add(m); const g = new THREE.Group(), back = o.kind === 'relay' ? 2.6 : 2.4, x = o.x + Math.sin(o.yaw) * back, z = o.z + Math.cos(o.yaw) * back; g.position.set(x, surfaceHeight(x, z), z); g.rotation.y = o.yaw + PI; const t = textPlane({ hockey: 'HOKEJ 3 NA 3', biathlon: 'BIATLON', relay: 'ŠTAFETA' }[o.kind], 2.5, 0.62, { bg: '#0f4f26', fg: '#ffffff', edge: '#7dff6b' }); t.position.set(0, 1.95, 0.07); g.add(t, solid([[box(2.7, 0.8, 0.1, 0, 1.95, 0), 0x0f4f26], [rod(0.05, 2.9, -1.2, 0.95, -0.03), 0x8a6238, WOOD], [rod(0.05, 2.9, 1.2, 0.95, -0.03), 0x8a6238, WOOD], [pillow(2.7, 0.16, 0.3, 4).translate(0, 2.42, 0), 0xf6faff, SNOW]])); addCullable(scene, g, x, z, 400); return m; });
    const many = (geo, n, m = painted()) => { const i = new THREE.InstancedMesh(geo, m, n); i.frustumCulled = false; i.castShadow = true; i.count = 0; i.visible = false; scene.add(i); return i; };
    this.sticks = many(stick(), 12); this.rifles = many(rifle(), 10); this.blades = many(skateBlade(), 24); this.pads = many(padShape(), 4);
    this.puck = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.045, 20), new THREE.MeshStandardMaterial({ color: 0x101014, roughness: 0.6 })); this.puck.scale.setScalar(1.7); this.puck.castShadow = true; this.halo = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.31, 28).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false })); scene.add(this.puck, this.halo);
    const under = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }); this.under = many(new THREE.RingGeometry(0.5, 0.6, 32).rotateX(-PI / 2), 12, under); this.under.castShadow = false; this.mine = new THREE.Mesh(new THREE.RingGeometry(0.64, 0.7, 32).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false })); scene.add(this.mine);
    this.targets = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 24), new THREE.MeshBasicMaterial(), 40); this.targets.frustumCulled = false; scene.add(this.targets); this.lit = '';
    const dark = new THREE.MeshBasicMaterial({ color: 0x101014, depthTest: false, transparent: true, toneMapped: false }), gold = new THREE.MeshBasicMaterial({ color: 0xff3b30, depthTest: false, transparent: true, toneMapped: false }); this.sight = new THREE.Group(); this.sight.add(new THREE.Mesh(new THREE.RingGeometry(0.31, 0.36, 48), dark), new THREE.Mesh(new THREE.CircleGeometry(0.028, 16), gold), ...[0, 1, 2, 3].map((i) => new THREE.Mesh(new THREE.PlaneGeometry(0.012, 0.12).translate(0, 0.25, 0).rotateZ(i * PI / 2), dark))); this.sight.renderOrder = 20; this.sight.traverse((o) => { o.renderOrder = 20; }); scene.add(this.sight);
    const shape = new THREE.Shape([[0, 1.1], [0.8, 0], [0.8, -0.6], [0, 0.5], [-0.8, -0.6], [-0.8, 0]].map(([x, y]) => new THREE.Vector2(x, y))); this.arrows = many(new THREE.ShapeGeometry(shape).rotateX(-PI / 2).rotateY(PI), 5, new THREE.MeshBasicMaterial({ color: 0x19e0ff, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false })); this.arrows.castShadow = false;
    this.gates = [neonGate(), neonGate(), neonGate()]; for (const g of this.gates) scene.add(g.g); this.paint(); this.lights([]); this.sight.visible = this.puck.visible = this.halo.visible = this.mine.visible = false;
  }
  lights(lit, lane = -1, small = 1) { const key = lit.flat().join('') + lane + small; if (key === this.lit) return; this.lit = key; for (let l = 0; l < 8; l++) discs.forEach((d, i) => { const q = laneAt(l); this.targets.setMatrixAt(l * 5 + i, M.compose(A.set(q.x + d, ICE + HIGH, RANGE.z - RANGE.far + 0.052), Q.identity(), C.setScalar(l === lane ? RADIUS[small] : RADIUS[1]))); this.targets.setColorAt(l * 5 + i, COL.setHex(lit[l]?.[i] ? 0xffffff : 0x101014)); }); this.targets.instanceMatrix.needsUpdate = true; this.targets.instanceColor.needsUpdate = true; }
  /** The big board; drawn again only when something on it changes. */
  paint(game) {
    const { c, g, map } = this.board, s = game?.list ? game.score() : null, left = game?.list ? Math.max(0, Math.ceil(game.end0 - game.m.now())) : 0, clock = s ? (left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'ZLATNI GOL') : '', key = s ? s.join() + clock : '-'; if (key === this.board.was) return; this.board.was = key;
    g.fillStyle = '#0b0c14'; g.fillRect(0, 0, c.width, c.height); g.textAlign = 'center'; g.textBaseline = 'middle'; if (!s) { g.fillStyle = '#ffb81c'; g.font = '130px Impact, sans-serif'; g.fillText('HOKEJ 3 NA 3', 512, 150, 940); g.fillStyle = '#6fb0ff'; g.font = '80px Impact, sans-serif'; g.fillText('DOĐI I ZAIGRAJ', 512, 290, 940); }
    else { g.font = '84px Impact, sans-serif'; TEAMS.slice(0, 2).forEach((t, i) => { g.fillStyle = t.css; g.font = '84px Impact, sans-serif'; g.fillText(t.name, i ? 800 : 224, 70, 400); g.font = '230px Impact, sans-serif'; g.fillText(String(s[i]), i ? 800 : 224, 245); }); g.fillStyle = '#ffb81c'; g.font = '110px Impact, sans-serif'; g.fillText(clock, 512, 245, 340); } map.needsUpdate = true;
  }
  /** holders: [{ rider, p }] of real players in view; game: what is being played here, or null; near: whether rings may be seen. */
  update(dt, game, holders, me, cam, show) {
    this.time += dt; const size = 1 + Math.sin(this.time * 3) * 0.06; for (const r of this.rings) { r.visible = show && Math.hypot(r.position.x - cam.x, r.position.z - cam.z) < 260; r.scale.set(size, 1, size); }
    const n = { sticks: 0, rifles: 0, blades: 0, pads: 0, under: 0 }, put = (k, m) => { const i = this[k]; if (n[k] < i.instanceMatrix.count) i.setMatrixAt(n[k]++, m); }, all = [...holders, ...(game?.bots || [])], kind = game?.kind;
    for (const o of all) {
      const { p, rider } = o, J = rider.joints; if (!p.sport || rider.root?.visible === false || Math.abs(J.pelvis.x - cam.x) > 260 || Math.abs(J.pelvis.z - cam.z) > 260) continue; const s = Math.sin(p.yaw), c = Math.cos(p.yaw);
      if (p.sport === 1) {
        const b = J.blade; if (!b) continue; A.copy(J.haL).sub(b).normalize(); B.set(s, 0, c).addScaledVector(A, -B.dot(A)).normalize(); C.crossVectors(A, B); M.makeBasis(C, A, B).setPosition(b); if (p.keeper) M.scale(D.set(1.5, 1, 1.25)); put('sticks', M);
        for (const e of ['L', 'R']) { const f = J['an' + e], q = rider.parts['bo' + e].quaternion; M.compose(A.set(0, -0.17, 0).applyQuaternion(q).add(f), q, ONE); put('blades', M); if (p.keeper) { const sh = rider.parts['sh' + e]; put('pads', M.compose(A.copy(sh.position), sh.quaternion, ONE)); } }
      } else if (p.sport === 2) { const T = rider.parts.torso; M.compose(A.set(0.02, 0.02, -0.2).applyQuaternion(T.quaternion).add(T.position), Q.copy(T.quaternion).multiply(QB), ONE); put('rifles', M); }
      else { Q.setFromEuler(E.set(0, p.yaw, 0)); A.copy(J.haR); A.y += 0.08; M.compose(A, Q, ONE); put('rifles', M); }
    }
    // Rings in the colours of the teams under everybody in the game
    if (kind && game.list) for (const x of game.list) { const p = x.me ? me : x.bot === undefined ? game.m.body(x.id) : game.bots.find((b) => b.side === x.side && (kind === 'relay' ? b.leg === game.legOf(x.side) : b.n === x.n))?.p; if (!p || (kind === 'biathlon' && !x.me)) continue; const i = n.under; const at = x.me ? this.at || p.pos : p.pos; if (i < 12) { this.under.setColorAt(i, COL.setHex(TEAMS[x.side].color)); put('under', M.compose(A.set(at.x, surfaceHeight(at.x, at.z) + 0.07, at.z), Q.identity(), ONE)); } }
    for (const k in n) { const m = this[k]; m.count = n[k]; m.visible = n[k] > 0; if (n[k]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } }
    const hockey = kind === 'hockey' && game; this.puck.visible = this.halo.visible = this.mine.visible = !!hockey;
    if (hockey) {
      const u = game.puck, own = u.o && game.list && game.bodies().find((x) => x.id === u.o)?.p; let x = RINK.x + u.a, z = RINK.z + u.b; if (own) { const q = blade(own); x = q.x; z = q.z; } else x += u.va * 0.008, z += u.vb * 0.008; const far = Math.hypot(x - this.puck.position.x, z - this.puck.position.z), k = far > 6 ? 1 : 1 - Math.exp(-(own ? 26 : 45) * dt); this.puck.position.x += (x - this.puck.position.x) * k; this.puck.position.z += (z - this.puck.position.z) * k; this.puck.position.y = ICE + 0.06;
      this.halo.position.set(this.puck.position.x, ICE + 0.05, this.puck.position.z); this.halo.scale.setScalar(1 + 0.15 * Math.sin(this.time * 7)); const p = this.at || me.pos; this.mine.position.set(p.x, ICE + 0.06, p.z);
    }
    if (hockey || this.board.was !== '-') this.paint(hockey);
    const bi = kind === 'biathlon' && game; if (bi && game.state === 'shoot') this.lights(game.lit, game.lane, game.n); else this.lights(bi ? game.lit : []); this.sight.visible = !!bi && game.state === 'shoot'; if (this.sight.visible) { const l = laneAt(game.lane), a = game.sight(); this.sight.position.set(l.x + a.x, ICE + HIGH + a.y, RANGE.z - RANGE.far + 0.2); this.sight.scale.setScalar(game.n ? 0.95 : 0.75); }
    const path = bi ? game.way() : []; this.arrows.count = path.length; this.arrows.visible = path.length > 0; path.forEach((q, i) => this.arrows.setMatrixAt(i, M.compose(A.set(q.x, ICE + 0.12, q.z), Q.setFromEuler(E.set(0, q.yaw, 0)), ONE))); if (path.length) this.arrows.instanceMatrix.needsUpdate = true;
    const re = kind === 'relay' && game; this.gates.forEach((g, i) => { if (!re) { g.g.visible = false; return; } const v = game.lines[i + 1]; g.set({ ...game.run.at(v), half: game.run.half(v) }, i === 2 ? 0x32d96b : TEAMS[game.side].color, i !== game.leg || !!game.waiting); });
  }
}
const QB = new THREE.Quaternion().setFromEuler(new THREE.Euler(-PI / 2 + 0.05, 0, 0.5, 'ZXY'));
