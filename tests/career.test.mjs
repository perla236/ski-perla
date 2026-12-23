import test from 'node:test';
import assert from 'node:assert/strict';
import { Career, METRICS, SPONSORS, TIER, TIERS, PAY, SEASONS, cleanCareer, challenges, dayOf, dealsFor, offersOf, progressText, seasonNow, tierPrize, timeLeft, weekOf } from '../js/career.js';
import { byId } from '../js/catalog.js';
import { cleanProfile } from '../js/profile.js';
import { buy, levelOf } from '../js/economy.js';

const make = (date = new Date(2026, 11, 23, 12), saved = {}) => {
  const box = { date, said: [], news: [], money: 0, level: 5 }, profile = cleanProfile(saved);
  const c = new Career({ profile, gain: (p) => { box.money += p.money; }, level: () => box.level, say: (t) => box.said.push(t), news: (a, b) => box.news.push([a, b]), changed() {} }, () => box.date);
  return { c, box, profile };
};
const fill = (c, list) => { for (const g of list) c.note(g.metric, METRICS[g.metric].set ? 15 : g.need); };

test('the calendar: days, Monday weeks, months, and the same goals for everybody', () => {
  const d = dayOf(new Date(2026, 11, 23, 23, 59)); assert.equal(dayOf(new Date(2026, 11, 24, 0, 1)), d + 1);
  assert.equal(weekOf(dayOf(new Date(2026, 11, 21))), weekOf(dayOf(new Date(2026, 11, 27)))); assert.equal(weekOf(dayOf(new Date(2026, 11, 28))), weekOf(d) + 1);
  const l = timeLeft(new Date(2026, 11, 23, 12)); assert.deepEqual([l.day / 3600, l.week / 86400, l.season / 86400], [12, 4.5, 8.5]); assert.equal(seasonNow(new Date(2027, 0, 1)), seasonNow(new Date(2026, 11, 31)) + 1);
  for (let n = 20000; n < 20800; n++) for (const kind of ['day', 'week']) { const l = challenges(kind, n); assert.equal(l.length, 3); assert.ok(l.every((g) => METRICS[g.metric] && g.need > 0)); assert.ok(new Set(l.map((g) => g.metric)).size === 3); assert.deepEqual(l, challenges(kind, n)); }
});
test('sponsors rotate: four a week, everybody comes by, one for the experienced', () => {
  for (let w = 2940; w < 3060; w += 3) { const l = [0, 1, 2].map((k) => offersOf(w + k)); for (const o of l) { assert.equal(new Set(o.map((s) => s.id)).size, 4); assert.equal(o.filter((s) => s.level > 1).length, 1); } assert.equal(new Set(l.flat().map((s) => s.id)).size, SPONSORS.length); }
  for (const s of SPONSORS) { assert.equal(byId[s.item].brand, s.brand); assert.ok(byId[s.item].prize); assert.equal(s.goals.length, 3); for (const [m, n] of [...s.goals, ...s.daily]) assert.ok(METRICS[m] && n > 0); }
});
test('a challenge pays once, all three bring a bonus, the next day starts over', () => {
  const { c, box } = make(); fill(c, c.dayGoals); assert.ok(c.data.day.all); assert.ok(box.money >= 3 * PAY.day.money + PAY.all.money); const before = box.money, day = c.data.day;
  fill(c, c.dayGoals); assert.equal(box.money - before <= 2 * PAY.week.money, true); assert.equal(c.data.day, day);
  box.date = new Date(2026, 11, 24, 0, 5); assert.ok(c.tick()); assert.deepEqual(c.data.day.v, [0, 0, 0]); assert.equal(c.data.day.all, false);
});
test('contracts: limited, finished ones pay with gear, old ones run out', () => {
  const { c, box, profile } = make(); box.level = 1; const easy = c.offers.filter((s) => s.level === 1), hard = c.offers.find((s) => s.level > 1);
  assert.match(c.sign(hard.id), /razina 5/); assert.equal(c.sign(easy[0].id), ''); assert.equal(c.sign(easy[1].id), ''); assert.match(c.sign(easy[2].id), /Najviše 2/); assert.notEqual(c.sign(easy[0].id), ''); assert.equal(dealsFor(10), 3);
  fill(c, easy[0].goals.map(([metric, need]) => ({ metric, need }))); assert.ok(profile.owned.includes(easy[0].item)); assert.ok(!c.data.deals.some((d) => d.id === easy[0].id)); assert.equal(c.data.trust[easy[0].id], 1); assert.ok(!c.offers.includes(easy[0]));
  box.date = new Date(2026, 11, 31, 1); c.tick(); assert.equal(c.data.deals.length, 0); assert.ok(box.said.some((t) => /istekao/.test(t)));
  c.data.deals.push({ id: 'poc', end: c.today + 3, v: [0, 0, 0], paid: [false, false, false], day: c.today, dv: 0, done: false }); c.drop('poc'); assert.equal(c.data.deals.length, 0);
});
test('wearing what a sponsor makes pays a little more', () => {
  const { c, profile } = make(); const s = c.offers[0]; c.sign(s.id); assert.equal(c.boost, 1); profile.owned.push(s.item); profile.gear[byId[s.item].slot] = s.item; assert.ok(Math.abs(c.boost - 1.1) < 1e-9);
});
test('the season: twenty steps, prizes that cannot be bought, a fresh start every month', () => {
  for (let s = 0; s < SEASONS.length; s++) { const all = Array.from({ length: TIERS }, (_, i) => tierPrize(s, i + 1)); assert.equal(all.flatMap((t) => t.items).length, 5); for (const t of all) assert.ok(t.money || t.items.length); for (const id of all.flatMap((t) => t.items)) { assert.ok(byId[id].prize); const p = cleanProfile({}); p.money = 1e6; p.xp = 1e7; assert.match(buy(p, id), /ne može/); } }
  const { c, box, profile } = make(); c.points(TIER * TIERS + 5); assert.equal(c.data.season.tier, TIERS); assert.equal(profile.owned.length, 5); const had = box.money; c.points(5000); assert.equal(box.money, had);
  box.date = new Date(2027, 0, 1, 9); c.tick(); assert.deepEqual(c.data.season, { n: seasonNow(box.date), sp: 0, tier: 0 }); assert.equal(profile.owned.length, 5);
});
test('playing every day gets one through a season, without playing all day', () => {
  const perDay = PAY.day.sp * 3 + PAY.all.sp, perWeek = PAY.week.sp * 3; const points = 0.6 * (perDay * 30 + perWeek * 4.3); assert.ok(points > TIER * TIERS && points < TIER * TIERS * 1.7, String(points));
});
test('what is saved comes back, nonsense does not', () => {
  const { c } = make(); c.sign(c.offers[0].id); c.note('km', 1234.5); c.hear('Iva', { n: c.season, s: 900 }); const back = cleanProfile(JSON.parse(JSON.stringify({ career: c.data }))).career; assert.deepEqual(back, c.data);
  for (const bad of [null, 5, 'x', [], { day: 5, deals: [{ id: '__proto__', end: 1 }, null, { id: 'poc', end: 'x' }], season: { sp: -5, tier: 99 }, rank: 77, trust: { constructor: 4 }, rivals: [[1, 2], null] }]) { const g = cleanCareer(bad); assert.deepEqual(g.deals, []); assert.deepEqual(g.rivals, []); assert.ok(g.season.tier <= TIERS && g.season.sp === 0 && g.rank <= 4); }
  c.hear('Zlo', { n: c.season, s: Infinity }); c.hear('Zlo', { n: 3, s: 5 }); assert.equal(c.data.rivals.length, 1); assert.deepEqual(c.board('Ja').map((r) => r[0]), ['Iva', 'Ja']);
});
test('the ride is counted, jumping around the map is not', () => {
  const { c } = make(), p = { mode: 'ground', style: 'ski', speed: 20, powder: true, pos: { x: 0, y: 500, z: 0 } }, got = {}; c.note = (m, v = 1) => { got[m] = METRICS[m].max ? Math.max(got[m] || 0, v) : METRICS[m].set ? got[m] | v : (got[m] || 0) + v; };
  for (let i = 0; i < 600; i++) { p.pos.z += 20 / 60; p.pos.y -= 5 / 60; c.ride(1 / 60, p, 2); } p.pos.x += 800; c.ride(1 / 60, p, 2); c.flush();
  assert.ok(Math.abs(got.km - 206) < 3, String(got.km)); assert.ok(Math.abs(got.drop - 50) < 1); assert.ok(got.powder > 200 && got.kmski > 200 && !got.kmboard); assert.equal(got.areas, 4); assert.ok(got.speed > 70 && got.speed <= 72.1); assert.ok(got.clean > 200);
  p.mode = 'crash'; c.ride(1 / 60, p, 2); assert.equal(c.clean, 0); const km = got.km; p.mode = 'lift'; for (let i = 0; i < 60; i++) { p.pos.z -= 0.2; c.ride(1 / 60, p, 2); } c.flush(); assert.equal(got.km, km);
  got.flips = got.spins = got.grabs = 0; c.combo(900, ['360 Mute', '180 2× Backflip Mute Tail', 'Grind', 'Manual'], ['Mute', 'Tail']); assert.deepEqual([got.flips, got.spins, got.grabs, got.rails], [2, 1, 3, 1]);
  c.land({ airTime: 1.4 }); c.land({ airTime: 0.5 }); assert.equal(got.jumps, 1); assert.equal(got.air, 1.4); assert.equal(progressText({ metric: 'km', need: 5000 }, 1240), '1,2 / 5 km');
});
