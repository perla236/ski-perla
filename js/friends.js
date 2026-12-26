// Other real players: drawn like you, with their nickname over the head.
import { isDeep } from './rooms.js';
import { snowAt, sinkOf } from './snow.js';
import * as THREE from '../vendor/three.module.js';
import { Rider } from './rider.js';
import { Ragdoll } from './ragdoll.js';
import { Label } from './labels.js';
import { PHYS } from './config.js';
import { lifts, onSeat } from './lifts.js';
import { surfaceHeight } from './world.js';
import { numberOf } from './net.js';
import { drawSeated, drawRide, stow } from './garage.js';

const SEEN = 700, STEP = 1 / 60, seat = {}, shift = new THREE.Vector3(), still = new THREE.Vector3();

/** A nickname with the letters of the club in front. */
export const tagged = (nick, club) => (club?.tag ? `${club.tag} · ${nick}` : nick);
class Friend {
  constructor(scene, peer) {
    this.peer = peer; this.scene = scene; this.num = numberOf(peer.id); this.parked = null;
    this.rider = new Rider(scene); this.rider.root.visible = false;
    this.name = new Label(scene); this.name.sprite.material.depthTest = false; // findable behind a ridge
    this.speech = new Label(scene); this.talk = 0;
    this.ragdoll = null; this.spray = { carry: 0 }; this.acc = 0; this.chair = null; this.here = false;
    this.p = {
      pos: new THREE.Vector3(), prev: new THREE.Vector3(), vel: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), normal: new THREE.Vector3(0, 1, 0), mode: 'ground', style: peer.style, skid: 0,
      get speed() { return this.vel.length(); },
      get fakie() { return Math.hypot(this.vel.x, this.vel.z) > 2 && this.vel.x * Math.sin(this.yaw) + this.vel.z * Math.cos(this.yaw) < 0; },
    };
    this.dress();
  }
  dress() {
    this.name.set(tagged(this.peer.nick, this.peer.club));
    if (this.ragdoll) { this.ragdoll = null; this.rider.reset(); }
    this.style = this.p.style; this.rider.dress(this.style, this.peer.look);
  }

  /** boat: where the vehicle this one sits in is drawn. */
  update(dt, now, cam, effects, boat, hold) {
    const s = this.peer.line.at(now), { p, rider } = this;
    if (!s) return;
    const n = s.n, before = p.mode;
    this.here = true;
    for (const k of ['mode', 'onFoot', 'footAir', 'jumpHeld', 'braking', 'tuck', 'pushing', 'airborne', 'riding', 'powder', 'manual', 'grinding', 'grab', 'sip', 'gesture', 'aim', 'toast', 'torch', 'warm', 'sport', 'craft']) p[k] = s[k];
    p.fly = p.mode === 'fly' ? (p.fly || { open: 0, time: 0 }) : null; if (p.fly) p.fly.kind = s.small ? 'wing' : 'chute';
    p.style = s.board ? 'board' : 'ski';
    p.pos.set(n[0], n[1], n[2]); p.vel.set(n[3], n[4], n[5]); p.up.set(n[6], n[7], n[8]).normalize();
    [p.yaw, p.flip, p.yawRate, p.flipRate] = n.slice(9);
    if (p.style !== this.style) this.dress();
    const held = hold?.(this.peer.id); if (held) { p.craft = held.craft; p.mode = 'drive'; } // in a bob of the game I am in
    const lead = held || p.craft && p.craft.host !== this.num && boat(p.craft.host);
    if (lead) { p.pos.copy(lead.pos); p.up.copy(lead.up); p.yaw = lead.yaw; p.vel.copy(lead.vel); }
    if (p.mode !== 'lift' || !p.riding) this.chair = null; else if (!this.chair) this.chair = chairAt(p.pos);
    p.tow = !!this.chair?.lift.drag;
    if (this.chair) sitOn(this.chair, p.pos, rider.look?.pack !== 'none'); // the network runs late, the chair does not

    const far = Math.hypot(p.pos.x - cam.x, p.pos.y - cam.y, p.pos.z - cam.z), show = far < SEEN;
    rider.root.visible = show;
    if (p.mode === 'crash' && !this.ragdoll && before !== 'crash' && show) {
      this.ragdoll = new Ragdoll(rider.joints, p.vel, STEP); rider.startCrash(p.vel); effects.burst(p.pos, p.vel, 60);
    } else if (this.ragdoll && (p.mode !== 'crash' || !show)) { this.ragdoll = null; rider.endCrash(); }
    if (this.ragdoll) {
      for (this.acc = Math.min(this.acc + dt, 0.1); this.acc >= STEP; this.acc -= STEP) {
        this.ragdoll.step(STEP, PHYS.gravity);
        // Tumbles on its own, but stays where the player really is.
        shift.copy(p.pos).sub(this.ragdoll.p.pelvis).multiplyScalar(0.12);
        for (const k in this.ragdoll.p) { this.ragdoll.p[k].add(shift); this.ragdoll.old[k].add(shift); }
      }
      rider.animateCrash(dt, this.ragdoll, PHYS.gravity);
    } else if (show && p.mode !== 'crash') {
      if (p.craft) drawSeated(rider, dt, p, p.pos, PHYS.gravity); else if (p.mode === 'lift' && p.riding && !isDeep(p.pos.y)) drawRide(rider, dt, p, p.pos, PHYS.gravity, this.chair?.lift.kind === 'gondola'); else { stow(rider, isDeep(p.pos.y) || this.light); rider.animate(dt, p, p.pos, PHYS.gravity); }
      if (far < 120) { p.snow = { sink: p.mode === 'ground' ? sinkOf(snowAt(p.pos.x, p.pos.z, SNOW), Math.hypot(p.vel.x, p.vel.z)) : 0 }; p.skid = p.mode === 'ground' ? Math.abs(p.vel.x * Math.cos(p.yaw) - p.vel.z * Math.sin(p.yaw)) : 0; effects.spray(dt, p, p.pos, this.spray); effects.follow(this.peer.id, p, p.pos); }
    }
    const h = show && !(p.mode === 'crash' && !this.ragdoll) ? rider.joints.head : null, x = h ? h.x : p.pos.x, y = (h ? h.y : p.pos.y + 1.7) + 0.25, z = h ? h.z : p.pos.z;
    this.name.at(x, y, z, cam, 1.6); if (this.under || this.veil === 'all') { rider.root.visible = false; this.name.hide(); this.speech.hide(); return; } // under an avalanche, or hidden in the game
    if (this.veil) { this.name.hide(); this.speech.hide(); return; }
    this.talk -= dt;
    if (this.talk > 0 && far < 150) this.speech.at(x, y + this.name.sprite.scale.y * 1.1, z, cam, 1.8); else this.speech.hide();
  }
  say(text) { this.speech.raw = true; this.speech.set(text, 'say'); this.talk = 3 + text.length * 0.06; }
  remove() {
    this.rider.dispose();
    for (const l of [this.name, this.speech]) l.dispose();
  }
}

/** Moves a delayed position onto the chair itself, keeping the side they sit on. */
const spot = {};
export function sitOn({ lift, chair }, pos, pack = false) {
  lift.at(lift.chair(chair), seat);
  const rx = Math.cos(seat.yaw), rz = -Math.sin(seat.yaw), side = Math.max(-0.7, Math.min(0.7, (pos.x - seat.x) * rx + (pos.z - seat.z) * rz));
  onSeat(lift, seat, side, pos, pack);
}

/** The chair someone sits on, so nobody from the crowd is drawn in the same seat. */
export function chairAt(pos) {
  let best = null, near = 9; // chairs are 28 m apart, but the ropes of a lift run close together at its ends
  for (const lift of lifts) for (const i of lift.chairsNear(pos.x, pos.z, 14)) {
    onSeat(lift, lift.at(lift.chair(i), seat), 0, spot);
    const d = Math.hypot(spot.x - pos.x, spot.y - pos.y, spot.z - pos.z);
    if (d < near) { near = d; best = { lift, chair: i }; }
  }
  return best;
}

const SNOW = {};
export class Friends {
  constructor(scene, effects) { this.scene = scene; this.effects = effects; this.all = new Map(); }
  get list() { return [...this.all.values()]; }
  add(peer) { this.all.set(peer.id, new Friend(this.scene, peer)); }
  change(peer) { this.all.get(peer.id)?.dress(); }
  remove(peer) { this.all.get(peer.id)?.remove(); this.all.delete(peer.id); }
  /** me: { num, p }. Drivers first, so whoever rides along sits still in the vehicle. */
  update(dt, now, cam, me, hold) {
    const boat = (num) => (me && num === me.num ? me.p : this.list.find((f) => f.num === num && f.here && f.p.craft?.host === num)?.p), guest = (f) => (f.p.craft && f.p.craft.host !== f.num ? 1 : 0);
    for (const f of this.list.sort((a, b) => guest(a) - guest(b))) f.update(dt, now, cam, this.effects, boat, hold);
  }

  /** Where to sit when several share a chair: metres to the side, the same for everyone. */
  seatFor(id, pos) {
    const ids = [id];
    for (const f of this.all.values()) if (f.here && f.p.mode === 'lift' && f.p.pos.distanceTo(pos) < 3) ids.push(f.peer.id);
    ids.sort();
    return (ids.indexOf(id) - (ids.length - 1) / 2) * (ids.length > 2 ? 0.6 : 0.85);
  }

  /** Shoving in a mass race: only the one who was run into falls. Returns that nickname. */
  shove(me, ids, clash) {
    if (me.mode === 'crash' || me.mode === 'lift') return null;
    for (const { p, here, peer } of this.all.values()) {
      if (!here || !ids.has(peer.id) || p.mode === 'crash' || p.mode === 'lift') continue;
      const c = clash(me, p, me.mode === 'drive' || p.mode === 'drive' ? 1.5 : 0.8); if (!c) continue;
      me.pos.x += c.nx * c.depth / 2; me.pos.z += c.nz * c.depth / 2;
      if (me.mode === 'ground') me.pos.y = surfaceHeight(me.pos.x, me.pos.z);
      if (c.into <= 0) continue;
      me.vel.x += c.nx * c.into * 0.6; me.vel.z += c.nz * c.into * 0.6;
      if (c.me) return peer.nick;
    }
    return null;
  }

  /** Keeps players from standing in each other. Returns the nickname of anyone hit hard. */
  collide(me) {
    if (me.mode === 'crash' || me.mode === 'lift' || me.mode === 'drive') return null;
    for (const { p, here, peer } of this.all.values()) {
      if (!here || p.mode === 'crash' || p.mode === 'lift' || p.mode === 'drive') continue;
      const dx = me.pos.x - p.pos.x, dz = me.pos.z - p.pos.z, d = Math.hypot(dx, dz);
      if (d > 0.7 || Math.abs(me.pos.y - p.pos.y) > 1.5) continue;
      const nx = d > 0.01 ? dx / d : 1, nz = d > 0.01 ? dz / d : 0;
      const into = -((me.vel.x - p.vel.x) * nx + (me.vel.z - p.vel.z) * nz), push = (0.71 - d) / 2; // the other one moves the other half
      me.pos.x += nx * push; me.pos.z += nz * push;
      if (me.mode !== 'air') me.pos.y = surfaceHeight(me.pos.x, me.pos.z);
      if (into <= 0) continue;
      me.vel.x += nx * into * 0.7; me.vel.z += nz * into * 0.7;
      if (into > 6 && !me.onFoot) return peer.nick;
    }
    return null;
  }
}
