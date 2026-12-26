import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from '../vendor/three.module.js';
import { Player } from '../js/physics.js';
import { areaAt, areas, combedDist, contact, getTerrainHeight, nearestRun, surfaceHeight } from '../js/world.js';
import { CAT, stepCat } from '../js/craft.js';
import { BONUS, Groom, RATE, dueShare, garages, groomPay, hearTrail, isNight, patrolAt, sectionsOf, squaresOf } from '../js/groom.js';
import { CELL, LIFE, age, comb, due, freshAt, keyOf, middle, wipe } from '../js/fresh.js';
import { snowAt } from '../js/snow.js';
import { stops } from '../js/places.js';
import { stands } from '../js/craft.js';
import { places } from '../js/map.js';
import { findRoute } from '../js/route.js';
import { pack, unpack } from '../js/net.js';
import { cleanProfile } from '../js/profile.js';
import { DT, none } from './helpers.mjs';

const K = (o) => ({ ...none, ...o }), makeCraft = (kind) => ({ kind, host: 0, seat: 0, power: 0, down: true, vy: 0, wet: 0 });
/** A driver at a place, and a Groom with everything around it faked. */
function rig(hour = 22) {
  const player = new Player('ski'), paid = [], news = [], sent = [], laid = [], stats = cleanProfile({}).stats, state = { hour, busy: false }; let goal = null;
  const vehicles = { rental: null, craft: null, driving: false, lend(kind, at) { this.rental = { kind, duty: true }; this.craft = { kind }; this.driving = true; player.craft = makeCraft(kind); player.placeAt(at.x, at.z); player.yaw = at.yaw; }, takeBack() { this.rental = this.craft = null; this.driving = false; player.craft = null; } };
  const guide = { get goal() { return goal; }, set(g) { goal = g; } }, friends = { list: [], all: new Map() };
  const g = new Groom({ player, vehicles, guide, friends, net: { tell: (m, only) => sent.push([m, only]) }, stats: () => stats, gain: (p) => paid.push(p), boost: () => 1, message: (...a) => news.push(a), say() {}, sound() {}, hour: () => state.hour, now: () => 300, busy: () => state.busy, lay: (...a) => laid.push(a) });
  return { g, player, vehicles, guide, friends, paid, news, sent, laid, stats, state };
}
const start = (r, n = 0) => { const q = garages[n]; r.player.placeAt(q.ring.x, q.ring.z); r.g.offer().go(); for (let t = 0; t < 2; t += DT) r.g.update(DT); };
/** Combs lanes of the present stretch by moving the machine along them. */
function work(r, until = 1) {
  const { g, player: p } = r, s = g.order.s, half = s.run.half(0) - 2.4; r.player.craft.down = true; let dir = 1;
  for (let u = -half; u <= half + 4.4 && g.order?.s === s; u += 4.4, dir = -dir) for (let v = dir > 0 ? s.v0 - 6 : s.v1 + 6; (dir > 0 ? v < s.v1 + 6 : v > s.v0 - 6) && g.order?.s === s; v += dir * 0.8) {
    const q = s.run.at(v, 0, Math.min(u, half)); p.pos.set(q.x, surfaceHeight(q.x, q.z), q.z); p.yaw = q.yaw + (dir > 0 ? 0 : Math.PI); p.vel.set(Math.sin(p.yaw) * 7, 0, Math.cos(p.yaw) * 7); g.update(0.1); if (g.done > until) return;
  }
}

test('every valley has a garage on free level ground with a way out', () => {
  assert.equal(new Set(garages.map((g) => g.area.id)).size, areas.length);
  for (const g of garages) { assert.equal(areaAt(g.x, g.z), g.area);
    for (const s of [...stops, ...stands]) assert.ok(Math.hypot(s.x - g.x, s.z - g.z) > 25, `${g.name} ${s.name}`);
    assert.ok(Math.abs(surfaceHeight(g.start.x, g.start.z) - g.y) < 1.6 && Math.abs(g.ring.y - g.y) < 1.2, `${g.name} ${g.y - g.ring.y}`);
    for (const q of [g.ring, g.start]) assert.ok(!contact(q.x, getTerrainHeight(q.x, q.z) + 0.6, q.z, 0.8), g.name + ' free'); assert.ok(contact(g.x, g.y + 1, g.z, 0.5), 'the hall stands in the way');
    assert.ok(places.some((p) => p.kind === 'cat' && p.x === g.ring.x)); const s = sectionsOf(g.area).map((s) => s.mid).sort((a, b) => Math.hypot(a.x - g.x, a.z - g.z) - Math.hypot(b.x - g.x, b.z - g.z))[0]; assert.ok(findRoute(g.start, s, 'sled')?.points.length > 1, g.name);
  }
});
test('the groomer drives, climbs a piste, turns on the spot and stops', () => {
  const p = new Player('ski'), run = areas[0].runs[0], q = run.at(run.z0 + 300, 0, 0); p.craft = makeCraft('cat'); p.placeAt(q.x, q.z); p.yaw = q.yaw + Math.PI; const y = p.pos.y;
  for (let t = 0; t < 15; t += DT) stepCat(p, DT, { steer: 0, fwd: true }); assert.ok(p.pos.y > y + 4, 'uphill ' + (p.pos.y - y)); const v = p.vel.length(); assert.ok(v > 4 && v < CAT.free + 0.5, String(v));
  for (let t = 0; t < 4; t += DT) stepCat(p, DT, { steer: 0 }); assert.ok(p.vel.length() < 0.2, 'stands on a slope'); const at = p.pos.clone(), yaw = p.yaw; for (let t = 0; t < 2; t += DT) stepCat(p, DT, { steer: 1 }); assert.ok(Math.abs(p.yaw - yaw) > 0.8 && p.pos.distanceTo(at) < 0.6);
});
test('fresh corduroy lasts, may be paid once, and makes good snow', () => {
  wipe(); const a = areas[0], q = a.runs[0].at(a.runs[0].z0 + 200, 0, 0), k = keyOf(q.x, q.z), m = middle(k); assert.ok(Math.hypot(m.x - q.x, m.z - q.z) < CELL); assert.ok(due(k)); assert.ok(comb(k, age.now())); assert.ok(!comb(k, age.now()) && !due(k)); assert.ok(freshAt(q.x, q.z)); assert.equal(snowAt(q.x, q.z).kind ?? snowAt(q.x, q.z), 'groomed');
  const real = age.now; age.now = () => real() + LIFE + 5; try { assert.ok(!freshAt(q.x, q.z) && due(k)); } finally { age.now = real; } wipe();
});
test('stretches cover the runs and patrols keep to them', () => {
  for (const a of areas) {
    const list = sectionsOf(a); assert.equal(new Set(list.map((s) => s.id)).size, list.length); for (const s of list) assert.ok(s.v1 - s.v0 > 60 && s.v1 - s.v0 < 260, `${s.id} ${s.v1 - s.v0}`);
    for (let n = 0, last = null; n < 400; n++) { const q = patrolAt(a, 1000 + n * 0.5); assert.ok(q && combedDist(q.x, q.z) < 0, `${a.id} on the piste`); if (last) assert.ok(Math.hypot(q.x - last.x, q.z - last.z) < 6, 'no jumps'); assert.deepEqual(patrolAt(a, 1000 + n * 0.5), q); last = q; }
  }
});
test('the shift: night only, order, pay by area once, bonus, end', () => {
  wipe(); const day = rig(12); day.player.placeAt(garages[0].ring.x, garages[0].ring.z); day.g.offer().go(); assert.ok(!day.g.duty); assert.match(day.news[0][0], /ZATVORENA/); assert.ok(isNight(18) && isNight(5.9) && !isNight(6) && !isNight(17.9));
  const r = rig(); start(r); assert.ok(r.g.duty && r.g.order && r.guide.goal.groom); assert.equal(r.g.offer(), null); const s = r.g.order.s, area = squaresOf(s).size * CELL * CELL;
  work(r); assert.notEqual(r.g.order?.s, s); assert.equal(r.g.duty.orders, 1); const m2 = r.g.duty.m2; assert.ok(m2 > area * 0.8 && m2 < area * 1.35, `${m2} of ${area}`); const sum = r.paid.reduce((n, p) => n + p.money, 0); assert.ok(Math.abs(sum - m2 * RATE - BONUS) < 4, String(sum)); assert.equal(r.g.duty.earned, sum); assert.ok(sum > 90 && sum < 260, String(sum)); assert.ok(r.laid.length > 100); assert.ok(dueShare(s) < 0.2);
  for (let t = 0; t < 4; t += DT) r.g.update(DT); assert.ok(r.g.order && r.g.order.s !== s, 'the next stretch'); r.state.busy = true; r.g.update(DT); assert.ok(!r.g.duty && !r.vehicles.rental && !r.guide.goal); assert.ok(Math.abs(r.stats.groomed - m2) < 20);
});
test('a lifted tiller pays nothing', () => { wipe(); const r = rig(); start(r); const s = r.g.order.s; r.g.order.near = true; for (let v = s.v0; v < s.v1; v += 0.8) { const q = s.run.at(v, 0, 0); r.player.pos.set(q.x, surfaceHeight(q.x, q.z), q.z); r.player.yaw = q.yaw; r.player.vel.set(Math.sin(q.yaw) * 7, 0, Math.cos(q.yaw) * 7); r.player.craft.down = false; r.g.update(0.1); } assert.equal(r.g.duty.m2, 0); });
test('the trail reaches friends and those who come later', () => {
  wipe(); const r = rig(); start(r); work(r, 0.4); r.g.flush(); const parts = r.sent.map(([m]) => m).filter((m) => m.k === 'gt'); assert.ok(parts.length); for (const m of parts) assert.ok(hearTrail(JSON.parse(JSON.stringify(m))), 'valid'); const mine = r.laid.length;
  wipe(); const f = rig(); f.friends.all.set('a', {}); for (const m of parts) f.g.hear({ id: 'a' }, JSON.parse(JSON.stringify(m))); assert.ok(Math.abs(f.laid.length - mine) < 8, `${f.laid.length} of ${mine}`); const q = r.laid[20][0]; assert.ok(freshAt(q.x, q.z)); assert.equal(f.paid.length, 0);
  r.sent.length = 0; r.g.tell('late'); assert.ok(r.sent.every(([, only]) => only === 'late')); const late = rig(); for (const [m] of r.sent) late.g.hear({ id: 'a' }, m); assert.ok(Math.abs(late.laid.length - mine) < 8, `late ${late.laid.length}`);
  for (const bad of [{}, { p: [1, 2], a: 0 }, { p: [1, 2, NaN], a: 0 }, { p: [1e9, 0, 0], a: 0 }, { p: [0, 0, 0], a: -1 }, { p: Array(3000).fill(0), a: 0 }, { p: 'x', a: 1 }]) assert.equal(hearTrail(bad), null);
});
test('friends get the same stretch', () => { wipe(); const a = rig(); start(a); const id = a.g.order.s.id, b = rig(); b.friends.list.push({ here: true, groom: id, p: { pos: new Vector3(garages[0].start.x, 0, garages[0].start.z) } }); b.friends.list[0].p.pos.y = surfaceHeight(garages[0].start.x, garages[0].start.z); b.g.last = null; start(b); assert.equal(b.g.order.s.id, id); assert.ok(b.news.some((n) => n[1] === 'radiš zajedno s ekipom')); });
test('running into a groomer', () => {
  const r = rig(12), p = r.player, q = areas[0].runs[0].at(areas[0].runs[0].z0 + 300, 0, 0); r.g.patrols[0].on = true; r.g.patrols[0].yaw = 0; r.g.patrols[0].pos.set(q.x, surfaceHeight(q.x, q.z), q.z);
  const hit = (v) => { p.placeAt(q.x + 2.2, q.z); p.vel.set(-v, 0, 0); return r.g.collide(p); }; assert.equal(hit(2), false); assert.ok(Math.abs(p.pos.x - q.x) >= 2.4 && p.vel.x >= -0.01); assert.equal(hit(12), true); p.placeAt(q.x + 8, q.z); assert.equal(r.g.collide(p), false);
});
test('the groomer travels over the net', () => { const p = new Player('ski'); p.placeAt(0, 0); p.craft = makeCraft('cat'); p.mode = 'drive'; const o = unpack(pack(p, 0)); assert.equal(o.craft.kind, 'cat'); assert.deepEqual(groomPay(1000), { money: 26, xp: 21 }); });
