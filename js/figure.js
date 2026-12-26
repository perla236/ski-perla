// The body and everything worn on it. rider.js moves the parts, crowd.js draws many of them at once.
import * as THREE from '../vendor/three.module.js';
import { brandMaterial, crestMaterial, inkOn, topMaterial } from './brands.js';
import { bodyMaterial, GLOSS } from './surfaces.js';
import { AREA, as, beardCap, ease, hairCap, headMeshes, lean, smoothRows, strand } from './sculpt.js';

const { sin, cos, PI, abs, min, max, floor } = Math;
export const HELMETS = ['helmet', 'visor', 'ears'];
export const BUILD = { slim: 0.88, normal: 1, strong: 1.1, big: 1.22 };
export const isWoman = (look) => look.sex === 'woman';
/** How thick each part is: body width, arms, legs, head. */
export function sizes(look) {
  const wide = BUILD[look.build] || 1, limb = 0.45 + wide * 0.55, w = isWoman(look);
  return { wide, arm: limb * (w ? 0.88 : 1), leg: limb * (w ? 0.95 : 1), head: w ? 0.95 : 1 };
}
const DARK = 0x191b24, STEEL = 0x9aa4b5, SNOW = 0xf2f4f8;

/** Materials by role: the name says which part of the look the colour comes from. */
function inks(look) {
  look = { ...look, hair: look.hairColor };
  const made = new Map();
  return (name, shade = 1) => {
    const key = name + shade;
    if (!made.has(key)) {
      const m = new THREE.MeshLambertMaterial({ color: typeof name === 'number' ? name : look[name] ?? DARK }); m.color.multiplyScalar(shade);
      m.name = String(name); m.userData.shade = shade; made.set(key, m);
    }
    return made.get(key);
  };
}
const group = (...c) => { const g = new THREE.Group(); for (const o of c.flat()) if (o) g.add(o); return g; };
const put = (o, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
/** 2 the player, 1 the crowd up close, 0 the crowd far away: tiny pieces go, round ones get fewer sides. */
let detail = 2;
export { lean };
const box = (w, h, d, m, ...at) => (detail === 0 && (w * h * d < 6e-5 || max(w, h, d) < 0.04) ? null : put(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m), ...at));
const ball = (rx, ry, rz, m, x = 0, y = 0, z = 0, round = 1) => { const size = max(rx, ry, rz); if (detail === 0 && size < 0.018) return null; const b = put(new THREE.Mesh(new THREE.IcosahedronGeometry(1, detail === 2 ? round + 2 : detail === 1 ? min(round, size > 0.03 ? 1 : 0) : size > 0.09 ? 1 : 0), m), x, y, z); b.scale.set(rx, ry, rz); return b; };
const tube = (top, bottom, len, m, sides, ...at) => detail === 0 && len < 0.03 ? null : put(new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, len, detail === 2 ? sides : detail === 1 ? min(sides, 6) : min(sides, 4), 1, detail < 2 && min(top, bottom) < 0.02), m), ...at);

/** Turns indexed faces into one mesh per material, keeping smooth normals. paint(x, y, z) may return null for a hole. */
function split(pos, idx, paint) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal.array, sets = new Map();
  for (let i = 0; i < idx.length; i += 3) {
    const t = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3], mid = (k) => (pos[t[0] + k] + pos[t[1] + k] + pos[t[2] + k]) / 3;
    const m = typeof paint === 'function' ? paint(mid(0), mid(1), mid(2)) : paint;
    if (!m) continue;
    if (!sets.has(m)) sets.set(m, [[], []]);
    const [p, q] = sets.get(m);
    for (const v of t) { p.push(pos[v], pos[v + 1], pos[v + 2]); q.push(n[v], n[v + 1], n[v + 2]); }
  }
  return [...sets].map(([m, [p, q]]) => { const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(q, 3)); return new THREE.Mesh(o, m); });
}
/** Skin over oval rings [y, half width, half depth, forward]; quads are painted whole. */
function loft(rings, sides, paint, step = 0, relief = null) {
  if (detail === 2 && lean.on) { sides = Math.round(sides * 0.66); step *= 1.5; }
  sides = detail === 2 ? sides : detail === 1 ? min(sides, 10) : min(sides, 6); step *= [3, 1.6, 1][detail];
  if (!detail && !step && rings.length > 4) rings = rings.filter((r, i) => i === 0 || i === rings.length - 1 || i % 2);
  if (step) { // even rows, so patterns get straight edges
    const read = smoothRows(rings), y0 = rings[0][0], y1 = rings.at(-1)[0], n = Math.round(abs(y1 - y0) / step);
    rings = Array.from({ length: n + 1 }, (_, i) => read(y0 + ((y1 - y0) * i) / n));
  }
  if (rings[0][0] > rings.at(-1)[0]) rings = [...rings].reverse();
  const pos = [], idx = [];
  for (const [y, rx, rz, cz = 0] of rings) for (let j = 0; j < sides; j++) { const a = ((j + 0.5) / sides) * PI * 2, k = relief && detail ? relief(a, y) : 0; pos.push(sin(a) * (rx + k), y, cos(a) * (rz + k) + cz); }
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < sides; j++) {
    const a = i * sides + j, b = i * sides + ((j + 1) % sides), c = a + sides, d = b + sides;
    idx.push(a, b, d, a, d, c);
  }
  if (typeof paint !== 'function') return split(pos, idx, paint);
  // Decide per quad, not per triangle.
  let k = 0, last = null;
  return split(pos, idx, () => {
    if (k++ % 2 === 0) { const f = (k - 1) * 3, v = [idx[f], idx[f + 1], idx[f + 2], idx[f + 5]]; last = paint(...[0, 1, 2].map((c) => v.reduce((s, i) => s + pos[i * 3 + c], 0) / 4)); }
    return last;
  });
}
/** Curved strip around the y axis with some thickness: lenses, straps, bands. */
function wrap(rx, rz, y0, y1, a0, a1, m, thick = 0.012, cz = 0, n = 10) {
  if (detail < 2) n = max(3, Math.round(n * (detail ? 0.6 : 0.35)));
  const pos = [], idx = [];
  for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; for (const [r, y] of [[0, y0], [0, y1], [-thick, y1], [-thick, y0]]) pos.push(sin(a) * (rx + r), y, cos(a) * (rz + r) + cz); }
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + ((k + 1) % 4), c = a + 4, d = b + 4; idx.push(a, c, d, a, d, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const o = g.toNonIndexed(), q = o.attributes.position; o.computeVertexNormals(); const e = o.attributes.normal, r = new THREE.Vector3();
  for (let i = 0; i < q.count; i++) { r.set(q.getX(i) / rx, 0, (q.getZ(i) - cz) / rz).normalize(); const d = r.x * e.getX(i) + r.z * e.getZ(i); if (abs(d) > 0.75) e.setXYZ(i, r.x * Math.sign(d), 0, r.z * Math.sign(d)); } // round, not in facets
  return new THREE.Mesh(o, m);
}
/** Brand lettering lying on an oval body at angle a (0 front, PI back). */
function mark(brand, ink, w, h, rx, rz, a, y, cz = 0, tilt = 0) {
  if (!brand || typeof document === 'undefined') return null;
  const g = new THREE.PlaneGeometry(w, h, 6, 1), p = g.attributes.position, r = (rx + rz) / 2;
  for (let i = 0; i < p.count; i++) { const t = a + p.getX(i) / r; p.setXYZ(i, sin(t) * (rx + 0.004), y + p.getY(i), cos(t) * (rz + 0.004 + tilt * p.getY(i)) + cz); }
  g.computeVertexNormals(); const m = new THREE.Mesh(g, brandMaterial(brand, ink)); m.userData.keep = true; return m;
}
/** The crest of a club, bent to the body in both directions. */
function patch(look, size, a, y) {
  if (!look.crest || typeof document === 'undefined') return null;
  const g = new THREE.PlaneGeometry(size, size, 8, 6), p = g.attributes.position, back = cos(a) < 0, read = smoothRows(torsoShape(look)), lift = 0.0075;
  for (let i = 0; i < p.count; i++) { const h = y + p.getY(i), [, rx, rz, cz = 0] = read(h), t = a + p.getX(i) / (back || abs(a) < 0.3 ? rx : (rx + rz) / 2); p.setXYZ(i, sin(t) * (rx + lift), h, cos(t) * (rz + lift) + cz); }
  g.computeVertexNormals(); const m = new THREE.Mesh(g, crestMaterial(look.crest)); m.userData.keep = true; return m;
}
const hash = (a, b, c) => { const s = sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5; return s - floor(s); };

// ---- Head
const SKULL = [[-0.137, 0.022, 0.026, 0.026], [-0.118, 0.056, 0.064, 0.02], [-0.085, 0.083, 0.095, 0.008], [-0.045, 0.098, 0.11, 0.003], [0, 0.103, 0.116], [0.045, 0.101, 0.116], [0.09, 0.086, 0.1, -0.003], [0.12, 0.055, 0.066, -0.006], [0.135, 0.015, 0.018, -0.008]];
const shell = (k, lift = 0) => SKULL.map(([y, rx, rz, cz = 0]) => [y * (k * 0.5 + 0.5) + lift, rx * k, rz * k, cz]);

/** Face without anything on it: skin, eyes, brows, mouth, and the neck. */
export function facePart(look, I) {
  const w = isWoman(look), k = w ? 0.84 : 1;
  return [...headMeshes(look, I, detail), ...as(AREA.skin, loft([[-0.245, 0.066 * k, 0.062 * k, -0.02], [-0.21, 0.058 * k, 0.057 * k, -0.018], [-0.16, 0.0535 * k, 0.056 * k, -0.012], [-0.11, 0.054 * k, 0.06 * k, -0.008], [-0.07, 0.05, 0.055, -0.006]], 20, I('skin', 0.87), 0.012))];
}
export function beardPart(look, I) {
  const m = I('hair', 0.92), out = [], { beard } = look; if (isWoman(look) || ['none', 'stubble', undefined].includes(beard)) return out;
  const mouth = (x, y) => 1 - ease(1.25, 0.95, (x / 0.029) ** 2 + ((y + 0.0675) / 0.0135) ** 2), jaw = (x, y, z) => ease(-0.02, 0.01, z) * ease(-0.004 - 0.052 * ease(0.09, 0.05, abs(x)), -0.02 - 0.052 * ease(0.09, 0.05, abs(x)), y) * mouth(x, y);
  const lip = (x, y, z) => ease(0.03, 0.06, z) * ease(-0.041, -0.047, y - abs(x) * 0.05) * ease(-0.064 - abs(x) * 0.35, -0.056 - abs(x) * 0.35, y) * ease(0.036, 0.028, abs(x)), chin = (x, y, z) => ease(0.03, 0.05, z) * ease(-0.08, -0.088, y) * ease(0.034, 0.026, abs(x));
  if (beard === 'full' || beard === 'long') out.push(...beardCap(look, m, detail, beard === 'long' ? 0.017 : 0.0115, (x, y, z) => max(jaw(x, y, z), lip(x, y, z))));
  else out.push(...beardCap(look, m, detail, 0.0085, (x, y, z) => (beard === 'goatee' ? max(chin(x, y, z), lip(x, y, z) * 0.85) : lip(x, y, z))));
  if (beard === 'mustache') for (const s of [-1, 1]) out.push(...as(AREA.hair, strand([[s * 0.002, -0.05, 0.123], [s * 0.017, -0.053, 0.121], [s * 0.032, -0.061, 0.11], [s * 0.043, -0.057, 0.101]], 0.0058, 0.0045, m, detail ? 10 : 3, detail === 2 ? 7 : 4)));
  if (beard === 'goatee' && detail) out.push(...as(AREA.hair, strand([[0, -0.108, 0.1], [0, -0.13, 0.104], [0, -0.15, 0.1]], 0.02, 0.013, m, 8, 8, 0.2)));
  if (beard === 'long') for (let i = 0; i < (detail === 2 ? 9 : 4); i++) { const t = (i / (detail === 2 ? 8 : 3)) * 2 - 1; out.push(...as(AREA.hair, strand([[t * 0.056, -0.095 + abs(t) * 0.02, 0.078 - t * t * 0.03], [t * 0.05, -0.15, 0.1 - t * t * 0.03], [t * 0.03, -0.215 + abs(t) * 0.035, 0.108 - t * t * 0.02]], 0.024, 0.02, i % 2 ? m : I('hair', 0.84), detail === 2 ? 10 : 4, detail === 2 ? 8 : 4, 0.12))); }
  return out;
}
/** Hair. covered: only what sticks out from under a hat. */
export function hairPart(look, I, covered) {
  const m = I('hair'), dim = I('hair', 0.86), out = [], { hair } = look, fine = detail === 2, H = (...list) => out.push(...as(AREA.hair, list)), S = (pts, w, t, ink = m, tip = 0.05) => H(strand(pts, w, t, ink, fine ? 12 : detail ? 5 : 3, fine ? 8 : 4, tip));
  if (hair === 'bald') return out;
  const tight = ['braids', 'dreads', 'mohawk', 'pony', 'bun', 'twin', 'plait'].includes(hair), cap = (thick, o) => out.push(...hairCap(look, m, detail, thick, { covered, ...o }));
  if (covered) { if (!['afro', 'mohawk'].includes(hair)) cap(() => (['short', 'side'].includes(hair) ? 0.0045 : 0.008)); }
  else if (hair === 'mohawk') cap(() => 0.0022);
  else if (hair === 'curly') cap(() => 0.013);
  else if (hair === 'afro') cap((a, y, x, z) => 0.036 + 0.026 * ease(0.0, 0.1, y) - 0.022 * ease(0.9, 0.3, a));
  else if (tight) cap((a, y) => 0.0085 + 0.004 * ease(0.06, 0.12, y));
  else if (hair === 'short') cap((a, y) => 0.0045 + 0.0125 * ease(0.055, 0.115, y) * ease(0.1, 0.9, a));
  else if (hair === 'side') cap((a, y) => 0.006 + 0.012 * ease(0.05, 0.1, y));
  else cap((a, y) => 0.012 + 0.008 * ease(0.03, 0.11, y));
  if (!covered && hair === 'short') { // combed up and to the side at the front
    const n = fine ? 13 : detail ? 6 : 3; for (let i = 0; i < n; i++) { const t = (i / (n - 1)) * 2 - 1, j = hash(i, 3, 7) - 0.5; S([[t * 0.052, 0.082 - t * t * 0.008, 0.091 - t * t * 0.018], [t * 0.054 + 0.004, 0.121 - t * t * 0.012 + j * 0.006, 0.101 - t * t * 0.02], [t * 0.05 + 0.012, 0.148 - t * t * 0.02 + j * 0.012, 0.07 - t * t * 0.02], [t * 0.046 + 0.02, 0.152 - t * t * 0.02 + j * 0.014, 0.028]], 0.0125, 0.0095, i % 3 ? m : dim); }
    if (fine) for (let i = 0; i < 14; i++) { const a = i * 2.4, q = Math.sqrt(i / 14) * 0.05; S([[sin(a) * q, 0.128 - q * 0.3, cos(a) * q - 0.02], [sin(a) * q * 1.05 + 0.006, 0.151 - q * 0.35, cos(a) * q - 0.028], [sin(a) * q * 1.2 + 0.014, 0.15 - q * 0.5, cos(a) * q - 0.056]], 0.012, 0.008, i % 3 ? m : dim); }
  }
  if (!covered && hair === 'side') { const n = fine ? 12 : detail ? 6 : 3; for (let i = 0; i < n; i++) { const t = i / (n - 1), z = 0.098 - t * 0.12; S([[-0.046, 0.1 + 0.012 * sin(t * PI), z - 0.012], [-0.012, 0.134 + 0.01 * sin(t * PI), z - 0.002], [0.045, 0.124 + 0.01 * sin(t * PI), z - 0.004], [0.092, 0.082, z - 0.022], [0.102, 0.044, z - 0.034]], 0.0135, 0.0095, i % 3 ? m : dim); } }
  const ridged = (a, y) => 0.0045 * sin(a * 17 + 2 * sin(y * 24)) + 0.0025 * sin(a * 31 - y * 20), curtain = (rows, n = 34) => out.push(...as(AREA.hair, loft(rows, n, m, 0.02, ridged)));
  if (hair === 'long') curtain([[-0.27, 0.06, 0.018, -0.1], [-0.2, 0.1, 0.034, -0.095], [-0.08, 0.112, 0.05, -0.07], [0.02, 0.108, 0.06, -0.055], [0.05, 0.08, 0.045, -0.055]]);
  if (hair === 'waves') curtain([[-0.31, 0.05, 0.014, -0.125], [-0.25, 0.1, 0.034, -0.105], [-0.19, 0.108, 0.036, -0.118], [-0.12, 0.122, 0.05, -0.085], [-0.05, 0.116, 0.052, -0.078], [0.02, 0.112, 0.062, -0.055], [0.05, 0.08, 0.045, -0.055]]);
  if (hair === 'long' || hair === 'waves') for (const s of [-1, 1]) { const w = hair === 'waves' ? 0.012 : 0.002, n = fine ? 4 : 2; for (let i = 0; i < n; i++) { const q = i / n; S([[s * (0.05 + q * 0.03), covered ? 0.03 : 0.1 - q * 0.02, 0.07 - q * 0.05], [s * (0.095 + q * 0.012), 0.03, 0.058 - q * 0.05], [s * (0.108 + w), -0.05, 0.05 - q * 0.045], [s * (0.102 - w), -0.13, 0.072 - q * 0.05 + w], [s * (0.1 + w), -0.205 + q * 0.03, 0.106 - q * 0.04], [s * (0.09 - w), -0.27 + q * 0.03, 0.122 - q * 0.04]], 0.019, 0.011, i % 2 ? dim : m, 0.35); } }
  if (hair === 'bob') { const n = fine ? 17 : detail ? 9 : 6; for (let i = 0; i < n; i++) { const a = lerpA(0.95, 2 * PI - 0.95, i / (n - 1)), x = sin(a), z = cos(a), y1 = -0.115 + 0.012 * hash(i, 1, 1); S([[x * 0.085, covered ? 0.03 : 0.088, z * 0.09 - 0.004], [x * 0.115, 0.03, z * 0.12 - 0.004], [x * 0.123, -0.04, z * 0.126 - 0.006], [x * 0.116, -0.09, z * 0.118 - 0.006], [x * 0.098, y1, z * 0.1 - 0.004]], fine ? 0.027 : 0.045, 0.011, i % 3 ? m : dim, 0.55); } if (!covered) for (let i = 0; i < (fine ? 7 : 3); i++) { const t = (i / (fine ? 6 : 2)) * 2 - 1; S([[t * 0.03, 0.135, 0.05], [t * 0.055, 0.112, 0.1 - t * t * 0.01], [t * 0.075, 0.066, 0.116 - t * t * 0.026]], 0.017, 0.008, i % 2 ? dim : m, 0.4); } }
  if (hair === 'twin') for (const s of [-1, 1]) { out.push(ball(0.017, 0.02, 0.02, I('accent'), s * 0.12, -0.05, -0.03)); for (let i = 0; i < (fine ? 5 : 2); i++) { const q = i * 1.26; S([[s * 0.118, -0.05, -0.03], [s * (0.15 + 0.012 * sin(q)), -0.09, -0.03 + 0.014 * cos(q)], [s * (0.158 + 0.016 * sin(q)), -0.17, -0.022 + 0.018 * cos(q)], [s * (0.142 + 0.008 * sin(q)), -0.262 + 0.01 * cos(q * 3), -0.01]], 0.019, 0.017, i % 2 ? dim : m, 0.1); } }
  if (hair === 'plait') {
    const way = [[0.03, -0.06, -0.115], [0.11, -0.11, -0.06], [0.135, -0.16, 0.03], [0.115, -0.205, 0.115], [0.1, -0.26, 0.145], [0.096, -0.32, 0.15]];
    for (let i = 0; i <= 14; i++) { const t = i / 2.8, k = min(4, floor(t)), f = t - k, at = [0, 1, 2].map((c) => way[k][c] + (way[k + 1][c] - way[k][c]) * f), b = ball(0.0215 - i * 0.0004, 0.027, 0.02, i % 2 ? dim : m, at[0] + (i % 2 ? 0.0085 : -0.0085), at[1], at[2]); if (b) { b.rotation.z = i % 2 ? 0.55 : -0.55; H(b); } }
    out.push(ball(0.015, 0.012, 0.015, I('accent'), 0.096, -0.342, 0.151, 0)); S([[0.096, -0.342, 0.151], [0.096, -0.365, 0.153], [0.098, -0.4, 0.15]], 0.016, 0.013);
  }
  if (hair === 'pony') { const y = covered ? -0.04 : 0.05; out.push(ball(0.024, 0.024, 0.024, I(DARK), 0, y, -0.128)); for (let i = 0; i < (fine ? 6 : 2); i++) { const q = i * 1.05; S([[0, y, -0.128], [0.014 * sin(q), y + 0.005, -0.168], [0.022 * sin(q), y * 0.3 - 0.07, -0.19 + 0.012 * cos(q)], [0.016 * sin(q), -0.215 + 0.012 * cos(q * 2), -0.185]], 0.02, 0.018, i % 2 ? dim : m, 0.12); } }
  if (hair === 'bun') { const y = covered ? -0.08 : 0.128, z = covered ? -0.105 : -0.075, R = covered ? 0.026 : 0.034; H(ball(R, R * 0.85, R, dim, 0, y, z)); for (let i = 0; i < (fine ? 7 : 3); i++) { const q = i * 0.9; S([0, 1, 2, 3, 4].map((k) => { const t = q + k * 0.75; return [cos(t) * R * 1.06, y + sin(t * 1.0 + i) * R * 0.55, z + sin(t) * R * 1.06]; }), 0.012, 0.009, i % 2 ? m : dim, 0.5); } }
  if (hair === 'braids') for (const s of [-1, 1]) { for (let i = 0; i < 9; i++) { const b = ball(0.0165 - i * 0.0006, 0.021, 0.016, i % 2 ? dim : m, s * (0.1 + i * 0.001) + (i % 2 ? 0.007 : -0.007), -0.06 - i * 0.022, 0.012 + i * 0.0045); if (b) { b.rotation.z = i % 2 ? 0.5 : -0.5; H(b); } } out.push(ball(0.013, 0.011, 0.013, I('accent'), s * 0.108, -0.257, 0.05, 0)); S([[s * 0.108, -0.255, 0.05], [s * 0.108, -0.285, 0.053], [s * 0.106, -0.31, 0.05]], 0.012, 0.011); }
  if (hair === 'dreads') for (let i = 0; i < (fine ? 22 : 12); i++) { const n = fine ? 21 : 11, a = PI * (0.4 + (i / n) * 1.2), len = 0.17 + hash(i, 2, 3) * 0.09, x = sin(a), z = cos(a), top = covered ? 0.02 : 0.085 - (i % 2) * 0.03; S([[x * 0.09, top, z * 0.095], [x * 0.114, 0, z * 0.12], [x * 0.118, -0.08, z * 0.12 - 0.004], [x * 0.115 + (hash(i, 5, 5) - 0.5) * 0.02, -0.04 - len, z * 0.12 + 0.01]], 0.0098, 0.0098, i % 2 ? m : dim, 0.6); }
  if (hair === 'curly') for (let i = 0; i < (fine ? 90 : detail ? 34 : 16); i++) {
    const n = fine ? 90 : detail ? 34 : 16, t = covered ? -0.05 - hash(i, 5, 1) * 0.06 : 1 - (i / n) * 1.5, a = i * 2.4; if (covered && (cos(a) > 0.1 || i > n / 2)) continue;
    const y = covered ? t : t * 0.118 + 0.014, r = covered ? 0.108 : Math.sqrt(max(0.05, 1 - min(1, t * t))) * 0.113, R = fine ? 0.0175 + hash(i, 2, 2) * 0.006 : 0.03; if (!covered && (cos(a) > 0.35 && y < 0.092 || y < -0.06 && cos(a) > -0.2 || y < 0.03 && abs(cos(a)) < 0.35)) continue; H(ball(R, R, R, i % 3 ? m : dim, sin(a) * r, y, cos(a) * r - 0.005, 0));
  }
  if (hair === 'mohawk' && !covered) for (let i = 0; i < (fine ? 17 : 9); i++) { const a = -0.7 + i * (fine ? 0.15 : 0.3), x = i % 2 ? 0.004 : -0.004, R = [0.118, 0.17, 0.225 - abs(i / (fine ? 16 : 8) - 0.35) * 0.05]; S(R.map((r, k) => [x * (1 + k), 0.005 + cos(a + k * 0.05) * r, -sin(a + k * 0.05) * r]), 0.021, 0.013, i % 2 ? m : dim, 0.1); }
  return out;
}
const lerpA = (a, b, t) => a + (b - a) * t;
/** Peak of a cap: bent down at the sides. */
function brim(m) {
  const nu = detail === 2 ? 18 : 6, nv = detail === 2 ? 6 : 2, pos = [], idx = [];
  for (const under of [0, 1]) for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = -1 + (2 * i) / nu, v = j / nv, a = u * 1.02, len = 0.082 * Math.sqrt(max(0, 1 - u * u * 0.94)) * v; pos.push(sin(a) * 0.1125, 0.054 - u * u * 0.012 - v * 0.012 - v * u * u * 0.012 - under * 0.0045 * (1 - 0.7 * v), cos(a) * 0.1235 - 0.006 + len); }
  const row = nu + 1, low = (nv + 1) * row;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * row + i, c = a + row; idx.push(a, c, c + 1, a, c + 1, a + 1, low + a, low + c + 1, low + c, low + a, low + a + 1, low + c + 1); }
  for (let i = 0; i < nu; i++) { const a = nv * row + i; idx.push(a, low + a, low + a + 1, a, low + a + 1, a + 1); }
  return split(pos, idx, m);
}
export function hatPart(look, I, n = 20) {
  const lid = I('lid'), two = I('lid2'), dark = I(DARK), out = [], { head } = look;
  if (HELMETS.includes(head)) {
    const R = [[-0.085, 0.13, 0.125, -0.02], [-0.03, 0.142, 0.145, -0.008], [0.03, 0.147, 0.155, -0.005], [0.09, 0.14, 0.15, -0.005], [0.14, 0.112, 0.122, -0.006], [0.175, 0.068, 0.075, -0.008], [0.19, 0.014, 0.016, -0.01]];
    out.push(...loft(R, n, (x, y, z) => ((z > 0.055 && y < 0.068) || (z > -0.04 && y < -0.03) || y < -0.06 && z > -0.09 ? null : abs(x) < 0.03 && y > 0.03 ? two : y > 0.045 && y < 0.068 ? I('lid', 0.8) : lid), 0.0245));
    out.push(wrap(0.139, 0.147, 0.062, 0.078, -1.05, 1.05, I('lid', 0.7), 0.03, -0.004));
    for (const s of [-1, 1]) {
      out.push(ball(0.02, 0.052, 0.045, dark, s * 0.124, -0.045, -0.012)); // ear pads
      for (const z of [0.05, -0.01, -0.07]) out.push(box(0.018, 0.012, 0.044, dark, s * 0.07, 0.166 - abs(z + 0.01) * 0.28, z, z * 2.4 + 0.02, 0, s * -0.55));
      out.push(box(0.008, 0.09, 0.012, dark, s * 0.093, -0.095, 0.03, 0.3, 0, s * -0.55));
    }
    out.push(box(0.1, 0.01, 0.016, dark, 0, -0.139, 0.048));
    if (head === 'visor') out.push(wrap(0.157, 0.166, -0.045, 0.082, -1.15, 1.15, I('goggles'), 0.01, -0.004, 14), wrap(0.159, 0.168, 0.074, 0.088, -1.17, 1.17, dark, 0.014, -0.004, 14), ball(0.014, 0.018, 0.018, dark, 0.146, 0.05, 0.055), ball(0.014, 0.018, 0.018, dark, -0.146, 0.05, 0.055));
    if (head === 'ears') for (const s of [-1, 1]) out.push(ball(0.045, 0.062, 0.022, two, s * 0.085, 0.19, 0.005), ball(0.026, 0.04, 0.02, I('lid2', 0.72), s * 0.085, 0.19, 0.013));
  } else if (head === 'beanie') {
    out.push(...as(AREA.knit, loft([[0.04, 0.112, 0.124, -0.008], [0.08, 0.119, 0.131, -0.01], [0.13, 0.109, 0.118, -0.017], [0.17, 0.079, 0.085, -0.026], [0.194, 0.043, 0.048, -0.034], [0.204, 0.002, 0.002, -0.037]], n + 6, lid, 0.012, (a, y) => 0.003 * sin(a * 3 + 1) * ease(0.09, 0.15, y) + 0.0016 * sin(y * 150 + 2 * sin(a * 2)) * ease(0.085, 0.13, y))));
    out.push(...as(AREA.knit, loft([[0.03, 0.107, 0.119, -0.006], [0.036, 0.12, 0.132, -0.006], [0.062, 0.1245, 0.1365, -0.008], [0.087, 0.122, 0.133, -0.01], [0.094, 0.111, 0.122, -0.01]], n + 6, two, 0.0075).map((o) => put(o, 0, 0, 0, -0.07))));
    const many = detail === 2 ? 44 : 7; for (let i = 0; i < many; i++) { const t = 1 - ((i + 0.5) / many) * 2, r = Math.sqrt(1 - t * t) * 0.026; out.push(...as(AREA.knit, ball(detail === 2 ? 0.0098 : 0.022, detail === 2 ? 0.0098 : 0.022, detail === 2 ? 0.0098 : 0.022, i % 2 ? two : I('lid2', 0.86), sin(i * 2.4) * r, 0.22 + t * 0.026, -0.036 + cos(i * 2.4) * r, -1))); }
  } else if (head === 'santa') { // red felt that falls to the back, white fur around the edge, a pompom at the tip
    out.push(...as(AREA.cloth, loft([[0.05, 0.112, 0.124, -0.008], [0.1, 0.115, 0.127, -0.012], [0.15, 0.1, 0.11, -0.026], [0.195, 0.076, 0.082, -0.052], [0.228, 0.055, 0.058, -0.087], [0.243, 0.04, 0.042, -0.122], [0.24, 0.028, 0.03, -0.152], [0.228, 0.002, 0.002, -0.17]], n + 6, lid, 0.012, (a, y) => 0.005 * sin(a * 4 + y * 30) * ease(0.1, 0.18, y))));
    out.push(...as(AREA.knit, loft([[0.026, 0.106, 0.118, -0.006], [0.034, 0.124, 0.136, -0.006], [0.058, 0.132, 0.144, -0.008], [0.084, 0.127, 0.139, -0.01], [0.093, 0.112, 0.123, -0.01]], n + 6, two, 0.009, (a, y) => 0.0035 * sin(a * 23 + y * 160))));
    out.push(...as(AREA.knit, ball(0.036, 0.036, 0.036, two, 0, 0.222, -0.186, -1)));
  } else if (head === 'cap') {
    out.push(...as(AREA.cloth, loft([[0.04, 0.111, 0.123, -0.006], [0.06, 0.112, 0.124, -0.006], [0.1, 0.106, 0.118, -0.008], [0.135, 0.076, 0.086, -0.011], [0.15, 0.04, 0.045, -0.012], [0.155, 0.004, 0.004, -0.012]], n, (x, y, z) => (abs(Math.atan2(x, z + 0.008)) < PI / 3 ? two : lid), 0.0125)));
    out.push(...as(AREA.cloth, brim(I('lid', 0.85))), ball(0.009, 0.006, 0.009, lid, 0, 0.156, -0.012, 0));
    if (detail === 2) for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * PI, q = [0.04, 0.075, 0.11, 0.135, 0.152].map((y) => { const [rx, rz] = y < 0.1 ? [0.1125, 0.1245] : y < 0.13 ? [0.101, 0.112] : y < 0.14 ? [0.077, 0.087] : [0.032, 0.036]; return [sin(a) * rx, y, cos(a) * rz - 0.009]; }); out.push(strand(q, 0.0012, 0.0009, I('lid', 0.6), 12, 4, 1)); }
  } else if (head === 'headband') out.push(...as(AREA.knit, loft([[0.018, 0.108, 0.12, -0.002], [0.024, 0.115, 0.127, -0.002], [0.066, 0.113, 0.125, -0.003], [0.072, 0.106, 0.118, -0.003]], n, (x, y) => (abs(y - 0.045) < 0.01 ? two : lid), 0.009)));
  return out;
}
export function eyewearPart(look, I) {
  const out = [], lens = I('goggles'), frame = I(DARK), hard = HELMETS.includes(look.head), soft = ['beanie', 'cap', 'headband', 'santa'].includes(look.head), up = look.glasses === 'up' && look.head !== 'hair';
  if (look.goggles === null || look.head === 'visor') return out;
  if (look.glasses === 'shades') {
    for (const s of [-1, 1]) { out.push(wrap(0.112, 0.128, -0.006, 0.038, s * 0.33 - 0.24, s * 0.33 + 0.24, lens, 0.006, 0, 6), wrap(0.1135, 0.1295, 0.034, 0.043, s * 0.33 - 0.27, s * 0.33 + 0.27, frame, 0.008, 0, 6), box(0.005, 0.008, 0.11, frame, s * 0.108, 0.034, 0.05, 0, s * 0.06)); }
    out.push(box(0.02, 0.007, 0.006, frame, 0, 0.034, 0.128)); return out;
  }
  const y = (up ? 0.088 + (hard ? 0.012 : 0) : 0.017), r = up ? (hard ? 0.031 : 0.016) : 0.004, back = hard ? 0.03 : soft && up ? 0.016 : 0.006, cz = up ? -0.008 : 0, tilt = up ? -0.22 : 0;
  // The edge is rounded, with room for the nose; the glass bulges a little.
  const edge = (u, v) => { const h = 0.045 * max(0, 1 - abs(u) ** 4.5) ** 0.42; return v > 0 ? h * v : h * v * (1 - (up ? 0 : 0.36) * Math.exp(-((u / 0.17) ** 2))); };
  const at = (u, v, lift) => { const q = u * 0.98, dy = edge(u, v), R = r + lift + tilt * dy; return [sin(q) * (0.118 + R), y + dy, cos(q) * (0.133 + R) + cz]; };
  const nu = [6, 10, 26][detail], nv = [2, 4, 10][detail], pos = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = -1 + (2 * i) / nu, v = -1 + (2 * j) / nv; pos.push(...at(u, v, 0.006 + 0.007 * (1 - u * u) * (1 - v * v))); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = j * (nu + 1) + i, c = q + nu + 1; idx.push(q, q + 1, c + 1, q, c + 1, c); }
  out.push(...split(pos, idx, lens));
  const m = [10, 16, 44][detail], loop = (lift, k) => Array.from({ length: m + 1 }, (_, i) => { const t = (i / m) * 2 * PI, u = sin(t) * k; return at(max(-1, min(1, u)) * 0.992, cos(t) >= 0 ? 1 : -1, lift); });
  const rim = (pts, w, t, ink) => strand(pts, w, t, ink, detail === 2 ? 88 : m + 4, detail === 2 ? 7 : 4, 1, [0, y, 0]);
  out.push(rim(loop(0.003, 1), 0.0062, 0.0085, frame)); if (detail) out.push(...as(AREA.cloth, rim(loop(-0.008, 0.99), 0.006, 0.0075, I(DARK, 1.5))));
  out.push(wrap(0.116 + back, 0.126 + back, y - 0.018, y + 0.018, 1.0, 2 * PI - 1.0, I('strap'), 0.005, cz * 0.5 - 0.002, 26));
  for (const s of [-1, 1]) out.push(box(0.008, 0.044, 0.014, frame, s * (0.099 + r + 0.012), y, 0.07 + cz, 0, s * 0.95));
  return out;
}
export function buffPart(look, I, n = 24) { return as(AREA.knit, loft([[-0.225, 0.088, 0.086, -0.012], [-0.2, 0.087, 0.088, -0.006], [-0.14, 0.08, 0.09, 0.006], [-0.1, 0.091, 0.108, 0.01], [-0.06, 0.1, 0.122, 0.009], [-0.024, 0.106, 0.127, 0.006], [-0.018, 0.1, 0.118, 0.004]], n, I('scarf'), 0.011, (a, y) => 0.0028 * sin(y * 130 + 1.6 * sin(a * 2) + sin(a * 3 + 1)))); }

function headGroup(look, I, n) {
  const hat = look.head !== 'hair', y = 0.105, back = HELMETS.includes(look.head);
  const g = group(facePart(look, I, n), beardPart(look, I, n), hairPart(look, I, hat && look.head !== 'headband', n), hatPart(look, I, n + 2), eyewearPart(look, I), look.neck === 'buff' && buffPart(look, I, n));
  if (back) for (const a of [PI / 2, -PI / 2]) { const m = mark(look.tagLid, inkOn(look.lid), 0.13, 0.034, 0.139, 0.149, a, y, -0.005, -0.25); if (m) g.add(m); }
  if (look.goggles !== null && look.glasses !== 'shades' && look.head !== 'visor' && look.tagGoggles) { const up = look.glasses === 'up' && hat, r = back ? 0.03 : up ? 0.012 : 0.004, m = mark(look.tagGoggles, inkOn(look.strap ?? DARK), 0.15, 0.03, 0.122 + r, 0.13 + r, PI, up ? 0.079 + (back ? 0.022 : 0) : 0.017, -0.004); if (m) g.add(m); }
  return g;
}

// ---- Clothes
const TORSO_Y = { straight: [[-0.315, 0.17, 0.12], [-0.3, 0.184, 0.131], [-0.27, 0.19, 0.136], [-0.15, 0.181, 0.134], [0, 0.189, 0.142], [0.1, 0.204, 0.148], [0.16, 0.212, 0.139], [0.2, 0.2, 0.124], [0.235, 0.152, 0.108], [0.262, 0.106, 0.095], [0.29, 0.08, 0.082]], waist: [[-0.315, 0.18, 0.126], [-0.3, 0.193, 0.138], [-0.15, 0.158, 0.12], [-0.05, 0.158, 0.124], [0.06, 0.18, 0.15], [0.14, 0.192, 0.138], [0.195, 0.182, 0.12], [0.235, 0.138, 0.102], [0.262, 0.098, 0.09], [0.29, 0.076, 0.078]],
  woman: [[-0.315, 0.182, 0.126], [-0.3, 0.194, 0.139], [-0.24, 0.184, 0.134], [-0.13, 0.15, 0.114], [-0.06, 0.15, 0.116], [0.0, 0.163, 0.13, 0.008], [0.055, 0.172, 0.139, 0.014], [0.11, 0.177, 0.13, 0.009], [0.17, 0.176, 0.118, 0.002], [0.205, 0.158, 0.108], [0.235, 0.12, 0.096], [0.262, 0.09, 0.085], [0.29, 0.074, 0.076]],
  sport: [[-0.315, 0.177, 0.125], [-0.3, 0.188, 0.137], [-0.15, 0.163, 0.12], [-0.04, 0.163, 0.122], [0.055, 0.172, 0.136, 0.01], [0.11, 0.177, 0.129, 0.007], [0.17, 0.177, 0.118, 0.002], [0.205, 0.158, 0.108], [0.235, 0.12, 0.096], [0.262, 0.09, 0.085], [0.29, 0.074, 0.076]] };
const torsoShape = (look) => TORSO_Y[isWoman(look) ? (look.figure === 'waist' ? 'woman' : 'sport') : look.figure] || TORSO_Y.straight;
/** Half width and half depth of the jacket around height y, for things lying on it. */
function girth(look, y, h) {
  const all = torsoShape(look), near = all.filter((r) => abs(r[0] - y) < h / 2 + 0.045);
  return { rx: max(...near.map((r) => r[1])), front: max(...near.map((r) => r[2] + (r[3] || 0))), back: max(...near.map((r) => r[2] - (r[3] || 0))) };
}
const FAR = 9;
const PAINT = {
  plain: () => false, band: (x, y) => y > 0.01 && y < 0.09, stripes: (x, y) => ((floor((y + 0.4) / 0.04) % 3) + 3) % 3 === 0, block: (x, y) => y < -0.07, shoulders: (x, y) => y > 0.11, split: (x) => x > 0.004,
  chevron: (x, y, z) => { const v = y - abs(x) * 0.75; return z > -FAR && v > -0.08 && v < 0.0; }, checker: (x, y, z) => y > -0.07 && y < 0.09 && ((floor((y + 0.4) / 0.04) + floor((Math.atan2(x, z) / PI + 1) * 8)) & 1) === 1,
  camo: (x, y, z) => hash(floor(x * 14 + y * 5), floor(y * 13), floor(z * 12)) > 0.55, fade: (x, y, z) => hash(floor(x * 60), floor(y * 60), floor(z * 60)) > (y + 0.3) / 0.45,
};
export const PATTERNS = Object.keys(PAINT);

/** Soft creases pressed into the cloth itself, so they show in the outline too. */
const crease = (a, y, k, twist, seed = 0) => sin(y * k + twist * sin(a + seed) + 1.1 * sin(a * 2 - seed) + 0.7 * sin(a * 3 + y * 9 + seed));
export function torsoPart(look, I, n = 16) {
  const shape = torsoShape(look), long = look.cut === 'long', rings = long ? [[-0.4, shape[1][1] * 1.02, shape[1][2] * 1.02], [-0.385, shape[1][1] * 1.08, shape[1][2] * 1.09], ...shape.slice(2)] : shape, hem = rings[0][0] + 0.042, on = PAINT[look.pattern] || PAINT.plain, big = look.build === 'big', her = isWoman(look);
  const relief = (a, y) => 0.0028 * crease(a, y, 62, 1.6) * ease(0.02, -0.12, y) * ease(hem - 0.005, hem + 0.04, y) + 0.0022 * crease(a, y, 44, 2.4, 2) * ease(0.02, 0.1, y) * ease(0.2, 0.15, y) + (y < hem ? -0.005 : 0) + (big ? (her ? 0.018 : 0.034) * ease(0.6, 0.0, abs(a > PI ? a - 2 * PI : a) / 2) * ease(0.02, -0.1, y) * ease(-0.36, -0.2, y) : 0);
  const out = as(AREA.jacket, loft(rings, n + (n > 12 ? 20 : 4), (x, y, z) => I(on(x, y, z) ? 'accent' : 'jacket', y < hem ? 0.86 : 1), n > 12 ? 0.017 : 0.04, relief));
  const front = (y) => { const [, , rz, cz = 0] = smoothRows(rings)(y); return rz + cz; };
  out.push(...as(AREA.cloth, loft([[0.225, 0.103, 0.098], [0.25, 0.101, 0.099], [0.275, 0.0985, 0.0985, 0.001], [0.3, 0.094, 0.096, 0.002], [0.322, 0.089, 0.094, 0.004], [0.329, 0.083, 0.088, 0.004], [0.3, 0.071, 0.075, 0.002]], n + 4, I('accent', 0.92))));
  const zy = 0.2, zz = front(zy) + 0.004;
  out.push(box(0.007, 0.02, 0.005, I(STEEL), 0, zy - 0.012, zz + 0.001, 0.35)); // zip pull
  if (look.hood !== 'none') {
    const fine = detail === 2, H = (o) => out.push(...as(AREA.cloth, o));
    H(strand([[0.07, 0.245, 0.092], [0.118, 0.256, 0.045], [0.128, 0.262, -0.05], [0.075, 0.268, -0.118], [0, 0.27, -0.135], [-0.075, 0.268, -0.118], [-0.128, 0.262, -0.05], [-0.118, 0.256, 0.045], [-0.07, 0.245, 0.092]], 0.03, 0.02, I('jacket', 0.94), fine ? 30 : 10, fine ? 10 : 5, 0.75, [0, 0.262, 0]));
    H(ball(0.118, 0.085, 0.056, I('jacket', 0.9), 0, 0.205, -0.122)); H(ball(0.082, 0.02, 0.04, I('accent', 0.55), 0, 0.284, -0.1));
    if (fine) for (const s of [-1, 1]) out.push(strand([[s * 0.05, 0.262, front(0.25) + 0.012], [s * 0.048, 0.225, front(0.225) + 0.006], [s * 0.043, 0.18, front(0.18) + 0.003], [s * 0.045, 0.15, front(0.15) + 0.002]], 0.0026, 0.0026, I(SNOW), 12, 5, 1), box(0.006, 0.014, 0.006, I(DARK), s * 0.045, 0.146, front(0.146) + 0.003));
  }
  return out;
}
const chest = (look) => (isWoman(look) ? 0.012 : 0);
/** Long hair lying on the back: moves with the jacket, so it does not sink into it when the rider crouches. */
export const MANE = { long: 'long', waves: 'long', pony: 'pony' };
export function manePart(look, I) {
  const kind = MANE[look.hair], out = [], m = I('hair'); if (!kind) return out;
  const h = look.hood === 'none' ? 0.045 : 0, all = [[0.33, 0.08, 0.03, -0.085], [0.28, 0.1, 0.03, -0.15 + h], [0.215, 0.108, 0.022, -0.182 + h], [0.14, 0.102, 0.022, -0.168 + h * 0.6], [0.06, 0.094, 0.02, -0.15], [-0.01, 0.07, 0.016, -0.146], [-0.06, 0.02, 0.008, -0.14]];
  const rings = look.pack === 'none' ? all : [...all.slice(0, 3), [0.17, 0.09, 0.012, -0.185 + h]], thin = kind === 'pony';
  return as(AREA.hair, loft(rings.map(([y, rx, rz, cz]) => [y, thin ? rx * 0.36 : rx, thin ? rz * 1.2 : rz, cz]), thin ? 14 : detail === 2 ? 34 : 14, m, 0.02, (a, y) => 0.004 * sin(a * 17 + 2 * sin(y * 24)) + 0.002 * sin(a * 31 - y * 20)));
}
export const scarfPart = (look, I) => as(AREA.knit, [...loft([[0.235, 0.1, 0.1], [0.25, 0.128, 0.128], [0.29, 0.13, 0.13], [0.315, 0.098, 0.1]], detail === 2 ? 30 : 12, I('scarf'), 0.012, (a, y) => 0.005 * sin(y * 95 + 1.4 * sin(a) + a)), strand([[0.03, 0.27, 0.118], [0.055, 0.225, 0.15 + chest(look)], [0.062, 0.13, 0.158 + chest(look)], [0.066, 0.02, 0.152 + chest(look)]], 0.034, 0.012, I('scarf', 0.94), detail === 2 ? 14 : 5, detail === 2 ? 8 : 4, 0.9), strand([[-0.01, 0.255, 0.125], [0.03, 0.262, 0.148], [0.07, 0.248, 0.13]], 0.03, 0.02, I('scarf', 0.86), 8, 7, 0.8)]);
export function packPart(look, I) {
  const k = look.pack === 'big' ? 1.18 : 1, m = I('packColor'), out = loft([[-0.19, 0.09, 0.045], [-0.17, 0.12, 0.068], [0.08 * k, 0.122, 0.066], [0.14 * k, 0.1, 0.05], [0.165 * k, 0.06, 0.03]], detail === 2 ? 26 : 12, (x, y) => (abs(y - 0.075) < 0.012 ? I(DARK) : m), 0.024).map((o) => put(o, 0, 0, -0.195));
  out.push(...loft([[-0.165, 0.075, 0.02], [-0.15, 0.09, 0.034], [-0.03, 0.088, 0.032], [-0.012, 0.07, 0.016]], detail === 2 ? 22 : 10, I('packColor', 0.78), 0.016).map((o) => put(o, 0, 0, -0.262)));
  for (const s of [-1, 1]) out.push(box(0.034, 0.24, 0.014, I(DARK), s * 0.1, 0.085, 0.136 + chest(look), -0.1, s * 0.4, s * -0.1), box(0.032, 0.018, 0.17, I(DARK), s * 0.105, 0.218, 0.01), box(0.012, 0.3, 0.012, I(DARK), s * 0.075, -0.02, -0.262));
  if (look.pack === 'big') out.push(tube(0.042, 0.042, 0.25, I('accent'), 9, 0, -0.225, -0.2, 0, 0, PI / 2));
  out.push(box(0.11, 0.012, 0.01, I(DARK), 0, 0.1, 0.148 + chest(look)));
  return as(AREA.cloth, out);
}
export function pelvisPart(look, I, n = 14) {
  const w = look.figure === 'waist' ? 1.05 : 1, belt = (x, y) => (y > 0.075 ? I(DARK) : I('pants')), k = look.figure === 'waist' ? 1 : 0.94, relief = (a, y) => 0.003 * crease(a, y, 70, 1.5, 1) * ease(0.03, -0.03, y);
  const rows = isWoman(look) ? [[-0.15, 0.06, 0.06], [-0.11, 0.155 * k, 0.115], [-0.03, 0.185 * k, 0.13], [0.02, 0.173 * k, 0.122], [0.06, 0.152 * k, 0.108], [0.1, 0.132, 0.1], [0.12, 0.125, 0.095]] : [[-0.15, 0.06, 0.06], [-0.11, 0.15 * w, 0.115], [-0.03, 0.178 * w, 0.134], [0.06, 0.168 * w, 0.126], [0.1, 0.156, 0.118], [0.12, 0.15, 0.112]];
  return [...as(AREA.pelvis, loft(rows, n + (n > 12 ? 14 : 0), belt, n > 12 ? 0.0125 : 0, relief)), box(0.044, 0.034, 0.01, I(STEEL), 0, 0.092, isWoman(look) ? 0.106 : 0.124), box(0.028, 0.018, 0.012, I(DARK), 0, 0.092, isWoman(look) ? 0.107 : 0.125)];
}
// Sleeves and trouser legs are shaped along the whole limb: 0 is the elbow or knee, up is the shoulder or hip.
const cutRows = (rows, y0, y1, end) => { const read = smoothRows(rows), out = []; for (let i = 0; i <= 12; i++) out.push(read(y0 + ((y1 - y0) * i) / 12)); if (end) { const e = end > 0 ? out.at(-1) : out[0], cap = [[0.012, 0.86], [0.024, 0.5], [0.03, 0.08]].map(([d, k]) => [e[0] + d * end, e[1] * k, e[2] * k, e[3]]); if (end > 0) out.push(...cap); else out.unshift(...cap.reverse()); } return out; };
const ARM = [[-0.312, 0.044, 0.045], [-0.305, 0.054, 0.056], [-0.272, 0.058, 0.06], [-0.262, 0.055, 0.057], [-0.252, 0.0535, 0.0555], [-0.19, 0.0585, 0.061], [-0.1, 0.066, 0.0685], [-0.03, 0.067, 0.0695], [0.02, 0.0665, 0.07], [0.1, 0.07, 0.074], [0.19, 0.0785, 0.083], [0.25, 0.079, 0.085], [0.29, 0.068, 0.08], [0.315, 0.045, 0.062], [0.327, 0.02, 0.034], [0.33, 0.001, 0.002]].map(([y, a, b]) => [y, a * 0.93, b * 0.93]);
const sleeveInk = (look, I) => {
  const all = ['block', 'split'].includes(look.pattern), { pattern } = look;
  return (x, y, z) => { const u = y - 0.15; return I(y < -0.262 || (y > 0 && (all || (pattern === 'shoulders' && u > 0) || (pattern === 'stripes' && floor((u + 0.4) / 0.04) % 3 === 0) || (pattern === 'band' && abs(u - 0.02) < 0.035))) || (pattern === 'camo' && PAINT.camo(x * 2, y, z)) ? 'accent' : 'jacket'); };
};
const sleeveFold = (a, y) => (0.0042 * crease(a, y, 88, 1.8) * ease(0.13, 0.03, abs(y)) + 0.0036 * crease(a, y, 105, 1.3, 2) * ease(-0.12, -0.2, y) + 0.0032 * crease(a, y, 60, 2.2, 1) * ease(0.1, 0.2, y)) * ease(-0.262, -0.24, y) * ease(0.32, 0.26, y);
/** from, to: a piece of the sleeve; ly: how far its own middle is from the elbow. */
function sleevePart(look, I, n, from = -0.312, to = 0.33, end = 0, ly = 0) {
  return as(AREA.sleeve, loft(end ? cutRows(ARM, from, to, end) : ARM, n, sleeveInk(look, I), n > 12 ? 0.0155 : 0.036, sleeveFold).map((o) => put(o, 0, -ly, 0)), ly);
}
const upperPart = (look, I, n = 11) => sleevePart(look, I, n, -0.05, 0.33, -1, 0.15);
const forePart = (look, I, n = 11) => sleevePart(look, I, n, -0.312, 0.045, 1, -0.15);
/** A glove: palm, four bent fingers and a thumb, closed enough to hold a pole. */
function handPart(look, I, s) {
  const m = I('gloves'), dim = I('gloves', 0.72), fine = detail === 2, out = [...loft([[-0.052, 0.012, 0.03], [-0.042, 0.021, 0.041], [-0.01, 0.0245, 0.0445], [0.025, 0.0265, 0.039], [0.04, 0.03, 0.036], [0.052, 0.038, 0.04], [0.08, 0.042, 0.043], [0.1, 0.036, 0.038]], fine ? 22 : 9, (x, y) => (y > 0.046 ? dim : m), fine ? 0.008 : 0)];
  for (let i = 0; i < 4; i++) { const z = 0.0315 - i * 0.021, l = [0.92, 1.05, 1, 0.8][i]; if (!detail && i % 2) continue; out.push(strand([[s * 0.008, -0.03, z * 0.95], [s * 0.014, -0.058 * l, z], [s * 0.004, -0.084 * l, z], [s * -0.021, -0.09 * l, z * 0.97], [s * -0.037, -0.07 * l, z * 0.94]], detail ? 0.0115 : 0.021, 0.0115, m, fine ? 14 : 5, fine ? 9 : 4, 0.72)); }
  out.push(strand([[s * -0.006, 0.028, 0.03], [s * -0.022, 0.008, 0.05], [s * -0.035, -0.022, 0.05], [s * -0.042, -0.048, 0.034]], 0.0145, 0.0135, m, fine ? 14 : 5, fine ? 9 : 4, 0.7));
  if (fine) out.push(box(0.006, 0.014, 0.05, I(DARK), s * 0.029, 0.04, 0), ...[-0.024, -0.003, 0.018].map((z) => strand([[s * 0.0235, 0.018, z], [s * 0.0265, -0.008, z], [s * 0.022, -0.036, z]], 0.0052, 0.003, dim, 8, 5, 0.6)));
  return as(AREA.glove, out);
}
const LEG = [[-0.412, 0.082, 0.09], [-0.405, 0.094, 0.101], [-0.36, 0.091, 0.098, -0.002], [-0.26, 0.081, 0.088, -0.006], [-0.17, 0.082, 0.089, -0.01], [-0.08, 0.08, 0.085, -0.004], [0, 0.084, 0.09, 0.005], [0.08, 0.088, 0.093, 0.004], [0.2, 0.097, 0.101], [0.32, 0.106, 0.108], [0.41, 0.107, 0.109], [0.455, 0.086, 0.09], [0.478, 0.045, 0.048], [0.487, 0.001, 0.001]];
const legFold = (a, y) => 0.0052 * crease(a, y, 74, 1.7, 1) * ease(0.17, 0.05, abs(y)) + 0.0055 * crease(a, y, 90, 1.2) * ease(-0.24, -0.33, y) * ease(-0.41, -0.385, y) + 0.004 * crease(a, y, 50, 2.3, 2) * ease(0.24, 0.36, y) * ease(0.46, 0.42, y);
function trouserPart(look, I, s, n, from = -0.412, to = 0.487, end = 0, ly = 0) {
  const k = look.pantsStyle === 'baggy' ? 1.14 : 1, side = look.pantsStyle === 'stripe', camo = look.pantsStyle === 'camo', rows = LEG.map(([y, x, z, c]) => { const q = y > 0.44 ? 1 : k; return [y, x * q, z * q, c]; });
  return as(s > 0 ? AREA.legL : AREA.legR, loft(end ? cutRows(rows, from, to, end) : rows, n, (x, y, z) => (y < -0.385 ? I('pants', 0.7) : side && x * s > 0.05 * k && abs(z) < 0.036 ? I('accent') : camo && PAINT.camo(x * 1.4, y, z) ? I('pants', 0.55) : I('pants')), n > 13 ? 0.018 : 0.045, legFold).map((o) => put(o, 0, -ly, 0)), ly);
}
const thighPart = (look, I, s, n = 12) => trouserPart(look, I, s, n, -0.055, 0.487, -1, 0.225);
const shinPart = (look, I, s, n = 12) => trouserPart(look, I, s, n, -0.412, 0.05, 1, -0.225);
function bootPart(look, I, style) {
  const m = I('boots'), dim = I('boots', 0.72), ski = style === 'ski';
  const foot = loft(ski ? [[-0.115, 0.03, 0.03], [-0.1, 0.052, 0.054], [0, 0.057, 0.06], [0.1, 0.054, 0.046, 0.008], [0.165, 0.046, 0.032, 0.018], [0.185, 0.03, 0.02, 0.024]] : [[-0.12, 0.03, 0.035], [-0.1, 0.055, 0.058], [0.02, 0.06, 0.058], [0.11, 0.058, 0.045, 0.01], [0.165, 0.042, 0.032, 0.02], [0.18, 0.02, 0.016, 0.028]], 10, m).map((o) => put(o, 0, -0.07, 0, PI / 2));
  const out = [...foot, box(0.108, 0.024, ski ? 0.31 : 0.29, I(DARK), 0, -0.127, 0.034)];
  out.push(...loft(ski ? [[-0.07, 0.056, 0.066, -0.02], [0, 0.066, 0.078, -0.01], [0.09, 0.078, 0.084, 0.006], [0.15, 0.08, 0.084, 0.014], [0.152, 0.066, 0.07, 0.014]] : [[-0.07, 0.058, 0.07, -0.02], [0, 0.068, 0.078, -0.012], [0.12, 0.076, 0.08, 0], [0.135, 0.066, 0.07, 0]], 11, (x, y) => (y > 0.115 ? I(DARK) : y < 0.0 ? m : ski ? dim : m), 0.03));
  if (ski) { for (const [y, z] of [[0.095, 0.088], [0.045, 0.077]]) out.push(box(0.09, 0.012, 0.012, I(STEEL), 0, y, z), box(0.02, 0.02, 0.02, I(SNOW), 0.045, y, z - 0.008)); for (const z of [0.05, 0.095]) out.push(box(0.112, 0.01, 0.014, I(STEEL), 0, -0.032 - (z - 0.05) * 0.3, z)); out.push(box(0.06, 0.13, 0.014, I('accent'), 0, 0.055, 0.082, 0.12)); }
  else { out.push(box(0.05, 0.13, 0.016, I('boots', 0.6), 0, 0.045, 0.071, 0.12)); for (let i = 0; i < 4; i++) out.push(box(0.062, 0.007, 0.01, I(SNOW), 0, 0.0 + i * 0.03, 0.078 + i * 0.003, 0, 0, i % 2 ? 0.25 : -0.25)); }
  return out;
}
function polePart(look, I) {
  return [tube(0.0075, 0.006, 0.92, I('poles'), 6, 0, -0.42, 0), tube(0.0155, 0.013, 0.15, I(DARK), 7, 0, 0.0, 0), ball(0.018, 0.012, 0.018, I(DARK), 0, 0.078, 0, 0), tube(0.008, 0.008, 0.2, I('gear2'), 6, 0, -0.62, 0),
    tube(0.045, 0.048, 0.008, I(DARK), 9, 0, -0.85, 0), tube(0.005, 0.001, 0.05, I(STEEL), 5, 0, -0.9, 0), box(0.012, 0.09, 0.004, I(DARK), 0, 0.03, -0.03, 0.4)];
}

// ---- Skis and boards
/** Curved deck. In the open it has a printed top; the crowd gets the same stripe in vertex colours. */
function plankPart(kind, look, I, plain) {
  const ski = kind === 'ski', L = ski ? 1.74 : 1.56, W = ski ? 0.104 : 0.29, n = [8, 14, 26][detail], pos = [], uv = [], top = [], rest = [];
  for (let i = 0; i <= n; i++) {
    const t = -1 + (2 * i) / n, a = abs(t), end = max(0, a - (ski ? 0.86 : 0.76)) / (ski ? 0.14 : 0.24), w = (W / 2) * (0.8 + 0.2 * min(1, a / 0.86) ** 2) * Math.sqrt(max(0.03, 1 - end * end * 0.97));
    const lift = (max(0, a - 0.76) / 0.24) ** 2 * (ski && t < 0 ? 0.05 : 0.13), z = (t * L) / 2, h = 0.012 * (1 - 0.4 * end);
    pos.push(-w, lift + 0.021 + h, z, w, lift + 0.021 + h, z, -w * 1.04, lift + 0.008, z, w * 1.04, lift + 0.008, z); uv.push(0.5 - (w / W), i / n, 0.5 + w / W, i / n, 0, 0, 0, 0);
    if (i === n) break;
    const q = i * 4, p = q + 4; top.push(q, p, p + 1, q, p + 1, q + 1); rest.push(q, q + 2, p + 2, q, p + 2, p, q + 1, p + 1, p + 3, q + 1, p + 3, q + 3, q + 2, q + 3, p + 3, q + 2, p + 3, p + 2);
  }
  const out = split(pos, rest, I('gear2', 0.7));
  if (plain || typeof document === 'undefined') out.push(...split(pos, top, (x, y, z) => I(abs(x) < W * 0.2 && abs(z) < L * 0.4 ? 'gear2' : 'gear')));
  else {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(top); g.computeVertexNormals();
    const m = new THREE.Mesh(g, topMaterial(kind, look.gear, look.gear2, look.gearArt, look.tagGear)); m.userData.keep = true; out.push(m);
  }
  const dark = I(DARK), steel = I(STEEL);
  if (ski) out.push(box(0.062, 0.014, 0.4, dark, 0, 0.038, -0.02), box(0.07, 0.04, 0.09, I('gear2'), 0, 0.056, 0.15), box(0.05, 0.02, 0.05, steel, 0, 0.082, 0.155), box(0.066, 0.06, 0.08, I('gear2'), 0, 0.066, -0.175), box(0.036, 0.016, 0.07, dark, 0, 0.1, -0.2, 0.35));
  else for (const z of [-0.27, 0.27]) {
    const b = group(box(0.25, 0.018, 0.12, dark, 0, 0.04, 0), box(0.02, 0.2, 0.11, I('gear2'), -0.125, 0.13, 0, 0, 0, 0.2), box(0.06, 0.03, 0.128, I('gear2', 0.8), 0.02, 0.125, 0, 0, 0, -0.5), box(0.05, 0.026, 0.12, I('gear2', 0.8), 0.1, 0.085, 0, 0, 0, -0.3), box(0.012, 0.04, 0.02, steel, 0.03, 0.12, 0.066));
    put(b, 0, 0, z, 0, PI + (z > 0 ? -0.2 : 0.12)); out.push(b);
  }
  return out;
}

/** All parts of one person. The crowd (level 0, 1) goes without prints. whole: sleeves and trouser legs in one piece, for limbs that bend. */
export function buildParts(style, look, level = 2, whole = false) {
  detail = level; const plain = level < 2;
  const I = inks({ ...look, strap: look.accent }), P = {}, size = sizes(look), { wide } = size, n = plain ? 10 : 28;
  const pack = look.pack !== 'none', on = PAINT[look.pattern] || PAINT.plain, chestAt = girth(look, 0.13, 0.027), backY = look.hood === 'none' ? 0.12 : 0.07, backAt = girth(look, backY, 0.066), ink = (x, y) => inkOn(on(x, y, 0.1) ? look.accent : look.jacket);
  P.torso = group(torsoPart(look, I, n), look.neck === 'scarf' && scarfPart(look, I), manePart(look, I), pack && packPart(look, I));
  for (const m of [mark(look.tagJacket, ink(0.08, 0.13), 0.1, 0.027, chestAt.rx, chestAt.front, 0.62, 0.13), pack ? mark(look.tagPack, inkOn(look.packColor), 0.15, 0.036, 0.122, 0.066, PI, 0.03, -0.196) : mark(look.tagJacket, ink(0, 0.1), 0.25, 0.066, backAt.rx, backAt.back, PI, backY), patch(look, 0.088, 0.6, 0.115), !pack && patch(look, 0.19, PI, 0.015)]) if (m) P.torso.add(m);
  P.torso.scale.set(wide, 1, wide); P.pelvis = group(pelvisPart(look, I, n)); P.pelvis.scale.set(wide, 1, wide);
  P.head = headGroup({ ...look, strap: look.accent }, I, plain ? 12 : 34); P.head.scale.setScalar(size.head);
  for (const s of ['L', 'R']) {
    const x = s === 'L' ? 1 : -1, m = plain ? 9 : 30;
    P['up' + s] = group(!whole && upperPart(look, I, m), s === 'L' && [box(0.008, 0.055, 0.038, I(SNOW), 0.0705, 0.03, 0.01), box(0.009, 0.014, 0.038, I(0x2f7fd8), 0.071, 0.046, 0.01)]); P['fo' + s] = group(!whole && forePart(look, I, m)); P['ha' + s] = group(handPart(look, I, x));
    P['th' + s] = group(!whole && thighPart(look, I, x, m)); P['sh' + s] = group(!whole && shinPart(look, I, x, m));
    if (whole) { P['arm' + s] = group(sleevePart(look, I, m)); P['leg' + s] = group(trouserPart(look, I, x, m + 4)); P['arm' + s].scale.set(size.arm, 1, size.arm); P['leg' + s].scale.set(size.leg, 1, size.leg); } P['bo' + s] = group(bootPart(look, I, style));
    const tag = s === 'L' && mark(look.tagPants, inkOn(look.pants), 0.11, 0.028, 0.105, 0.108, 0.35, 0.12); if (tag) P.thL.add(tag);
    for (const [k, t] of [['up', size.arm], ['fo', size.arm], ['th', size.leg], ['sh', size.leg]]) P[k + s].scale.set(t, 1, t);
    if (style === 'ski') { P['po' + s] = group(polePart(look, I)); P['ski' + s] = group(plankPart('ski', look, I, plain)); }
  }
  if (style === 'board') P.board = group(plankPart('board', look, I, plain));
  detail = 2; return P;
}
/** Pieces the crowd mixes and matches. */
export function crowdPieces(look, level) {
  const at = (f) => (...a) => { detail = level; const g = f(...a); detail = 2; return g; };
  const I = inks({ ...look, strap: look.accent }), k = (plain, fine) => (level < 2 ? plain : fine), hat = (head) => group(hatPart({ ...look, head }, I, k(14, 28))), hair = (kind, covered) => group(hairPart({ ...look, hair: kind }, I, covered));
  const all = {
    pelvis: (sex) => group(pelvisPart({ ...look, sex, figure: sex === 'woman' ? 'waist' : 'straight' }, I, k(10, 28))), torso: (pattern, sex) => group(torsoPart({ ...look, pattern, sex, figure: sex === 'woman' ? 'waist' : 'straight' }, I, k(10, 28)), ...(level ? [-1, 1].map((s) => as(AREA.jacket, put(ball(0.092, 0.058, 0.08, I('jacket')), s * (sex === 'woman' ? 0.14 : 0.158), 0.226, -0.002, 0, 0, s * -0.45))) : [])), upper: (pattern) => group(upperPart({ ...look, pattern }, I, k(8, 30))), face: (mouth, sex) => group(facePart({ ...look, mouth, sex }, I, 12)), beard: (beard) => group(beardPart({ ...look, beard }, I, 12)), hat, hair,
    eyewear: (glasses, head) => group(eyewearPart({ ...look, goggles: look.goggles ?? 0, glasses, head }, I)), mane: (hair) => group(manePart({ ...look, hair }, I)), scarf: () => group(scarfPart(look, I)), buff: () => group(buffPart(look, I, k(12, 34))), pack: () => group(packPart({ ...look, pack: 'small' }, I)),
  };
  return Object.fromEntries(Object.entries(all).map(([k, f]) => [k, at(f)]));
}

/** Joins the meshes of a part into one geometry with colours in the corners.
 *  roles: material names tinted per person instead, e.g. { jacket: 1, accent: 2 }. */
export function bake(object, roles = null) {
  object.updateMatrixWorld(true);
  const pos = [], nor = [], col = [], role = [], stuff = [], v = new THREE.Vector3(), N = new THREE.Matrix3();
  object.traverse((o) => {
    if (!o.isMesh || o.userData.keep) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, p = g.attributes.position, n = g.attributes.normal, q = g.attributes.shade, area = o.userData.area || 0, ly = o.userData.ly || 0, m = o.material, r = roles?.[m.name] || 0, c = r ? { r: m.userData.shade, g: m.userData.shade, b: m.userData.shade } : m.color;
    const shine = GLOSS[m.name] ?? ({ [STEEL]: 0.85, [DARK]: 0.4, [SNOW]: 0.5 }[m.name] || 0);
    N.getNormalMatrix(o.matrixWorld);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(N).normalize(); nor.push(v.x, v.y, v.z);
      if (q) col.push(c.r * q.getX(i), c.g * q.getY(i), c.b * q.getZ(i)); else col.push(c.r, c.g, c.b); role.push(r); stuff.push(shine, area, ly);
    }
  });
  const g = new THREE.BufferGeometry(), set = (k, list, size) => g.setAttribute(k, new THREE.Float32BufferAttribute(list, size));
  set('position', pos, 3); set('normal', nor, 3); set('color', col, 3); set('stuff', stuff, 3); if (roles) set('role', role, 1);
  return g;
}
export const BAKED = bodyMaterial('one');
/** One mesh per part, with prints on top as children. */
export function solid(part) {
  part.updateMatrixWorld(true);
  const prints = []; part.traverse((o) => { if (o.userData.keep) prints.push(o); });
  const m = new THREE.Mesh(bake(part), BAKED);
  for (const o of prints) { o.removeFromParent(); o.position.multiply(part.scale); o.scale.copy(part.scale); m.add(o); }
  part.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  return m;
}

/** A sleeve or trouser leg in one piece that bends with its two bones. half: length of one bone.
 *  hold: how its upper end hangs on the jacket or the seat, the third bone; at: where the limb begins there. */
export function bending(part, bones, half, hold) {
  const g = bake(part), p = g.attributes.position, index = new Uint16Array(p.count * 4), weight = new Float32Array(p.count * 4), soft = half * 0.2, y0 = half - hold.soft;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), w = ease(soft, -soft, y), t = ease(y0, half + 0.03, y) * hold.much; index[i * 4 + 1] = 1; index[i * 4 + 2] = 2; weight[i * 4] = (1 - w) * (1 - t); weight[i * 4 + 1] = w; weight[i * 4 + 2] = t;
    if (hold.lean) p.setX(i, p.getX(i) + hold.lean * ease(half - 0.05, half + 0.03, y));
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
  const m = new THREE.SkinnedMesh(g, BAKED), rest = [half / 2, -half / 2].map((y) => new THREE.Matrix4().makeTranslation(0, -y, 0)).concat(new THREE.Matrix4().makeTranslation(hold.at[0], hold.at[1] - half, hold.at[2] || 0));
  m.bind(new THREE.Skeleton(bones, rest), new THREE.Matrix4()); m.frustumCulled = false; part.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  return m;
}
