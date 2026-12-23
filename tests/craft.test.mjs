import test from 'node:test';
import assert from 'node:assert/strict';
import { Player } from '../js/physics.js';
import * as W from '../js/world.js';
import * as C from '../js/craft.js';
import { pack, unpack, numberOf } from '../js/net.js';
import { stops } from '../js/places.js';
import { courses } from '../js/races.js';
import { DT, none, pilot } from './helpers.mjs';

const board = (kind, x, z, yaw = 0) => { const p = new Player('ski'); p.placeAt(x, z); p.yaw = yaw; p.mode = 'drive'; p.craft = { kind, seat: C.hostSeat(kind), host: 1, air: false, power: 0.35 }; return p; };
const G = W.areaById.kronplatz;

test('rental stands are on open ground, one per mountain and one on top', () => {
  assert.equal(C.stands.length, 7);
  for (const s of C.stands) {
    console.log(s.name, s.x | 0, s.z | 0, 'height', s.y | 0);
    for (const q of [s, s.heli, s.sled]) { assert.ok(!W.contact(q.x, W.surfaceHeight(q.x, q.z) + 0.4, q.z, 1.2), s.name); assert.ok(W.surfaceNormal(q.x, q.z, new Player().up).y > 0.9, s.name); }
    assert.equal(C.standAt(s.x, s.z), s);
    assert.ok(![...stops, ...courses.map((c) => c.marker)].some((o) => Math.hypot(o.x - s.x, o.z - s.z) < 7));
  }
});
test('snowmobile: fast on a run, slower in deep snow, climbs a black run, holds still on a slope', () => {
  const run = W.runById.panorama, p = board('sled', run.at(-900).x, run.at(-900).z, run.yaw(-900)); let top = 0;
  for (let t = 0; t < 40 && p.mode === 'drive'; t += DT) { const k = pilot(p, run); C.stepSled(p, DT, { ...none, steer: k.steer, fwd: p.speed < 24 }); top = Math.max(top, p.speed); }
  assert.equal(p.mode, 'drive'); assert.ok(run.v(p.pos.x, p.pos.z) > -200, `${p.pos.z}`); assert.ok(top > 20);
  const b = W.runById.sylvester, q = board('sled', b.at(1000).x, b.at(1000).z, b.yaw(1000) + Math.PI), low = q.pos.y;
  for (let t = 0; t < 30 && q.mode === 'drive'; t += DT) { const v = b.v(q.pos.x, q.pos.z), a = b.at(v - 18), e = Math.atan2(a.x - q.pos.x, a.z - q.pos.z) - q.yaw; C.stepSled(q, DT, { ...none, steer: Math.max(-1, Math.min(1, 3 * (e - Math.PI * 2 * Math.round(e / Math.PI / 2)))), fwd: true }); }
  console.log(`black run: ${(q.pos.y - low) | 0} m up in 30 s, ${(q.speed * 3.6) | 0} km/h`);
  assert.ok(q.pos.y - low > 80 && q.speed < 40);
  const h = board('sled', b.at(-600).x, b.at(-600).z, b.yaw(-600)), at = h.pos.clone(); for (let t = 0; t < 10; t += DT) C.stepSled(h, DT, none);
  assert.ok(h.pos.distanceTo(at) < 1.5, `slid ${h.pos.distanceTo(at)}`);
});
test('snowmobile: a wall at full speed throws you off, a nudge does not', () => {
  const t = W.trees.find((t) => t.x > -300 && t.x < 300 && t.z > -300 && t.s > 0.8 && !W.trees.some((o) => o !== t && Math.abs(o.x - t.x) < 3 && o.z < t.z && o.z > t.z - 40) && !W.contact(t.x, W.surfaceHeight(t.x, t.z - 14), t.z - 14, 3));
  for (const [v, mode] of [[26, 'crash'], [5, 'drive']]) { const p = board('sled', t.x, t.z - 6, 0); p.vel.set(0, 0, v); for (let i = 0; i < 180 && p.mode === 'drive'; i++) C.stepSled(p, DT, { ...none, fwd: v > 10 }); assert.equal(p.mode, mode); }
});
test('helicopter: lifts off, flies, hovers without keys, never goes through the mountain, lands softly', () => {
  const s = C.stands[0], p = board('heli', s.heli.x, s.heli.z, Math.PI), run = (sec, k) => { let low = 99; for (let t = 0; t < sec; t += DT) { C.stepHeli(p, DT, { ...none, ...k }); low = Math.min(low, C.above(p)); assert.ok(C.above(p) > -0.01); } return low; };
  run(1, {}); assert.ok(!p.craft.air); run(4, { jump: true }); assert.ok(p.craft.air && C.above(p) > 15);
  const y = p.pos.y; run(5, {}); assert.ok(Math.abs(p.pos.y - y) < 6 && p.speed < 0.5);
  run(50, { fwd: true }); console.log(`after 50 s forward: ${p.pos.x | 0}, ${p.pos.z | 0}, ${C.above(p) | 0} m above the snow, ${(p.speed * 3.6) | 0} km/h`); assert.ok(p.pos.z < 0);
  run(90, { fwd: true, steer: 0.3 }); run(5, {}); run(120, { run: true }); assert.ok(!p.craft.air && p.speed === 0);
  assert.ok(!p.events.some((e) => e.type === 'crash'));
});
test('taxi reaches every mountain and the wild corners, and stands on open ground', () => {
  let from = C.landing(-184, 1475, { from: 7 }), worst = 0;
  for (const g of [...W.areas.map((a) => a.start), { x: 2300, z: -900 }, { x: -2200, z: 3900 }, { x: -184, z: 1490 }]) {
    const to = C.landing(g.x, g.z), p = board('taxi', from.x, from.z); assert.ok(to, JSON.stringify(g));
    let t = 0; const far = Math.hypot(to.x - from.x, to.z - from.z); for (; t < 240 && !C.flyTo(p, DT, to); t += DT) assert.ok(C.above(p) > -0.01);
    worst = Math.max(worst, t); assert.ok(t < 200 && Math.hypot(p.pos.x - to.x, p.pos.z - to.z) < 4, `${t}`); assert.ok(!W.contact(p.pos.x, p.pos.y + 0.4, p.pos.z, 2));
    console.log(`${far | 0} m in ${t | 0} s, ${Math.hypot(to.x - g.x, to.z - g.z) | 0} m from the goal`); from = to;
  }
});
test('landing spots are found quickly almost anywhere', () => {
  let none = 0, slow = 0; const list = [];
  for (let x = -3000; x <= 3000; x += 600) for (let z = -1400; z <= 4300; z += 570) { const t = performance.now(), s = C.landing(x, z); slow = Math.max(slow, performance.now() - t); if (!s) none++; list.push(s); }
  console.log(`${none} of ${list.length} without a landing spot, slowest ${slow | 0} ms`); assert.ok(none < list.length * 0.06);
});
test('seats, refunds and the way they travel over the network', () => {
  assert.deepEqual([C.guestSeat('sled', 0), C.guestSeat('sled', 1), C.guestSeat('heli', 2), C.guestSeat('heli', 3), C.guestSeat('taxi', 0), C.guestSeat('taxi', 2)], [1, -1, 3, -1, 3, -1]);
  assert.equal(C.refund({ kind: 'sled', left: 150 }), 25); assert.equal(C.refund(null), 0); assert.equal(C.refund({ kind: 'heli', left: -2 }), 0);
  const p = board('heli', 0, 0); p.craft = { kind: 'heli', seat: 2, air: true, host: numberOf('fffffffffffffff1') };
  assert.deepEqual(unpack(pack(p, 5)).craft, { kind: 'heli', seat: 2, air: true, host: p.craft.host });
  const bad = pack(p, 5); bad[16] = 0; assert.equal(unpack(bad).craft, null); assert.equal(unpack(bad).mode, 'walk');
  assert.equal(unpack(pack(new Player('ski'), 1)).craft, null);
});
