import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.js';
import { FAST, SLOW, Snowballs, lob, pickTarget, readBall } from '../js/snowball.js';
import { COUNT, GESTURES } from '../js/gesture.js';
import { Fun, CHEER, UP } from '../js/fun.js';
import { Body } from '../js/body.js';
import { Player } from '../js/physics.js';
import { pack, unpack } from '../js/net.js';
import { runById, getTerrainHeight } from '../js/world.js';

const open = runById.fis.at(200), DT = 1 / 60, ground = (x, z) => ({ x, y: getTerrainHeight(x, z), z });
const guy = (x, z, more) => ({ p: Object.assign(new Player('ski'), { mode: 'ground' }, more), rider: { joints: { haR: new THREE.Vector3() }, smack: 0, toss: 9, clink: 0 }, x, z });
function make(over = {}) {
  const out = { told: [], msgs: [], said: [], crash: 0, no: '', soft: false, open: true, room: null, friends: [], people: [], guests: [], ray: { from: { x: 0, y: 0, z: 0 }, dir: { x: 0, y: 0, z: 1 } } }, player = new Player('ski'), body = new Body(); player.placeAt(open.x, open.z); player.crash = (r) => { out.crash++; out.reason = r; player.mode = 'crash'; };
  Object.assign(out, over); out.player = player; out.body = body;
  out.fun = new Fun({ player, rider: guy().rider, body, net: { id: 'me', tell: (m, to) => out.told.push([m, to]) }, friends: () => out.friends, people: () => out.people, guests: () => out.guests, ray: () => out.ray, touch: () => false, no: () => out.no, soft: () => out.soft, open: () => out.open, room: () => out.room, message: (...a) => out.msgs.push(a), sound() {}, say: (o, t) => out.said.push(t), splat() {}, splash() {}, shake() {}, sip() { out.sips = (out.sips || 0) + 1; }, cheered() { out.cheers = (out.cheers || 0) + 1; } }); return out;
}
const friend = (id, x, z) => { const g = guy(); g.p.placeAt(x, z); return { ...g, here: true, peer: { id, nick: 'Nick' + id } }; };
const spin = (o, s, held = false) => { for (let t = 0; t < s; t += DT) o.fun.update(DT, held); };

test('snowballs: a lob meets a standing and a moving target, at every distance', () => {
  for (const d of [5, 12, 25, 40]) for (const v of [null, { x: 6, y: 0, z: 2 }]) {
    const a = { ...ground(open.x, open.z) }; a.y += 60; const to = { x: a.x, y: a.y, z: a.z + d }, vel = lob(a, to, Math.max(SLOW, Math.min(FAST, d)), v), balls = new Snowballs(), pos = { x: to.x, y: to.y - 0.9, z: to.z }; let hit = null; balls.add('me', a, vel);
    for (let t = 0; t < 4 && !hit; t += DT) { if (v) { pos.x += v.x * DT; pos.z += v.z * DT; } balls.step(DT, () => [{ pos }], (b, o) => { hit = o; }); } assert.ok(hit, `${d} m, ${v ? 'moving' : 'standing'}`);
  }
});
test('snowballs: end on the ground, only count people in the way, and bad news is dropped', () => {
  const balls = new Snowballs(), a = ground(open.x, open.z); a.y += 1.5; balls.add('me', a, { x: 3, y: 4, z: 12 }); let end = 0, who = 1; for (let t = 0; t < 5; t += DT) balls.step(DT, () => [{ pos: { x: a.x + 9, y: a.y, z: a.z } }], (b, o) => { end++; who = o; }); assert.deepEqual([end, who, balls.list.length], [1, null, 0]);
  for (let i = 0; i < 200; i++) balls.add('me', a, { x: 0, y: 9, z: 0 }); assert.ok(balls.list.length <= 60);
  for (const m of [null, {}, { p: [1, 2], v: [1, 2, 3] }, { p: [1, 2, 3], v: [1, NaN, 3] }, { p: [1, 2, 3], v: [59, 59, 59] }, { p: ['a', 2, 3], v: [1, 1, 1] }, { p: [1e6, 2, 3], v: [1, 1, 1] }]) assert.equal(readBall(m), null); assert.ok(readBall({ p: [1, 2, 3], v: [1, 2, 3] }));
  const from = { x: 0, y: 1.1, z: 0 }, dir = { x: 0, y: 0, z: 1 }, l = [{ pos: { x: 5, y: 0, z: 10 } }, { pos: { x: 0.4, y: 0, z: 20 } }, { pos: { x: 0, y: 0, z: -9 } }]; assert.equal(pickTarget(from, dir, l, 0.13), l[1]); assert.equal(pickTarget(from, dir, [l[2]], 0.3), null);
});
test('throwing: hits a friend and tells everybody; nothing in a race, nothing while cancelled', () => {
  const o = make(), f = friend('b', open.x, open.z + 12); o.friends = [f]; o.ray = { from: { x: open.x, y: f.p.pos.y + 1.1, z: open.z - 4 }, dir: { x: 0, y: 0, z: 1 } }; o.fun.rider.joints.haR.copy(o.player.pos).setY(o.player.pos.y + 1.6);
  spin(o, 0.6, true); assert.ok(o.fun.aiming && o.player.aim && o.fun.target); spin(o, 2); assert.ok(!o.player.aim); const kinds = o.told.map(([m]) => m.k); assert.deepEqual(kinds, ['sb', 'sh']); assert.equal(o.told[1][0].to, 'b'); assert.ok(f.rider.smack > 0);
  o.told.length = 0; o.no = 'ne tijekom utrke'; spin(o, 0.5, true); spin(o, 0.2); assert.equal(o.told.length, 0); assert.equal(o.msgs.filter((m) => m[0] === 'BEZ GRUDA').length, 1); o.no = ''; spin(o, 0.3, true); o.no = true; spin(o, 0.1, true); spin(o, 0.3); assert.equal(o.told.length, 0);
});
test('being hit: knocked down only when fast, never in a match, twice in a row or with snowballs off', () => {
  const real = Math.random; Math.random = () => 0.1;
  try {
    const go = (speed, over = {}) => { const o = make(over), f = friend('b', open.x, open.z - 10); o.friends = [f]; o.player.vel.set(0, 0, speed); let now = 1000; o.hit = (dt = 1000) => { now += dt; const { x, y, z } = f.p.pos; o.fun.hear(f, { k: 'sb', p: [x, y + 1.5, z], v: [0, 3, 20] }, now); o.fun.hear(f, { k: 'sh', to: 'me', v: [0, 20] }, now + 300); }; o.hit(); return o; };
    assert.equal(go(5).crash, 0); const fast = go(22); assert.equal(fast.crash, 1); assert.equal(fast.reason, 'Pogodila te gruda'); fast.player.mode = 'ground'; fast.hit(); assert.equal(fast.crash, 1, 'still shy');
    assert.equal(go(22, { soft: true }).crash, 0); const off = go(22, { open: false }); assert.equal(off.crash, 0); assert.equal(off.msgs.length, 0); assert.equal(go(22, { no: true }).msgs.length, 0);
    const o = make(), f = friend('b', open.x, open.z - 10); o.friends = [f]; for (const m of [{ k: 'sh', to: 'me', v: [0, 20] }, { k: 'sb' }, { k: 'sb', p: [0, 0, 0], v: [0, 0, 1] }, { k: 'cl' }, { k: 'sh', to: 'me' }]) o.fun.hear(f, m, 5000); assert.equal(o.msgs.length, 0, 'a hit without a throw'); o.fun.hear(null, { k: 'sb' }, 1);
    const b = new Body(); b.hurt({ reason: 'Pogodila te gruda', speed: 25 }); assert.equal(b.hp, b.max.hp - 3);
  } finally { Math.random = real; }
});
test('the crowd throws back a few times and then stops', () => {
  const o = make(), n = guy(); n.p.placeAt(open.x + 8, open.z); n.p.vel.set(0, 0, 0); o.people = [n]; o.fun.angry(n, { x: 1, y: 0, z: 0 }); assert.equal(o.fun.fights.length, 1); let balls = 0; const add = o.fun.balls.add.bind(o.fun.balls); o.fun.balls.add = (...a) => { balls++; return add(...a); }; spin(o, 14); assert.ok(balls >= 1 && balls <= 4, `${balls}`); assert.equal(o.fun.fights.length, 0); assert.ok(!n.p.aim); assert.equal(o.crash, 0);
});
test('gestures: every one gives finite numbers, ends by itself and travels to the others', () => {
  const base = { ph: 0.88, pz: 0, tp: 0.1, ty: 0, tr: 0, by: 0, hp: 0, hy: 0 }; assert.equal(COUNT, 6); for (const g of GESTURES.slice(1)) for (let t = 0; t < g.time; t += 0.1) for (const v of Object.values(g.pose(t, base))) assert.ok(Number.isFinite(v) && Math.abs(v) < 3, g.id);
  const p = new Player('ski'); p.placeAt(open.x, open.z); for (let n = 0; n <= COUNT; n++) for (const aim of [false, true]) for (const toast of [false, true]) { Object.assign(p, { gesture: n, aim, toast }); const s = unpack(JSON.parse(JSON.stringify(pack(p, 5)))); assert.deepEqual([s.gesture, s.aim, s.toast], [n, aim, toast]); assert.equal(s.sip, false); }
  const o = make(), near = guy(); near.p.placeAt(open.x + 3, open.z); near.p.vel.set(0, 0, 0); o.people = [near]; assert.equal(o.fun.show(1), ''); assert.equal(o.player.gesture, 1); spin(o, 2); assert.equal(near.p.gesture, 1); spin(o, 5); assert.equal(o.player.gesture, 0); assert.equal(near.p.gesture, 0);
  o.player.vel.set(0, 0, 9); assert.equal(o.fun.show(5), 'prvo stani'); assert.equal(o.fun.show(1), ''); o.player.mode = 'crash'; spin(o, 0.1); assert.equal(o.player.gesture, 0); assert.equal(o.fun.show(1), 'ne sad');
});
test('toasts: a drink first, both clink once, a bonus that ends, and guests answer', () => {
  const o = make({ room: { kind: 'pub' } }); o.fun.raise(); assert.ok(!o.player.toast); assert.equal(o.msgs[0][0], 'PRVO NARUČI PIĆE'); o.fun.poured(); assert.match(o.fun.hint, /^Q: /); o.body.stamina = 20; const g = { ...guy() }; g.p.pos.copy(o.player.pos).x += 1.5; o.guests = [g]; o.fun.raise(); assert.ok(o.player.toast); spin(o, UP + 0.2); assert.ok(!o.player.toast && !g.p.toast); assert.equal(o.body.stamina, 30); assert.equal(o.body.cheer ?? null, null); assert.equal(o.sips, 1);
  const a = make({ room: { kind: 'pub' } }), b = friend('b', open.x + 1.5, open.z); a.friends = [b]; b.p.toast = true; assert.match(a.fun.hint, /Nickb/); a.fun.raise(); spin(a, 1); a.fun.hear(b, { k: 'cl' }, 9); a.fun.hear(b, { k: 'cl' }, 10); assert.equal(a.cheers, 1); assert.equal(a.told.length, 1); assert.equal(a.body.cheer.pay, 1.05);
  spin(a, UP); a.fun.raise(); spin(a, UP + 0.1); assert.equal(a.body.cheer.pay, 1.05, 'the same friend again adds nothing'); for (let t = 0; t < CHEER + 1; t += 0.05) a.fun.update(0.05, false); assert.equal(a.body.cheer, null);
  const s = make({ room: { kind: 'shop' } }); s.fun.poured(); s.fun.raise(); assert.ok(!s.player.toast); const l = make({ room: { kind: 'pub' } }); l.fun.poured(); l.fun.raise(); l.room = null; spin(l, 0.1); assert.ok(!l.player.toast);
});
