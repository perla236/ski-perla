// Where pubs can stand, one place on every mountain, whose they are, and what goes on in them. No rendering.
import { areas, addSolid, clamp, getTerrainHeight } from './world.js';
import { SUNK } from './places.js';
import { local } from './homes.js';
import { hourAt, DAY } from './sky.js';
import { LEVELS, cleanGuestPub, guestsAt, perMinute, pubMessage, rating, starsOf, tidy } from './pubsave.js';

export const W = 13, D = 10, TERRACE = [5.4, 7.4]; // the house, and the terrace that grows on its right side
export const PARTY = 180, GRACE = 60; // seconds of a party; how long one has to be there to have been at it
/** Level ground beside a run, clear of everything else; looked for once and written down. tests/pubs.test.mjs checks it. */
const PLACES = { kronplatz: [298.2, 2.1, 3], jahorina: [-2331.4, 1414.6, -0.09], krvavec: [1676.3, 1570.5, -0.15], vogel: [343.9, 4306.3, -1.57], nassfeld: [-1210.8, 7135.5, -2.85], sillian: [675.5, 6339.3, -2.24] };
export const pubPlots = areas.map((a) => {
  const [px, pz, yaw] = PLACES[a.id], o = { x: px, z: pz, yaw }; let low = Infinity; for (const x of [-W / 2, W / 2]) for (const z of [-D / 2, D / 2]) { const p = local(o, x, z); low = Math.min(low, getTerrainHeight(p.x, p.z)); }
  const y = clamp(getTerrainHeight(o.x, o.z) - SUNK, low - 0.75, low + 1.4), d = local(o, 0, D / 2 + 2.9), box = (x, z, hw, hd, top) => { const q = local(o, x, z), s = { x: q.x, z: q.z, y: y - 2, yaw: o.yaw, hw, hd, top, kind: 'building' }; addSolid(s); return s; };
  const plot = { area: a.id, mountain: a.name, x: o.x, z: o.z, y, yaw: o.yaw, door: { x: d.x, z: d.z, y: getTerrainHeight(d.x, d.z), yaw: o.yaw }, level: 0 };
  plot.solids = { house: box(0, 0, W / 2, D / 2, 7), terrace: box((W + TERRACE[0]) / 2, 0.6, TERRACE[0] / 2, TERRACE[1] / 2, 4) }; pubSize(plot, 1); return plot;
});
/** What of it is there to bump into. */
export function pubSize(plot, level) { if (plot.level === level) return; plot.level = level; const { house, terrace } = plot.solids; house.top = level > 1 ? 11.4 : 8.5; terrace.y = level > 1 ? plot.y - 2 : -9999; }
export const pubPlotOf = (area) => pubPlots.find((p) => p.area === area);
export const pubAt = (x, z) => pubPlots.find((p) => Math.hypot(x - p.door.x, z - p.door.z) < 2.8) || null;
/** Parties are for the evening: from six to five in the morning. One evening has one number. */
export const isEvening = (now) => { const h = hourAt(now); return h >= 18 || h < 5; };
export const eveningOf = (now) => Math.floor((now - (hourAt(now) / 24) * DAY) / DAY + 0.5) - (hourAt(now) < 12 ? 1 : 0);

export class Pubs {
  /** ctx: { profile, net, nick(), now(), snows(), people(): [{ id, nick }], inside(): the pub stop I am in or null, save(), gain(pay), message, say(text), changed(): what stands in the room has changed } */
  constructor(ctx) { Object.assign(this, ctx); this.others = new Map(); this.version = 0; this.party = 0; this.wait = 1; this.paid = new Map(); this.invite = null; this.been = 0; this.thanked = 0; this.last = ''; }
  get mine() { return this.profile.pub; }
  get message_() { return pubMessage(this.mine, this.partying ? this.party : 0); }
  get partying() { return this.party > this.now(); }
  /** Guests in my pub right now. */
  get guests() { return this.mine ? guestsAt(this.mine, hourAt(this.now()), this.snows(), this.partying) : 0; }
  tell(only) { if (!only) this.version++; if (this.mine || !only) this.net.tell(this.message_, only); }
  hear(p, m) {
    if (m.k === 'pb') { if (m.to === this.net.id) this.sold(p, m); return; } const pub = cleanGuestPub(m.p), was = this.others.get(p.id); if (pub) { pub.party = Math.min(pub.party, this.now() + PARTY + 5); this.others.set(p.id, pub); } else this.others.delete(p.id); this.version++;
    if (pub && pub.party > this.now() + 5 && !(was?.party > this.now())) { this.invite = { id: p.id, nick: p.nick, area: pub.area, until: Math.min(pub.party - 5, this.now() + 45) }; this.say(`${p.nick} radi tulum! Birtija: ${pubPlotOf(pub.area).mountain}`); }
  }
  gone(id) { if (this.others.delete(id)) this.version++; if (this.invite?.id === id) this.invite = null; }
  /** Pubs on a plot, mine first: [{ id, nick, mine, pub, party }] */
  on(plot) {
    const out = [], { mine } = this; if (mine?.area === plot.area) out.push({ id: this.net.id || 'ja', nick: this.nick(), mine: true, pub: mine, party: this.party });
    for (const { id, nick } of this.people()) { const b = this.others.get(id); if (b?.area === plot.area) out.push({ id, nick, mine: false, pub: b, party: b.party }); }
    return out;
  }
  seen(plot) { return this.on(plot).sort((a, b) => b.mine - a.mine || b.pub.level - a.pub.level)[0] || null; }
  partyIn(who) { return who.party > this.now(); }
  /** Door to a pub, for rooms.js; the same place for everybody who comes. */
  stop(plot, who) {
    let n = 7; for (const c of String(who.id)) n = (n * 31 + c.charCodeAt(0)) >>> 0; const { pub } = who, now = this.now(), party = this.partyIn(who), hour = hourAt(now);
    return { x: plot.door.x, z: plot.door.z, y: plot.door.y, yaw: plot.yaw, kind: 'mypub', name: who.mine ? 'TVOJA BIRTIJA' : who.nick, plot, who, level: pub.level, set: pub.set, done: pub.done, ready: tidy(pub), menu: pub.menu, price: pub.price, music: pub.music, waiter: tidy(pub) ? pub.waiter : null, party, evening: isEvening(now), crowd: guestsAt(pub, hour, this.snows(), party), shift: ((n >> 3) % 5 - 2) * 34, sink: (n % 8) * 11, seed: n % 9973 + Math.floor(now / 240) };
  }
  /** Somebody in the room ate here. What a stranger can bring in is limited, so nobody can be made rich by a trick. */
  sold(p, m) {
    if (!this.mine || !tidy(this.mine) || !Number.isFinite(m.e) || m.e <= 0) return; const minute = Math.floor(this.now() / 60), key = `${p.id} ${minute}`, had = this.paid.get(key) || 0, got = Math.round(Math.min(m.e, 40, 80 - had)); if (got <= 0) return;
    if (this.paid.size > 60) this.paid.clear(); this.paid.set(key, had + got); this.put(got); this.say(`${p.nick} je naručio/la u tvojoj birtiji: +${got} €`); this.save();
  }
  /** I paid for something in the pub of somebody else. */
  bought(stop, price) { if (stop.who && !stop.who.mine) this.net.tell({ k: 'pb', to: stop.who.id, e: price }); }
  put(n) { const b = this.mine, most = LEVELS[b.level].till, was = b.till; b.till = Math.min(most, b.till + n); b.earned += Math.round(b.till - was); if (was < most && b.till >= most) this.say('Blagajna u tvojoj birtiji je puna. Svrati po novac.'); }

  // ---- A party
  /** Why there can be none now, or ''. */
  get noParty() { const b = this.mine, now = this.now(); return !b || !tidy(b) ? 'Prvo pospremi birtiju.' : this.partying ? 'Tulum već traje.' : !isEvening(now) ? 'Tulum počinje tek navečer, od 18 sati.' : b.night === eveningOf(now) ? 'Večeras je već bio tulum. Sutra opet!' : this.profile.money < LEVELS[b.level].party ? `Fali ti ${LEVELS[b.level].party - this.profile.money} €.` : ''; }
  startParty() { const no = this.noParty; if (no) return no; const b = this.mine, now = this.now(); this.profile.money -= LEVELS[b.level].party; b.night = eveningOf(now); this.party = now + PARTY; this.friends = 0; this.took = 0; this.save(); this.tell(); this.changed(); this.message('TULUM!', 'svi u sobi su pozvani', 'good'); return ''; }
  endParty() {
    const b = this.mine, friends = this.friends || 0, stars = starsOf(rating(b)); this.party = 0; b.rep = Math.min(100, b.rep + 6 + 2 * stars + 5 * friends); this.put(60 * friends); this.gain({ money: 0, xp: 40 + 10 * stars + 25 * friends }); this.save(); this.tell(); this.changed();
    this.message('TULUM JE GOTOV', `u blagajni ${Math.round(this.took + 60 * friends)} € više · ekipe: ${friends}`, 'good');
  }
  /** After a shift behind the bar. */
  worked(shift) { const b = this.mine, { stars } = shift; b.rep = Math.max(0, Math.min(100, b.rep + (stars - 2) * 3)); b.served += shift.served; b.earned += shift.money; this.gain({ money: shift.money, xp: 10 + shift.served * 4 }); this.tell(); }

  update(dt) {
    if (this.invite && this.now() > this.invite.until) this.invite = null; const here = this.inside(), now = this.now(), b = this.mine;
    // Being at the party of somebody else is worth something, once.
    if (here && !here.who.mine && this.others.get(here.who.id)?.party > now) { const { party } = this.others.get(here.who.id), id = `${here.who.id} ${Math.round(party / 400)}`; if (this.thanked !== id && (this.been += dt) > GRACE) { this.thanked = id; this.been = 0; this.gain({ money: 0, xp: 50 }); this.message('DOBAR TULUM!', '+50 XP', 'good'); } } else this.been = 0;
    if (!b || !tidy(b)) return; this.wait -= dt; if (this.party && now >= this.party) { this.endParty(); return; }
    if (this.wait > 0) return; const t = 5 - this.wait; this.wait = 5; const n = this.guests, got = perMinute(b, n, this.partying) * Math.min(t, 10) / 60; if (this.partying) { this.took += got; this.friends = Math.max(this.friends || 0, this.visitors?.() || 0); }
    this.put(got); b.served += n && Math.random() < n * 0.03 ? 1 : 0; b.rep += (40 - b.rep) * 0.0006 * t; // people forget slowly
  }
}
