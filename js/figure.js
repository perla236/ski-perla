// The body and everything worn on it. rider.js moves the parts, crowd.js draws many of them at once.
import * as THREE from '../vendor/three.module.js';
import { brandMaterial, inkOn, topMaterial } from './brands.js';

const { sin, cos, PI, abs, min, max, floor } = Math;
export const HELMETS = ['helmet', 'visor', 'ears'];
export const BUILD = { slim: 0.88, normal: 1, strong: 1.1, big: 1.22 };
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
const box = (w, h, d, m, ...at) => (detail === 0 && (w * h * d < 6e-5 || max(w, h, d) < 0.04) ? null : put(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m), ...at));
const ball = (rx, ry, rz, m, x = 0, y = 0, z = 0, round = 1) => { const size = max(rx, ry, rz); if (detail === 0 && size < 0.018) return null; const b = put(new THREE.Mesh(new THREE.IcosahedronGeometry(1, detail === 2 ? round : detail === 1 ? min(round, size > 0.03 ? 1 : 0) : size > 0.09 ? 1 : 0), m), x, y, z); b.scale.set(rx, ry, rz); return b; };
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
function loft(rings, sides, paint, step = 0) {
  sides = detail === 2 ? sides : detail === 1 ? min(sides, 10) : min(sides, 6); step *= [3, 1.6, 1][detail];
  if (!detail && !step && rings.length > 4) rings = rings.filter((r, i) => i === 0 || i === rings.length - 1 || i % 2);
  if (step) { // even rows, so patterns get straight edges
    const from = rings, [y0, y1] = [from[0][0], from.at(-1)[0]], n = Math.round(abs(y1 - y0) / step); rings = [];
    for (let i = 0; i <= n; i++) {
      const y = y0 + ((y1 - y0) * i) / n; let k = 1; while (k < from.length - 1 && (from[k][0] - y) * (y1 - y0) < 0) k++;
      const a = from[k - 1], b = from[k], t = (y - a[0]) / (b[0] - a[0] || 1); rings.push([0, 1, 2, 3].map((j) => (a[j] || 0) + ((b[j] || 0) - (a[j] || 0)) * t));
    }
  }
  if (rings[0][0] > rings.at(-1)[0]) rings = [...rings].reverse();
  const pos = [], idx = [];
  for (const [y, rx, rz, cz = 0] of rings) for (let j = 0; j < sides; j++) { const a = ((j + 0.5) / sides) * PI * 2; pos.push(sin(a) * rx, y, cos(a) * rz + cz); }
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
  const o = g.toNonIndexed(); o.computeVertexNormals(); return new THREE.Mesh(o, m);
}
/** Brand lettering lying on an oval body at angle a (0 front, PI back). */
function mark(brand, ink, w, h, rx, rz, a, y, cz = 0, tilt = 0) {
  if (!brand || typeof document === 'undefined') return null;
  const g = new THREE.PlaneGeometry(w, h, 6, 1), p = g.attributes.position, r = (rx + rz) / 2;
  for (let i = 0; i < p.count; i++) { const t = a + p.getX(i) / r; p.setXYZ(i, sin(t) * (rx + 0.004), y + p.getY(i), cos(t) * (rz + 0.004 + tilt * p.getY(i)) + cz); }
  g.computeVertexNormals(); const m = new THREE.Mesh(g, brandMaterial(brand, ink)); m.userData.keep = true; return m;
}
const hash = (a, b, c) => { const s = sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5; return s - floor(s); };

// ---- Head
const SKULL = [[-0.137, 0.022, 0.026, 0.026], [-0.118, 0.056, 0.064, 0.02], [-0.085, 0.083, 0.095, 0.008], [-0.045, 0.098, 0.11, 0.003], [0, 0.103, 0.116], [0.045, 0.101, 0.116], [0.09, 0.086, 0.1, -0.003], [0.12, 0.055, 0.066, -0.006], [0.135, 0.015, 0.018, -0.008]];
const shell = (k, lift = 0) => SKULL.map(([y, rx, rz, cz = 0]) => [y * (k * 0.5 + 0.5) + lift, rx * k, rz * k, cz]);

/** Face without anything on it: skin, eyes, brows, mouth. */
export function facePart(look, I, n = 18) {
  const skin = I('skin'), pale = I('skin', 1.16), out = [], tan = look.paint === 'tan', stubble = look.beard === 'stubble';
  out.push(...loft(SKULL, n, (x, y, z) => (tan && z > 0.03 && y > -0.02 && y < 0.07 ? pale : stubble && y < -0.05 && z > 0 && (abs(x) > 0.03 || y < -0.09) ? I('skin', 0.74) : skin), 0.022));
  out.push(tube(0.05, 0.056, 0.13, I('skin', 0.92), 10, 0, -0.16, -0.012));
  out.push(ball(0.013, 0.026, 0.016, skin, 0, -0.012, 0.118), ball(0.018, 0.014, 0.019, skin, 0, -0.031, 0.122)); // nose
  for (const s of [-1, 1]) {
    out.push(ball(0.013, 0.027, 0.02, I('skin', 0.94), s * 0.104, -0.005, -0.008));
    out.push(ball(0.019, 0.0125, 0.012, I(SNOW), s * 0.039, 0.018, 0.1), ball(0.0085, 0.0095, 0.006, I('eyes'), s * 0.038, 0.018, 0.1095), ball(0.004, 0.0045, 0.004, I(0x0c0c10), s * 0.038, 0.018, 0.1135, 0));
    out.push(box(0.04, 0.008, 0.012, I('hair', 0.85), s * 0.04, look.mouth === 'grin' ? 0.047 : 0.043, 0.107, 0, s * 0.3, s * (look.mouth === 'grim' ? 0.24 : -0.1)));
  }
  const lip = I(0x8a3b3b), y = -0.069, z = 0.106;
  if (look.mouth === 'grin') out.push(box(0.056, 0.02, 0.008, lip, 0, y, z), box(0.048, 0.011, 0.008, I(SNOW), 0, y + 0.002, z + 0.002));
  else if (look.mouth === 'tongue') out.push(box(0.05, 0.014, 0.008, I(0x3a1518), 0, y, z), box(0.022, 0.03, 0.01, I(0xe06a78), 0.006, y - 0.014, z + 0.003, 0.2));
  else { const lift = look.mouth === 'grim' ? -0.005 : 0.006; out.push(box(0.03, 0.007, 0.008, lip, 0, y, z)); for (const s of [-1, 1]) out.push(box(0.018, 0.007, 0.008, lip, s * 0.021, y + lift * 0.6, z - 0.003, 0, s * 0.35, s * lift * 60)); }
  if (look.paint === 'zinc') out.push(box(0.05, 0.012, 0.012, I(SNOW), 0, -0.018, 0.127), box(0.026, 0.014, 0.01, I(SNOW), 0.05, -0.02, 0.104, 0, 0.5), box(0.026, 0.014, 0.01, I(SNOW), -0.05, -0.02, 0.104, 0, -0.5));
  if (look.paint === 'stripes') for (const s of [-1, 1]) for (const d of [0, 0.016]) out.push(box(0.034, 0.007, 0.008, I('accent'), s * 0.058, -0.024 - d, 0.1, 0, s * 0.6));
  if (look.paint === 'freckles') for (let i = 0; i < 10; i++) out.push(box(0.005, 0.005, 0.004, I('skin', 0.66), (i % 2 ? 1 : -1) * (0.026 + (i >> 1) * 0.009), -0.016 - ((i * 7) % 5) * 0.004, 0.1165 - (i >> 1) * 0.0045));
  return out;
}
export function beardPart(look, I, n = 18) {
  const m = I('hair'), out = [], { beard } = look;
  if (beard === 'full' || beard === 'long') out.push(...loft(shell(1.13, -0.002), n, (x, y, z) => (z > -0.03 && y < -0.035 && !(abs(x) < 0.034 && y > -0.082 && z > 0) && (y < -0.055 || abs(x) > 0.05) ? m : null), 0.016));
  if (beard === 'long') out.push(...loft([[-0.25, 0.012, 0.01, 0.075], [-0.2, 0.038, 0.026, 0.07], [-0.13, 0.066, 0.05, 0.05], [-0.1, 0.05, 0.05, 0.05]], 10, m));
  if (beard === 'goatee') out.push(ball(0.028, 0.03, 0.022, m, 0, -0.112, 0.088));
  if (['full', 'long', 'mustache', 'goatee'].includes(beard)) for (const s of [-1, 1]) out.push(box(0.036, 0.014, 0.016, m, s * 0.017, -0.052, 0.112, 0, s * 0.3, s * -0.25));
  return out;
}
/** Hair. covered: only what sticks out from under a hat. */
export function hairPart(look, I, covered, n = 16) {
  const m = I('hair'), dim = I('hair', 0.86), out = [], { hair } = look;
  if (hair === 'bald') return out;
  const cap = (front, back) => out.push(...loft(shell(1.12, 0.007), n, (x, y, z) => (y > (z > 0.045 ? front : z > -0.02 ? min(front, 0.012) : back) ? (hash(floor(x * 40), 1, floor(z * 40)) > 0.6 ? dim : m) : null), 0.018));
  if (!covered && !['afro', 'mohawk', 'curly'].includes(hair)) cap(hair === 'side' ? 0.05 : 0.068, hair === 'short' || hair === 'side' ? -0.07 : -0.09);
  if (hair === 'side' && !covered) out.push(ball(0.075, 0.034, 0.05, m, 0.028, 0.112, 0.062), ball(0.05, 0.026, 0.04, dim, -0.035, 0.112, 0.058));
  if (hair === 'long') out.push(...loft([[-0.27, 0.06, 0.018, -0.1], [-0.2, 0.1, 0.034, -0.095], [-0.08, 0.112, 0.05, -0.07], [0.02, 0.108, 0.06, -0.055], [0.04, 0.09, 0.05, -0.055]], 14, (x) => (floor(x * 45) % 2 ? m : dim)));
  if (hair === 'pony') out.push(ball(0.028, 0.028, 0.028, I(DARK), 0, covered ? -0.04 : 0.05, -0.132), ...loft([[-0.2, 0.01, 0.01, -0.19], [-0.12, 0.034, 0.03, -0.185], [-0.03, 0.036, 0.034, -0.17], [covered ? -0.02 : 0.06, 0.02, 0.022, -0.14]], 9, m));
  if (hair === 'bun') { if (!covered) out.push(ball(0.05, 0.046, 0.05, m, 0, 0.125, -0.075)); else out.push(ball(0.05, 0.03, 0.03, m, 0, -0.08, -0.1)); }
  if (hair === 'braids') for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) out.push(ball(0.023 - i * 0.001, 0.027, 0.022, i % 2 ? dim : m, s * (0.098 + i * 0.002), -0.07 - i * 0.04, 0.012 + i * 0.008)); out.push(ball(0.016, 0.012, 0.016, I('accent'), s * 0.108, -0.262, 0.048, 0)); }
  if (hair === 'dreads') for (let i = 0; i < 13; i++) { const a = PI * (0.42 + (i / 12) * 1.16), len = 0.17 + hash(i, 2, 3) * 0.08; out.push(tube(0.014, 0.01, len, i % 2 ? m : dim, 5, sin(a) * 0.108, -0.04 - len / 2 + 0.03, cos(a) * 0.112, cos(a) * -0.12, 0, sin(a) * 0.12)); }
  if (hair === 'curly') for (let i = 0; i < 30; i++) {
    const t = covered ? -0.06 - hash(i, 5, 1) * 0.05 : 1 - (i / 30) * 1.15, a = i * 2.4; if (covered && (cos(a) > 0.1 || i > 16)) continue;
    const y = covered ? t : t * 0.115 + 0.012, r = covered ? 0.108 : Math.sqrt(max(0.05, 1 - t * t)) * 0.108;
    if (!covered && cos(a) > 0.35 && y < 0.07) continue; out.push(ball(0.034, 0.032, 0.034, i % 3 ? m : dim, sin(a) * r, y, cos(a) * r - 0.005));
  }
  if (hair === 'afro' && !covered) out.push(...loft([[-0.07, 0.1, 0.05, -0.08], [-0.01, 0.165, 0.12, -0.05], [0.07, 0.185, 0.165, -0.025], [0.15, 0.165, 0.155, -0.02], [0.22, 0.1, 0.1, -0.015], [0.245, 0.02, 0.02, -0.01]], n, (x, y, z) => (hash(floor(x * 30), floor(y * 30), floor(z * 30)) > 0.55 ? dim : m), 0.03));
  if (hair === 'mohawk' && !covered) for (let i = 0; i < 9; i++) { const a = -0.75 + i * 0.32; out.push(box(0.022, 0.1, 0.05, i % 2 ? m : dim, 0, 0.012 + cos(a) * 0.155, -sin(a) * 0.15, -a)); }
  return out;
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
    out.push(...loft([[0.02, 0.112, 0.124, -0.006], [0.07, 0.118, 0.13, -0.008], [0.13, 0.1, 0.11, -0.014], [0.175, 0.055, 0.06, -0.022], [0.19, 0.012, 0.012, -0.025]], n, (x, y, z) => ((floor((Math.atan2(x, z) / PI) * n * 0.5 + 40) & 1) ? lid : I('lid', 0.88)), 0.03));
    out.push(...loft([[0.012, 0.11, 0.122, -0.006], [0.02, 0.122, 0.133, -0.006], [0.062, 0.123, 0.134, -0.008], [0.068, 0.114, 0.126, -0.008]], n, two));
    for (let i = 0; i < 7; i++) out.push(ball(0.025, 0.025, 0.025, i % 2 ? two : I('lid2', 0.86), sin(i * 2.4) * 0.02, 0.208 + (i % 3) * 0.01, -0.025 + cos(i * 2.4) * 0.02));
  } else if (head === 'cap') {
    out.push(...loft([[0.045, 0.112, 0.124, -0.006], [0.09, 0.106, 0.118, -0.008], [0.135, 0.075, 0.085, -0.012], [0.152, 0.012, 0.014, -0.012]], n, (x, y, z) => (z > 0.03 ? two : lid), 0.027));
    const brim = ball(0.085, 0.008, 0.085, I('lid', 0.85), 0, 0.05, 0.135); brim.rotation.x = 0.16; out.push(brim, ball(0.01, 0.006, 0.01, lid, 0, 0.155, -0.012, 0));
  } else if (head === 'headband') out.push(...loft([[0.018, 0.108, 0.12, -0.002], [0.024, 0.115, 0.127, -0.002], [0.066, 0.113, 0.125, -0.003], [0.072, 0.106, 0.118, -0.003]], n, (x, y) => (abs(y - 0.045) < 0.01 ? two : lid)));
  return out;
}
export function eyewearPart(look, I) {
  const out = [], lens = I('goggles'), frame = I(DARK), hard = HELMETS.includes(look.head), soft = ['beanie', 'cap', 'headband'].includes(look.head), up = look.glasses === 'up' && look.head !== 'hair';
  if (look.goggles === null || look.head === 'visor') return out;
  if (look.glasses === 'shades') {
    for (const s of [-1, 1]) { out.push(wrap(0.112, 0.128, -0.006, 0.038, s * 0.33 - 0.24, s * 0.33 + 0.24, lens, 0.006, 0, 6), wrap(0.1135, 0.1295, 0.034, 0.043, s * 0.33 - 0.27, s * 0.33 + 0.27, frame, 0.008, 0, 6), box(0.005, 0.008, 0.11, frame, s * 0.108, 0.034, 0.05, 0, s * 0.06)); }
    out.push(box(0.02, 0.007, 0.006, frame, 0, 0.034, 0.128)); return out;
  }
  const y = up ? 0.076 + (hard ? 0.014 : 0) : 0, r = up ? (hard ? 0.03 : 0.012) : 0, back = hard ? 0.03 : soft && up ? 0.012 : 0.004, tip = up ? -0.01 : 0;
  out.push(wrap(0.121 + r, 0.136 + r, y - 0.034, y + 0.068, -1.02, 1.02, frame, 0.03, tip, 14), wrap(0.126 + r, 0.142 + r, y - 0.024, y + 0.058, -0.93, 0.93, lens, 0.012, tip, 14), wrap(0.1275 + r, 0.1435 + r, y + 0.028, y + 0.046, -0.7, -0.25, I('goggles', 1.5), 0.004, tip, 6));
  out.push(wrap(0.122 + back, 0.13 + back, y - 0.002, y + 0.036, 0.98, 2 * PI - 0.98, I('strap'), 0.006, -0.004, 16));
  return out;
}
export function buffPart(look, I, n = 16) { return loft(shell(1.1, -0.008).concat().map((r, i) => (i === 0 ? [-0.2, 0.085, 0.085, 0] : r)), n, (x, y) => (y < -0.028 ? (floor((y + 0.3) / 0.02) % 4 === 0 ? I('scarf', 0.78) : I('scarf')) : null), 0.018); }

function headGroup(look, I, n) {
  const hat = look.head !== 'hair', y = 0.105, back = HELMETS.includes(look.head);
  const g = group(facePart(look, I, n), beardPart(look, I, n), hairPart(look, I, hat && look.head !== 'headband', n), hatPart(look, I, n + 2), eyewearPart(look, I), look.neck === 'buff' && buffPart(look, I, n));
  if (back) for (const a of [PI / 2, -PI / 2]) { const m = mark(look.tagLid, inkOn(look.lid), 0.13, 0.034, 0.139, 0.149, a, y, -0.005, -0.25); if (m) g.add(m); }
  if (look.goggles !== null && look.glasses !== 'shades' && look.head !== 'visor' && look.tagGoggles) { const up = look.glasses === 'up' && hat, r = back ? 0.03 : up ? 0.012 : 0.004, m = mark(look.tagGoggles, inkOn(look.strap ?? DARK), 0.15, 0.03, 0.122 + r, 0.13 + r, PI, up ? 0.079 + (back ? 0.022 : 0) : 0.017, -0.004); if (m) g.add(m); }
  return g;
}

// ---- Clothes
const TORSO_Y = { straight: [[-0.31, 0.186, 0.132], [-0.15, 0.176, 0.13], [0, 0.186, 0.138], [0.1, 0.203, 0.144], [0.17, 0.206, 0.136], [0.215, 0.18, 0.12], [0.25, 0.12, 0.1], [0.29, 0.082, 0.082]], waist: [[-0.31, 0.196, 0.14], [-0.15, 0.158, 0.12], [-0.05, 0.158, 0.124], [0.06, 0.18, 0.15], [0.14, 0.186, 0.138], [0.2, 0.17, 0.118], [0.25, 0.112, 0.095], [0.29, 0.076, 0.078]] };
const FAR = 9;
const PAINT = {
  plain: () => false, band: (x, y) => y > 0.01 && y < 0.09, stripes: (x, y) => ((floor((y + 0.4) / 0.04) % 3) + 3) % 3 === 0, block: (x, y) => y < -0.07, shoulders: (x, y) => y > 0.11, split: (x) => x > 0,
  chevron: (x, y, z) => { const v = y - abs(x) * 0.75; return z > -FAR && v > -0.08 && v < 0.0; }, checker: (x, y, z) => y > -0.07 && y < 0.09 && ((floor((y + 0.4) / 0.04) + floor((Math.atan2(x, z) / PI + 1) * 8)) & 1) === 1,
  camo: (x, y, z) => hash(floor(x * 14 + y * 5), floor(y * 13), floor(z * 12)) > 0.55, fade: (x, y, z) => hash(floor(x * 60), floor(y * 60), floor(z * 60)) > (y + 0.3) / 0.45,
};
export const PATTERNS = Object.keys(PAINT);

export function torsoPart(look, I, n = 16) {
  const shape = TORSO_Y[look.figure] || TORSO_Y.straight, rings = look.cut === 'long' ? [[-0.39, shape[0][1] * 1.07, shape[0][2] * 1.08], ...shape] : shape, hem = rings[0][0] + 0.035, on = PAINT[look.pattern] || PAINT.plain;
  const out = loft(rings, n, (x, y, z) => (y < hem ? I('jacket', 0.72) : I(on(x, y, z) ? 'accent' : 'jacket', y < -0.13 && y > -0.19 ? 0.93 : 1)), n > 12 ? 0.02 : 0.04);
  const front = (y) => { let k = 1; while (k < rings.length - 1 && rings[k][0] < y) k++; const a = rings[k - 1], b = rings[k]; return a[2] + ((b[2] - a[2]) * (y - a[0])) / (b[0] - a[0]); };
  for (let y = rings[0][0]; y < 0.22; y += 0.075) { const a = front(y), b = front(y + 0.075); out.push(box(0.012, 0.079, 0.012, I(DARK), 0, y + 0.0375, (a + b) / 2 + 0.001, Math.atan2(b - a, 0.075))); } // zip
  for (const s of [-1, 1]) {
    out.push(box(0.075, 0.009, 0.01, I('jacket', 0.55), s * 0.1, 0.075, front(0.075) * 0.875, 0, s * 0.45, s * 0.35), box(0.012, 0.09, 0.01, I('jacket', 0.55), s * 0.125, -0.17, front(-0.17) * 0.78, 0, s * 0.6, s * 0.25));
    out.push(box(0.006, 0.05, 0.006, I(SNOW), s * 0.03, 0.2, front(0.2) + 0.005, 0.5)); // hood cords
  }
  out.push(...loft([[0.235, 0.112, 0.108], [0.3, 0.09, 0.094], [0.318, 0.086, 0.09], [0.312, 0.074, 0.078]], n, I('accent', 0.92)));
  if (look.hood !== 'none') out.push(ball(0.125, 0.075, 0.062, I('jacket', 0.88), 0, 0.215, -0.118), ball(0.09, 0.035, 0.05, I('accent', 0.7), 0, 0.27, -0.1));
  if (look.build === 'big') out.push(ball(0.165, 0.15, 0.1, I(on(0, -0.12, 0.2) ? 'accent' : 'jacket'), 0, -0.15, 0.07, 2));
  return out;
}
export const scarfPart = (look, I) => [...loft([[0.235, 0.1, 0.1], [0.25, 0.128, 0.128], [0.29, 0.13, 0.13], [0.315, 0.098, 0.1]], 14, (x, y, z) => I('scarf', (floor((Math.atan2(x, z) / PI) * 7 + 20) & 1) ? 1 : 0.84)), ...[0, 1, 2, 3, 4].map((i) => box(0.06, 0.044, 0.018, I('scarf', i % 2 ? 0.8 : 1), 0.06, 0.215 - i * 0.043, 0.147 - i * 0.002, -0.05))];
export function packPart(look, I) {
  const k = look.pack === 'big' ? 1.18 : 1, m = I('packColor'), out = loft([[-0.19, 0.09, 0.045], [-0.17, 0.12, 0.068], [0.08 * k, 0.122, 0.066], [0.14 * k, 0.1, 0.05], [0.165 * k, 0.06, 0.03]], 12, (x, y) => (abs(y - 0.075) < 0.012 ? I(DARK) : m), 0.024).map((o) => put(o, 0, 0, -0.195));
  out.push(...loft([[-0.165, 0.075, 0.02], [-0.15, 0.09, 0.034], [-0.03, 0.088, 0.032], [-0.012, 0.07, 0.016]], 10, I('packColor', 0.78)).map((o) => put(o, 0, 0, -0.262)));
  for (const s of [-1, 1]) out.push(box(0.034, 0.24, 0.014, I(DARK), s * 0.1, 0.085, 0.136, -0.1, s * 0.4, s * -0.1), box(0.032, 0.018, 0.17, I(DARK), s * 0.105, 0.218, 0.01), box(0.012, 0.3, 0.012, I(DARK), s * 0.075, -0.02, -0.262));
  if (look.pack === 'big') out.push(tube(0.042, 0.042, 0.25, I('accent'), 9, 0, -0.225, -0.2, 0, 0, PI / 2));
  out.push(box(0.11, 0.012, 0.01, I(DARK), 0, 0.1, 0.148));
  return out;
}
export function pelvisPart(look, I, n = 14) {
  const w = look.figure === 'waist' ? 1.05 : 1;
  return [...loft([[-0.145, 0.07, 0.07], [-0.11, 0.15 * w, 0.115], [-0.03, 0.178 * w, 0.134], [0.06, 0.168 * w, 0.126], [0.1, 0.156, 0.118], [0.12, 0.15, 0.112]], n, (x, y) => (y > 0.075 ? I(DARK) : I('pants')))];
}
const upperPart = (look, I, n = 11) => {
  const all = ['block', 'split'].includes(look.pattern);
  return loft([[-0.185, 0.045, 0.045], [-0.16, 0.062, 0.062], [-0.05, 0.067, 0.068], [0.05, 0.074, 0.076], [0.12, 0.082, 0.084], [0.165, 0.066, 0.068], [0.19, 0.02, 0.02]], n, (x, y, z) => I(all || (look.pattern === 'shoulders' && y > 0) || (look.pattern === 'stripes' && floor((y + 0.4) / 0.04) % 3 === 0) || (look.pattern === 'camo' && PAINT.camo(x * 2, y, z)) || (look.pattern === 'band' && abs(y - 0.02) < 0.035) ? 'accent' : 'jacket'), 0.031);
};
const forePart = (look, I, n = 11) => [...loft([[-0.158, 0.05, 0.05], [-0.15, 0.06, 0.06], [-0.115, 0.06, 0.06], [-0.1, 0.055, 0.056], [0, 0.061, 0.062], [0.11, 0.068, 0.069], [0.155, 0.055, 0.055], [0.17, 0.02, 0.02]], n, (x, y, z) => (y < -0.112 ? I('accent') : I(look.pattern === 'camo' && PAINT.camo(x * 2, y, z) ? 'accent' : 'jacket')))];
function handPart(look, I, s) {
  const m = I('gloves'), dim = I('gloves', 0.7);
  return [...loft([[-0.088, 0.02, 0.026], [-0.07, 0.038, 0.048], [-0.02, 0.045, 0.056], [0.03, 0.042, 0.05], [0.055, 0.05, 0.052], [0.095, 0.058, 0.058], [0.1, 0.05, 0.05]], 10, (x, y) => (y > 0.052 ? dim : m)),
    ball(0.019, 0.036, 0.021, m, s * -0.043, -0.012, 0.034), ...[-0.028, 0, 0.028].map((z) => box(0.012, 0.05, 0.004, dim, s * 0.04, -0.045, z, 0.1))];
}
function thighPart(look, I, s, n = 12) {
  const k = look.pantsStyle === 'baggy' ? 1.14 : 1, side = look.pantsStyle === 'stripe', camo = look.pantsStyle === 'camo';
  return [...loft([[-0.262, 0.05, 0.05], [-0.23, 0.082 * k, 0.084 * k], [-0.1, 0.088 * k, 0.092 * k], [0.05, 0.1 * k, 0.104 * k], [0.18, 0.106 * k, 0.108 * k], [0.24, 0.08, 0.085], [0.262, 0.03, 0.03]], n, (x, y, z) => (side && x * s > 0.066 * k && abs(z) < 0.04 ? I('accent') : camo && PAINT.camo(x * 1.4, y, z) ? I('pants', 0.55) : I('pants', y < -0.15 && z > 0 ? 0.88 : 1)), 0.0475),
    box(0.02, 0.105, 0.085, I('pants', 0.82), s * 0.096 * k, 0.0, 0.012, 0, 0, s * -0.05), box(0.024, 0.022, 0.09, I('pants', 0.66), s * 0.098 * k, 0.052, 0.012, 0, 0, s * -0.05)];
}
function shinPart(look, I, s, n = 12) {
  const k = look.pantsStyle === 'baggy' ? 1.16 : 1, side = look.pantsStyle === 'stripe', camo = look.pantsStyle === 'camo';
  return loft([[-0.185, 0.082, 0.09], [-0.175, 0.095 * k, 0.102 * k], [-0.12, 0.09 * k, 0.096 * k], [0.02, 0.078 * k, 0.082 * k], [0.14, 0.082 * k, 0.086 * k], [0.215, 0.07, 0.074], [0.238, 0.03, 0.03]], n, (x, y, z) => (y < -0.15 ? I('pants', 0.7) : side && x * s > 0.054 * k && abs(z) < 0.034 ? I('accent') : camo && PAINT.camo(x * 1.4, y + 0.3, z) ? I('pants', 0.55) : I('pants', y > 0.13 && z > 0 ? 0.88 : 1)), 0.0425);
}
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

/** All parts of one person. plain: without prints, for the crowd. */
export function buildParts(style, look, level = 2) {
  detail = level; const plain = level < 2;
  const I = inks({ ...look, strap: look.accent }), P = {}, wide = BUILD[look.build] || 1, limb = 0.45 + wide * 0.55, n = plain ? 10 : 18;
  const pack = look.pack !== 'none', on = PAINT[look.pattern] || PAINT.plain, ink = (x, y) => inkOn(on(x, y, 0.1) ? look.accent : look.jacket);
  P.torso = group(torsoPart(look, I, n), look.neck === 'scarf' && scarfPart(look, I), pack && packPart(look, I));
  for (const m of [mark(look.tagJacket, ink(0.08, 0.13), 0.1, 0.027, 0.205, 0.141, 0.62, 0.13), pack ? mark(look.tagPack, inkOn(look.packColor), 0.15, 0.036, 0.122, 0.066, PI, 0.03, -0.196) : mark(look.tagJacket, ink(0, 0.1), 0.25, 0.066, 0.204, 0.143, PI, look.hood === 'none' ? 0.12 : 0.07)]) if (m) P.torso.add(m);
  P.torso.scale.set(wide, 1, wide); P.pelvis = group(pelvisPart(look, I, n)); P.pelvis.scale.set(wide, 1, wide);
  P.head = headGroup({ ...look, strap: look.accent }, I, plain ? 12 : 20);
  for (const s of ['L', 'R']) {
    const x = s === 'L' ? 1 : -1, m = plain ? 8 : 12;
    P['up' + s] = group(upperPart(look, I, m), s === 'L' && [box(0.008, 0.055, 0.038, I(SNOW), 0.078, 0.03, 0.01), box(0.009, 0.014, 0.038, I(0x2f7fd8), 0.0785, 0.046, 0.01)]); P['fo' + s] = group(forePart(look, I, m)); P['ha' + s] = group(handPart(look, I, x));
    P['th' + s] = group(thighPart(look, I, x, m)); P['sh' + s] = group(shinPart(look, I, x, m)); P['bo' + s] = group(bootPart(look, I, style));
    const tag = s === 'L' && mark(look.tagPants, inkOn(look.pants), 0.11, 0.028, 0.105, 0.108, 0.35, 0.12); if (tag) P.thL.add(tag);
    for (const k of ['up', 'fo', 'th', 'sh']) P[k + s].scale.set(limb, 1, limb);
    if (style === 'ski') { P['po' + s] = group(polePart(look, I)); P['ski' + s] = group(plankPart('ski', look, I, plain)); }
  }
  if (style === 'board') P.board = group(plankPart('board', look, I, plain));
  detail = 2; return P;
}
/** Pieces the crowd mixes and matches. */
export function crowdPieces(look, level) {
  const at = (f) => (...a) => { detail = level; const g = f(...a); detail = 2; return g; };
  const I = inks({ ...look, strap: look.accent }), hat = (head) => group(hatPart({ ...look, head }, I, 14)), hair = (kind, covered) => group(hairPart({ ...look, hair: kind }, I, covered, 12));
  const all = {
    torso: (pattern, figure) => group(torsoPart({ ...look, pattern, figure }, I, 10)), upper: (pattern) => group(upperPart({ ...look, pattern }, I, 8)), face: (mouth) => group(facePart({ ...look, mouth }, I, 12)), beard: (beard) => group(beardPart({ ...look, beard }, I, 12)), hat, hair,
    eyewear: (glasses, head) => group(eyewearPart({ ...look, glasses, head }, I)), scarf: () => group(scarfPart(look, I)), buff: () => group(buffPart(look, I, 12)), pack: () => group(packPart({ ...look, pack: 'small' }, I)),
  };
  return Object.fromEntries(Object.entries(all).map(([k, f]) => [k, at(f)]));
}

/** Joins the meshes of a part into one geometry with colours in the corners.
 *  roles: material names tinted per person instead, e.g. { jacket: 1, accent: 2 }. */
export function bake(object, roles = null) {
  object.updateMatrixWorld(true);
  const pos = [], nor = [], col = [], role = [], v = new THREE.Vector3(), N = new THREE.Matrix3();
  object.traverse((o) => {
    if (!o.isMesh || o.userData.keep) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, p = g.attributes.position, n = g.attributes.normal, m = o.material, r = roles?.[m.name] || 0, c = r ? { r: m.userData.shade, g: m.userData.shade, b: m.userData.shade } : m.color;
    N.getNormalMatrix(o.matrixWorld);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(N).normalize(); nor.push(v.x, v.y, v.z);
      col.push(c.r, c.g, c.b); role.push(r);
    }
  });
  const g = new THREE.BufferGeometry(), set = (k, list, size) => g.setAttribute(k, new THREE.Float32BufferAttribute(list, size));
  set('position', pos, 3); set('normal', nor, 3); set('color', col, 3); if (roles) set('role', role, 1);
  return g;
}
export const BAKED = new THREE.MeshLambertMaterial({ vertexColors: true });
/** One mesh per part, with prints on top as children. */
export function solid(part) {
  part.updateMatrixWorld(true);
  const prints = []; part.traverse((o) => { if (o.userData.keep) prints.push(o); });
  const m = new THREE.Mesh(bake(part), BAKED);
  for (const o of prints) { o.removeFromParent(); o.position.multiply(part.scale); o.scale.copy(part.scale); m.add(o); }
  part.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  return m;
}
