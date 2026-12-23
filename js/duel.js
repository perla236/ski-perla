// Tricks Battle and Showdown: short matches in rounds, with everybody who joins and bots for the rest.
// Places, themes, bots and their results follow from the start time, so nobody is in charge of a match. No page here.
import { runById, PARK, clamp, mulberry32, surfaceHeight, surfaceNormal } from './world.js';
import { Npc, seeded } from './crowd.js';
import { BEATEN_PAY } from './economy.js';

export const LEAGUES = ['BRONCA', 'SREBRO', 'ZLATO', 'PLATINA', 'LEGENDA'];
export const MOST = 8, GAP = 12, JUDGE = 3.5, READY = 5; // riders; seconds between rounds, until the verdict, and on the start line
/** size: riders at least; keep: how many stay after each round; pay: by place. */
export const MODES = {
  battle: { name: 'TRICKS BATTLE', size: 4, rounds: ['trick', 'trick', 'trick'], pay: [320, 190, 110, 70, 60, 50, 45, 40] },
  showdown: { name: 'SHOWDOWN', size: 8, rounds: null, keep: [5, 3], pay: [520, 320, 220, 130, 110, 80, 70, 60] },
};
const TIME = { trick: 50, speed: 32, sprint: 45 }, LENGTH = 600, DONE = 1e4; // a finished sprint counts DONE minus its time
export const THEMES = [
  { name: 'SLOBODNO', how: 'najbolji combo runde vrijedi', test: () => false },
  { name: 'GRABOVI', how: 'combo s grabom vrijedi duplo', test: (n) => /Mute|Japan|Tail|Truck Driver|Indy|Melon|Rocket/.test(n) },
  { name: 'ROTACIJE', how: 'combo s rotacijom od 360 vrijedi duplo', test: (n) => parseInt(n, 10) >= 360 },
  { name: 'SALTA', how: 'combo s flipom vrijedi duplo', test: (n) => /flip/.test(n) },
];
const HOW = { speed: 'što brže kroz radar', sprint: 'tko prvi dođe do cilja' }, TITLE = { trick: 'TRIKOVI', speed: 'RADAR', sprint: 'SPRINT' };
const NAMES = ['Zvonko', 'Baka Mara', 'Turbo Tin', 'Ledo', 'Medo', 'Kika', 'Tvrdi', 'Cobra', 'Vjeverica', 'Lavina', 'Tetka', 'Bura'];

const spot = (id, v) => { const p = runById[id].at(v); return { x: p.x, z: p.z, yaw: p.yaw }; };
const JAMS = [{ place: 'SNOWPARK', from: { x: PARK.x + 17, z: 62, yaw: 0 } }, { place: 'SNOWPARK', from: { x: PARK.x + 17, z: 62, yaw: 0 } }, ...[['PANORAMA', 'panorama', -1270], ['ORLOVE GLAVE', 'orlove', -900], ['GOSPINCA', 'gospinca', -620], ['WATSCHIGER ALM', 'familien', -1330], ['THURNTALER', 'gipfel', -1000]].map(([place, id, v]) => ({ place, run: runById[id], v, from: spot(id, v) }))];
// run, start, trap, and what a good straight run gives in km/h
const TRAPS = [['sylvester', -430, -70, 136], ['rajska', -760, -440, 140], ['skocine', -40, 280, 142], ['graben', -800, -500, 117], ['ogorjelica2', -20, 270, 146], ['trogkofel', -1220, -890, 136], ['gipfel', 360, 690, 130], ['talabfahrt', 120, 450, 123]];
// run, start, and the seconds a good straight run takes
const SPRINTS = [['sylvester', -390, 25], ['ogorjelica', -880, 25.8], ['zvoh', -930, 25.4], ['graben', -780, 28.1], ['skocine', -670, 27.4], ['krvavec', -880, 25.3], ['leitern', -1280, 27.9], ['talabfahrt', -960, 25.5], ['fis', -900, 26.6]];
const TRICK = [900, 1900, 3800, 6800, 11000], FAST = [0.64, 0.74, 0.83, 0.91, 0.97], SLOW = [1.5, 1.33, 1.2, 1.1, 1.03];

const same = (a, b) => Math.abs(a - b) < 0.02;
/** The whole plan of a match from its start time. */
export function planOf(mode, at) {
  const rnd = mulberry32(Math.floor(at * 10) % 2147483647), pick = (l) => l[Math.floor(rnd() * l.length)], jam = pick(JAMS), themes = [1, 2, 3].sort(() => rnd() - 0.5);
  const kinds = MODES[mode].rounds || (rnd() < 0.5 ? ['speed', 'trick', 'sprint'] : ['trick', 'speed', 'sprint']); let start = at;
  const rounds = kinds.map((kind, i) => {
    const r = { kind, i, start, end: start + TIME[kind] };
    if (kind === 'trick') Object.assign(r, jam, { theme: THEMES[mode === 'battle' && i === 0 ? 0 : themes[i]] });
    else if (kind === 'speed') { const [id, v0, v, par] = pick(TRAPS), run = runById[id]; Object.assign(r, { run, v: v0, L: v - v0, par, place: run.name, from: spot(id, v0), gate: { ...spot(id, v), half: run.half(v) - 4 } }); }
    else { const [id, v0, par] = pick(SPRINTS), run = runById[id]; Object.assign(r, { run, v: v0, L: LENGTH, par, place: run.name, from: spot(id, v0), gate: { ...spot(id, v0 + LENGTH), half: run.half(v0 + LENGTH) - 2 } }); }
    r.title = TITLE[kind]; r.how = r.theme?.how || HOW[kind]; start = r.end + GAP; return r;
  });
  return rounds;
}
/** What bot n does in a round: { score, T } or for tricks { steps: [[second, points]] }. */
export function botRun(r, at, league, n) {
  const rnd = mulberry32((Math.floor(at * 10) + r.i * 7919 + n * 104729) % 2147483647), form = 0.5 + rnd() * 0.5 + (rnd() - 0.5) * 0.3, l = clamp(league, 0, 4);
  if (r.kind === 'trick') { const top = Math.round(TRICK[l] * (0.35 + form)), steps = []; let t = 5 + rnd() * 5, best = 0; for (; t < TIME.trick - 2; t += 7 + rnd() * 6) { best = Math.max(best, top * (0.25 + 0.75 * rnd())); steps.push([t, Math.round(best)]); } steps[Math.floor(rnd() * steps.length)][1] = top; for (let i = 1; i < steps.length; i++) steps[i][1] = Math.max(steps[i][1], steps[i - 1][1]); return { steps, score: top }; }
  const k = (form - 0.75) * 0.16;
  if (r.kind === 'speed') { const score = r.par * (FAST[l] + k); return { score, T: (1.5 * r.L) / (score / 3.6) }; }
  const T = r.par * (SLOW[l] - k * 1.3); return { score: DONE - T, T };
}
/** Metres a bot has come t seconds into a round. */
function metres(r, run, t) {
  if (t <= 0) return 0;
  if (r.kind === 'trick') return 8.5 * Math.min(t, 46);
  return t < run.T ? r.L * (t / run.T) ** 1.5 : r.L + ((1.5 * r.L) / run.T) * 2.4 * (1 - Math.exp((run.T - t) / 2.4));
}
/** What its result says t seconds into a round. */
export function botScore(r, run, t) {
  if (r.kind === 'trick') return run.steps.reduce((s, [at, p]) => (t >= at ? p : s), 0);
  return t >= run.T ? run.score : r.kind === 'sprint' ? Math.floor(metres(r, run, t)) : 0;
}
export const scoreText = (kind, s) => (kind === 'trick' ? `${String(Math.round(s)).replace(/\B(?=(\d{3})+$)/g, ' ')} bodova` : kind === 'speed' ? `${Math.round(s)} km/h` : s > DONE - 100 ? `${(DONE - s).toFixed(1)} s` : `${Math.round(s)} m`);
export function duelPay(mode, place, league, beaten = 0) { const money = Math.round((MODES[mode].pay[place - 1] ?? 40) * (1 + 0.2 * league)) + beaten * BEATEN_PAY; return { money, xp: Math.round(money * 0.8) + 50 }; }
const fits = (r, s) => Number.isFinite(s) && s >= 0 && (r.kind === 'trick' ? s < 5e6 : r.kind === 'speed' ? s <= 230 : s <= r.L || (s > DONE - TIME.sprint - 1 && s <= DONE - r.L / 46));

/** The bots of a match, drawn by the crowd. They only look good; what they score is known already. */
class Show {
  constructor(duel) { this.duel = duel; this.all = []; this.bots = []; }
  collide() { return false; }
  step(dt) {
    const { duel } = this, m = duel.match, r = m && duel.round; this.bots = [];
    if (!r) return;
    const t = duel.now() - r.start, list = duel.standing.filter((x) => x.bot !== undefined);
    if (t < -READY || t > r.end - r.start + JUDGE) return;
    list.forEach((x, i) => {
      const b = (this.all[x.bot] ??= seeded(x.bot * 977 + 5, () => new Npc('racer'))), run = duel.runOf(r, x.bot), { p } = b, side = duel.sideOf(x.id), s = metres(r, run, t); let q;
      if (r.run) { const v = r.v + s, half = r.run.half(v) - 3, off = side * 2.3 * Math.min(1, half / 10) + Math.sin(s / 24 + x.bot * 2) * Math.min(4, s / 20); q = r.run.at(v, clamp(off / Math.max(half, 6), -0.9, 0.9)); } else q = { x: r.from.x + side * 0.8 * (s > 25 ? 1 : 2.4), z: r.from.z + s, yaw: 0 };
      const v = p.prev.copy(p.pos), ground = surfaceHeight(q.x, q.z); let up = 0, spin = 0, flip = 0;
      if (r.kind === 'trick') { const hop = run.steps.find(([at]) => t > at - 1.6 && t < at - 0.3); if (hop) { const k = (t - hop[0] + 1.6) / 1.3; up = 11 * k * (1 - k); if ((x.bot + Math.round(hop[0])) % 3) spin = Math.PI * 2 * k; else flip = -Math.PI * 2 * k; } }
      p.pos.set(q.x, ground + up, q.z); if (v.distanceTo(p.pos) > 5) v.copy(p.pos);
      const yaw = (s > 1 && p.pos.distanceTo(v) > 0.02 ? Math.atan2(p.pos.x - v.x, p.pos.z - v.z) : q.yaw), was = b.heading ?? yaw; let turn = yaw - was; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); b.heading = was + turn * Math.min(1, dt * 8);
      p.vel.copy(p.pos).sub(v).divideScalar(dt); p.yawRate = up ? 0 : clamp(turn * 6, -1.4, 1.4); p.skid = Math.min(1, Math.abs(p.yawRate)); p.yaw = b.heading + spin; p.flip = flip; p.flipRate = 0;
      p.mode = up ? 'air' : 'ground'; p.airTime = up ? p.airTime + dt : 0; p.tuck = r.kind !== 'trick' && t > 3 && t < run.T; surfaceNormal(q.x, q.z, p.normal); p.up.copy(p.normal); this.bots.push(b);
    });
  }
}

export class Duels {
  /** ctx: { player, net, now(), nick(), league(), touch(), message(big, small, kind), say(text), gain(pay), sound(volume, pitch), place(spot, metres to the side), done(mode, place, size), started() } */
  constructor(ctx) { Object.assign(this, ctx); this.match = null; this.invite = null; this.show = new Show(this); this.known = new Map(); this.runs = {}; }
  get on() { return !!this.match; }
  get id() { return this.net.id; }
  /** The round being ridden or coming up. */
  get round() { const m = this.match; return m && m.rounds[m.r]; }
  get live() { const r = this.round, t = this.now(); return !!r && t >= r.start && t < r.end; }
  /** On the start line, waiting. */
  get holding() { return !!this.match && this.match.held && this.now() < this.round.start; }

  /** Starts a match; with others around they get time to join. */
  start(mode) {
    if (!MODES[mode] || this.on) return;
    const crowd = this.net.list.length, at = Math.round((this.now() + (crowd ? 20 : 6)) * 100) / 100, league = this.league();
    this.net.tell({ k: 'du', m: mode, at, l: league }); this.enter(mode, at, league);
  }
  enter(mode, at, league) {
    this.started();
    this.match = { mode, at, league, rounds: planOf(mode, at), r: 0, real: new Map(this.known.get(at)), locked: false, held: true, scores: [new Map(), new Map(), new Map()], list: null, told: null, wait: 0, lamp: 0, side: -1, judged: false };
    this.invite = null; this.runs = {}; this.net.tell({ k: 'dj', at });
    const r = this.round; this.message(MODES[mode].name, `${LEAGUES[league]} · ${r.title}: ${r.how}`, 'good'); this.sound(0.6, 800); this.line();
  }
  join() { const i = this.invite; if (i && this.now() < i.at - 0.8) this.enter(i.mode, i.at, i.league); }
  leave(note) { const m = this.match; if (!m) return; this.match = null; this.net.tell({ k: 'dq', at: m.at }); if (note) this.message(MODES[m.mode].name, note, 'warn'); }

  /** Everybody in the match, always in the same order on every computer. */
  roster() {
    const m = this.match, real = [[this.id, this.nick()], ...m.real].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([id, name]) => ({ id, name, me: id === this.id })), n = Math.max(0, MODES[m.mode].size - real.length), first = Math.floor(m.at) % NAMES.length;
    return [...real, ...Array.from({ length: n }, (_, i) => ({ id: 'bot' + i, bot: i, name: NAMES[(first + i * 5) % NAMES.length] }))];
  }
  /** Those still in it. */
  get standing() { return this.match.list || this.roster(); }
  sideOf(id) { const l = this.standing, i = l.findIndex((x) => x.id === id); return i - (l.length - 1) / 2; }
  runOf(r, n) { return (this.runs[r.i * 100 + n] ??= botRun(r, this.match.at, this.match.league, n)); }
  /** My place on the start line; it shifts while people join. */
  line() { const m = this.match, side = this.sideOf(this.id); if (side === m.side) return; m.side = side; this.place(this.round.from, side * 2.2); }

  scoreOf(x, i) { const m = this.match, r = m.rounds[i]; return x.bot !== undefined ? botScore(r, this.runOf(r, x.bot), Math.min(this.now(), r.end) - r.start) : m.scores[i].get(x.id) || 0; }
  /** Order now: a battle adds the rounds up, a showdown looks at this one. */
  table(i = this.match.r) {
    const m = this.match, all = m.mode === 'battle';
    return this.standing.map((x, n) => ({ ...x, n, now: this.scoreOf(x, i), sum: all ? m.rounds.slice(0, i + 1).reduce((s, _, k) => s + this.scoreOf(x, k), 0) : this.scoreOf(x, i) })).sort((a, b) => b.sum - a.sum || a.n - b.n);
  }
  add(s) { const m = this.match, old = m.scores[m.r].get(this.id) || 0; if (s > old) m.scores[m.r].set(this.id, s); return s > old; }

  /** A combo was landed. A last one may count a moment after the end. */
  combo(points, names) {
    const m = this.match, r = this.round, t = this.now(); if (!m || r.kind !== 'trick' || t < r.start || t > r.end + 1.6) return;
    const twice = names.some(r.theme.test), p = points * (twice ? 2 : 1), best = this.add(p); if (best) { this.sound(0.6, 1000); if (twice) this.message('DUPLO', scoreText('trick', p), 'good'); }
  }
  measure(r, t) {
    const p = this.player; if (r.kind === 'trick') return;
    if (r.kind === 'speed') {
      const g = r.gate, dx = p.pos.x - g.x, dz = p.pos.z - g.z, s = dx * Math.sin(g.yaw) + dz * Math.cos(g.yaw), w = dx * Math.cos(g.yaw) - dz * Math.sin(g.yaw), m = this.match;
      if (m.before < 0 && s >= 0 && s < 12 && Math.abs(w) < g.half + 1) { const v = Math.min(230, p.speed * 3.6), best = this.add(v); this.message(`${Math.round(v)} KM/H`, best ? 'to je tvoj rezultat' : 'nije bolje', best ? 'good' : ''); this.sound(0.6, 900); }
      m.before = s; return;
    }
    const d = r.run.v(p.pos.x, p.pos.z) - r.v, mine = this.match.scores[r.i].get(this.id) || 0;
    if (mine > r.L) return;
    if (d >= r.L && t - r.start > r.L / 46) { this.add(DONE - (t - r.start)); this.message('CILJ', scoreText('sprint', DONE - (t - r.start)), 'good'); this.sound(0.9, 1100); } else this.add(clamp(Math.floor(d), 0, r.L));
  }
  tell(dt, now) {
    const m = this.match, s = m.scores[m.r].get(this.id) || 0; m.wait -= dt;
    if (!m.real.size || (!now && (s === m.told || m.wait > 0))) return;
    m.told = s; m.wait = 1; this.net.tell({ k: 'dz', at: m.at, r: m.r, s: Math.round(s * 100) / 100 });
  }

  update(dt) {
    const t = this.now(); if (this.invite && t > this.invite.at - 0.8) this.invite = null;
    for (const at of this.known.keys()) if (t > at + 5) this.known.delete(at);
    const m = this.match; if (!m) return;
    const r = this.round;
    if (!m.locked) {
      if (t < m.at) this.line();
      else { m.locked = true; const list = this.roster(); if (list.findIndex((x) => x.me) >= MOST) { this.leave('najviše 8 igrača'); return; } m.list = list.slice(0, MOST); }
    }
    if (m.held) {
      const left = Math.ceil(r.start - t);
      if (left > 0 && left <= 3 && left !== m.lamp) { m.lamp = left; this.message(String(left), r.title); this.sound(0.5, 500); }
      if (left <= 0) { m.held = false; m.lamp = 0; m.before = -1; this.message('KRENI!', r.how, 'good'); this.sound(0.9, 1000); }
      return;
    }
    if (t < r.end) { this.measure(r, t); this.tell(dt); return; }
    if (!m.closed) { m.closed = true; this.message('KRAJ RUNDE', '', ''); this.sound(0.7, 400); }
    if (!m.sent && t > r.end + 1.8) { m.sent = true; this.tell(dt, true); } // whatever still counted
    if (!m.judged && t > r.end + JUDGE) { m.judged = true; if (this.judge()) return; }
    const next = m.rounds[m.r + 1];
    if (next && t > next.start - READY) { m.r++; Object.assign(m, { held: true, closed: false, sent: false, judged: false, told: null, wait: 0, side: -99 }); this.line(); this.message(`RUNDA ${m.r + 1}`, `${next.title}: ${next.how}`, 'good'); }
  }
  /** After a round. True when the match is over for me. */
  judge() {
    const m = this.match, list = this.table(), place = list.findIndex((x) => x.me) + 1, keep = MODES[m.mode].keep?.[m.r], last = m.r === m.rounds.length - 1;
    if (!last && (!keep || place <= keep)) {
      if (keep) { m.list = m.list.filter((x) => list.findIndex((y) => y.id === x.id) < keep); this.message('PROLAZIŠ DALJE', `${place}. mjesto, ostalo vas je ${keep}`, 'good'); } else this.message(`${place}. MJESTO`, `runda ${m.r + 1} od ${m.rounds.length}`, place === 1 ? 'good' : '');
      this.sound(0.7, 800); return false;
    }
    const size = Math.max(MODES[m.mode].size, m.real.size + 1), beaten = list.slice(place).filter((x) => x.bot === undefined).length, pay = duelPay(m.mode, place, m.league, last ? beaten : 0);
    this.match = null; this.gain(pay); this.message(place === 1 ? 'POBJEDA!' : last ? `${place}. MJESTO` : 'ISPAO SI', `${place}. od ${size} · +${pay.money} €`, place === 1 ? 'good' : ''); this.sound(0.9, place === 1 ? 1100 : 600);
    this.say(`${MODES[m.mode].name}: ` + list.slice(0, 3).map((x, i) => `${i + 1}. ${x.name}`).join(', ')); this.done(m.mode, place, size);
    return true;
  }

  /** Messages of others: du a new match, dj somebody is in, dq somebody left, dz a result. */
  hear(p, m) {
    if (!Number.isFinite(m.at)) return;
    const wait = m.at - this.now(), mine = this.match && same(this.match.at, m.at) ? this.match : null;
    if (m.k === 'du') { if (typeof m.m === 'string' && Object.hasOwn(MODES, m.m) && Number.isInteger(m.l) && m.l >= 0 && m.l < LEAGUES.length && wait > 1 && wait < 25 && !this.on) { this.invite = { mode: m.m, at: m.at, league: m.l, nick: p.nick }; this.sound(0.4, 800); this.say(`${p.nick} zove na ${MODES[m.m].name}`); } return; }
    if (m.k === 'dj') {
      if (wait < 0 || wait > 25) return;
      if (!mine) { if (!this.known.has(m.at)) { if (this.known.size > 5) return; this.known.set(m.at, new Map()); } this.known.get(m.at).set(p.id, p.nick); } // may be useful once I join
      else if (!mine.locked && !mine.real.has(p.id)) { mine.real.set(p.id, p.nick); this.net.tell({ k: 'dj', at: mine.at }, p); }
      return;
    }
    if (m.k === 'dq') { this.known.get(m.at)?.delete(p.id); if (mine) this.gone(p.id); return; }
    if (m.k === 'dz' && mine?.real.has(p.id) && Number.isInteger(m.r) && mine.rounds[m.r] && fits(mine.rounds[m.r], m.s)) mine.scores[m.r].set(p.id, Math.max(m.s, mine.scores[m.r].get(p.id) || 0));
  }
  /** Somebody left: before the start a bot steps in, later they keep what they have. */
  gone(id) { for (const l of this.known.values()) l.delete(id); if (this.match && !this.match.locked) this.match.real.delete(id); }

  text(rows = 4) {
    const m = this.match; if (!m) return '';
    const r = this.round, t = this.now(), left = (t < r.start ? r.start : r.end) - t, out = [`${MODES[m.mode].name} · ${m.r + 1} / ${m.rounds.length}`, `${r.title} · ${r.place} · ${t < r.start ? 'za ' : ''}${Math.max(0, Math.ceil(left))} s`];
    if (r.theme && t < r.end) out.push(r.theme.name);
    if (!m.locked) out.push(`${m.real.size + 1} ${m.real.size ? 'igrača' : 'igrač'}, ostalo botovi`);
    else if (t >= r.start || m.r) { const list = this.table(), me = list.findIndex((x) => x.me), row = (x, i) => `${i + 1}. ${x.name} ${scoreText(r.kind, m.mode === 'battle' ? x.sum : x.now)}`; out.push(...list.slice(0, rows).map(row)); if (me >= rows) out.push(row(list[me], me)); }
    return out.join('\n');
  }
  get hint() { const i = this.invite; return i && !this.on ? `G: ${MODES[i.mode].name} (${i.nick}), za ${Math.max(0, Math.ceil(i.at - this.now()))} s` : ''; }
  marks() { const g = this.round?.gate; return g ? [{ x: g.x, z: g.z, name: this.round.kind === 'speed' ? 'RADAR' : 'CILJ', event: true }] : []; }
}
