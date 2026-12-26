// The page with challenges, sponsors, the season and the two match formats. Shown in the main menu and in the pause.
import { METRICS, PAY, DEAL_DAYS, TIER, TIERS, BOOST, amount, dailyOf, dealsFor, progressText, seasonOf, sponsorById, tierPrize, timeLeft } from './career.js';
import { byId } from './catalog.js';
import { areaById } from './world.js';
import { animalShot, gearPicture } from './pictures.js';
import { KINDS, PRIZES as WILD, album, kindOf, starsOf, worth } from './wildsave.js';
import { levelOf } from './economy.js';
import { LEAGUES, MODES } from './duel.js';
import { TAG, LENGTH } from './tag.js';
import { HIDE, COUNT } from './hide.js';
import { nice } from './hud.js';
import { ClubPage } from './clubpage.js';
import { NAMES, rivals } from './missions.js';
import { STEPS } from './missionsave.js';
import { clockText } from './races.js';
import { AREAS, BELLS, FULL, NEEDS, PRIZES, count, jumped, tally } from './secretsave.js';
import { JUMPS, SLOT, bells, caves, hintOf, jumps } from './secrets.js';

const el = (tag, text = '', cls = '') => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
const TABS = { goals: 'Izazovi', club: 'Klub', best: 'Rekordi', deals: 'Sponzori', season: 'Sezona', duels: 'Dvoboji', secrets: 'Tajne', album: 'Album' };
const ABOUT = { battle: 'Tri runde trikova. Zbroj najboljih comba odlučuje, a runda može tražiti grab, rotaciju ili flip.', showdown: 'Osam vozača, tri runde: radar, trikovi i sprint. Nakon prve ostaje pet, nakon druge tri.' };
const GAMES = [
  ['hockey', 'Hokej 3 na 3', 'Na ledu Sportskog jezera, dvije i pol minute, a kod izjednačenog zlatni gol. Botovi čuvaju gol i popune momčadi.'],
  ['biathlon', 'Biatlon', 'Tri kruga i dva gađanja po pet meta. Svaki promašaj je kazneni krug. Četiri para, bodovi po plasmanu.'],
  ['relay', 'Štafeta', 'Tri momčadi po troje, jedna staza u tri dionice. Stisni skok točno kad suigrač stigne do crte i krećeš brže.'],
  ['bob', 'Bob četverosjed', 'Kilometar leda i jedanaest zavoja, do 125 km/h. Guraj u ritmu, uskoči, vozi zelenom crtom. Prijatelji sjede u istom bobu, a prazna mjesta popune botovi.'],
];
/** "još 5 h 12 min" */
const wait = (s) => (s >= 172800 ? `još ${Math.floor(s / 86400)} dana` : s >= 3600 ? `još ${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min` : `još ${Math.max(1, Math.ceil(s / 60))} min`);

export class CareerPage {
  /** ctx: { career, profile, league(), start(mode), save(), nick() } */
  constructor(root, ctx) {
    Object.assign(this, ctx, { root, tab: 'goals', note: '', wait }); this.clubPage = new ClubPage(this, ctx);
    this.bar = el('div', '', 'seg'); this.bar.setAttribute('role', 'group'); this.body = el('div', '', 'career');
    for (const [k, name] of Object.entries(TABS)) { const b = el('button', name); b.type = 'button'; b.dataset.tab = k; b.addEventListener('click', () => { this.tab = k; this.note = ''; this.draw(); }); this.bar.append(b); }
    root.append(this.bar, this.body);
  }
  open() { this.note = ''; this.career.tick(); this.career.flush(); this.draw(true); }
  draw(now) {
    if (!now && (this.root.hidden || (this.tab === 'club' && this.clubPage.typing))) return;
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

  club() { return this.clubPage.draw(); }
  goals() {
    const { career } = this, { day, week } = career.data, left = timeLeft(career.clock());
    return [this.head('Danas', wait(left.day)), ...career.dayGoals.map((g, i) => this.goal(g, day.v[i], day.paid[i], PAY.day)), el('p', day.all ? 'Sva tri su gotova, bonus je isplaćen.' : `Sva tri: još +${PAY.all.money} €`),
      this.head('Ovaj tjedan', wait(left.week)), ...career.weekGoals.map((g, i) => this.goal(g, week.v[i], week.paid[i], PAY.week)), ...this.rivals()];
  }
  /** Who is still to be beaten, and what each of them loses. */
  rivals() {
    const m = this.profile.missions, list = el('div', '', 'goals'); for (const g of rivals) { const n = m.rivals[g.area], row = el('div', '', n >= STEPS ? 'goal done' : 'goal'), i = el('i'), u = el('u'); u.style.width = (n / STEPS) * 100 + '%'; i.append(u); row.append(el('b', `${g.name} · ${areaById[g.area].name}`), el('span', n >= STEPS ? 'pobijeđen' : `${n} / ${STEPS}`), i, el('small', byId[g.item].name)); list.append(row); }
    return [this.head('Lokalni rivali', `${rivals.filter((g) => m.rivals[g.area] >= STEPS).length} / ${rivals.length}`), ...list.children, el('p', `Ljudi sa zlatnim uskličnikom imaju posla za tebe. Dosad: ${NAMES.rakija} ${m.rakija}, ${NAMES.turist} ${m.turist}.`)];
  }
  /** What is found on every mountain, and where to look for the rest. */
  secrets() {
    const { hunt: secrets } = this, d = this.profile.secrets, all = tally(d), h = secrets.haunt, out = [this.head('Tajne planina', `${all.found} / ${all.all}`), el('p', 'Zlatna zvona čuješ kad si blizu, sve glasnije. Špilje su izvan staza, a u svakoj je škrinja s kartom zvona te planine. Legendarni skokovi imaju dugačak zalet i veliku prepreku ispod.')];
    const line = (name, state, hint, part) => { const row = el('div', '', part >= 1 ? 'goal done' : 'goal'), i = el('i'), u = el('u'); u.style.width = Math.min(1, part) * 100 + '%'; i.append(u); row.append(el('b', name), el('span', state), i); if (hint) row.append(el('small', hint)); return row; };
    AREAS.forEach((id, a) => {
      const box = el('section', '', 'deal'), n = count(d.bells[a]), next = bells.find((b) => b.a === a && !(d.bells[a] >> b.i & 1)), cave = d.caves >> a & 1, open = d.chests >> a & 1, far = d.jumps[a], done = jumped(d, a);
      box.append(this.head(areaById[id].name, `${n + (open ? 1 : 0) + (done ? 1 : 0)} / ${BELLS + 2}`), line('Zlatna zvona', `${n} / ${BELLS}`, d.bells[a] === FULL ? '' : next.air ? 'zadnje visi u zraku, iznad legendarnog skoka' : hintOf(next), n / BELLS),
        line('Špilja', open ? 'škrinja otvorena' : cave ? 'škrinja te čeka' : 'nije pronađena', cave ? caves[a].name : hintOf(caves[a]), open ? 1 : cave ? 0.5 : 0), line('Legendarni skok', done ? `rekord ${far} m` : far ? `${far} / ${NEEDS[a]} m` : `treba ${NEEDS[a]} m`, `${JUMPS[a]} · ${hintOf(jumps[a])}`, far / NEEDS[a])); out.push(box);
    });
    const yeti = el('section', '', 'deal'); yeti.append(this.head('Yeti', ['samo priča', 'viđen', 'prijatelj'][d.yeti]), el('p', d.yeti === 2 ? 'Navrati u njegov brlog, uvijek je dobre volje.' : 'Plah je. Slijedi goleme otiske, skini opremu i priđi mu hodajući, bez trčanja.'));
    if (h) yeti.append(el('small', h.out && !secrets.fled ? `Sad je ovdje: ${areaById[h.area].name}, ${hintOf(h)}` : `Preselio se. Novi tragovi za ${Math.max(1, Math.ceil((SLOT - h.t) / 60))} min.`)); out.push(yeti, this.head('Nagrade'));
    for (const [name, test, items] of PRIZES) { const box = el('section', '', 'deal'); box.append(this.prize(items[0]), this.head(name[0].toUpperCase() + name.slice(1), test(all) ? 'osvojeno' : ''), el('small', items.map((i) => byId[i].name).join(' · '))); out.push(box); }
    return out;
  }
  /** Pictures of wild animals: the best one of every kind, what is wanted now, and where the ranger saw them. */
  album() {
    const { wild, pics, profile } = this, d = profile.wild, all = album(d), out = [this.head('Album divljine', `${all.kinds} / ${all.all}`), el('p', 'Fotoaparat je u ruksaku. Prišuljaj se polako, pazi na vjetar i čekaj pravi trenutak. Bolja slika donosi više.')], { order } = wild;
    if (order) { const box = el('section', '', 'deal'), done = d.order === wild.n, k = KINDS[kindOf[order].i]; box.append(this.head('Narudžba časopisa', done ? 'ispunjena' : wait(wild.left)), el('small', `${k.name}, barem tri zvjezdice: dvostruka cijena i još 50 €`), el('small', k.where)); out.push(box); }
    const spots = wild.places(); if (spots.length) { const box = el('section', '', 'deal'); box.append(this.head('Lugar javlja', 'označeno na karti')); for (const s of spots.slice(0, 9)) { const row = el('div', '', 'goal spot'); row.append(el('b', s.name), el('span', areaById[s.pack.area].name), el('small', hintOf(s))); box.append(row); } out.push(box); }
    const grid = el('div', '', 'album'); for (const k of KINDS) {
      const best = d.best[k.id], stars = starsOf(best || 0), url = pics.get(k.id), fig = el('figure', '', best ? '' : 'none'), cap = el('figcaption'), img = url ? new Image() : k.id === 'yeti' ? el('i', '?') : animalShot(k.id); if (url) { img.src = url; img.alt = k.name; }
      const s = el('span', '★'.repeat(stars) + '☆'.repeat(5 - stars), 'stars'); s.translate = false; s.setAttribute('role', 'img'); s.setAttribute('aria-label', `${stars} / 5`); cap.append(el('b', k.name), s, el('small', k.where), el('small', `do ${worth(k.id, 5)} €`)); fig.append(img, cap); grid.append(fig);
    }
    out.push(grid, this.head('Nagrade')); for (const [name, test, items] of WILD) { const box = el('section', '', 'deal'); box.append(this.prize(items[0]), this.head(name[0].toUpperCase() + name.slice(1), test(all) ? 'osvojeno' : ''), el('small', items.map((i) => byId[i].name).join(' · '))); out.push(box); }
    return out;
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
    const box = el('section', '', 'deal duel'); box.append(this.head(TAG.name, `najmanje lova: ${c.tagWins || 0} / ${c.tags || 0}`), el('p', `Jedan lovi, koga dotakne taj lovi dalje. Tko nakon ${LENGTH} s najkraće lovi, pobjeđuje. Polje klizi niz stazu, pa se drži između crta.`), this.button('Kreni', () => this.start('tag'), 'go')); out.push(box);
    const hid = el('section', '', 'deal duel'); hid.append(this.head(HIDE.name, `pobjede: ${c.hideWins || 0} / ${c.hides || 0}`), el('p', `Jedan žmiri ${COUNT} s, ostali se skrivaju po selu ili šumi. Maskiraj se u snjegovića, jelkicu ili bačvu, ili uđi u kuću. Pas zna nanjušiti nekoga, a koga nađu, taj pomaže tražiti.`), this.button('Kreni', () => this.start('hide'), 'go')); out.push(hid);
    out.push(this.head('Timske igre', `pobjede: ${c.gameWins || 0} / ${c.games || 0}`));
    for (const [mode, name, about] of GAMES) { const box = el('section', '', 'deal duel'); box.append(this.head(name), el('p', about), this.button('Kreni', () => this.start(mode), 'go')); out.push(box); }
    out.push(el('p', 'Pobjeda u dvoboju te diže u jaču ligu s boljim botovima i većom nagradom. Ekipa u sobi dobije poziv i ulazi tipkom G ili dodirom.')); return out;
  }
}
