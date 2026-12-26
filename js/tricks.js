// Tricks, balance and combo points. Watches the ride and never changes its numbers: it only
// takes over A/D on a rail and W/S in a manual, where those keys keep the balance.
import { clamp, surfaceHeight } from './world.js';

export const GRABS = { ski: [null, 'Mute', 'Japan', 'Tail', 'Truck Driver'], board: [null, 'Indy', 'Melon', 'Tail', 'Rocket'] };
const GRACE = 1.1;        // seconds on the snow before a combo is counted
const MANUAL_SPEED = 4;
const ROTATION = [0, 100, 300, 600, 1000, 1500, 2100, 2800];
const RAILS = ['rail', 'box'];

export const rotationPoints = (halves) => ROTATION[Math.min(halves, 7)] + Math.max(0, halves - 7) * 800;

/** Turns measured rotation into a trick name, e.g. "360 Backflip". */
export function trickName(spin, flip, grabs = []) {
  const parts = [], half = Math.round(Math.abs(spin) / Math.PI), flips = Math.round(Math.abs(flip) / (Math.PI * 2));
  if (half) parts.push(String(half * 180));
  if (flips) parts.push((flips > 1 ? `${flips}× ` : '') + (flip > 0 ? 'Frontflip' : 'Backflip'));
  return [...parts, ...grabs].join(' ');
}

export class Tricks {
  constructor(rnd = Math.random) { this.rnd = rnd; this.events = []; this.total = 0; this.reset(); }

  reset() {
    this.items = []; this.extra = 0; this.quiet = 0;
    this.grabs = {}; this.hold = null; this.balance = 0; this.sway = 0;
  }
  get active() { return this.items.length > 0 || this.extra > 0; }
  get mult() { return Math.max(1, this.items.length + (this.hold ? 1 : 0)); }
  get points() { return Math.round(this.items.reduce((s, i) => s + i.points, 0) + this.extra + (this.hold ? this.hold.points : 0)); }

  /** Keys as the ride should see them. Also sets p.grab, p.manual, p.grinding and p.balance. */
  input(p, keys) {
    const onSnow = p.mode === 'ground', rail = onSnow && RAILS.includes(p.feature?.kind);
    p.grab = p.airborne ? (keys.g1 && keys.g2 ? 4 : keys.g1 ? 1 : keys.g2 ? 2 : keys.g3 ? 3 : 0) : 0;
    p.grinding = rail;
    p.manual = onSnow && !rail && !!keys.run && p.speed > MANUAL_SPEED && !this.spent;
    if (!keys.run || !onSnow) this.spent = false; // after a lost manual the key has to be pressed again
    this.push = rail ? -keys.steer : p.manual ? (keys.fwd ? 1 : 0) - (keys.back ? 1 : 0) : 0;
    if (rail) return { ...keys, steer: 0 };
    if (p.manual) return { ...keys, fwd: false, back: false, steer: keys.steer * 0.5 };
    return keys;
  }

  add(name, points) {
    const same = this.items.filter((i) => i.name === name).length; // repeats are worth less
    this.items.push({ name, points: Math.round(points / 2 ** same) });
    this.quiet = 0;
  }

  /** Runs after each ride step. */
  step(dt, p) {
    if (p.mode === 'crash') { this.lose(); this.clear(p); return; }
    if (p.mode === 'fly' || p.mode === 'fall') { this.fly(dt, p); return; }
    if (p.mode === 'walk' || p.mode === 'lift' || p.mode === 'drive') { this.bank(); this.clear(p); return; }
    if (p.grab) this.grabs[p.grab] = (this.grabs[p.grab] || 0) + dt;
    for (const e of p.events) if (e.type === 'land') this.land(e, p);
    if (p.mode === 'ground' && !p.airborne) this.ground(dt, p); else if (p.mode === 'air') this.endHold();
    p.balance = this.balance;
  }

  /** Flying: rolls, and skimming the slope, which pays the more the lower and faster. */
  fly(dt, p) {
    this.grabs = {}; p.grab = 0; p.manual = p.grinding = false; p.balance = this.balance = 0; for (const e of p.events) if (e.type === 'roll') this.add('Barrel roll', 420);
    const h = p.mode === 'fly' && !p.fly.snow && p.fly.open >= 1 ? p.pos.y - surfaceHeight(p.pos.x, p.pos.z) : 99, skim = this.hold?.kind === 'skim', near = h < (skim ? 11 : 8) && p.speed > 8;
    if (this.hold && (!skim || !near)) { if (skim && this.hold.time < 1) this.hold = null; else this.endHold(); }
    if (near) { this.hold ??= { kind: 'skim', name: 'Tik uz padinu', points: 0, time: 0 }; this.hold.time += dt; this.quiet = 0; this.hold.points += dt * p.speed * clamp(3.4 - h * 0.28, 0.6, 3); return; }
    if (this.active && (this.quiet += dt) > GRACE * 2) this.bank();
  }

  land(e, p) {
    // Letting go too late: the grab does not count.
    const names = GRABS[p.style], held = Object.entries(this.grabs).filter(([g, t]) => +g !== p.grab && t > 0.15);
    const halves = Math.round(Math.abs(e.spin) / Math.PI), flips = Math.round(Math.abs(e.flip) / (Math.PI * 2));
    const name = trickName(e.spin, e.flip, held.map(([g]) => names[g]));
    let points = rotationPoints(halves) + flips * 500 + (flips > 1 ? (flips - 1) * 600 : 0) + (halves && flips ? 200 : 0);
    for (const [, t] of held) points += 100 + 150 * Math.min(t, 2);
    points += 40 * e.airTime ** 2;
    if (e.sloppy) points *= 0.5;
    this.grabs = {}; this.quiet = 0;
    if (name) this.add(name, points); else if (e.airTime > 0.9) this.extra += points;
  }

  ground(dt, p) {
    p.grinding = RAILS.includes(p.feature?.kind); // the step may have left the rail
    const kind = p.grinding ? 'grind' : p.manual ? 'manual' : p.feature?.kind === 'log' ? 'log' : null;
    if (this.hold && this.hold.kind !== kind) this.endHold();
    if (kind) {
      if (!this.hold) {
        const name = kind === 'manual' ? (p.style === 'ski' ? 'Manual' : 'Butter') : kind === 'log' ? 'Deblo' : p.feature.kind === 'box' ? 'Box slide' : 'Grind';
        this.hold = { kind, name, points: 0, time: 0 };
        this.balance = (this.rnd() < 0.5 ? -1 : 1) * (0.06 + this.rnd() * 0.06); this.sway = 0;
      }
      const h = this.hold;
      h.time += dt; this.quiet = 0;
      h.points += dt * (kind === 'manual' ? 60 : 12 * p.speed);
      if (kind !== 'log') this.teeter(dt, p, h);
      return;
    }
    this.balance = 0;
    if (this.active && (this.quiet += dt) > GRACE) this.bank();
  }

  /** An upside-down pendulum: it leaves the middle by itself, faster the longer you hold. */
  teeter(dt, p, h) {
    const grind = h.kind === 'grind', pull = grind ? 16 : 3 + h.time * 0.5;
    this.sway += (this.balance * pull * (1 + 0.4 * (this.tired || 0)) + (this.push || 0) * (grind ? 11 : 5.5) - this.sway * 1.6) * dt;
    this.balance += this.sway * dt;
    if (Math.abs(this.balance) < 1) return;
    this.balance = clamp(this.balance, -1, 1);
    if (grind) { p.crash('Izgubljena ravnoteža'); return; } // the next step drops the combo
    p.vel.multiplyScalar(0.8); this.spent = true; this.lose(); this.clear(p);
  }

  endHold() {
    const h = this.hold;
    this.hold = null; this.balance = this.sway = 0;
    if (h && h.time > 0.25) this.add(h.name, h.points + 40);
  }
  clear(p) { this.reset(); p.grab = 0; p.manual = p.grinding = false; p.balance = 0; }
  lose() { if (this.active || this.hold) this.events.push({ type: 'lost', points: this.points * this.mult }); }
  bank() {
    this.endHold();
    if (!this.active) return;
    const points = this.points * this.mult, names = this.items.map((i) => i.name), mult = this.mult;
    this.items = []; this.extra = 0; this.quiet = 0;
    this.total += points; this.events.push({ type: 'bank', points, mult, names });
  }
}
