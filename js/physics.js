// Ride physics. No rendering, so it also runs under Node for tests.
import { Vector3 } from '../vendor/three.module.js';
import { PHYS, STYLES, TUNE, WALK } from './config.js';
import { WORLD, START, PIPE, clamp, surfaceHeight, surfaceNormal, featureAt, contact, offPiste, nearestRun, areaAt, nearCliff } from './world.js';
import { SkiSurfacePhysics } from './snow.js';
import { keepInside } from './rooms.js';
import './places.js'; // registers buildings, cars and lamps as obstacles
import './lifts.js'; // registers pylons

export const wrapAngle = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
const approach = (v, target, step) => (v < target ? Math.min(target, v + step) : Math.max(target, v - step));

const BODY_RADIUS = 0.35;
const LOOSE_TIME = 0.2; // shorter hops than this still count as riding on snow

export const HIT = { tree: 'Udarac u drvo', rock: 'Udarac u stijenu', pylon: 'Udarac u stup', building: 'Udarac u zgradu', car: 'Udarac u auto', bench: 'Udarac u klupu', person: 'Sudar sa skijašem', log: 'Udarac u deblo', logjam: 'Udarac u deblo' };

const f = new Vector3(), l = new Vector3(), n2 = new Vector3(), ahead = new Vector3();

export class Player {
  constructor(style = 'ski') {
    this.style = style;
    this.pos = new Vector3();
    this.prev = new Vector3();
    this.vel = new Vector3();
    this.normal = new Vector3(0, 1, 0);
    this.up = new Vector3(0, 1, 0);
    this.events = []; this.hold = 1; this.before = 0;
    this.onFoot = false; this.snow = new SkiSurfacePhysics();
    this.respawn();
  }

  get cfg() { return this.tuned?.[this.style] || STYLES[this.style]; }
  /** Bonuses of gear and food in percent; tired (0..1) weakens the jump. All zero is the plain ride. */
  equip({ speed = 0, turn = 0, pop = 0, hold = 0 } = {}, tired = 0) {
    const s = 1 + speed / 100, t = 1 + turn / 100, j = (1 + pop / 100) * (1 - 0.3 * tired);
    this.hold = 1 + hold / 100;
    this.tuned = Object.fromEntries(Object.entries(STYLES).map(([k, c]) => [k, { ...c, dragMul: c.dragMul / (s * s), carve: c.carve * t, grip: c.grip * t, response: c.response * t, pop: c.pop * j }]));
  }
  get speed() { return this.vel.length(); }
  get airborne() { return this.mode === 'air' && this.airTime > LOOSE_TIME; }
  /** Riding backwards. */
  get fakie() {
    return Math.hypot(this.vel.x, this.vel.z) > 2 &&
      this.vel.x * Math.sin(this.yaw) + this.vel.z * Math.cos(this.yaw) < 0;
  }

  /** Middle of a run at v = z, facing down it, or the summit start when no run is given. */
  respawn(z, run) {
    this.onFoot = false;
    if (!run) { this.placeAt(START.x, START.z); this.yaw = 0; return; }
    const p = run.at(z);
    this.placeAt(p.x, p.z);
    this.yaw = p.yaw;
  }
  backToRun() {
    const { x, z } = this.pos, a = areaAt(x, z), v = clamp(a.v(x, z), a.V[0] - 6, a.finish + 20), p = a.toWorld(a.u(x, z), v);
    this.respawn(v, nearestRun(p.x, p.z, true).run);
  }

  faceDownhill() {
    if (Math.hypot(this.normal.x, this.normal.z) > 0.03) this.yaw = Math.atan2(this.normal.x, this.normal.z);
  }

  /** Clip in or step out. Returns false when moving too fast or in the air. */
  toggleGear() {
    if (!(this.mode === 'ground' || (this.mode === 'walk' && !this.footAir)) || (this.mode === 'ground' && this.speed > 3)) return false;
    const { x, z } = this.pos, yaw = this.yaw;
    this.onFoot = !this.onFoot;
    this.placeAt(x, z);
    this.yaw = yaw;
    return true;
  }

  placeAt(x, z) {
    this.inside = null; this.fly = null;
    this.pos.set(x, surfaceHeight(x, z), z);
    this.prev.copy(this.pos);
    this.vel.set(0, 0, 0);
    surfaceNormal(x, z, this.normal);
    this.up.copy(this.normal);
    this.mode = this.onFoot ? 'walk' : 'ground';
    this.footAir = false; this.feature = null;
    this.steer = 0; this.yawRate = 0;
    this.flip = 0; this.flipRate = 0; this.flipDir = 1;
    this.spinTotal = 0; this.flipTotal = 0;
    this.airTime = 0; this.maxAirHeight = 0;
    this.charge = 0; this.jumpHeld = false; this.popped = false;
    this.skid = 0; this.tuck = false; this.braking = false; this.pushing = false;
    this.flipLock = { fwd: false, back: false };
    this.powder = offPiste(x, z) > 0; this.snow.reset(x, z);
  }

  crash(reason) {
    if (this.mode === 'crash') return;
    this.mode = 'crash';
    this.charge = 0;
    this.events.push({ type: 'crash', reason, speed: Math.max(this.before, this.speed) });
  }

  /** input: { steer: -1..1 (+ is left), fwd, back, jump } and, on foot, { run, camYaw } */
  step(dt, input) {
    this.prev.copy(this.pos); this.before = this.speed;
    if (this.mode === 'crash' || this.mode === 'lift' || this.mode === 'drive' || this.mode === 'fly' || this.mode === 'fall') return; // flying: fly.js
    if (this.mode === 'walk') { this.stepWalk(dt, input); return; }
    this.steer = approach(this.steer, input.steer, this.cfg.response * dt);
    this.updateJump(dt, input);
    if (this.mode === 'ground') this.stepGround(dt, input);
    else this.stepAir(dt, input);
    if (this.mode === 'crash') return;
    this.collide();
    this.keepInWorld();
    // Follow the snow quickly on the ground; line up with the landing gently in the air.
    if (this.mode === 'ground') this.up.lerp(this.normal, 1 - Math.exp(-14 * dt)).normalize();
    else {
      ahead.copy(this.pos).addScaledVector(this.vel, 0.4);
      surfaceNormal(ahead.x, ahead.z, n2);
      this.up.lerp(n2, 1 - Math.exp(-2.5 * dt)).normalize();
    }
  }

  updateJump(dt, input) {
    const canJump = this.mode === 'ground' || (this.airTime < 0.15 && !this.popped);
    if (input.jump) {
      this.charge = Math.min(1, this.charge + dt / PHYS.chargeTime);
    } else {
      if (this.jumpHeld && canJump) {
        const pop = this.cfg.pop * TUNE.jump * (0.45 + 0.55 * this.charge);
        this.vel.addScaledVector(this.normal, pop * 0.4);
        this.vel.y += pop * 0.6;
        this.events.push({ type: 'pop' });
        if (this.mode === 'ground') this.takeOff(input);
        this.popped = true;
      }
      this.charge = 0;
    }
    this.jumpHeld = input.jump;
  }

  takeOff(input) {
    this.mode = 'air';
    this.airTime = 0; this.maxAirHeight = 0;
    this.spinTotal = 0; this.flipTotal = 0;
    this.popped = false;
    // W/S held for tuck/brake must not start a flip; it has to be pressed again.
    this.flipLock.fwd = input.fwd; this.flipLock.back = input.back;
    this.tuck = false; this.braking = false; this.pushing = false; this.skid = 0;
    // Leaving a half-pipe wall: go up and drop back in instead of flying out over the deck.
    const p = this.feature;
    if (p && p.kind === 'pipe') {
      const { w } = p.local(this.pos.x, this.pos.z), s = Math.sign(w);
      const out = (this.vel.x * p.dz - this.vel.z * p.dx) * s;
      if (Math.abs(w) > PIPE.lip - 2 && Math.abs(w) < PIPE.lip + 1.5 && out > 0) {
        this.vel.x -= p.dz * s * (out + 1.2); this.vel.z += p.dx * s * (out + 1.2);
        this.vel.y += out * 0.3;
      }
    }
  }

  turnRate(input, speed) {
    let carve = this.cfg.carve * TUNE.turn;
    if (this.tuck) carve *= 0.45;
    if (input.back) carve *= 1.45;
    return this.steer * Math.min(2.5, carve / Math.max(speed, 1));
  }

  stepGround(dt, input) {
    const { vel, pos, normal: n } = this, cfg = this.cfg;
    const g = PHYS.gravity * TUNE.gravity;

    vel.y -= g * dt;
    let vn = vel.dot(n);
    vel.addScaledVector(n, -vn);
    const speed = vel.length();
    const snow = this.snow.step(dt, this, input, speed, g);
    this.powder = this.snow.now.off > 0;
    if (this.snow.bury >= 1) { this.snow.bury = 0; this.crash('Vrhovi zakopani u puder'); return; }
    this.feature = featureAt(pos.x, pos.z);
    this.braking = input.back;
    this.tuck = input.fwd && !input.back && speed > PHYS.pushMax;
    this.pushing = input.fwd && !input.back && !this.tuck;

    this.yawRate = this.turnRate(input, speed) * snow.carve;
    this.yaw += this.yawRate * dt;

    f.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    f.addScaledVector(n, -f.dot(n)).normalize();
    l.crossVectors(n, f);
    let vf = vel.dot(f), vl = vel.dot(l);

    // Edges cancel sideways motion up to their grip; beyond that you skid.
    this.skid = Math.abs(vl);
    const grip = cfg.grip * TUNE.turn * (input.back ? 0.75 : 1) * snow.grip;
    vl -= clamp(vl * 0.3, -grip * dt, grip * dt);
    if (Math.abs(vl) < 0.03) vl = 0;

    if (snow.push && vf > 0) vf += snow.push;
    if (this.pushing && vf < PHYS.pushMax) vf += PHYS.pushAccel * dt;

    const k = (this.tuck ? PHYS.tuckDrag : PHYS.drag) * cfg.dragMul / (TUNE.speed * TUNE.speed);
    let slow = k * speed * speed + PHYS.friction * g + snow.slow + 0.8 * Math.abs(this.steer);
    if (input.back) slow += PHYS.brake * snow.brake;
    const now = Math.hypot(vf, vl);
    if (now > 0) {
      const s = Math.max(0, now - slow * dt) / now;
      vf *= s; vl *= s;
    }

    const along = Math.hypot(vf, vl);
    vel.set(0, 0, 0).addScaledVector(f, vf).addScaledVector(l, vl).addScaledVector(n, vn);
    pos.addScaledVector(vel, dt);

    // Rails and boxes hold you on their centre line unless you steer or jump off.
    const rail = this.feature && (this.feature.kind === 'rail' || this.feature.kind === 'box') ? this.feature : null;
    if (rail && !input.steer) {
      const { w } = rail.local(pos.x, pos.z), side = vel.x * rail.dz - vel.z * rail.dx;
      const fix = -w * Math.min(1, 8 * dt), damp = side * Math.min(1, 12 * dt);
      pos.x += rail.dz * fix; pos.z -= rail.dx * fix;
      vel.x -= rail.dz * damp; vel.z += rail.dx * damp;
    }
    const h = surfaceHeight(pos.x, pos.z), gap = pos.y - h;
    if (-gap > 0.6) return this.hitWall(along);
    surfaceNormal(pos.x, pos.z, n2);
    vn = vel.dot(n2);
    if (gap > 0.35 || (gap > 0 && vn > PHYS.stick * dt && !(rail && rail.contains(pos.x, pos.z)))) {
      this.takeOff(input);
      return;
    }
    pos.y = h;
    n.copy(n2);
    vel.addScaledVector(n, -vn);
    const len = vel.length();
    if (len > 0.001) vel.multiplyScalar(along / len); // curved snow redirects speed, it does not eat it
  }

  stepAir(dt, input) {
    const { vel, pos } = this, cfg = this.cfg;
    this.airTime += dt;
    vel.y -= PHYS.gravity * TUNE.gravity * dt;
    vel.multiplyScalar(1 - 0.0012 * vel.length() * dt);
    pos.addScaledVector(vel, dt);

    if (!input.fwd) this.flipLock.fwd = false;
    if (!input.back) this.flipLock.back = false;

    if (this.airTime > LOOSE_TIME) this.rotateInAir(dt, input, cfg);
    else {
      this.yawRate = this.turnRate(input, vel.length()) * 0.6;
      this.yaw += this.yawRate * dt;
    }

    const h = surfaceHeight(pos.x, pos.z);
    this.maxAirHeight = Math.max(this.maxAirHeight, pos.y - h);
    if (pos.y > h) return;
    if (h - pos.y > 0.9) return this.hitWall(vel.length());
    pos.y = h;
    this.land();
  }

  rotateInAir(dt, input, cfg) {
    // Spin: steer to rotate; let go and it settles towards forwards or backwards.
    let target = input.steer * cfg.spin * TUNE.spin;
    if (!input.steer) {
      const off = this.headingError();
      target = Math.abs(off) < 0.8 ? -off * 3 : 0;
    }
    this.yawRate = approach(this.yawRate, target, 16 * dt);
    this.yaw += this.yawRate * dt;
    this.spinTotal += this.yawRate * dt;

    // Flip: release and it either straightens out or finishes the rotation.
    const dir = (input.fwd && !this.flipLock.fwd ? 1 : 0) - (input.back && !this.flipLock.back ? 1 : 0);
    const rest = wrapAngle(this.flip);
    let flipTarget;
    if (dir) { flipTarget = dir * cfg.flip * TUNE.spin; this.flipDir = dir; }
    else if (Math.abs(rest) < 1.7) flipTarget = clamp(-rest * 4, -3.5, 3.5);
    else flipTarget = this.flipDir * 3.8 * TUNE.spin;
    this.flipRate = approach(this.flipRate, flipTarget, 18 * dt);
    this.flip += this.flipRate * dt;
    this.flipTotal += this.flipRate * dt;
  }

  /** Angle between the skis' axis and travel, in ±90° (backwards counts as aligned). */
  headingError() {
    if (Math.hypot(this.vel.x, this.vel.z) < 2) return 0;
    const d = wrapAngle(this.yaw - Math.atan2(this.vel.x, this.vel.z));
    return d - Math.PI * Math.round(d / Math.PI);
  }

  land() {
    const { vel, normal: n } = this;
    surfaceNormal(this.pos.x, this.pos.z, n);
    const impact = Math.max(0, -vel.dot(n));
    const real = this.airTime > LOOSE_TIME;
    this.snow.reset(this.pos.x, this.pos.z); const deep = this.snow.now.depth, soft = this.hold * (1 + this.snow.now.soft * (this.snow.now.kind === 'powder' ? Math.min(1, deep / 0.25) : 1));
    const tilt = Math.abs(wrapAngle(this.flip)), side = Math.abs(this.headingError());
    if (real) {
      if (tilt > 1.0) return this.crash('Loš doskok — rotacija nije dovršena');
      if (side > 1.05 && vel.length() > 7) return this.crash('Loš doskok — bočno na smjer');
      if (deep > 0.2 && wrapAngle(this.flip) > 0.62 && vel.length() > 8) return this.crash('Vrhovi zakopani u puder');
      if (impact > PHYS.crashImpact * soft) return this.crash('Pretvrd doskok');
    }
    vel.addScaledVector(n, impact);
    const sloppy = real && (tilt > 0.5 || side > 0.55 || impact > PHYS.heavyImpact * soft);
    if (real && deep > 0.1) vel.multiplyScalar(1 - 0.2 * Math.min(0.5, deep)); // soft snow takes some speed
    if (sloppy) vel.multiplyScalar(0.8);
    this.mode = 'ground';
    this.flip = 0; this.flipRate = 0;
    this.up.copy(n);
    if (real) {
      this.events.push({
        type: 'land', impact, sloppy, airTime: this.airTime, height: this.maxAirHeight,
        spin: this.spinTotal, flip: this.flipTotal,
      });
    }
  }

  hitWall(speed) {
    const reason = HIT[featureAt(this.pos.x, this.pos.z)?.kind] || 'Udarac u rub prepreke';
    this.pos.x = this.prev.x; this.pos.z = this.prev.z;
    this.pos.y = Math.max(this.prev.y, surfaceHeight(this.pos.x, this.pos.z));
    if (speed > PHYS.treeCrash) { this.vel.multiplyScalar(-0.25); this.crash(reason); }
    else this.vel.set(0, 0, 0);
  }

  /** Into a room (rooms.js), without skis. placeAt() leads out again. */
  enter(room) {
    const x = room.x + room.enter.x, z = room.z + room.enter.z; this.onFoot = true; this.placeAt(x, z); this.inside = room;
    this.pos.y = this.prev.y = room.y; this.up.set(0, 1, 0); this.yaw = Math.PI; this.vel.set(0, 0, 0);
  }
  stepWalk(dt, input) {
    const { pos, vel } = this;
    const side = input.steer, ahead = (input.fwd ? 1 : 0) - (input.back ? 1 : 0), moving = side || ahead;
    let want = 0;
    if (moving) {
      const dir = (input.camYaw || 0) + Math.atan2(side, ahead);
      this.yaw += wrapAngle(dir - this.yaw) * (1 - Math.exp(-11 * dt));
      want = input.sneak ? 1.5 : input.run ? WALK.run : WALK.speed;
      f.set(Math.sin(dir), 0, Math.cos(dir));
      want *= clamp(1 + this.normal.dot(f) * 0.9, 0.45, 1.1); // slower uphill
    } else f.set(0, 0, 0);
    const k = 1 - Math.exp(-(this.footAir ? 2 : 12) * dt);
    vel.x += (f.x * want - vel.x) * k; vel.z += (f.z * want - vel.z) * k;
    if (!moving && !this.footAir && Math.hypot(vel.x, vel.z) < 0.05) vel.x = vel.z = 0;

    if (input.jump && !this.jumpHeld && !this.footAir) { this.footAir = true; vel.y = WALK.jump; }
    this.jumpHeld = input.jump;

    pos.x += vel.x * dt; pos.z += vel.z * dt;
    if (this.inside) { keepInside(this.inside, pos); this.footAir = pos.y > this.inside.y || vel.y > 0; if (this.footAir) { vel.y -= WALK.gravity * dt; pos.y = Math.max(this.inside.y, pos.y + vel.y * dt); if (pos.y <= this.inside.y) { vel.y = 0; this.footAir = false; } } this.up.set(0, 1, 0); return; }
    let h = surfaceHeight(pos.x, pos.z);
    if (h - pos.y > WALK.maxStep) { // too tall to step onto
      pos.x = this.prev.x; pos.z = this.prev.z; vel.x = vel.z = 0;
      h = surfaceHeight(pos.x, pos.z);
    }
    if (this.footAir) {
      vel.y -= WALK.gravity * dt; pos.y += vel.y * dt;
      if (pos.y <= h) {
        const fall = -vel.y;
        pos.y = h; vel.y = 0; this.footAir = false;
        if (fall > WALK.hardFall) return this.crash('Pad s visine');
      }
    } else if (pos.y - h > 0.5 || (pos.y - h > 0.1 && nearCliff(pos.x, pos.z))) { this.footAir = true; vel.y = 0; }
    else { pos.y = h; vel.y = 0; }

    for (let i = 0; i < 2; i++) {
      const c = contact(pos.x, pos.y, pos.z, 0.3);
      if (!c) break;
      pos.x += c.nx * (c.depth + 0.005); pos.z += c.nz * (c.depth + 0.005);
      const into = vel.x * c.nx + vel.z * c.nz;
      if (into < 0) { vel.x -= c.nx * into; vel.z -= c.nz * into; }
    }
    this.keepInWorld();
    surfaceNormal(pos.x, pos.z, this.normal);
    this.up.set(0, 1, 0);
  }

  collide() {
    const { pos, vel } = this, c = contact(pos.x, pos.y, pos.z, BODY_RADIUS);
    if (!c) return;
    const into = -(vel.x * c.nx + vel.z * c.nz);
    pos.x += c.nx * (c.depth + 0.01); pos.z += c.nz * (c.depth + 0.01);
    const h = surfaceHeight(pos.x, pos.z);
    if (this.mode === 'ground' || pos.y < h) pos.y = h;
    if (into <= 0) return;
    const hard = into > PHYS.treeCrash, bounce = hard ? 1.35 : 1;
    vel.x += c.nx * into * bounce; vel.z += c.nz * into * bounce;
    if (hard) this.crash(HIT[c.kind] || 'Udarac');
  }

  keepInWorld() {
    const { pos, vel } = this, mx = WORLD.halfW - 12, z0 = WORLD.backZ, z1 = WORLD.maxZ - 12;
    let moved = false;
    if (Math.abs(pos.x) > mx) { pos.x = clamp(pos.x, -mx, mx); vel.x = 0; moved = true; }
    if (pos.z < z0 || pos.z > z1) { pos.z = clamp(pos.z, z0, z1); vel.z = 0; moved = true; }
    if (moved) {
      const h = surfaceHeight(pos.x, pos.z);
      if (this.mode === 'ground' || pos.y < h) pos.y = h;
    }
  }
}
