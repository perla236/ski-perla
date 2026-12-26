// Where cabins can stand, one place on every mountain, and whose they are. Layout, collision and rules; no rendering.
import { areas, addSolid, clamp, getTerrainHeight } from './world.js';
import { SUNK } from './places.js';
import { freeWay } from './craft.js';
import './firstaid.js'; // everything else stands before the cabins
import './missions.js';
import { TOP, cleanGuestHome, homeMessage } from './homesave.js';

export const W = 10, D = 8, ANNEX = 4.8, DECK = 4.4; // the house, and what grows on either side of it
export const KENNEL = [3.65, D / 2 + 1.75]; // the doghouse, right of the door
export const local = (o, x, z) => ({ x: o.x + x * Math.cos(o.yaw) + z * Math.sin(o.yaw), z: o.z - x * Math.sin(o.yaw) + z * Math.cos(o.yaw) });
/** Quiet, level ground beside a run, clear of everything else; looked for once and written down, so the mountain loads fast. tests/homes.test.mjs checks it. */
const PLACES = { kronplatz: [-183.67, 732, -1.28], jahorina: [-2126, 2395.22, 0.49], krvavec: [1636, 864.91, 0.4], vogel: [-155.58, 3236, 2.54], nassfeld: [-1527.86, 6466, -1.17], sillian: [635.36, 6882, 2.41] };
/** One for every mountain: { area, x, y, z, yaw, door, sled }; door is where the ring lies. */
export const plots = areas.map((a) => {
  const [px, pz, yaw] = PLACES[a.id], o = { x: px, z: pz, yaw }; let low = Infinity; for (const x of [-W / 2, W / 2]) for (const z of [-D / 2, D / 2]) { const p = local(o, x, z); low = Math.min(low, getTerrainHeight(p.x, p.z)); }
  const y = clamp(getTerrainHeight(o.x, o.z) - SUNK, low - 0.75, low + 1.4), d = local(o, 0, D / 2 + 2.9), box = (x, z, hw, hd, top) => { const q = local(o, x, z), s = { x: q.x, z: q.z, y: y - 2, yaw: o.yaw, hw, hd, top, kind: 'building' }; addSolid(s); return s; };
  const plot = { area: a.id, mountain: a.name, x: o.x, z: o.z, y, yaw: o.yaw, door: { x: d.x, z: d.z, y: getTerrainHeight(d.x, d.z), yaw: o.yaw }, level: 0 };
  plot.solids = { house: box(0, 0, W / 2, D / 2, 7), deck: box(-(W + DECK) / 2, 0.4, DECK / 2, D / 2 - 0.4, 4), garage: box((W + ANNEX) / 2, -0.4, ANNEX / 2, D / 2 - 0.4, 6.2) };
  const s = local(o, (W + ANNEX) / 2, D / 2 + 3); let way = -1; for (const t of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) { const f = freeWay(s.x, s.z, o.yaw + t) - Math.abs(t) * 3; if (f > way) { way = f; plot.sled = { ...s, yaw: o.yaw + t }; } }
  const k = local(o, KENNEL[0], KENNEL[1]), l = local(o, KENNEL[0], KENNEL[1] + 1.75); plot.kennel = { x: k.x, z: k.z, y: getTerrainHeight(k.x, k.z), yaw: o.yaw }; plot.mat = { x: l.x, z: l.z, yaw: o.yaw }; plot.solids.kennel = { x: k.x, z: k.z, y: -9999, yaw: o.yaw, hw: 0.72, hd: 0.85, top: 2.4, kind: 'log' }; addSolid(plot.solids.kennel);
  size(plot, 1); return plot;
});
/** What of it is there to bump into. */
export function size(plot, level) { if (plot.level === level) return; plot.level = level; const { house, deck, garage } = plot.solids, y = plot.y - 2; house.top = level > 1 ? 10.7 : 7.8; deck.y = level > 1 ? y : -9999; garage.y = level > 2 ? y : -9999; }
/** The doghouse is there only when a dog is. */
export function house(plot, on) { plot.solids.kennel.y = on ? plot.kennel.y - 1 : -9999; }
export const plotOf = (area) => plots.find((p) => p.area === area);
export const plotAt = (x, z) => plots.find((p) => Math.hypot(x - p.door.x, z - p.door.z) < 2.8) || null;
/** In front of the garage of my own cabin. */
export const garageAt = (home, x, z) => { const p = home?.level >= TOP && plotOf(home.area); return p && Math.hypot(x - p.sled.x, z - p.sled.z) < 2.8 ? p : null; };

/** Whose cabins there are: mine and those of everybody in the room. */
export class Homes {
  /** ctx: { profile, net, nick(), cups(): [0..3], medals(): [3], looks(): { look, board }, people(): [{ id, nick, look, board }] } */
  constructor(ctx) { Object.assign(this, ctx); this.others = new Map(); this.version = 0; }
  get mine() { return this.profile.home; }
  get message() { const h = this.mine; return homeMessage(h, h ? this.cups() : [], h ? this.medals() : [], this.dog); }
  get dog() { return this.profile.home ? this.profile.dog || null : null; }
  /** Tells everybody, or one who has just come. */
  tell(only) { if (!only) this.version++; if (this.mine || !only) this.net.tell(this.message, only); }
  hear(p, m) { const h = cleanGuestHome(m.h); if (h) this.others.set(p.id, h); else this.others.delete(p.id); this.version++; }
  gone(id) { if (this.others.delete(id)) this.version++; }
  /** Cabins on a plot, mine first: [{ id, nick, mine, home, cups, medals }] */
  on(plot) {
    const out = [], { mine } = this; if (mine?.area === plot.area) out.push({ id: this.net.id || 'ja', nick: this.nick(), mine: true, home: mine, dog: this.dog, cups: this.cups(), medals: this.medals(), ...this.looks() });
    for (const { id, nick, look, board } of this.people()) { const h = this.others.get(id); if (h?.area === plot.area) out.push({ id, nick, mine: false, home: h, dog: h.dog, cups: h.cups, medals: h.medals, look, board }); }
    return out;
  }
  /** The one that is seen from outside: mine, or else the largest. */
  seen(plot) { return this.on(plot).sort((a, b) => b.mine - a.mine || b.home.level - a.home.level)[0] || null; }
  /** Door to a cabin, for rooms.js; the same place for everybody who comes to visit. */
  stop(plot, who) { let n = 7; for (const c of String(who.id)) n = (n * 31 + c.charCodeAt(0)) >>> 0; return { x: plot.door.x, z: plot.door.z, y: plot.door.y, yaw: plot.yaw, kind: 'home', name: who.mine ? 'TVOJA KOLIBA' : who.nick, plot, who, level: who.home.level, set: who.home.set, shift: ((n >> 3) % 5 - 2) * 30, sink: (n % 8) * 11 }; }
}
