// The book of the pub: how it is doing, what it serves, who works and what it looks like. Rules are in pubsave.js.
import { FOOD } from './economy.js';
import { GROUPS, LEVELS, PRICES, TOP, WAITERS, advice, choosePub, empty, growPub, hire, marks, offerOf, owns, perMinute, rating, serveToo, starsOf } from './pubsave.js';
import { dishPicture, furniturePicture, pubShot } from './pictures.js';
import { nice } from './hud.js';
const $ = (id) => document.getElementById(id), hex = (c) => '#' + c.toString(16).padStart(6, '0'), RARE = '#ffb03a';
const el = (tag, text = '', cls = '') => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };
const button = (text, act, cls = '') => { const b = el('button', text, cls); b.type = 'button'; b.addEventListener('click', act); return b; };
const PARTS = { size: ['Veličina', 30], decor: ['Uređenje', 35], menu: ['Jelovnik', 15], staff: ['Konobar', 10], fame: ['Glas o birtiji', 10] };
let tab = 'state';
export const starText = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);

export function drawPub(panel) {
  const { profile, pubs } = panel.ctx, b = profile.pub, rows = $('panelRows'); if (!b) return;
  const done = (no, text, look = true) => { if (no) { panel.note(no); return; } panel.ctx.save(); panel.ctx.sound(); panel.ctx.pubDone(look); panel.note(text); panel.draw(); };
  for (const [id, label] of [['state', 'Stanje'], ['menu', 'Jelovnik'], ['staff', 'Konobar'], ['size', 'Veličina'], ...Object.entries(GROUPS).map(([g, o]) => [g, o.label])]) { const t = button(label, () => { tab = id; panel.note(''); panel.draw(); rows.scrollTop = 0; }); t.setAttribute('aria-pressed', String(id === tab)); $('panelTabs').append(t); }
  const card = (name, picture, note, tag, state, act) => { const c = button('', act, 'card'); c.style.setProperty('--rare', RARE); c.setAttribute('aria-pressed', String(state === 'on')); if (picture) c.append(picture); c.append(el('b', name)); if (note) c.append(el('small', note)); if (tag) c.append(el('em', tag, state === 'on' ? 'on' : state === 'have' ? 'have' : state === 'no' ? 'no' : '')); rows.append(c); return c; };
  const wide = (e) => { e.style.gridColumn = '1 / -1'; rows.append(e); return e; }, price = (n) => [nice(n) + ' €', profile.money < n ? 'no' : ''];
  if (tab === 'state') {
    const r = rating(b), m = marks(b), n = pubs.guests, till = Math.floor(b.till), box = wide(el('div', '', 'pubState')); const top = el('div', '', 'pubStars'); top.append(el('b', starText(starsOf(r))), el('span', `${r} / 100`)); box.append(top);
    for (const k in PARTS) { const [name, most] = PARTS[k], line = el('div', '', 'pubMark'), bar = el('i'), fill = el('u'); fill.style.width = m[k] / most * 100 + '%'; bar.append(fill); line.append(el('span', name), bar, el('em', `${m[k]} / ${most}`)); box.append(line); }
    box.append(el('p', advice(b)), el('p', `Gostiju: ${n} / ${LEVELS[b.level].seats} · zarada: ${perMinute(b, n, pubs.partying).toFixed(1)} €/min`, 'pubNow'));
    const row = el('div', '', 'pubActs'), cash = button(`Uzmi ${nice(till)} €`, () => done('', `U džepu: +${nice(empty(profile))} €`, false), 'go'); cash.disabled = !till; const fest = button(pubs.partying ? 'Tulum traje!' : `Tulum za ekipu · ${LEVELS[b.level].party} €`, () => { const no = pubs.startParty(); if (no) panel.note(no); else panel.hide(); }); row.append(cash, fest, button('Stani za šank', () => panel.ctx.work()));
    box.append(el('small', `Blagajna: ${nice(till)} / ${nice(LEVELS[b.level].till)} €`)); $('panelFoot').append(row, el('small', `Ukupno zaradila: ${nice(b.earned)} € · posluženo gostiju: ${nice(b.served)}`)); return;
  }
  if (tab === 'menu') {
    const p = wide(el('div', '', 'pubActs')); PRICES.forEach((c, i) => { const t = button(c.name, () => { b.price = i; done('', c.note[0].toUpperCase() + c.note.slice(1) + '.', false); }); t.setAttribute('aria-pressed', String(b.price === i)); p.append(t); });
    for (const id of offerOf(b.area)) { const on = b.menu.includes(id), d = FOOD[id]; card(d.name, dishPicture(id), '', on ? 'na jelovniku' : `${Math.max(1, Math.round(d.price * PRICES[b.price].pay))} €`, on ? 'on' : '', () => done(serveToo(profile, id), on ? 'Maknuto s jelovnika.' : 'Na jelovniku!', false)); }
    $('panelFoot').append(el('small', `Na jelovniku ${b.menu.length} / ${LEVELS[b.level].dishes}. Gosti vole kad ima toplo, slatko, za pojesti i popiti.`)); return;
  }
  if (tab === 'staff') {
    for (const [id, w] of Object.entries(WAITERS)) card(w.name, null, w.from > b.level ? `treba ${LEVELS[w.from].name}` : w.note, b.waiter === id ? 'radi kod tebe' : `${w.wage} €/min`, b.waiter === id ? 'on' : w.from > b.level ? 'no' : '', () => done(b.waiter === id ? '' : hire(profile, id), `${w.name} radi u tvojoj birtiji.`));
    card('Bez konobara', null, 'gosti dolaze samo na tulum', b.waiter ? '' : 'sad je tako', b.waiter ? '' : 'on', () => done(hire(profile, null), 'Birtija je zatvorena dok te nema.')); $('panelFoot').append(el('small', 'Plaća se odbija od zarade. Dok je konobar tu, birtija zarađuje i kad skijaš.')); return;
  }
  if (tab === 'size') { for (let n = 1; n <= TOP; n++) { const l = LEVELS[n], [tag, state] = n === b.level ? ['odabrano', 'on'] : n < b.level ? ['imaš', 'have'] : n > b.level + 1 ? ['kasnije', 'no'] : price(l.price), c = card(l.name, pubShot(n), n > 1 ? l.note : 'mala i topla', tag, state, () => done(growPub(profile), 'Birtija je veća!', 'grew')); c.disabled = n !== b.level + 1; } $('panelFoot').append(el('small', 'Veća birtija prima više gostiju, ima dulji jelovnik i veću blagajnu.')); return; }
  const g = GROUPS[tab]; if (g.from > b.level) wide(el('p', `Za ovo treba ${LEVELS[g.from].name}. Povećaj birtiju pod Veličina.`, 'empty'));
  else for (const [id, it] of Object.entries(g.list)) {
    const none = id === 'none', pic = it.color !== undefined ? el('span', '', 'shot tone') : none ? el('span', 'bez', 'shot none') : ['corner', 'bulbs', 'game'].includes(tab) ? furniturePicture(tab === 'bulbs' ? 'bulbs-' + id : id) : pubShot(`${tab}:${id}`); if (it.color !== undefined) pic.style.setProperty('--c', hex(it.color));
    const mine = owns(b, tab, id), on = b.set[tab] === id, [tag, state] = on ? ['odabrano', 'on'] : it.from > b.level ? [`treba ${LEVELS[it.from].name}`, 'no'] : mine ? ['imaš', 'have'] : price(it.price); card(it.name, pic, it.points ? `ocjena +${it.points}` : '', tag, state, () => done(choosePub(profile, tab, id), mine ? 'Preuređeno.' : 'Kupljeno i postavljeno.'));
  }
}
