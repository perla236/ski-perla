// Random events on the mountain. What happens, where and when follows from the shared clock,
// so a whole room gets the same event without anybody being in charge. No rendering here.
import { runById, areaById, PARK, clamp, mulberry32, surfaceHeight } from './world.js';
import { landing } from './craft.js';
import { massCourses } from './mass.js';
import { BEATEN_PAY } from './economy.js';

export const SLOT = 240, LEAD = 45; // seconds from one event to the next, and from the news to the start
/** most: a higher score is better. tiers: what bronze, silver and gold take. */
export const EVENTS = {
  race: { name: 'MASOVNA UTRKA', color: 0xffc531 },
  jam: { name: 'TRIK JAM', time: 90, most: true, tiers: [600, 2000, 5000], color: 0xff4f9a, how: 'najbolji combo dobiva', unit: (s) => `${nice(s)} bodova` },
  speed: { name: 'RADAR', time: 100, most: true, tiers: [80, 105, 125], color: 0x19e0ff, how: 'najbrži prolaz kroz radar', unit: (s) => `${Math.round(s)} km/h` },
  crate: { name: 'PAO JE PAKET', time: 120, hold: true, tiers: [120, 60, 38], color: 0x7dff6b, how: 'tko prvi dođe do paketa', unit: (s) => `${s.toFixed(1)} s` },
  gold: { name: 'ZLATNI SKIJAŠ', time: 60, hold: true, tiers: [60, 32, 20], color: 0xffc531, how: 'dostigni ga i dodirni', unit: (s) => `${s.toFixed(1)} s` },
  torch: { name: 'SPUST S BAKLJAMA', time: 74, most: true, tiers: [40, 70, 90], color: 0xff8a2a, how: 'drži se kolone do dna', unit: (s) => `${Math.round(s)} % spusta` },
  slide: { name: 'LAVINA', time: 58, hold: true, most: true, tiers: [250, 500, 750], color: 0xffffff, how: 'pobjegni joj do cilja', unit: (s) => (s >= SAFE ? 'spašen' : `${Math.round(s)} m`) },
};
/** Torch runs: once a night, just before the fireworks, down into another valley each time. v: where the column sets off. */
export const TORCH_LEAD = 160, PACE = 9, COLUMN = 14, GAP = 4.6;
export const TORCHES = [['kronplatz', 'panorama', -1], ['jahorina', 'partizan', -1], ['krvavec', 'gospinca', 1], ['vogel', 'graben', -1], ['nassfeld', 'leitern', -1], ['sillian', 'gipfel', 1]].map(([area, run, side]) => ({ area, run, side, v: startOf(runById[run], 640) }));
/** The v from which a run is so many metres long, bends included. */
function startOf(run, metres) { let v = run.z1; while (metres > 0) { v--; metres -= Math.hypot(1, run.slopeX(v)); } return v; }
/** The v so many metres further along the run from v0, up or down; in steps of four metres, worked out once. */
const ways = new Map();
function along(run, v0, s) {
  const key = run.id + v0; if (!ways.has(key)) { const go = (n, d) => { const l = [v0]; for (let i = 0; i < n; i++) { let v = l[i]; for (let k = 0; k < 4; k++) v += d / Math.hypot(1, run.slopeX(Math.min(v, run.z1))); l.push(v); } return l; }; ways.set(key, [go(190, 1), go(30, -1)]); }
  const l = ways.get(key)[s < 0 ? 1 : 0], q = Math.min(Math.abs(s) / 4, l.length - 1.001), i = Math.floor(q); return l[i] + (l[i + 1] - l[i]) * (q - i);
}
const nice = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ' ');
const PAY = [25, 90, 160, 260];
export const SAFE = 750; // metres ahead of an avalanche

const at = (id, v, side = 0, metres = 0) => { const p = runById[id].at(v, side, metres); return { x: p.x, z: p.z, yaw: p.yaw }; };
const JAMS = [
  { place: 'SNOWPARK', x: PARK.x, z: 375, r: 320, start: { x: PARK.x + 17, z: 62, yaw: 0 } },
  { place: 'PANORAMA', ...at('panorama', -1030), r: 240, start: at('panorama', -1270) },
  { place: 'ORLOVE GLAVE', ...at('orlove', -520), r: 380, start: at('orlove', -900) },
  { place: 'GOSPINCA', ...at('gospinca', -310), r: 330, start: at('gospinca', -620) },
  { place: 'WATSCHIGER ALM', ...at('familien', -950), r: 380, start: at('familien', -1330) },
  { place: 'THURNTALER', ...at('gipfel', -560), r: 380, start: at('gipfel', -1000) },
];
const TRAPS = [['sylvester', -70, -430], ['rajska', -440, -760], ['zvoh', -720, -960], ['skocine', 280, -40], ['graben', -500, -800], ['ogorjelica2', 270, -20], ['trogkofel', -890, -1220], ['gipfel', 690, 360], ['talabfahrt', 450, 120]];
const CHASES = [['sylvester', -1250], ['graziani', -1200], ['trnovo', -900], ['gospinca', -900], ['orlove', -930], ['skocine', -900], ['krzisce', -900], ['carnia', -1250], ['leitern', -1250], ['talabfahrt', -1000], ['gipfel', -1000]];
const SLIDES = [['sylvester', -390], ['ogorjelica', -880], ['zvoh', -930], ['graben', -780], ['skocine', -670], ['krvavec', -880], ['leitern', -1280], ['talabfahrt', -960]]; // places where a clean run stays ahead of it

/** Kinds in the order they come: every third is a mass race, the rest take turns. */
export function kindAt(n) {
  if (n % 3 === 0) return 'race';
  if (n % 6 === 4) return 'torch'; // the slot that ends just before midnight
  const k = n - Math.floor(n / 3) - 1, bag = Math.floor(k / 5), list = shuffled(bag), before = shuffled(bag - 1).at(-1);
  if (list[0] === before) [list[0], list[1]] = [list[1], list[0]];
  return list[k - bag * 5];
}
function shuffled(bag) { const rnd = mulberry32(bag * 131 + 77), l = ['jam', 'speed', 'crate', 'gold', 'slide']; for (let i = 4; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }

/** Event number n: { n, kind, name, place, begin (news), start, end, spot, from } and what its kind needs. */
export function eventOf(n) {
  const kind = kindAt(n), k = EVENTS[kind], rnd = mulberry32(n * 7907 + 5), pick = (l) => l[Math.floor(rnd() * l.length)], begin = n * SLOT, start = begin + (kind === 'torch' ? TORCH_LEAD : LEAD);
  const e = { n, kind, name: k.name, color: k.color, begin, start, end: start + (k.time || 4) };
  if (kind === 'race') { const course = pick(massCourses); return Object.assign(e, { course, place: course.name, spot: course.marker, from: course.marker }); }
  if (kind === 'jam') { const j = pick(JAMS); return Object.assign(e, { place: j.place, spot: { x: j.x, z: j.z }, r: j.r, from: j.start }); }
  if (kind === 'torch') { const q = TORCHES[Math.floor(n / 6) % TORCHES.length], run = runById[q.run]; return Object.assign(e, { run, place: run.area.name, v: q.v, side: q.side, get from() { return at(q.run, q.v - 6); }, get spot() { return columnAt(e, 0, 0); } }); }
  const [id, v, v0] = pick(kind === 'speed' ? TRAPS : kind === 'slide' ? SLIDES : CHASES), run = runById[id];
  Object.assign(e, { run, place: run.name, v });
  if (kind === 'speed') return Object.assign(e, { spot: { ...at(id, v), half: run.half(v) - 4 }, from: at(id, v0) });
  if (kind === 'crate') { const p = at(id, v + 420 + rnd() * 160, rnd() < 0.5 ? 1 : -1, 14 + rnd() * 22), q = landing(p.x, p.z, { clear: 4, reach: 80 }) || p; return Object.assign(e, { spot: { x: q.x, z: q.z }, from: at(id, v) }); }
  if (kind === 'gold') { e.phase = rnd() * 6; return Object.assign(e, { from: at(id, v), get spot() { return goldAt(e, 0); } }); }
  return Object.assign(e, { from: at(id, v), spot: at(id, v + SAFE) });
}
/** The golden skier t seconds after the start. */
export function goldAt(e, t) {
  const g = 70 + 16 * Math.max(0, t) + (t < 0 ? 0 : 1.5 * Math.min(4, t)), { run } = e, v = Math.min(e.v + g, run.area.finish + 20), w = e.phase + g / 26, p = run.at(v, Math.sin(w) * 0.55), swing = Math.cos(w) * 0.55 * run.half(v) / 26;
  return { x: p.x, z: p.z, yaw: p.yaw + Math.atan(swing), turn: -Math.sin(w), speed: t > 0 ? 18 : 0 };
}
/** Place i in the torch column t seconds after the start: the head is 0. Down in the valley everybody finds a spot of their own. */
export function columnAt(e, t, i) {
  const { run } = e, gone = t <= 0 ? 0 : PACE * (t < 2 ? t * t / 4 : t - 1), end = run.z1 + 9 + (i % 4) * 3.1, raw = along(run, e.v, gone - GAP * i), soft = end - 7, v = raw < soft ? raw : soft + 7 * (1 - Math.exp(-(raw - soft) / 7));
  const k = clamp((raw - soft) / 14, 0, 1), swing = 0.4 * clamp(t / 4, 0, 1) * (1 - k), w = v / 32, side = Math.sin(w) * swing + (((i * 5) % COLUMN) / COLUMN - 0.5) * 0.9 * k, p = run.at(v, side), slow = raw < soft ? 1 : Math.exp(-(raw - soft) / 7);
  return { x: p.x, z: p.z, v, yaw: p.yaw + Math.atan(Math.cos(w) * swing * run.half(v) / 32), turn: -Math.sin(w) * swing, speed: t <= 0 ? 0 : PACE * Math.min(1, t / 2) * slow, done: k };
}
/** How far down from the start line the avalanche has come. */
export const frontAt = (t) => -110 + (t <= 0 ? 0 : t < 15 ? 10 * t + 0.47 * t * t : 255.75 + 24.1 * (t - 15));

const better = (kind, a, b) => b === null || (EVENTS[kind].most ? a > b : a < b);
export function tierOf(kind, s) { const { tiers, most } = EVENTS[kind]; return s === null || (most && s <= 0) ? 0 : tiers.filter((t) => (most ? s >= t : s <= t)).length; }
/** Money and XP: for the result itself, and for every real player beaten. */
export function eventPay(kind, s, beaten = 0) { const money = PAY[tierOf(kind, s)] + Math.min(7, beaten) * BEATEN_PAY; return { money, xp: Math.round(money * 0.8) + 30 }; }

export class Events {
  /** ctx: { player, net, now(), enabled(), free(), place(spot), race(course, at), message(big, small, kind), say(text), gain(pay), nick(), sound(volume, pitch), rumble(0..1), caught(), scored() } */
  constructor(ctx) { Object.assign(this, ctx); this.now1 = null; this.joined = false; this.held = false; this.score = null; this.results = new Map(); this.sent = 0; this.told = null; this.paid = true; this.lamp = 0; this.wait = 0; this.old = null; }
  get event() { return this.now1; }
  get left() { return this.now1.start - this.now(); }
  get live() { const e = this.now1, t = this.now(); return !!e && t >= e.start && t < e.end; }
  /** Waiting on the start line. */
  get holding() { return this.held && !!this.now1 && this.now() < this.now1.start; }
  /** With a lit torch in hand: at the start and as long as one stays with the column. */
  get lit() { const e = this.known, p = this.player; if (e?.kind !== 'torch' || this.now() > e.start + 90 || p.inside || p.craft || ['crash', 'lift', 'drive'].includes(p.mode)) return false; const t = this.now() - e.start, v = e.run.v(p.pos.x, p.pos.z), a = columnAt(e, t, 0).v, w = Math.abs(e.run.area.u(p.pos.x, p.pos.z) - e.run.x(Math.min(v, e.run.z1))); return v < a + 24 && v > columnAt(e, t, COLUMN).v - 26 && w < e.run.half(Math.min(v, e.run.z1)) + 10; }
  get known() { return this.now1 && this.enabled() ? this.now1 : null; }

  update(dt) {
    const t = this.now(), n = Math.floor(t / SLOT);
    if (this.now1?.n !== n) { this.finish(); this.now1 = eventOf(n); this.joined = this.held = false; this.score = null; this.told = null; this.results.clear(); this.paid = false; this.lamp = 0; this.fresh = true; this.sent = 0; this.with = 0; }
    const e = this.now1, p = this.player;
    if (!this.enabled()) return;
    if (this.fresh && this.free() && t < (e.kind === 'race' ? e.start - 5 : e.end - 15)) { this.fresh = false; this.offer = 8; const tap = this.touch?.(); this.message(e.name, tap ? e.place : `${e.place} · G i tamo si`, 'good'); this.say(`Događaj: ${e.name}, ${e.place}. ${tap ? 'Gumb' : 'G'} vodi na start.`); this.sound(0.5, 740); }
    this.offer = Math.max(0, (this.offer || 0) - dt);
    if (t >= e.end) { this.finish(); return; }
    if (e.kind === 'torch' && this.lit && t < e.start) this.joined = true;
    if (this.held || (e.kind === 'torch' && this.joined && t < e.start + 1 && this.lamp >= 0)) {
      const left = Math.ceil(e.start - t);
      if (left > 0 && left <= 3 && left !== this.lamp) { this.lamp = left; this.message(String(left), e.name); this.sound(0.5, 500); }
      if (left <= 0) { this.held = false; this.lamp = -1; this.message('KRENI!', EVENTS[e.kind].how, 'good'); this.sound(0.9, 1000); }
    }
    if (t < e.start || e.kind === 'race' || !this.free()) return;
    const far = Math.hypot(p.pos.x - e.spot.x, p.pos.z - e.spot.z);
    if (e.kind === 'torch') { if (this.lit) { this.with = (this.with || 0) + dt; this.add(Math.min(100, (100 * this.with) / (e.end - e.start - 1))); } }
    else if (e.kind === 'jam') { this.inside = far < e.r; if (this.inside) this.joined = true; }
    else if (e.kind === 'speed') {
      const g = e.spot, s = (p.pos.x - g.x) * Math.sin(g.yaw) + (p.pos.z - g.z) * Math.cos(g.yaw), w = (p.pos.x - g.x) * Math.cos(g.yaw) - (p.pos.z - g.z) * Math.sin(g.yaw);
      if (this.before < 0 && s >= 0 && s < 12 && Math.abs(w) < g.half + 1 && !p.craft) { const v = p.speed * 3.6, best = better('speed', v, this.score); this.last = v; this.add(v); this.message(`${Math.round(v)} KM/H`, best ? 'tvoj najbolji prolaz' : `najbolje: ${Math.round(this.score)} km/h`, best ? 'good' : ''); this.sound(0.6, 900); }
      this.before = s;
    } else if (e.kind === 'crate') { if (this.score === null && far < 3.2 && Math.abs(p.pos.y - surfaceHeight(p.pos.x, p.pos.z)) < 3 && t > e.start + 8) { this.add(t - e.start); this.message('PAKET JE TVOJ', EVENTS.crate.unit(this.score), 'good'); this.sound(0.8, 900); } }
    else if (e.kind === 'gold') { const g = goldAt(e, t - e.start); if (this.score === null && !p.craft && p.mode !== 'crash' && Math.hypot(p.pos.x - g.x, p.pos.z - g.z) < 2.6) { this.add(t - e.start); this.message('UHVATIO SI GA!', EVENTS.gold.unit(this.score), 'good'); this.sound(0.9, 1100); } }
    else if (this.joined && !this.out) {
      const d = e.run.v(p.pos.x, p.pos.z) - e.v, front = frontAt(t - e.start);
      if (d >= SAFE) { this.out = true; this.add(SAFE + 1); this.message('POBJEGAO SI!', 'lavina ostaje iza tebe', 'good'); this.sound(0.9, 1100); }
      else if ((this.roar = (this.roar || 0) - dt) < 0 && d - front < 130) { this.roar = 0.28; this.rumble(1 - Math.max(0, d - front) / 130); }
      if (!this.out && front > d + 1) { this.out = true; this.add(Math.max(1, d)); this.caught(); }
    }
    if (this.score !== this.told && (this.wait -= dt) < 0) { this.told = this.score; this.wait = 1; this.net.tell({ k: 'ev', n: e.n, s: Math.round(this.score * 100) / 100 }); }
  }
  add(s) { this.joined = true; if (better(this.now1.kind, s, this.score)) this.score = s; }
  /** A combo was landed. */
  combo(points) { if (this.enabled() && this.live && this.now1.kind === 'jam' && this.inside && this.free()) { if (better('jam', points, this.score)) this.sound(0.6, 1000); this.add(points); } }
  /** Result of another player; nonsense is dropped. */
  hear(peer, m) { const e = this.now1; if (e && m.n === e.n && Number.isFinite(m.s) && m.s > 0 && m.s < 5e6 && (EVENTS[e.kind].most || m.s < EVENTS[e.kind].time) && !(e.kind === 'speed' && m.s > 230) && !(e.kind === 'torch' && m.s > 100)) this.results.set(peer.id, [peer.nick, m.s]); }

  /** Why G does nothing now, or ''. */
  get closed() { const e = this.known; if (!e || this.paid) return 'nema događaja'; const t = this.now(); return e.kind === 'race' ? (t > e.start - 1.5 ? 'već su krenuli' : '') : (e.hold ?? EVENTS[e.kind].hold) && t > e.start + 6 ? 'već su krenuli' : t > e.end - 8 ? 'gotovo je' : ''; }
  go() {
    const no = this.closed; if (no) { this.message('G: DOGAĐAJ', no, 'warn'); return; }
    const e = this.now1;
    if (e.kind === 'race') { this.race(e.course, e.start); return; }
    const late = e.kind === 'torch' && this.now() > e.start ? columnAt(e, this.now() - e.start, COLUMN) : null;
    this.place(late || e.from); this.joined = true; this.out = false; this.before = -1; this.held = !!EVENTS[e.kind].hold && this.now() < e.start;
    this.message(e.name, EVENTS[e.kind].how, '');
  }
  leave() { this.held = false; if (this.score === null) this.joined = false; }

  board() { const { kind } = this.now1, list = [...this.results.values()].map(([n, s]) => [n, s, false]); if (this.score !== null) list.push([this.nick(), this.score, true]); return list.sort((a, b) => (EVENTS[kind].most ? b[1] - a[1] : a[1] - b[1])); }
  finish() {
    const e = this.now1; if (!e || this.paid) return;
    this.paid = true; this.held = false;
    if (e.kind === 'race' || !this.enabled()) return;
    const list = this.board(), place = list.findIndex((r) => r[2]), k = EVENTS[e.kind];
    if (place >= 0) {
      const pay = eventPay(e.kind, this.score, list.length - 1 - place); this.gain(pay);
      this.scored?.();
      this.message(list.length > 1 ? `${place + 1}. MJESTO` : e.name, `${k.unit(this.score)} · +${pay.money} €`, 'good'); this.sound(0.8, 800);
    } else if (this.joined) this.message(e.name, 'ovaj put ništa', '');
    if (list.length > 1) this.say(`${e.name}: ` + list.slice(0, 4).map((r, i) => `${i + 1}. ${r[0]} ${k.unit(r[1])}`).join(', '));
    this.joined = false;
  }

  /** Short offer for the bottom of the screen, or ''. Not in the way of someone riding, after the first moments. */
  get hint() { const e = this.known; return e && !this.joined && !this.closed && (this.offer > 0 || this.player.speed < 3) ? `G: ${e.name.toLowerCase()}${this.left > 0 ? `, za ${Math.ceil(this.left)} s` : ''}` : ''; }
  /** Lines for the corner of the screen. */
  text() {
    const e = this.known; if (!e || this.paid) return '';
    const left = this.left, k = EVENTS[e.kind], clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, t = this.now();
    if (e.kind === 'race' && left <= 0) return '';
    const rows = [`${e.name} · ${left > 0 ? 'za ' + clock(left + 0.99) : clock(Math.max(0, e.end - t))}`, e.place];
    if (this.joined && left <= 0) {
      const list = this.board();
      if (e.kind === 'slide' && !this.out) rows.push(`lavina ${Math.max(0, Math.round(e.run.v(this.player.pos.x, this.player.pos.z) - e.v - frontAt(-left)))} m iza tebe`);
      if (e.kind === 'jam' && !this.inside) rows.push('vrati se u zonu');
      if (e.kind === 'torch') rows.push(this.lit ? 'baklja gori' : 'vrati se u kolonu');
      rows.push(...list.slice(0, 3).map((r, i) => `${i + 1}. ${r[0]} ${k.unit(r[1])}`));
    }
    return rows.join('\n');
  }
  marks() { const e = this.known; if (!e || this.paid) return []; const s = e.kind === 'gold' && this.live ? goldAt(e, -this.left) : e.kind === 'torch' ? columnAt(e, -this.left, 0) : e.kind === 'race' ? e.from : e.spot; return [{ x: s.x, z: s.z, name: e.name, event: true }]; }
}
