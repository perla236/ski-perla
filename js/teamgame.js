// Team games: who plays, on which side, and the talk between computers. The rules of each game are in hockey.js, biathlon.js and relayrace.js.
// Friends join while the clock runs down, bots fill the rest. No page here.
import { BEATEN_PAY } from './economy.js';

export const TEAMS = [
  { name: 'CRVENI', color: 0xd8202f, dark: 0x7d1119, css: '#ff5a5a' }, { name: 'PLAVI', color: 0x1c5fd0, dark: 0x0f2f6e, css: '#6fb0ff' },
  { name: 'ŽUTI', color: 0xffb81c, dark: 0x8a5a00, css: '#ffd25a' }, { name: 'ZELENI', color: 0x1f9a4a, dark: 0x0f4f26, css: '#6fe08f' },
];
export const NAMES = ['Kika', 'Hrvoje', 'Turbo Tin', 'Baka Mara', 'Medo', 'Cobra', 'Vjeverica', 'Mirko Rub', 'Lavina', 'Zvonko', 'Seka', 'Brzi Gonzo'];
const SILENT = 1800, same = (a, b) => Math.abs(a - b) < 0.02;
export const r2 = (v) => Math.round(v * 100) / 100;
export const whole = (list, most) => Array.isArray(list) && list.length <= most && list.every(Number.isFinite);
/** Pay by place among so many. */
export const teamPay = (place, size, more = 0) => { const money = Math.round(90 + 150 * (1 - (place - 1) / Math.max(1, size - 1))) + more; return { money, xp: Math.round(money * 0.8) + 40 }; };

export class TeamGames {
  /** rules: { kind: Class }. ctx: { player, net, now(), nick(), area(), friends(): [{ id, p }], message, say, gain, sound, place(x, z, yaw, speed), suit(kind, side), tone(what), started(kind), ended(), done(kind, won) } */
  constructor(rules, ctx) { Object.assign(this, ctx); this.rules = rules; this.game = null; this.invite = null; this.known = new Map(); }
  get on() { return !!this.game; }
  get id() { return this.net.id; }
  get holding() { return !!this.game && this.now() < this.game.at; }

  start(kind, field) {
    if (this.on) return; const at = r2(this.now() + (this.net.list.length ? 20 : 7)), f = this.rules[kind].field(field ?? this.area(), at);
    this.net.tell({ k: 'tu', at, g: kind, f }); this.enter(at, kind, f);
  }
  enter(at, kind, field) {
    this.started(kind); this.invite = null; const R = this.rules[kind], real = new Map(this.known.get(at)), count = R.sides.map((_, s) => [...real.values()].filter((x) => x.side === s).length), open = count.map((n) => (n < R.size ? n : -1)), side = R.together ? Math.max(0, open.indexOf(Math.max(...open))) : count.indexOf(Math.min(...count)); // friends sit in one bob, but play against each other elsewhere
    const g = this.game = new R(this, at, field); Object.assign(g, { kind, at, real, side, list: null, heard: new Map(), lamp: 0, seat: undefined, wait: 0, born: performance.now() });
    if (R.together) g.seat = (R.order || []).find((n) => ![...real.values()].some((x) => x.side === side && x.n === n)); this.join1(); this.suit(kind, side); this.message(R.title, R.how, 'good'); this.sound(0.6, 800); g.ready();
  }
  join() { const i = this.invite; if (i && this.now() < i.at - 0.8) this.enter(i.at, i.g, i.f); }
  join1(only) { const g = this.game; this.net.tell({ k: 'tj', at: g.at, s: g.side, ...(g.seat === undefined ? {} : { n: g.seat }) }, only); }
  /** To the next team while the clock still runs down; in a bob to the next free seat. */
  swap() {
    const g = this.game; if (!g || g.list) return; const R = g.constructor; if (!R.together) { this.swapSide(); return; } const all = R.sides.length * R.size, me = g.side * R.size + (g.seat || 0), full = new Set([...g.real.values()].map((x) => x.side * R.size + (x.n || 0)));
    for (let i = 1; i < all; i++) { const k = (me + i) % all; if (full.has(k)) continue; g.side = Math.floor(k / R.size); g.seat = k % R.size; break; } this.join1(); this.suit(g.kind, g.side); this.sound(0.4, 700); this.message(R.jobs[g.seat], TEAMS[g.side].name); g.ready();
  }
  swapSide() { const g = this.game; g.side = (g.side + 1) % g.constructor.sides.length; this.net.tell({ k: 'tj', at: g.at, s: g.side }); this.suit(g.kind, g.side); this.sound(0.4, 700); this.message(TEAMS[g.side].name, 'tvoja momčad'); g.ready(); }
  leave(note) { const g = this.game; if (!g) return; this.game = null; this.net.tell({ k: 'tq', at: g.at }); g.end?.(); this.ended(); if (note) this.message(g.constructor.title, note, 'warn'); }

  /** Everybody in it, side by side and in the same order on every computer: { id, name, side, n, bot }. */
  roster() {
    const g = this.game, { sides, size, together } = g.constructor, real = [[this.id, { name: this.nick(), side: g.side, n: g.seat }], ...g.real].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([id, x]) => ({ id, name: x.name, side: x.side, wish: x.n, me: id === this.id })), out = sides.map(() => []);
    for (const x of real) { let s = x.side; for (let i = 0; i < sides.length && out[s].length >= size; i++) s = (s + 1) % sides.length; if (out[s].length < size) out[s].push({ ...x, side: s }); }
    const first = Math.floor(g.at); if (together) return out.flatMap((l, s) => { const seats = Array(size).fill(null), late = []; for (const x of l) if (x.wish !== undefined && !seats[x.wish]) seats[x.wish] = x; else late.push(x); for (const x of late) seats[seats.indexOf(null)] = x; return seats.map((x, n) => ({ ...(x || { id: `b${s}${n}`, bot: n, side: s, name: NAMES[(first + s * 5 + n * 3) % NAMES.length] }), n })); });
    return out.flatMap((l, s) => { for (let i = 0; l.length < size; i++) l.push({ id: `b${s}${i}`, bot: i, side: s, name: NAMES[(first + s * 5 + i * 3) % NAMES.length] }); return l.map((x, n) => ({ ...x, n })); });
  }
  /** Of those still here the first one thinks for the bots. */
  boss() { const g = this.game, now = performance.now(); return (g.list || this.roster()).filter((x) => x.bot === undefined && (x.me || (g.real.has(x.id) && now - (g.heard.get(x.id) ?? g.born) < SILENT))).map((x) => x.id).sort()[0]; }
  get leading() { return this.boss() === this.id; }
  body(id) { return id === this.id ? this.player : this.friends().find((f) => f.id === id)?.p; }
  event(...e) { this.net.tell({ k: 'te', at: this.game.at, e }); }

  /** Rides or skates for the player. True when the ordinary ride has to rest. */
  step(dt, keys) { return this.game?.list ? this.game.step(dt, keys) : false; }
  update(dt) {
    const t = this.now(); if (this.invite && t > this.invite.at - 0.8) this.invite = null; for (const at of this.known.keys()) if (t > at + 5) this.known.delete(at);
    const g = this.game; if (!g) return;
    if (t < g.at) { const left = Math.ceil(g.at - t); if (left <= 3 && left !== g.lamp) { g.lamp = left; this.message(String(left), TEAMS[g.side].name); this.sound(0.5, 500); } g.idle?.(dt); return; }
    if (!g.list) { const l = this.roster(); if (!l.some((x) => x.me)) { this.leave('nema više mjesta'); return; } g.list = l; g.me = l.find((x) => x.me); if (g.side !== g.me.side) this.suit(g.kind, g.side = g.me.side); g.born = performance.now(); g.begin(); this.sound(0.9, 1000); }
    g.update(dt); if (this.game !== g) return;
    if (g.real.size && (g.wait -= dt) < 0) { g.wait = 0.5; this.net.tell({ k: 'tz', at: g.at, s: g.status() }); }
    if (g.over) this.judge();
  }
  /** g.result(): { place, size, more, line, beaten } */
  judge() {
    const g = this.game, r = g.result(), pay = teamPay(r.place, r.size, (r.more || 0) + (r.beaten || 0) * BEATEN_PAY); this.net.tell({ k: 'tz', at: g.at, s: g.status() }); this.game = null; g.end?.(); this.ended(); this.gain(pay);
    this.message(r.draw ? 'NERIJEŠENO' : r.place === 1 ? 'POBJEDA!' : r.size === 2 ? 'PORAZ' : `${r.place}. MJESTO`, `${r.line} · +${pay.money} €`, r.place === 1 && !r.draw ? 'good' : ''); this.sound(0.9, r.place === 1 ? 1100 : 600); if (r.place === 1 && !r.draw) this.tone('cheer'); this.say(`${g.constructor.title}: ${r.table}`); this.done(g.kind, r.place === 1 && !r.draw);
  }

  /** tu a new game, tj somebody is in and on which side, tq left, tz what somebody has done so far, te something just happened. */
  hear(p, m) {
    if (!Number.isFinite(m.at)) return; const wait = m.at - this.now(), g = this.game && same(this.game.at, m.at) ? this.game : null;
    if (m.k === 'tu') { const R = Object.hasOwn(this.rules, m.g) && this.rules[m.g]; if (R && R.fits(m.f) && wait > 1 && wait < 25 && !this.on) { this.invite = { at: m.at, g: m.g, f: m.f, nick: p.nick }; this.sound(0.4, 800); this.say(`${p.nick} zove: ${R.title}`); } return; }
    if (m.k === 'tj') {
      if (wait < 0 || wait > 25 || !Number.isInteger(m.s) || m.s < 0 || m.s > 3) return; const x = { name: p.nick, side: m.s, ...(Number.isInteger(m.n) && m.n >= 0 && m.n < 4 ? { n: m.n } : {}) };
      if (!g) { if (!this.known.has(m.at)) { if (this.known.size > 5) return; this.known.set(m.at, new Map()); } this.known.get(m.at).set(p.id, x); return; }
      if (g.list || m.s >= g.constructor.sides.length) return; const fresh = !g.real.has(p.id); g.real.set(p.id, x); if (fresh) this.join1(p); return;
    }
    if (m.k === 'tq') { this.known.get(m.at)?.delete(p.id); if (g) this.gone(p.id); return; }
    if (!g?.list || !g.real.has(p.id)) return; g.heard.set(p.id, performance.now());
    if (m.k === 'tz' && whole(m.s, 24)) g.take(p.id, m.s); if (m.k === 'te' && Array.isArray(m.e) && m.e.length < 14) g.happen(p.id, m.e);
  }
  hearBots(p, d) { const g = this.game; if (!g?.list || !g.hearBots || !d || !same(d.g ?? -1, g.at) || !g.real.has(p.id)) return; g.heard.set(p.id, performance.now()); if (this.boss() === p.id) g.hearBots(d); }
  gone(id) { for (const l of this.known.values()) l.delete(id); if (this.game?.real.delete(id)) this.game.lost?.(id); }

  text(rows) {
    const g = this.game; if (!g) return ''; if (g.list) return g.text(rows); const l = this.roster(), n = l.filter((x) => x.bot === undefined).length;
    return [g.constructor.title, `za ${Math.max(0, Math.ceil(g.at - this.now()))} s · ${g.constructor.together ? g.constructor.jobs[g.seat || 0] : TEAMS[g.side].name}`, `${n} ${n > 1 ? 'igrača' : 'igrač'}, ostalo botovi`].join('\n');
  }
  get hint() { const i = this.invite; return i && !this.on ? `G: ${this.rules[i.g].title} (${i.nick}), za ${Math.max(0, Math.ceil(i.at - this.now()))} s` : ''; }
  /** What can be done right now, for the line at the bottom. */
  help(touch) { const g = this.game; return !g ? '' : g.list ? g.help?.(touch) || '' : g.constructor.together ? 'G: promijeni mjesto u bobu' : 'G: promijeni momčad'; }
  marks() { return this.game?.list ? this.game.marks() : []; }
}
export const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
