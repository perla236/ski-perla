// Snowmobile, helicopter and heli taxi: how they move, where they can land, where they are rented. No rendering here.
import { Vector3 } from '../vendor/three.module.js';
import { WORLD, areas, clamp, smoothstep, surfaceHeight, surfaceNormal, contact, featureAt, offPiste, combedDist, addRound } from './world.js';
import './places.js'; // houses first, so the stands find free ground
import { lifts } from './lifts.js';
import { HIT, wrapAngle } from './physics.js';

/** price: for `time` seconds; seats: with the driver; reach: how close you must be to get in. */
export const KINDS = {
  sled: { name: 'Motorne sanjke', short: 'SANJKE', price: 50, time: 300, seats: 2, reach: 3.2 },
  heli: { name: 'Helikopter', short: 'HELIKOPTER', price: 200, time: 240, seats: 4, reach: 5.5 },
  taxi: { name: 'Heli taxi', short: 'HELI TAXI', price: 0, time: 0, seats: 4, reach: 6.5 },
  cat: { name: 'Ratrak', short: 'RATRAK', price: 0, time: 0, seats: 2, reach: 6 },
};
export const CODES = ['', 'sled', 'heli', 'taxi', 'cat', 'bob'];
/** Drives on the snow and does not fly. */
export const rolls = (kind) => kind === 'sled' || kind === 'cat';
/** Hips of everyone aboard, from the middle of the vehicle: x left, y up, z ahead. The first is the driver. */
export const SEATS = {
  sled: [[0, 0.82, -0.12], [0, 0.94, -0.72]],
  heli: [[0.42, 1.18, 1.02], [-0.42, 1.18, 1.02], [0.42, 1.18, -0.2], [-0.42, 1.18, -0.2]],
};
SEATS.taxi = SEATS.heli;
SEATS.bob = [[0, 0.33, 0.42], [0, 0.35, -0.13], [0, 0.35, -0.68], [0, 0.35, -1.2]]; // the driver first, the brakeman last
SEATS.cat = [[0.38, 1.98, 0.92], [-0.42, 1.98, 0.92]];
/** Seat of whoever the vehicle belongs to; the taxi has a pilot of its own. */
export const hostSeat = (kind) => (kind === 'taxi' ? 2 : 0);
/** Seat of the n-th guest (from 0), or -1 when full. */
export const guestSeat = (kind, n) => (kind === 'taxi' ? [3, 1] : rolls(kind) ? [1] : [1, 2, 3])[n] ?? -1;
/** What is left of the rent comes back. */
export const refund = (r) => (r && !r.duty && !r.own ? Math.max(0, Math.floor((r.left / KINDS[r.kind].time) * KINDS[r.kind].price)) : 0);

const G = 13, n = new Vector3(), n2 = new Vector3(), f = new Vector3(), s = new Vector3(), Y = new Vector3(0, 1, 0);
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
export const above = (p) => p.pos.y - surfaceHeight(p.pos.x, p.pos.z);

// ---- Snowmobile
const SLED = { track: 33, powder: 27, pull: 12, brake: 14, back: 5, turn: 2 };
/** keys: { steer, fwd, back }. Pushes { type: 'crash' | 'land' | 'bump' } to p.events. */
export function stepSled(p, dt, keys) {
  const { pos, vel } = p, c = p.craft;
  p.prev.copy(pos); p.before = vel.length();
  p.powder = offPiste(pos.x, pos.z) > 0;
  const top = p.powder ? SLED.powder : SLED.track;
  if (!c.air) {
    surfaceNormal(pos.x, pos.z, n);
    f.set(Math.sin(p.yaw), 0, Math.cos(p.yaw)); f.addScaledVector(n, -f.dot(n)).normalize(); s.crossVectors(n, f);
    let go = vel.dot(f), side = vel.dot(s);
    const idle = !keys.fwd && !keys.back;
    if (keys.fwd) go += SLED.pull * (go < 0 ? 1.5 : 1 - go / top) * dt;
    else if (keys.back) go = go > 0.4 ? Math.max(0, go - SLED.brake * dt) : Math.max(-SLED.back, go - 6 * dt);
    else go -= Math.sign(go) * Math.min(Math.abs(go), (1.6 + Math.abs(go) * 0.12) * dt);
    if (!(idle && Math.abs(go) < 1.2)) go -= G * 0.5 * f.y * dt; else go *= Math.exp(-6 * dt); // the track holds it on a slope
    side *= Math.exp(-(p.powder ? 4.5 : 7) * dt);
    const rate = keys.steer * SLED.turn * clamp(go / 6, -1, 1) * (1 - 0.5 * clamp(go / top, 0, 1));
    p.yawRate += (rate - p.yawRate) * ease(9, dt); p.yaw += p.yawRate * dt;
    p.skid = Math.abs(side); p.braking = keys.back && go > 2;
    vel.copy(f).multiplyScalar(go).addScaledVector(s, side);
  } else { vel.y -= G * dt; p.yawRate *= Math.exp(-1.5 * dt); p.yaw += p.yawRate * dt; p.skid = 0; }
  c.power += ((keys.fwd ? 1 : 0.25) - c.power) * ease(5, dt);
  pos.addScaledVector(vel, dt);
  const hit = contact(pos.x, pos.y + 0.35, pos.z, 0.75);
  if (hit) {
    pos.x += hit.nx * hit.depth; pos.z += hit.nz * hit.depth;
    const into = -(vel.x * hit.nx + vel.z * hit.nz);
    if (into > 0) { vel.x += hit.nx * into * 1.3; vel.z += hit.nz * into * 1.3; }
    if (into > 12) { p.crash(HIT[hit.kind] || 'Udarac'); return; }
    if (into > 3) p.events.push({ type: 'bump', hard: into });
  }
  p.keepInWorld();
  const h = surfaceHeight(pos.x, pos.z);
  if (pos.y - h > (c.air ? 0 : 0.035)) c.air = true;
  else {
    if (c.air) {
      surfaceNormal(pos.x, pos.z, n);
      const impact = -vel.dot(n); vel.addScaledVector(n, Math.max(0, impact));
      c.air = false;
      if (impact > 15) { pos.y = h; p.crash('Pretvrd doskok'); return; }
      if (impact > 2.5) p.events.push({ type: 'thud', hard: impact });
    }
    pos.y = h;
  }
  surfaceNormal(pos.x, pos.z, n2); p.up.lerp(n2, ease(c.air ? 1.5 : 11, dt)).normalize();
}

// ---- Snow groomer: slow, heavy, climbs anything and turns on the spot
export const CAT = { work: 8, free: 11.5, back: 4, pull: 5.5, brake: 9, turn: 0.95, blade: 3.6, tiller: 3.9, half: 2.72 };
/** Height of the tracks: they bridge what is short. */
function tracks(x, z, yaw) { const sx = Math.sin(yaw) * 1.7, sz = Math.cos(yaw) * 1.7; return Math.max(surfaceHeight(x, z), (surfaceHeight(x + sx, z + sz) + surfaceHeight(x - sx, z - sz)) / 2); }
/** keys: { steer, fwd, back }; c.down: the tiller is on the snow. */
export function stepCat(p, dt, keys) {
  const { pos, vel } = p, c = p.craft;
  p.prev.copy(pos); p.before = vel.length(); p.powder = false; p.skid = 0;
  if (!c.air) {
    n.copy(p.up); f.set(Math.sin(p.yaw), 0, Math.cos(p.yaw)); f.addScaledVector(n, -f.dot(n)).normalize();
    let go = vel.dot(f); const top = (c.down ? CAT.work : CAT.free) * (1 - 0.45 * clamp(f.y, 0, 0.7));
    if (keys.fwd) go = go < top ? Math.min(top, go + CAT.pull * (go < 0 ? 2 : 1) * dt) : Math.max(top, go - 4 * dt);
    else if (keys.back) go = go > 0.2 ? Math.max(0, go - CAT.brake * dt) : Math.max(-CAT.back, go - 4 * dt);
    else go -= Math.sign(go) * Math.min(Math.abs(go), 5 * dt); // stands still on any slope
    const rate = keys.steer * CAT.turn * (go < -0.5 ? -0.8 : 1 - 0.3 * clamp(go / CAT.free, 0, 1));
    p.yawRate += (rate - p.yawRate) * ease(6, dt); p.yaw += p.yawRate * dt; p.braking = keys.back && go > 1; vel.copy(f).multiplyScalar(go);
  } else { vel.y -= G * dt; p.yawRate *= Math.exp(-1.5 * dt); p.yaw += p.yawRate * dt; }
  c.power += ((keys.fwd || keys.back || keys.steer ? 1 : 0.3) - c.power) * ease(3, dt);
  pos.addScaledVector(vel, dt);
  for (const o of [2.1, -2]) { // front and back
    const sx = Math.sin(p.yaw) * o, sz = Math.cos(p.yaw) * o, hit = contact(pos.x + sx, pos.y + 0.6, pos.z + sz, 1.75); if (!hit) continue;
    pos.x += hit.nx * hit.depth; pos.z += hit.nz * hit.depth; const into = -(vel.x * hit.nx + vel.z * hit.nz);
    if (into > 0) { vel.x += hit.nx * into; vel.z += hit.nz * into; } if (into > 3) p.events.push({ type: 'bump', hard: into * 0.6 });
  }
  p.keepInWorld();
  const h = tracks(pos.x, pos.z, p.yaw);
  if (pos.y - h > (c.air ? 0 : 0.35)) c.air = true;
  else {
    if (c.air) { const impact = -vel.y; c.air = false; vel.y = 0; if (impact > 16) { pos.y = h; p.crash('Pretvrd doskok'); return; } if (impact > 3) p.events.push({ type: 'thud', hard: impact }); }
    pos.y = h;
  }
  const a = surfaceHeight(pos.x + Math.sin(p.yaw) * 1.8, pos.z + Math.cos(p.yaw) * 1.8) - surfaceHeight(pos.x - Math.sin(p.yaw) * 1.8, pos.z - Math.cos(p.yaw) * 1.8), b = surfaceHeight(pos.x + Math.cos(p.yaw) * 1.5, pos.z - Math.sin(p.yaw) * 1.5) - surfaceHeight(pos.x - Math.cos(p.yaw) * 1.5, pos.z + Math.sin(p.yaw) * 1.5);
  n2.set(-Math.sin(p.yaw) * a / 3.6 - Math.cos(p.yaw) * b / 3, 1, -Math.cos(p.yaw) * a / 3.6 + Math.sin(p.yaw) * b / 3).normalize(); p.up.lerp(n2, ease(c.air ? 1 : 7, dt)).normalize();
}

// ---- Helicopter
const HELI = { ahead: 46, back: 14, rise: 13, sink: 21, turn: 1.3, ceiling: 380 };
/** Nose down when speeding up, over to the side in a turn. */
function tilt(p, push, dt) {
  const v = p.vel.x * Math.sin(p.yaw) + p.vel.z * Math.cos(p.yaw), low = p.craft.air ? 1 : 0;
  f.set(Math.sin(p.yaw), 0, Math.cos(p.yaw)); s.set(Math.cos(p.yaw), 0, -Math.sin(p.yaw));
  n.copy(Y);
  if (low) n.addScaledVector(f, clamp(v * 0.0045 + push * 0.012, -0.3, 0.36)).addScaledVector(s, clamp(p.yawRate * v * 0.012, -0.45, 0.45)); else surfaceNormal(p.pos.x, p.pos.z, n);
  p.up.lerp(n.normalize(), ease(low ? 2.6 : 5, dt)).normalize();
}
/** Settles on the snow or stays above it. */
function hull(p, dt) {
  const { pos, vel } = p, c = p.craft, mx = WORLD.halfW - 40, z0 = WORLD.backZ + 25, z1 = WORLD.maxZ - 40;
  if (Math.abs(pos.x) > mx) { pos.x = clamp(pos.x, -mx, mx); vel.x = 0; }
  if (pos.z < z0 || pos.z > z1) { pos.z = clamp(pos.z, z0, z1); vel.z = 0; }
  const h = surfaceHeight(pos.x, pos.z);
  if (pos.y > h) return;
  if (vel.y < -4) p.events.push({ type: 'thud', hard: -vel.y });
  pos.y = h; vel.y = Math.max(0, vel.y);
  if (Math.hypot(vel.x, vel.z) < 5) { c.air = false; vel.set(0, 0, 0); } else { vel.x *= Math.exp(-3 * dt); vel.z *= Math.exp(-3 * dt); }
}
/** keys: { steer, fwd, back, jump: up, run: down }. Without keys it hovers. */
export function stepHeli(p, dt, keys) {
  const { pos, vel } = p, c = p.craft;
  p.prev.copy(pos); p.before = vel.length(); p.powder = false; p.skid = 0; p.braking = false;
  if (!c.air) {
    vel.set(0, 0, 0); p.yawRate = 0;
    c.power = clamp(c.power + (keys.jump ? dt / 1.3 : -dt / 3), 0.35, 1);
    if (c.power >= 1) { c.air = true; vel.y = 1.5; pos.y += 0.05; }
    tilt(p, 0, dt); return;
  }
  c.power = 1;
  const high = above(p), want = (keys.fwd ? HELI.ahead : 0) - (keys.back ? HELI.back : 0), sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
  p.yawRate += (keys.steer * HELI.turn - p.yawRate) * ease(3.5, dt); p.yaw += p.yawRate * dt;
  const go = vel.x * sy + vel.z * cy, push = want - go, room = high < 1.2 && !keys.jump ? 0.25 : 1, k = ease(want ? 0.75 : 1.1, dt);
  vel.x += (sy * want * room - vel.x) * k; vel.z += (cy * want * room - vel.z) * k;
  let up = keys.jump ? HELI.rise : keys.run ? -Math.min(HELI.sink, 1.2 + high * 0.75) : 0;
  // Rises by itself in front of a slope.
  const fast = Math.hypot(vel.x, vel.z);
  if (fast > 5) { const over = surfaceHeight(pos.x + vel.x * 1.3, pos.z + vel.z * 1.3) + 5 - pos.y; if (over > 0) up = Math.max(up, Math.min(22, over * 1.6)); }
  if (high > HELI.ceiling) up = Math.min(up, (HELI.ceiling - high) * 0.5);
  vel.y += (up - vel.y) * ease(3, dt);
  pos.addScaledVector(vel, dt);
  const hit = contact(pos.x, pos.y + 0.6, pos.z, 2.6);
  if (hit) {
    pos.x += hit.nx * hit.depth; pos.z += hit.nz * hit.depth;
    const into = -(vel.x * hit.nx + vel.z * hit.nz);
    if (into > 0) { vel.x += hit.nx * into * 1.5; vel.z += hit.nz * into * 1.5; }
    if (into > 5) p.events.push({ type: 'bump', hard: into });
  }
  hull(p, dt); tilt(p, push, dt);
}
/** Autopilot: over everything in the way and down at `to`. True once it stands there. */
export function flyTo(p, dt, to, speed = 62) {
  const { pos, vel } = p, c = p.craft;
  p.prev.copy(pos); p.before = vel.length(); p.powder = false; p.skid = 0; p.braking = false; p.yawRate = 0;
  const dx = to.x - pos.x, dz = to.z - pos.z, d = Math.hypot(dx, dz);
  if (!c.air) {
    if (d < 4) { vel.set(0, 0, 0); c.power = Math.max(0.35, c.power - dt / 3); tilt(p, 0, dt); return true; }
    c.power = Math.min(1, c.power + dt / 1.3); vel.set(0, 0, 0); tilt(p, 0, dt);
    if (c.power < 1) return false;
    c.air = true; vel.y = 2; pos.y += 0.05;
  }
  c.power = 1;
  const here = surfaceHeight(pos.x, pos.z), high = pos.y - here, ux = d ? dx / d : 0, uz = d ? dz / d : 0;
  let floor = Math.max(here, surfaceHeight(to.x, to.z));
  for (let a = 30; a < Math.min(d, 330); a += 30) floor = Math.max(floor, surfaceHeight(pos.x + ux * a, pos.z + uz * a));
  const over = d > 2.2, alt = over ? floor + 16 + 34 * smoothstep(20, 220, d) : pos.y - 100;
  const want = over ? Math.min(speed, 1 + d * 0.42) * smoothstep(5, 18, high) : Math.min(2, d), k = ease(1.1, dt), push = want - Math.hypot(vel.x, vel.z);
  vel.x += (ux * want - vel.x) * (over ? k : ease(4, dt)); vel.z += (uz * want - vel.z) * (over ? k : ease(4, dt));
  if (d > 14) { const e = wrapAngle(Math.atan2(dx, dz) - p.yaw); p.yawRate = clamp(e * 1.4, -1.1, 1.1); p.yaw += p.yawRate * dt; }
  const up = over ? clamp((alt - pos.y) * 0.9, -20, 24) : -Math.min(17, 1.2 + high * 0.6);
  vel.y += (up - vel.y) * ease(2.4, dt);
  pos.addScaledVector(vel, dt); hull(p, dt); tilt(p, d > 14 ? push : 0, dt);
  return !c.air && Math.hypot(to.x - pos.x, to.z - pos.z) < 4;
}

// ---- Places to land
/** Level, open ground at x, z: no trees, houses, ramps or ropes within `clear` metres. */
export function openGround(x, z, clear) {
  if (Math.abs(x) > WORLD.halfW - 60 || z < WORLD.backZ + 30 || z > WORLD.maxZ - 60) return false;
  if (surfaceNormal(x, z, n2).y < 0.93) return false;
  const y = surfaceHeight(x, z);
  for (let a = 0; a < 4; a++) {
    const px = x + Math.sin(a * Math.PI / 2) * clear * 0.6, pz = z + Math.cos(a * Math.PI / 2) * clear * 0.6;
    if (featureAt(px, pz) || Math.abs(surfaceHeight(px, pz) - y) > clear * 0.3) return false;
  }
  if (featureAt(x, z) || contact(x, y + 0.4, z, clear)) return false;
  for (const l of lifts) {
    const rx = x - l.a.x, rz = z - l.a.z, t = rx * l.d.x + rz * l.d.z;
    if (t > -14 && t < l.L + 14 && Math.abs(rx * l.d.z - rz * l.d.x) < clear + 5) return false;
  }
  return true;
}
/** Nearest such ground to a place, as { x, z }, or null. from: how far off at least; off: metres from any run. */
export function landing(x, z, { clear = 7, reach = 220, from = 0, off = -99 } = {}) {
  for (let r = from; r <= reach; r += 7) {
    const steps = r ? Math.max(6, Math.round(r * 0.8)) : 1;
    for (let i = 0; i < steps; i++) { const a = (i / steps) * Math.PI * 2, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r; if (openGround(px, pz, clear) && (off < 0 || combedDist(px, pz) > off)) return { x: px, z: pz }; }
  }
  return null;
}
/** Where to step out beside a vehicle, as { x, z }. */
export function beside(p, kind = p.craft.kind) {
  for (const w of kind === 'cat' ? [3.1, -3.1, 4, -4] : kind === 'sled' ? [1.5, -1.5, 2.4, -2.4] : [2.9, -2.9, 3.8, -3.8]) { const x = p.pos.x + Math.cos(p.yaw) * w, z = p.pos.z - Math.sin(p.yaw) * w; if (!contact(x, surfaceHeight(x, z), z, 0.5)) return { x, z }; }
  return { x: p.pos.x, z: p.pos.z };
}

/** Metres of free way ahead, at most 60. */
export function freeWay(x, z, yaw) {
  for (let d = 2; d < 60; d += 1.5) { const px = x + Math.sin(yaw) * d, pz = z + Math.cos(yaw) * d; if (contact(px, surfaceHeight(px, pz) + 0.4, pz, 1.4)) return d; }
  return 60;
}
// ---- Rental stands: one at the foot of every mountain and one at the top of Kronplatz
const spot = (name, x, z, yaw) => {
  const c = landing(x, z, { clear: 11, reach: 260, off: 12 });
  if (!c) return null;
  const put = (u, v) => ({ x: c.x + Math.cos(yaw) * u + Math.sin(yaw) * v, z: c.z - Math.sin(yaw) * u + Math.cos(yaw) * v }), ring = put(-7.5, 3), post = put(-9.8, 1);
  const s = { ...ring, y: surfaceHeight(ring.x, ring.z), yaw, kind: 'rent', name: `NAJAM ${name}`, heli: { ...c, yaw }, sled: { ...put(-7.5, -3), yaw }, post: { ...post, y: surfaceHeight(post.x, post.z), yaw } };
  addRound({ ...post, y: s.post.y, r: 0.2, top: 4, kind: 'pylon' });
  // The snowmobile points where there is room to drive off.
  let best = -1; for (const a of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6, 2.2, -2.2, Math.PI]) { const d = freeWay(s.sled.x, s.sled.z, yaw + a); if (d > best) { best = d; s.sled.yaw = yaw + a; } }
  return s;
};
export const stands = [
  spot('SELO', 160, 1395, Math.PI), spot('KRONPLATZ', 110, -1470, 0),
  ...areas.slice(1).map((a) => { const p = a.toWorld(-330, a.finish + 45); return spot(a.name, p.x, p.z, a.yaw + Math.PI); }),
].filter(Boolean);
export const standAt = (x, z) => stands.find((s) => Math.hypot(x - s.x, z - s.z) < 2.8) || null;
