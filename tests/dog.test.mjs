import test from 'node:test';
import assert from 'node:assert/strict';
import { ADOPT, GROUPS, adopt, cleanDog, cleanGuestDog, dogMessage, dogName, dressDog, newDog } from '../js/dogsave.js';
import { DogWork, FAR, Hound, hearOrder } from '../js/dog.js';
import { COAT_NAMES, DogModel, skinOf } from '../js/dogmodel.js';
import { cleanProfile } from '../js/profile.js';
import { cleanGuestHome, homeMessage, newHome } from '../js/homesave.js';
import { roomOf } from '../js/rooms.js';
import { Homes, plotOf } from '../js/homes.js';
import { bells, caves } from '../js/secrets.js';
import { WORLD, contact, surfaceHeight } from '../js/world.js';

const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const person = (x, z) => ({ pos: { x, y: surfaceHeight(x, z), z }, vel: { x: 0, z: 0 }, yaw: 0, away: false, seat: null, home: null });
const open = (() => { for (let z = 600; z < 1500; z += 10) for (let x = -150; x < 150; x += 10) { let ok = true; for (let a = -40; a <= 40 && ok; a += 8) for (let b = -40; b <= 40 && ok; b += 8) ok = !contact(x + a, surfaceHeight(x + a, z + b) + 0.4, z + b, 1); if (ok) return { x, z }; } return null; })();

test('adopting needs a cabin and money, clothes are bought once', () => {
  const p = { home: null, dog: null, money: 5000 }; assert.ok(adopt(p)); assert.equal(p.money, 5000); p.home = newHome('kronplatz'); assert.equal(adopt(p), ''); assert.equal(p.money, 5000 - ADOPT); assert.ok(adopt(p));
  const price = GROUPS.wear.list.vest.price; assert.equal(dressDog(p, 'wear', 'vest'), ''); assert.equal(p.money, 5000 - ADOPT - price); dressDog(p, 'wear', 'none'); dressDog(p, 'wear', 'vest'); assert.equal(p.money, 5000 - ADOPT - price); p.money = 0; assert.ok(dressDog(p, 'wear', 'santa')); assert.equal(p.dog.wear, 'vest');
});
test('a dog survives saving, and nonsense does not', () => {
  const d = { ...newDog(), name: 'Medo', finds: 3 }, home = newHome('kronplatz'); assert.equal(cleanDog(JSON.parse(JSON.stringify(d))).name, 'Medo'); assert.equal(cleanDog({ ...d, coat: 'x' }).coat, 'classic'); assert.ok(dogName('a'.repeat(50)).length <= 12);
  assert.equal(cleanProfile({ home, dog: d }).dog.finds, 3); assert.equal(cleanProfile({ dog: d }).dog, null);
  const seen = cleanGuestHome(JSON.parse(JSON.stringify(homeMessage(home, 0, [], d))).h); assert.equal(seen.dog.name, 'Medo'); assert.ok(!cleanGuestHome(homeMessage(home, 0, []).h).dog); assert.ok(!cleanGuestDog({ n: 5 })?.bad); assert.equal(typeof dogMessage(d), 'object');
});
test('orders from others are checked', () => { assert.equal(hearOrder({ o: 0 }), null); for (const m of [{ o: 'x', x: 0, z: 0 }, { o: 'dig', x: NaN, z: 0 }, { o: 'dig', x: 1e6, z: 0 }, {}]) assert.equal(hearOrder(m), undefined); assert.deepEqual(hearOrder({ o: 'warm', x: 1, z: 2 }), { k: 'warm', x: 1, z: 2 }); });
test('he keeps up, sits beside who stands, and comes back from far away', () => {
  const o = person(open.x, open.z), h = new Hound(), run = (s) => { for (let i = 0; i < s * 60; i++) { o.pos.x += o.vel.x / 60; o.pos.z += o.vel.z / 60; o.pos.y = surfaceHeight(o.pos.x, o.pos.z); h.update(1 / 60, o); assert.ok(Number.isFinite(h.pos.x + h.pos.y + h.yaw)); } };
  run(8); assert.equal(h.pose, 'sit'); assert.ok(far(h.pos, o.pos) < 2.6 && far(h.pos, o.pos) > 0.8, 'near ' + far(h.pos, o.pos)); run(20); assert.equal(h.pose, 'lie');
  o.vel.z = 12; run(4); assert.ok(far(h.pos, o.pos) < 9, 'behind ' + far(h.pos, o.pos)); o.vel.z = 34; run(9); assert.ok(far(h.pos, o.pos) < FAR + 2); o.vel.z = 0; run(9); assert.ok(far(h.pos, o.pos) < 3);
  o.pos.x -= 300; run(9); assert.ok(far(h.pos, o.pos) < 3); assert.ok(Math.abs(h.pos.y - surfaceHeight(h.pos.x, h.pos.z)) < 0.1);
});
test('he runs round things and reaches everybody he is sent to', () => {
  let n = 0; for (let i = 0; i < 24; i++) { const x = -400 + (i * 137) % 800, z = 500 + (i * 211) % 900, o = person(x, z), a = i * 1.7, to = { x: x + Math.sin(a) * 70, z: z + Math.cos(a) * 70 }; if (contact(to.x, surfaceHeight(to.x, to.z) + 0.4, to.z, 1.2)) continue; const h = new Hound(); h.tell({ k: 'dig', ...to }); for (let k = 0; k < 60 * 20 && h.there < 3; k++) { h.tell({ k: 'dig', ...to }); h.update(1 / 60, o); } assert.ok(h.there >= 3 && far(h.pos, to) < 1.7, `${i} ${far(h.pos, to)}`); n++; } assert.ok(n > 10);
});
const works = (over = {}) => {
  const said = [], told = [], b = bells.find((q) => !q.air), x = Math.min(WORLD.halfW - 30, b.x + 50), pos = { x, y: surfaceHeight(x, b.z), z: b.z }, secrets = { bells: [0, 0, 0, 0, 0, 0], caves: 0, chests: 0 }, home = newHome('kronplatz');
  const w = new DogWork({ player: { pos, vel: { x: 0, z: 0 }, yaw: 0, speed: 0, mode: 'ground' }, body: { hp: 50, stamina: 50, max: { hp: 100, stamina: 100 } }, profile: { home, dog: newDog(), secrets }, net: { tell: (m) => told.push(m) }, bells, caves, busy: () => false, rescue: () => null, message: (t) => said.push(t), say: (t) => said.push(t), bark() {}, gain() {}, save() {}, kneel() {}, how: () => '', ...over });
  return { w, said, told, b, pos, secrets, step(s) { for (let i = 0; i < s * 30; i++) w.update(1 / 30, { ...person(pos.x, pos.z), pos }); } };
};
test('told to search he leads to a bell, waits, and is praised when it is mine', () => {
  const t = works(); t.step(2); t.w.search(); assert.equal(t.w.target?.kind, 'bell'); assert.equal(t.w.target.id, `b${t.b.a}.${t.b.i}`); t.step(1); assert.ok(t.told.some((m) => m.o === 'seek')); t.step(25); assert.ok(far(t.w.hound.pos, t.pos) < 40, 'does not run off'); t.pos.x = t.b.x + 6; t.pos.y = surfaceHeight(t.pos.x, t.pos.z); t.step(8); assert.equal(t.w.hound.pose, 'dig');
  t.secrets.bells[t.b.a] |= 1 << t.b.i; t.step(0.2); assert.equal(t.w.target, null); assert.equal(t.w.dog.finds, 1); assert.equal(t.told.at(-1).o, 0);
});
test('stroking and the barrel', () => { const t = works(); t.step(6); assert.match(t.w.hint, /bačvice/); assert.ok(t.w.stroke()); assert.equal(t.w.body.hp, 85); assert.equal(t.w.stroke(), false); t.step(4); assert.match(t.w.hint, /pomazi/); assert.ok(t.w.stroke()); assert.equal(t.w.body.stamina, 70); });
test('a patient is kept warm, one under the snow is dug out', () => {
  let call = null; const t = works({ rescue: () => call }); t.step(1); call = { stage: 'go', x: t.pos.x + 300, z: t.pos.z + 60, yaw: 0 }; if (contact(call.x, surfaceHeight(call.x, call.z) + 0.4, call.z, 2)) call.z += 6; t.step(50); assert.ok(call.warm);
  call = { stage: 'go', buried: true, x: t.pos.x + 20, z: t.pos.z + 5, yaw: 0, area: { x: t.pos.x + 500, z: t.pos.z } }; t.step(3); assert.ok(!call.dug); call.area = { x: t.pos.x + 30, z: t.pos.z }; t.step(25); assert.ok(call.dug);
});
test('every coat is one mesh of a sane size and every pose stays finite', () => {
  for (const c of COAT_NAMES) { const g = skinOf(c); assert.ok(g.attributes.position.count / 3 < 40000); assert.equal(skinOf(c), g); }
  const m = new DogModel(); for (const wear of Object.keys(GROUPS.wear.list)) for (const neck of Object.keys(GROUPS.neck.list)) m.dress({ coat: 'classic', neck, wear }); for (const pose of ['go', 'sit', 'pet', 'lie', 'sleep', 'dig', 'sniff']) for (let i = 0; i < 40; i++) m.update(0.05, { pose, speed: pose === 'go' ? i / 3 : 0, turn: 0.5, look: 0.3 });
  m.root.updateMatrixWorld(true); m.root.traverse((o) => assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
});
test('at home there is a basket, and only with a dog', () => { const home = newHome('kronplatz'), homes = new Homes({ profile: { home }, net: { id: 'x' } }), stop = (dog) => homes.stop(plotOf('kronplatz'), { id: 'x', nick: 'x', mine: true, home, cups: [], medals: [], dog }); assert.ok(roomOf(stop(newDog())).spots.some((s) => s.what === 'dog')); assert.ok(!roomOf(stop(null)).spots.some((s) => s.what === 'dog')); });
