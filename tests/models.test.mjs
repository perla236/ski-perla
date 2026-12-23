import test from 'node:test';
import assert from 'node:assert/strict';
import { bake, buildParts, crowdPieces, bending } from '../js/figure.js';
import { randomLook } from '../js/profile.js';
import { merge } from '../js/scenery.js';
import { booth, cabin, chair, dragPylon, dragStation, hanger, pylon, station } from '../js/liftmodels.js';
import { shopfront } from '../js/shopfront.js';
import * as THREE from '../vendor/three.module.js';

const finite = (g, name) => { for (const k of ['position', 'normal']) { const a = g.attributes[k]; assert.ok(a.count > 0, name + ' is empty'); for (const v of a.array) if (!Number.isFinite(v)) assert.fail(`${name}: ${k} is not a number`); } };

test('every part of a player is sound, for any look', () => {
  for (let i = 0; i < 24; i++) {
    const P = buildParts(i % 2 ? 'ski' : 'board', randomLook(), 2, true);
    for (const k in P) if (P[k].children.length) finite(bake(P[k]), k);
    const bone = () => new THREE.Group(), m = bending(P.armL, [bone(), bone(), bone()], 0.15, { at: [0.2, 0.19], soft: 0.09, much: 0.85, lean: -0.04 }), w = m.geometry.attributes.skinWeight;
    for (let j = 0; j < w.count; j++) assert.ok(Math.abs(w.getX(j) + w.getY(j) + w.getZ(j) + w.getW(j) - 1) < 1e-4);
  }
});
test('crowd pieces are sound at every level', () => {
  for (const level of [0, 1, 2]) { const c = crowdPieces({ ...randomLook(), hood: 'up' }, level); for (const sex of ['man', 'woman']) { finite(bake(c.torso('plain', sex)), 'torso'); finite(bake(c.face('grin', sex)), 'face'); finite(bake(c.pelvis(sex)), 'pelvis'); } finite(bake(c.eyewear('goggles', 'helmet')), 'goggles'); }
});
test('lifts and shop fronts are sound', () => {
  finite(merge(pylon(9, 2)), 'pylon'); finite(merge(chair()), 'chair'); const c = cabin(); finite(merge(c.solid), 'cabin'); finite(c.panes, 'panes');
  for (const d of [1, -1]) { const s = station(d, d > 0); finite(merge(s.solid), 'station'); finite(merge(s.glass), 'lamps'); }
  finite(merge(booth({ x: 3 }).solid), 'booth'); finite(merge(dragPylon(5.2, 1)), 'drag pylon'); for (const d of [1, -1]) finite(merge(dragStation(d).solid), 'drag station');
  for (const k of ['tbar', 'plate']) for (const [name, p] of Object.entries(hanger(k))) finite(merge(p), k + name);
  for (const sign of ['SKI & BOARD SHOP', 'PEKARA', 'AMBULANTA', 'PIZZERIA']) for (const w of [14, 24]) { const f = shopfront({ w, d: 12, sign }); finite(merge(f.solid), sign); finite(merge(f.glow), sign); }
});
