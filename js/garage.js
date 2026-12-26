// Draws snowmobiles, helicopters and the rental stands, and seats people in them.
import * as THREE from '../vendor/three.module.js';
import { surfaceHeight } from './world.js';
import { merge, hull } from './scenery.js';
import { painted } from './surfaces.js';
import { textPlane } from './buildings.js';
import { SEATS, stands } from './craft.js';
import { CatBody } from './catmodel.js';

const box = (w, h, d, x = 0, y = 0, z = 0, rx = 0) => new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z);
const tube = (r0, r1, l, x, y, z, sides = 14) => new THREE.CylinderGeometry(r0, r1, l, sides).rotateX(Math.PI / 2).translate(x, y, z); // r0 at the front
const bar = (r, w, x, y, z) => new THREE.CylinderGeometry(r, r, w, 8).rotateZ(Math.PI / 2).translate(x, y, z);
const DARK = 0x1b1e2a, STEEL = 0x8c97a8;
export const sledBody = () => merge([
  [box(0.5, 0.22, 1.75, 0, 0.17, -0.5), DARK], [tube(0.17, 0.17, 0.52, 0, 0.17, 0, 8).rotateY(Math.PI / 2).translate(0, 0, 0.36), 0x2b3040], [tube(0.17, 0.17, 0.52, 0, 0.17, 0, 8).rotateY(Math.PI / 2).translate(0, 0, -1.36), 0x2b3040],
  ...Array.from({ length: 9 }, (_, i) => [box(0.54, 0.05, 0.05, 0, 0.055, 0.25 - i * 0.2), 0x3a4052]),
  [hull([[1.32, 0.06, 0.4, 0.5], [1.12, 0.3, 0.3, 0.66], [0.7, 0.42, 0.26, 0.86], [0.25, 0.4, 0.28, 0.9], [-0.05, 0.27, 0.3, 0.68], [-0.06, 0.01, 0.45, 0.5]]), 0xd8202f],
  [hull([[0.02, 0.2, 0.3, 0.62], [-0.3, 0.24, 0.3, 0.7], [-0.85, 0.25, 0.32, 0.8], [-1.3, 0.24, 0.36, 0.84], [-1.42, 0.05, 0.45, 0.7]]), 0x15161c],
  [box(0.6, 0.05, 1.6, 0, 0.3, -0.55), 0xd8202f], [box(0.96, 0.05, 1.1, 0, 0.27, -0.15), DARK], [box(0.7, 0.16, 0.04, 0, 0.62, 1.13, -0.5), 0xfff0c8],
  [box(0.5, 0.34, 0.03, 0, 1.03, 0.42, -0.6), 0x7fb6e6], [box(0.05, 0.42, 0.05, 0, 0.94, 0.16, -0.35), DARK], [bar(0.025, 0.72, 0, 1.1, 0.1), DARK], [bar(0.035, 0.13, 0.32, 1.1, 0.1), 0x3a4052], [bar(0.035, 0.13, -0.32, 1.1, 0.1), 0x3a4052],
  [box(0.44, 0.2, 0.05, 0, 0.98, -1.36), DARK], [box(0.4, 0.06, 0.03, 0, 0.8, -1.44), 0xff3b30], [box(0.42, 0.05, 0.3, 0, 0.4, -1.5), DARK],
  ...[1, -1].flatMap((s) => [[box(0.36, 0.05, 0.07, s * 0.34, 0.34, 0.85, 0), STEEL], [box(0.09, 0.3, 0.09, s * 0.5, 0.27, 0.86), STEEL]]),
]);
export const sledSki = () => merge([[box(0.17, 0.035, 1.0, 0, 0.03, 0), 0xffc531], [box(0.17, 0.035, 0.28, 0, 0.1, 0.6, -0.55), 0xffc531], [box(0.04, 0.09, 0.8, 0, 0.08, 0), DARK]]);

/** pilot: somebody at the controls of the taxi */
function heliBody(main, trim, pilot) {
  const parts = [
    [hull([[2.42, 0.1, 0.72, 0.9], [2.2, 0.5, 0.52, 1.15], [1.7, 0.84, 0.42, 1.2], [1.0, 0.95, 0.4, 0.98], [-0.75, 0.95, 0.4, 0.98], [-0.76, 0.02, 0.6, 0.8]], 26), main],
    [hull([[1.75, 0.3, 2.12, 2.22], [1.2, 0.86, 2.08, 2.3], [-0.7, 0.92, 2.06, 2.36], [-1.5, 0.6, 1.9, 2.3], [-1.6, 0.05, 2, 2.1]], 26), main],
    [hull([[-0.68, 0.94, 0.42, 2.3], [-1.3, 0.8, 0.62, 2.24], [-2.1, 0.36, 1.2, 2.02], [-5.1, 0.13, 1.62, 1.92], [-5.15, 0.01, 1.7, 1.8]], 26), main],
    [box(1.92, 0.12, 1.5, 0, 0.72, 0.1), trim], [box(0.05, 0.16, 3.2, 0, 1.78, -3.5), trim],
    [hull([[0.75, 0.2, 2.3, 2.5], [0.3, 0.42, 2.3, 2.72], [-0.9, 0.42, 2.3, 2.7], [-1.35, 0.15, 2.25, 2.45]], 8), trim], [new THREE.CylinderGeometry(0.09, 0.12, 0.5, 8).translate(0, 2.86, -0.1), STEEL],
    [box(0.09, 1.25, 0.6, 0, 2.2, -5.2, -0.45), trim], [box(0.08, 0.6, 0.4, 0, 1.45, -5.15, 0.4), trim], [box(1.9, 0.06, 0.42, 0, 1.78, -4.4), main],
    ...[1, -1].flatMap((s) => [
      [tube(0.05, 0.05, 3.5, s * 1.08, 0.06, 0.25), STEEL], [box(0.09, 0.09, 0.5, s * 1.08, 0.18, 2.1, -0.55), STEEL], [box(0.06, 0.52, 0.06, s * 1.0, 0.28, 1.1), STEEL], [box(0.06, 0.52, 0.06, s * 1.0, 0.28, -0.6), STEEL],
      [box(0.06, 1.25, 0.09, s * 0.88, 1.5, 1.22, 0.12), main], [box(0.06, 1.2, 0.07, s * 0.9, 1.5, 0.45), main],
      [box(0.5, 0.12, 0.42, s * 0.42, 0.98, 1.03), DARK], [box(0.5, 0.62, 0.1, s * 0.42, 1.32, 0.74, -0.12), DARK], [box(0.5, 0.12, 0.42, s * 0.42, 0.98, -0.19), DARK], [box(0.5, 0.62, 0.1, s * 0.42, 1.32, -0.5, -0.12), DARK],
    ]),
    [box(1.4, 0.3, 0.26, 0, 1.12, 1.92, 0.4), DARK], [box(0.08, 0.08, 0.08, 0.96, 1.05, 0.2), 0xff3b30], [box(0.08, 0.08, 0.08, -0.96, 1.05, 0.2), 0x32d96b],
  ];
  if (pilot) parts.push([box(0.42, 0.56, 0.26, 0.42, 1.36, 0.98), 0x26304a], [box(0.36, 0.15, 0.46, 0.42, 1.09, 1.2), 0x26304a], [new THREE.IcosahedronGeometry(0.16, 1).translate(0.42, 1.8, 1.0), 0xd9a37e], [new THREE.SphereGeometry(0.19, 10, 6, 0, 7, 0, 1.6).translate(0.42, 1.82, 0.98), 0xf4f4f4], [box(0.28, 0.08, 0.06, 0.42, 1.82, 1.15), DARK], [box(0.1, 0.1, 0.5, 0.6, 1.34, 1.24, 0.2), 0x26304a], [box(0.1, 0.1, 0.5, 0.24, 1.34, 1.24, 0.2), 0x26304a]);
  return merge(parts);
}
const heliGlass = () => hull([[2.2, 0.48, 1.12, 1.2], [1.9, 0.72, 1.12, 1.7], [1.45, 0.86, 1.1, 2.12], [1.2, 0.88, 1.08, 2.16]], 12);
const rotor = () => merge([[box(0.24, 0.035, 9.4), 0x23283a], [box(9.4, 0.035, 0.24), 0x23283a], [box(0.25, 0.037, 0.5, 0, 0, 4.45), 0xffc531], [box(0.25, 0.037, 0.5, 0, 0, -4.45), 0xffc531], [box(0.5, 0.037, 0.25, 4.45), 0xffc531], [box(0.5, 0.037, 0.25, -4.45), 0xffc531], [new THREE.CylinderGeometry(0.2, 0.2, 0.16, 8), STEEL]]);
const tail = () => merge([[box(0.03, 1.5, 0.13), 0x23283a], [box(0.03, 0.13, 1.5), 0x23283a]]);

let kit = null;
function models() {
  if (kit) return kit;
  const paint = painted(THREE.DoubleSide), glass = new THREE.MeshStandardMaterial({ color: 0x9fc4d8, roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false });
  const blur = new THREE.MeshBasicMaterial({ color: 0x1b1e2a, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false });
  const g = heliGlass();
  return (kit = { paint, glass, blur, sled: sledBody(), ski: sledSki(), heli: heliBody(0xd8202f, 0xf4f6fa, false), taxi: heliBody(0xffc531, 0x15161c, true), cabin: g, rotor: rotor(), tail: tail(), disc: new THREE.CircleGeometry(4.7, 28).rotateX(-Math.PI / 2) });
}
export class Model {
  constructor(scene, kind) {
    const k = models(), mesh = (g, m = k.paint, ...at) => { const o = new THREE.Mesh(g, m); o.position.set(...at); o.castShadow = m === k.paint; this.root.add(o); return o; };
    this.scene = scene; this.kind = kind; this.root = new THREE.Group(); this.angle = 0; scene.add(this.root);
    if (kind === 'cat') { this.cat = new CatBody(this.root, k.paint, k.glass); this.signs = this.cat.signs; return; }
    mesh(k[kind], k.paint, 0, 0, 0);
    if (kind === 'sled') this.skis = [1, -1].map((s) => mesh(k.ski, k.paint, s * 0.5, 0, 0.86));
    else {
      mesh(k.cabin, k.glass, 0, 0, 0); this.top = mesh(k.rotor, k.paint, 0, 3.1, -0.1); this.back = mesh(k.tail, k.paint, 0.2, 1.86, -5.05); this.disc = mesh(k.disc, k.blur, 0, 3.12, -0.1);
      if (kind === 'taxi') for (const s of [1, -1]) { const t = textPlane('HELI TAXI', 2.3, 0.42, { bg: '#ffc531', fg: '#15161c' }); t.position.set(s * 0.33, 1.72, -2.6); t.rotation.y = s * (Math.PI / 2 + 0.085 * s * s); t.scale.setScalar(0.8); this.root.add(t); this.signs = (this.signs || []).concat(t); }
    }
  }
  /** power: 0 standing .. 1 full; steer: -1..1 */
  update(dt, pos, yaw, up, power = 0, steer = 0, down = false) {
    this.root.position.copy(pos); this.root.quaternion.setFromUnitVectors(Y, up).multiply(q.setFromAxisAngle(Y, yaw));
    if (this.cat) { this.cat.update(dt, pos, yaw, down, power); return; }
    if (this.skis) { for (const s of this.skis) s.rotation.y += (steer * 0.45 - s.rotation.y) * Math.min(1, dt * 10); return; }
    this.angle += dt * power * 27; this.top.rotation.y = this.angle; this.back.rotation.x = this.angle * 2.3;
    this.disc.visible = power > 0.75;
  }
  dispose() { this.scene.remove(this.root); this.cat?.dispose(); for (const s of this.signs || []) { s.geometry.dispose(); s.material.map.dispose(); s.material.dispose(); } }
}
const Y = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v = new THREE.Vector3();

/** Where to draw somebody whose hips belong on this seat. */
export function seatAt(kind, seat, pos, yaw, up, out) {
  const [x, y, z] = SEATS[kind][seat];
  return out.set(x, y - 0.52, z + 0.38).applyQuaternion(q2.setFromUnitVectors(Y, up).multiply(q.setFromAxisAngle(Y, yaw))).add(pos);
}
const passenger = {};
const settle = (p, more) => Object.assign(passenger, { sport: 0, mode: 'lift', riding: true, onFoot: true, driving: false, holding: false, footAir: false, airborne: false, fakie: false, grinding: false, manual: false, grab: 0, sip: false, flip: 0, yawRate: 0, flipRate: 0, speed: 0, vel: p.vel, style: p.style, yaw: p.yaw, up: p.up }, more);
/** Draws a rider on a lift. In a cabin, or without gear on the feet, skis and boards are out of the way. */
export function drawRide(rider, dt, p, pos, gravity, cabin) {
  const away = cabin || p.onFoot;
  if (away) { settle(p, { sip: p.sip }); rider.foot = 1; }
  rider.animate(dt, away ? passenger : p, pos, gravity); stow(rider, away);
}
/** One of the crew of a bob: running beside it, hanging on behind, or in his seat. */
const BESIDE = [[0.62, -0.05], [-0.62, -0.05], [0.62, -0.95], [0.04, -2.25]];
function drawBob(rider, dt, p, pos, gravity) {
  const { seat, air, hang } = p.craft, speed = p.vel.length(); rider.foot = 1; stow(rider, true); if (!air) { settle(p, { sport: seat ? 6 : 5 }); rider.animate(dt, passenger, seatAt('bob', seat, pos, p.yaw, p.up, v), gravity); return; }
  const [x, z] = hang ? [0, -2.75] : BESIDE[seat]; settle(p, { mode: 'walk', riding: false, speed, sport: hang ? 8 : 7 }); q2.setFromUnitVectors(Y, p.up).multiply(q.setFromAxisAngle(Y, p.yaw)); rider.animate(dt, passenger, v.set(x, hang ? -0.4 : 0.03, z).applyQuaternion(q2).add(pos), gravity);
}
/** Draws a rider sitting in a vehicle, with skis or board put away. */
export function drawSeated(rider, dt, p, pos, gravity) {
  const { kind, seat } = p.craft; if (kind === 'bob') { drawBob(rider, dt, p, pos, gravity); return; }
  settle(p, { driving: kind === 'sled' && seat === 0, holding: kind === 'sled' });
  rider.foot = 1; rider.animate(dt, passenger, seatAt(kind, seat, pos, p.yaw, p.up, v), gravity);
  stow(rider, true);
}
export function stow(rider, on) { if (rider.stowed === on) return; rider.stowed = on; for (const k of rider.gear) rider.parts[k].visible = !on; }

export class Garage {
  constructor(scene) { this.scene = scene; this.models = new Map(); this.stands = stands.map((s) => new Stand(scene, s)); }
  /** list: [{ key, kind, pos, yaw, up, power, steer }] of everything out on the mountain */
  update(dt, list, cam) {
    for (const o of list) {
      let m = this.models.get(o.key);
      if (m && m.kind !== o.kind) { m.dispose(); m = null; }
      if (!m) this.models.set(o.key, (m = new Model(this.scene, o.kind)));
      m.used = true; m.root.visible = o.pos.distanceTo(cam) < 1500; m.update(dt, o.pos, o.yaw, o.up || Y, o.power, o.steer, o.down);
    }
    for (const [k, m] of this.models) { if (!m.used) { m.dispose(); this.models.delete(k); } m.used = false; }
    for (const s of this.stands) s.update(dt, list, cam);
  }
}

class Stand {
  constructor(scene, s) {
    this.s = s; this.root = new THREE.Group(); scene.add(this.root);
    const { paint } = models(), pad = [], at = (x, z) => surfaceHeight(x, z) + 0.05;
    // A painted H that follows the snow.
    const strip = (x0, z0, x1, z1) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, 6, 6).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2).rotateY(s.yaw).translate(s.heli.x, 0, s.heli.z), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, at(p.getX(i), p.getZ(i))); pad.push([g, 0xd8202f]); };
    strip(-1.8, -2.2, -1.1, 2.2); strip(1.1, -2.2, 1.8, 2.2); strip(-1.1, -0.35, 1.1, 0.35);
    const ring = new THREE.RingGeometry(4.4, 5, 40, 1).rotateX(-Math.PI / 2).translate(s.heli.x, 0, s.heli.z), r = ring.attributes.position; for (let i = 0; i < r.count; i++) r.setY(i, at(r.getX(i), r.getZ(i))); pad.push([ring, 0xd8202f]);
    this.root.add(new THREE.Mesh(merge(pad), painted(undefined, true)));
    const { post } = s, m = new THREE.Mesh(merge([[box(0.16, 4, 0.16, 0, 1.6, 0), 0x596078], [box(3.5, 0.14, 0.14, 0, 3.62, -0.08), 0x596078]].map(([g, c]) => [g.rotateY(s.yaw).translate(post.x, post.y, post.z), c])), paint); m.castShadow = true; this.root.add(m);
    for (const [text, y, bg] of [[s.name, 3.1, '#d8202f'], ['SANJKE I HELIKOPTER', 2.42, '#12142a']]) for (const f of [1, -1]) { const t = textPlane(text, 3.4, y > 3 ? 0.8 : 0.5, { bg, edge: '#ffffff' }); t.position.set(post.x + Math.sin(s.yaw) * f * 0.12, post.y + y, post.z + Math.cos(s.yaw) * f * 0.12); t.rotation.y = s.yaw + (f > 0 ? 0 : Math.PI); this.root.add(t); }
    this.show = ['heli', 'sled'].map((kind) => { const o = new Model(this.root, kind), p = s[kind]; o.at = new THREE.Vector3(p.x, surfaceHeight(p.x, p.z), p.z); o.update(0, o.at, p.yaw, Y); return o; });
  }
  /** The one on display makes room for a rented one. */
  update(dt, list, cam) {
    this.root.visible = Math.hypot(this.s.x - cam.x, this.s.z - cam.z) < 650;
    if (this.root.visible) for (const m of this.show) m.root.visible = !list.some((o) => Math.hypot(o.pos.x - m.at.x, o.pos.z - m.at.z) < (m.kind === 'heli' ? 7 : 2.6));
  }
}
