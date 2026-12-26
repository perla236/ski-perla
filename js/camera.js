// Chase camera: follows travel, not the spin of the rider. The mouse orbits it.
import { PerspectiveCamera, Vector3 } from '../vendor/three.module.js';
import { surfaceHeight, contact, clamp } from './world.js';
import { wrapAngle } from './physics.js';
import { TUNE } from './config.js';
import { deckTop } from './fly.js';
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

  /** A view somebody else worked out: { x, y, z, to, yaw, fov }; rate: how fast it follows; roll: leaning over. */
  film(dt, o) {
    const { cam } = this, kind = o.alone ? 2 : o.rate ? 3 : 1, m = this.filming === kind ? (o.rate === Infinity ? 1 : 1 - Math.exp(-(o.rate || (o.alone ? 14 : 7)) * dt)) : 1; this.filming = kind; cam.position.set(cam.position.x + (o.x - cam.position.x) * m, cam.position.y + (o.y - cam.position.y) * m, cam.position.z + (o.z - cam.position.z) * m); this.look.set(this.look.x + (o.to.x - this.look.x) * m, this.look.y + (o.to.y - this.look.y) * m, this.look.z + (o.to.z - this.look.z) * m);
    if (o.shake > 0) cam.position.y += (Math.random() - 0.5) * o.shake; this.yaw = o.yaw; this.pitch = this.offYaw = this.offPitch = 0; if (cam.fov !== o.fov) cam.fov = o.fov; cam.updateProjectionMatrix(); cam.lookAt(this.look); if (o.roll) cam.rotateZ(o.roll);
  }

  /** Keeps the current view but forgets the mouse timer, for changes of movement mode. */
  settle() { this.idle = 9; this.offPitch = 0; }

  snap(yaw) { this.yaw = yaw; this.pitch = 0; this.offYaw = this.offPitch = 0; }

  /** mode: 'ride' | 'walk' | 'lift' | 'crash' | 'sled' | 'heli' | 'fall' | 'chute' | 'wing' */
  update(dt, at, vel, heading, mode) {
    if (this.filming) { this.filming = 0; this.cam.fov = 62; this.yaw = heading; }
    const under = mode === 'chute' || mode === 'wing', craft = mode === 'sled' || mode === 'cat' || mode === 'heli' || under || mode === 'fall', hs = Math.hypot(vel.x, vel.z), speed = vel.length(), ease = (r) => 1 - Math.exp(-r * dt);
    this.time += dt; this.idle += dt;
    if (mode === 'walk') {
      // On foot the mouse owns the view; it only drifts behind you on longer walks.
      this.yaw = wrapAngle(this.yaw + this.offYaw); this.offYaw = 0;
      const turn = wrapAngle(heading - this.yaw);
      if (this.idle > 1.5 && hs > 1 && Math.abs(turn) < 2.2) this.yaw += turn * ease(0.9);
    } else if (mode === 'lift') this.yaw += wrapAngle(heading - this.yaw) * ease(2);
    else if (craft) this.yaw += wrapAngle(heading - this.yaw) * ease(mode === 'heli' || mode === 'chute' || mode === 'cat' ? 2.6 : mode === 'wing' ? 3.6 : 5);
    else if (mode === 'ride') {
      const want = hs > 2.5 ? Math.atan2(vel.x, vel.z) : heading;
      this.yaw += wrapAngle(want - this.yaw) * ease(hs > 2.5 ? 5 : 2.5);
    }
    this.pitch += ((mode === 'walk' || mode === 'lift' || mode === 'heli' ? -0.06 : mode === 'fall' ? 0.62 : under ? clamp(Math.atan2(-vel.y, Math.max(hs, 6)) * 0.55 - 0.06, -0.2, 0.32) : clamp(Math.atan2(-vel.y, Math.max(hs, 4)), -0.25, 0.7)) - this.pitch) * ease(3);
    if (this.idle > 1.3 && speed > 3 && (mode === 'ride' || craft)) { this.offYaw *= 1 - ease(2.5); this.offPitch *= 1 - ease(2.5); }

    const fast = clamp(speed / 38, 0, 1), dist = ((mode === 'walk' ? 4.1 : mode === 'lift' ? 6.5 : mode === 'sled' ? 6.4 : mode === 'heli' ? 13 : mode === 'cat' ? 10.5 : mode === 'chute' ? 11.5 : mode === 'wing' ? 9.2 : mode === 'fall' ? 6.4 : 4.9) + fast * 1.7) * TUNE.camera * this.zoom;
    const lift = mode === 'heli' || mode === 'cat' ? 2.2 : under ? 2 : 1.1, a = this.yaw + this.offYaw, e = clamp(this.pitch * 0.85 + 0.27 + this.offPitch, -0.3, 1.35);
    const c = this.cam.position.set(at.x - Math.sin(a) * Math.cos(e) * dist, at.y + lift + Math.sin(e) * dist, at.z - Math.cos(a) * Math.cos(e) * dist);
    if (this.room) cameraInside(this.room, at, c); else c.y = Math.max(c.y, surfaceHeight(c.x, c.z) + 0.7, deckTop(c.x, c.z) + 0.9);
    // Standing among trees: move in rather than stare at branches.
    const full = dist / this.zoom, tx = at.x - Math.sin(a) * Math.cos(e) * full, tz = at.z - Math.cos(a) * Math.cos(e) * full;
    const blocked = !this.room && mode !== 'lift' && !craft && speed < 8 && contact(tx, c.y, tz, 1.6);
    this.zoom += ((blocked ? 0.5 : 1) - this.zoom) * ease(4);
    // Never let a wall come between the camera and the player.
    for (let i = 1; i <= 8 && !this.room && mode !== 'lift' && mode !== 'heli' && !under; i++) {
      const k = i / 8, x = at.x + (c.x - at.x) * k, y = at.y + 1.1 + (c.y - at.y - 1.1) * k, z = at.z + (c.z - at.z) * k;
      if (!contact(x, y, z, 0.25, true)) continue;
      c.set(at.x + (c.x - at.x) * (k - 0.125), at.y + 1.1 + (c.y - at.y - 1.1) * (k - 0.125) + 0.2, at.z + (c.z - at.z) * (k - 0.125));
      break;
    }
    this.look.set(at.x + Math.sin(a) * 2, at.y + 1.25 + (this.raised = (this.raised || 0) + ((mode === 'chute' ? 2.5 : mode === 'wing' ? 1.7 : 0) - (this.raised || 0)) * ease(3)) - Math.sin(this.pitch) * 1.6, at.z + Math.cos(a) * 2);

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
