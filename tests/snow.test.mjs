import test from 'node:test';
import assert from 'node:assert/strict';
import { DT, none } from './helpers.mjs';
import { Player } from '../js/physics.js';
import { runs, moguls, offPiste, contact, surfaceHeight, featureAt, clamp } from '../js/world.js';
import { snowAt, depthAt, press, packedAt, snowClock, windAt, sinkOf } from '../js/snow.js';
import { grooveOf, profileOf } from '../js/trails.js';
import { sprayAmount } from '../js/spray.js';
import { layersOf } from '../js/snowsound.js';
import { massCourses } from '../js/mass.js';
import { courses } from '../js/races.js';

/** Straight stretches of one kind of snow, with nothing in the way, going down. */
function stretches(kind, length = 60, most = 6) {
  const out = [];
  for (const r of runs) for (let v = r.z0 + 60; v < r.z1 - length - 40 && out.length < most; v += 13) for (const w of kind === 'powder' || kind === 'crust' ? [-(r.half(v) + 22), r.half(v) + 22] : [0, r.half(v) * 0.5, -r.half(v) * 0.5]) {
    let ok = true; const a = r.at(v), x0 = a.x + Math.cos(a.yaw) * w, z0 = a.z - Math.sin(a.yaw) * w;
    for (let s = 0; s <= length && ok; s += 3) { const x = x0 + Math.sin(a.yaw) * s, z = z0 + Math.cos(a.yaw) * s, k = snowAt(x, z); ok = k.kind === kind && (kind !== 'powder' || k.depth > 0.16) && !featureAt(x, z) && !contact(x, surfaceHeight(x, z) + 0.6, z, 1.5) && Math.abs(offPiste(x, z)) > 1; }
    if (ok) out.push({ x: x0, z: z0, yaw: a.yaw }); if (out.length >= most) break;
  }
  return out;
}
const start = (s, speed) => { const p = new Player('ski'); p.placeAt(s.x, s.z); p.yaw = s.yaw; p.vel.set(Math.sin(s.yaw) * speed, 0, Math.cos(s.yaw) * speed); p.vel.addScaledVector(p.normal, -p.vel.dot(p.normal)); return p; };
/** Speed after t seconds minus what gravity alone gave along the way: how much the snow took. */
const lost = (s, speed, t, input = none) => { const p = start(s, speed), y = p.pos.y, e = p.vel.lengthSq() / 2; for (let i = 0; i < t / DT; i++) p.step(DT, input); return e + 18 * 0 + (y - p.pos.y) * 1 * G - p.vel.lengthSq() / 2; };
import { PHYS } from '../js/config.js';
const G = PHYS.gravity, mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;

test('all five kinds of snow are on the mountain and groomed snow changes nothing', () => {
  for (const k of ['powder', 'crust', 'ice', 'groomed']) assert.ok(stretches(k, 24, 2).length, k);
  assert.ok(moguls.length > 10); const m = moguls[0].toWorld(30, 0); assert.equal(snowAt(m.x, m.z).kind, 'moguls');
  const s = stretches('groomed')[0], k = snowAt(s.x, s.z), p = start(s, 15), o = p.snow.step(DT, p, none, 15, G);
  assert.deepEqual([k.grip, k.carve, k.friction, k.brake, k.soft, k.depth], [1, 1, 0, 1, 0, 0]); assert.deepEqual([o.grip, o.carve, o.slow, o.brake, o.push], [1, 1, 0, 1, 0]);
});
test('powder holds you back, ice lets you slide and brakes badly', () => {
  const g = stretches('groomed'), pow = stretches('powder'), ice = stretches('ice', 24), back = { ...none, back: true };
  assert.ok(mean(pow.map((s) => lost(s, 15, 1))) > mean(g.map((s) => lost(s, 15, 1))) * 1.15, 'powder');
  assert.ok(mean(ice.map((s) => lost(s, 15, 0.8))) < mean(g.map((s) => lost(s, 15, 0.8))), 'ice');
  assert.ok(mean(ice.map((s) => lost(s, 15, 0.8, back))) < mean(g.map((s) => lost(s, 15, 0.8, back))) * 0.85, 'braking');
});
test('diving in deep powder gives a warning first and leaning back saves you', () => {
  const p = start(stretches('powder')[0], 17), deep = { ...p.snow }; p.snow.now.depth = 0.35; p.tuck = true; let t = 0;
  while (p.snow.bury < 0.45 && t < 9) { p.snow.step(DT, p, none, 17, G); t += DT; }
  assert.ok(t > 1.2 && t < 6, 'warning after ' + t); const at = p.snow.bury; p.tuck = false; for (let i = 0; i < 30; i++) p.snow.step(DT, p, { ...none, back: true }, 17, G); assert.ok(p.snow.bury < at - 0.3, String(!!deep));
  const s = stretches('groomed')[0], q = start(s, 20); q.tuck = true; for (let i = 0; i < 900; i++) q.snow.step(DT, q, none, 20, G); assert.equal(q.snow.bury, 0);
});
test('a held turn in powder gives a little push when it ends', () => {
  const p = start(stretches('powder')[0], 14); p.yawRate = 0.9; p.steer = 1; for (let i = 0; i < 120; i++) assert.equal(p.snow.step(DT, p, none, 14, G).push, 0);
  p.yawRate = 0; p.steer = 0; const push = p.snow.step(DT, p, none, 14, G).push; assert.ok(push > 0.3 && push <= 0.9); assert.equal(p.snow.step(DT, p, none, 14, G).push, 0);
});
test('tracks: more edge and speed cut deeper, the bank is outside, a skid is wide', () => {
  const s = { kind: 'groomed', depth: 0 }, g = (v, y, skid = 0) => grooveOf(s, v, y, skid, false, 0.11);
  assert.ok(g(20, 0.9).depth > g(20, 0.2).depth && g(28, 0.6).depth > g(12, 0.6).depth); assert.ok(g(20, 0.9).right > g(20, 0.9).left * 2 && g(20, -0.9).left > g(20, -0.9).right * 2);
  assert.ok(g(20, 0.9).half < g(20, 0).half && g(20, 0, 6).half > g(20, 0).half * 2); assert.ok(g(20, 0.9).sharp > g(20, 0.9, 5).sharp);
  assert.ok(grooveOf({ kind: 'powder', depth: 0.35 }, 10, 0, 0, false, 0.11).depth > 0.1 && grooveOf({ kind: 'ice', depth: 0 }, 20, 0.9, 0, false, 0.11).depth < 0.02);
  const row = profileOf(g(20, 0.9)); for (let i = 1; i < row.length; i++) assert.ok(row[i][0] < row[i - 1][0], 'edges in order');
});
test('snow that was ridden over is packed, and storm fills it faster', () => {
  const s = stretches('powder')[0], before = snowAt(s.x, s.z).depth; press(s.x, s.z, 1); assert.ok(snowAt(s.x, s.z).depth < before * 0.4);
  const calm = packedAt(s.x, s.z); for (let i = 0; i < 30; i++) snowClock.step(1, 0, 0.1); const a = calm - packedAt(s.x, s.z); for (let i = 0; i < 30; i++) snowClock.step(1, 1, 0.9); const b = calm - a - packedAt(s.x, s.z); assert.ok(a > 0 && b > a * 5);
  for (let i = 0; i < 1200; i++) snowClock.step(1, 0.5, 0.5); assert.equal(packedAt(s.x, s.z), 0); assert.ok(sinkOf({ depth: 0.4 }, 20) < sinkOf({ depth: 0.4 }, 2)); assert.equal(depthAt(s.x, s.z, -3), 0);
});
test('wind is the same for everyone, stays in range and is strong in a storm', () => {
  let calm = 0, storm = 0; for (let t = 0; t < 4000; t += 10) { const a = windAt(t), b = windAt(t, 1); assert.deepEqual(a, windAt(t)); assert.ok(a.power >= 0 && b.power <= 1); calm += a.power; storm += b.power; } assert.ok(storm > calm * 2);
});
test('spray and sound follow the snow', () => {
  assert.equal(sprayAmount('powder', 0.2, 1, 0, 0, false), 0); assert.ok(sprayAmount('powder', 0.2, 20, 0.5, 0, false) > sprayAmount('groomed', 0, 20, 0.5, 0, false)); assert.ok(sprayAmount('ice', 0, 20, 0.5, 2, true) < sprayAmount('groomed', 0, 20, 0.5, 2, true)); assert.ok(sprayAmount('groomed', 0, 60, 2, 9, true) < 1500);
  const loud = (k) => { const l = layersOf(k, 0.15, 18, 0.6, 1, false); return Object.keys(l).filter((x) => l[x].gain > 0.02); };
  assert.ok(loud('powder').join() === 'hush' && loud('ice').includes('scrape') && !loud('ice').includes('carve') && loud('groomed').includes('carve') && loud('crust').includes('scrape'));
});
test('mogul fields: smooth, clear of races, and can be skied slowly without falling', () => {
  const pts = [...massCourses.flatMap((c) => [...c.line, ...c.gates, ...c.cuts.flatMap((q) => q.points)]), ...courses.flatMap((c) => c.gates)];
  let falls = 0;
  for (const f of moguls) {
    for (let s = 0; s <= f.L; s += 5) for (const w of [-4, 0, 4]) { const p = f.toWorld(s, w); assert.ok(!pts.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 6), f.run.id); assert.ok(offPiste(p.x, p.z) < 0, f.run.id + ' leaves the run'); }
    const a = f.toWorld(-6, 0), p = start({ x: a.x, z: a.z, yaw: Math.atan2(f.dx, f.dz) }, 6);
    for (let i = 0; i < 9 / DT && p.mode !== 'crash'; i++) { const at = Math.atan2(f.dx, f.dz) - p.yaw; p.step(DT, { ...none, back: p.speed > 7, steer: p.mode === 'air' ? 0 : clamp(Math.atan2(Math.sin(at), Math.cos(at)) * 3, -1, 1) }); } if (p.mode === 'crash') falls++;
  }
  assert.ok(falls <= 1, falls + ' falls');
});
