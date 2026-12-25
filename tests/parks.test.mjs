import test from 'node:test';
import assert from 'node:assert/strict';
import { DT, none, approach } from './helpers.mjs';
import { STRIP, STRIPS, areas, contact, combedDist, featureAt, getTerrainHeight, nearestRun, offPiste, onStrip, surfaceHeight, layPieces, LIFT_LINES } from '../js/world.js';
import { buildings, stops } from '../js/places.js';
import { stands } from '../js/craft.js';
import { helps } from '../js/firstaid.js';
import { courses } from '../js/races.js';
import { massCourses } from '../js/mass.js';
import { givers } from '../js/missions.js';
import { plots, Homes } from '../js/homes.js';
import { buyHome, cleanGuestHome, cleanHome, homeMessage, moveHome, newHome } from '../js/homesave.js';
import { ParkRun, Parks, endNear, pieceOf, spot, stripNear, stripOf } from '../js/parks.js';
import { EXTRAS, HALF, LENGTH, MOST, OPEN, PIECES, TINTS, addPiece, buyExtra, cleanGuestPark, cleanPark, fits, movePiece, newPark, openPark, parkMessage, place, scoreRun, storePiece, stored, tintPark } from '../js/parksave.js';
import { cleanProfile } from '../js/profile.js';
import { Player } from '../js/physics.js';
import { Tricks } from '../js/tricks.js';

const json = (o) => JSON.parse(JSON.stringify(o)), rich = () => ({ ...cleanProfile({}), money: 1e6 });
test('every cabin has a strip near it: groomed, level across, evenly steep and clear of everything', () => {
  assert.deepEqual(STRIPS.map((q) => q.area), areas.map((a) => a.id)); assert.deepEqual([STRIP.L, STRIP.half], [LENGTH, HALF]);
  for (const q of STRIPS) {
    const at = (s, w) => { const p = spot(q, s, w); return getTerrainHeight(p.x, p.z); };
    for (let s = 0; s <= LENGTH; s += 10) {
      const p = spot(q, s, 0), slope = (at(s - 2, 0) - at(s + 2, 0)) / 4; assert.ok(slope > 0.1 && slope < 0.32, `${q.area} ${s} slope ${slope}`); assert.ok(Math.abs(at(s, -14) - at(s, 14)) < 0.05, `${q.area} ${s} leans`); assert.ok(offPiste(p.x, p.z) < 0.01); assert.ok(nearestRun(p.x, p.z).dist > HALF + 5, q.area + ' on a run');
      for (let w = -14; w <= 14; w += 2) { const o = spot(q, s, w), c = contact(o.x, getTerrainHeight(o.x, o.z) + 0.4, o.z, 0.5); assert.ok(!c || (c.kind === 'pylon' && s === 10 && Math.abs(Math.abs(w) - 8) < 1.5), `${q.area} ${s} ${w} ${c?.kind}`); assert.equal(featureAt(o.x, o.z), null); }
      for (const o of [...buildings, ...stops, ...stands, ...helps, ...givers, ...courses.map((c) => c.marker), ...massCourses.map((c) => c.marker)]) assert.ok(Math.hypot(o.x - p.x, o.z - p.z) > 22, `${q.area} too close to ${o.name || o.sign || o.kind}`);
    }
    for (let s = LENGTH; s < LENGTH + 40; s += 4) for (let w = -12; w <= 12; w += 4) { const o = spot(q, s, w), c = contact(o.x, getTerrainHeight(o.x, o.z) + 0.4, o.z, 0.5); assert.ok(!c, `${q.area} ${c?.kind} in the run-out at ${s} ${w}`); }
    const plot = plots.find((o) => o.area === q.area); assert.ok(Math.hypot(plot.x - q.x, plot.z - q.z) < 190); assert.equal(stripNear(q.gate.x, q.gate.z), q); assert.equal(endNear(q.end.x, q.end.z), q);
    for (const r of [q.gate, q.end]) assert.ok(!contact(r.x, r.y + 0.4, r.z, 0.6), q.area + ' ring blocked');
    // From its end one can ride on to a run.
    const p = new Player('ski'); p.placeAt(q.end.x, q.end.z); let reached = false; for (let i = 0; i < 40 / DT && !reached; i++) { if (i % 60 === 0) { const { run } = nearestRun(p.pos.x, p.pos.z), t = run.at(run.v(p.pos.x, p.pos.z) + 45); p.goal = Math.atan2(t.x - p.pos.x, t.z - p.pos.z); } const e = Math.atan2(Math.sin(p.goal - p.yaw), Math.cos(p.goal - p.yaw)); p.step(DT, { ...none, steer: Math.max(-1, Math.min(1, e * 2)), fwd: p.speed < 7, back: p.speed > 13 }); if (p.mode === 'crash') p.placeAt(p.pos.x + 2, p.pos.z + 2); reached = nearestRun(p.pos.x, p.pos.z).dist < -2; } assert.ok(reached, q.area + ' has no way out');
  }
});
test('every piece can be ridden like those in the public park', () => {
  for (const q of [STRIPS[0], stripOf('vogel')]) for (const [id, it] of Object.entries(PIECES)) {
    const f = pieceOf(q, [id, 40, 0, 0]); layPieces(q.area, [f]); const p = approach(new Player('ski'), f, it.kind === 'bigair' ? 19 : 11, 0, 5); let on = 0, air = 0, land = null;
    for (let i = 0; i < 7 / DT && onStrip(q, p.pos.x, p.pos.z).s < 190; i++) { p.step(DT, none); if (p.feature?.id === id) on++; if (p.airborne) air += DT; for (const e of p.events.splice(0)) if (e.type === 'land') land = e; assert.notEqual(p.mode, 'crash', `${q.area} ${id} crash at ${onStrip(q, p.pos.x, p.pos.z).s.toFixed(0)}`); }
    assert.ok(on > 10, id); assert.ok(Number.isFinite(p.pos.y)); if (['kicker', 'table', 'bigair', 'funbox'].includes(it.kind)) assert.ok(air > 0.4, `${id} no jump ${air}`);
    if (['rail', 'box', 'log'].includes(it.kind)) assert.ok(on * DT > (it.L * 0.6) / 14, `${id} fell off after ${on * DT}`); assert.ok(p.speed > 6, id + ' stopped');
  }
  for (const q of STRIPS) layPieces(q.area, []);
});
test('pieces are bought, moved, stored and put back; they never overlap', () => {
  const p = rich(); assert.ok(openPark(p)); buyHome(p, 'vogel'); let left = p.money; const paid = (no, n) => { assert.equal(no, ''); left -= n; assert.equal(p.money, left); };
  paid(openPark(p), OPEN); assert.ok(openPark(p)); const k = p.home.park; assert.equal(k.list.length, 3); k.list.forEach((o, i) => assert.ok(fits(k.list, o, i)));
  paid(addPiece(p, 'table2'), PIECES.table2.price); const i = k.list.length - 1; storePiece(k, i); assert.equal(stored(k, 'table2'), 1); paid(addPiece(p, 'table2'), 0); assert.equal(stored(k, 'table2'), 0);
  const [, s, w] = k.list[0]; assert.ok(movePiece(k, i, s, w, 0), 'on top of another'); assert.ok(movePiece(k, i, 190, 0, 0)); assert.ok(movePiece(k, i, 60, 14, 0)); assert.ok(movePiece(k, 1, k.list[1][1], k.list[1][2], 4)); assert.equal(movePiece(k, 1, k.list[1][1], k.list[1][2], 1), ''); assert.ok(addPiece(p, '__proto__'));
  for (let n = 0; n < 30; n++) addPiece(p, 'rail'); assert.equal(k.list.length, MOST); const before = p.money; assert.ok(addPiece(p, 'rail')); assert.equal(p.money, before); k.list.forEach((o, n) => assert.ok(fits(k.list, o, n)));
  k.list.length = 0; left = p.money; paid(addPiece(p, 'air'), PIECES.air.price); paid(addPiece(p, 'air'), PIECES.air.price); left = p.money; while (!addPiece(p, 'air')) left -= PIECES.air.price; assert.equal(p.money, left, 'no room, no charge');
  paid(tintPark(p, 'green'), TINTS.green.price); paid(tintPark(p, 'blue'), 0); paid(tintPark(p, 'green'), 0); paid(buyExtra(p, 'lights'), EXTRAS.lights.price); assert.ok(buyExtra(p, 'lights'));
  assert.deepEqual(cleanProfile(json(p)).home, p.home); moveHome(p, 'krvavec'); assert.equal(p.home.park, k, 'moves with the cabin'); const poor = { ...cleanProfile({}), home: { ...newHome('vogel'), park: newPark() } }; assert.match(addPiece(poor, 'air'), /Fali ti/); assert.equal(poor.home.park.list.length, 3);
});
test('forged saves and messages give a sane park or none', () => {
  for (const k of [null, 5, [], {}, { have: 3 }]) assert.equal(cleanPark(k), null); assert.equal(cleanHome({ ...newHome('vogel'), park: 'x' }).park, null);
  const k = cleanPark({ have: { rail: 1, air: -4, __proto__: 3, toString: 5 }, list: [['rail', 40, 0, 0], ['rail', 90, 0, 0], ['air', 100, 0, 0], ['rail', 1e9, 0, 0], ['rail', 60, NaN, 0], 7, ['constructor', 40, 5, 0]], tint: 'black', tints: 'black', extra: ['lights', 'lights', 'x'], tops: [['<b>Ana', 1e9], ['Bo', 5], ['Bo', 9], [null, 4]] });
  assert.deepEqual(k.list, [['rail', 40, 0, 0]]); assert.equal(k.tint, 'blue'); assert.deepEqual(k.extra, ['lights']); assert.deepEqual(k.tops, [['Bo', 5]]);
  const p = newPark(); p.tint = 'pink'; scoreRun(p, 'Ana', 900); const g = cleanGuestHome(json(homeMessage({ ...newHome('vogel'), park: p }, [], []).h)).park; assert.deepEqual([g.list, g.tint, g.tops], [p.list, 'pink', [['Ana', 900]]]); assert.equal(cleanGuestHome(json(homeMessage(newHome('vogel'), [], []).h)).park, null);
  assert.deepEqual(cleanGuestPark({ l: [[-1, 20, 0, 0], ['x', 1], [99, 20, 0, 0], null, [5, 40, 0, 0], [5, 41, 0, 0]] }).list, [['box', 40, 0, 0]]); assert.ok(JSON.stringify(parkMessage(p)).length < 700);
  for (let i = 0; i < 9; i++) scoreRun(p, 'N' + i, 100 * i + 50); assert.equal(p.tops.length, 5); assert.equal(scoreRun(p, 'Ana', 200), false); assert.equal(p.tops.filter(([n]) => n === 'Ana').length, 1); assert.equal(p.tops[0][1], 900); assert.equal(scoreRun(p, 'Bo', 1000), true);
});
test('everybody in the room rides the same park, and runs through it are written down by its owner', () => {
  const bus = [], room = {}, person = (id, nick) => {
    const profile = { nick, home: { ...newHome('vogel'), park: newPark() } }, net = { id, tell: (m, to) => bus.push([id, json(m), to?.id]) }, homes = new Homes({ profile, net, nick: () => nick, cups: () => [], medals: () => [], looks: () => ({}), people: () => Object.values(room).filter((o) => o.id !== id).map((o) => ({ id: o.id, nick: o.nick })) }), player = new Player('ski'), said = [], parks = new Parks({ homes, net, player, save() {}, told: (...a) => said.push(a) }); return (room[id] = { id, nick, profile, homes, parks, player, said });
  }, flow = () => { while (bus.length) { const [from, m, to] = bus.shift(); for (const o of Object.values(room)) if (o.id !== from && (!to || to === o.id)) (m.k === 'ho' ? o.homes : o.parks).hear({ id: from, nick: room[from].nick }, m); } };
  const a = person('aa', 'Ana'), b = person('bb', 'Bo'); a.homes.tell(); b.homes.tell(); flow(); const up = () => [a, b].map((o) => o.parks.stands('vogel').nick); assert.deepEqual(up(), ['Ana', 'Ana']);
  b.parks.mineUp(); flow(); assert.deepEqual(up(), ['Bo', 'Bo']); a.parks.choose('vogel', 'aa'); b.parks.choose('vogel', 'bb'); flow(); assert.equal(new Set(up()).size, 1, 'both at once still agree');
  a.parks.choose('vogel', 'bb'); flow(); assert.deepEqual(up(), ['Bo', 'Bo']); const c = person('cc', 'Cici'); a.parks.tell({ id: 'cc' }); a.homes.tell({ id: 'cc' }); b.homes.tell({ id: 'cc' }); flow(); assert.equal(c.parks.stands('vogel').nick, 'Bo');
  assert.ok(a.parks.rode('vogel', 'Ana', 4200).best); flow(); assert.deepEqual(b.profile.home.park.tops, [['Ana', 4200]]); assert.deepEqual(b.said, [['Ana', 4200, true]]); assert.deepEqual(a.parks.stands('vogel').park.tops, [['Ana', 4200]]); assert.equal(b.parks.rode('vogel', 'Bo', 100).best, false); flow(); assert.equal(a.parks.stands('vogel').park.tops.length, 2);
  for (const m of [{ k: 'pr', to: 'bb', p: 1e9 }, { k: 'pr', to: 'bb', p: '7' }, { k: 'pr', to: 'aa', p: -1 }, { k: 'pk', a: 'mars', o: 'x', n: 1 }, { k: 'pk', a: 'vogel', o: 7, n: 99 }]) b.parks.hear({ id: 'aa', nick: 'Ana' }, m); assert.equal(b.profile.home.park.tops.length, 2); assert.equal(up()[1], 'Bo');
  // Nothing changes under somebody who rides there.
  const q = stripOf('vogel'), at = spot(q, 60, 0); b.parks.lay(); assert.equal(q.pieces.length, 3); a.parks.lay(); a.player.placeAt(at.x, at.z); a.player.vel.set(5, 0, 5); a.parks.shown.set('vogel', 'old'); a.parks.version++; assert.equal(a.parks.lay().length, 0); a.player.vel.set(0, 0, 0); assert.equal(a.parks.lay().length, 1); assert.equal(a.parks.lay().length, 0);
  delete room.bb; for (const o of [a, c]) o.homes.gone('bb'); assert.deepEqual([a, c].map((o) => o.parks.stands('vogel').nick), ['Ana', 'Ana']); layPieces('vogel', []);
});
test('a run counts from the gate to the end, with the last trick, and a fall ends it', () => {
  const q = STRIPS[0], p = new Player('ski'), go = (r, s, w = 0, busy = false, free = true) => { const o = spot(q, s, w); p.pos.set(o.x, surfaceHeight(o.x, o.z), o.z); p.vel.set(q.dx * 9, 0, q.dz * 9); return r.update(0.1, p, q, free, busy); };
  let r = new ParkRun(); go(r, 5); assert.ok(r.on); r.combo(500); go(r, 100); r.combo(700); assert.equal(go(r, 196, 0, true), null); r.combo(300); assert.deepEqual(go(r, 199), { strip: q, points: 1500 }); assert.equal(go(r, 199), null);
  r = new ParkRun(); go(r, 90); assert.equal(r.on, null, 'must start at the gate'); go(r, 8); r.combo(9); p.mode = 'crash'; assert.equal(go(r, 60), null); p.mode = 'ground'; assert.equal(go(r, 199), null); go(r, 8); r.combo(9); go(r, 60, 40); assert.equal(go(r, 199), null); go(r, 8); assert.equal(go(r, 199), null, 'nothing done'); go(r, 8); r.combo(9); go(r, 50, 0, false, false); assert.equal(go(r, 199), null);
  // Rails of an own park give points like any other.
  const f = pieceOf(q, ['bow', 40, 0, 0]); layPieces(q.area, [f]); const me = approach(new Player('ski'), f, 10, 0, 4), t = new Tricks(() => 0.5); let got = 0; for (let i = 0; i < 6 / DT; i++) { me.step(DT, t.input(me, { ...none, steer: me.grinding ? Math.sign(me.balance) : 0 })); t.step(DT, me); me.events.length = 0; for (const e of t.events.splice(0)) if (e.type === 'bank') got += e.points; } assert.ok(got > 50, `grind gave ${got}`); layPieces(q.area, []);
});
