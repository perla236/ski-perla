// The winter night: markets that can be reached, fireworks everybody sees alike, a torch column one can follow, fires that warm.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as W from '../js/world.js';
import { BIG, FLARE, KINDS, MIDNIGHT, RISE, SHOW, Winter, booths, burstOf, fires, glows, markets, newYear, shotsOf, showAt } from '../js/winter.js';
import { BAUBLE, PACKS, ROCKETS, cleanWinter } from '../js/wintersave.js';
import { COLUMN, Events, SLOT, TORCHES, columnAt, eventOf, kindAt, tierOf } from '../js/events.js';
import { DAY, hourAt } from '../js/sky.js';
import { Player, wrapAngle } from '../js/physics.js';
import { WinterFolk } from '../js/winterfolk.js';
import { cleanProfile, cleanLook } from '../js/profile.js';
import { byId, menuOf, FOOD } from '../js/economy.js';
import { Body } from '../js/body.js';
import { pack, unpack } from '../js/net.js';
import { lifts } from '../js/lifts.js';
import { stops } from '../js/places.js';
import { places } from '../js/map.js';

const H = W.getTerrainHeight, flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function night(more = {}) {
  const log = [], sent = [], got = [], profile = { ...cleanProfile({}), money: 500 }, player = { pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, speed: 0, mode: 'walk', onFoot: true, inside: null, craft: null }; let now = 1e6 * DAY + 100;
  const w = new Winter({ player, profile, body: new Body({ hp: 50, stamina: 10 }), net: { tell: (m) => sent.push(m) }, now: () => now, busy: () => false, near: () => more.near || [], save() {}, gain: (p) => { profile.money += p.money; profile.xp += p.xp; }, won: (id) => { got.push(id); profile.owned.push(id); }, message: (...a) => log.push(a), say: (t) => log.push([t]), sound() {}, sky: (...a) => log.push(['sky', ...a]), shop: (s) => log.push(['shop', s]) });
  return { w, player, profile, log, sent, got, at(o) { Object.assign(player.pos, { x: o.x, y: H(o.x, o.z), z: o.z }); }, clock: (t) => { now = t; }, get now() { return now; } };
}

test('a market in every valley: clear of runs, lifts and doors, and one can walk to every stall, Santa and the fire', () => {
  assert.equal(markets.length, 6); assert.equal(booths.length, 36); assert.equal(fires.length, 12);
  for (const m of markets) {
    assert.equal(W.areaAt(m.x, m.z).id, m.area); assert.ok(places.some((p) => p.kind === 'market' && flat(p, m) < 12), m.area);
    for (let x = -15; x <= 15; x += 3) for (let z = -10; z <= 11; z += 3) { const c = Math.cos(m.yaw), s = Math.sin(m.yaw), px = m.x + x * c + z * s, pz = m.z - x * s + z * c; assert.ok(W.combedDist(px, pz) > 0, `${m.area} on a run`); }
    assert.ok(stops.every((s) => flat(s, m) > 18), m.area); assert.ok(lifts.every((l) => flat(l.load, m) > 20), m.area);
    // Flood fill on foot from the arch
    const open = new Set(), key = (i, j) => i + ',' + j, free = (i, j) => { const x = m.arch.x + i * 0.5, z = m.arch.z + j * 0.5; return !W.contact(x, H(x, z) + 0.4, z, 0.4); }, todo = [[0, 0]]; assert.ok(free(0, 0), m.area + ' arch'); open.add('0,0');
    while (todo.length) { const [i, j] = todo.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = key(i + a, j + b); if (Math.abs(i + a) > 70 || Math.abs(j + b) > 70 || open.has(k) || !free(i + a, j + b)) continue; open.add(k); todo.push([i + a, j + b]); } }
    const reach = (o) => [...open].some((k) => { const [i, j] = k.split(',').map(Number); return Math.hypot(m.arch.x + i * 0.5 - o.x, m.arch.z + j * 0.5 - o.z) < 0.6; });
    for (const s of m.stalls) assert.ok(reach(s.door), `${m.area} ${s.sign}`); assert.ok(reach(m.santa), m.area + ' santa');
  }
  for (const f of fires) { assert.ok(W.contact(f.x, f.y + 0.3, f.z, 0.3), 'fire is solid'); const c = [0, 1, 2, 3, 4, 5, 6, 7].filter((i) => { const x = f.x + Math.sin(i * 0.785) * 2, z = f.z + Math.cos(i * 0.785) * 2; return !W.contact(x, H(x, z) + 0.4, z, 0.4); }); assert.ok(c.length >= 4, `fire ${f.i}: ${c.length}`); }
  assert.ok(glows.every((g) => [g.x, g.y, g.z, g.px, g.pz, g.r].every(Number.isFinite)));
  for (const id of menuOf('BOŽIĆNI SAJAM', 'vogel')) assert.ok(FOOD[id]);
});
test('fireworks: at midnight, the same for everybody, over quickly enough, and a longer show at the real New Year', () => {
  assert.ok(Math.abs(hourAt(MIDNIGHT)) < 0.01 || Math.abs(hourAt(MIDNIGHT) - 24) < 0.01); const t = 1000 * DAY + 5, s = showAt(t); assert.equal(s.start, 1000 * DAY + MIDNIGHT); assert.equal(showAt(s.start + SHOW - 1).start, s.start); assert.equal(showAt(s.start + SHOW + 1).start, s.start + DAY);
  for (let n = 0; n < 6; n++) { const a = shotsOf(s, n); assert.deepEqual(a, shotsOf({ ...s }, n)); assert.ok(a.length > 30 && a.length < 90, String(a.length)); for (const q of a) { assert.ok(flat(q, markets[n]) < 190 && q.h > 55 && q.kind < KINDS.length && q.t < SHOW + 1); } const most = Math.max(...a.map((q) => a.filter((o) => o.t <= q.t && o.t > q.t - RISE - 3).length)); assert.ok(most <= 30, 'at once: ' + most); }
  assert.deepEqual(burstOf(77), burstOf(77));
  const ny = Date.UTC(2026, 11, 31, 23) / 1000; assert.equal(newYear(ny - 100), null); assert.equal(newYear(ny - 10).year, 2027); assert.equal(newYear(ny + 10).start, ny); assert.equal(newYear(ny + BIG + 20), null); assert.equal(newYear(ny + 86400 * 180), null);
  const g = night(); g.at(markets[2]); g.clock(ny - 12); for (let i = 0; i < 30 * 40; i++) { g.clock(ny - 12 + i / 30); g.w.update(1 / 30); } assert.deepEqual(g.log.filter(([, b]) => b === 'do Nove godine').map(([a]) => a), ['10', '9', '8', '7', '6', '5', '4', '3', '2', '1']); assert.equal(g.log.filter(([a]) => a === 'SRETNA 2027!').length, 1);
  const due = shotsOf(newYear(ny), 2).filter((q) => q.t < 27.9).length; assert.ok(Math.abs(g.w.up.filter((q) => flat(q, markets[2]) < 190).length - due) <= 1, `${g.w.up.length} of ${due}`);
});
test('rockets of my own: bought, launched, seen by others, nonsense dropped', () => {
  const g = night(); assert.equal(g.w.launch(), false); assert.equal(g.w.buy(0), ''); assert.equal(g.profile.money, 500 - PACKS[0][1]); assert.equal(g.profile.winter.rockets, 5); assert.equal(g.w.launch(), true); assert.equal(g.w.launch(), false, 'not two at once'); assert.equal(g.profile.winter.rockets, 4); assert.equal(g.w.up.length, 1);
  const m = g.sent.at(-1), f = night(); f.w.hear({ id: 'a', nick: 'A' }, m); assert.equal(f.w.up.length, 1); assert.equal(f.w.up[0].kind, g.w.up[0].kind); f.w.hear({ id: 'a' }, m); assert.equal(f.w.up.length, 1, 'too fast'); for (const bad of [{ ...m, x: NaN }, { ...m, x: 1e9 }, { ...m, s: 1.5 }, { ...m, s: -1 }, { k: 'fl', i: 99 }, { k: 'ku', i: 'x' }]) f.w.hear({ id: 'b' + JSON.stringify(bad) }, bad); assert.equal(f.w.up.length, 1);
  g.profile.money = 1e6; g.profile.winter.rockets = ROCKETS - 1; assert.notEqual(g.w.buy(0), ''); g.profile.money = 0; g.profile.winter.rockets = 0; assert.notEqual(g.w.buy(0), '');
  g.profile.money = 100; g.at(markets[1]); assert.equal(g.w.hang(), ''); assert.equal(g.w.hung[1], 1); assert.equal(g.profile.money, 100 - BAUBLE); g.w.hear({ id: 'c', nick: 'C' }, { k: 'ku', i: 1 }); assert.equal(g.w.hung[1], 2);
  assert.deepEqual(cleanWinter({ rockets: 1e9, gift: -4 }), { rockets: ROCKETS, gift: 0 }); assert.deepEqual(cleanWinter(null), { rockets: 0, gift: 0 }); assert.equal(cleanLook({ head: 'santa' }).head, 'santa');
});
test('Santa once a day, stalls with E, a log on the fire', () => {
  const g = night(), m = markets[3]; g.at(m.santa); assert.match(g.w.hint, /Djed Mraz ima/); assert.ok(g.w.act()); assert.deepEqual(g.got, ['helmet-santa']); assert.ok(byId['helmet-santa'].prize); assert.equal(g.profile.winter.rockets, 3); const had = g.profile.money; g.w.act(); assert.equal(g.profile.money, had); g.clock(g.now + 86400); g.w.act(); assert.equal(g.profile.money, had + 100); assert.equal(g.got.length, 1);
  g.at(m.stalls[0].door); assert.equal(g.w.hint, 'E: KUHANO VINO'); g.w.act(); assert.equal(g.log.at(-1)[1].goods, false); g.at(m.stalls[5].door); g.w.act(); assert.equal(g.log.at(-1)[1].goods, true);
  const f = fires[8]; g.at({ x: f.x + 2, z: f.z }); assert.equal(g.w.hint, 'E: dodaj badnjak'); g.w.act(); assert.equal(g.w.flare[8], FLARE); assert.deepEqual(g.sent.at(-1), { k: 'fl', i: 8 }); assert.equal(g.w.hint, '');
  const { body } = g.w, s = body.stamina, h = body.hp; for (let i = 0; i < 50; i++) g.w.update(0.1); assert.ok(body.stamina > s + 30 && body.hp > h + 6); assert.ok(g.w.warming); g.player.speed = 2; assert.ok(!g.w.warming);
  const c = night({ near: [{ x: f.x, z: f.z + 2 }] }); c.at({ x: f.x + 2, z: f.z }); for (let i = 0; i < 320; i++) c.w.update(0.1); assert.equal(c.profile.xp, 10);
});
test('torch run: once a night just before midnight, another valley each time, down to the fires', () => {
  const seen = new Set(); for (let k = 0; k < 6; k++) { const n = (5000 + k) * 6 + 4, e = eventOf(n); assert.equal(kindAt(n), 'torch'); seen.add(e.place); assert.equal(((e.end - MIDNIGHT) % DAY + DAY) % DAY, DAY - 30); assert.ok(hourAt(e.start) > 20); let last = columnAt(e, 0, 0);
    for (let t = 0; t <= 74; t += 0.5) { const q = columnAt(e, t, 0); assert.ok(flat(q, last) < 6.8, `${e.place} ${t}`); assert.ok(q.v > e.run.z1 || W.combedDist(q.x, q.z) <= 0.5, `${e.place} leaves the run at ${t}`); assert.equal(W.contact(q.x, W.surfaceHeight(q.x, q.z) + 0.4, q.z, 0.4), null, `${e.place} hits something at ${t}`); last = q; }
    assert.ok(last.v >= e.run.z1 - 2, 'arrives'); assert.ok(flat(last, markets.find((m) => m.area === e.run.area.id)) < 330, 'near the market'); for (let i = 0; i < COLUMN; i++) { const a = columnAt(e, 140, i); assert.equal(W.contact(a.x, H(a.x, a.z) + 0.4, a.z, 0.3), null, `${e.place} end ${i}`); for (let j = 0; j < i; j++) assert.ok(flat(a, columnAt(e, 140, j)) > 0.8, `${e.place} ${i} on ${j}`); } }
  assert.equal(seen.size, 6); assert.equal(TORCHES.length, 6);
});
test('one can keep up with the column by braking and pushing, on skis and a board', () => {
  for (let k = 0; k < 6; k++) for (const style of ['ski', 'board']) {
    const n = (6000 + k) * 6 + 4, e = eventOf(n), p = new Player(style), log = []; let now = e.start; const ev = new Events({ player: p, net: { tell() {} }, now: () => now, enabled: () => true, free: () => true, place: (q) => { p.placeAt(q.x, q.z); p.yaw = q.yaw; }, message: (...a) => log.push(a), say() {}, gain: (q) => log.push(q), nick: () => 'Ja', sound() {}, rumble() {}, caught() {} });
    ev.update(0); ev.go(); assert.ok(ev.lit);
    for (; now < e.end + 0.1; now += 1 / 60) { const q = columnAt(e, now - e.start, 6), v = e.run.v(p.pos.x, p.pos.z), aim = e.run.at(v + 14, 0), d = wrapAngle(Math.atan2(aim.x - p.pos.x, aim.z - p.pos.z) - p.yaw), gap = q.v - v; p.step(1 / 60, { steer: Math.max(-1, Math.min(1, d * 2)), left: d > 0.05, right: d < -0.05, fwd: gap > 2, back: gap < -2 || p.speed > 13, jump: false, jumpHeld: false }); p.events.length = 0; ev.update(1 / 60); }
    assert.ok(tierOf('torch', ev.score) === 3, `${e.place} ${style}: ${Math.round(ev.score)} %`); assert.ok(log.some((o) => o.money === 260));
  }
});
test('people: sellers behind counters, nobody inside a wall, torches and warm hands go over the net', () => {
  let now = 0; const f = new WinterFolk(() => now); f.make(); for (const m of markets) { f.update(0.1, m, null); assert.equal(f.list.length, 18); for (const g of f.list.slice(6)) { const { x, y, z } = g.p.pos; assert.equal(W.contact(x, y + 0.4, z, 0.25), null, `${m.area} ${x.toFixed(1)} ${z.toFixed(1)}`); } }
  const e = eventOf(7000 * 6 + 4); now = e.start + 20; f.update(0.02, columnAt(e, 20, 3), e); assert.equal(f.list.filter((o) => o.p.torch).length, COLUMN); f.update(0.02, { x: 0, z: -1400 }, null); now = e.end + 200; f.update(0.02, { x: 0, z: -1400 }, null); assert.equal(f.list.length, 0);
  const p = new Player('ski'); p.torch = true; assert.equal(unpack(pack(p, 1)).torch, true); assert.equal(unpack(pack(p, 1)).warm, false); p.torch = false; p.warm = true; assert.equal(unpack(pack(p, 1)).warm, true); assert.equal(SLOT, 240);
});
