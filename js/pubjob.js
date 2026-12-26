// Work behind the bar: guests come, want something, and do not wait for ever. No page and no rendering.
import { FOOD } from './economy.js';

export const TIME = 75, SLOTS = [-1.4, 0, 1.4], WALK = 1.7, LOOKS = 5; // seconds of a shift, where they stand along the bar, seconds from the door to the bar, how many faces there are
const POUR = 1.5, WARM = 1.9, LOW = 0.8, SPILL = 1.12;
/** What is poured has to be stopped in time; what is cooked gets ready by itself. */
const POURED = ['caj', 'kakao', 'kava', 'bkava', 'mlijeko', 'punc'];
export const poured = (id) => !!FOOD[id].alc || POURED.includes(id);

export class Shift {
  /** menu: what there is; rating: 0..100, how many come; pay: price level; rnd(): 0..1 */
  constructor({ menu, rating, pay = 1, rnd = Math.random }) { Object.assign(this, { menu, rating, pay, rnd }); this.left = TIME; this.guests = []; this.next = 0.6; this.cup = null; this.held = false; this.combo = 0; this.best = 0; this.money = 0; this.served = 0; this.lost = 0; this.events = []; this.look = 0; this.over = false; }
  get gap() { return 6 - 3 * this.rating / 100; }
  tell(k, more) { this.events.push({ k, ...more }); }
  update(dt) {
    if (this.over) return; this.left = Math.max(0, this.left - dt); this.next -= dt;
    const free = SLOTS.map((_, i) => i).filter((i) => !this.guests.some((g) => g.slot === i)), hard = 1 - this.left / TIME;
    if (this.next <= 0 && free.length && this.left > 8) {
      const wants = Array.from({ length: this.rnd() < 0.25 + 0.35 * hard ? 2 : 1 }, () => this.menu[Math.floor(this.rnd() * this.menu.length)]); let look = this.look; do look = (look + 1) % LOOKS; while (this.guests.some((g) => g.look === look)); this.look = look; const most = 19 - 5 * hard + 4 * (wants.length - 1);
      this.guests.push({ slot: free[Math.floor(this.rnd() * free.length)], look, wants, left: most, most, state: 'come', t: 0 }); this.next = this.gap * (0.8 + 0.4 * this.rnd()) * (1 - 0.25 * hard);
    }
    for (const g of this.guests) {
      g.t += dt; if (g.state === 'come' && g.t >= WALK) { g.state = 'wait'; g.t = 0; }
      if (g.state === 'wait' && (g.left -= dt) <= 0) { g.state = 'cross'; g.t = 0; this.lost++; this.combo = 0; this.tell('lost', { slot: g.slot }); }
    }
    this.guests = this.guests.filter((g) => !(['glad', 'cross'].includes(g.state) && g.t >= WALK));
    const c = this.cup; if (c) {
      if (!poured(c.id)) { c.fill += dt / WARM; if (c.fill >= 1) this.serve(c.id, true); }
      else if (this.held) { c.fill += dt / POUR; if (c.fill >= SPILL) { this.cup = null; this.held = false; this.combo = 0; this.tell('spill'); } }
    }
    if (this.left <= 0) { this.over = true; this.held = false; this.tell('end'); }
  }
  /** Reaches for number i of the menu. */
  press(i) {
    const id = this.menu[i]; if (this.over || !id) return; const c = this.cup; if (c && !poured(c.id)) return; // the pan is on the fire
    if (!c || c.id !== id) { this.cup = { id, fill: 0 }; this.tell('start', { id, pour: poured(id) }); } this.held = poured(id);
  }
  release() { const c = this.cup; if (!this.held) return; this.held = false; if (c && c.fill >= LOW - 0.25) this.serve(c.id, c.fill >= LOW && c.fill <= 1.02); }
  serve(id, good) {
    this.cup = null; const g = this.guests.filter((g) => g.state === 'wait' && g.wants.includes(id)).sort((a, b) => a.left - b.left)[0]; if (!g) { this.combo = 0; this.tell('nobody', { id }); return; }
    g.wants.splice(g.wants.indexOf(id), 1); const cost = FOOD[id].price * [0.4, 0.5, 0.65][this.pay], tip = (good ? 0.35 : 0) + 0.4 * Math.max(0, g.left / g.most), got = Math.max(1, Math.round(cost * (0.7 + tip) * (1 + 0.1 * Math.min(5, this.combo))));
    this.money += got; if (good) { this.combo++; this.best = Math.max(this.best, this.combo); } g.left = Math.min(g.most, g.left + 3); this.tell('served', { slot: g.slot, got, good, combo: this.combo, done: !g.wants.length }); if (!g.wants.length) { g.state = 'glad'; g.t = 0; this.served++; }
  }
  /** Where a guest stands, from the door (0) to the bar (1). */
  way(g) { const k = Math.min(1, g.t / WALK); return g.state === 'come' ? k : g.state === 'wait' ? 1 : 1 - k; }
  get stars() { const n = this.served + this.lost; return !n || !this.served ? 0 : Math.max(1, Math.min(5, Math.round(5 * this.served / n * (0.7 + 0.06 * Math.min(5, this.best))))); }
}
