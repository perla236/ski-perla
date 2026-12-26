// What is kept about wild animals and their pictures, checked. Apart from them, so the save knows nothing about the mountain.
/** id, name, what it is worth, and where and when people meet it. The order never changes: friends name animals by number. */
export const KINDS = [
  { id: 'srna', name: 'Srna', many: 'srne', pay: 60, where: 'u šumi, najčešće ujutro' }, { id: 'jelen', name: 'Jelen', many: 'jeleni', pay: 120, where: 'u šumi, ujutro i noću' },
  { id: 'divokoza', name: 'Divokoza', many: 'divokoze', pay: 100, where: 'visoko iznad šume, po danu' }, { id: 'kozorog', name: 'Kozorog', many: 'kozorozi', pay: 220, where: 'na najvišim strminama, rijetko' },
  { id: 'zec', name: 'Planinski zec', many: 'planinski zec', pay: 80, where: 'na rubu šume, najviše noću' }, { id: 'lisica', name: 'Lisica', many: 'lisica', pay: 120, where: 'u šumi, najviše noću' },
  { id: 'ris', name: 'Ris', many: 'ris', pay: 500, where: 'duboko u šumi, samo noću' }, { id: 'orao', name: 'Suri orao', many: 'suri orao', pay: 150, where: 'kruži iznad vrhova, po danu' },
  { id: 'sova', name: 'Velika ušara', many: 'velika ušara', pay: 180, where: 'na suhom deblu, noću' }, { id: 'bijeli', name: 'Bijeli jelen', many: 'bijeli jelen', pay: 1500, where: 'priča se da se rijetko pokaže' },
  { id: 'yeti', name: 'Yeti', many: 'yeti', pay: 1000, where: 'slijedi goleme otiske' },
];
export const kindOf = Object.fromEntries(KINDS.map((k, i) => [k.id, { ...k, i }]));
export const STARS = [14, 32, 50, 68, 82]; // points for one star, two…
export const starsOf = (points) => STARS.filter((n) => points >= n).length;
const SHARE = [0, 0.2, 0.5, 0.8, 1.2, 1.8];
export const worth = (id, stars) => Math.round(kindOf[id].pay * SHARE[stars] / 5) * 5;
/** best: points of the best picture of every kind; shots: pictures sold; paid: what the packs of this shift brought already; order: the shift whose order is done. */
export function cleanWild(s) {
  const best = {}; for (const { id } of KINDS) { const v = s?.best?.[id]; if (Number.isFinite(v) && v >= STARS[0]) best[id] = Math.min(100, Math.round(v)); }
  const n = Number.isInteger(s?.paid?.n) ? s.paid.n : -1, by = {}; if (n >= 0 && s.paid.by && typeof s.paid.by === 'object') for (const [k, v] of Object.entries(s.paid.by).slice(0, 60)) if (/^\d{1,2}$|^y$/.test(k) && Number.isFinite(v) && v > 0) by[k] = Math.min(9999, Math.round(v));
  return { best, shots: Number.isFinite(s?.shots) && s.shots > 0 ? Math.min(1e6, Math.floor(s.shots)) : 0, paid: { n, by }, order: Number.isInteger(s?.order) ? s.order : -1 };
}
export const album = (w) => { const v = Object.values(w.best); return { kinds: v.length, good: v.filter((p) => starsOf(p) >= 4).length, all: KINDS.length }; };
/** Prizes that cannot be bought. */
export const PRIZES = [['5 vrsta u albumu', (a) => a.kinds >= 5, ['helmet-divljina']], ['sve vrste u albumu', (a) => a.kinds >= KINDS.length, ['jacket-divljina']], ['sve vrste s četiri zvjezdice', (a) => a.good >= KINDS.length, ['pack-divljina']]];
export const due = (was, now) => PRIZES.filter(([, test]) => test(now) && !test(was)).flatMap(([, , items]) => items);
