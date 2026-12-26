// Wild animals and the camera: where they live, what frightens them, how the room agrees, and what a picture is worth.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FLIGHTS, LEAVE, PACKS, SHIFT, WAYS, Wildlife, flee, gone, noise, packOf, pathFrom, running, suits, wants } from '../js/wildlife.js';
import { Album, NEW, Photo, WIDE, advice, project, rate } from '../js/photo.js';
import { KINDS, PRIZES, STARS, album, cleanWild, due, starsOf, worth } from '../js/wildsave.js';
import { areaAt, contact, offPiste, surfaceHeight, treeline } from '../js/world.js';
import { byId } from '../js/catalog.js';
import { cleanProfile } from '../js/profile.js';

const BASE = 3000 * SHIFT, calmWind = { dir: 0, power: 0 };
function world(over = {}) {
  const w = { t: BASE + 60, told: [], said: [], heard: [] }, player = { pos: { x: 0, y: 0, z: 0 }, speed: 0, onFoot: true, mode: 'walk', yaw: 0 }; w.player = player;
  w.wild = new Wildlife({ player, net: { tell: (m, to) => w.told.push(to ? { ...m, to } : m) }, now: () => w.t, on: () => true, sneak: () => !!w.sneak, dog: () => null, craft: () => '', say: (t) => w.said.push(t), heard: (...a) => w.heard.push(a), puff() {}, ...over });
  w.go = (s, each) => { for (let i = 0; i < s * 20; i++) { w.t += 0.05; w.wild.update(0.05); if (each?.() === false) return; } }; w.near = (p, d = 60) => { player.pos.x = p.x; player.pos.z = p.z - d; player.pos.y = surfaceHeight(player.pos.x, player.pos.z); };
  w.load = () => { while (w.wild.n < 0 || w.wild.todo.length) w.wild.update(0.01); return [...w.wild.packs.values()].filter(Boolean); }; return w;
}
const herd = (w, kinds) => w.load().find((p) => kinds.includes(p.kind));

test('herds stand away from people, where their kind lives, and the same for everybody', () => {
  const kinds = new Set(); let rare = 0;
  for (let n = 3000; n < 3012; n++) for (let i = 0; i < PACKS; i++) {
    const p = packOf(n, i); if (!p) continue; assert.deepEqual(p, packOf(n, i)); kinds.add(p.kind); if (['ris', 'bijeli'].includes(p.kind)) rare++; const way = WAYS[p.kind];
    assert.ok(offPiste(p.x, p.z) > 36, p.kind); assert.equal(areaAt(p.x, p.z).id, p.area); assert.ok(suits(way.home, p.x, p.z), p.kind); assert.ok(p.count >= way.n[0] && p.count <= way.n[1]);
    if (p.kind !== 'bijeli') assert.ok(way.when[n % 3] > 0, `${p.kind} ${n % 3}`); if (way.home === 'high') assert.ok(treeline(p.x, p.z) <= 0.25);
  }
  assert.ok(kinds.size >= 9, [...kinds].join()); assert.ok(rare < 25);
});
test('walking slowly gets one closer than running, skis or an engine; the wind matters', () => {
  const o = { mode: 'walk', onFoot: true, speed: 1.4, sneak: true, craft: '', wind: calmWind, snow: 0, dog: false }, sneak = noise(o, 0, 1), walk = noise({ ...o, sneak: false, speed: 3.6 }, 0, 1), run = noise({ ...o, sneak: false, speed: 6.5 }, 0, 1), ski = noise({ ...o, onFoot: false, mode: 'ground', speed: 15 }, 0, 1), sled = noise({ ...o, craft: 'sled', speed: 15 }, 0, 1);
  assert.ok(noise({ ...o, speed: 0 }, 0, 1) < sneak && sneak < walk && walk < run && run < ski && ski < sled); const wind = { dir: 0, power: 0.5 }; assert.ok(noise({ ...o, wind }, 0, 1) > noise({ ...o, wind }, 0, -1) * 1.8); assert.ok(noise({ ...o, snow: 1 }, 0, 1) < sneak);
});
test('a herd notices, looks up and runs from a runner, but lets a quiet one near', () => {
  const w = world(), p = herd(w, ['srna', 'jelen', 'divokoza']); w.near(p, 62); w.player.speed = 0; w.go(4); assert.equal(p.flights, 0); assert.ok(p.shown && p.members.every((m) => Math.hypot(m.x - p.x, m.z - p.z) < p.way.r + 3));
  const first = p.first; w.player.pos.x = first.x; w.player.pos.z = first.z - 14; w.player.speed = 6.5; let alert = false; w.go(6, () => { if (p.fear > 0.35 && p.members.some((m) => m.pose === 'alert')) alert = true; return p.flights === 0; });
  assert.ok(alert); assert.equal(p.flights, 1); assert.ok(running(p, w.t)); assert.equal(w.told.filter((m) => m.k === 'wl').length, 1); const was = { ...p.first }; w.go(3); assert.ok(p.members.every((m) => m.speed > 5)); assert.ok(Math.hypot(p.first.x - w.player.pos.x, p.first.z - w.player.pos.z) > 30 || Math.hypot(p.first.x - was.x, p.first.z - was.z) > 20);
});
test('after three flights they are gone until the next shift', () => { const p = packOf(3000, 0); for (let i = 0; i < FLIGHTS; i++) { assert.ok(!gone(p, BASE + i * 60)); flee(p, p.x, p.z, 1, BASE + i * 60); } assert.ok(gone(p, BASE + 500)); });
test('they run around trees and stay in the world', () => {
  let hits = 0, all = 0; for (let i = 0; i < 20; i++) { const p = packOf(3000, i); if (!p) continue; for (const yaw of [0, 2, 4]) for (const q of pathFrom(p.x, p.z, yaw, i, 150).slice(1)) { all++; if (contact(q.x, surfaceHeight(q.x, q.z) + 0.6, q.z, 0.4)) hits++; } } assert.ok(hits < all * 0.01, `${hits} of ${all}`);
});
test('two players see the same flight, also one who comes later', () => {
  const a = world(), b = world(), p = herd(a, ['srna', 'jelen', 'zec', 'lisica']); b.load(); a.near(p); b.near(p, 90); a.go(1); a.wild.spook(p, 0.7); const m = a.told.at(-1); b.t = a.t + 0.2; b.wild.hear('x', m); const q = b.wild.packs.get(p.i); assert.deepEqual(q.run.path, p.run.path); assert.equal(q.flights, 1);
  a.t = b.t; const A = wants(p, 1 % p.count, a.t), B = { ...wants(q, 1 % q.count, b.t) }; assert.deepEqual({ ...A }, B); b.wild.hear('x', m); assert.equal(q.flights, 1);
  a.wild.tell('late'); const letter = a.told.filter((l) => l.to === 'late'); assert.equal(letter.length, 1); const c = world(); c.t = a.t; c.wild.hear('x', JSON.parse(JSON.stringify(letter[0]))); c.load(); assert.equal(c.wild.packs.get(p.i).flights, 1);
});
test('nonsense from the network is ignored', () => {
  const w = world(), p = w.load()[0], ok = { k: 'wl', n: p.n, i: p.i, c: 1, t: w.t, p: [p.x, p.z, 1] };
  for (const bad of [{ i: 99 }, { i: 1.5 }, { c: 0 }, { c: 9 }, { t: NaN }, { t: w.t + 90 }, { p: [1, 2] }, { p: [p.x + 5000, p.z, 0] }, { p: ['a', 1, 2] }, { n: 1 }]) w.wild.hear('x', { ...ok, ...bad }); assert.equal(p.flights, 0); assert.ok(!p.run); w.wild.hear('x', ok); assert.equal(p.flights, 1);
});
test('before the hours change they walk away by themselves, then others come', () => {
  const w = world(), p = herd(w, ['srna', 'jelen', 'divokoza', 'zec']); w.near(p, 95); w.t = BASE + SHIFT - LEAVE - 1; w.go(2); assert.ok(p.run && !w.told.length); const x = p.run.x; w.go(LEAVE - 3); assert.equal(p.run.x, x); w.go(4); assert.equal(w.wild.n, 3001);
});
test('where things fall in the picture', () => {
  const eye = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, fov: 40, aspect: 1.5 }, mid = project(eye, 0, 0, 10); assert.ok(Math.abs(mid.x) < 1e-9 && Math.abs(mid.y) < 1e-9 && mid.d === 10); assert.ok(project(eye, -2, 0, 10).x > 0, 'what is on the right is on the right'); assert.ok(project(eye, 0, 2, 10).y > 0); assert.equal(project(eye, 0, 0, -5), null);
  const left = project({ ...eye, yaw: Math.PI / 2 }, 10, 0, 0); assert.ok(Math.abs(left.x) < 1e-9);
});
test('closer, better placed and livelier pictures are worth more', () => {
  const y = 4000, eye = { x: 0, y: y + 1.4, z: 0, yaw: 0, pitch: -0.04, fov: 6, aspect: 1.6 }, a = { kind: 'srna', x: 0, y, z: 28, yaw: 1.5, pose: 'graze', look: 0, size: 1.05, more: 0 }, good = rate(eye, a, 12), wide = rate({ ...eye, fov: WIDE }, a, 12), special = rate(eye, { ...a, pose: 'special', special: true }, 12), edge = rate({ ...eye, yaw: 0.065 }, a, 12), dawn = rate(eye, { ...a, pose: 'special', special: true, more: 2 }, 7);
  assert.ok(good.points > 45, JSON.stringify(good)); assert.ok(starsOf(wide.points) === 0 && advice(wide)); assert.ok(special.points > good.points); assert.ok(!edge || edge.points < good.points); assert.equal(starsOf(dawn.points), 5, JSON.stringify(dawn)); assert.equal(rate({ ...eye, yaw: 2 }, a, 12), null);
});
test('a picture pays once, better ones pay the rest, and the album remembers the best', () => {
  const paid = [], won = [], profile = cleanProfile({}), pack = { i: 4 }, wild = { near: [], n: 7, order: 'lisica', alert: null, fear: 0 }, told = []; let now = 100;
  const photo = new Photo({ player: { yaw: 0, onFoot: true, speed: 0, pos: {} }, profile, wild, net: { tell: (m) => told.push(m) }, now: () => now, can: () => '', yeti: () => null, snow: () => 0, save() {}, gain: (p) => paid.push(p.money), won: (i) => won.push(i), message() {}, say() {}, click() {}, changed() {}, shot() {} });
  assert.equal(photo.take(), null); photo.show(true); const snap = (kind, points, key = '4') => { photo.wait = 0; photo.best = () => ({ points, a: { kind, key, pack }, free: 1, fill: 0.5, inside: 3, parts: { pose: 20, place: 12 } }); return photo.take(); };
  const a = snap('srna', 40); assert.equal(a.stars, 2); assert.equal(a.pay, worth('srna', 2) + NEW); assert.equal(photo.take(), null, 'the shutter needs a moment'); const b = snap('srna', 40); assert.equal(b.pay, 0); const c = snap('srna', 85); assert.equal(c.pay, worth('srna', 5) - worth('srna', 2)); assert.equal(profile.wild.best.srna, 85); snap('srna', 50); assert.equal(profile.wild.best.srna, 85);
  const o = snap('lisica', 60, '5'); assert.ok(o.order); assert.equal(o.pay, NEW + worth('lisica', 3) * 2 + 50); assert.ok(!snap('lisica', 90, '6').order); for (const k of ['jelen', 'zec', 'sova']) snap(k, 40, k); assert.deepEqual(won, ['helmet-divljina']); assert.ok(told.some((m) => m.k === 'wp' && m.r === 5)); assert.equal(snap('srna', 3).stars, 0);
});
test('zoom has limits and the closer it is the finer it turns', () => { const p = new Photo({ player: { yaw: 0 }, wild: {}, can: () => '', changed() {}, message() {} }); p.show(true); p.turn(100, 0); const far = -p.yaw; p.zoom(0.001); p.yaw = 0; p.turn(100, 0); assert.ok(-p.yaw < far / 5); assert.ok(p.power > 8); p.zoom(1e6); assert.equal(p.fov, WIDE); });
test('what is saved is checked, prizes exist and are not for sale', () => {
  assert.deepEqual(cleanWild(null), { best: {}, shots: 0, paid: { n: -1, by: {} }, order: -1 }); const c = cleanWild({ best: { srna: 500, zec: 3, lav: 90, ris: '9' }, shots: -4, paid: { n: 5, by: { 3: 60, x: 9, 4: -1 } }, order: 5 }); assert.deepEqual(c, { best: { srna: 100 }, shots: 0, paid: { n: 5, by: { 3: 60 } }, order: 5 }); assert.deepEqual(cleanWild(JSON.parse(JSON.stringify(c))), c);
  for (const [, , items] of PRIZES) for (const i of items) assert.ok(byId[i]?.prize, i); const full = album({ best: Object.fromEntries(KINDS.map((k) => [k.id, STARS[3]])) }); assert.equal(due({ kinds: 0, good: 0 }, full).length, 3); assert.equal(cleanProfile({ wild: { best: { ris: 70 } } }).wild.best.ris, 70);
});
test('pictures are kept on this computer, one of each', () => {
  const store = { m: {}, getItem(k) { return this.m[k] ?? null; }, setItem(k, v) { this.m[k] = v; } }, a = new Album(() => 'k', store), url = 'data:image/jpeg;base64,AAAA'; a.put('srna', url); assert.equal(new Album(() => 'k', store).get('srna'), url); store.m.k = JSON.stringify({ srna: 'javascript:1', x: url }); assert.equal(new Album(() => 'k', store).get('srna'), null); store.m.k = '{'; assert.equal(new Album(() => 'k', store).get('srna'), null);
});
