import test from 'node:test';
import assert from 'node:assert/strict';
import { Net, Timeline, pack, unpack, cleanText } from '../js/net.js';
import { Player } from '../js/physics.js';
import { randomLook } from '../js/profile.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** An in-memory stand-in for Trystero: same calls, same room for the same PIN. */
function fakeWorld(lag = 5) {
  const rooms = {}; let next = 0;
  return (name, waitMs = 0) => ({ name, wait: waitMs, join: ({ password }, id) => {
    const key = name + password + id, all = (rooms[key] ??= new Set()), me = { id: 'p' + next++, on: {}, joins: [], leaves: [] };
    const later = (f) => setTimeout(f, lag), others = (o) => [...all].filter((r) => r !== me && (!o?.target || o.target === r.id));
    me.room = {
      makeAction: (n) => ({
        send: async (d, o) => { d = structuredClone(d); for (const r of others(o)) later(() => all.has(r) && r.on[n]?.(d, { peerId: me.id })); },
        onMessage: (f) => { me.on[n] = f; }, onRequest: (f) => { me.on[n] = f; },
        request: async (d, o) => { await wait(lag); return others(o)[0].on[n](d, {}); },
      }),
      onPeerJoin: (f) => { me.joins.push(f); }, onPeerLeave: (f) => { me.leaves.push(f); }, onError() {},
      leave: async () => { all.delete(me); for (const r of all) r.leaves.forEach((f) => f({ peerId: me.id })); },
    };
    for (const r of all) later(() => { r.joins.forEach((f) => f({ peerId: me.id })); me.joins.forEach((f) => f({ peerId: r.id })); });
    all.add(me); return me.room;
  } });
}
function client(ways) {
  const log = [], on = Object.fromEntries(['join', 'leave', 'change', 'chat', 'status'].map((k) => [k, (a, b) => log.push([k, a?.nick ?? a, b])]));
  const net = new Net(on, async () => ways); net.log = log; return net;
}
const me = (nick) => ({ nick, style: 'ski', look: randomLook() });

test('players with the same PIN meet once even when found twice, others never', async () => {
  const w = fakeWorld(), ways = () => [w('a'), w('b')], A = client(ways()), B = client(ways()), C = client(ways());
  await Promise.all([A.connect('1234', me('Ana')), B.connect('1234', me('Iva')), C.connect('9999', me('Tko'))]);
  await wait(60);
  assert.deepEqual([A.list.map((p) => p.nick), B.list.map((p) => p.nick), C.list.length], [['Iva'], ['Ana'], 0]);
  assert.equal(A.list[0].ways.length, 2); assert.equal(A.log.filter((l) => l[0] === 'join').length, 1);

  const p = new Player('board'); p.pos.x = 42; A.sent = -1e9; A.tick(p); A.say('  bok\u202e ekipa  ');
  await wait(20);
  const got = B.list[0].line.at(performance.now());
  assert.ok(Math.abs(got.n[0] - 42) < 0.01 && got.board);
  assert.deepEqual(B.log.find((l) => l[0] === 'chat'), ['chat', 'Ana', 'bok  ekipa']);

  // Losing one way is not leaving.
  B.links[0].room.leave(); await wait(10);
  assert.equal(A.list.length, 1); A.sent = -1e9; p.pos.x = 50; A.tick(p); await wait(200);
  assert.ok(Math.abs(B.list[0].line.at(performance.now()).n[0] - 50) < 0.01, 'state arrives over the other way');
  B.disconnect(); await wait(10);
  assert.equal(A.list.length, 0); assert.ok(A.log.some((l) => l[0] === 'leave'));
  A.disconnect(); C.disconnect();
});

test('everyone agrees on one clock', async () => {
  const w = fakeWorld(8), nets = [client([w('a')]), client([w('a')]), client([w('a')])];
  await Promise.all(nets.map((n, i) => n.connect('1111', me('P' + i)))); await wait(900);
  const first = [...nets].sort((a, b) => (a.id < b.id ? -1 : 1))[0];
  for (const n of nets) assert.ok(n === first ? n.shift === 0 : Math.abs(n.shift) < 0.02 && n.list.every((p) => p.offset !== null));
  // A computer whose clock is 5 s ahead.
  nets.forEach((n) => n.list.forEach((p) => { p.offset = p.id === first.id ? -5 : 0; n.agree(); }));
  assert.deepEqual(nets.map((n) => n.shift), nets.map((n) => (n === first ? 0 : -5)));
  nets.forEach((n) => n.disconnect());
});

test('playback is smooth with uneven delivery', () => {
  const line = new Timeline(), p = new Player('ski'), q = []; let last = null, worst = 0;
  for (let t = 0; t < 4000; t += 50) { p.pos.z = t * 0.02; p.vel.z = 20; p.yaw = Math.PI - 0.3 + t * 0.0004; q.push([90000 + t + 40 + ((t * 7) % 60), unpack(pack(p, t))]); }
  for (let now = 90100, i = 0; now < 93900; now += 16) {
    while (i < q.length && q[i][0] <= now) line.add(q[i++][1], q[i - 1][0]);
    const s = line.at(now);
    if (s && last !== null && now > 90600) worst = Math.max(worst, Math.abs(s.n[2] - last - 0.32));
    last = s?.n[2] ?? null;
  }
  assert.ok(worst < 0.12, `worst jump ${worst.toFixed(3)} m`);
});

test('a jump across the map is not a slide, and silence does not send anyone flying', () => {
  const line = new Timeline(), p = new Player('ski'), at = (t, z, v) => { p.pos.z = z; p.vel.z = v; line.add(unpack(pack(p, t)), t); };
  at(0, 0, 20); at(50, 900, 0);
  assert.ok([0, 900].includes(Math.round(line.at(155).n[2])));
  const l2 = new Timeline(); p.pos.z = 0; p.vel.z = 20; l2.add(unpack(pack(p, 0)), 0);
  assert.ok(l2.at(60000).n[2] < 6);
});

test('broken or hostile data is ignored', async () => {
  for (const bad of [null, 'x', [], [1, 2], Array(18).fill(NaN), Array(18).fill('1'), Array(16).fill(0), [0, 9, ...Array(16).fill(0)]]) assert.equal(unpack(bad), null);
  const far = unpack([0, 0, 0, 1e9, 1e9, 1e9, 1e9, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.ok(far.n[0] <= 3200 && far.n[1] <= 1500 && far.n[3] <= 80);
  assert.ok(cleanText('a'.repeat(900)).length === 120);
  const A = client([]), link = {}, say = (m) => A.greet(m, link, 'x', 'k:x');
  for (const m of [null, 5, {}, { id: '<b>', v: 3 }, { id: A.id, v: 3 }, { id: 'a'.repeat(16), v: 99 }]) say(m);
  assert.equal(A.list.length, 0);
});

test('a friend on a lift sits on the chair despite the delay', async () => {
  const { chairAt, sitOn } = await import('../js/friends.js'), { lifts, clock, HANG } = await import('../js/lifts.js'), keep = clock.now;
  clock.now = () => 5000.13;
  for (const l of lifts) {
    const late = l.at(l.chair(3, 5000)), pos = new Player().pos.set(late.x + Math.cos(late.yaw) * 0.4, late.y - HANG - 0.45, late.z - Math.sin(late.yaw) * 0.4), c = chairAt(pos);
    assert.equal(c.lift, l); assert.equal(c.chair, 3);
    sitOn(c, pos); const now = l.at(l.chair(3)), d = Math.hypot(pos.x - now.x, pos.z - now.z);
    assert.ok(Math.abs(d - 0.4) < 0.3, `${l.name} ${d}`);
  }
  clock.now = keep;
});

test('without a PIN everyone lands on the public mountain, away from private rooms', async () => {
  const w = fakeWorld(), all = Array.from({ length: 6 }, () => client([w('a')])), team = [client([w('a')]), client([w('a')])];
  await Promise.all([...all.map((n, i) => n.connect('', me('J' + i))), ...team.map((n, i) => n.connect('tajna', me('E' + i)))]); await wait(80);
  assert.deepEqual(all.map((n) => n.list.length), Array(6).fill(5)); assert.deepEqual(team.map((n) => n.list.length), [1, 1]);
  [...all, ...team].forEach((n) => n.disconnect());
});
test('race messages reach the others once, a flood is cut off, grabs travel with the state', async () => {
  const w = fakeWorld(), A = client([w('a')]), B = client([w('a')]), got = []; B.on.event = (p, m) => got.push([p.nick, m.k]);
  await Promise.all([A.connect('', me('Ana')), B.connect('', me('Iva'))]); await wait(60);
  A.tell({ k: 'go', c: 'erta', at: 5 }); for (let i = 0; i < 50 && !got.length; i++) await wait(20); assert.deepEqual(got, [['Ana', 'go']]);
  for (let i = 0; i < 100; i++) A.tell({ k: 'in' }); await wait(30); assert.ok(got.length < 15, got.length);
  const p = new Player('ski'); p.grab = 4; p.manual = true; const s = unpack(pack(p, 1)); assert.equal(s.grab, 4); assert.ok(s.manual && !s.grinding);
  A.disconnect(); B.disconnect();
});
