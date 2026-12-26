// What only stands in a pub of your own: bars, booths, the stage, the mess before the opening, the lights of a party and the guests at the bar. Mixed into Interior (interior.js).
import * as THREE from '../vendor/three.module.js';
import { WOOD, METAL, CLOTH, STONE } from './surfaces.js';
import { textPlane } from './buildings.js';
import { GROUPS } from './pubsave.js';
import { SLOTS, LOOKS, poured } from './pubjob.js';
import { randomLook } from './profile.js';
import { mulberry32 } from './world.js';

const PI = Math.PI, box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), cyl = (a, b, h, x = 0, y = 0, z = 0, n = 16) => new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z), ball = (r, x, y, z, n = 12) => new THREE.SphereGeometry(r, n, 9).translate(x, y, z);
const COPPER = 0xb86a3a, PARTY = [0xff3a8c, 0x3ac8ff, 0xffc531, 0x7a5cff, 0x59d98a];
/** Colours of a pub as its owner chose them; dim and grey while it is a ruin. */
export const pubLook = ({ set: { wall, floor, cloth }, ready, done, party }) => {
  if (!ready) { const n = [0, 1, 2, 3, 4, 5].filter((i) => done >> i & 1).length; return { wall: 0x7d6a55, planks: true, wood: 0x4a3a2c, floor: 0x5a4a3a, cloth: 0x5f5a55, light: done >> 5 & 1 ? 0xffd9b0 : 0xb8cbe6, sky: 0xc6d6ee, dim: 0.42 + n * 0.09 }; }
  return { wall: GROUPS.wall.list[wall].color, planks: ['pine', 'oak'].includes(wall), wood: 0x5c3a22, floor: GROUPS.floor.list[floor].color, cloth: GROUPS.cloth.list[cloth].color, light: 0xffe0b8, sky: party ? 0x9a8cff : 0xfff0dc, dim: (wall === 'oak' ? 1.25 : wall === 'pine' ? 1.15 : 0.9) * (party ? 0.42 : 1) };
};
const STAFF = {
  stef: { sex: 'man', figure: 'straight', hair: 'side', hairColor: 0x9a948a, beard: 'full', jacket: 0x5b3a26, accent: 0xe8dcc6 }, marija: { sex: 'woman', figure: 'waist', hair: 'pony', hairColor: 0x6b3a1c, beard: 'none', jacket: 0xb3202c, accent: 0xf4efe4 }, luka: { sex: 'man', figure: 'straight', hair: 'short', hairColor: 0x1c1512, beard: 'none', jacket: 0x20242e, accent: 0xffc531 },
};
/** Everything one can hand over the bar, for the hand of the one who works there: a glass with what is in it, or a plate under a lid. */
const GLASS = { pivo: 0xe8a531, vino: 0x7a1430, caj: 0xb5651d, kakao: 0x5c3420, kava: 0x2a1810, bkava: 0x2a1810, mlijeko: 0xf4f0e6, hugo: 0xd6e39a, bombardino: 0xf0c860, jager: 0x8a4a1c, medica: 0xd98a2b, borovnicevec: 0x3a1c4a };

export const pubFurniture = {
  pubbar(o, room, L) {
    const kind = room.stop.set?.bar || 'old', C = kind === 'copper' ? COPPER : kind === 'ice' ? 0xbfe6f7 : L.wood, dirty = room.stop.ready === false;
    this.add(o, [box(5.4, 1.02, 0.62, 0, 0.51, 0), C, kind === 'old' ? WOOD : kind === 'copper' ? METAL : 0], [box(5.6, 0.09, 0.8, 0, 1.07, 0), kind === 'ice' ? 0xe9f7fd : 0x3a2417, kind === 'ice' ? 0 : WOOD], [new THREE.CylinderGeometry(0.03, 0.03, 5.3, 8).rotateZ(PI / 2).translate(0, 0.2, 0.42), 0xb8862d, METAL]);
    if (kind === 'old') for (let x = -2.4; x < 2.5; x += 0.8) this.add(o, [box(0.68, 0.72, 0.03, x, 0.55, 0.32), 0x7a4e2e, WOOD]);
    if (kind === 'copper') { for (let x = -2.55; x < 2.6; x += 0.34) for (const y of [0.14, 0.9]) this.add(o, [ball(0.022, x, y, 0.315, 8), 0xe2b27a, METAL]); for (let x = -2.2; x < 2.3; x += 1.1) this.add(o, [new THREE.TorusGeometry(0.27, 0.018, 7, 26).translate(x, 0.52, 0.32), 0xe2b27a, METAL]); }
    if (kind === 'ice') { for (let i = 0; i < 9; i++) this.add(o, [box(0.02, 0.95, 0.012, -2.4 + i * 0.6, 0.5, 0.315), 0xffffff, 0]); this.lit(o, [box(5.3, 0.03, 0.03, 0, 0.98, 0.33), 0x6fdcff], [box(5.3, 0.03, 0.03, 0, 0.06, 0.33), 0x6fdcff]); }
    this.add(o, [cyl(0.07, 0.09, 0.42, 2.15, 1.32, 0), dirty ? 0x6a5f50 : 0xc9962f, METAL], [new THREE.CylinderGeometry(0.035, 0.035, 0.42, 8).rotateZ(dirty && !(room.stop.done >> 4 & 1) ? PI / 2 - 0.5 : PI / 2).translate(2.15, 1.5, 0), dirty ? 0x6a5f50 : 0xc9962f, METAL], ...[-0.14, 0.14].map((x) => [cyl(0.02, 0.03, 0.2, 2.15 + x, 1.62, 0.02, 8), 0x15161c, 0]));
    if (!dirty) { this.mug({ ...o, x: o.x - 2.35, y: 1.115 }, 0xe8a531); this.add({ ...o, x: o.x - 2.0, y: 1.115 }, [cyl(0.05, 0.04, 0.12, 0, 0.06, 0), 0x2f6b45, 0], ...[0, 1, 2].map((i) => [cyl(0.004, 0.004, 0.2, (i - 1) * 0.02, 0.16, 0, 5), [0xffc531, 0xd8202f, 0xffffff][i], 0])); }
  },
  booth(o, room, L) {
    this.add(o, [box(1, 0.07, 1.5, 0, 0.76, 0), 0x6b3a22, WOOD], [box(1.04, 0.03, 1.54, 0, 0.735, 0), 0xb8862d, METAL], [cyl(0.07, 0.07, 0.7, 0, 0.38, 0), 0x30343f, METAL], [cyl(0.3, 0.34, 0.05, 0, 0.025, 0), 0x30343f, METAL], [cyl(0.05, 0.06, 0.14, 0, 0.87, 0), 0x8c2030, 0]); this.lit(o, [ball(0.05, 0, 0.99, 0), 0xffd070]);
    for (const [x, z] of [[-0.28, -0.4], [0.3, 0.42], [0.26, -0.34], [-0.3, 0.3]]) if (this.rnd() < 0.7) this.mug({ x: o.x + x, z: o.z + z, y: 0.795 }, this.rnd() < 0.6 ? 0xe8a531 : 0x8c3a1c);
  },
  /** Padded bench with a high back; the back is away from the table. */
  sofaback(o, room, L) { this.add(o, [box(1.7, 0.36, 0.44, 0, 0.18, 0.02), 0x3a2417, WOOD], [box(1.66, 0.1, 0.46, 0, 0.38, 0.02), L.cloth, CLOTH], [box(1.7, 0.86, 0.1, 0, 0.8, -0.19), L.cloth, CLOTH], [box(1.78, 0.07, 0.15, 0, 1.25, -0.19), 0x3a2417, WOOD]); for (const x of [-0.55, 0, 0.55]) for (const y of [0.65, 0.98]) this.add(o, [ball(0.02, x, y, -0.135, 8), 0xb8862d, METAL]); },
  darts(o) {
    this.add(o, [box(0.8, 0.95, 0.05, 0, 1.72, 0.0), 0x3a2417, WOOD], [new THREE.CylinderGeometry(0.29, 0.29, 0.05, 40).rotateX(PI / 2).translate(0, 1.72, 0.04), 0x15161c, 0]);
    for (let i = 0; i < 20; i++) for (const [r0, r1, c] of [[0.03, 0.215, i % 2 ? 0xf2ead6 : 0x1c1c20], [0.2, 0.215, i % 2 ? 0x1f7a4a : 0xc0282c], [0.115, 0.13, i % 2 ? 0x1f7a4a : 0xc0282c]]) this.add(o, [new THREE.RingGeometry(r0, r1, 4, 1, (i - 0.5) * PI / 10, PI / 10).translate(0, 1.72, 0.068 + (r1 - r0 < 0.05 ? 0.002 : 0)), c, 0]);
    this.add(o, [new THREE.CircleGeometry(0.03, 16).translate(0, 1.72, 0.072), 0xc0282c, 0]); for (const [x, y, c] of [[0.05, 0.08, 0xffc531], [-0.09, -0.03, 0x3a8cd8], [0.02, -0.12, 0xffc531]]) this.add(o, [new THREE.CylinderGeometry(0.004, 0.008, 0.13, 6).rotateX(PI / 2).translate(x, 1.72 + y, 0.13), 0xc4ccd6, METAL], [box(0.035, 0.035, 0.04, x, 1.72 + y, 0.2), c, 0]);
    this.lit(o, [box(0.6, 0.03, 0.05, 0, 2.28, 0.18), 0xfff0c8]); this.add(o, [box(0.03, 0.03, 0.2, 0, 2.28, 0.08), 0x30343f, METAL]);
  },
  /** The stage: planks, a microphone, loudspeakers, and for a band also an accordion, a bass and a drum. */
  podium(o) {
    this.add(o, [box(3, 0.28, 2.1, 0, 0.14, 0), 0x6b4226, WOOD], [box(3.04, 0.05, 2.14, 0, 0.29, 0), 0x3a2417, WOOD], [cyl(0.15, 0.17, 0.03, 0, 0.33, 0.55), 0x15161c, METAL], [cyl(0.012, 0.012, 1.25, 0, 0.95, 0.55, 8), 0xc4ccd6, METAL], [new THREE.CapsuleGeometry(0.03, 0.07, 4, 10).rotateX(1.2).translate(0, 1.6, 0.58), 0x20242e, METAL]);
    for (const s of [-1, 1]) { this.add(o, [box(0.44, 1.05, 0.4, s * 1.22, 0.84, -0.7), 0x15161c, 0], ...[0.62, 1.08].map((y, i) => [new THREE.CylinderGeometry(i ? 0.1 : 0.16, i ? 0.1 : 0.16, 0.02, 20).rotateX(PI / 2).translate(s * 1.22, y, -0.49), 0x3a3f4b, METAL])); } this.lit(o, [box(2.9, 0.03, 0.03, 0, 0.2, 1.06), 0xff5a9a]);
    if (o.band) this.add(o, [new THREE.CylinderGeometry(0.3, 0.3, 0.3, 26).rotateX(PI / 2).translate(0.42, 0.62, -0.6), 0xb3202c, 0], [new THREE.CylinderGeometry(0.29, 0.29, 0.31, 26).rotateX(PI / 2).translate(0.42, 0.62, -0.6), 0xf4efe4, 0], [cyl(0.15, 0.15, 0.13, 0.86, 0.92, -0.42), 0xf4efe4, 0], [cyl(0.17, 0.17, 0.012, 0.1, 1.2, -0.75, 20), 0xd9a441, METAL], [cyl(0.008, 0.008, 0.88, 0.1, 0.75, -0.75, 6), 0xc4ccd6, METAL],
      [new THREE.SphereGeometry(0.27, 18, 12).scale(1, 1.25, 0.42).translate(-0.62, 0.68, -0.72), 0x8a4a1c, WOOD], [new THREE.SphereGeometry(0.21, 18, 12).scale(1, 1.1, 0.42).translate(-0.62, 1.08, -0.72), 0x8a4a1c, WOOD], [box(0.05, 0.85, 0.04, -0.62, 1.6, -0.7), 0x2a1a10, WOOD], [box(0.5, 0.36, 0.1, -0.1, 0.52, -0.25).rotateY(0.3), 0xb3202c, 0], ...[0, 1, 2, 3, 4].map((i) => [box(0.46, 0.33, 0.018, -0.1, 0.52, -0.18 + i * 0.03).rotateY(0.3), i % 2 ? 0xf4efe4 : 0x15161c, 0]));
    else { this.add(o, [box(0.8, 0.5, 0.05, 0, 1.95, -1.0), 0x15161c, 0]); this.lit(o, [box(0.72, 0.42, 0.01, 0, 1.95, -0.97), 0x2a3a8c], [box(0.5, 0.03, 0.012, 0, 2.0, -0.965), 0xffffff], [box(0.36, 0.03, 0.012, -0.07, 1.9, -0.965), 0xffc531]); }
  },
  /** Desk with the till and the book, where the owner decides everything. */
  ledger(o) {
    this.add(o, [box(1.1, 1.02, 0.62, 0, 0.51, 0), 0x6b4226, WOOD], [box(1.18, 0.05, 0.7, 0, 1.045, 0), 0x3a2417, WOOD], [box(0.44, 0.2, 0.36, -0.25, 1.17, -0.04), 0x8c2030, METAL], [box(0.4, 0.2, 0.05).rotateX(-0.35).translate(-0.25, 1.33, -0.16), 0xc9962f, METAL], [box(0.3, 0.06, 0.03, -0.25, 1.47, -0.19), 0xf4efe4, 0]);
    for (let i = 0; i < 9; i++) this.add(o, [cyl(0.017, 0.017, 0.02, -0.33 + (i % 3) * 0.08, 1.28, 0 + Math.floor(i / 3) * 0.045, 8), 0xf4efe4, 0]); for (const s of [-1, 1]) this.add(o, [box(0.19, 0.012, 0.27).rotateZ(s * 0.08).translate(0.28 + s * 0.095, 1.08, 0.04), 0xf2ead6, 0]); this.add(o, [cyl(0.006, 0.006, 0.16, 0.44, 1.12, 0.12, 6).rotateZ(0.05), 0x26548c, 0]);
  },

  // ---- Before the opening
  webs(o, { h }) { for (const [x, y, z, s] of [[0, h - 0.2, 0, 1], [-0.4, h - 0.5, 0.05, 0.7], [0.1, 1.5, 0.1, 0.8]]) for (let i = 0; i < 5; i++) { const a = PI + i * PI / 8; this.add(o, [box(1.1 * s, 0.006, 0.006, -0.55 * s, 0, 0).rotateZ(a - PI).translate(x + 0.2, y, z), 0xd9dde2, 0]); if (i < 4) for (const r of [0.35, 0.65, 0.95]) this.add(o, [box(0.4 * r * s, 0.005, 0.005).rotateZ(a - PI + PI / 2 + 0.2).translate(x + 0.2 - Math.cos(a - PI + 0.2) * r * s, y - Math.sin(a - PI + 0.2) * r * s, z), 0xd9dde2, 0]); } this.add(o, [ball(0.035, -0.25, 1.75, 0.12, 8), 0x15161c, 0]); },
  glass(o) { for (let i = 0; i < 22; i++) { const a = this.rnd() * 6.3, r = 0.15 + this.rnd() * 0.8; this.add({ ...o, x: o.x + Math.sin(a) * r, z: o.z + Math.cos(a) * r, yaw: a * 3 }, [new THREE.CylinderGeometry(0.03 + 0.05 * this.rnd(), 0.02, 0.008, 3).translate(0, 0.012, 0), i % 3 ? 0xbfd8e0 : 0x4f8a5c, METAL]); } this.add({ ...o, yaw: 1 }, [new THREE.CylinderGeometry(0.04, 0.04, 0.2, 10).rotateZ(PI / 2).translate(0.25, 0.045, 0.1), 0x2f6b45, 0]); },
  heap(o) { for (const [x, y, z, w, r, c] of [[-0.35, 0.28, 0, 0.56, 0.1, 0x8a6a44], [0.35, 0.25, 0.1, 0.5, -0.3, 0x7a5a38], [-0.1, 0.8, -0.05, 0.48, 0.5, 0x94734c]]) { this.add(o, [box(w, w * 0.9, w).rotateY(r).translate(x, y, z), c, WOOD]); for (const k of [-0.3, 0.3]) this.add(o, [box(w + 0.03, 0.05, w + 0.03).rotateY(r).translate(x, y + k * w, z), 0x5c4630, WOOD]); } this.add(o, [box(0.9, 0.04, 0.5).rotateZ(0.5).translate(0.55, 0.45, -0.3), 0x6a6058, CLOTH]); },
  planks(o) { for (const [y, r] of [[1.4, 0.06], [1.75, -0.1], [2.1, 0.04], [2.35, 0.14]]) this.add(o, [box(1.9, 0.2, 0.05).rotateZ(r).translate(0, y, 0.12), y > 2 ? 0x7a6248 : 0x8a7050, WOOD], ...[-0.8, 0.8].map((x) => [ball(0.018, x, y + x * r, 0.15, 6), 0x9aa4b5, METAL])); },
  broken(o) { this.add(o, [box(1.05, 0.07, 1.6).rotateZ(1.25).translate(0, 0.5, 0), 0x6a4c30, WOOD], [box(0.1, 0.8, 0.1).rotateZ(0.4).translate(0.4, 0.3, 0.5), 0x5c4630, WOOD], [box(0.1, 0.8, 0.1).rotateZ(0.9).translate(0.45, 0.35, -0.5), 0x5c4630, WOOD], [box(0.35, 0.05, 1.4).rotateX(0.35).translate(-0.6, 0.28, 0.1), 0x6a4c30, WOOD]); },

  // ---- Things that belong to the whole room
  /** Signs, what hangs on the walls and under the ceiling. */
  pubDress(room, L) {
    const { w, d, h, stop } = room, W = w / 2, D = d / 2, { set, who, ready, party } = stop, at = { x: 0, z: 0 };
    if (!ready) { this.sign('ZATVORENO', 1.8, 0.4, -1.2, h - 0.62, -D + 0.06, 0, { bg: '#4a4038', fg: '#a89a88' }); return; }
    this.sign(who.nick, Math.min(3.4, who.nick.length * 0.24 + 0.8), 0.46, -1.2, h - 0.6, -D + 0.06, 0, { raw: true, bg: '#2a1a10', fg: '#ffd98a', edge: '#c9962f' });
    const lamp = new THREE.PointLight(0xffe2b8, 5, 5.5, 1.5); lamp.position.set(-1.2, h - 0.5, -D + 2.6); this.group.add(lamp); // over the bar
    if (set.wallart === 'skis') for (const x of [-W + 0.12]) for (const s of [-1, 1]) this.add({ x, z: 0.9, yaw: PI / 2, y: 2.75 }, [box(0.1, 1.9, 0.03).rotateZ(s * 0.9), s > 0 ? 0xb3202c : 0xc9962f, WOOD]);
    if (set.wallart === 'antlers') for (const x of [W - 3.6, W - 2.3]) { const p = { x, z: -D + 0.1, y: 2.5 }; this.add(p, [new THREE.CylinderGeometry(0.17, 0.12, 0.08, 6).rotateX(PI / 2), 0x3a2417, WOOD]); for (const s of [-1, 1]) this.add(p, [new THREE.TorusGeometry(0.3, 0.028, 6, 12, 2).rotateZ(s > 0 ? -0.6 : 1.75).translate(s * 0.28, 0.3, 0.12), 0xe6d8b8, 0], [cyl(0.012, 0.024, 0.24, s * 0.42, 0.52, 0.12, 6), 0xe6d8b8, 0]); }
    if (set.wallart === 'neon') { const t = who.nick.toUpperCase(), m = textPlane(t, Math.min(3.4, t.length * 0.3 + 0.5), 0.62, { raw: true, bg: '#160d1c', fg: '#ff8ad0', edge: '#ff3a9a', glow: '#ff3a9a' }); m.position.set(-W + 0.06, 2.62, D - 2.4); m.rotation.y = PI / 2; this.group.add(m); }
    if (set.bulbs !== 'none') for (let i = 0; i < 40; i++) { const t = i / 39, sag = 0.26 * Math.sin(t * PI * 6) ** 2; this.lit(at, [ball(0.04, -W + 0.3 + t * (w - 0.6), h - 0.42 - sag, D - 1.1), set.bulbs === 'warm' ? 0xffd98a : [0xffc531, 0xff5a4a, 0x59d98a, 0x5ab8ff][i % 4]]); }
    if (set.ball === 'disco' || party) { const g = this.disco = new THREE.Group(), r = 0.27; g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(r, 4), this.mirror ??= new THREE.MeshStandardMaterial({ color: 0xcfd6e6, roughness: 0.22, metalness: 0.25, flatShading: true, emissive: 0x4a5070 }))); g.position.set(W * 0.1, h - 0.75, 0.6); this.group.add(g); this.add(at, [cyl(0.01, 0.01, 0.5, W * 0.1, h - 0.28, 0.6, 6), 0x15161c, 0]); }
    if (party) { this.beams = PARTY.slice(0, 3).map((c, i) => { const l = new THREE.PointLight(c, 26, 9, 1.5); l.position.set((i - 1) * w * 0.28, h - 0.7, 0.8); this.group.add(l); return l; }); this.dots = new THREE.InstancedMesh(new THREE.CircleGeometry(0.09, 10).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), 60); for (let i = 0; i < 60; i++) this.dots.setColorAt(i, C.set(PARTY[i % PARTY.length])); this.dots.frustumCulled = false; this.group.add(this.dots); }
  },
  pubFolk(room, person, bare) {
    const { host, stop } = room; if (host) { person(host, { ...bare(), head: 'hair', pattern: 'block', cut: 'normal', neck: 'none', gloves: 0xe0ac7e, pants: 0x20242e, ...STAFF[stop.waiter] }); this.keeper = this.people.at(-1); }
  },
  pubUpdate(dt) {
    const t = this.time; if (this.cam) { this.cam.getWorldDirection(V); for (const o of this.people) if (o !== this.keeper || !this.barFolk) { const { pos } = o.p, c = this.cam.position; o.rider.root.visible = (pos.x - c.x) * V.x + (pos.y + 1 - c.y) * V.y + (pos.z - c.z) * V.z > -0.8; } } // nobody is drawn behind my back if (this.disco) this.disco.rotation.y = t * 0.7;
    if (this.beams) { this.beams.forEach((l, i) => { l.color.set(PARTY[(Math.floor(t * 1.05) + i) % PARTY.length]); l.intensity = 14 + 16 * Math.abs(Math.sin(t * 3.3 + i)); }); const { w, d } = this.room; for (let i = 0; i < 60; i++) { const a = i * 2.4 + t * 0.35, r = 0.6 + (i % 12) * 0.62; M.makeTranslation(Math.max(-w / 2 + 0.2, Math.min(w / 2 - 0.2, w * 0.05 + Math.sin(a) * r)), 0.035, Math.max(-d / 2 + 0.2, Math.min(d / 2 - 0.2, 0.6 + Math.cos(a) * r))); this.dots.setMatrixAt(i, M); } this.dots.instanceMatrix.needsUpdate = true; }
  },
  pubClose() { this.disco = this.beams = this.keeper = this.barFolk = this.hand = null; this.dots?.dispose(); this.dots = null; },

  // ---- Behind the bar
  /** The guests who will come, and the glass in my hand. */
  openBar() {
    if (this.barFolk) return; const rnd = mulberry32(this.room.seed + 5), person = this.person; this.barFolk = Array.from({ length: LOOKS }, () => { const l = { ...randomLook(rnd), glasses: 'none', goggles: null, pack: 'none', hood: 'down' }; if (['helmet', 'visor', 'ears'].includes(l.head)) l.head = rnd() < 0.5 ? 'beanie' : 'hair'; person({ x: 0, z: 0, yaw: PI }, l); const p = this.people.pop(); p.rider.root.visible = false; return p; });
    if (this.keeper) this.keeper.rider.root.visible = false; const g = this.hand = new THREE.Group(), { bar } = this.room; g.position.set(bar.x, 1.115, bar.z + 0.12); this.group.add(g);
    const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); g.add(m); return m; }; this.cup = { glass: add(new THREE.CylinderGeometry(0.066, 0.058, 0.2, 20, 1, true).translate(0, 0.1, 0), new THREE.MeshStandardMaterial({ color: 0xdff0f6, transparent: true, opacity: 0.32, roughness: 0.1, side: THREE.DoubleSide, depthWrite: false })), drink: add(new THREE.CylinderGeometry(0.06, 0.055, 0.19, 20).translate(0, 0.095, 0), new THREE.MeshStandardMaterial({ roughness: 0.35 })), foam: add(new THREE.CylinderGeometry(0.063, 0.06, 0.028, 20), new THREE.MeshStandardMaterial({ color: 0xfaf4e6, roughness: 0.9 })), line: add(new THREE.TorusGeometry(0.067, 0.003, 6, 24).rotateX(PI / 2).translate(0, 0.17, 0), new THREE.MeshBasicMaterial({ color: 0xffc531 })), plate: add(new THREE.CylinderGeometry(0.17, 0.11, 0.03, 28).translate(0, 0.015, 0), new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.4 })), food: add(new THREE.SphereGeometry(0.12, 18, 9, 0, 6.3, 0, PI / 2).scale(1, 0.5, 1).translate(0, 0.03, 0), new THREE.MeshStandardMaterial({ color: 0xb9743a, roughness: 0.8 })) };
  },
  drawBar(dt, shift) {
    const { room } = this, { bar } = room, used = new Set(); for (const g of shift.guests) {
      const o = this.barFolk[g.look], k = shift.way(g), p = o.p; used.add(g.look); const x1 = bar.x + SLOTS[g.slot], z1 = bar.z + 1.02, x0 = 0, z0 = room.d / 2 - 0.9, e = k, going = g.state === 'come' || g.state === 'glad' || g.state === 'cross', x = x0 + (x1 - x0) * e, z = z0 + (z1 - z0) * e, back = g.state === 'glad' || g.state === 'cross';
      p.pos.set(room.x + x, room.y, room.z + z); p.speed = going && k < 1 ? 3 : 0; p.vel.set(0, 0, 0); p.yaw = back ? Math.atan2(x0 - x1, z0 - z1) : k < 1 ? Math.atan2(x1 - x0, z1 - z0) : PI; p.gesture = g.state === 'wait' && g.left < 6 ? 2 : g.state === 'glad' && k > 0.6 ? 4 : 0; o.rider.root.visible = true; o.rider.animate(dt, p, p.pos, 9.8);
    }
    this.barFolk.forEach((o, i) => { if (!used.has(i)) o.rider.root.visible = false; }); const c = shift.cup, u = this.cup, wet = c && poured(c.id); u.glass.visible = u.drink.visible = u.line.visible = !!wet; u.plate.visible = u.food.visible = !!c && !wet; u.foam.visible = !!wet && c.id === 'pivo' && c.fill > 0.1;
    if (wet) { const k = Math.max(0.02, Math.min(1.06, c.fill)); u.drink.scale.set(1, k, 1); u.drink.material.color.set(GLASS[c.id] ?? 0xe6e0c8); u.drink.material.emissive.copy(u.drink.material.color).multiplyScalar(0.3); u.foam.position.y = 0.19 * k + 0.01; } else if (c) u.food.scale.setScalar(0.4 + 0.6 * Math.min(1, c.fill));
  },
  closeBar() { if (!this.barFolk) return; for (const p of this.barFolk) p.rider.dispose(); this.barFolk = null; if (this.keeper) this.keeper.rider.root.visible = true; this.hand.traverse((m) => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); } }); this.hand.removeFromParent(); this.hand = null; },
};
const M = new THREE.Matrix4(), C = new THREE.Color(), V = new THREE.Vector3();
