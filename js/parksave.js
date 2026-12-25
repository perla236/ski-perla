// A snowpark of your own: what can stand in it, what it costs, where things may go and what is saved. Knows nothing about the mountain.
import { cleanNick } from './profile.js';

export const LENGTH = 200, HALF = 15, MOST = 14; // metres of the strip, half its width, pieces that can stand at once
export const OPEN = 1500, TURN = 0.1, TURNS = 3, TOPS = 5;
const p = (name, note, price, kind, shape, L, W, H, extra = {}) => ({ name, note, price, kind, shape, L, W, H, extra });
const table = (up, flat, down) => ({ up, flat, L: up + flat + down });
/** Every piece. Their shapes are those of the public park and the runs, so they ride just the same. */
export const PIECES = {
  small: p('Mala skakaonica', 'za prve trikove', 300, 'kicker', 'kicker', 9, 6, 1.4),
  big: p('Velika skakaonica', 'visoko i daleko', 900, 'kicker', 'kicker', 14, 9, 2.8),
  table1: p('Mali stol', 'skok s doskokom', 800, 'table', 'table', 29, 7, 1.6, table(11, 6, 12)),
  table2: p('Veliki stol', 'dugi let, mek doskok', 1600, 'table', 'table', 37, 9, 2.4, table(13, 9, 15)),
  air: p('Big Air', 'traži puni zalet', 4000, 'bigair', 'table', 65, 11, 4.6, table(22, 15, 28)),
  box: p('Box', 'široko i lagano', 250, 'box', 'slab', 8, 1.2, 0.5),
  rail: p('Rail', 'cijev od 10 m', 300, 'rail', 'slab', 10, 0.6, 0.5),
  long: p('Dugi rail', 'cijev od 14 m', 500, 'rail', 'slab', 14, 0.6, 0.5),
  bow: p('Savijeni rail', 'gore pa dolje', 600, 'rail', 'bow', 11, 0.6, 0.5, { arc: 0.8 }),
  fun: p('Funbox', 'kratki skok sa stolom', 1100, 'funbox', 'table', 18, 5, 1.3, table(6, 6, 6)),
  waves: p('Valovi', 'tri grbe za ritam', 700, 'waves', 'waves', 27, 8, 0.9, { waves: 3 }),
  log: p('Deblo', 'klizi po drvu', 200, 'log', 'log', 9, 0.8, 0.5),
  van: p('Stari kombi', 'preko krova', 1400, 'box', 'roof', 10, 1.7, 1.5, { up: 5 }),
};
const IDS = Object.keys(PIECES); // the order is also the number used over the network, so new pieces go last
const c = (name, color, price = 0) => ({ name, color, price });
export const TINTS = { blue: c('Plava', 0x1557ff), pink: c('Roza', 0xff3d8f, 100), green: c('Zelena', 0x18a84a, 100), orange: c('Narančasta', 0xff7a1a, 100), purple: c('Ljubičasta', 0x7a3fd1, 100), black: c('Crna', 0x1b1e2a, 100) };
export const EXTRAS = { lights: { name: 'Reflektori', note: 'park svijetli i noću', price: 1200 }, flags: { name: 'Zastave', note: 'uz obje strane parka', price: 300 }, grill: { name: 'Klupe i roštilj', note: 'za ekipu na startu', price: 500 } };
const START = [['small', 32, -6, 0], ['box', 62, 5, 0], ['rail', 96, -5, 0]];

// ---- Where things may stand
/** Room a piece takes: metres along the strip and across it. */
export function room([id, s, w, t]) {
  const { L, W } = PIECES[id], a = t * TURN, sin = Math.sin(a), cos = Math.cos(a), S = [], X = []; for (const l of [0, L]) for (const h of [-W / 2, W / 2]) { S.push(s + l * cos - h * sin); X.push(w + l * sin + h * cos); }
  return { s0: Math.min(...S), s1: Math.max(...S), w0: Math.min(...X), w1: Math.max(...X) };
}
export const inside = (o) => { const r = room(o); return r.s0 >= 13 && r.s1 <= LENGTH - 6 && r.w0 >= -HALF + 0.5 && r.w1 <= HALF - 0.5; };
const apart = (a, b) => a.s1 + 3 <= b.s0 || b.s1 + 3 <= a.s0 || a.w1 + 0.8 <= b.w0 || b.w1 + 0.8 <= a.w0;
/** May it stand there beside all the others? skip: its own number in the list. */
export const fits = (list, o, skip = -1) => { if (!inside(o)) return false; const r = room(o); return list.every((q, i) => i === skip || apart(r, room(q))); };
/** A free place for one more, from the top down; null when there is none. First where there is room to ride up to it and away. */
export function place(list, id) {
  const clear = (r, q) => r.s1 + 16 <= q.s0 || q.s1 + 16 <= r.s0 || r.w1 + 0.8 <= q.w0 || q.w1 + 0.8 <= r.w0;
  for (let s = 28; s < LENGTH; s += 4) for (const w of [-6, 6, 0, -10, 10]) { const o = [id, s, w, 0]; if (fits(list, o) && list.every((q) => clear(room(o), room(q)))) return o; }
  for (let s = 14; s < LENGTH; s += 2) for (const w of [0, -7, 7, -4, 4, -10, 10, -12, 12]) { const o = [id, s, w, 0]; if (fits(list, o)) return o; }
  return null;
}

// ---- What is saved and sent
function cleanList(l, may = () => true) {
  const out = [];
  for (const o of (Array.isArray(l) ? l : []).slice(0, 60)) {
    if (!Array.isArray(o) || out.length >= MOST) continue; const [id, s, w, t] = o; if (typeof id !== 'string' || !Object.hasOwn(PIECES, id) || ![s, w, t].every(Number.isInteger) || Math.abs(t) > TURNS) continue;
    const q = [id, s, w, t]; if (fits(out, q) && may(id, out)) out.push(q);
  }
  return out;
}
const cleanTops = (l) => { const seen = new Set(); return (Array.isArray(l) ? l : []).slice(0, 20).map((o) => (Array.isArray(o) ? [cleanNick(o[0]), o[1]] : [])).filter(([n, v]) => n && goodRun(v) && !seen.has(n) && seen.add(n)).sort((a, b) => b[1] - a[1]).slice(0, TOPS); };
export const goodRun = (v) => Number.isInteger(v) && v > 0 && v <= 300000;
const cleanTint = (t) => (typeof t === 'string' && Object.hasOwn(TINTS, t) ? t : 'blue');
export const newPark = () => ({ have: { small: 1, box: 1, rail: 1 }, list: START.map((o) => [...o]), tint: 'blue', tints: ['blue'], extra: [], tops: [] });
export function cleanPark(k) {
  if (!k || typeof k !== 'object' || !k.have || typeof k.have !== 'object') return null;
  const have = {}; for (const id of IDS) if (Object.hasOwn(k.have, id) && Number.isInteger(k.have[id]) && k.have[id] > 0) have[id] = Math.min(20, k.have[id]);
  const tints = Object.keys(TINTS).filter((t) => !TINTS[t].price || (Array.isArray(k.tints) && k.tints.includes(t))), tint = cleanTint(k.tint);
  return { have, list: cleanList(k.list, (id, out) => out.filter((o) => o[0] === id).length < (have[id] || 0)), tint: tints.includes(tint) ? tint : 'blue', tints, extra: Object.keys(EXTRAS).filter((e) => Array.isArray(k.extra) && k.extra.includes(e)), tops: cleanTops(k.tops) };
}
export const parkMessage = (k) => k && { l: k.list.map(([id, ...o]) => [IDS.indexOf(id), ...o]), c: k.tint, x: k.extra, b: k.tops };
export function cleanGuestPark(m) {
  if (!m || typeof m !== 'object') return null;
  return { list: cleanList((Array.isArray(m.l) ? m.l : []).slice(0, 60).map((o) => (Array.isArray(o) ? [IDS[o[0]], ...o.slice(1, 4)] : o))), tint: cleanTint(m.c), extra: Object.keys(EXTRAS).filter((e) => Array.isArray(m.x) && m.x.includes(e)), tops: cleanTops(m.b) };
}

// ---- Buying and building. Each returns what is wrong, or ''.
const pay = (who, price) => { if (who.money < price) return `Fali ti ${price - who.money} €.`; who.money -= price; return ''; };
export function openPark(who) { if (!who.home) return 'Prvo ti treba koliba.'; if (who.home.park) return 'Već imaš park.'; const no = pay(who, OPEN); if (!no) who.home.park = newPark(); return no; }
/** Bought pieces that do not stand in the park now. */
export const stored = (k, id) => (k.have[id] || 0) - k.list.filter((o) => o[0] === id).length;
/** Puts up one more, from the store or bought new. */
export function addPiece(who, id) {
  const k = who.home?.park; if (!k || !Object.hasOwn(PIECES, id)) return 'Toga nema.'; if (k.list.length >= MOST) return `U park stane ${MOST} elemenata.`;
  const o = place(k.list, id); if (!o) return 'Nema toliko mjesta. Pomakni nešto ili spremi.';
  if (stored(k, id) < 1) { const no = pay(who, PIECES[id].price); if (no) return no; k.have[id] = (k.have[id] || 0) + 1; }
  k.list.push(o); return '';
}
export function movePiece(k, i, s, w, t) { const old = k.list[i], o = [old[0], s, w, t]; if (Math.abs(t) > TURNS) return 'Više se ne može zakrenuti.'; if (!fits(k.list, o, i)) return 'Tu nema mjesta.'; k.list[i] = o; return ''; }
export const storePiece = (k, i) => { k.list.splice(i, 1); };
export function tintPark(who, id) { const k = who.home?.park; if (!k || !Object.hasOwn(TINTS, id)) return 'Toga nema.'; if (!k.tints.includes(id)) { const no = pay(who, TINTS[id].price); if (no) return no; k.tints.push(id); } k.tint = id; return ''; }
export function buyExtra(who, id) { const k = who.home?.park; if (!k || !Object.hasOwn(EXTRAS, id) || k.extra.includes(id)) return 'Toga nema.'; const no = pay(who, EXTRAS[id].price); if (!no) k.extra.push(id); return no; }
/** Writes a run into the table of the park. True for a new best of the park. */
export function scoreRun(k, nick, points) {
  if (!goodRun(points) || !cleanNick(nick)) return false; const best = k.tops[0]?.[1] || 0;
  k.tops = cleanTops([...k.tops, [nick, points]]); return points > best;
}
