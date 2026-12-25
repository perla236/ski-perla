// Snowparks of the owners of cabins: which one stands on each mountain, its pieces as things to ride, and points of a run through it. No rendering.
import { STRIP, STRIPS, Feature, addRound, getTerrainHeight, layPieces, onStrip } from './world.js';
import { PIECES, TINTS, TURN, goodRun, scoreRun } from './parksave.js';

export const spot = (q, s, w) => ({ x: q.x + q.dx * s + q.dz * w, z: q.z + q.dz * s - q.dx * w });
export const stripOf = (area) => STRIPS.find((q) => q.area === area);
const ring = (q, s, w, yaw) => { const p = spot(q, s, w); return { ...p, y: getTerrainHeight(p.x, p.z), yaw }; };
export const LAMPS = [30, 80, 130, 180].flatMap((s, i) => [[s, (i % 2 ? 1 : -1) * (STRIP.half + 1.6)]]);
for (const q of STRIPS) {
  q.gate = ring(q, 5, -11.5, q.yaw); q.end = ring(q, STRIP.L + 5, 0, q.yaw); q.pieces = [];
  // Posts of the gate always stand; those of the lights only when somebody bought them.
  for (const w of [-8, 8]) { const p = spot(q, 9, w); addRound({ ...p, y: getTerrainHeight(p.x, p.z), r: 0.22, top: 5, kind: 'pylon' }); }
  q.posts = LAMPS.map(([s, w]) => { const p = spot(q, s, w), y = getTerrainHeight(p.x, p.z); return Object.assign(addRound({ ...p, y: -9999, r: 0.18, top: 8, kind: 'pylon' }), { up: y }); });
  { const p = spot(q, 3, 11.8), y = getTerrainHeight(p.x, p.z); q.table = Object.assign(addRound({ ...p, y: -9999, r: 1.7, top: 1, kind: 'bench' }), { up: y }); }
}
/** One piece as a thing to ride. */
export function pieceOf(q, [id, s, w, t], tint = 'blue') {
  const { kind, shape, L, W, H, extra } = PIECES[id], p = spot(q, s, w), color = TINTS[tint].color;
  return new Feature(kind, shape, p.x, p.z, q.yaw + t * TURN, L, W, H, { ...extra, id, tint: color });
}
/** Points of one run from the gate to the end. */
export class ParkRun {
  constructor() { this.on = null; this.points = 0; this.wait = 0; }
  /** Every frame. free: on skis and nothing else going on. busy: a combo is still open. Returns { strip, points } at the end of a good run. */
  update(dt, p, strip, free, busy) {
    if (!free || p.mode === 'crash') { this.on = null; return null; }
    const q = this.on || strip; if (!q) return null; const { s, w } = onStrip(q, p.pos.x, p.pos.z);
    if (!this.on) { if (s > 0 && s < 22 && Math.abs(w) < STRIP.half && p.speed > 1.5) { this.on = q; this.points = 0; this.wait = 0; } return null; }
    if (s < -4 || Math.abs(w) > STRIP.half + 12) { this.on = null; return null; }
    if (s < STRIP.L - 6) return null;
    if (busy && (this.wait += dt) < 5) return null; // the last trick still counts
    this.on = null; return this.points > 0 ? { strip: q, points: this.points } : null;
  }
  combo(points) { if (this.on) this.points += points; }
}

/** Whose parks there are and which of them stand. */
export class Parks {
  /** ctx: { homes, net, player, save(), told(nick, points, best) } */
  constructor(ctx) { Object.assign(this, ctx); this.pick = new Map(); this.shown = new Map(); this.version = 0; }
  /** Parks on a mountain: [{ id, nick, mine, park }] */
  on(area) { const { homes } = this; return homes.on({ area }).filter((o) => o.home.park).map((o) => ({ id: o.id, nick: o.nick, mine: o.mine, park: o.home.park })); }
  /** The one that stands: the same for everybody in the room. */
  stands(area) { const all = this.on(area), pick = this.pick.get(area); return all.find((o) => o.id === pick?.id) || all.sort((a, b) => (a.id < b.id ? -1 : 1))[0] || null; }
  /** Asks for another park on this mountain. */
  choose(area, id) { const n = (this.pick.get(area)?.n || 0) + 1; this.pick.set(area, { id, n }); this.version++; this.net.tell({ k: 'pk', a: area, o: id, n }); }
  /** Mine should stand, because I am building it. */
  mineUp() { const h = this.homes.mine; if (h?.park && !this.stands(h.area)?.mine) this.choose(h.area, this.homes.net.id || 'ja'); }
  tell(only) { for (const [a, { id, n }] of this.pick) this.net.tell({ k: 'pk', a, o: id, n }, only); }
  hear(p, m) {
    if (m.k === 'pk') { if (!stripOf(m.a) || typeof m.o !== 'string' || m.o.length > 80 || !Number.isInteger(m.n) || m.n < 1 || m.n > 1e6) return; const old = this.pick.get(m.a); if (!old || m.n > old.n || (m.n === old.n && m.o < old.id)) { this.pick.set(m.a, { id: m.o, n: m.n }); this.version++; } return; }
    const k = this.homes.mine?.park; if (m.to !== this.net.id || !k || !goodRun(m.p)) return; // somebody rode through mine
    this.told(p.nick, m.p, scoreRun(k, p.nick, m.p)); this.save(); this.homes.tell();
  }
  /** I came through a park. Returns { owner, best }. */
  rode(area, nick, points) {
    const o = this.stands(area); if (!o) return null; const best = points > (o.park.tops[0]?.[1] || 0);
    if (o.mine) { scoreRun(this.homes.mine.park, nick, points); this.save(); this.homes.tell(); } else this.net.tell({ k: 'pr', to: o.id, p: points });
    return { owner: o, best };
  }
  /** Puts what should stand into the world; not under somebody who is riding there. Returns the areas that changed. */
  lay(hurry = false) {
    const now = `${this.homes.version}:${this.version}`; if (now === this.now && !this.late) return []; this.now = now; this.late = false;
    const out = [];
    for (const q of STRIPS) {
      const o = this.stands(q.area), key = o ? JSON.stringify([o.nick, o.park.list, o.park.tint, o.park.extra]) : ''; if (key === (this.shown.get(q.area) ?? '-')) continue;
      const { pos, speed, mode } = this.player, { s, w } = onStrip(q, pos.x, pos.z), here = !this.player.inside && s > -5 && s < STRIP.L + 5 && Math.abs(w) < STRIP.half + 3; if (here && !hurry && (speed > 1 || mode !== 'ground' && mode !== 'walk')) { this.late = true; continue; }
      this.shown.set(q.area, key); q.owner = o; layPieces(q.area, o ? o.park.list.map((l) => pieceOf(q, l, o.park.tint)) : []);
      q.table.y = o?.park.extra.includes('grill') ? q.table.up : -9999; for (const r of q.posts) r.y = o?.park.extra.includes('lights') ? r.up : -9999;
      q.zone.name = o ? 'SNOWPARK' : 'SNOWPARK KRAJ KOLIBE'; q.zone.note = o ? '' : 'mjesto za tvoj park'; q.zone.nick = o ? o.nick : '';
      if (here) { const { yaw } = this.player; this.player.placeAt(pos.x, pos.z); this.player.yaw = yaw; } out.push(q);
    }
    return out;
  }
}
export const stripNear = (x, z, far = 2.8) => STRIPS.find((q) => Math.hypot(x - q.gate.x, z - q.gate.z) < far) || null;
export const endNear = (x, z) => STRIPS.find((q) => Math.hypot(x - q.end.x, z - q.end.z) < 5) || null;
