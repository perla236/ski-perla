// What is kept about the secrets of the mountains, checked. Apart from them, so the save knows nothing about the mountain.
import { HOMES } from './missionsave.js';

export const BELLS = 6, AREAS = HOMES, ALL = (1 << AREAS.length) - 1, FULL = (1 << BELLS) - 1; // golden bells on every mountain, the last of them in the air over a jump
export const NEEDS = [38, 46, 48, 44, 32, 45]; // metres each legendary jump asks for
const bits = (n, most) => (Number.isInteger(n) && n > 0 ? n & most : 0), list = (l, one) => AREAS.map((_, i) => one(Array.isArray(l) ? l[i] : 0));
export const count = (n) => { let c = 0; for (; n; n &= n - 1) c++; return c; };
/** bells: one set of bits for every mountain; caves found, chests opened: bits by mountain; jumps: metres of the best one; yeti: 0 never seen, 1 seen, 2 a friend. */
export const cleanSecrets = (s) => ({
  bells: list(s?.bells, (n) => bits(n, FULL)), caves: bits(s?.caves, ALL) | bits(s?.chests, ALL), chests: bits(s?.chests, ALL),
  jumps: list(s?.jumps, (n) => (Number.isFinite(n) && n > 0 ? Math.min(200, Math.round(n)) : 0)), yeti: [1, 2].includes(s?.yeti) ? s.yeti : 0,
});
export const jumped = (s, i) => s.jumps[i] >= NEEDS[i];
/** How much of everything is found. */
export function tally(s) {
  const bells = s.bells.reduce((n, b) => n + count(b), 0), caves = count(s.caves), chests = count(s.chests), jumps = AREAS.filter((_, i) => jumped(s, i)).length, yeti = s.yeti === 2 ? 1 : 0;
  return { bells, caves, chests, jumps, yeti, found: bells + chests + jumps + yeti, all: AREAS.length * (BELLS + 2) + 1 };
}
/** Prizes that cannot be bought: [what was reached, test, items]. */
export const PRIZES = [
  ['12 zvona', (t) => t.bells >= 12, ['goggles-zvono']], ['sva zvona', (t) => t.bells >= 36, ['helmet-zvono']], ['sve škrinje', (t) => t.chests >= 6, ['pack-spilja']],
  ['svi legendarni skokovi', (t) => t.jumps >= 6, ['ski-legenda', 'board-legenda']], ['yeti ti je prijatelj', (t) => t.yeti > 0, ['jacket-yeti']], ['sve tajne', (t) => t.found >= t.all, ['pants-yeti']],
];
/** Items due after a change from one tally to another. */
export const due = (was, now) => PRIZES.filter(([, test]) => test(now) && !test(was)).flatMap(([, , items]) => items);
export const PAY = { bell: { money: 100, xp: 40 }, set: { money: 500, xp: 100 }, cave: { money: 0, xp: 100 }, chest: { money: 700, xp: 60 }, jump: { money: 600, xp: 150 }, seen: { money: 0, xp: 100 }, friend: { money: 1500, xp: 200 }, five: { money: 50, xp: 20 }, all: { money: 5000, xp: 500 } };
