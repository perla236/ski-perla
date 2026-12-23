import test from 'node:test';
import assert from 'node:assert/strict';
import { Player } from '../js/physics.js';
import * as W from '../js/world.js';
import { lifts, canBoard, HANG } from '../js/lifts.js';
import { stops } from '../js/places.js';
import { findRoute } from '../js/route.js';
import { Guide } from '../js/map.js';
import { DT, none } from './helpers.mjs';

test('the ground has no steps anywhere, only slopes', () => {
  let worst = 0, at = '', steep = 0, n = 0;
  for (let x = -3170; x < 3180; x += 71) for (let z = -1530; z < 8080; z += 53) {
    const h = W.getTerrainHeight(x, z), g = Math.max(Math.abs(W.getTerrainHeight(x + 1, z) - h), Math.abs(W.getTerrainHeight(x, z + 1) - h));
    n++; if (g > 1.2) steep++;
    if (g > worst) { worst = g; at = `${x},${z}`; }
  }
  console.log(`steepest metre ${worst.toFixed(1)} at ${at}, over 120%: ${steep} of ${n}`);
  assert.ok(worst < 6 && steep / n < 0.004);
});
test('Kronplatz is where it was', () => {
  // Heights measured before the other mountains were added.
  for (const [x, z, h] of [[0,-1436,650.479],[60,-10,294.886],[-86,1450,-1.391],[-480,300,236.634],[590,710,150.142],[230,1050,91.401],[-300,-600,441.938]]) assert.ok(Math.abs(W.getTerrainHeight(x, z) - h) < 0.01, `${x},${z}`);
  assert.equal(W.areaAt(0, 0).id, 'kronplatz'); assert.deepEqual(W.areas.map((a) => a.id), ['kronplatz', 'jahorina', 'krvavec', 'vogel', 'nassfeld', 'sillian']);
  for (const a of W.areas) assert.equal(W.areaAt(a.start.x, a.start.z), a);
});
test('forest is the same whichever way you come', () => {
  const a = W.natureAt(3, 20); assert.equal(W.natureAt(3, 20), a); assert.ok([...Array(8).keys()].some((i) => W.natureAt(2 + i, 22).trees.length > 40));
  assert.ok(a.trees.every((t) => W.offPiste(t.x, t.z) >= 5));
});
test('gondolas between mountains go both ways', () => {
  const both = lifts.filter((l) => l.back); assert.equal(both.length, 6);
  for (const l of both) {
    assert.deepEqual([canBoard(l.load.x, l.load.z).down, canBoard(l.back.load.x, l.back.load.z).down], [false, true]);
    const t = l.nextArrival(5000, true), s = l.progress(t, t, true), p = l.at(s); assert.ok(t >= 5000 && t < 5003);
    assert.ok(Math.hypot(p.x - l.back.load.x, p.z - l.back.load.z) < 3.5, `${l.name}: chair ${Math.hypot(p.x - l.back.load.x, p.z - l.back.load.z).toFixed(1)} m from the queue`);
    const e = l.at(l.progress(t, t + (l.L - 8) / 14, true)); assert.ok(Math.hypot(e.x - l.back.exit.x, e.z - l.back.exit.z) < 12);
    for (const q of [l.back.load, l.back.exit]) assert.ok(!W.contact(q.x, W.getTerrainHeight(q.x, q.z), q.z, 0.4), l.name);
  }
});
test('there is a way from everywhere to everywhere', () => {
  const ends = [...W.areas.map((a) => ({ ...a.start, name: a.name })), ...stops.filter((s) => s.kind === 'shop'), { x: 2300, z: -900, name: 'kotlina' }, { x: -2200, z: 3900, name: 'šuma' }];
  // The two wild corners are 7 km of deep snow apart; that pair sets the limit.
  let longest = 0, ms = 0;
  for (const a of ends) for (const b of ends) {
    if (a === b) continue;
    const t = performance.now(), r = findRoute(a, b); ms = Math.max(ms, performance.now() - t); longest = Math.max(longest, r.time);
    assert.ok(Number.isFinite(r.time) && r.time < 1800, `${a.name} - ${b.name}: ${r.time | 0} s`); assert.ok(r.points.length >= 2);
  }
  const over = findRoute(W.areaById.kronplatz.start, W.areaById.vogel.start);
  console.log(`longest way ${longest | 0} s, slowest search ${ms | 0} ms; Kronplatz to Vogel ${over.time | 0} s by ${over.lifts.map((l) => l.name).join(', ')}`);
  assert.ok(over.lifts.length >= 1);
});
