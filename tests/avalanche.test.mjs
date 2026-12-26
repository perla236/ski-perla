// Avalanches: the slopes, the danger, escaping, being buried, the search and what friends hear.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PATHS, half, nearPath, onPath, spot } from '../js/avaline.js';
import { AIR, Avalanches, Slide, dangerAt, headAt, hearSlide, hearUnder } from '../js/avalanche.js';
import { areas, getTerrainHeight, offPiste, surfaceHeight, trees } from '../js/world.js';
import { Player } from '../js/physics.js';
import { AIRBAGS, byId } from '../js/catalog.js';
import { cleanProfile } from '../js/profile.js';

const V = (x, y, z) => ({ x, y, z, set(a, b, c) { this.x = a; this.y = b; this.z = c; } });
/** A player on a slope and everything the rules ask for. */
function world(over = {}) {
  const w = { t: 100000, told: [], said: [], paid: 0, money: 100, bag: '', friends: [], notes: [] }, player = { pos: V(0, 0, 0), mode: 'ground', speed: 10, yawRate: 0 };
  w.player = player; w.put = (p, s, x = 0) => { const q = spot(p, s, x); player.pos.set(q.x, surfaceHeight(q.x, q.z), q.z); };
  w.ava = new Avalanches({ player, net: { id: 'me', tell: (m) => w.told.push(m) }, now: () => w.t, calm: () => true, free: () => true, room: () => w.friends.length > 0, nick: () => 'Ja', message: (a) => w.said.push(a), say() {}, sound() {}, beep() { w.beeps = (w.beeps || 0) + 1; }, rumble() {}, gain: (p) => { w.paid += p.money; }, note: (n) => w.notes.push(n),
    airbag: () => w.bag, spend() { w.bag = 'empty'; }, refill(f) { if (w.money < f) return false; w.money -= f; w.bag = 'full'; return true; }, hurt() {}, crash() { player.mode = 'crash'; }, bury() {}, out() { player.mode = 'ground'; w.out = true; }, late() { player.mode = 'ground'; w.late = true; }, puff() {}, friends: () => w.friends, call: () => w.call || null, dugOut(id) { w.friends.find((f) => f.id === id).under = null; }, ...over });
  w.go = (s, each) => { for (let i = 0; i < s * 20 && !(each === 'held' && w.ava.held); i++) { w.t += 0.05; each?.call?.(); w.ava.update(0.05); } }; return w;
}
const loud = (n) => { for (let t = 5000; ; t += 240) if (dangerAt(areas.findIndex((a) => a.id === PATHS[n].area), t) >= 4) return t; };

test('two steep slopes on every mountain, away from the runs and without trees', () => {
  assert.equal(PATHS.length, areas.length * 2);
  for (const a of areas) assert.equal(PATHS.filter((p) => p.area === a.id).length, 2);
  for (const p of PATHS) {
    assert.ok(p.L > 300 && p.L < 600, p.name); const top = spot(p, 0), end = spot(p, p.L), fall = (getTerrainHeight(top.x, top.z) - getTerrainHeight(end.x, end.z)) / p.L; assert.ok(fall > 0.27, `${p.name} ${fall}`);
    for (let s = 0; s <= p.L; s += 20) { const q = spot(p, s); assert.ok(offPiste(q.x, q.z) > 25, p.name); const n = nearPath(q.x, q.z); assert.equal(n.p, p); assert.ok(Math.abs(n.s - s) < 3 && Math.abs(n.w) < 2); }
  }
  assert.equal(trees.filter((t) => onPath(t.x, t.z)).length, 0);
});
test('danger 1 to 5, the same for the whole room, high only now and then', () => {
  const c = [0, 0, 0, 0, 0, 0]; for (let i = 0; i < 4000; i++) { const l = dangerAt(i % 6, 1e6 + i * 240); assert.equal(l, dangerAt(i % 6, 1e6 + i * 240)); c[l]++; }
  assert.equal(c[0], 0); for (let l = 1; l < 6; l++) assert.ok(c[l] > 20, `${l}: ${c[l]}`); assert.ok(c[4] + c[5] < 1400 && c[5] < 400);
});
test('straight down or out to the side one escapes, standing still one does not', () => {
  const wrap = (a) => a - Math.PI * 2 * Math.round(a / Math.PI / 2); let caught = 0;
  for (const p of PATHS) for (const how of ['down', 'side', 'wait']) {
    const pl = new Player('ski'), s0 = p.L * 0.3, a = spot(p, s0 - 60); pl.placeAt(a.x, a.z); pl.yaw = a.yaw; pl.vel.set(Math.sin(a.yaw) * 9, 0, Math.cos(a.yaw) * 9); let slide = null, end = '';
    for (let t = 0; t < 60 && !end; t += 1 / 120) {
      const n = nearPath(pl.pos.x, pl.pos.z); if (!n || Math.abs(n.w) > half(p, n.s) + 3 || n.s > p.L - 2) { end = 'free'; break; } if (!slide && n.s >= s0) slide = new Slide(p.n, t, Math.round(Math.max(0, n.s - headAt(p, n.s))));
      if (slide && n.s - slide.front(t) < 0.5 && slide.speed(t) > 2.5) end = 'caught'; else if (slide && t > slide.t0 && !slide.live(t)) end = 'free';
      const late = slide && t - slide.t0 < 6 && how === 'wait', want = p.yaw[Math.min(p.L, Math.max(0, Math.round(n.s) + 12))] - n.w * 0.02 + (how === 'side' && slide && t - slide.t0 > 0.6 ? 0.9 + n.w * 0.02 : 0); pl.step(1 / 120, { steer: Math.max(-1, Math.min(1, wrap(want - pl.yaw) * 3)), fwd: pl.speed < 6 && !late, back: !!late, jump: false });
      if (pl.mode === 'crash') end = 'fell';
    }
    if (how === 'wait') caught += end === 'caught'; else assert.equal(end, 'free', `${p.name} ${how}`);
  }
  assert.ok(caught >= 10, `caught ${caught}`);
});
test('it warns before it breaks loose, and escaping pays once', () => {
  const w = world(), p = PATHS[0]; w.t = loud(0) + 100; w.put(p, 60); let warned = 0, broke = 0; w.go(40, () => { if (!warned && w.said.includes('WHUMPF!')) warned = w.t; if (!broke && w.ava.slides.size) { broke = w.t; w.put(p, 90, half(p, 90) + 12); } });
  assert.ok(warned && broke - warned > 1.2, `${warned} ${broke}`); assert.equal(w.said.filter((m) => m === 'POBJEGAO SI LAVINI!').length, 1); assert.ok(w.paid >= 100 && w.paid < 400); assert.equal(w.told.find((m) => m.k === 'av').n, 0); assert.deepEqual(w.notes, ['slides']);
  w.said.length = 0; w.put(p, 60); w.go(60); assert.ok(!w.said.includes('LAVINA!'), 'an empty slope stays quiet');
});
test('buried without an airbag: digging, a friend, or the patrol in the end', () => {
  const p = PATHS[2], sink = (w) => { w.put(p, 200); w.player.mode = 'crash'; w.ava.sink(w.player.pos.x, w.player.pos.z); };
  let w = world(); sink(w); assert.ok(w.ava.caught && w.told.at(-1).x); let n = 0; w.go(30, () => w.ava.under && w.ava.struggle({ jump: ++n % 6 < 3 })); assert.ok(w.out && !w.ava.under); assert.ok(w.told.some((m) => m.k === 'au' && m.x === undefined));
  w = world(); sink(w); w.go(AIR - 2); assert.ok(w.ava.under); w.go(4); assert.ok(w.late && !w.ava.under);
  w = world(); sink(w); const { x, z } = w.ava.under; w.ava.hear({ nick: 'Ana' }, { k: 'ad', to: 'me' }, { pos: { x: x + 500, z } }); assert.ok(w.ava.under, 'too far away'); w.ava.hear({ nick: 'Ana' }, { k: 'ad', to: 'me' }, { pos: { x: x + 1, z } }); assert.ok(w.out);
  w = world(); sink(w); w.ava.scent.dug = true; w.go(0.1); assert.ok(w.said.includes('PAS TE ISKOPAO!'));
});
test('the airbag opens once, keeps one on top and needs a new cartridge', () => {
  const w = world(), p = PATHS[4]; w.bag = 'full'; w.put(p, 80); assert.ok(!w.ava.canPull); w.ava.start(4, 60); w.player.mode = 'ground'; w.go(0.2); assert.ok(w.ava.canPull && /jastuk/.test(w.ava.hint)); assert.ok(w.ava.act()); assert.equal(w.bag, 'empty'); assert.ok(!w.ava.canPull);
  w.go(6, 'held'); assert.ok(w.ava.held); const body = { p: {}, old: {} }; for (const k of ['pelvis', 'head']) { body.p[k] = V(w.player.pos.x, w.player.pos.y + 0.5, w.player.pos.z); body.old[k] = { ...body.p[k] }; } const from = nearPath(body.p.pelvis.x, body.p.pelvis.z).s;
  for (let i = 0; i < 60 * 60 && w.ava.held; i++) { w.t += 1 / 60; for (const k in body.p) { const q = body.p[k], o = body.old[k], v = [q.x - o.x, q.y - o.y, q.z - o.z]; Object.assign(o, { x: q.x, y: q.y, z: q.z }); q.x += v[0]; q.y = Math.max(surfaceHeight(q.x + v[0], q.z + v[2]) + 0.1, q.y + v[1]); q.z += v[2]; } w.ava.push(body, 1 / 60); }
  assert.ok(!w.ava.held && !w.ava.under); const to = nearPath(body.p.pelvis.x, body.p.pelvis.z); assert.equal(to?.p, p); assert.ok(to.s > from + 60 && to.s < p.L + 8, `${from} ${to.s}`);
  w.ava.service(); assert.equal(w.bag, 'full'); assert.equal(w.money, 70); w.bag = 'empty'; w.money = 10; w.ava.service(); assert.equal(w.bag, 'empty');
});
test('without one the snow ends up on top of you', () => {
  const w = world(), p = PATHS[0]; w.put(p, 80); w.ava.start(0, 60); w.go(8, 'held'); assert.ok(w.ava.held); const c = V(w.player.pos.x, w.player.pos.y, w.player.pos.z), body = { p: { pelvis: c }, old: { pelvis: { ...c } } };
  for (let i = 0; i < 60 * 60 && w.ava.held; i++) { w.t += 1 / 60; const o = body.old.pelvis, v = [c.x - o.x, c.z - o.z]; Object.assign(o, { x: c.x, y: c.y, z: c.z }); c.x += v[0]; c.z += v[1]; c.y = surfaceHeight(c.x, c.z) + 0.1; w.ava.push(body, 1 / 60); } assert.ok(w.ava.under);
});
test('the transceiver leads to somebody under the snow, and digging takes a moment', () => {
  const p = PATHS[6]; let q; for (let t = 1000; !q?.npc; t += 700) q = new Slide(6, t, 40); const w = world(); w.t = q.t0 + q.end - 1; w.ava.slides.set(6, q); w.player.speed = 0; w.player.pos.set(q.npc.x + 50, surfaceHeight(q.npc.x + 50, q.npc.z), q.npc.z); w.go(3);
  assert.ok(w.said.includes('NETKO JE ZATRPAN!')); const far = w.beeps; assert.ok(far > 1 && Math.abs(w.ava.near.d - 50) < 1); assert.ok(!w.ava.canDig); w.player.pos.set(q.npc.x + 1, surfaceHeight(q.npc.x + 1, q.npc.z), q.npc.z); w.beeps = 0; w.go(3); assert.ok(w.beeps > far * 3); assert.equal(w.ava.hint, 'E: kopaj');
  assert.ok(w.ava.act()); w.go(2); assert.ok(!q.npc.found); w.go(2); assert.ok(q.npc.found); assert.equal(w.paid, 150); assert.equal(w.told.at(-1).k, 'an'); w.go(2); assert.equal(w.ava.near, null);
  const f = { id: 'b', nick: 'Iva', pos: w.player.pos, under: { x: w.player.pos.x, z: w.player.pos.z } }; w.friends = [f]; w.go(0.1); assert.ok(w.ava.act()); w.go(4); assert.deepEqual(w.told.at(-1), { k: 'ad', to: 'b' }); assert.equal(f.under, null);
  const call = { buried: true, x: w.player.pos.x, z: w.player.pos.z }; w.call = call; w.go(0.1); w.ava.act(); w.go(4); assert.ok(call.dug && call.mine);
});
test('everybody in the room sees the same avalanche, and nonsense is thrown away', () => {
  const a = world(), b = world(); a.t = b.t = 200000.04; a.put(PATHS[8], 100); a.ava.start(8, 77.4); const m = JSON.parse(JSON.stringify(a.told[0])); b.ava.hear({ nick: 'Ja' }, m); const s = a.ava.slides.get(8), q = b.ava.slides.get(8);
  for (const t of [1, 7, 20]) assert.equal(s.front(s.t0 + t), q.front(q.t0 + t)); assert.equal(s.npc?.x, q.npc?.x); const late = []; a.ava.net.tell = (x, only) => late.push([x.k, only]); a.ava.tell('c'); assert.deepEqual(late[0], ['av', 'c']);
  for (const bad of [{ n: 99, t: 200000, s: 5 }, { n: 1.5, t: 200000, s: 5 }, { n: 1, t: 200500, s: 5 }, { n: 1, t: 'x', s: 5 }, { n: 1, t: 200000, s: 5000 }, { n: 1, t: 200000 }]) assert.equal(hearSlide(bad, 200000), null);
  assert.equal(hearUnder({}), null); assert.equal(hearUnder({ x: 1e9, z: 0 }), undefined); assert.equal(hearUnder({ x: 'a', z: 1 }), undefined); const o = spot(PATHS[3], 90); assert.deepEqual(hearUnder({ x: o.x, z: o.z }), { x: o.x, z: o.z });
});
test('the front always comes to rest', () => { for (const p of PATHS) for (const s of [0, p.up / 2, p.up]) { const q = new Slide(p.n, 0, Math.round(s)); assert.ok(q.end > 8 && q.end < 60, `${p.name} ${q.end}`); assert.ok(q.table.stop > p.L * 0.8 && q.table.stop <= p.L); } });
test('backpacks with an airbag, one of them cheap, and the used cartridge is kept', () => {
  for (const id of AIRBAGS) assert.equal(byId[id].slot, 'pack'); assert.ok(byId['pack-ava'].price < 500 && byId['pack-ava'].level <= 2); assert.equal(cleanProfile({ nick: 'A', bagUsed: true }).bagUsed, true); assert.equal(cleanProfile({ nick: 'A', bagUsed: 'x' }).bagUsed, false);
});
test('the patrol has calls for buried skiers without a dog too', async () => {
  const { Rescue } = await import('../js/rescue.js'), said = [], r = new Rescue({ player: { pos: V(0, 0, 0) }, guide: { set(g) { this.goal = g; } }, net: { tell() {} }, message: (a, b) => said.push(a, b), say() {}, sound() {}, beacon: true }), c = { ...spot(PATHS[0], 50), d: 300, drain: 1, run: { name: 'STAZA' } };
  r.call = c; r.bury(c); assert.ok(c.buried && /uređajem/.test(said[1])); c.dug = c.mine = true; r.unearth(c); assert.ok(!c.buried && said.includes('ISKOPAN!'));
});
