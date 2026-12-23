// Draws the village, huts, parking, signposts and chairlifts laid out in places.js and lifts.js.
import * as THREE from '../vendor/three.module.js';
import { getTerrainHeight, solids } from './world.js';
import { buildings, cars, lamps, benches, signposts, floods, tables, umbrellas, racks, bell, museum, flags, guns, STREET, PARKING } from './places.js';
import { lifts, HANG } from './lifts.js';
import { merge, addCullable } from './scenery.js';

const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const place = (parts, o) => parts.map(([g, c]) => [(g.index ? g.toNonIndexed() : g).rotateY(o.yaw).translate(o.x, o.y, o.z), c]);

/** Board with text; the canvas keeps the proportions of the board. */
export function textPlane(text, w, h, { bg = '#12142a', fg = '#ffffff', edge = null, glow = null, double = false } = {}) {
  const c = document.createElement('canvas');
  c.height = 128; c.width = Math.round((128 * w) / h);
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, c.width, 128);
  if (edge) { g.strokeStyle = edge; g.lineWidth = 8; g.strokeRect(6, 6, c.width - 12, 116); }
  g.font = '84px Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (glow) { g.shadowColor = glow; g.shadowBlur = 22; }
  g.fillStyle = fg;
  for (let i = 0; i < (glow ? 2 : 1); i++) g.fillText(text, c.width / 2, 68, c.width - 36);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, side: double ? THREE.DoubleSide : THREE.FrontSide }));
}

/** Alpine house, front facing local +z. Returns painted parts and lit windows separately. */
function house(b) {
  const { w, d, floors, wall, roof, h } = b, solid = [], glow = [];
  const base = 2.9, W = w / 2, D = d / 2, rise = w * 0.2;
  solid.push([box(w + 0.3, 1.0 + 2.5, d + 0.3, 0, -0.75, 0), 0x8b8f99]); // stone footing, reaches below a slope
  solid.push([box(w, h - 0.9, d, 0, (h + 0.9) / 2, 0), wall]);
  const tri = new THREE.Shape([new THREE.Vector2(-W, 0), new THREE.Vector2(W, 0), new THREE.Vector2(0, rise)]);
  solid.push([new THREE.ExtrudeGeometry(tri, { depth: d, bevelEnabled: false }).translate(0, h, -D), wall]);
  const angle = Math.atan2(rise, W), len = Math.hypot(rise, W) + 1.1;
  for (const s of [-1, 1]) {
    const slab = (t, y, l, dd, c) => solid.push([box(l, t, dd).rotateZ(-s * angle).translate(s * (len / 2) * Math.cos(angle), h + rise - (len / 2) * Math.sin(angle) + y, 0), c]);
    slab(0.25, 0.12, len, d + 2.4, roof);
    slab(0.38, 0.42, len - 0.25, d + 2.1, 0xf6faff);
  }
  solid.push([box(0.9, 2.2, 0.9, w * 0.22, h + rise * 0.7 + 0.6, -d * 0.2), 0x7d5a4a], [box(1.1, 0.3, 1.1, w * 0.22, h + rise * 0.7 + 1.8, -d * 0.2), 0xf6faff]);
  // Door
  solid.push([box(1.9, 2.5, 0.12, 0, 0.9 + 1.25, D + 0.05), 0x3a2417], [box(2.6, 0.18, 1.6, 0, 0.8, D + 0.8), 0x9a9ea8], [box(2.6, 0.4, 0.8, 0, 0.5, D + 1.7), 0x9a9ea8]);
  glow.push([box(0.6, 0.7, 0.14, 0, 0.9 + 1.7, D + 0.06), 0xffd98a]);
  const window_ = (x, y, z, turn) => {
    const t = (g) => (turn ? g.rotateY(Math.PI / 2) : g).translate(x, y, z);
    glow.push([t(box(1.15, 1.1, 0.1)), 0xffd98a]);
    solid.push([t(box(1.45, 0.14, 0.2, 0, 0.62, 0)), 0xf0ece2], [t(box(1.45, 0.14, 0.26, 0, -0.62, 0)), 0xf6faff], [t(box(0.08, 1.1, 0.14)), 0xf0ece2]);
    for (const s of [-1, 1]) solid.push([t(box(0.34, 1.2, 0.1, s * 0.8, 0, 0)), roof]);
  };
  const nx = Math.max(2, Math.floor(w / 3.4)), nz = Math.max(2, Math.floor(d / 4));
  for (let f = 0; f < floors; f++) {
    const y = 0.9 + f * base + 1.6;
    for (let i = 0; i < nx; i++) {
      const x = ((i + 0.5) / nx - 0.5) * w;
      if (f > 0 || Math.abs(x) > 2.1) window_(x, y, D + 0.02);
      window_(x, y, -D - 0.02);
    }
    for (let i = 0; i < nz; i++) for (const s of [-1, 1]) window_(s * (W + 0.02), y, ((i + 0.5) / nz - 0.5) * d, true);
    if (f > 0) { // balcony with railing
      const by = 0.9 + f * base + 0.1;
      solid.push([box(w * 0.94, 0.16, 1.3, 0, by, D + 0.65), 0x5c3a22], [box(w * 0.94, 0.12, 0.1, 0, by + 1, D + 1.25), 0x5c3a22]);
      for (let x = -w * 0.46; x <= w * 0.46; x += 0.55) solid.push([box(0.3, 0.9, 0.05, x, by + 0.5, D + 1.25), 0x7a4e2e]);
    }
  }
  return { solid, glow };
}

function car(c) {
  const p = [], long = 4.2, roofH = c.van ? 1.0 : 0.62;
  p.push([box(1.8, 0.62, long, 0, 0.68, 0), c.color]);
  p.push([box(1.6, roofH, c.van ? 3.1 : 2.1, 0, 0.98 + roofH / 2, c.van ? -0.35 : -0.2), 0x1b2430]);
  p.push([box(1.64, 0.12, c.van ? 3.0 : 1.7, 0, 1.0 + roofH, c.van ? -0.35 : -0.2), c.color], [box(1.55, 0.12, c.van ? 2.9 : 1.6, 0, 1.1 + roofH, c.van ? -0.35 : -0.2), 0xf6faff]);
  for (const x of [-0.85, 0.85]) for (const z of [-1.3, 1.35]) p.push([new THREE.CylinderGeometry(0.36, 0.36, 0.24, 8).rotateZ(Math.PI / 2).translate(x, 0.36, z), 0x15161c]);
  for (const x of [-0.6, 0.6]) p.push([box(0.36, 0.18, 0.06, x, 0.76, long / 2 + 0.01), 0xfff3c4], [box(0.34, 0.16, 0.06, x, 0.76, -long / 2 - 0.01), 0xd8202f]);
  p.push([box(1.7, 0.16, 0.12, 0, 0.42, long / 2), 0x30343f], [box(1.7, 0.16, 0.12, 0, 0.42, -long / 2), 0x30343f]);
  return p;
}

/** Thin strip lying on the snow, for road and parking. */
function ground(x0, x1, z0, z1, color, lift) {
  const nx = Math.ceil((x1 - x0) / 4), nz = Math.max(1, Math.ceil((z1 - z0) / 4));
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, getTerrainHeight(p.getX(i), p.getZ(i)) + lift);
  return [g, color];
}

class Rope extends THREE.Curve {
  constructor(lift) { super(); this.lift = lift; }
  getPoint(t, out = new THREE.Vector3()) { const p = this.lift.at(t * this.lift.loop); return out.set(p.x, p.y, p.z); }
}

export function buildPlaces(scene) {
  const painted = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), lit = new THREE.MeshBasicMaterial({ vertexColors: true });
  const add = (parts, mat, shadow = true) => {
    const m = new THREE.Mesh(merge(parts), mat);
    m.castShadow = shadow; m.receiveShadow = mat === painted;
    scene.add(m); return m;
  };
  // Everything within a map square becomes one mesh, hidden when far away.
  const batches = {}, CELL = 260;
  const batch = (o) => {
    const i = Math.round(o.x / CELL), j = Math.round(o.z / CELL);
    return (batches[i + ',' + j] ??= { solid: [], glow: [], x: i * CELL, z: j * CELL });
  };
  const put = (o, parts) => batch(o).solid.push(...place(parts, o));
  const show = (m, range = 600) => addCullable(scene, m, m.position.x, m.position.z, range);

  for (const b of buildings) {
    const h = house(b), t = batch(b);
    t.solid.push(...place(h.solid, b)); t.glow.push(...place(h.glow, b));
    if (!b.sign) continue;
    const w = Math.min(b.w * 0.86, b.sign.length * 0.95 + 1.6), sign = textPlane(b.sign, w, 1.5, { edge: b.neon, glow: b.neon });
    const out = b.d / 2 + (b.floors > 1 ? 1.42 : 0.35), y = 0.9 + (b.floors > 1 ? 3.6 : 3.5);
    sign.position.set(b.x + Math.sin(b.yaw) * out, b.y + y, b.z + Math.cos(b.yaw) * out);
    sign.rotation.y = b.yaw; show(sign);
  }
  for (const s of solids.filter((o) => o.booth)) put(s, [
    [box(3.2, 5, 4, 0, 1.4, 0), 0xd8b98a], [box(3.26, 1, 3, 0, 2.7, 0), 0x223047], [box(3.8, 0.25, 4.6, 0, 4, 0), 0x7b2d26], [box(3.6, 0.3, 4.4, 0, 4.25, 0), 0xf6faff],
  ]);
  for (const c of cars) put(c, car(c));
  for (const l of lamps) {
    const t = batch(l);
    t.solid.push(...place([[new THREE.CylinderGeometry(0.07, 0.11, 4.6, 6).translate(0, 2.1, 0), 0x23283a], [box(0.7, 0.12, 0.7, 0, 5, 0), 0x23283a], [box(0.6, 0.12, 0.6, 0, 5.12, 0), 0xf6faff]], { ...l, yaw: 0 }));
    t.glow.push(...place([[box(0.42, 0.55, 0.42, 0, 4.66, 0), 0xffe2a0]], { ...l, yaw: 0 }));
  }
  for (const f of floods) {
    put(f, [[new THREE.CylinderGeometry(0.09, 0.15, 8.6, 6).translate(0, 3.8, 0), 0x596b86], [box(1.5, 0.12, 0.12, 0, 8.05, 0.1), 0x596b86], [box(0.5, 0.42, 0.26, -0.5, 8, 0.2), 0x2a2f45], [box(0.5, 0.42, 0.26, 0.5, 8, 0.2), 0x2a2f45]]);
    batch(f).glow.push(...place([[box(0.4, 0.32, 0.04, -0.5, 8, 0.35), 0xfff0c8], [box(0.4, 0.32, 0.04, 0.5, 8, 0.35), 0xfff0c8]], f));
  }
  for (const b of benches) put(b, [
    [box(2, 0.1, 0.5, 0, 0.48, 0), 0x9c5a34], [box(2, 0.45, 0.08, 0, 0.8, -0.24), 0x9c5a34], [box(0.1, 0.8, 0.45, -0.8, 0.1, 0), 0x30343f], [box(0.1, 0.8, 0.45, 0.8, 0.1, 0), 0x30343f],
  ]);
  for (const t of tables) {
    const p = [[box(1.4, 0.09, 0.85, 0, 0.78, 0), 0xb97645], [box(0.12, 0.8, 0.6, -0.5, 0.38, 0), 0x5c3a22], [box(0.12, 0.8, 0.6, 0.5, 0.38, 0), 0x5c3a22]];
    for (const z of [-0.88, 0.88]) p.push([box(1.4, 0.08, 0.34, 0, 0.46, z), 0x9c5a34], [box(0.1, 0.46, 0.28, -0.5, 0.2, z), 0x5c3a22], [box(0.1, 0.46, 0.28, 0.5, 0.2, z), 0x5c3a22]);
    for (const x of [-0.35, 0.05, 0.4]) p.push([new THREE.CylinderGeometry(0.05, 0.045, 0.16, 6).translate(x, 0.9, x * 0.5), x > 0 ? 0xffc531 : 0xf4f4f4]);
    put(t, p);
  }
  for (const u of umbrellas) {
    const p = [[new THREE.CylinderGeometry(0.05, 0.05, 2.8, 5).translate(0, 1.3, 0), 0xe9edf5]];
    for (let i = 0; i < 8; i++) p.push([new THREE.ConeGeometry(1.75, 0.7, 1, 1, true, (i * Math.PI) / 4, Math.PI / 4).translate(0, 2.75, 0), i % 2 ? 0xf6faff : u.color]);
    put(u, p);
  }
  for (const r of racks) {
    const p = [[box(0.1, 0.1, 3.2, 0, 1, 0), 0x5c3a22], [box(0.1, 1.1, 0.1, 0, 0.5, -1.5), 0x5c3a22], [box(0.1, 1.1, 0.1, 0, 0.5, 1.5), 0x5c3a22]];
    [0xd8202f, 0x19b5e8, 0xffd21f, 0xff4f9a, 0x7ac943, 0x1c4fa8].forEach((c, i) => p.push([box(0.05, i % 3 === 2 ? 1.55 : 1.75, i % 3 === 2 ? 0.29 : 0.1).rotateZ(-0.16).translate(0.16, 0.85, -1.2 + i * 0.48), c]));
    put(r, p);
  }
  for (const g of guns) put(g, [
    [new THREE.CylinderGeometry(0.1, 0.14, 1.7, 6).translate(0, 0.75, 0), 0x30343f], [box(1.3, 0.14, 0.14, 0, 0.08, 0), 0x30343f], [box(0.14, 0.14, 1.3, 0, 0.08, 0), 0x30343f],
    [new THREE.CylinderGeometry(0.5, 0.42, 1.1, 10).rotateX(1.25).translate(0, 2, 0.1), 0xffc531], [new THREE.CylinderGeometry(0.4, 0.4, 0.1, 10).rotateX(1.25).translate(0, 2.18, 0.63), 0x2a2f45], [box(0.5, 0.5, 0.45, 0.5, 1.4, 0), 0x1c4fa8],
  ]);
  for (const [i, f] of flags.entries()) put(f, [
    [new THREE.CylinderGeometry(0.06, 0.09, 9, 6).translate(0, 4.4, 0), 0xe9edf5],
    ...[0, 1, 2].map((k) => [box(1.9, 0.42, 0.04, 1, 8.5 - k * 0.42, 0), [[0xd8202f, 0xffffff, 0x1c4fa8], [0x1f7a4a, 0xffffff, 0xd8202f], [0xd8202f, 0xffffff, 0xd8202f], [0x19b5e8, 0xffffff, 0xf0a020]][i][k]]),
  ]);
  { // peace bell on four posts, on a round stone step
    const p = [[new THREE.CylinderGeometry(5, 5.4, 1, 16).translate(0, -0.2, 0), 0x9a9ea8], [box(6.2, 0.4, 6.2, 0, 7.8, 0), 0x596078], [new THREE.ConeGeometry(4.6, 1.8, 4).rotateY(Math.PI / 4).translate(0, 8.9, 0), 0xf6faff]];
    for (const x of [-2.6, 2.6]) for (const z of [-2.6, 2.6]) p.push([box(0.4, 7.6, 0.4, x, 4, z), 0x596078]);
    p.push([new THREE.CylinderGeometry(0.55, 0.9, 0.5, 12).translate(0, 6.3, 0), 0xb8862d], [new THREE.CylinderGeometry(0.9, 1.15, 1.5, 12).translate(0, 5.3, 0), 0xc9962f], [new THREE.CylinderGeometry(1.15, 1.6, 0.6, 12).translate(0, 4.25, 0), 0xb8862d], [new THREE.IcosahedronGeometry(0.28, 0).translate(0, 3.8, 0), 0x30343f], [box(0.2, 1.2, 0.2, 0, 7.1, 0), 0x30343f]);
    put(bell, p);
  }
  { // museum: raw concrete sinking into the snow, with a big window
    put(museum, [[box(18, 7, 12, 0, 1.5, 0), 0xa8acb4], [box(20, 0.6, 14, 0, 5.2, 0.6), 0x8b8f99], [box(19, 0.5, 12, 0, 5.7, -0.4), 0xf6faff], [box(5, 5.4, 5, 5.5, 2.3, 6), 0x9a9ea8], [box(5.4, 0.4, 5.4, 5.5, 5.1, 6), 0xf6faff], [box(2, 2.6, 0.2, -5, 1.4, 6.05), 0x2a2f45]]);
    batch(museum).glow.push(...place([[box(4.2, 3, 0.1, 5.5, 2.8, 8.52), 0x9fd8ff]], museum));
    const s = textPlane('MUZEJ PLANINE', 7, 0.9, { bg: '#6d717a' });
    s.position.set(museum.x + Math.sin(museum.yaw) * 6.08 - Math.cos(museum.yaw) * 2.2, museum.y + 3.8, museum.z + Math.cos(museum.yaw) * 6.08 + Math.sin(museum.yaw) * 2.2); s.rotation.y = museum.yaw; show(s);
  }
  for (const t of Object.values(batches)) {
    const m = new THREE.Mesh(merge(t.solid), painted); m.castShadow = m.receiveShadow = true;
    addCullable(scene, m, t.x, t.z, 1300);
    if (t.glow.length) addCullable(scene, new THREE.Mesh(merge(t.glow), lit), t.x, t.z, 900);
  }

  const road = [ground(STREET.x0, STREET.x1, STREET.z - STREET.half, STREET.z + STREET.half, 0x8791a3, 0.06), ground(PARKING.x0, PARKING.x1, PARKING.z0, PARKING.z1, 0x7d8798, 0.06), ground(PARKING.x0 + 36, PARKING.x0 + 46, PARKING.z1, STREET.z - STREET.half, 0x8791a3, 0.06)];
  for (let i = 0; i <= 9; i++) for (const [a, b] of [[1411, 1422], [1437, 1449]]) road.push(ground(PARKING.x0 + 3.9 + i * 8.2, PARKING.x0 + 4.1 + i * 8.2, a, b, 0xf2f5fa, 0.1));
  add(road, painted, false);
  const p = textPlane('P', 1.6, 1.6, { bg: '#1557ff', edge: '#ffffff', double: true });
  p.position.set(PARKING.x0 - 1, getTerrainHeight(PARKING.x0 - 1, 1452) + 3, 1452); scene.add(p);
  add([[new THREE.CylinderGeometry(0.06, 0.06, 3, 5).translate(PARKING.x0 - 1, p.position.y - 1.5, 1452.08), 0x596078]], painted);

  for (const s of signposts) {
    const pole = new THREE.Mesh(merge([[new THREE.CylinderGeometry(0.1, 0.14, 6, 6).translate(0, 2.6, 0), 0x6b4529]]), painted);
    pole.position.set(s.x, s.y, s.z); pole.castShadow = true; show(pole);
    s.boards.forEach(([text, color, yaw], i) => {
      // The board lies along its direction, with an arrow at the far end on both faces.
      const w = 0.58 * text.length + 1.4, dark = '#' + color.toString(16).padStart(6, '0');
      for (const face of [-1, 1]) {
        const b = textPlane(face > 0 ? `${text} ›` : `‹ ${text}`, w, 0.9, { bg: dark, edge: '#ffffff' });
        b.rotation.y = yaw + face * -Math.PI / 2;
        const n = { x: Math.sin(b.rotation.y) * 0.13, z: Math.cos(b.rotation.y) * 0.13 };
        b.position.set(s.x + Math.sin(yaw) * w * 0.4 + n.x, s.y + 4.9 - i * 0.98, s.z + Math.cos(yaw) * w * 0.4 + n.z);
        show(b, 260);
      }
    });
  }
  const chairs = lifts.map((l) => buildLift(scene, l, add, painted));
  return { update(cam) { for (const c of chairs) c(cam); } };
}

function buildLift(scene, lift, add, painted) {
  const parts = [], steel = 0x596b86;
  for (const p of lift.pylons) {
    if (p.station) continue;
    const h = p.y - p.base, o = { x: p.x, y: p.base, z: p.z, yaw: lift.yaw };
    parts.push(...place([
      [new THREE.CylinderGeometry(0.24, 0.42, h + 1, 7).translate(0, h / 2 - 0.5, 0), steel], [box(6.4, 0.3, 0.4, 0, h + 0.25, 0), steel],
      [box(0.3, 0.3, 2.2, 2.6, h + 0.06, 0), 0x2a2f45], [box(0.3, 0.3, 2.2, -2.6, h + 0.06, 0), 0x2a2f45], [box(6.4, 0.1, 0.5, 0, h + 0.45, 0), 0xf6faff],
    ], o));
  }
  for (const t of [0, lift.L]) {
    const c = lift.point(t), y = lift.ground(t), o = { x: c.x, y, z: c.z, yaw: lift.yaw };
    const legs = []; for (const x of [-6.2, 6.2]) for (const z of [-4, 4]) legs.push([box(0.45, 8, 0.45, x, 2.6, z), 0x2a2f45]);
    parts.push(...place([...legs,
      [box(14, 0.4, 10.5, 0, 6.6, 0), 0xd8202f], [box(13.6, 0.4, 10.1, 0, 6.95, 0), 0xf6faff],
      [new THREE.CylinderGeometry(2.6, 2.6, 0.22, 18).translate(0, 4.5, 0), 0xffc531], [new THREE.CylinderGeometry(0.35, 0.35, 2.2, 8).translate(0, 5.5, 0), 0x2a2f45],
    ], o));
    const end = t ? 1 : -1; // name faces away from the line at both ends, and towards it too
    for (const face of [1, -1]) {
      const sign = textPlane(lift.kind === 'gondola' ? `GONDOLA ${lift.name}` : `ŽIČARA ${lift.name}`, 11, 1.2, { bg: '#d8202f', edge: '#ffffff' }), s = lift.point(t + face * end * 5.35);
      sign.position.set(s.x, y + 6.7, s.z); sign.rotation.y = lift.yaw + (face * end > 0 ? 0 : Math.PI); addCullable(scene, sign, s.x, s.z, 600);
    }
  }
  const line = add(parts, painted);
  const rope = new THREE.Mesh(new THREE.TubeGeometry(new Rope(lift), Math.round(lift.loop / 7), 0.045, 3, true), new THREE.MeshBasicMaterial({ color: 0x1b2030 }));
  scene.add(rope);

  // Chair: grip at the origin, hanger behind the riders, seat HANG metres down, facing +z.
  const s = -HANG, geo = merge(lift.kind === 'gondola' ? [
    [box(0.14, 0.2, 0.5), 0x2a2f45], [box(0.1, 1.7, 0.1, 0, -0.85, 0), steel],
    [box(2, 0.14, 1.9, 0, -1.75, 0.1), 0xd8202f], [box(1.8, 0.1, 1.7, 0, -1.63, 0.1), 0xf6faff], [box(2, 0.1, 1.9, 0, s - 0.5, 0.1), 0x2a2f45],
    ...[-0.95, 0.95].flatMap((x) => [[box(0.08, 0.75, 1.9, x, s - 0.15, 0.1), 0xd8202f], [box(0.08, 1.9, 0.1, x, s + 0.8, -0.8), 0xd8202f], [box(0.08, 1.9, 0.1, x, s + 0.8, 1), 0xd8202f]]),
    [box(2, 0.75, 0.08, 0, s - 0.15, -0.82), 0xffffff], [box(2, 0.5, 0.08, 0, s - 0.25, 1.02), 0xffffff], [box(1.8, 0.1, 0.5, 0, s - 0.06, -0.1), 0x1c4fa8],
  ] : [
    [box(0.14, 0.2, 0.5), 0x2a2f45], [box(0.09, HANG - 0.5, 0.09, 0, -(HANG - 0.5) / 2, -0.32), steel], [box(1.9, 0.09, 0.09, 0, s + 0.6, -0.32), steel],
    [box(1.9, 0.1, 0.55, 0, s - 0.06, 0), 0x1c4fa8], [box(1.9, 0.55, 0.08, 0, s + 0.35, -0.28), 0x1c4fa8],
    [box(0.07, 0.07, 0.75, -0.95, s + 0.35, 0.02), 0xffc531], [box(0.07, 0.07, 0.75, 0.95, s + 0.35, 0.02), 0xffc531],
  ]);
  const chairs = new THREE.InstancedMesh(geo, painted, lift.count);
  chairs.frustumCulled = false; scene.add(chairs);
  const M = new THREE.Matrix4(), at = {};
  // Only chairs near the camera are drawn.
  const mid = lift.point(lift.L / 2);
  return (cam) => {
    const near = rope.visible = line.visible = Math.hypot(mid.x - cam.x, mid.z - cam.z) < lift.L / 2 + 1500;
    if (!near) { chairs.visible = false; return; }
    let n = 0;
    for (let i = 0; i < lift.count; i++) {
      lift.at(lift.chair(i), at);
      if (Math.abs(at.x - cam.x) + Math.abs(at.z - cam.z) > 1100) continue;
      M.makeRotationY(at.yaw).setPosition(at.x, at.y, at.z);
      chairs.setMatrixAt(n++, M);
    }
    chairs.count = n; chairs.visible = n > 0;
    chairs.instanceMatrix.needsUpdate = true;
  };
}
