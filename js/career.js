// What brings you back: daily and weekly challenges, sponsors with contracts, and a monthly season.
// Everything follows from the calendar, so the whole crew gets the same without a server. No page and no scene here.
import { CATALOG, byId } from './catalog.js';

/** What can be counted. max: the best single try; set: different ones; else a sum. */
export const METRICS = {
  km: { label: 'Prijeđi put na snijegu', unit: 'km', scale: 1000 },
  kmski: { label: 'Prijeđi put na skijama', unit: 'km', scale: 1000 },
  kmboard: { label: 'Prijeđi put na snowboardu', unit: 'km', scale: 1000 },
  drop: { label: 'Spusti se, ukupna visina', unit: 'm' },
  powder: { label: 'Vozi izvan uređene staze', unit: 'm' },
  clean: { label: 'Vozi bez pada', unit: 'm', max: true },
  speed: { label: 'Postigni brzinu', unit: 'km/h', max: true },
  jumps: { label: 'Doskoči nakon skoka od 1 s', unit: '' },
  air: { label: 'Ostani u zraku', unit: 's', max: true, fine: true },
  points: { label: 'Skupi bodove od trikova', unit: '' },
  combo: { label: 'Bodovi u jednom combu', unit: '', max: true },
  flips: { label: 'Izvedi frontflip ili backflip', unit: '' },
  spins: { label: 'Izvedi rotaciju od 360 ili više', unit: '' },
  grabs: { label: 'Izvedi grab', unit: '' },
  rails: { label: 'Vozi po railu ili boxu', unit: '' },
  races: { label: 'Završi utrku', unit: '' },
  medals: { label: 'Osvoji medalju u utrci', unit: '' },
  mass: { label: 'Završi masovnu utrku ili Showdown', unit: '' },
  events: { label: 'Ostvari rezultat u događaju', unit: '' },
  duels: { label: 'Odigraj Tricks Battle ili Showdown', unit: '' },
  lifts: { label: 'Odvezi se žičarom do kraja', unit: '' },
  areas: { label: 'Vozi na različitim planinama', unit: '', set: true },
};

const POOLS = {
  day: [
    [['km', 5000], ['lifts', 3], ['drop', 1200], ['areas', 2], ['jumps', 8], ['powder', 600], ['clean', 2000]],
    [['spins', 4], ['points', 4000], ['grabs', 5], ['combo', 1500], ['rails', 3], ['flips', 3], ['air', 2], ['points', 6000]],
    [['races', 2], ['speed', 95], ['duels', 1], ['events', 1], ['medals', 1], ['mass', 1], ['medals', 2], ['speed', 110], ['races', 3]],
  ],
  week: [
    [['km', 40000], ['drop', 10000], ['areas', 4], ['lifts', 15], ['powder', 5000], ['clean', 6000], ['jumps', 60]],
    [['points', 40000], ['flips', 20], ['spins', 30], ['combo', 5000], ['grabs', 30], ['rails', 20], ['air', 2.6], ['points', 60000]],
    [['races', 10], ['duels', 5], ['medals', 6], ['events', 6], ['mass', 3], ['speed', 125], ['races', 12], ['duels', 7], ['medals', 8]],
  ],
};
export const PAY = { day: { money: 120, xp: 80, sp: 100 }, all: { money: 150, xp: 100, sp: 100 }, week: { money: 400, xp: 250, sp: 300 }, dealDay: { money: 80, xp: 50, sp: 50 }, dealGoal: { money: 200, xp: 120, sp: 100 }, deal: { money: 300, xp: 200, sp: 200 }, sign: 150, again: 600 };
/** Season points for simply playing, up to EXTRA a day. */
export const EXTRA = 200, WORTH = { races: 10, medals: 20, events: 20, mass: 20, duels: 40 };

/** daily: one of these every day; goals: to finish within the contract; item: the prize for all of them. */
export const SPONSORS = [
  { id: 'rossignol', brand: 'ROSSIGNOL', item: 'ski-rossignol', level: 1, note: 'traži vozače za duge dane na stazi', daily: [['kmski', 3000], ['drop', 800]], goals: [['kmski', 25000], ['races', 5], ['clean', 4000]] },
  { id: 'burton', brand: 'BURTON', item: 'board-burton', level: 1, note: 'želi stil na dasci', daily: [['kmboard', 2000], ['grabs', 3]], goals: [['kmboard', 15000], ['grabs', 20], ['combo', 2500]] },
  { id: 'oakley', brand: 'OAKLEY', item: 'goggles-oakley', level: 1, note: 'snima skokove za novi film', daily: [['jumps', 5], ['spins', 3]], goals: [['jumps', 35], ['air', 2.2], ['spins', 20]] },
  { id: 'poc', brand: 'POC', item: 'helmet-poc', level: 1, note: 'plaća sigurnu vožnju', daily: [['clean', 1500], ['km', 3000]], goals: [['clean', 5000], ['km', 25000], ['drop', 6000]] },
  { id: 'tnf', brand: 'THE NORTH FACE', item: 'jacket-tnf', level: 1, note: 'šalje te na sve planine', daily: [['areas', 2], ['powder', 500]], goals: [['areas', 4], ['powder', 3500], ['lifts', 10]] },
  { id: 'volcom', brand: 'VOLCOM', item: 'pants-volcom', level: 1, note: 'zanima ga samo snowpark', daily: [['rails', 2], ['points', 2500]], goals: [['rails', 12], ['points', 25000], ['flips', 10]] },
  { id: 'salomon', brand: 'SALOMON', item: 'boots-salomon', level: 1, note: 'traži nekoga tko radi sve', daily: [['races', 1], ['jumps', 5]], goals: [['races', 5], ['jumps', 30], ['km', 20000]] },
  { id: 'dakine', brand: 'DAKINE', item: 'gloves-dakine', level: 1, note: 'ide gdje je društvo', daily: [['events', 1], ['lifts', 2]], goals: [['events', 4], ['lifts', 10], ['duels', 2]] },
  { id: 'mammut', brand: 'MAMMUT', item: 'pack-mammut', level: 1, note: 'voli dubok snijeg i visinu', daily: [['powder', 600], ['drop', 1000]], goals: [['powder', 4000], ['drop', 8000], ['areas', 3]] },
  { id: 'atomic', brand: 'ATOMIC', item: 'ski-atomic', level: 5, note: 'zanimaju ga samo najbrži', daily: [['speed', 95], ['races', 1]], goals: [['speed', 120], ['medals', 5], ['races', 8]] },
  { id: 'spyder', brand: 'SPYDER', item: 'jacket-spyder', level: 5, note: 'slaže trkaću momčad', daily: [['races', 2], ['mass', 1]], goals: [['mass', 3], ['medals', 4], ['duels', 3]] },
  { id: 'capita', brand: 'CAPITA', item: 'board-capita', level: 5, note: 'traži najluđe trikove na dasci', daily: [['flips', 2], ['combo', 1200]], goals: [['combo', 4000], ['flips', 15], ['kmboard', 12000]] },
];
export const sponsorById = Object.fromEntries(SPONSORS.map((s) => [s.id, s]));
export const DEAL_DAYS = 7, OFFERS = 4, BOOST = 0.1;
export const dealsFor = (level) => (level >= 10 ? 3 : 2);

export const SEASONS = [
  { name: 'LEDENO DOBA', items: ['helmet-led', 'jacket-led', 'ski-led', 'board-led', 'goggles-led'], color: '#7fdcff' },
  { name: 'VATRENA ZIMA', items: ['helmet-vatra', 'jacket-vatra', 'ski-vatra', 'board-vatra', 'goggles-vatra'], color: '#ff7a3a' },
  { name: 'ZLATNA GROZNICA', items: ['helmet-zlato', 'jacket-zlato', 'ski-zlato', 'board-zlato', 'goggles-zlato'], color: '#ffc531' },
  { name: 'POLARNA NOĆ', items: ['helmet-noc', 'jacket-noc', 'ski-noc', 'board-noc', 'goggles-noc'], color: '#b88cff' },
];
export const TIERS = 20, TIER = 400; // steps of a season and the points for each
/** What step i (from 1) of a season brings. */
export function tierPrize(season, i) {
  const [helmet, jacket, ski, board, goggles] = seasonOf(season).items;
  return { money: i === TIERS ? 1500 : i % 5 ? 60 + i * 20 : 0, items: i === 5 ? [helmet] : i === 10 ? [jacket] : i === 15 ? [ski, board] : i === TIERS ? [goggles] : [] };
}

// ---- Calendar, by the clock on the wall
export const dayOf = (d) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
export const weekOf = (day) => Math.floor((day + 3) / 7); // from Monday
export const seasonNow = (d) => d.getFullYear() * 12 + d.getMonth();
export const seasonOf = (n) => SEASONS[((n % SEASONS.length) + SEASONS.length) % SEASONS.length];
/** Seconds until the next day, week and season. */
export function timeLeft(d) {
  const to = (y, m, day) => Math.max(0, (new Date(y, m, day) - d) / 1000), y = d.getFullYear(), m = d.getMonth(), t = d.getDate();
  return { day: to(y, m, t + 1), week: to(y, m, t + 7 - ((dayOf(d) + 3) % 7)), season: to(y, m + 1, 1) };
}

const goal = ([metric, need]) => ({ metric, need });
export const challenges = (kind, n) => POOLS[kind].map((pool, i) => goal(pool[(((n + i * 2) % pool.length) + pool.length) % pool.length]));
/** Sponsors with an open offer in a week: all come by once in three weeks, one of the four is picky. */
export function offersOf(week) {
  const round = Math.floor(week / 3), k = week - round * 3, mix = (l) => { let s = (round * 2654435761) >>> 0; l = [...l]; for (let i = l.length - 1; i > 0; i--) { s = (Math.imul(s ^ (s >>> 15), 2246822519) + 1013904223) >>> 0; const j = s % (i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  return [...mix(SPONSORS.filter((s) => s.level === 1)).slice(k * 3, k * 3 + 3), mix(SPONSORS.filter((s) => s.level > 1))[k]];
}
export const dailyOf = (sponsor, day) => goal(sponsor.daily[day % sponsor.daily.length]);

/** How far a stored number has come, in the units of its goal. */
export const amount = (metric, v) => { if (!METRICS[metric].set) return v; let n = 0; for (; v; v >>= 1) n += v & 1; return n; };
const shown = (metric, v) => { const { scale = 1, fine } = METRICS[metric]; return (Math.floor((v / scale) * 10 + 1e-6) / 10).toFixed(fine || (scale > 1 && v % scale) ? 1 : 0).replace('.', ',').replace(/\B(?=(\d{3})+$)/g, ' '); };
/** "1,2 / 5 km" */
export const progressText = ({ metric, need }, v) => `${shown(metric, Math.min(need, amount(metric, v)))} / ${shown(metric, need)}${METRICS[metric].unit ? ' ' + METRICS[metric].unit : ''}`;

// ---- What is saved
const num = (v, max = 1e9) => (Number.isFinite(v) && v > 0 ? Math.min(max, Math.round(v * 10) / 10) : 0), whole = (v, max) => Math.floor(num(v, max));
const three = (l, f) => [0, 1, 2].map((i) => f(l?.[i]));
export function cleanCareer(s) {
  s = s && typeof s === 'object' ? s : {};
  const part = (p) => ({ n: whole(p?.n, 1e6), v: three(p?.v, (x) => num(x)), paid: three(p?.paid, (x) => x === true) }), seen = new Set();
  return {
    day: { ...part(s.day), all: s.day?.all === true, extra: whole(s.day?.extra, EXTRA) }, week: part(s.week),
    season: { n: whole(s.season?.n, 1e6), sp: whole(s.season?.sp, 1e5), tier: whole(s.season?.tier, TIERS) },
    deals: (Array.isArray(s.deals) ? s.deals : []).filter((d) => d && Object.hasOwn(sponsorById, d.id) && Number.isInteger(d.end) && !seen.has(d.id) && seen.add(d.id)).slice(0, 3).map((d) => ({ id: d.id, end: d.end, v: three(d.v, (x) => num(x)), paid: three(d.paid, (x) => x === true), day: whole(d.day, 1e6), dv: num(d.dv), done: d.done === true })),
    trust: Object.fromEntries(SPONSORS.filter((x) => whole(s.trust?.[x.id], 99)).map((x) => [x.id, whole(s.trust[x.id], 99)])),
    week0: whole(s.week0, 1e6), left: (Array.isArray(s.left) ? s.left : []).filter((id) => Object.hasOwn(sponsorById, id)).slice(0, 12),
    rank: whole(s.rank, 4), wins: whole(s.wins, 1e6), duels: whole(s.duels, 1e6), tags: whole(s.tags, 1e6), tagWins: whole(s.tagWins, 1e6), hides: whole(s.hides, 1e6), hideWins: whole(s.hideWins, 1e6), games: whole(s.games, 1e6), gameWins: whole(s.gameWins, 1e6),
    rivals: (Array.isArray(s.rivals) ? s.rivals : []).filter((r) => Array.isArray(r) && typeof r[0] === 'string' && Number.isFinite(r[1])).slice(0, 30).map(([n, v]) => [n.slice(0, 16), whole(v, 1e5)]),
  };
}

export class Career {
  /** ctx: { profile, gain(pay), level(), news(big, small), say(text), changed(), shared(metric, v), earned(n): for the club }; clock: gives the present as a Date */
  constructor(ctx, clock = () => new Date()) { Object.assign(this, ctx); this.clock = clock; this.wait = 0; this.sum = {}; this.clean = 0; this.fast = 0; this.last = null; this.tick(); }
  get data() { return this.profile.career; }

  /** Turns the pages of the calendar. True when something changed. */
  tick() {
    const now = this.clock(), c = this.data, day = dayOf(now), week = weekOf(day), season = seasonNow(now), fresh = (n) => ({ n, v: [0, 0, 0], paid: [false, false, false] }); let turned = false;
    this.today = day; this.week = week; this.season = season;
    if (c.day.n !== day) { c.day = { ...fresh(day), all: false, extra: 0 }; turned = true; }
    if (c.week.n !== week) { c.week = fresh(week); turned = true; }
    if (c.week0 !== week) { c.week0 = week; c.left = []; }
    if (c.season.n !== season) { c.season = { n: season, sp: 0, tier: 0 }; c.rivals = []; turned = true; }
    for (const d of [...c.deals]) {
      if (day >= d.end) { c.deals.splice(c.deals.indexOf(d), 1); this.say(`Ugovor je istekao: ${sponsorById[d.id].brand}.`); turned = true; }
      else if (d.day !== day) { d.day = day; d.dv = 0; d.done = false; turned = true; }
    }
    return turned;
  }

  get dayGoals() { return challenges('day', this.today); }
  get weekGoals() { return challenges('week', this.week); }
  /** Open offers: this week's sponsors without the ones you work for or have worked with this week. */
  get offers() { return offersOf(this.week).filter((s) => !this.data.deals.some((d) => d.id === s.id) && !this.data.left.includes(s.id)); }

  /** Something happened. v: how much, or for sets a bit. */
  note(metric, v = 1) {
    if (!(v > 0) || !METRICS[metric]) return;
    if (!METRICS[metric].max && !METRICS[metric].set) this.shared?.(metric, v);
    const c = this.data, { max, set } = METRICS[metric], add = (old) => (max ? Math.max(old, v) : set ? old | v : old + v), name = METRICS[metric].label;
    const part = (goals, at, pay, title) => goals.forEach((g, i) => {
      if (g.metric !== metric || at.paid[i]) return;
      at.v[i] = add(at.v[i]);
      if (amount(metric, at.v[i]) >= g.need) { at.paid[i] = true; this.reward(pay, title, name); }
    });
    part(this.dayGoals, c.day, PAY.day, 'DNEVNI IZAZOV');
    if (!c.day.all && c.day.paid.every(Boolean)) { c.day.all = true; this.reward(PAY.all, 'SVA TRI IZAZOVA', 'dnevni bonus'); }
    part(this.weekGoals, c.week, PAY.week, 'TJEDNI IZAZOV');
    for (const d of [...c.deals]) {
      const s = sponsorById[d.id], g = dailyOf(s, this.today);
      if (g.metric === metric && !d.done) { d.dv = add(d.dv); if (amount(metric, d.dv) >= g.need) { d.done = true; this.reward(PAY.dealDay, s.brand, name); } }
      part(s.goals.map(goal), d, PAY.dealGoal, s.brand);
      if (d.paid.every(Boolean)) this.finish(d, s);
    }
    if (WORTH[metric]) { const more = Math.min(EXTRA - c.day.extra, WORTH[metric] * v); if (more > 0) { c.day.extra += more; this.points(more); } }
  }
  reward(pay, title, what) { this.news(title, `${what} · +${pay.money} €`); this.say(`${title}: ${what}, +${pay.money} €`); this.gain({ money: pay.money, xp: pay.xp }); this.points(pay.sp); this.changed(); }
  finish(d, s) {
    const c = this.data; c.deals.splice(c.deals.indexOf(d), 1); c.trust[s.id] = Math.min(99, (c.trust[s.id] || 0) + 1); if (!c.left.includes(s.id)) c.left.push(s.id);
    this.reward(PAY.deal, 'UGOVOR ISPUNJEN', s.brand); this.give(s.item);
  }
  /** Prizes go to the bag; what you have already is paid out. */
  give(id) {
    const { profile } = this;
    if (profile.owned.includes(id)) { this.gain({ money: PAY.again, xp: 0 }); this.say(`${byId[id].name} već imaš, +${PAY.again} €`); return; }
    profile.owned.push(id); profile.paint[id] = 0; this.news('NOVA OPREMA', byId[id].name); this.say(`Novo u inventaru: ${byId[id].name}`); this.changed();
  }
  points(n) {
    const s = this.data.season; s.sp += n; this.earned?.(n);
    while (s.tier < TIERS && s.sp >= (s.tier + 1) * TIER) {
      s.tier++; const { money, items } = tierPrize(s.n, s.tier);
      this.news(`SEZONA ${s.tier} / ${TIERS}`, money ? `+${money} €` : 'posebna oprema'); this.say(`Sezona, stupanj ${s.tier}${money ? `: +${money} €` : ''}`);
      if (money) this.gain({ money, xp: 0 }); for (const id of items) this.give(id);
    }
    this.changed();
  }

  /** Signs with a sponsor. Returns what is wrong, or ''. */
  sign(id) {
    const c = this.data, s = sponsorById[id], level = this.level(), most = dealsFor(level); this.tick();
    if (!s || !this.offers.includes(s)) return 'Te ponude više nema.';
    if (level < s.level) return `Treba ti razina ${s.level}.`;
    if (c.deals.length >= most) return `Najviše ${most} ugovora odjednom.`;
    c.deals.push({ id, end: this.today + DEAL_DAYS, v: [0, 0, 0], paid: [false, false, false], day: this.today, dv: 0, done: false });
    this.gain({ money: PAY.sign, xp: 0 }); this.changed(); return '';
  }
  /** Ends a contract early; that sponsor stays away for the week. */
  drop(id) { const c = this.data, i = c.deals.findIndex((d) => d.id === id); if (i < 0) return; c.deals.splice(i, 1); if (!c.left.includes(id)) c.left.push(id); this.changed(); }
  /** Pay for tricks and races while wearing what your sponsors make. */
  get boost() { const worn = new Set(Object.values(this.profile.gear).map((id) => byId[id]?.brand)); return 1 + BOOST * this.data.deals.filter((d) => worn.has(sponsorById[d.id].brand)).length; }

  /** Season points of another player; only this season counts. */
  hear(nick, m) {
    if (m.n !== this.season || !Number.isFinite(m.s) || m.s < 0 || !nick) return;
    const l = this.data.rivals, old = l.find((r) => r[0] === nick), s = Math.min(1e5, Math.floor(m.s));
    if (old) old[1] = s; else { l.push([nick, s]); if (l.length > 30) l.shift(); }
  }
  /** My season points, for the others. */
  get mine() { return { k: 'sp', n: this.data.season.n, s: this.data.season.sp }; }
  board(me) { return [[me, this.data.season.sp, true], ...this.data.rivals.map(([n, s]) => [n, s, false])].sort((a, b) => b[1] - a[1]); }

  // ---- Watching the ride
  /** Every frame. area: number of the mountain, from 0. */
  ride(dt, p, area) {
    if ((this.wait -= dt) < 0) { this.wait = 0.5; this.tick(); this.flush(); }
    const { pos } = p, on = (p.mode === 'ground' || p.mode === 'air') && !p.onFoot && !p.craft && !p.inside, l = this.last;
    if (p.mode === 'crash') this.clean = 0;
    if (!on) { this.last = null; this.fast = 0; return; }
    if (l) {
      const d = Math.hypot(pos.x - l.x, pos.y - l.y, pos.z - l.z), s = this.sum;
      if (d > 0.001 && d < p.speed * dt * 2.5 + 0.5) { // not a jump to somewhere else
        s.km = (s.km || 0) + d; const own = p.style === 'board' ? 'kmboard' : 'kmski'; s[own] = (s[own] || 0) + d;
        if (l.y > pos.y) s.drop = (s.drop || 0) + l.y - pos.y;
        if (p.powder && p.mode === 'ground') s.powder = (s.powder || 0) + d;
        this.clean += d; s.clean = this.clean;
        if (p.speed > 3 && area >= 0) s.areas = (s.areas || 0) | (1 << area);
      }
      this.fast += (p.speed - this.fast) * Math.min(1, dt * 4); s.speed = Math.max(s.speed || 0, Math.min(this.fast, p.speed) * 3.6);
      l.x = pos.x; l.y = pos.y; l.z = pos.z;
    } else this.last = { x: pos.x, y: pos.y, z: pos.z };
  }
  flush() { const { sum } = this; this.sum = {}; for (const k in sum) this.note(k, sum[k]); }
  /** A landing. */
  land(e) { if (e.airTime >= 1) this.note('jumps'); this.note('air', e.airTime); }
  /** A combo that counted. grabs: names of all grabs. */
  combo(points, names, grabs) {
    this.note('points', points); this.note('combo', points);
    for (const n of names) {
      const flips = /(?:(\d)× )?(?:Front|Back)flip/.exec(n), turn = /^(\d{3,4})\b/.exec(n);
      if (flips) this.note('flips', Number(flips[1]) || 1); if (turn && Number(turn[1]) >= 360) this.note('spins');
      if (n === 'Grind' || n === 'Box slide') this.note('rails'); const held = grabs.filter((g) => n.includes(g)).length; if (held) this.note('grabs', held);
    }
  }
}
export const prizes = CATALOG.filter((i) => i.prize).map((i) => i.id);
