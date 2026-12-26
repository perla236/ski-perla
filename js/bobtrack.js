// How a bob runs in the ice: the shape of the channel, one bob in it, and a plain driver for the bots. No page and no drawing here.
// s: metres down the track; q: metres up the ice from the middle, to the left with a plus, measured along the surface; w: its speed.
import { BRAKE, PUSH, TRACKS, trackById } from './bobline.js';
import { clamp, surfaceHeight } from './world.js';

export { BRAKE, PUSH, TRACKS, trackById };
export const G = 9.81, FLAT = 0.42, DRIVE = 0.0125, STAND = 5, LIP = 0.12; // the level part to both sides of where the bob's middle can be; rolling drag; where the bob waits
const LOW = 0.85, HIGH = 2.75, TILT0 = 1.35, TILT1 = 1.5; // radius of the side walls on a straight and in a bend, and how steep they get
const mix = (a, b, k) => a + (b - a) * k, idx = (t, s) => clamp(Math.floor(s), 0, t.L - 1);
export const bend = (t, s) => { const i = idx(t, s); return mix(t.k[i], t.k[i + 1], clamp(s - i, 0, 1)); };
export const levelAt = (t, s) => { const i = idx(t, s); return mix(t.y[i], t.y[i + 1], clamp(s - i, 0, 1)); };
export const slopeAt = (t, s) => { const a = clamp(s - 3, 0, t.L), b = clamp(s + 3, 0, t.L); return (levelAt(t, a) - levelAt(t, b)) / Math.max(1, b - a); };
/** 0 on the low side or a straight, 1 where the high wall of a bend stands. side: 1 left, -1 right. */
export const high = (t, s, side) => { const k = -bend(t, s) * side * 33; return k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k); };
export function wall(t, s, side) { const h = high(t, s, side), R = mix(LOW, HIGH, h), most = mix(TILT0, TILT1, h); return { R, most, long: FLAT + R * most }; }
/** Steepness of the ice under q, with the sign of the side. */
export function tilt(t, s, q) { const a = Math.abs(q); if (a <= FLAT) return 0; const { R, most } = wall(t, s, Math.sign(q)); return Math.sign(q) * Math.min(most, (a - FLAT) / R); }
/** Across and up from the middle of the ice. */
export function across(t, s, q, out = {}) { const a = Math.abs(q), e = Math.sign(q); if (a <= FLAT) { out.x = q; out.y = 0; out.a = 0; return out; } const { R, most } = wall(t, s, e), f = Math.min(most, (a - FLAT) / R); out.x = e * (FLAT + R * Math.sin(f)); out.y = R * (1 - Math.cos(f)); out.a = e * f; return out; }
const P = {};
/** Where in the world that is: x, y, z, the way down the track, its pitch and the lean of the ice. */
export function place(t, s, q, out = {}) {
  const i = idx(t, s), f = s - i, c = clamp(f, 0, 1), yaw = mix(t.yaw[i], t.yaw[i + 1], c), over = f - c; across(t, s, q, P);
  out.x = mix(t.x[i], t.x[i + 1], c) + Math.cos(yaw) * P.x + Math.sin(yaw) * over; out.z = mix(t.z[i], t.z[i + 1], c) - Math.sin(yaw) * P.x + Math.cos(yaw) * over; out.y = levelAt(t, s) + P.y; out.yaw = yaw; out.lean = P.a; out.slope = slopeAt(t, s); return out;
}
/** Up from the ice there. */
export function upOf(o, out) { const s = Math.sin(o.lean), c = Math.cos(o.lean), p = Math.atan(o.slope), f = Math.sin(p) * c; out.x = -Math.cos(o.yaw) * s + Math.sin(o.yaw) * f; out.y = c * Math.cos(p); out.z = Math.sin(o.yaw) * s + Math.cos(o.yaw) * f; return out; }

export const fresh = () => ({ s: STAND, v: 0, q: 0, w: 0, over: 0, g: 1, hit: 0, knocks: 0, brake: 0, side: 0, done: 0, ice: 0 });
/** What the parts of a bob change; see bobsave.js. */
export const NORMAL = { drag: 1, hand: 1, air: 1, push: 1 };
const AWRY = 2.6; // seconds on the side before the crew has it upright again
/** One step of a running bob. steer: 1 left, -1 right; brake: 0..1. Leaves in o.hit how hard it touched a wall just now. */
export function slide(o, t, dt, steer, brake, parts = NORMAL, crew = 0.6) { // crew: how well it leans, 0..1
  const k = bend(t, o.s), a = o.v * o.v * k, th = tilt(t, o.s, o.q), side = Math.sign(o.q), sin = Math.sin(th), cos = Math.cos(th), { long } = wall(t, o.s, side || 1), was = Math.abs(o.q), over = o.over > 0;
  const hand = over ? 0 : steer * 8.2 * parts.hand * clamp(o.v / 14, 0.15, 1); let acc = -G * sin - a * cos + hand - o.w * (1.55 + 0.5 * crew + (over ? 1.5 : 0)); if (was < FLAT && Math.abs(o.w) < 1) acc -= o.q * 1.1;
  o.w += acc * dt; o.q += o.w * dt; o.hit = 0; o.g = Math.max(0.2, cos + Math.abs(a) * Math.abs(sin) / G);
  if (Math.abs(o.q) > long - LIP) { const e = Math.sign(o.q), into = Math.max(0, o.w * e); o.q = e * (long - LIP); o.w = -e * into * 0.3; if (into > 0.5) { o.hit = into; o.side = e; } }
  // Sliding down one wall into the other is what costs time, and at worst turns the bob over
  if (o.hit > 1) { o.v *= 1 - Math.min(0.12, o.hit * 0.017); o.knocks++; if (!over && o.hit > 5.6 && o.v > 12) { o.over = 0.01; o.fell = o.s; } }
  const grade = slopeAt(t, o.s), drag = (DRIVE * parts.drag + Math.abs(over ? 0 : steer) * 0.0045 + (over ? 0.15 : 0)) * o.g * G + 0.00072 * parts.air * o.v * o.v + brake * 8.5 + (1 - crew) * Math.min(1.5, Math.abs(k) * 33) * 0.12;
  o.v = Math.max(0, o.v + (G * grade - (o.v > 0.05 || drag < G * grade ? drag : G * grade)) * dt); o.s += o.v * dt; if (over && (o.over += dt) > AWRY) { o.over = 0; o.q *= 0.3; o.w = 0; o.v = Math.max(o.v, 7); } o.ice = Math.abs(steer) + brake * 2 + (over ? 2 : 0);
  if (o.s > t.L - 1.5) { o.s = t.L - 1.5; o.end = o.v; o.v = 0; }
}
/** Where the bob wants to ride by itself in the bend it is in. */
export const rest = (t, s, v) => { const k = bend(t, s), a = Math.atan2(v * v * Math.abs(k), G); if (a < 0.12) return 0; const e = -Math.sign(k), { R, most } = wall(t, s, e); return e * (FLAT + R * Math.min(most * 0.93, a)); };
/** A calm hand on the ropes: looks a little ahead, comes down before the bend ends. care: 0..1. */
export function drive(o, t, care = 0.8) { const want = rest(t, o.s + o.v * 0.32, o.v) * (0.93 - 0.05 * care), e = clamp((want - o.q) * 0.55 * care - o.w * 0.34 * care, -1, 1); return Math.abs(e) < 0.06 ? 0 : e; }

// ---- Pushing: strokes to a beat. The whole crew counts.
export const BEAT = 0.46, JUMP = PUSH - 8, LATE = PUSH + 7;
/** How well a stroke at time t (since the start) meets the beat, 0..1. */
export const stroke = (t) => { const d = Math.abs(t / BEAT - Math.round(t / BEAT)) * BEAT; return d < 0.075 ? 1 : d < 0.15 ? 0.65 : 0.25; };
/** power: 0..1 of the crew together. */
export function push(o, t, dt, power, parts = NORMAL) { const top = 7 + 3.8 * power * parts.push; o.v += Math.max(0, (top - o.v)) * (0.55 + 0.5 * power) * dt; o.s += o.v * dt; o.q *= 1 - 3 * dt; o.w = 0; o.g = 1; }

/** A whole ride of a bot crew: metres and height on the ice for every tenth of a second. The same on every computer. */
const rides = new Map();
export function rideOf(t, care, power) {
  const key = [t.id, care, power].join(); if (rides.has(key)) return rides.get(key); const o = fresh(), list = [], splits = []; let time = 0, fin = 0; const D = 1 / 120;
  for (let i = 0; i < 120 * 140; i++) {
    if (i % 12 === 0) list.push([o.s, o.q, o.v, o.over]); const s0 = o.s; if (o.s < PUSH) push(o, t, D, power); else slide(o, t, D, drive(o, t, care), fin ? 1 : 0, NORMAL, 0.8); time += D;
    for (const p of splitsOf(t)) if (s0 < p && o.s >= p) splits.push(time); if (!fin && o.s >= t.finish) fin = time; if (fin && o.v < 0.1) break;
  }
  const out = { list, time: fin, splits, at(sec) { const f = clamp(sec * 10, 0, list.length - 1), i = Math.floor(f), a = list[i], b = list[i + 1] || a; return { s: mix(a[0], b[0], f - i), q: mix(a[1], b[1], f - i), v: a[2], over: a[3] }; } }; rides.set(key, out); return out;
}
/** Where times are taken on the way. */
export const splitsOf = (t) => (t.splits ??= [0.27, 0.52, 0.77].map((k) => Math.round(PUSH + (t.finish - PUSH) * k)));
/** Spectators on the benches by the finish: where they sit and how high above the snow. */
export const FANS = TRACKS.flatMap((t) => [[0, -4.2], [0, 0.6], [1, -2.6], [1, 1.9], [2, -4.6], [2, -0.4], [3, 0.9], [3, -3.1]].map(([row, z]) => { const s = t.finish, yaw = t.yaw[s], w = -6 - row * 0.85, x0 = t.x[s] + Math.cos(yaw) * w + Math.sin(yaw) * z, z0 = t.z[s] - Math.sin(yaw) * w + Math.cos(yaw) * z; return { x: x0, z: z0, yaw: yaw + Math.PI / 2, up: levelAt(t, s) + 0.1 + row * 0.42 - surfaceHeight(x0, z0) }; }));
