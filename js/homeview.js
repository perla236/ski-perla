// The cabins from outside: every plot has a house, and what its owner added is switched on.
import * as THREE from '../vendor/three.module.js';
import { house, textPlane } from './buildings.js';
import { merge, pillow } from './scenery.js';
import { painted, glow, CLOTH, WOOD, METAL, STONE } from './surfaces.js';
import { sledBody, sledSki } from './garage.js';
import { ANNEX, D, DECK, KENNEL, W, house as kennelOn, plots, size } from './homes.js';
import { GROUPS } from './homesave.js';

const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), cyl = (a, b, h, x, y, z, n = 16) => new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z), FLAT = 0xfefefd, SNOW = 0xf6faff;
const ROOF = [0x7b2d26, 0x26415e, 0x2f5a46, 0x5b2323, 0x3d4a63, 0x7b2d26], BULBS = [0xffc531, 0xff5a4a, 0x59d98a, 0x5ab8ff, 0xff7ad0], rise = W * 0.2, slope = Math.atan2(rise, W / 2), len = Math.hypot(rise, W / 2) + 1.1;

/** Terrace on the left: a floor of planks, a railing, a hot tub and two deck chairs. */
function deck() {
  const x0 = -W / 2 - DECK / 2, z0 = 0.4, d = D - 0.8, p = [[box(DECK, 0.16, d, x0, 0.86, z0), 0x7a4e2e, WOOD], [box(DECK - 0.3, 3.2, d - 0.3, x0, -0.85, z0), 0x5c3a22, WOOD]], lit = [];
  const rail = (l, x, z, turn) => { p.push([box(turn ? 0.1 : l, 0.1, turn ? l : 0.1, x, 1.85, z), 0x5c3a22, WOOD], [pillow(turn ? 0.16 : l, 0.09, turn ? l : 0.16).translate(x, 1.93, z), SNOW]); for (let i = 0; i <= Math.floor(l / 0.5); i++) { const k = -l / 2 + i * (l / Math.floor(l / 0.5)); p.push([box(0.07, 1, 0.07, turn ? x : x + k, 1.4, turn ? z + k : z), 0x7a4e2e, WOOD]); } };
  rail(d, -W / 2 - DECK + 0.08, z0, true); rail(DECK, x0, z0 + d / 2 - 0.08, false); rail(DECK, x0, z0 - d / 2 + 0.08, false);
  const tx = x0 - 0.25, tz = z0 - 1.7; for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; p.push([box(0.27, 0.92, 0.07).rotateY(a).translate(tx + Math.sin(a) * 1.12, 1.4, tz + Math.cos(a) * 1.12), i % 2 ? 0x9a6a3c : 0x8a5a34, WOOD]); }
  for (const y of [1.15, 1.65]) p.push([new THREE.TorusGeometry(1.17, 0.025, 6, 30).rotateX(Math.PI / 2).translate(tx, y, tz), 0x30343f, METAL]); p.push([new THREE.TorusGeometry(1.1, 0.09, 6, 30).rotateX(Math.PI / 2).translate(tx, 1.87, tz), 0x7a4e2e, WOOD], [cyl(1.06, 1.06, 0.04, tx, 1.7, tz, 26), 0x3f9fc0, 0], [box(0.6, 0.3, 0.35, tx + 1.35, 1.08, tz), 0x7a4e2e, WOOD], [cyl(0.09, 0.09, 1.7, tx - 0.8, 2.5, tz - 0.9, 8), 0x30343f, METAL], [new THREE.ConeGeometry(0.2, 0.16, 8).translate(tx - 0.8, 3.42, tz - 0.9), 0x30343f, METAL]);
  lit.push([new THREE.TorusGeometry(1.0, 0.03, 6, 30).rotateX(Math.PI / 2).translate(tx, 1.73, tz), 0x7fe6ff, 1]);
  for (const s of [-0.75, 0.75]) { const x = x0 + s, z = z0 + 2; p.push([box(0.62, 0.06, 1.2, x, 1.22, z + 0.1), 0xb97645, WOOD], [box(0.62, 0.95, 0.06).rotateX(-0.55).translate(x, 1.6, z - 0.68), 0xb97645, WOOD], [box(0.56, 0.05, 1.1, x, 1.27, z + 0.12), s < 0 ? 0xb3202c : 0x26548c, 0], ...[-0.26, 0.26].flatMap((a) => [[box(0.06, 0.34, 0.06, x + a, 1.06, z + 0.6), 0x5c3a22, WOOD], [box(0.06, 0.34, 0.06, x + a, 1.06, z - 0.4), 0x5c3a22, WOOD]])); }
  p.push([box(0.4, 0.42, 0.4, x0, 1.12, z0 + 2), 0x5c3a22, WOOD], [cyl(0.05, 0.045, 0.15, x0, 1.41, z0 + 2, 8), 0xe8a531, 0]); return [p, lit];
}
/** Garage on the right, open in front, with the snowmobile inside. */
function garage(roof) {
  const x0 = W / 2 + ANNEX / 2, z0 = -0.4, d = D - 0.8, w = ANNEX, f = z0 + d / 2, p = [
    [box(w + 0.2, 3.3, d + 0.2, x0, -0.75, z0), 0x8b8f99, STONE], [box(0.2, 2.9, d, x0 + w / 2 - 0.1, 2.35, z0), 0x7a4e2e, WOOD], [box(w, 2.9, 0.2, x0, 2.35, z0 - d / 2 + 0.1), 0x7a4e2e, WOOD], [box(0.65, 2.9, 0.2, x0 - w / 2 + 0.32, 2.35, f - 0.1), 0x7a4e2e, WOOD], [box(0.65, 2.9, 0.2, x0 + w / 2 - 0.32, 2.35, f - 0.1), 0x7a4e2e, WOOD], [box(w, 0.5, 0.2, x0, 3.55, f - 0.1), 0x7a4e2e, WOOD],
    [box(w + 0.7, 0.2, d + 0.9, x0 + 0.2, 3.9, z0), roof, WOOD], [pillow(w + 0.6, 0.5, d + 0.8, 3).translate(x0 + 0.2, 4.2, z0), SNOW], [box(3.3, 0.1, 0.16, x0, 3.24, f + 0.02), 0xe9edf5, 0], [box(3.5, 0.5, 2.4).rotateX(0.3).translate(x0, 0.42, f + 1), 0x9a9ea8, STONE],
    [box(1.6, 0.06, 0.4, x0 + 0.9, 2.3, z0 - d / 2 + 0.4), 0x5c3a22, WOOD], [cyl(0.13, 0.13, 0.32, x0 + 0.5, 2.5, z0 - d / 2 + 0.4, 10), 0xd8202f, METAL], [cyl(0.1, 0.1, 0.26, x0 + 0.95, 2.46, z0 - d / 2 + 0.4, 10), 0x1c4fa8, METAL], [new THREE.TorusGeometry(0.34, 0.12, 8, 18).rotateY(Math.PI / 2).translate(x0 + w / 2 - 0.36, 1.35, z0 - 1), 0x1b1e2a, 0]];
  for (const g of [0xd8202f, 0x26548c]) p.push([box(0.1, 1.7, 0.05).rotateZ(0.08).translate(x0 - w / 2 + 0.7 + (g === 0xd8202f ? 0 : 0.2), 1.75, z0 - d / 2 + 0.28), g, 0]);
  const lit = [[box(0.9, 0.08, 0.14, x0, 3.1, f - 0.5), 0xfff0c8, 1]]; return [p, lit];
}
/** Doghouse with a round-topped door, a pitched roof under snow and a bowl beside it. */
function kennel() {
  const p = [], w = 1.3, d = 1.5, h = 0.95, r = 0.48, a = Math.atan2(r, w / 2), l = Math.hypot(r, w / 2) + 0.16; p.push([box(w, 0.1, d, 0, 0.05, 0), 0x5c3a22, WOOD], [box(0.07, h, d, -w / 2, h / 2 + 0.05, 0), 0xa5633a, WOOD], [box(0.07, h, d, w / 2, h / 2 + 0.05, 0), 0xa5633a, WOOD], [box(w, h, 0.07, 0, h / 2 + 0.05, -d / 2), 0xa5633a, WOOD]);
  const front = (z, hole) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0.05); s.lineTo(w / 2, 0.05); s.lineTo(w / 2, h + 0.05); s.lineTo(0, h + r + 0.05); s.lineTo(-w / 2, h + 0.05); s.closePath(); if (hole) { const o = new THREE.Path(); o.moveTo(-0.36, 0.1); o.lineTo(-0.36, 0.62); o.absarc(0, 0.62, 0.36, Math.PI, 0, true); o.lineTo(0.36, 0.1); o.closePath(); s.holes.push(o); } return new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, z); };
  p.push([front(d / 2 - 0.035, true), 0xa5633a, WOOD], [front(-d / 2 - 0.036, false), 0xa5633a, WOOD], [new THREE.TorusGeometry(0.385, 0.035, 7, 18, Math.PI).translate(0, 0.62, d / 2 + 0.04), 0xf0e6d2, WOOD], ...[-1, 1].map((s) => [box(0.07, 0.54, 0.06, s * 0.385, 0.35, d / 2 + 0.04), 0xf0e6d2, WOOD]), [box(w - 0.1, 0.02, d - 0.1, 0, 0.11, 0), 0x2a1a10, CLOTH]);
  for (const s of [-1, 1]) p.push([box(l, 0.07, d + 0.42).rotateZ(-s * a).translate(s * (w / 4 + 0.03), h + r / 2 + 0.085, 0.03), 0x7b2d26, WOOD], [pillow(l, 0.2, d + 0.4, 3).rotateZ(-s * a).translate(s * (w / 4 + 0.06), h + r / 2 + 0.2, 0.03), SNOW]);
  p.push([cyl(0.15, 0.17, 0.1, -0.95, 0.06, d / 2 + 0.35), 0xd8202f, METAL], [cyl(0.125, 0.125, 0.02, -0.95, 0.105, d / 2 + 0.35), 0x7a4e2e, 0]); return p;
}
/** Coloured bulbs along the edge of the roof. */
function bulbs(floors, colors) {
  const h = 0.9 + floors * 2.9 + rise, out = []; for (const s of [-1, 1]) for (let i = 0; i < 15; i++) { const k = ((i + 0.5) / 15) * len; out.push([new THREE.SphereGeometry(0.085, 8, 6).translate(s * k * Math.cos(slope), h - k * Math.sin(slope) - 0.12 - 0.07 * (i % 2), D / 2 + 1.24), colors[(i + (s > 0 ? 2 : 0)) % colors.length], 0]); }
  return out;
}

/** A cabin alone, for the pictures in the window: level1..3, bulbs-warm, bulbs-party. */
export function homePicture(name) {
  const n = +name.at(-1) || 1, g = new THREE.Group(), floors = n > 1 ? 2 : 1, h = house({ ...plots[0], w: W, d: D, floors, wall: 0xa5633a, roof: ROOF[0], h: 0.9 + floors * 2.9 }), add = (parts, mat) => g.add(new THREE.Mesh(merge(parts.map(([a, c, k]) => [a.index ? a.toNonIndexed() : a, c, k])), mat));
  const solid = [...h.solid], lit = [...h.glow]; if (n > 1) { const [p, l] = deck(); solid.push(...p); lit.push(...l); } if (n > 2) { const [p, l] = garage(ROOF[0]); solid.push(...p); lit.push(...l); } add(solid, painted()); add(lit, glow); if (name.startsWith('bulbs')) add(bulbs(1, name.endsWith('warm') ? [0xffd98a] : BULBS), new THREE.MeshBasicMaterial({ vertexColors: true })); return g;
}
export class HomeView {
  constructor(scene) {
    this.scene = scene; this.key = null; this.bulb = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    this.list = plots.map((plot, i) => { const g = new THREE.Group(); g.position.set(plot.x, plot.y, plot.z); g.rotation.y = plot.yaw; scene.add(g); return { plot, g, roof: ROOF[i], made: {}, shown: null, sign: null, says: null }; });
    for (const o of this.list) this.show(o, null);
  }
  /** One part of a cabin, made the first time somebody needs it. */
  part(o, name) {
    if (o.made[name]) return o.made[name]; const g = new THREE.Group(), add = (parts, mat, shadow = true) => { const m = new THREE.Mesh(merge(parts.map(([a, c, k]) => [a.index ? a.toNonIndexed() : a, c, k])), mat); m.castShadow = shadow; m.receiveShadow = shadow; g.add(m); return m; };
    if (name === 'low' || name === 'high') {
      const floors = name === 'low' ? 1 : 2, h = house({ ...o.plot, w: W, d: D, floors, wall: FLAT, skin: WOOD, roof: o.roof, h: 0.9 + floors * 2.9 }); g.userData.walls = add(h.solid.filter((p) => p[1] === FLAT), painted()); add(h.solid.filter((p) => p[1] !== FLAT), painted()); add(h.glow, glow, false);
    } else if (name === 'deck') { const [p, l] = deck(); add(p, painted()); add(l, glow, false); }
    else if (name === 'kennel') { add(kennel(), painted()); const { kennel: k } = o.plot; g.position.set(KENNEL[0], k.y - o.plot.y, KENNEL[1]); }
    else if (name === 'garage') { const [p, l] = garage(o.roof); add(p, painted()); add(l, glow, false); const s = new THREE.Group(), body = new THREE.Mesh(sledBody(), painted(THREE.DoubleSide)); body.castShadow = true; s.add(body); for (const k of [-0.5, 0.5]) { const m = new THREE.Mesh(sledSki(), painted(THREE.DoubleSide)); m.position.set(k, 0, 0.86); s.add(m); } s.position.set(W / 2 + ANNEX / 2, 0.92, 0.4); g.add(s); g.userData.sled = s; }
    else { const [id, floors] = name.split(':'); add(bulbs(+floors, id === 'warm' ? [0xffd98a] : BULBS), this.bulb, false); }
    o.g.add(g); return (o.made[name] = g);
  }
  /** Makes one more part ahead of time, so nothing is built while somebody rides. False when all are there. */
  warm() { for (const o of this.list) for (const n of ['high', 'deck', 'garage', 'kennel', 'warm:1', 'warm:2', 'party:1', 'party:2']) if (!o.made[n]) { this.part(o, n).visible = false; return true; } return false; }
  paint(mesh, color) { if (mesh.userData.color === color) return; mesh.userData.color = color; const c = new THREE.Color(color), a = mesh.geometry.attributes.color; for (let i = 0; i < a.count; i++) a.setXYZ(i, c.r, c.g, c.b); a.needsUpdate = true; }
  /** who: whose cabin it is, from Homes.seen(), or null for one that is for sale. */
  show(o, who) {
    const level = who?.home.level || 1, set = who?.home.set, body = level > 1 ? 'high' : 'low', on = [body]; if (level > 1) on.push('deck'); if (level > 2) on.push('garage'); if (set && set.bulbs !== 'none') on.push(`${set.bulbs}:${level > 1 ? 2 : 1}`);
    if (who?.dog) on.push('kennel'); kennelOn(o.plot, !!who?.dog); for (const n of on) this.part(o, n); for (const n in o.made) o.made[n].visible = on.includes(n);
    this.paint(o.made[body].userData.walls, GROUPS.front.list[set?.front || 'natur'].color); size(o.plot, level);
    const says = who ? who.nick : 'NA PRODAJU', at = level > 1 ? 1.42 : 0.35; if (o.says !== says) { o.says = says; if (o.sign) { o.g.remove(o.sign); o.sign.geometry.dispose(); o.sign.material.map.dispose(); o.sign.material.dispose(); } o.sign = textPlane(says, Math.min(5.5, says.length * 0.42 + 0.9), 0.75, who ? { raw: true, bg: '#3a2417', fg: '#ffd98a', edge: '#c9962f' } : { bg: '#0d5c36', edge: '#ffffff' }); o.g.add(o.sign); }
    o.sign.position.set(0, 4.1, D / 2 + at); o.shown = who;
    const name = who?.dog?.name || ''; if (o.pet !== name) { o.pet = name; if (o.plate) { o.plate.removeFromParent(); o.plate.geometry.dispose(); o.plate.material.map.dispose(); o.plate.material.dispose(); o.plate = null; } if (name) { o.plate = textPlane(name, Math.min(0.9, name.length * 0.09 + 0.16), 0.17, { raw: true, bg: '#3a2417', fg: '#ffd98a', edge: '#c9962f' }); o.plate.position.set(0, 1.13, 0.8); o.made.kennel.add(o.plate); } }
  }
  /** cam: the eye. out: my own snowmobile is not in the garage. */
  update(cam, homes, out) {
    if (this.key !== homes.version) { this.key = homes.version; for (const o of this.list) this.show(o, homes.seen(o.plot)); }
    for (const o of this.list) { o.g.visible = Math.hypot(o.plot.x - cam.x, o.plot.z - cam.z) < 900; const s = o.made.garage?.userData.sled; if (s) s.visible = !(out && o.shown?.mine); }
  }
}
