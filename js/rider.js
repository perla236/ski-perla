// Articulated rider. Animation blends pose numbers, IK turns them into joints, and the
// meshes are laid over those joints. The ragdoll supplies the same joints during a crash.
import * as THREE from '../vendor/three.module.js';
import { surfaceHeight, clamp } from './world.js';
import { DEFAULT_LOOK } from './profile.js';
import { GESTURES, HELD, RAISED } from './gesture.js';
import { bending, buildParts, isWoman, solid } from './figure.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const THIGH = 0.45, SHIN = 0.45, UPPER = 0.3, FORE = 0.3, TORSO = 0.5;
export const JOINTS = ['pelvis', 'neck', 'head', 'shL', 'shR', 'elL', 'elR', 'haL', 'haR', 'hipL', 'hipR', 'knL', 'knR', 'anL', 'anR'];

// ph/pz pelvis height and offset, tp/ty/tr torso pitch/yaw/roll, hp/hy head pitch/yaw,
// l*/r* hands relative to the neck, splay = snowplough, gap = stance width,
// px/py/pz2 pole direction, by = body yaw against travel, slide = board turned across.
const mirror = (p) => ({ rx: -p.lx, ry: p.ly, rz: p.lz, ...p });
const BASE = mirror({ ph: 0.95, pz: -0.04, tp: 0.12, ty: 0, tr: 0, hp: 0, hy: 0, lx: 0.36, ly: -0.42, lz: 0.26, splay: 0, gap: 0.14, px: 0.12, py: -0.95, pz2: -0.3, by: 0, slide: 0, kn: 0.15 });
const pose = (o) => ({ ...BASE, ...('lx' in o ? mirror(o) : o) });
const SKI = {
  idle: pose({}),
  cruise: pose({ ph: 0.8, pz: -0.16, tp: 0.5, lx: 0.42, ly: -0.26, lz: 0.42, py: -0.6, pz2: -0.8 }),
  tuck: pose({ ph: 0.58, pz: -0.26, tp: 1.2, lx: 0.12, ly: 0.02, lz: 0.5, px: 0.1, py: -0.1, pz2: -1, gap: 0.17 }),
  brake: pose({ ph: 0.68, pz: -0.22, tp: 0.35, lx: 0.52, ly: -0.3, lz: 0.32, splay: 0.42, gap: 0.36, py: -0.5, pz2: -0.8, kn: -0.1 }),
  crouch: pose({ ph: 0.54, pz: -0.24, tp: 0.85, lx: 0.44, ly: -0.36, lz: -0.12, py: -0.2, pz2: -1 }),
  air: pose({ ph: 0.68, pz: -0.12, tp: 0.5, lx: 0.58, ly: -0.12, lz: 0.2, py: -0.6, pz2: -0.8 }),
  flip: pose({ ph: 0.5, pz: -0.18, tp: 0.95, lx: 0.4, ly: -0.36, lz: 0.3, py: -0.3, pz2: -0.95 }),
  pushA: pose({ ph: 0.9, pz: -0.05, tp: 0.35, lx: 0.32, ly: -0.05, lz: 0.5, py: -0.95, pz2: -0.2 }),
  pushB: pose({ ph: 0.68, pz: -0.2, tp: 0.95, lx: 0.36, ly: -0.4, lz: -0.3, py: -0.5, pz2: -0.9 }),
};
const STANCE = -Math.PI / 2;
const board = (o) => pose({ by: STANCE, gap: 0.27, hy: 1.25, kn: 0.35, lx: 0.45, ly: -0.36, lz: 0.12, pz: -0.06, ...o });
const BOARD = {
  idle: board({ ph: 0.9 }),
  cruise: board({ ph: 0.76, pz: -0.12, tp: 0.35, ty: 0.25, lx: 0.55, ly: -0.3 }),
  tuck: board({ ph: 0.56, pz: -0.18, tp: 0.75, ty: 0.35, lx: 0.4, ly: -0.42, lz: 0.2 }),
  brake: board({ ph: 0.68, pz: -0.2, tp: 0.3, lx: 0.6, ly: -0.12, slide: 1.25, hy: 0.1 }),
  crouch: board({ ph: 0.52, pz: -0.18, tp: 0.6, ty: 0.2, lx: 0.5, ly: -0.42 }),
  air: board({ ph: 0.62, pz: -0.14, tp: 0.4, ty: 0.2, lx: 0.66, ly: -0.02 }),
  flip: board({ ph: 0.48, pz: -0.16, tp: 0.8, lx: 0.35, ly: -0.42, lz: 0.25 }),
  pushA: board({ ph: 0.84, tp: 0.2, ty: 0.5 }),
  pushB: board({ ph: 0.7, tp: 0.45, ty: -0.3 }),
};
const FOOT = {
  idle: pose({ kn: 0.1, lx: 0.27, ly: -0.52, lz: 0.08, tp: 0.03, ph: 0.98, pz: 0 }),
  walk: pose({ kn: 0.05, lx: 0.26, ly: -0.47, lz: 0.12, tp: 0.1, ph: 0.95, pz: 0 }),
  run: pose({ kn: 0.05, lx: 0.27, ly: -0.3, lz: 0.2, tp: 0.3, ph: 0.9, pz: -0.03 }),
  jump: pose({ kn: 0.2, lx: 0.45, ly: -0.2, lz: 0.2, tp: 0.2, ph: 0.86, pz: 0 }),
  sit: pose({ ph: 0.52, pz: -0.38, tp: -0.05, lx: 0.2, ly: -0.36, lz: 0.32, kn: 0.1 }),
};
FOOT.drive = pose({ ph: 0.52, pz: -0.38, tp: 0.32, lx: 0.3, ly: -0.24, lz: 0.42, kn: 0.55 });
FOOT.hold = pose({ ph: 0.52, pz: -0.38, tp: 0.12, lx: 0.25, ly: -0.42, lz: 0.3, kn: 0.55 });
SKI.sit = pose({ ph: 0.52, pz: -0.38, tp: -0.05, lx: 0.2, ly: -0.36, lz: 0.32, px: 0, py: -0.7, pz2: 0.7, kn: 0.1 });
BOARD.sit = board({ ph: 0.52, pz: -0.38, tp: -0.05, ty: 0, hy: 0, lx: 0.24, ly: -0.36, lz: 0.32, slide: Math.PI / 2, kn: 0.1, gap: 0.2 });
// Pulled up by a drag lift: leaning back a little, both hands on the stick.
SKI.tow = pose({ ph: 0.86, pz: -0.06, tp: -0.08, lx: 0.13, ly: -0.2, lz: 0.32, rx: -0.02, ry: -0.08, rz: 0.3, px: 0, py: -0.5, pz2: -0.7, kn: 0.12 });
BOARD.tow = board({ ph: 0.84, pz: -0.05, tp: -0.02, ty: 0.7, hy: 1.2, lx: 0.2, ly: -0.12, lz: 0.26, rx: 0.02, ry: -0.2, rz: 0.28 });
BOARD.rest = board({ ph: 0.13, pz: -0.62, tp: -0.22, ty: 0, hy: 0, lx: 0.34, ly: -0.4, lz: -0.26, slide: Math.PI / 2, kn: 0.25, gap: 0.24 }); // sitting in the snow
SKI.grab = pose({ ph: 0.44, pz: -0.2, tp: 1.05, lx: 0.55, ly: -0.05, lz: 0.05, py: -0.3, pz2: -0.95, gap: 0.12 });
BOARD.grab = board({ ph: 0.44, pz: -0.14, tp: 0.95, ty: 0.1, lx: 0.7, ly: 0.15, lz: 0 });
SKI.manual = pose({ ph: 0.74, pz: -0.2, tp: 0.45, lx: 0.6, ly: -0.05, lz: 0.3, py: -0.5, pz2: -0.8 });
BOARD.manual = board({ ph: 0.72, pz: -0.1, tp: 0.25, lx: 0.68, ly: 0 });
// Which hand reaches where on the skis or board (+x left, +z tip), by grab number.
const REACH = {
  ski: [null, { R: [0.2, 0.1, 0.32] }, { L: [0.24, 0.1, -0.3] }, { R: [-0.14, 0.1, -0.6] }, { L: [0.14, 0.14, 0.6], R: [-0.14, 0.14, 0.6] }],
  board: [null, { R: [-0.17, 0.05, -0.05] }, { L: [0.17, 0.05, 0.1] }, { R: [0, 0.06, -0.68] }, { L: [0.1, 0.08, 0.66], R: [-0.1, 0.08, 0.66] }],
};
// Under a canopy: hands at the toggles; in free fall: a flat arch, arms and legs out.
SKI.fly = pose({ ph: 0.92, pz: -0.03, tp: 0.02, lx: 0.27, ly: 0.36, lz: 0.08, gap: 0.12, kn: 0.12 });
SKI.dive = pose({ ph: 0.88, pz: -0.1, tp: 0.3, lx: 0.24, ly: 0.3, lz: 0.16, gap: 0.11 });
SKI.flare = pose({ ph: 0.84, pz: -0.1, tp: 0.1, lx: 0.3, ly: -0.22, lz: 0.12, gap: 0.15 });
SKI.fall = pose({ ph: 0.78, pz: 0.05, tp: -0.16, hp: -0.5, lx: 0.52, ly: 0.12, lz: 0.02, gap: 0.27, kn: 0.6 });
SKI.track = pose({ ph: 0.94, pz: 0, tp: 0.04, hp: -0.35, lx: 0.24, ly: -0.5, lz: -0.14, gap: 0.12 });
for (const k of ['fly', 'dive', 'flare', 'fall', 'track']) { const { lx, ly, lz, rx, ry, rz, ph, tp } = SKI[k]; BOARD[k] = board({ ph: ph - 0.03, pz: -0.05, tp, ty: 1.1, hy: 1.35, lx, ly, lz, rx, ry, rz }); FOOT[k] = { ...SKI[k], gap: 0.14 }; }
// Hockey and biathlon: legs move by themselves (see skate below), hands hold a stick, poles or a rifle.
const SPORT = {
  steer: pose({ ph: 0.52, pz: -0.38, tp: 0.1, hp: 0.05, lx: 0.12, ly: -0.38, lz: 0.34, kn: 0.12, gap: 0.12 }), duck: pose({ ph: 0.52, pz: -0.38, tp: 0.95, hp: -0.55, lx: 0.17, ly: -0.42, lz: 0.2, kn: 0.12, gap: 0.12 }),
  shove: pose({ ph: 0.84, pz: -0.16, tp: 0.86, hp: -0.55, lx: 0.2, ly: -0.12, lz: 0.5, kn: 0.05 }), hang: pose({ ph: 0.95, pz: 0, tp: -0.12, hp: -0.8, lx: 0.16, ly: 0.52, lz: 0.12, gap: 0.16, kn: 0.1 }),
  stick: pose({ ph: 0.76, pz: -0.18, tp: 0.6, hp: -0.25, lx: 0.12, ly: -0.24, lz: 0.32, rx: -0.2, ry: -0.42, rz: 0.4, gap: 0.19 }), ready: pose({ ph: 0.84, pz: -0.12, tp: 0.42, hp: -0.15, lx: 0.12, ly: -0.24, lz: 0.32, rx: -0.2, ry: -0.42, rz: 0.4, gap: 0.2 }),
  keeper: pose({ ph: 0.62, pz: -0.2, tp: 0.62, hp: -0.4, lx: 0.2, ly: -0.26, lz: 0.36, rx: -0.24, ry: -0.42, rz: 0.34, gap: 0.24, kn: -0.25 }),
  glide: pose({ ph: 0.86, pz: -0.12, tp: 0.36, lx: 0.3, ly: -0.36, lz: 0.28, py: -0.85, pz2: -0.55, gap: 0.12 }), poleA: pose({ ph: 0.92, pz: -0.05, tp: 0.26, lx: 0.27, ly: -0.05, lz: 0.5, py: -0.96, pz2: -0.25, gap: 0.12 }), poleB: pose({ ph: 0.76, pz: -0.18, tp: 0.72, lx: 0.34, ly: -0.42, lz: -0.24, py: -0.45, pz2: -0.9, gap: 0.12 }),
  aim: pose({ ph: 0.96, pz: 0, tp: -0.03, hp: 0.1, hy: 0.1, lx: -0.04, ly: -0.06, lz: 0.5, rx: -0.1, ry: -0.08, rz: 0.24, gap: 0.2 }), lie: pose({ ph: 0.95, pz: 0, tp: -0.3, hp: -1.05, lx: 0.02, ly: 0.42, lz: 0.2, rx: -0.12, ry: 0.22, rz: 0.24, gap: 0.24, kn: 0.2 }),
};
const POSES = { ski: SKI, board: BOARD };
const ZERO = V(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
const t1 = V(), t2 = V(), t3 = V(), t4 = V();
const M = new THREE.Matrix4(), E = new THREE.Euler();

/** Middle joint of a two-bone limb from a to b, bending towards hint. */
function bend(a, b, la, lb, hint, out) {
  t1.copy(b).sub(a);
  const d = clamp(t1.length(), 0.05, la + lb - 0.002);
  t1.normalize();
  const along = (la * la - lb * lb + d * d) / (2 * d);
  t2.copy(hint).addScaledVector(t1, -hint.dot(t1)).normalize();
  return out.copy(a).addScaledVector(t1, along).addScaledVector(t2, Math.sqrt(Math.max(0, la * la - along * along)));
}

/** Rotation with local +y along `up` and local +z as close to `fwd` as possible. */
function basis(up, fwd, q) {
  t3.copy(up).normalize();
  t4.crossVectors(t3, fwd);
  if (t4.lengthSq() < 1e-6) t4.crossVectors(t3, Math.abs(t3.x) < 0.9 ? X : Z);
  t4.normalize();
  return q.setFromRotationMatrix(M.makeBasis(t4, t3, t1.crossVectors(t4, t3)));
}

const PART_NAMES = ['torso', 'pelvis', 'head', ...['up', 'fo', 'ha', 'th', 'sh', 'bo'].flatMap((k) => [k + 'L', k + 'R'])];

export class Rider {
  /** Without a scene the parts are bare transforms, which crowd.js copies into instanced meshes. */
  constructor(scene = null) {
    this.scene = scene;
    this.root = new THREE.Group();
    if (scene) scene.add(this.root);
    this.joints = Object.fromEntries(JOINTS.map((k) => [k, V()]));
    this.from = null; this.blend = 1;
    this.q = new THREE.Quaternion(); this.body = new THREE.Quaternion(); this.torsoQ = new THREE.Quaternion(); this.headQ = new THREE.Quaternion();
    this.lean = 0; this.phase = 0; this.landDip = 0; this.fakie = 0;
    this.origin = V();
    this.foot = 0; this.gait = 0; // 0 clipped in, 1 on foot
    this.loose = null;
    this.gest = 0; this.gestT = 0; this.shown = 0; this.wound = 0; this.toss = 9; this.smack = 0; this.clink = 0; // hands that say or throw something, see fun.js
  }

  dress(style, look = this.look || DEFAULT_LOOK) {
    const changed = this.style !== style;
    this.style = style; this.look = look;
    if (changed) this.pose = { ...POSES[style].idle };
    this.gear = style === 'ski' ? ['skiL', 'skiR'] : ['board'];
    if (!this.scene) {
      this.parts = Object.fromEntries([...PART_NAMES, ...(style === 'ski' ? ['poL', 'poR'] : []), ...this.gear].map((k) => [k, new THREE.Object3D()]));
      return;
    }
    this.clear();
    const parts = buildParts(style, look, 2, true), limbs = []; this.parts = {};
    for (const k in parts) if (!/^(arm|leg)/.test(k)) this.parts[k] = solid(parts[k]);
    for (const s of ['L', 'R']) {
      const x = s === 'L' ? 1 : -1, wide = isWoman(look) ? 0.176 : 0.2;
      limbs.push(bending(parts['arm' + s], [this.parts['up' + s], this.parts['fo' + s], this.parts.torso], UPPER, { at: [x * wide, 0.19], soft: 0.09, much: 0.85, lean: x * -0.04 }));
      limbs.push(bending(parts['leg' + s], [this.parts['th' + s], this.parts['sh' + s], this.parts.pelvis], THIGH, { at: [x * 0.1, -0.03], soft: 0.1, much: 0.45 }));
    }
    this.stowed = false;
    this.root.add(...Object.values(this.parts), ...limbs);
    this.root.traverse((o) => { if (o.isMesh) o.castShadow = !o.userData.keep || o.name === 'top'; });
  }

  clear() {
    this.root.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.skeleton?.dispose(); } });
    this.root.clear();
  }
  dispose() { this.clear(); this.root.removeFromParent(); }

  pickPose(p, speed) {
    const S = POSES[this.style];
    if (p.driving) return FOOT.drive;
    if (p.sport > 4) return [SPORT.steer, SPORT.duck, SPORT.shove, SPORT.hang][p.sport - 5]; // the crew of a bob
    if (p.sport) return p.sport === 1 ? (p.keeper ? SPORT.keeper : speed > 1 ? SPORT.stick : SPORT.ready) : p.sport === 3 ? SPORT.aim : p.sport === 4 ? SPORT.lie : p.push ?? speed > 2.5 ? (Math.sin(this.phase * 0.95) > -0.1 ? SPORT.poleA : SPORT.poleB) : SPORT.glide;
    if (p.resting) return BOARD.rest;
    if (p.holding) return FOOT.hold;
    if (p.tow && p.mode === 'lift' && p.riding) return S.tow;
    if (p.mode === 'lift') return p.riding ? (p.onFoot ? FOOT : S).sit : (p.onFoot ? FOOT : S).idle;
    if (p.mode === 'fly' || p.mode === 'fall') { const A = p.onFoot ? FOOT : S; return p.mode === 'fall' ? (p.tuck ? A.track : A.fall) : p.braking ? A.flare : p.tuck ? A.dive : A.fly; }
    if (p.onFoot) return p.footAir ? FOOT.jump : speed > 5 ? FOOT.run : speed > 0.4 ? FOOT.walk : FOOT.idle;
    if (p.airborne) {
      if (p.grab) return S.grab;
      if (Math.abs(p.flipRate) > 1.5) return S.flip;
      return p.jumpHeld ? S.crouch : S.air;
    }
    if (p.jumpHeld) return S.crouch;
    if (p.manual || p.grinding) return S.manual;
    if (p.braking && speed > 0.6) return S.brake;
    if (p.tuck) return S.tuck;
    if (p.pushing) return Math.sin(this.phase) > 0 ? S.pushA : S.pushB;
    return speed < 1.2 ? S.idle : S.cruise;
  }

  /** Poses the joints for a riding player drawn at `at`. */
  animate(dt, p, at, gravity) {
    const speed = p.mode === 'lift' ? 0 : p.speed;
    this.foot += ((p.onFoot ? 1 : 0) - this.foot) * (1 - Math.exp(-10 * dt));
    this.onBack = p.onFoot; this.aloft = p.mode === 'fly' || p.mode === 'fall';
    if (p.onFoot && !p.footAir) this.gait += (dt * speed * Math.PI * 2) / (1.5 + 0.18 * speed);
    this.phase += dt * 6.5;
    const target = this.pickPose(p, speed), k = 1 - Math.exp(-(p.mode === 'air' ? 9 : 11) * dt);
    for (const key in this.pose) this.pose[key] += (target[key] - this.pose[key]) * k;
    const o = this.acting(dt, p);

    this.sport = p.sport || 0; this.stroke = (this.stroke || 0) + (((this.sport === 1 || this.sport === 2) && !p.keeper && (p.push ?? speed > 2.5) ? 1 : 0) - (this.stroke || 0)) * (1 - Math.exp(-8 * dt)); this.prone = (this.prone || 0) + ((this.sport === 4 || this.sport === 8 ? 1 : 0) - (this.prone || 0)) * (1 - Math.exp(-7 * dt));
    const wantLean = p.grinding ? (p.balance || 0) * 0.6 : p.onFoot || p.mode === 'lift' || p.mode === 'fly' || p.mode === 'fall' ? 0 : p.airborne ? p.yawRate * 0.04 : clamp(Math.atan2(speed * p.yawRate, gravity), -0.95, 0.95);
    this.lean += (wantLean - this.lean) * (1 - Math.exp(-10 * dt));
    this.fakie += ((p.fakie && !p.airborne && p.mode === 'ground' ? 1 : 0) - this.fakie) * (1 - Math.exp(-7 * dt));
    this.landDip *= Math.exp(-6 * dt);

    // Whole-body frame: snow tilt, heading, flip, lean.
    this.ground = at.y; const q = this.q.setFromUnitVectors(Y, p.up), r = new THREE.Quaternion();
    const deep = p.mode === 'ground' ? Math.min(0.17, (p.snow?.sink || 0) * 0.55) : 0; this.under = (this.under || 0) + (deep - (this.under || 0)) * (1 - Math.exp(-7 * dt)); // legs in loose snow
    // A manual rides on the tails: tips up, more or less by balance.
    this.tips = (this.tips || 0) + ((p.manual ? 0.24 - (p.balance || 0) * 0.16 : 0) - (this.tips || 0)) * (1 - Math.exp(-12 * dt));
    this.reach = (this.reach || 0) + ((p.grab ? 1 : 0) - (this.reach || 0)) * (1 - Math.exp(-10 * dt));
    if (p.grab) this.grab = p.grab;
    q.multiply(r.setFromAxisAngle(Y, p.yaw)).multiply(r.setFromAxisAngle(X, p.flip - this.tips + 1.42 * this.prone));
    // Flips turn around the hips, not the feet.
    this.origin.copy(at).addScaledVector(p.up, 0.8 - this.under - 0.62 * this.prone).sub(t1.set(0, 0.8, 0).applyQuaternion(q)).addScaledVector(p.up, 0.7 * Math.sin(this.tips));
    q.multiply(r.setFromAxisAngle(Z, -this.lean));

    const J = this.joints, bob = speed > 3 && p.mode === 'ground' ? Math.sin(this.phase * 2.3) * Math.min(0.012, speed * 0.0005) : 0;
    const out = (v) => v.applyQuaternion(q).add(this.origin);
    // Leaning tips the feet: lift the inner one and lower the outer so both stay on the snow.
    const tip = p.airborne ? 0 : Math.tan(this.lean);
    this.footY = (x) => (this.style === 'ski' ? x * o.gap * tip + 0.04 * Math.abs(tip) : 0.13 * Math.abs(tip));
    const slide = o.slide * (this.lean < -0.05 ? -1 : 1);
    this.footQ = q.clone().multiply(r.setFromAxisAngle(Y, slide));
    const B = this.body.copy(q).multiply(r.setFromAxisAngle(Y, o.by + slide));
    const ph = Math.max(p.resting ? 0.1 : 0.42, o.ph - this.landDip + bob);
    J.pelvis.set(0, ph, o.pz).applyQuaternion(B).add(this.origin);

    const T = this.torsoQ.copy(B).multiply(r.setFromEuler(E.set(o.tp + this.landDip * 0.8, o.ty, o.tr + this.lean * (this.style === 'ski' ? 0.45 : 0.1), 'YXZ')));
    const fromT = (v, x, y, z) => v.set(x, y, z).applyQuaternion(T).add(J.neck);
    const stride = p.onFoot && p.mode === 'walk' && !p.footAir ? Math.min(0.5, speed * 0.075 + (speed > 0.3 ? 0.06 : 0)) : 0;
    J.neck.set(0, TORSO, 0).applyQuaternion(T).add(J.pelvis);
    const sh = isWoman(this.look) ? 0.176 : 0.2; fromT(J.shL, sh, -0.05, 0); fromT(J.shR, -sh, -0.05, 0);
    fromT(J.haL, o.lx, o.ly, o.lz); fromT(J.haR, o.rx, o.ry, o.rz);
    if (this.reach > 0.02 && this.grab) for (const [s, to] of Object.entries(REACH[this.style][this.grab])) {
      J['ha' + s].lerp(t3.set(...to).applyQuaternion(this.style === 'ski' ? q : this.footQ).add(this.origin), this.reach);
    }
    this.sip = (this.sip || 0) + ((p.sip ? 1 : 0) - (this.sip || 0)) * (1 - Math.exp(-7 * dt));
    if (this.sip > 0.02) J.haR.lerp(t3.set(-0.06, -0.08, 0.17).applyQuaternion(this.headQ).add(J.head), this.sip * (0.8 + 0.2 * Math.sin(this.phase * 0.9)));
    if (this.wound > 0.02 || this.toss < 0.4) { // a snowball: arm back over the shoulder, then forward
      const f = this.toss < 0.4 ? Math.min(1, this.toss / 0.16) : 0, w = this.toss < 0.4 ? 1 - Math.max(0, (this.toss - 0.2) / 0.2) : this.wound;
      J.haR.lerp(t3.set(-0.34 + 0.24 * f, 0.2 - 0.22 * f * f, -0.24 + 0.72 * f).applyAxisAngle(Y, p.aimYaw ?? p.yaw).add(J.neck), w);
    }
    if (this.sport === 1) { // the stick: one hand on top, the other a good way down, the blade on the ice or following a shot
      const w = p.swing || 0, back = p.wind || 0; J.blade ??= V(); out(J.blade.set(-0.28 + 0.4 * w * w - 0.6 * back, 0.03 + 0.75 * w * (1 - w) * 2 + 0.3 * back, 1.05 + 0.15 * w - 1.15 * back)); J.haR.lerpVectors(J.haL, J.blade, 0.36);
    }
    for (const s of ['L', 'R']) {
      const x = s === 'L' ? 1 : -1, hand = J['ha' + s], sh = J['sh' + s];
      const step = this.gait + (x > 0 ? 0 : Math.PI);
      if (stride) hand.addScaledVector(t3.set(0, 0, 1).applyQuaternion(B), -Math.sin(step) * stride * 0.75);
      t3.copy(hand).sub(sh);
      if (t3.length() > UPPER + FORE - 0.01) hand.copy(sh).addScaledVector(t3.normalize(), UPPER + FORE - 0.01);
      bend(sh, hand, UPPER, FORE, t4.set(x * 0.8, -0.5, -0.7).applyQuaternion(T), J['el' + s]);
      J['hip' + s].set(x * 0.1, -0.03, 0).applyQuaternion(B).add(J.pelvis);
      const ankle = J['an' + s];
      const beat = Math.sin(this.phase * 0.95 + (x > 0 ? 0 : Math.PI)) * this.stroke, off = this.off ??= { L: V(), R: V() }; off[s].set(x * 0.3 * Math.max(0, beat), 0.07 * Math.max(0, -beat), -0.26 * Math.max(0, beat)); // pushing off to the side, one leg after the other
      if (this.style === 'ski') out(ankle.set(x * o.gap + off[s].x, 0.17 + this.footY(x) + off[s].y, off[s].z));
      else ankle.set(0, 0.17 + this.footY(x), x * o.gap).applyQuaternion(this.footQ).add(this.origin);
      if (this.foot > 0.01) {
        const sit = p.mode === 'lift' && p.riding ? 0.02 : 0;
        out(t3.set(x * 0.1, 0.13 + Math.max(0, Math.cos(step)) * stride * 0.45, Math.sin(step) * stride + sit));
        ankle.lerp(t3, this.foot);
      }
      bend(J['hip' + s], ankle, THIGH, SHIN, t4.set(x * o.kn, 0, 1).applyQuaternion(B), J['kn' + s]);
    }
    // Head keeps looking where the rider is going, over the shoulder when riding backwards.
    const look = this.style === 'board' ? o.hy * (1 - 2 * this.fakie) : this.fakie * 1.1;
    this.headQ.copy(B).multiply(r.setFromEuler(E.set(o.hp + o.tp * 0.12, look, 0, 'YXZ')));
    J.head.set(0, 0.17, 0.03).applyQuaternion(T).lerp(t1.set(0, 0.19, 0).applyQuaternion(this.headQ), 0.5).add(J.neck);

    if (this.blend < 1) { // getting up: ease from where the ragdoll ended
      this.blend = Math.min(1, this.blend + dt / 0.8);
      const e = this.blend * this.blend * (3 - 2 * this.blend);
      for (const j of JOINTS) J[j].lerpVectors(this.from[j], t1.copy(J[j]), e);
    }
    this.draw(false, o);
  }

  /** The pose with a gesture, a raised glass or a snowball in the face laid over it. */
  acting(dt, p) {
    const g = p.toast ? -1 : p.gesture && GESTURES[p.gesture] ? p.gesture : p.torch ? 'torch' : p.warm ? 'warm' : p.mug ? 'mug' : 0; this.gestT += dt; if (g && g !== this.gest) { this.gest = g; this.gestT = 0; }
    this.shown += ((g ? 1 : 0) - this.shown) * (1 - Math.exp(-9 * dt)); this.smack *= Math.exp(-5 * dt); this.clink *= Math.exp(-7 * dt); this.toss += dt; this.wound += ((p.aim ? 1 : 0) - this.wound) * (1 - Math.exp(-14 * dt));
    this.free = this.shown > 0.15 || this.wound > 0.1 || this.toss < 0.4; if (this.shown < 0.01 && this.smack < 0.01) return this.pose;
    const o = { ...this.pose }, over = this.shown < 0.01 ? {} : HELD[this.gest] ? HELD[this.gest] : this.gest < 0 ? { ...RAISED, rz: RAISED.rz + 0.12 * this.clink } : GESTURES[this.gest].pose(this.gestT, this.pose);
    for (const k in over) o[k] += (over[k] - o[k]) * this.shown; o.tp += 0.3 * this.smack; o.hp += 0.5 * this.smack; o.tr += 0.2 * this.smack; return o;
  }

  startCrash(vel) {
    this.loose = this.gear.map((name, i) => {
      const o = this.parts[name];
      return { o, v: vel.clone().multiplyScalar(0.75 + 0.2 * i).add(V((Math.random() - 0.5) * 4, 2.5 + Math.random() * 2, 0)), w: V(Math.random() * 6 - 3, Math.random() * 10 - 5, Math.random() * 6 - 3) };
    });
  }

  animateCrash(dt, ragdoll, gravity) {
    for (const j of JOINTS) this.joints[j].copy(ragdoll.p[j]);
    for (const g of this.loose) {
      g.v.y -= gravity * dt;
      g.o.position.addScaledVector(g.v, dt);
      const h = surfaceHeight(g.o.position.x, g.o.position.z) + 0.05;
      if (g.o.position.y < h) {
        g.o.position.y = h;
        g.v.multiplyScalar(Math.exp(-1.6 * dt)); g.v.y = Math.abs(g.v.y) > 2 ? Math.abs(g.v.y) * 0.3 : 0;
        g.w.multiplyScalar(Math.exp(-4 * dt));
      }
      const a = g.w.length() * dt;
      if (a > 1e-5) g.o.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(t1.copy(g.w).normalize(), a));
    }
    this.draw(true, this.pose);
  }

  endCrash() {
    this.from = Object.fromEntries(JOINTS.map((j) => [j, this.joints[j].clone()]));
    this.blend = 0; this.loose = null;
    this.pose = { ...POSES[this.style].crouch };
    this.lean = 0; this.landDip = 0;
  }

  reset() { this.loose = null; this.blend = 1; this.lean = 0; this.landDip = 0; }

  draw(limp, o) {
    const J = this.joints, P = this.parts;
    const side = V().copy(J.shL).sub(J.shR), up = V().copy(J.neck).sub(J.pelvis), fwd = V().crossVectors(side, up).normalize();
    P.torso.position.copy(J.pelvis).lerp(J.neck, 0.52); basis(up, fwd, P.torso.quaternion);
    const hips = V().copy(J.hipL).sub(J.hipR), hipFwd = V().crossVectors(hips, up).normalize();
    P.pelvis.position.copy(J.pelvis); basis(up, hipFwd, P.pelvis.quaternion);
    P.head.position.copy(J.head);
    if (limp || this.blend < 1) basis(t2.copy(J.head).sub(J.neck), fwd, P.head.quaternion); else P.head.quaternion.copy(this.headQ);

    const limb = (part, a, b, front) => { part.position.copy(a).lerp(b, 0.5); basis(t2.copy(a).sub(b), front, part.quaternion); };
    for (const s of ['L', 'R']) {
      const x = s === 'L' ? 1 : -1;
      limb(P['up' + s], J['sh' + s], J['el' + s], fwd); limb(P['fo' + s], J['el' + s], J['ha' + s], fwd);
      P['ha' + s].position.copy(J['ha' + s]); P['ha' + s].quaternion.copy(P['fo' + s].quaternion);
      limb(P['th' + s], J['hip' + s], J['kn' + s], hipFwd); limb(P['sh' + s], J['kn' + s], J['an' + s], hipFwd);
      const boot = P['bo' + s];
      boot.position.copy(J['an' + s]);
      if (limp || this.blend < 1) boot.quaternion.copy(P['sh' + s].quaternion);
      else if (this.style === 'ski') boot.quaternion.copy(this.q).multiply(new THREE.Quaternion().setFromAxisAngle(Y, -x * (o.splay - 0.32 * (this.stroke || 0))));
      else boot.quaternion.copy(this.body).multiply(new THREE.Quaternion().setFromAxisAngle(Y, x * 0.2));
      if (this.style === 'ski') {
        P['po' + s].position.copy(J['ha' + s]);
        P['po' + s].visible = !this.onBack && !this.stowed && !this.free && !this.aloft && (!this.sport || this.sport === 2); P['ski' + s].visible = !this.stowed && this.sport !== 1;
        if (limp) P['po' + s].quaternion.copy(P['fo' + s].quaternion);
        else basis(t2.set(-x * o.px, -o.py, -o.pz2).applyQuaternion(this.q), fwd, P['po' + s].quaternion);
        if (this.onBack && !limp) this.carry(P['ski' + s], x * 0.075, x * 0.05);
        else if (!limp) {
          const F = this.stroke > 0.01 ? this.off[s] : ZERO; P['ski' + s].quaternion.copy(this.q).multiply(new THREE.Quaternion().setFromAxisAngle(Y, -x * (o.splay - 0.32 * (this.stroke || 0))));
          P['ski' + s].position.set(x * o.gap + F.x, this.footY(x) + F.y, 0.08 + F.z).applyQuaternion(this.q).add(this.origin);
          if (this.prone > 0.5) { const a = J['an' + s]; t3.copy(J['kn' + s]).sub(a); P['ski' + s].quaternion.setFromAxisAngle(Y, Math.atan2(t3.x, t3.z) + x * 0.7); P['ski' + s].position.set(a.x, this.ground + 0.05, a.z); }
        }
      }
    }
    if (this.style === 'board' && !limp && this.onBack) this.carry(P.board, 0, 0.12);
    else if (this.style === 'board' && !limp) { P.board.position.set(0, this.footY(0), 0).applyQuaternion(this.q).add(this.origin); P.board.quaternion.copy(this.footQ); }
  }

  /** Straps a ski or board upright to the rider's back. */
  carry(part, x, tilt) {
    part.quaternion.copy(this.parts.torso.quaternion).multiply(new THREE.Quaternion().setFromEuler(E.set(-Math.PI / 2, 0, tilt, 'ZXY')));
    part.position.set(x, 0.12, this.look.pack && this.look.pack !== 'none' ? -0.33 : -0.24).applyQuaternion(this.parts.torso.quaternion).add(this.parts.torso.position);
  }
}
