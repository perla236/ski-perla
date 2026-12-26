// Draws the room you are in: a scene of its own, built when you open the door and thrown away after.
import * as THREE from '../vendor/three.module.js';
import { roomOf, isDeep } from './rooms.js';
import { merge } from './scenery.js';
import { painted, WOOD, PLASTER, STONE, METAL, CLOTH } from './surfaces.js';
import { lean } from './sculpt.js';
import { textPlane } from './buildings.js';
import { buildParts, solid } from './figure.js';
import { CATALOG, wear } from './economy.js';
import { DEFAULT_LOOK, randomLook } from './profile.js';
import { Rider } from './rider.js';
import { mulberry32 } from './world.js';
import { GROUPS } from './homesave.js';
import { homeFurniture } from './homeroom.js';
import { pubFurniture, pubLook } from './pubroom.js';
import { caveParts } from './cavedraw.js';

const PI = Math.PI, box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), cyl = (a, b, h, x = 0, y = 0, z = 0, n = 16) => new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z), ball = (r, x, y, z, n = 10) => new THREE.SphereGeometry(r, n, 7).translate(x, y, z);
const LOOKS = {
  pub: { wall: 0x9a6a3c, wood: 0x5c3a22, floor: 0x7a4e2e, cloth: 0xb3202c, light: 0xffe0b8, sky: 0xfff0dc, dim: 1.15 },
  pizzeria: { wall: 0xe6d3ae, wood: 0x6b4226, floor: 0x8b8f99, cloth: 0x2f7d46, light: 0xffe2bc, sky: 0xfff4e4, dim: 1 },
  bakery: { wall: 0xe9dcc4, wood: 0x9a6a3c, floor: 0x7a4e2e, cloth: 0xd98a3a, light: 0xffe6c4, sky: 0xfff4e4, dim: 0.95 },
  clinic: { wall: 0xdfe8ea, wood: 0xc7d2d8, floor: 0xa9b8be, cloth: 0x4aa3b8, light: 0xf2f8ff, sky: 0xffffff, dim: 0.62 },
  shop: { wall: 0xcfd3da, wood: 0x9a6a3c, floor: 0x5c3a22, cloth: 0x1c2434, light: 0xfff0dc, sky: 0xffffff, dim: 1.35 },
};

/** Colours of a cabin as its owner chose them. */
const homeLook = ({ wall, floor, cloth }) => ({ wall: GROUPS.wall.list[wall].color, planks: ['pine', 'oak'].includes(wall), wood: 0x5c3a22, floor: GROUPS.floor.list[floor].color, cloth: GROUPS.cloth.list[cloth].color, light: 0xffe0b8, sky: 0xfff0dc, dim: wall === 'oak' ? 1.25 : wall === 'pine' ? 1.15 : 0.9 });

/** Mountains outside the window; made once. */
let outside = null;
function outsideMap() {
  if (outside) return outside;
  const c = document.createElement('canvas'); c.width = 256; c.height = 192; const g = c.getContext('2d'), sky = g.createLinearGradient(0, 0, 0, 150); sky.addColorStop(0, '#5f9be0'); sky.addColorStop(1, '#e6f1fb'); g.fillStyle = sky; g.fillRect(0, 0, 256, 192);
  const hill = (y, a, f, s, color) => { g.fillStyle = color; g.beginPath(); g.moveTo(0, 192); for (let x = 0; x <= 256; x += 4) g.lineTo(x, y - a * Math.abs(Math.sin(x * f + s)) - a * 0.4 * Math.sin(x * f * 2.7 + s)); g.lineTo(256, 192); g.fill(); };
  hill(120, 52, 0.021, 0.6, '#b9cbe2'); hill(128, 30, 0.033, 2, '#dfe9f5'); hill(158, 14, 0.017, 1, '#f8fbff');
  for (let i = 0; i < 26; i++) { const x = (i * 47) % 256, y = 156 + (i * 13) % 26, h = 16 + (i * 7) % 14; g.fillStyle = i % 2 ? '#274a3c' : '#355c4a'; g.beginPath(); g.moveTo(x, y - h); g.lineTo(x - h * 0.3, y); g.lineTo(x + h * 0.3, y); g.fill(); }
  outside = new THREE.CanvasTexture(c); outside.colorSpace = THREE.SRGBColorSpace; return outside;
}

export class Interior {
  constructor() { this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(0x0b0c12); this.room = null; this.time = 0; }

  open(stop, fine) {
    const spare = this.spare = new Map(); if (this.room?.kind === 'mypub' && stop.kind === 'mypub') { this.closeBar(); for (const o of this.people) if (o.key) { const l = spare.get(o.key) || []; l.push(o.rider); spare.set(o.key, l); o.rider.root.removeFromParent(); } this.people = this.people.filter((o) => !o.key); } // the same guests, whatever was rearranged
    this.close();
    const room = this.room = roomOf(stop), L = this.look = room.kind === 'home' ? homeLook(stop.set) : room.kind === 'mypub' ? pubLook(stop) : LOOKS[room.kind], g = this.group = new THREE.Group(); g.position.set(room.x, room.y, room.z); this.scene.add(g);
    this.fine = fine; this.key = null; this.rnd = mulberry32(room.seed); this.cold = room.kind === 'mypub' && !(stop.done >> 5 & 1); this.parts = []; this.shine = []; this.people = []; this.flames = []; this.bulbs = [];
    const cave = room.kind === 'cave'; if (cave) this.cave(room); else this.shell(room, L); for (const o of room.items) this[o.type]?.(o, room, L); if (room.kind === 'mypub') this.pubDress(room, L);
    if (cave) { const rock = new THREE.Mesh(this.hull, painted()); rock.receiveShadow = true; g.add(rock); }
    const mesh = new THREE.Mesh(merge(this.parts), painted()); mesh.castShadow = mesh.receiveShadow = true; g.add(mesh);
    const glow = new THREE.Mesh(merge(this.shine), this.glowMat ??= new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })); g.add(glow);
    if (cave) this.caveLights(room, fine); else { this.lights(room, L, fine); this.folk(room); } for (const l of spare.values()) for (const r of l) r.dispose(); return room;
  }
  close() {
    if (!this.room) return;
    this.closeBar(); this.pubClose(); for (const p of this.people) p.rider.dispose();
    this.group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); if (o.material.map && o.material.map !== outside) { o.material.map.dispose(); o.material.dispose(); } } if (o.isLight) o.dispose?.(); });
    this.host?.root.removeFromParent(); this.host = null; this.fireAt = null; this.group.removeFromParent(); this.room = null; this.people = []; this.flames = []; this.views = [];
  }

  /** Adds parts [geometry, colour, kind] turned and moved to a place. */
  add(o, ...list) { for (const [g, c, k] of list) this.parts.push([g.rotateY(o.yaw || 0).translate(o.x, o.y || 0, o.z), c, k]); }
  lit(o, ...list) { for (const [g, c] of list) this.shine.push([g.rotateY(o.yaw || 0).translate(o.x, o.y || 0, o.z), c, 0]); }
  sign(text, w, h, x, y, z, yaw, style) { const m = textPlane(text, w, h, style); m.position.set(x, y, z); m.rotation.y = yaw; this.group.add(m); return m; }

  shell({ w, d, h, kind }, L) {
    const W = w / 2, D = d / 2, at = { x: 0, z: 0 }, wood = kind === 'pub' || !!L.planks, skin = wood ? WOOD : PLASTER;
    this.add(at, [box(w, 0.2, d, 0, -0.1, 0), L.floor, kind === 'pizzeria' ? STONE : kind === 'clinic' ? 0 : WOOD], [box(w, 0.2, d, 0, h + 0.1, 0), kind === 'clinic' ? 0xe9eef0 : kind === 'shop' ? 0x3a3f4b : 0x8a5a34, kind === 'clinic' || kind === 'shop' ? PLASTER : WOOD]);
    this.add(at, [box(w + 0.4, h, 0.2, 0, h / 2, -D - 0.1), L.wall, skin], [box(w + 0.4, h, 0.2, 0, h / 2, D + 0.1), L.wall, skin], [box(0.2, h, d, -W - 0.1, h / 2, 0), L.wall, skin], [box(0.2, h, d, W + 0.1, h / 2, 0), L.wall, skin]);
    // Lower panels, skirting and beams
    if (kind !== 'clinic') for (const [ww, dd, x, z] of [[w, 0.05, 0, -D + 0.02], [w, 0.05, 0, D - 0.02], [0.05, d, -W + 0.02, 0], [0.05, d, W - 0.02, 0]]) this.add(at, [box(ww, 1.05, dd, x, 0.52, z), L.wood, WOOD], [box(ww + 0.03, 0.07, dd + 0.05, x, 1.08, z), 0x3a2417, WOOD]);
    if (kind !== 'clinic') for (let z = -D + 1.2; z < D; z += 1.9) this.add(at, [box(w, 0.24, 0.2, 0, h - 0.12, z), 0x3a2417, WOOD]);
    if (wood) for (const x of [-W + 0.12, W - 0.12]) for (const z of [-D + 0.12, D - 0.12]) this.add(at, [box(0.26, h, 0.26, x, h / 2, z), 0x4a2e1a, WOOD]);
    // Door with a frame and a mat
    this.add({ x: 0, z: D - 0.02 }, [box(1.3, 2.25, 0.1, 0, 1.12, 0), 0x3a2417, WOOD], [box(0.12, 2.45, 0.16, -0.72, 1.2, 0), L.wood, WOOD], [box(0.12, 2.45, 0.16, 0.72, 1.2, 0), L.wood, WOOD], [box(1.56, 0.14, 0.16, 0, 2.42, 0), L.wood, WOOD], [ball(0.05, 0.5, 1.05, -0.1), 0xc9962f, METAL], [box(1.4, 0.02, 0.8, 0, 0.01, -0.75), 0x3b3f49, CLOTH]);
    this.sign('IZLAZ', 0.62, 0.2, 0, 2.66, D - 0.03, PI, { bg: '#0d5c36', fg: '#ffffff' });
    // Windows to the mountain
    this.views = []; const pane = (x, z, yaw, ww = 1.5) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(ww, 1.15), new THREE.MeshBasicMaterial({ map: outsideMap() })), o = { x, z, yaw, y: 1.85 }; m.position.set(x, 1.85, z).addScaledVector(V.set(Math.sin(yaw), 0, Math.cos(yaw)), 0.03); m.rotation.y = yaw; this.group.add(m); this.views.push(m.material);
      this.add(o, [box(ww + 0.2, 0.1, 0.14, 0, 0.62, 0.03), L.wood, WOOD], [box(ww + 0.3, 0.1, 0.3, 0, -0.62, 0.08), L.wood, WOOD], [box(0.1, 1.3, 0.12, -ww / 2 - 0.03, 0, 0.03), L.wood, WOOD], [box(0.1, 1.3, 0.12, ww / 2 + 0.03, 0, 0.03), L.wood, WOOD], [box(0.05, 1.15, 0.07, 0, 0, 0.04), L.wood, WOOD], [box(ww, 0.05, 0.07, 0, 0.05, 0.04), L.wood, WOOD]);
      if (kind !== 'clinic' && kind !== 'shop') for (const s of [-1, 1]) for (let i = 0; i < 3; i++) this.add(o, [cyl(0.075, 0.095, 1.35, s * (ww / 2 + 0.02 - i * 0.1), -0.02, 0.15, 8), L.cloth, CLOTH]);
    };
    if (kind === 'shop') { pane(-4.6, D, PI, 2.6); pane(4.4, D, PI, 2.6); }
    else { pane(-W * 0.55, D, PI); pane(W * 0.62, D, PI); if (kind !== 'home' && kind !== 'mypub') pane(W, kind === 'clinic' ? -0.9 : 1.6, -PI / 2, 1.7); if (!['pub', 'home', 'mypub'].includes(kind)) pane(-W, 0.4, PI / 2, 1.7); }
    if (kind === 'pub' || kind === 'bakery' || kind === 'home' || (kind === 'mypub' && w > 13)) this.add(at, [new THREE.CylinderGeometry(1.5, 1.5, 0.02, 28).scale(1.25, 1, 0.8).translate(0, 0.012, 0.9), L.cloth, CLOTH], [new THREE.CylinderGeometry(1.2, 1.2, 0.024, 28).scale(1.25, 1, 0.8).translate(0, 0.013, 0.9), 0xe8dcc6, CLOTH], [new THREE.CylinderGeometry(0.9, 0.9, 0.028, 28).scale(1.25, 1, 0.8).translate(0, 0.014, 0.9), L.cloth, CLOTH]);
    // Coloured bulbs under the ceiling
    if (kind === 'pub') for (let i = 0; i < 26; i++) { const t = i / 25, z = -D + 2.6, sag = 0.3 * Math.sin(t * PI * 5) ** 2; this.lit(at, [ball(0.045, -W + 0.3 + t * (w - 0.6), h - 0.42 - sag, z + 2.6 * Math.sin(t * PI)), [0xffc531, 0xff5a4a, 0x59d98a, 0x5ab8ff][i % 4]]); }
    if (kind === 'pub') { // old skis, antlers and pictures
      for (const s of [-1, 1]) this.add({ x: -W + 0.12, z: 1.2, yaw: PI / 2, y: 2.75 }, [box(0.1, 1.9, 0.03).rotateZ(s * 0.9), s > 0 ? 0xb3202c : 0xc9962f, WOOD]);
      const horn = { x: 1.9, z: -D + 0.1, y: 2.65 }; this.add(horn, [new THREE.CylinderGeometry(0.17, 0.12, 0.08, 6).rotateX(PI / 2), 0x3a2417, WOOD]); for (const s of [-1, 1]) this.add(horn, [new THREE.TorusGeometry(0.3, 0.028, 6, 12, 2).rotateZ(s > 0 ? -0.6 : 1.75).translate(s * 0.28, 0.3, 0.12), 0xe6d8b8, 0], [cyl(0.012, 0.024, 0.24, s * 0.42, 0.52, 0.12, 6), 0xe6d8b8, 0], [cyl(0.012, 0.024, 0.2, s * 0.22, 0.42, 0.12, 6), 0xe6d8b8, 0]);
      this.cuckoo({ x: 4.6, z: -D + 0.12, y: 2.5 });
    }
    const names = { pub: 'NA ZDRAVLJE!', pizzeria: 'PIZZA IZ KRUŠNE PEĆI', bakery: 'TOPLO PECIVO', clinic: 'PRVA POMOĆ', shop: 'SERVIS I NAJAM' };
    if (names[kind]) this.sign(names[kind], 2.6, 0.42, kind === 'shop' ? 4.4 : kind === 'clinic' ? -1.6 : kind === 'bakery' ? -0.8 : -1.4, h - 0.62, -D + 0.06, 0, kind === 'clinic' ? { bg: '#d8202f' } : { bg: '#2a1a10', fg: '#ffd98a', edge: '#c9962f' });
  }
  cuckoo(o) { this.add(o, [box(0.4, 0.44, 0.2), 0x5c3a22, WOOD], [box(0.38, 0.04, 0.3).rotateZ(0.6).translate(-0.13, 0.3, 0.03), 0x3a2417, WOOD], [box(0.38, 0.04, 0.3).rotateZ(-0.6).translate(0.13, 0.3, 0.03), 0x3a2417, WOOD], [new THREE.CylinderGeometry(0.13, 0.13, 0.03, 18).rotateX(PI / 2).translate(0, -0.02, 0.11), 0xf2ead6, 0], [box(0.015, 0.1, 0.01, 0, 0.02, 0.13), 0x15161c, 0], [cyl(0.02, 0.02, 0.5, -0.06, -0.45, 0.04, 6), 0xb8862d, METAL], [cyl(0.02, 0.02, 0.38, 0.07, -0.4, 0.04, 6), 0xb8862d, METAL]); }

  // ---- Furniture; each stands at the origin facing +z
  bar(o, room, L) {
    this.add(o, [box(5.4, 1.02, 0.62, 0, 0.51, 0), L.wood, WOOD], [box(5.6, 0.09, 0.8, 0, 1.07, 0), 0x3a2417, WOOD], [new THREE.CylinderGeometry(0.03, 0.03, 5.3, 8).rotateZ(PI / 2).translate(0, 0.2, 0.42), 0xb8862d, METAL]);
    for (let x = -2.4; x < 2.5; x += 0.8) this.add(o, [box(0.68, 0.72, 0.03, x, 0.55, 0.32), 0x7a4e2e, WOOD]);
    this.add(o, [cyl(0.07, 0.09, 0.42, 1.2, 1.32, 0), 0xc9962f, METAL], [new THREE.CylinderGeometry(0.035, 0.035, 0.42, 8).rotateZ(PI / 2).translate(1.2, 1.5, 0), 0xc9962f, METAL], [cyl(0.02, 0.03, 0.2, 1.06, 1.62, 0.02, 8), 0x15161c, 0], [cyl(0.02, 0.03, 0.2, 1.34, 1.62, 0.02, 8), 0x15161c, 0]);
    for (const [x, c] of [[-1.9, 0xe8a531], [-1.6, 0xe8a531], [0.4, 0xb5651d]]) this.mug({ ...o, x: o.x + x, y: 1.115 }, c);
    if (room.kind === 'pizzeria') this.add({ ...o, x: o.x - 0.7, y: 1.13 }, [cyl(0.24, 0.24, 0.03), 0xd89a4e, 0], [cyl(0.21, 0.21, 0.035), 0xffc95e, 0], ...[0, 1, 2, 3, 4].map((i) => [cyl(0.04, 0.04, 0.045, Math.sin(i * 1.26) * 0.13, 0, Math.cos(i * 1.26) * 0.13, 8), 0xc0392b, 0]));
  }
  mug(o, c) { this.add(o, [cyl(0.052, 0.048, 0.15, 0, 0.075, 0, 12), c, 0], [cyl(0.055, 0.053, 0.035, 0, 0.165, 0, 12), 0xf4efe4, 0], [new THREE.TorusGeometry(0.04, 0.01, 5, 10).translate(0.07, 0.08, 0), 0xdfe6ea, 0]); }
  back(o, room, L) {
    const half = o.half || 2.7; this.add(o, [box(half * 2, 0.95, 0.5, 0, 0.47, 0.02), L.wood, WOOD], [box(half * 2, 2.3, 0.06, 0, 1.2, -0.24), 0x4a2e1a, WOOD]);
    const goods = room.kind === 'bakery' ? 'bread' : o.shelf || 'bottles';
    for (const y of [1.0, 1.5, 2.0]) {
      this.add(o, [box(half * 2, 0.05, 0.34, 0, y, -0.05), 0x3a2417, WOOD]);
      for (let x = -half + 0.2; x < half - 0.1; x += goods === 'bottles' ? 0.17 : 0.34) {
        const k = this.rnd(); if (k < 0.14) continue; const at = { ...o, x: o.x + x, y: y + 0.025 };
        if (goods === 'bottles') { const c = [0x2f6b45, 0x7a4a24, 0xc9d8de, 0x8c2030, 0x2f5a8c, 0xd9a441][Math.floor(k * 47) % 6], h = 0.2 + 0.08 * ((k * 13) % 1); this.add(at, [cyl(0.042, 0.042, h, 0, h / 2, 0, 10), c, 0], [cyl(0.014, 0.034, 0.1, 0, h + 0.05, 0, 8), c, 0], [cyl(0.044, 0.044, h * 0.4, 0, h * 0.45, 0, 10), 0xeee3c8, 0]); }
        else if (goods === 'bread') this.add(at, [new THREE.SphereGeometry(0.11, 12, 8).scale(1.3, 0.75, 0.9).translate(0, 0.08, 0), k < 0.5 ? 0xc98438 : 0xa8642a, 0], [box(0.02, 0.012, 0.13, -0.05, 0.16, 0), 0xf0d9a8, 0], [box(0.02, 0.012, 0.13, 0.05, 0.16, 0), 0xf0d9a8, 0]);
        else this.add(at, [box(0.29, 0.2, 0.26, 0, 0.1, 0), [0xd8202f, 0x1c2434, 0xe9edf5, 0xff9d2e, 0x19b5e8][Math.floor(k * 31) % 5], 0], [box(0.3, 0.05, 0.27, 0, 0.19, 0), 0xc7ccd6, 0]);
      }
    }
  }
  fire(o, { h }) {
    this.add(o, [box(2.3, 1.35, 0.9, 0, 0.67, -0.05), 0x8b8f99, STONE], [box(1.5, h - 1.35, 0.7, 0, 1.35 + (h - 1.35) / 2, -0.12), 0x9a9ea8, STONE], [box(2.5, 0.14, 1.05, 0, 1.4, 0), 0x3a2417, WOOD], [box(1.15, 0.86, 0.03, 0, 0.52, 0.41), 0x14100e, 0], [box(2.3, 0.1, 0.5, 0, 0.05, 0.55), 0x8b8f99, STONE]);
    for (const [y, x, r] of [[0.19, -0.14, 0.2], [0.19, 0.17, -0.15], [0.3, 0, 0.08]]) this.add(o, [new THREE.CylinderGeometry(0.075, 0.075, 0.75, 8).rotateZ(PI / 2 + r).translate(x, y, 0.53), 0x4a2e1a, WOOD]);
    if (!this.cold) this.lit(o, [box(1.0, 0.05, 0.1, 0, 0.13, 0.45), 0xff6a1a]);
    const mat = this.fireMat ??= new THREE.MeshBasicMaterial({ color: 0xffa33a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    if (!this.cold) for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.55, 7).translate(0, 0.27, 0), mat), s = (i - 2.5) * 0.15; m.position.set(o.x + 0.55, 0.22, o.z + s); this.group.add(m); this.flames.push(m); }
    for (const x of [-0.8, -0.45, 0.6]) this.mug({ x: o.x + 0.2, z: o.z - x, y: 1.47 }, 0xc7703a);
    for (let i = 0; i < 9; i++) this.add({ x: o.x + 0.1, z: o.z + 1.75, yaw: PI / 2 }, [new THREE.CylinderGeometry(0.09, 0.09, 0.5, 8).rotateX(PI / 2).translate((i % 3 - 1) * 0.19, 0.1 + Math.floor(i / 3) * 0.17, 0), i % 2 ? 0x7a4e2e : 0x6b4226, WOOD]);
  }
  table(o, room, L) {
    this.add(o, [box(1.05, 0.07, 1.7, 0, 0.76, 0), 0x8a5a34, WOOD], [box(0.12, 0.72, 0.9, -0.3, 0.37, 0), L.wood, WOOD], [box(0.12, 0.72, 0.9, 0.3, 0.37, 0), L.wood, WOOD], [box(0.42, 0.012, 1.72, 0, 0.8, 0), L.cloth, CLOTH], [cyl(0.035, 0.04, 0.1, 0, 0.85, 0.1), 0xf4efe4, 0]);
    this.lit(o, [new THREE.ConeGeometry(0.018, 0.06, 6).translate(0, 0.94, 0.1), 0xffd070]);
    for (const [x, z] of [[-0.3, -0.45], [0.32, 0.4], [0.28, -0.3]]) if (this.rnd() < 0.75) this.mug({ x: o.x + x, z: o.z + z, y: 0.795 }, this.rnd() < 0.6 ? 0xe8a531 : 0x8c3a1c);
    if (this.rnd() < 0.7) this.add({ x: o.x - 0.24, z: o.z + 0.42, y: 0.8 }, [cyl(0.15, 0.11, 0.025, 0, 0.012, 0), 0xf2f2f2, 0], [cyl(0.11, 0.11, 0.03, 0, 0.035, 0), 0xc98438, 0]);
  }
  bench(o) { this.add(o, [box(0.38, 0.06, 1.6, 0, 0.39, 0), 0x7a4e2e, WOOD], [box(0.32, 0.37, 0.07, 0, 0.185, -0.6), 0x5c3a22, WOOD], [box(0.32, 0.37, 0.07, 0, 0.185, 0.6), 0x5c3a22, WOOD]); }
  round(o, r, L) { this.add(o, [cyl(0.5, 0.5, 0.05, 0, 0.76, 0, 24), 0x8a5a34, WOOD], [cyl(0.05, 0.05, 0.74, 0, 0.38, 0), 0x30343f, METAL], [cyl(0.26, 0.3, 0.04, 0, 0.02, 0), 0x30343f, METAL], [cyl(0.24, 0.24, 0.012, 0, 0.79, 0), L.cloth, CLOTH]); this.mug({ x: o.x + 0.2, z: o.z + 0.15, y: 0.79 }, 0xb5651d); }
  stool(o, r, L) { this.add(o, [cyl(0.2, 0.18, 0.07, 0, 0.385, 0), L.cloth, CLOTH], ...[0, 1, 2, 3].map((i) => [cyl(0.018, 0.022, 0.36, Math.sin(i * PI / 2 + 0.8) * 0.13, 0.18, Math.cos(i * PI / 2 + 0.8) * 0.13, 6), 0x3a2417, WOOD])); }
  barrel(o) { this.add(o, [new THREE.CylinderGeometry(0.3, 0.3, 0.9, 18, 6).translate(0, 0.45, 0), 0x7a4e2e, WOOD], [cyl(0.345, 0.345, 0.05, 0, 0.62, 0, 18), 0x30343f, METAL], [cyl(0.345, 0.345, 0.05, 0, 0.28, 0, 18), 0x30343f, METAL]); }
  jukebox(o) {
    this.add(o, [box(0.95, 1.15, 0.55, 0, 0.57, 0), 0x6b1f26, WOOD], [new THREE.CylinderGeometry(0.475, 0.475, 0.55, 24, 1, false, -PI / 2, PI).rotateX(-PI / 2).translate(0, 1.15, 0), 0x6b1f26, WOOD], [box(0.7, 0.4, 0.02, 0, 0.42, 0.285), 0x2a2f45, METAL], [box(0.62, 0.22, 0.02, 0, 0.86, 0.285), 0xf2ead6, 0]);
    this.lit(o, [new THREE.TorusGeometry(0.41, 0.03, 8, 24, PI).translate(0, 1.13, 0.29), 0xffb03a], [box(0.06, 0.95, 0.04, -0.41, 0.65, 0.28), 0xff4a6a], [box(0.06, 0.95, 0.04, 0.41, 0.65, 0.28), 0x3ac8ff], [new THREE.CircleGeometry(0.27, 20).translate(0, 1.16, 0.281), 0x7a5cff], ...[0, 1, 2, 3, 4].map((i) => [box(0.07, 0.03, 0.02, -0.22 + i * 0.11, 0.7, 0.3), 0xffe08a]));
  }
  stand(o) { this.add(o, [cyl(0.03, 0.03, 1.75, 0, 0.87, 0, 8), 0x3a2417, WOOD], [cyl(0.24, 0.27, 0.05, 0, 0.03, 0), 0x3a2417, WOOD]); for (let i = 0; i < 3; i++) this.add({ ...o, yaw: i * 2.1 }, [box(0.36, 0.72, 0.13, 0, 1.2, 0.13), [0x1c4fa8, 0xd8202f, 0x2f7d46][i], CLOTH], [box(0.09, 0.6, 0.1, -0.21, 1.22, 0.13), [0x1c4fa8, 0xd8202f, 0x2f7d46][i], CLOTH]); }
  oven(o, room) {
    this.add(o, [box(1.9, 1, 1.6, 0, 0.5, 0), 0x8b8f99, STONE], [new THREE.SphereGeometry(0.95, 20, 10, 0, PI * 2, 0, PI / 2).scale(1, 0.95, 0.85).translate(0, 1, 0), 0xb9623e, STONE], [box(0.35, room.h - 1.7, 0.35, 0, 1.7 + (room.h - 1.7) / 2, -0.3), 0x7d5a4a, STONE], [box(0.7, 0.42, 0.1, 0, 1.23, 0.76), 0x14100e, 0]);
    this.lit(o, [box(0.52, 0.2, 0.03, 0, 1.15, 0.82), 0xff7a22], [box(0.3, 0.12, 0.03, 0, 1.17, 0.835), 0xffd070]);
  }
  case(o) {
    this.add(o, [box(3, 0.55, 0.75, 0, 0.27, 0), 0x9a6a3c, WOOD], [box(3, 0.05, 0.75, 0, 0.9, -0.02), 0xc7ccd6, METAL], [box(3.04, 0.06, 0.8, 0, 1.24, 0), 0x5c3a22, WOOD], [box(0.05, 0.68, 0.75, -1.48, 0.9, 0), 0x5c3a22, WOOD], [box(0.05, 0.68, 0.75, 1.48, 0.9, 0), 0x5c3a22, WOOD]);
    for (const y of [0.56, 0.93]) for (let i = 0; i < 11; i++) { const x = -1.3 + i * 0.26, at = { x: o.x + x, z: o.z + 0.12, y }; if (i % 3 === 0) this.add(at, [new THREE.TorusGeometry(0.075, 0.042, 7, 14).rotateX(PI / 2).translate(0, 0.05, 0), 0xd89a4e, 0], [new THREE.TorusGeometry(0.075, 0.036, 7, 14).rotateX(PI / 2).translate(0, 0.066, 0), [0xff7ab8, 0x5a2f1a, 0xf4f4f4][i % 9 / 3 | 0], 0]); else if (i % 3 === 1) this.add(at, [new THREE.TorusGeometry(0.08, 0.05, 6, 10, 3.6).rotateX(PI / 2).translate(0, 0.05, 0), 0xc98438, 0]); else this.add(at, [new THREE.SphereGeometry(0.1, 10, 7).scale(1, 0.7, 1).translate(0, 0.06, 0), 0xb8742f, 0]); }
    this.lit(o, [box(2.9, 0.02, 0.04, 0, 1.2, 0.3), 0xfff0c8]);
  }
  till(o) { this.add(o, [box(2.8, 0.98, 0.7, 0, 0.49, 0), 0x2a2f45, METAL], [box(2.9, 0.07, 0.82, 0, 1.01, 0), 0x9a6a3c, WOOD], [box(0.34, 0.2, 0.3, -0.7, 1.15, 0), 0x15161c, 0], [box(0.3, 0.2, 0.03).rotateX(-0.3).translate(-0.7, 1.34, 0), 0x23283a, METAL]); this.lit(o, [box(2.7, 0.04, 0.02, 0, 0.12, 0.36), 0x19e0ff]); for (const x of [0.3, 0.55, 0.8]) this.add({ ...o, x: o.x + x, y: 1.05 }, [box(0.18, 0.1, 0.1, 0, 0.05, 0), [0xff9d2e, 0x59d98a, 0xd8202f][Math.round(x * 4) % 3], 0]); this.brand(o, 'APEX SKI SHOP', 0.55); }
  brand(o, text, y) { this.sign(this.room.name.replace('SKI SHOP', '').trim() || text, 1.8, 0.4, o.x, y, o.z + 0.37, 0, { bg: '#2a2f45', fg: '#ffffff' }); }

  /** Real models from the catalogue. */
  piece(slot, id, style = slot === 'board' ? 'board' : 'ski') { const it = CATALOG.find((i) => i.id === id), n = Math.floor(this.rnd() * it.colors.length); return buildParts(style, wear({ look: { ...DEFAULT_LOOK, pack: 'none', skin: 0x4a505e, eyes: 0x4a505e, mouth: 'none', hair: 'bald', goggles: null, glasses: 'none' }, paint: { [id]: n } }, style, { [slot]: id })); }
  /** Skis and board of somebody, from how they look. */
  gear({ look, board }) { return { ski: look && buildParts('ski', { ...DEFAULT_LOOK, ...look }), board: board && buildParts('board', { ...DEFAULT_LOOK, ...board }) }; }
  goods(slot) { return this.stock?.[slot] || ((this.stock ??= {})[slot] = CATALOG.filter((i) => i.slot === slot && !i.prize).map((i) => i.id)); }
  hang(part, x, y, z, rx, ry, rz = 0, size = 1) { const m = solid(part), g = new THREE.Group(); m.rotation.set(rx, 0, rz); g.add(m); g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(size); g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); this.group.add(g); }
  skis(o) {
    this.add(o, [box(4.6, 2.3, 0.06, 0, 1.25, -0.2), 0x3a3f4b, 0], [box(4.6, 0.12, 0.45, 0, 0.1, 0), 0x9a6a3c, WOOD], [box(4.6, 0.06, 0.12, 0, 1.55, -0.1), 0xb8862d, METAL]); this.lit(o, [box(4.4, 0.04, 0.04, 0, 2.42, -0.1), 0xfff2d8]);
    const ids = this.goods('ski'), n = 7; for (let i = 0; i < n; i++) { const P = this.piece('ski', ids[(i * 3 + (o.set || 0) * 2 + this.room.seed) % ids.length]), x = (i - (n - 1) / 2) * 0.62; for (const s of [-1, 1]) this.hang(s < 0 ? P.skiL : P.skiR, o.x + 0.03, 1.02, o.z - x + s * 0.075, -PI / 2 + 0.06, PI / 2 + PI); }
  }
  boards(o) {
    this.add(o, [box(4.3, 2.3, 0.06, 0, 1.25, -0.2), 0x3a3f4b, 0], [box(4.3, 0.12, 0.4, 0, 0.1, 0), 0x9a6a3c, WOOD]); this.lit(o, [box(4.1, 0.04, 0.04, 0, 2.42, -0.1), 0xfff2d8]);
    const ids = this.goods('board'), n = 6; for (let i = 0; i < n; i++) this.hang(this.piece('board', ids[(i * 2 + this.room.seed) % ids.length]).board, o.x + (i - (n - 1) / 2) * 0.68, 1.0, o.z + 0.02, -PI / 2 + 0.06, PI);
  }
  island(o) {
    this.add(o, [box(2.6, 0.8, 1.3, 0, 0.4, 0), 0xe4e7ec, PLASTER], [box(2.7, 0.06, 1.4, 0, 0.83, 0), 0x9a6a3c, WOOD]); this.lit(o, [box(2.62, 0.03, 0.02, 0, 0.74, 0.655), 0x19e0ff], [box(2.62, 0.03, 0.02, 0, 0.74, -0.655), 0x19e0ff]);
    const ids = this.goods(o.goods), n = 5; for (let i = 0; i < n * 2; i++) {
      const row = i < n ? 0.32 : -0.32, x = o.x + ((i % n) - (n - 1) / 2) * 0.5, id = ids[(i + this.room.seed) % ids.length], face = row > 0 ? 0 : PI;
      if (o.goods === 'boots') { const P = this.piece('boots', id); for (const s of [-1, 1]) this.hang(s < 0 ? P.boL : P.boR, x + s * 0.09, 0.98, o.z + row, 0, face + 0.3); }
      else { this.add({ x, z: o.z + row, y: 0.86 }, [cyl(0.05, 0.09, 0.14, 0, 0.07, 0), 0x23283a, METAL]); this.hang(this.piece('helmet', id).head, x, 1.02, o.z + row, 0, face + 0.3, 0, 0.92); }
    }
  }
  rail(o) { this.add(o, [cyl(0.02, 0.02, 1.6, -1.1, 0.8, 0, 8), 0xb8862d, METAL], [cyl(0.02, 0.02, 1.6, 1.1, 0.8, 0, 8), 0xb8862d, METAL], [new THREE.CylinderGeometry(0.02, 0.02, 2.25, 8).rotateZ(PI / 2).translate(0, 1.6, 0), 0xb8862d, METAL], [box(0.06, 0.05, 0.7, -1.1, 0.03, 0), 0x30343f, METAL], [box(0.06, 0.05, 0.7, 1.1, 0.03, 0), 0x30343f, METAL]); const C = [0xd8202f, 0x1c4fa8, 0xffd21f, 0x2f7d46, 0x7a3fd1, 0xff7a22, 0x15161c, 0x19b5e8]; for (let i = 0; i < 13; i++) this.add({ ...o, x: o.x - 0.95 + i * 0.158 }, [box(0.09, 0.72, 0.5, 0, 1.14, 0), C[i * 5 % 8], CLOTH], [box(0.075, 0.6, 0.12, 0, 1.12, 0.32), C[(i * 5 + 3) % 8], CLOTH], [box(0.075, 0.6, 0.12, 0, 1.12, -0.32), C[(i * 5 + 3) % 8], CLOTH]); }
  mirror(o) { this.add(o, [box(1.25, 2.1, 0.06, 0, 1.12, 0), 0x9a6a3c, WOOD]); const m = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 1.92), this.glass ??= new THREE.MeshStandardMaterial({ color: 0xa9bccb, roughness: 0.08, metalness: 0.75, emissive: 0x3a4654 })); m.position.set(o.x - 0.05, 1.12, o.z); m.rotation.y = o.yaw; this.group.add(m); this.lit(o, [box(0.05, 1.9, 0.03, -0.66, 1.12, 0.03), 0xfff2d8], [box(0.05, 1.9, 0.03, 0.66, 1.12, 0.03), 0xfff2d8]); }
  sofa(o) { this.add(o, [box(1.9, 0.28, 0.8, 0, 0.26, 0), 0x8c3a2a, CLOTH], [box(1.9, 0.55, 0.2, 0, 0.6, -0.32), 0x8c3a2a, CLOTH], [box(0.2, 0.5, 0.8, -0.95, 0.35, 0), 0x7a3024, CLOTH], [box(0.2, 0.5, 0.8, 0.95, 0.35, 0), 0x7a3024, CLOTH]); }
  bed(o) { this.add(o, [box(1.05, 0.1, 2.1, 0, 0.5, 0), 0xb8c2c8, METAL], [box(0.98, 0.16, 2, 0, 0.62, 0), 0xf0f4f6, CLOTH], [box(1.0, 0.06, 1.2, 0, 0.71, 0.4), 0x4aa3b8, CLOTH], [box(0.6, 0.1, 0.36, 0, 0.74, -0.78), 0xe4ecef, CLOTH], [box(1.05, 0.5, 0.05, 0, 0.8, -1.05), 0xb8c2c8, METAL], ...[[-0.46, -0.9], [0.46, -0.9], [-0.46, 0.9], [0.46, 0.9]].map(([x, z]) => [cyl(0.03, 0.03, 0.46, x, 0.23, z, 8), 0xb8c2c8, METAL])); }
  desk(o) { this.add(o, [box(1.6, 0.05, 0.8, 0, 0.76, 0), 0xe4ecef, 0], [box(1.55, 0.7, 0.05, 0, 0.38, 0.32), 0x4aa3b8, 0], [box(0.5, 0.33, 0.03, -0.3, 1.02, -0.05), 0x15161c, 0], [box(0.3, 0.012, 0.21, 0.4, 0.79, 0.1), 0xffffff, 0], [box(0.36, 0.26, 0.16, 0.45, 0.92, -0.18), 0xf4f4f4, 0], [box(0.06, 0.16, 0.01, 0.45, 0.92, -0.095), 0xd8202f, 0], [box(0.16, 0.06, 0.01, 0.45, 0.92, -0.095), 0xd8202f, 0]); }
  cabinet(o) { this.add(o, [box(1.2, 2, 0.45, 0, 1, 0), 0xe9f0f2, 0], [box(0.02, 1.8, 0.02, 0, 1, 0.235), 0x9fb0b8, 0], [cyl(0.018, 0.018, 0.2, -0.08, 1, 0.25, 6), 0x8c97a8, METAL], [cyl(0.018, 0.018, 0.2, 0.08, 1, 0.25, 6), 0x8c97a8, METAL], [box(0.1, 0.34, 0.02, 0.3, 1.5, 0.24), 0xd8202f, 0], [box(0.34, 0.1, 0.02, 0.3, 1.5, 0.24), 0xd8202f, 0]); }
  plant(o) { this.add(o, [cyl(0.2, 0.15, 0.36, 0, 0.18, 0), 0xb9623e, 0]); for (let i = 0; i < 11; i++) this.add({ ...o, yaw: i * 0.9 }, [new THREE.ConeGeometry(0.06, 0.8, 5).rotateX(0.35 + (i % 3) * 0.2).translate(0, 0.7, 0.14 + (i % 3) * 0.06), i % 2 ? 0x2f7d46 : 0x3f9658, 0]); }

  lights(room, L, fine) {
    const { w, d, h } = room, add = (l, x, y, z) => { l.position.set(x, y, z); this.group.add(l); return l; }, n = room.kind === 'shop' || w > 15 ? 3 : 2;
    add(new THREE.HemisphereLight(L.sky, 0x6b4a34, 1.25 * L.dim), 0, h, 0);
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * w / n, z = 0.5; add(new THREE.PointLight(L.light, 15 * L.dim, 13, 1.7), x, h - 0.95, z);
      this.add({ x, z }, [cyl(0.012, 0.012, 0.5, 0, h - 0.4, 0, 6), 0x15161c, 0], [new THREE.CylinderGeometry(0.08, 0.3, 0.2, 18, 1, true).translate(0, h - 0.72, 0), room.kind === 'clinic' ? 0xdfe8ea : 0xb8862d, METAL]);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), new THREE.MeshBasicMaterial({ color: L.light, toneMapped: false })); bulb.position.set(x, h - 0.8, z); this.group.add(bulb);
    }
    const key = add(new THREE.SpotLight(L.light, 60 * L.dim, 20, 1.15, 0.7, 1.6), w * 0.12, h - 0.15, d * 0.18); this.key = key; key.target.position.set(-w * 0.05, 0, -d * 0.08); this.group.add(key.target);
    if (fine) { key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0008; key.shadow.normalBias = 0.03; key.shadow.camera.near = 0.3; }
    const f = !this.cold && room.items.find((o) => o.type === 'fire' || o.type === 'oven'); this.hot = f ? add(new THREE.PointLight(0xff7a2a, 9, 7, 1.7), f.x + (f.type === 'fire' ? 1 : 0), 0.7 + (f.type === 'oven' ? 0.5 : 0), f.z + (f.type === 'oven' ? 1.2 : 0)) : null;
  }

  folk(room) {
    const mine = room.kind === 'mypub', rnd = mine ? mulberry32(room.seed + 99) : this.rnd, person = (o, look, p = {}) => {
      const key = mine ? JSON.stringify(look) : '', old = this.spare.get(key)?.pop(); if (old) this.scene.add(old.root); // (a new pose follows at once)
      const rider = old || new Rider(this.scene), was = lean.on; if (!old) { lean.on ||= mine; rider.dress('ski', look); lean.on = was; } // twenty of them: fewer corners, as in the crowd outside
      rider.stowed = true; for (const k of ['skiL', 'skiR', 'poL', 'poR']) if (rider.parts[k]) rider.parts[k].visible = false; // their skis wait outside
      const pos = new THREE.Vector3(room.x + o.x, room.y, room.z + o.z); this.people.push({ key, rider, turn: rnd() * 6, p: { mode: 'walk', onFoot: true, pos, vel: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), yaw: o.yaw, flip: 0, yawRate: 0, flipRate: 0, speed: 0, ...p } });
    };
    this.person = person; const plain = { glasses: 'none', goggles: null, pack: 'none', hood: 'down' }, bare = () => { const l = { ...randomLook(rnd), ...plain }; if (['helmet', 'visor', 'ears'].includes(l.head)) l.head = rnd() < 0.5 ? 'beanie' : 'hair'; return l; };
    if (room.kind === 'mypub') { this.pubFolk(room, person, bare); if (!this.fine) room.guests.length = Math.min(room.guests.length, 9); } else if (room.host) person(room.host, { ...bare(), head: 'hair', pattern: 'block', cut: 'normal', neck: 'none', gloves: 0xe0ac7e, pants: 0x20242e, ...{ clinic: { jacket: 0xf4f7f9, accent: 0xd8202f }, shop: { jacket: 0x1c2434, accent: 0x19e0ff }, bakery: { jacket: 0xf4efe4, accent: 0xd98a3a }, pizzeria: { jacket: 0xf4efe4, accent: 0x2f7d46 }, pub: { jacket: 0x2f6b45, accent: 0xb3202c } }[room.kind] });
    for (const g of room.guests) if (g.up) { person(g, bare()); if (g.dance) { const { p } = this.people.at(-1); p.gesture = this.people.length % 5 ? 5 : 4; } } else { person({ ...g, x: g.x + Math.sin(g.yaw) * 0.36, z: g.z + Math.cos(g.yaw) * 0.36 }, bare(), { mode: 'lift', riding: true }); this.people.at(-1).p.pos.y += 0.03; } // guests are listed by their seat, riders stand at their feet
    for (const o of room.items.filter((o) => o.type === 'doll')) { // shop window dolls wear the catalogue
      this.add({ x: o.x, z: o.z }, [cyl(0.55, 0.6, 0.14, 0, 0.07, 0, 24), 0x2a2f45, METAL]); const pickId = (slot) => { const l = this.goods(slot); return l[Math.floor(rnd() * l.length)]; }, gear = Object.fromEntries(['helmet', 'goggles', 'jacket', 'pants', 'boots', 'gloves'].map((s) => [s, pickId(s)]));
      person(o, wear({ look: { ...DEFAULT_LOOK, ...(rnd() < 0.5 ? { sex: 'woman', figure: 'waist' } : {}), hair: 'bald', skin: 0xe9edf5, mouth: 'none', pack: 'none' }, paint: {} }, 'ski', gear)); const last = this.people.at(-1); last.still = true; last.p.pos.y += 0.14;
    }
  }

  /** day: brightness outside, 0..1 */
  update(dt, day, storm) {
    if (!this.room) return;
    const t = this.time += dt; for (const m of this.views) m.color.setScalar(0.06 + 0.94 * day).multiplyScalar(1 - 0.2 * storm);
    this.flames.forEach((m, i) => { const k = 0.75 + 0.3 * Math.sin(t * (7 + i) + i * 2) + 0.2 * Math.sin(t * 17 + i * 5); m.scale.set(0.9 + 0.2 * Math.sin(t * 9 + i), k * (1.1 - Math.abs(i - 2.5) * 0.16), 1); });
    if (this.hot) this.hot.intensity = 9 + 2 * Math.sin(t * 11) + 1.5 * Math.sin(t * 23 + 1);
    if (this.key?.castShadow && this.people.length > 9) { this.key.shadow.autoUpdate = false; this.odd = !this.odd; if (this.odd) this.key.shadow.needsUpdate = true; } // a full house: its shadows move every other picture
    this.host?.update(dt, { sit: true }); if (this.room.kind === 'mypub') this.pubUpdate(dt);
    for (const o of this.people) { if (o.still) { if (!o.set) for (let i = 0; i < 20; i++) o.rider.animate(0.1, o.p, o.p.pos, 9.8); o.set = true; continue; } o.p.sip = o.p.mode === 'lift' && !o.p.toast && !o.p.gesture && Math.sin(t * 0.5 + o.turn) > 0.86; o.rider.animate(dt, o.p, o.p.pos, 9.8); }
  }
  /** Friends below the ground belong in here, with their names; everybody else outside. Names from another room do not shine through the walls. */
  sort(friends, outside) { for (const f of friends) { const home = isDeep(f.p.pos.y) ? this.scene : outside; for (const o of [f.rider.root, f.name.sprite, f.speech.sprite]) if (o.parent !== home) home.add(o); if (home === this.scene && this.room && (Math.abs(f.p.pos.y - this.room.y) > 6 || Math.abs(f.p.pos.x - this.room.x) > this.room.w || Math.abs(f.p.pos.z - this.room.z) > this.room.d)) f.name.sprite.visible = f.speech.sprite.visible = f.rider.root.visible = false; } }
}
const V = new THREE.Vector3();
Object.assign(Interior.prototype, homeFurniture, pubFurniture, caveParts);
