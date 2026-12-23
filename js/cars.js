// Parked cars: estate, SUV, pickup and van, with ski boxes or skis on the roof. Front looks along local +z.
import * as THREE from '../vendor/three.module.js';
import { hull, pillow } from './scenery.js';
import { METAL, SNOW, WOOD } from './surfaces.js';

const DARK = 0x15171d, GLASS = 0x1c2a38, STEEL = 0x8c97a8, WHITE = 0xf6faff;
const box = (w, h, d, x = 0, y = 0, z = 0, rx = 0) => new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;

/** hw half width, r wheel, axles, low sill, belt bottom of the windows, roof; body: outline from the back to the nose [z, y];
 *  cab: windows from [back low, back high, front high, front low]; pillars between side windows. */
const TYPES = {
  estate: { hw: 0.9, r: 0.33, axles: [-1.36, 1.38], low: 0.24, belt: 0.93, roof: 1.46, body: [[-2.2, 0.36], [-2.27, 0.62], [-2.2, 0.93], [0.98, 0.93], [1.9, 0.79], [2.18, 0.64], [2.22, 0.42], [2.1, 0.26]], cab: [-2.12, -1.72, 0.22, 1.02], pillars: [-1.12, -0.18] },
  suv: { hw: 0.96, r: 0.39, axles: [-1.4, 1.43], low: 0.36, belt: 1.12, roof: 1.76, body: [[-2.24, 0.5], [-2.32, 0.78], [-2.25, 1.12], [0.95, 1.12], [2.0, 1.02], [2.24, 0.88], [2.29, 0.56], [2.16, 0.38]], cab: [-2.2, -1.95, 0.32, 0.98], pillars: [-1.18, -0.2], rough: true },
  pickup: { hw: 0.98, r: 0.41, axles: [-1.62, 1.68], low: 0.4, belt: 1.16, roof: 1.8, body: [[-2.62, 0.55], [-2.64, 0.9], [-0.72, 0.9], [-0.72, 1.16], [1.16, 1.16], [2.28, 1.07], [2.52, 0.93], [2.56, 0.6], [2.42, 0.42]], cab: [-0.7, -0.56, 0.56, 1.2], pillars: [0.12], rough: true, bed: [-2.64, -0.74] },
  van: { hw: 0.97, r: 0.35, axles: [-1.5, 1.55], low: 0.28, belt: 1.12, roof: 2.02, body: [[-2.36, 0.42], [-2.42, 0.7], [-2.38, 1.12], [1.52, 1.12], [2.12, 0.98], [2.36, 0.78], [2.4, 0.46], [2.26, 0.3]], cab: [-2.35, -2.22, 0.86, 1.62], pillars: [-1.05, 0.2] },
};

/** Soft light over gentle bends, sharp edges where the metal really folds. */
function creased(geo, limit = 0.72) {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = g.attributes.normal, at = new Map(), faces = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const key = (i) => `${Math.round(p.getX(i) * 1e3)},${Math.round(p.getY(i) * 1e3)},${Math.round(p.getZ(i) * 1e3)}`;
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); const f = b.clone().cross(c); f.unit = f.clone().normalize(); faces.push(f);
    for (let k = 0; k < 3; k++) { const s = key(i + k); if (!at.has(s)) at.set(s, []); at.get(s).push(f); }
  }
  for (let i = 0; i < p.count; i++) { const own = faces[Math.floor(i / 3)]; a.set(0, 0, 0); for (const f of at.get(key(i))) if (f.unit.dot(own.unit) > limit) a.add(f); a.normalize(); n.setXYZ(i, a.x, a.y, a.z); }
  return g;
}
/** A side view [z, y] pulled across the car. */
function across(shape, width, bevel = 0, x = 0) {
  return new THREE.ExtrudeGeometry(shape, { depth: width - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 9 })
    .translate(0, 0, bevel - width / 2).rotateY(-Math.PI / 2).translate(x, 0, 0);
}
const outline = (points) => new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(z, y)));

/** Returns painted parts and windows separately. */
export function car(c) {
  const t = TYPES[c.type], { hw, r, axles, low, belt, roof, cab } = t, R = r + 0.075, paint = c.color, solid = [], glass = [], add = (g, color, kind = 0) => solid.push([g, color, kind]);
  const back = t.body[0][0], front = t.body.at(-1)[0], tail = Math.min(...t.body.map((p) => p[0])), nose = Math.max(...t.body.map((p) => p[0]));
  // Narrower towards the ends and towards the roof.
  const bend = (g) => {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const z = p.getZ(i), y = p.getY(i), e = Math.max(0, z > 0 ? (z - axles[1]) / (nose - axles[1]) : (axles[0] - z) / (axles[0] - tail)), up = Math.max(0, (y - belt) / (roof - belt)); p.setX(i, p.getX(i) * (1 - (z > 0 ? 0.12 : 0.05) * e * e) * (1 - 0.17 * up)); }
    return creased(g);
  };
  // Lower body with openings for the wheels
  const s = outline(t.body);
  for (const z of [axles[1], axles[0]]) { s.lineTo(z + R, low); s.lineTo(z + R, r); s.absarc(z, r, R, 0, Math.PI, false); s.lineTo(z - R, low); }
  s.closePath(); add(bend(across(s, hw * 2, 0.07)), paint);
  add(box(hw * 1.36, 0.42, front - back - 0.3, 0, low + 0.22, (front + back) / 2), DARK);
  // Windows: a core of dark glass, painted frames along the sides and a roof
  const y0 = belt - 0.05, h = roof - y0, bk = (k) => lerp(cab[0], cab[1], k), fr = (k) => lerp(cab[3], cab[2], k), gw = hw - 0.07;
  glass.push([bend(across(outline([[bk(0), y0], [bk(1), roof - 0.02], [fr(1), roof - 0.02], [fr(0), y0]]), gw * 2 - 0.04)), GLASS, 0]);
  for (const side of [-1, 1]) {
    const f = outline([[bk(0) - 0.01, y0], [bk(1) - 0.01, roof], [fr(1) + 0.01, roof], [fr(0) + 0.01, y0]]), edges = [null, ...t.pillars, null];
    for (let i = 0; i < edges.length - 1; i++) {
      if (c.type === 'van' && i === 0 && c.closed) continue; // a van for goods
      const L = (k) => (edges[i] === null ? bk(k) + 0.1 : edges[i] + 0.035), Q = (k) => (edges[i + 1] === null ? fr(k) - 0.09 : edges[i + 1] - 0.035);
      f.holes.push(new THREE.Path([[L(0.14), 0.14], [Q(0.14), 0.14], [Q(0.86), 0.86], [L(0.86), 0.86]].map(([z, k]) => new THREE.Vector2(z, y0 + k * h))));
    }
    add(bend(across(f, 0.06, 0, side * gw)), paint);
  }
  add(bend(across(outline([[bk(0.9) - 0.02, y0 + h * 0.9], [bk(1), roof + 0.03], [fr(1), roof + 0.03], [fr(0.9) + 0.03, y0 + h * 0.9]]), gw * 2 + 0.07, 0.03)), paint);
  // Sides
  const mid = (axles[0] + axles[1]) / 2, sill = axles[1] - axles[0] - R * 2;
  for (const k of [-1, 1]) {
    add(box(0.05, 0.13, sill, k * (hw - 0.01), low + 0.05, mid), t.rough ? DARK : paint);
    for (const z of axles) {
      if (t.rough) add(new THREE.TorusGeometry(R + 0.015, 0.045, 5, 14, Math.PI).rotateY(Math.PI / 2).translate(k * (hw - 0.01), r, z), DARK);
      const x = k * (hw - 0.13);
      add(new THREE.CylinderGeometry(r, r, 0.24, 22).rotateZ(Math.PI / 2).translate(x, r, z), 0x101115);
      add(new THREE.CylinderGeometry(r * 0.68, r * 0.68, 0.252, 18).rotateZ(Math.PI / 2).translate(x, r, z), STEEL, METAL);
      add(new THREE.CylinderGeometry(r * 0.57, r * 0.57, 0.256, 16).rotateZ(Math.PI / 2).translate(x, r, z), 0x1b1d23);
      for (let i = 0; i < 5; i++) add(box(0.268, r * 0.62, 0.05, 0, r * 0.31, 0).rotateX((i / 5) * Math.PI * 2 + 0.3).translate(x, r, z), STEEL, METAL);
    }
    const doors = [...t.pillars, Math.min(fr(0) - 0.12, axles[1] - R - 0.03)];
    for (const z of doors) if (z > axles[0] + R || z < axles[0] - R) add(box(0.012, belt - low - 0.2, 0.014, k * hw, (belt + low) / 2 + 0.06, z), DARK);
    for (const z of doors.slice(1)) add(box(0.03, 0.035, 0.17, k * (hw + 0.008), belt - 0.13, z - (z - doors[0] > 1 ? 0.8 : 0.72)), t.rough ? DARK : STEEL);
    add(box(0.2, 0.15, 0.1, k * (hw + 0.07), belt + 0.09, fr(0) - 0.24), t.rough ? DARK : paint);
    // Lights
    const ly = lerp(low, belt, 0.62);
    add(box(0.36, 0.13, 0.12, k * hw * 0.62, ly + 0.02, nose - 0.075), DARK); add(box(0.3, 0.085, 0.12, k * hw * 0.63, ly + 0.02, nose - 0.062), 0xe3ebf4);
    if (c.type === 'estate') add(box(0.36, 0.13, 0.1, k * hw * 0.66, ly + 0.05, tail + 0.055), 0xb01520); else add(box(0.13, 0.36, 0.1, k * hw * 0.83, belt - 0.24, tail + 0.05), 0xb01520);
  }
  // Nose and tail
  const gy = lerp(low, belt, 0.56);
  add(box(hw * 0.74, 0.17, 0.08, 0, gy, nose - 0.03), DARK); for (const i of [-1, 1]) add(box(hw * 0.7, 0.02, 0.09, 0, gy + i * 0.04, nose - 0.028), STEEL, METAL);
  add(box(hw * 1.5, 0.16, 0.12, 0, low + 0.12, nose - 0.06), t.rough ? DARK : paint); add(box(hw * 1.72, 0.17, 0.12, 0, low + 0.16, tail + 0.05), t.rough ? DARK : paint);
  add(box(0.52, 0.11, 0.03, 0, low + 0.13, nose + 0.005), 0xe4e8ee); add(box(0.52, 0.11, 0.03, 0, belt - 0.32, tail - 0.012), 0xe4e8ee);
  if (t.rough) add(box(hw * 0.9, 0.05, 0.1, 0, low + 0.02, nose - 0.05), STEEL, METAL);
  // Open back of the pickup with chests and snow in it
  if (t.bed) {
    const [a, b] = t.bed, L = b - a, m = (a + b) / 2, top = belt + 0.02, fl = 0.9;
    for (const k of [-1, 1]) { add(bend(box(0.09, top - fl + 0.05, L, k * (hw - 0.05), (top + fl) / 2 - 0.02, m).toNonIndexed()), paint); add(box(0.12, 0.03, L, k * (hw - 0.07), top + 0.015, m), DARK); }
    add(box(hw * 1.84, top - fl + 0.05, 0.08, 0, (top + fl) / 2 - 0.02, a + 0.05), paint); add(box(0.24, 0.05, 0.03, 0, top - 0.07, a), DARK);
    add(box(hw * 1.8, 0.02, L - 0.1, 0, fl + 0.012, m), 0x23252c);
    const chest = (x, z, w, H, d, color) => { add(box(w, H, d, x, fl + H / 2, z), color, color === 0x8a5a34 ? WOOD : 0); add(box(w + 0.03, 0.05, d + 0.03, x, fl + H, z), DARK); for (const e of [-0.3, 0.3]) add(box(0.05, H * 0.9, d + 0.025, x + w * e, fl + H / 2, z), STEEL, METAL); };
    chest(0, b - 0.32, 1.5, 0.44, 0.46, 0x2b3040); chest(-0.42, m - 0.28, 0.66, 0.36, 0.7, 0x8a5a34); add(pillow(0.7, 0.16, 0.9, c.x).translate(0.42, fl + 0.09, m - 0.3), WHITE, SNOW);
  }
  // Load on the roof
  const rz = (cab[1] + cab[2]) / 2, rl = cab[2] - cab[1], ry = roof + 0.03, half = gw * 0.8, bars = Math.min(0.62, rl * 0.36);
  if (c.load) for (const z of [-bars, bars]) { add(box(half * 2, 0.035, 0.06, 0, ry + 0.1, rz + z), STEEL, METAL); for (const k of [-1, 1]) add(box(0.06, 0.12, 0.09, k * half, ry + 0.05, rz + z), DARK); }
  if (c.load === 'box') {
    const y = ry + 0.085, z = rz + 0.05, w = 0.4, rows = (lift, g) => [[1.125, 0.002, 0.13, 0.131], [1.12, 0.12, 0.09, 0.17], [1.08, 0.2, 0.06, 0.2], [0.85, 0.33, 0.02, 0.29], [0.4, w, 0, 0.35], [-0.75, w, 0, 0.36], [-0.95, w * 0.93, 0.02, 0.33], [-1.02, w * 0.6, 0.08, 0.27], [-1.03, 0.002, 0.17, 0.171]].map(([a, b, c0, d]) => [a, b + g, c0 + lift, d]);
    const color = c.chest ?? 0x1b1e2a, light = color === 0x1b1e2a;
    add(hull(rows(0, 0), 20, 0.5).translate(-0.12, y, z), color); add(box(w * 2 + 0.012, 0.018, 1.6, -0.12, y + 0.14, z - 0.1), light ? 0x4b5162 : DARK);
    for (const k of [-bars, bars]) add(box(0.6, 0.07, 0.1, -0.12, ry + 0.12, rz + k), DARK);
    for (const k of [-0.5, 0.35]) add(box(0.03, 0.06, 0.1, -0.12 + w, y + 0.13, z + k), STEEL, METAL);
    add(box(0.012, 0.07, 0.55, -0.12 + w - 0.004, y + 0.22, z - 0.1), light ? 0xe4e8ee : 0xb01520);
    add(pillow(0.5, 0.07, 1.1, c.z).translate(-0.12, y + 0.37, z - 0.2), WHITE, SNOW);
  }
  if (c.load === 'skis') {
    [0xd8202f, 0x1f9bd8, 0xffc531, 0x32b06a].forEach((color, i) => { for (const e of [-0.055, 0.055]) { const x = (i - 1.5) * 0.29 + e, y = ry + 0.15; add(box(0.09, 0.025, 1.66, x, y, rz), color); add(box(0.09, 0.022, 0.2, x, y + 0.045, rz + 0.91, -0.48), color); add(box(0.06, 0.06, 0.26, x, y + 0.04, rz - 0.08), DARK); } });
    for (const z of [-bars, bars]) add(box(half * 1.86, 0.035, 0.05, 0, ry + 0.2, rz + z), DARK);
  }
  if (!c.load) add(pillow(half * 1.9, 0.13, rl * 0.94, c.x).translate(0, ry + 0.05, rz), WHITE, SNOW);
  if (!c.load || c.load === 'skis') { const [a, b] = [t.body.find((p) => p[1] === belt && p[0] > 0), t.body[t.body.findIndex((p) => p[1] === belt && p[0] > 0) + 1]]; add(pillow(hw * 1.5, 0.08, (b[0] - a[0]) * 0.72, c.z).rotateX(Math.atan2(a[1] - b[1], b[0] - a[0])).translate(0, (a[1] + b[1]) / 2 + 0.055, (a[0] + b[0]) / 2 + 0.04), WHITE, SNOW); }
  return { solid, glass };
}
