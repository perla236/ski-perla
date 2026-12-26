import test from 'node:test';
import assert from 'node:assert/strict';
import { DT, none } from './helpers.mjs';
import { areas, contact, combedDist, featureAt, getTerrainHeight, surfaceHeight, trees, CHUNK } from '../js/world.js';
import { buildings, stops } from '../js/places.js';
import { stands, freeWay } from '../js/craft.js';
import { helps } from '../js/firstaid.js';
import { lifts } from '../js/lifts.js';
import { courses } from '../js/races.js';
import { massCourses } from '../js/mass.js';
import { givers } from '../js/missions.js';
import { Homes, W, D, DECK, ANNEX, garageAt, local, plotAt, plotOf, plots, size } from '../js/homes.js';
import { GROUPS, LEVELS, MOVE, buyHome, choose, cleanGuestHome, cleanHome, growHome, homeMessage, moveHome, newHome } from '../js/homesave.js';
import { roomOf, keepInside, spotAt, isDeep } from '../js/rooms.js';
import { CUPS, medalsOf, shelf } from '../js/trophies.js';
import { cleanProfile } from '../js/profile.js';
import { cleanBest } from '../js/records.js';
import { Player } from '../js/physics.js';
import { Vehicles } from '../js/vehicles.js';
import { refund } from '../js/craft.js';

const full = (level) => ({ ...newHome('vogel'), level }), rich = () => ({ ...cleanProfile({}), money: 1e6 });
test('every mountain has one free, level plot away from everything else', () => {
  assert.deepEqual(plots.map((p) => p.area), areas.map((a) => a.id));
  for (const p of plots) {
    const hs = []; for (const x of [-W / 2 - DECK, 0, W / 2 + ANNEX]) for (const z of [-D / 2, D / 2 + 3]) { const q = local(p, x, z); hs.push(getTerrainHeight(q.x, q.z)); assert.ok(!featureAt(q.x, q.z), p.area + ' feature'); assert.ok(combedDist(q.x, q.z) > 3, p.area + ' stands on a run'); }
    assert.ok(Math.max(...hs) - Math.min(...hs) < 5, `${p.area} slope ${Math.max(...hs) - Math.min(...hs)}`);
    for (const o of [...buildings, ...stops, ...stands, ...helps, ...givers, ...courses.map((c) => c.marker), ...massCourses.map((c) => c.marker)]) assert.ok(Math.hypot(o.x - p.x, o.z - p.z) > 24, `${p.area} too close to ${o.name || o.sign || o.kind}`);
    for (const l of lifts) { const x = p.x - l.a.x, z = p.z - l.a.z, t = x * l.d.x + z * l.d.z; assert.ok(t < -14 || t > l.L + 14 || Math.abs(x * l.d.z - z * l.d.x) > 12, `${p.area} under ${l.name}`); }
    assert.equal(plotAt(p.door.x, p.door.z), p);
  }
});
test('the door and the garage are free in every size, and a small cabin has nothing invisible beside it', () => {
  for (const p of plots) for (const n of [1, 2, 3, 1]) {
    size(p, n); const at = (o, r) => contact(o.x, surfaceHeight(o.x, o.z) + 0.4, o.z, r); assert.ok(!at(p.door, 0.6), `${p.area} ${n} door ${JSON.stringify(at(p.door, 0.6))}`); assert.ok(!at(p.sled, 1), `${p.area} ${n} sled`); assert.ok(freeWay(p.sled.x, p.sled.z, p.sled.yaw) > 12, `${p.area} ${n} no way out`);
    const inside = (x) => { const q = local(p, x, 0); return contact(q.x, p.y + 1.5, q.z, 0.3)?.kind; }; assert.equal(inside(0), 'building'); assert.equal(inside(-W / 2 - DECK / 2), n > 1 ? 'building' : undefined, p.area); assert.equal(inside(W / 2 + ANNEX / 2), n > 2 ? 'building' : undefined, p.area);
  }
});
test('you can walk to everything in every cabin, whatever stands in it', () => {
  const walk = (level, set, mine = true) => {
    const plot = plots[0], home = { ...full(level), set: { ...full(level).set, ...set } }, homes = new Homes({ profile: { home }, net: { id: 'x' } }), r = roomOf(homes.stop(plot, { id: 'x', nick: 'x', mine, home, cups: [], medals: [] })), step = 0.2, tag = `${level} ${JSON.stringify(set)}`;
    const free = (x, z) => { const p = { x: r.x + x, z: r.z + z }; keepInside(r, p); return Math.hypot(p.x - r.x - x, p.z - r.z - z) < 0.01; }, first = [Math.round(r.enter.x / step), Math.round(r.enter.z / step)]; assert.ok(free(r.enter.x, r.enter.z), tag + ' enters into furniture');
    const todo = [first], found = new Set(), seen = new Set([first.join()]); while (todo.length) { const [i, j] = todo.pop(), at = spotAt(r, r.x + i * step, r.z + j * step); if (at) found.add(at.what); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = [i + a, j + b]; if (!seen.has(k.join()) && Math.abs(k[0] * step) < r.w / 2 && Math.abs(k[1] * step) < r.d / 2 && free(k[0] * step, k[1] * step)) { seen.add(k.join()); todo.push(k); } } }
    for (const q of r.spots) assert.ok(found.has(q.what), `${tag}: ${q.what}`); assert.equal(r.spots.some((s) => s.what === 'plan'), mine); assert.ok(isDeep(r.y)); return r;
  };
  for (const level of [1, 2, 3]) {
    const may = Object.entries(GROUPS).filter(([, g]) => g.from <= level && g.list[Object.keys(g.list)[0]].color === undefined).filter(([g]) => g !== 'bulbs'); let sets = [{}]; for (const [g, { list }] of may) if (!['corner', 'music'].includes(g)) sets = sets.flatMap((s) => Object.keys(list).map((id) => ({ ...s, [g]: id }))); // furniture that can stand in the way, in every combination
    sets.forEach((s, i) => walk(level, { ...s, corner: Object.keys(GROUPS.corner.list)[1 + i % 4], music: ['gramo', 'jukebox'][i % 2] })); walk(level, {}, false);
    // Nothing stands in anything else.
    for (const s of sets) { const { solids, items, w, d } = walk(level, s); solids.forEach((a, i) => { assert.ok(Math.abs(a.x) + a.hw < w / 2 + 0.15 && Math.abs(a.z) + a.hd < d / 2 + 0.15, `${level} ${items[i].type} in the wall`); solids.forEach((b, k) => { if (k <= i || [items[i].type, items[k].type].some((t) => ['bench', 'stool'].includes(t))) return; assert.ok(Math.abs(a.x - b.x) > a.hw + b.hw - 0.06 || Math.abs(a.z - b.z) > a.hd + b.hd - 0.06, `${level} ${items[i].type} in ${items[k].type} ${JSON.stringify(s)}`); }); }); }
  }
});
test('buying, growing, moving and arranging cost what they say', () => {
  const p = rich(); let left = p.money; const paid = (no, n) => { assert.equal(no, ''); left -= n; assert.equal(p.money, left); };
  assert.ok(growHome(p) && choose(p, 'wall', 'oak') && moveHome(p, 'vogel')); assert.equal(p.money, left);
  paid(buyHome(p, 'vogel'), LEVELS[1].price); assert.ok(buyHome(p, 'krvavec')); assert.ok(moveHome(p, 'vogel')); paid(moveHome(p, 'krvavec'), MOVE); assert.equal(p.home.area, 'krvavec');
  paid(choose(p, 'wall', 'oak'), 200); paid(choose(p, 'wall', 'pine'), 0); paid(choose(p, 'wall', 'oak'), 0); assert.ok(choose(p, 'sauna', 'wood')); assert.ok(choose(p, 'wall', '__proto__')); assert.ok(choose(p, 'constructor', 'name'));
  paid(growHome(p), LEVELS[2].price); paid(growHome(p), LEVELS[3].price); assert.ok(growHome(p)); paid(choose(p, 'sauna', 'wood'), 2500);
  const back = cleanProfile(JSON.parse(JSON.stringify(p))).home; assert.deepEqual(back, p.home);
  const poor = cleanProfile({}); assert.match(buyHome(poor, 'vogel'), /Fali ti 2800 €/); assert.equal(poor.home, null); assert.equal(poor.money, 200);
});
test('a broken or forged save gives a sane cabin or none', () => {
  for (const h of [null, 5, 'x', [], {}, { area: 'mars', level: 1 }, { area: 'vogel', level: 0 }, { area: 'vogel', level: 1.5 }]) assert.equal(cleanHome(h), null);
  const h = cleanHome({ area: 'vogel', level: 99, set: { wall: 'oak', floor: { a: 1 }, music: 'jukebox', cloth: 'toString' }, have: ['music:jukebox', 'music:jukebox', 'a:b', 7, '__proto__:x'] });
  assert.equal(h.level, 3); assert.equal(h.set.wall, 'pine', 'not paid for'); assert.equal(h.set.music, 'jukebox'); assert.equal(h.set.cloth, 'red'); assert.deepEqual(h.have, ['music:jukebox']);
  assert.equal(cleanHome({ area: 'vogel', level: 1, set: { bar: 'wood' }, have: ['bar:wood'] }).set.bar, 'none', 'no room for it');
});
test('cabins of others arrive whole, and nonsense does nothing', () => {
  const home = { ...full(3), set: { ...full(3).set, wall: 'oak', sauna: 'wood' } }, sent = [], net = { id: 'me', tell: (m, to) => sent.push([JSON.parse(JSON.stringify(m)), to]) }, people = [{ id: 'a', nick: 'Ana' }, { id: 'b', nick: 'Bo' }];
  const his = new Homes({ profile: { home }, net, nick: () => 'Ana', cups: () => [3, 0, 1], medals: () => [2, 1, 0], looks: () => ({ look: {} }), people: () => [] }); his.tell('someone'); assert.equal(sent[0][1], 'someone');
  const homes = new Homes({ profile: { home: null }, net, nick: () => 'Ja', cups: () => [], medals: () => [], looks: () => ({}), people: () => people }), plot = plotOf('vogel');
  assert.equal(homes.seen(plot), null); homes.hear({ id: 'a' }, sent[0][0]); const who = homes.seen(plot); assert.equal(who.nick, 'Ana'); assert.deepEqual([who.home.level, who.home.set.wall, who.home.set.sauna, who.cups.length, who.cups[0], who.medals], [3, 'oak', 'wood', 12, 3, [2, 1, 0]]);
  // Two on one plot: each has a room of their own, the same for every visitor.
  homes.hear({ id: 'b' }, homeMessage(full(1), [], [])); assert.equal(homes.on(plot).length, 2); assert.equal(homes.seen(plot).nick, 'Ana'); const [a, b] = homes.on(plot).map((w) => roomOf(homes.stop(plot, w))); assert.ok(a.y !== b.y || a.x !== b.x); const mine = roomOf(his.stop(plot, { id: 'a', mine: true, home, cups: [], medals: [] })); assert.deepEqual([mine.x, mine.y, mine.z], [a.x, a.y, a.z]);
  for (const h of [null, 3, [], { a: 'mars', l: 1 }, { a: 'vogel', l: 9 }, { a: 'vogel', l: '1' }]) { homes.hear({ id: 'a' }, { h }); assert.equal(homes.on(plot).length, 1); }
  const odd = cleanGuestHome({ a: 'vogel', l: 1, s: { wall: '__proto__', sauna: 'wood' }, t: [99, -1, 'x'], m: [1e9, NaN] }); assert.equal(odd.set.wall, 'pine'); assert.equal(odd.set.sauna, 'none'); assert.deepEqual(odd.cups.slice(0, 3), [3, 0, 0]); assert.deepEqual(odd.medals, [60, 0, 0]);
  homes.gone('b'); assert.equal(homes.seen(plot), null);
});
test('trophies come from real results only', () => {
  const p = cleanProfile({}), records = { mine: cleanBest({}) }; assert.ok(shelf(p, records).every((c) => c.tier === 0)); assert.equal(CUPS.length, 12);
  courses.slice(0, 3).forEach((c) => { records.mine.times[c.id] = c.medals[0]; }); records.mine.times[courses[3].id] = c3(); function c3() { return courses[3].medals[2]; } assert.deepEqual(medalsOf(records), [3, 0, 1]);
  p.stats.races = 50; p.missions.rivals.vogel = 3; p.career.rank = 4; const by = Object.fromEntries(shelf(p, records).map((c) => [c.id, c.tier])); assert.deepEqual([by.gold, by.races, by.rivals, by.league, by.tag], [1, 2, 1, 3, 0]); p.career.hideWins = 1; assert.equal(shelf(p, records).find((c) => c.id === 'tag').tier, 1, 'hide and seek counts with tag');
  const all = cleanBest({ times: Object.fromEntries(courses.map((c) => [c.id, c.medals[0]])) }); assert.equal(Object.keys(all.times).length, courses.length, 'every race is remembered');
});
test('your own snowmobile waits at the garage, free and without a clock', () => {
  const p = new Player('ski'), profile = { ...rich(), home: full(3) }, plot = plotOf('vogel'), v = new Vehicles({ player: p, profile, net: { id: 'abcdef123456', tell() {} }, friends: { list: [], all: new Map() }, guide: {}, save() {}, say() {}, message() {}, busy: () => false, entered() {}, left() {} });
  assert.equal(garageAt(full(2), plot.sled.x, plot.sled.z), null); p.placeAt(plot.sled.x, plot.sled.z); p.vel.set(0, 0, 0); const o = v.offer(); assert.equal(o.text, 'tvoje sanjke'); o.go(); assert.ok(v.driving && v.rental.own); assert.equal(refund(v.rental), 0); assert.equal(v.extend(), undefined); assert.equal(profile.money, 1e6);
  for (let i = 0; i < 60 * 30; i++) v.update(1 / 60); assert.ok(v.driving && v.rental); assert.ok(!/NaN|Inf|∞/.test(v.text())); v.out(); assert.ok(v.rental.at); assert.equal(v.giveBack(), 0); assert.equal(v.rental, null); assert.equal(profile.money, 1e6); assert.ok(v.offer());
});
