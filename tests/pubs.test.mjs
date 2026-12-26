// A pub of your own: where it stands, what is in it, how good it is, what it earns, and what the others may tell about theirs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { areas, contact, getTerrainHeight, offPiste, surfaceHeight } from '../js/world.js';
import { places } from '../js/map.js';
import { local } from '../js/homes.js';
import { Pubs, PARTY, GRACE, TERRACE, W, D, eveningOf, isEvening, pubAt, pubPlotOf, pubPlots, pubSize } from '../js/pubs.js';
import { CLEAN, GROUPS, LEVELS, MESS, MOVE, WAITERS, buyPub, choosePub, cleanGuestPub, cleanPub, empty, growPub, guestsAt, hire, marks, movePub, newPub, offerOf, perMinute, pubMessage, rating, serveToo, tidy } from '../js/pubsave.js';
import { Shift, TIME, WALK, poured } from '../js/pubjob.js';
import { keepInside, roomOf, spotAt, isDeep } from '../js/rooms.js';
import { cleanProfile } from '../js/profile.js';
import { DAY, hourAt } from '../js/sky.js';

const EVENING = (() => { for (let t = 5e6; ; t += 10) if (Math.abs(hourAt(t) - 20) < 0.2) return t; })(), NOON = EVENING - DAY / 3, full = (level, more = {}) => ({ ...newPub('vogel'), done: CLEAN, waiter: 'stef', level, ...more });
function room(o = {}) {
  const r = { t: EVENING, told: [], said: [], big: [], here: null, saved: 0, xp: 0 }, profile = { ...cleanProfile({}), money: 1e5, pub: null, ...o.profile }; r.profile = profile;
  r.pubs = new Pubs({ profile, net: { id: 'me', tell: (m, to) => r.told.push(JSON.parse(JSON.stringify(to ? { ...m, to } : m))) }, nick: () => 'ja', now: () => r.t, snows: () => false, people: () => [{ id: 'b', nick: 'Bea' }], inside: () => r.here, save: () => r.saved++, gain: (p) => { profile.money += p.money; r.xp += p.xp; }, message: (...a) => r.big.push(a[0]), say: (t) => r.said.push(t), changed: () => {}, visitors: () => o.visitors || 0 });
  r.go = (s, dt = 0.5) => { for (let i = 0; i < s; i += dt) { r.t += dt; r.pubs.update(dt); } }; return r;
}
test('every mountain has a level place for a pub, clear of everything, with a free door', () => {
  assert.deepEqual(pubPlots.map((p) => p.area), areas.map((a) => a.id));
  for (const p of pubPlots) {
    const hs = []; for (let x = -W / 2 - 1; x <= W / 2 + TERRACE[0] + 1; x += 1.2) for (let z = -D / 2 - 1; z <= D / 2 + 3.5; z += 1.2) { const q = local(p, x, z); hs.push(getTerrainHeight(q.x, q.z)); assert.ok(offPiste(q.x, q.z) > 2, `${p.area} on the run`); if (Math.abs(x) > W / 2 + 0.7 || Math.abs(z) > D / 2 + 0.7) { const c = contact(q.x, surfaceHeight(q.x, q.z) + 0.5, q.z, 0.3); assert.ok(!c || c.kind === 'building', `${p.area} ${c?.kind}`); } }
    assert.ok(Math.max(...hs) - Math.min(...hs) < 4.5, p.area); for (const o of places) if (o.kind !== 'pub') assert.ok(Math.hypot(o.x - p.x, o.z - p.z) > 25, `${p.area} ${o.name}`);
    for (const n of [1, 2, 3, 1]) { pubSize(p, n); assert.ok(!contact(p.door.x, surfaceHeight(p.door.x, p.door.z) + 0.4, p.door.z, 0.6), p.area); const q = local(p, W / 2 + TERRACE[0] / 2, 0.6); assert.equal(contact(q.x, p.y + 1.4, q.z, 0.3)?.kind, n > 1 ? 'building' : undefined); } assert.equal(pubAt(p.door.x, p.door.z), p);
  }
});
test('one can walk to everything in every pub, and nothing stands in anything else', () => {
  const { pubs } = room(), plot = pubPlots[0], step = 0.2;
  for (const level of [1, 2, 3]) for (const seats in GROUPS.seats.list) for (const game in GROUPS.game.list) for (const stage of level > 1 ? ['none', 'band'] : ['none']) for (const party of [0, 1e12]) for (const done of [0, CLEAN]) {
    if ((level < 2 && game === 'pool') || (!done && (game !== 'none' || party))) continue; const pub = full(level, { done, rep: 100, set: { ...newPub('vogel').set, seats, game, stage, corner: 'tree' } }), r = roomOf(pubs.stop(plot, { id: 'x', nick: 'x', mine: true, pub, party })), tag = [level, seats, game, stage, done, !!party].join(' ');
    const free = (x, z) => { const p = { x: r.x + x, z: r.z + z }; keepInside(r, p); return Math.hypot(p.x - r.x - x, p.z - r.z - z) < 0.01; }, first = [Math.round(r.enter.x / step), Math.round(r.enter.z / step)], todo = [first], seen = new Set([first.join()]), found = new Set(); assert.ok(isDeep(r.y)); assert.ok(free(r.enter.x, r.enter.z), tag);
    while (todo.length) { const [i, j] = todo.pop(), at = spotAt(r, r.x + i * step, r.z + j * step); if (at) found.add(at); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = [i + a, j + b]; if (!seen.has(k.join()) && free(k[0] * step, k[1] * step)) { seen.add(k.join()); todo.push(k); } } }
    for (const s of r.spots) assert.ok(found.has(s), `${tag}: ${s.what} ${s.n ?? ''}`); if (!done) { assert.equal(r.spots.filter((s) => s.what === 'mess').length, MESS.length); continue; }
    r.items.forEach((a, i) => { const A = r.solids[i]; assert.ok(Math.abs(A.x) + A.hw < r.w / 2 + 0.16 && Math.abs(A.z) + A.hd < r.d / 2 + 0.16, `${tag} ${a.type} in the wall`); for (let k = i + 1; k < r.items.length; k++) { const B = r.solids[k]; assert.ok(!(Math.abs(A.x - B.x) < A.hw + B.hw - 0.06 && Math.abs(A.z - B.z) < A.hd + B.hd - 0.06), `${tag} ${a.type} in ${r.items[k].type}`); } });
    assert.ok(r.guests.length > 1 && r.guests.length <= 20, `${tag} ${r.guests.length}`); if (party) assert.ok(r.guests.some((g) => g.dance));
  }
});
test('a pub costs what it says, and has to be cleaned before it opens', () => {
  const p = { ...cleanProfile({}), money: 1e6 }; let left = p.money; const paid = (no, n) => { assert.equal(no, ''); left -= n; assert.equal(p.money, left); };
  assert.ok(growPub(p) && choosePub(p, 'bar', 'ice') && movePub(p, 'vogel') && hire(p, 'stef') && serveToo(p, 'caj')); paid(buyPub(p, 'vogel'), LEVELS[1].price); assert.ok(buyPub(p, 'krvavec')); assert.ok(growPub(p), 'not while it is a ruin'); assert.equal(guestsAt({ ...p.pub, waiter: 'stef' }, 12), 0);
  for (let i = 0; i < MESS.length; i++) p.pub.done |= 1 << i; assert.ok(tidy(p.pub)); paid(movePub(p, 'krvavec'), MOVE); assert.ok(choosePub(p, 'stage', 'mic')); assert.ok(choosePub(p, 'game', 'pool'), 'no room yet'); assert.ok(hire(p, 'luka')); paid(growPub(p), LEVELS[2].price); paid(choosePub(p, 'game', 'pool'), 1200); paid(choosePub(p, 'game', 'none'), 0); paid(choosePub(p, 'game', 'pool'), 0); assert.equal(hire(p, 'luka'), '');
  for (const bad of ['__proto__', 'x', undefined]) { assert.ok(choosePub(p, 'wall', bad)); assert.ok(choosePub(p, bad, 'pine')); assert.ok(serveToo(p, bad)); } assert.ok(hire(p, '__proto__')); assert.equal(hire(p, null), '');
  const poor = cleanProfile({}); assert.match(buyPub(poor, 'vogel'), /Fali ti 4800 €/); assert.equal(poor.pub, null);
  p.pub.till = 12.7; assert.equal(empty(p), 12); left += 12; assert.equal(p.money, left); assert.ok(p.pub.till < 1); assert.equal(empty(p), 0); assert.deepEqual(cleanProfile(JSON.parse(JSON.stringify(p))).pub, p.pub);
});
test('the menu holds what fits and always something', () => { const p = { pub: full(1) }; for (const id of offerOf('vogel')) serveToo(p, id); assert.equal(p.pub.menu.length, LEVELS[1].dishes); for (const id of [...p.pub.menu]) serveToo(p, id); assert.equal(p.pub.menu.length, 1); assert.ok(serveToo(p, 'cevapi'), 'only from this mountain'); assert.ok(serveToo(p, 'pregled')); });
test('a better pub has more guests and earns more; nobody comes without a waiter', () => {
  const poor = full(1), good = full(3, { waiter: 'luka', rep: 90, menu: ['caj', 'pivo', 'jota', 'strudla', 'ricet', 'kava'], set: { ...poor.set, seats: 'booths', bar: 'ice', ball: 'disco', game: 'pool', stage: 'band', wallart: 'neon' } }), at = (p, h, ...m) => { const n = guestsAt(p, h, ...m); return perMinute(p, n, m[1]); };
  assert.ok(rating(good) > 90 && rating(good) <= 100 && rating(poor) < 35); assert.ok(at(good, 12) > at(poor, 12) * 4); assert.ok(at(good, 12) > at(good, 3)); assert.ok(at(good, 12) < 90, String(at(good, 12))); assert.ok(at(poor, 12) > 2); assert.equal(guestsAt({ ...good, waiter: null }, 12), 0); assert.ok(guestsAt(good, 12) <= LEVELS[3].seats);
  assert.ok(at({ ...poor, price: 2 }, 12) < at(poor, 12), 'a poor pub cannot be dear'); assert.ok(at({ ...good, price: 2 }, 12) > at(good, 12)); for (const p of [poor, good]) for (const [k, v] of Object.entries(marks(p))) assert.ok(v >= 0, k); assert.ok(Object.values(WAITERS).every((w) => w.wage > 0));
});
test('the till fills while one skis, up to the brim', () => {
  const r = room({ profile: { pub: full(1, { menu: ['jota', 'pivo'] }) } }); r.t = NOON; r.go(60); const { till } = r.profile.pub; assert.ok(till > 1 && till < 20, String(till)); r.profile.pub.till = 599.9; r.go(60); assert.equal(r.profile.pub.till, 600); assert.equal(r.said.filter((s) => /puna/.test(s)).length, 1);
  const shut = room({ profile: { pub: full(1, { waiter: null }) } }); shut.go(60); assert.equal(shut.profile.pub.till, 0); const ruin = room({ profile: { pub: newPub('vogel') } }); ruin.go(60); assert.equal(ruin.profile.pub.till, 0);
});
test('a party: in the evening, once, for everybody in the room', () => {
  const r = room({ profile: { pub: full(2) }, visitors: 2 }), { pubs, profile } = r, left = profile.money; r.t = NOON; assert.match(pubs.startParty(), /18/); r.t = EVENING; const before = guestsAt(profile.pub, 20); assert.equal(pubs.startParty(), ''); assert.equal(profile.money, left - LEVELS[2].party); assert.ok(pubs.partying && pubs.guests > before); assert.ok(pubs.startParty()); assert.ok(r.told.at(-1).p.t > r.t);
  const { rep } = profile.pub; r.go(PARTY + 2); assert.ok(!pubs.partying); assert.ok(profile.pub.till >= 120); assert.ok(profile.pub.rep > rep + 10); assert.ok(r.xp > 80); assert.match(pubs.startParty(), /Sutra/); r.t += DAY; assert.equal(pubs.startParty(), '');
  for (let t = EVENING; t < EVENING + DAY; t += 20) if (isEvening(t) && t < EVENING + DAY * 0.36) assert.equal(eveningOf(t), eveningOf(EVENING), String(hourAt(t))); assert.notEqual(eveningOf(EVENING + DAY), eveningOf(EVENING));
});
test('the others hear about it, come, and are thanked once', () => {
  const a = room({ profile: { pub: full(2) } }), b = room(); a.pubs.startParty(); b.pubs.hear({ id: 'b', nick: 'Bea' }, a.told.at(-1)); assert.equal(b.pubs.invite.area, 'vogel'); const [who] = b.pubs.on(pubPlotOf('vogel')); assert.ok(who && !who.mine && b.pubs.partyIn(who)); assert.equal(b.pubs.seen(pubPlotOf('vogel')).nick, 'Bea');
  b.here = b.pubs.stop(pubPlotOf('vogel'), who); b.go(GRACE + 60); assert.equal(b.xp, 50); assert.equal(b.pubs.invite, null); b.pubs.gone('b'); assert.equal(b.pubs.on(pubPlotOf('vogel')).length, 0);
  b.pubs.bought(b.here, 7); assert.deepEqual(b.told.at(-1), { k: 'pb', to: 'b', e: 7 }); assert.ok(roomOf(b.here).y > -290, 'deeper than the others may tell'); assert.deepEqual(roomOf(b.here).guests, roomOf(b.pubs.stop(pubPlotOf('vogel'), who)).guests, 'everybody sees the same guests');
});
test('what comes over the network is checked, and nobody can be made rich by it', () => {
  for (const bad of [null, 5, {}, { a: 'x', l: 1 }, { a: 'vogel', l: 9 }, { a: 'vogel', l: 1.5 }]) assert.equal(cleanGuestPub(bad), null); const p = cleanGuestPub({ a: 'vogel', l: 1, d: 999, s: { bar: 'ice', stage: 'band', wall: '__proto__' }, m: ['cevapi', 5, 'caj'], c: 7, r: 'x', w: 'toString', q: NaN, t: 'x' }); assert.equal(p.set.stage, 'none'); assert.equal(p.set.bar, 'ice'); assert.equal(p.waiter, null); assert.deepEqual(p.menu, ['caj']); assert.equal(p.party, 0);
  const mine = full(2, { set: { ...full(2).set, bar: 'copper' }, menu: ['caj', 'jota'] }), back = cleanGuestPub(JSON.parse(JSON.stringify(pubMessage(mine, 50).p))).set; assert.deepEqual(back, mine.set); const r = room(); r.pubs.hear({ id: 'b', nick: 'B' }, { k: 'pu', p: { a: 'vogel', l: 1, t: 1e15 } }); assert.ok(r.pubs.others.get('b').party <= r.t + PARTY + 5);
  const o = room({ profile: { pub: full(1) } }); o.pubs.hear({ id: 'b', nick: 'B' }, { k: 'pb', to: 'c', e: 30 }); assert.equal(o.profile.pub.till, 0, 'paid to somebody else'); for (let i = 0; i < 50; i++) o.pubs.hear({ id: 'b', nick: 'B' }, { k: 'pb', to: 'me', e: 1000 }); assert.equal(o.profile.pub.till, 80); for (const e of [-5, NaN, 'x', Infinity]) o.pubs.hear({ id: 'c', nick: 'C' }, { k: 'pb', to: 'me', e }); assert.equal(o.profile.pub.till, 80);
});
test('what is saved is checked', () => { for (const bad of [null, 3, [], { area: 'x', level: 1 }, { area: 'vogel', level: 0 }]) assert.equal(cleanPub(bad), null); const p = cleanPub({ area: 'vogel', level: 7, done: -1, set: { bar: 'ice' }, have: ['x:y', 5, 'bar:copper'], menu: 'x', price: 9, waiter: 'constructor', till: 1e9, rep: 900, night: 'x' }); assert.equal(p.level, 3); assert.equal(p.set.bar, 'old', 'not paid for'); assert.deepEqual(p.have, ['bar:copper']); assert.equal(p.till, LEVELS[3].till); assert.equal(p.rep, 100); assert.deepEqual(cleanPub(JSON.parse(JSON.stringify(p))), p); });

/** Somebody who works well: takes the one who waits longest and stops the tap in time. */
function work(s, think = 0.5, stop = 0.9) { let t = 0; while (!s.over) { s.update(0.05); if (!s.cup) { t += 0.05; const g = s.guests.filter((g) => g.state === 'wait').sort((a, b) => a.left - b.left)[0]; if (g && t > think) { s.press(s.menu.indexOf(g.wants[0])); t = 0; } } else if (s.held && s.cup.fill > stop) s.release(); } return s; }
const dice = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647, menu = ['caj', 'pivo', 'jota', 'strudla'];
test('a shift pays for quick hands and lasts as long as it says', () => {
  const sum = (o, ...a) => { let n = 0; for (let i = 1; i < 21; i++) n += work(new Shift({ menu, rating: 60, rnd: dice(i * 77), ...o }), ...a).money; return n / 20; }, good = sum({}), slow = sum({}, 4), sloppy = sum({}, 0.5, 0.65); assert.ok(good > 100 && good < 260, String(good)); assert.ok(slow < good * 0.8, `${slow} ${good}`); assert.ok(sloppy < good); assert.ok(sum({ rating: 95 }) > sum({ rating: 20 }));
  const s = work(new Shift({ menu, rating: 60, rnd: dice(5) })); assert.ok(s.stars >= 4 && s.served > 8); assert.equal(s.left, 0); const idle = new Shift({ menu, rating: 60, rnd: dice(5) }); for (let t = 0; t < TIME + 1; t += 0.05) idle.update(0.05); assert.equal(idle.money, 0); assert.equal(idle.stars, 0); assert.ok(idle.lost > 3); assert.ok(idle.events.some((e) => e.k === 'end'));
});
test('a glass can run over, be left half full, or be for nobody', () => {
  const s = new Shift({ menu, rating: 60, rnd: dice(3) }); assert.ok(poured('pivo') && poured('caj') && !poured('jota')); s.press(1); for (let i = 0; i < 60; i++) s.update(0.05); assert.equal(s.cup, null); assert.ok(s.events.some((e) => e.k === 'spill')); s.press(1); s.update(0.2); s.release(); assert.ok(s.cup && !s.held, 'one can go on pouring'); s.press(1); while (s.cup.fill < 0.9) s.update(0.05); s.guests = []; s.release(); assert.ok(s.events.some((e) => e.k === 'nobody'));
  s.press(9); assert.equal(s.cup, null); s.press(2); s.press(1); assert.equal(s.cup.id, 'jota', 'the pot is on the fire'); const g = { slot: 0, look: 0, wants: ['jota', 'jota'], left: 10, most: 15, state: 'wait', t: 0 }; s.guests = [g]; for (let i = 0; i < 45; i++) s.update(0.05); assert.deepEqual(g.wants, ['jota']); assert.equal(g.state, 'wait'); assert.ok(s.money > 0); assert.ok(s.way({ state: 'come', t: WALK / 2 }) === 0.5);
});
