// The pubs from outside: a boarded-up ruin until somebody cleans it, then lit windows, a terrace, smoke, and at a party coloured lights.
import * as THREE from '../vendor/three.module.js';
import { house, textPlane } from './buildings.js';
import { merge, pillow } from './scenery.js';
import { painted, glow, WOOD, METAL } from './surfaces.js';
import { D, TERRACE, W, pubPlots, pubSize } from './pubs.js';
import { GROUPS, tidy } from './pubsave.js';

const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), cyl = (a, b, h, x, y, z, n = 16) => new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z), FLAT = 0xfefefd, SNOW = 0xf6faff, OLD = 0x6f675c;
const ROOF = [0x5b2323, 0x2f5a46, 0x26415e, 0x7b2d26, 0x3d4a63, 0x5b2323], COLORS = [0xffc531, 0xff5a4a, 0x59d98a, 0x5ab8ff, 0xff7ad0], rise = W * 0.2, slope = Math.atan2(rise, W / 2), len = Math.hypot(rise, W / 2) + 1.1, tall = (floors) => 0.9 + floors * 2.9;

/** Boards over the windows, a broken bench, a barrel that fell over. */
function ruin() {
  const p = [], n = Math.max(2, Math.floor(W / 3.4)); for (const side of [1, -1]) for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * W; if (side > 0 && Math.abs(x) < 2.1) continue; for (const [y, r] of [[0.42, 0.12], [0.05, -0.16], [-0.35, 0.08]]) p.push([box(1.75, 0.24, 0.06).rotateZ(r * side + i * 0.05).translate(x, 2.5 + y, side * (D / 2 + 0.16)), i % 2 ? 0x8a7050 : 0x7a6248, WOOD]); }
  for (const r of [0.75, -0.75]) p.push([box(2.6, 0.22, 0.06).rotateZ(r).translate(0, 2.15, D / 2 + 0.16), 0x8a7050, WOOD]);
  p.push([box(1.8, 0.09, 0.45).rotateZ(0.3).translate(-4.2, 0.75, D / 2 + 1.5), 0x6a4c30, WOOD], [new THREE.CylinderGeometry(0.36, 0.36, 0.95, 16).rotateZ(Math.PI / 2 - 0.15).translate(4.4, 0.62, D / 2 + 1.5), 0x6a4c30, WOOD], [new THREE.CylinderGeometry(0.375, 0.375, 0.06, 16).rotateZ(Math.PI / 2 - 0.15).translate(4.6, 0.62, D / 2 + 1.5), 0x6a5040, METAL]); return p;
}
/** What stands before an open pub: skis in the rack, barrels to stand at, a lantern on both sides of the door. */
function front() {
  const p = [], lit = [], z = D / 2 + 1.9; p.push([box(3.1, 0.1, 0.1, -4.5, 1.35, z), 0x5c3a22, WOOD], [box(3.1, 0.1, 0.1, -4.5, 0.75, z), 0x5c3a22, WOOD]); for (const x of [-6, -3]) p.push([box(0.12, 1.7, 0.12, x, 0.75, z), 0x5c3a22, WOOD]);
  [0xd8202f, 0x26548c, 0xffc531, 0x20242e, 0x2f7d46].forEach((c, i) => { for (const s of [0, 0.13]) p.push([box(0.1, 1.85, 0.035).rotateX(-0.16).translate(-5.7 + i * 0.58 + s, 1.15, z + 0.16), c, 0]); });
  for (const [x, dz] of [[3.4, 0.2], [5.1, 0.7]]) { p.push([cyl(0.34, 0.34, 1.05, x, 0.75, z + dz), 0x7a4e2e, WOOD], [cyl(0.355, 0.355, 0.06, x, 0.5, z + dz), 0x30343f, METAL], [cyl(0.355, 0.355, 0.06, x, 1.05, z + dz), 0x30343f, METAL], [cyl(0.5, 0.5, 0.06, x, 1.31, z + dz, 22), 0x8a5a34, WOOD], [cyl(0.05, 0.045, 0.16, x + 0.2, 1.42, z + dz, 10), 0xe8a531, 0], [cyl(0.05, 0.045, 0.16, x - 0.16, 1.42, z + dz - 0.1, 10), 0xe8a531, 0]); }
  for (const s of [-1, 1]) { p.push([box(0.06, 0.06, 0.4, s * 1.35, 2.95, D / 2 + 0.2), 0x30343f, METAL], [new THREE.ConeGeometry(0.17, 0.14, 6).translate(s * 1.35, 2.85, D / 2 + 0.4), 0x30343f, METAL]); lit.push([box(0.17, 0.26, 0.17, s * 1.35, 2.66, D / 2 + 0.4), 0xffc060, 1]); } return [p, lit];
}
/** The terrace: planks, a railing, tables with benches and closed parasols under snow. */
function terrace() {
  const [w, d] = TERRACE, x0 = (W + w) / 2, z0 = 0.6, p = [[box(w, 0.16, d, x0, 0.86, z0), 0x8a5a34, WOOD], [box(w - 0.3, 3.4, d - 0.3, x0, -0.93, z0), 0x5c3a22, WOOD]], lit = [];
  const rail = (l, x, z, turn) => { p.push([box(turn ? 0.1 : l, 0.1, turn ? l : 0.1, x, 1.85, z), 0x5c3a22, WOOD], [pillow(turn ? 0.16 : l, 0.09, turn ? l : 0.16).translate(x, 1.93, z), SNOW]); const n = Math.floor(l / 0.5); for (let i = 0; i <= n; i++) { const k = -l / 2 + i * l / n; p.push([box(0.07, 1, 0.07, turn ? x : x + k, 1.4, turn ? z + k : z), 0x7a4e2e, WOOD]); } };
  rail(d, x0 + w / 2 - 0.08, z0, true); rail(w, x0, z0 + d / 2 - 0.08, false); rail(w, x0, z0 - d / 2 + 0.08, false);
  for (const [i, z] of [[0, z0 - 2.3], [1, z0 + 0.1], [2, z0 + 2.4]]) {
    p.push([box(2.1, 0.08, 0.85, x0 + 0.1, 1.68, z), 0x9a6a3c, WOOD], ...[-0.8, 0.8].map((k) => [box(0.1, 0.72, 0.6, x0 + 0.1 + k, 1.3, z), 0x5c3a22, WOOD])); for (const s of [-1, 1]) p.push([box(2.1, 0.07, 0.34, x0 + 0.1, 1.36, z + s * 0.74), 0x9a6a3c, WOOD], ...[-0.8, 0.8].map((k) => [box(0.08, 0.42, 0.28, x0 + 0.1 + k, 1.14, z + s * 0.74), 0x5c3a22, WOOD]));
    p.push([cyl(0.035, 0.035, 2.6, x0 + 0.1, 2.2, z, 8), 0xc4ccd6, METAL], [new THREE.ConeGeometry(1.35, 0.5, 8).translate(x0 + 0.1, 3.45, z), [0xb3202c, 0xf0ece2, 0xb3202c][i], 0], [new THREE.ConeGeometry(1.12, 0.36, 8).translate(x0 + 0.1, 3.62, z), SNOW]); for (const [k, c] of [[-0.5, 0xe8a531], [0.45, 0x8c3a1c]]) p.push([cyl(0.05, 0.045, 0.16, x0 + k, 1.8, z + 0.15, 10), c, 0]);
  }
  for (const z of [z0 - d / 2 + 0.1, z0 + d / 2 - 0.1]) { p.push([box(0.1, 2.6, 0.1, x0 + w / 2 - 0.1, 2.1, z), 0x5c3a22, WOOD]); lit.push([new THREE.SphereGeometry(0.13, 10, 8).translate(x0 + w / 2 - 0.1, 3.5, z), 0xffd98a, 1]); } return [p, lit];
}
function bulbs(floors, colors) { const h = tall(floors) + rise, out = []; for (const s of [-1, 1]) for (let i = 0; i < 17; i++) { const k = ((i + 0.5) / 17) * len; out.push([new THREE.SphereGeometry(0.085, 8, 6).translate(s * k * Math.cos(slope), h - k * Math.sin(slope) - 0.12 - 0.07 * (i % 2), D / 2 + 1.24), colors[(i + (s > 0 ? 2 : 0)) % colors.length], 0]); } return out; }
/** Coloured spots on the snow before the door and beams from the roof. */
function party(floors) { const out = [], h = tall(floors); for (let i = 0; i < 5; i++) out.push([new THREE.ConeGeometry(0.9, 9, 12, 1, true).translate(0, -4.5, 0).rotateX(Math.PI + (i % 2 ? 0.5 : -0.35)).rotateZ((i - 2) * 0.32).translate((i - 2) * 2.2, h + 0.6, D / 2 + 0.8), COLORS[i], 0]); return out; }

/** One alone, for the pictures in the window: level1..3. */
export function pubPicture(n, old = false) {
  const g = new THREE.Group(), floors = n > 1 ? 2 : 1, h = house({ ...pubPlots[0], w: W, d: D, floors, wall: old ? OLD : 0xa5633a, skin: WOOD, roof: ROOF[0], h: tall(floors) }), add = (parts, mat) => g.add(new THREE.Mesh(merge(parts.map(([a, c, k]) => [a.index ? a.toNonIndexed() : a, c, k])), mat)), solid = [...h.solid], lit = old ? [] : [...h.glow];
  if (old) solid.push(...ruin()); else { const [p, l] = front(); solid.push(...p); lit.push(...l); } if (n > 1) { const [p, l] = terrace(); solid.push(...p); lit.push(...l); } if (n > 2) add(bulbs(2, COLORS), new THREE.MeshBasicMaterial({ vertexColors: true })); add(solid, painted()); if (lit.length) add(lit, glow); return g;
}
export class PubView {
  constructor(scene) {
    this.key = null; this.time = 0; this.bulb = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); this.beam = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false });
    this.puff = new THREE.SphereGeometry(0.5, 14, 10); this.grey = new THREE.MeshLambertMaterial({ color: 0xdfe4ec, transparent: true, opacity: 0.13, depthWrite: false });
    this.list = pubPlots.map((plot, i) => { const g = new THREE.Group(); g.position.set(plot.x, plot.y, plot.z); g.rotation.y = plot.yaw; scene.add(g); const smoke = new THREE.InstancedMesh(this.puff, this.grey, 14); smoke.frustumCulled = false; smoke.visible = false; g.add(smoke); return { plot, g, roof: ROOF[i], made: {}, smoke, sign: null, says: null, who: null }; });
    for (const o of this.list) this.show(o, null, false);
  }
  part(o, name) {
    if (o.made[name]) return o.made[name]; const g = new THREE.Group(), add = (parts, mat, shadow = true) => { const m = new THREE.Mesh(merge(parts.map(([a, c, k]) => [a.index ? a.toNonIndexed() : a, c, k])), mat); m.castShadow = m.receiveShadow = shadow; g.add(m); return m; }, two = ([p, l]) => { add(p, painted()); if (l.length) add(l, glow, false); };
    if (['low', 'high', 'ruin'].includes(name)) {
      const floors = name === 'high' ? 2 : 1, old = name === 'ruin', h = house({ ...o.plot, w: W, d: D, floors, wall: FLAT, skin: WOOD, roof: old ? 0x4a423a : o.roof, h: tall(floors) }); g.userData.walls = add(h.solid.filter((p) => p[1] === FLAT), painted()); add(h.solid.filter((p) => p[1] !== FLAT), painted());
      if (old) { add([...ruin(), ...h.glow.map(([a]) => [a, 0x1c2230, 0])], painted()); this.paint(g.userData.walls, OLD); } else add(h.glow, glow, false);
    } else if (name === 'front') two(front()); else if (name === 'terrace') two(terrace()); else { const [id, floors] = name.split(':'); add(id === 'beams' ? party(+floors) : bulbs(+floors, id === 'warm' ? [0xffd98a] : COLORS), id === 'beams' ? this.beam : this.bulb, false); }
    o.g.add(g); return (o.made[name] = g);
  }
  warm() { for (const o of this.list) for (const n of ['low', 'high', 'front', 'terrace', 'warm:1', 'warm:2', 'party:1', 'party:2', 'beams:1', 'beams:2']) if (!o.made[n]) { this.part(o, n).visible = false; return true; } return false; }
  paint(mesh, color) { if (mesh.userData.color === color) return; mesh.userData.color = color; const c = new THREE.Color(color), a = mesh.geometry.attributes.color; for (let i = 0; i < a.count; i++) a.setXYZ(i, c.r, c.g, c.b); a.needsUpdate = true; }
  /** who: from Pubs.seen(), or null for one that is for sale. */
  show(o, who, fest) {
    const b = who?.pub, open = !!b && tidy(b), level = b?.level || 1, f = level > 1 ? 2 : 1, on = open ? [f > 1 ? 'high' : 'low', 'front'] : ['ruin']; if (level > 1 && open) on.push('terrace'); if (open && (b.set.bulbs !== 'none' || fest)) on.push(`${fest ? 'party' : b.set.bulbs}:${f}`); if (fest) on.push(`beams:${f}`);
    for (const n of on) this.part(o, n); for (const n in o.made) o.made[n].visible = on.includes(n); if (open) this.paint(o.made[on[0]].userData.walls, GROUPS.front.list[b.set.front].color); pubSize(o.plot, open ? level : 1); o.open = open; o.top = tall(open ? f : 1) + rise * 0.7 + 2;
    const says = who ? who.nick : 'NA PRODAJU'; if (o.says !== says) { o.says = says; if (o.sign) { o.g.remove(o.sign); o.sign.geometry.dispose(); o.sign.material.map.dispose(); o.sign.material.dispose(); } o.sign = textPlane(says, Math.min(6, says.length * 0.46 + 1.1), 0.85, who ? { raw: true, bg: '#3a2417', fg: '#ffd98a', edge: '#c9962f' } : { bg: '#0d5c36', edge: '#ffffff' }); o.g.add(o.sign); }
    o.sign.position.set(0, 4.15, D / 2 + (level > 1 && open ? 1.42 : 0.35)); o.sign.rotation.z = open ? 0 : -0.07; o.who = who;
  }
  update(dt, cam, pubs) {
    this.time += dt; const t = this.time, fresh = this.key !== pubs.version; this.key = pubs.version; let fest = false;
    for (const o of this.list) {
      const now = !!o.who && pubs.partyIn(o.who); if (fresh || o.fest !== now) { const who = pubs.seen(o.plot); o.fest = !!who && pubs.partyIn(who); this.show(o, who, o.fest); }
      const far = Math.hypot(o.plot.x - cam.x, o.plot.z - cam.z); o.g.visible = far < 900; fest ||= o.fest && far < 900; o.smoke.visible = o.open && far < 260; if (!o.smoke.visible) continue;
      for (let i = 0; i < 14; i++) { const k = (t * 0.13 + i / 14) % 1; M.makeScale(0.5 + k * 1.7, 0.45 + k * 1.3, 0.5 + k * 1.7).setPosition(W * 0.22 + k * k * 2.4 + Math.sin(i * 5 + t * 0.5) * 0.2, o.top + k * 5.5, -D * 0.2); if (k > 0.86) M.scale(V.setScalar((1 - k) / 0.14)); o.smoke.setMatrixAt(i, M); } o.smoke.instanceMatrix.needsUpdate = true;
    }
    this.bulb.color.setScalar(fest ? 0.55 + 0.45 * Math.sin(t * 7) : 1); this.beam.opacity = 0.1 + 0.08 * Math.abs(Math.sin(t * 3.3));
  }
}
const M = new THREE.Matrix4(), V = new THREE.Vector3();
