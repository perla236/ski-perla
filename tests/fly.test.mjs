import test from 'node:test';
import assert from 'node:assert/strict';
import { Player } from '../js/physics.js';
import { Tricks } from '../js/tricks.js';
import { Flight } from '../js/flight.js';
import { RINGS, SAFE, closeCanopy, exits, exitAt, flying, high, openCanopy, startFall, stepFall, stepFly, targetAt, targets, toEdge } from '../js/fly.js';
import { CLIFF, combedDist, contact, getTerrainHeight, surfaceNormal } from '../js/world.js';
import { lifts } from '../js/lifts.js';
import { unpack, pack } from '../js/net.js';
import { cleanProfile } from '../js/profile.js';
import { bonuses } from '../js/economy.js';
import { findRoute } from '../js/route.js';
import { stops } from '../js/places.js';
import { DT, none } from './helpers.mjs';

const K = (o) => ({ ...none, ...o }), up = (kind, h = 300, go = 15) => { const p = new Player('ski'); p.placeAt(0, 0); p.pos.y += h; p.yaw = 0; p.vel.set(0, 0, go); openCanopy(p, kind); return p; }, fly = (p, t, k = none) => { for (let i = 0; i < t / DT && p.mode === 'fly'; i++) stepFly(p, DT, k); return p; };
const rig = (p, gear = {}) => { const news = [], paid = [], profile = cleanProfile({}); Object.assign(profile.gear, gear); const f = new Flight({ player: p, profile, friends: { list: [] }, vehicles: { rental: null, drop() { p.craft = null; }, left() {} }, sound: { hit() {}, canopy() {} }, message: (a) => news.push(a), gain: (m) => paid.push(m.money), race: () => null, touch: () => false }); return { f, news, paid, profile }; };
/** Rides, or runs, off the cliff and does nothing. */
function leap(e, foot, hands = null) {
  const p = new Player('ski'), r = rig(p), a = e.at(-55, 0); p.onFoot = foot; p.placeAt(a.x, a.z); p.yaw = e.yaw; let left = 0;
  for (let t = 0; t < 90; t += DT) { const air = p.mode === 'air' || p.footAir; if (!left && (air || flying(p)) && high(p) > 7) left = t || DT; const k = hands && flying(p) ? hands(p, t) : K({ fwd: !flying(p), run: true, camYaw: e.yaw }); if (!r.f.step(DT, k)) p.step(DT, k); for (const o of p.events) r.f.event(o); p.events.length = p.mode === 'crash' ? p.events.length : 0; r.f.update(DT, t); if (p.mode === 'crash' || (left && !flying(p) && !air)) return { p, t, left, ...r }; } return { p, t: 90, left, ...r };
}

test('every mountain has a cliff: level on top, a wall, open air below, and a way to it', () => {
  assert.equal(exits.length, 6);
  for (const e of exits) {
    const h = (s, w = 0) => { const p = e.at(s, w); return getTerrainHeight(p.x, p.z); }; for (let s = -CLIFF.L + 6; s < 0; s += 3) { const p = e.at(s, 0); assert.ok(h(s) >= h(s + 3) - 0.05, `${e.name} uphill at ${s}`); assert.ok(combedDist(p.x, p.z) < 1, 'groomed'); assert.equal(contact(p.x, h(s), p.z, 1.5), null); assert.equal(exitAt(p.x, p.z), e); }
    const drop = h(0) - h(11); assert.ok(drop > 28, `${e.name} ${drop}`); assert.ok(h(11) - h(300) > 25, 'falls on'); assert.ok(Math.abs(toEdge(e, ...Object.values(e.at(-30, 2))) - 30) < 1e-6);
    for (const l of lifts) for (let s = 0; s <= l.L; s += 10) { const x = l.a.x + l.d.x * s, z = l.a.z + l.d.z * s; assert.ok(Math.hypot(x - e.x, z - e.z) > 25, `${e.name} under ${l.name}`); }
    const a = e.at(-90, 0), s = stops.map((o) => [Math.hypot(o.x - e.x, o.z - e.z), o]).sort((x, y) => x[0] - y[0])[0][1], way = findRoute(s, a, 'ski'); assert.ok(way?.points.length > 1, e.name);
  }
});
test('off the cliff on skis or on foot without touching a key: the canopy opens by itself and nobody is hurt before the hill comes', () => {
  for (const e of exits) for (const foot of [false, true]) { const { p, left, news } = leap(e, foot, foot ? (q) => K({ back: high(q) < 8, steer: 0 }) : (q) => K({ back: high(q) < 5 })); assert.ok(left, e.name); assert.ok(news.includes('AUTOMATSKO OTVARANJE'), `${e.name} ${foot} ${news}`); const bad = p.events.find((o) => o.type === 'crash'); assert.ok(!bad || /Udarac u (drvo|stijenu|zgradu|deblo|stup)/.test(bad.reason), `${e.name} ${foot} ${bad?.reason}`); }
});
test('free fall ends in time, with or without the key', () => {
  for (const key of [none, K({ fwd: true }), K({ back: true })]) { const p = new Player('ski'), { f, news } = rig(p); p.placeAt(0, 0); p.pos.y += 260; startFall(p); let top = 0; for (let t = 0; t < 60 && flying(p); t += DT) { f.step(DT, p.mode === 'fly' ? none : key); top = Math.max(top, -p.vel.y); } assert.ok(news.includes('AUTOMATSKO OTVARANJE')); assert.ok(top > 28 && top < 60, `${top}`); assert.equal(p.mode, 'ground', p.events.at(-1)?.reason); }
  const p = new Player('ski'); p.placeAt(0, 0); p.pos.y += 60; startFall(p); for (let t = 0; t < 9 && p.mode === 'fall'; t += DT) stepFall(p, DT, none); assert.equal(p.mode, 'crash'); assert.ok(SAFE > 60);
});
test('both canopies: glide, dive, climb, turn', () => {
  for (const [kind, go, sink] of [['chute', 10, 3.3], ['wing', 17, 2.9]]) {
    const p = fly(up(kind), 6); assert.ok(Math.abs(Math.hypot(p.vel.x, p.vel.z) - go) < 0.8 && Math.abs(p.vel.y + sink) < 0.5, `${kind} ${p.vel.toArray()}`);
    fly(p, 4, K({ fwd: true })); assert.ok(p.vel.y < -sink * 1.7 && Math.hypot(p.vel.x, p.vel.z) > go * 1.35, 'dive'); const y = p.pos.y; let top = y; for (let t = 0; t < 2.5; t += DT) { stepFly(p, DT, K({ back: true })); top = Math.max(top, p.pos.y); } assert.ok(kind === 'chute' || top > y + 3, `climb ${top - y}`);
    const q = fly(up(kind), 4), yaw = q.yaw; fly(q, 2, K({ steer: 1 })); assert.ok(q.yaw - yaw > 0.8, 'left'); assert.ok(q.up.x * Math.cos(q.yaw) - q.up.z * Math.sin(q.yaw) > 0.3, 'leans into it');
    const m = fly(up(kind), 4); fly(m, 12, K({ back: true })); assert.ok(m.vel.y < -3.3, 'held brakes do not float for ever');
  }
  const a = fly(up('wing'), 5), b = up('wing'); b.fly.more = { glide: 8, dash: 8, agile: 0 }; fly(b, 5); assert.ok(b.vel.y > a.vel.y); fly(a, 5, K({ fwd: true })); fly(b, 5, K({ fwd: true })); assert.ok(b.speed > a.speed * 1.03 && b.speed < a.speed * 1.12, 'a good wing helps a little');
});
test('a roll goes round once and pays, skimming pays by the second', () => {
  const p = fly(up('wing'), 4), t = new Tricks(() => 0.5), y = p.pos.y; let n = 0; for (let i = 0; i < 2.2 / DT; i++) { stepFly(p, DT, K({ steer: 1, roll: i < 60 })); t.step(DT, p); n += p.events.splice(0).filter((e) => e.type === 'roll').length; } assert.equal(n, 1); assert.ok(t.items.some((i) => i.name === 'Barrel roll')); assert.ok(y - p.pos.y < 45 && p.up.y > 0.4, `${y - p.pos.y}`);
  const q = fly(up('wing', 60), 3); for (let i = 0; i < 2 / DT; i++) { q.pos.y = getTerrainHeight(q.pos.x, q.pos.z) + 4; q.vel.set(0, 0, 17); t.step(DT, q); } assert.ok(t.hold?.kind === 'skim' && t.points > 60, `${t.points}`);
});
test('landing: soft is fine, a dive is not, the wing slides on and lifts off again', () => {
  const p = up('chute', 25); for (let t = 0; t < 40 && p.mode === 'fly'; t += DT) stepFly(p, DT, K({ back: high(p) < 5 })); assert.equal(p.mode, 'ground'); const d = up('wing', 120, 20); fly(d, 60, K({ fwd: true })); assert.equal(d.mode, 'crash');
  const w = up('wing', 3, 17); for (let t = 0; t < 20 && !w.fly?.snow; t += DT) stepFly(w, DT, none); assert.ok(w.fly.snow, 'touches the snow with the wing open'); closeCanopy(w); assert.equal(w.mode, 'ground'); assert.ok(w.speed > 4);
  const e = exits[4], s = new Player('ski'), a = e.at(-60, 0); s.placeAt(a.x, a.z); s.yaw = e.yaw; s.vel.set(Math.sin(e.yaw) * 14, 0, Math.cos(e.yaw) * 14); s.pos.y += 0.6; openCanopy(s, 'wing'); fly(s, 6); assert.ok(s.mode === 'fly' && !s.fly.snow, 'flies off the edge');
});
test('circles pay once a flight, and more towards the middle', () => {
  assert.equal(targets.length, 6); for (const t of targets) { assert.ok(surfaceNormal(t.x, t.z, new Player().up).y > 0.97, t.name); for (let i = 0; i < 16; i++) assert.equal(contact(t.x + Math.sin(i) * 12, t.y + 0.5, t.z + Math.cos(i) * 12, 0.4), null, t.name); assert.equal(targetAt(t.x + RINGS[0] + 1, t.z).ring, 1); assert.equal(targetAt(t.x + 21, t.z), null); }
  const p = new Player('ski'), { f, paid } = rig(p), t = targets[1]; p.placeAt(t.x, t.z); f.top = 90; const e = { type: 'touch', first: true, impact: 1 }; f.event(e); f.event(e); assert.deepEqual(paid, [150]); f.fresh(); f.top = 12; f.event(e); assert.equal(paid.length, 1);
});
test('a wing of your own: key 3, a hop, and Space; without one the key does nothing', () => {
  const p = new Player('ski'), r = rig(p); p.placeAt(0, 100); r.f.swap(); assert.equal(r.f.kit, ''); r.profile.gear.wing = 'wing-gin'; r.f.swap(); assert.equal(r.f.kit, 'wing'); p.yaw = 0; p.vel.set(0, 0, 14); p.pos.y += 1; p.mode = 'air'; p.airTime = 0.3; r.f.step(DT, K({ jump: false })); assert.equal(r.f.step(DT, K({ jump: true })), true); assert.equal(p.fly.kind, 'wing'); assert.equal(p.fly.more.dash, 7);
  assert.ok(Object.values(bonuses(r.profile)).every((v) => v === 0), 'no change on the snow'); p.placeAt(0, 100); assert.equal(p.fly, null); r.f.swap(); assert.equal(r.f.kit, '');
});
test('friends see the canopy', () => { for (const kind of ['chute', 'wing']) { const p = fly(up(kind), 1, K({ steer: 1, back: true })), s = unpack(JSON.parse(JSON.stringify(pack(p, 5)))); assert.equal(s.mode, 'fly'); assert.equal(s.small, kind === 'wing'); assert.equal(s.braking, true); assert.ok(Math.abs(s.n[7] - p.up.y) < 0.01); } const p = new Player('ski'); startFall(p); assert.equal(unpack(pack(p, 5)).mode, 'fall'); });
test('soaring people stay in the air in front of the wall', () => { const p = new Player('ski'), { f } = rig(p); f.make(); for (const s of f.soarers) for (let t = 0; t < 120; t += 2) { s.move(t); assert.ok(high(s.p) > 15, `${s.e.name} ${high(s.p)}`); assert.equal(contact(s.p.pos.x, s.p.pos.y, s.p.pos.z, 4), null); } });
