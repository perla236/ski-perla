// A snowmobile cannot board a lift: the arrows must lead it by snow alone, uphill too.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Player } from '../js/physics.js';
import { stepSled } from '../js/craft.js';
import { helps, clinics } from '../js/firstaid.js';
import { findRoute } from '../js/route.js';
import { Guide } from '../js/map.js';
import { Rescue, nearestClinic } from '../js/rescue.js';
import { mulberry32 } from '../js/world.js';
import { DT } from './helpers.mjs';

const keep = Math.random; Math.random = mulberry32(11);
const calls = [...helps, ...clinics()].filter((s) => s.sled).map((post) => { const r = new Rescue({ player: { pos: { x: post.sled.x, z: post.sled.z } } }); r.duty = { kind: 'sled' }; const s = r.find(); return { post, s, home: nearestClinic(s) }; });
Math.random = keep;

test('a rescue never sends a snowmobile or a helicopter to a lift', () => {
  let skis = 0;
  for (const { post, s, home } of calls) for (const [a, b] of [[post.sled, s], [s, home]]) {
    for (const by of ['sled', 'heli']) { const r = findRoute(a, b, by); assert.equal(r.lifts.length, 0); assert.ok(r.points.every((p) => !p.lift) && r.points.length > 1 && Number.isFinite(r.time)); }
    skis += findRoute(a, b).lifts.length > 0;
  }
  assert.ok(skis > 0, 'on skis lifts still belong to the way');
});
test('the arrows change as soon as you sit on or get off', () => {
  const { s, post } = calls.find(({ s, post }) => findRoute(post.sled, s).lifts.length), g = new Guide(null); g.set({ x: s.x, z: s.z, name: 'x' });
  g.update(DT, post.sled); assert.ok(g.route.lifts.length); g.update(DT, post.sled, { by: 'sled' }); assert.equal(g.route.lifts.length, 0); assert.ok(!g.text(post.sled).includes('\n'));
});
test('following them by snowmobile reaches the patient and the station', () => {
  const late = [], all = []; let worst = 0;
  for (const { post, s, home } of calls) {
    const p = new Player('ski'), g = new Guide(null); p.placeAt(post.sled.x, post.sled.z); p.yaw = post.sled.yaw; p.craft = { kind: 'sled', power: 0, air: false };
    for (const [name, to] of [['patient', s], [home.name, home]]) {
      g.set({ x: to.x, z: to.z, name }); let t = 0, there = false, back = 0, still = 0, crashes = 0, side = 1; const told = findRoute(p.pos, to, 'sled').time;
      for (; t < 260 && !there; t += DT) {
        there = g.update(DT, p.pos, { by: 'sled' }) === 'there'; if (there || !g.route) continue;
        const { points } = g.route, k = g.leg; let aim = points[k + 1], far = 0;
        for (let i = k + 1; i < points.length && far < 7 + p.speed * 0.7; i++) { const q = i === k + 1 ? p.pos : points[i - 1]; far += Math.hypot(points[i].x - q.x, points[i].z - q.z); aim = points[i]; }
        let e = Math.atan2(aim.x - p.pos.x, aim.z - p.pos.z) - p.yaw; e -= Math.PI * 2 * Math.round(e / (Math.PI * 2));
        if (Math.abs(e) > 2.2) e = side * Math.abs(e); else side = Math.sign(e) || 1; // turning round: one way, not left and right by turns
        still = p.speed < 0.8 ? still + DT : 0; if (still > 1.2) { back = 1.3; still = 0; side = -side; } back -= DT; // stuck at a tree: back off, turning
        stepSled(p, DT, back > 0 ? { steer: e > 0 ? -1 : 1, fwd: false, back: true } : { steer: Math.max(-1, Math.min(1, e * 2.5)), fwd: p.speed < (Math.abs(e) > 0.9 ? 6 : 15), back: p.speed > 18 });
        for (const ev of p.events.splice(0)) if (ev.type === 'crash') { crashes++; const { x, z } = p.pos; p.placeAt(x, z); p.craft = { kind: 'sled', power: 0, air: false }; }
      }
      worst = Math.max(worst, t / Math.max(8, told)); all.push([p.pos.x | 0, p.pos.z | 0, t | 0, told | 0, crashes].join()); if (!there || crashes > 4) late.push(`${post.name} ${post.x | 0},${post.z | 0} -> ${name} ${to.x | 0},${to.z | 0}: ${there ? t | 0 : 'NOT there ' + [p.pos.x | 0, p.pos.z | 0]} s, told ${told | 0}, ${crashes} crashes`);
    }
  }
  if (process.env.LOUD) console.log(all.join('\n')); console.log(`${calls.length * 2} drives, longest against what was told ${worst.toFixed(2)}`); assert.deepEqual(late, []);
});
