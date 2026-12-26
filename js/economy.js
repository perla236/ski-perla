// Money, levels, wearing gear, and what gear and food do. The goods themselves are in catalog.js.
// Your own starter gear is neutral: it rides exactly as set in config.js.
import { jerseyOf } from './clubsave.js';
import { CATALOG, SLOTS, STATS, WING_STATS, byId } from './catalog.js';
export { CATALOG, SLOTS, STATS, WING_STATS, byId };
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
const COVERS = { helmet: ['head', 'lid', 'lid2'], goggles: ['goggles', 'glasses'], jacket: ['jacket', 'accent', 'pattern'], pants: ['pants', 'pantsStyle'], boots: ['boots'], gloves: ['gloves'], pack: ['pack', 'packColor'], ski: ['gear', 'gear2', 'gearArt'], board: ['gear', 'gear2', 'gearArt'], wing: [] };
export const covered = (p) => new Set(Object.entries(p.gear).filter(([slot, id]) => id !== 'own' && (slot === p.style || !['ski', 'board'].includes(slot))).flatMap(([slot]) => COVERS[slot]).concat(p.club?.on && p.club.crest ? COVERS.jacket : []));

/** Looks with the worn gear on top. */
export function wear(p, style = p.style, gear = p.gear, paint = p.paint) {
  const look = { ...p.look, tagGear: null, tagJacket: null, tagLid: null, tagGoggles: null, tagPants: null, tagPack: null, tagWing: null, wing: null };
  for (const [slot, id] of Object.entries(gear)) {
    if (id === 'own' || ((slot === 'ski' || slot === 'board') && slot !== style)) continue;
    if (id === 'none') { if (slot === 'helmet') look.head = 'hair'; else if (slot === 'pack') look.pack = 'none'; else look.goggles = null; continue; }
    const it = byId[id], [a, b] = it.colors[paint[id] || 0];
    if (slot === 'helmet') Object.assign(look, { head: it.shape, lid: a, lid2: b, tagLid: it.brand });
    else if (slot === 'goggles') Object.assign(look, { goggles: a, glasses: it.shape === 'shades' ? 'shades' : look.glasses === 'up' ? 'up' : 'goggles', tagGoggles: it.brand });
    else if (slot === 'jacket') Object.assign(look, { jacket: a, accent: b, pattern: it.shape, tagJacket: it.brand });
    else if (slot === 'pants') Object.assign(look, { pants: a, pantsStyle: it.shape, tagPants: it.brand });
    else if (slot === 'boots') look.boots = a; else if (slot === 'gloves') look.gloves = a;
    else if (slot === 'wing') Object.assign(look, { wing: it.shape, wing1: a, wing2: b, tagWing: it.brand });
    else if (slot === 'pack') Object.assign(look, { pack: it.shape, packColor: a, tagPack: it.brand });
    else Object.assign(look, { gear: a, gear2: b, gearArt: it.shape, tagGear: it.brand });
  }
  if (p.club?.on && p.club.crest && gear.jacket === p.gear?.jacket) Object.assign(look, jerseyOf(p.club.crest));
  if (!look.wing) Object.assign(look, { wing: 'stripe', wing1: look.jacket, wing2: look.accent }); // a lent one goes with the jacket
  return look;
}

/** Percent changes added up, e.g. { speed: 3, turn: -2, ... }. Gear is capped; food (extra) comes on top. */
export function bonuses(p, style = p.style, extra = null, gear = p.gear) {
  const sum = Object.fromEntries(Object.keys(STATS).map((k) => [k, 0]));
  for (const [slot, id] of Object.entries(gear)) if (byId[id] && slot !== 'wing' && (slot === style || !['ski', 'board'].includes(slot))) for (const k in byId[id].stats) sum[k] += byId[id].stats[k];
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
  if (it.prize) return 'To se ne može kupiti.';
  if (levelOf(p.xp) < it.level) return `Treba ti razina ${it.level}.`;
  if (p.money < it.price) return `Fali ti ${it.price - p.money} €.`;
  p.money -= it.price; p.owned.push(id); p.paint[id] = 0; p.gear[it.slot] = id;
  return '';
}

// ---- Food and drink
// alc: points of alcohol, 100 is as drunk as it gets (see drink.js). cure: points taken away, true ends it.
const dish = (id, name, price, hp, stamina, bonus, more = {}) => ({ id, name, price, hp, stamina, bonus, ...more });
const brave = (n, time) => ({ name: 'Hrabrost', time, pay: 1 + n / 100, text: `zarada od trikova +${n} %, ${String(time / 60).replace('.', ',')} min` });
export const FOOD = Object.fromEntries([
  dish('caj', 'Planinski čaj', 5, 8, 30),
  dish('kakao', 'Vrući kakao', 6, 12, 35),
  dish('kava', 'Kava', 4, 0, 40, null, { cure: 15 }),
  dish('mlijeko', 'Mlijeko', 4, 10, 15, null, { cure: true }),
  dish('energija', 'Energetski napitak', 12, 0, 80, { name: 'Pun energije', time: 90, stats: { pop: 8, speed: 2 }, text: 'skok +8 %, brzina +2 %, 1,5 min' }),
  dish('grah', 'Grah s kobasicom', 15, 55, 35, { name: 'Čvrst na nogama', time: 150, stats: { hold: 10 }, text: 'stabilnost +10 %, 2,5 min' }, { cure: 8 }),
  dish('burger', 'Burger', 17, 45, 50, null, { cure: 8 }),
  dish('pizza', 'Pizza', 13, 40, 40, null, { cure: 8 }),
  dish('krafna', 'Krafna', 4, 10, 20),
  dish('pregled', 'Pregled i zavoj', 25, 100, 0, null, { cure: true }),
  // Kronplatz: South Tyrol and Italy
  dish('knedle', 'Knedle sa špekom', 14, 45, 45, null, { cure: 8 }),
  dish('schlutz', 'Schlutzkrapfen', 15, 35, 55, null, { cure: 8 }),
  dish('smarn', 'Kaiserschmarrn', 13, 25, 60),
  dish('strudla', 'Štrudla od jabuka', 7, 15, 35),
  // Jahorina
  dish('cevapi', 'Ćevapi u somunu', 10, 55, 40, null, { cure: 8 }),
  dish('corba', 'Teleća čorba', 7, 40, 25, null, { cure: 12 }),
  dish('ustipci', 'Uštipci s kajmakom', 6, 25, 40),
  dish('bkava', 'Bosanska kava', 3, 0, 45, null, { cure: 20 }),
  // Krvavec and Vogel
  dish('ricet', 'Ričet', 9, 45, 40, null, { cure: 10 }),
  dish('jota', 'Jota', 9, 50, 30, null, { cure: 10 }),
  dish('strukli', 'Štruklji sa skutom', 8, 20, 50),
  dish('gulas', 'Gulaš sa žgancima', 13, 55, 40, null, { cure: 8 }),
  // Nassfeld and Sillian: Carinthia and East Tyrol
  dish('kasnudln', 'Kasnudln s metvicom', 12, 40, 50, null, { cure: 8 }),
  dish('frigga', 'Frigga sa špekom', 13, 55, 40, null, { cure: 10 }),
  dish('grostl', 'Tiroler Gröstl', 14, 55, 45, null, { cure: 8 }),
  // From the Christmas market
  dish('fritule', 'Fritule', 5, 15, 25, { name: 'Šećer', time: 90, stats: { speed: 4 }, text: 'brzina +4 %, 1,5 min' }),
  dish('medenjak', 'Medenjak', 4, 10, 30, null),
  dish('kobasica', 'Kobasica u pecivu', 7, 35, 20, null),
  dish('kesteni', 'Pečeni kesteni', 5, 15, 35, null),
  dish('punc', 'Dječji punč', 4, 15, 30, null, { cure: 5 }),
  // With alcohol
  dish('zirben', 'Rakija od limbe', 4, 5, 10, brave(25, 90), { alc: 25 }),
  dish('pivo', 'Pivo', 5, 5, 15, null, { alc: 13 }),
  dish('vino', 'Kuhano vino', 9, 12, 15, brave(20, 120), { alc: 16 }),
  dish('hugo', 'Hugo spritz', 9, 0, 20, null, { alc: 14 }),
  dish('bombardino', 'Bombardino', 8, 8, 25, brave(20, 90), { alc: 21 }),
  dish('jager', 'Čaj s rumom', 8, 15, 30, null, { alc: 20 }),
  dish('kuhana', 'Kuhana rakija', 4, 15, 10, brave(25, 90), { alc: 26 }),
  dish('sljivovica', 'Šljivovica', 3, 5, 5, brave(30, 60), { alc: 30 }),
  dish('borovnicevec', 'Borovničevec', 4, 8, 10, brave(20, 90), { alc: 23 }),
  dish('medica', 'Medica', 4, 10, 10, null, { alc: 19 }),
].map((d) => [d.id, d]));
const PUB = ['caj', 'kava', 'kakao', 'mlijeko', 'energija'], KRON = ['knedle', 'schlutz', 'smarn', 'burger', 'strudla', ...PUB, 'pivo', 'vino', 'hugo', 'bombardino'];
export const MENUS = {
  'BOŽIĆNI SAJAM': ['fritule', 'medenjak', 'kobasica', 'kesteni', 'punc', 'kakao', 'vino', 'kuhana'],
  hut: KRON, kronplatz: KRON,
  jahorina: ['cevapi', 'corba', 'grah', 'ustipci', 'caj', 'bkava', 'kakao', 'mlijeko', 'energija', 'pivo', 'vino', 'kuhana', 'sljivovica'],
  krvavec: ['gulas', 'jota', 'ricet', 'strukli', 'strudla', ...PUB, 'pivo', 'vino', 'borovnicevec', 'medica'],
  vogel: ['ricet', 'jota', 'grah', 'strukli', 'strudla', ...PUB, 'pivo', 'vino', 'borovnicevec', 'medica'],
  nassfeld: ['frigga', 'kasnudln', 'gulas', 'smarn', 'strudla', ...PUB, 'pivo', 'vino', 'zirben', 'jager'],
  sillian: ['grostl', 'knedle', 'schlutz', 'smarn', 'strudla', ...PUB, 'pivo', 'vino', 'zirben', 'hugo'],
  'GASSL APRÈS-SKI': ['burger', 'knedle', ...PUB, 'pivo', 'vino', 'hugo', 'bombardino', 'jager', 'sljivovica'],
  GIGGERALM: ['knedle', 'schlutz', 'smarn', 'burger', 'strudla', ...PUB, 'pivo', 'vino', 'hugo', 'jager'],
  PEKARA: ['krafna', 'strudla', 'caj', 'kava', 'kakao', 'mlijeko'], PIZZERIA: ['pizza', 'schlutz', 'kava', 'mlijeko', 'energija', 'pivo', 'hugo'], AMBULANTA: ['pregled', 'caj', 'mlijeko'], HITNA: ['pregled', 'caj', 'mlijeko'],
};
/** What is served at a place. area: id of the mountain it stands on. */
export const menuOf = (name, area) => MENUS[name] || MENUS[area] || MENUS.hut;
