import test from 'node:test';
import assert from 'node:assert/strict';
import { literals, files, read, human, htmlTexts } from './strings.mjs';
import { translator } from '../js/lang.js';
import { EN } from '../js/english.js';
import { EVENTS } from '../js/events.js';
import { CATALOG } from '../js/catalog.js';
const tr = translator(EN), CRO = /[čćžšđČĆŽŠĐ]/;
// Names of places, people and things that are the same in both languages.
const NAMES = /JAHORINA|OGORJELICA|POLJICE|TRNOVO|PARTIZAN|RAJSKA|SKOČINE|OLIMPIK|VUČKO|POLJANA|ĆEVABDŽINICA|KRVAVEC|ZVOH|TIHA DOLINA|GOSPINCA|KRIŠKA|KRŽIŠČE|NJIVICE|STRMA|PLAŽA|GOSTILNA|VOGEL|ŠIJA|ŽAGARJEV|ORLOVE GLAVE|KONTA|RJAVA SKALA|GRABEN|RIBIČ|OŽUJSKO/;
test('every Croatian text has an English one', () => {
  const missing = [];
  for (const f of files) if (!['bots.js', 'surfaces.js'].includes(f)) for (const s of literals(read(f)).filter(human)) if (CRO.test(s) && !NAMES.test(s) && !/\|\w+-?\w* ?\w*\|[A-Z]{2} [A-Z]{2}/.test(s)) { const filled = s.replace(/min\{\}$/, 'min').replace(/\{\}/g, '7').replace(/^ · /, '').replace(/, $/, '').replace(/: $/, ': 7'), t = tr(filled); if (CRO.test(t)) missing.push(`${f}: ${s}`); }
  for (const s of htmlTexts()) if (CRO.test(s) && CRO.test(tr(s))) missing.push('html: ' + s);
  assert.deepEqual(missing, []);
});
test('gear names and everything about matches', () => {
  for (const i of CATALOG) assert.ok(!CRO.test(tr(i.name)), i.name);
  assert.equal(tr('SNOWBOARD Polarna noć'), 'SNOWBOARD Polar Night'); assert.equal(tr('TRIKOVI · SNOWPARK · za 5 s'), 'TRICKS · SNOWPARK · in 5 s'); assert.equal(tr('2. Baka Mara 1 340 bodova'), '2. Baka Mara 1 340 points');
  assert.equal(tr('G: SHOWDOWN (Iva), za 12 s'), 'G: SHOWDOWN (Iva), in 12 s'); assert.equal(tr('DNEVNI IZAZOV: Izvedi grab, +120 €'), 'DAILY CHALLENGE: Do a grab, +120 €'); assert.equal(tr('Izvedi grab · +120 €'), 'Do a grab · +120 €'); assert.equal(tr('RUNDA 2'), 'ROUND 2'); assert.equal(tr('SPRINT: tko prvi dođe do cilja'), 'SPRINT: first to the finish');
});
test('sentences put together while playing are translated whole', () => {
  assert.equal(tr('E: naruči'), 'E: order'); assert.equal(tr('Naruči'), 'Order');
  assert.equal(tr('E: žičara SYLVESTER'), 'E: chairlift SYLVESTER'); assert.equal(tr('Kupi 1 250 €'), 'Buy 1 250 €');
  assert.equal(tr('crna 3 · široka i beskrajna'), 'black 3 · wide and endless'); assert.equal(tr('10:30 · sunčano'), '10:30 · sunny');
  assert.equal(tr('Zdravlje 90 / 100 · stamina 80 / 100 · novi bonus zamjenjuje stari'), 'Health 90 / 100 · stamina 80 / 100 · a new bonus replaces the old one');
  assert.equal(tr('Udarac u drvo · −31 HP'), 'Hit a tree · −31 HP'); assert.equal(tr('SKIJE · SWITCH'), 'SKIS · SWITCH');
  assert.equal(tr('Događaj: ZLATNI SKIJAŠ, dostigni ga i dodirni. G vodi na start.'), 'Event: GOLDEN SKIER, catch and touch the skier. G takes you to the start.');
});
test('names stay, and what is translated is not translated again', () => {
  for (const s of ['SYLVESTER', 'Medo', '12 345', 'ROSSIGNOL Allround', '']) assert.equal(tr(s), s);
  for (const line of EN.split('\n')) { const at = line.indexOf(' = '); if (at < 0) continue; const to = line.slice(at + 3).replace(/\{\}/g, '7'); assert.equal(tr(to), to, line); assert.equal((line.slice(0, at).match(/\{\}/g) || []).length, (to.match(/7/g) || []).length - (line.slice(at + 3).match(/7/g) || []).length, line); }
});
test('event names in the small-letter hint are translated too', () => {
  for (const { name } of Object.values(EVENTS)) for (const t of [name, name.toLowerCase()]) assert.notEqual(tr(t), t, t);
});
