// The Saint Bernard of a cabin: how he looks, what he can wear, what is saved. Knows nothing about the mountain.
const c = (name, color, price = 0) => ({ name, color, price }), o = (name, price = 0) => ({ name, price });
export const ADOPT = 800, TITLE = 'Bernard';
export const GROUPS = {
  coat: { label: 'Dlaka', list: { classic: c('Crvenosmeđi', 0xa5562a), dark: c('Mahagonij', 0x6e2f1a), light: c('Zlatni', 0xc98a45), black: c('Tamni plašt', 0x33241f) } },
  neck: { label: 'Oko vrata', list: { wood: o('Bačvica'), red: o('Crvena bačvica', 200), bell: o('Zvono', 180), none: o('Bez') } },
  wear: { label: 'Odjeća', list: { none: o('Bez'), scarf: o('Crveni šal', 150), blue: o('Plavi šal', 150), vest: o('Prsluk ski pomoći', 400), santa: o('Božićna kapa', 250) } },
};
const first = Object.fromEntries(Object.entries(GROUPS).map(([g, { list }]) => [g, Object.keys(list)[0]]));
const known = (g, id) => Object.hasOwn(GROUPS, g) && typeof id === 'string' && Object.hasOwn(GROUPS[g].list, id);
export const dogName = (s) => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 12).trim() || TITLE;
const count = (n) => (Number.isInteger(n) && n > 0 ? Math.min(n, 1e6) : 0), looks = (d, may = () => true) => Object.fromEntries(Object.keys(GROUPS).map((g) => [g, known(g, d[g]) && may(g, d[g]) ? d[g] : first[g]]));
export const newDog = () => ({ name: TITLE, ...first, have: [], along: true, finds: 0, saves: 0 });
/** What is saved, checked; null without a dog. */
export function cleanDog(d) {
  if (!d || typeof d !== 'object') return null; const have = [...new Set((Array.isArray(d.have) ? d.have : []).filter((k) => typeof k === 'string' && known(...k.split(':'))))];
  return { name: dogName(d.name), ...looks(d, (g, id) => !GROUPS[g].list[id].price || have.includes(`${g}:${id}`)), have, along: d.along !== false, finds: count(d.finds), saves: count(d.saves) };
}
/** Only what others see of him. */
export const dogMessage = (d) => ({ n: d.name, c: d.coat, k: d.neck, w: d.wear, a: d.along ? 1 : 0 });
export const cleanGuestDog = (m) => (m && typeof m === 'object' && !Array.isArray(m) ? { name: dogName(typeof m.n === 'string' ? m.n : ''), ...looks({ coat: m.c, neck: m.k, wear: m.w }), along: m.a !== 0 } : null);
export const owns = (d, g, id) => !GROUPS[g].list[id].price || d.have.includes(`${g}:${id}`);
export const hasBarrel = (d) => d.neck === 'wood' || d.neck === 'red';
const pay = (p, price) => { if (p.money < price) return `Fali ti ${price - p.money} €.`; p.money -= price; return ''; };
export function adopt(p) { if (!p.home) return 'Pas treba kolibu.'; if (p.dog) return 'Već imaš psa.'; const no = pay(p, ADOPT); if (!no) p.dog = newDog(); return no; }
export function dressDog(p, g, id) { const d = p.dog; if (!d || !known(g, id)) return 'Toga nema.'; if (!owns(d, g, id)) { const no = pay(p, GROUPS[g].list[id].price); if (no) return no; d.have.push(`${g}:${id}`); } d[g] = id; return ''; }
