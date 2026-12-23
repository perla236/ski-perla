// The page with challenges, sponsors, the season and the two match formats. Shown in the main menu and in the pause.
import { METRICS, PAY, DEAL_DAYS, TIER, TIERS, BOOST, amount, dailyOf, dealsFor, progressText, seasonOf, sponsorById, tierPrize, timeLeft } from './career.js';
import { byId } from './catalog.js';
import { gearPicture } from './pictures.js';
import { levelOf } from './economy.js';
import { LEAGUES, MODES } from './duel.js';
import { nice } from './hud.js';
import { clockText } from './races.js';

const el = (tag, text = '', cls = '') => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
const TABS = { goals: 'Izazovi', best: 'Rekordi', deals: 'Sponzori', season: 'Sezona', duels: 'Dvoboji' };
const ABOUT = { battle: 'Tri runde trikova. Zbroj najboljih comba odlučuje, a runda može tražiti grab, rotaciju ili flip.', showdown: 'Osam vozača, tri runde: radar, trikovi i sprint. Nakon prve ostaje pet, nakon druge tri.' };
/** "još 5 h 12 min" */
const wait = (s) => (s >= 172800 ? `još ${Math.floor(s / 86400)} dana` : s >= 3600 ? `još ${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min` : `još ${Math.max(1, Math.ceil(s / 60))} min`);

export class CareerPage {
  /** ctx: { career, profile, league(), start(mode), save(), nick() } */
  constructor(root, ctx) {
    Object.assign(this, ctx, { root, tab: 'goals', note: '' });
    this.bar = el('div', '', 'seg'); this.bar.setAttribute('role', 'group'); this.body = el('div', '', 'career');
    for (const [k, name] of Object.entries(TABS)) { const b = el('button', name); b.type = 'button'; b.dataset.tab = k; b.addEventListener('click', () => { this.tab = k; this.note = ''; this.draw(); }); this.bar.append(b); }
    root.append(this.bar, this.body);
  }
  open() { this.note = ''; this.career.tick(); this.career.flush(); this.draw(true); }
  draw(now) {
    if (!now && this.root.hidden) return;
    for (const b of this.bar.children) b.setAttribute('aria-pressed', String(b.dataset.tab === this.tab));
    this.body.replaceChildren(...this[this.tab]()); if (this.note) { const p = el('p', this.note, 'warn'); p.setAttribute('role', 'status'); this.body.append(p); }
  }
  button(text, act, cls = 'small') { const b = el('button', text, cls); b.type = 'button'; b.addEventListener('click', act); return b; }
  /** One goal with its bar. */
  goal(g, v, done, pay) {
    const row = el('div', '', done ? 'goal done' : 'goal'), bar = el('i'), fill = el('u'); fill.style.width = (done ? 100 : Math.min(100, (amount(g.metric, v) / g.need) * 100)) + '%'; bar.append(fill);
    row.append(el('b', METRICS[g.metric].label), el('span', done ? 'gotovo' : progressText(g, v)), bar, el('small', pay ? `+${pay.money} €` : '')); return row;
  }
  head(text, note) { const h = el('h3', text); if (note) h.append(el('small', note)); return h; }

  goals() {
    const { career } = this, { day, week } = career.data, left = timeLeft(career.clock());
    return [this.head('Danas', wait(left.day)), ...career.dayGoals.map((g, i) => this.goal(g, day.v[i], day.paid[i], PAY.day)), el('p', day.all ? 'Sva tri su gotova, bonus je isplaćen.' : `Sva tri: još +${PAY.all.money} €`),
      this.head('Ovaj tjedan', wait(left.week)), ...career.weekGoals.map((g, i) => this.goal(g, week.v[i], week.paid[i], PAY.week))];
  }
  deals() {
    const { career } = this, { deals, trust } = career.data, level = levelOf(this.profile.xp), most = dealsFor(level), out = [this.head('Tvoji ugovori', `${deals.length} / ${most}`)];
    if (!deals.length) out.push(el('p', `Potpiši ugovor: +${PAY.sign} € odmah, dnevni zadatak i oprema na kraju. Traje ${DEAL_DAYS} dana.`));
    for (const d of deals) {
      const s = sponsorById[d.id], box = el('section', '', 'deal'), left = d.end - career.today, daily = dailyOf(s, career.today);
      box.append(this.prize(s.item), this.head(s.brand, left > 1 ? `još ${left} dana` : 'zadnji dan'), el('small', `Nagrada: ${byId[s.item].name}`), el('small', 'Danas', 'part'), this.goal(daily, d.dv, d.done, PAY.dealDay), el('small', 'Za cijeli ugovor', 'part'), ...s.goals.map(([metric, need], i) => this.goal({ metric, need }, d.v[i], d.paid[i], PAY.dealGoal)));
      box.append(this.sure === d.id ? this.button('Stvarno raskini', () => { this.sure = ''; career.drop(d.id); this.save(); this.draw(); }) : this.button('Raskini', () => { this.sure = d.id; this.draw(); }, 'plain')); out.push(box);
    }
    if (deals.length) out.push(el('p', `Dok nosiš opremu svog sponzora: +${Math.round(BOOST * 100)} % novca od trikova i utrka.`));
    out.push(this.head('Ponude', wait(timeLeft(career.clock()).week)));
    for (const s of career.offers) {
      const box = el('section', '', 'deal'), can = level >= s.level && deals.length < most;
      box.append(this.prize(s.item), this.head(s.brand, trust[s.id] ? `ispunjeno: ${trust[s.id]}` : ''), el('small', s.note), el('small', `Nagrada: ${byId[s.item].name}`), ...s.goals.map(([metric, need]) => this.goal({ metric, need }, 0, false, PAY.dealGoal)));
      const b = this.button(level < s.level ? `Razina ${s.level}` : deals.length >= most ? 'Nema mjesta' : `Potpiši, +${PAY.sign} €`, () => { this.note = career.sign(s.id); this.save(); this.draw(); }, 'go'); b.disabled = !can; box.append(b); out.push(box);
    }
    if (!career.offers.length) out.push(el('p', 'Nove ponude dolaze u ponedjeljak.'));
    return out;
  }
  prize(id) { const fig = el('figure'), it = byId[id]; fig.append(gearPicture(this.profile, it.slot, id)); return fig; }
  season() {
    const { career } = this, s = career.data.season, theme = seasonOf(s.n), left = TIER - (s.sp - s.tier * TIER), out = [this.head(theme.name, wait(timeLeft(career.clock()).season))];
    const bar = el('div', '', 'goal'), i = el('i'), u = el('u'); u.style.width = (s.tier >= TIERS ? 100 : 100 - (left / TIER) * 100) + '%'; u.style.background = theme.color; i.append(u);
    bar.append(el('b', `Stupanj ${s.tier} / ${TIERS}`), el('span', s.tier >= TIERS ? `${nice(s.sp)} bodova` : `još ${nice(left)} bodova`), i); out.push(bar);
    const list = el('div', '', 'tiers');
    for (let n = 1; n <= TIERS; n++) { const { money, items } = tierPrize(s.n, n), box = el('div', '', (n <= s.tier ? 'have ' : '') + (items.length ? 'big' : '')); box.append(el('small', String(n))); for (const id of items) box.append(gearPicture(this.profile, byId[id].slot, id)); if (money) box.append(el('b', `${nice(money)} €`)); box.title = items.map((id) => byId[id].name).join(', '); list.append(box); }
    out.push(list, el('p', 'Bodove donose izazovi, ugovori, dvoboji i utrke. Oprema ostaje tvoja i kad sezona završi.'), this.head('Poredak sezone'));
    const table = el('table', '', 'people'); career.board(this.nick()).slice(0, 10).forEach(([name, sp, me], n) => { const tr = el('tr', '', me ? 'me' : ''); tr.append(el('td', `${n + 1}.`), el('td', name), el('td', nice(sp))); table.append(tr); }); out.push(table);
    return out;
  }
  /** The best of the crew on every run. */
  best() {
    const { crew, records } = this, value = (id, v) => (id === 'combo' ? `${nice(v)} bodova` : clockText(v)), out = [this.head('Rekordi ekipe')];
    const why = { off: 'Zajednički rekordi rade kad postoji Google tablica. Ovdje su tvoji i od igrača koje si sreo.', old: 'Skripta u Google tablici je stara. Zamijeni je prema google/UPUTE.md, pa će ovdje biti rekordi cijele ekipe.', lost: 'Tablica se ne javlja. Ovdje su tvoji rezultati i od igrača koje si sreo.', wait: 'Učitavam rekorde…' }[crew.state];
    out.push(el('p', why || (crew.me ? 'Tvoje najbolje vrijeme samo ide ekipi, zajedno s duhom.' : 'Prijavi se na račun da i tvoji rezultati uđu.')));
    for (const { id, name } of this.courses) {
      const rows = records.board(id, this.nick()), box = el('section', '', 'deal record'), mine = rows.findIndex((r) => r[2]); if (!rows.length) { box.append(this.head(name, 'još nitko')); out.push(box); continue; }
      const place = crew.board[id]?.me?.[0] > 10 ? crew.board[id].me[0] : mine + 1; box.append(this.head(name, mine < 0 ? 'nisi još vozio' : `ti si ${place}.`));
      const table = el('table', '', 'people'), show = this.wide === id ? rows : rows.slice(0, 3); show.forEach(([nick, v, me], i) => { const tr = el('tr', '', me ? 'me' : ''), who = el('td', nick); who.translate = false; tr.append(el('td', `${me ? place : i + 1}.`), who, el('td', value(id, v)), el('td', i ? (id === 'combo' ? '' : `+${(v - rows[0][1]).toFixed(2).replace('.', ',')} s`) : '')); table.append(tr); }); box.append(table);
      if (rows.length > 3) box.append(this.button(this.wide === id ? 'Manje' : `Svi (${rows.length})`, () => { this.wide = this.wide === id ? '' : id; this.draw(); }, 'plain')); out.push(box);
    }
    return out;
  }
  duels() {
    const c = this.career.data, out = [this.head('Liga: ' + LEAGUES[this.league()], `pobjede: ${c.wins} / ${c.duels}`)];
    for (const mode of ['battle', 'showdown']) { const box = el('section', '', 'deal duel'); box.append(this.head(MODES[mode].name), el('p', ABOUT[mode]), this.button('Kreni', () => this.start(mode), 'go')); out.push(box); }
    out.push(el('p', 'Pobjeda te diže u jaču ligu s boljim botovima i većom nagradom. Ekipa u sobi dobije poziv i ulazi tipkom G ili dodirom.')); return out;
  }
}
