import test from 'node:test';
import assert from 'node:assert/strict';
import { Player } from '../js/physics.js';
import { WALK } from '../js/config.js';
import * as W from '../js/world.js';
import { lifts, HANG } from '../js/lifts.js';
import { buildings, huts, cars } from '../js/places.js';
import { DT, none, approach } from './helpers.mjs';

test('same world every time, plausible amounts', () => {
  assert.equal(W.getTerrainHeight(123.4, -567.8), W.getTerrainHeight(123.4, -567.8));
  // Reference values: a change here means players on different versions see different mountains.
  const drop = W.getTerrainHeight(0, -1455) - W.getTerrainHeight(-86, 1450);
  const kinds = {}; for (const f of W.wild) kinds[f.kind] = (kinds[f.kind] || 0) + 1;
  console.log(`drop ${drop | 0} m, trees ${W.trees.length}, rocks ${W.rocks.length}, wild ${JSON.stringify(kinds)}`);
  assert.ok(drop > 600 && drop < 700 && W.trees.length > 3000 && W.trees.length < 15000 && W.wild.length > 40);
  assert.ok(W.trees.every((t) => W.offPiste(t.x, t.z) >= 5));
});

test('village is level enough and nothing overlaps', () => {
  for (const b of buildings) {
    const ys = [-1, 1].flatMap((i) => [-1, 1].map((j) => W.getTerrainHeight(b.x + i * b.w / 2, b.z + j * b.d / 2)));
    assert.ok(Math.max(...ys) - b.y < 1.4 && b.y - Math.min(...ys) < 2.4, `${b.sign || b.x} ground varies ${ys.map((y) => (y - b.y).toFixed(1))}`);
    for (const o of buildings) if (o !== b) assert.ok(Math.hypot(o.x - b.x, o.z - b.z) > 13, `${b.sign} / ${o.sign}`);
  }
  for (const l of lifts) for (const p of [l.load, l.exit]) assert.ok(!W.contact(p.x, W.getTerrainHeight(p.x, p.z), p.z, 0.4), 'lift ends are clear');
  for (const l of lifts) for (const s of l.pylons.filter((p) => !p.station)) for (const b of buildings) assert.ok(Math.hypot(b.x - s.x, b.z - s.z) > 8);
});

test('lifts: rope clears the snow, chairs move smoothly round the loop', () => {
  for (const l of lifts) {
    let low = 99, jump = 0, a = l.at(0), tallest = 0;
    for (let s = 0.5; s <= l.loop; s += 0.5) {
      const b = l.at(s); jump = Math.max(jump, Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)); a = b;
      low = Math.min(low, b.y - (l.drag ? 3.3 : HANG) - W.getTerrainHeight(b.x, b.z)); // a drag lift needs a rope well above the heads
    }
    for (const p of l.pylons) if (!p.station) tallest = Math.max(tallest, p.y - p.base);
    let gap = 0; for (let i = 1; i < l.pylons.length; i++) gap = Math.max(gap, l.pylons[i].t - l.pylons[i - 1].t);
    console.log(l.name, `${l.L | 0} m, ride ${(l.L / l.speed) | 0} s, seat clearance ${low.toFixed(1)} m, tallest pylon ${tallest.toFixed(0)} m, longest span ${gap | 0} m, chairs ${l.count}`);
    assert.ok(low > 0.2 && jump < 0.9 && tallest < 45);
    const t0 = 1.7e9, arr = l.nextArrival(t0);
    assert.ok(arr >= t0 && arr - t0 < 2.2);
    const s = l.progress(arr, arr + 10), on = l.at(s);
    const best = Math.min(...[...Array(l.count).keys()].map((i) => { const c = l.at(l.chair(i, arr + 10)); return Math.hypot(c.x - on.x, c.z - on.z); }));
    assert.ok(best < 0.05, `rider sits on a real chair, off by ${best}`);
  }
});

test('park jumps and wild lips are landable', () => {
  const lines = [];
  for (const f of [...W.park.filter((f) => ['table', 'bigair', 'funbox'].includes(f.kind)), ...W.wild.filter((f) => f.kind === 'lip')]) for (const v of f.kind === 'bigair' ? [17, 22, 27] : [10, 16, 21]) {
    const p = approach(new Player('ski'), f, v); let land, crash;
    for (let t = 0; t < 5 && !land && !crash; t += DT) {
      p.step(DT, none);
      for (const e of p.events.splice(0)) { if (e.type === 'land') land = e; if (e.type === 'crash') crash = e.reason; }
    }
    if (f.kind === 'bigair') lines.push(`v=${v} air ${land?.airTime.toFixed(1)} s impact ${land?.impact.toFixed(1)}`);
    assert.ok(!crash, `${f.kind} at ${f.x | 0},${f.z | 0} v=${v}: ${crash}`);
    if (v > 15) assert.ok(land, `${f.kind} at ${f.x | 0},${f.z | 0} v=${v}: no air`);
  }
  console.log('Big Air', lines.join(' | '));
});

test('rails and boxes can be ridden end to end', () => {
  for (const f of W.park.filter((f) => f.kind === 'rail' || f.kind === 'box')) {
    const p = approach(new Player('board'), f, 11); let on = 0;
    for (let t = 0; t < 1.6; t += DT) { p.step(DT, none); if (p.mode === 'ground' && p.feature === f) on += DT * p.speed; }
    assert.ok(on > f.L * 0.8 && p.mode !== 'crash', `${f.kind} z=${f.z}: ${on.toFixed(1)} of ${f.L}`);
  }
});

test('half-pipe: goes up the wall, comes back in', () => {
  for (const style of ['ski', 'board']) for (const side of [-1, 1]) {
    const p = approach(new Player(style), W.pipe, 15, 0, -40);
    let airs = 0, best = 0, maxW = 0;
    for (let t = 0; t < 9 && p.mode !== 'crash'; t += DT) {
      const { s, w } = W.pipe.local(p.pos.x, p.pos.z);
      if (s > 225) break;
      maxW = Math.max(maxW, Math.abs(w));
      // Weave: head for one wall, turn back after each hit.
      const want = 0.75 * side * (airs % 2 ? -1 : 1), err = want - p.yaw;
      p.step(DT, { ...none, steer: p.mode === 'air' ? 0 : Math.max(-1, Math.min(1, err * 3)) });
      for (const e of p.events.splice(0)) if (e.type === 'land') { airs++; best = Math.max(best, e.airTime); } else if (e.type === 'crash') assert.fail(e.reason);
    }
    console.log(`pipe ${style} ${side}: ${airs} airs, best ${best.toFixed(1)} s, widest ${maxW.toFixed(1)} m`);
    assert.ok(airs >= 1 && maxW < W.PIPE.deck + 1);
  }
});

test('walking: speed, walls, gear, jump', () => {
  const p = new Player('ski');
  p.placeAt(-100, 1469); assert.ok(p.toggleGear() && p.mode === 'walk');
  for (let t = 0; t < 2; t += DT) p.step(DT, { ...none, fwd: true, run: true, camYaw: -Math.PI / 2 });
  assert.ok(Math.abs(p.speed - WALK.run) < 0.9, `run ${p.speed}`);
  const hotel = buildings.find((b) => b.sign?.startsWith('HOTEL'));
  p.placeAt(hotel.x, hotel.z - 14);
  for (let t = 0; t < 4; t += DT) p.step(DT, { ...none, fwd: true, camYaw: 0 });
  assert.ok(p.pos.z < hotel.z - hotel.d / 2 && p.mode === 'walk', 'stopped by the wall');
  p.step(DT, { ...none, jump: true }); assert.ok(p.footAir); assert.ok(!p.toggleGear(), 'no clipping in mid-air');
  let up = 0; for (let t = 0; t < 1.5; t += DT) { p.step(DT, none); up = Math.max(up, p.pos.y - W.surfaceHeight(p.pos.x, p.pos.z)); }
  assert.ok(up > 0.5 && !p.footAir); assert.ok(p.toggleGear() && p.mode === 'ground');
  p.vel.set(0, 0, 10); assert.ok(!p.toggleGear(), 'not at speed');
});

test('riding into a building or car crashes', () => {
  for (const o of [buildings[2], cars[0]]) {
    const p = new Player('ski'), d = (o.d || 4.4) / 2 + 4;
    p.placeAt(o.x, o.z - d); p.yaw = 0; p.vel.set(0, 0, 14);
    for (let t = 0; t < 1 && p.mode !== 'crash'; t += DT) p.step(DT, none);
    assert.equal(p.mode, 'crash');
  }
});

test('pubs stand beside the runs, clear of them and of each other', () => {
  for (const h of huts) {
    const near = Math.min(...[-1, 1].flatMap((i) => [-1, 1].map((j) => { const c = Math.cos(h.yaw), s = Math.sin(h.yaw), a = i * h.w / 2, b = j * h.d / 2, x = h.x + a * c + b * s, z = h.z - a * s + b * c; return W.nearestRun(x, z).dist; })));
    assert.ok(near > 1, `${h.sign} stands ${near.toFixed(1)} m from the run`);
  }
});
