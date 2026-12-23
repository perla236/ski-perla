// One whole mass race with all bots and a careful player. Called by mass1..4.test.mjs, so they run side by side.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Player, wrapAngle } from '../js/physics.js';
import { massCourses, wayOf, nearest, MassRace, playerSpot } from '../js/mass.js';
import { BotPack, equip } from '../js/bots.js';
import { stepSled } from '../js/craft.js';
import { DT, none } from './helpers.mjs';

import { mulberry32 } from '../js/world.js';
Math.random = mulberry32(7); // the same race every time; it was tried with several others
const far = { pos: { x: 9e3, y: 0, z: 9e3 }, vel: { x: 0, y: 0, z: 0 }, mode: 'ground' }, crowd = { say() {} };
export const race = (c) => test(`${c.name}: bots get down, and so does a careful player`, () => {
  const pack = new BotPack(c, 1000), me = new Player('ski'), race = new MassRace(c, 1000), line = wayOf(c); pack.take(); race.started = true;
  const s = playerSpot(c, 0); me.placeAt(s.x, s.z); me.yaw = s.yaw;
  let falls = 0, mine = 0, backs = 0, i = 0, first = 0, passes = 0, before = 20; const wasDown = new Set(), t0 = performance.now();
  for (let t = 0; t < 330; t += 1 / 60) {
    if (race.done && pack.bots.every((b) => b.time)) break;
    pack.time = t; pack.lead = race.tracker.s; pack.step(1 / 60, crowd, race.done ? far : me);
    for (const b of pack.bots) { if (b.down && !wasDown.has(b)) { wasDown.add(b); falls++; } else if (!b.down) wasDown.delete(b); assert.ok(Number.isFinite(b.p.pos.x + b.p.pos.y + b.p.pos.z)); }
    if (!race.done) for (let k = 0; k < 2; k++) {
      equip(me, race.gear); const n = nearest(line, me.pos.x, me.pos.z, i - 3, i + 14); i = n.i; const q = line[Math.min(line.length - 1, i + Math.max(1, Math.round(me.speed * 0.75 / 8) + (race.gear === 'foot' ? 0 : 1)))], err = wrapAngle(Math.atan2(q.x - me.pos.x, q.z - me.pos.z) - me.yaw), steer = Math.max(-1, Math.min(1, err * 2.7)), want = race.gear === 'sled' ? 26 : 19;
      if (race.gear === 'foot') me.step(DT, { ...none, fwd: true, run: true, camYaw: me.yaw + err }); else if (me.mode === 'drive') stepSled(me, DT, { steer, fwd: me.speed < want, back: me.speed > want + 3 }); else me.step(DT, { ...none, steer: me.mode === 'air' ? 0 : steer, fwd: me.speed < 5, back: me.speed > want + 2 });
      race.step(DT, me); if (pack.collide(me)) me.crash('');
      for (const e of race.events.splice(0)) if (e.type === 'back') { backs++; me.placeAt(e.gate.x - Math.sin(e.gate.yaw) * 3, e.gate.z - Math.cos(e.gate.yaw) * 3); me.yaw = e.gate.yaw; }
      if (me.mode === 'crash') { mine++; const g = race.gear; me.craft = null; me.onFoot = false; me.placeAt(line[i].x, line[i].z); me.yaw = Math.atan2(line[i + 1].x - line[i].x, line[i + 1].z - line[i].z); race.time += 3; equip(me, g); }
      me.events.length = 0;
    }
    if (!first && pack.bots.some((b) => b.time)) first = t;
    const place = 1 + pack.bots.filter((b) => b.tracker.s > race.tracker.s).length; if (place < before) passes += before - place; before = place;
  }
  const times = pack.bots.map((b) => b.time).filter(Boolean).sort((a, b) => a - b);
  console.log(`${c.id}: ${c.length | 0} m, least ${c.least | 0} s, bots ${times[0]?.toFixed(0)}..${times.at(-1)?.toFixed(0)} s, home ${times.length}/19, falls ${falls}; me ${race.time.toFixed(0)} s, falls ${mine}, back ${backs}, gate ${race.next}/${c.gates.length}, places won ${passes}; ${((performance.now() - t0) / 19800).toFixed(2)} ms per tick; out: ${pack.bots.filter((b) => !b.time).map((b) => `${b.n}@${b.tracker.s | 0} ${b.gear}`).join(' ')}`);
  assert.ok(times.length >= 18 && times[0] > c.least * 1.1, 'bots');
  assert.ok(race.done && backs <= 2, 'player');
});
export { massCourses };
