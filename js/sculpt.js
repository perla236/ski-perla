// Sculpted heads, hair and strands. One set of formulas gives the surface of the face, so brows, lips and beards lie exactly on it.
import * as THREE from '../vendor/three.module.js';

const { sin, cos, PI, abs, min, max, exp, sqrt } = Math;
const lerp = (a, b, t) => a + (b - a) * t, clamp01 = (t) => max(0, min(1, t));
export const ease = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const spot = (x, y, cx, cy, sx, sy) => exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2);

/** What the surface detail in surfaces.js draws on a piece. */
export const AREA = { none: 0, jacket: 1, sleeve: 2, pelvis: 4, legL: 5, legR: 6, skin: 7, hair: 8, glove: 9, eye: 10, knit: 11, cloth: 12, boot: 13 };
export const as = (area, list, ly = 0) => { const all = [list].flat(3).filter(Boolean); for (const o of all) o.traverse((m) => { if (m.isMesh && m.userData.area === undefined) { m.userData.area = area; m.userData.ly = ly; } }); return all; };

/** Rows [y, ...values] read smoothly at any height, never overshooting. */
export function smoothRows(rows) {
  const r = rows[0][0] > rows.at(-1)[0] ? [...rows].reverse() : rows, n = r.length, w = max(...r.map((q) => q.length)), v = (i, k) => r[i][k] || 0, slopes = [];
  for (let k = 1; k < w; k++) {
    const d = []; for (let i = 0; i < n - 1; i++) d.push((v(i + 1, k) - v(i, k)) / (r[i + 1][0] - r[i][0] || 1e-6));
    slopes[k] = r.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  }
  return (y) => {
    let i = 0; while (i < n - 2 && r[i + 1][0] < y) i++;
    const h = r[i + 1][0] - r[i][0] || 1e-6, t = clamp01((y - r[i][0]) / h), out = [y];
    for (let k = 1; k < w; k++) out.push((2 * t ** 3 - 3 * t * t + 1) * v(i, k) + (t ** 3 - 2 * t * t + t) * h * slopes[k][i] + (3 * t * t - 2 * t ** 3) * v(i + 1, k) + (t ** 3 - t * t) * h * slopes[k][i + 1]);
    return out;
  };
}

/** on: fewer corners for players, for phones and slow computers. */
export const lean = { on: !!globalThis.matchMedia?.('(hover: none) and (pointer: coarse)').matches };

// ---- Head
const MAN = [[-0.139, 0.006, 0.008, 0.03], [-0.134, 0.031, 0.038, 0.028], [-0.12, 0.0505, 0.062, 0.021], [-0.085, 0.0715, 0.091, 0.009], [-0.045, 0.0865, 0.106, 0.003], [0, 0.095, 0.112], [0.045, 0.1, 0.116], [0.09, 0.088, 0.103, -0.004], [0.12, 0.057, 0.069, -0.007], [0.133, 0.026, 0.033, -0.009], [0.138, 0.001, 0.001, -0.009]];
const WOMAN = MAN.map(([y, rx, rz, cz = 0]) => { const k = y < -0.11 ? 0.8 : y < -0.06 ? 0.88 : y < -0.02 ? 0.955 : 0.985; return [y, rx * k, rz * (k * 0.4 + 0.6), cz]; });
const skulls = { man: smoothRows(MAN), woman: smoothRows(WOMAN) };
const EYE = { x: 0.0325, y: 0.0165 };

/** Shape of one face: functions for the surface and for its colour. */
export function faceOf(look) {
  const her = look.sex === 'woman', skull = skulls[her ? 'woman' : 'man'], k = her ? 0.82 : 1, mood = { smile: 0.004, grin: 0.0055, grim: -0.004, tongue: 0.004 }[look.mouth] ?? 0.003, open = look.mouth === 'grin' ? 0.0045 : look.mouth === 'tongue' ? 0.004 : 0, my = -0.0665, mw = her ? 0.0225 : 0.0245;
  const bump = (x, y) => {
    const s = abs(x), down = clamp01((0.036 - y) / 0.066), ridge = (0.0035 + 0.0195 * down ** 1.15) * k * exp(-((x / ((0.0072 + 0.0052 * down * down) * (her ? 0.88 : 1))) ** 2)) * ease(0.052, 0.034, y) * ease(-0.0415, -0.0315, y);
    let z = ridge + 0.0085 * k * spot(s, y, 0.0118, -0.0285, 0.0055, 0.0065);                     // nose and its wings
    z += (her ? 0.003 : 0.0065) * spot(s, y, 0.031, 0.0405, 0.022, 0.0085) - 0.0125 * spot(s, y, EYE.x, EYE.y - 0.001, 0.0195, 0.0125);  // brow, socket
    z += (her ? 0.005 : 0.0045) * spot(s, y, 0.058, -0.016, 0.02, 0.016) - (her ? 0.0015 : 0.0035) * spot(s, y, 0.052, -0.056, 0.016, 0.02); // cheekbone, hollow
    z += 0.0045 * spot(x, y, 0, my, 0.024, 0.017) - 0.004 * spot(x, y, 0, -0.0885, 0.02, 0.006) + (her ? 0.006 : 0.0095) * spot(x, y, 0, -0.112, her ? 0.017 : 0.023, 0.015); // mouth, chin
    z -= 0.0022 * exp(-(((s - (0.017 + (-0.03 - y) * 0.42)) / 0.0042) ** 2)) * ease(-0.028, -0.036, y) * ease(-0.074, -0.06, y);           // fold from nose to mouth
    return z;
  };
  const at = (a, y) => { const [, rx, rz, cz] = skull(y), x = sin(a) * rx, z = cos(a) * rz + cz, jaw = her ? 0 : 0.05 * ease(-0.03, -0.08, y) * ease(-0.128, -0.1, y) * abs(sin(a * 2)); return [x * (1 + jaw), y, z * (1 + jaw * 0.6) + bump(x, y) * ease(0.015, 0.07, z)]; };
  const z = (x, y) => { const [, rx, rz, cz] = skull(y); return sqrt(max(0.02, 1 - (x / rx) ** 2)) * rz + cz + bump(x, y); };
  const stubble = !her && look.beard === 'stubble', tan = look.paint === 'tan';
  /** Colour factors: blood under the skin, shade in the hollows, stubble. */
  const shade = (x, y, zz) => {
    const s = abs(x), front = ease(0.0, 0.06, zz); let v = 1 - front * (0.2 * spot(s, y, EYE.x - 0.004, EYE.y + 0.004, 0.02, 0.012) + 0.2 * spot(s, y, 0.0065, -0.0385, 0.006, 0.004) + 0.12 * spot(x, y, 0, -0.0885, 0.02, 0.005) + 0.08 * spot(s, y, 0.054, -0.055, 0.015, 0.02)) - 0.2 * ease(-0.112, -0.134, y);
    if (tan) v *= 1 + 0.17 * front * ease(-0.022, -0.012, y) * ease(0.068, 0.058, y);
    const red = front * (0.1 * spot(s, y, 0.054, -0.024, 0.02, 0.016) + 0.11 * spot(x, y, 0, -0.028, 0.014, 0.012)) + 0.05 * ease(0.09, 0.1, s);
    const beard = stubble ? 0.46 * front * max(ease(-0.05, -0.066, y) * ease(0.02, 0.034, s + (y < -0.086 ? 0.03 : 0)), 0.9 * spot(x, y, 0, -0.0505, 0.026, 0.005)) : 0;
    return [v * (1 + red * 0.35) * (1 - beard), v * (1 - red) * (1 - beard), v * (1 - red * 0.9) * (1 - beard * 0.86)];
  };
  return { her, skull, at, z, shade, mood, open, my, mw };
}

/** Closed skin over a grid of rings and angles; more corners where the face is. */
function grid(rings, sides, at, y0, y1, m, shade = null, crowd = 0.68) {
  if (lean.on && rings > 25) { rings = Math.round(rings * 0.66); sides = Math.round(sides * 0.66); }
  const pos = [], idx = [], tint = [], mid = clamp01((-0.018 - y0) / (y1 - y0)), warp = (t) => t - (0.5 / (2 * PI)) * (sin(2 * PI * (t - mid)) + sin(2 * PI * mid));
  for (let i = 0; i <= rings; i++) for (let j = 0; j < sides; j++) { const u = (j / sides) * 2 * PI - PI, p = at(u - crowd * sin(u), lerp(y0, y1, warp(i / rings))); pos.push(...p); if (shade) tint.push(...shade(...p)); }
  for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + ((j + 1) % sides), c = a + sides, d = b + sides; idx.push(a, b, d, a, d, c); }
  return sheet(pos, idx, m, tint);
}
function sheet(pos, idx, m, tint = []) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (tint.length) g.setAttribute('shade', new THREE.Float32BufferAttribute(tint, 3)); g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, m);
}
/** A patch lying on the face: map(u, v) with u -1..1 and v 0..1 gives [x, y, lift]. */
function onFace(F, nu, nv, map, m) {
  const pos = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [x, y, up] = map(-1 + (2 * i) / nu, j / nv); pos.push(x, y, F.z(x, y) + up); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, c = a + nu + 1; idx.push(a, a + 1, c + 1, a, c + 1, c); }
  return sheet(pos, idx, m);
}
/** Part of a ball: for eyelids. low and high give the edges at angle t, -1..1 across. */
function lid(cx, cy, cz, r, low, high, m, n, rows) {
  const pos = [], idx = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) { const t = -1 + (2 * i) / n, th = t * 1.45, e = lerp(low(t), high(t), j / rows); pos.push(cx + sin(th) * cos(e) * r, cy + sin(e) * r, cz + cos(th) * cos(e) * r); }
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, c = a + n + 1; idx.push(a, a + 1, c + 1, a, c + 1, c); }
  return sheet(pos, idx, m);
}

/** level 2 for players, 1 people nearby, 0 far away. */
export function headMeshes(look, I, level) {
  const F = faceOf(look), { her, my, mw, mood, open } = F, skin = I('skin'), out = [], n = [12, 28, 66][level], r = [10, 20, 50][level], fine = level === 2;
  out.push(...as(AREA.skin, grid(r, n, F.at, -0.139, 0.138, skin, F.shade)));
  for (const s of [-1, 1]) {
    const ez = F.z(s * EYE.x, EYE.y) - 0.0073, R = 0.0126, top = (t) => lerp(-0.03, her ? 0.5 : 0.4, cos(t * 1.45) ** 0.7), low = (t) => lerp(-0.03, -0.42, cos(t * 1.45) ** 0.8);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(R, fine ? 20 : 8, fine ? 14 : 6), I('eyes')); ball.position.set(s * EYE.x, EYE.y, ez); out.push(...as(AREA.eye, ball));
    if (level) {
      const q = fine ? 12 : 5, hood = I('skin', 0.9);
      out.push(...as(AREA.skin, [lid(s * EYE.x, EYE.y, ez, R + 0.0012, top, () => 1.5, hood, q, fine ? 6 : 2), lid(s * EYE.x, EYE.y, ez, R + 0.0011, () => -1.5, low, hood, q, fine ? 5 : 2)]));
      out.push(lid(s * EYE.x, EYE.y, ez, R + 0.002, (t) => top(t) - (her ? 0.09 : 0.05), (t) => top(t) + (her ? 0.12 : 0.05), I(her ? 0x17100e : 0x3a2620), q, 1));
      if (her && fine) for (let i = 0; i < 5; i++) { const t = s * (0.3 + i * 0.16), th = t * 1.45, e = top(t), dir = [sin(th) * 0.8, 0.55, cos(th)]; const p = [s * EYE.x + sin(th) * cos(e) * (R + 0.002), EYE.y + sin(e) * R, ez + cos(th) * cos(e) * (R + 0.002)]; out.push(strand([p, p.map((v, c) => v + dir[c] * 0.0028), p.map((v, c) => v + dir[c] * 0.005 + (c === 1 ? 0.0022 : 0))], 0.0008, 0.0006, I(0x17100e), 3, 3)); }
    }
    // Brow: thick at the nose, thin outside
    const angry = look.mouth === 'grim' ? 0.0045 : 0, y0 = her ? 0.0405 : 0.0375;
    out.push(...as(AREA.hair, onFace(F, level ? (fine ? 14 : 5) : 2, fine ? 3 : 1, (u, v) => { const t = u * 0.5 + 0.5, q = s > 0 ? t : 1 - t, w = (her ? 0.0024 : 0.0042) * (1 - 0.62 * q) * min(1, 0.45 + q * 5); return [s * (0.0125 + q * 0.0405), y0 - angry * (1 - q) + (her ? 0.0085 : 0.0055) * sin(PI * min(1, q * 0.92) * 0.85) + (v * 2 - 1) * w, 0.0016 + (fine ? sin(v * PI) * 0.0016 : 0.001)]; }, I('hair', her ? 0.8 : 0.72))));
    // Ear
    const ear = new THREE.Mesh(new THREE.SphereGeometry(1, fine ? 16 : 6, fine ? 12 : 5), I('skin', 0.95)); ear.scale.set(0.0085, her ? 0.027 : 0.031, 0.0185); ear.position.set(s * 0.1, 0, -0.01); ear.rotation.set(-0.16, s * -0.32, s * -0.12); out.push(...as(AREA.skin, ear));
    if (fine) { const e = (a) => [s * (0.1055 + 0.004 * sin(a)), 0.002 + cos(a) * (her ? 0.025 : 0.0285), -0.0125 - sin(a) * 0.0155]; out.push(...as(AREA.skin, [strand([-0.75, 0, 0.7, 1.5, 2.3, 2.8].map(e), 0.004, 0.0038, I('skin'), 14, 6, 0.8), strand([[s * 0.108, 0.013, -0.012], [s * 0.1095, 0.004, -0.019], [s * 0.108, -0.009, -0.015]], 0.003, 0.0025, I('skin', 0.9), 8, 5, 0.7)])); const hole = new THREE.Mesh(new THREE.SphereGeometry(0.005, 8, 6), I('skin', 0.42)); hole.position.set(s * 0.103, -0.002, -0.006); out.push(hole); }
    if (fine) { const h = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), I('skin', 0.34)); h.scale.set(0.0036, 0.0016, 0.0042); h.position.set(s * 0.0068, -0.0382, F.z(s * 0.0068, -0.0382) + 0.0012); out.push(h); }
  }
  // Mouth
  if (level) {
    const lip = I(her ? 0xb0484c : 0xa5604e), nu = fine ? 18 : 6, round = (u) => sqrt(max(0, 1 - u * u)), line = (u) => my + mood * u * u, up = her ? 0.0072 : 0.005, lo = her ? 0.0085 : 0.0068;
    out.push(...as(AREA.none, [
      onFace(F, nu, fine ? 4 : 1, (u, v) => [u * mw, line(u) + open * round(u) + v * up * round(u) * (1 - 0.28 * exp(-((u / 0.16) ** 2)) + 0.12 * exp(-(((abs(u) - 0.3) / 0.16) ** 2))), 0.0009 + 0.0024 * sin(PI * (0.25 + v * 0.75)) * round(u)], I(her ? 0xa03f45 : 0x93513f)),
      onFace(F, nu, fine ? 4 : 1, (u, v) => [u * mw * 0.97, line(u) - open * round(u) - (1 - v) * lo * round(u) ** 0.8, 0.0009 + 0.0034 * sin(PI * v * 0.78) * round(u)], lip),
      onFace(F, nu, 1, (u, v) => [u * mw * 0.99, line(u) + (v * 2 - 1) * (0.0008 + open * round(u)), open ? 0.0004 : 0.0027], I(0x2a1012)),
    ]));
    if (look.mouth === 'grin') out.push(onFace(F, nu, 1, (u, v) => [u * mw * 0.86, line(u * 0.86) + open * round(u) * (-0.4 + v * 1.35), 0.0008], I(0xf0ece4)));
    if (look.mouth === 'tongue') { const t = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), I(0xd9626c)); t.scale.set(0.0105, 0.016, 0.0055); t.position.set(0.003, my - 0.012, F.z(0, my - 0.01) + 0.0045); t.rotation.x = 0.15; out.push(t); }
  }
  // Marks worn on the skin
  const white = I(0xeef1f6);
  if (look.paint === 'zinc') out.push(onFace(F, fine ? 16 : 4, fine ? 6 : 2, (u, v) => [u * 0.0135, -0.03 + v * 0.026, 0.0008], white), ...[-1, 1].map((s) => onFace(F, fine ? 10 : 3, fine ? 4 : 1, (u, v) => [s * 0.052 + u * 0.017, -0.024 + (v - 0.5) * 0.013 * sqrt(max(0, 1 - u * u)), 0.0008], white)));
  if (look.paint === 'stripes') for (const s of [-1, 1]) for (const d of [0, 0.013]) out.push(onFace(F, fine ? 10 : 3, 1, (u, v) => [s * 0.053 + u * 0.018, -0.021 - d + (v - 0.5) * 0.0065 + abs(u) * 0.001, 0.0008], I('accent')));
  if (look.paint === 'freckles' && level) for (let i = 0; i < (fine ? 26 : 8); i++) { const a = i * 2.4, q = sqrt((i + 0.5) / 26), s = i % 2 ? 1 : -1, x = s * (0.034 + sin(a) * q * 0.022), y = -0.019 + cos(a) * q * 0.012; out.push(onFace(F, 1, 1, (u, v) => [x + u * 0.0011, y + (v - 0.5) * 0.0022, 0.0006], I('skin', 0.66))); }
  return out;
}

/** A tapering strand along points: hair, fingers, cords. w across, t thick; tip: how thin it ends (0 sharp .. 1 blunt). */
export function strand(points, w, t, m, n = 12, sides = 7, tip = 0.05, facing = [0, 0, 0]) {
  if (lean.on && n > 6) { n = Math.ceil(n * 0.6); sides = max(4, Math.ceil(sides * 0.7)); }
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), pos = [], idx = [], c = new THREE.Vector3(...facing), q = new THREE.Vector3(), d = new THREE.Vector3(), out = new THREE.Vector3(), side = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const k = i / n; curve.getPoint(k, q); curve.getTangent(k, d); out.copy(q).sub(c).addScaledVector(d, -out.copy(q).sub(c).dot(d)); if (out.lengthSq() < 1e-9) out.set(0, 0, 1); out.normalize(); side.crossVectors(d, out).normalize();
    const f = max(0.02, min(1, 0.62 + k * 2) * lerp(1, tip, tip > 0.5 ? ease(0.75, 1, k) : k ** 2.6)) * (i === n ? 0.35 : i === 0 ? 0.6 : 1);
    for (let j = 0; j < sides; j++) { const a = (j / sides) * 2 * PI, x = cos(a) * w * f, y = sin(a) * t * f; pos.push(q.x + side.x * x + out.x * y, q.y + side.y * x + out.y * y, q.z + side.z * x + out.z * y); }
  }
  const end = pos.length / 3; for (const k of [0, 1]) { curve.getPoint(k, q); pos.push(q.x, q.y, q.z); }
  for (let i = 0; i < n; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + ((j + 1) % sides); idx.push(a, b + sides, b, a, a + sides, b + sides); }
  for (let j = 0; j < sides; j++) { const b = (j + 1) % sides; idx.push(end, j, b, end + 1, n * sides + b, n * sides + j); }
  return sheet(pos, idx, m);
}

// ---- Hair
/** How low the hair grows at angle a: 0 is the middle of the forehead, PI the nape. */
const LINE = smoothRows([[0, 0.084], [0.35, 0.087], [0.8, 0.079], [1.12, 0.046], [1.32, -0.002], [1.5, -0.022], [1.68, -0.004], [1.9, -0.03], [2.3, -0.082], [PI, -0.092]]);
const flow = (a, y) => 0.5 + 0.5 * sin(a * 23 + y * 55 + 2.2 * sin(a * 5 + y * 20)) * sin(a * 9 - y * 31 + 1);
/** Hair as a skin over the skull: it dips under the skin at the hairline, so the edge is soft. thick(a, y, x, z) in metres. */
export function hairCap(look, m, level, thick, { covered = false, line = 0 } = {}) {
  const F = faceOf(look), at = (a, y) => {
    const [x, , z] = F.at(a, y), s = abs(a > PI ? a - 2 * PI : a), edge = ease(0, 0.013, y - LINE(min(PI, s))[1] - line) * (covered ? ease(0.05, 0.02, y) : 1), bare = F.skull(y), zz = s < 1.3 ? cos(a) * bare[2] + bare[3] : z;
    const t = lerp(s < 1.25 ? -0.024 : -0.009, thick(s, y, x, zz) * (level === 2 ? 0.82 + 0.36 * flow(a, y) : 1), edge), l = sqrt(x * x + (y * 0.95) ** 2 + zz * zz) || 1;
    return [x * (1 + t / l), y + (y * 0.95 * t) / l, zz * (1 + t / l)];
  };
  return as(AREA.hair, grid([8, 14, 44][level], [12, 24, 68][level], at, -0.115, 0.138, m, null, 0.4));
}
/** Beard: the same trick around the jaw. */
export function beardCap(look, m, level, thick, inside) {
  const F = faceOf(look), at = (a, y) => { const [x, , z] = F.at(a, y), k = inside(x, y, z), t = lerp(-0.006, thick * (level === 2 ? 0.8 + 0.4 * flow(a * 1.3, y) : 1), k), l = sqrt(x * x + z * z) || 1; return [x * (1 + t / l), y - t * 0.55 * ease(-0.09, -0.13, y), z * (1 + t / l)]; };
  return as(AREA.hair, grid([8, 12, 40][level], [12, 24, 66][level], at, -0.139, 0.0, m, null, 0.6));
}
