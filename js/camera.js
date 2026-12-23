// Chase camera: follows travel, not the spin of the rider. The mouse orbits it.
import { PerspectiveCamera, Vector3 } from '../vendor/three.module.js';
import { surfaceHeight, contact, clamp } from './world.js';
import { wrapAngle } from './physics.js';
import { TUNE } from './config.js';
import { cameraInside } from './rooms.js';
import { wave } from './drink.js';

export class ChaseCamera {
  constructor() {
    this.cam = new PerspectiveCamera(62, 1, 0.2, 5000);
    this.yaw = 0; this.pitch = 0; this.offYaw = 0; this.offPitch = 0;
    this.zoom = 1; this.idle = 9; this.shake = 0; this.time = 0; this.drunk = 0; // 0..1, from swayOf()
    this.look = new Vector3();
  }

  /** Portrait: at angle a around the rider, who stands `side` (-1..1) of the way to the right edge. */
  pose(at, a, far, height, side) {
    const { cam } = this;
    if (cam.fov !== 50) { cam.fov = 50; cam.updateProjectionMatrix(); }
    const s = side * far * 0.466 * cam.aspect;
    cam.position.set(at.x - Math.sin(a) * far + Math.cos(a) * s, at.y + height + 0.25, at.z - Math.cos(a) * far - Math.sin(a) * s);
    if (this.room) cameraInside(this.room, at, cam.position);
    this.look.set(at.x + Math.cos(a) * s, at.y + height, at.z - Math.sin(a) * s); cam.lookAt(this.look);
  }

  mouse(dx, dy) {
    this.offYaw = wrapAngle(this.offYaw - dx * 0.0026);
    this.offPitch = clamp(this.offPitch + dy * 0.002, -0.5, 0.9);
    this.idle = 0;
  }

  /** Keeps the current view but forgets the mouse timer, for changes of movement mode. */
  settle() { this.idle = 9; this.offPitch = 0; }

  snap(yaw) { this.yaw = yaw; this.pitch = 0; this.offYaw = this.offPitch = 0; }

  /** mode: 'ride' | 'walk' | 'lift' | 'crash' | 'sled' | 'heli' */
  update(dt, at, vel, heading, mode) {
    const craft = mode === 'sled' || mode === 'heli', hs = Math.hypot(vel.x, vel.z), speed = vel.length(), ease = (r) => 1 - Math.exp(-r * dt);
    this.time += dt; this.idle += dt;
    if (mode === 'walk') {
      // On foot the mouse owns the view; it only drifts behind you on longer walks.
      this.yaw = wrapAngle(this.yaw + this.offYaw); this.offYaw = 0;
      const turn = wrapAngle(heading - this.yaw);
      if (this.idle > 1.5 && hs > 1 && Math.abs(turn) < 2.2) this.yaw += turn * ease(0.9);
    } else if (mode === 'lift') this.yaw += wrapAngle(heading - this.yaw) * ease(2);
    else if (craft) this.yaw += wrapAngle(heading - this.yaw) * ease(mode === 'heli' ? 2.6 : 5);
    else if (mode === 'ride') {
      const want = hs > 2.5 ? Math.atan2(vel.x, vel.z) : heading;
      this.yaw += wrapAngle(want - this.yaw) * ease(hs > 2.5 ? 5 : 2.5);
    }
    this.pitch += ((mode === 'walk' || mode === 'lift' || mode === 'heli' ? -0.06 : clamp(Math.atan2(-vel.y, Math.max(hs, 4)), -0.25, 0.7)) - this.pitch) * ease(3);
    if (this.idle > 1.3 && speed > 3 && (mode === 'ride' || craft)) { this.offYaw *= 1 - ease(2.5); this.offPitch *= 1 - ease(2.5); }

    const fast = clamp(speed / 38, 0, 1), dist = ((mode === 'walk' ? 4.1 : mode === 'lift' ? 6.5 : mode === 'sled' ? 6.4 : mode === 'heli' ? 13 : 4.9) + fast * 1.7) * TUNE.camera * this.zoom;
    const lift = mode === 'heli' ? 2.2 : 1.1, a = this.yaw + this.offYaw, e = clamp(this.pitch * 0.85 + 0.27 + this.offPitch, -0.3, 1.35);
    const c = this.cam.position.set(at.x - Math.sin(a) * Math.cos(e) * dist, at.y + lift + Math.sin(e) * dist, at.z - Math.cos(a) * Math.cos(e) * dist);
    if (this.room) cameraInside(this.room, at, c); else c.y = Math.max(c.y, surfaceHeight(c.x, c.z) + 0.7);
    // Standing among trees: move in rather than stare at branches.
    const full = dist / this.zoom, tx = at.x - Math.sin(a) * Math.cos(e) * full, tz = at.z - Math.cos(a) * Math.cos(e) * full;
    const blocked = !this.room && mode !== 'lift' && !craft && speed < 8 && contact(tx, c.y, tz, 1.6);
    this.zoom += ((blocked ? 0.5 : 1) - this.zoom) * ease(4);
    // Never let a wall come between the camera and the player.
    for (let i = 1; i <= 8 && !this.room && mode !== 'lift' && mode !== 'heli'; i++) {
      const k = i / 8, x = at.x + (c.x - at.x) * k, y = at.y + 1.1 + (c.y - at.y - 1.1) * k, z = at.z + (c.z - at.z) * k;
      if (!contact(x, y, z, 0.25, true)) continue;
      c.set(at.x + (c.x - at.x) * (k - 0.125), at.y + 1.1 + (c.y - at.y - 1.1) * (k - 0.125) + 0.2, at.z + (c.z - at.z) * (k - 0.125));
      break;
    }
    this.look.set(at.x + Math.sin(a) * 2, at.y + 1.25 - Math.sin(this.pitch) * 1.6, at.z + Math.cos(a) * 2);

    this.shake *= Math.exp(-7 * dt);
    const s = this.shake + (fast > 0.7 ? (fast - 0.7) * 0.05 : 0);
    c.x += Math.sin(this.time * 71) * s * 0.5; c.y += Math.sin(this.time * 89) * s;
    this.cam.lookAt(this.look);
    const w = this.drunk;
    if (w > 0.01) { this.cam.rotateZ(wave(this.time) * 0.3 * w); this.cam.rotateY(wave(this.time * 0.8, 2) * 0.16 * w); this.cam.rotateX(wave(this.time * 0.9, 4) * 0.09 * w); }
    const fov = 62 + 27 * fast * fast ** 0.3 + wave(this.time * 1.1, 5) * 9 * w;
    this.cam.fov += (fov - this.cam.fov) * ease(4);
    this.cam.updateProjectionMatrix();
  }
}
