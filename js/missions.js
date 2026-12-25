// Jobs from people on the mountains: rakija that must arrive whole, a tipsy tourist who must get home, and a local rival on every mountain.
// Rules only: who stands where, what counts, what it pays. missionview.js draws the extras, the crowd draws the people.
import { WORLD, areas, areaById, runById, clamp, contact, featureAt, getTerrainHeight, mulberry32, surfaceHeight, surfaceNormal } from './world.js';
import { stops, seats, hangouts, tables } from './places.js';
import { stands } from './craft.js';
import { helps } from './firstaid.js';
import { lifts } from './lifts.js';
import { courseById, courses } from './races.js';
import { massCourses } from './mass.js';
import { Npc, seeded } from './crowd.js';
import { Player, wrapAngle } from './physics.js';
import { Rider } from './rider.js';
import { randomLook } from './profile.js';
import { findRoute } from './route.js';
import { byId } from './catalog.js';
import { STEPS } from './missionsave.js';

export const BOTTLES = 6, TALK = 3.8;
const LOST = 120, PATIENCE = 30, HELP = 150, MOST = 3; // metres and seconds until the tourist is gone; metres and heads that count as help
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** Everybody with work. hut: whose rakija it is; run, v: where the tourist stands; course, item: the rival's race and what he loses in the end. */
const PEOPLE = {
  kronplatz: { rakija: ['Gazda Luis', 'HERZLALM', { sex: 'man', beard: 'mustache' }], turist: ['Nigel', 'panorama', -700], rival: ['Marco Turbo', 'erta', 'goggles-marco', { sex: 'man', jacket: 0xd8202f, lid: 0xd8202f }] },
  jahorina: { rakija: ['Tetka Stana', 'RAJSKA VRATA', { sex: 'woman', hair: 'bun' }], turist: ['Sven', 'poljice', -640], rival: ['Brzi Dragan', 'olimpik', 'jacket-dragan', { sex: 'man', beard: 'full', jacket: 0x15161c, lid: 0xffd21f }] },
  krvavec: { rakija: ['Teta Micka', 'KRIŠKA PLANINA', { sex: 'woman', hair: 'plait' }], turist: ['Gianni', 'gospinca', -700], rival: ['Luka Raketa', 'gospinca', 'helmet-luka', { sex: 'man', jacket: 0x18a957, lid: 0xf4f4f4 }] },
  vogel: { rakija: ['Stric Jože', 'ORLOVE GLAVE', { sex: 'man', beard: 'long' }], turist: ['Pierre', 'graben', -560], rival: ['Ledeni Matjaž', 'graben', 'pants-matjaz', { sex: 'man', beard: 'goatee', jacket: 0x7fdcff, lid: 0xf4f4f4 }] },
  nassfeld: { rakija: ['Hansi', 'KOFELALM', { sex: 'man', beard: 'full' }], turist: ['Wolfgang', 'carnia', -820], rival: ['Kaiser Franz', 'trogkofel', 'gloves-franz', { sex: 'man', beard: 'mustache', jacket: 0xffd21f, lid: 0x15161c }] },
  sillian: { rakija: ['Oma Resi', 'GADEIN', { sex: 'woman', hair: 'bun' }], turist: ['Olga', 'talabfahrt', -640, { sex: 'woman', hair: 'pony' }], rival: ['Tiroler Toni', 'gipfel', 'pack-toni', { sex: 'man', jacket: 0xff7a1a, lid: 0xff7a1a }] },
};
export const LINES = {
  rakija: ['Šest boca domaće, a moj konj je opet pijan. Odnesi ih ti, ali nemoj mi pasti!', 'Tamo već sat vremena sjede na suho. To je hitan slučaj, razumiješ?', 'Prošli dostavljač ih je popio usput. Ti mi djeluješ pošteno. Otprilike.', 'Lijek za sve: za grlo, za koljeno i za punicu. Samo pazi na grbe!'],
  turist: ['Ja s-skijam odlično… hik! Samo mi netko stalno miče stazu. Vodi me dolje!', 'Popio sam samo jednu. Jednu od svake. Znaš li gdje mi je hotel?', 'Moja grupa je otišla prije… hik!… dva dana. Idemo li mi dolje ili gore?', 'Vidim dva tebe. Slijedit ću onog u sredini!'],
  rival: ['Ti? Na mojoj stazi? Haha! Dođi, pokazat ću ti kako izgledaju moja leđa.', 'Prošli put me smetalo sunce. I vjetar. I ti. Ajmo opet!', 'Dobro, sad vozim ozbiljno. Ako me i sad pobijediš, moja najdraža stvar je tvoja.', 'Opet ti… Ajde, jednu za dušu. Ovo ostaje među nama.'],
};
const CHAT = {
  walk: ['Hik!', 'Jesmo li stigli?', 'Ova staza se ljulja!', 'Volim te, brate!', 'Gdje su mi štapovi? Aha, tu.', 'Pjevaj sa mnom!'], astray: ['Oooo, zec!', 'Tamo je birtija!', 'Prečac! Hik!', 'Miriše mi kobasica!'],
  wait: ['Čekaj meee!', 'Nisam ja planinska koza!', 'Hej, polako!'], fall: ['Tko je ugasio svjetlo?', 'Namjerno sam!', 'Snijeg je tako mekan…'], come: ['Evo me, evo me!', 'Idem, šefe!'], thanks: ['Ti si najbolji čovjek na svijetu! Hik!'],
};
const pick = (list) => list[Math.floor(Math.random() * list.length)];

// ---- Where they stand: on free ground, away from everything else that E does something with
const doors = [...stops, ...stands, ...helps, ...lifts.flatMap((l) => [l.load, ...(l.back ? [l.back.load] : [])]), ...[...courses, ...massCourses].map((c) => c.marker)];
const others = [...seats, ...hangouts, ...tables].filter((o) => Number.isFinite(o.x)), taken = [];
function place(x, z, yaw, near = 5.8) {
  let best = null;
  for (let r = 0; r < 26 && !best; r += 1.5) for (let i = 0; i < (r ? 14 : 1); i++) {
    const a = yaw + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.46, q = { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r };
    if (doors.some((o) => flat(o, q) < near) || others.some((o) => flat(o, q) < 1.7) || taken.some((o) => flat(o, q) < 8) || featureAt(q.x, q.z) || contact(q.x, surfaceHeight(q.x, q.z) + 0.4, q.z, 1.1)) continue;
    best = q; break;
  }
  if (!best) return null;
  taken.push(best); return { ...best, y: getTerrainHeight(best.x, best.z) };
}
/** The door in the valley of a mountain where tourists live. */
export const homeOf = (area) => stops.filter((s) => s.kind === 'food' && area.v(s.x, s.z) > area.finish - 20 && Math.abs(area.v(s.x, s.z) - area.finish) < 260).reduce((a, b) => (!a || Math.abs(area.u(b.x, b.z)) < Math.abs(area.u(a.x, a.z)) ? b : a), null);
export const givers = [];
for (const area of areas) {
  const who = PEOPLE[area.id], add = (kind, at, yaw, more) => { if (at) givers.push({ n: givers.length, id: `${kind}-${area.id}`, kind, area: area.id, name: who[kind][0], ...at, yaw, ...more }); };
  const hut = stops.find((s) => s.name === who.rakija[1]); add('rakija', place(hut.x + Math.cos(hut.yaw) * 6, hut.z - Math.sin(hut.yaw) * 6, hut.yaw), hut.yaw, { hut, look: who.rakija[2] });
  const [, run, v, look] = who.turist, s = runById[run].at(v, 0.72); add('turist', place(s.x, s.z, s.yaw), s.yaw - 1.2, { run, look, home: homeOf(area) });
  const c = courseById[who.rival[1]], m = c.marker; add('rival', place(m.x + Math.cos(m.yaw) * 7, m.z - Math.sin(m.yaw) * 7, m.yaw, 6.2), m.yaw + 2.4, { course: c.id, item: who.rival[2], look: who.rival[3] });
}
export const rivals = givers.filter((g) => g.kind === 'rival');

// ---- Pay and pace
/** left: bottles still whole; spare: part of the time left over, below 0 when late */
export function rakijaPay(time, left, spare) { const money = Math.round((60 + time * 0.95) * (left / BOTTLES) * (spare < 0 ? 0.5 : left === BOTTLES && spare > 0.25 ? 1.3 : 1)); return { money, xp: Math.round(money * 0.9) + 10 }; }
export function turistPay(metres, falls) { const money = Math.round((90 + Math.min(metres, 4000) * 0.07) * clamp(1.1 - falls * 0.05, 0.6, 1)); return { money, xp: Math.round(money * 0.9) + 15 }; }
export const rivalPay = (step) => { const money = [160, 280, 450, 120][step]; return { money, xp: Math.round(money * 0.8) }; };
/** Seconds the rival needs: near bronze, near silver, just under gold. */
export const rivalTime = (course, step) => course.medals[[2, 1, 0, 0][step]] * [0.93, 0.97, 1.01, 0.985][step];
/** Seconds allowed for a delivery of `time` seconds. */
export const allowed = (time) => Math.round(35 + time * 1.45);
/** A pub to deliver to, mostly on the same mountain: { stop, time }. */
export function target(giver, from = giver, rnd = Math.random) {
  const pubs = stops.filter((s) => s.kind === 'food' && flat(s, giver.hut) > 1), here = pubs.filter((s) => areas.find((a) => a.id === giver.area) === areaOf(s)), far = pubs.filter((s) => !here.includes(s) && flat(s, giver) < 3300), wide = rnd() < 0.2 && far.length; let best = null;
  for (let i = 0; i < 6; i++) { const l = wide && i < 2 ? far : here, stop = l[Math.floor(rnd() * l.length)], { time } = findRoute(from, stop), miss = Math.max(0, 45 - time, time - (wide ? 420 : 260)); if (!best || miss < best.miss) best = { stop, time, miss }; if (!miss) break; }
  return best;
}
const areaOf = (s) => areas.reduce((a, b) => (gap(a, s) <= gap(b, s) ? a : b)), gap = (a, s) => { const v = a.v(s.x, s.z), u = a.u(s.x, s.z); return Math.max(0, a.V[0] - 100 - v, v - a.finish - 260) + Math.max(0, Math.abs(u) - 950); };

// ---- People
/** Somebody who stands and waits. */
class Person {
  constructor(seed, look, x, z, yaw, gear = false) {
    this.p = new Player('ski'); this.p.onFoot = !gear; this.p.placeAt(x, z); this.p.yaw = yaw; this.noGear = !gear; this.soft = true; this.scale = 1; this.bubble = null;
    this.rider = new Rider(); this.rider.dress('ski', { ...randomLook(mulberry32(seed)), pack: 'none', ...look });
  }
  get down() { return false; }
  update() { this.p.prev.copy(this.p.pos); }
}
const lookOf = (g) => ({ mouth: { rakija: 'smile', turist: 'tongue', rival: 'grin' }[g.kind], ...{ rakija: { head: 'beanie', neck: 'scarf', hairColor: 0xc9ccd4, goggles: null }, turist: { head: 'ears', neck: 'scarf', pattern: 'checker', pantsStyle: 'baggy' }, rival: { head: 'visor', pattern: 'chevron', glasses: 'goggles', neck: 'none' } }[g.kind], ...g.look });

/** The tourist: follows whoever leads, in his own way. */
export class Tourist extends Npc {
  constructor(g) {
    super('tourist'); this.rider.dress('ski', { ...randomLook(mulberry32(g.n * 131 + 7)), pack: 'none', ...lookOf(g) }); this.soft = true; this.scale = 1;
    this.p.placeAt(g.x, g.z); this.p.yaw = runById[g.run].yaw(areaById[g.area].v(g.x, g.z)); this.crumbs = [{ x: g.x, z: g.z }]; this.i = 0; this.falls = 0; this.astray = 0; this.next = 8; this.turn = 0; this.called = 0; this.still = 0; this.idle = 0; this.word = 4; this.rising = 0; this.g = g; this.kind = { ...this.kind, say: CHAT.fall };
  }
  say(list) { this.bubble = { text: pick(list), t: 2.8 }; this.word = 7 + Math.random() * 8; }
  /** Somebody shouts for him. */
  call() { this.called = 7; this.astray = 0; this.say(CHAT.come); }
  think(dt, crowd, player) {
    const { p } = this, input = { steer: 0, fwd: false, back: false, jump: false }, me = player.pos;
    const last = this.crumbs.at(-1); if (Math.hypot(me.x - last.x, me.z - last.z) > 2.5) { this.crumbs.push({ x: me.x, z: me.z }); if (this.crumbs.length > 500) { this.crumbs.shift(); this.i = Math.max(0, this.i - 1); } }
    if ((this.rising = Math.max(0, this.rising - dt)) > 0) { input.back = true; return input; }
    // The closest of the next few marks, then one a little further on.
    let near = Infinity; for (let i = this.i; i < Math.min(this.crumbs.length, this.i + 14); i++) { const d = flat(this.crumbs[i], p.pos); if (d < near) { near = d; this.i = i; } }
    const d = flat(me, p.pos), lead = this.crumbs[Math.min(this.crumbs.length - 1, this.i + 2 + Math.floor(p.speed * 0.32))], up = me.y - p.pos.y;
    this.called = Math.max(0, this.called - dt); this.astray = Math.max(0, this.astray - dt); if ((this.word -= dt) < 0) this.say(d > 45 ? CHAT.wait : CHAT.walk);
    if (!this.called && !this.astray && d > 9 && (this.next -= dt) < 0) { this.next = 10 + Math.random() * 9; this.astray = 2.2 + Math.random() * 1.8; this.turn = Math.random() < 0.5 ? -1 : 1; this.say(CHAT.astray); }
    if (d < 5.5 || (up > 2.5 && d < 60 && flat(lead, p.pos) < 4)) { input.back = true; this.still = 0; return input; }
    const yaw = Math.atan2(lead.x - p.pos.x, lead.z - p.pos.z) + (this.astray ? this.turn * 0.75 : Math.sin(this.t = (this.t || 0) + dt * 1.7) * 0.3 * (this.called ? 0.3 : 1)), err = wrapAngle(yaw - p.yaw);
    if (p.mode === 'air') return input;
    const want = clamp(player.speed * 0.9 + (d - 9) * 0.35, 3.5, this.called ? 17 : 14); input.steer = clamp(err * 2.4, -1, 1);
    if (p.speed > want * 1.1) input.back = true; else if (p.speed < Math.min(want, 6)) input.fwd = true;
    if (Math.random() < dt * 0.014 * clamp(p.speed / 9, 0, 1.5)) p.crash('');
    return input;
  }
  update(dt, crowd, player, near) {
    const was = this.down, { p } = this;
    // Out of sight the body was not kept up to date, so it cannot tumble from where it is.
    super.update(dt, crowd, player, near && this.rider.joints.pelvis.distanceTo(p.pos) < 3); if (this.down && !was) this.falls++; if (was && !this.down) this.rising = 0.9;
    if (this.down || flat(player.pos, p.pos) < 9) { this.idle = 0; return; }
    // Caught behind something: on again from where the leader went.
    this.idle = p.speed < 0.7 ? this.idle + dt : 0; if (this.idle < 5) return;
    this.idle = 0; this.i = Math.min(this.crumbs.length - 1, this.i + 3); const c = this.crumbs[this.i], n = this.crumbs[Math.min(this.crumbs.length - 1, this.i + 1)]; p.placeAt(c.x, c.z); p.yaw = n === c ? Math.atan2(player.pos.x - c.x, player.pos.z - c.z) : Math.atan2(n.x - c.x, n.z - c.z); p.vel.set(Math.sin(p.yaw) * 3, 0, Math.cos(p.yaw) * 3);
  }
}
/** Somebody else's tourist, from what their computer tells. */
class Told extends Tourist {
  hear(m) { this.to = m; if (flat(m, this.p.pos) > 30) this.p.placeAt(m.x, m.z); }
  update(dt) {
    const { p, to } = this; p.prev.copy(p.pos); if (!to) return; const k = 1 - Math.exp(-4 * dt); to.x += Math.sin(to.y) * to.v * dt; to.z += Math.cos(to.y) * to.v * dt;
    p.pos.x += (to.x - p.pos.x) * k; p.pos.z += (to.z - p.pos.z) * k; p.pos.y = surfaceHeight(p.pos.x, p.pos.z); p.yaw += wrapAngle(to.y - p.yaw) * k; p.mode = 'ground'; p.vel.set(Math.sin(to.y) * to.v, 0, Math.cos(to.y) * to.v); surfaceNormal(p.pos.x, p.pos.z, p.normal); p.up.copy(p.normal);
    if ((this.word -= dt) < 0) this.say(CHAT.walk);
  }
}

/** The rival on his course. His time is known, so everyone in the race sees the same. The crowd draws him like a pack of one. */
export class RivalShow {
  constructor(g, step, course) {
    this.g = g; this.course = course; this.T = rivalTime(course, step); this.t = -1; const n = seeded(g.n + 40, () => new Npc('racer')); n.rider.dress('ski', { ...randomLook(mulberry32(g.n * 131 + 7)), pack: 'none', ...lookOf(g) }); n.soft = true; n.scale = 1; this.bots = [n];
    const { run, z0, gates } = course, { area } = run; this.way = [{ v: z0, u: 0 }, ...gates.map((q) => ({ v: q.v, u: (area.u(q.x, q.z) - run.x(q.v)) * (q.last ? 1 : 0.82) }))]; this.L = gates.at(-1).v - z0;
  }
  collide() { return false; }
  /** Part of the course done after t seconds: quick off the line, then steady. */
  part(t) { const x = Math.max(0, t) / this.T, a = 3 / this.T, f = (y) => y - a * (1 - Math.exp(-y / a)); return f(x) / f(1); }
  at(part) {
    const v = this.course.z0 + this.L * part, { run } = this.course, w = this.way; let i = 0; while (i < w.length - 2 && w[i + 1].v < v) i++;
    const k = clamp((v - w[i].v) / (w[i + 1].v - w[i].v), 0, 1), u = w[i].u + (w[i + 1].u - w[i].u) * (0.5 - 0.5 * Math.cos(Math.PI * k)); return run.area.toWorld(run.x(v) + u, v);
  }
  step(dt) {
    const [b] = this.bots, { p } = b, t = this.t, out = Math.max(0, t - this.T), part = t < 0 ? 0 : t < this.T ? this.part(t) : 1 + (Math.min(out, 3) * 9 * (1 - Math.min(out, 3) / 6)) / this.L, q = this.at(part); if (t < 0) { const y = this.course.run.yaw(this.course.z0); q.x += Math.cos(y) * 2.6; q.z -= Math.sin(y) * 2.6; } else if (t < 3) { const y = this.course.run.yaw(this.course.z0); q.x += Math.cos(y) * 2.6 * (1 - t / 3); q.z -= Math.sin(y) * 2.6 * (1 - t / 3); }
    // Over an edge he flies until the snow comes up again.
    const ground = surfaceHeight(q.x, q.z), fly = p.pos.y + (b.vy = (b.vy || 0) - 12 * dt) * dt, air = fly > ground + 0.02 && Math.hypot(q.x - p.pos.x, q.z - p.pos.z) < 5; if (!air) b.vy = clamp((ground - p.pos.y) / dt, -30, 5);
    p.prev.copy(p.pos); p.pos.set(q.x, air ? fly : ground, q.z); if (p.prev.distanceTo(p.pos) > 5) p.prev.copy(p.pos);
    p.vel.copy(p.pos).sub(p.prev).divideScalar(dt); const yaw = p.vel.length() > 1 ? Math.atan2(p.vel.x, p.vel.z) : this.course.run.yaw(this.course.z0), turn = wrapAngle(yaw - (b.heading ?? yaw)); b.heading = (b.heading ?? yaw) + turn * Math.min(1, dt * 8);
    p.yaw = b.heading; p.yawRate = clamp(turn * 6, -1.5, 1.5); p.skid = Math.min(1, Math.abs(p.yawRate)); p.mode = air && fly > ground + 0.25 ? 'air' : 'ground'; p.airTime = p.mode === 'air' ? p.airTime + dt : 0; p.tuck = Math.abs(p.yawRate) < 0.35 && t > 3 && t < this.T; surfaceNormal(q.x, q.z, p.normal); p.up.copy(p.normal);
  }
}

export class Missions {
  /** ctx: { player, guide, net, profile, now(), busy(), craft(), boost(), gain(pay), save(), message(big, small, kind), say(text), sound(v, f), race(giver, step), near() -> friends [{ id, pos }], won(item) } */
  constructor(ctx) {
    Object.assign(this, ctx); this.job = null; this.invite = null; this.told = 0; this.cool = 0; this.line = {};
    this.standing = givers.map((g) => new Person(g.n * 131 + 7, lookOf(g), g.x, g.z, g.yaw, g.kind !== 'rakija')); this.people = [...this.standing];
  }
  get done() { return this.profile.missions; }
  stepOf(g) { return this.done.rivals[g.area]; }
  /** Whoever you can talk to right now. */
  get giver() { const p = this.player; if (this.job || p.speed > 6 || p.inside || this.craft() || this.busy() || p.mode === 'crash' || p.mode === 'lift') return null; return givers.find((g) => flat(g, p.pos) < TALK) || null; }
  /** What they say, the same until you come back. */
  words(g) { const l = LINES[g.kind]; return g.kind === 'rival' ? l[this.stepOf(g)] : l[(this.done[g.kind] + g.n) % l.length]; }
  /** What it is about, in one line. */
  terms(g) { return g.kind === 'rakija' ? `${BOTTLES} boca do druge birtije, na vrijeme. Pad razbije dvije, tvrd doskok jednu. Bez vozila i bez prečaca.` : g.kind === 'turist' ? `Dovedi ga do: ${g.home.name}. Vozi polako, čekaj ga i dozivaj.` : `Utrka ${courseById[g.course].name}. ${this.stepOf(g) < STEPS ? `Pobjede: ${this.stepOf(g)} / ${STEPS}. Za treću dobivaš: ${byId[g.item].name}` : 'Već si ga pobijedio, ovo je za čast.'}`; }

  accept(g) {
    if (this.job || this.busy()) return;
    const step = g.kind === 'rival' ? this.stepOf(g) : 0; if (g.kind === 'rival') { this.race(g, step); return; }
    if (g.kind === 'rakija') { const { stop, time } = target(g, this.player.pos); this.job = { kind: 'rakija', g, goal: { x: stop.x, z: stop.z, name: stop.name }, time, all: allowed(time), left: allowed(time), bottles: BOTTLES }; const s = Math.cos(stop.yaw), c = Math.sin(stop.yaw), at = place(stop.x + s * 4, stop.z - c * 4, stop.yaw, 3.4); if (at) { taken.pop(); this.host = new Person(Math.floor(stop.x) + 9000, { head: 'beanie', mouth: 'grin' }, at.x, at.z, stop.yaw); this.people.push(this.host); } this.message('DOSTAVA RAKIJE', `do: ${stop.name} · ${clock(this.job.left)}`, 'good'); }
    else { const t = new Tourist(g); this.people = this.people.filter((o) => o !== this.standing[g.n]); this.people.push(t); this.job = { kind: 'turist', g, t, goal: { x: g.home.x, z: g.home.z, name: g.home.name }, metres: findRoute(g, g.home).points.reduce((s, p, i, l) => s + (i ? flat(p, l[i - 1]) : 0), 0), away: 0 }; t.say(CHAT.come); this.message('PIJANI TURIST', `vodi ga do: ${g.home.name}`, 'good'); }
    this.job.crew = new Set(); this.last = { x: this.player.pos.x, z: this.player.pos.z }; this.guide.set({ ...this.job.goal, mission: true }); this.sound(0.6, 820);
    this.net.tell({ k: 'mi', g: g.n, x: Math.round(this.job.goal.x), z: Math.round(this.job.goal.z) });
  }
  end(ok = false) {
    const { job } = this; if (!job) return; this.job = null; if (this.guide.goal?.mission) this.guide.set(null);
    if (job.t) { this.people = this.people.filter((o) => o !== job.t); if (job.g && !this.people.includes(this.standing[job.g.n])) this.people.push(this.standing[job.g.n]); }
    if (this.host) { const h = this.host; this.host = null; if (ok) h.gone = 12; else this.people = this.people.filter((o) => o !== h); }
    if (job.kind === 'help') this.net.tell({ k: 'ml' }, job.boss); else for (const id of job.crew) this.net.tell({ k: 'me', ok: ok ? 1 : 0 }, { id });
  }
  fail(big, why) { if (!this.job) return; this.end(); this.message(big, why, 'bad'); this.sound(0.6, 220); }
  quit() { this.fail(this.job?.kind === 'help' ? 'NE POMAŽEŠ VIŠE' : 'POSAO PREKINUT', 'uvijek možeš uzeti novi'); }
  finish(pay, big, small) {
    const { job } = this, help = this.near().filter((f) => job.crew.has(f.id) && flat(f.pos, this.player.pos) < HELP).slice(0, MOST).length;
    pay.money = Math.round(pay.money * (1 + help * 0.2) * this.boost()); this.done[job.kind]++; this.end(true); this.gain(pay);
    this.message(big, `${small}${help ? ` · ekipa +${help * 20} %` : ''} · +${pay.money} €`, 'good'); this.sound(0.9, 1050);
  }

  // ---- What happens on the way
  break(n) {
    const { job } = this; if (job?.kind !== 'rakija') return; job.bottles = Math.max(0, job.bottles - n); this.sound(0.8, 3200); this.shards?.(n);
    if (!job.bottles) this.fail('SVE RAZBIJENO', 'rakija je otišla u snijeg, sad su pijane krtice'); else this.message('KVRC!', `ostalo boca: ${job.bottles}`, 'warn');
  }
  /** hard: 0..1, how hard you came down */
  land(hard) { if (hard > 0.62) this.break(1); }
  fell() { this.break(2); }
  get canCall() { const j = this.job; return !!j && this.cool <= 0 && !this.player.inside && (j.kind === 'turist' ? flat(j.t.p.pos, this.player.pos) > 12 && !j.t.down : j.kind === 'help' && !!j.t); }
  call() { if (!this.canCall) return; const j = this.job; this.cool = 4; this.sound(0.7, 1500); if (j.kind === 'help') this.net.tell({ k: 'mc' }, j.boss); else j.t.call(); }

  update(dt) {
    this.cool -= dt; const { job, player: p } = this; if (this.invite && (this.invite.left -= dt) < 0) this.invite = null;
    for (const h of this.people) if (h.gone > 0 && (h.gone -= dt) <= 0) { this.people = this.people.filter((o) => o !== h); break; }
    // A word to whoever comes by.
    if (!job) for (const g of givers) { const o = this.standing[g.n], d = flat(g, p.pos); if (d > 25) this.line[g.n] = 0; else if (d < 14 && !this.line[g.n] && !this.busy()) { this.line[g.n] = 1; o.bubble = { text: { rakija: 'Psst! Trebam dostavljača!', turist: 'Hej ti! Hik! Gdje je dolje?', rival: 'Usudiš li se?' }[g.kind], t: 4 }; } }
    if (!job) return;
    if (this.busy()) { this.fail('POSAO PREKINUT', 'ne možeš dvije stvari odjednom'); return; }
    const jump = flat(p.pos, this.last), { goal } = job; this.last.x = p.pos.x; this.last.z = p.pos.z;
    if (!this.guide.goal && flat(goal, p.pos) > 40) this.guide.set({ ...goal, mission: true });
    if (job.kind === 'help') { if (job.t && flat(job.goal, p.pos) > 5000) this.quit(); return; }
    if (this.craft()) { this.fail('POSAO PREKINUT', job.kind === 'rakija' ? 'boce ne vole motore' : 'turist se boji vozila'); return; }
    if (job.kind === 'rakija') {
      if (jump > 45) { this.fail('POSAO PREKINUT', 'prečaci se ne računaju'); return; }
      const was = job.left; job.left -= dt; if (was > 0 && job.left <= 0) { this.message('KASNIŠ', 'plaća je sad upola manja', 'warn'); this.sound(0.5, 300); }
      if (job.left < -job.all) { this.fail('PREKASNO', 'u birtiji su prešli na čaj'); return; }
      if (flat(goal, p.pos) < 6 && p.speed < 6 && p.mode !== 'crash') { if (this.host) this.host.bubble = { text: 'Spašeni smo! Živio dostavljač!', t: 5 }; this.finish(rakijaPay(job.time, job.bottles, job.left / job.all), 'ŽIVJELI!', `stiglo boca: ${job.bottles} / ${BOTTLES}`); }
      return;
    }
    const { t } = job, d = flat(t.p.pos, p.pos);
    if (d > LOST) { const was = job.away; job.away += dt; if (was < 2 && job.away >= 2) this.message('TURIST TE NE VIDI', 'vrati se po njega', 'warn'); if (job.away > PATIENCE) { this.fail('IZGUBIO SI TURISTA', 'našla ga je ski pomoć, spava u birtiji'); return; } } else job.away = 0;
    if ((this.told -= dt) < 0 && job.crew.size) { this.told = 0.35; const m = { k: 'mt', x: r1(t.p.pos.x), z: r1(t.p.pos.z), y: r1(wrapAngle(t.p.yaw)), v: r1(t.down ? 0 : t.p.speed) }; for (const id of job.crew) this.net.tell(m, { id }); }
    if (flat(goal, p.pos) < 22 && flat(goal, t.p.pos) < 22 && !t.down) { t.say(CHAT.thanks); this.finish(turistPay(job.metres, t.falls), 'TURIST JE DOMA', t.falls ? `padova: ${t.falls}` : 'bez ijednog pada'); }
  }

  // ---- The rival
  /** Called when a race against him is over for me. */
  raced(g, step, mine, his, real) {
    const won = mine < his, face = this.standing[g.n]; if (!real) { this.message(won ? 'RIVAL JE PAO' : 'RIVAL JE BRŽI', g.name, won ? 'good' : ''); return won; }
    if (!won) { this.say(`${g.name}: Vježbaj, pa se vrati kad narasteš!`); return false; }
    const pay = rivalPay(step); pay.money = Math.round(pay.money * this.boost()); if (step < STEPS && this.stepOf(g) === step) this.done.rivals[g.area]++; this.gain(pay); face.bubble = null;
    this.say(`${g.name}: ${['To je bila sreća!', 'Nemoguće! Kakve ti to skije imaš?', 'Skidam kapu. Evo, zaslužio si.', 'Dobro, dobro, dobar si.'][step]}`);
    this.bulletin(step < STEPS ? `RIVAL ${this.stepOf(g)} / ${STEPS}` : 'OPET SI BRŽI', `${g.name} · +${pay.money} €`); if (step === STEPS - 1) this.won(g.item);
    return true;
  }

  // ---- With friends: mi work is taken, mj I help, ml I left, mt where the tourist is, mc somebody shouts for him, me the end
  hear(p, m) {
    const { job } = this;
    if (m.k === 'mi') { const g = givers[m.g]; if (!g || g.kind === 'rival' || !Number.isFinite(m.x) || !Number.isFinite(m.z) || Math.abs(m.x) > WORLD.halfW || m.z < WORLD.minZ || m.z > WORLD.maxZ || job || this.busy()) return; const goal = stops.find((s) => flat(s, m) < 3); if (goal && flat(g, this.player.pos) < 900) { this.invite = { p, g, goal, left: 25 }; this.sound(0.4, 800); this.say(`${p.nick} ima posao: ${NAMES[g.kind]}. Pomozi za dio plaće.`); } return; }
    if (m.k === 'mj') { if (job?.crew && job.crew.size < 8 && job.kind !== 'help') { job.crew.add(p.id); this.say(`${p.nick} ti pomaže`); } return; }
    if (m.k === 'ml') { job?.crew?.delete(p.id); return; }
    if (m.k === 'mc') { if (job?.kind === 'turist' && job.crew.has(p.id) && this.cool <= 0) { this.cool = 2; job.t.call(); } return; }
    if (job?.kind !== 'help' || job.boss.id !== p.id) return;
    if (m.k === 'mt') { if (![m.x, m.z, m.y, m.v].every(Number.isFinite) || Math.abs(m.x) > WORLD.halfW || m.z < WORLD.minZ || m.z > WORLD.maxZ) return; if (!job.t && job.what === 'turist') { job.t = new Told(job.from); this.people.push(job.t); } job.t?.hear({ x: m.x, z: m.z, y: m.y % 7, v: clamp(m.v, 0, 40) }); return; }
    if (m.k === 'me') {
      const boss = this.near().find((f) => f.id === p.id), close = boss && flat(boss.pos, this.player.pos) < HELP, long = Date.now() - job.since > 20000; this.end();
      if (m.ok === 1 && close && long) { const pay = { money: Math.round(90 * this.boost()), xp: 80 }; this.gain(pay); this.message('EKIPNI POSAO', `${p.nick} dijeli plaću: +${pay.money} €`, 'good'); this.sound(0.8, 1000); } else this.message('POSAO JE GOTOV', m.ok === 1 ? 'bio si predaleko za dio plaće' : 'ovaj put nije uspjelo', '');
    }
  }
  join() {
    const i = this.invite; if (!i || this.job || this.busy()) return; this.invite = null; this.last = { x: this.player.pos.x, z: this.player.pos.z };
    this.job = { kind: 'help', what: i.g.kind, from: i.g, boss: i.p, goal: { x: i.goal.x, z: i.goal.z, name: i.goal.name }, since: Date.now(), t: null }; this.guide.set({ ...this.job.goal, mission: true }); this.net.tell({ k: 'mj' }, i.p); this.message('POMAŽEŠ', `${i.p.nick} · ${NAMES[i.g.kind]}`, 'good');
  }
  gone(id) { if (this.invite?.p.id === id) this.invite = null; if (this.job?.kind === 'help' && this.job.boss.id === id) this.fail('POSAO JE GOTOV', 'igrač je izašao'); else this.job?.crew?.delete(id); }

  // ---- For the screen
  get hint() { const i = this.invite; return i && !this.job ? `G: pomozi, ${i.p.nick} · ${NAMES[i.g.kind]}` : ''; }
  text() {
    const { job } = this; if (!job) return ''; const way = `${job.goal.name} ${Math.round(flat(this.player.pos, job.goal))} m`;
    if (job.kind === 'help') return `POMAŽEŠ · ${job.boss.nick}\n${way}`;
    return job.kind === 'rakija' ? `RAKIJA · boce ${job.bottles} / ${BOTTLES}\n${job.left > 0 ? clock(job.left) : 'kasniš!'} · ${way}` : `TURIST · ${Math.round(flat(this.player.pos, job.t.p.pos))} m iza tebe${job.away > 2 ? ` · čeka još ${Math.max(0, Math.ceil(PATIENCE - job.away))} s` : job.t.down ? ' · pao je!' : job.t.astray ? ' · luta!' : ''}\n${way}`;
  }
  marks() { const { job } = this; return !job ? [] : [{ ...job.goal, event: true }, ...(job.t ? [{ x: job.t.p.pos.x, z: job.t.p.pos.z, name: 'turist' }] : [])]; }
}
export const NAMES = { rakija: 'dostava rakije', turist: 'pijani turist', rival: 'lokalni rival' };
const r1 = (v) => Math.round(v * 10) / 10, clock = (s) => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, '0')}`;
