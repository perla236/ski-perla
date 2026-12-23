import test from 'node:test';
import assert from 'node:assert/strict';
import { Duels, MODES, MOST, LEAGUES, GAP, READY, botRun, botScore, duelPay, planOf, scoreText } from '../js/duel.js';
import { Player } from '../js/physics.js';
import { featureAt, contact, getTerrainHeight, surfaceHeight } from '../js/world.js';

const make = (id, nick, box = { t: 1000 }) => {
  const out = { told: [], said: [], pay: [], done: [], places: 0, box }, player = new Player('ski');
  out.d = new Duels({ player, net: { id, list: [], tell: (m, to) => out.told.push([m, to]) }, now: () => box.t, nick: () => nick, league: () => 2, touch: () => false, message() {}, say: (t) => out.said.push(t), gain: (p) => out.pay.push(p), sound() {}, place(s, side) { out.places++; player.placeAt(s.x + side * Math.cos(s.yaw), s.z - side * Math.sin(s.yaw)); player.yaw = s.yaw; }, done: (...a) => out.done.push(a), started() {} });
  return out;
};
/** Runs one or more players against the shared clock, passing messages between them. */
function run(list, until, each = () => {}) {
  const box = list[0].box, peers = new Map(list.map((o) => [o.d.id, o]));
  for (; box.t < until; box.t += 0.1) for (const o of list) { each(o); o.d.update(0.1); for (const [m, to] of o.told.splice(0)) for (const q of peers.values()) if (q !== o && (!to || to.id === q.d.id)) q.d.hear({ id: o.d.id, nick: o.d.nick() }, JSON.parse(JSON.stringify(m))); }
}

test('plans: same for everybody, free start lines, gates down the same run', () => {
  for (let at = 1000; at < 1000 + 90 * 13.7; at += 13.7) for (const mode in MODES) {
    const a = planOf(mode, at); const plain = (l) => l.map((r) => [r.kind, r.start, r.end, r.place, r.from, r.gate, r.theme?.name]); assert.deepEqual(plain(a), plain(planOf(mode, at))); assert.equal(a.length, 3); assert.equal(a[0].start, at);
    for (const [i, r] of a.entries()) { assert.ok(r.end > r.start && r.how && r.title && r.place); if (i) assert.ok(Math.abs(r.start - a[i - 1].end - GAP) < 1e-6); const n = mode === 'battle' ? 4 : 8; for (let k = 0; k < n; k++) { const side = (k - (n - 1) / 2) * 2.2, x = r.from.x + side * Math.cos(r.from.yaw), z = r.from.z - side * Math.sin(r.from.yaw); assert.ok(!featureAt(x, z) && !contact(x, getTerrainHeight(x, z), z, 0.4), `${r.place} ${k}`); } if (r.gate) assert.ok(r.gate.half > 5); }
  }
});
test('bots: better in higher leagues, never impossible', () => {
  for (const kind of ['trick', 'speed', 'sprint']) { const mean = LEAGUES.map((_, l) => { let sum = 0, n = 0; for (let at = 1000; at < 4000; at += 31) for (const r of planOf('showdown', at)) if (r.kind === kind) for (let b = 0; b < 7; b++) { const q = botRun(r, at, l, b); sum += q.score; n++; if (kind === 'speed') assert.ok(q.score > 45 && q.score < r.par * 1.04 && q.T < r.end - r.start, String(q.score)); if (kind === 'sprint') assert.ok(q.T > r.par * 0.93 && q.T < r.end - r.start, `${q.T} ${r.par}`); assert.equal(botScore(r, q, 0), 0); assert.equal(botScore(r, q, r.end - r.start), q.score); } return sum / n; }); for (let l = 1; l < 5; l++) assert.ok(mean[l] > mean[l - 1], kind + mean); }
});
test('a battle alone: three rounds, doubles for the theme, one payment', () => {
  const o = make('aa', 'Ja'); o.d.start('battle'); assert.ok(o.d.holding); const { match } = o.d, { rounds } = match; assert.equal(o.d.standing.length, 4);
  run([o], rounds[2].end + 6, () => { const r = o.d.round; if (r && o.box.t > r.start + 10 && o.box.t < r.start + 10.3) o.d.combo(5e4, ['360 Mute', 'Backflip']); });
  assert.equal(o.d.match, null); assert.deepEqual(o.done, [['battle', 1, 4]]); assert.equal(o.pay.length, 1); assert.equal(o.pay[0].money, duelPay('battle', 1, 2).money); assert.equal(o.places, 3); assert.equal(match.scores[0].get('aa'), 5e4); assert.equal(match.scores[1].get('aa'), 1e5);
});
test('a showdown: doing nothing puts you out after the first round', () => {
  const o = make('aa', 'Ja'); o.d.start('showdown'); const end = o.d.match.rounds[0].end; run([o], end + 6); assert.equal(o.done.length, 1); assert.ok(o.done[0][1] > 5); assert.equal(o.done[0][2], 8); assert.equal(o.d.on, false);
});
test('two players: one starts, the other joins, both see the same order', () => {
  const box = { t: 5000 }, a = make('aa', 'Ana', box), b = make('bb', 'Bor', box); a.d.net.list = [1]; b.d.net.list = [1];
  a.d.start('showdown'); run([a, b], 5003); assert.match(b.d.hint, /^G: SHOWDOWN \(Ana\)/); b.d.join(); run([a, b], 5025);
  assert.deepEqual(a.d.standing.map((x) => x.name), b.d.standing.map((x) => x.name)); assert.equal(a.d.standing.filter((x) => x.bot === undefined).length, 2); const { rounds } = a.d.match;
  const go = (o, k) => { const r = o.d.round; if (!r || box.t < r.start + 1) return; const { player } = o.d; if (r.kind === 'trick') { if (Math.abs(box.t - r.start - 12) < 0.2) o.d.combo(4e4 * k, ['x']); } else { const v = 30 * k * (box.t - r.start - 1), p = r.run.at(r.v + Math.min(v, r.L + 5)); player.pos.set(p.x, 0, p.z); player.vel.set(0, 0, 60 * k); } };
  run([a, b], rounds[1].start + 20, (o) => go(o, o === a ? 1 : 0.9)); assert.deepEqual(a.d.standing.map((x) => x.id), b.d.standing.map((x) => x.id)); assert.equal(a.d.standing.length, 5);
  assert.deepEqual(a.d.table().map((x) => x.id), b.d.table().map((x) => x.id));
  run([a, b], rounds[2].end + 6, (o) => go(o, o === a ? 1 : 0.9)); assert.deepEqual([a.done[0].slice(0, 2), b.done[0].slice(0, 2)], [['showdown', 1], ['showdown', 2]]); assert.ok(a.pay[0].money > duelPay('showdown', 1, 2).money);
});
test('leaving before the start brings in a bot, late or mad messages do nothing', () => {
  const box = { t: 100 }, a = make('aa', 'Ana', box); a.d.net.list = [1]; a.d.start('battle'); const { at } = a.d.match, p = { id: 'zz', nick: 'Zlo' }; a.d.hear(p, { k: 'dj', at }); assert.equal(a.d.standing.filter((x) => x.bot === undefined).length, 2); a.d.gone('zz'); assert.equal(a.d.standing.filter((x) => x.bot === undefined).length, 1);
  a.d.hear(p, { k: 'dj', at }); run([a], at + 5); const kind = a.d.round.kind; assert.equal(kind, 'trick'); for (const s of [NaN, -5, 1e9, '7', null]) a.d.hear(p, { k: 'dz', at, r: 0, s }); assert.equal(a.d.match.scores[0].get('zz'), undefined); a.d.hear(p, { k: 'dz', at, r: 9, s: 5 }); a.d.hear(p, { k: 'dz', at, r: 0, s: 700 }); assert.equal(a.d.match.scores[0].get('zz'), 700);
  a.d.hear({ id: 'q', nick: 'Q' }, { k: 'dj', at }); assert.equal(a.d.standing.length, 4); a.d.leave(); assert.equal(a.d.on, false);
  const c = make('cc', 'C', box); for (const m of [{ k: 'du', m: '__proto__', at: box.t + 10, l: 1 }, { k: 'du', m: 'battle', at: box.t + 10, l: 9 }, { k: 'du', m: 'battle', at: box.t + 500, l: 1 }, { k: 'du', m: 'battle' }]) c.d.hear(p, m); assert.equal(c.d.invite, null);
});
test('nobody is ninth', () => {
  const o = make('zz', 'Zadnji'); o.d.net.list = [1]; o.d.start('battle'); const { at } = o.d.match; for (let i = 0; i < MOST; i++) o.d.hear({ id: 'a' + i, nick: 'N' + i }, { k: 'dj', at }); run([o], at + 1); assert.equal(o.d.on, false);
});
test('bots are seen riding: on the snow, moving, and in the air for tricks', () => {
  for (const at of [1000, 2000.5, 3000.3]) { const o = make('aa', 'Ja', { t: at - 6 }); o.d.start('showdown'); let air = 0, seen = 0; run([o], o.d.match.rounds[0].end, () => { if (!o.d.match) return; o.d.show.step(1 / 60); for (const b of o.d.show.bots) { seen++; const { p } = b; assert.ok(Number.isFinite(p.pos.x + p.pos.y + p.yaw + p.vel.x)); if (p.mode === 'air') air++; else assert.ok(Math.abs(p.pos.y - surfaceHeight(p.pos.x, p.pos.z)) < 0.01); } }); assert.ok(seen > 500); if (o.d.round.kind === 'trick') assert.ok(air > 20); }
  assert.equal(scoreText('sprint', 1e4 - 27.31), '27.3 s'); assert.equal(scoreText('sprint', 212), '212 m'); assert.ok(READY < GAP);
});
