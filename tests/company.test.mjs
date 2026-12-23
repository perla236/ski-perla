import test from 'node:test';
import assert from 'node:assert/strict';
import { Player } from '../js/physics.js';
import { Crowd } from '../js/crowd.js';
import { runById } from '../js/world.js';

test('far away people cost little and still get around', () => {
  const crowd = new Crowd(null, 11), me = new Player('ski'), start = performance.now(), from = crowd.npcs.map((n) => n.p.pos.clone());
  for (let t = 0; t < 60; t += 1 / 60) crowd.update(1 / 60, me);
  console.log(`with distance saving: ${((performance.now() - start) / 3600).toFixed(2)} ms per tick`);
  assert.ok(crowd.npcs.filter((n, i) => n.p.pos.distanceTo(from[i]) > 60).length > crowd.npcs.length * 0.85);
});

test('there is company wherever you ride, and nobody pops up close by', () => {
  const crowd = new Crowd(null, 4), me = new Player('ski'), run = runById.sylvester, seen = [];
  let before = new Map();
  for (let z = -1350, i = 0; z < 1200; z += 14 / 60, i++) {
    me.placeAt(run.x(z), z); me.vel.set(0, 0, 14); crowd.update(1 / 60, me);
    for (const n of crowd.npcs) {
      const d = Math.hypot(n.p.pos.x - me.pos.x, n.p.pos.z - z), b = before.get(n);
      if (b && Math.hypot(n.p.pos.x - b.x, n.p.pos.z - b.z) > 15) assert.ok(d > 100, `popped up at ${d | 0} m`);
      before.set(n, { x: n.p.pos.x, z: n.p.pos.z });
    }
    if (i % 600 === 0) seen.push(crowd.npcs.filter((n) => Math.hypot(n.p.pos.x - me.pos.x, n.p.pos.z - z) < 200).length);
  }
  console.log('company within 200 m:', seen.join(' '));
  assert.ok(seen.slice(2).reduce((a, b) => a + b, 0) / (seen.length - 2) > 4);
});

