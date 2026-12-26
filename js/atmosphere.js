// Draws the sky from sky.js: lights, fog, sun, moon, stars, lamps and falling snow.
import * as THREE from '../vendor/three.module.js';
import { getTerrainHeight, mulberry32, clamp } from './world.js';
import { floods, lamps } from './places.js';
import { ICE, LIGHTS } from './lakepark.js';
import { BOB_LAMPS } from './bobview.js';
import { lifts } from './lifts.js';
import { hourAt, mix, skyAt, weatherAt } from './sky.js';
import { addCullable, view } from './scenery.js';
import { U } from './surfaces.js';
import { glows } from './winter.js';
import { garages, local } from './groom.js';

const FLAKES = 1500, BOX = 36, MOON = new THREE.Vector3(-0.45, 0.75, -0.5).normalize(), CELL = 200;
const set = (color, [r, g, b]) => color.setRGB(r, g, b, THREE.SRGBColorSpace);
function dot(inner) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), grad = g.createRadialGradient(32, 32, 1, 32, 32, 32);
  grad.addColorStop(0, '#fff'); if (inner < 0.5) { grad.addColorStop(inner, 'rgba(255,255,255,.6)'); grad.addColorStop(0.3, 'rgba(255,255,255,.2)'); grad.addColorStop(0.6, 'rgba(255,255,255,.04)'); } else grad.addColorStop(inner, 'rgba(255,255,255,.8)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
const cloud = (list) => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(list, 3));

export class Atmosphere {
  constructor(scene, scenery) {
    Object.assign(this, { scene, scenery }); this.shift = 0; this.forced = null; this.wait = 0; this.wind = new THREE.Vector3();
    this.mirrors = true; const soft = dot(0.12), disc = dot(0.75), rnd = mulberry32(41);
    const sprite = (map, size) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, fog: false, transparent: true, depthWrite: false })); s.scale.setScalar(size); s.renderOrder = 3; scene.add(s); return s; };
    this.sun = sprite(disc, 300); this.halo = sprite(soft, 1500); this.halo.material.blending = THREE.AdditiveBlending; this.moon = sprite(disc, 210);
    const stars = [];
    for (let i = 0; i < 500; i++) { const a = rnd() * Math.PI * 2, y = 0.08 + rnd() * 0.9, r = Math.sqrt(1 - Math.min(1, y * y)); stars.push(Math.cos(a) * r * 3500, y * 3500, Math.sin(a) * r * 3500); }
    this.stars = new THREE.Points(cloud(stars), new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, fog: false, transparent: true, depthWrite: false }));
    this.stars.renderOrder = 3; this.stars.frustumCulled = false;
    this.flakes = new Float32Array(FLAKES * 3); this.home = Float32Array.from({ length: FLAKES * 3 }, () => rnd() * BOX);
    this.snow = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(this.flakes, 3)), new THREE.PointsMaterial({ map: soft, size: 0.23, transparent: true, depthWrite: false }));
    this.snow.frustumCulled = false;
    this.buildLamps(soft);
    this.near = new THREE.PointLight(0xffdfa8, 0, 42, 1.3); // the one real lamp: whichever is closest
    scene.add(this.stars, this.snow, this.near);
  }

  /** Pools of light on the snow and a glow at every lamp. One real light each would be far too slow. */
  buildLamps(soft) {
    this.heads = [...floods.map((f) => ({ x: f.x, y: f.y + 8, z: f.z, px: f.px, pz: f.pz, r: 17 })), ...lamps.map((l) => ({ x: l.x, y: l.y + 4.7, z: l.z, px: l.x, pz: l.z, r: 9 })), ...glows, ...LIGHTS.map((l) => ({ x: l.x, y: ICE + l.h, z: l.z, px: l.px, pz: l.pz, r: l.r })), ...BOB_LAMPS.map((l) => ({ x: l.x, y: l.y, z: l.z, px: l.px, pz: l.pz, r: 11 })), ...garages.map((g) => { const l = local(g, -2.6, 6), p = local(g, -2.6, 9.5); return { x: l.x, y: g.y + 5, z: l.z, px: p.x, pz: p.z, r: 13 }; })];
    this.pool = new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    const squares = new Map(), RINGS = 5, SIDES = 14;
    for (const h of this.heads) {
      const k = Math.floor(h.px / CELL) + ',' + Math.floor(h.pz / CELL);
      if (!squares.has(k)) squares.set(k, { x: (Math.floor(h.px / CELL) + 0.5) * CELL, z: (Math.floor(h.pz / CELL) + 0.5) * CELL, pos: [], col: [], idx: [] });
      const q = squares.get(k), first = q.pos.length / 3;
      for (let i = 0; i <= RINGS; i++) for (let j = 0; j < SIDES; j++) {
        const r = (h.r * i) / RINGS, a = (j / SIDES) * Math.PI * 2, x = h.px + Math.cos(a) * r, z = h.pz + Math.sin(a) * r, b = (1 - i / RINGS) ** 1.4;
        q.pos.push(x, getTerrainHeight(x, z) + 0.14, z); q.col.push(0.3 * b, 0.215 * b, 0.1 * b);
        if (i < RINGS) { const n = (j + 1) % SIDES, p = first + i * SIDES; q.idx.push(p + j, p + n, p + SIDES + j, p + n, p + SIDES + n, p + SIDES + j); }
      }
    }
    for (const q of squares.values()) {
      const g = cloud(q.pos); g.setAttribute('color', new THREE.Float32BufferAttribute(q.col, 3)); g.setIndex(q.idx);
      const m = new THREE.Mesh(g, this.pool); m.renderOrder = 1; addCullable(this.scene, m, q.x, q.z, 470);
    }
    const spots = this.heads.flatMap((h) => [h.x, h.y, h.z]);
    for (const l of lifts) for (const p of l.pylons) if (!p.station) spots.push(p.x, p.y + 0.9, p.z);
    this.glow = new THREE.Points(cloud(spots), new THREE.PointsMaterial({ map: soft, size: 5, color: 0xffd890, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
    this.glow.frustumCulled = false; this.scene.add(this.glow);
  }

  /** Fixed clear hour for the menu and for looking at clothes; null goes back to the real time. */
  hold(hour) { if (this.pose !== hour) { this.pose = hour; this.wait = 0; } }

  /** For trying things out: another weather or hour on this computer only. */
  nextWeather() { const list = [null, 'sun', 'fog', 'snow']; this.forced = list[(list.indexOf(this.forced) + 1) % 4]; this.wait = 0; return this.forced; }

  update(dt, now, at, cam, effects) {
    now += this.shift;
    if ((this.wait -= dt) <= 0) {
      this.wait = 0.2; this.hour = this.pose ?? hourAt(now); this.weather = weatherAt(now, this.pose == null ? this.forced : 'sun');
      this.paint(this.state = skyAt(this.hour, this.weather), effects); this.pickLamp(at);
    }
    const sunny = this.state.sunLight > 0 ? clamp((this.hour - 11) / 3, 0, 1) * clamp((17 - this.hour) / 2, 0, 1) * (1 - this.state.cloud) : 0; effects?.weather(dt, now, this.weather.snow, sunny); this.air = effects?.wind;
    U.uTime.value = now % 7200; this.reflect(now);
    const s = this.state, { sun, stars, halo, moon, near } = this, dir = this.scenery.lightDir;
    sun.position.copy(cam).addScaledVector(this.sunDir, 3400); halo.position.copy(sun.position); moon.position.copy(cam).addScaledVector(MOON, 3400); stars.position.copy(cam);
    dir.copy(s.sunLight > 0 ? this.lightDir : MOON).multiplyScalar(150);
    // Work lights of the groomer I drive go with it.
    if (this.carry) { near.position.copy(this.carry); near.intensity += clamp(60 * s.night - near.intensity, -160 * dt, 160 * dt); this.fall(dt, cam); return; }
    // Fade out, move to the closest lamp, fade in.
    const same = this.lamp && near.position.x === this.lamp.x && near.position.z === this.lamp.z, want = same ? 22 * s.night * (this.lamp.k ?? 1) : 0;
    near.intensity += clamp(want - near.intensity, -160 * dt, 160 * dt);
    if (!same && near.intensity < 1 && this.lamp) near.position.set(this.lamp.x, this.lamp.y, this.lamp.z);
    this.fall(dt, cam);
  }

  paint(s, effects) {
    const { scene, scenery } = this, { sun, hemi, sky, peaks } = scenery;
    set(scene.fog.color, s.horizon); scene.background.copy(scene.fog.color); scene.fog.density = s.density - 0.0013 * (1 - 1 / view.reach); U.uHaze.value.copy(scene.fog.color); U.uNight.value = s.night; U.uSunLight.value = s.sunLight > 0 ? s.sunLight / 2.3 : s.moonLight * 0.5;
    set(hemi.color, s.above); set(hemi.groundColor, s.above.map((v) => v * 0.9)); hemi.intensity = s.aboveLight * (0.68 + 0.32 * Math.max(s.cloud, s.night)); // clear air: dark blue shadows, strong sun
    this.sunDir = (this.sunDir || new THREE.Vector3()).set(...s.sunDir).normalize();
    // Light never comes in flatter than this, or shadows would run across the whole slope.
    this.lightDir = (this.lightDir || new THREE.Vector3()).copy(this.sunDir); this.lightDir.y = Math.max(0.3, this.lightDir.y); this.lightDir.normalize();
    if (s.sunLight > 0) { set(sun.color, mix(s.sunColor, [1, 1, 1], 0.3)); sun.intensity = s.sunLight * 1.38; } else { sun.color.setHex(0x9db8ff); sun.intensity = s.moonLight; }
    peaks.material.opacity = 1 - Math.min(1, s.cloud * 1.3); peaks.visible = peaks.material.opacity > 0.01;
    this.paintSky(sky, s);
    const clear = 1 - s.cloud;
    set(this.sun.material.color, s.sunColor); this.sun.material.opacity = clear; this.sun.visible = s.sunUp && clear > 0.02;
    set(this.halo.material.color, s.sunColor); this.halo.material.opacity = 0.2 * clear; this.halo.visible = this.sun.visible;
    this.moon.material.color.setHex(0xe8eeff); this.moon.material.opacity = s.night * clear; this.moon.visible = this.moon.material.opacity > 0.02;
    this.stars.material.opacity = s.night * clear; this.stars.visible = this.moon.visible;
    this.glow.visible = s.lamps > 0.02; this.pool.visible = s.lamps > 0.02 && s.night > 0.004;
    this.pool.color.setScalar(s.night * (1 - 0.5 * s.cloud)); this.glow.material.opacity = s.lamps * (1 - 0.45 * this.weather.fog);
    const bright = s.level * 0.85 + 0.15;
    effects?.tint(bright); this.snow.material.color.setScalar(0.4 + 0.6 * bright);
  }

  paintSky(sky, s) {
    const u = sky.material.uniforms, d = this.sunDir;
    set(u.uLow.value, s.horizon); set(u.uMiddle.value, s.middle); set(u.uTop.value, s.top); set(u.uGlow.value, s.sunColor); u.uTrueSun.value.copy(d); u.uCloud.value = s.cloud;
    u.uWarm.value = s.sunUp ? (1 - s.cloud) * clamp(1.15 - d.y * 1.6, 0, 1) : 0;
  }
  /** Now and then a small picture of the sky for reflections in goggles, windows, paint and ice. */
  reflect(now) {
    if (!this.renderer || !this.mirrors) { this.scene.environment = null; return; }
    const s = this.state, mark = [Math.floor(this.hour * 3), Math.round(s.cloud * 4)].join(); if (mark === this.mark) return; this.mark = mark;
    if (!this.dome) { this.dome = new THREE.Scene(); const m = new THREE.Mesh(new THREE.SphereGeometry(40, 24, 16), this.scenery.sky.material), g = new THREE.Mesh(new THREE.CircleGeometry(39, 24).rotateX(-Math.PI / 2).translate(0, -3, 0), new THREE.MeshBasicMaterial()); this.dome.add(m, g); this.floor = g.material; this.maker = new THREE.PMREMGenerator(this.renderer); }
    set(this.floor.color, s.horizon); this.floor.color.multiplyScalar(0.9);
    const old = this.kept; this.kept = this.maker.fromScene(this.dome, 0, 0.1, 100); this.scene.environment = this.kept.texture; this.scene.environmentIntensity = 0.85; old?.dispose();
  }

  pickLamp(at) {
    let best = 45; this.lamp = null;
    for (const list of [this.heads, this.more || []]) for (const h of list) { const d = Math.hypot(h.px - at.x, h.pz - at.z); if (d < best) { best = d; this.lamp = h; } }
  }

  /** Flakes live in a box that wraps around the camera. */
  fall(dt, cam) {
    const amount = this.weather.snow;
    this.snow.visible = amount > 0.02;
    if (!this.snow.visible) return;
    this.snow.material.opacity = 0.9 * amount;
    const w = this.air || { x: 3.4, z: 1.6 }; this.wind.x += w.x * 0.8 * dt; this.wind.y -= 3.6 * dt; this.wind.z += w.z * 0.8 * dt;
    const o = [this.wind.x - cam.x, this.wind.y - cam.y, this.wind.z - cam.z], c = [cam.x, cam.y, cam.z];
    for (let i = 0; i < this.flakes.length; i++) { const a = i % 3, v = (this.home[i] + o[a]) % BOX; this.flakes[i] = c[a] + (v < 0 ? v + BOX : v) - BOX / 2; }
    this.snow.geometry.attributes.position.needsUpdate = true;
  }
}
