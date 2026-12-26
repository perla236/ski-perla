// A cabin of your own: what it can have, what it costs, and what is saved. Knows nothing about the mountain.
import { HOMES } from './missionsave.js';
import { cleanGuestDog, dogMessage } from './dogsave.js';
import { cleanGuestPark, cleanPark, parkMessage } from './parksave.js';

export const LEVELS = [null,
  { name: 'Koliba', price: 3000, note: 'jedna soba s kaminom, krevetom i policom za trofeje' },
  { name: 'Velika koliba', price: 6000, note: 'kat, veća soba, terasa s vrućom kadom i kućni šank' },
  { name: 'Planinska kuća', price: 12000, note: 'još veća soba, kutak za igru, sauna i garaža sa svojim sanjkama' }];
export const TOP = LEVELS.length - 1, MOVE = 800;
const c = (name, color, price = 0) => ({ name, color, price }), o = (name, price = 0) => ({ name, price });
/** Every group: the first choice is there from the start. from: the size of cabin that has room for it. */
export const GROUPS = {
  front: { label: 'Pročelje', from: 1, list: { natur: c('Prirodno', 0xa5633a), dark: c('Tamno', 0x5a3524, 150), red: c('Crveno', 0x9c2f28, 200), white: c('Bijelo', 0xe8e2d4, 200), blue: c('Plavo', 0x3a5f86, 200), green: c('Zeleno', 0x47704f, 200) } },
  bulbs: { label: 'Lampice vani', from: 1, list: { none: o('Bez'), warm: o('Tople', 250), party: o('Šarene', 350) } },
  wall: { label: 'Zidovi', from: 1, list: { pine: c('Bor', 0x9a6a3c), oak: c('Tamni hrast', 0x6b4226, 200), white: c('Bijela žbuka', 0xe9e4d8, 200), green: c('Zelena žbuka', 0x7d9a80, 200), blue: c('Plava žbuka', 0x7f9cb8, 200), red: c('Crvena žbuka', 0xb0645a, 200) } },
  floor: { label: 'Pod', from: 1, list: { wood: c('Smeđi', 0x7a4e2e), light: c('Svijetli', 0xb98a55, 200), dark: c('Tamni', 0x4a2e1a, 200), grey: c('Sivi', 0x6f6a64, 200) } },
  cloth: { label: 'Zavjese i tepih', from: 1, list: { red: c('Crveno', 0xb3202c), blue: c('Plavo', 0x26548c, 80), green: c('Zeleno', 0x2f7d46, 80), gold: c('Žuto', 0xd9982b, 80), pink: c('Rozo', 0xd8508c, 80), grey: c('Sivo', 0x6d7480, 80) } },
  couch: { label: 'Uz kamin', from: 1, list: { none: o('Ništa'), sofa: o('Kauč', 300), chairs: o('Dvije fotelje', 380), fur: o('Klupa s krznom', 260) } },
  middle: { label: 'Sredina sobe', from: 1, list: { none: o('Ništa'), table: o('Stol s klupama', 250), round: o('Okrugli stol', 180), pool: o('Biljar', 1200) } },
  corner: { label: 'Kut', from: 1, list: { none: o('Ništa'), plant: o('Biljka', 60), barrel: o('Bačva', 90), tree: o('Božićno drvce', 180), stand: o('Vješalica', 70) } },
  music: { label: 'Glazba', from: 1, list: { none: o('Bez'), gramo: o('Gramofon', 350), jukebox: o('Jukebox', 900) } },
  bar: { label: 'Kućni šank', from: 2, list: { none: o('Bez'), wood: o('Drveni šank', 900) } },
  game: { label: 'Kutak za igru', from: 3, list: { none: o('Ništa'), foos: o('Stolni nogomet', 700), pingpong: o('Stolni tenis', 600) } },
  sauna: { label: 'Sauna', from: 3, list: { none: o('Bez'), wood: o('Finska sauna', 2500) } },
};
const first = Object.fromEntries(Object.entries(GROUPS).map(([g, { list }]) => [g, Object.keys(list)[0]]));
const known = (g, id) => Object.hasOwn(GROUPS, g) && Object.hasOwn(GROUPS[g].list, id);
const cleanSet = (s, level, may = () => true) => Object.fromEntries(Object.keys(GROUPS).map((g) => [g, typeof s?.[g] === 'string' && known(g, s[g]) && GROUPS[g].from <= level && may(g, s[g]) ? s[g] : first[g]]));
export const newHome = (area) => ({ area, level: 1, set: { ...first }, have: [], start: true, park: null });

/** What is saved, checked; null without a cabin. */
export function cleanHome(h) {
  if (!h || typeof h !== 'object' || !HOMES.includes(h.area) || !Number.isInteger(h.level) || h.level < 1) return null;
  const level = Math.min(TOP, h.level), have = [...new Set((Array.isArray(h.have) ? h.have : []).filter((k) => typeof k === 'string' && known(...k.split(':'))))];
  return { area: h.area, level, set: cleanSet(h.set, level, (g, id) => !GROUPS[g].list[id].price || have.includes(`${g}:${id}`)), have, start: h.start !== false, park: cleanPark(h.park) };
}
/** The cabin of somebody else as it came over the network: only how it looks. */
export function cleanGuestHome(m) {
  if (!m || typeof m !== 'object' || !HOMES.includes(m.a) || !Number.isInteger(m.l) || m.l < 1 || m.l > TOP) return null;
  const list = (l, n, most) => Array.from({ length: n }, (_, i) => (Array.isArray(l) && Number.isInteger(l[i]) && l[i] > 0 ? Math.min(most, l[i]) : 0));
  return { area: m.a, level: m.l, set: cleanSet(m.s, m.l), cups: list(m.t, 12, 3), medals: list(m.m, 3, 60), park: cleanGuestPark(m.p), dog: cleanGuestDog(m.d) };
}
export const homeMessage = (h, cups, medals, dog = null) => ({ k: 'ho', h: h && { a: h.area, l: h.level, s: Object.fromEntries(Object.entries(h.set).filter(([g, id]) => id !== first[g])), t: cups, m: medals, ...(h.park ? { p: parkMessage(h.park) } : {}), ...(dog ? { d: dogMessage(dog) } : {}) } });
export const owns = (h, g, id) => !GROUPS[g].list[id].price || h.have.includes(`${g}:${id}`);

// ---- Buying. Each returns what is wrong, or ''.
const pay = (p, price) => { if (p.money < price) return `Fali ti ${price - p.money} €.`; p.money -= price; return ''; };
export function buyHome(p, area) { if (p.home || !HOMES.includes(area)) return 'Već imaš kolibu.'; const no = pay(p, LEVELS[1].price); if (!no) p.home = newHome(area); return no; }
export function moveHome(p, area) { if (!p.home || p.home.area === area || !HOMES.includes(area)) return 'Tu već stoji tvoja koliba.'; const no = pay(p, MOVE); if (!no) p.home.area = area; return no; }
export function growHome(p) { if (!p.home || p.home.level >= TOP) return 'Veća ne može biti.'; const no = pay(p, LEVELS[p.home.level + 1].price); if (!no) p.home.level++; return no; }
export function choose(p, g, id) {
  const h = p.home; if (!h || !known(g, id)) return 'Toga nema.'; if (GROUPS[g].from > h.level) return `Za to ti treba ${LEVELS[GROUPS[g].from].name}.`;
  if (!owns(h, g, id)) { const no = pay(p, GROUPS[g].list[id].price); if (no) return no; h.have.push(`${g}:${id}`); }
  h.set[g] = id; return '';
}
