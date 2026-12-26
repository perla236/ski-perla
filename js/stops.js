// Rings in front of shops, huts and the clinic.
import * as THREE from '../vendor/three.module.js';
import { stops as doors } from './places.js';
import { stands } from './craft.js';
import { helps } from './firstaid.js';
import { plots } from './homes.js';
import { pubPlots } from './pubs.js';
import { STRIPS } from './world.js';
import './parks.js';
const stops = [...doors, ...stands, ...helps, ...plots.map((p) => ({ ...p.door, kind: 'home' })), ...pubPlots.map((p) => ({ ...p.door, kind: 'pub' })), ...STRIPS.flatMap((q) => [{ ...q.gate, kind: 'park' }, { ...q.end, kind: 'park' }])];

const COLOR = { shop: 0x19e0ff, food: 0xff9d2e, clinic: 0xff4b4b, rent: 0xb06bff, rescue: 0xffffff, home: 0x7dff6b, pub: 0xffb03a, park: 0xff4f9a };
export class StopView {
  constructor(scene) {
    const ring = new THREE.CylinderGeometry(1.5, 1.5, 0.9, 20, 1, true), mats = Object.fromEntries(Object.entries(COLOR).map(([k, color]) => [k, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false })]));
    this.rings = stops.map((s) => { const m = new THREE.Mesh(ring, mats[s.kind]); m.position.set(s.x, s.y + 0.35, s.z); m.visible = false; scene.add(m); return m; });
    this.time = 0;
  }
  update(dt, cam, show) {
    this.time += dt;
    const size = 1 + Math.sin(this.time * 3) * 0.06;
    for (const m of this.rings) { m.visible = show && Math.hypot(m.position.x - cam.x, m.position.z - cam.z) < 260; m.scale.set(size, 1, size); }
  }
}
