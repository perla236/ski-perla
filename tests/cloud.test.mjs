import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Accounts } from '../js/account.js';
import { Cloud, Sync } from '../js/cloud.js';
import { SHEET } from '../js/sheetlink.js';

const URL1 = 'https://script.google.com/macros/s/AbC-1_2/exec';
class Store { constructor() { this.m = new Map(); } get length() { return this.m.size; } key(i) { return [...this.m.keys()][i]; } getItem(k) { return this.m.get(k) ?? null; } setItem(k, v) { this.m.set(k, String(v)); } removeItem(k) { this.m.delete(k); } }
/** The real script, with Google's services played by small stand-ins. */
function google() {
  const cache = new Map(), g = { rows: null, down: false, asked: [], cache };
  const sh = {
    getLastRow: () => g.rows.length, setFrozenRows() {},
    getRange: (r, c, n, w) => ({ getValues: () => Array.from({ length: n }, (_, i) => Array.from({ length: w }, (_, j) => g.rows[r - 1 + i][c - 1 + j])), setValues(v) { v.forEach((row, i) => { row.forEach((x) => assert.ok(typeof x !== 'string' || !/^[=+\-@\d]/.test(x), 'a cell Google would change: ' + x)); g.rows[r - 1 + i] = [...row]; }); return this; }, setFontWeight() { return this; } }),
  };
  const box = vm.createContext({
    console, LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) }, CacheService: { getScriptCache: () => ({ get: (k) => cache.get(k) ?? null, put: (k, v) => cache.set(k, v) }) },
    SpreadsheetApp: { getActive: () => ({ getSheetByName: () => (g.rows ? sh : null), insertSheet: () => { g.rows = []; return sh; } }) },
    Utilities: { DigestAlgorithm: { SHA_256: 1 }, computeDigest: (_, s) => [...createHash('sha256').update(s).digest()].map((b) => (b > 127 ? b - 256 : b)) },
    ContentService: { MimeType: { JSON: 1 }, createTextOutput: (t) => ({ setMimeType: () => t }) },
  });
  vm.runInContext(readFileSync(new URL('../google/skripta.gs', import.meta.url), 'utf8'), box);
  g.post = (contents) => JSON.parse(vm.runInContext('doPost', box)({ postData: { contents } }));
  g.fetch = async (url, o) => { assert.equal(url, URL1); assert.match(o.headers['Content-Type'], /^text\/plain/); g.asked.push(o.body); if (g.down) throw new TypeError('offline'); const r = g.post(o.body); return { json: async () => r }; };
  return g;
}
const computer = (g) => { const a = new Accounts(new Store(), new Store(), globalThis.crypto, new Cloud(URL1, g.fetch)); return a; };
const play = (a, more) => { const s = a.store(); s.save({ ...s.load(), ...more }); };

test('one account on two computers', async () => {
  const g = google(), one = computer(g), two = computer(g);
  await one.register('Lovro', 'tajna-rijec'); assert.equal(one.current, 'Lovro'); assert.equal(g.rows.length, 2);
  play(one, { xp: 900, money: 777, pin: '4242' }); assert.ok(one.linked('Lovro').dirty); assert.equal(await one.push('Lovro'), ''); assert.ok(!one.linked('Lovro').dirty);
  await two.login('lovro', 'tajna-rijec'); assert.equal(two.current, 'Lovro'); assert.equal(two.store().load().money, 777); assert.equal(two.store().load().xp, 900);
  play(two, { money: 100, xp: 950 }); await two.push('Lovro'); await one.refresh(); assert.equal(one.store().load().money, 100); assert.equal(one.store().load().pin, '4242', 'the PIN stays on its computer');
  const seen = JSON.stringify(g.rows) + g.asked.join(); assert.ok(!seen.includes('tajna-rijec') && !seen.includes('4242')); assert.ok(!JSON.stringify(g.rows).includes(one.read('Lovro').auth.hash), 'what opens an account is not in the sheet');
});
test('wrong password, taken name, too many tries', async () => {
  const g = google(), one = computer(g), two = computer(g); await one.register('Ana', 'jedna');
  await assert.rejects(two.register('ana', 'druga'), /zauzeto/); assert.equal(two.names().length, 0); await assert.rejects(two.login('Ana', 'druga'), /Krivo/); await assert.rejects(two.login('Nitko', 'druga'), /Krivo/);
  for (let i = 0; i < 9; i++) g.post(JSON.stringify({ op: 'get', name: 'Ana', proof: 'x' })); await assert.rejects(two.login('Ana', 'jedna'), /10 minuta/);
});
test('without a connection the game goes on and catches up', async () => {
  const g = google(), a = computer(g); await a.register('Iva', 'lozinka'); g.down = true;
  play(a, { xp: 500 }); const said = [], sync = new Sync(a, 'Iva', { state: (t) => said.push(t) }); await sync.now(); assert.match(said[0], /Nema veze/); assert.ok(a.linked('Iva').dirty);
  a.logout(); await a.login('Iva', 'lozinka'); assert.equal(a.store().load().xp, 500); await a.refresh();
  await assert.rejects(computer(g).login('Iva', 'lozinka'), /ne javljaju/); await assert.rejects(computer(g).register('Novi', 'lozinka'), /ne javljaju/);
  g.down = false; await a.refresh(); assert.equal(a.store().load().xp, 500, 'the unsent game is kept'); await sync.now(); assert.equal(said.at(-1), 'Spremljeno.'); assert.equal(JSON.parse(g.rows[1][9]).xp, 500);
  const n = g.asked.length; await sync.now(); assert.equal(g.asked.length, n, 'nothing new, nothing sent');
});
test('the same account in two places at once: the better game wins', async () => {
  const g = google(), one = computer(g), two = computer(g); await one.register('Marko', 'lozinka'); await two.login('Marko', 'lozinka');
  play(one, { xp: 2000 }); await one.push('Marko'); play(two, { xp: 300 }); let clash = 0; const s = new Sync(two, 'Marko', { clash: () => clash++ }); await s.now(); assert.equal(clash, 1); assert.ok(s.off); assert.equal(JSON.parse(g.rows[1][9]).xp, 2000);
  await two.refresh(); assert.equal(two.store().load().xp, 2000); play(two, { xp: 3000 }); await two.push('Marko'); play(one, { xp: 4000 }); assert.equal(await one.push('Marko'), ''); assert.equal(JSON.parse(g.rows[1][9]).xp, 4000);
});
test('accounts from before the sheet move into it, others of the same name stay here', async () => {
  const g = google(), old = new Accounts(new Store(), new Store()); await old.register('Petra', 'stara'); play(old, { xp: 1234 });
  const a = new Accounts(old.storage, new Store(), globalThis.crypto, new Cloud(URL1, g.fetch)); await a.login('Petra', 'stara'); assert.equal(a.linked('Petra').rev, 1); assert.equal(JSON.parse(g.rows[1][9]).xp, 1234);
  const other = new Accounts(new Store(), new Store()); await other.register('Petra', 'moja'); const b = new Accounts(other.storage, new Store(), globalThis.crypto, new Cloud(URL1, g.fetch)); await b.login('Petra', 'moja'); assert.equal(b.linked('Petra'), null); assert.equal(g.rows.length, 2);
});
test('the script turns nonsense away', () => {
  const g = google(); for (const bad of ['', 'x', 'null', '{}', '{"op":"new","name":"Zlo"}', '{"op":"drop","name":"Zlo"}']) assert.equal(g.post(bad).ok, false);
  const make = (name, save = {}) => g.post(JSON.stringify({ op: 'new', name, salt: 'a'.repeat(32), rounds: 210000, proof: 'b'.repeat(64), save })); assert.equal(make('Velik', { x: 'y'.repeat(50000) }).code, 'bad');
  assert.ok(make('=1+1').ok && make('123').ok); let n = 0; while (make('Ime' + n).ok) n++; assert.equal(make('Jos').code, 'full'); assert.ok(n < 40);
});
test('no link, no traffic', () => { assert.ok(SHEET === '' || new Cloud(SHEET).on); assert.ok(!new Cloud('').on && !new Cloud('https://example.com/exec').on); });
