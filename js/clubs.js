// Clubs, kept in the Google sheet beside the accounts (google/skripta.gs): joining, the goals everybody works on, the table and the prizes.
import { MOST, PLACE_PAY, STEP_NAMES, STEP_PAY, cleanBadge, cleanCode, cleanName, cleanTag, clubGoals, freshWeek, isId, stepOf } from './clubsave.js';
import { METRICS } from './career.js';
import { cleanNick } from './profile.js';

const EVERY = 240, SAY = { taken: 'Klub s tim imenom ili kraticom već postoji.', clubfull: `U klubu je već ${MOST} članova.`, code: 'Ta šifra nije točna.', none: 'Tog kluba više nema.', member: 'Već si u klubu.', boss: 'To može samo vođa kluba.', many: 'Trenutno se ne mogu osnivati novi klubovi.' };
const whole = (v, max = 1e9) => (Number.isFinite(v) && v > 0 ? Math.min(max, Math.floor(v)) : 0), three = (l) => [0, 1, 2].map((i) => whole(l?.[i]));

/** The table of the clubs, without anything odd: [{ id, name, tag, crest, open, n, p, last, total }], best of the week first. */
export function cleanClubs(list) {
  const out = [], seen = new Set(); for (const r of Array.isArray(list) ? list.slice(0, 200) : []) { const b = cleanBadge(r); if (b && !seen.has(b.id)) { seen.add(b.id); out.push({ ...b, open: r.open === true, n: whole(r.n, 99), p: whole(r.p), last: whole(r.last), total: whole(r.total) }); } }
  return out.sort((a, b) => b.p - a.p || b.total - a.total || (a.id < b.id ? -1 : 1));
}
/** My club with its people, or null. */
export function cleanMine(m) {
  const b = cleanBadge(m); if (!b) return null;
  return { ...b, open: m.open === true, code: cleanCode(m.code), boss: m.boss === true, w: whole(m.w), v: three(m.v), p: whole(m.p), lastV: three(m.lastV), last: whole(m.last), total: whole(m.total), did: m.did === true, didLast: m.didLast === true,
    people: (Array.isArray(m.people) ? m.people.slice(0, MOST) : []).map((x) => ({ key: String(x?.key ?? '').slice(0, 40), nick: cleanNick(x?.nick), p: whole(x?.p), boss: x?.boss === true, me: x?.me === true })).filter((x) => x.nick && x.key).sort((a, c) => c.p - a.p) };
}
/** Last week's order, winners first; only clubs that did something. */
export const lastOrder = (list) => list.filter((c) => c.last > 0).sort((a, b) => b.last - a.last || (a.id < b.id ? -1 : 1));

export class Clubs {
  /** ctx: { cloud, account() -> { name, proof } | null, profile, net, week(), clock(), save(), gain(pay), news(big, small), say(text), dress(), changed() } */
  constructor(ctx) { Object.assign(this, { clock: () => Date.now() / 1000, news() {}, say() {}, dress() {}, changed() {}, save() {} }, ctx); this.list = []; this.mine = null; this.state = this.cloud.on ? 'wait' : 'off'; this.asked = -1e9; this.busy = this.acting = false; this.calls = new Map(); this.sent = ''; this.turn(); }
  get data() { return this.profile.club; }
  get on() { return this.state === 'ok'; }
  get goals() { return clubGoals(this.week()); }
  get champion() { return lastOrder(this.list)[0] || null; }

  // ---- What I do counts, from the first metre
  turn() { const d = this.data, n = this.week(); if (d.week.n !== n) d.week = freshWeek(n); if (d.paid.n !== n) { d.before = d.paid; d.paid = { n, t: [0, 0, 0], place: false }; if (d.before.n !== n - 1) d.before = { n: n - 1, t: [0, 0, 0], place: false }; } }
  note(metric, v) { this.turn(); const w = this.data.week; this.goals.forEach((g, i) => { if (g.metric === metric && v > 0) w.v[i] = Math.min(3e6, Math.round((w.v[i] + v) * 10) / 10); }); }
  points(n) { this.turn(); const w = this.data.week; if (n > 0) w.p = Math.min(2e4, w.p + n); }

  // ---- The sheet
  ask(act, data = {}, leaving = false) {
    const go = async () => {
      const a = this.account(); this.turn(); const w = this.data.week, at = { w: w.n, v: w.v.map(Math.floor), p: Math.floor(w.p) }, sent = JSON.stringify(at);
      const m = await this.cloud.ask('club', a ? { name: a.name, proof: a.proof, nick: this.profile.nick, act, ...at, ...data } : { name: '?gost', act: 'list', w: w.n }, { leaving });
      if (a) this.sent = sent; return m;
    };
    const p = (this.line || Promise.resolve()).then(go, go); this.line = p.catch(() => {}); return p;
  }
  get unsent() { const w = this.data.week; return !!this.data.id && JSON.stringify({ w: w.n, v: w.v.map(Math.floor), p: Math.floor(w.p) }) !== this.sent; }
  learn(m) {
    this.state = 'ok'; this.list = cleanClubs(m.clubs); if (!this.account()) { this.mine = null; this.changed(); return; }
    const was = this.data.id; this.mine = cleanMine(m.club); const d = this.data, b = this.mine || { id: '', name: '', tag: '', crest: null }, face = [d.id, d.name, d.tag, d.crest].join();
    Object.assign(d, { id: b.id, name: b.name, tag: b.tag, crest: b.crest }); if ([d.id, d.name, d.tag, d.crest].join() !== face) { this.dress(); this.save(); }
    if (was && !this.mine) this.say('Više nisi u klubu.'); if (this.mine) this.settle(); this.changed();
  }
  /** Pays everybody who helped: every step of this week and the last one, and the place of the club. */
  settle() {
    const { mine } = this, d = this.data; let any = false; if (mine.w !== d.paid.n) return; // midnight between two time zones
    for (const [paid, v, did] of [[d.before, mine.lastV, mine.didLast], [d.paid, mine.v, mine.did]]) if (did) clubGoals(paid.n).forEach((g, i) => {
      for (const top = stepOf(g, v[i]); paid.t[i] < top;) { const n = paid.t[i]++, pay = STEP_PAY[n]; any = true; this.gain(pay); this.news(`KLUB: ${STEP_NAMES[n]}`, `${METRICS[g.metric].label} · +${pay.money} €`); this.say(`${mine.name}: ${METRICS[g.metric].label}, ${STEP_NAMES[n].toLowerCase()}, +${pay.money} €`); }
    });
    if (mine.didLast && !d.before.place) { d.before.place = any = true; const order = lastOrder(this.list), n = order.findIndex((c) => c.id === mine.id); if (n >= 0 && n < 3 && order.length > n + 1) { this.gain({ money: PLACE_PAY[n], xp: 150 }); this.news(n ? `KLUB JE ${n + 1}. PROŠLI TJEDAN` : 'KLUB JE PRVAK TJEDNA!', `+${PLACE_PAY[n]} €`); } }
    if (any) this.save();
  }
  /** Now and then: takes what I did there and fetches the rest. soon: somebody is looking at the page. */
  async refresh(soon = false) {
    const t = this.clock(); if (this.state === 'off' || this.busy || t - this.asked < (soon ? 15 : EVERY)) return; this.asked = t; this.busy = true;
    try { this.learn(await this.ask('see')); } catch (e) { if (this.state !== 'ok') this.state = e.said === 'bad' ? 'old' : 'lost'; this.changed(); } this.busy = false;
  }
  tick() { if (this.unsent || this.clock() - this.asked > EVERY * 3) this.refresh(); }
  /** The page is closing. */
  leaveGame() { if (this.on && this.account() && this.unsent) this.ask('see', {}, true).catch(() => {}); }
  /** Something I decided. Returns what is wrong, or ''. */
  async act(act, data) {
    if (this.acting) return 'Samo trenutak, pa probaj opet.'; if (!this.account()) return 'Za klub ti treba račun.'; this.acting = true; this.changed();
    let wrong = ''; try { const m = await this.ask(act, data); if (m.ok) { this.asked = this.clock(); this.learn(m); } else wrong = SAY[m.code] || 'Tablica se ne javlja, probaj opet.'; }
    catch (e) { wrong = SAY[e.said] || (e.said === 'bad' ? 'Tablica to ne prihvaća. Provjeri ime i kraticu.' : e.message); }
    this.acting = false; this.changed(); return wrong;
  }
  async found({ name, tag, crest, open }) {
    name = cleanName(name); tag = cleanTag(tag); if (name.length < 3) return 'Ime kluba mora imati bar 3 znaka.'; if (tag.length < 2) return 'Kratica mora imati 2 do 4 slova.';
    return this.act('new', { club: { name, tag, crest, open: !!open } });
  }
  async join(id, code = '') { const wrong = await this.act('join', { id, code: cleanCode(code) }); if (!wrong) { this.calls.delete(id); this.data.on = true; this.dress(); this.changed(); } return wrong; }
  leave() { return this.act('leave'); }
  kick(key) { return this.act('kick', { key }); }
  edit({ crest, open }) { return this.act('edit', { club: { crest, open: !!open } }); }
  wearing(on) { this.data.on = !!on; this.save(); this.dress(); this.changed(); }

  // ---- In the room
  /** What the others see beside my name. */
  get badge() { const { id, name, tag } = this.data; return id ? { id, name, tag } : null; }
  call(peer) { const m = this.mine; if (m) this.net.tell({ k: 'cl', id: m.id, name: m.name, tag: m.tag, crest: m.crest, code: m.code }, peer); }
  hear(p, m) { const b = cleanBadge(m); if (!b || b.id === this.data.id || !isId(b.id)) return; const again = this.calls.has(b.id); if (this.calls.size > 7 && !again) this.calls.delete(this.calls.keys().next().value); this.calls.set(b.id, { ...b, code: cleanCode(m.code), from: p.nick }); if (!again) this.news('POZIV U KLUB', `${b.name} (${p.nick}) · Izazovi, Klub`); this.changed(); }
}
