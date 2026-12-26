import test from 'node:test';
import assert from 'node:assert/strict';
import { Player } from '../js/physics.js';
import { TeamGames, teamPay } from '../js/teamgame.js';
import { Hockey, SKATE, fence, round, skate, slide } from '../js/hockey.js';
import { Biathlon, timetable } from '../js/biathlon.js';
import { AGAIN, FANS, HIGH, ICE, LAPS, LIGHTS, RANGE, RINGS, RINK, ROUND, SHOOT_AT, START, TOTAL, TRACK, discs, laneAt } from '../js/lakepark.js';
import { BOARDS, LEGS, Relay, legsOf, rideOf } from '../js/relayrace.js';
import { pack, unpack } from '../js/net.js';
import { places } from '../js/map.js';
import { contact, featureAt, getTerrainHeight, lakeDist, mulberry32, runById, surfaceHeight, areaAt } from '../js/world.js';

const wrap = (a) => a - Math.PI * 2 * Math.round(a / Math.PI / 2);
/** Computers in one room; everything said arrives at once. */
function room(ids, t = 1000) {
  const T = { t }, all = ids.map((id) => {
    const player = new Player('ski'), o = { id, player, log: [], paid: [], suits: [] }; o.net = { id, get list() { return all.filter((x) => x !== o); }, tell(q, only) { const w = JSON.parse(JSON.stringify(q)); for (const x of all) if (x !== o && !x.off && !o.off && (!only || only.id === x.id)) x.m.hear({ id, nick: 'N' + id }, w); }, bots(q, to) { const w = JSON.parse(JSON.stringify(q)); for (const i of to) { const x = all.find((x) => x.id === i); if (x && !x.off) x.m.hearBots({ id, nick: 'N' + id }, w); } } };
    o.m = new TeamGames({ hockey: Hockey, biathlon: Biathlon, relay: Relay }, { player, net: o.net, now: () => T.t, nick: () => 'N' + id, area: () => 'kronplatz', friends: () => all.filter((x) => x !== o && !x.off).map((x) => ({ id: x.id, p: x.player })), message: (...a) => o.log.push(a), say() {}, gain: (p) => o.paid.push(p), sound() {}, tone() {}, suit: (k, s) => o.suits.push(s), place(x, z, yaw, v) { player.placeAt(x, z); player.yaw = yaw; player.vel.set(Math.sin(yaw) * v, 0, Math.cos(yaw) * v); }, started() {}, ended() {}, done: (k, w) => { o.won = w; } }); return o;
  });
  const tick = (hands = {}) => { T.t += 1 / 60; for (const o of all) if (o.m.on && !o.off) { o.m.game.pack.step(1 / 60); const k = { steer: 0, fwd: false, back: false, jump: false, run: false, ...hands[o.id]?.(o) }; if (!o.m.holding && !o.m.step(1 / 60, k)) o.player.step(1 / 60, k); o.m.update(1 / 60); } };
  return { all, T, tick, run(sec, hands) { for (let i = 0; i < sec * 60 && all.some((o) => o.m.on && !o.off); i++) tick(hands); } };
}

test('the sports ground lies flat on the lake, with nothing old in the way', () => {
  for (let s = 0; s < TRACK.L; s += 4) for (const w of [-5, 0, 5]) { const q = TRACK.at(s, w); assert.ok(lakeDist(q.x, q.z) < -4); assert.equal(getTerrainHeight(q.x, q.z), ICE); assert.equal(contact(q.x, ICE + 0.6, q.z, 0.4), null); assert.equal(featureAt(q.x, q.z), null); }
  for (let s = 0; s < ROUND.L; s += 3) { const q = ROUND.at(s); assert.ok(TRACK.near(q.x, q.z, 0).off > 9); assert.equal(contact(q.x, ICE + 0.6, q.z, 0.5), null); }
  for (const a of [-20, 0, 20]) assert.equal(contact(RINK.x + a, ICE + 0.6, RINK.z, 0.5), null); assert.ok(contact(RINK.x, ICE + 0.6, RINK.z + RINK.W, 0.3)); for (const l of LIGHTS) assert.ok(TRACK.near(l.x, l.z, 0).off > 5, 'no lamp on the track');
  for (let i = 0; i < RANGE.lanes; i++) { const l = laneAt(i); assert.equal(contact(l.x, ICE + 0.6, l.z, 0.5), null); assert.ok(TRACK.near(l.x, l.z, 0).off > 9); } assert.ok(discs.at(-1) * 2 < RANGE.lane && HIGH < 1.2); assert.equal(FANS.length, 25);
});
test('games begin at rings on the lake and at a board on every mountain, all on the map', () => {
  assert.equal(new Set(BOARDS.map((b) => areaAt(b.x, b.z).id)).size, 6); assert.equal(RINGS.length, 2);
  for (const o of [...RINGS, ...BOARDS]) { assert.equal(contact(o.x, surfaceHeight(o.x, o.z) + 0.6, o.z, 0.6), null, o.name); assert.ok(places.some((p) => p.kind === 'game' && p.name === o.name)); }
  for (const b of BOARDS) for (const p of places) if (p.kind !== 'game') assert.ok(Math.hypot(p.x - b.x, p.z - b.z) > 12, b.name + ' / ' + p.name);
});
test('the puck slows down, bounces and scores only from the front', () => {
  const o = { a: 0, b: 0, va: 20, vb: 0 }; let what = ''; for (let i = 0; i < 600 && what !== 'goal'; i++) what = slide(o, 1 / 120); assert.equal(what, 'goal'); assert.equal(o.net, 1);
  const w = { a: 0, b: 5, va: 24, vb: 9 }; for (let i = 0; i < 3000; i++) { assert.notEqual(slide(w, 1 / 120), 'goal'); assert.ok(Math.abs(w.a) <= RINK.L && Math.abs(w.b) <= RINK.W); } assert.ok(Math.hypot(w.va, w.vb) < 0.1);
  const back = { a: 29, b: 0, va: -15, vb: 0 }; for (let i = 0; i < 200; i++) assert.notEqual(slide(back, 1 / 120), 'goal'); assert.ok(back.a > RINK.goal);
  const p = { a: 29.9, b: 14.9, va: 5, vb: 5 }; assert.ok(fence(p, 0.4, 0) > 4); assert.ok(p.a < 29 && p.b < 14);
  assert.deepEqual(round(0, 0, 10, 3), [10, 3]); const [a, b] = round(20, 0.2, 28, 0); assert.ok(a < RINK.goal && Math.abs(b) > RINK.half, 'around the net, not into it');
});
test('skates pick up speed, glide and never leave the rink', () => {
  const p = new Player('ski'); p.placeAt(RINK.x, RINK.z); for (let i = 0; i < 90; i++) skate(p, 1 / 60, 0, 1, SKATE.top); assert.ok(p.pos.z <= RINK.z + RINK.W - 0.4); assert.equal(p.pos.y, ICE);
  p.placeAt(RINK.x - 20, RINK.z + 5); p.vel.set(0, 0, 0); for (let i = 0; i < 60; i++) skate(p, 1 / 60, 1, 0, SKATE.top); assert.ok(Math.abs(p.speed - SKATE.top) < 0.3); for (let i = 0; i < 60; i++) skate(p, 1 / 60, 0, 0, 0); assert.ok(p.speed > 6 && p.speed < SKATE.top);
});
test('a match alone: bots fill up, somebody scores, it ends and pays', () => {
  let goals = 0; for (let g = 0; g < 3; g++) { const r = room(['m'], 1000 + g * 777); r.all[0].m.start('hockey'); const G = r.all[0].m.game; r.run(260); goals += G.goals.length; assert.equal(r.all[0].m.on, false); assert.equal(r.all[0].paid.length, 1); assert.ok(r.all[0].paid[0].money >= 10); assert.equal(r.all[0].player.sport, 0); assert.equal(contact(r.all[0].player.pos.x, ICE + 0.6, r.all[0].player.pos.z, 0.4), null, 'back outside the boards'); }
  assert.ok(goals >= 4 && goals <= 40, 'goals ' + goals);
});
test('two friends see the same match: sides, puck, goals and result', () => {
  const r = room(['a', 'b']), [a, b] = r.all; a.m.start('hockey'); assert.ok(b.m.hint.startsWith('G: HOKEJ')); r.run(1); b.m.join(); r.run(1); assert.notEqual(a.m.game.side, b.m.game.side); b.m.swap(); assert.equal(a.m.game.side, b.m.game.side); b.m.swap(); r.run(20);
  assert.deepEqual(a.m.game.list.map((x) => x.id + x.side), b.m.game.list.map((x) => x.id + x.side)); assert.equal(a.m.leading, true); assert.equal(b.m.leading, false);
  const chase = (o) => { const G = o.m.game; if (!G?.list) return {}; const s = G.sgn(), u = G.puck, has = u.o === o.id, x = o.player.pos.x - RINK.x, z = o.player.pos.z - RINK.z, [ta, tb] = round(x, z, has ? s * 23 : u.a, has ? 0 : u.b), da = (ta - x) * s, db = (tb - z) * s; return { fwd: da > 0.5, back: da < -0.5, steer: db < -0.5 ? 1 : db > 0.5 ? -1 : 0, jump: has && G.power < 0.5 && Math.abs(s * 25 - x) < 15 }; };
  let apart = 0, n = 0; for (let i = 0; i < 60 * 230 && a.m.on && b.m.on; i++) { r.tick({ a: chase, b: chase }); if (i % 30 === 0 && a.m.on && b.m.on) { const p = a.m.game.puck, q = b.m.game.puck; n++; if (p.n !== q.n || p.o !== q.o || Math.hypot(p.a - q.a, p.b - q.b) > 1.5) apart++; } }
  assert.ok(apart / n < 0.06, `${apart} of ${n} moments apart`); r.run(5); assert.equal(a.m.on || b.m.on, false); const s = (o) => o.log.filter((l) => l[0] === 'GOOOL!').map((l) => l[1]); assert.deepEqual(s(a), s(b)); assert.ok(!(a.won && b.won));
});
test('when the one who thinks for the bots leaves, the other takes over', () => {
  const r = room(['a', 'b']), [a, b] = r.all; a.m.start('hockey'); r.run(1); b.m.join(); r.run(30); a.m.leave(); assert.equal(b.m.leading, true); assert.equal(b.m.game.bots.length, 7); const n = b.m.game.puck.n; r.run(20); assert.ok(b.m.game.puck.n > n); r.run(200); assert.equal(b.paid.length, 1);
});
test('nonsense from the network changes nothing', () => {
  const r = room(['a', 'b']), [a, b] = r.all; a.m.start('hockey'); r.run(1); b.m.join(); r.run(25); const at = a.m.game.at, p = { id: 'b', nick: 'x' }, before = JSON.stringify(a.m.game.puck);
  for (const e of [['p', 1e9, 'b', 0, 0, 0, 0, 0, ''], ['p', NaN], ['p', a.m.game.puck.n + 1, 'nitko', 0, 0, 0, 0, r.T.t, ''], ['g', 0, 'a', r.T.t, 1], ['g', 7], 'x', [], null]) a.m.hear(p, { k: 'te', at, e }); a.m.hearBots(p, { g: at, b: [1, 2] }); a.m.hearBots(p, null); a.m.hear(p, { k: 'tz', at, s: 'x' }); a.m.hear({ id: 'z', nick: 'z' }, { k: 'tu', at: r.T.t + 9, g: 'constructor', f: 'lake' });
  assert.equal(JSON.stringify(a.m.game.puck), before); assert.equal(a.m.game.goals.length, 0); assert.equal(a.m.invite, null);
});
test('bots in biathlon keep a sensible timetable that every computer works out alike', () => {
  const x = timetable(mulberry32(4), 0.5), y = timetable(mulberry32(4), 0.5); assert.deepEqual(x, y); let t = 0; for (const s of x.list) { assert.equal(s.t0, t); assert.ok(s.t1 > s.t0); t = s.t1; } assert.ok(x.time > 210 && x.time < 380, String(x.time)); assert.equal(x.list.filter((s) => s.kind === 'shoot').length, 2); assert.ok(SHOOT_AT < AGAIN && AGAIN < TRACK.L && TOTAL === LAPS * TRACK.L);
  const r = room(['m']); r.all[0].m.start('biathlon'); let jump = 0; const G = r.all[0].m.game, last = new Map(); for (let i = 0; i < 60 * 200; i++) { r.tick(); if (!G.list) continue; for (const b of G.bots) { const l = last.get(b); if (l && i > 500) jump = Math.max(jump, Math.hypot(b.p.pos.x - l.x, b.p.pos.z - l.z)); last.set(b, { x: b.p.pos.x, z: b.p.pos.z }); } } assert.ok(jump < 0.4, 'nobody jumps about: ' + jump);
});
const ski = (miss) => (o) => {
  const g = o.m.game, p = o.player; if (!g?.list) return {}; if (g.state === 'shoot') { const s = g.sight(), i = g.aim.hits.findIndex((h) => !h), d = miss && !g.n && g.aim.left === 1 ? 1.5 : discs[i]; return { steer: s.x > d + 0.04 ? 1 : s.x < d - 0.04 ? -1 : 0, fwd: s.y < -0.04, back: s.y > 0.04, jump: Math.hypot(s.x - d, s.y) < 0.11 && g.aim.wait <= 0 && !g.aim.held }; }
  const q = g.way()[0]; return q ? { fwd: true, run: g.wind > 0.5, steer: Math.max(-1, Math.min(1, wrap(Math.atan2(q.x - p.pos.x, q.z - p.pos.z) - p.yaw) * 3)) } : {};
};
test('biathlon: steady hands win, a miss means a round, and a friend sees my time', () => {
  const r = room(['a', 'b']), [a, b] = r.all; a.m.start('biathlon'); r.run(1); b.m.join(); let rounds = 0; for (let i = 0; i < 60 * 480 && r.all.some((o) => o.m.on); i++) { r.tick({ a: ski(false), b: ski(true) }); if (b.m.game?.state === 'round') rounds++; if (i === 60 * 200) assert.ok(a.m.game.rows().find((x) => x.id === 'b').s > 900); }
  assert.ok(rounds > 200); assert.equal(a.paid.length, 1); assert.equal(b.paid.length, 1); const end = (o) => o.log.find((l) => l[0] === 'CILJ!')?.[1]; assert.ok(end(a).startsWith('1. mjesto')); assert.ok(end(b));
});
test('the relay: legs fit every run, bots reach each line, a good handover helps', () => {
  for (const b of BOARDS) { const run = runById[b.field], l = legsOf(run); assert.equal(l.length, LEGS + 1); assert.ok(l[LEGS] < run.z1 - 30 && l[1] - l[0] > 250); for (const q of rideOf(run)) assert.ok(q.length > 100 && q.length < 450, run.id); }
  const r = room(['a', 'b']), [a, b] = r.all; a.m.start('relay', 'poljice'); r.run(1); b.m.join(); b.m.swap(); b.m.swap(); assert.equal(a.m.game.side, b.m.game.side);
  const down = (o) => { const g = o.m.game; if (!g?.list) return {}; const v = g.run.v(o.player.pos.x, o.player.pos.z), q = g.run.at(v + Math.max(9, o.player.speed * 0.8)); return { fwd: true, steer: Math.max(-1, Math.min(1, wrap(Math.atan2(q.x - o.player.pos.x, q.z - o.player.pos.z) - o.player.yaw) * 2.6)), jump: g.waiting && g.near < 4 }; };
  r.run(200, { a: down, b: down }); for (const o of [a, b]) { assert.equal(o.paid.length, 1); assert.ok(o.log.some((l) => l[0] === 'CILJ!')); } assert.ok([a, b].some((o) => o.log.some((l) => l[0] === 'SAVRŠENA PREDAJA'))); const time = (o) => o.log.find((l) => l[0] === 'CILJ!')[1]; assert.equal(time(a), time(b), 'both saw the same finish');
});
test('someone who leaves the relay is replaced and the race goes on', () => {
  const r = room(['a', 'b']), [a, b] = r.all; a.m.start('relay', 'graziani'); r.run(1); b.m.join(); r.run(24); b.m.leave(); r.run(120, {}); assert.ok(a.m.game.legOf(b.suits.at(-1)) >= 2);
});
test('what somebody holds travels with the position, and the pay stays in the usual range', () => {
  const p = new Player('ski'); p.placeAt(150, 1880); for (const k of [0, 1, 2, 3, 4]) { p.sport = k; p.gesture = 3; const s = unpack(JSON.parse(JSON.stringify(pack(p, 5)))); assert.equal(s.sport, k); assert.equal(s.gesture, 3); }
  assert.ok(teamPay(1, 2).money === 240 && teamPay(2, 2).money === 90 && teamPay(4, 4).money === 90); assert.ok(START !== undefined);
});
