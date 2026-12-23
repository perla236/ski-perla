import test from 'node:test';
import assert from 'node:assert/strict';
import { Player, wrapAngle } from '../js/physics.js';
import { WORLD, kickers, trees, runById, offPiste, surfaceHeight } from '../js/world.js';
import { DT, none, pilot as steer, approach } from './helpers.mjs';

const blue = runById.panorama;
const pilot = (p, extra) => steer(p, blue, extra);

function descend(style, extra) {
  const p = new Player(style); p.vel.z = 4;
  const out = { t: 0, top: 0, crashes: [], lands: [], maxOff: -99 };
  while (p.pos.z < WORLD.finishZ && out.t < 400) {
    p.step(DT, pilot(p, extra(p)));
    out.t += DT;
    out.top = Math.max(out.top, p.speed * 3.6);
    out.maxOff = Math.max(out.maxOff, offPiste(p.pos.x, p.pos.z));
    for (const e of p.events.splice(0)) {
      if (e.type === 'land') out.lands.push(e);
      if (e.type === 'crash') { out.crashes.push(e.reason); p.placeAt(p.pos.x, p.pos.z); p.yaw = Math.atan(blue.slopeX(p.pos.z)); }
    }
    assert.ok(Number.isFinite(p.pos.x + p.pos.y + p.pos.z + p.speed), 'state stays finite');
    assert.ok(p.pos.y >= surfaceHeight(p.pos.x, p.pos.z) - 0.01, 'never under the snow');
  }
  return out;
}

const atKicker = (k, style, speed) => approach(new Player(style), k, speed);


for (const style of ['ski', 'board']) {
  test(`${style}: full descents`, () => {
    const cruise = descend(style, () => ({}));
    const tuck = descend(style, () => ({ fwd: true }));
    for (const [n, r] of [['cruise', cruise], ['tuck', tuck]]) {
      console.log(`${style} ${n}: ${r.t.toFixed(0)} s, top ${r.top.toFixed(0)} km/h, jumps ${r.lands.length}, longest air ${Math.max(0, ...r.lands.map((l) => l.airTime)).toFixed(1)} s, max off-piste ${r.maxOff.toFixed(0)} m, crashes ${JSON.stringify(r.crashes)}`);
    }
    assert.ok(cruise.t < 400 && tuck.t < cruise.t);
    assert.ok(tuck.top > cruise.top + 10 && tuck.top < 190);
    assert.equal(cruise.crashes.length, 0, 'cruising the run is safe');
  });

  test(`${style}: every kicker gives air and is landable`, () => {
    for (const k of kickers) for (const v of [12, 20, 28]) {
      const p = atKicker(k, style, v);
      let land;
      for (let t = 0; t < 6 && !land; t += DT) {
        p.step(DT, none);
        for (const e of p.events.splice(0)) {
          assert.notEqual(e.type, 'crash', `kicker z=${k.z} v=${v}: ${e.reason}`);
          if (e.type === 'land') land = e;
        }
      }
      assert.ok(land && land.airTime > 0.3, `kicker z=${k.z} v=${v} air ${land?.airTime}`);
      if (k === kickers[4]) console.log(`${style} v=${v}: air ${land.airTime.toFixed(2)} s, impact ${land.impact.toFixed(1)}`);
    }
  });

  test(`${style}: 360 and backflip land when released, crash when not`, () => {
    const run = (hold) => {
      const p = atKicker(kickers[8], style, 24);
      const res = [];
      for (let t = 0; t < 5; t += DT) {
        const near = p.mode === 'ground' && kickers[8].local(p.pos.x, p.pos.z).s < kickers[8].L - 0.6;
        p.step(DT, { ...none, jump: near && !res.length, ...(p.mode === 'air' && p.airTime > 0.05 ? hold(p) : {}) });
        for (const e of p.events.splice(0)) if (e.type !== 'pop') res.push(e);
        if (res.length) break;
      }
      return res[0];
    };
    const spin = run((p) => ({ steer: Math.abs(p.spinTotal) < 5.6 ? 1 : 0 }));
    const flip = run((p) => ({ back: Math.abs(p.flipTotal) < 4.6 }));
    const late = run((p) => ({ back: p.airTime > 1.7 }));
    console.log(style, '360:', spin, '\nbackflip:', flip, '\nlate flip:', late);
    assert.equal(spin.type, 'land'); assert.ok(Math.abs(spin.spin) > 5.5);
    assert.equal(flip.type, 'land'); assert.ok(flip.flip < -5.6);
    assert.equal(late.type, 'crash');
  });
}

test('holding tuck off a jump does not start a flip', () => {
  const p = atKicker(kickers[4], 'ski', 25);
  for (let t = 0; t < 1.5; t += DT) p.step(DT, { ...none, fwd: true });
  assert.ok(Math.abs(p.flipTotal) < 0.01);
});

test('landing with the flip unfinished crashes', () => {
  const p = new Player('ski');
  p.pos.y += 3; p.mode = 'air'; p.airTime = 1; p.flip = Math.PI; p.vel.set(0, -8, 8);
  for (let t = 0; t < 1 && p.mode === 'air'; t += DT) p.step(DT, none);
  assert.equal(p.mode, 'crash');
});

test('fast tree hit crashes, slow one only stops you', () => {
  const tree = trees.find((t) => trees.every((o) => o === t || Math.hypot(o.x - t.x, o.z - t.z) > 8) && t.z < 1000);
  for (const [v, want] of [[15, 'crash'], [3, 'ground']]) {
    const p = new Player('ski');
    p.placeAt(tree.x, tree.z - 3); p.yaw = 0; p.vel.set(0, 0, v);
    for (let t = 0; t < 1 && p.mode !== 'crash'; t += DT) p.step(DT, none);
    assert.equal(p.mode, want);
  }
});

test('brakes stop you and you stay put sideways on a slope', () => {
  const p = new Player('ski');
  p.placeAt(blue.x(-560), -560); p.yaw = Math.atan(blue.slopeX(-560));
  p.vel.set(0, 0, 20);
  for (let t = 0; t < 8; t += DT) p.step(DT, { ...none, back: true });
  assert.ok(p.speed < 0.3, `speed ${p.speed}`);
  p.yaw += Math.PI / 2; const z = p.pos.z;
  for (let t = 0; t < 4; t += DT) p.step(DT, none);
  console.log(`sideways creep ${(p.pos.z - z).toFixed(2)} m in 4 s`);
  assert.ok(Math.abs(p.pos.z - z) < 2.5);
});
