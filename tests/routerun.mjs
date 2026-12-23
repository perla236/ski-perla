// Follows the arrows over the whole map. Called by route1..3.test.mjs, so they run side by side.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Player } from '../js/physics.js';
import * as W from '../js/world.js';
import { lifts, canBoard, HANG } from '../js/lifts.js';
import { stops } from '../js/places.js';
import { findRoute } from '../js/route.js';
import { Guide } from '../js/map.js';
import { DT, none } from './helpers.mjs';

const ways = [[W.areaById.jahorina.start, stops.find((s) => s.name === 'HOTEL KRON') || stops[0]], [W.areaById.krvavec.start, stops.find((s) => s.name === 'GOSTILNA')], [W.areaById.vogel.start, stops.find((s) => s.name === 'RIBIČ')], [W.areaById.nassfeld.start, stops.find((s) => s.name === 'GAILTALER STUBE')], [W.areaById.sillian.start, stops.find((s) => s.name === 'SILLIANER STUBE')]];
export const follow = (n) => test(`following the arrows leads to the goal ${n + 1}`, () => {
    const [from, to] = ways[n], p = new Player('ski'), g = new Guide(null); p.placeAt(from.x, from.z); p.yaw = from.yaw; g.set({ x: to.x, z: to.z, name: to.name });
    const told = findRoute(p.pos, to).time;
    let t = 0, there = false, falls = 0;
    for (; t < 500 && !there; t += DT) {
      there = g.update(DT, p.pos) === 'there'; if (there) break;
      if (!g.route) continue;
      const { points } = g.route, k = g.leg; let aim = points[k + 1], far = 0;
      for (let i = k + 1; i < points.length && far < 8 + p.speed * 0.8; i++) { far += Math.hypot(points[i].x - (i === k + 1 ? p.pos.x : points[i - 1].x), points[i].z - (i === k + 1 ? p.pos.z : points[i - 1].z)); aim = points[i]; if (aim.lift) break; }
      let e = Math.atan2(aim.x - p.pos.x, aim.z - p.pos.z) - p.yaw; e -= Math.PI * 2 * Math.round(e / (Math.PI * 2));
      p.step(DT, { ...none, steer: p.mode === 'air' ? 0 : Math.max(-1, Math.min(1, e * 3)), fwd: p.speed < 7, back: p.speed > 15 });
      for (const ev of p.events.splice(0)) if (ev.type === 'crash') { falls++; p.placeAt(p.pos.x, p.pos.z); p.faceDownhill(); }
    }
    console.log(`${to.name}: ${t | 0} s, told ${told | 0} s, ${falls} falls${there ? '' : ', NOT there: ' + [p.pos.x | 0, p.pos.z | 0, p.mode, p.speed.toFixed(1)]}`);
    assert.ok(there && falls < 4 && t / told < 2 && told / t < 2);
});
