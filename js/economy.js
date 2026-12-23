// Money, levels, wearing gear, and what gear and food do. The goods themselves are in catalog.js.
// Your own starter gear is neutral: it rides exactly as set in config.js.
import { CATALOG, SLOTS, STATS, byId } from './catalog.js';
export { CATALOG, SLOTS, STATS, byId };
export const START_MONEY = 200, FAINT_COST = 40;
/** The most all worn gear together can change one thing, in percent. */
export const CAP = 15;
/** What you can take off altogether. */
export const BARE = ['helmet', 'goggles', 'pack'];

/** 'own' is the free gear with your colours. */
export function cleanGear(from) {
  const owned = [...new Set(Array.isArray(from?.owned) ? from.owned : [])].filter((id) => Object.hasOwn(byId, id)), gear = {}, paint = {};
  for (const slot in SLOTS) {
    const id = from?.gear?.[slot];
    gear[slot] = (owned.includes(id) && byId[id].slot === slot) || (id === 'none' && BARE.includes(slot)) ? id : 'own';
  }
  for (const id of owned) { const n = from?.paint?.[id]; paint[id] = byId[id].colors[n] ? Number(n) : 0; }
  return { owned, gear, paint };
}
/** Three saved outfits; an empty place is null. */
export const cleanSets = (sets, owned) => [0, 1, 2].map((i) => (sets?.[i] && typeof sets[i] === 'object' ? cleanGear({ owned, gear: sets[i] }).gear : null));

/** Editor rows that shop gear covers. */
const COVERS = { helmet: ['head', 'lid', 'lid2'], goggles: ['goggles', 'glasses'], jacket: ['jacket', 'accent', 'pattern'], pants: ['pants', 'pantsStyle'], boots: ['boots'], gloves: ['gloves'], pack: ['pack', 'packColor'], ski: ['gear', 'gear2', 'gearArt'], board: ['gear', 'gear2', 'gearArt'] };
export const covered = (p) => new Set(Object.entries(p.gear).filter(([slot, id]) => id !== 'own' && (slot === p.style || !['ski', 'board'].includes(slot))).flatMap(([slot]) => COVERS[slot]));

/** Looks with the worn gear on top. */
export function wear(p, style = p.style, gear = p.gear, paint = p.paint) {
  const look = { ...p.look, tagGear: null, tagJacket: null, tagLid: null, tagGoggles: null, tagPants: null, tagPack: null };
  for (const [slot, id] of Object.entries(gear)) {
    if (id === 'own' || ((slot === 'ski' || slot === 'board') && slot !== style)) continue;
    if (id === 'none') { if (slot === 'helmet') look.head = 'hair'; else if (slot === 'pack') look.pack = 'none'; else look.goggles = null; continue; }
    const it = byId[id], [a, b] = it.colors[paint[id] || 0];
    if (slot === 'helmet') Object.assign(look, { head: it.shape, lid: a, lid2: b, tagLid: it.brand });
    else if (slot === 'goggles') Object.assign(look, { goggles: a, glasses: it.shape === 'shades' ? 'shades' : look.glasses === 'up' ? 'up' : 'goggles', tagGoggles: it.brand });
    else if (slot === 'jacket') Object.assign(look, { jacket: a, accent: b, pattern: it.shape, tagJacket: it.brand });
    else if (slot === 'pants') Object.assign(look, { pants: a, pantsStyle: it.shape, tagPants: it.brand });
    else if (slot === 'boots') look.boots = a; else if (slot === 'gloves') look.gloves = a;
    else if (slot === 'pack') Object.assign(look, { pack: it.shape, packColor: a, tagPack: it.brand });
    else Object.assign(look, { gear: a, gear2: b, gearArt: it.shape, tagGear: it.brand });
  }
  return look;
}

/** Percent changes added up, e.g. { speed: 3, turn: -2, ... }. Gear is capped; food (extra) comes on top. */
export function bonuses(p, style = p.style, extra = null, gear = p.gear) {
  const sum = Object.fromEntries(Object.keys(STATS).map((k) => [k, 0]));
  for (const [slot, id] of Object.entries(gear)) if (byId[id] && (slot === style || !['ski', 'board'].includes(slot))) for (const k in byId[id].stats) sum[k] += byId[id].stats[k];
  for (const k in sum) { sum[k] = Math.max(-CAP, Math.min(CAP, sum[k])); if (extra?.[k]) sum[k] += extra[k]; }
  return sum;
}
export const statText = (stats) => Object.entries(stats).filter(([k, v]) => v && STATS[k]).map(([k, v]) => `${STATS[k]} ${v > 0 ? '+' : '−'}${Math.abs(v)} %`).join(' · ');

// ---- Levels and pay
export const xpFor = (level) => 200 * level * (level - 1);
export const levelOf = (xp) => Math.floor((1 + Math.sqrt(1 + xp / 50)) / 2 + 1e-9);
export const comboPay = (points) => ({ money: Math.round(points / 15), xp: Math.round(points / 10) });
const MEDAL_PAY = { zlato: 300, srebro: 200, bronca: 120 };
export function racePay(course, medal, record) {
  const money = Math.round((40 + (MEDAL_PAY[medal] || 0)) * (0.6 + course.length / 3500)) + (record ? 30 : 0);
  return { money, xp: Math.round(money * 0.8) + 40 };
}
export const BEATEN_PAY = 80; // for each player who finished behind you

/** Adds pay to a profile. Returns the new level when one was reached; a level brings money too. */
export function earn(p, { money = 0, xp = 0 }) {
  const before = levelOf(p.xp);
  p.money += money; p.xp += xp;
  const now = levelOf(p.xp);
  for (let l = before + 1; l <= now; l++) p.money += l * 50;
  return now > before ? now : 0;
}
/** Buys and puts on. Returns what is wrong, or ''. */
export function buy(p, id) {
  const it = byId[id];
  if (!it || p.owned.includes(id)) return 'To već imaš.';
  if (levelOf(p.xp) < it.level) return `Treba ti razina ${it.level}.`;
  if (p.money < it.price) return `Fali ti $${it.price - p.money}.`;
  p.money -= it.price; p.owned.push(id); p.paint[id] = 0; p.gear[it.slot] = id;
  return '';
}

// ---- Food and drink
const dish = (id, name, price, hp, stamina, bonus) => ({ id, name, price, hp, stamina, bonus });
export const FOOD = Object.fromEntries([
  dish('caj', 'Planinski čaj', 5, 8, 30),
  dish('vino', 'Kuhano vino', 9, 12, 15, { name: 'Hrabrost', time: 120, pay: 1.2, text: 'zarada od trikova +20 %, 2 min' }),
  dish('grah', 'Grah s kobasicom', 15, 55, 35, { name: 'Čvrst na nogama', time: 150, stats: { hold: 10 }, text: 'stabilnost +10 %, 2,5 min' }),
  dish('burger', 'Burger', 17, 45, 50),
  dish('energija', 'Energetski napitak', 12, 0, 80, { name: 'Pun energije', time: 90, stats: { pop: 8, speed: 2 }, text: 'skok +8 %, brzina +2 %, 1,5 min' }),
  dish('krafna', 'Krafna', 4, 10, 20),
  dish('pizza', 'Pizza', 13, 40, 40),
  dish('pregled', 'Pregled i zavoj', 25, 100, 0),
].map((d) => [d.id, d]));
export const MENUS = { hut: ['caj', 'vino', 'grah', 'burger', 'energija'], PEKARA: ['krafna', 'caj'], PIZZERIA: ['pizza', 'energija'], AMBULANTA: ['pregled', 'caj'] };
