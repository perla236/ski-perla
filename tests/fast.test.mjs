import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { getTerrainHeight, natureAt, adoptNature, natureKnown, contact, chunkCorner, CHUNK } from '../js/world.js';
import '../js/places.js';
import { snowNow, groundAt } from '../js/groundwork.js';

test('snow lies on the ground people ride on', () => {
  const n = snowNow([[14, 9]], 20), p = n.position;
  for (let i = 0; i < p.length; i += 3) assert.ok(Math.abs(p[i + 1] - groundAt(p[i], p[i + 2])) < 1e-3);
  assert.equal(n.index.length, 20 * 20 * 6); assert.ok(Math.max(...n.index) < p.length / 3);
});
test('a block is exactly its squares put together', () => {
  const list = [[12, 8], [13, 8], [12, 9], [13, 9]], b = snowNow(list, 20), one = list.map((s) => snowNow([s], 20));
  let at = 0, first = 0, k = 0;
  for (const o of one) {
    assert.deepEqual([...b.position.slice(at * 3, at * 3 + o.position.length)], [...o.position]);
    assert.deepEqual([...b.groom.slice(at, at + o.groom.length)], [...o.groom]);
    for (const i of o.index) assert.equal(b.index[k++], i + first);
    at += o.groom.length; first = at;
  }
  assert.equal(k, b.index.length); assert.ok(at < 65536);
  const [x, y, z, r] = b.ball; for (let i = 0; i < b.position.length; i += 3) assert.ok(Math.hypot(b.position[i] - x, b.position[i + 1] - y, b.position[i + 2] - z) <= r + 0.01);
});
test('sixteen squares always fit one block', () => assert.ok(16 * (21 * 21 + 20 * 20 * 4) < 65536));
test('woods from the helper are solid, and are taken only once', () => {
  let spot = null; for (let i = 0; i < 40 && !spot; i++) if (!natureKnown(i, 30) && getTerrainHeight(chunkCorner(i, 30).x + CHUNK / 2, chunkCorner(i, 30).z + CHUNK / 2) !== undefined) spot = i;
  const c = chunkCorner(spot, 30), x = c.x + 100, z = c.z + 100, y = getTerrainHeight(x, z), tree = { x, z, y, s: 1, rot: 0, r: 0.4, top: 7.5, kind: 'tree' };
  adoptNature(spot, 30, { trees: [tree], rocks: [] }); adoptNature(spot, 30, { trees: [], rocks: [] });
  assert.equal(natureAt(spot, 30).trees.length, 1); assert.equal(contact(x + 0.3, y + 0.5, z, 0.3)?.kind, 'tree');
});
// The pacing rules live in main.js, which needs a page, so they are lifted out of it.
const text = fs.readFileSync(new URL('../js/main.js', import.meta.url), 'utf8'), from = text.indexOf('const pace = {'), rules = text.slice(from, text.indexOf('let last = performance.now();', from));
function machine(cost, seconds) {
  const m = new Function(`let detail = 2, ratio = 1; const saved = {}, localStorage = { setItem(k, v) { saved[k] = v; }, removeItem(k) { delete saved[k]; } }, WEAK = 'w', FULL = 1, light = false, settings = { quality: 'auto' }, document = { hidden: false }, scenery = { ground: { todo: [] }, sun: { castShadow: true } }, post = { scale: 1 }, crowd = {}, renderer = { getPixelRatio: () => ratio, setPixelRatio: (v) => { ratio = v; } }, resize = () => {}, showDetail = () => {};
    ${rules}; return { step: adaptResolution, now: () => ({ detail, ratio, scale: post.scale, weak: 'w' in saved }) };`)();
  for (let t = 0; t < seconds * 1000;) { const ms = Math.max(16.7, cost(m.now(), t / 1000)); m.step(ms); t += ms; } return m.now();
}
test('a fast machine keeps the full picture', () => assert.deepEqual(machine(() => 12, 120), { detail: 2, ratio: 1, scale: 1, weak: false }));
test('a slower one gives up points, not effects', () => { const s = machine((s) => 8 + 16 * s.scale ** 2, 120); assert.equal(s.detail, 2); assert.ok(s.scale < 1 && s.scale >= 0.6); });
test('after a passing trouble everything comes back', () => assert.deepEqual(machine((s, t) => (t > 10 && t < 60 ? 45 : 13), 400), { detail: 2, ratio: 1, scale: 1, weak: false }));
test('a very weak one ends up playable and is remembered', () => { const cost = (s) => (s.detail > 1 ? 60 + 90 * s.scale ** 2 : s.detail ? 25 + 45 * s.ratio ** 2 : 15 + 15 * s.ratio ** 2), s = machine(cost, 200); assert.ok(cost(s) < 30 && s.weak); });
