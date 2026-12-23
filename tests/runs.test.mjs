import test from 'node:test';
import assert from 'node:assert/strict';
import { Player } from '../js/physics.js';
import { runs, runById, mainRuns, getTerrainHeight, contact, offPiste } from '../js/world.js';
import { DT, pilot } from './helpers.mjs';

const steepest = {};
for (const run of runs) {
  test(`${run.id}: grade, clear of obstacles and rideable`, () => {
    const grades = [], z0 = Math.max(run.z0 + 20, run.area.V[0] + 50), z1 = run.z1 - 20;
    for (let z = z0; z < z1; z += 5) {
      const a = run.at(z - 10), b = run.at(z + 10);
      grades.push((getTerrainHeight(a.x, a.z) - getTerrainHeight(b.x, b.z)) / Math.hypot(b.x - a.x, b.z - a.z));
      for (const w of [-0.85, -0.4, 0, 0.4, 0.85]) {
        const { x, z: wz } = run.at(z, w / Math.hypot(1, run.slopeX(z)));
        assert.ok(offPiste(x, wz) < 0);
        const c = contact(x, getTerrainHeight(x, wz), wz, 0.35);
        assert.ok(!c, `${c?.kind} on ${run.id} at ${x.toFixed(0)}, ${z}`);
      }
    }
    const max = Math.max(...grades), min = Math.min(...grades);
    steepest[run.id] = max;
    // Steeper, flatter, steeper: count the separate steep pitches.
    let pitches = 0, steep = false;
    for (const g of grades) { if (!steep && g > max * 0.6) { steep = true; pitches++; } else if (steep && g < max * 0.35) steep = false; }
    const res = [];
    for (const extra of [{}, { fwd: true }]) {
      const p = new Player('ski'); p.respawn(z0, run); const v = () => run.v(p.pos.x, p.pos.z);
      let t = 0, top = 0; const falls = [];
      while (v() < z1 && t < 420) {
        p.step(DT, pilot(p, run, extra)); t += DT; top = Math.max(top, p.speed * 3.6);
        for (const e of p.events.splice(0)) if (e.type === 'crash') { falls.push(`${e.reason} v=${v() | 0} u=${run.u(p.pos.x, p.pos.z) | 0}`); p.respawn(v() + 5, run); }
      }
      res.push({ t: t | 0, top: top | 0, falls });
    }
    console.log(run.level, run.id, `grade ${(min * 100).toFixed(0)}..${(max * 100).toFixed(0)}% (${(Math.atan(max) * 57.3).toFixed(0)}°), ${pitches} pitches`, JSON.stringify(res));
    assert.ok(res[0].t < 420, 'no dead flats');
    assert.equal(res[0].falls.length, 0);
    assert.ok(min > -0.02, 'never uphill');
  });
}
test('difficulty matches the colour', () => {
  assert.ok(steepest.olang < steepest.panorama && steepest.graziani < steepest.sylvester && Math.min(steepest.piculin, steepest.erta, steepest.peres) > 0.55, JSON.stringify(steepest));
  assert.ok(runById.olang.level === 'green' && mainRuns.length === 5);
});
