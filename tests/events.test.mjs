import test from 'node:test';
import assert from 'node:assert/strict';
import { Player, wrapAngle } from '../js/physics.js';
import { Events, eventOf, kindAt, goldAt, frontAt, tierOf, eventPay, SLOT, LEAD, TORCH_LEAD, SAFE } from '../js/events.js';
import { nearestRun, contact, surfaceHeight, offPiste } from '../js/world.js';
import { DT, none, pilot } from './helpers.mjs';

const make = (n, t = 0) => { const box = { t: n * SLOT + t, said: [], told: [], pay: [], raced: null }, player = new Player('ski'); const ev = new Events({ player, net: { tell: (m) => box.told.push(m) }, now: () => box.t, enabled: () => true, free: () => true, nick: () => 'Ja', gain: (p) => box.pay.push(p), say: (s) => box.said.push(s), message: (...a) => box.said.push(a.join(' ')), sound() {}, rumble() {}, race: (c, at) => { box.raced = [c, at]; }, caught: () => { box.caught = true; player.mode = 'crash'; }, place: (s) => { player.placeAt(s.x, s.z); player.yaw = s.yaw; } }); return { ev, box, player }; };
const find = (kind, from = 7000000) => { let n = from; while (kindAt(n) !== kind) n++; return n; };

test('the plan is the same for everyone, varied, and every place is good', () => {
  const kinds = {}; let last = '';
  for (let n = 7440000; n < 7440300; n++) {
    const e = eventOf(n), k = kindAt(n); assert.equal(e.kind, k); assert.notEqual(k, last); last = k; kinds[k] = (kinds[k] || 0) + 1; assert.deepEqual(JSON.stringify([e.place, e.from, e.start]), JSON.stringify([eventOf(n).place, eventOf(n).from, eventOf(n).start]));
    assert.ok(e.end <= n * SLOT + SLOT - 5 && e.start === n * SLOT + (k === 'torch' ? TORCH_LEAD : LEAD));
    for (const w of [-6, 0, 6]) { const x = e.from.x + w * Math.cos(e.from.yaw), z = e.from.z - w * Math.sin(e.from.yaw); assert.ok(!contact(x, surfaceHeight(x, z) + 0.3, z, 0.4), `${k} ${e.place}: start blocked`); }
    if (k === 'crate') { assert.ok(!contact(e.spot.x, surfaceHeight(e.spot.x, e.spot.z) + 0.3, e.spot.z, 1)); assert.ok(Math.hypot(e.spot.x - e.from.x, e.spot.z - e.from.z) > 250); }
    if (k === 'gold') for (let t = 0; t < 40; t += 2) { const g = goldAt(e, t); assert.ok(offPiste(g.x, g.z) < 1 && !contact(g.x, surfaceHeight(g.x, g.z) + 0.3, g.z, 0.5), `${e.place} ${t}`); }
  }
  console.log(JSON.stringify(kinds)); assert.equal(Object.keys(kinds).length, 7); assert.ok(kinds.race === 100 && kinds.torch === 50 && ['jam', 'speed', 'crate', 'gold', 'slide'].every((k) => kinds[k] >= 26 && kinds[k] <= 34));
});
test('golden skier can be caught, the avalanche escaped, but not by standing around', () => {
  for (const kind of ['gold', 'slide', 'speed', 'crate']) {
    const seen = new Set(), missed = {};
    for (let n = 7440000; n < 7440400; n++) {
      const e = eventOf(n); if (e.kind !== kind || seen.has(e.place)) continue; seen.add(e.place);
      const { ev, box, player: p } = make(n, LEAD - 1); ev.update(0); ev.go(); let falls = 0;
      for (let i = 0; i < 120 * 58 && ev.score === null; i++) {
        box.t += DT; if (i % 2) ev.update(2 * DT);
        if (ev.holding) continue;
        const aim = kind === 'gold' ? goldAt(e, box.t - e.start) : kind === 'crate' && Math.hypot(e.spot.x - p.pos.x, e.spot.z - p.pos.z) < 130 ? e.spot : null;
        let keys = pilot(p, e.run, { fwd: true }); const near = aim && Math.hypot(aim.x - p.pos.x, aim.z - p.pos.z);
        if (aim) { const err = wrapAngle(Math.atan2(aim.x - p.pos.x, aim.z - p.pos.z) - p.yaw); keys = { ...none, steer: p.mode === 'air' ? 0 : Math.max(-1, Math.min(1, err * 3)), fwd: Math.abs(err) < 0.5 && (kind === 'gold' || p.speed < 6), back: kind === 'crate' && p.speed > Math.max(5, near * 0.25) }; }
        p.step(DT, keys); p.events.length = 0; if (p.mode === 'crash' && !box.caught) { falls++; p.placeAt(p.pos.x, p.pos.z); p.faceDownhill(); }
      }
      console.log(kind, e.place, ev.score === null ? 'nothing' : ev.score.toFixed(1), 'tier', tierOf(kind, ev.score), falls ? `falls ${falls}` : ''); if (ev.score === null && kind === 'gold' && (missed[e.place] = (missed[e.place] || 0) + 1) < 3) { seen.delete(e.place); continue; } /* this simple pilot loses him now and then */ assert.ok(ev.score !== null, `${kind} ${e.place}`); if (kind === 'slide') assert.ok(ev.score >= SAFE, e.place);
    }
  }
  const { ev, box } = make(find('slide'), LEAD - 1); ev.update(0); ev.go(); for (let i = 0; i < 40 * 60 && !box.caught; i++) { box.t += 1 / 60; ev.update(1 / 60); } assert.ok(box.caught); assert.equal(tierOf('slide', ev.score), 0);
  assert.ok(frontAt(0) < -100 && frontAt(40) > 700);
});
test('results of others count, nonsense does not, and it pays once', () => {
  const n = find('jam'), { ev, box, player } = make(n, LEAD + 5), e = eventOf(n); ev.update(0); player.placeAt(e.spot.x, e.spot.z); ev.update(0.1); ev.combo(2500); ev.combo(900); ev.update(1.1);
  assert.deepEqual(box.told.at(-1), { k: 'ev', n, s: 2500 });
  ev.hear({ id: 'x', nick: 'Iva' }, { n, s: 4000 }); ev.hear({ id: 'y', nick: 'Zlo' }, { n, s: 1e12 }); ev.hear({ id: 'z', nick: 'Pero' }, { n, s: 300 }); ev.hear({ id: 'q', nick: 'Staro' }, { n: n - 1, s: 9000 });
  assert.deepEqual(ev.board().map((r) => r[0]), ['Iva', 'Ja', 'Pero']); assert.match(ev.text(), /TRIK JAM/);
  box.t = e.end + 1; ev.update(0.1); ev.update(0.1); assert.deepEqual(box.pay, [eventPay('jam', 2500, 1)]); assert.equal(ev.text(), '');
});
test('G joins a mass race in time, not after the start', () => {
  const n = find('race'), a = make(n, 10); a.ev.update(0); assert.match(a.ev.hint, /masovna/); a.ev.go(); assert.equal(a.box.raced[1], n * SLOT + LEAD);
  const b = make(n, LEAD + 3); b.ev.update(0); b.ev.go(); assert.equal(b.box.raced, null);
});
