// My own bob: paint, number and the parts it runs on. What each part changes stays within about fifteen percent, and nothing is only better.
import { NORMAL } from './bobtrack.js';

const c = (name, color, price = 0) => ({ name, color, price }), o = (name, price = 0, note = '', does = {}) => ({ name, price, note, does });
export const GROUPS = {
  paint: { label: 'Boja', list: { team: { name: 'Boja momčadi', price: 0 }, white: c('Bijela', 0xf2f4f8, 150), black: c('Crna', 0x17181f, 150), orange: c('Narančasta', 0xff7a1a, 250), pink: c('Roza', 0xff4f9a, 250), teal: c('Tirkizna', 0x12b5b0, 250), purple: c('Ljubičasta', 0x6b35c9, 250), gold: c('Zlatna', 0xd9a520, 900) } },
  accent: { label: 'Druga boja', list: { white: c('Bijela', 0xffffff), black: c('Crna', 0x17181f), yellow: c('Žuta', 0xffd21f, 100), red: c('Crvena', 0xd8202f, 100), blue: c('Plava', 0x1c5fd0, 100), lime: c('Limeta', 0x9be32d, 100) } },
  design: { label: 'Crtež', list: { plain: o('Jednobojan'), stripes: o('Pruge', 120), nose: o('Bojan nos', 120), checks: o('Šahovnica', 300), bolt: o('Munja', 350), flames: o('Plamen', 400) } },
  runners: { label: 'Skliznice', list: { stock: o('Klupske', 0, 'bez mana i vrlina'), polished: o('Polirane', 900, 'manje trenja, slabije skreću', { drag: 0.88, hand: 0.9 }), sharp: o('Oštre', 900, 'skreću jače, malo više trenja', { drag: 1.06, hand: 1.14 }), race: o('Olimpijske', 2600, 'najmanje trenja, traže mirnu ruku', { drag: 0.85, hand: 0.86 }) } },
  hull: { label: 'Trup', list: { stock: o('Klupski', 0, 'bez mana i vrlina'), slim: o('Uski nos', 1100, 'manji otpor, teže se gura', { air: 0.9, push: 0.9 }), light: o('Lagani', 1100, 'brži start, veći otpor zraka', { air: 1.06, push: 1.14 }) } },
};
const first = Object.fromEntries(Object.entries(GROUPS).map(([g, { list }]) => [g, Object.keys(list)[0]])), KEYS = Object.keys(GROUPS);
const known = (g, id) => Object.hasOwn(GROUPS, g) && typeof id === 'string' && Object.hasOwn(GROUPS[g].list, id);
const count = (n) => (Number.isInteger(n) && n > 0 ? Math.min(n, 1e6) : 0), number = (n) => (Number.isInteger(n) && n >= 1 && n <= 99 ? n : 84);
export const newBob = () => ({ ...first, no: 84, have: [], rides: 0, best: {} });
/** What is saved, checked. best: { track: [three splits, the finish] } */
export function cleanBob(b) {
  if (!b || typeof b !== 'object') return newBob(); const have = [...new Set((Array.isArray(b.have) ? b.have : []).filter((k) => typeof k === 'string' && known(...k.split(':'))))], best = {};
  for (const id of ['kronplatz', 'trebevic']) { const l = b.best?.[id]; if (Array.isArray(l) && l.length === 4 && l.every((v, i) => Number.isFinite(v) && v > (l[i - 1] || 0) && v < 300)) best[id] = l; }
  return { ...Object.fromEntries(KEYS.map((g) => [g, known(g, b[g]) && (!GROUPS[g].list[b[g]].price || have.includes(`${g}:${b[g]}`)) ? b[g] : first[g]])), no: number(b.no), have, rides: count(b.rides), best };
}
export const owns = (b, g, id) => !GROUPS[g].list[id].price || b.have.includes(`${g}:${id}`);
export function choose(p, g, id) { const b = p.bob; if (!known(g, id)) return 'Toga nema.'; if (!owns(b, g, id)) { const { price } = GROUPS[g].list[id]; if (p.money < price) return `Fali ti ${price - p.money} €.`; p.money -= price; b.have.push(`${g}:${id}`); } b[g] = id; return ''; }
export const setNumber = (p, n) => (p.bob.no = number(Math.round(Number(n))));
/** As a few whole numbers for the others, and back; nonsense becomes the club's bob. */
export const bobCode = (b) => [...KEYS.map((g) => Object.keys(GROUPS[g].list).indexOf(b[g])), b.no];
export const readBob = (l) => ({ ...Object.fromEntries(KEYS.map((g, i) => [g, Object.keys(GROUPS[g].list)[l?.[i]] || first[g]])), no: number(l?.[KEYS.length]) });
export const partsOf = (b) => ({ ...NORMAL, ...GROUPS.runners.list[b.runners].does, ...GROUPS.hull.list[b.hull].does });
/** Colours to draw it in; team: the colour of the side. */
export const looksOf = (b, team) => ({ color: GROUPS.paint.list[b.paint].color ?? team, accent: GROUPS.accent.list[b.accent].color, design: b.design, no: b.no });
