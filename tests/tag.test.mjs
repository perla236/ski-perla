import test from 'node:test';
import assert from 'node:assert/strict';
import { Tag, FIELDS, LENGTH, MOST, SIZE, REACH, fieldFor, tagPay } from '../js/tag.js';
import { Player } from '../js/physics.js';
import { contact, featureAt, getTerrainHeight, runById } from '../js/world.js';

const crowd = { say() {}, near: () => [] }, STEP = 1 / 60;
const make = (id, box) => {
  const out = { box, told: [], bots: [], said: [], pay: [], done: [], places: 0 }, player = out.player = new Player('ski'); out.peers = [];
  out.t = new Tag({ player, net: { id, list: [], tell: (m, to) => out.told.push([m, to]), bots: (m) => out.bots.push(m) }, now: () => box.t, nick: () => 'N' + id, area: () => 'kronplatz', touch: () => false, friends: () => out.peers.map((q) => ({ id: q.t.id, p: q.player })), message() {}, say: (s) => out.said.push(s), gain: (p) => out.pay.push(p), sound() {},
    place(x, z, yaw, v) { out.places++; player.placeAt(x, z); player.yaw = yaw; player.vel.set(Math.sin(yaw) * v, 0, Math.cos(yaw) * v); }, started() {}, done: (...a) => out.done.push(a) }); return out;
};
const pass = (list) => { for (const o of list) { for (const [m, to] of o.told.splice(0)) for (const q of list) if (q !== o && (!to || to.id === q.t.id)) q.t.hear({ id: o.t.id, nick: 'N' + o.t.id }, JSON.parse(JSON.stringify(m))); for (const m of o.bots.splice(0)) for (const q of list) if (q !== o) q.t.hearBots({ id: o.t.id }, JSON.parse(JSON.stringify(m)), performance.now()); } };
/** A rider who stays in the middle of the field. */
const carry = (o, side) => { const m = o.t.match; if (!m || o.box.t < m.at) return; const q = m.run.at(o.t.centre + 5, side); o.player.pos.set(q.x, getTerrainHeight(q.x, q.z), q.z); o.player.vel.set(Math.sin(q.yaw) * 11, 0, Math.cos(q.yaw) * 11); };

test('fields: long enough, without jumps, nothing standing in the middle; same for everybody', () => {
  for (const id of FIELDS) { const r = runById[id]; assert.ok(r, id); assert.ok(r.z1 - r.z0 > 110 + 11.5 * LENGTH - 200, `${id}: ${r.z1 - r.z0}`); for (let v = r.z0 + 60; v < Math.min(r.z1, r.z0 + 110 + 11.5 * LENGTH); v += 4) { const q = r.at(v); assert.ok(!contact(q.x, getTerrainHeight(q.x, q.z) + 0.8, q.z, 0.4), `${id} at ${v}`); assert.notEqual(featureAt(q.x, q.z)?.type, 'mogul', id); } }
  for (let at = 1000; at < 1500; at += 7.3) { const a = fieldFor('graz', at); assert.equal(a, fieldFor('graz', at)); assert.ok(FIELDS.includes(a)); } for (const area of new Set(FIELDS.map((id) => runById[id].area.id))) assert.equal(runById[fieldFor(area, 1234)].area.id, area);
  assert.ok(tagPay(1).money > tagPay(2).money && tagPay(3, 2).money > tagPay(3).money && tagPay(1, 7).money < 800);
});
test('alone with bots: everybody hunts now and then, times add up, a result and pay at the end', () => {
  const box = { t: 1003 }, o = make('a', box); o.t.start(); const m = o.t.match, at = m.at; assert.equal(o.t.standing.length, SIZE); assert.ok(o.t.holding); let table, touches = 0;
  while (o.t.on && box.t < at + LENGTH + 5) { box.t += STEP; o.t.show.step(STEP, crowd, o.player); carry(o, 0.3 * Math.sin(box.t / 4)); o.t.update(STEP); if (o.t.on) { table = o.t.table(); touches = m.log.length; } }
  assert.ok(touches >= 1, `${touches}`); const sum = table.reduce((n, x) => n + x.s, 0) - (m.out.get('a') || 0); assert.ok(Math.abs(sum - LENGTH) < 0.2, `${sum}`); assert.equal(o.pay.length, 1); assert.equal(o.done.length, 1); assert.ok(o.said.at(-1).startsWith('LOVICE: 1.')); assert.ok(!o.t.on);
});
test('two computers agree on the hunter, the bots and the result, also when one leaves', () => {
  const box = { t: 2000 }, a = make('a', box), b = make('b', box); a.peers = [b]; b.peers = [a]; a.t.net.list = b.t.net.list = [1]; a.t.start(); pass([a, b]); assert.ok(b.t.invite); assert.match(b.t.hint, /^G: LOVICE/); b.t.join(); pass([a, b]); const at = a.t.match.at; assert.deepEqual(a.t.roster().map((x) => x.name), b.t.roster().map((x) => x.name)); assert.equal(a.t.roster().length, SIZE);
  let same = 0, all = 0, k = 0; const until = at + 60; while (box.t < until) { box.t += STEP; for (const o of [a, b]) { o.t.show.step(STEP, crowd, o.player); carry(o, o === a ? 0.2 : -0.2); o.t.update(STEP); } pass([a, b]); if (box.t > at) { all++; same += a.t.it === b.t.it; } }
  assert.ok(same / all > 0.99, `${same / all}`); assert.ok(a.t.leading && !b.t.leading); assert.deepEqual(a.t.table().map((x) => Math.round(x.s)), b.t.table().map((x) => Math.round(x.s)));
  a.t.leave(); pass([a, b]); assert.ok(b.t.on); for (let i = 0; i < 400; i++) { box.t += STEP; b.t.show.step(STEP, crowd, b.player); carry(b, 0); b.t.update(STEP); } assert.ok(b.t.leading); assert.notEqual(b.t.it, 'a', 'somebody else hunts on');
});
test('a touch passes the hunt, not straight back; two at once end the same everywhere', () => {
  const box = { t: 3000 }, o = make('a', box); o.t.enter(3005, FIELDS[0]); box.t = 3005.1; o.t.update(STEP); const m = o.t.match, bot = m.bots[0]; for (const [i, b] of m.bots.entries()) b.p.pos.set(5000 + i * 50, 0, 5000); m.log.length = 0; m.log.push({ n: 1, id: 'a', t: box.t, from: 'bot1' }); carry(o, 0); bot.p.pos.copy(o.player.pos); bot.p.mode = 'ground';
  o.t.hunt(); assert.equal(o.t.it, 'a', 'waits a moment first'); box.t += 3; o.t.hunt(); assert.equal(o.t.it, 'bot0'); box.t += 3; o.t.hunt(); assert.equal(o.t.it, 'bot0', 'not straight back'); box.t += 4; o.t.hunt(); assert.equal(o.t.it, 'a');
  const n = o.t.last.n + 1; assert.ok(o.t.touched('bot1', 'a', n, box.t)); assert.ok(o.t.touched('bot2', 'a', n, box.t - 0.3)); assert.ok(!o.t.touched('bot3', 'a', n, box.t + 0.1)); assert.equal(o.t.it, 'bot2');
});
test('outside the field costs time and ends with being brought back', () => {
  const box = { t: 4000 }, o = make('a', box); o.t.enter(4005, FIELDS[0]); box.t = 4005.1; o.t.update(STEP); const m = o.t.match, places = o.places; m.log.push({ n: 1, id: 'bot0', t: box.t, from: 'a' }); const q = m.run.at(o.t.centre + REACH + 60); o.player.pos.set(q.x, o.player.pos.y, q.z); for (let i = 0; i < 270; i++) { box.t += STEP; if (o.places === places) o.player.pos.set(q.x, o.player.pos.y, q.z); o.t.bounds(STEP); if (o.places === places) assert.equal(m.off, 'ahead'); } assert.equal(o.places, places + 1); assert.ok(m.out.get('a') > 3.5);
});
test('strange messages change nothing', () => {
  const box = { t: 5000 }, o = make('a', box), p = { id: 'x', nick: 'X' }, bad = [{}, { k: 'lu' }, { k: 'lu', at: 5010, r: 'nope' }, { k: 'lu', at: 9e9, r: FIELDS[0] }, { k: 'lt', at: 5010, n: 1, to: 'a', t: 1, f: 'x' }, { k: 'lj', at: NaN }, { k: 'lz', at: 5010, o: -4 }]; for (const m of bad) o.t.hear(p, m); assert.equal(o.t.invite, null); assert.ok(!o.t.on);
  for (let i = 0; i < 50; i++) o.t.hear({ id: 'x' + i, nick: 'q' }, { k: 'lj', at: 5005 + i / 10 }); assert.ok(o.t.known.size <= 6); o.t.enter(5010, FIELDS[0]); o.t.hear(p, { k: 'lj', at: 5010 }); box.t = 5010.1; o.t.update(STEP); const it = o.t.it;
  for (const m of [{ k: 'lt', at: 5010, n: 1, to: 'nobody', t: 5010, f: 'x' }, { k: 'lt', at: 5010, n: 1e9, to: 'a', t: 5010, f: 'x' }, { k: 'lt', at: 5010, n: 1, to: 'a', t: 9e9, f: 'x' }, { k: 'lt', at: 5010, n: 1.5, to: 'a', t: 5010, f: 'x' }, { k: 'lz', at: 5010, o: 1e9 }]) o.t.hear(p, m); for (const d of [null, {}, { l: 5010, t: 1, b: [1] }, { l: 5010, t: 1, b: Array(32).fill(NaN) }]) o.t.hearBots(p, d, 1); assert.equal(o.t.it, it); assert.equal(o.t.match.out.size, 0);
  const l = make('zz', { t: 6000 }); l.t.enter(6005, FIELDS[0]); for (let i = 0; i < MOST; i++) l.t.hear({ id: 'c' + i, nick: 'c' }, { k: 'lj', at: 6005 }); l.box.t = 6005.1; l.t.update(STEP); assert.ok(!l.t.on, 'the ninth stays out');
});
