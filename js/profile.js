import { cleanHome } from './homesave.js';
import { cleanPub } from './pubsave.js';
import { cleanBob } from './bobsave.js';
import { cleanDog } from './dogsave.js';
import { cleanMissions } from './missionsave.js';
import { cleanSecrets } from './secretsave.js';
import { cleanWild } from './wildsave.js';
import { cleanWinter } from './wintersave.js';
import { START_MONEY, cleanGear, cleanSets } from './economy.js';
import { SHADES } from './catalog.js';
import { cleanCareer } from './career.js';
import { cleanClub, cleanCrest } from './clubsave.js';
import { ARTS, BRANDS } from './brands.js';

// Who the player is: nickname and looks. Also the wardrobe the crowd picks from.
const SKIN = [0xf8d9c0, 0xf3c9a8, 0xe2a987, 0xc98a62, 0xb07448, 0x9c6240, 0x6d4028, 0x4a2b1c];
const HAIR = [0x15100e, 0x2a1a12, 0x5a3520, 0x9a6a34, 0xe0b860, 0xf1dfa8, 0xb5431f, 0xc9ccd4, 0xff4f9a, 0x2fb4ff, 0x4fd18b, 0x7a3fd1];
const EYES = [0x4a2f1c, 0x7a5a2c, 0x2f6fb0, 0x3f8a5c, 0x77828f];
const PANTS = [0x1c2338, 0x20242e, 0x5a4a37, 0x8c93a1, 0xf4f4f4, 0x1c4fa8, 0xd8202f, 0x7ac943, 0xff7a1a, 0x7a3fd1, 0x24583c, 0xc7a878];
const LENS = [0xff8a1f, 0x19b5e8, 0xff4f9a, 0x7ac943, 0xffd21f, 0x7a3fd1, 0xd8202f, 0x30343f];
const BOOTS = [0xe9edf5, 0x2b2b33, 0xd8202f, 0xffd21f, 0x19b5e8, 0xff7a1a, 0x7ac943, 0xc7a878];

export const TABS = { body: 'Tijelo', face: 'Lice i kosa', head: 'Glava', wear: 'Odjeća', gear: 'Oprema' };
/** Everything the editor offers, in display order. free: any colour will do, not only the listed ones. */
export const OPTIONS = [
  { tab: 'body', key: 'sex', label: 'Lik', choices: { man: 'Muški', woman: 'Ženski' } },
  { tab: 'body', key: 'build', label: 'Građa', choices: { slim: 'Mršava', normal: 'Srednja', strong: 'Jaka', big: 'Krupna' } },
  { tab: 'body', key: 'figure', label: 'Kroj tijela', choices: { straight: 'Ravan', waist: 'Uži struk' } },
  { tab: 'body', key: 'skin', label: 'Koža', colors: SKIN },
  { tab: 'face', key: 'eyes', label: 'Oči', colors: EYES },
  { tab: 'face', key: 'mouth', label: 'Izraz', choices: { smile: 'Osmijeh', grin: 'Cerenje', grim: 'Ozbiljan', tongue: 'Jezik van' } },
  { tab: 'face', key: 'paint', label: 'Na licu', choices: { none: 'Ništa', freckles: 'Pjegice', zinc: 'Krema', tan: 'Trag naočala', stripes: 'Ratne boje' } },
  { tab: 'face', key: 'hair', label: 'Frizura', choices: { short: 'Kratka', side: 'Šiške', long: 'Duga', waves: 'Valovita', bob: 'Bob', pony: 'Rep', twin: 'Dva repa', bun: 'Punđa', plait: 'Pletenica', braids: 'Pletenice', curly: 'Kovrče', dreads: 'Dredovi', afro: 'Afro', mohawk: 'Čiroki', bald: 'Ćelav' } },
  { tab: 'face', key: 'hairColor', label: 'Boja kose', colors: HAIR, free: true },
  { tab: 'face', key: 'beard', label: 'Brada', choices: { none: 'Bez', stubble: 'Neobrijan', mustache: 'Brkovi', goatee: 'Bradica', full: 'Puna', long: 'Duga' } },
  { tab: 'head', key: 'head', label: 'Na glavi', choices: { helmet: 'Kaciga', visor: 'S vizirom', ears: 'S ušima', beanie: 'Kapa', cap: 'Šilterica', headband: 'Traka', hair: 'Ništa', santa: 'Djed Mraz' } },
  { tab: 'head', key: 'lid', label: 'Boja', colors: SHADES, free: true },
  { tab: 'head', key: 'lid2', label: 'Detalj', colors: SHADES, free: true },
  { tab: 'head', key: 'glasses', label: 'Naočale', choices: { goggles: 'Skijaške', up: 'Podignute', shades: 'Sunčane' } },
  { tab: 'head', key: 'goggles', label: 'Staklo', colors: LENS, none: true, free: true },
  { tab: 'head', key: 'neck', label: 'Oko vrata', choices: { none: 'Ništa', buff: 'Buff', scarf: 'Šal' } },
  { tab: 'head', key: 'scarf', label: 'Boja šala', colors: SHADES, free: true },
  { tab: 'wear', key: 'jacket', label: 'Jakna', colors: SHADES, free: true },
  { tab: 'wear', key: 'accent', label: 'Druga boja', colors: SHADES, free: true },
  { tab: 'wear', key: 'pattern', label: 'Uzorak', choices: { plain: 'Obična', band: 'Traka', stripes: 'Pruge', block: 'Dvobojna', shoulders: 'Ramena', split: 'Pola-pola', chevron: 'Strelica', checker: 'Kocke', camo: 'Maskirna', fade: 'Prijelaz' } },
  { tab: 'wear', key: 'cut', label: 'Dužina', choices: { normal: 'Obična', long: 'Duga' } },
  { tab: 'wear', key: 'hood', label: 'Kapuljača', choices: { down: 'Da', none: 'Ne' } },
  { tab: 'wear', key: 'pants', label: 'Hlače', colors: PANTS, free: true },
  { tab: 'wear', key: 'pantsStyle', label: 'Kroj hlača', choices: { plain: 'Obične', stripe: 'S prugom', baggy: 'Široke', camo: 'Maskirne' } },
  { tab: 'wear', key: 'gloves', label: 'Rukavice', colors: [0x191b24, ...SHADES], free: true },
  { tab: 'wear', key: 'boots', label: 'Cipele', colors: BOOTS, free: true },
  { tab: 'wear', key: 'pack', label: 'Ruksak', choices: { none: 'Bez', small: 'Mali', big: 'Veliki' } },
  { tab: 'wear', key: 'packColor', label: 'Boja ruksaka', colors: SHADES, free: true },
  { tab: 'gear', key: 'gear', label: 'Skije ili board', colors: SHADES, free: true },
  { tab: 'gear', key: 'gear2', label: 'Dekor', colors: SHADES, free: true },
  { tab: 'gear', key: 'gearArt', label: 'Crtež', choices: ARTS },
  { tab: 'gear', key: 'poles', label: 'Štapovi', colors: [0x9aa4b5, ...SHADES], free: true },
];
const TAGS = ['tagGear', 'tagJacket', 'tagLid', 'tagGoggles', 'tagPants', 'tagPack', 'tagWing'];
export const DEFAULT_LOOK = {
  sex: 'man', build: 'normal', figure: 'straight', skin: SKIN[2], eyes: EYES[0], mouth: 'smile', paint: 'none', hair: 'short', hairColor: HAIR[2], beard: 'none',
  head: 'helmet', lid: 0xf4f4f4, lid2: 0xd8202f, glasses: 'goggles', goggles: LENS[0], neck: 'none', scarf: 0x19b5e8,
  jacket: 0xd8202f, accent: 0xffd21f, pattern: 'band', cut: 'normal', hood: 'down', pants: PANTS[0], pantsStyle: 'plain', gloves: 0x191b24, boots: 0xe9edf5, pack: 'none', packColor: 0x20242e,
  gear: 0xffd21f, gear2: 0xd8202f, gearArt: 'stripe', poles: 0x9aa4b5, wing: 'stripe', wing1: 0xd8202f, wing2: 0xffd21f,
};

const listed = (o) => (o.colors ? [...o.colors, ...(o.none ? [null] : [])] : Object.keys(o.choices));
const fits = (o, v) => listed(o).includes(v) || (o.free && Number.isInteger(v) && v >= 0 && v <= 0xffffff);
const HERS = ['long', 'waves', 'bob', 'pony', 'twin', 'bun', 'plait', 'braids', 'curly', 'afro', 'side', 'dreads', 'long', 'waves', 'pony'];
const HIS = ['short', 'side', 'long', 'pony', 'bun', 'curly', 'dreads', 'afro', 'mohawk', 'bald', 'short', 'short'];
export function randomLook(rnd = Math.random) {
  const look = {}, often = (key, value, chance) => { if (rnd() < chance) look[key] = value; };
  for (const o of OPTIONS) {
    if (o.key === 'sex') continue; // comes with the figure, so seeded crowds keep their dice
    const list = o.key === 'hair' ? (look.sex === 'woman' ? HERS : HIS) : listed(o); look[o.key] = list[Math.floor(rnd() * list.length)];
    if (o.key === 'figure') look.sex = look.figure === 'waist' ? 'woman' : 'man';
  }
  // Mostly ordinary people, now and then someone wild.
  if (rnd() < 0.7) look.head = rnd() < 0.55 ? 'helmet' : rnd() < 0.5 ? 'visor' : 'beanie';
  if (HAIR.indexOf(look.hairColor) > 7) often('hairColor', HAIR[Math.floor(rnd() * 5)], 0.7);
  often('beard', 'none', look.figure === 'waist' ? 1 : 0.5); often('paint', 'none', 0.6); often('pack', 'none', 0.5); often('neck', 'none', 0.4); often('mouth', 'smile', 0.4); often('glasses', 'goggles', 0.5); often('pantsStyle', 'plain', 0.4);
  return look;
}

export const cleanNick = (s) => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16);
/** Looks from storage or from other players: unknown values become the default. */
export function cleanLook(from) {
  const look = { ...DEFAULT_LOOK };
  if (typeof from?.beard === 'boolean') from = { ...from, beard: from.beard ? 'full' : 'none' }; // saved before there were kinds of beard
  for (const o of OPTIONS) if (from && fits(o, from[o.key])) look[o.key] = from[o.key];
  if (from && Object.hasOwn(ARTS, from.wing)) look.wing = from.wing; for (const k of ['wing1', 'wing2']) if (Number.isInteger(from?.[k]) && from[k] >= 0 && from[k] <= 0xffffff) look[k] = from[k];
  look.crest = cleanCrest(from?.crest); // of the club, on its jersey
  for (const k of TAGS) look[k] = BRANDS.includes(from?.[k]) ? from[k] : null; // brand written on the gear
  return look;
}
const num = (v, fallback, max) => (Number.isFinite(v) && v >= 0 ? Math.min(max, v) : fallback);
/** Everything saved about a player; anything unknown or impossible becomes the default. */
export function cleanProfile(saved) {
  saved = saved && typeof saved === 'object' ? saved : {};
  const gear = cleanGear(saved);
  return {
    nick: cleanNick(saved.nick) || 'Skijaš ' + Math.floor(100 + Math.random() * 900),
    room: ['private', 'solo'].includes(saved.room) ? saved.room : 'public', pin: typeof saved.pin === 'string' ? saved.pin.slice(0, 32) : '',
    style: saved.style === 'board' ? 'board' : 'ski', look: cleanLook(saved.look),
    money: Math.round(num(saved.money, START_MONEY, 1e7)), xp: Math.round(num(saved.xp, 0, 1e7)), ...gear, sets: cleanSets(saved.sets, gear.owned),
    hp: Math.max(1, num(saved.hp, 100, 130)), stamina: num(saved.stamina, 100, 130),
    bagUsed: saved.bagUsed === true, // the airbag needs a new cartridge
    stats: Object.fromEntries(['combos', 'races', 'medals', 'falls', 'meals', 'rescues', 'groomed', 'slides', 'dug'].map((s) => [s, Math.round(num(saved.stats?.[s], 0, 1e7))])),
    career: cleanCareer(saved.career), club: cleanClub(saved.club), missions: cleanMissions(saved.missions), home: cleanHome(saved.home), pub: cleanPub(saved.pub), dog: cleanHome(saved.home) ? cleanDog(saved.dog) : null, bob: cleanBob(saved.bob), secrets: cleanSecrets(saved.secrets), winter: cleanWinter(saved.winter), wild: cleanWild(saved.wild),
    radio: [0, 1, 2, 3].includes(saved.radio) ? saved.radio : -1,
    pos: Array.isArray(saved.pos) && saved.pos.length === 2 && saved.pos.every(Number.isFinite) ? saved.pos : null,
  };
}
let store = null;
export function loadProfile(from) { store = from; let s = null; try { s = store.load(); } catch { /* storage blocked */ } return cleanProfile(s); }
export function saveProfile(p) { try { store.save(p); } catch { /* storage blocked or full */ } }
