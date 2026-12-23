import test from 'node:test';
import assert from 'node:assert/strict';
import { Player } from '../js/physics.js';
import * as W from '../js/world.js';
import { stands, above, freeWay } from '../js/craft.js';
import { Vehicles } from '../js/vehicles.js';
import { pack, unpack, numberOf } from '../js/net.js';
import { DT, none } from './helpers.mjs';

/** Players in one room, wired together without a network. */
function room(n) {
  const all = [];
  for (let i = 0; i < n; i++) {
    const id = String(i + 1).repeat(16), player = new Player('ski'), profile = { money: 500 }, friends = { list: [], all: new Map() }, log = [];
    const v = new Vehicles({ player, profile, friends, net: { id, tell: (m) => all.forEach((o) => o.id !== id && o.v.hear(o.friends.all.get(id), m)) }, save() {}, say() {}, message: (a, b) => log.push(a), busy: () => !(player.mode === 'ground' || player.mode === 'walk'), entered() {}, left() {} });
    all.push({ id, player, profile, friends, v, log, keys: none });
  }
  for (const a of all) for (const b of all) if (a !== b) { const f = { peer: { id: b.id, nick: 'P' + b.id[0] }, num: numberOf(b.id), here: true, parked: null, p: new Player('ski') }; a.friends.list.push(f); a.friends.all.set(b.id, f); }
  const sync = () => { for (const a of all) for (const f of a.friends.list) { const o = all.find((x) => x.id === f.peer.id), s = unpack(pack(o.player, 1)); f.p.mode = s.mode; f.p.craft = s.craft; f.p.pos.set(...s.n.slice(0, 3)); f.p.vel.set(...s.n.slice(3, 6)); f.p.up.set(...s.n.slice(6, 9)); f.p.yaw = s.n[9]; } };
  sync();
  const run = (sec, until) => { for (let t = 0; t < sec; t += 1 / 30) { sync(); for (const a of all) { a.v.update(1 / 30); for (let k = 0; k < 4; k++) if (a.v.craft) a.v.step(DT, a.keys); else a.player.step(DT, none); a.player.events.length = 0; } if (until?.()) return t; } return sec; };
  return { all, run };
}
const at = (p, s, d = 0) => { p.placeAt(s.x + d, s.z); p.onFoot = true; p.placeAt(s.x + d, s.z); };

test('rent, get off, get back on, time runs out, unused rent comes back', () => {
  const { all: [a], run } = room(1), s = stands[0]; at(a.player, s);
  a.profile.money = 40; assert.match(a.v.rent('sled', a.v.stand), /Fali/); assert.ok(!a.v.craft); a.profile.money = 500;
  assert.equal(a.v.rent('sled', a.v.stand), ''); assert.equal(a.profile.money, 450); run(1);
  a.v.offer().go(); assert.ok(!a.v.craft && a.v.rental.at && a.player.mode === 'walk'); run(1); assert.equal(a.v.marks().length, 1);
  a.v.offer().go(); assert.ok(a.v.driving && !a.v.rental.at);
  a.v.extend(); assert.equal(a.profile.money, 400); assert.ok(a.v.rental.left > 590);
  a.v.rental.left = 3; a.keys = { ...none, fwd: true }; run(20, () => !a.v.rental); assert.ok(!a.v.rental && !a.v.craft && a.player.mode === 'walk');
  at(a.player, s); a.v.rent('heli', a.v.stand); a.v.rental.left = 120; a.v.offer().go(); assert.equal(a.v.giveBack(), 100); assert.equal(a.profile.money, 300);
});
test('when the time is up in the air the helicopter lands by itself', () => {
  const { all: [a], run } = room(1); at(a.player, stands[2]); a.v.rent('heli', a.v.stand); a.keys = { ...none, jump: true, fwd: true }; run(8); assert.ok(above(a.player) > 20);
  assert.equal(a.v.offer(), null); a.v.rental.left = 0.5; const t = run(90, () => !a.v.craft); assert.ok(!a.v.craft && above(a.player) < 0.1, `${t}`); assert.equal(a.v.rental, null);
});
test('a jump to the summit in the middle of a flight leaves the helicopter on the ground below', () => {
  const { all: [a], run } = room(1); at(a.player, stands[0]); a.v.rent('heli', a.v.stand); a.keys = { ...none, jump: true }; run(8); a.player.respawn(); a.v.drop();
  assert.ok(!a.v.craft && a.v.rental.at); const { pos } = a.v.rental.at; assert.ok(Math.abs(pos.y - W.surfaceHeight(pos.x, pos.z)) < 0.01);
});
test('friends ride along, everyone in a seat of their own, and get off safely', () => {
  const { all, run } = room(5), [a, b, c, d, e] = all, s = stands[0]; at(a.player, s); a.v.rent('heli', a.v.stand); run(0.2);
  for (const o of [b, c, d]) { at(o.player, s.heli, 3); const f = o.v.offer(); assert.match(f?.text || '', /suvozač, vozi P1/); f.go(); run(0.2); }
  at(e.player, s.heli, 3); assert.equal(e.v.offer(), null, 'the helicopter is full');
  assert.deepEqual(all.slice(0, 4).map((o) => o.player.craft.seat), [0, 1, 2, 3]);
  a.keys = { ...none, jump: true, fwd: true }; run(10); assert.ok(above(b.player) > 10 && b.player.pos.distanceTo(a.player.pos) < 5); assert.equal(b.v.offer(), null);
  c.player.placeAt(0, 0); c.v.drop(); run(0.3); assert.deepEqual([b, d].map((o) => o.player.craft.seat), [1, 2]);
  a.player.respawn(); a.v.drop(); a.keys = none; run(2); assert.ok(!b.v.craft && !d.v.craft); assert.ok(above(b.player) < 0.1);
  assert.ok(b.friends.all.get(a.id).parked, 'the others see it parked');
});
test('snowmobile carries one friend; two at once do not share the seat', () => {
  const { all: [a, b, c], run } = room(3), s = stands[0]; at(a.player, s); a.v.rent('sled', a.v.stand); run(0.1);
  for (const o of [b, c]) at(o.player, s.sled, 2); const f = b.v.offer(), g = c.v.offer(); f.go(); g.go(); run(0.5);
  assert.deepEqual([!!b.v.craft, !!c.v.craft], [true, false]); a.v.offer().go(); run(1.2); assert.ok(!b.v.craft);
});
test('taxi: free, picks you up, takes a friend along, drops both at the goal, then rests', () => {
  const { all: [a, b], run } = room(2), goal = { x: W.areaById.vogel.start.x, z: W.areaById.vogel.start.z, name: 'VOGEL' }; a.player.placeAt(-60, 1475); b.player.placeAt(-62, 1475);
  assert.match(a.v.call({ x: -60, z: 1500, name: '' }), /blizu/); assert.equal(a.v.call(goal), ''); const t = run(40, () => a.v.taxi.state === 'waiting'); console.log(`taxi arrives in ${t | 0} s`); assert.ok(t < 25);
  const cab = a.v.taxi.cab.pos; run(0.1); assert.equal(b.friends.all.get(a.id).parked?.craft.kind, 'taxi'); at(a.player, cab, 4); at(b.player, cab, -4); a.v.offer().go(); run(0.2); assert.match(b.v.offer().text, /P1/); b.v.offer().go(); run(0.1); assert.notEqual(a.player.craft.seat, b.player.craft.seat);
  const u = run(150, () => !a.v.craft); run(1.5); console.log(`flight ${u | 0} s`); assert.equal(a.profile.money, 500);
  for (const o of [a, b]) assert.ok(!o.v.craft && Math.hypot(o.player.pos.x - goal.x, o.player.pos.z - goal.z) < 60, `${o.player.pos.x | 0}, ${o.player.pos.z | 0}`);
  assert.match(a.v.call({ x: 0, z: 0, name: '' }), /odmara/); run(46); assert.equal(a.v.noTaxi(), '');
  assert.equal(a.v.call({ x: -184, z: 1490, name: 'SELO' }), ''); run(40, () => a.v.taxi.state === 'waiting'); at(a.player, a.v.taxi.cab.pos, 4); a.v.offer().go(); run(12); a.v.offer().go(); assert.ok(Math.hypot(a.player.pos.x + 184, a.player.pos.z - 1490) < 80, 'the flight can be skipped');
});
test('a rented snowmobile has room to drive off at every stand', () => {
  for (const s of stands) { const d = freeWay(s.sled.x, s.sled.z, s.sled.yaw); console.log(`${s.name} ${d} m`); assert.ok(d >= 40, s.name); }
});
