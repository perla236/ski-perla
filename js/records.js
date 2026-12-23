// Best times and combos: yours, and those of players you have met. Kept in this browser.
import { courseById } from './races.js';
import { cleanNick } from './profile.js';

const KEY = 'skigame.records', KEEP = 30, MAX_COMBO = 5e6;
const fine = (id, t) => Object.hasOwn(courseById, id) && Number.isFinite(t) && t >= courseById[id].least && t < 3600;

/** Best results as stored or received; anything impossible is dropped. */
export function cleanBest(b) {
  const out = { times: {}, combo: 0 };
  if (!b || typeof b !== 'object') return out;
  for (const [id, t] of Object.entries(b.times || {}).slice(0, 20)) if (fine(id, t)) out.times[id] = Math.round(t * 100) / 100;
  if (Number.isFinite(b.combo) && b.combo > 0) out.combo = Math.min(MAX_COMBO, Math.round(b.combo));
  return out;
}
/** Places on the boards of the crew when I last looked. */
const cleanSeen = (s) => Object.fromEntries(Object.entries(s && typeof s === 'object' ? s : {}).filter(([id, n]) => (id === 'combo' || Object.hasOwn(courseById, id)) && Number.isInteger(n) && n > 0 && n < 100));
export function cleanRecords(s) {
  return { seen: cleanSeen(s?.seen), mine: cleanBest(s?.mine), points: Number.isFinite(s?.points) && s.points > 0 ? Math.round(s.points) : 0, others: (Array.isArray(s?.others) ? s.others.slice(0, KEEP) : []).filter((o) => Array.isArray(o) && cleanNick(o[0])).map(([n, b]) => [cleanNick(n), cleanBest(b)]) };
}
export class Records {
  constructor(storage = globalThis.localStorage) {
    this.storage = storage; let s = {};
    try { s = JSON.parse(storage.getItem(KEY)) || {}; } catch { /* first visit or blocked storage */ }
    s = cleanRecords(s); this.mine = s.mine; this.points = s.points; this.seen = s.seen; this.team = {}; /* from the sheet, see crew.js */ this.others = new Map(s.others);
  }
  save() { try { this.storage.setItem(KEY, JSON.stringify({ mine: this.mine, points: this.points, seen: this.seen, others: [...this.others] })); } catch { /* storage blocked */ } }

  /** True for a new personal best. */
  finish(id, t) {
    t = Math.round(t * 100) / 100;
    if (!fine(id, t) || this.mine.times[id] <= t) return false;
    this.mine.times[id] = t; this.save(); return true;
  }
  combo(points) {
    this.points += points;
    const best = points > this.mine.combo;
    if (best) this.mine.combo = points;
    this.save(); return best;
  }
  /** Results of another player, straight from them. */
  meet(nick, best) {
    const b = cleanBest(best), old = this.others.get(nick);
    if (old) { for (const [id, t] of Object.entries(old.times)) b.times[id] = Math.min(t, b.times[id] ?? Infinity); b.combo = Math.max(b.combo, old.combo); this.others.delete(nick); }
    this.others.set(nick, b);
    if (this.others.size > KEEP) this.others.delete(this.others.keys().next().value);
    this.save();
  }
  /** [[name, value, mine]] best first. */
  board(id, me) {
    const value = (b) => (id === 'combo' ? b.combo || undefined : b.times[id]);
    // The whole crew from the sheet and those met on the mountain; the same nickname counts once, with the better result.
    const all = new Map(), up = id === 'combo', put = (n, v) => { if (v !== undefined && n !== me && !(up ? all.get(n) >= v : all.get(n) <= v)) all.set(n, v); };
    (this.team[id]?.top || []).forEach(([n, v], i) => { if (this.team[id].me?.[0] !== i + 1) put(n, v); }); for (const [n, b] of this.others) put(n, value(b));
    return [[me, value(this.mine), true], ...[...all].map(([n, v]) => [n, v, false])].filter((r) => r[1] !== undefined).sort((a, b) => (up ? b[1] - a[1] : a[1] - b[1]));
  }
}
