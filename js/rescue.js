// The ski patrol job: a call comes in, you fetch whoever got hurt by snowmobile or helicopter and bring them to an emergency station.
import { WORLD, areaAt, clamp, contact, featureAt, surfaceHeight } from './world.js';
import { clinics } from './firstaid.js';
import { above } from './craft.js';

const HURT = ['slomljena noga', 'iščašeno rame', 'uganuto koljeno', 'potres mozga', 'udarac u stablo', 'razrezana ruka', 'slomljen zglob', 'natučena leđa'];
/** A helicopter needs some experience. */
export const HELI_LEVEL = 3;
export const REACH = 7;
/** near, far: how far away calls are; pace: metres per second that get a patient in without trouble. */
const RANGE = { sled: { near: 180, far: 850, pace: 9 }, heli: { near: 500, far: 2200, pace: 20 } };
/** trip: metres driven for it; hp: how the patient is, 0..100; streak: patients in a row before this one. */
export function rescuePay(trip, hp, streak) {
  const money = Math.round((55 + Math.min(trip, 2600) * 0.045) * (0.55 + hp / 220) * (1 + Math.min(5, streak) * 0.1));
  return { money, xp: Math.round(money * 0.8) + 15 };
}
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const nearestClinic = (at) => clinics().reduce((a, b) => (flat(a, at) < flat(b, at) ? a : b));

export class Rescue {
  /** ctx: { player, vehicles, guide, net, gain, boost(), message(big, small, kind), say(text), sound(v, f), busy() -> something that ends the shift, rescued() } */
  constructor(ctx) { Object.assign(this, ctx); this.duty = null; this.call = null; this.told = ''; }

  /** Why a shift cannot start here, or ''. */
  refuse(kind, post, level) {
    if (this.duty) return 'Već si na dužnosti.';
    if (kind === 'heli' && level < HELI_LEVEL) return `Za helikopter treba razina ${HELI_LEVEL}.`;
    return post[kind] ? '' : 'Ovdje heli nema gdje stajati.';
  }
  /** Starts a shift at a hut or an emergency station. Returns what is wrong, or ''. */
  begin(kind, post, level) {
    const no = this.refuse(kind, post, level), at = post[kind]; if (no) return no;
    this.vehicles.lend(kind, at);
    this.duty = { kind, post, saved: 0, streak: 0, earned: 0 }; this.call = null; this.wait = 3;
    this.message('SKI POMOĆ', 'na dužnosti si, čekaj poziv', 'good');
    return '';
  }
  /** Shift over. The vehicle goes back to the hut. */
  end(why = '') {
    const { duty } = this; if (!duty) return;
    this.duty = null; this.drop(); this.vehicles.takeBack();
    this.message('KRAJ SMJENE', why || `spašeno: ${duty.saved} · zarada ${duty.earned} €`, why ? 'warn' : 'good');
    if (why && duty.saved) this.say(`Smjena: spašeno ${duty.saved}, zarada ${duty.earned} €`);
  }
  drop() { this.call = null; if (this.guide.goal?.rescue) this.guide.set(null); this.tell(); }

  /** Someone lies hurt beside a run of this mountain. */
  find() {
    const p = this.player.pos, { near, far } = RANGE[this.duty.kind], area = areaAt(p.x, p.z); let best = null;
    for (let i = 0; i < 90; i++) {
      const run = area.runs[Math.floor(Math.random() * area.runs.length)], v = run.z0 + 50 + Math.random() * Math.max(10, Math.min(run.z1, area.finish) - run.z0 - 100), s = run.at(v, (Math.random() - 0.5) * 1.7), d = flat(s, p);
      if (featureAt(s.x, s.z) || contact(s.x, surfaceHeight(s.x, s.z) + 0.3, s.z, 1.6)) continue;
      const miss = Math.max(0, near - d, d - far); if (!best || miss < best.miss) best = { x: s.x, z: s.z, yaw: s.yaw + (Math.random() - 0.5) * 2, run, d, miss };
      if (!miss) break;
    }
    return best;
  }
  next() {
    const s = this.find(); if (!s) { this.wait = 5; return; }
    const pace = RANGE[this.duty.kind].pace, home = nearestClinic(s);
    this.call = { ...s, stage: 'go', hp: 100, seed: 1 + Math.floor(Math.random() * 1e6), hurt: HURT[Math.floor(Math.random() * HURT.length)], home, trip: s.d + flat(s, home), drain: 70 / (55 + (s.d + flat(s, home)) / pace), left: 0 }; if (Math.random() < (this.dog?.() ? 0.35 : this.beacon ? 0.2 : 0)) { this.bury(this.call); return; }
    this.guide.set({ x: s.x, z: s.z, name: 'unesrećeni', rescue: true });
    this.message('POZIV: ' + this.call.hurt.toUpperCase(), `${s.run.name} · ${Math.round(s.d)} m`, 'warn'); this.say(`Ski pomoć: ${this.call.hurt}, ${s.run.name}`); this.sound(0.6, 980); this.tell();
  }
  /** Somebody lies under the snow: only about where is known; the dog or the transceiver finds the place. */
  bury(c) {
    const a = Math.random() * 6.283, r = 22 + Math.random() * 20; c.buried = true; c.hurt = 'zatrpan snijegom'; c.drain *= 0.7; c.area = { x: clamp(c.x + Math.sin(a) * r, -WORLD.halfW + 20, WORLD.halfW - 20), z: clamp(c.z + Math.cos(a) * r, WORLD.minZ + 20, WORLD.maxZ - 20) };
    this.guide.set({ x: c.area.x, z: c.area.z, name: 'mjesto lavine', rescue: true }); this.message('POZIV: ZATRPAN SNIJEGOM', this.dog?.() ? `${c.run.name} · ${Math.round(c.d)} m · pas će ga naći` : `${c.run.name} · ${Math.round(c.d)} m · traži ga uređajem`, 'warn'); this.say(`Ski pomoć: zatrpan snijegom, ${c.run.name}`); this.sound(0.6, 980); this.tell();
  }
  unearth(c) { c.buried = false; this.guide.set({ x: c.x, z: c.z, name: 'unesrećeni', rescue: true }); this.message(c.mine ? 'ISKOPAN!' : 'PAS GA JE NAŠAO!', 'ukrcaj unesrećenog', 'good'); this.sound(0.7, 1050); this.tell(); }
  /** Standing still beside a place in the duty vehicle. */
  at(o) { const p = this.player, c = this.vehicles.craft; return this.vehicles.driving && c.kind === this.duty.kind && !c.air && above(p) < 1.5 && p.speed < 2.5 && flat(p.pos, o) < (c.kind === 'heli' ? REACH + 7 : REACH); }

  /** What E does here, like Vehicles.offer(). */
  offer() {
    const c = this.call;
    if (!c || c.buried || c.left > 0 || !this.at(c.stage === 'go' ? c : c.home)) return null;
    return c.stage === 'go' ? { text: 'ukrcaj unesrećenog', go: () => { c.left = 1.6; this.sound(0.4, 420); } } : { text: 'predaj pacijenta', go: () => this.deliver() };
  }
  deliver() {
    const { call: c, duty: d } = this, pay = rescuePay(c.trip, c.hp, d.streak); pay.money = Math.round(pay.money * this.boost() * (c.warm || c.dug ? 1.15 : 1));
    d.saved++; d.streak = c.hp > 35 ? d.streak + 1 : 0; d.earned += pay.money; this.gain(pay); this.rescued(!!(c.warm || (c.dug && !c.mine)));
    this.message('SPAŠEN!', `${c.home.name} · stanje ${Math.ceil(c.hp)} % · +${pay.money} €${d.streak > 1 ? ` · niz ${d.streak}` : ''}`, 'good'); this.sound(0.9, 1050);
    this.drop(); this.wait = 6 + Math.random() * 5;
  }
  /** A hard hit is felt by whoever lies behind you. */
  bump(hard) { const c = this.call; if (c?.stage === 'carry') c.hp = Math.max(1, c.hp - clamp(hard * 1.1, 0, 30)); }

  update(dt) {
    const { duty, call: c, vehicles: v } = this; if (!duty) return;
    if (this.busy()) { this.end('smjena je prekinuta'); return; }
    const away = v.driving ? 0 : v.rental?.at ? flat(v.rental.at.pos, this.player.pos) : v.craft ? 0 : 999;
    if (!v.rental?.duty || away > 320) { this.end('predaleko si od vozila'); return; }
    if (!c) { if ((this.wait -= dt) < 0) this.next(); return; }
    if (c.left > 0) {
      if (!this.at(c)) { c.left = 0; return; }
      if ((c.left -= dt) <= 0) { c.left = 0; c.stage = 'carry'; this.guide.set({ x: c.home.x, z: c.home.z, name: c.home.name, rescue: true }); this.message('UKRCAN', `vozi u: ${c.home.name}, polako preko grba`, 'good'); this.sound(0.6, 760); this.tell(); }
      return;
    }
    if (c.buried && c.dug) this.unearth(c);
    c.hp -= c.drain * dt * (c.stage === 'go' ? (c.warm ? 0.5 : 1) : 0.55);
    if (c.hp > 0) return;
    if (c.stage === 'carry') { c.hp = 1; return; } // once aboard nobody is lost
    duty.streak = 0; this.message('PREKASNO', 'druga ekipa ga je preuzela', 'bad'); this.drop(); this.wait = 6;
  }

  // ---- For the screen, the maps and the others
  text() {
    const { duty: d, call: c } = this; if (!d) return '';
    if (!c) return `SKI POMOĆ · spašeno ${d.saved}\nčekaš poziv`;
    if (c.buried) return `SKI POMOĆ · ${c.hurt}\nstanje ${Math.ceil(c.hp)} % · ${flat(this.player.pos, c.area) > 90 ? `do lavine ${Math.round(flat(this.player.pos, c.area))} m` : this.dog?.() ? 'prati psa' : 'prati uređaj'}`;
    const to = c.stage === 'go' ? c : c.home;
    return `SKI POMOĆ · ${c.hurt}\nstanje ${Math.ceil(c.hp)} % · ${c.stage === 'go' ? 'do njega' : to.name} ${Math.round(flat(this.player.pos, to))} m`;
  }
  marks() { const c = this.call; return !c ? [] : c.buried ? [{ x: c.area.x, z: c.area.z, name: 'mjesto lavine', event: true }] : c.stage === 'go' ? [{ x: c.x, z: c.z, name: 'unesrećeni', event: true }] : [{ x: c.home.x, z: c.home.z, name: c.home.name, event: true }]; }
  get state() { const c = this.call, r = (n) => Math.round(n * 10) / 10; return c && !c.buried ? { k: 'sos', s: c.stage === 'go' ? 1 : 2, x: r(c.x), z: r(c.z), y: r(c.yaw), n: c.seed } : { k: 'sos', s: 0 }; }
  tell(only) { const m = this.state, text = JSON.stringify(m); if (only) { if (m.s) this.net.tell(m, only); } else if (text !== this.told) { this.told = text; this.net.tell(m); } }
}
/** A patient of somebody else, checked, or null. */
export const hearRescue = (m) => ((m.s === 1 || m.s === 2) && [m.x, m.z, m.y].every(Number.isFinite) && Number.isInteger(m.n) && m.n > 0 && m.n < 2e6 && Math.abs(m.x) < 3200 && m.z > -1700 && m.z < WORLD.maxZ ? { stage: m.s === 1 ? 'go' : 'carry', x: m.x, z: m.z, yaw: m.y % 7, seed: m.n } : null);
