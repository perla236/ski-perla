import test from 'node:test';
import assert from 'node:assert/strict';
import { areas, areaById, contact, runById, surfaceHeight } from '../js/world.js';
import { stopAt } from '../js/places.js';
import { courseById } from '../js/races.js';
import { byId } from '../js/catalog.js';
import { buy } from '../js/economy.js';
import { cleanProfile } from '../js/profile.js';
import { cleanMissions, STEPS } from '../js/missionsave.js';
import { Missions, RivalShow, BOTTLES, givers, rivals, target, allowed, rakijaPay, turistPay, rivalPay, rivalTime } from '../js/missions.js';
import { Player } from '../js/physics.js';
import { DT, none, pilot } from './helpers.mjs';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function world(over = {}) {
  const log = { said: [], money: 0, told: [], races: [], won: [] }, player = new Player('ski'), profile = { missions: cleanMissions() }, guide = { goal: null, set(g) { this.goal = g; } };
  const m = new Missions({ player, profile, guide, net: { tell: (x, to) => log.told.push([x, to]) }, now: () => 0, busy: () => false, craft: () => false, boost: () => 1, gain: (p) => { log.money += p.money; }, save() {}, message: (a) => log.said.push(a), bulletin: (a) => log.said.push(a), say() {}, sound() {}, near: () => [], race: (g, s) => log.races.push([g, s]), won: (id) => log.won.push(id), ...over });
  const go = (q) => { player.placeAt(q.x, q.z); player.vel.set(0, 0, 0); }; return { m, log, player, profile, guide, go };
}
const of = (kind, area = 'kronplatz') => givers.find((g) => g.kind === kind && g.area === area);

test('three people on every mountain, on free ground and away from doors', () => {
  assert.equal(givers.length, areas.length * 3);
  for (const g of givers) {
    assert.ok(!contact(g.x, surfaceHeight(g.x, g.z) + 0.4, g.z, 0.9), g.id); assert.ok(!stopAt(g.x, g.z), g.id); assert.ok(areaById[g.area]); assert.ok(givers.every((o) => o === g || flat(o, g) > 6), g.id);
    if (g.kind === 'turist') { assert.ok(g.home, g.id); assert.ok(areaById[g.area].v(g.home.x, g.home.z) - areaById[g.area].v(g.x, g.z) > 1000, g.id); }
    if (g.kind === 'rival') { assert.ok(byId[g.item].prize); assert.notEqual(buy({ owned: [], money: 1e9, xp: 1e9, gear: {}, paint: {} }, g.item), ''); assert.ok(flat(g, courseById[g.course].marker) < 30, g.id); }
  }
  assert.equal(new Set(rivals.map((g) => g.item)).size, 6);
});
test('rakija: always a reachable pub, whole bottles pay more, being late half', () => {
  let n = 0; const rnd = () => ((n = (n * 16807 + 11) % 2147483647) / 2147483647);
  for (const g of givers.filter((g) => g.kind === 'rakija')) for (let i = 0; i < 12; i++) { const t = target(g, g, rnd); assert.ok(t.stop !== g.hut && t.time >= 40 && t.time < 480, `${g.id} ${t.stop.name} ${t.time}`); assert.ok(allowed(t.time) > t.time + 30); }
  for (let b = 1; b < BOTTLES; b++) assert.ok(rakijaPay(150, b + 1, 0.1).money > rakijaPay(150, b, 0.1).money);
  assert.ok(rakijaPay(150, 6, -0.1).money < rakijaPay(150, 6, 0.1).money * 0.55); assert.ok(rakijaPay(150, 6, 0.5).money > rakijaPay(150, 6, 0.1).money);
});
test('a delivery from start to end, falls break bottles', () => {
  const w = world(), g = of('rakija'); w.go(g); assert.equal(w.m.giver, g); w.m.accept(g); const { job } = w.m; assert.equal(job.bottles, 6); assert.ok(w.guide.goal.mission); assert.equal(w.m.giver, null);
  w.m.fell(); w.m.land(0.9); w.m.land(0.3); assert.equal(job.bottles, 3);
  const q = { x: g.x, z: g.z }; for (let i = 0; i < 4000 && w.m.job; i++) { const d = flat(q, job.goal), k = Math.min(1, 10 / d); q.x += (job.goal.x - q.x) * k; q.z += (job.goal.z - q.z) * k; w.go(q); w.m.update(0.5); }
  assert.equal(w.m.job, null); assert.equal(w.profile.missions.rakija, 1); assert.ok(w.log.money > 0); assert.equal(w.guide.goal, null);
  w.go(g); w.m.accept(g); w.m.fell(); w.m.fell(); w.m.fell(); assert.equal(w.m.job, null); assert.equal(w.profile.missions.rakija, 1);
});
test('no shortcuts, no vehicles, no two jobs at once', () => {
  let craft = false, busy = false; const w = world({ craft: () => craft, busy: () => busy }), g = of('rakija', 'vogel');
  w.go(g); w.m.accept(g); w.go({ x: g.x + 200, z: g.z }); w.m.update(DT); assert.equal(w.m.job, null);
  w.go(g); w.m.accept(g); craft = true; w.m.update(DT); assert.equal(w.m.job, null); craft = false;
  w.go(g); w.m.accept(g); busy = true; w.m.update(DT); assert.equal(w.m.job, null); assert.equal(w.log.money, 0);
});
for (const id of areas.map((a) => a.id)) test(`the tourist of ${id} comes home behind a patient leader`, () => {
  const w = world(), g = of('turist', id), run = runById[g.run], { player: p, m } = w, crowd = { say() {} }; w.go(g); m.accept(g); const { t } = m.job; let time = 0, crashes = 0, n = 0; p.yaw = run.yaw(run.v(p.pos.x, p.pos.z));
  while (m.job && time < 420) {
    const v = run.v(p.pos.x, p.pos.z), d = flat(p.pos, t.p.pos), end = v > run.z1 - 25, wait = d > 45; let keys = pilot(p, run, { back: p.speed > (d > 25 ? 7 : 11) || wait, fwd: !wait && p.speed < 5 });
    if (end) { const a = Math.atan2(g.home.x - p.pos.x, g.home.z - p.pos.z) - p.yaw, e = Math.atan2(Math.sin(a), Math.cos(a)), near = flat(p.pos, g.home) < 9; keys = { ...none, steer: near ? 0 : Math.max(-1, Math.min(1, e * 3)), fwd: !near && !wait && p.speed < 6, back: near || wait || p.speed > 8 }; }
    if (p.mode === 'crash') { crashes++; p.placeAt(p.pos.x, p.pos.z); p.faceDownhill(); }
    p.step(DT, keys); p.events.length = 0; if (m.canCall && d > 30) m.call();
    if (n++ % 2) t.update(DT * 2, crowd, p, true); m.update(DT); time += DT;
  }
  assert.equal(w.profile.missions.turist, 1, `${w.log.said.at(-1)} after ${time | 0} s, tourist ${flat(t.p.pos, p.pos) | 0} m behind, leader ${flat(p.pos, g.home) | 0} m from ${g.home.name}`); assert.ok(time < 400, `${time | 0} s`);
  console.log(`# ${id}: ${time | 0} s, ${t.falls} falls, ${w.log.money} €, leader fell ${crashes}`);
});
test('a tourist left alone is lost after a while', () => {
  const w = world(), g = of('turist'); w.go(g); w.m.accept(g); w.go({ x: g.x, z: g.z + 300 }); for (let i = 0; i < 40; i++) w.m.update(1); assert.equal(w.m.job, null); assert.equal(w.profile.missions.turist, 0); assert.ok(w.m.people.includes(w.m.standing[g.n]));
});
test('rivals: faster every time, beatable, and the third win brings the prize once', () => {
  for (const g of rivals) {
    const c = courseById[g.course], T = [0, 1, 2].map((s) => rivalTime(c, s)); assert.ok(T[0] > T[1] && T[1] > T[2] && T[2] >= c.medals[0], `${g.id} ${T}`);
    const w = world(); for (let s = 0; s < 3; s++) { assert.equal(w.m.raced(g, s, T[s] + 1, T[s], true), false); assert.equal(w.m.stepOf(g), s); assert.equal(w.m.raced(g, s, T[s] - 0.1, T[s], true), true); assert.equal(w.m.stepOf(g), s + 1); }
    assert.deepEqual(w.log.won, [g.item]); w.m.raced(g, STEPS, 1, 2, true); assert.equal(w.m.stepOf(g), STEPS); assert.equal(w.log.won.length, 1);
    const show = new RivalShow(g, 2, c); let last = -1; for (let t = 0; t <= show.T; t += 0.25) { const k = show.part(t); assert.ok(k >= last); last = k; } assert.ok(Math.abs(last - 1) < 0.02);
    let top = 0, off = 0; const { p } = show.bots[0]; for (show.t = -1; show.t < show.T + 4; show.t += DT) { show.step(DT); if (show.t > 1 && show.t < show.T) { top = Math.max(top, p.vel.length()); off = Math.max(off, Math.abs(areaById[g.area].u(p.pos.x, p.pos.z) - c.run.x(p.v ?? c.run.v(p.pos.x, p.pos.z))) - c.run.half(c.run.v(p.pos.x, p.pos.z))); } assert.ok([p.pos.x, p.pos.y, p.yaw].every(Number.isFinite)); }
    assert.ok(top < 62, `${g.id} ${top * 3.6 | 0} km/h`); assert.ok(off < 1, `${g.id} ${off} m off the run`);
  }
  assert.ok(rivalPay(0).money < rivalPay(1).money && rivalPay(1).money < rivalPay(2).money); assert.ok(turistPay(2000, 0).money > turistPay(2000, 5).money);
});
test('friends help, and nonsense from the network does nothing', () => {
  const a = world(), g = of('rakija'), b = world({ near: () => [{ id: 'A', pos: a.player.pos }] }), A = { id: 'A', nick: 'Ana' }, B = { id: 'B', nick: 'Bo' };
  a.m.near = () => [{ id: 'B', pos: b.player.pos }]; a.go(g); b.go(g); a.m.accept(g); const mi = a.log.told.find(([m]) => m.k === 'mi')[0]; b.m.hear(A, mi); assert.ok(b.m.hint); b.m.join(); assert.equal(b.m.job.kind, 'help'); a.m.hear(B, { k: 'mj' }); assert.equal(a.m.job.crew.size, 1);
  b.m.job.since -= 60000; const { goal } = a.m.job; a.go(goal); b.go(goal); a.m.last = { x: goal.x, z: goal.z }; a.m.update(DT); assert.equal(a.m.job, null); const me = a.log.told.find(([m]) => m.k === 'me'); assert.deepEqual(me[1], { id: 'B' }); b.m.hear(A, me[0]); assert.equal(b.m.job, null); assert.equal(b.log.money, 90);
  for (const x of [{ k: 'mi' }, { k: 'mi', g: 99, x: 0, z: 0 }, { k: 'mi', g: of('rival').n, x: 0, z: 0 }, { k: 'mi', g: '__proto__', x: 1, z: 1 }, { k: 'mt', x: NaN }, { k: 'me', ok: 1 }, { k: 'mc' }, { k: 'mj' }]) b.m.hear(A, x); assert.equal(b.m.invite, null); assert.equal(b.m.job, null); assert.equal(b.log.money, 90);
});
test('the save keeps the jobs and throws nonsense away', () => {
  const m = cleanProfile({ missions: { rakija: 4, turist: -2, rivals: { vogel: 2, sillian: 99, nowhere: 3 } } }).missions; assert.deepEqual([m.rakija, m.turist, m.rivals.vogel, m.rivals.sillian, m.rivals.nowhere, m.rivals.jahorina], [4, 0, 2, STEPS, undefined, 0]);
  assert.deepEqual(cleanProfile({}).missions, cleanMissions()); assert.deepEqual(Object.keys(cleanMissions().rivals).sort(), areas.map((a) => a.id).sort());
});
