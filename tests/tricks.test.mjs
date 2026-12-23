import test from 'node:test';
import assert from 'node:assert/strict';
import { Player } from '../js/physics.js';
import { Tricks, trickName } from '../js/tricks.js';
import { kickers, park, runById } from '../js/world.js';
import { DT, none, approach } from './helpers.mjs';

function ride(p, t, seconds, keys, until = () => false) {
  const out = [];
  for (let s = 0; s < seconds; s += DT) {
    p.step(DT, t.input(p, { ...none, ...keys(p, s) })); t.step(DT, p);
    out.push(...p.events.splice(0), ...t.events.splice(0));
    if (until(out)) break;
  }
  return out;
}
const steady = () => 0.6;

test('360 with a grab scores once it is landed and the combo ends', () => {
  const p = approach(new Player('ski'), kickers[8], 24, 0, 8), t = new Tricks(steady);
  const e = ride(p, t, 8, (p) => ({ steer: p.mode === 'air' && Math.abs(p.spinTotal) < 5.6 ? 1 : 0, g1: p.airborne && p.airTime < 1 }), (o) => o.some((x) => x.type === 'bank'));
  const bank = e.find((x) => x.type === 'bank');
  assert.deepEqual(bank?.names, ['360 Mute']); assert.ok(bank.points > 500 && bank.points < 1200, bank.points); assert.equal(t.total, bank.points);
});
test('a grab held into the landing does not count, a crash loses the combo', () => {
  let p = approach(new Player('ski'), kickers[8], 24, 0, 8), t = new Tricks(steady);
  const e = ride(p, t, 8, (p) => ({ g2: p.airborne }), (o) => o.some((x) => x.type === 'bank'));
  assert.deepEqual(e.find((x) => x.type === 'bank')?.names, []);
  p = new Player('ski'); t = new Tricks(steady); t.add('360', 300); p.crash('x'); t.step(DT, p);
  assert.equal(t.events[0].type, 'lost'); assert.equal(t.total, 0); assert.ok(!t.active);
});
test('a manual links jumps; repeats are worth less', () => {
  const p = new Player('ski'), t = new Tricks(steady), run = runById.panorama; p.respawn(-560, run); p.vel.set(Math.sin(p.yaw) * 12, 0, Math.cos(p.yaw) * 12);
  t.add('360', 300); t.add('360', 300);
  assert.equal(t.points, 450);
  ride(p, t, 2.5, () => ({ run: true, fwd: t.balance < -0.05, back: t.balance > 0.05 }));
  assert.ok(t.active && t.hold?.kind === 'manual' && t.mult === 3, 'combo is still alive');
  const e = ride(p, t, 3, () => ({}));
  assert.ok(e.find((x) => x.type === 'bank').points > 450 * 3);
});
test('balance: left alone you fall, corrected you stay up', () => {
  const run = runById.sylvester, go = (keys, s) => { const p = new Player('board'), t = new Tricks(steady); p.respawn(-300, run); p.vel.set(Math.sin(p.yaw) * 12, 0, Math.cos(p.yaw) * 12); return ride(p, t, s, keys(t)); };
  assert.ok(go(() => () => ({ run: true }), 6).some((e) => e.type === 'lost'));
  assert.ok(!go((t) => () => ({ run: true, fwd: t.balance < -0.05, back: t.balance > 0.05 }), 5).some((e) => e.type === 'lost'));
});
test('every rail can be ridden by balancing, and scores', () => {
  let alone = 0; const rails = park.filter((f) => f.kind === 'rail' || f.kind === 'box');
  for (const f of rails) for (const help of [true, false]) {
    const p = approach(new Player('board'), f, 11), t = new Tricks(steady);
    const e = ride(p, t, 4, () => (help ? { steer: t.balance < -0.04 ? -1 : t.balance > 0.04 ? 1 : 0 } : {}), (o) => o.some((x) => x.type === 'bank' || x.type === 'crash'));
    if (help) assert.ok(e.some((x) => x.type === 'bank' && x.names.length), `${f.kind} z=${f.z} ${JSON.stringify(e)}`); else if (e.some((x) => x.type === 'bank')) alone++;
  }
  console.log(`rails ${rails.length}, survived without balancing ${alone}`); assert.ok(alone < rails.length / 2);
});
test('names', () => { assert.equal(trickName(Math.PI * 2, -Math.PI * 2, ['Indy']), '360 Backflip Indy'); assert.equal(trickName(0.2, 0), ''); });
