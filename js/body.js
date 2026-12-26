// Health and stamina. Meant to be noticed, not nursed: resting and easy riding bring stamina back.
import { clamp } from './world.js';
import { WEAR } from './drink.js';

export class Body {
  constructor({ hp = 100, stamina = 100 } = {}) { this.hp = hp; this.stamina = stamina; this.bonus = null; this.drunk = 0; this.max = { hp: 100, stamina: 100 }; }
  /** Size of the bars with the worn gear, from its percentages. */
  fit({ hp = 0, stamina = 0 }) { this.max.hp = 100 + hp; this.max.stamina = 100 + stamina; this.hp = Math.min(this.hp, this.max.hp); this.stamina = Math.min(this.stamina, this.max.stamina); }
  /** 0 fresh to 1 worn out; starts below a quarter of the bar. */
  get tired() { return clamp(1 - this.stamina / 25, 0, 1); }
  get fainted() { return this.hp <= 0; }
  spend(n) { this.stamina = clamp(this.stamina - n, 0, this.max.stamina); }

  step(dt, p, { running = false, safe = false } = {}) {
    this.drunk = Math.max(0, this.drunk - WEAR * dt);
    if (this.bonus && (this.bonus.left -= dt) <= 0) this.bonus = null;
    if (this.hp > 0 && p.mode !== 'crash') this.hp = Math.min(this.max.hp, this.hp + dt * (safe ? 2 : 0.15));
    let change = 2.5; // easy gliding or walking
    if (p.mode === 'lift' || p.mode === 'drive') change = 6;
    else if (p.mode === 'crash') change = 0;
    else if (p.airborne) change = -(Math.abs(p.yawRate) > 2 ? 5 : 0) - (Math.abs(p.flipRate) > 2 ? 5 : 0) - (p.grab ? 3 : 0);
    else if (p.mode === 'walk') change = running && p.speed > 4 ? -5 : p.speed < 0.5 ? 4 : 2.5;
    else if (p.manual || p.grinding) change = -2;
    else if (p.pushing) change = -1.5;
    else if (p.tuck) change = 0.5;
    else if (p.speed < 1) change = 4;
    this.spend(-change * dt);
  }

  /** Damage of a fall; steadier gear softens it, a bare head does not help. */
  hurt({ reason, speed = 0 }, hold = 0, helmet = true) {
    let n = 6;
    if (reason.startsWith('Pogodila te gruda')) return this.lose(3);
    if (reason.startsWith('Udarac')) n = 8 + 2 * Math.max(0, speed - 6);
    else if (/doskok|visine|slijetanje|padobrana/i.test(reason)) n = 6 + 0.5 * speed;
    else if (reason.startsWith('Sudar')) n = 8;
    n = Math.round(clamp(n, 0, 75) * (1 - clamp(hold, 0, 60) / 100) * (helmet ? 1 : 1.2));
    return this.lose(n);
  }
  lose(n) { this.hp = Math.max(0, this.hp - n); return n; }
  eat(d) {
    this.hp = Math.min(this.max.hp, this.hp + d.hp); this.stamina = Math.min(this.max.stamina, this.stamina + d.stamina);
    this.drunk = d.cure === true ? 0 : clamp(this.drunk + (d.alc || 0) - (d.cure || 0), 0, 100);
    if (d.bonus) this.bonus = { ...d.bonus, left: d.bonus.time };
  }
}
