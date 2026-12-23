import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Vector3 } from '../vendor/three.module.js';
import { Cloud } from '../js/cloud.js';
import { Crew, lostPlaces, cleanBoard } from '../js/crew.js';
import { Records } from '../js/records.js';
import { Race, courseById } from '../js/races.js';
import { GhostTape, readGhost, gapText } from '../js/ghost.js';
import { Player } from '../js/physics.js';
import { DEFAULT_LOOK } from '../js/profile.js';
import { DT, pilot } from './helpers.mjs';
import '../js/mass.js';

const URL1 = 'https://script.google.com/macros/s/AbC-1_2/exec';
class Store { constructor() { this.m = new Map(); } getItem(k) { return this.m.get(k) ?? null; } setItem(k, v) { this.m.set(k, String(v)); } removeItem(k) { this.m.delete(k); } }
/** The real script with small stand-ins for Google; every sheet by its name. old: the script from before the records. */
function google() {
  const sheets = {}, cache = new Map(), g = { sheets, down: false };
  const sheet = (rows) => ({ getLastRow: () => rows.length, setFrozenRows() {}, getRange: (r, c, n, w) => ({ getValues: () => Array.from({ length: n }, (_, i) => Array.from({ length: w }, (_, j) => rows[r - 1 + i][c - 1 + j])), setValues(v) { v.forEach((row, i) => { row.forEach((x) => assert.ok(typeof x !== 'string' || !/^[=+\-@\d]/.test(x), 'a cell Google would change: ' + x)); rows[r - 1 + i] = [...row]; }); return this; }, setFontWeight() { return this; } }) });
  const box = vm.createContext({
    console, LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) }, CacheService: { getScriptCache: () => ({ get: (k) => cache.get(k) ?? null, put: (k, v) => cache.set(k, v) }) },
    SpreadsheetApp: { getActive: () => ({ getSheetByName: (n) => (sheets[n] ? sheet(sheets[n]) : null), insertSheet: (n) => sheet((sheets[n] = [])) }) },
    Utilities: { DigestAlgorithm: { SHA_256: 1 }, computeDigest: (_, s) => [...createHash('sha256').update(s).digest()].map((b) => (b > 127 ? b - 256 : b)) }, ContentService: { MimeType: { JSON: 1 }, createTextOutput: (t) => ({ setMimeType: () => t }) },
  });
  vm.runInContext(readFileSync(new URL('../google/skripta.gs', import.meta.url), 'utf8'), box);
  g.post = (o) => JSON.parse(vm.runInContext('doPost', box)({ postData: { contents: JSON.stringify(o) } }));
  g.fetch = async (_, o) => { if (g.down) throw new TypeError('offline'); const r = g.post(JSON.parse(o.body)); return { json: async () => r }; };
  g.account = (name) => { const proof = name.toLowerCase().padEnd(64, 'x').replace(/[^0-9a-f]/g, 'a'); assert.ok(g.post({ op: 'new', name, salt: 'a'.repeat(32), rounds: 210000, proof, save: { xp: 1 } }).ok); return { name, proof }; };
  return g;
}
const player = (g, acc, nick = acc?.name) => { const news = [], taken = [], records = new Records(new Store()); let now = 1000; const c = new Crew({ cloud: new Cloud(URL1, g.fetch), records, storage: new Store(), account: () => acc, nick: () => nick, clock: () => now, news: (l) => news.push(...l), taken: (...a) => taken.push(a) }); return Object.assign(c, { said: news, took: taken, later: (s) => { now += s; } }); };

/** Somebody riding a short course for real. */
const ride = (() => { const c = courseById.erta, p = new Player('ski'), race = new Race(c, 0), tape = new GhostTape('ski', DEFAULT_LOOK), s = c.run.at(c.z0 - 3); p.placeAt(s.x, s.z); p.yaw = s.yaw; race.started = true; tape.add(0, p); const real = [];
  for (let t = 0; t < 100 && !race.done; t += DT) { p.step(DT, pilot(p, c.run, { fwd: p.speed < 14, back: p.speed > 17 })); p.events.length = 0; race.step(DT, p); if (race.done) tape.end(race.time, p); else tape.add(race.time, p); if (Math.round(race.time / DT) % 30 === 0) real.push([race.time, p.pos.clone(), p.yaw]); }
  assert.ok(race.done); return { c, race, tape, text: tape.text(), real }; })();

test('a ghost rides exactly where the rider went', () => {
  const g = readGhost(ride.text), p = { pos: new Vector3(), vel: new Vector3(), up: new Vector3() }; assert.ok(ride.text.length < 20000, String(ride.text.length)); let worst = 0;
  for (const [t, pos, yaw] of ride.real) { g.at(t, p); worst = Math.max(worst, p.pos.distanceTo(pos)); assert.ok(Math.abs(Math.sin((p.yaw - yaw) / 2)) < 0.12); assert.ok(Math.abs(p.up.length() - 1) < 1e-6); } assert.ok(worst < 0.35, 'off by ' + worst);
  const splits = g.splits(ride.c); assert.equal(splits.length, ride.c.gates.length); assert.ok(Math.abs(splits.at(-1) - ride.race.total) < 0.15, `${splits.at(-1)} ${ride.race.total}`); assert.equal(gapText(-0.416), '−0,42');
});
test('a very long ride still fits, nonsense is turned away', () => {
  const tape = new GhostTape('board', DEFAULT_LOOK), p = { pos: new Vector3(), up: new Vector3(0, 1, 0), yaw: 0, flip: 0, mode: 'ground' }; for (let t = 0; t < 600; t += 0.05) { p.pos.set(Math.sin(t / 9) * 90, 300 - t * 0.2, t); tape.add(t, p); } const text = tape.text(), g = readGhost(text); assert.ok(text.length < 45000, String(text.length)); assert.ok(Math.abs(g.length - 600) < 0.2); assert.equal(g.style, 'board');
  for (const bad of ['', 'x', null, 5, 'a.b', ride.text.slice(0, -9), ride.text.replace('.', ''), btoa('{"v":1}') + '.AAAA', 'x'.repeat(70000)]) assert.equal(readGhost(bad), null);
});
test('records of the crew: order, news and ghosts', async () => {
  const g = google(), ana = player(g, g.account('Ana')), iva = player(g, g.account('Iva'), 'Snježna'), guest = player(g, null);
  await ana.refresh(); assert.ok(ana.on); ana.records.finish('erta', 40); await ana.done('erta', 40, ride.text); assert.equal(ana.board.erta.me[0], 1); assert.equal(ana.records.seen.erta, 1);
  iva.records.finish('erta', 39.5); await iva.refresh(); assert.equal(iva.board.erta.top[0][0], 'Snježna', 'an older record goes along on the first visit'); assert.deepEqual(iva.took[0].slice(0, 2), ['erta', 'Ana']); assert.ok(Math.abs(iva.took[0][2] - 0.5) < 1e-9);
  ana.later(10); await ana.refresh(true); assert.equal(ana.said.length, 1); assert.equal(ana.said[0].nick, 'Snježna'); assert.ok(ana.said[0].first); ana.later(10); await ana.refresh(true); assert.equal(ana.said.length, 1, 'told once');
  assert.equal(await iva.ghost('erta', 'best'), null, 'no ghost of an old record'); const mine = await ana.ghost('erta', 'best'); assert.ok(mine.own, 'then my own'); await guest.refresh(); assert.equal(guest.rival('erta', 'best').nick, 'Snježna'); assert.equal((await guest.ghost('erta', 'next')).nick, 'Ana'); assert.equal((await guest.ghost('erta', 'next')).value, 40);
  await guest.done('erta', 38); assert.equal(g.sheets.Rekordi.length, 3, 'guests only look'); ana.records.combo(5000); await ana.done('combo', 5000); iva.records.combo(9000); await iva.done('combo', 9000); assert.deepEqual(iva.board.combo.top.map((r) => r[1]), [9000, 5000]);
  assert.deepEqual(ana.records.board('erta', 'Ana').map((r) => r[0]), ['Snježna', 'Ana']);
});
test('no connection: kept here, sent later; an old script or a wrong password does no harm', async () => {
  const g = google(), a = player(g, g.account('Ana')); await a.refresh(); g.down = true; a.records.finish('erta', 41); await a.done('erta', 41, ride.text); assert.equal(g.sheets.Rekordi?.length ?? 1, 1); assert.equal(a.mine('erta').v, 41); g.down = false; a.later(300); await a.refresh(); assert.equal(g.sheets.Rekordi.length, 2); assert.ok(g.sheets.Rekordi[1][5].length > 1000, 'with its ghost');
  const old = new Crew({ cloud: new Cloud(URL1, async () => ({ json: async () => ({ ok: false, code: 'bad' }) })), records: new Records(new Store()), storage: new Store(), account: () => null, nick: () => 'X' }); await old.refresh(); assert.equal(old.state, 'old');
  const thief = player(g, { name: 'Ana', proof: 'b'.repeat(64) }); for (const c of ['erta', 'lorenzi', 'panorama', 'zvoh']) thief.records.finish(c, 100); for (let i = 0; i < 5; i++) { await thief.refresh(); thief.later(300); } assert.equal(g.sheets.Rekordi.length, 2); assert.equal(g.post({ op: 'get', name: 'Ana', proof: g.account('Bo').proof && 'aaa'.padEnd(64, 'a') }).ok, true, 'the real Ana is not locked out');
});
test('the script checks what it gets', () => {
  const g = google(), a = g.account('Ana'), rec = (o) => g.post({ op: 'rec', ...a, nick: 'Ana', c: 'erta', v: 40, ghost: '', ...o });
  assert.ok(rec({}).ok); for (const bad of [{ c: '=1+1' }, { c: 'X' }, { v: -1 }, { v: 'x' }, { ghost: '<b>' }, { ghost: 'a'.repeat(46000) }, { nick: '==' }, { nick: '' }]) assert.equal(rec(bad).ok, false, JSON.stringify(bad)); assert.equal(rec({ proof: 'c'.repeat(64) }).code, 'wrong');
  rec({ v: 45 }); assert.equal(g.sheets.Rekordi[1][3], 40, 'a slower time changes nothing'); let n = 1; while (rec({ c: 'staza' + n }).ok) n++; assert.ok(n <= 41);
  assert.equal(g.post({ op: 'ghost', name: 'Ana', c: 'erta', place: 7 }).code, 'none');
});
test('news and boards from odd data', () => {
  assert.deepEqual(cleanBoard({ constructor: { top: [['a', 40]] }, erta: { top: [['a', 0.1], ['<b>', 40, 5], null] }, nema: 1 }), { erta: { top: [['b', 40, 5]], n: 1, me: null } }); assert.deepEqual(cleanBoard(null), {});
  const board = { erta: { top: [['A', 38, 10], ['B', 39, 90], ['Ja', 40, 1]], n: 3, me: [3, 40] } }; assert.equal(lostPlaces(board, { erta: 2 })[0].nick, 'B', 'the one who came last'); assert.equal(lostPlaces(board, {}).length, 0); assert.equal(lostPlaces(board, { erta: 3 }).length, 0);
});
