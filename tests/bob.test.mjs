import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, bobNear } from '../js/bobline.js';
import * as B from '../js/bobtrack.js';
import { BOBS, Bob, GAP, SHEDS, bobCourses } from '../js/bob.js';
import { GROUPS, bobCode, choose, cleanBob, newBob, partsOf, readBob, setNumber } from '../js/bobsave.js';
import { courses } from '../js/races.js';
import { cleanBest } from '../js/records.js';
import { cleanProfile } from '../js/profile.js';
import { pack, unpack } from '../js/net.js';
import { Player } from '../js/physics.js';
import { TeamGames } from '../js/teamgame.js';
import { places } from '../js/map.js';
import { LIFT_LINES, contact, getTerrainHeight, natureAt, offPiste, surfaceHeight, zoneAt } from '../js/world.js';

const D = 1 / 60, seg = (x, z, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a.x - dx * t, z - a.z - dz * t); };
function ride(t, hand, { power = 0.6, parts = B.NORMAL, crew = 0.8 } = {}) { const o = B.fresh(); let T = 0, top = 0, falls = 0, was = 0; while (T < 200 && o.s < t.finish) { if (o.s < B.PUSH) B.push(o, t, D, power, parts); else B.slide(o, t, D, hand(o, T), 0, parts, crew); T += D; top = Math.max(top, o.v); if (o.over && !was) falls++; was = o.over; assert.ok(Number.isFinite(o.q + o.v + o.w)); assert.ok(Math.abs(o.q) < 5); } return { T, top, falls, knocks: o.knocks, o }; }

test('two tracks lie on their mountains, always downhill, clear of runs, lifts, races and themselves', () => {
  assert.equal(TRACKS.length, 2);
  for (const t of TRACKS) {
    assert.ok(t.finish > 900 && t.finish < 1200); assert.equal(t.bends.length, 11); assert.ok(t.bends.every((b) => b.name));
    for (let s = 0; s <= t.L; s += 4) {
      const x = t.x[s], z = t.z[s]; assert.ok(offPiste(x, z) > 25, `${t.id} ${s} off the runs`); for (const l of LIFT_LINES) assert.ok(seg(x, z, l.a, l.b) > 15); if (s) assert.ok(t.y[s] < t.y[s - 1]); assert.ok(Math.abs(t.y[s] - getTerrainHeight(x, z) - 0.75) < 0.02, 'the snow lies under the ice');
      for (const w of [-3.5, 3.5]) assert.ok(getTerrainHeight(x + Math.cos(t.yaw[s]) * w, z - Math.sin(t.yaw[s]) * w) < t.y[s] - 0.4, `${t.id} ${s} no snow on the ice`); for (let r = s + 60; r <= t.L; r += 6) assert.ok(Math.hypot(x - t.x[r], z - t.z[r]) > 24);
      const n = bobNear(x, z); assert.equal(n.t, t); assert.ok(Math.abs(n.s - s) < 2.5 && n.d < 0.6);
    }
    for (const c of courses) for (const g of c.gates) { const n = bobNear(g.x, g.z); assert.ok(!n || n.d > 14, c.id); }
  }
  assert.equal(bobNear(0, 0), null);
});
test('no trees on the track, nobody skis through it, and the rings stand on level ground', () => {
  for (let i = 0; i < 64; i++) for (let j = 0; j < 80; j++) for (const q of natureAt(i, j).trees) { const n = bobNear(q.x, q.z); assert.ok(!n || n.d > 7); }
  for (const t of TRACKS) for (let s = 12; s < t.L - 4; s += 9) assert.ok(contact(t.x[s], t.y[s] + 0.3, t.z[s], 0.4), `${t.id} ${s}`);
  for (const o of [...BOBS, ...SHEDS]) { assert.equal(contact(o.x, surfaceHeight(o.x, o.z) + 0.6, o.z, 0.5), null); const g = Math.hypot(surfaceHeight(o.x + 2, o.z) - surfaceHeight(o.x - 2, o.z), surfaceHeight(o.x, o.z + 2) - surfaceHeight(o.x, o.z - 2)) / 4; assert.ok(g < 0.2, `${o.name} ${g}`); }
  assert.equal(places.filter((p) => /^Bob staza/.test(p.name)).length, 2); assert.equal(zoneAt(TRACKS[1].x[300], TRACKS[1].z[300]).name, 'BOB STAZA');
});
test('a calm hand rides through at over a hundred, without one it is slower, and swerving tips the bob over', () => {
  for (const t of TRACKS) {
    const good = ride(t, (o) => B.drive(o, t, 1)), keys = ride(t, (o) => { const e = B.drive(o, t, 0.9); return Math.abs(e) > 0.25 ? Math.sign(e) : 0; }), none = ride(t, () => 0), wild = ride(t, (o) => (B.bend(t, o.s) ? Math.sign(o.w || 1) : 0));
    assert.ok(good.T > 43 && good.T < 51, `${good.T}`); assert.ok(good.top * 3.6 > 110 && good.top * 3.6 < 135); assert.equal(good.falls, 0); assert.ok(Math.abs(keys.T - good.T) < 1); assert.equal(keys.falls, 0); assert.ok(none.T > good.T + 1, 'steering pays'); assert.ok(wild.falls > 0 && wild.T > good.T + 5 && wild.T < 90, 'over, up again and home');
    const fast = ride(t, (o) => B.drive(o, t, 1), { power: 1 }), slow = ride(t, (o) => B.drive(o, t, 1), { power: 0.1 }); assert.ok(slow.T - fast.T > 2.5 && slow.T - fast.T < 8, 'the push counts');
    const lazy = ride(t, (o) => B.drive(o, t, 1), { crew: 0.1 }); assert.ok(lazy.T > good.T && lazy.T < good.T + 1.5, 'leaning helps a little');
  }
});
test('the bob brakes in time and stays on the ice at the end', () => { for (const t of TRACKS) { const o = B.fresh(); o.s = t.finish; o.v = 36; let n = 0; while (o.v > 0.1 && n++ < 1500) B.slide(o, t, D, 0, o.s > t.finish + 8 ? 1 : 0); assert.ok(o.s < t.L - 3, `${o.s} ${t.L}`); } });
test('strokes on the beat count most', () => { assert.equal(B.stroke(B.BEAT * 4), 1); assert.equal(B.stroke(B.BEAT * 4 + 0.05), 1); assert.ok(B.stroke(B.BEAT * 4 + 0.11) < 1); assert.equal(B.stroke(B.BEAT * 4.5), 0.25); });
test('a bot crew rides the same ride everywhere, with three splits', () => { for (const t of TRACKS) { const a = B.rideOf(t, 0.7, 0.5), b = B.rideOf(t, 0.7, 0.5); assert.equal(a, b); assert.equal(a.splits.length, 3); assert.ok(a.splits[0] < a.splits[1] && a.splits[2] < a.time); assert.ok(a.time > 43 && a.time < 55); assert.ok(a.at(0).s < 6 && a.at(200).v < 1); } });
test('parts of my bob: a gain and a price, never far from the stock one', () => {
  const p = cleanProfile({ money: 3000 }); assert.deepEqual(partsOf(p.bob), { ...B.NORMAL }); for (const g of ['runners', 'hull']) for (const [id, it] of Object.entries(GROUPS[g].list)) { const l = Object.entries(it.does); if (id === 'stock') { assert.equal(l.length, 0); continue; } assert.equal(l.length, 2); for (const [, v] of l) assert.ok(Math.abs(v - 1) <= 0.151); const better = l.filter(([k, v]) => (['drag', 'air'].includes(k) ? v < 1 : v > 1)).length; assert.equal(better, 1); }
  assert.equal(choose(p, 'hull', 'slim'), ''); assert.equal(p.money, 1900); assert.match(choose(p, 'runners', 'race'), /Fali/); assert.equal(choose(p, 'paint', 'nema'), 'Toga nema.'); assert.equal(setNumber(p, 7), 7); assert.equal(setNumber(p, 700), 84); assert.equal(choose(p, 'hull', 'stock'), ''); assert.equal(choose(p, 'hull', 'slim'), ''); assert.equal(p.money, 1900);
  const again = cleanProfile(JSON.parse(JSON.stringify(p))).bob; assert.equal(again.hull, 'slim'); assert.deepEqual(cleanBob({ hull: 'light', no: 'x', best: { kronplatz: [3, 2, 1, 0] }, have: ['__proto__:x'] }), newBob());
  const r = readBob(bobCode(p.bob)); assert.equal(r.hull, 'slim'); assert.equal(r.no, 84); assert.equal(readBob([99, -1, {}, null]).paint, 'team'); for (const t of TRACKS) { const best = ride(t, (o) => B.drive(o, t, 1), { parts: partsOf({ ...newBob(), runners: 'race', hull: 'slim' }) }).T, stock = ride(t, (o) => B.drive(o, t, 1)).T; assert.ok(stock - best < 2.2, 'a stock bob can still win'); }
});
test('times are kept with the records, and a seat in a bob travels to the others', () => {
  assert.deepEqual(bobCourses.map((c) => c.id), ['bob-kronplatz', 'bob-trebevic']); assert.equal(cleanBest({ times: { 'bob-kronplatz': 47.5 } }).times['bob-kronplatz'], 47.5); assert.deepEqual(cleanBest({ times: { 'bob-kronplatz': 12 } }).times, {}); for (const c of bobCourses) assert.match(c.id, /^[a-z][a-z0-9-]{1,23}$/); // what the sheet accepts
  const p = new Player('ski'); p.mode = 'drive'; p.craft = { kind: 'bob', seat: 3, host: 77, air: true }; const s = unpack(JSON.parse(JSON.stringify(pack(p, 5)))); assert.deepEqual(s.craft, { kind: 'bob', seat: 3, air: true, host: 77 });
});

/** Computers in one room. */
function room(ids, late = 0) {
  const T = { t: 1000 }, post = [], all = ids.map((id) => {
    const player = new Player('ski'), o = { id, player, log: [], paid: [], times: [] }; o.net = { id, get list() { return all.filter((x) => x !== o && !x.off); }, tell(q, only) { const w = JSON.stringify(q); for (const x of all) if (x !== o && (!only || only.id === x.id)) post.push([T.t + late, x, id, w]); } };
    o.m = new TeamGames({ bob: Bob }, { player, net: o.net, now: () => T.t, nick: () => 'N' + id, area: () => 'kronplatz', friends: () => [], message: (...a) => o.log.push(a.join('|')), say() {}, gain: (x) => o.paid.push(x), sound() {}, tone() {}, suit() {}, started() {}, ended() {}, done() {}, place(x, z, yaw) { player.placeAt(x, z); player.yaw = yaw; }, num: () => 9, bob: () => ({ code: bobCode(newBob()), best: null }), timed: (id, t) => o.times.push(t) }); return o;
  });
  const hand = (o) => { const g = o.m.game; if (!g?.list) return {}; const b = g.mine, on = T.t - b.start, e = B.drive(b.o, g.t, 0.9); return { steer: g.n ? 0 : Math.abs(e) > 0.25 ? Math.sign(e) : 0, jump: b.o.s < B.JUMP ? Math.abs(on % B.BEAT) < 0.05 : b.o.s < B.LATE ? Math.floor(on * 8) % 2 === 0 : b.o.s > g.t.finish }; };
  const tick = (h = hand) => { T.t += D; for (let i = 0; i < post.length; i++) if (post[i][0] <= T.t) { const [, x, from, w] = post.splice(i--, 1)[0]; if (!x.off) x.m.hear({ id: from, nick: 'N' + from }, JSON.parse(w)); } for (const o of all) { if (o.off) continue; o.m.update(D); if (!o.m.game) continue; o.m.game.pack.step(D); if (!o.m.holding) o.m.step(D, { steer: 0, jump: false, ...h(o) }); } };
  return { all, T, tick, run(sec, h, stop = () => false) { for (let i = 0; i < sec * 60 && all.some((o) => o.m.on && !o.off) && !stop(); i++) tick(h); } };
}
test('alone: bots fill the bob and three others, and the ride ends beside the track with pay and a time', () => {
  const r = room(['a']), [a] = r.all; a.m.start('bob'); assert.equal(a.m.roster().filter((x) => x.bot !== undefined).length, 15); a.m.swap(); assert.equal(a.m.game.seat, 1); for (let i = 0; i < 3; i++) a.m.swap(); assert.equal(a.m.game.side, 1); assert.equal(a.m.game.seat, 0); for (let i = 0; i < 12; i++) a.m.swap(); assert.equal(a.m.game.side * 4 + a.m.game.seat, 0);
  r.run(8); const g = a.m.game; assert.equal(g.bots.length, 15); assert.equal(g.sleds.filter((b) => b.ride).length, 3); r.run(80); assert.equal(a.m.on, false); assert.equal(a.times.length, 1); assert.ok(a.times[0] > 43 && a.times[0] < 52); assert.equal(a.paid.length, 1); assert.equal(a.player.craft, null); const n = bobNear(a.player.pos.x, a.player.pos.z); assert.ok(n.d > 5 && n.d < 9);
});
test('three friends sit in one bob and see the same ride, also with a slow connection', () => {
  const r = room(['a', 'b', 'c'], 0.12), [a, b, c] = r.all; a.m.start('bob', 'trebevic'); r.run(0.5); b.m.join(); r.run(0.5); c.m.join(); r.run(0.5); assert.deepEqual([a, b, c].map((o) => [o.m.game.side, o.m.game.seat]), [[0, 0], [0, 3], [0, 1]]);
  let gap = 0; r.run(100, undefined, () => { const l = [a, b, c].map((o) => o.m.game?.list && o.m.game.mine.o); if (l.every(Boolean) && l[0].s > 60 && l[0].v > 1) gap = Math.max(gap, Math.abs(l[0].s - l[1].s), Math.abs(l[0].s - l[2].s)); return false; }); assert.ok(gap < 3, `${gap}`); assert.equal(new Set([a, b, c].map((o) => o.times[0])).size, 1); assert.ok(a.times[0]);
});
test('before the start no two bobs stand in the same place, and none hangs in the air or in the ground', () => {
  for (const f of ['kronplatz', 'trebevic']) for (const two of [false, true]) {
    const r = room(['a', 'b'], 0.05), [a, b] = r.all; a.m.start('bob', f); if (two) { r.run(0.5); b.m.join(); r.run(0.3); while (b.m.game.side === 0) b.m.swap(); }
    r.run(two ? 33 : 21, undefined, () => { const g = a.m.game; if (!g?.mine) return false; for (const x of g.sleds) { for (const y of g.sleds) if (x !== y) assert.ok(x.pos.distanceTo(y.pos) > 1.6, `${f} ${r.T.t - g.at}`); if (x.lifted) { const h = x.pos.y - surfaceHeight(x.pos.x, x.pos.z); assert.ok(h > 0 && h < 0.1); assert.equal(contact(x.pos.x, x.pos.y + 0.4, x.pos.z, 0.5), null); } } return false; });
  }
});
test('friends in two bobs start one after the other and both are placed', () => {
  const r = room(['a', 'b'], 0.05), [a, b] = r.all; a.m.start('bob'); r.run(0.5); b.m.join(); r.run(0.3); while (b.m.game.side === 0) b.m.swap(); r.run(25); assert.equal(a.m.game.sleds[1].start - a.m.game.sleds[0].start, GAP); assert.ok(a.m.game.hold('b', a.player.pos, 1)); r.run(130); assert.equal(a.paid.length, 1); assert.equal(b.paid.length, 1); assert.notEqual(a.times[0], b.times[0]);
});
test('whoever never jumps in hangs on behind and costs time; when the driver leaves a bot takes the ropes', () => {
  const r = room(['a']), [a] = r.all; a.m.start('bob'); r.run(90, (o) => { const g = o.m.game; return g?.list && g.mine.o.s > B.JUMP ? { steer: 0 } : {}; }); assert.ok(a.log.some((l) => l.startsWith('VISIŠ')));
  const q = room(['a', 'b'], 0.05), [d, e] = q.all; d.m.start('bob'); q.run(0.5); e.m.join(); q.run(200, undefined, () => d.m.game?.list && d.m.game.mine.o.s > 250); d.m.leave('gotovo'); d.off = true; q.run(80); assert.equal(e.paid.length, 1); assert.ok(e.times[0] > 40 && e.times[0] < 60);
});
test('nonsense from others changes nothing', () => {
  const r = room(['a', 'b']), [a, b] = r.all; a.m.start('bob'); r.run(0.5); b.m.join(); r.run(40, undefined, () => a.m.game?.list && a.m.game.mine.o.s > 200); const g = b.m.game, was = g.mine.o.s, at = g.at, say = (...e) => b.m.hear({ id: 'a', nick: 'x' }, { k: 'te', at, e });
  say('s', 'x', 1, 2, 3, 4, 5, 6); say('s', r.T.t, -50, 1, 1, 1, 0, 0); say('s', r.T.t, 600, 900, 0, 0, 0, 0); say('f', 0, 3); say('f', 1, 45); say('c', {}, []); say('c', 1e9, -4, 2.5, 0, 0, 0, 0); say('zzz'); b.m.hear({ id: 'a' }, { k: 'tz', at, s: [0, 1] }); assert.equal(g.mine.o.s, was); assert.equal(g.mine.time, 0); assert.ok(g.look(0).color !== undefined);
});
