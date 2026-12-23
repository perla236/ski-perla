import test from 'node:test';
import assert from 'node:assert/strict';
import { Player } from '../js/physics.js';
import { STYLES } from '../js/config.js';
import { CAP, CATALOG, FOOD, MENUS, SLOTS, STATS, bonuses, buy, byId, cleanGear, comboPay, covered, earn, levelOf, racePay, wear, xpFor } from '../js/economy.js';
import { OPTIONS, cleanLook, cleanProfile } from '../js/profile.js';
import { Body } from '../js/body.js';
import { Accounts } from '../js/account.js';
import { Records } from '../js/records.js';
import { stops, stopAt } from '../js/places.js';
import { courses, courseAt } from '../js/races.js';
import { contact, getTerrainHeight, runById } from '../js/world.js';
import { lifts, canBoard } from '../js/lifts.js';
import { DT, none } from './helpers.mjs';

class Store { constructor() { this.m = new Map(); } get length() { return this.m.size; } key(i) { return [...this.m.keys()][i]; } getItem(k) { return this.m.get(k) ?? null; } setItem(k, v) { this.m.set(k, String(v)); } removeItem(k) { this.m.delete(k); } }
const rich = () => Object.assign(cleanProfile({ nick: 'Test' }), { money: 1e5, xp: xpFor(12) });

test('starter gear rides exactly like before', () => {
  const p = new Player('ski'), sum = bonuses(cleanProfile({})); assert.ok(Object.values(sum).every((v) => v === 0) && Object.keys(sum).length === 6);
  p.equip(sum, 0); assert.deepEqual(p.cfg, STYLES.ski); assert.equal(p.hold, 1);
});
test('catalogue: sane items in colours other players accept', () => {
  assert.equal(new Set(CATALOG.map((i) => i.id)).size, CATALOG.length);
  for (const slot in SLOTS) assert.ok(CATALOG.some((i) => i.slot === slot));
  for (const it of CATALOG) for (let n = 0; n < it.colors.length; n++) {
    const p = rich(); p.style = it.slot === 'board' ? 'board' : 'ski'; if (it.prize) { p.owned.push(it.id); p.gear[it.slot] = it.id; } else assert.equal(buy(p, it.id), ''); p.paint[it.id] = n;
    const look = wear(p); assert.deepEqual(cleanLook(JSON.parse(JSON.stringify(look))), look, it.id);
    assert.ok(covered(p).size && OPTIONS.some((o) => covered(p).has(o.key)));
  }
  for (const list of Object.values(MENUS)) for (const id of list) assert.ok(FOOD[id]);
});
test('buying needs money and level', () => {
  const p = cleanProfile({}); assert.match(buy(p, 'ski-allround'), /Fali/); p.money = 5000; assert.match(buy(p, 'ski-race'), /razina 6/);
  assert.equal(buy(p, 'ski-allround'), ''); assert.equal(p.money, 5000 - byId['ski-allround'].price); assert.equal(p.gear.ski, 'ski-allround'); assert.match(buy(p, 'ski-allround'), /imaš/);
});
test('balance: every piece has a price to pay, rarer is better, nothing goes past the cap', () => {
  const worth = (it) => Object.entries(it.stats).reduce((s, [k, v]) => s + v * (k === 'hp' || k === 'stamina' ? 0.5 : 1), 0), mean = {};
  for (const it of CATALOG) {
    const v = Object.values(it.stats); assert.ok(v.some((n) => n > 0) && v.some((n) => n < 0), it.id); assert.ok(it.price > 100 && it.level >= 1);
    const main = ['ski', 'board'].includes(it.slot), w = worth(it); assert.ok(w > 0 && w <= (main ? 11.5 : 6), `${it.id} ${w}`); (mean[main + ' ' + it.rarity] ??= []).push(w);
  }
  const avg = (k) => mean[k].reduce((a, b) => a + b) / mean[k].length; for (const m of [true, false]) for (let r = 1; r < 4; r++) assert.ok(avg(m + ' ' + r) > avg(m + ' ' + (r - 1)), `${m} ${r}`);
  console.log('worth', Object.keys(mean).map((k) => k + ': ' + avg(k).toFixed(1)).join(', '));
  for (const [stat, name] of Object.entries(STATS)) assert.ok(CATALOG.filter((i) => i.stats[stat] > 0).length > 8, name);
  // Dress for one thing only: the cap holds and it costs something elsewhere.
  for (const stat in STATS) for (const style of ['ski', 'board']) { const p = rich(); p.style = style; for (const slot in SLOTS) { const best = CATALOG.filter((i) => i.slot === slot).sort((a, b) => (b.stats[stat] || 0) - (a.stats[stat] || 0))[0]; p.gear[slot] = best.id; } const s = bonuses(p); assert.ok(s[stat] >= 10 && s[stat] <= CAP, stat + s[stat]); assert.ok(Object.values(s).some((v) => v < 0), JSON.stringify(s)); }
});
test('saved outfits survive, but only with gear you own', () => { const p = cleanProfile({ owned: ['ski-race'], sets: [{ ski: 'ski-race', board: 'board-pro' }, 5] }); assert.equal(p.sets[0].ski, 'ski-race'); assert.equal(p.sets[0].board, 'own'); assert.deepEqual(p.sets.slice(1), [null, null]); });
test('gear changes the size of the health and stamina bars', () => { const b = new Body(); b.fit({ hp: 12, stamina: -6 }); b.eat({ hp: 500, stamina: 500 }); assert.deepEqual([b.hp, b.stamina], [112, 94]); b.fit({}); assert.deepEqual([b.hp, b.stamina], [100, 94]); });
test('faster gear is faster, still under control', () => {
  const run = (mods) => { const p = new Player('ski'), r = runById.sylvester; p.respawn(-1250, r); if (mods) p.equip(mods); let top = 0; for (let t = 0; t < 14; t += DT) { p.step(DT, { ...none, fwd: true }); top = Math.max(top, p.speed); } return top; };
  const a = run(), b = run({ speed: 10, turn: 0, pop: 0, hold: 0 }); console.log(`top ${(a * 3.6).toFixed(0)} -> ${(b * 3.6).toFixed(0)} km/h`); assert.ok(b > a * 1.02 && b < a * 1.12);
});
test('levels and pay', () => {
  for (let l = 1; l < 40; l++) { assert.equal(levelOf(xpFor(l)), l); assert.equal(levelOf(xpFor(l + 1) - 1), l); }
  const p = cleanProfile({}); assert.equal(earn(p, { money: 10, xp: 400 }), 2); assert.equal(p.money, 200 + 10 + 100);
  assert.equal(comboPay(1558).money, 104);
  for (const c of courses) { const gold = racePay(c, 'zlato', true).money, plain = racePay(c, '', false).money; assert.ok(gold > 200 && gold < 700 && plain > 15, `${c.id} ${gold} ${plain}`); }
});
test('bad saves are repaired', () => {
  const g = cleanGear({ owned: ['ski-race', 'ski-race', 'x', '__proto__'], gear: { ski: 'ski-race', board: 'ski-race', helmet: 'none', jacket: 'none' }, paint: { 'ski-race': 99 } });
  assert.deepEqual(g.owned, ['ski-race']); assert.deepEqual([g.gear.ski, g.gear.board, g.gear.helmet, g.gear.jacket, g.paint['ski-race']], ['ski-race', 'own', 'none', 'own', 0]);
  const p = cleanProfile({ money: 'puno', xp: -5, hp: NaN, pos: [1, 'x'], stats: null }); assert.deepEqual([p.money, p.xp, p.hp, p.pos], [200, 0, 100, null]);
});
test('a normal run does not wear you out; tricks do, rest brings it back', () => {
  const b = new Body(), p = { mode: 'ground', speed: 15, airborne: false }; for (let t = 0; t < 120; t += 0.1) b.step(0.1, p); assert.equal(b.stamina, 100);
  for (let i = 0; i < 8; i++) { b.spend(3); for (let t = 0; t < 1.6; t += 0.1) b.step(0.1, { mode: 'air', airborne: true, yawRate: 5, flipRate: 0, grab: 1 }); }
  assert.ok(b.stamina < 25 && b.tired > 0); b.eat(FOOD.energija); assert.ok(b.stamina > 75 && b.bonus); for (let t = 0; t < 95; t += 0.1) b.step(0.1, p); assert.equal(b.bonus, null);
});
test('damage: trees hurt most, several falls to faint, gear softens', () => {
  const hurt = (reason, speed, hold, helmet) => new Body().hurt({ reason, speed }, hold, helmet);
  assert.ok(hurt('Udarac u drvo', 25) > hurt('Pretvrd doskok', 25)); assert.ok(hurt('Pretvrd doskok', 25) <= 20); assert.ok(hurt('Udarac u drvo', 60) < 100);
  assert.ok(hurt('Udarac u drvo', 25, 25) < hurt('Udarac u drvo', 25)); assert.ok(hurt('Udarac u drvo', 25, 0, false) > hurt('Udarac u drvo', 25));
});
test('doors: free to stand on, not mixed up with lifts or races', () => {
  assert.equal(stops.filter((s) => s.kind === 'shop').length, 7); assert.ok(stops.length > 12);
  for (const s of stops) { assert.ok(!contact(s.x, getTerrainHeight(s.x, s.z), s.z, 0.35), s.name); assert.equal(stopAt(s.x, s.z), s); assert.ok(!courseAt(s.x, s.z) && !canBoard(s.x, s.z), s.name); }
  for (const c of courses) assert.ok(!stopAt(c.marker.x, c.marker.z)); assert.ok(lifts.length);
});
test('accounts: guest progress moves in, passwords are checked, saves travel', async () => {
  const st = new Store(), ses = new Store(), A = new Accounts(st, ses);
  assert.equal(A.current, null); st.setItem('skigame.profile', JSON.stringify({ nick: 'Snježni', style: 'board', look: { build: 'big' } })); st.setItem('skigame.records', JSON.stringify({ mine: { times: { erta: 40 }, combo: 900 }, points: 900, others: [] }));
  await assert.rejects(A.register('I', 'abcd'), /Ime/); await assert.rejects(A.register('Iva', 'abc'), /Lozinka/);
  await A.register('Iva', 'proba-lozinka'); assert.equal(A.current, 'Iva'); assert.equal(st.getItem('skigame.profile'), null);
  const s = A.store(), p = cleanProfile(s.load()), r = new Records(s.records); assert.deepEqual([p.nick, p.style, p.look.build, r.mine.times.erta], ['Snježni', 'board', 'big', 40]);
  p.money = 777; p.pin = 'tajni-pin'; s.save(p); r.combo(5000); s.save(p); assert.equal(A.store().load().records.mine.combo, 5000);
  assert.ok(![...st.m.values()].join().includes('proba-lozinka'));
  await assert.rejects(A.register('iva', 'nesto'), /zauzeto/); A.logout(); assert.equal(A.current, null);
  await assert.rejects(A.login('Iva', 'krivo'), /Krivo/); await assert.rejects(A.login('Nitko', 'krivo'), /Krivo/); await A.login('IVA', 'proba-lozinka'); assert.equal(A.current, 'Iva');
  const file = A.export('Iva'); assert.ok(!file.includes('tajni-pin'));
  const B = new Accounts(new Store(), new Store()), { account, here } = B.inspect(file); assert.equal(here, null); B.write(account); await B.login('Iva', 'proba-lozinka');
  assert.equal(B.store().load().money, 777); assert.equal(B.store().load().records.mine.combo, 5000); assert.ok(B.inspect(file).here); assert.deepEqual(B.names(), ['Iva']);
  const C = new Accounts(new Store(), new Store()); await C.register('Iva', 'druga'); assert.throws(() => C.inspect(file), /drugi račun/);
  for (const bad of ['', '{}', '[]', JSON.stringify({ ...JSON.parse(file), auth: { salt: 'x' } }), JSON.stringify({ ...JSON.parse(file), auth: { ...JSON.parse(file).auth, rounds: 1e12 } })]) assert.throws(() => C.inspect(bad), /spremljena/);
});
