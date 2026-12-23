import test from 'node:test';
import assert from 'node:assert/strict';
import { DAY, hourAt, hourText, kindOf, secondsTo, skyAt, weatherAt } from '../js/sky.js';
import { toRadar } from '../js/radar.js';
import { STATIONS, notesAt, songOf, stepTime } from '../js/radio.js';
import { floods } from '../js/places.js';
import { lifts } from '../js/lifts.js';
import { combedDist, runs } from '../js/world.js';

const flat = (s) => Object.values(s).flat().filter((v) => typeof v === 'number');
test('the day runs without jumps, three quarters of it in daylight', () => {
  let light = 0;
  for (let t = 0; t < DAY * 2; t += 1) { const step = (hourAt(t + 1) - hourAt(t) + 24) % 24; assert.ok(step > 0 && step < 0.05); if (hourAt(t) >= 6 && hourAt(t) < 20) light++; }
  assert.ok(Math.abs(light / (DAY * 2) - 0.75) < 0.01); assert.equal(hourText(9.5), '09:30');
  for (let t = 1.7e9; t < 1.7e9 + DAY; t += 97) { const h = (hourAt(t) + 3) % 24, got = hourAt(t + secondsTo(t, 3)); assert.ok(Math.abs(h - got) < 1e-3 || Math.abs(h - got) > 23.99, `${h} ${got}`); }
});
test('light and weather change smoothly and stay sane', () => {
  let before = null, up; const t0 = 1.7e9 - (1.7e9 % 240);
  for (let t = t0; t < t0 + DAY * 3; t += 0.5) {
    const s = skyAt(hourAt(t), weatherAt(t)); if (!s.sunUp) s.sunDir = [0, 0, 0]; // below the horizon nobody sees it
    const v = flat(s);
    assert.ok(v.every(Number.isFinite)); for (const c of [s.top, s.middle, s.horizon, s.above]) assert.ok(c.every((x) => x >= 0 && x <= 1.001));
    if (before && s.sunUp === up) v.forEach((x, i) => assert.ok(Math.abs(x - before[i]) < 0.09, `jump ${before[i]} -> ${x} at ${hourAt(t).toFixed(2)}`)); before = v; up = s.sunUp;
  }
  const noon = skyAt(12, weatherAt(0, 'sun')), night = skyAt(0, weatherAt(0, 'sun')), fog = skyAt(12, weatherAt(0, 'fog'));
  assert.ok(noon.night === 0 && night.night === 1 && night.moonLight > 0.5 && night.sunLight === 0 && fog.density > noon.density * 4);
});
test('weather is the same for everyone and mostly fine', () => {
  const n = { sun: 0, fog: 0, snow: 0 }; for (let i = 7083333; i < 7083333 + 3000; i++) n[kindOf(i)]++;
  console.log('weather', JSON.stringify(n)); assert.ok(n.sun > 1500 && n.fog > 350 && n.snow > 500); assert.deepEqual(weatherAt(1.7e9), weatherAt(1.7e9));
});
test('radar: ahead is up, right is right', () => {
  for (const yaw of [0, 0.7, 2, -2.5]) {
    const ahead = toRadar(Math.sin(yaw) * 10, Math.cos(yaw) * 10, yaw, 1); assert.ok(Math.abs(ahead.x) < 1e-9 && Math.abs(ahead.y + 10) < 1e-9);
    const right = toRadar(-Math.cos(yaw) * 10, Math.sin(yaw) * 10, yaw, 1); assert.ok(Math.abs(right.x - 10) < 1e-9 && Math.abs(right.y) < 1e-9);
  }
});
test('floodlights stand beside the runs, clear of lifts', () => {
  console.log('floodlights', floods.length); assert.ok(floods.length > 100);
  for (const f of floods) { assert.ok(combedDist(f.x, f.z) >= 1.8); for (const l of lifts) for (const p of [...l.pylons.filter((p) => !p.station), l.a, l.b, l.load, l.exit]) assert.ok(Math.hypot(p.x - f.x, p.z - f.z) > 0.9, `${l.name} ${f.x | 0},${f.z | 0}`); }
  for (const r of runs) assert.ok(floods.some((f) => f.run === r), r.id);
});
test('every station plays: in key, repeatable, not too many notes at once', () => {
  STATIONS.forEach((st, k) => {
    const first = Math.floor(1.7e9 / stepTime(k)), kinds = new Set(); let most = 0;
    for (let i = first; i < first + 900; i++) {
      const notes = notesAt(k, i); assert.deepEqual(notes, notesAt(k, i)); most = Math.max(most, notes.length); const { root, scale } = songOf(k, Math.floor(i / 768));
      for (const [inst, f, len, loud] of notes) { kinds.add(inst); assert.ok(len > 0 && len < 4 && loud > 0 && loud <= 1); if (f) { const n = Math.round(69 + 12 * Math.log2(f / 440)); assert.ok(f > 25 && f < 3000 && scale.includes((((n - root) % 12) + 12) % 12), `${st.name} ${inst} ${f}`); } }
    }
    assert.ok(kinds.size >= 5 && most <= 11, `${st.name} ${most} ${[...kinds]}`);
  });
});
