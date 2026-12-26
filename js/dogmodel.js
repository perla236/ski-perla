// The Saint Bernard: one skin over twenty-three bones, painted corner by corner, with locks of fur. Here is also how he moves.
import * as THREE from '../vendor/three.module.js';
import { painted, CLOTH, METAL, PLASTER, WOOD } from './surfaces.js';
import { smoothRows, lean } from './sculpt.js';
import { merge } from './scenery.js';
import { mulberry32, noise2 } from './world.js';

const { sin, cos, PI, abs, max, min, exp, hypot } = Math, ease = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const COATS = { classic: { main: 0xa04e22, dark: 0x4a2314, white: 0xf3eee4 }, dark: { main: 0x6e2f1a, dark: 0x2b1510, white: 0xf1ece2 }, light: { main: 0xc58a48, dark: 0x7a4a24, white: 0xf7f2e8 }, black: { main: 0x2c211d, dark: 0x7d3d1c, white: 0xf0ebe2 } };
/** Joints where they are when he stands: [name, parent, x, y, z]. */
const BONES = [['mid', -1, 0, 0.58, 0], ['chest', 0, 0, 0.58, 0.04], ['rear', 0, 0, 0.58, -0.04], ['neck', 1, 0, 0.66, 0.38], ['head', 3, 0, 0.9, 0.56], ['jaw', 4, 0, 0.875, 0.655], ['earL', 4, 0.1, 1.035, 0.58], ['earR', 4, -0.1, 1.035, 0.58], ['tail1', 2, 0, 0.69, -0.5], ['tail2', 8, 0, 0.55, -0.62], ['tail3', 9, 0, 0.39, -0.68],
  ...[1, -1].flatMap((s, i) => [['fu' + i, 1, s * 0.13, 0.5, 0.31], ['fl' + i, 11 + i * 3, s * 0.135, 0.29, 0.27], ['fp' + i, 12 + i * 3, s * 0.135, 0.07, 0.285]]), ...[1, -1].flatMap((s, i) => [['hu' + i, 2, s * 0.115, 0.53, -0.34], ['hl' + i, 17 + i * 3, s * 0.135, 0.33, -0.25], ['hp' + i, 18 + i * 3, s * 0.135, 0.18, -0.42]])];
const at = Object.fromEntries(BONES.map((b, i) => [b[0], i])), TRUNK = smoothRows([[-0.575, 0.012, 0.63, 0.67], [-0.545, 0.095, 0.52, 0.735], [-0.45, 0.16, 0.42, 0.775], [-0.3, 0.182, 0.385, 0.778], [-0.12, 0.183, 0.375, 0.762], [0.08, 0.2, 0.335, 0.765], [0.26, 0.207, 0.325, 0.79], [0.4, 0.182, 0.36, 0.805], [0.5, 0.135, 0.42, 0.785], [0.565, 0.012, 0.58, 0.63]]);

/** Collects corners with colour, kind and up to two bones. */
export class Skin {
  constructor(seed) { this.pos = []; this.nor = []; this.col = []; this.kind = []; this.si = []; this.sw = []; this.rnd = mulberry32(seed); this.C = new THREE.Color(); }
  corner(p, n, color, kind, w) { this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.C.set(color[0]).lerp(TMP.set(color[1]), color[2]); const k = color[3] ?? 1; this.col.push(this.C.r * k, this.C.g * k, this.C.b * k); this.kind.push(kind); this.si.push(w[0], w[1] ?? 0, 0, 0); this.sw.push(1 - (w[2] || 0), w[2] || 0, 0, 0); }
  /** paint(p) gives [colour, second colour, share, brightness], bones(p) gives [bone, second, share]. */
  put(geo, paint, bones, kind = PLASTER) {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = g.attributes.normal, f = toneOf(paint), b = typeof bones === 'function' ? bones : () => [bones];
    for (let i = 0; i < p.count; i++) { const q = P.fromBufferAttribute(p, i); this.corner(q, N.fromBufferAttribute(n, i), f(q), kind, b(q)); } return this;
  }
  /** Locks lying on a surface, combed one way. */
  fur(geo, count, len, comb, paint, bones, bare = null) {
    const p = geo.attributes.position, n = geo.attributes.normal, m = p.count, many = lean.on ? Math.round(count * 0.5) : count, f = toneOf(paint), b = typeof bones === 'function' ? bones : () => [bones], w0 = lean.on ? 1.35 : 1;
    for (let i = 0; i < many; i++) {
      const k = Math.floor(((i * 0.61803399) % 1) * m), a = new THREE.Vector3().fromBufferAttribute(p, k), u = new THREE.Vector3().fromBufferAttribute(n, k); if (bare?.(a, u)) continue; a.x += (this.rnd() - 0.5) * 0.02; a.z += (this.rnd() - 0.5) * 0.02;
      const d = new THREE.Vector3(...(typeof comb === 'function' ? comb(a) : comb)); d.addScaledVector(u, -d.dot(u)); if (d.lengthSq() < 0.01) continue; d.normalize().addScaledVector(u, 0.16 + 0.14 * this.rnd()).normalize(); const s = new THREE.Vector3().crossVectors(d, u).normalize(), l = len * (0.7 + 0.6 * this.rnd()), w = l * 0.23 * w0, tone = f(a), t = [tone[0], tone[1], tone[2], (tone[3] ?? 1) * (0.86 + 0.24 * this.rnd())], h = b(a), root = a.clone().addScaledVector(u, -0.006), mid = root.clone().addScaledVector(d, l * 0.5).addScaledVector(u, 0.006), tip = root.clone().addScaledVector(d, l).addScaledVector(u, -0.004), top = (v, x) => v.clone().addScaledVector(s, x);
      const L = top(root, -w * 0.7), R = top(root, w * 0.7), l2 = top(mid, -w * 0.75), r2 = top(mid, w * 0.75), ridge = mid.clone().addScaledVector(u, w * 0.35), base = root.clone().addScaledVector(u, w * 0.3);
      for (const q of [[L, base, ridge], [L, ridge, l2], [base, R, r2], [base, r2, ridge], [l2, ridge, tip], [ridge, r2, tip]]) { A.subVectors(q[1], q[0]); B.subVectors(q[2], q[0]); const flip = A.cross(B).dot(u) < 0, list = flip ? [q[0], q[2], q[1]] : q; for (const v of list) this.corner(v, u, t, PLASTER, h); }
    }
    return this;
  }
  geometry() { const g = new THREE.BufferGeometry(), set = (k, v, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(v, n)); set('position', this.pos, 3); set('normal', this.nor, 3); set('color', this.col, 3); set('kind', this.kind, 1); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); set('skinWeight', this.sw, 4); return g; }
}
const toneOf = (paint) => (typeof paint === 'function' ? paint : Array.isArray(paint) ? () => paint : () => [paint, paint, 0]);
const TMP = new THREE.Color(), P = new THREE.Vector3(), N = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion();
export const ball = (w, h, d, x, y, z, n = 16) => new THREE.SphereGeometry(1, n, Math.round(n * 0.7)).scale(w, h, d).translate(x, y, z);
/** Rounded limb from a to b with a bulge; flat: how much narrower it is from the side. */
export function limb(a, b, r0, r1, bulge = 0, flat = 1, n = 14) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(), row = []; for (let i = 0; i <= 5; i++) { const t = (i / 5) * PI / 2; row.push(new THREE.Vector2(max(0.0001, r0 * sin(t)), -r0 * 0.8 * cos(t))); } for (let i = 1; i < 6; i++) { const t = i / 6; row.push(new THREE.Vector2(r0 + (r1 - r0) * t + bulge * sin(t * PI), l * t)); } for (let i = 0; i <= 5; i++) { const t = (i / 5) * PI / 2; row.push(new THREE.Vector2(max(0.0001, r1 * cos(t)), l + r1 * 0.8 * sin(t))); }
  return new THREE.LatheGeometry(row, n).scale(flat, 1, 1).applyQuaternion(Q.setFromUnitVectors(Y, d.normalize())).translate(...a);
}
/** A tube along z through smooth rows [z, half width, bottom, top]. */
export function tube(rows, z0, z1, rings, sides, square = 0.85) {
  const g = new THREE.BufferGeometry(), pos = [], idx = [], sq = (v) => Math.sign(v) * abs(v) ** square;
  for (let i = 0; i <= rings; i++) { const e = i / rings, z = z0 + (z1 - z0) * (e - 0.5 / (2 * PI) * sin(2 * PI * e) * 1.4), [, w, y0, y1] = rows(z); for (let j = 0; j < sides; j++) { const a = (j / sides) * 2 * PI; pos.push(sq(cos(a)) * w, (y0 + y1) / 2 + sq(sin(a)) * (y1 - y0) / 2, z); } }
  for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + (j + 1) % sides; idx.push(a, b, b + sides, a, b + sides, a + sides); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const skins = new Map();
/** Made once for every coat, and shared. */
export function skinOf(coat) {
  if (skins.has(coat)) return skins.get(coat); const { main, dark, white } = COATS[coat] || COATS.classic, s = new Skin(7), fine = lean.on ? 0.7 : 1, R = (n) => Math.round(n * fine * 0.9), n3 = (p, k, salt) => noise2(p.x * k + p.y * k * 0.7 + 9, p.z * k + 3, salt);
  // Trunk: a mantle over the back, white below and on the chest
  const trunkTone = (p) => { const edge = p.y - (0.565 + 0.035 * n3(p, 9, 41) + max(0, p.z - 0.27) * 1.6 - 0.05 * ease(-0.35, -0.5, p.z)); return edge > 0.045 ? [main, dark, 0.42 * ease(0.71, 0.79, p.y) + 0.12 * (n3(p, 22, 42) + 0.5), 0.92 + 0.1 * n3(p, 30, 43)] : [white, dark, ease(-0.012, 0.03, edge) * 0.85, 0.97 - 0.1 * ease(0.5, 0.34, p.y)]; };
  const trunkBone = (p) => { const k = ease(-0.17, 0.17, p.z); return k <= 0 ? [at.rear] : k >= 1 ? [at.chest] : [at.rear, at.chest, k]; }, trunk = tube(TRUNK, -0.574, 0.564, R(46), R(28));
  s.put(trunk, trunkTone, trunkBone).fur(trunk, 460, 0.09, (p) => [p.x * 0.6, -0.42, -1], trunkTone, trunkBone).fur(trunk, 120, 0.12, (p) => [p.x * 0.3, -1, 0.1], [white, dark, 0.04], trunkBone, (p) => p.z < 0.28 || p.y > 0.62);
  // Shoulders and haunches under the coat
  for (const x of [1, -1]) { const a = ball(0.085, 0.15, 0.125, x * 0.125, 0.56, 0.32), b = ball(0.085, 0.15, 0.15, x * 0.12, 0.555, -0.36); s.put(a, trunkTone, at.chest).fur(a, 70, 0.075, [0, -0.7, -0.8], trunkTone, at.chest, (p) => p.x * x < 0.12); s.put(b, trunkTone, at.rear).fur(b, 80, 0.08, [0, -0.7, -0.8], trunkTone, at.rear, (p) => p.x * x < 0.12); }
  // Neck with its white collar
  const neckTone = (p) => { const k = (p.y - 0.66) / 0.24, back = p.z < 0.47 + k * 0.05 - 0.02 * n3(p, 12, 44); return back && k < 0.42 ? [main, dark, 0.25] : k > 0.86 && back ? [main, dark, 0.3] : [white, main, 0.03]; }, neckBone = (p) => { const k = ease(0.6, 0.74, p.y); return [at.chest, at.neck, k]; }, neck = limb([0, 0.645, 0.395], [0, 0.915, 0.555], 0.158, 0.105, 0.008, 1, R(22));
  s.put(neck, neckTone, neckBone).fur(neck, 190, 0.085, (p) => [p.x * 0.5, -1, -0.25], neckTone, neckBone, (p) => p.y < 0.55);
  // Head
  const headTone = (p) => { const x = abs(p.x), blaze = x < 0.02 + 0.045 * ease(0.66, 0.74, p.z) + 0.006 * n3(p, 40, 45) && p.z > 0.56, mask = exp(-(((x - 0.06) / 0.034) ** 2) - ((p.y - 0.985) / 0.034) ** 2) * ease(0.62, 0.66, p.z); return blaze || (p.z > 0.715 && p.y < 0.985) ? [white, dark, 0.02 + 0.16 * ease(0.8, 0.83, p.z)] : p.y < 0.9 && p.z > 0.6 ? [white, main, 0.1] : [main, dark, max(0.9 * mask, 0.3 * ease(1.02, 1.07, p.y))]; };
  const skull = ball(0.122, 0.112, 0.128, 0, 0.965, 0.59, R(28)), cheeks = [1, -1].map((x) => ball(0.055, 0.068, 0.07, x * 0.068, 0.92, 0.645)), brow = [1, -1].map((x) => ball(0.037, 0.02, 0.028, 0, 0, 0).rotateZ(-x * 0.42).translate(x * 0.052, 1.013, 0.679));
  const muzzle = tube(smoothRows([[0.63, 0.088, 0.862, 1.02], [0.69, 0.078, 0.858, 0.985], [0.74, 0.071, 0.856, 0.966], [0.79, 0.067, 0.862, 0.958], [0.825, 0.053, 0.875, 0.95], [0.84, 0.008, 0.905, 0.925]]), 0.63, 0.8395, R(16), R(22), 0.72);
  s.put(skull, headTone, at.head).fur(skull, 170, 0.034, (p) => [p.x * 1.2, -0.5, -1], headTone, at.head, (p) => p.z > 0.68); for (const g of [...cheeks, ...brow]) s.put(g, headTone, at.head); for (const g of cheeks) s.fur(g, 46, 0.06, [0, -1, -0.5], headTone, at.head, (p) => p.z > 0.69); s.put(muzzle, headTone, at.head);
  for (const x of [1, -1]) {
    s.put(ball(0.036, 0.055, 0.062, x * 0.044, 0.872, 0.762, R(18)), (p) => [white, dark, 0.75 * ease(0.838, 0.822, p.y)], at.head); // flews
    s.put(ball(0.0235, 0.019, 0.016, x * 0.053, 0.976, 0.692), [dark, 0x0c0808, 0.7], at.head).put(ball(0.0155, 0.0155, 0.0135, x * 0.0535, 0.978, 0.7005), 0x3a1a0a, at.head, 0).put(ball(0.0085, 0.009, 0.006, x * 0.054, 0.979, 0.7105), 0x050404, at.head, 0).put(ball(0.0033, 0.0033, 0.003, x * 0.054 + 0.004, 0.984, 0.716, 8), 0xffffff, at.head, 0);
    s.put(new THREE.TorusGeometry(0.0165, 0.0036, 6, 14, PI).rotateZ(PI).scale(1, 0.95, 1).translate(x * 0.0535, 0.974, 0.704), 0x8c3a34, at.head, 0).put(ball(0.026, 0.0075, 0.012, 0, 0, 0).rotateZ(-x * 0.36).translate(x * 0.0555, 0.9925, 0.7005), headTone, at.head); // drooping lid, upper lid
    const ear = limb([x * 0.1, 1.03, 0.58], [x * 0.158, 0.885, 0.6], 0.034, 0.05, 0.016, 1, 14), q = ear.attributes.position; for (let i = 0; i < q.count; i++) { const mid = 0.1 + (1.03 - q.getY(i)) * 0.4; q.setX(i, x * (mid + (abs(q.getX(i)) - mid) * 0.34)); } ear.computeVertexNormals(); s.put(ear, (p) => [dark, main, 0.3 + 0.3 * ease(0.96, 1.03, p.y)], x > 0 ? at.earL : at.earR).fur(ear, 60, 0.045, [0, -1, -0.1], [dark, main, 0.35], x > 0 ? at.earL : at.earR);
    s.put(ball(0.0085, 0.0065, 0.006, x * 0.0155, 0.943, 0.856, 10), 0x020202, at.head, 0);
  }
  s.put(ball(0.036, 0.026, 0.024, 0, 0.945, 0.836, 18), 0x15100f, at.head, 0).put(new THREE.BoxGeometry(0.0035, 0.028, 0.006).translate(0, 0.91, 0.8375), 0x15100f, at.head, 0);
  s.put(ball(0.046, 0.021, 0.085, 0, 0.848, 0.735), (p) => [white, dark, 0.35 * ease(0.85, 0.84, p.y)], at.jaw).put(ball(0.038, 0.012, 0.078, 0, 0.861, 0.738), 0x4a1418, at.jaw, 0).put(ball(0.0265, 0.0075, 0.072, 0, 0.8705, 0.75), 0xd8707c, at.jaw, 0); for (const x of [1, -1]) s.put(new THREE.ConeGeometry(0.0055, 0.022, 6).translate(x * 0.027, 0.873, 0.8), 0xf6f1e2, at.jaw, 0);
  // Tail
  for (const [a, b, r0, r1, bone, tip] of [[[0, 0.69, -0.5], [0, 0.55, -0.62], 0.045, 0.045, at.tail1, 0], [[0, 0.55, -0.62], [0, 0.39, -0.68], 0.046, 0.042, at.tail2, 0.35], [[0, 0.39, -0.68], [0, 0.24, -0.69], 0.042, 0.018, at.tail3, 1]]) { const g = limb(a, b, r0, r1), tone = (p) => (tip && p.y < 0.4 ? [white, main, 0.04] : [main, dark, 0.35]); s.put(g, tone, bone).fur(g, 90, 0.12, [0, -1, -0.45], tone, bone); }
  // Legs
  for (const [i, x] of [1, -1].entries()) {
    const f = (g, bone, count, len, tone = legTone) => s.put(g, tone, bone).fur(g, Math.round(count * 0.65), len, [0, -1, -0.3], tone, bone), legTone = (p) => (p.z < 0 && p.y > 0.45 + 0.03 * n3(p, 14, 46) ? [main, dark, 0.2] : [white, main, 0.02, 0.96]);
    f(limb([x * 0.13, 0.5, 0.31], [x * 0.135, 0.29, 0.27], 0.082, 0.056), at['fu' + i], 90, 0.07); f(limb([x * 0.135, 0.29, 0.27], [x * 0.135, 0.085, 0.285], 0.055, 0.044, 0.002), at['fl' + i], 110, 0.06);
    f(limb([x * 0.115, 0.53, -0.34], [x * 0.135, 0.33, -0.25], 0.115, 0.075, 0.004, 0.72), at['hu' + i], 120, 0.085); f(limb([x * 0.135, 0.33, -0.25], [x * 0.135, 0.18, -0.42], 0.072, 0.04, 0.004, 0.85), at['hl' + i], 90, 0.07); f(limb([x * 0.135, 0.18, -0.42], [x * 0.135, 0.06, -0.405], 0.04, 0.04), at['hp' + i], 50, 0.05);
    for (const [bone, z] of [[at['fp' + i], 0.315], [at['hp' + i], -0.375]]) { s.put(ball(0.062, 0.043, 0.078, x * 0.135, 0.043, z), [white, main, 0.03], bone); for (let k = 0; k < 4; k++) s.put(ball(0.021, 0.026, 0.034, x * 0.135 + (k - 1.5) * 0.031, 0.028, z + 0.062 - abs(k - 1.5) * 0.012, 10), [white, main, 0.06], bone).put(ball(0.006, 0.006, 0.012, x * 0.135 + (k - 1.5) * 0.031, 0.021, z + 0.096 - abs(k - 1.5) * 0.012, 6), 0x2a2220, bone, 0); }
  }
  const g = s.geometry(); skins.set(coat, g); return g;
}
export const COAT_NAMES = Object.keys(COATS);

// ---- What he wears: parts at the joint they hang on
const things = {};
const band = (r, w, color, kind) => [new THREE.CylinderGeometry(r, r * 1.08, w, 26, 1, true).scale(1, 1, 1.02), color, kind];
/** Collar round the neck, tilted like the neck itself. */
const collar = (parts) => merge(parts.map(([g, c, k]) => [(g.index ? g.toNonIndexed() : g).rotateX(0.52).translate(0, 0.1, 0.075), c, k]));
const cask = (color, hoop) => { const z = 0.2, y = -0.055, out = [[new THREE.LatheGeometry([[0, -0.105], [0.056, -0.105], [0.07, -0.05], [0.074, 0], [0.07, 0.05], [0.056, 0.105], [0, 0.105]].map(([a, b]) => new THREE.Vector2(a, b)), 20).rotateZ(PI / 2).translate(0, y, z), color, WOOD]]; for (const x of [-0.07, 0.07]) out.push([new THREE.TorusGeometry(0.068, 0.0065, 7, 22).rotateY(PI / 2).translate(x, y, z), hoop, METAL]); out.push([new THREE.CylinderGeometry(0.012, 0.012, 0.03, 10).rotateX(PI / 2).translate(0, y, z + 0.08), hoop, METAL], [new THREE.BoxGeometry(0.05, 0.016, 0.004).translate(0, y + 0.022, z + 0.073), 0xffffff, 0], [new THREE.BoxGeometry(0.016, 0.05, 0.004).translate(0, y + 0.022, z + 0.0735), 0xd8202f, 0]); return out; };
const make = {
  wood: () => collar([band(0.166, 0.036, 0x5a2f1c, WOOD), ...cask(0x8a5a2e, 0xc9962f)]), red: () => collar([band(0.166, 0.036, 0x26202a, CLOTH), ...cask(0xb3202c, 0xe8d9a8)]),
  bell: () => collar([band(0.166, 0.046, 0x8c2030, CLOTH), [new THREE.LatheGeometry([[0.018, 0.075], [0.04, 0.066], [0.05, 0.03], [0.056, -0.03], [0.07, -0.05], [0.062, -0.05], [0, -0.02]].map(([a, b]) => new THREE.Vector2(a, b)), 20).translate(0, -0.075, 0.185), 0xe2ab2e, METAL], [new THREE.SphereGeometry(0.018, 10, 8).translate(0, -0.135, 0.185), 0x8a5a1c, METAL], [new THREE.TorusGeometry(0.02, 0.006, 6, 12).translate(0, 0.01, 0.185), 0xc9962f, METAL]]),
  scarf: (c = 0xc0202c) => collar([[new THREE.TorusGeometry(0.15, 0.036, 9, 28).rotateX(PI / 2).scale(1, 1.25, 1).translate(0, 0.03, 0), c, CLOTH], ...[0, 1].map((i) => [new THREE.BoxGeometry(0.075, 0.24 - i * 0.05, 0.016, 2, 5, 1).translate(0, -0.11, 0).rotateX(-0.42 + i * 0.05).rotateZ(-0.2 + i * 0.34).translate(0.085 + i * 0.02, 0.02, 0.145 + i * 0.012), c, CLOTH]), ...[0, 1].map((i) => [new THREE.BoxGeometry(0.077, 0.022, 0.018).translate(0, -0.2 + i * 0.05, 0).rotateX(-0.42 + i * 0.05).rotateZ(-0.2 + i * 0.34).translate(0.085 + i * 0.02, 0.02, 0.1455 + i * 0.012), 0xf2ede2, CLOTH])]), blue: () => make.scarf(0x26548c),
  santa: () => { const p = [[new THREE.TorusGeometry(0.098, 0.026, 9, 24).rotateX(PI / 2), 0xf6f3ec, CLOTH]], c = new THREE.CatmullRomCurve3([[0, 0, 0], [0, 0.09, -0.02], [0.03, 0.15, -0.08], [0.09, 0.13, -0.15]].map((q) => new THREE.Vector3(...q))), g = new THREE.TubeGeometry(c, 16, 0.1, 18), q = g.attributes.position; for (let i = 0; i <= 16; i++) { const m = c.getPointAt(i / 16), k = 1 - 0.86 * (i / 16) ** 1.1; for (let j = 0; j <= 18; j++) { const n = i * 19 + j; q.setXYZ(n, m.x + (q.getX(n) - m.x) * k, m.y + (q.getY(n) - m.y) * k, m.z + (q.getZ(n) - m.z) * k); } } g.computeVertexNormals(); p.push([g, 0xc0202c, CLOTH], [new THREE.SphereGeometry(0.034, 12, 9).translate(0.1, 0.125, -0.165), 0xffffff, CLOTH]); return merge(p.map(([a, b, k]) => [a.rotateX(-0.1).translate(0, 0.142, 0.03), b, k])); },
  /** Vest of the ski patrol, bound to the chest. */
  vest: () => { const g = tube((z) => { const [, w, a, b] = TRUNK(z); return [z, w + 0.036, a - 0.032, b + 0.034]; }, -0.1, 0.33, 14, 30), parts = [[g, 0xd8202f, CLOTH]], ring = (z, w, c) => { const r = TRUNK(z); parts.push([tube((q) => { const [, h, a, b] = TRUNK(q); return [q, h + 0.0395, a - 0.0355, b + 0.0375]; }, z - w, z + w, 2, 30), c, 0]); return r; }; ring(-0.085, 0.014, 0xf2f2ea); ring(0.315, 0.014, 0xf2f2ea); ring(0.04, 0.012, 0xe8e34a); for (const x of [1, -1]) parts.push([new THREE.BoxGeometry(0.006, 0.12, 0.038).translate(x * 0.246, 0.585, 0.165), 0xffffff, 0], [new THREE.BoxGeometry(0.0065, 0.038, 0.12).translate(x * 0.246, 0.585, 0.165), 0xffffff, 0]); return merge(parts.map(([a, c, k]) => [(a.index ? a.toNonIndexed() : a).translate(0, -0.58, -0.04), c, k])); },
};
const HANG = { wood: 'neck', red: 'neck', bell: 'neck', scarf: 'neck', blue: 'neck', santa: 'head', vest: 'chest' };
const thing = (id) => (things[id] ??= make[id]());

export class DogModel {
  constructor(parent) {
    this.root = new THREE.Group(); this.bones = BONES.map(([name, , x, y, z]) => { const b = new THREE.Bone(); b.name = name; b.position.set(x, y, z); return b; }); BONES.forEach(([, up, x, y, z], i) => { if (up < 0) this.root.add(this.bones[i]); else { const [, , a, b, c] = BONES[up]; this.bones[i].position.set(x - a, y - b, z - c); this.bones[up].add(this.bones[i]); } });
    this.j = Object.fromEntries(BONES.map(([n], i) => [n, this.bones[i]])); this.goal = Object.fromEntries(BONES.map(([n]) => [n, [0, 0, 0]])); this.high = 0.58; this.step = 0; this.time = 0; this.barked = 9; this.mesh = null; this.worn = []; this.key = ''; parent?.add(this.root);
  }
  dress({ coat, neck, wear }) {
    const key = [coat, neck, wear].join(); if (key === this.key) return; this.key = key; const geo = skinOf(coat);
    if (!this.mesh) { this.root.updateMatrixWorld(true); this.mesh = new THREE.SkinnedMesh(geo, painted()); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.root.add(this.mesh); const r = this.root, p = r.position.clone(), q = r.quaternion.clone(), up = r.parent; r.removeFromParent(); r.position.set(0, 0, 0); r.quaternion.identity(); for (const b of this.bones) b.rotation.set(0, 0, 0); this.j.mid.position.set(0, 0.58, 0); r.updateMatrixWorld(true); this.mesh.bind(new THREE.Skeleton(this.bones), new THREE.Matrix4()); r.position.copy(p); r.quaternion.copy(q); up?.add(r); } else this.mesh.geometry = geo;
    for (const m of this.worn) m.removeFromParent(); this.worn = [neck, wear].filter((id) => HANG[id]).map((id) => { const m = new THREE.Mesh(thing(id), painted(id === 'vest' ? THREE.DoubleSide : THREE.FrontSide)); m.castShadow = m.receiveShadow = true; this.j[HANG[id]].add(m); return m; });
  }
  bark() { this.barked = 0; }
  /** pose: 'go', 'sit', 'lie', 'sleep', 'dig', 'sniff', 'pet'. look: yaw towards what he watches, relative to his own. */
  update(dt, { speed = 0, turn = 0, pose = 'go', look = 0 } = {}) {
    const t = this.time += dt, g = this.goal, set = (n, x = 0, y = 0, z = 0) => { const q = g[n]; q[0] = x; q[1] = y; q[2] = z; }, moving = pose === 'go' || pose === 'sniff' ? min(1, speed / 0.7) : 0, run = ease(3.5, 8, speed), breath = sin(t * (speed > 3 ? 9 : pose === 'sleep' ? 1.3 : 3.4)), B = (this.barked += dt) < 0.75 ? max(0, sin(this.barked * 17)) * (this.barked < 0.55 ? 1 : 0) : 0;
    this.step += dt * (2 * PI * speed) / (0.62 + 0.27 * min(16, speed)); const w = this.step, amp = moving * (0.3 + 0.12 * ease(1, 4, speed) + 0.36 * run), pant = speed > 2 || pose === 'sit' || pose === 'pet' || (pose === 'lie' && sin(t * 0.21) > 0) ? 0.24 + 0.07 * sin(t * 13) : 0; let y = 0.58, fast = 9 + 16 * moving, wag = (pose === 'pet' ? 0.75 : pose === 'dig' ? 0.6 : pose === 'sleep' ? 0 : 0.3) * sin(t * (pose === 'pet' ? 15 : 9)), tail = -0.25 - 0.7 * run;
    look = max(-1.1, min(1.1, look));
    if (pose === 'go' || pose === 'sniff') {
      const flex = run * moving * sin(w); y += -0.012 * moving + 0.018 * moving * abs(sin(w * (run > 0.5 ? 0.5 : 1))) + 0.055 * run * max(0, cos(w)); set('mid', 0.1 * flex, 0, -0.18 * max(-1, min(1, turn * speed * 0.05))); set('chest', -0.17 * flex + 0.012 * breath, 0.12 * turn, 0); set('rear', 0.24 * flex, -0.12 * turn, 0);
      const low = pose === 'sniff' ? 1 : 0; set('neck', 0.12 * run + 0.95 * low + 0.05 * moving * sin(w * 2), look * 0.35 * (1 - run) + (low ? 0.25 * sin(t * 2.3) : 0), 0); set('head', -0.22 * run * 0.6 - 0.12 * flex + 0.4 * low + 0.02 * breath, look * 0.65 * (1 - 0.6 * run) + (low ? 0.2 * sin(t * 2.3 + 0.6) : 0), 0.03 * sin(t * 0.9));
      const ph = [[0, 0, 0.45], [PI, PI, 0], [1.5 * PI, PI, PI + 0.35], [0.5 * PI, 0, PI]].map(([walk, trot, gallop]) => { const k = ease(1.2, 2.6, speed), a = walk + (trot - walk) * k; return a + (gallop - a) * run; });
      for (const i of [0, 1]) { const a = w + ph[i], s = sin(a), up = max(0, cos(a)) * moving; set('fu' + i, -amp * s - 0.25 * up * (0.4 + run), 0, 0); set('fl' + i, (0.75 + 0.7 * run) * up, 0, 0); set('fp' + i, (0.6 + 0.4 * run) * up - 0.15 * moving * s, 0, 0); const b = w + ph[2 + i], q = sin(b), lift = max(0, cos(b)) * moving; set('hu' + i, -amp * 0.95 * q - (0.3 + 0.2 * run) * lift, 0, 0); set('hl' + i, (0.65 + 0.5 * run) * lift + 0.12 * run * q, 0, 0); set('hp' + i, -(0.55 + 0.3 * run) * lift, 0, 0); }
    } else if (pose === 'sit' || pose === 'pet') {
      const p = -0.6; y = 0.405; set('mid', p, 0, 0); set('chest', 0.012 * breath, 0, 0); set('rear', 0.06, 0, 0); set('neck', 0.3, look * 0.4, 0); set('head', pose === 'pet' ? -0.12 : 0.22 + 0.02 * breath, look * 0.6, pose === 'pet' ? 0.22 * sin(t * 1.9) : 0.12 * sin(t * 0.37) ** 5); fast = 6; tail = 1.15;
      for (const i of [0, 1]) { set('fu' + i, -p - 0.02, 0, 0); set('fl' + i, 0.02, 0, 0); set('fp' + i, 0, 0, 0); set('hu' + i, -p - 1.52, (i ? -1 : 1) * 0.28, 0); set('hl' + i, 1.62, 0, 0); set('hp' + i, -0.76, 0, 0); } if (pose === 'pet') { set('fu0', -p - 0.95 - 0.12 * sin(t * 3), 0, 0); set('fl0', 0.75, 0, 0); set('fp0', 0.5, 0, 0); }
    } else if (pose === 'lie' || pose === 'sleep') {
      const z = pose === 'sleep' ? 1 : 0; y = 0.235 + 0.004 * breath; set('mid', 0, 0, 0.05); set('chest', -0.06 * (1 - z) + 0.014 * breath, 0, 0); set('rear', 0, 0.12, 0.1); set('neck', 0.1 + 0.72 * z, look * 0.45 * (1 - z) + 0.2 * z, 0); set('head', 0.02 - 0.42 * z, look * 0.55 * (1 - z), 0); fast = 4.5; tail = 0.72; wag *= 0.5;
      for (const i of [0, 1]) { const o = i ? -1 : 1; set('fu' + i, 0.95, 0, o * 0.1); set('fl' + i, -2.46, 0, 0); set('fp' + i, 0, 0, 0); set('hu' + i, -1.5, o * 0.35, o * 0.12); set('hl' + i, 2.3, 0, 0); set('hp' + i, -1.55, 0, 0); }
    } else { // digging: chest down, front paws in turns
      const d = t * 17; y = 0.5; set('mid', 0.27, 0, 0); set('chest', 0.1, 0.05 * sin(d / 2), 0); set('rear', -0.05, 0, 0.05 * sin(d)); set('neck', 0.62, 0, 0); set('head', 0.1 + 0.1 * sin(d / 3), 0.1 * sin(t * 3), 0); tail = -0.6; fast = 24;
      for (const i of [0, 1]) { const s = sin(d + i * PI); set('fu' + i, -0.62 - 0.55 * s, 0, 0); set('fl' + i, 0.35 + 0.45 * max(0, cos(d + i * PI)), 0, 0); set('fp' + i, 0.3, 0, 0); set('hu' + i, -0.36, 0, 0); set('hl' + i, 0.25, 0, 0); set('hp' + i, -0.16, 0, 0); }
    }
    if (B) { g.neck[0] -= 0.22 * B; g.head[0] -= 0.2 * B; fast = max(fast, 26); }
    set('tail1', tail, wag, 0); set('tail2', -0.18 - 0.35 * run + (pose === 'sit' || pose === 'pet' ? 0.35 : 0), wag * 0.8, 0); set('tail3', -0.2 - 0.25 * run + (pose === 'sit' || pose === 'pet' ? 0.2 : 0), wag * 0.7, 0); set('jaw', max(pant, 0.55 * B), 0, 0);
    const flap = run * (0.5 + 0.35 * sin(w * 2)) + 0.12 * B; set('earL', 0.25 * run, 0, flap); set('earR', 0.25 * run, 0, -flap);
    const k = 1 - exp(-fast * dt); for (const n in g) { const r = this.j[n].rotation, q = g[n]; r.x += (q[0] - r.x) * k; r.y += (q[1] - r.y) * k; r.z += (q[2] - r.z) * k; } this.high += (y - this.high) * k; this.j.mid.position.y = this.high;
  }
  dispose() { this.root.removeFromParent(); this.mesh?.skeleton.dispose(); }
}
