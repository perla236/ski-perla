// A pub of your own: what it can have, what it costs, how good it is and what it earns. Knows nothing about the mountain.
import { HOMES } from './missionsave.js';
import { GROUPS as HOME } from './homesave.js';
import { FOOD, menuOf } from './economy.js';

export const LEVELS = [null,
  { name: 'Birtija', price: 5000, seats: 8, dishes: 4, till: 600, party: 150, note: 'zapuštena je, prvo je sam pospremi' },
  { name: 'Gostionica', price: 9000, seats: 14, dishes: 6, till: 1500, party: 250, note: 'veća sala, terasa i mjesto za pozornicu' },
  { name: 'Planinski dom', price: 18000, seats: 20, dishes: 8, till: 3500, party: 400, note: 'najveća sala na planini i red pred vratima' }];
export const TOP = LEVELS.length - 1, MOVE = 1200;
/** What has to be put right in a pub that nobody has run for years; one bit each in pub.done. */
export const MESS = [
  { what: 'boards', name: 'daske s prozora', done: 'Opet ima svjetla!' }, { what: 'webs', name: 'paučinu', done: 'Pauk se odselio.' }, { what: 'glass', name: 'razbijeno staklo', done: 'Pod je čist.' },
  { what: 'crates', name: 'stare sanduke', done: 'Ima mjesta za stolove.' }, { what: 'tap', name: 'pipu za pivo', done: 'Pipa opet toči!' }, { what: 'stove', name: 'kamin', done: 'Vatra gori!' }];
export const CLEAN = 2 ** MESS.length - 1;
const o = (name, price = 0, points = 0, from = 1) => ({ name, price, points, from }), pick = (g) => ({ ...HOME[g], list: Object.fromEntries(Object.entries(HOME[g].list).map(([id, it]) => [id, { ...it, points: it.price ? 1 : 0, from: 1 }])) });
/** Every group: the first choice is there from the start. points: what it adds to the mark of the pub. */
export const GROUPS = {
  seats: { label: 'Stolovi', from: 1, list: { benches: o('Stolovi s klupama'), rounds: o('Okrugli stolovi', 600, 4), booths: o('Separei', 1100, 7) } },
  bar: { label: 'Šank', from: 1, list: { old: o('Stari šank'), copper: o('Bakreni šank', 1200, 5), ice: o('Ledeni šank', 2600, 8) } },
  game: { label: 'Igre', from: 1, list: { none: o('Ništa'), darts: o('Pikado', 350, 3), foos: o('Stolni nogomet', 700, 4), pool: o('Biljar', 1200, 6, 2) } },
  stage: { label: 'Pozornica', from: 2, list: { none: o('Bez'), mic: o('Karaoke', 1400, 5), band: o('Mjesto za bend', 2400, 7) } },
  ball: { label: 'Strop', from: 1, list: { none: o('Žarulje'), disco: o('Disko kugla', 800, 4) } },
  wallart: { label: 'Ukras na zidu', from: 1, list: { none: o('Ništa'), skis: o('Stare skije', 120, 1), antlers: o('Rogovi', 200, 2), neon: o('Neon s tvojim imenom', 700, 3) } },
  corner: pick('corner'), front: pick('front'), bulbs: pick('bulbs'), wall: pick('wall'), floor: pick('floor'), cloth: pick('cloth'),
};
export const PRICES = [{ name: 'Povoljno', note: 'dođe više ljudi, a potroše manje', guests: 1.2, pay: 0.8 }, { name: 'Pošteno', note: 'kao i drugdje', guests: 1, pay: 1 }, { name: 'Skupo', note: 'isplati se tek kad je birtija dobra', guests: 0.5, pay: 1.35 }];
/** wage: euros a minute. skill: how much of what guests want they really get. */
export const WAITERS = {
  stef: { name: 'Štef', note: 'spor, ali pošten', wage: 2, skill: 0.75, points: 3, from: 1 },
  marija: { name: 'Marija', note: 'brza i sve pamti', wage: 5, skill: 1, points: 7, from: 1 },
  luka: { name: 'Luka', note: 'šarmer, gosti ga traže', wage: 8, skill: 1.15, points: 10, from: 2 },
};
const first = Object.fromEntries(Object.entries(GROUPS).map(([g, { list }]) => [g, Object.keys(list)[0]]));
const known = (g, id) => Object.hasOwn(GROUPS, g) && Object.hasOwn(GROUPS[g].list, id);
const fits = (g, id, level) => Math.max(GROUPS[g].from, GROUPS[g].list[id].from) <= level;
const cleanSet = (s, level, may = () => true) => Object.fromEntries(Object.keys(GROUPS).map((g) => [g, typeof s?.[g] === 'string' && known(g, s[g]) && fits(g, s[g], level) && may(g, s[g]) ? s[g] : first[g]]));
/** Dishes a pub may serve: what the mountain knows, and a few from the valley. */
export const offerOf = (area) => [...new Set([...menuOf('', area), 'burger', 'strudla'])].filter((id) => FOOD[id] && id !== 'energija');
const cleanMenu = (menu, area, level) => { const can = offerOf(area), list = [...new Set(Array.isArray(menu) ? menu : [])].filter((id) => can.includes(id)).slice(0, LEVELS[level].dishes); return list.length ? list : ['caj', 'pivo']; };
const int = (v, lo, hi, or) => (Number.isInteger(v) && v >= lo && v <= hi ? v : or), num = (v, lo, hi, or) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : or);

export const newPub = (area) => ({ area, level: 1, done: 0, set: { ...first }, have: [], menu: ['caj', 'pivo'], price: 1, music: 2, waiter: null, till: 0, rep: 40, night: -1, served: 0, earned: 0 });
/** What is saved, checked; null without a pub. */
export function cleanPub(p) {
  if (!p || typeof p !== 'object' || !HOMES.includes(p.area) || !Number.isInteger(p.level) || p.level < 1) return null;
  const level = Math.min(TOP, p.level), have = [...new Set((Array.isArray(p.have) ? p.have : []).filter((k) => typeof k === 'string' && known(...k.split(':'))))];
  return { area: p.area, level, done: int(p.done, 0, CLEAN, 0), set: cleanSet(p.set, level, (g, id) => !GROUPS[g].list[id].price || have.includes(`${g}:${id}`)), have, menu: cleanMenu(p.menu, p.area, level), price: int(p.price, 0, 2, 1), music: int(p.music, -1, 3, 2),
    waiter: typeof p.waiter === 'string' && Object.hasOwn(WAITERS, p.waiter) && WAITERS[p.waiter].from <= level ? p.waiter : null, till: num(p.till, 0, LEVELS[level].till, 0), rep: num(p.rep, 0, 100, 40), night: int(p.night, -1, 1e9, -1), served: int(p.served, 0, 1e9, 0), earned: Math.round(num(p.earned, 0, 1e9, 0)) };
}
/** A pub of somebody else as it came over the network. party: until when, on the shared clock. */
export function cleanGuestPub(m) {
  if (!m || typeof m !== 'object' || !HOMES.includes(m.a) || !Number.isInteger(m.l) || m.l < 1 || m.l > TOP) return null;
  return { area: m.a, level: m.l, done: int(m.d, 0, CLEAN, 0), set: cleanSet(m.s, m.l), menu: cleanMenu(m.m, m.a, m.l), price: int(m.c, 0, 2, 1), music: int(m.r, -1, 3, 2), waiter: typeof m.w === 'string' && Object.hasOwn(WAITERS, m.w) ? m.w : null, rep: num(m.q, 0, 100, 40), party: num(m.t, 0, 1e12, 0) };
}
export const pubMessage = (p, party = 0) => ({ k: 'pu', p: p && { a: p.area, l: p.level, d: p.done, s: Object.fromEntries(Object.entries(p.set).filter(([g, id]) => id !== first[g])), m: p.menu, c: p.price, r: p.music, w: p.waiter, q: Math.round(p.rep), ...(party ? { t: Math.round(party) } : {}) } });
export const owns = (p, g, id) => !GROUPS[g].list[id].price || p.have.includes(`${g}:${id}`);
export const tidy = (p) => p.done === CLEAN;

// ---- How good it is
const HOT = ['caj', 'kava', 'kakao', 'bkava', 'mlijeko'], SWEET = ['smarn', 'strudla', 'ustipci', 'strukli'], kindOf = (id) => (FOOD[id].alc ? 'drink' : HOT.includes(id) ? 'hot' : SWEET.includes(id) ? 'sweet' : 'meal');
/** Marks out of 100, one by one, so the owner can see what is missing. */
export function marks(p) {
  const kinds = new Set(p.menu.map(kindOf)), decor = Object.entries(p.set).reduce((n, [g, id]) => n + GROUPS[g].list[id].points, 0);
  return { size: [0, 14, 22, 30][p.level], decor: Math.min(35, decor), menu: kinds.size * 3 + Math.min(3, Math.floor(p.menu.length / 2)), staff: p.waiter ? WAITERS[p.waiter].points : 0, fame: Math.round(p.rep / 10) };
}
export const rating = (p) => Math.min(100, Object.values(marks(p)).reduce((a, b) => a + b, 0));
export const starsOf = (n) => Math.max(1, Math.min(5, Math.floor(n / 20) + 1));
/** What a guest would grumble about first. */
export function advice(p) {
  const m = marks(p), most = { decor: 35, menu: 15, staff: 10, fame: 10 }, [worst] = Object.entries(most).sort((a, b) => m[a[0]] / a[1] - m[b[0]] / b[1])[0];
  return m[worst] / most[worst] > 0.85 ? 'Gosti: najbolja birtija na planini!' : { decor: 'Gosti: malo je pusto, uredi je.', menu: 'Gosti: jelovnik je dosadan. Dodaj nešto toplo, slatko, za pojesti i popiti.', staff: p.waiter ? 'Gosti: konobar bi mogao biti brži.' : 'Gosti: nema tko poslužiti. Zaposli konobara.', fame: 'Gosti: nismo znali da postoji. Radi za šankom ili napravi tulum.' }[worst];
}
/** Share of the seats that fill up: little in the morning, most at noon and in the evening. */
export function rush(hour) { const at = [[0, 0.5], [3, 0.12], [8, 0.3], [12, 1], [15, 0.65], [18, 0.85], [21, 1], [24, 0.5]]; for (let i = 1; i < at.length; i++) if (hour <= at[i][0]) { const [a, x] = at[i - 1], [b, y] = at[i]; return x + (y - x) * (hour - a) / (b - a); } return 0.5; }
/** Guests at this hour. bad: it snows outside; party: a party is on. */
export function guestsAt(p, hour, bad = false, party = false) {
  if (!tidy(p) || (!p.waiter && !party)) return 0; const r = rating(p) / 100, c = PRICES[p.price], much = c.guests + (p.price === 2 ? 0.45 * r : 0), { seats } = LEVELS[p.level];
  return Math.min(seats, Math.round(seats * (party ? 1 : rush(hour)) * (0.25 + 0.75 * r) * much * (bad ? 1.15 : 1) * (party ? 1.5 : 1)));
}
/** Euros a minute that go into the till, wages paid. */
export function perMinute(p, guests, party = false) {
  if (!guests) return 0; const each = p.menu.reduce((n, id) => n + FOOD[id].price, 0) / p.menu.length * 0.45, w = WAITERS[p.waiter];
  return Math.max(0, guests * each * PRICES[p.price].pay * (w?.skill || 0.6) * (party ? 1.6 : 1) - (w?.wage || 0));
}

// ---- Buying. Each returns what is wrong, or ''.
const pay = (p, price) => { if (p.money < price) return `Fali ti ${price - p.money} €.`; p.money -= price; return ''; };
export function buyPub(p, area) { if (p.pub || !HOMES.includes(area)) return 'Već imaš birtiju.'; const no = pay(p, LEVELS[1].price); if (!no) p.pub = newPub(area); return no; }
export function movePub(p, area) { if (!p.pub || p.pub.area === area || !HOMES.includes(area)) return 'Tu već stoji tvoja birtija.'; const no = pay(p, MOVE); if (!no) { p.pub.area = area; p.pub.menu = cleanMenu(p.pub.menu, area, p.pub.level); } return no; }
export function growPub(p) { const { pub } = p; if (!pub || pub.level >= TOP) return 'Veća ne može biti.'; if (!tidy(pub)) return 'Prvo je pospremi.'; const no = pay(p, LEVELS[pub.level + 1].price); if (!no) pub.level++; return no; }
export function choosePub(p, g, id) {
  const b = p.pub; if (!b || !known(g, id)) return 'Toga nema.'; const from = Math.max(GROUPS[g].from, GROUPS[g].list[id].from); if (from > b.level) return `Za to ti treba ${LEVELS[from].name}.`;
  if (!owns(b, g, id)) { const no = pay(p, GROUPS[g].list[id].price); if (no) return no; b.have.push(`${g}:${id}`); }
  b.set[g] = id; return '';
}
export function hire(p, id) { const b = p.pub, w = Object.hasOwn(WAITERS, id) && WAITERS[id]; if (!b || (id && !w)) return 'Toga nema.'; if (w && w.from > b.level) return `Za to ti treba ${LEVELS[w.from].name}.`; b.waiter = id || null; return ''; }
/** On or off the menu. */
export function serveToo(p, id) {
  const b = p.pub; if (!b || !offerOf(b.area).includes(id)) return 'Toga nema.'; const i = b.menu.indexOf(id);
  if (i >= 0) { if (b.menu.length < 2) return 'Nešto moraš nuditi.'; b.menu.splice(i, 1); return ''; } if (b.menu.length >= LEVELS[b.level].dishes) return `Na jelovnik stane ${LEVELS[b.level].dishes}. Prvo nešto makni.`; b.menu.push(id); return '';
}
/** Everything out of the till into the pocket. */
export function empty(p) { const n = Math.floor(p.pub?.till || 0); if (n) { p.pub.till -= n; p.money += n; } return n; }
