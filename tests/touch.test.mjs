import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { stickKeys } from '../js/touch.js';
import { Player } from '../js/physics.js';
import { runById, surfaceHeight, offPiste } from '../js/world.js';
import { DT, pilot } from './helpers.mjs';

test('the middle of the stick does nothing, its edges are the full keys', () => {
  assert.deepEqual(stickKeys(0.1, 0.1), { steer: 0, fwd: false, back: false });
  assert.equal(stickKeys(1, 0).steer, -1); assert.equal(stickKeys(-1, 0).steer, 1); // + is left, as with A
  assert.equal(stickKeys(0, 1).fwd, true); assert.equal(stickKeys(0, -1).back, true);
  const half = -stickKeys(0.5, 0).steer; assert.ok(half > 0.3 && half < 0.7);
  const both = stickKeys(0.71, 0.71); assert.ok(both.fwd && both.steer < -0.7, 'turning and tucking together');
});

test('a thumb can follow a run without leaving it', () => {
  const run = runById.panorama, p = new Player('ski'); p.vel.z = 4; let off = 0, falls = 0;
  for (let t = 0; t < 40; t += DT) {
    p.step(DT, { ...stickKeys(-pilot(p, run).steer, p.speed > 14 ? -0.6 : 0.2), jump: false });
    off = Math.max(off, offPiste(p.pos.x, p.pos.z)); falls += p.events.splice(0).filter((e) => e.type === 'crash').length;
    assert.ok(p.pos.y >= surfaceHeight(p.pos.x, p.pos.z) - 0.01);
  }
  assert.ok(p.pos.z > run.z0 + 150, 'gets somewhere'); assert.ok(off < 5, `strayed ${off.toFixed(1)} m`); assert.equal(falls, 0);
});

test('the app manifest uses relative paths and existing icons', () => {
  const m = JSON.parse(fs.readFileSync(new URL('../manifest.webmanifest', import.meta.url), 'utf8'));
  assert.equal(m.orientation, 'landscape'); assert.ok(m.start_url.startsWith('./') && m.scope === './');
  for (const i of m.icons) { const b = fs.readFileSync(new URL('../' + i.src, import.meta.url)); assert.equal(`${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`, i.sizes); }
});
