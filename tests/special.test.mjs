import test from 'node:test';
import assert from 'node:assert/strict';
import { Player, wrapAngle } from '../js/physics.js';
import { Race, courses, courseAt, gridSpot, medal } from '../js/races.js';
import { KIND } from '../js/special.js';
import { stepHeli, stepSled, above, stands } from '../js/craft.js';
import { flying, high, openCanopy, stepFly } from '../js/fly.js';
import { contact, getTerrainHeight, offPiste, surfaceHeight } from '../js/world.js';
import { stops } from '../js/places.js';
import { racePay } from '../js/economy.js';
import { DT, none } from './helpers.mjs';

const special = courses.filter((c) => c.kind), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const seat = (p, kind) => { p.mode = 'drive'; p.craft = { kind, seat: 0, host: 1, air: kind === 'heli', power: 1, race: true }; };
/** An ordinary rider: at the gate ahead, round whatever stands in the way. */
function keys(p, c, g, next, slow) {
  const dx = g.x - p.pos.x, dz = g.z - p.pos.z, d = Math.hypot(dx, dz), over = Math.min(14, d * 0.35), aim = Math.atan2(dx - Math.sin(g.yaw) * over, dz - Math.cos(g.yaw) * over);
  let to = aim;
  if (c.kind !== 'heli') for (const turn of [0, 0.25, -0.25, 0.5, -0.5, 0.8, -0.8]) { let ok = true; for (let s = 2; s < Math.min(d - 1, 9 + p.speed * 1.1) && ok; s += 1.2) { const x = p.pos.x + Math.sin(aim + turn) * s, z = p.pos.z + Math.cos(aim + turn) * s; if (contact(x, surfaceHeight(x, z) + 0.4, z, 1.1)) ok = false; } if (ok) { to = aim + turn; break; } }
  const e = wrapAngle(to - p.yaw), steer = p.mode === 'air' ? 0 : clamp(e * 3, -1, 1);
  if (p.mode === 'fly') { const up = p.pos.y + 1 - g.y, time = d / Math.max(10, Math.hypot(p.vel.x, p.vel.z)), rate = up / Math.max(1, time), low = high(p), seen = [0.5, 0.9, 1.3].some((s) => contact(p.pos.x + p.vel.x * s, p.pos.y + p.vel.y * s, p.pos.z + p.vel.z * s, 1.5)); if (seen) return { ...none, steer: clamp(e * 2.2, -1, 1), back: true }; return { ...none, steer: clamp(e * 2.2, -1, 1), fwd: rate > (slow ? 6.4 : 4.4) && low > 7 && Math.abs(e) < 0.6, back: rate < 1.6 && low < 60 || low < 4 }; }
  if (c.kind === 'wing') return { ...none, steer: clamp(wrapAngle(c.start.yaw - p.yaw) * 3, -1, 1), fwd: p.speed < 6 };
  if (c.kind === 'heli') { const high = p.pos.y + 1 - g.y, time = d / Math.max(12, p.speed), rate = high / Math.max(1.2, time - 0.6); return { ...none, steer, fwd: Math.abs(e) < 0.7 && !(Math.abs(high) > 14 && time < 1.6), jump: rate < -2.5, run: rate > 2.5 }; }
  if (c.kind === 'sled') { const want = Math.abs(e) > 0.5 ? 13 : 40; return { ...none, steer, fwd: p.speed < want, back: p.speed > want + 5 }; }
  return { ...none, steer, fwd: p.speed < 6 || (!slow && c.kind === 'jump' && p.speed < 15), back: p.speed > (c.kind === 'free' ? (slow ? 13 : 17) : slow ? 19 : 24) };
}
export function ride(c, slow = false) {
  const race = new Race(c, 0), p = new Player('ski'), s = gridSpot(c, 0); let falls = 0; p.placeAt(s.x, s.z); p.yaw = s.yaw; if (c.kind === 'sled' || c.kind === 'heli') seat(p, c.kind); if (s.y !== undefined) p.pos.y = s.y; race.started = true;
  while (!race.done && race.time < 420) {
    const k = keys(p, c, race.gate, null, slow); if (c.kind === 'heli') stepHeli(p, DT, k); else if (c.kind === 'wing' && (p.mode === 'fly' || p.mode === 'air' && high(p) > 6)) { if (!flying(p)) openCanopy(p, 'wing'); stepFly(p, DT, k); } else if (c.kind === 'sled' && p.craft) stepSled(p, DT, k); else p.step(DT, k);
    race.step(DT, p); if (p.mode === 'crash') { falls++; race.time += 3; const { x, z } = p.pos; p.craft = null; p.placeAt(x, z); p.yaw = Math.atan2(race.gate?.x - x, race.gate?.z - z) || 0; if (c.kind === 'sled') seat(p, 'sled'); } p.events.length = 0;
  }
  return { t: race.total, missed: race.missed, falls, done: race.done };
}
for (const c of special) test(`${c.id}: can be raced, gates are free, medals fit`, () => {
  for (const g of c.gates) if (g.y === undefined) for (const w of [-0.9, 0, 0.9]) { const x = g.x + Math.cos(g.yaw) * g.half * w, z = g.z - Math.sin(g.yaw) * g.half * w; assert.ok(!contact(x, surfaceHeight(x, z) + 0.4, z, 0.3)); } else assert.ok(g.y - getTerrainHeight(g.x, g.z) > g.half + 1);
  if (c.kind === 'free') assert.ok(c.gates.filter((g) => offPiste(g.x, g.z) > 5).length > c.gates.length * 0.8);
  const a = ride(c, true), b = ride(c); console.log(c.id, `${c.length | 0} m, least ${c.least | 0}`, JSON.stringify([a, b].map((r) => ({ ...r, t: +r.t.toFixed(1) }))), c.medals.join('/'), medal(c, b.t));
  assert.ok(a.done && b.done); assert.ok(Math.min(a.missed, b.missed) <= 2, `missed ${a.missed} ${b.missed}`);
  const best = Math.min(a.t, b.t); assert.ok(best > c.least * 1.1); assert.ok(best <= c.medals[2], `${best} against bronze ${c.medals[2]}`); assert.ok(best > c.medals[0] * 0.93, `gold is a gift: ${best} ${c.medals[0]}`);
  const gold = racePay(c, 'zlato', true).money; assert.ok(gold > 200 && gold < 700, String(gold));
});
test('starts are free, apart from each other and found by standing on them', () => {
  for (const c of special) {
    const m = c.marker; assert.ok(!contact(m.x, surfaceHeight(m.x, m.z) + 0.4, m.z, 1.2), c.id); assert.equal(courseAt(m.x, m.z), c); assert.ok(KIND[c.kind]); assert.ok(![...stops, ...stands].some((o) => Math.hypot(o.x - m.x, o.z - m.z) < 12), c.id);
    const s = Array.from({ length: 8 }, (_, i) => gridSpot(c, i)); for (const a of s) for (const b of s) assert.ok(a === b || Math.hypot(a.x - b.x, a.z - b.z) > (c.kind === 'heli' ? 15 : 1.8)); if (c.kind !== 'heli') for (const a of s) assert.ok(!contact(a.x, surfaceHeight(a.x, a.z) + 0.4, a.z, 0.5), c.id);
  }
});
test('a jump gate wants air, a ring wants the right height, a gate far to the side waits', () => {
  const j = courses.find((c) => c.kind === 'jump'), h = courses.find((c) => c.kind === 'heli'), p = new Player('ski'), past = (c, more) => { const r = new Race(c, 0), g = c.gates[0]; r.started = true; p.mode = 'ground'; p.pos.set(g.x + Math.sin(g.yaw) * 0.2, (g.y ?? 0) - 1, g.z + Math.cos(g.yaw) * 0.2); more?.(p, g); r.step(DT, p); return [r.next, r.missed]; };
  assert.deepEqual(past(j), [1, 1]); assert.deepEqual(past(j, (p) => { p.mode = 'air'; }), [1, 0]); assert.deepEqual(past(h), [1, 0]); assert.deepEqual(past(h, (p) => { p.pos.y += 12; }), [1, 1]);
  assert.deepEqual(past(h, (p, g) => { p.pos.x += Math.cos(g.yaw) * 120; p.pos.z -= Math.sin(g.yaw) * 120; }), [0, 0]);
});
test('coming down by helicopter is quick and still soft', () => {
  const s = stands[0]; for (const [h, most] of [[30, 4], [100, 7.5], [250, 15]]) { const p = new Player('ski'); p.placeAt(s.heli.x, s.heli.z); seat(p, 'heli'); p.pos.y += h; let t = 0; for (; p.craft.air && t < 60; t += DT) stepHeli(p, DT, { ...none, run: true }); assert.ok(t < most, `${h} m in ${t} s`); assert.ok(above(p) < 0.1 && !p.events.length); }
});
