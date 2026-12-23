import test from 'node:test';
import assert from 'node:assert/strict';
import { Player, wrapAngle } from '../js/physics.js';
import { massCourses, wayOf, nearest, MassRace, Tracker, playerSpot, botSpot, massPay, FIELD, PLAYERS } from '../js/mass.js';
import { BotPack, equip, clash } from '../js/bots.js';
import { stepSled } from '../js/craft.js';
import { contact, surfaceHeight, getTerrainHeight } from '../js/world.js';
import { DT, none } from './helpers.mjs';

const far = { pos: { x: 9e3, y: 0, z: 9e3 }, vel: { x: 0, y: 0, z: 0 }, mode: 'ground' }, crowd = { say() {} };

test('courses are clear, in order and change what you ride', () => {
  for (const c of massCourses) {
    assert.ok(new Set(c.gates.map((g) => g.gear)).size >= 3, c.id);
    for (let i = 1; i < c.gates.length; i++) assert.ok(c.gates[i].s > c.gates[i - 1].s + 30, `${c.id} gate ${i}`);
    for (const take of [[], c.cuts.map((q) => q.id)]) {
      let next = 0;
      for (const p of wayOf(c, take)) {
        assert.ok(!contact(p.x, surfaceHeight(p.x, p.z) + 0.3, p.z, 1.8), `${c.id}: something at ${p.x | 0}, ${p.z | 0}`);
        while (next < c.gates.length && c.gates[next].s <= p.s + 4) next++;
        const g = c.gates[next]; if (g && g.s - p.s > 16) assert.ok((p.x - g.x) * Math.sin(g.yaw) + (p.z - g.z) * Math.cos(g.yaw) < 0, `${c.id}: gate ${next} is passed too early at ${p.s | 0}`);
      }
    }
    for (const q of c.cuts) assert.ok(q.length < q.s1 - q.s0 - 15, `${q.id} is no shortcut`);
    const spots = [...Array.from({ length: PLAYERS }, (_, i) => playerSpot(c, i)), ...Array.from({ length: FIELD - PLAYERS }, (_, i) => botSpot(c, i))];
    for (const a of spots) for (const b of spots) assert.ok(a === b || Math.hypot(a.x - b.x, a.z - b.z) > 1.5);
  }
});

test('running into someone from behind drops them, touching does not', () => {
  const rider = (z, v) => ({ pos: { x: 0, y: 0, z }, vel: { x: 0, y: 0, z: v } }), hit = clash(rider(0, 20), rider(0.5, 11)), touch = clash(rider(0, 14), rider(0.5, 11)), victim = clash(rider(0.5, 11), rider(0, 20));
  assert.ok(hit.other && !hit.me && victim.me && !victim.other); assert.ok(!touch.me && !touch.other); assert.equal(clash(rider(0, 9), rider(5, 1)), null);
  assert.ok(massPay(1).money > massPay(2).money && massPay(20).money > 0);
});

test('gear changes keep the speed', () => {
  const p = new Player('ski'); p.vel.set(0, 0, 15);
  for (const [gear, mode] of [['board', 'ground'], ['sled', 'drive'], ['ski', 'ground'], ['foot', 'walk'], ['sled', 'drive'], ['foot', 'walk'], ['board', 'ground']]) { assert.ok(equip(p, gear)); assert.equal(p.mode, mode); assert.equal(p.vel.z, 15); assert.equal(!!p.craft, gear === 'sled'); }
  p.mode = 'air'; assert.ok(!equip(p, 'foot'));
});

test('a missed gate puts you back, and the race does not go on without it', () => {
  const c = massCourses[0], r = new MassRace(c, 0), p = new Player('ski'), g = c.gates[0]; r.started = true;
  p.pos.set(g.x + Math.cos(g.yaw) * (g.half + 6) + Math.sin(g.yaw), 0, g.z - Math.sin(g.yaw) * (g.half + 6) + Math.cos(g.yaw)); r.step(0.1, p);
  assert.equal(r.next, 0); assert.equal(r.events[0].type, 'back'); p.pos.set(g.x, 0, g.z); r.step(0.1, p); r.step(0.1, p); assert.equal(r.next, 1); assert.equal(r.gear, g.gear);
});

test('two computers see the same bots, and the second carries on when the first leaves', async () => {
  const c = massCourses[1], A = 'a'.repeat(16), B = 'b'.repeat(16), one = new BotPack(c, 5000), two = new BotPack(c, 5000), real = performance.now.bind(performance); let now = 1000, sent = 0, bytes = 0;
  assert.deepEqual(one.all.map((b) => [b.rider.look.jacket, b.skill]), two.all.map((b) => [b.rider.look.jacket, b.skill]));
  performance.now = () => now;
  try {
    const run = (secs, first) => { for (let i = 0; i < secs * 60; i++) {
      now += 1000 / 60; const t = (now - 1500) / 1000;
      for (const [k, q, id, other, rank] of [[0, one, A, two, 0], [1, two, B, one, 1]]) { if (!k && !first) continue; q.real = 2; q.time = t < 0 ? -1 : t; q.settle(now, k && !first ? 0 : rank, false); q.step(1 / 60, crowd, far); const m = q.pack(now); if (m) { sent++; bytes += JSON.stringify(m).length; other.hear(id, id === A ? B : A, JSON.parse(JSON.stringify(m)), now); } }
    } };
    run(24, true);
    assert.ok(one.leading && !two.leading); assert.equal(two.bots.length, 18);
    const gap = (n) => Math.hypot(one.all[n].p.pos.x - two.all[n].p.pos.x, one.all[n].p.pos.z - two.all[n].p.pos.z), gaps = one.bots.map((b) => gap(b.n)).sort((a, b) => a - b);
    console.log(`message ${Math.round(bytes / sent)} bytes, ${(sent / 24).toFixed(1)} a second; bots apart by ${gaps[9].toFixed(1)} m in the middle, ${gaps.at(-1).toFixed(1)} m at most`);
    assert.ok(gaps[9] < 9 && gaps.at(-1) < 25);
    const victim = one.bots.find((b) => !b.down && b.p.speed > 3); one.rammed(victim.n); run(0.6, true); assert.equal(two.all[victim.n].p.mode, 'crash');
    const before = two.bots.map((b) => b.tracker.s); run(12, false);
    assert.ok(two.leading); const moved = two.bots.filter((b, i) => b.tracker.s > before[i] + 60).length; console.log('after the first one left:', moved, 'of 18 bots went on'); assert.ok(moved >= 14);
    two.hear(A, B, { c: c.id, at: 5000, t: 1, b: [1, 2] }, now); two.hear(A, B, { c: 'x' }, now); two.hear(A, B, null, now); assert.ok(two.leading);
    one.last = now - 5000; one.settle(now, 0, false); assert.ok(!one.leading, 'whoever was asleep waits for news first');
  } finally { performance.now = real; }
});

test('no line runs into the upright side of a jump', () => {
  for (const c of massCourses) for (const [name, line] of [['main', c.line], ...c.cuts.map((q) => [q.id, q.points])]) for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], L = Math.hypot(b.x - a.x, b.z - a.z) || 1, over = (x, z) => surfaceHeight(x, z) - getTerrainHeight(x, z);
    for (let t = 0; t < 1; t += 0.1) { const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, l = [-1.2, 0, 1.2].map((w) => over(x + (w * (b.z - a.z)) / L, z - (w * (b.x - a.x)) / L)); assert.ok(Math.max(...l) - Math.min(...l) < 0.8, `${c.id} ${name} at ${x | 0},${z | 0}`); }
  }
});
