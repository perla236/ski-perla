import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/winter.js';
import { Hide, COUNT, SEEK, SIZE, MOST, INSIDE, hidePay } from '../js/hide.js';
import { FIELDS, DECOYS, RADIUS, fieldFor, groundOf, layout, longOf, wayTo } from '../js/hidefield.js';
import { Player } from '../js/physics.js';
import { areaAt, areas, contact, surfaceHeight } from '../js/world.js';
import { plots } from '../js/homes.js';
import { pubPlots } from '../js/pubs.js';

const STEP = 1 / 30;
const make = (id, box) => {
  const out = { box, told: [], sent: [], said: [], pay: [], done: [], msg: [], ends: 0, peers: [] }, player = out.player = new Player('ski'); player.onFoot = true;
  out.g = new Hide({ player, net: { id, list: [], tell: (m, to) => out.told.push([m, to]), bots: (m) => out.sent.push(m) }, now: () => box.t, nick: () => 'N' + id, area: () => 'kronplatz', friends: () => out.peers.map((q) => ({ id: q.g.id, p: q.player })), message: (...a) => out.msg.push(a.join('|')), say: (s) => out.said.push(s), gain: (p) => out.pay.push(p), sound() {}, whistle() {}, puff() {},
    place(x, z, yaw) { player.onFoot = true; player.placeAt(x, z); player.yaw = yaw; }, started() {}, ended() { out.ends++; }, done: (...a) => out.done.push(a) }); return out;
};
const pass = (list) => { for (const o of list) { for (const [m, to] of o.told.splice(0)) for (const q of list) if (q !== o && (!to || to.id === q.g.id)) q.g.hear({ id: o.g.id, nick: 'N' + o.g.id }, JSON.parse(JSON.stringify(m))); for (const m of o.sent.splice(0)) for (const q of list) if (q !== o) q.g.hearBots({ id: o.g.id }, JSON.parse(JSON.stringify(m))); } };
const tick = (list, until) => { while (list[0].box.t < until) { list[0].box.t += STEP; for (const o of list) { o.g.show.step(STEP); o.g.update(STEP); } pass(list); } };
const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), mine = (o) => o.g.standing.find((x) => x.me);

test('fields: two on every mountain, walkable, with houses, away from what players change', () => {
  for (const a of areas) assert.equal(FIELDS.filter((f) => f.area === a.id).length, 2, a.id);
  for (const f of FIELDS) {
    assert.equal(areaAt(f.x, f.z).id, f.area, f.name); const g = groundOf(f.n), n = g.from.filter((v) => v >= 0).length; assert.ok(n > 1100, `${f.name}: ${n}`); assert.ok(g.doors.length >= 1, `${f.name}: doors`); assert.ok(near(g.home, f) < 8, f.name);
    for (const p of [...plots, ...pubPlots]) assert.ok(near(p, f) > RADIUS + 14, `${f.name} ${p.area}`);
    const l = layout(f.n, 1234.5); assert.equal(l.decoys.length, DECOYS, f.name); assert.equal(l.spots.length, 8);
    for (const o of [...l.decoys, ...l.spots]) { assert.ok(near(o, f) < RADIUS); assert.ok(!contact(o.x, surfaceHeight(o.x, o.z) + 0.5, o.z, 0.7)); const w = longOf(wayTo(g, g.home, o)); assert.ok(w < 130, `${f.name}: ${w}`); }
    assert.deepEqual(layout(f.n, 1234.5).decoys, l.decoys);
  }
  for (let at = 1000; at < 1400; at += 7.3) { const n = fieldFor('vogel', at); assert.equal(n, fieldFor('vogel', at)); assert.equal(FIELDS[n].area, 'vogel'); }
  assert.ok(hidePay(1).money > hidePay(2).money && hidePay(1, 7).money < 800);
});
test('alone as the seeker: eyes shut, bots hide in time, looking finds them, a decoy costs a moment', () => {
  const box = { t: 1003 }, o = make('a', box), { g } = o; g.start(); const { at } = g.match; assert.equal(g.standing.length, SIZE); assert.ok(g.seeking && g.holding); tick([o], at + 1); assert.ok(g.blind && g.holding); tick([o], at + COUNT + 0.1); assert.ok(!g.holding);
  const hid = g.hiders.map((x) => g.where(x)), out = hid.filter((w) => w.m < INSIDE); assert.ok(hid.every((w) => w.m), JSON.stringify(hid)); g.show.step(STEP); assert.equal(g.show.bots.length, 0); assert.equal(new Set(out.map((w) => Math.round(w.x) + ':' + Math.round(w.z))).size, out.length, 'not two in one place');
  const d = g.match.decoys[0]; o.player.placeAt(d.x + 1, d.z); assert.match(g.help(), /^E: pre/); g.act(); assert.ok(g.step({ fwd: true, steer: 0 }), 'stands while looking'); tick([o], box.t + 1.7); assert.ok(d.gone); assert.ok(o.msg.at(-1).startsWith('KRIVO'), o.msg.at(-1));
  for (const x of [...g.hiders]) { if (!g.on || !g.loose(x.id)) continue; const w = g.where(x); o.player.placeAt(w.x + 0.9, w.z); g.act(); tick([o], box.t + 1.6); assert.ok(!g.loose(x.id), JSON.stringify(w)); }
  assert.ok(g.match.won); assert.ok(g.points(mine(o)) > 175, `${g.points(mine(o))}`); tick([o], box.t + 4); assert.ok(!g.on); assert.equal(o.pay.length, 1); assert.deepEqual(o.done[0], [1, SIZE]); assert.equal(o.ends, 1); assert.ok(o.said.at(-1).startsWith('SKRIVAČA: 1. Na'));
});
test('a bot looks for me: it finds some but not all, a disguise holds while I stand still', () => {
  let caught = 0, all = 0, me = 0;
  for (let k = 0; k < 6; k++) {
    const box = { t: 2000 + k * 777.7 }, o = make('a', box), { g } = o; g.turn = 1; g.start(); const { at } = g.match; assert.ok(!g.seeking); tick([o], at + 6); const s = g.match.spots[6]; o.player.placeAt(s.x, s.z); g.act(); assert.ok(g.mask > 0 && g.mask < INSIDE); assert.ok(g.step({ steer: 0 })); const was = g.mask; g.act(); assert.notEqual(g.mask, was);
    if (!k) { g.match.still = 1; assert.ok(!g.step({ steer: 0, fwd: true })); assert.equal(g.mask, 0); g.act(); tick([o], at + COUNT + 2); assert.ok(g.loose('a')); const p = g.points(mine(o)); g.whistleNow(); assert.equal(g.points(mine(o)), p + 8); g.whistleNow(); assert.equal(g.points(mine(o)), p + 8, 'not twice at once'); }
    tick([o], at + COUNT + SEEK - 0.2); if (g.on) { caught += g.match.found.size; me += g.match.found.has('a'); all += 5; } else { caught += 5; all += 5; } tick([o], at + COUNT + SEEK + 4); assert.ok(!g.on); assert.equal(o.done.length, 1);
  }
  console.log(`found ${caught} of ${all}, me ${me}`); assert.ok(caught / all > 0.25 && caught / all < 0.9, `${caught} of ${all}, me ${me}`);
});
test('a bot grabs whoever stands in the open, and that one helps from then on', () => {
  const box = { t: 9000 }, o = make('a', box), { g } = o; g.turn = 1; g.start(); const { at, ground } = g.match; tick([o], at + COUNT + 1); let n = 0; while (g.loose('a') && n++ < 900) { o.player.placeAt(ground.home.x + 3, ground.home.z); tick([o], box.t + STEP); } assert.ok(!g.loose('a')); assert.ok(g.looks('a')); assert.ok(o.msg.some((m) => m.startsWith('NAĐEN SI')));
});
test('two computers agree on hiding places, finds and points; hidden friends stay secret', () => {
  const box = { t: 5000 }, a = make('a', box), b = make('b', box); a.peers = [b]; b.peers = [a]; a.g.net.list = b.g.net.list = [1]; a.g.start(); pass([a, b]); assert.match(b.g.hint, /^G: SKRIVAČA/); b.g.join(); pass([a, b]); const { at } = a.g.match; assert.deepEqual(a.g.roster().map((x) => x.id), b.g.roster().map((x) => x.id)); assert.ok(a.g.seeking && !b.g.seeking);
  tick([a, b], at + 5); assert.equal(a.g.veil('b'), 'name'); assert.ok(!a.g.open('b')); const s = b.g.match.spots[7]; b.player.placeAt(s.x, s.z); b.g.act(); pass([a, b]); assert.equal(a.g.veil('b'), 'all'); tick([a, b], at + COUNT + 2); assert.deepEqual(a.g.masks().map((w) => [w.key, w.m, Math.round(w.x)]), b.g.masks().map((w) => [w.key, w.m, Math.round(w.x)]));
  b.g.whistleNow(); pass([a, b]); assert.ok(a.g.marks().some((m) => m.name === 'ZVIŽDUK')); assert.equal(b.g.marks().length, 0); const w = a.g.where(a.g.hiders.find((x) => x.id === 'b')); a.player.placeAt(w.x + 1, w.z); a.g.act(); tick([a, b], box.t + 1.7); assert.ok(!a.g.loose('b') && !b.g.loose('b')); assert.equal(b.g.mask, 0); assert.ok(b.g.looks('b')); assert.equal(a.g.veil('b'), ''); assert.ok(a.g.open('b'));
  tick([a, b], at + COUNT + 60); assert.deepEqual(a.g.table().map((x) => [x.id, x.s]), b.g.table().map((x) => [x.id, x.s])); b.g.leave('x'); pass([a, b]); assert.ok(a.g.on); a.g.leave(); assert.ok(!a.g.on);
  const t = make('t', { t: 7000 }), u = make('u', t.box); t.peers = [u]; u.peers = [t]; t.g.net.list = [1]; t.g.start(); pass([t, u]); u.g.join(); pass([t, u]); tick([t, u], t.g.match.at + COUNT + 3); assert.ok(t.g.seeking); t.g.leave('odustao si'); pass([t, u]); assert.ok(!u.g.on, 'no seeker, no game');
});
test('the seeking bot is walked by one computer and followed by the other', () => {
  const box = { t: 12000 }, a = make('a', box), b = make('b', box); for (const o of [a, b]) { o.g.enter(12005, 2, 0); o.g.seeker = () => 'bot0'; } a.peers = [b]; b.peers = [a]; pass([a, b]); tick([a, b], 12005 + 6); for (const o of [a, b]) { const s = o.g.match.spots[o === a ? 6 : 7]; o.player.placeAt(s.x, s.z); o.g.act(); } tick([a, b], 12005 + COUNT + 25);
  assert.ok(a.g.leading && !b.g.leading); assert.ok(near(a.g.match.bots[0].p.pos, b.g.match.bots[0].p.pos) < 2.5); assert.deepEqual([...a.g.match.found.keys()], [...b.g.match.found.keys()]); assert.deepEqual(a.g.match.decoys.map((o) => !!o.gone), b.g.match.decoys.map((o) => !!o.gone));
});
test('strange messages change nothing; the ninth stays out', () => {
  const box = { t: 5000 }, o = make('a', box), { g } = o, p = { id: 'x', nick: 'X' }; for (const m of [{}, { k: 'hu' }, { k: 'hu', at: 5010, f: 99, s: 0 }, { k: 'hu', at: 5010, f: 1, s: -1 }, { k: 'hu', at: 9e9, f: 1, s: 0 }, { k: 'hj', at: NaN }, { k: 'hs', at: 5010, m: 1, x: 0, z: 0, y: 0 }, { k: 'hf', at: 5010 }]) g.hear(p, m); assert.ok(!g.invite && !g.on);
  for (let i = 0; i < 50; i++) g.hear({ id: 'x' + i, nick: 'q' }, { k: 'hj', at: 5005 + i / 10 }); assert.ok(g.known.size <= 6); g.enter(5020, 0, 0); g.hear(p, { k: 'hj', at: 5020 }); tick([o], 5020 + COUNT + 1);
  for (const m of [{ k: 'hs', at: 5020, m: 1, x: 1e6, z: 0, y: 0 }, { k: 'hs', at: 5020, m: 7, x: -260, z: 1460, y: 0 }, { k: 'hs', at: 5020, m: 99, x: -260, z: 1460, y: 0 }, { k: 'hf', at: 5020, id: 'bot0', b: 'x', t: box.t }, { k: 'hf', at: 5020, id: 'bot0', b: 'a', t: box.t }, { k: 'hf', at: 5020, id: 'a', b: 'a', t: 1 }, { k: 'hk', at: 5020, i: 999 }, { k: 'hk', at: 5020, i: 0 }]) g.hear(p, m);
  assert.equal(g.match.found.size, 0); assert.ok(!g.match.state.get('x')?.m); assert.ok(!g.match.decoys[0].gone); g.hearBots(p, { h: 5020, b: [NaN, 1, 1] }); g.hearBots(p, null);
  const l = make('zz', { t: 6000 }); l.g.enter(6005, 0, 0); for (let i = 0; i < MOST; i++) l.g.hear({ id: 'c' + i, nick: 'c' }, { k: 'hj', at: 6005 }); tick([l], 6005.1); assert.ok(!l.g.on);
});
