import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Cloud } from '../js/cloud.js';
import { Clubs, cleanClubs, cleanMine, lastOrder } from '../js/clubs.js';
import { DEFAULT_CREST, MOST, SHAPES, cleanClub, clubGoals, crestCode, jerseyOf, readCrest, stepOf } from '../js/clubsave.js';
import { Career, METRICS } from '../js/career.js';
import { cleanLook, cleanProfile } from '../js/profile.js';
import { wear } from '../js/economy.js';

const URL1 = 'https://script.google.com/macros/s/AbC-1_2/exec', NOW = Math.floor((Math.floor(Date.now() / 864e5) + 3) / 7);
/** The real script with small stand-ins for Google. week: days can be moved on. */
function google() {
  const sheets = {}, cache = new Map(), g = { sheets, down: false, weeks: 0 };
  const sheet = (rows) => ({ getLastRow: () => rows.length, setFrozenRows() {}, getRange: (r, c, n, w) => ({ getValues: () => Array.from({ length: n }, (_, i) => Array.from({ length: w }, (_, j) => rows[r - 1 + i][c - 1 + j])), setValues(v) { v.forEach((row, i) => { row.forEach((x) => assert.ok(typeof x !== 'string' || !/^[=+\-@\d]/.test(x), 'a cell Google would change: ' + x)); rows[r - 1 + i] = [...row]; }); return this; }, setFontWeight() { return this; } }) });
  class Clock extends Date { static now() { return Date.now() + g.weeks * 7 * 864e5; } }
  const box = vm.createContext({ console, Date: Clock, LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) }, CacheService: { getScriptCache: () => ({ get: (k) => cache.get(k) ?? null, put: (k, v) => cache.set(k, v) }) },
    SpreadsheetApp: { getActive: () => ({ getSheetByName: (n) => (sheets[n] ? sheet(sheets[n]) : null), insertSheet: (n) => sheet((sheets[n] = [])) }) },
    Utilities: { DigestAlgorithm: { SHA_256: 1 }, computeDigest: (_, s) => [...createHash('sha256').update(s).digest()].map((b) => (b > 127 ? b - 256 : b)) }, ContentService: { MimeType: { JSON: 1 }, createTextOutput: (t) => ({ setMimeType: () => t }) } });
  vm.runInContext(readFileSync(new URL('../google/skripta.gs', import.meta.url), 'utf8'), box);
  g.cache = cache; g.post = (o) => JSON.parse(vm.runInContext('doPost', box)({ postData: { contents: JSON.stringify(o) } }));
  g.fetch = async (_, o) => { if (g.down) throw new TypeError('offline'); const r = g.post(JSON.parse(o.body)); return { json: async () => r }; };
  g.account = (name) => { cache.delete('new'); const proof = createHash('sha256').update(name).digest('hex'); assert.ok(g.post({ op: 'new', name, salt: 'a'.repeat(32), rounds: 210000, proof, save: { xp: 1 } }).ok); return { name, proof }; };
  return g;
}
function player(g, name, guest) {
  const acc = guest ? null : g.account(name), profile = cleanProfile({ nick: name }), log = [], pay = [], told = []; let now = 1000;
  const c = new Clubs({ cloud: new Cloud(URL1, g.fetch), account: () => acc, profile, net: { tell: (m, p) => told.push([m, p]) }, week: () => NOW + g.weeks, clock: () => now, gain: (p) => { pay.push(p.money); }, news: (a) => log.push(a) });
  return Object.assign(c, { acc, log, pay, told, look: async () => { now += 1000; await c.refresh(); } });
}
const LAKE = { name: 'Snježni vukovi', tag: 'vuk', crest: '2-3-4-1c4fa8-ffd21f-2', open: false };

test('crests: every part is checked, the jersey is worn over the jacket', () => {
  assert.equal(crestCode(readCrest(DEFAULT_CREST)), DEFAULT_CREST); for (const bad of ['', null, 5, '9-0-0-ffffff-ffffff-0', '0-0-12-ffffff-ffffff-0', '0-0-0-fffff-ffffff-0', DEFAULT_CREST + '1', '<b>']) assert.equal(readCrest(bad), null, String(bad));
  assert.equal(cleanLook({ crest: DEFAULT_CREST }).crest, DEFAULT_CREST); assert.equal(cleanLook({ crest: 'x' }).crest, null); assert.equal(SHAPES.length, 6);
  const p = cleanProfile({}); assert.equal(wear(p).crest ?? null, null); Object.assign(p.club, { id: 'k12345678', name: 'Vukovi', tag: 'VUK', crest: LAKE.crest }); const look = wear(p); assert.equal(look.jacket, 0x1c4fa8); assert.equal(look.crest, LAKE.crest); assert.deepEqual(cleanLook(look).crest, LAKE.crest); p.club.on = false; assert.notEqual(wear(p).jacket, 0x1c4fa8);
  p.club.on = true; assert.notEqual(wear(p, 'ski', { ...p.gear, jacket: 'jacket-spyder' }).jacket, 0x1c4fa8, 'a jacket tried on in the shop is shown'); assert.deepEqual(jerseyOf('?'), {});
  const kept = cleanClub(JSON.parse(JSON.stringify(p.club))); assert.deepEqual(kept, p.club); for (const odd of [null, 5, { id: 'x' }, { id: 'k12345678', name: '<', tag: 'A' }, { week: { n: -1, v: 'x', p: 1e99 } }]) { const c = cleanClub(odd); assert.equal(c.id, ''); assert.ok(c.week.p <= 2e4); }
});
test('goals of every week can be counted and grow', () => { for (let w = NOW; w < NOW + 40; w++) { const l = clubGoals(w); assert.equal(l.length, 3); for (const g of l) { const m = METRICS[g.metric]; assert.ok(m && !m.max && !m.set, g.metric); assert.ok(g.steps[0] < g.steps[1] && g.steps[1] < g.steps[2] && g.steps[2] <= 3e6); assert.equal(stepOf(g, g.steps[1]), 2); } } });
test('founding, joining with the code, and what everybody does adds up once', async () => {
  const g = google(), ana = player(g, 'Ana'), iva = player(g, 'Iva'), bo = player(g, 'Bo', true);
  ana.points(500); await ana.look(); assert.ok(ana.on); assert.equal(ana.mine, null); assert.equal(await ana.found({ ...LAKE, name: 'a' }), 'Ime kluba mora imati bar 3 znaka.'); assert.equal(await ana.found(LAKE), ''); assert.equal(ana.mine.tag, 'VUK'); assert.ok(ana.mine.boss); assert.equal(ana.mine.p, 0, 'what was done before stays outside'); assert.equal(ana.data.name, LAKE.name);
  assert.match(await iva.found({ ...LAKE, tag: 'xyz' }), /već postoji/); assert.match(await iva.join(ana.mine.id, 'NOPE'), /šifra/); ana.call('iva'); const [m] = ana.told[0]; iva.hear({ nick: 'Ana' }, m); assert.equal(iva.calls.size, 1); assert.equal(await iva.join(m.id, iva.calls.get(m.id).code), ''); assert.equal(iva.mine.people.length, 2); assert.equal(iva.mine.boss, false); assert.equal(iva.calls.size, 0);
  const goal = ana.goals[0]; ana.points(200); ana.note(goal.metric, goal.steps[0] * 0.6); iva.points(100); iva.note(goal.metric, goal.steps[0] * 0.6); await ana.look(); await ana.look(); await iva.look(); await iva.look();
  assert.equal(iva.mine.p, 300); assert.equal(iva.mine.v[0], Math.floor(goal.steps[0] * 0.6) * 2); assert.deepEqual(iva.pay, [150]); await ana.look(); assert.deepEqual(ana.pay, [150], 'paid once'); await ana.look(); assert.deepEqual(ana.pay, [150]);
  await bo.look(); assert.equal(bo.list[0].p, 300); assert.equal(bo.list[0].n, 2); assert.equal(bo.mine, null); assert.ok(!JSON.stringify(g.post({ op: 'club', act: 'list', name: '?gost' })).includes(ana.mine.code), 'the code is for members'); assert.match(await bo.found(LAKE), /račun/);
  assert.equal(await iva.leave(), ''); assert.equal(iva.mine, null); assert.equal(iva.data.id, ''); await ana.look(); assert.equal(ana.mine.p, 300, 'points stay with the club'); assert.equal(await iva.join(m.id, ana.mine.code), ''); assert.equal(iva.mine.p, 300, 'nothing is counted twice');
});
test('a new week: prizes for the last one, the order of the clubs', async () => {
  const g = google(), a = player(g, 'Ana'), b = player(g, 'Bo'), c = player(g, 'Cvita'), idle = player(g, 'Dado'); await a.found({ ...LAKE, open: true }); assert.equal(await idle.join(a.mine.id), ''); await b.found({ ...LAKE, name: 'Ledeni', tag: 'LED' }); await c.found({ ...LAKE, name: 'Treći', tag: 'TRI' }); a.points(900); b.points(400); c.points(100); for (const x of [a, b, c]) await x.look();
  await a.look(); assert.deepEqual(a.list.map((x) => x.tag), ['VUK', 'LED', 'TRI']); g.weeks = 1; for (const x of [a, b, c, idle]) await x.look();
  assert.deepEqual(a.pay, [800]); assert.deepEqual(b.pay, [500]); assert.deepEqual(c.pay, [], 'nobody behind'); assert.deepEqual(idle.pay, [], 'only those who helped'); assert.equal(a.champion.tag, 'VUK'); assert.equal(a.mine.p, 0); assert.equal(a.mine.total, 900); await a.look(); assert.deepEqual(a.pay, [800]);
  b.points(50); await b.look(); assert.equal(b.list[0].tag, 'LED'); g.weeks = 3; await a.look(); assert.equal(lastOrder(a.list).length, 0);
});
test('the leader: new looks, sending somebody away, handing over, the end', async () => {
  const g = google(), a = player(g, 'Ana'), b = player(g, 'Bo'), c = player(g, 'Cvita'); await a.found({ ...LAKE, open: true }); for (const x of [b, c]) assert.equal(await x.join(a.mine.id), ''); assert.match(await b.edit({ crest: DEFAULT_CREST, open: false }), /vođa/); const code = a.mine.code; assert.equal(await a.edit({ crest: DEFAULT_CREST, open: false }), ''); await b.look(); assert.equal(b.data.crest, DEFAULT_CREST);
  const who = a.mine.people.find((p) => p.nick === 'Cvita') || (await a.look(), a.mine.people.find((p) => p.nick === 'Cvita')); assert.equal(await a.kick(who.key), ''); assert.notEqual(a.mine.code, code, 'the old code is worthless'); await c.look(); assert.equal(c.mine, null); assert.match(await c.join(a.mine.id, code), /šifra/);
  assert.equal(await a.leave(), ''); await b.look(); assert.ok(b.mine.boss); assert.equal(await b.leave(), ''); assert.equal(b.list.length, 0); assert.equal(await c.found(LAKE), ''); assert.equal(c.list.length, 1);
});
test('the script checks what it gets', async () => {
  const g = google(), a = player(g, 'Ana'); await a.found({ ...LAKE, open: true }); const say = (o) => g.post({ op: 'club', ...a.acc, nick: 'Ana', act: 'see', w: NOW, v: [0, 0, 0], p: 0, ...o });
  assert.ok(say({}).ok); for (const bad of [{ v: [1, 2] }, { v: ['x', 0, 0] }, { v: [-1, 0, 0] }, { p: 9e9 }, { w: NOW + 9 }, { nick: '=' }, { act: 'hack' }, { v: null }]) assert.equal(say(bad).code, 'bad', JSON.stringify(bad)); assert.equal(say({ proof: 'c'.repeat(64) }).code, 'wrong');
  const n = g.account('Novi'); for (const club of [null, {}, { ...LAKE, name: '=1+1', tag: 'AB' }, { ...LAKE, name: 'Dobar', tag: '<b>' }, { ...LAKE, name: 'Dobar', tag: 'AB', crest: 'x' }]) assert.equal(g.post({ op: 'club', ...n, nick: 'Novi', act: 'new', w: NOW, v: [0, 0, 0], p: 0, club }).ok, false, JSON.stringify(club));
  for (let i = 1; i < MOST; i++) assert.ok(g.post({ op: 'club', ...g.account('P' + i), nick: 'P' + i, act: 'join', w: NOW, v: [0, 0, 0], p: 0, id: a.mine.id }).ok); assert.equal(g.post({ op: 'club', ...n, nick: 'Novi', act: 'join', w: NOW, v: [0, 0, 0], p: 0, id: a.mine.id }).code, 'clubfull');
  await a.look(); assert.ok(JSON.stringify(g.post({ op: 'club', act: 'list', name: '?gost' })).length < 1000); assert.equal(a.mine.people.length, MOST);
});
test('an old script, no connection and odd answers do no harm', async () => {
  const old = new Clubs({ cloud: new Cloud(URL1, async () => ({ json: async () => ({ ok: false, code: 'bad' }) })), account: () => null, profile: cleanProfile({}), week: () => NOW, gain() {} }); await old.refresh(); assert.equal(old.state, 'old');
  const g = google(), a = player(g, 'Ana'); await a.found(LAKE); g.down = true; a.points(70); await a.look(); assert.ok(a.on); assert.ok(a.unsent); assert.ok(await a.leave()); assert.ok(a.mine); g.down = false; await a.look(); assert.equal(a.mine.p, 70); assert.ok(!a.unsent);
  for (const odd of [null, 5, [null, 3, { id: 'k1' }, { id: 'kabcdef12', name: 'Dobar', tag: 'AB', crest: DEFAULT_CREST, p: 'x', n: -4 }]]) assert.ok(cleanClubs(odd).every((c) => c.p === 0 && c.n === 0)); assert.equal(cleanMine({ id: 'k' }), null); a.hear({ nick: 'X' }, { k: 'cl', id: 'evil' }); assert.equal(a.calls.size, 0);
});
test('challenges and season points reach the club', () => {
  const seen = [], profile = cleanProfile({}), c = new Career({ profile, gain() {}, level: () => 1, say() {}, news() {}, changed() {}, shared: (m, v) => seen.push([m, v]), earned: (n) => seen.push(['p', n]) }); c.note('races'); c.note('speed', 90); assert.deepEqual(seen.filter((s) => s[0] !== 'p'), [['races', 1]]); assert.ok(seen.some((s) => s[0] === 'p' && s[1] >= 10));
});
