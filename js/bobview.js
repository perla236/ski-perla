// What the bob tracks look like: the ice with its walls, start and finish houses, lamps, signs of the bends, and the bobs themselves.
// The tracks are built once at the start in pieces of forty metres, so nothing is made while somebody rides.
import * as THREE from '../vendor/three.module.js';
import { BOBS, SHEDS } from './bob.js';
import { BRAKE, FLAT, LIP, PUSH, TRACKS, across, bend, high, levelAt, place, upOf, wall } from './bobtrack.js';
import { textPlane } from './buildings.js';
import { addCullable, canvasTexture, merge, pillow } from './scenery.js';
import { CLOTH, METAL, SNOW, WOOD, glow, painted } from './surfaces.js';
import { clamp, surfaceHeight } from './world.js';

const PI = Math.PI, PIECE = 40, SEEN = 950, box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), rod = (r, h, x = 0, y = 0, z = 0, k = 12) => new THREE.CylinderGeometry(r, r, h, k).translate(x, y, z);
const beam = (a, b, r, k = 8) => { const d = new THREE.Vector3().subVectors(b, a), g = new THREE.CylinderGeometry(r, r, d.length(), k); return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); };
const v = (x, y, z) => new THREE.Vector3(x, y, z), solid = (parts, side) => { const m = new THREE.Mesh(merge(parts), painted(side)); m.castShadow = m.receiveShadow = true; return m; };
const THEME = { kronplatz: { band: 0xd8202f, dark: 0x7d1119, css: '#d8202f', title: 'KRONPLATZ BOB' }, trebevic: { band: 0x1c5fd0, dark: 0x0f2f6e, css: '#1c5fd0', title: "TREBEVIĆ SARAJEVO '84" } };

// ---- The ice
/** Across the channel from the right rim to the left one: x, y and the way the surface looks. */
const ARC = 7;
function rib(t, s) {
  const out = [], open = clamp((PUSH + 6 - s) / 14, 0, 1), end = clamp((s - t.L + 14) / 14, 0, 1), low = Math.max(open, end) * 0.62; for (const e of [-1, 1]) { const { R, most } = wall(t, s, e), l = []; for (let i = 0; i <= ARC; i++) { const f = most * (1 - low) * (i / ARC); l.push([e * (FLAT + R * Math.sin(f)), R * (1 - Math.cos(f)), Math.sin(f) * -e, Math.cos(f)]); } if (e < 0) out.push(...l.reverse()); else out.push(...l); } return out;
}
const P = {}, world = (t, s, x, y, out) => { place(t, s, 0, P); out.push(P.x + Math.cos(P.yaw) * x, P.y + y, P.z - Math.sin(P.yaw) * x); };
function iceMap() {
  return canvasTexture(256, (g, n) => {
    g.fillStyle = '#e9f3fb'; g.fillRect(0, 0, n, n); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 46; i++) { const x = rnd() * n, w = 1 + rnd() * 9; g.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '140,180,214'},${0.06 + rnd() * 0.16})`; g.fillRect(x, 0, w, n); }
    for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(110,150,190,${0.08 + rnd() * 0.16})`; g.lineWidth = 0.6 + rnd(); const x = rnd() * n, y = rnd() * n, l = 30 + rnd() * 120; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 9, y + l); g.stroke(); }
    for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(255,255,255,${0.1 + rnd() * 0.2})`; g.beginPath(); g.ellipse(rnd() * n, rnd() * n, 4 + rnd() * 14, 8 + rnd() * 26, 0, 0, 7); g.fill(); }
  });
}
function piece(t, a, b) {
  const n = 2 * (ARC + 1), pos = [], nor = [], uv = [], idx = [], step = 1; let rows = 0;
  for (let s = a; s <= b + 0.01; s += step, rows++) { const r = rib(t, s); place(t, s, 0, P); const c = Math.cos(P.yaw), z = Math.sin(P.yaw); let run = 0; r.forEach(([x, y, nx, ny], i) => { if (i) run += Math.hypot(x - r[i - 1][0], y - r[i - 1][1]); pos.push(P.x + c * x, P.y + y, P.z - z * x); nor.push(c * nx, ny, -z * nx); uv.push(run / 3.2, s / 6); }); }
  for (let r = 0; r < rows - 1; r++) for (let i = 0; i < n - 1; i++) { const k = r * n + i; idx.push(k, k + n, k + 1, k + 1, k + n, k + n + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
/** Rims, the outside of the walls and the snow against them. */
function shell(t, a, b, theme) {
  const parts = [], strips = [[theme.band, METAL], [0xf4f7fb, 0], [0xb9c3cf, 0], [0xf6faff, SNOW]], quads = strips.map(() => []);
  const edge = (s, e) => { const r = rib(t, s), [x, y] = e < 0 ? r[0] : r.at(-1), low = y < 0.5 ? 0.5 : y; return [[x, y], [x + e * 0.02, y + 0.09], [x + e * 0.24, y + 0.09], [x + e * 0.26, y - 0.12], [x + e * 0.3, Math.min(y - 0.2, 0.1)], [x + e * (0.9 + low * 0.35), -0.25], [x + e * (2.1 + low * 0.4), -0.95]]; };
  for (let s = a; s < b; s += 2) for (const e of [-1, 1]) { const p = edge(s, e), q = edge(Math.min(b, s + 2), e); for (let i = 0; i < p.length - 1; i++) { const l = quads[i < 2 ? 0 : i === 2 ? 1 : i === 3 ? 2 : 3], A = [], B = [], C = [], D = []; world(t, s, ...p[i], A); world(t, s, ...p[i + 1], B); const f = Math.min(b, s + 2); world(t, f, ...q[i], C); world(t, f, ...q[i + 1], D); if (e > 0) l.push(...A, ...C, ...B, ...B, ...C, ...D); else l.push(...A, ...B, ...C, ...B, ...D, ...C); } }
  quads.forEach((q, i) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.computeVertexNormals(); parts.push([g, ...strips[i]]); });
  // Ribs of concrete under the high walls
  for (let s = a + 2; s < b; s += 4) for (const e of [-1, 1]) { if (high(t, s, e) < 0.7) continue; const r = rib(t, s), [x, y] = e < 0 ? r[0] : r.at(-1); place(t, s, 0, P); const at = (g) => g.rotateY(P.yaw).translate(P.x, P.y, P.z); parts.push([at(beam(v(x + e * 0.3, y - 0.1, 0), v(x + e * 1.25, -0.9, 0), 0.07)), 0x7c8796, 0], [at(beam(v(x + e * 0.3, y * 0.5, 0), v(x + e * 0.75, y * 0.5 - 0.1, 0), 0.05)), 0x7c8796, 0]); }
  return parts;
}
/** Lamps every forty metres, on the low side; their light on the snow is made in atmosphere.js. */
export const lampsOf = (t) => { const out = []; for (let s = 18; s < t.L; s += 34) { const e = high(t, s, 1) > 0.05 ? -1 : 1, q = []; world(t, s, e * 3.1, -0.8, q); place(t, s, 0, P); out.push({ x: q[0], y: q[1] + 5.4, z: q[2], foot: q[1], px: P.x, pz: P.z, top: P.y, s }); } return out; };
export const BOB_LAMPS = TRACKS.flatMap(lampsOf);

// ---- Houses
const windowed = (x, y, z, w = 1.1, h = 1, turn = 0) => [[box(w + 0.16, h + 0.16, 0.06).rotateY(turn).translate(x, y, z), 0xf4f7fb, 0], [box(w, h, 0.09).rotateY(turn).translate(x, y, z), 0x2a3a52, 0]];
/** Over the first metres: two walls of timber, a roof with snow, benches, helmets on hooks, the start lights. Origin: the ice where the bob waits. */
function startHouse(theme) {
  const p = [], WALL = 0x8a5a34, DARK = 0x4a2f1c, W = 3.4, Z0 = -5.2, Z1 = 5.4, H = 3.5;
  for (const e of [-1, 1]) {
    for (let z = Z0; z < Z1 - 0.1; z += 0.53) if (!(e > 0 && z > 1.4 && z < 3.6)) p.push([box(0.12, H + 0.6, 0.532, e * W, H / 2 - 0.65, z + 0.265), (Math.round(z * 2) & 1) ? WALL : 0x93613a, WOOD]);
    if (e > 0) p.push([box(0.12, 1.0, 2.2, e * W, 2.65, 2.5), WALL, WOOD]); for (const z of [Z0, Z1]) p.push([box(0.3, H + 0.8, 0.3, e * W, H / 2 - 0.6, z), DARK, WOOD]);
    p.push([box(0.45, 0.08, 6, e * 2.95, 0.45, -1.6), 0xb98a55, WOOD], ...[-4, -1.6, 0.8].map((z) => [box(0.4, 0.45, 0.1, e * 2.95, 0.2, z), DARK, WOOD])); for (let i = 0; i < 5; i++) p.push([rod(0.02, 0.16, 0, 0, 0, 6).rotateZ(PI / 2).translate(e * 3.27, 1.75, -4 + i * 1.1), 0xc9d2de, METAL]);
    for (let i = 0; i < 4; i++) p.push([new THREE.SphereGeometry(0.15, 14, 10).scale(1, 0.95, 1.15).translate(e * 3.13, 1.62, -4 + i * 1.1), [0xd8202f, 0xffffff, 0x1c5fd0, 0xffb81c][(i + (e > 0 ? 1 : 0)) % 4], 0]);
    p.push([box(2.2, 0.16, Z1 - Z0, e * 2.35, 0.02, (Z0 + Z1) / 2), 0x4b5058, CLOTH], [box(2.1, 0.9, Z1 - Z0 - 0.1, e * 2.4, -0.5, (Z0 + Z1) / 2), 0x7c8796, 0]); // rubber mats to run on
  }
  p.push([box(2 * W + 0.1, H, 0.12, 0, H / 2 - 0.35, Z0), WALL, WOOD], ...windowed(-1.9, 1.75, Z0 + 0.07), ...windowed(1.9, 1.75, Z0 + 0.07), [box(1.1, 2.1, 0.08, 0, 0.9, Z0 + 0.09), DARK, WOOD]);
  for (const z of [Z0, -1.7, 1.8, Z1]) p.push([box(2 * W + 0.3, 0.24, 0.24, 0, H - 0.3, z), DARK, WOOD], [beam(v(-W, H - 0.3, z), v(0, H + 1.25, z), 0.1), DARK, WOOD], [beam(v(W, H - 0.3, z), v(0, H + 1.25, z), 0.1), DARK, WOOD], [beam(v(0, H - 0.3, z), v(0, H + 1.2, z), 0.08), DARK, WOOD]);
  for (const e of [-1, 1]) { const L = Z1 - Z0 + 1.6, slope = Math.atan2(1.6, W + 0.9); p.push([box(4.65, 0.12, L).rotateZ(-e * slope).translate(e * 2.16, H + 0.5, 0.1), theme.dark, METAL], [box(4.5, 0.06, L - 0.2).rotateZ(-e * slope).translate(e * 2.1, H + 0.39, 0.1), 0x93613a, WOOD], [pillow(4.5, 0.36, L - 0.1, e + 3).rotateZ(-e * slope).translate(e * 2.12, H + 0.74, 0.1), 0xf6faff, SNOW]); }
  p.push([box(0.9, 1.7, 0.16, -2.7, 2.35, Z1 + 0.1), 0x15161c, 0]); return p; // the frame of the lights
}
function arch(theme, s = 0) {
  const p = []; for (const e of [-1, 1]) { for (const d of [-0.35, 0.35]) p.push([rod(0.07, 6.2, e * 3.6, 2.2, d), 0xc9d2de, METAL]); for (let y = -0.6; y < 5; y += 0.8) p.push([beam(v(e * 3.6, y, -0.35), v(e * 3.6, y + 0.8, 0.35), 0.03), 0xc9d2de, METAL]); p.push([box(0.7, 0.3, 1.2, e * 3.6, -0.8, 0), 0x7c8796, 0]); }
  p.push([box(7.8, 1.25, 0.5, 0, 4.8, 0), theme.band, 0], [pillow(7.7, 0.24, 0.7, 4 + s).translate(0, 5.5, 0), 0xf6faff, SNOW]); return p;
}
/** By the finish: a little tribune, the house of the judges and flags. */
function finishHouse(theme) {
  const p = [], WALL = 0x8a5a34; p.push([box(5, 2.8, 3.6, 8.2, 1.1, 0), 0xe9e2d2, 6], [box(5.1, 0.9, 3.7, 8.2, -0.1, 0), WALL, WOOD]); for (const z of [-0.9, 0.9]) p.push(...windowed(5.68, 1.6, z, 1.3, 1, PI / 2)); p.push([box(0.09, 2, 0.95, 8.2, 0.75, 1.82).rotateY(0), 0x4a2f1c, WOOD], [box(6, 0.16, 4.8, 8.2, 2.6, 0), theme.dark, METAL], [pillow(5.9, 0.42, 4.7, 8).translate(8.2, 2.88, 0), 0xf6faff, SNOW]);
  for (let i = 0; i < 4; i++) p.push([box(0.8, 0.1, 9, -6 - i * 0.85, 0.05 + i * 0.42, -1), i % 2 ? 0xf4f7fb : theme.band, 0], [box(0.1, 0.5 + i * 0.42, 9, -6.35 - i * 0.85, -0.2 + i * 0.21, -1), 0x7c8796, METAL]);
  return p;
}
const flagOf = (c, x, z, i) => [[rod(0.045, 6, x, 2, z), 0xc9d2de, METAL], [box(1.5, 0.95, 0.025).translate(0.78, 0, 0).rotateY(0.5 + (i % 3) * 0.25).translate(x, 4.4, z), c, CLOTH]];

/** Everything that stands still of one track. */
function track(scene, t, ice) {
  const theme = THEME[t.id], put = (m, s) => addCullable(scene, m, t.x[s], t.z[s], SEEN), lampList = lampsOf(t);
  for (let a = 0; a < t.L; a += PIECE) {
    const b = Math.min(t.L, a + PIECE), mid = Math.round((a + b) / 2), m = new THREE.Mesh(piece(t, a, b), ice); m.receiveShadow = true; put(m, mid);
    const parts = shell(t, a, b, theme), lit = []; for (const l of lampList) if (l.s >= a && l.s < b) { const yaw = Math.atan2(l.px - l.x, l.pz - l.z), at = (g) => g.rotateY(yaw).translate(l.x, l.foot, l.z); parts.push([at(rod(0.08, 5.6, 0, 2.7, 0, 10)), 0x596078, METAL], [at(beam(v(0, 5.3, 0), v(0, 5.75, 1.3), 0.045)), 0x596078, METAL], [at(box(0.34, 0.12, 0.7, 0, 5.72, 1.45)), 0x2b2f3a, METAL]); lit.push([at(box(0.26, 0.03, 0.58, 0, 5.645, 1.45)), 0xfff2d0]); }
    if (a === 0) { const y = levelAt(t, 0); const deck = [[box(9, 0.9, 9, 0, -0.52, -4.4), 0x7c8796, 0], [box(9, 0.06, 9, 0, -0.05, -4.4), 0xb98a55, WOOD]]; for (const [g, ...c] of deck) parts.push([g.rotateY(t.yaw[0]).translate(t.x[0], y, t.z[0]), ...c]); }
    if (b === t.L) { const y = levelAt(t, t.L); for (const [g, ...c] of [[pillow(6, 1.9, 2.4, 3).translate(0, 0.5, 1.4), 0xf6faff, SNOW], ...[-1, 0, 1].map((i) => [new THREE.CylinderGeometry(0.42, 0.42, 1.5, 16).rotateX(PI / 2).rotateY(PI / 2).translate(i * 1.6, 0.42, 0.1), i ? 0xf4f7fb : theme.band, CLOTH])]) parts.push([g.rotateY(t.yaw[t.L]).translate(t.x[t.L], y, t.z[t.L]), ...c]); }
    put(solid(parts, THREE.DoubleSide), mid); if (lit.length) put(new THREE.Mesh(merge(lit), glow), mid);
  }
  const stood = (s, parts, words = []) => { const g = new THREE.Group(); place(t, s, 0, P); g.position.set(P.x, P.y, P.z); g.rotation.y = P.yaw; g.add(solid(parts)); for (const [text, w, h, x, y, z, turn = 0, o = {}] of words) { const m = textPlane(text, w, h, { bg: theme.css, ...o }); m.position.set(x, y, z); m.rotation.y = turn; g.add(m); } put(g, Math.round(s)); return g; };
  const house = stood(5, startHouse(theme), [[theme.title, 5.6, 0.62, 0, 3.95, 5.62, 0, { edge: '#ffffff' }], ['START', 2.2, 0.5, 0, 3.3, 5.55]]), lights = [0, 1, 2].map((i) => { const m = new THREE.Mesh(new THREE.CircleGeometry(0.17, 20), new THREE.MeshBasicMaterial({ color: 0x101014, toneMapped: false })); m.position.set(-2.7, 2.85 - i * 0.5, 5.6 + 0.0); const back = m.clone(); back.rotation.y = PI; back.position.z = 5.4; house.add(m, back); return m.material; });
  const fin = t.finish, flags = []; [0xd8202f, 0x1c5fd0, 0xffb81c, 0x1f9a4a, 0xffffff].forEach((c, i) => flags.push(...flagOf(c, 5.8 + i * 1.9, 4.6 + (i % 2) * 0.6, i))); const parts = [...finishHouse(theme), ...flags].map(([g, ...c]) => { place(t, fin, 0, P); return [g, ...c]; });
  // Whatever stands beside the track reaches down to the snow there
  stood(fin, [...arch(theme), ...parts], [['CILJ', 3, 1, 0, 4.8, -0.27, PI], ['CILJ', 3, 1, 0, 4.8, 0.27], [t.name, 2.6, 0.6, -2.65, 4.8, -0.27, PI, { bg: '#ffffff', fg: theme.css }], [t.name, 2.6, 0.6, 2.65, 4.8, -0.27, PI, { bg: '#ffffff', fg: theme.css }]]);
  for (const s of [Math.round(PUSH - 8)]) { place(t, s, 0, P); const p = [], words = []; for (const e of [-1, 1]) p.push([rod(0.05, 2.4, e * 2.1, 0.7, 0), 0xc9d2de, METAL], [box(0.9, 0.5, 0.06, e * 2.1, 1.75, 0), 0xffb81c, 0]); for (const e of [-1, 1]) words.push(['USKOČI', 0.84, 0.36, e * 2.1, 1.75, -0.04, PI, { bg: '#ffb81c', fg: '#15161c' }]); stood(s, p, words); }
  for (const b of t.bends) { const s = Math.round(b.a), e = b.side, w = wall(t, s + 8, -e), x = -e * (w.R + 1.4); stood(Math.max(2, s - 5), [[rod(0.05, 3.4, x, 0.9, 0), 0xc9d2de, METAL], [box(2.1, 0.66, 0.08, x, 2.6, 0), theme.dark, 0], [pillow(2.1, 0.14, 0.26, s % 9).translate(x, 2.98, 0), 0xf6faff, SNOW]], [[b.name, 1.96, 0.52, x, 2.6, -0.05, PI, { edge: '#ffffff' }]]); }
  return { t, lights };
}

// ---- The bob
const HALF_L = 1.72;
/** Half width, floor and rim of the shell at z, and how far it is closed over the top: 0 open, 1 closed. */
function section(z) { const nose = clamp((z - 0.72) / 1.0, 0, 1), tail = clamp((-1.2 - z) / 0.5, 0, 1), w = 0.335 * Math.sqrt(1 - 0.86 * nose ** 2.4) * (1 - 0.1 * tail); return { w, y0: 0.1 + 0.1 * nose ** 2, y1: 0.68 - 0.32 * nose ** 1.7 - 0.05 * tail - 0.05 * Math.sin(clamp((z + 1.2) / 1.9, 0, 1) * PI), shut: clamp((z - 0.62) / 0.22, 0, 1) }; }
const inside = (z, k, o) => { // k: −1 right rim … 0 floor … 1 left rim
  const { w, y0, y1, shut } = section(z), most = PI * (0.6 + 0.4 * shut), a = k * most, sq = (n, e) => Math.sign(n) * Math.abs(n) ** e; o.set(sq(Math.sin(a), 0.62) * w, y0 + (y1 - y0) * (1 - sq(Math.cos(a), 0.62)) / 2 * (shut ? 1 : 1.0), z); return o; };
/** Which colour a spot of the shell has. */
function paint(design, z, k, color, accent) {
  const a = Math.abs(k); if (a > 0.955) return accent; if (design === 'nose') return z > 0.75 + 0.12 * Math.sin(k * 9) ? accent : color; if (design === 'stripes') return Math.abs(a - 0.62) < 0.05 || Math.abs(a - 0.46) < 0.025 ? accent : color;
  if (design === 'checks') return z < 0.72 && z > -1.5 && a > 0.4 ? ((Math.floor(z / 0.115) + Math.floor(a / 0.085)) & 1 ? accent : color) : color; if (design === 'bolt') { const c = 0.6 + 0.13 * (2 * Math.abs(((z / 0.62) % 1 + 1) % 1 - 0.5) - 0.5) * 2; return Math.abs(a - c) < 0.055 ? accent : color; }
  if (design === 'flames') { const f = (1.72 - z) / 2.6, tongue = 0.62 + 0.3 * Math.sin(a * 24) - 0.1 * Math.sin(a * 50); return f < tongue * 0.72 ? accent : color; } return color;
}
/** Everything but the shell: runners, axles, bumpers, handles and seats, front to +z, the ice at 0. */
export function bobParts() {
  const parts = [];
  // Behind the last man the shell is open; a frame and the brake show there
  parts.push([box(0.5, 0.05, 2.35, 0, 0.17, -0.45), 0x23262f, METAL]); for (const z of [0.42, -0.13, -0.68, -1.2]) parts.push([box(0.42, 0.05, 0.3, 0, 0.23, z), 0x15161c, CLOTH], [box(0.44, 0.16, 0.05, 0, 0.29, z - 0.17), 0x2b2f3a, CLOTH]);
  for (const [z, w, l] of [[1.02, 0.29, 0.86], [-0.92, 0.33, 1.05]]) { parts.push([rod(0.028, w * 2, 0, 0, 0, 10).rotateZ(PI / 2).translate(0, 0.115, z), 0x9aa4b2, METAL]); for (const e of [-1, 1]) { parts.push([box(0.022, 0.05, l, e * w, 0.045, z), 0xd8dee8, METAL], [rod(0.014, l + 0.06, 0, 0, 0, 10).rotateX(PI / 2).translate(e * w, 0.016, z), 0xeef2f7, METAL], [new THREE.TorusGeometry(0.09, 0.014, 8, 10, PI / 2).rotateY(PI / 2).rotateX(PI).translate(e * w, 0.106, z + l / 2), 0xd8dee8, METAL], [box(0.05, 0.09, 0.09, e * w, 0.1, z), 0x596078, METAL]); } }
  for (const e of [-1, 1]) { parts.push([new THREE.CapsuleGeometry(0.035, 0.5, 6, 12).rotateX(PI / 2).translate(e * 0.37, 0.3, 0.78), 0x15161c, CLOTH], [new THREE.CapsuleGeometry(0.035, 0.42, 6, 12).rotateX(PI / 2).translate(e * 0.365, 0.32, -1.2), 0x15161c, CLOTH]); parts.push([beam(v(e * 0.33, 0.5, 0.36), v(e * 0.47, 0.56, 0.3), 0.016), 0xc9d2de, METAL], [beam(v(e * 0.47, 0.56, 0.3), v(e * 0.47, 0.56, 0.02), 0.018), 0x15161c, METAL], [beam(v(e * 0.33, 0.52, -0.55), v(e * 0.47, 0.6, -0.6), 0.016), 0xc9d2de, METAL], [beam(v(e * 0.47, 0.6, -0.6), v(e * 0.47, 0.6, -0.88), 0.018), 0x15161c, METAL], [beam(v(e * 0.2, 0.35, -1.55), v(e * 0.2, 0.66, -1.72), 0.018), 0x15161c, METAL]); }
  parts.push([beam(v(-0.2, 0.66, -1.72), v(0.2, 0.66, -1.72), 0.02), 0x15161c, METAL], [box(0.34, 0.03, 0.12, 0, 0.09, -1.5), 0x7c8796, METAL], [new THREE.TorusGeometry(0.13, 0.016, 8, 20, PI).translate(0, 0.42, 0.78), 0x15161c, METAL]); for (const e of [-1, 1]) parts.push([beam(v(e * 0.12, 0.3, 0.9), v(e * 0.09, 0.42, 0.5), 0.008, 6), 0xffb81c, CLOTH]); // the ropes
  return parts;
}
/** The shell itself; its paint is a picture laid over it, z along u and the way round along v. */
function shellShape() {
  const Z = 72, K = 48, pos = [], uv = [], idx = [], a = v(); for (let i = 0; i <= Z; i++) for (let j = 0; j <= K; j++) { inside(-1.62 + (HALF_L + 1.62) * (i / Z), -1 + (2 * j) / K, a); pos.push(a.x, a.y, a.z); uv.push(i / Z, j / K); }
  for (let i = 0; i < Z; i++) for (let j = 0; j < K; j++) { const k = i * (K + 1) + j; idx.push(k, k + K + 1, k + 1, k + 1, k + K + 1, k + K + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function shellMap({ color, accent, design }) {
  const c = document.createElement('canvas'), W = 512, H = 512, g = c.getContext('2d'); c.width = W; c.height = H; const img = g.createImageData(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const hex = paint(design, -1.62 + (HALF_L + 1.62) * (x / W), 1 - (2 * y) / H, color, accent), i = (y * W + x) * 4; img.data[i] = hex >> 16; img.data[i + 1] = (hex >> 8) & 255; img.data[i + 2] = hex & 255; img.data[i + 3] = 255; } g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
let shape = null, frame = null;
/** The meshes of a bob. The shapes are shared by all, the paint is its own. */
function bobMeshes(o) { shape ??= shellShape(); frame ??= merge(bobParts()); paintOf ??= painted(THREE.DoubleSide); const m = [new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ map: shellMap(o), roughness: 0.28, metalness: 0.05, side: THREE.DoubleSide })), new THREE.Mesh(frame, paintOf)]; for (const x of m) { x.castShadow = true; x.receiveShadow = true; } return [...m, ...numbers(o)]; }
let paintOf = null; const keyOf = (o) => [o.color, o.accent, o.design, o.no].join();
export function bobPicture(o) { const g = new THREE.Group(); const l = bobMeshes(o); for (const m of l.slice(0, 2)) m.geometry = m.geometry.clone(); g.add(...l); return g; } // the picture maker throws its shapes away
const numbers = ({ no, accent }) => [-1, 1].map((e) => { const m = textPlane(String(no), 0.32, 0.2, { bg: '#ffffff', fg: '#15161c' }); m.position.set(e * 0.345, 0.45, -0.3); m.rotation.y = e * PI / 2; m.userData.accent = accent; return m; });

class Bobsled {
  constructor(scene) { this.scene = scene; this.root = new THREE.Group(); this.key = ''; scene.add(this.root); }
  dress(o) { const k = keyOf(o); if (k === this.key) return; this.key = k; this.clear(); this.root.add(...bobMeshes(o)); }
  clear() { for (const c of [...this.root.children]) { this.root.remove(c); if (c.geometry !== shape && c.geometry !== frame) c.geometry.dispose(); if (c.material.map) { c.material.map.dispose(); c.material.dispose(); } } }
  put(pos, yaw, up) { this.root.position.copy(pos); this.root.quaternion.setFromUnitVectors(Y, up).multiply(Q.setFromAxisAngle(Y, yaw)); }
  dispose() { this.clear(); this.scene.remove(this.root); }
}
const Y = v(0, 1, 0), Q = new THREE.Quaternion(), T = v();

export class BobView {
  constructor(scene) {
    this.scene = scene; this.ice = new THREE.MeshStandardMaterial({ map: iceMap(), roughness: 0.2, metalness: 0.02, emissive: 0x9fc4e8, emissiveIntensity: 0, side: THREE.DoubleSide }); this.tracks = TRACKS.map((t) => track(scene, t, this.ice)); this.bobs = new Map(); this.time = 0;
    const ring = new THREE.CylinderGeometry(1.5, 1.5, 0.9, 20, 1, true); this.rings = [...BOBS.map((o) => [o, 0x7dff6b]), ...SHEDS.map((o) => [o, 0x19e0ff])].map(([o, c]) => { const m = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false })); m.position.set(o.x, surfaceHeight(o.x, o.z) + 0.35, o.z); m.visible = false; scene.add(m); this.sign(o, c); return m; });
    this.sprayAt = v();
  }
  /** A board by every ring; beside the workshop my own bob stands on trestles. */
  sign(o, c) {
    const w = o.kind ? 'BOB' : 'TVOJ BOB', x = o.x + Math.cos(o.yaw) * 2.1, z = o.z - Math.sin(o.yaw) * 2.1, g = new THREE.Group(); g.position.set(x, surfaceHeight(x, z), z); g.rotation.y = o.yaw - PI / 2; const t = textPlane(w, 2, 0.6, { bg: o.kind ? '#0f4f26' : '#0d4a57', edge: o.kind ? '#7dff6b' : '#19e0ff' }); t.position.set(0, 1.95, 0.07);
    g.add(t, solid([[box(2.2, 0.78, 0.1, 0, 1.95, 0), o.kind ? 0x0f4f26 : 0x0d4a57], [rod(0.05, 2.9, -0.95, 0.95, -0.03), 0x8a6238, WOOD], [rod(0.05, 2.9, 0.95, 0.95, -0.03), 0x8a6238, WOOD], [pillow(2.25, 0.14, 0.24, 3).translate(0, 2.4, 0), 0xf6faff, SNOW]])); addCullable(this.scene, g, o.x, o.z, 420);
    if (!o.kind) { const at = { x: o.x + Math.cos(o.yaw) * 2.9 + Math.sin(o.yaw) * 2.4, z: o.z - Math.sin(o.yaw) * 2.9 + Math.cos(o.yaw) * 2.4 }, y = surfaceHeight(at.x, at.z), s = new THREE.Group(); s.position.set(at.x, y, at.z); s.rotation.y = o.yaw; s.add(solid([-0.9, 0.9].flatMap((d) => [[box(0.95, 0.07, 0.09, 0, 0.6, d), 0x8a6238, WOOD], ...[-0.4, 0.4].map((k) => [box(0.07, 0.7, 0.07, k, 0.28, d), 0x8a6238, WOOD])]))); addCullable(this.scene, s, at.x, at.z, 420); (this.stands ??= []).push({ x: at.x, z: at.z, pos: v(at.x, y + 0.64, at.z), yaw: o.yaw }); }
  }
  /** list: [{ key, pos, yaw, up, look }] of bobs on the way; mine: how my own looks; game: the ride I am in. */
  update(dt, list, mine, game, cam, show, night) {
    this.time += dt; const size = 1 + Math.sin(this.time * 3) * 0.06; for (const r of this.rings) { r.visible = show && Math.hypot(r.position.x - cam.x, r.position.z - cam.z) < 260; r.scale.set(size, 1, size); } this.ice.emissiveIntensity = 0.13 * (night || 0);
    const all = [...list, ...this.stands.map((s, i) => ({ key: 'stand' + i, pos: s.pos, yaw: s.yaw, up: Y, look: mine, parked: true }))];
    for (const o of all) { const near = o.pos.distanceTo(cam) < (o.parked ? 220 : 900); let b = this.bobs.get(o.key); if (!b) { if (!near && o.parked) continue; this.bobs.set(o.key, (b = new Bobsled(this.scene))); } b.used = true; b.root.visible = near; if (near) b.dress(o.look); b.put(o.pos, o.yaw, o.up); }
    for (const [k, b] of this.bobs) { if (!b.used && !k.startsWith('stand')) { b.dispose(); this.bobs.delete(k); } b.used = false; }
    for (const { t, lights } of this.tracks) { const g = game?.t === t ? game : null, left = g?.mine ? g.mine.start - g.m.now() : 99, on = left < 0 ? 3 : left < 1 ? 2 : left < 3 ? 1 : 0; lights.forEach((m, i) => m.color.setHex(!g ? 0x101014 : i === 2 ? (on === 3 ? 0x32d96b : 0x101014) : i === 1 ? (on === 2 ? 0xffb81c : 0x101014) : on < 2 ? 0xff3b30 : 0x101014)); }
  }
}
