// Draws the village, huts, parking, signposts and chairlifts laid out in places.js and lifts.js.
import * as THREE from '../vendor/three.module.js';
import { getTerrainHeight, solids } from './world.js';
import { buildings, cars, lamps, benches, signposts, floods, tables, umbrellas, racks, bell, museum, flags, guns, STREET, PARKING } from './places.js';
import { lifts, HANG, liftWord, onSeat, crowdOn } from './lifts.js';
import { car } from './cars.js';
import { lean } from './sculpt.js';
import { booth, cabin, chair, dragPylon, dragStation, hanger, pylon, station } from './liftmodels.js';
import { shopfront } from './shopfront.js';
import { merge, addCullable, pillow } from './scenery.js';
import { still, stills, sendFirst } from './fast.js';
import { painted as paint, glow as lit, WOOD, ROAD, PLASTER, SNOW, kindOf } from './surfaces.js';

const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const place = (parts, o) => parts.map(([g, c, k]) => [(g.index ? g.toNonIndexed() : g).rotateY(o.yaw).translate(o.x, o.y, o.z), c, k]);

/** Board with text; the canvas keeps the proportions of the board. */
export function textPlane(text, w, h, { bg = '#12142a', fg = '#ffffff', edge = null, glow = null, double = false, raw = false } = {}) {
  const c = document.createElement('canvas');
  c.height = 128; c.width = Math.round((128 * w) / h);
  const g = c.getContext('2d'); g.raw = raw; // raw: what people wrote themselves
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
export function house(b) {
  const { w, d, floors, wall, roof, h } = b, solid = [], glow = [];
  const skin = b.skin ?? (kindOf(wall) === WOOD ? WOOD : PLASTER), base = 2.9, W = w / 2, D = d / 2, rise = w * 0.2;
  solid.push([box(w + 0.3, 1.0 + 2.5, d + 0.3, 0, -0.75, 0), 0x8b8f99]); // stone footing, reaches below a slope
  solid.push([box(w, h - 0.9, d, 0, (h + 0.9) / 2, 0), wall, skin]);
  const tri = new THREE.Shape([new THREE.Vector2(-W, 0), new THREE.Vector2(W, 0), new THREE.Vector2(0, rise)]);
  solid.push([new THREE.ExtrudeGeometry(tri, { depth: d, bevelEnabled: false }).translate(0, h, -D), wall, skin]);
  const angle = Math.atan2(rise, W), len = Math.hypot(rise, W) + 1.1;
  for (const s of [-1, 1]) {
    const slab = (t, y, l, dd, c, k) => solid.push([(c === 0xf6faff ? pillow(l, t, dd, b.x + s) : box(l, t, dd)).rotateZ(-s * angle).translate(s * (len / 2) * Math.cos(angle), h + rise - (len / 2) * Math.sin(angle) + y, 0), c, k]);
    slab(0.25, 0.12, len, d + 2.4, roof, WOOD);
    slab(0.5, 0.46, len - 0.25, d + 2.1, 0xf6faff);
  }
  solid.push([box(0.9, 2.2, 0.9, w * 0.22, h + rise * 0.7 + 0.6, -d * 0.2), 0x7d5a4a], [pillow(1.15, 0.36, 1.15).translate(w * 0.22, h + rise * 0.7 + 1.8, -d * 0.2), 0xf6faff]);
  for (const s of [-1, 1]) { const n = Math.floor(d / 0.9); for (let i = 0; i < n; i++) { const l = 0.18 + 0.5 * Math.abs(Math.sin(i * 7.3 + b.x + s)) ** 3; solid.push([new THREE.ConeGeometry(0.045, l, 5).rotateX(Math.PI).translate(s * (len * Math.cos(angle) - 0.04), h + rise - len * Math.sin(angle) - l / 2 + 0.05, (i / n - 0.5) * (d + 2)), 0xcfe4f7, 0]); } } // icicles
  // Door
  solid.push([box(1.9, 2.5, 0.12, 0, 0.9 + 1.25, D + 0.05), 0x3a2417], [box(2.6, 1.9, 1.6, 0, -0.06, D + 0.8), 0x9a9ea8], [box(2.6, 1.7, 0.5, 0, -0.12, D + 1.8), 0x9a9ea8]);
  // Snow lies against the walls, along the ground as it really runs there.
  const on = (x, z) => getTerrainHeight(b.x + x * Math.cos(b.yaw) + z * Math.sin(b.yaw), b.z - x * Math.sin(b.yaw) + z * Math.cos(b.yaw)) - b.y, drift = (x, z, l, turn, n) => solid.push([(turn ? pillow(1.3, 0.62, l, n) : pillow(l, 0.62, 1.3, n)).translate(x, on(x, z) - 0.02, z), 0xf6faff, SNOW]);
  for (let i = 0; i < 4; i++) { const k = (i + 0.5) / 4 - 0.5; drift(k * w, -D - 0.25, w / 4 + 0.7, false, i); for (const s of [-1, 1]) drift(s * (W + 0.25), k * d, d / 4 + 0.7, true, i + 5 * s); }
  if (!b.sign) for (const s of [-1, 1]) drift(s * (W + 1.5) / 2, D + 0.2, W - 1.4, false, 9 * s);
  glow.push([box(0.6, 0.7, 0.14, 0, 0.9 + 1.7, D + 0.06), 0xffd98a, 1]);
  const window_ = (x, y, z, turn) => {
    const t = (g) => (turn ? g.rotateY(Math.PI / 2) : g).translate(x, y, z);
    glow.push([t(box(1.15, 1.1, 0.1)), 0xffc878, 0.98 * Math.abs(Math.sin(x * 12.9 + y * 7.7 + z * 3.3 + b.x) * 437.5 % 1)]);
    solid.push([t(box(1.45, 0.14, 0.2, 0, 0.62, 0)), 0xf0ece2], [t(box(1.45, 0.14, 0.26, 0, -0.62, 0)), 0xf6faff], [t(box(0.08, 1.1, 0.14)), 0xf0ece2]);
    for (const s of [-1, 1]) solid.push([t(box(0.34, 1.2, 0.1, s * 0.8, 0, 0)), roof, WOOD]);
  };
  const nx = Math.max(2, Math.floor(w / 3.4)), nz = Math.max(2, Math.floor(d / 4));
  for (let f = 0; f < floors; f++) {
    const y = 0.9 + f * base + 1.6;
    for (let i = 0; i < nx; i++) {
      const x = ((i + 0.5) / nx - 0.5) * w;
      if (f > 0 || (Math.abs(x) > 2.1 && !b.sign)) window_(x, y, D + 0.02);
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

/** Thin strip lying on the snow, for road and parking. */
function ground(x0, x1, z0, z1, color, lift) {
  const nx = Math.ceil((x1 - x0) / 4), nz = Math.max(1, Math.ceil((z1 - z0) / 4));
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, getTerrainHeight(p.getX(i), p.getZ(i)) + lift);
  return [g, color, color === 0xf2f5fa ? 0 : ROAD];
}

class Rope extends THREE.Curve {
  constructor(lift) { super(); this.lift = lift; }
  getPoint(t, out = new THREE.Vector3()) { const p = this.lift.at(t * this.lift.loop); return out.set(p.x, p.y, p.z); }
}

export function buildPlaces(scene) {
  const painted = paint();
  const add = (parts, mat, shadow = true) => {
    const m = new THREE.Mesh(merge(parts), mat);
    if (shadow) still(m); m.receiveShadow = mat !== lit;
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
  for (const s of solids.filter((o) => o.booth)) { const m = booth(s); put(s, m.solid); batch(s).glow.push(...place(m.glass, s)); }
  for (const c of cars) { const m = car(c); put(c, m.solid); batch(c).glow.push(...place(m.glass, c)); }
  for (const l of lamps) {
    const t = batch(l);
    t.solid.push(...place([[new THREE.CylinderGeometry(0.07, 0.11, 4.6, 6).translate(0, 2.1, 0), 0x23283a], [box(0.7, 0.12, 0.7, 0, 5, 0), 0x23283a], [box(0.6, 0.12, 0.6, 0, 5.12, 0), 0xf6faff]], { ...l, yaw: 0 }));
    t.glow.push(...place([[box(0.42, 0.55, 0.42, 0, 4.66, 0), 0xffe2a0, 1]], { ...l, yaw: 0 }));
  }
  for (const f of floods) {
    put(f, [[new THREE.CylinderGeometry(0.09, 0.15, 8.6, 6).translate(0, 3.8, 0), 0x596b86], [box(1.5, 0.12, 0.12, 0, 8.05, 0.1), 0x596b86], [box(0.5, 0.42, 0.26, -0.5, 8, 0.2), 0x2a2f45], [box(0.5, 0.42, 0.26, 0.5, 8, 0.2), 0x2a2f45]]);
    batch(f).glow.push(...place([[box(0.4, 0.32, 0.04, -0.5, 8, 0.35), 0xfff0c8, 1], [box(0.4, 0.32, 0.04, 0.5, 8, 0.35), 0xfff0c8, 1]], f));
  }
  for (const b of benches) put(b, [
    [box(2, 0.08, 0.4, 0, 0.38, -0.05), 0x9c5a34], [box(2, 0.42, 0.06, 0, 0.72, -0.25), 0x9c5a34], [box(0.08, 0.5, 0.05, -0.8, 0.6, -0.29), 0x30343f], [box(0.08, 0.5, 0.05, 0.8, 0.6, -0.29), 0x30343f], [box(0.1, 0.7, 0.36, -0.8, 0, -0.05), 0x30343f], [box(0.1, 0.7, 0.36, 0.8, 0, -0.05), 0x30343f],
  ]);
  for (const t of tables) {
    const p = [[box(1.4, 0.09, 0.85, 0, 0.78, 0), 0xb97645], [box(0.12, 0.8, 0.6, -0.5, 0.38, 0), 0x5c3a22], [box(0.12, 0.8, 0.6, 0.5, 0.38, 0), 0x5c3a22]];
    for (const z of [-0.88, 0.88]) p.push([box(1.4, 0.07, 0.34, 0, 0.385, z), 0x9c5a34], [box(0.1, 0.5, 0.28, -0.5, 0.1, z), 0x5c3a22], [box(0.1, 0.5, 0.28, 0.5, 0.1, z), 0x5c3a22]);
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
    put(museum, [[box(18, 7, 12, 0, 1.5, 0), 0xa8acb4, PLASTER], [box(20, 0.6, 14, 0, 5.2, 0.6), 0x8b8f99], [box(19, 0.5, 12, 0, 5.7, -0.4), 0xf6faff], [box(5, 5.4, 5, 5.5, 2.3, 6), 0x9a9ea8], [box(5.4, 0.4, 5.4, 5.5, 5.1, 6), 0xf6faff], [box(2, 2.6, 0.2, -5, 1.4, 6.05), 0x2a2f45]]);
    batch(museum).glow.push(...place([[box(4.2, 3, 0.1, 5.5, 2.8, 8.52), 0x9fd8ff, 0.8]], museum));
    const s = textPlane('MUZEJ PLANINE', 7, 0.9, { bg: '#6d717a' });
    s.position.set(museum.x + Math.sin(museum.yaw) * 6.08 - Math.cos(museum.yaw) * 2.2, museum.y + 3.8, museum.z + Math.cos(museum.yaw) * 6.08 + Math.sin(museum.yaw) * 2.2); s.rotation.y = museum.yaw; show(s);
  }
  for (const t of Object.values(batches)) {
    const m = new THREE.Mesh(merge(t.solid), painted); m.castShadow = m.receiveShadow = true;
    addCullable(scene, m, t.x, t.z, 1300);
    if (t.glow.length) addCullable(scene, new THREE.Mesh(merge(t.glow), lit), t.x, t.z, 900);
  }

  const road = [ground(STREET.x0, STREET.x1, STREET.z - STREET.half, STREET.z + STREET.half, 0x8791a3, -0.01), ground(PARKING.x0, PARKING.x1, PARKING.z0, PARKING.z1, 0x7d8798, -0.01), ground(PARKING.x0 + 36, PARKING.x0 + 46, PARKING.z1, STREET.z - STREET.half, 0x8791a3, -0.01)];
  for (let i = 0; i <= 9; i++) for (const [a, b] of [[1411, 1422], [1437, 1449]]) road.push(ground(PARKING.x0 + 3.9 + i * 8.2, PARKING.x0 + 4.1 + i * 8.2, a, b, 0xf2f5fa, 0.005));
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
  // Shop fronts have many small things, so each is drawn only from nearby.
  const fronts = buildings.filter((b) => b.sign).map((b) => {
    const f = shopfront(b), g = new THREE.Group(), body = new THREE.Mesh(merge(place(f.solid, b)), painted); body.receiveShadow = true;
    g.add(body, new THREE.Mesh(merge(place(f.glow, b)), lit)); g.userData.at = b; scene.add(g); return g;
  });
  return { update(cam) { for (const c of chairs) c(cam); const far = lean.on ? 90 : 170; for (const g of fronts) { g.visible = Math.hypot(g.userData.at.x - cam.x, g.userData.at.z - cam.z) < far; if (lean.on) stills.delete(g.children[0]); else stills.add(g.children[0]); } } };
}

const PANES = new THREE.MeshStandardMaterial({ color: 0x9fc4d8, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false });
/** Cuts the plain line into the same squares as the fine one. */
function splitFar(line, fine) {
  const g = line.geometry, p = g.attributes.position, names = ['position', 'normal', 'color', 'kind'], sets = fine.map(() => []), cell = (x, z) => fine.findIndex((m) => Math.abs(m.userData.at.x - x) <= 210 && Math.abs(m.userData.at.z - z) <= 210);
  for (let i = 0; i < p.count; i += 3) { let c = cell((p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3); if (c < 0) c = 0; sets[c].push(i, i + 1, i + 2); }
  fine.forEach((m, c) => {
    const o = new THREE.BufferGeometry(); for (const k of names) { const a = g.attributes[k], n = a.itemSize, v = new Float32Array(sets[c].length * n); sets[c].forEach((i, j) => { for (let q = 0; q < n; q++) v[j * n + q] = a.array[i * n + q]; }); o.setAttribute(k, new THREE.BufferAttribute(v, n)); }
    m.userData.plain = new THREE.Mesh(o, line.material); line.parent.add(m.userData.plain);
  });
  line.removeFromParent(); g.dispose();
}

/** The moving part of a drag lift: drum, stick and bar, pulled down to whoever is on it, otherwise hanging high. */
function hangers(scene, lift, painted, rope, lamps, fine) {
  const mid = lift.point(lift.L / 2), parts = Object.entries(hanger(lift.kind)).map(([k, p]) => { const m = new THREE.InstancedMesh(merge(p), painted, lift.count); m.name = k; m.frustumCulled = false; m.castShadow = true; scene.add(m); return m; });
  const [drum, stick, end] = parts, M = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), top = new THREE.Vector3(), low = new THREE.Vector3(), at = {};
  return (cam) => {
    const near = rope.visible = Math.hypot(mid.x - cam.x, mid.z - cam.z) < lift.L / 2 + 900; lamps.visible = near;
    for (const m of fine) { const d = near && Math.hypot(m.userData.at.x - cam.x, m.userData.at.z - cam.z) < (lean.on ? 230 : 400); m.visible = d; if (m.userData.plain) m.userData.plain.visible = near && !d; }
    let n = 0;
    if (near) for (const i of lift.chairsNear(cam.x, cam.z, lean.on ? 260 : 420)) {
      const s = ((lift.chair(i) % lift.loop) + lift.loop) % lift.loop; lift.at(s, at); top.set(at.x, at.y - 0.95, at.z);
      const pulled = s > 4 && s < lift.L - 3 && (crowdOn(lift.no, i) ? s > 6 && s < lift.L - 5 : false) || lift.taken?.has(i) && s > 5 && s < lift.L - 3;
      if (pulled) { onSeat(lift, at, 0, low); low.y += lift.kind === 'tbar' ? 0.72 : 0.66; low.x -= Math.sin(at.yaw) * 0.17; low.z -= Math.cos(at.yaw) * 0.17; } else low.copy(top).y -= 1.05;
      Y.subVectors(top, low); const l = Y.length(); Y.divideScalar(l); X.set(Math.cos(at.yaw), 0, -Math.sin(at.yaw)); Z.crossVectors(X, Y).normalize();
      drum.setMatrixAt(n, M.makeRotationY(at.yaw).setPosition(at.x, at.y, at.z)); end.setMatrixAt(n, M.makeBasis(X, Y, Z).setPosition(low)); Y.multiplyScalar(l); stick.setMatrixAt(n++, M.makeBasis(X, Y, Z).setPosition(low));
    }
    for (const m of parts) { m.count = n; m.visible = n > 0; m.castShadow = !lean.on; if (n) sendFirst(m.instanceMatrix, n); }
  };
}
function buildLift(scene, lift, add, painted) {
  const { drag } = lift, gondola = lift.kind === 'gondola', far = [], glow = [], put = (list, o) => { const i = Math.floor(o.x / 420), j = Math.floor(o.z / 420), k = i + ',' + j; (cells[k] ??= { x: (i + 0.5) * 420, z: (j + 0.5) * 420, parts: [] }).parts.push(...place(list, o)); }, cells = {};
  lift.pylons.forEach((p, i) => {
    if (p.station) return;
    const h = p.y - p.base, o = { x: p.x, y: p.base, z: p.z, yaw: lift.yaw };
    put((drag ? dragPylon : pylon)(h, i), o);
    if (drag) far.push(...place([[new THREE.CylinderGeometry(0.13, 0.2, h + 0.5, 6).translate(0, h / 2, 0), 0x8c97a8], [box(3.5, 0.13, 0.16, 0, h + 0.42, 0), 0x596b86]], o));
    else far.push(...place([[new THREE.CylinderGeometry(0.27, 0.42, h + 1, 6).translate(0, h / 2, 0), 0x8c97a8], [box(6.4, 0.3, 0.4, 0, h + 0.62, 0), 0x596b86], [box(0.4, 0.3, 3, 2.75, h - 0.25, 0), 0x2a2f45], [box(0.4, 0.3, 3, -2.75, h - 0.25, 0), 0x2a2f45]], o));
  });
  for (const t of [0, lift.L]) {
    const c = lift.point(t), y = lift.ground(t), o = { x: c.x, y, z: c.z, yaw: lift.yaw }, m = drag ? dragStation(t ? -1 : 1) : station(t ? -1 : 1, gondola);
    put(m.solid, o); glow.push(...place(m.glass, o)); if (drag) far.push(...place([[box(0.6, 4.4, 0.6, 0, 2, 0), 0x596b86], [box(3.3, 0.16, 3.3, 0, 4, 0), 0xffc531], [box(1.5, 0.8, 2.3, 0, 4.7, 0), 0xe9edf3, 0]], o)); else far.push(...place([[box(14.2, 1, 10.5, 0, 6.9, 0), 0xe9edf3, 0], ...[-6.2, 6.2].map((x) => [box(0.45, 7, 8, x, 2.8, 0), 0x596b86])], o));
    const end = t ? 1 : -1; // name faces away from the line at both ends, and towards it too
    for (const face of [1, -1]) {
      const sign = textPlane(`${liftWord(lift, 2)} ${lift.name}`, drag ? 5.5 : 11, drag ? 0.6 : 1.2, { bg: '#d8202f', edge: '#ffffff' }), s = lift.point(t + face * end * (drag ? 1.5 : 5.5));
      sign.position.set(s.x, y + (drag ? 5.6 : 5.95), s.z); sign.rotation.y = lift.yaw + (face * end > 0 ? 0 : Math.PI); addCullable(scene, sign, s.x, s.z, 600);
    }
  }
  // Fine pylons and stations nearby, plain ones far away
  const fine = Object.values(cells).map((q) => { const m = new THREE.Mesh(merge(q.parts), painted); m.receiveShadow = true; still(m); m.userData.at = q; scene.add(m); return m; }), line = add(far, painted, false), lamps = new THREE.Mesh(merge(glow), lit); scene.add(lamps);
  // What the fine cells already show is left out of the plain ones, cell by cell.
  splitFar(line, fine);
  const rope = new THREE.Mesh(new THREE.TubeGeometry(new Rope(lift), Math.round(lift.loop / 7), 0.045, 3, true), new THREE.MeshStandardMaterial({ color: 0x1b2030, roughness: 0.5 }));
  scene.add(rope);
  if (drag) return hangers(scene, lift, painted, rope, lamps, fine);

  // Chair or cabin: grip at the origin, seat HANG metres down, facing +z.
  const model = gondola ? cabin([0xd8202f, 0x1c4fa8, 0x1f7a4a, 0xf0a020][lift.name.length % 4]) : { solid: chair() }, geo = merge(model.solid), simple = merge(gondola ? [[box(2, 0.95, 1.9, 0, -HANG - 0.15, 0.1), 0xd8202f, 0], [box(1.85, 1.15, 1.75, 0, -HANG + 0.9, 0.1), 0x2b3648, 0], [box(1.85, 0.3, 1.75, 0, -HANG + 1.65, 0.1), 0xd8202f, 0], [box(0.1, 1.8, 0.1, 0, -0.9, 0), 0x596b86]] : [[box(0.09, HANG - 0.7, 0.09, 0, -(HANG - 0.7) / 2, -0.32), 0x596b86], [box(1.9, 0.12, 0.55, 0, -HANG - 0.06, 0), 0x1f3f78, 0], [box(1.9, 0.62, 0.1, 0, -HANG + 0.42, -0.34), 0x1f3f78, 0]]);
  const distant = new THREE.InstancedMesh(simple, painted, lift.count), panes = gondola ? new THREE.InstancedMesh(model.panes, PANES, lift.count) : null; for (const m of [distant, panes]) if (m) { m.frustumCulled = false; scene.add(m); } if (panes) panes.renderOrder = 3;
  const chairs = new THREE.InstancedMesh(geo, painted, lift.count);
  chairs.frustumCulled = false; chairs.castShadow = true; scene.add(chairs);
  const M = new THREE.Matrix4(), at = {};
  // Only chairs near the camera are drawn.
  const mid = lift.point(lift.L / 2);
  return (cam) => {
    const near = rope.visible = Math.hypot(mid.x - cam.x, mid.z - cam.z) < lift.L / 2 + 1500;
    lamps.visible = near; for (const m of fine) { const d = near && Math.hypot(m.userData.at.x - cam.x, m.userData.at.z - cam.z) < (lean.on ? 230 : 400); m.visible = d; if (m.userData.plain) m.userData.plain.visible = near && !d; }
    if (!near) { for (const m of [chairs, distant, panes]) if (m) m.visible = false; return; }
    chairs.castShadow = !lean.on; let n = 0, k = 0;
    for (const i of lift.chairsNear(cam.x, cam.z, 1000)) {
      lift.at(lift.chair(i), at);
      M.makeRotationY(at.yaw).setPosition(at.x, at.y, at.z);
      if (Math.abs(at.x - cam.x) + Math.abs(at.y - cam.y) + Math.abs(at.z - cam.z) < (lean.on ? 55 : 110)) { panes?.setMatrixAt(n, M); chairs.setMatrixAt(n++, M); } else distant.setMatrixAt(k++, M);
    }
    for (const [m, c] of [[chairs, n], [distant, k], [panes, n]]) if (m) { m.count = c; m.visible = c > 0; if (c) sendFirst(m.instanceMatrix, c); }
  };
}
