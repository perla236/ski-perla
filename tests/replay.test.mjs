import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from '../vendor/three.module.js';
import { Tape, autoSpeed, SECONDS, FPS } from '../js/replay.js';
import { Rider } from '../js/rider.js';
import { Player } from '../js/physics.js';
import { runById } from '../js/world.js';
import { DT, pilot } from './helpers.mjs';

const state = (p) => ({ x: p.pos.x, y: p.pos.y, z: p.pos.z, vx: p.vel.x, vy: p.vel.y, vz: p.vel.z, yaw: p.yaw, yawRate: p.yawRate, skid: 0, mode: p.mode, braking: false, airborne: p.airborne, craft: false });
test('the tape gives back every body part, and only the last seconds', () => {
  const p = new Player('ski'), rider = new Rider(), tape = new Tape(3), marks = []; rider.dress('ski'); let clock = 0;
  for (let f = 0; f < 60 * 25; f++) { for (let i = 0; i < 2; i++) p.step(DT, pilot(p, runById.panorama)); p.events.length = 0; rider.animate(1 / 60, p, p.pos, 15); clock += 1 / 60; tape.add(1 / 60, clock, [{ key: 'me', rider, base: p.pos }], state(p), []); if (f > 1300 && f % 40 === 0) marks.push([tape.end, rider.parts.head.position.clone(), rider.parts.skiL.quaternion.clone(), tape.time]); }
  assert.ok(Math.abs(tape.end - tape.start - SECONDS) < 0.3, String(tape.end - tape.start)); assert.equal(tape.count, SECONDS * FPS);
  for (const [t, head, ski, now] of marks) { const [one] = tape.pose(tape.find(now)); assert.equal(one.key, 'me'); assert.ok(rider.parts.head.position.distanceTo(head) < 0.75, String(rider.parts.head.position.distanceTo(head))); assert.ok(Math.abs(rider.parts.skiL.quaternion.dot(ski)) > 0.98); assert.ok(t <= now + 1e-6); }
  const out = { pos: new Vector3(), vel: new Vector3() }; tape.me(tape.find(tape.end), out); assert.ok(out.pos.distanceTo(p.pos) < 1.2);
});
test('a jump to another place is not smeared, new clothes start again', () => {
  const p = new Player('ski'), rider = new Rider(), tape = new Tape(2); rider.dress('ski'); const go = (n) => { for (let i = 0; i < n; i++) { rider.animate(1 / 30, p, p.pos, 15); tape.add(1 / 30 + 1e-6, i, [{ key: 'me', rider, base: p.pos }], state(p), []); } };
  go(20); const a = p.pos.clone(); p.placeAt(p.pos.x + 200, p.pos.z + 200); go(20); const out = { pos: new Vector3(), vel: new Vector3() }; for (let t = tape.start; t < tape.end; t += 0.005) { tape.me(tape.find(t), out); assert.ok(out.pos.distanceTo(a) < 1 || out.pos.distanceTo(p.pos) < 1); }
  rider.dress('board'); go(5); assert.equal(tape.count, 5); tape.clear(); assert.equal(tape.count, 0);
});
test('slow motion in the air and in falls', () => {
  const tape = new Tape(1), rider = new Rider(), p = new Player('ski'); rider.dress('ski'); rider.animate(0.01, p, p.pos, 15); for (let i = 0; i < 300; i++) tape.add(1 / 30 + 1e-6, 0, [{ key: 'me', rider, base: p.pos }], { ...state(p), airborne: i > 60 && i < 100, mode: i > 200 ? 'crash' : 'ground' }, []);
  const m = tape.moments(); assert.deepEqual(m.map((x) => x[2]), ['air', 'crash']); assert.ok(autoSpeed(m, (m[0][0] + m[0][1]) / 2) < 0.4); assert.equal(autoSpeed(m, 0.5), 1); assert.equal(autoSpeed(m, tape.end), 1);
});
