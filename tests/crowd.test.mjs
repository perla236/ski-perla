import test from 'node:test';
import assert from 'node:assert/strict';
import { Player } from '../js/physics.js';
import { Crowd } from '../js/crowd.js';
import { buildParts } from '../js/figure.js';
import { nearestRun } from '../js/world.js';
import { OPTIONS, cleanLook, randomLook, loadProfile, cleanNick } from '../js/profile.js';

test('crowd rides, falls, gets up and keeps going', () => {
  const crowd = new Crowd(null, 11); crowd.far = Infinity; const me = new Player('ski'), start = performance.now();
  const falls = {}, moved = new Map(), wasDown = new Set(); let up = 0, off = 0, samples = 0, stuckMax = 0;
  for (let t = 0; t < 180; t += 1 / 60) {
    crowd.update(1 / 60, me);
    for (const n of crowd.npcs) {
      if (n.down && !wasDown.has(n)) { wasDown.add(n); falls[n.kindName] = (falls[n.kindName] || 0) + 1; }
      if (!n.down && wasDown.delete(n)) up++;
      moved.set(n, (moved.get(n) || 0) + n.p.speed / 60);
      stuckMax = Math.max(stuckMax, n.stuck);
      if (!n.down && n.run.v(n.p.pos.x, n.p.pos.z) < n.run.area.finish - 30) { samples++; if (nearestRun(n.p.pos.x, n.p.pos.z).dist > 6) off++; }
      assert.ok(Number.isFinite(n.p.pos.x + n.p.pos.y + n.p.pos.z));
    }
  }
  const total = Object.values(falls).reduce((a, b) => a + b, 0), ms = (performance.now() - start) / (180 * 60);
  const lazy = [...moved].filter(([n, d]) => d < 250).map(([n, d]) => `${n.kindName} ${d | 0} m z=${n.p.pos.z | 0}`);
  console.log(`${crowd.npcs.length} on snow, ${crowd.still.length} others, 3 min: ${total} falls ${JSON.stringify(falls)}, got up ${up}, off run ${(off / samples * 100).toFixed(1)}%, ${ms.toFixed(2)} ms per tick, longest stuck ${stuckMax.toFixed(0)} s, slow: ${lazy.join('; ') || 'none'}`);
  assert.ok(total > 8 && total < 110 && up >= total - 14);
  assert.ok(off / samples < 0.05 && lazy.length < 6);
});

test('hitting someone fast knocks both over, slowly just bumps', () => {
  for (const [v, both] of [[14, true], [2, false]]) {
    const crowd = new Crowd(null, 3), n = crowd.npcs[0], me = new Player('ski');
    n.p.vel.set(0, 0, 0); me.placeAt(n.p.pos.x, n.p.pos.z - 0.6); me.vel.set(0, 0, v);
    const hit = crowd.collide(me);
    assert.equal(!!hit, both); assert.equal(n.down, both);
  }
});

test('looks and nicknames are safe to load', () => {
  const saved = { load: () => ({ nick: '  <b>Ivo</b>\u0007 predugačak nadimak', look: { jacket: 'evil', skin: 123, beard: true, build: 'big' } }) };
  const p = loadProfile(saved);
  assert.ok(p.nick.length <= 16 && !/[<>]/.test(p.nick)); assert.equal(p.look.build, 'big'); assert.equal(p.look.beard, 'full'); assert.notEqual(p.look.skin, 123); assert.equal(typeof p.look.jacket, 'number');
  assert.equal(cleanNick(null), ''); assert.ok(Object.keys(randomLook()).length > 10);
});

test('women can be chosen, saved and sent, and are about half of the crowd', () => {
  const her = cleanLook({ sex: 'woman', hair: 'plait', beard: 'full' });
  assert.equal(her.sex, 'woman'); assert.equal(her.hair, 'plait'); assert.equal(cleanLook({}).sex, 'man'); assert.equal(cleanLook({ sex: 'x' }).sex, 'man');
  const him = cleanLook({ ...her, sex: 'man' }), verts = (look, part) => { let n = 0; buildParts('ski', look)[part].traverse((o) => { n += o.geometry?.attributes.position.count || 0; }); return n; };
  assert.ok(verts(him, 'head') > verts({ ...him, beard: 'none' }, 'head')); assert.equal(verts(her, 'head'), verts({ ...her, beard: 'none' }, 'head')); // no beard on her
  const women = new Crowd(null, 5).npcs.filter((n) => n.rider.look.sex === 'woman'); assert.ok(women.length > 14 && women.length < 40, String(women.length));
  for (const o of OPTIONS.find((q) => q.key === 'hair') && Object.keys(OPTIONS.find((q) => q.key === 'hair').choices)) for (const head of ['helmet', 'hair']) for (const style of ['ski', 'board']) for (const level of [0, 1, 2]) {
    const parts = buildParts(style, { ...her, hair: o, head }, level);
    for (const k in parts) parts[k].traverse((m) => { if (m.isMesh) assert.ok(m.geometry.attributes.position.array.every(Number.isFinite), o + k); });
  }
});
