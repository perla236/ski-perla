// Ghosts: a whole ride kept as a short text, and the see-through rider that rides it again beside you.
// Five moments a second are enough, the way between them is a smooth curve.
import * as THREE from '../vendor/three.module.js';
import { cleanLook, cleanNick } from './profile.js';
import { Rider } from './rider.js';
import { Label } from './labels.js';
import { Race } from './races.js';
import { PHYS } from './config.js';
import { WORLD, clamp, surfaceHeight } from './world.js';

const RATE = 10, SIZE = 15, MOST = 44000, MODES = ['ground', 'air', 'crash', 'walk'], FLAGS = ['onFoot', 'jumpHeld', 'braking', 'tuck', 'pushing', 'airborne', 'manual', 'grinding'];
const text64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(s); };
const bytes64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

/** Writes down my own ride while the race runs. */
export class GhostTape {
  constructor(style, look) { this.style = style; this.look = look; this.list = []; this.next = 0; }
  /** time: seconds since the start */
  add(time, p) {
    if (time < this.next || this.list.length > 9000) return;
    this.next = (Math.floor(time * RATE + 1e-6) + 1) / RATE;
    let flags = 0; FLAGS.forEach((f, i) => { if (p[f]) flags |= 1 << i; });
    this.list.push([p.pos.x, p.pos.y, p.pos.z, p.yaw, p.flip || 0, p.up.x, p.up.z, flags + (p.grab || 0) * 256 + Math.max(0, MODES.indexOf(p.mode)) * 2048]);
  }
  /** The finish line: one last moment, a hand's width past it. */
  end(time, p) { this.next = 0; this.add(time, p); const l = this.list.at(-1); l[0] += p.vel.x * 0.03; l[1] += p.vel.y * 0.03; l[2] += p.vel.z * 0.03; this.time = time; }
  /** The ride as text; longer rides keep fewer moments. */
  text() {
    const { list } = this; if (list.length < 10) return '';
    const head = (h) => text64(new TextEncoder().encode(JSON.stringify(h))), step = Math.max(2, Math.ceil((list.length * SIZE * 4) / 3 / (MOST - 2500))), some = list.filter((_, i) => i % step === 0 || i === list.length - 1);
    const data = new DataView(new ArrayBuffer(12 + some.length * SIZE)); let last = some[0].slice(0, 3).map((v) => Math.round(v * 50));
    last.forEach((v, i) => data.setInt32(i * 4, v));
    some.forEach((s, i) => {
      const at = 12 + i * SIZE;
      // Steps are counted from what the reader will have, so rounding never adds up.
      last = last.map((v, k) => { const d = clamp(Math.round(s[k] * 50) - v, -32767, 32767); data.setInt16(at + k * 2, d); return v + d; });
      data.setInt16(at + 6, Math.round(Math.atan2(Math.sin(s[3]), Math.cos(s[3])) * 10000)); data.setInt16(at + 8, clamp(Math.round(s[4] * 1000), -32767, 32767));
      data.setInt8(at + 10, Math.round(s[5] * 127)); data.setInt8(at + 11, Math.round(s[6] * 127)); data.setUint16(at + 12, s[7]); data.setUint8(at + 14, 0);
    });
    return head({ v: 1, s: this.style, r: RATE / step, t: Math.round((this.time ?? (list.length - 1) / RATE) * 100) / 100, look: this.look }) + '.' + text64(new Uint8Array(data.buffer));
  }
}

/** Reads such a text back. Null when it is not a sane ride; other people's data is never trusted. */
export function readGhost(text) {
  try {
    if (typeof text !== 'string' || text.length > 60000) return null;
    const [a, b] = text.split('.'), h = JSON.parse(new TextDecoder().decode(bytes64(a))), raw = bytes64(b), n = (raw.length - 12) / SIZE;
    if (h.v !== 1 || !(h.r > 0.2 && h.r <= RATE) || !(h.t > 1 && h.t < 3600) || !Number.isInteger(n) || n < 3) return null;
    const d = new DataView(raw.buffer), at = [0, 1, 2].map((i) => d.getInt32(i * 4)), list = [];
    for (let i = 0; i < n; i++) {
      const o = 12 + i * SIZE, bits = d.getUint16(o + 12); for (let k = 0; k < 3; k++) at[k] += d.getInt16(o + k * 2);
      const pos = [clamp(at[0] / 50, -WORLD.halfW, WORLD.halfW), clamp(at[1] / 50, -300, 1500), clamp(at[2] / 50, WORLD.minZ, WORLD.maxZ)];
      list.push({ t: i === n - 1 ? Math.max(h.t, (i - 1) / h.r + 0.01) : i / h.r, pos, yaw: d.getInt16(o + 6) / 10000, flip: d.getInt16(o + 8) / 1000, ux: d.getInt8(o + 10) / 127, uz: d.getInt8(o + 11) / 127, flags: bits & 255, grab: Math.min(4, (bits >> 8) & 7), mode: MODES[(bits >> 11) & 3] });
    }
    return new Ghost(h.s === 'board' ? 'board' : 'ski', cleanLook(h.look), list);
  } catch { return null; }
}

const turn = (a, b) => { const d = b - a; return d - Math.PI * 2 * Math.round(d / (Math.PI * 2)); };
export class Ghost {
  constructor(style, look, list) {
    Object.assign(this, { style, look, list, i: 0 });
    // Speed at every moment; a jump to another place is not a speed.
    list.forEach((s, i) => { const a = list[Math.max(0, i - 1)], b = list[Math.min(list.length - 1, i + 1)], dt = b.t - a.t || 1; s.vel = a.pos.map((v, k) => (b.pos[k] - v) / dt); if (Math.hypot(...s.vel) > 70) s.vel = [0, 0, 0]; s.cut = i > 0 && Math.hypot(...s.pos.map((v, k) => v - a.pos[k])) > 60 * (s.t - a.t) + 6; });
  }
  get length() { return this.list.at(-1).t; }
  /** Puts the state at time t into p. */
  at(t, p) {
    const { list } = this; t = clamp(t, 0, this.length);
    if (list[this.i].t > t) this.i = 0; while (this.i < list.length - 2 && list[this.i + 1].t <= t) this.i++;
    const a = list[this.i], b = list[this.i + 1], dt = b.t - a.t, k = b.cut ? 0 : clamp((t - a.t) / dt, 0, 1), k2 = k * k, k3 = k2 * k, near = k < 0.5 ? a : b;
    const c = [2 * k3 - 3 * k2 + 1, (k3 - 2 * k2 + k) * dt, 3 * k2 - 2 * k3, (k3 - k2) * dt], mix = (x, y) => x + (y - x) * k, on = (i) => a.pos[i] * c[0] + a.vel[i] * c[1] + b.pos[i] * c[2] + b.vel[i] * c[3];
    p.pos.set(on(0), on(1), on(2)); p.vel.set(mix(a.vel[0], b.vel[0]), mix(a.vel[1], b.vel[1]), mix(a.vel[2], b.vel[2]));
    p.yaw = a.yaw + turn(a.yaw, b.yaw) * k; p.yawRate = b.cut ? 0 : clamp(turn(a.yaw, b.yaw) / dt, -14, 14); p.flip = Math.abs(b.flip - a.flip) > 3 ? b.flip : mix(a.flip, b.flip); p.flipRate = Math.abs(b.flip - a.flip) > 3 ? 0 : (b.flip - a.flip) / dt;
    const x = mix(a.ux, b.ux), z = mix(a.uz, b.uz); p.up.set(x, Math.sqrt(Math.max(0.05, 1 - x * x - z * z)), z).normalize();
    FLAGS.forEach((f, i) => { p[f] = !!(near.flags & (1 << i)); }); p.grab = near.grab; p.mode = near.mode;
    return p;
  }
  /** Time on the clock at every gate, penalties included. */
  splits(course) {
    const race = new Race(course, 0), p = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), up: new THREE.Vector3() }, out = []; race.started = true;
    for (let t = 1 / 30; t < this.length + 0.2 && !race.done; t += 1 / 30) { race.step(1 / 30, this.at(t, p)); for (const e of race.events.splice(0)) if (e.gate) out[e.gate - 1] = race.total; }
    return out;
  }
}

/** Seconds ahead (−) or behind (+), as shown on the screen. */
export const gapText = (s) => `${s < 0 ? '−' : '+'}${Math.abs(s).toFixed(2).replace('.', ',')}`;

const mist = () => {
  const m = new THREE.MeshBasicMaterial({ color: 0x1c8dff, transparent: true, opacity: 0.5, fog: true });
  m.onBeforeCompile = (s) => { // brighter towards the edges of the body
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSide; varying vec3 vEye;').replace('#include <project_vertex>', `vec3 bodyNormal = normal;
      #ifdef USE_SKINNING
      bodyNormal = objectNormal;
      #endif
      #include <project_vertex>\nvSide = normalMatrix * bodyNormal; vEye = -mvPosition.xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSide; varying vec3 vEye;').replace('#include <opaque_fragment>', 'float rim = pow(1.0 - abs(dot(normalize(vSide), normalize(vEye))), 1.6); outgoingLight = mix(diffuseColor.rgb, vec3(0.72, 0.95, 1.0), rim * 0.85); diffuseColor.a *= 0.7 + 0.8 * rim;\n#include <opaque_fragment>');
  };
  return m;
};

export class GhostView {
  constructor(scene) { this.rider = new Rider(scene); this.rider.root.visible = false; this.label = new Label(scene); this.mat = mist(); this.ghost = null; this.p = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), get speed() { return this.vel.length(); }, get fakie() { return Math.hypot(this.vel.x, this.vel.z) > 2 && this.vel.x * Math.sin(this.yaw) + this.vel.z * Math.cos(this.yaw) < 0; } }; }
  /** Builds the body, so call it before the start and never while someone is riding. */
  take(ghost, nick) {
    this.ghost = ghost; this.hide(); if (!ghost) return;
    this.nick = cleanNick(nick); this.label.set(this.nick); this.rider.dress(ghost.style, ghost.look); this.rider.reset();
    this.rider.root.traverse((o) => { if (o.isMesh) { o.material = this.mat; o.castShadow = false; o.receiveShadow = false; o.renderOrder = 4; } });
  }
  hide() { this.rider.root.visible = false; this.label.hide(); }
  /** t: seconds since the start; eye: the camera; me: where I am */
  update(dt, t, eye, me) {
    const { ghost, rider, p } = this; if (!ghost || t > ghost.length + 1.5) { this.hide(); return; }
    ghost.at(t, p); const far = p.pos.distanceTo(eye), show = far < 700; rider.root.visible = show; if (!show) { this.label.hide(); return; }
    if (p.mode === 'crash') { p.mode = 'ground'; p.jumpHeld = true; p.pos.y = surfaceHeight(p.pos.x, p.pos.z); }
    rider.animate(dt, p, p.pos, PHYS.gravity);
    // Never in the way: right beside you it is only a breath.
    this.mat.opacity = 0.62 * clamp((Math.min(p.pos.distanceTo(me), far) - 1) / 5, 0.12, 1);
    const h = rider.joints.head; if (p.pos.distanceTo(me) > 5) this.label.at(h.x, h.y + 0.25, h.z, eye, 1.2); else this.label.hide();
  }
}
