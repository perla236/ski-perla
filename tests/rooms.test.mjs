import test from 'node:test';
import assert from 'node:assert/strict';
import { DT, none } from './helpers.mjs';
import { Player } from '../js/physics.js';
import { stops } from '../js/places.js';
import { roomOf, keepInside, spotAt, cameraInside, kindOfRoom, isDeep } from '../js/rooms.js';
import { mulberry32 } from '../js/world.js';

test('every pub, shop, bakery and clinic has a room, the same for everyone', () => {
  assert.deepEqual([...new Set(stops.map(kindOfRoom))].sort(), ['bakery', 'clinic', 'pizzeria', 'pub', 'shop']);
  for (const s of stops) { const r = roomOf(s); assert.equal(r, roomOf(s)); assert.ok(r.spots.some((q) => q.what === 'counter') && r.spots.some((q) => q.what === 'door') && r.host, s.name); }
});
test('from the door you can walk to everything that can be used', () => {
  for (const s of stops) {
    const r = roomOf(s), step = 0.2, seen = new Set(), free = (x, z) => { const p = { x: r.x + x, z: r.z + z }; keepInside(r, p); return Math.hypot(p.x - r.x - x, p.z - r.z - z) < 0.01; };
    const first = [Math.round(r.enter.x / step), Math.round(r.enter.z / step)]; assert.ok(free(r.enter.x, r.enter.z), s.name + ' enters into furniture');
    const todo = [first], found = new Set(); seen.add(first.join());
    while (todo.length) { const [i, j] = todo.pop(), at = spotAt(r, r.x + i * step, r.z + j * step); if (at) found.add(at.what); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = [i + a, j + b]; if (!seen.has(k.join()) && free(k[0] * step, k[1] * step)) { seen.add(k.join()); todo.push(k); } } }
    for (const q of r.spots) assert.ok(found.has(q.what), `${s.name}: ${q.what}`);
    assert.ok(!r.host || !seen.has([Math.round(r.host.x / step), Math.round(r.host.z / step)].join()), s.name + ': behind the counter');
  }
});
test('nobody gets through walls, and placeAt leads out', () => {
  const rnd = mulberry32(3);
  for (const s of stops.filter((_, i) => i % 3 === 0)) {
    const r = roomOf(s), p = new Player('ski'); p.enter(r); assert.ok(p.inside === r && p.onFoot && p.mode === 'walk' && isDeep(p.pos.y));
    let input = none; for (let i = 0; i < 40 / DT; i++) { if (i % 80 === 0) input = { ...none, fwd: true, run: rnd() < 0.5, jump: rnd() < 0.2, camYaw: rnd() * 6.28 }; p.step(DT, input); assert.ok(Math.abs(p.pos.x - r.x) < r.w / 2 && Math.abs(p.pos.z - r.z) < r.d / 2 && p.pos.y >= r.y && p.pos.y < r.y + 1.6 && p.mode === 'walk', s.name); }
    p.placeAt(s.x, s.z); assert.ok(!p.inside && !isDeep(p.pos.y));
  }
});
test('the camera stays in the room', () => {
  const r = roomOf(stops[0]), rnd = mulberry32(8);
  for (let i = 0; i < 2000; i++) { const at = { x: r.x + (rnd() - 0.5) * (r.w - 0.8), y: r.y, z: r.z + (rnd() - 0.5) * (r.d - 0.8) }, a = rnd() * 6.28, c = { x: at.x + Math.sin(a) * 5, y: at.y + rnd() * 6, z: at.z + Math.cos(a) * 5 }; cameraInside(r, at, c); assert.ok(Math.abs(c.x - r.x) < r.w / 2 - 0.2 && Math.abs(c.z - r.z) < r.d / 2 - 0.2 && c.y > r.y + 0.3 && c.y < r.y + r.h - 0.4, JSON.stringify(c)); }
});
