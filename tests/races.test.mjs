import test from 'node:test';
import assert from 'node:assert/strict';
import { Player, wrapAngle } from '../js/physics.js';
import { Race, courses, courseById, gridSpot, medal, clockText, HALF } from '../js/races.js';
import { Records, cleanBest } from '../js/records.js';
import { nearestRun, getTerrainHeight, contact } from '../js/world.js';
import { DT, none } from './helpers.mjs';

const drive = (p, race, tuck) => {
  const g = race.gate, run = race.course.run, u0 = run.u(p.pos.x, p.pos.z), v0 = run.v(p.pos.x, p.pos.z), gu = run.u(g.x, g.z), z = v0 + Math.max(8, p.speed * 0.8), k = Math.max(0, Math.min(1, 1 - (g.v - z) / 60)), x = z > g.v ? gu : gu * k + run.x(z) * (1 - k);
  const err = wrapAngle(run.area.yaw + Math.atan2(x - u0, Math.min(z, g.v + 6) - v0) - p.yaw);
  return { ...none, steer: p.mode === 'air' ? 0 : Math.max(-1, Math.min(1, err * 3)), fwd: p.speed < 6 || (tuck && Math.abs(err) < 0.25) };
};
for (const c of courses.filter((c) => !c.kind)) test(`${c.id}: gates are on the run, clear, and can be raced`, () => {
  for (const g of c.gates) {
    for (const w of [-HALF, 0, HALF]) { const x = g.x + Math.cos(g.yaw) * w, z = g.z - Math.sin(g.yaw) * w; assert.ok(nearestRun(x, z).dist < 0.5, `gate v=${g.v | 0} off the run`); assert.ok(!contact(x, getTerrainHeight(x, z), z, 0.3)); }
  }
  const res = [];
  for (const tuck of [false, true]) {
    const race = new Race(c, 0), p = new Player('ski'), s = gridSpot(c, 0); p.placeAt(s.x, s.z); p.yaw = s.yaw; race.started = true; let falls = 0;
    while (!race.done && race.time < 400) { p.step(DT, drive(p, race, tuck)); race.step(DT, p); if (p.mode === 'crash') { falls++; const v = c.run.v(p.pos.x, p.pos.z) + 3; p.respawn(v, c.run); race.time += 3; } p.events.length = 0; }
    res.push({ t: +race.total.toFixed(1), missed: race.missed, falls });
  }
  console.log(c.id, `${c.length | 0} m, ${c.gates.length} gates, least ${c.least.toFixed(0)} s, cruise`, JSON.stringify(res[0]), 'tuck', JSON.stringify(res[1]), 'medals', c.medals.join('/'), medal(c, res[1].t));
  assert.ok(Math.min(...res.map((r) => r.missed)) <= 1);
  assert.ok(Math.min(...res.map((r) => r.t)) > c.least * 1.15 && res[0].t < c.medals[2] * 1.05);
});
test('a missed gate costs time, the finish ends the race', () => {
  const c = courseById.erta, r = new Race(c, 0), p = new Player('ski'); r.started = true;
  for (const [i, g] of c.gates.entries()) { p.pos.set(g.x + (i === 2 ? 9 : 0), 0, g.z + 0.1); r.step(0.5, p); }
  assert.ok(r.done); assert.equal(r.missed, 1); assert.equal(r.total, c.gates.length * 0.5 + 2);
});
test('the start line has room for everyone', () => {
  for (const c of courses.filter((c) => !c.kind)) { const s = Array.from({ length: 24 }, (_, i) => gridSpot(c, i)); for (const a of s) { assert.ok(nearestRun(a.x, a.z).dist < 0); assert.ok(!contact(a.x, getTerrainHeight(a.x, a.z), a.z, 0.35)); for (const b of s) assert.ok(a === b || Math.hypot(a.x - b.x, a.z - b.z) > 1.5); } }
});
test('records keep the best and refuse nonsense', () => {
  const box = {}, st = { getItem: (k) => box[k], setItem: (k, v) => { box[k] = v; } }, r = new Records(st);
  assert.ok(r.finish('erta', 40)); assert.ok(!r.finish('erta', 41)); assert.ok(!r.finish('erta', 1));
  r.combo(900); r.combo(200); r.meet('Iva', { times: { erta: 38, x: 1, sylvester: 'a', constructor: 50 }, combo: 1e99 }); r.meet('Iva', { times: { erta: 44 } });
  const again = new Records(st);
  assert.deepEqual(again.board('erta', 'Ja').map((x) => x.slice(0, 2)), [['Iva', 38], ['Ja', 40]]); assert.equal(again.points, 1100); assert.equal(again.mine.combo, 900);
  assert.deepEqual(cleanBest(null), { times: {}, combo: 0 }); assert.equal(Object.keys(again.others.get('Iva').times).length, 1); assert.equal(clockText(61.239), '1:01.24');
});
