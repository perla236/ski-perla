import test from 'node:test';
import assert from 'node:assert/strict';
import { findRoute, crosses } from '../js/route.js';
import { squares } from '../js/world.js';

test('the way shown leads round every Christmas market, and still into it', () => {
  for (const m of squares) for (const by of ['sled', 'ski']) for (let i = 0; i < 4; i++) {
    const s = Math.sin((i * Math.PI) / 4), c = Math.cos((i * Math.PI) / 4), a = { x: m.x + s * 60, z: m.z + c * 60 }, b = { x: m.x - s * 60, z: m.z - c * 60 };
    const { points } = findRoute(a, b, by); for (let k = 1; k < points.length; k++) if (!points[k - 1].lift) assert.ok(!crosses(points[k - 1], points[k]), `${m.x},${m.z} ${by} ${i}`);
    assert.ok(findRoute(a, m, by).time < 60);
  }
});
