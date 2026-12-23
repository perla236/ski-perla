import test from 'node:test';
import assert from 'node:assert/strict';
import { Player } from '../js/physics.js';
import * as W from '../js/world.js';
import { helps, wards, clinics } from '../js/firstaid.js';
import { buildings, stops } from '../js/places.js';
import { Vehicles } from '../js/vehicles.js';
import { Rescue, rescuePay, hearRescue, nearestClinic } from '../js/rescue.js';
import { DT, none } from './helpers.mjs';

function shift(kind, post, level = 9) {
  const player = new Player('ski'), profile = { money: 100 }, log = [], paid = [], state = { busy: null }, friends = { list: [], all: new Map() };
  const vehicles = new Vehicles({ player, profile, friends, net: { id: '1'.repeat(16), tell() {} }, save() {}, say() {}, message: (a) => log.push(a), busy: () => false, entered() {}, left() {} });
  const guide = { goal: null, set(g) { this.goal = g; } }, told = [];
  const r = new Rescue({ player, vehicles, guide, net: { tell: (m) => told.push(m) }, gain: (p) => paid.push(p), boost: () => 1, message: (a) => log.push(a), say() {}, sound() {}, busy: () => state.busy, rescued() {} });
  player.placeAt(post.x, post.z); const wrong = r.begin(kind, post, level);
  const run = (sec, keys = none) => { for (let t = 0; t < sec; t += 1 / 30) { vehicles.update(1 / 30); r.update(1 / 30); for (let i = 0; i < 4 && vehicles.craft; i++) vehicles.step(DT, keys); player.events.length = 0; } };
  const put = (o) => { player.placeAt(o.x, o.z); player.mode = 'drive'; player.vel.set(0, 0, 0); };
  return { player, profile, vehicles, guide, r, log, paid, told, run, put, state, wrong };
}

test('every mountain has patrol huts and emergency stations on level ground, off the runs', () => {
  for (const a of W.areas) { assert.ok(helps.some((h) => h.area === a.id), a.id); assert.ok(wards.some((h) => h.area === a.id), a.id); }
  assert.ok(helps.length >= 8 && wards.length >= 5);
  for (const s of [...helps, ...wards]) {
    const b = buildings.find((o) => Math.hypot(o.x - s.x, o.z - s.z) < 7); assert.ok(b && b.cost < 2, `${s.name} ${s.x} ${s.z} ${b?.cost}`);
    assert.ok(W.combedDist(b.x, b.z) > 7); assert.ok(!W.contact(s.x, s.y, s.z, 0.4), 'door is free');
    for (const x of [-b.w / 2, b.w / 2]) for (const z of [-b.d / 2, b.d / 2]) { const px = b.x + x * Math.cos(b.yaw) + z * Math.sin(b.yaw), pz = b.z - x * Math.sin(b.yaw) + z * Math.cos(b.yaw), up = b.y - 2.5; assert.ok(W.getTerrainHeight(px, pz) > up, 'nothing hangs in the air'); }
  }
  for (const h of [...helps, ...clinics()]) assert.ok(h.sled && h.heli && !W.contact(h.sled.x, W.surfaceHeight(h.sled.x, h.sled.z) + 0.3, h.sled.z, 0.8));
  assert.ok(stops.filter((s) => s.kind === 'clinic').length >= 9);
});
test('a call, picking up, bringing in, and the pay', () => {
  for (const kind of ['sled', 'heli']) {
    const s = shift(kind, helps[4]); assert.equal(s.wrong, ''); assert.ok(s.vehicles.driving && s.vehicles.rental.duty); assert.equal(s.profile.money, 100);
    s.run(3.2); const c = s.r.call; assert.ok(c && c.stage === 'go'); assert.equal(s.guide.goal.rescue, true); assert.equal(s.r.offer(), null); assert.equal(s.r.marks().length, 1);
    s.put(c); s.r.offer().go(); s.run(2); assert.equal(c.stage, 'carry'); assert.deepEqual(c.home, nearestClinic(c)); assert.equal(s.told.at(-1).s, 2);
    const hp = c.hp; s.r.bump(10); assert.ok(c.hp < hp - 5);
    s.put(c.home); assert.match(s.r.offer().text, /predaj/); s.r.offer().go(); assert.equal(s.paid.length, 1); assert.ok(s.paid[0].money > 40 && s.paid[0].money < 300); assert.equal(s.r.duty.saved, 1); assert.equal(s.r.call, null); assert.equal(s.told.at(-1).s, 0);
    s.r.end(); assert.ok(!s.r.duty && !s.vehicles.craft && !s.vehicles.rental); assert.equal(s.profile.money, 100); assert.equal(s.vehicles.giveBack(), 0);
  }
});
test('a shift starts at every emergency station and in the village too', () => {
  for (const post of clinics()) for (const kind of ['sled', 'heli']) {
    const s = shift(kind, post); assert.equal(s.wrong, '', post.name); assert.ok(s.vehicles.driving); assert.ok(Math.hypot(s.player.pos.x - post.x, s.player.pos.z - post.z) < 170, 'the vehicle is close by');
    assert.match(s.r.refuse(kind, post, 9), /dužnosti/); s.run(3.2); assert.ok(s.r.call, 'a call comes');
  }
});
test('too late, too far, something else, too little experience', () => {
  let s = shift('sled', helps[1]); s.run(3.2); s.r.call.hp = 0.1; s.run(1); assert.equal(s.r.call, null); assert.ok(s.r.duty && s.log.includes('PREKASNO') && !s.paid.length);
  s.run(7); assert.ok(s.r.call, 'the next call comes'); s.r.call.stage = 'carry'; s.r.call.hp = 0.1; s.run(1); assert.ok(s.r.call, 'nobody dies on the way in');
  s.vehicles.drop(); s.player.riding = false; s.player.placeAt(s.player.pos.x + 900, s.player.pos.z); s.run(0.2); assert.ok(!s.r.duty);
  s = shift('sled', helps[2]); s.state.busy = true; s.run(0.2); assert.ok(!s.r.duty && !s.vehicles.rental);
  s = shift('heli', helps[0], 1); assert.match(s.wrong, /razina/); assert.ok(!s.r.duty && !s.vehicles.craft);
});
test('ending a shift in the air: the pilot brings the helicopter down', () => {
  const s = shift('heli', helps[0]); s.run(8, { ...none, jump: true, fwd: true }); assert.ok(s.player.craft.air); s.r.end(); assert.ok(s.vehicles.craft); s.run(60); assert.ok(!s.vehicles.craft && !s.vehicles.rental);
});
test('pay grows with the way and the streak; nonsense from others is dropped', () => {
  assert.ok(rescuePay(1500, 90, 0).money > rescuePay(400, 90, 0).money); assert.ok(rescuePay(800, 90, 0).money > rescuePay(800, 20, 0).money); assert.ok(rescuePay(800, 90, 3).money > rescuePay(800, 90, 0).money); assert.ok(rescuePay(1e6, 100, 99).money < 270);
  assert.deepEqual(hearRescue({ s: 1, x: 5, z: 6, y: 1, n: 7 }), { stage: 'go', x: 5, z: 6, yaw: 1, seed: 7 }); for (const bad of [{ s: 0 }, { s: 1, x: 'a', z: 1, y: 1, n: 1 }, { s: 2, x: 1e9, z: 1, y: 1, n: 1 }, { s: 1, x: 1, z: 1, y: 1, n: 0.5 }]) assert.equal(hearRescue(bad), null);
  assert.ok(clinics().length);
});
