// Secrets of the mountains: everything can be reached, counts once, survives a damaged save and a lying friend.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as W from '../js/world.js';
import { AREAS, BELLS, FULL, NEEDS, PAY, PRIZES, cleanSecrets, due, tally } from '../js/secretsave.js';
import { SLOT, STAY, RUN, Secrets, bells, caveAt, caves, hauntAt, hintOf, jumps, strollAt, tracksOf } from '../js/secrets.js';
import { layoutOf, CAVE } from '../js/caves.js';
import { roomOf, keepInside, spotAt } from '../js/rooms.js';
import { Player, wrapAngle } from '../js/physics.js';
import { byId } from '../js/catalog.js';
import { stops } from '../js/places.js';
import { Fun } from '../js/fun.js';

const H = W.getTerrainHeight, flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), noise = {};
function hunt(more = {}) {
  const log = [], got = [], sent = [], profile = { secrets: cleanSecrets(), money: 0, xp: 0 }, player = { mode: 'walk', onFoot: true, inside: null, speed: 0, pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 } }; let now = 1e6 * SLOT + 60;
  const s = new Secrets({ player, profile, net: { tell: (m) => sent.push(m) }, now: () => now, busy: () => false, save() {}, gain: (p) => { profile.money += p.money; }, won: (id) => got.push(id), news: (...a) => log.push(a), message: (...a) => log.push(a), say: (t) => log.push([t]), sound() {}, ring: (v) => { noise.last = v; }, burst() {}, changed() {}, ...more });
  return { s, player, profile, log, got, sent, at(o, y = H(o.x, o.z)) { Object.assign(player.pos, { x: o.x, y, z: o.z }); }, clock: (t) => { now = t; }, get now() { return now; } };
}

test('six of everything, each on its own mountain, apart from the runs, lifts and doors', () => {
  assert.equal(bells.length, AREAS.length * BELLS); assert.equal(caves.length, 6); assert.equal(jumps.length, 6);
  for (const o of [...bells, ...caves, ...jumps]) assert.equal(W.areaAt(o.x, o.z).id, o.area, JSON.stringify([o.x, o.z]));
  for (const [i, b] of bells.entries()) { assert.ok(W.offPiste(b.x, b.z) > 0, 'bell ' + i); if (!b.air) { assert.equal(W.contact(b.x, H(b.x, b.z) + 0.6, b.z, 1), null, 'bell in a tree ' + i); assert.ok(stops.every((s) => flat(s, b) > 15)); } }
  for (const c of caves) { assert.equal(W.contact(c.x, c.y + 0.4, c.z, 0.5), null, c.name); assert.equal(caveAt(c.x, c.z), c); assert.ok(W.contact(c.mouth.x - Math.sin(c.yaw) * 1.5, c.mouth.y + 1, c.mouth.z - Math.cos(c.yaw) * 1.5, 0.4), 'solid rock behind the mouth'); }
  for (const o of [...bells, ...caves, ...jumps]) assert.match(hintOf(o), /^\d+ m \S+ od staze /);
});
test('legendary jumps: over the obstacle and safely down from any run-in, with skis and a board', () => {
  for (const { f, need, name } of jumps) for (const style of ['ski', 'board']) for (const back of [90, 60]) {
    const p = new Player(style), a = f.toWorld(-back, 0); p.placeAt(a.x, a.z); p.yaw = Math.atan2(f.dx, f.dz); let took = false, far = 0, bell = 99;
    for (let t = 0; t < 25 * 120 && !far; t++) { const l = f.local(p.pos.x, p.pos.z), g = f.toWorld(l.s + 14, 0), b = bells.find((b) => b.air && flat(b, f) < 40); p.step(1 / 120, { steer: p.mode === 'ground' ? Math.max(-1, Math.min(1, wrapAngle(Math.atan2(g.x - p.pos.x, g.z - p.pos.z) - p.yaw) * 3)) : 0, fwd: !took, back: false, jump: false });
      if (l.s > f.L - 1 && p.mode === 'air') took = true; if (took) bell = Math.min(bell, Math.hypot(b.x - p.pos.x, b.y - p.pos.y - 0.9, b.z - p.pos.z)); assert.notEqual(p.mode, 'crash', `${name} ${style} ${back} at ${l.s.toFixed(0)}`); if (took && p.mode === 'ground') far = l.s - f.L; if (took) p.events.length = 0; }
    assert.ok(far > 20, `${name} ${style} ${back}: ${far}`); if (back === 90 || style === 'ski') assert.ok(far >= need - (back === 60 ? 4 : 0) || back === 60, `${name} ${style} ${back}: ${far.toFixed(0)} of ${need}`); assert.ok(bell < 4.2, `${name}: bell ${bell.toFixed(1)} away`);
  }
});
test('bells: heard louder when near, taken once, all of a mountain and prizes', () => {
  const g = hunt(), b = bells[0]; g.at({ x: b.x + 60, z: b.z }); g.s.update(0.1); const quiet = noise.last; g.at({ x: b.x + 8, z: b.z }); g.s.wait = 0; g.s.update(0.1); assert.ok(noise.last > quiet);
  for (const o of bells) { g.at(o, o.y - 0.9); g.s.update(0.1); g.s.update(0.1); } const t = tally(g.profile.secrets); assert.equal(t.bells, 36);
  assert.ok(g.profile.money >= 36 * PAY.bell.money + 6 * PAY.set.money); assert.deepEqual(g.got, ['goggles-zvono', 'helmet-zvono']); assert.ok(g.sent.some((m) => m.k === 'se' && m.w === 'b'));
});
test('caves: found, entered, one chest each, and its map shows the bells', () => {
  for (const c of caves) {
    const g = hunt(); g.at(c); g.s.update(0.1); assert.equal(g.profile.secrets.caves, 1 << c.n); assert.equal(g.s.places().filter((p) => p.kind === 'bell').length, 0); assert.ok(g.s.open(c.n)); assert.ok(!g.s.open(c.n)); assert.equal(g.s.places().filter((p) => p.kind === 'bell').length, BELLS);
    const r = roomOf({ ...c, open: false }), { items, spots } = layoutOf(c.theme); assert.equal(r.kind, 'cave'); assert.ok(items.every((o) => Math.abs(o.x) < CAVE[0] / 2 && Math.abs(o.z) < CAVE[1] / 2 && Number.isFinite(o.yaw)));
    // One can walk from the way in to the chest and to every other spot.
    const cell = 0.25, open = (x, z) => { const p = { x: r.x + x, z: r.z + z }; keepInside(r, p); return Math.hypot(p.x - r.x - x, p.z - r.z - z) < 0.01; }, seen = new Set(), line = [[0, Math.round(r.enter.z / cell)]]; while (line.length) { const [i, j] = line.pop(), k = i + ',' + j; if (seen.has(k) || !open(i * cell, j * cell)) continue; seen.add(k); line.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); }
    for (const s of spots) assert.ok([...seen].some((k) => { const [i, j] = k.split(',').map(Number); return spotAt(r, r.x + i * cell, r.z + j * cell)?.what === s.what; }), `${c.name}: ${s.what}`);
  }
});
test('a legendary jump counts only when landed far enough', () => {
  const g = hunt(), j = jumps[2], fly = (far) => { g.player.onFoot = false; g.player.mode = 'air'; g.at(j.f.toWorld(j.f.L + 1, 0)); g.s.update(0.02); g.at(j.f.toWorld(j.f.L + far, 0)); g.player.mode = 'ground'; g.s.landed(); };
  fly(30); assert.equal(tally(g.profile.secrets).jumps, 0); assert.equal(g.profile.secrets.jumps[2], 30); fly(j.need + 1); assert.equal(tally(g.profile.secrets).jumps, 1); const { money } = g.profile; fly(j.need + 6); assert.equal(g.profile.money, money); assert.equal(g.profile.secrets.jumps[2], j.need + 6);
  g.player.mode = 'air'; g.at(j.f.toWorld(j.f.L + 1, 0)); g.s.update(0.02); g.player.mode = 'crash'; g.s.update(0.02); g.player.mode = 'ground'; g.s.landed(); assert.equal(g.profile.secrets.jumps[2], j.need + 6);
});
test('the yeti: the same place for everybody, tracks lead there, all mountains get their turn', () => {
  const seen = new Set(); for (let n = 0; n < 24; n++) { const h = hauntAt(5000 * SLOT + n * SLOT + 5); seen.add(h.area); assert.deepEqual(h, hauntAt(5000 * SLOT + n * SLOT + 5)); const t = tracksOf(h); assert.ok(flat(t.at(-1), h) < 8 && flat(t[0], h) > 80 && t.length <= 90); for (let s = 0; s < STAY; s += 7) assert.ok(flat(strollAt({ ...h, t: s }), h) < 6); }
  assert.equal(seen.size, 6);
});
test('the yeti runs from skis, makes friends with those who walk, and is gone for the others too', () => {
  const g = hunt(), h = hauntAt(g.now), step = (n = 60) => { for (let i = 0; i < n; i++) g.s.update(1 / 60); }; g.at({ x: h.x + 40, z: h.z }); step(5); assert.equal(g.profile.secrets.yeti, 1);
  g.player.onFoot = false; g.player.mode = 'ground'; g.player.speed = 12; g.at({ x: h.x + 10, z: h.z }); step(); assert.ok(g.s.fled); const m = g.sent.find((m) => m.k === 'ye'); assert.ok(m); g.clock(g.now + RUN + 1); step(2); assert.ok(!g.s.yeti.here);
  const o = hunt(); o.at({ x: h.x + 30, z: h.z }); o.s.update(0.02); o.s.hear({ nick: 'Iva' }, { ...m, p: [9e9, 0, 0] }); assert.ok(!o.s.fled); o.s.hear({ nick: 'Iva' }, m); assert.ok(o.s.fled);
  const w = hunt(); w.at({ x: h.x + 12, z: h.z }); w.player.speed = 3.5; for (let i = 0; i < 300 && !w.s.hint; i++) { w.s.update(1 / 60); const p = w.s.yeti.p.pos, d = flat(p, w.player.pos); if (d > 2.5) w.at({ x: w.player.pos.x + (p.x - w.player.pos.x) / d * 0.06, z: w.player.pos.z + (p.z - w.player.pos.z) / d * 0.06 }); }
  assert.ok(w.s.hint, 'close enough to give him chocolate'); assert.ok(w.s.greet()); assert.equal(w.profile.secrets.yeti, 2); assert.deepEqual(w.got, ['jacket-yeti']); w.s.update(0.02); assert.equal(w.s.hint, ''); // one high five in one place
});
test('hit with a snowball he throws one back', () => {
  const g = hunt(), h = hauntAt(g.now); g.at({ x: h.x + 15, z: h.z }); g.s.update(0.02); const said = [], { yeti } = g.s, fun = new Fun({ player: { ...g.player, mode: 'walk' }, no: () => '', say: (o, t) => said.push(t) }); fun.angry(yeti, { x: 5, z: 0 }); assert.match(said[0], /R/); assert.equal(fun.fights.length, 1); for (let i = 0; i < 200 && !fun.balls.list.length; i++) fun.fight(1 / 60); assert.ok(fun.balls.list[0].by.yeti);
});
test('a damaged save and nonsense from the net change nothing', () => {
  assert.deepEqual(cleanSecrets(cleanSecrets()), cleanSecrets()); for (const bad of [null, 5, { bells: 'x', caves: -4, chests: 999, jumps: [NaN, 1e9], yeti: 7 }, { bells: [9999, 1.5, -1] }]) { const c = cleanSecrets(bad); assert.equal(c.bells.length, 6); assert.ok(c.bells.every((b) => b >= 0 && b <= FULL)); assert.ok(c.caves < 64 && c.jumps.every((n) => n >= 0 && n <= 200)); assert.equal(c.yeti, 0); }
  const g = hunt(); for (const m of [{ k: 'se', w: 'b', n: 99 }, { k: 'se', w: 'zz', n: 1 }, { k: 'se', w: 'j', n: 1, f: 'x' }, { k: 'ye' }, { k: 'ye', n: 'a', p: [1] }]) g.s.hear({ nick: 'X' }, m); assert.equal(g.log.length, 0);
});
test('prizes exist, cannot be bought, and everything together gives them all', () => {
  const full = { bells: Array(6).fill(FULL), caves: 63, chests: 63, jumps: NEEDS, yeti: 2 }, none = tally(cleanSecrets()), all = tally(cleanSecrets(full)); assert.equal(all.found, all.all); const l = due(none, all); assert.equal(l.length, PRIZES.flatMap((p) => p[2]).length); for (const id of l) assert.ok(byId[id]?.prize, id); assert.deepEqual(due(all, all), []);
});
