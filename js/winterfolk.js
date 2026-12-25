// People of the winter night: sellers, guests and Santa at the market, and those who ski in the torch column. crowd.js draws them.
import { Player } from './physics.js';
import { Rider } from './rider.js';
import { randomLook } from './profile.js';
import { clamp, mulberry32, surfaceHeight, surfaceNormal } from './world.js';
import { COLUMN, columnAt } from './events.js';
import { FIRE, STALLS, SANTA, markets, spot } from './winter.js';

const PI = Math.PI, flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), NEAR = 300;
const WARM_HAT = { head: 'beanie', glasses: 'none', goggles: null, pack: 'none' }, APRON = [0xb8202a, 0x2f6a3c, 0x7a4a24, 0x1c4fa8, 0x2f6a3c, 0xb8202a];
const LINES = {
  sell: { 'KUHANO VINO': ['Kuhano vino, vruće!', 'Još jedna šalica?', 'Pazi, vruće je!'], MEDENJACI: ['Fritule, tek pečene!', 'Medenjak za put?', 'Miriše na cimet!'], KOBASICE: ['Kobasica u pecivu!', 'Kesteni, vrući kesteni!'], KUGLICE: ['Objesi kuglicu na bor!', 'Svaka je ručno oslikana!'], 'IGRAČKE': ['Drvene igračke!', 'Za male i velike!'], RAKETE: ['Rakete za ponoć!', 'Pali i odmakni se!'] },
  fire: ['Ah, toplo!', 'Još jedan badnjak!', 'Dobra je ekipa.', 'Ruke su mi se smrznule!'], tree: ['Kakav bor!', 'Čekamo ponoć.', 'Najljepši sajam na planini!'], santa: ['Ho, ho, ho!', 'Jesi li bio dobar?', 'Sretan Božić!'], kid: ['Djede Mraze!', 'Ja sam bio dobar!'],
};
const pick = (l) => l[Math.floor(Math.random() * l.length)];

/** Somebody who stands around. at: place in metres on the market, turn to the front. */
class Guest {
  constructor(seed, look, at, more = {}) {
    this.p = new Player('ski'); this.p.onFoot = true; this.p.mode = 'walk'; this.rider = new Rider(); this.rider.dress('ski', { ...randomLook(mulberry32(seed)), ...WARM_HAT, ...look });
    this.noGear = true; this.soft = true; this.scale = 1; this.bubble = null; this.at = at; this.wait = 2 + (seed % 9); this.lines = null; Object.assign(this, more); if (this.mug) this.p.mug = true; if (this.warm) this.p.warm = true;
  }
  get down() { return false; }
  put(m) { const q = spot(m, ...this.at); this.p.placeAt(q.x, q.z); this.p.onFoot = true; this.p.mode = 'walk'; this.p.yaw = this.home = q.yaw; this.p.prev.copy(this.p.pos); }
  update(dt, crowd, player) {
    const { p } = this; p.prev.copy(p.pos); p.vel.set(0, 0, 0); this.wait -= dt;
    const near = flat(player.pos, p.pos); if (near < 6 && !this.warm) { const want = Math.atan2(player.pos.x - p.pos.x, player.pos.z - p.pos.z), d = Math.atan2(Math.sin(want - this.home), Math.cos(want - this.home)); this.aim = clamp(d, -0.7, 0.7); } else this.aim = 0;
    const d = this.home + this.aim - p.yaw; p.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 4);
    if (this.mug) p.sip = this.wait < 1.6 && this.wait > 0; if (this.wait < 0) { this.wait = 7 + Math.random() * 12; p.gesture = this.wave && near < 14 ? pick([1, 1, 2, 4]) : 0; if (near < 11 && Math.random() < 0.55) this.bubble = { text: pick(this.lines), t: 2.6 }; } else if (this.wait < 5) p.gesture = 0;
  }
}
/** One of the torch column: where he is follows from the clock. */
class Bearer {
  constructor(i) { this.i = i; this.p = new Player('ski'); this.rider = new Rider(); this.rider.dress('ski', { ...randomLook(mulberry32(i * 57 + 11)), pack: 'none', ...(i % 4 ? {} : { head: 'santa', lid: 0xc01f2c, lid2: 0xf6f4ee, goggles: null, glasses: 'none' }), ...(i ? {} : { jacket: 0xd8202f, accent: 0xf4f4f4, pattern: 'band' }) }); this.soft = true; this.scale = i % 6 === 5 ? 0.75 : 1; this.bubble = null; this.p.torch = true; this.wait = 3 + i * 1.7; }
  get down() { return false; }
  move(e, t, dt) {
    const { p } = this, q = columnAt(e, t, this.i), y = surfaceHeight(q.x, q.z), jump = flat(q, p.pos) > 5; p.prev.copy(p.pos); p.pos.set(q.x, y, q.z); if (jump) p.prev.copy(p.pos);
    p.mode = 'ground'; p.onFoot = false; p.yaw = q.yaw; p.vel.set(Math.sin(q.yaw) * q.speed, 0, Math.cos(q.yaw) * q.speed); p.yawRate = q.turn * 2.2 * (q.speed / 9); p.skid = Math.min(1, Math.abs(q.turn) * 1.6) * (q.speed > 2 ? 1 : 0); surfaceNormal(q.x, q.z, p.normal); p.up.copy(p.normal); p.gesture = q.done > 0.9 && Math.sin(t * 0.7 + this.i) > 0.6 ? 4 : 0; void dt;
  }
  update() {}
}

export class WinterFolk {
  constructor(now) { this.now = now; this.guests = []; this.column = []; this.market = null; this.list = []; this.e = null; }
  /** Bodies are made while the game loads. */
  make() {
    const put = (...a) => this.guests.push(new Guest(...a)), none = { neck: 'scarf' };
    STALLS.forEach(([x, z, turn, , sign], i) => put(300 + i, { ...none, jacket: APRON[i], accent: 0xf2ead8, pattern: 'plain' }, inside(x, z, turn), { lines: LINES.sell[sign], wave: true }));
    for (const [i, x] of [[0, -9.9], [1, -7.1], [2, -4.2], [3, 4.3]]) put(330 + i, none, [x, -5.7, PI + (i % 2 ? 0.5 : -0.5)], { lines: LINES.tree, mug: i !== 2 });
    for (const [i, a] of [-1.5, -0.4, 1.55, 3.65].entries()) put(340 + i, none, [FIRE[0] + Math.sin(a) * 1.95, FIRE[1] + Math.cos(a) * 1.95, a + PI], { lines: LINES.fire, warm: i !== 2, mug: i === 2 });
    put(351, none, [2.9, 2.6, PI + 0.8], { lines: LINES.tree, mug: true }); put(352, none, [1.7, 3.4, PI + 0.2], { lines: LINES.tree });
    put(353, { ...none, build: 'slim', figure: 'straight', beard: 'none' }, [5.3, 6.3, SANTA[2] + PI], { lines: LINES.kid, wave: true, scale: 0.68 });
    put(360, { sex: 'man', build: 'big', figure: 'straight', head: 'santa', lid: 0xc01f2c, lid2: 0xf6f4ee, beard: 'long', hair: 'long', hairColor: 0xf2f0ea, jacket: 0xc01f2c, accent: 0xf6f4ee, pattern: 'band', cut: 'long', hood: 'none', pants: 0xc01f2c, pantsStyle: 'plain', gloves: 0xf6f4ee, boots: 0x191b24, neck: 'none', mouth: 'smile', paint: 'none', skin: 0xf0c8a8 }, SANTA, { lines: LINES.santa, wave: true, scale: 1.06 });
    for (let i = 0; i < COLUMN; i++) this.column.push(new Bearer(i));
  }
  /** e: the event that is on, or null. Everybody who is near enough goes to list. */
  update(dt, pos, e) {
    const m = markets.find((o) => flat(o, pos) < NEAR) || null; if (m && m !== this.market) { this.market = m; for (const g of this.guests) g.put(m); }
    if (e?.kind === 'torch') this.e = e; const t = this.e ? this.now() - this.e.start : 1e9, on = this.e && t > -60 && t < this.e.end - this.e.start + 75; if (!on) this.e = null;
    const near = on && flat(columnAt(this.e, t, 0), pos) < 700; if (near) for (const b of this.column) b.move(this.e, t, dt);
    this.list = [...(m ? this.guests : []), ...(near ? this.column : [])];
  }
}
/** Behind the counter of a stall. */
const inside = (x, z, turn) => [x - Math.sin(turn) * 0.45, z - Math.cos(turn) * 0.45, turn];
