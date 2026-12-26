// Everyone else on the mountain: skiers, boarders, a ski school, walkers, people on lifts and terraces.
// Each one rides with the same physics as the player. All bodies are drawn with a handful of instanced meshes.
import { FANS as BOB_FANS } from './bobtrack.js';
import { FANS } from './lakepark.js';
import * as THREE from '../vendor/three.module.js';
import { Player, wrapAngle } from './physics.js';
import { Rider } from './rider.js';
import { lean } from './sculpt.js';
import { HELMETS, MANE, PATTERNS, bake, buildParts, crowdPieces, isWoman, sizes } from './figure.js';
import { bodyMaterial } from './surfaces.js';
import { Ragdoll } from './ragdoll.js';
import { randomLook, DEFAULT_LOOK } from './profile.js';
import { runs, runById, nearestRun, areaAt, kickers, featureAt, mulberry32, clamp, surfaceHeight, getTerrainHeight, surfaceNormal } from './world.js';
import { lifts, onSeat, crowdOn } from './lifts.js';
import { seats, hangouts, STREET } from './places.js';
import { PHYS } from './config.js';
import { drawSeated, drawRide } from './garage.js';
import { sendFirst } from './fast.js';

// Beyond FAR nobody can be seen, so riders there only advance along their run.
const FAR = 400, VIEW = 330, SEATED_VIEW = 150, COMPANY = 10, MAX = 110;
// speed m/s, swing: how much of the width they use, wave: metres per turn, fall: chance per second
export const KINDS = {
  beginner: { n: 8, speed: 5.5, swing: 0.75, wave: 13, fall: 0.0132, levels: ['green', 'blue'], say: ['Joooj!', 'Kako se koči?!', 'Mamaaa!', 'Ups…'] },
  tourist: { n: 12, speed: 11, swing: 0.55, wave: 17, fall: 0.0048, levels: ['green', 'blue', 'red'], say: ['Au!', 'Dobro sam!', 'Ko je to stavio tu?', 'Moja leđa…'] },
  carver: { n: 8, speed: 17, swing: 0.7, wave: 22, fall: 0.0018, levels: ['blue', 'red', 'black'], say: ['Rub mi je pobjegao!', 'Led!', 'Ma ne…'] },
  racer: { n: 5, speed: 27, swing: 0.15, wave: 60, fall: 0.0036, levels: ['red', 'black', 'blue'], jumps: true, say: ['Prebrzooo!', 'Vrijedilo je!', 'Au, koljeno!'] },
  rider: { n: 9, speed: 13, swing: 0.6, wave: 19, fall: 0.0042, board: true, rests: true, levels: ['blue', 'red', 'green'], say: ['Haha, dobro je!', 'Zapeo mi rub!', 'Brateee…'] },
  freestyler: { n: 5, speed: 18, swing: 0.25, wave: 40, fall: 0.0024, board: true, jumps: true, spins: true, levels: ['blue'], say: ['Skoro 360!', 'Još jednom!', 'Snimaš?'] },
  grandpa: { n: 3, speed: 8.5, swing: 0.35, wave: 9, fall: 0.0012, levels: ['blue', 'green', 'red'], retro: true, say: ['U moje vrijeme…', 'Nije mi ništa!'] },
  kid: { n: 4, speed: 8, swing: 0.4, wave: 15, fall: 0.0072, scale: 0.7, levels: ['green', 'blue'], say: ['Hahaha!', 'Opet!', 'Hladno!'] },
};

const none = () => ({ steer: 0, fwd: false, back: false, jump: false });
let rnd = Math.random;
const pick = (list) => list[Math.floor(rnd() * list.length)];

function lookFor(kind) {
  const look = randomLook(rnd);
  if (kind.retro) Object.assign(look, { head: 'beanie', beard: pick(['long', 'full', 'mustache']), hair: 'short', hairColor: 0xc9ccd4, neck: 'scarf', jacket: pick([0xff4f9a, 0x7a3fd1, 0x19b5e8]), pants: 0xffd21f, goggles: null, pattern: 'block' }, look.sex === 'woman' && { beard: 'none', hair: 'bun' });
  if (kind.scale) Object.assign(look, { head: rnd() < 0.4 ? 'ears' : 'helmet', beard: 'none', build: 'normal', figure: 'straight' });
  return look;
}

const kickersOf = (run) => (run.jumps ??= kickers.filter((k) => k.run === run));

/** Runs f with the dice of the crowd set to a seed, so everyone in a room gets the same people. */
export function seeded(seed, f) { const keep = rnd; rnd = mulberry32(seed); try { return f(rnd); } finally { rnd = keep; } }

export class Npc {
  constructor(kindName) {
    this.kind = KINDS[kindName]; this.kindName = kindName;
    this.p = new Player(this.kind.board ? 'board' : 'ski');
    this.rider = new Rider(); this.rider.dress(this.p.style, lookFor(this.kind));
    this.scale = this.kind.scale || 0.94 + rnd() * 0.1;
    this.pace = 0.85 + rnd() * 0.3; this.phase = rnd() * 6.28; this.lane = (rnd() - 0.5) * 0.7;
    this.wait = 0; this.stuck = 0; this.ragdoll = null; this.acc = 0; this.rest = 0; this.bubble = null;
    this.drop = 0;
  }
  coast(dt) {
    if ((this.skipped = (this.skipped || 0) + dt) < 0.25) return;
    const { p, run } = this, v = this.kind.speed * this.pace, now = run.v(p.pos.x, p.pos.z), z = now + (v * this.skipped) / Math.hypot(1, run.slopeX(now));
    this.skipped = 0;
    if (z > run.area.finish + 40) { this.wait = 7; return; }
    if (run.to && z > run.z1 - 25) this.run = runById[run.to];
    const { x, z: wz, yaw } = this.run.at(z, this.lane * 0.5);
    p.placeAt(x, wz); p.yaw = yaw; p.vel.set(Math.sin(yaw) * v, 0, Math.cos(yaw) * v); this.stuck = 0;
  }

  get down() { return this.p.mode === 'crash'; }

  start(run, z) {
    const { p } = this;
    p.respawn(z, run);
    const { x, z: wz, yaw } = run.at(z, this.lane);
    p.placeAt(x, wz); p.yaw = yaw; p.vel.set(Math.sin(yaw) * 3, 0, Math.cos(yaw) * 3);
    p.events.length = 0;
    this.run = run; this.wait = this.stuck = this.rest = 0; this.ragdoll = null; this.rider.reset();
  }

  think(dt, crowd, player) {
    const { p, kind } = this, input = none();
    if (this.rider.blend < 1) { input.back = true; return input; }
    // Everything here is in the frame of the mountain: v downhill, u to the left.
    const { area } = this.run, u0 = area.u(p.pos.x, p.pos.z), v0 = area.v(p.pos.x, p.pos.z);
    // Follow a branch while it lasts, then carry on down the run it joins.
    if (this.run.to && v0 > this.run.z1 - 25) this.run = runById[this.run.to];
    if (v0 > area.finish + 45) { input.back = true; this.wait += dt; return input; }
    if (this.rest > 0) { this.rest -= dt; input.back = true; return input; }
    if (kind.rests && p.speed < 14 && rnd() < dt * 0.012) this.rest = 6 + rnd() * 10;

    const run = this.run, z = v0 + Math.max(7, p.speed * 0.75), half = run.half(z) - 4;
    let side = (this.lane * 0.5 + Math.sin(v0 / kind.wave * 2 + this.phase) * kind.swing) * half, want = kind.speed * this.pace;
    if (this.leader) {
      // Ski school: trace the one in front and keep the gap.
      const l = this.leader.p, gap = Math.hypot(l.pos.x - p.pos.x, l.pos.z - p.pos.z);
      want = this.leader.down || this.leader.wait ? (gap - 4) * 1.2 : clamp(l.speed + (gap - 4.5) * 0.7, 0, 13);
      side = gap < 45 ? area.u(l.pos.x, l.pos.z) - run.x(z) : 0;
      if (area.v(l.pos.x, l.pos.z) < v0) want = 0;
    }
    let tx = run.x(z) + clamp(side, -half, half), tz = z;
    for (const k of kickersOf(run)) {
      const ku = area.u(k.x, k.z), ahead = k.v - v0;
      if (ahead < -2 || ahead > 45 || Math.abs(ku - u0) > 30) continue;
      if (kind.jumps) { if (ahead > 3) { tx = ku; tz = k.v; } } else if (Math.abs(tx - ku) < k.W) tx = ku + (tx > ku ? 1 : -1) * (k.W + 1);
    }
    // Give way to anyone close ahead, the player included.
    for (const o of crowd.near(p.pos.x, p.pos.z, 9, this, player)) {
      const dx = area.u(o.x, o.z) - u0, dz = area.v(o.x, o.z) - v0;
      if (dz > 0 && Math.abs(dx) < 3) { tx -= Math.sign(dx || this.lane) * (3.5 - Math.abs(dx)); if (dz < 5 && !this.leader) want *= 0.75; }
    }
    if (p.mode === 'air') {
      if (kind.spins && p.airTime > 0.25 && this.spin && Math.abs(p.spinTotal) < 5.7 * this.spin) input.steer = this.lane > 0 ? 1 : -1;
      return input;
    }
    this.spin = rnd() < 0.3 ? 0 : 1;
    const err = wrapAngle(area.yaw + Math.atan2(tx - u0, tz - v0) - p.yaw);
    input.steer = clamp(err * 2.6, -1, 1);
    if (p.speed > want * 1.08) input.back = true;
    else if (p.speed < Math.min(want * 0.8, 5) || (want > 20 && p.speed < want)) input.fwd = true;
    if (rnd() < kind.fall * dt * clamp(p.speed / 6, 0, 1.6)) p.crash('');
    return input;
  }

  update(dt, crowd, player, near) {
    const { p } = this;
    if (this.down) {
      if (!this.fallen) { // the moment of falling
        this.fallen = 0.001;
        if (near) { this.ragdoll = new Ragdoll(this.rider.joints, p.vel, 1 / 60); this.rider.startCrash(p.vel); }
        crowd.say(this, pick(this.kind.say));
      }
      this.fallen += dt;
      if (this.ragdoll) {
        this.ragdoll.step(1 / 60, PHYS.gravity);
        const j = this.ragdoll.p.pelvis; p.prev.copy(p.pos); p.pos.copy(j);
      }
      if (this.ragdoll ? this.ragdoll.settled && this.fallen > 2.2 : this.fallen > 3.5) {
        if (this.ragdoll) this.rider.endCrash();
        p.placeAt(p.pos.x, p.pos.z); p.faceDownhill();
        this.ragdoll = null; this.fallen = 0; this.stuck = 0;
      }
      return;
    }
    p.step(1 / 60, this.think(dt, crowd, player));
    for (const e of p.events) if (e.type === 'land') this.rider.landDip = 0.2;
    if (!this.down) p.events.length = 0;
    this.stuck = p.speed < 0.4 && !this.wait && this.rest <= 0 && !this.leader ? this.stuck + dt : 0;
  }
}

/** Someone who never rides: strolls through the village or stands and sits around. */
class Bystander {
  constructor(x, z, yaw, mode) {
    this.p = new Player(rnd() < 0.4 ? 'board' : 'ski'); this.p.onFoot = true; this.p.placeAt(x, z); this.p.yaw = yaw;
    this.rider = new Rider(); this.rider.dress(this.p.style, lookFor({}));
    this.scale = rnd() < 0.15 ? 0.7 : 0.94 + rnd() * 0.1;
    this.mode = mode; this.noGear = true; this.drop = 0; this.pause = rnd() * 4; this.goal = null;
    if (mode === 'sit') { this.p.mode = 'lift'; this.p.riding = true; }
  }
  update(dt) {
    if (this.mode !== 'walk') return;
    const { p } = this;
    if (!this.goal && (this.pause -= dt) < 0) this.goal = { x: clamp(p.pos.x + (rnd() - 0.5) * 120, STREET.x0 + 8, STREET.x1 - 8), z: STREET.z + (rnd() - 0.5) * 8, t: 40 };
    const input = none();
    if (this.goal) {
      const dx = this.goal.x - p.pos.x, dz = this.goal.z - p.pos.z;
      if (Math.hypot(dx, dz) < 1.5 || (this.goal.t -= dt) < 0) { this.goal = null; this.pause = 1 + rnd() * 6; } else { input.fwd = true; input.camYaw = Math.atan2(dx, dz); }
    }
    p.step(1 / 60, input);
    if (p.mode === 'crash') p.placeAt(p.pos.x, p.pos.z);
    p.events.length = 0;
  }
}

// ---- Drawing: every body part becomes one instanced mesh with a tint per person
const WHITE = 0xffffff, HARD = 'hard', SOFT = 'soft';
const BEARDS = ['full', 'long', 'mustache', 'goatee'], HAIRS = ['short', 'side', 'long', 'waves', 'bob', 'pony', 'twin', 'bun', 'plait', 'braids', 'dreads', 'curly', 'afro', 'mohawk'], UNDER = ['long', 'waves', 'bob', 'twin', 'plait', 'pony', 'bun', 'braids', 'dreads', 'curly'];
/** Two tints per person: vertices say which one they take, everything else keeps its own colour. */
function tinted() {
  return bodyMaterial('crowd', { vertexTop: 'attribute float role; attribute vec3 tintB;', tint: 'vColor = vec4(color, 1.0);\nif (role > 1.5) vColor.rgb *= tintB; else if (role > 0.5) vColor.rgb *= instanceColor.rgb;' });
}
/** People beside you: how many at most and how near, in metres. */
const NEXT = 8, BESIDE = 9;
/** Builds with fewer corners, whatever the player uses. */
function sparing(f) { const was = lean.on; lean.on = true; try { return f(); } finally { lean.on = was; } }
class Bodies {
  /** level: 2 as fine as a player, for the few right beside you; 1 up close; 0 for people far away.
   *  Every piece is made the first time somebody wears it. */
  constructor(scene, mat, level) {
    this.mat = mat; this.sets = {}; this.recipes = {}; this.scene = scene; this.level = level; this.most = [MAX, 40, NEXT][level];
    const look = { ...DEFAULT_LOOK, pack: 'none', neck: 'none' }, built = {}, whole = (style) => (built[style] ??= sparing(() => buildParts(style, look, level))), ski = (k) => () => whole('ski')[k], board = (k) => () => whole('board')[k], make = crowdPieces(look, level);
    const J = { jacket: 1, accent: 2 }, T = { pants: 1, accent: 2 }, G = { gear: 1, gear2: 2 };
    for (const [name, part, roles] of [['pelvis_man', () => make.pelvis('man'), T], ['pelvis_woman', () => make.pelvis('woman'), T], ['foL', ski('foL'), J], ['foR', ski('foR'), J], ['haL', ski('haL'), { gloves: 1 }], ['haR', ski('haR'), { gloves: 1 }], ['thL', ski('thL'), T], ['thR', ski('thR'), T], ['shL', ski('shL'), T], ['shR', ski('shR'), T], ['po', ski('poL'), { poles: 1, gear2: 2 }], ['ski', ski('skiL'), G], ['board', board('board'), G]]) this.add(name, part, roles, ['po', 'ski'].includes(name) ? 2 : 1);
    this.add('boot_ski', ski('boL'), { boots: 1, accent: 2 }, 2); this.add('boot_board', board('boL'), { boots: 1, accent: 2 }, 2);
    for (const p of PATTERNS) { for (const f of ['man', 'woman']) this.add(`torso_${p}_${f}`, () => make.torso(p, f), J); this.add('up_' + p, () => make.upper(p), J, 2); }
    for (const m of ['smile', 'grin', 'grim', 'tongue']) for (const f of ['man', 'woman']) this.add(`face_${m}_${f}`, () => make.face(m, f), { skin: 1, hair: 2 });
    for (const b of BEARDS) this.add('beard_' + b, () => make.beard(b), { hair: 1 });
    for (const h of HAIRS) this.add('hair_' + h, () => make.hair(h, false), { hair: 1, accent: 2 });
    for (const h of UNDER) this.add('under_' + h, () => make.hair(h, true), { hair: 1, accent: 2 });
    for (const h of [...HELMETS, 'beanie', 'cap', 'headband', 'santa']) this.add('hat_' + h, () => make.hat(h), h === 'visor' ? { lid: 1, lid2: 2, goggles: 2 } : { lid: 1, lid2: 2 });
    for (const [g, k, head] of [['goggles', HARD, 'helmet'], ['goggles', SOFT, 'beanie'], ['up', HARD, 'helmet'], ['up', SOFT, 'beanie'], ['shades', SOFT, 'beanie']]) this.add(`eyes_${g}_${k}`, () => make.eyewear(g, head), { goggles: 1, strap: 2 });
    for (const h of ['long', 'pony']) this.add('mane_' + h, () => make.mane(h), { hair: 1 });
    this.add('scarf', () => make.scarf(), { scarf: 1 }); this.add('buff', () => make.buff(), { scarf: 1 }); this.add('pack', () => make.pack(), { packColor: 1, accent: 2 });
  }
  add(name, part, roles, per = 1) { this.recipes[name] = { part, roles, per }; }
  make(name) {
    const { part, roles, per } = this.recipes[name], m = new THREE.InstancedMesh(bake(sparing(part), roles), this.mat, this.most * per);
    m.frustumCulled = false; m.castShadow = this.level > 0; m.count = 0; m.visible = false;
    m.setColorAt(0, new THREE.Color());
    m.geometry.setAttribute('tintB', m.tintB = new THREE.InstancedBufferAttribute(new Float32Array(this.most * per * 3), 3));
    m.worn = new Int32Array(this.most * per * 2).fill(-1); m.fresh = 0; // colours sent last, and how many of them are new
    this.sets[name] = m; this.scene.add(m); return m;
  }
  /** Makes one piece nobody has worn yet; false when there is none left. */
  ahead() { this.wanted ??= Object.keys(this.recipes); while (this.wanted.length) { const k = this.wanted.pop(); if (!this.sets[k]) { this.make(k); return true; } } return false; }
  begin() { for (const k in this.sets) this.sets[k].count = 0; }
  put(set, part, color, second, base, scale) {
    const m = this.sets[set] ?? this.make(set);
    if (m.count >= m.instanceMatrix.count) return;
    part.updateMatrix();
    M.copy(part.matrix);
    if (scale !== 1) M.premultiply(S1.makeScale(scale, scale, scale).setPosition(base.x * (1 - scale), base.y * (1 - scale), base.z * (1 - scale)));
    m.setMatrixAt(m.count, M); const i = m.count++, w = m.worn;
    if (w[i * 2] !== color || w[i * 2 + 1] !== second) { w[i * 2] = color; w[i * 2 + 1] = second; m.setColorAt(i, C.setHex(color)); C.setHex(second).toArray(m.tintB.array, i * 3); m.fresh = i + 1; }
  }
  draw(o, base) {
    const P = o.rider.parts, k = o.rider.look, s = o.scale, her = isWoman(k), { wide, arm, leg, head } = sizes(k), H = P.head, hat = k.head !== 'hair';
    P.torso.scale.set(wide, 1, wide); P.pelvis.scale.set(wide, 1, wide); H.scale.setScalar(head);
    const set = (name, part, a, b = WHITE) => this.put(name, part, a, b, base, s);
    set(`torso_${k.pattern}_${her && k.figure === 'waist' ? 'woman' : 'man'}`, P.torso, k.jacket, k.accent); set(`pelvis_${her && k.figure === 'waist' ? 'woman' : 'man'}`, P.pelvis, k.pants, k.accent);
    if (k.neck === 'scarf') set('scarf', P.torso, k.scarf); if (k.pack !== 'none' && !this.carrying(o)) set('pack', P.torso, k.packColor, k.accent);
    set(`face_${k.mouth}_${her ? 'woman' : 'man'}`, H, k.skin, k.hairColor);
    if (!her && this.recipes['beard_' + k.beard]) set('beard_' + k.beard, H, k.hairColor);
    if (hat) set('hat_' + k.head, H, k.lid, k.head === 'visor' ? k.goggles ?? 0x30343f : k.lid2);
    const hair = (hat && k.head !== 'headband' ? 'under_' : 'hair_') + k.hair; if (this.recipes[hair]) set(hair, H, k.hairColor, k.accent);
    if (MANE[k.hair] && k.pack === 'none') set('mane_' + MANE[k.hair], P.torso, k.hairColor);
    if (k.neck === 'buff') set('buff', H, k.scarf);
    if (k.goggles !== null && k.head !== 'visor') { const hard = HELMETS.includes(k.head) ? HARD : SOFT, kind = k.glasses === 'up' && !hat ? 'goggles' : k.glasses; set(`eyes_${kind}_${kind === 'shades' ? SOFT : hard}`, H, k.goggles, k.accent); }
    for (const e of ['L', 'R']) {
      P['up' + e].scale.set(arm, 1, arm); P['fo' + e].scale.set(arm, 1, arm); P['th' + e].scale.set(leg, 1, leg); P['sh' + e].scale.set(leg, 1, leg);
      set('up_' + k.pattern, P['up' + e], k.jacket, k.accent); set('fo' + e, P['fo' + e], k.jacket, k.accent); set('ha' + e, P['ha' + e], k.gloves);
      set('th' + e, P['th' + e], k.pants, k.accent); set('sh' + e, P['sh' + e], k.pants, k.accent); set('boot_' + (P.board ? 'board' : 'ski'), P['bo' + e], k.boots, k.accent);
      if (o.noGear || !P['ski' + e]) continue;
      set('ski', P['ski' + e], k.gear, k.gear2); if (P['po' + e].visible) set('po', P['po' + e], k.poles, k.gear2);
    }
    if (P.board && !o.noGear) set('board', P.board, k.gear, k.gear2);
  }
  carrying(o) { return !o.noGear && o.p.onFoot; }
  end() {
    for (const k in this.sets) {
      const m = this.sets[k]; m.visible = m.count > 0;
      if (!m.count) continue;
      sendFirst(m.instanceMatrix, m.count); if (m.fresh) { sendFirst(m.instanceColor, m.fresh, true); sendFirst(m.tintB, m.fresh, true); m.fresh = 0; }
    }
  }
}
const M = new THREE.Matrix4(), S1 = new THREE.Matrix4(), C = new THREE.Color(), base = new THREE.Vector3(), view = new THREE.Vector3(), rel = new THREE.Vector3();

export class Crowd {
  /** scene is optional so tests can run the behaviour alone. */
  constructor(scene, seed = 5) {
    rnd = mulberry32(seed);
    this.pack = null; // the bots of a mass race
    this.npcs = []; this.still = []; this.sitters = new Map(); this.shouts = []; this.acc = 0; this.scene = scene; this.far = FAR;
    this.taken = []; // chairs real players sit on
    for (const [name, k] of Object.entries(KINDS)) for (let i = 0; i < k.n; i++) {
      const n = new Npc(name), run = pick(runs.filter((r) => k.levels.includes(r.level)));
      n.start(run, run.z0 + 40 + rnd() * (run.z1 - run.z0 - 120));
      this.npcs.push(n);
    }
    // Ski school: an instructor in red and five kids in a snake behind.
    let prev = null;
    for (let i = 0; i < 6; i++) {
      const n = new Npc('kid'), z = -300 - i * 5;
      if (!i) { n.scale = 1; n.rider.dress('ski', { ...DEFAULT_LOOK, jacket: 0xd8202f, pants: 0xd8202f, head: 'helmet', lid: 0xd8202f }); }
      n.kind = { ...KINDS.kid, speed: 6, fall: i ? 0.004 : 0, swing: 0.6 }; n.leader = prev; n.pace = 0.8; n.lane = 0; n.phase = 0; n.school = true;
      n.start(runById.olang, z); this.npcs.push(n); prev = n;
    }
    for (let i = 0; i < 14; i++) this.still.push(new Bystander(STREET.x0 + 20 + rnd() * (STREET.x1 - STREET.x0 - 40), STREET.z + (rnd() - 0.5) * 7, rnd() * 6, 'walk'));
    for (const h of hangouts) if (rnd() < 0.8) this.still.push(new Bystander(h.x, h.z, h.yaw, 'stand'));
    for (const s of seats) if (rnd() < 0.42) { const b = new Bystander(s.x, s.z, s.yaw, 'sit'); b.drop = -s.up; this.still.push(b); }
    // A short queue at every lift.
    for (const l of lifts) for (let i = 0; i < 3; i++) { const q = l.point(-1 - i * 1.7, (l.drag ? 2.6 : 5) + rnd() * 0.8), b = new Bystander(q.x, q.z, l.yaw, 'stand'); b.noGear = false; b.p.onFoot = false; b.p.placeAt(q.x, q.z); b.p.yaw = l.yaw; this.still.push(b); }
    // Little groups deciding where to go, at the top of every lift and by the summit sign.
    for (const [x, z] of [...lifts.map((l) => { const q = l.point(l.L + 1, 17); return [q.x, q.z]; }), [30, -1428], [-24, -1440]]) {
      const n = 2 + Math.floor(rnd() * 3);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.28 + rnd() * 0.5, b = new Bystander(x + Math.sin(a) * 1.7, z + Math.cos(a) * 1.7, a + Math.PI, 'stand');
        b.noGear = false; b.p.onFoot = false; b.p.placeAt(b.p.pos.x, b.p.pos.z); b.p.yaw = a + Math.PI; this.still.push(b);
      }
    }
    for (const f of [...FANS, ...BOB_FANS]) { const b = new Bystander(f.x, f.z, f.yaw, 'sit'); b.drop = -f.up; this.still.push(b); } // by the rink and the biathlon track
    if (scene) { const mat = tinted(); this.beside = new Bodies(scene, mat, 2); this.close = new Bodies(scene, mat, 1); this.distant = new Bodies(scene, mat, 0); }
  }

  /** Prepares clothes, hair and hats for so many milliseconds, so nobody new in view makes the game stutter. False when all is ready. */
  warm(ms) { const end = performance.now() + ms, all = [this.distant, this.close, ...(this.rich ? [this.beside] : [])]; do { if (!all.some((b) => b.ahead())) return false; } while (performance.now() < end); return true; }

  say(npc, text) { npc.bubble = { text, t: 2.6 }; }

  near(x, z, r, self, player) {
    const out = [];
    for (const n of this.npcs) if (n !== self && Math.abs(n.p.pos.x - x) < r && Math.abs(n.p.pos.z - z) < r) out.push(n.p.pos);
    if (player && Math.abs(player.pos.x - x) < r && Math.abs(player.pos.z - z) < r) out.push(player.pos);
    return out;
  }

  /** Puts someone who finished or got stuck back at the top of a run, out of the player's sight. */
  recycle(n, player) {
    if (Math.hypot(n.p.pos.x - player.pos.x, n.p.pos.z - player.pos.z) < 70) return;
    if (n.school) {
      if (n.leader) return; // the instructor takes the whole class along
      const at = runById.olang, z = -1330;
      const top = at.at(z);
      if (Math.hypot(top.x - player.pos.x, top.z - player.pos.z) < 140) return;
      this.npcs.filter((o) => o.school).forEach((o, i) => o.start(at, z - i * 5));
      return;
    }
    // Most go back to the mountain the player is on.
    const here = areaAt(player.pos.x, player.pos.z);
    for (let i = 0; i < 5; i++) {
      const run = pick(runs.filter((r) => n.kind.levels.includes(r.level) && (r.area === here || i > 3))) || pick(runs), z = run.from ? run.z0 + 30 : run.area.V[0] + 30 + rnd() * 30, at = run.at(z);
      if (Math.hypot(at.x - player.pos.x, at.z - player.pos.z) > 130) { n.start(run, z); return; }
    }
  }

  /** Keeps the player's surroundings lively: moves someone from far away to just out of sight on the same run. */
  gather(player) {
    const px = player.pos.x, pz = player.pos.z, dist = (n) => Math.hypot(n.p.pos.x - px, n.p.pos.z - pz);
    const { run, dist: off } = nearestRun(px, pz), { area } = run, v0 = area.v(px, pz), moving = player.vel.x * area.sin + player.vel.z * area.cos > 7;
    if (off > 60) return;
    // Those left behind are no company for someone riding away from them.
    const here = this.npcs.filter((n) => { const v = area.v(n.p.pos.x, n.p.pos.z), dz = v - v0; return dz > (moving ? -60 : -260) && dz < 390 && Math.abs(area.u(n.p.pos.x, n.p.pos.z) - run.x(v)) < 60; });
    if (here.length >= COMPANY) return;
    const far = this.npcs.filter((n) => !n.school && !n.down && dist(n) > 450 && (run.level !== 'black' || n.kind.speed > 8));
    if (!far.length) return;
    // Ahead of a moving player, uphill of one who stands around.
    const z = v0 + (moving || rnd() < 0.3 ? VIEW + 10 + rnd() * 40 : -170 - rnd() * 60);
    if (z < run.z0 + 20 || z > run.z1 - 60) return;
    const at = run.at(z);
    if (Math.hypot(at.x - px, at.z - pz) < 160) return;
    pick(far).start(run, z);
  }

  /** Advances everyone. player is the local Player. */
  update(dt, player) {
    this.acc = Math.min(this.acc + dt, 0.1);
    if ((this.look = (this.look || 0) + dt) > 0.4) { this.look = 0; if (!this.pack) this.gather(player); }
    while (this.acc >= 1 / 60) {
      this.acc -= 1 / 60;
      this.pack?.step(1 / 60, this, player);
      for (const n of this.npcs) {
        const d = Math.hypot(n.p.pos.x - player.pos.x, n.p.pos.z - player.pos.z);
        if (d > this.far && !n.down && n.p.mode === 'ground') n.coast(1 / 60); else n.update(1 / 60, this, player, d < 160);
        if (n.wait > 6 || n.stuck > 7) this.recycle(n, player);
        if (n.bubble && (n.bubble.t -= 1 / 60) <= 0) n.bubble = null;
      }
      for (const g of this.guests) { g.update(1 / 60, this, player, Math.hypot(g.p.pos.x - player.pos.x, g.p.pos.z - player.pos.z) < 160); if (g.bubble && (g.bubble.t -= 1 / 60) <= 0) g.bubble = null; }
      for (const b of this.still) if (b.bubble && (b.bubble.t -= 1 / 60) <= 0) b.bubble = null;
      for (const b of this.still) if (Math.abs(b.p.pos.x - player.pos.x) < 260 && Math.abs(b.p.pos.z - player.pos.z) < 260) b.update(1 / 60);
    }
  }

  /** Bumps between the player and people. Returns the one hit hard enough to fall. */
  collide(player) {
    if (player.mode === 'crash' || player.mode === 'lift') return null;
    if (this.pack?.collide(player)) return this.pack;
    for (const o of [...this.npcs, ...this.guests, ...this.still]) {
      const dx = player.pos.x - o.p.pos.x, dz = player.pos.z - o.p.pos.z, d = Math.hypot(dx, dz);
      if (d > 0.75 || Math.abs(player.pos.y - o.p.pos.y) > 1.5 || o.mode === 'sit' || o.down) continue;
      const nx = d ? dx / d : 1, nz = d ? dz / d : 0;
      const into = -((player.vel.x - o.p.vel.x) * nx + (player.vel.z - o.p.vel.z) * nz);
      player.pos.x += nx * (0.76 - d); player.pos.z += nz * (0.76 - d);
      if (player.mode !== 'air') player.pos.y = surfaceHeight(player.pos.x, player.pos.z);
      if (into <= 0) continue;
      player.vel.x += nx * into; player.vel.z += nz * into;
      if (into < 5 || player.onFoot || o.soft) continue;
      if (o.kind) { o.p.vel.x -= nx * into * 0.6; o.p.vel.z -= nz * into * 0.6; o.p.crash(''); } else this.say(o, pick(['Ej, pazi!', 'Polako!', 'Gdje gledaš?!']));
      return o;
    }
    return null;
  }

  /** People with work for you, see missions.js. */
  guests = [];
  /** Everybody on the snow who is drawn. */
  get riding() { return [...(this.pack?.bots || []), ...this.guests, ...this.npcs]; }

  /** Up to what distance, and for how many people, the finer bodies are drawn. */
  fine = [34, 38];
  /** Whether those right beside you get the finest bodies. */
  rich = false;

  /** cast: people from a replay, [{ key, rider, base }], drawn instead of those riding now */
  draw(dt, cam, forward, cast = null) {
    const { close, distant } = this, G = PHYS.gravity;
    close.begin(); distant.begin(); this.beside.begin(); this.near1 = this.near2 = 0;
    // Where seen() left off, rel is the way from the camera.
    this.body = (o) => (this.rich && rel.lengthSq() < BESIDE ** 2 && this.near2++ < NEXT ? this.beside : rel.lengthSq() < this.fine[0] ** 2 && this.near1++ < this.fine[1] ? close : distant).draw(o, base);
    const seen = (p, range) => {
      rel.set(p.x - cam.x, p.y - cam.y, p.z - cam.z);
      const d = rel.length();
      return d < range && (d < 14 || rel.dot(forward) > d * 0.25);
    };
    this.shouts.length = 0;
    this.shot = (this.shot || 0) + 1;
    if (cast) for (const { key, base: b } of cast) { if (seen(b, VIEW)) { base.copy(b); this.body(key); } }
    else for (const n of this.riding) {
      const { p, rider } = n;
      base.lerpVectors(p.prev, p.pos, this.acc * 60);
      if (n.ragdoll) rider.animateCrash(dt, n.ragdoll, G);
      else if (seen(p.pos, VIEW)) {
        // Boarders rest sitting in the snow.
        const sitting = n.rest > 1 && p.speed < 0.5 && p.mode === 'ground', mode = p.mode; // the pose is in rider.js
        p.resting = sitting;
        if (mode === 'drive') drawSeated(rider, dt, p, base, G); else if (mode !== 'crash') rider.animate(dt, p, base, G);
      } else if (rel.lengthSq() < 1600 && p.mode !== 'crash' && p.mode !== 'drive') rider.animate(dt, p, base, G); // behind the camera, but a replay may look that way
      else continue;
      n.shot = this.shot; if (!seen(p.pos, VIEW)) continue;
      this.body(n);
      this.shout(n);
    }
    for (const b of this.still) {
      const range = b.mode === 'walk' ? 200 : SEATED_VIEW;
      if (!seen(b.p.pos, range)) continue;
      base.lerpVectors(b.p.prev, b.p.pos, b.mode === 'walk' ? this.acc * 60 : 1); base.y -= b.drop;
      b.rider.animate(dt, b.p, base, G); this.body(b);
      this.shout(b);
    }
    this.drawSitters(dt, seen, G, cam);
    close.end(); distant.end(); this.beside.end();
    this.shouts.sort((a, b) => a.d - b.d);
  }

  /** Those around a place whose bodies are up to date, nearest first, for the replay. */
  around(at, most) {
    const out = []; for (const n of this.riding) if (n.shot === this.shot) { const d = n.p.pos.distanceTo(at); if (d < 80) out.push([d, n]); }
    return out.sort((a, b) => a[0] - b[0]).slice(0, most).map(([, n]) => ({ key: n, rider: n.rider, base: n.p.pos }));
  }

  shout(o) {
    const h = o.rider.joints.head, d = rel.length(); // rel was set by the visibility check
    if (o.bubble && d < 60) this.shouts.push({ text: o.bubble.text, d, x: h.x, y: h.y + 0.25, z: h.z });
  }

  /** People on the lifts. Who sits where follows from the chair number, so everyone sees the same. */
  drawSitters(dt, seen, G, cam) {
    const at = {};
    lifts.forEach((l, li) => {
      if (l.drag) l.taken = new Set(this.taken.filter((c) => c.lift === l).map((c) => c.chair));
      for (const i of l.chairsNear(cam.x, cam.z, SEATED_VIEW)) {
        const mix = Math.imul(i + 1, 2654435761 + li * 97) >>> 0;
        if (!crowdOn(li, i) || this.taken.some((c) => c.chair === i && c.lift === l)) continue;
        l.at(l.chair(i), at);
        onSeat(l, at, 0, view);
        // Uphill side only; nobody rides back down.
        const up = ((l.chair(i) % l.loop) + l.loop) % l.loop;
        if (up < 6 || up > l.L - 5 || !seen(view, SEATED_VIEW)) continue;
        const pair = mix % 7 < 4 && l.kind !== 'plate' ? [-0.45, 0.45] : [0];
        pair.forEach((side, k) => {
          const id = li * 1000 + i * 2 + k;
          let s = this.sitters.get(id);
          if (!s) {
            const keep = rnd; rnd = mulberry32(id + 7);
            s = { rider: new Rider(), scale: rnd() < 0.15 ? 0.75 : 1, p: { mode: 'lift', riding: true, onFoot: false, airborne: false, fakie: false, up: new THREE.Vector3(0, 1, 0), flip: 0, yaw: 0, yawRate: 0, speed: 0 } };
            s.rider.dress(rnd() < 0.4 ? 'board' : 'ski', lookFor({})); rnd = keep;
            this.sitters.set(id, s);
          }
          s.p.yaw = at.yaw; s.p.tow = l.drag;
          base.copy(view).addScaledVector(rel.set(Math.cos(at.yaw), 0, -Math.sin(at.yaw)), side);
          if (l.drag) { base.y = getTerrainHeight(base.x, base.z); surfaceNormal(base.x, base.z, s.p.up); }
          drawRide(s.rider, dt, s.p, base, G, l.kind === 'gondola'); rel.copy(base).sub(cam); this.body(s);
        });
      }
    });
  }
}
