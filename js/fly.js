// Flying without an engine: free fall, a big parachute and a small fast wing for skis. No rendering here.
import { Vector3 } from '../vendor/three.module.js';
import { CLIFFS, CLIFF, WORLD, areas, clamp, getTerrainHeight, smoothstep, cliffAt, contact, onCliff, surfaceHeight, surfaceNormal } from './world.js';
import { landing } from './craft.js';
import { HIT } from './physics.js';

/**
 * go: speed over the ground [slow, plain, fast]; sink: metres down a second at each; bank: how far over in a turn;
 * quick: how fast it changes its mind; high: metres from the feet up to the canopy.
 */
export const CANOPY = {
  chute: { name: 'PADOBRAN', go: [5.5, 10, 15], sink: [2, 3.3, 6.4], bank: 0.72, quick: 1.1, roll: 2.6, open: 0.95, high: 7.4 },
  wing: { name: 'SPEEDRIDING', go: [10.5, 17, 29], sink: [2, 2.9, 9.6], bank: 0.98, quick: 0.75, roll: 4.4, open: 0.55, high: 5.6 },
};
export const G = 11;
export const FREE = 25;       // least height to jump out of a helicopter
export const SAFE = 72;       // here the parachute opens by itself in free fall
export const LOW = 13;        // and here after a plain jump, when it goes down fast
const FLARE = 2.6;            // seconds the brakes hold before the canopy starts to mush
const HARD = { chute: 7.5, wing: 9 }; // straight into the snow faster than this and you fall
const ease = (rate, dt) => 1 - Math.exp(-rate * dt), n = new Vector3(), f = new Vector3(), s = new Vector3(), Y = new Vector3(0, 1, 0);

export const high = (p) => p.pos.y - surfaceHeight(p.pos.x, p.pos.z);
export const flying = (p) => p.mode === 'fly' || p.mode === 'fall';

/** Out into the air, belly down. */
export function startFall(p) {
  p.mode = 'fall'; p.fly = { kind: 'chute', time: 0 }; p.steer = 0; p.flipRate = 0; p.airTime = 0; p.feature = null; p.charge = 0; p.jumpHeld = false; p.footAir = false; p.tuck = p.braking = p.pushing = false; p.skid = 0; p.craft = null; p.riding = false;
}
/** more: a wing of your own, { glide, dash, agile } in percent. */
export function openCanopy(p, kind, more = null) {
  const go = Math.hypot(p.vel.x, p.vel.z), from = p.mode;
  if (go > 1.5) p.yaw = Math.atan2(p.vel.x, p.vel.z);
  p.mode = 'fly'; p.fly = { kind, open: 0, time: 0, bank: 0, pitch: from === 'fall' ? 0.9 : 0, held: 0, air: go, spin: 0, spun: 0, snow: false, more, lay: p.flip };
  p.steer = 0; p.flip = 0; p.flipRate = 0; p.yawRate = 0; p.feature = null; p.charge = 0; p.jumpHeld = false; p.footAir = false; p.tuck = p.braking = p.pushing = false; p.skid = 0;
  p.events.push({ type: 'open', kind });
}
/** Lets go of the canopy: on the snow you ride on, in the air you fall. */
export function closeCanopy(p) {
  const { fly } = p; if (p.mode !== 'fly') return; p.events.push({ type: 'close', kind: fly.kind });
  if (fly.snow || high(p) < 1.2) touchDown(p); else if (high(p) > SAFE + 25) startFall(p); else { p.fly = null; p.mode = p.onFoot ? 'walk' : 'air'; p.footAir = p.onFoot; p.airTime = 0; p.maxAirHeight = 0; p.spinTotal = p.flipTotal = 0; p.popped = true; p.flipLock = { fwd: true, back: true }; }
}
/** Back to riding or walking with the speed that is left. */
function touchDown(p) {
  p.fly = null; p.pos.y = surfaceHeight(p.pos.x, p.pos.z); surfaceNormal(p.pos.x, p.pos.z, p.normal); const into = p.vel.dot(p.normal); p.vel.addScaledVector(p.normal, -into);
  p.up.copy(p.onFoot ? Y : p.normal); p.mode = p.onFoot ? 'walk' : 'ground'; p.footAir = false; p.flip = p.flipRate = 0; p.yawRate = 0; p.steer = 0; p.jumpHeld = true; p.feature = null; p.snow.reset(p.pos.x, p.pos.z);
}
/** Down on the snow from the air. True when it hurt. */
function land(p, kind, dt) {
  const { fly } = p; surfaceNormal(p.pos.x, p.pos.z, n); p.pos.y = surfaceHeight(p.pos.x, p.pos.z);
  const impact = Math.max(0, -p.vel.dot(n)), tilt = Math.abs(Math.atan2(Math.sin(fly.spin), Math.cos(fly.spin)));
  if (impact > HARD[kind] || tilt > 1.1 || fly.open < 0.45 && impact > 5) { p.crash(tilt > 1.1 ? 'Doskok naglavačke' : 'Pretvrdo slijetanje'); return true; }
  p.vel.addScaledVector(n, impact);
  const soft = impact < 3.2; p.events.push({ type: 'touch', impact, soft, first: !fly.snow });
  if (kind === 'chute' || p.onFoot) { const go = Math.hypot(p.vel.x, p.vel.z); if (p.onFoot && go > 13) { p.crash('Prebrzo za noge'); return true; } p.events.push({ type: 'close', kind }); touchDown(p); return true; }
  fly.snow = true; void dt; return false;
}

/** Free fall. keys: { steer, fwd: head down, back: flat and slow }. */
export function stepFall(p, dt, keys) {
  p.prev.copy(p.pos); p.before = p.vel.length(); const { vel, pos, fly } = p; fly.time += dt; p.airTime = 0;
  const top = keys.fwd ? 56 : keys.back ? 31 : 39, ahead = keys.fwd ? 19 : keys.back ? -2 : 6;
  vel.y -= G * dt; if (-vel.y > top) vel.y += (-top - vel.y) * ease(1.3, dt); else vel.y += G * (vel.y / top) ** 2 * dt;
  p.yawRate += (keys.steer * 1.5 - p.yawRate) * ease(4, dt); p.yaw += p.yawRate * dt;
  const k = ease(0.8, dt); vel.x += (Math.sin(p.yaw) * ahead - vel.x) * k; vel.z += (Math.cos(p.yaw) * ahead - vel.z) * k;
  p.flip += ((keys.fwd ? 2.25 : keys.back ? 1.15 : 1.45) - p.flip) * ease(3.2, dt);
  n.set(Math.cos(p.yaw), 0, -Math.sin(p.yaw)).multiplyScalar(p.yawRate * 0.16).add(Y).normalize(); p.up.lerp(n, ease(4, dt)).normalize();
  pos.addScaledVector(vel, dt); bump(p); p.keepInWorld();
  if (p.mode === 'fall' && high(p) <= 0) { pos.y = surfaceHeight(pos.x, pos.z); p.crash('Pad bez padobrana'); }
}

/** Under a canopy. keys: { steer (+ is left), fwd: faster and down, back: brakes, roll: barrel roll }. */
export function stepFly(p, dt, keys) {
  p.prev.copy(p.pos); p.before = p.vel.length(); const { vel, pos, fly } = p, c = CANOPY[fly.kind], m = fly.more, plus = (k) => 1 + (m?.[k] || 0) / 100;
  p.braking = !!keys.back; p.tuck = !!keys.fwd; fly.time += dt; fly.open = Math.min(1, fly.open + dt / c.open); const open = fly.open * fly.open * (3 - 2 * fly.open);
  // How hard the brakes are held; too long and the canopy hangs in them instead of flying.
  fly.held = keys.back ? fly.held + dt : Math.max(0, fly.held - dt * 2.5); const mush = smoothstep(FLARE, FLARE + 1.6, fly.held), i = keys.back ? 0 : keys.fwd ? 2 : 1;
  const over = Math.abs(fly.bank), go = c.go[i] * (i === 2 ? plus('dash') : 1), sink = (c.sink[i] / (i === 2 ? 1 : plus('glide'))) * (1 + 1.25 * (1 / Math.cos(over) - 1)) + mush * 3.4;
  // Turning is leaning over; the faster the wider.
  const now = Math.min(fly.air, Math.hypot(vel.x, vel.z) + 2.5), low = fly.snow ? 0.45 : 1; fly.bank += (keys.steer * c.bank * (i === 0 ? 0.8 : 1) * low - fly.bank) * ease(c.roll * plus('agile'), dt);
  p.yawRate = (G * Math.tan(fly.bank) * plus('agile') * (fly.snow ? 1.9 : 1)) / Math.max(now, 7) * open; p.yaw += p.yawRate * dt;
  // Speed turns into height and height into speed, so pulling up after a dive lifts you.
  const next = fly.air = now + (go - now) * ease(c.quick * (now > go && i === 0 ? 1.7 : now < go && fly.time < 3 ? 1.9 : 1), dt) * open, gain = (now * (now - next)) / G / dt;
  const up = clamp(-sink + gain * (i === 0 ? 0.85 : 0.4), -16, 11), wild = fly.spin ? 5 : 0;
  vel.x += (Math.sin(p.yaw) * next - vel.x) * ease(6 * open + 0.2, dt); vel.z += (Math.cos(p.yaw) * next - vel.z) * ease(6 * open + 0.2, dt);
  if (open < 1) vel.y -= G * (1 - open) * dt; vel.y += (up - wild - vel.y) * ease((vel.y < -12 ? 4.6 : 2.3) * open, dt);
  roll(p, dt, keys, c);
  pos.addScaledVector(vel, dt); bump(p); if (p.mode !== 'fly') return; p.keepInWorld();
  fly.pitch += ((i === 2 ? 0.3 : i === 0 ? -0.16 - 0.1 * mush : 0.04) * open - fly.pitch) * ease(2.6, dt);
  lean(p);
  snow(p, dt, keys);
}
/** Once round the way ahead. */
function roll(p, dt, keys, c) {
  const { fly } = p; if (!fly.spin && keys.roll && Math.abs(keys.steer) > 0.3 && fly.open >= 1 && !fly.snow && high(p) > 14) { fly.turn = -Math.sign(keys.steer); fly.spin = 1e-4 * fly.turn; fly.from = fly.bank; }
  if (!fly.spin) return; fly.spin += fly.turn * (c.roll + 1.8) * (1 - 0.35 * Math.cos(fly.spin)) * dt * 1.15;
  if (Math.abs(fly.spin) >= Math.PI * 2) { fly.spin = 0; fly.spun++; p.events.push({ type: 'roll' }); }
}
/** The whole pendulum: canopy, lines and rider lean over together. */
function lean(p) {
  const { fly } = p, a = -fly.bank + fly.spin; f.set(Math.sin(p.yaw), 0, Math.cos(p.yaw)); s.set(Math.cos(p.yaw), 0, -Math.sin(p.yaw)); // s: to the left
  p.up.copy(Y).multiplyScalar(Math.cos(a)).addScaledVector(s, -Math.sin(a)).addScaledVector(f, Math.sin(fly.pitch)).normalize();
}
/** Skis on the snow under the wing: it goes on as long as there is speed. */
function snow(p, dt, keys) {
  const { fly, pos, vel } = p, h = surfaceHeight(pos.x, pos.z);
  if (fly.snow) {
    surfaceNormal(pos.x, pos.z, p.normal); if (pos.y > h + 0.12 || vel.dot(p.normal) > (keys.back ? 0.5 : 1.1)) { fly.snow = false; return; } // the hill falls away, or the brakes lift
    if (h - pos.y > 0.9) { p.crash('Udarac u rub prepreke'); return; }
    pos.y = h; const into = vel.dot(p.normal), go = vel.length(); if (into < 0) { vel.addScaledVector(p.normal, -into); const l = vel.length() || 1; vel.multiplyScalar(Math.max(0, go - (0.9 + go * 0.01) * dt) / l); }
    if (Math.hypot(vel.x, vel.z) < 6.5 && !keys.fwd) { p.events.push({ type: 'close', kind: fly.kind }); touchDown(p); }
    return;
  }
  if (pos.y <= h) { if (h - pos.y > 1.6) p.crash('Udarac u rub prepreke'); else land(p, fly.kind, dt); }
}
/** Trees, pylons, houses. */
function bump(p) {
  const { pos, vel } = p, c = contact(pos.x, pos.y, pos.z, 0.45); if (!c) return;
  const into = -(vel.x * c.nx + vel.z * c.nz); pos.x += c.nx * (c.depth + 0.01); pos.z += c.nz * (c.depth + 0.01); if (into <= 0) return;
  vel.x += c.nx * into * 1.35; vel.z += c.nz * into * 1.35; if (into > 5) p.crash(HIT[c.kind] || 'Udarac');
}

// ---- Places
/** Cliff exits: the platform at the edge, the board beside the way in and a wind sock. */
export const exits = CLIFFS.map((q, i) => {
  const at = (s, w) => ({ x: q.x + q.dx * s + q.dz * w, z: q.z + q.dz * s - q.dx * w }), a = areas.find((o) => o.id === q.area);
  return { n: i, area: q.area, mountain: a.name, name: `LITICA ${a.name}`, q, x: q.x, z: q.z, yaw: q.yaw, at, kind: 'exit' };
});
/** The exit whose spine somebody stands on. */
export const exitAt = (x, z) => { const q = cliffAt(x, z); return q ? exits.find((e) => e.q === q) : null; };
/** Metres before the edge of that exit. */
/** Height of the wooden deck here, for the camera: it must not dive through the boards. */
export function deckTop(x, z) { for (const e of exits) { if (Math.abs(x - e.x) > 20 || Math.abs(z - e.z) > 20) continue; const { s, w } = onCliff(e.q, x, z); if (s > -14 && s < 5 && Math.abs(w) < 4.8) return getTerrainHeight(e.q.x, e.q.z) - s * 0.085; } return -Infinity; }
export const toEdge = (e, x, z) => -onCliff(e.q, x, z).s;
export const RINGS = [2.5, 6, 12, 20], PAY = [150, 80, 40, 15]; // a circle to land in: how wide each part is and what it pays
/** One landing circle on open snow at the foot of every mountain. */
export const targets = areas.map((a, n) => {
  const p = a.id === 'kronplatz' ? { x: 330, z: 1330 } : a.toWorld(330, a.finish + 60), c = landing(p.x, p.z, { clear: 17, reach: 320, off: 6 }) || landing(p.x, p.z, { clear: 13, reach: 400 }) || p;
  return { n, area: a.id, name: `META ${a.name}`, ...c, y: surfaceHeight(c.x, c.z), kind: 'target' };
});
/** The circle somebody has come down on: { target, ring, off } or null. */
export function targetAt(x, z) { for (const t of targets) { const off = Math.hypot(x - t.x, z - t.z), ring = RINGS.findIndex((r) => off <= r); if (ring >= 0) return { target: t, ring, off }; } return null; }
export const inWorld = (p) => Math.abs(p.pos.x) < WORLD.halfW - 20;
export { CLIFF };
