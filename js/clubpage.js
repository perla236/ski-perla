// The club tab of the challenges: founding and joining, the crest, this week's goals, the people and the table. Rules are in clubs.js.
import { DEFAULT_CREST, FIELDS, MOST, PATTERNS, PLACE_PAY, SHAPES, STEP_NAMES, STEP_PAY, SYMBOLS, crestCode, readCrest, stepOf } from './clubsave.js';
import { METRICS, progressText, timeLeft } from './career.js';
import { lastOrder } from './clubs.js';
import { crestPicture } from './crest.js';
import { nice } from './hud.js';

const el = (tag, text = '', cls = '') => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; }, raw = (e) => { e.translate = false; return e; };
const COLORS = [0xd8202f, 0xff7a1a, 0xffd21f, 0x7ac943, 0x24583c, 0x19b5e8, 0x1c4fa8, 0x7a3fd1, 0xff4f9a, 0x5a4a37, 0xf4f4f4, 0x8c93a1, 0x1c2338, 0x15161c], hex = (c) => '#' + c.toString(16).padStart(6, '0');
const WHY = { off: 'Klubovi rade kad postoji Google tablica.', old: 'Skripta u Google tablici još ne zna za klubove. Zamijeni je prema google/UPUTE.md.', lost: 'Tablica se ne javlja, probaj malo kasnije.', wait: 'Učitavam klubove…' };

export class ClubPage {
  /** page: the career page; ctx: { clubs, near() -> [{ id, nick, peer, club }] } */
  constructor(page, ctx) { Object.assign(this, ctx, { page }); this.draft = { name: '', tag: '', open: true, ...readCrest(DEFAULT_CREST) }; this.codes = {}; this.sure = ''; this.edit = false; }
  /** Typing goes on undisturbed while news come in. */
  get typing() { const e = document.activeElement; return !!e && e.tagName === 'INPUT' && e.type !== 'checkbox' && this.page.body.contains(e); }
  async run(what) { const wrong = await what; this.sure = ''; this.page.note = wrong; this.page.draw(true); }
  button(text, act, cls = 'small') { const b = this.page.button(text, act, cls); b.disabled = !!this.clubs.acting; return b; }

  draw() {
    const { clubs, page } = this; clubs.refresh(true); if (!clubs.on) return [page.head('Klub'), el('p', WHY[clubs.state])];
    if (!clubs.account()) return [page.head('Klub'), el('p', 'Za klub ti treba račun: u glavnom izborniku otvori svoje ime i napravi ga.'), ...this.table()];
    return clubs.mine ? this.inside() : this.outside();
  }

  // ---- Without a club
  outside() {
    const { clubs, page, draft } = this, out = [page.head('Klub'), el('p', 'Klub ima svoj grb i dres, zajedničke tjedne ciljeve i mjesto na ljestvici. Bodovi sezone koje skupiš broje se i klubu.')];
    for (const c of clubs.calls.values()) { const box = this.card(c, `zove te ${c.from}`); box.append(this.button('Uđi', () => this.run(clubs.join(c.id, c.code)), 'go')); out.push(box); }
    out.push(...this.table(true));
    const box = el('section', '', 'deal club'), name = this.input('Ime kluba', draft.name, 20, (v) => { draft.name = v; }), tag = this.input('Kratica, 2 do 4 slova', draft.tag, 4, (v) => { draft.tag = v.toUpperCase(); }); tag.classList.add('short');
    box.append(page.head('Osnuj svoj klub', 'besplatno'), name, tag, this.maker(draft), this.gate(draft.open, (v) => { draft.open = v; }), this.button('Osnuj klub', () => this.run(clubs.found({ ...draft, crest: crestCode(draft) })), 'go')); out.push(box); return out;
  }
  input(label, value, most, on) { const l = el('label', label, 'clubField'), i = el('input'); i.type = 'text'; i.maxLength = most; i.value = value; i.autocomplete = 'off'; i.spellcheck = false; i.addEventListener('input', () => on(i.value)); l.append(i); return l; }
  check(label, value, on) { const l = el('label', '', 'clubCheck'), i = el('input'); i.type = 'checkbox'; i.checked = value; i.addEventListener('change', () => on(i.checked)); l.append(i, el('span', label)); return l; }
  gate(open, on) { return this.check('Svatko može ući. Bez kvačice treba šifra kluba.', open, on); }
  /** Picking the crest and the jersey; the picture follows at once. */
  maker(d) {
    const box = el('div', '', 'maker opt'), show = el('div', '', 'preview'), paint = () => { const suit = el('span', '', 'suit cut' + d.cut); suit.style.setProperty('--a', hex(d.a)); suit.style.setProperty('--b', hex(d.b)); show.replaceChildren(crestPicture(crestCode(d), 104), suit); };
    const pick = (label, list, key) => { const row = el('div', '', 'pick'), name = el('b', list[d[key]]), step = (by) => { const b = this.page.button(by < 0 ? '‹' : '›', () => { d[key] = (d[key] + by + list.length) % list.length; name.textContent = list[d[key]]; paint(); }, ''); b.setAttribute('aria-label', `${label}: ${by < 0 ? 'prethodno' : 'sljedeće'}`); return b; }; row.append(el('span', label), step(-1), name, step(1)); return row; };
    const color = (label, key) => { const row = el('div', '', 'pick colors'), list = el('div'); row.append(el('span', label), list); const free = el('input'), mark = () => { for (const b of list.children) if (b !== free) b.setAttribute('aria-pressed', String(b.color === d[key])); free.value = hex(d[key]); paint(); };
      for (const c of COLORS) { const b = this.page.button('', () => { d[key] = c; mark(); }, 'swatch'); b.color = c; b.style.setProperty('--c', hex(c)); b.setAttribute('aria-label', `${label} ${hex(c)}`); list.append(b); } free.type = 'color'; free.setAttribute('aria-label', `${label}, bilo koja boja`); free.addEventListener('input', () => { d[key] = parseInt(free.value.slice(1), 16); mark(); }); list.append(free); mark(); return row; };
    const side = el('div', '', 'picks'); side.append(pick('Oblik', SHAPES, 'shape'), pick('Podjela', FIELDS, 'field'), pick('Znak', SYMBOLS, 'symbol'), pick('Dres', Object.values(PATTERNS), 'cut')); box.append(show, side, color('Prva boja', 'a'), color('Druga boja', 'b')); paint(); return box;
  }

  // ---- My club
  inside() {
    const { clubs, page } = this, m = clubs.mine, d = clubs.data, left = timeLeft(page.career.clock()).week, place = clubs.list.findIndex((c) => c.id === m.id) + 1, out = [], top = this.card(m, `${m.p ? place + '. mjesto, ' : ''}${nice(m.p)} bodova ovaj tjedan`);
    top.append(el('small', `ukupno ${nice(m.total)} bodova`), this.check('Nosim klupski dres', d.on, (v) => clubs.wearing(v))); out.push(top);
    out.push(page.head('Ciljevi kluba', page.wait(left)));
    clubs.goals.forEach((g, i) => {
      const v = m.v[i], n = stepOf(g, v), next = g.steps[Math.min(2, n)], row = el('div', '', n > 2 ? 'goal steps done' : 'goal steps'), bar = el('i'), fill = el('u'); fill.style.width = Math.min(100, ((n + Math.min(1, (v - (g.steps[n - 1] || 0)) / (next - (g.steps[n - 1] || 0)))) / 3) * 100) + '%'; bar.append(fill, el('s'), el('s'));
      row.append(el('b', METRICS[g.metric].label), el('span', n > 2 ? 'gotovo' : progressText({ metric: g.metric, need: next }, v)), bar, el('small', n > 2 ? '' : `${STEP_NAMES[n].toLowerCase()}: +${STEP_PAY[n].money} €`)); out.push(row);
    });
    out.push(el('p', 'Svatko tko je ovaj tjedan pomogao dobiva nagradu za svaki stupanj.'));
    const people = el('table', '', 'people clubPeople'); for (const [i, p] of m.people.entries()) { const tr = el('tr', '', p.me ? 'me' : ''), act = el('td'); if (m.boss && !p.me && this.edit) act.append(this.sure === p.key ? this.button('Stvarno?', () => this.run(clubs.kick(p.key))) : this.button('Izbaci', () => { this.sure = p.key; page.draw(true); }, 'plain')); tr.append(el('td', `${i + 1}.`), raw(el('td', p.nick)), el('td', p.boss ? 'vođa' : ''), el('td', nice(p.p)), act); people.append(tr); }
    out.push(page.head('Članovi', `${m.people.length} / ${MOST}`), people);
    const near = this.near().filter((f) => f.club?.id !== m.id), call = el('section', '', 'deal'); call.append(page.head('Pozovi u klub')); const code = el('p', m.open ? 'Klub je otvoren, svatko ga može naći na ljestvici.' : 'Šifra kluba'); if (!m.open) { code.append(' ', raw(el('b', m.code, 'code'))); } call.append(code);
    for (const f of near.slice(0, 12)) { const b = this.button(this.called?.has(f.id) ? 'Pozvan' : `Pozovi: ${f.nick}`, () => { (this.called ||= new Set()).add(f.id); clubs.call(f.peer); page.draw(true); }); b.disabled ||= !!this.called?.has(f.id); call.append(b); } if (!near.length) call.append(el('small', 'Kad je netko u sobi s tobom, ovdje ga možeš pozvati jednim klikom.')); out.push(call);
    out.push(...this.table());
    const last = el('section', '', 'deal club'); last.append(page.head('Postavke kluba'));
    if (m.boss && this.edit) { this.look ||= { ...readCrest(m.crest), open: m.open }; last.append(this.maker(this.look), this.gate(this.look.open, (v) => { this.look.open = v; }), this.button('Spremi', async () => { const l = this.look; const wrong = await clubs.edit({ crest: crestCode(l), open: l.open }); if (!wrong) { this.edit = false; this.look = null; } this.run(wrong); }, 'go'), this.button('Odustani', () => { this.edit = false; this.look = null; page.draw(true); }, 'plain')); }
    else if (m.boss) last.append(this.button('Uredi klub', () => { this.edit = true; page.draw(true); }));
    last.append(this.sure === 'leave' ? this.button('Stvarno izađi', () => this.run(clubs.leave())) : this.button('Izađi iz kluba', () => { this.sure = 'leave'; page.draw(true); }, 'plain')); if (this.sure === 'leave') last.append(el('small', m.people.length < 2 ? 'Bez tebe je klub prazan i nestaje.' : m.boss ? 'Vođa postaje član s najviše bodova.' : 'Bodovi koje si skupio ostaju klubu.')); out.push(last); return out;
  }
  card(c, note) { const box = el('section', '', 'deal club face'), h = el('h3'); h.append(raw(el('span', c.name))); h.append(raw(el('small', c.tag))); box.append(crestPicture(c.crest, 78), h, el('small', note)); return box; }

  /** Everybody's place this week. join: with doors to go in. */
  table(join) {
    const { clubs, page } = this, winner = clubs.champion, out = [page.head('Ljestvica klubova', page.wait(timeLeft(page.career.clock()).week))]; if (!clubs.list.length) return [...out, el('p', 'Još nema nijednog kluba. Budi prvi!')];
    const list = el('div', '', 'clubs'), shown = this.all ? clubs.list : clubs.list.slice(0, 10), mine = clubs.mine && clubs.list.find((c) => c.id === clubs.mine.id); if (mine && !shown.includes(mine)) shown.push(mine);
    for (const c of shown) {
      const row = el('div', '', c === mine ? 'row me' : 'row'), who = el('div'); who.append(raw(el('b', `${c.tag} · ${c.name}`)), el('small', `${c.n} / ${MOST} · ukupno ${nice(c.total)}`)); row.append(el('span', `${clubs.list.indexOf(c) + 1}.`), crestPicture(c.crest, 34), who, el('strong', nice(c.p)));
      if (join && c.n < MOST) { const at = el('div', '', 'door'); if (!c.open) { const i = el('input'); i.type = 'text'; i.maxLength = 6; i.placeholder = 'šifra'; i.value = this.codes[c.id] || ''; i.autocomplete = 'off'; i.setAttribute('aria-label', 'Šifra kluba'); i.addEventListener('input', () => { this.codes[c.id] = i.value; }); at.append(i); } at.append(this.button('Uđi', () => this.run(clubs.join(c.id, this.codes[c.id])))); row.append(at); } list.append(row);
    }
    out.push(list); if (clubs.list.length > 10) out.push(this.button(this.all ? 'Manje' : `Svi (${clubs.list.length})`, () => { this.all = !this.all; page.draw(true); }, 'plain'));
    const p = el('p'); if (winner) { p.append(el('span', 'Prošli tjedan je pobijedio '), raw(el('b', winner.name)), el('span', '. Njegova zastava vijori u svakom selu.')); } out.push(p, el('p', `Nagrade u ponedjeljak: ${PLACE_PAY.map((n, i) => `${i + 1}. ${n} €`).join(', ')} svakom članu koji je pomogao.`)); return out;
  }
}
