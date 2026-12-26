// Windows of the cabin: arranging it, the trophies, and the choice at the door. Rules are in homesave.js.
import { GROUPS, LEVELS, MOVE, TOP, choose, growHome, owns } from './homesave.js';
import { OPEN } from './parksave.js';
import * as Pub from './pubsave.js';
import { ADOPT, GROUPS as DOG, adopt, dogName, dressDog, owns as hasGot } from './dogsave.js';
import { dogShot, furniturePicture, parkPicture } from './pictures.js';
import { nice } from './hud.js';
const $ = (id) => document.getElementById(id), hex = (c) => '#' + c.toString(16).padStart(6, '0');
const el = (tag, text = '', cls = '') => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };
const button = (text, act, cls = '') => { const b = el('button', text, cls); b.type = 'button'; b.addEventListener('click', act); return b; };
const RARE = '#c9962f', TIERS = ['#6f7896', '#c47a45', '#c4ccd6', '#ffc531'];
let tab = 'size';

/** Arranging, drawn into the Panel. */
export function drawHome(panel) {
  const { profile } = panel.ctx, h = profile.home, rows = $('panelRows'); if (!h) return;
  const done = (no, text, grew) => { if (no) { panel.note(no); return; } panel.ctx.save(); panel.ctx.sound(); panel.ctx.arranged(grew); panel.note(text); panel.draw(); };
  for (const [id, label] of [['size', 'Veličina'], ['park', 'Snowpark'], ['dog', 'Pas'], ...Object.entries(GROUPS).map(([g, o]) => [g, o.label])]) { const b = button(label, () => { tab = id; panel.note(''); panel.draw(); rows.scrollTop = 0; }); b.setAttribute('aria-pressed', String(id === tab)); $('panelTabs').append(b); }
  const card = (name, picture, note, price, state, act) => { const c = button('', act, 'card'); c.style.setProperty('--rare', RARE); c.setAttribute('aria-pressed', String(state === 'on')); c.append(picture, el('b', name)); if (note) c.append(el('small', note)); c.append(el('em', state === 'on' ? 'odabrano' : state === 'have' ? 'imaš' : state === 'later' ? 'kasnije' : nice(price) + ' €', state === 'on' ? 'on' : state === 'have' ? 'have' : state === 'later' || profile.money < price ? 'no' : '')); rows.append(c); return c; };
  if (tab === 'size') {
    for (let n = 1; n <= TOP; n++) { const c = card(LEVELS[n].name, furniturePicture('level' + n), LEVELS[n].note, LEVELS[n].price, n === h.level ? 'on' : n < h.level ? 'have' : n > h.level + 1 ? 'later' : '', () => done(growHome(profile), 'Koliba je veća!', true)); c.disabled = n !== h.level + 1; if (n > h.level + 1) c.style.opacity = 0.6; }
    const row = el('label', '', 'homeStart'), box = document.createElement('input'); box.type = 'checkbox'; box.checked = h.start; box.addEventListener('change', () => { h.start = box.checked; panel.ctx.save(); }); row.append(box, el('span', 'Igru počinjem ispred kolibe')); $('panelFoot').append(row); return;
  }
  if (tab === 'park') {
    const go = card(h.park ? 'Idi u svoj park' : 'Otvori svoj park', parkPicture('table1'), h.park ? 'slažeš ga na vratima parka' : 'staza za park je blizu kolibe', OPEN, h.park ? 'have' : '', () => panel.ctx.goPark()); if (h.park) go.lastChild.remove();
    rows.append(el('p', 'Slažeš skakaonice, raile i boxeve, a svi u sobi ih vide i voze.', 'empty')); return;
  }
  if (tab === 'dog') {
    const d = profile.dog; if (!d) { card('Udomi bernardinca', dogShot({ coat: 'classic', neck: 'wood', wear: 'none' }), 'trči za tobom, nanjuši zvona i pomaže ski pomoći', ADOPT, '', () => done(adopt(profile), 'Pas je tvoj! Košara mu je kraj kamina.')); return; }
    const row = el('label', '', 'homeStart'), name = document.createElement('input'); name.type = 'text'; name.maxLength = 12; name.value = d.name; name.translate = false; name.addEventListener('change', () => { d.name = name.value = dogName(name.value); done('', 'Novo ime je na kućici.'); }); row.append(el('span', 'Ime'), name); rows.append(row); row.style.gridColumn = '1 / -1';
    for (const [g, { label, list }] of Object.entries(DOG)) { const t = el('p', label, 'empty'); t.style.gridColumn = '1 / -1'; rows.append(t); for (const [id, it] of Object.entries(list)) { const mine = hasGot(d, g, id); card(it.name, dogShot({ ...d, [g]: id }), '', it.price, d[g] === id ? 'on' : mine ? 'have' : '', () => done(dressDog(profile, g, id), mine ? 'Preodjeven.' : 'Kupljeno.')); } }
    const along = el('label', '', 'homeStart'), box = document.createElement('input'); box.type = 'checkbox'; box.checked = d.along; box.addEventListener('change', () => { d.along = box.checked; done('', d.along ? 'Pas ide s tobom.' : 'Pas čuva kolibu.'); }); along.append(box, el('span', 'Pas ide sa mnom')); $('panelFoot').append(along, el('small', `Našao: ${d.finds} · spasio: ${d.saves}`)); return;
  }
  const g = GROUPS[tab], small = g.from > h.level;
  if (small) rows.append(el('p', `Za ovo treba ${LEVELS[g.from].name.toLowerCase()}. Povećaj je pod Veličina.`, 'empty'));
  else for (const [id, it] of Object.entries(g.list)) {
    const pic = it.color !== undefined ? el('span', '', 'shot tone') : ['none'].includes(id) ? el('span', 'bez', 'shot none') : furniturePicture(tab === 'sauna' ? 'cabin' : tab === 'bar' ? 'homebar' : tab === 'bulbs' ? 'bulbs-' + id : id); if (it.color !== undefined) pic.style.setProperty('--c', hex(it.color));
    const mine = owns(h, tab, id); card(it.name, pic, '', it.price, h.set[tab] === id ? 'on' : mine ? 'have' : '', () => done(choose(profile, tab, id), mine ? 'Preuređeno.' : 'Kupljeno i postavljeno.'));
  }
  if (!small && ['front', 'bulbs'].includes(tab)) $('panelFoot').append(el('small', 'Ovo se vidi izvana, i drugima u sobi.'));
}
/** What the shelf holds. list: from trophies.js shelf(); a visitor sees only the cups. */
export function drawTrophies(panel) {
  const rows = $('panelRows'), { list, medals, mine } = panel.stop; $('panelMoney').textContent = $('panelLevel').textContent = '';
  for (const o of list) {
    const c = el('div', '', 'card cup'), name = ['još ništa', 'bronca', 'srebro', 'zlato'][o.tier]; c.style.setProperty('--rare', TIERS[o.tier]); c.append(el('b', o.name), el('em', name, o.tier ? 'on' : 'have')); if (mine) c.append(el('small', o.what), el('small', o.next ? `${nice(o.have)} / ${nice(o.next)}` : nice(o.have))); rows.append(c);
  }
  $('panelFoot').append(el('small', `Medalje sa staza: zlatnih ${medals[0]}, srebrnih ${medals[1]}, brončanih ${medals[2]}`));
}

/** At the door: whose cabin to enter, or whether to buy one. */
export class HomeDoor {
  /** ctx: { homes, toggled(open), enter(plot, who), buy(plot), move(plot), pub: the same three and { pubs } for the pubs } */
  constructor(ctx) {
    Object.assign(this, ctx); this.open = false; $('homeClose').addEventListener('click', () => this.show(null));
    addEventListener('keydown', (e) => {
      if (!this.open || e.repeat) return; const n = /^Digit([1-9])$/.exec(e.code)?.[1], list = [...$('homeRows').children];
      if (n && list[n - 1]) list[n - 1].click(); else if (!['Escape', 'KeyE', 'KeyX'].includes(e.code)) return; else this.show(null);
      e.preventDefault(); e.stopImmediatePropagation();
    }, true);
  }
  show(plot, mouse = true) {
    if (!plot === !this.open) return; this.open = !!plot; $('homeDoor').hidden = !plot; this.toggled(this.open, mouse); if (!plot) return;
    if (plot.solids?.terrace) { this.showPub(plot); return; }
    const { homes } = this, { mine } = homes, rows = $('homeRows'), add = (name, note, act, raw) => { const b = button('', act), t = el('b', ''), s = el('span', note); t.append(el('i', `${rows.children.length + 1} · `), el('span', name)); if (raw) { const nick = el('span', raw); nick.setAttribute('translate', 'no'); t.append(' ', nick); } b.append(t, s); rows.append(b); }; rows.replaceChildren(); $('homeNote').textContent = '';
    $('homeTitle').textContent = `Koliba: ${plot.mountain}`; $('homeMoney').textContent = `Imaš ${nice(homes.profile.money)} €`;
    const say = (no) => { if (no) $('homeNote').textContent = no; else this.show(null); };
    for (const who of homes.on(plot)) add(who.mine ? 'Uđi u svoju' : 'Uđi kod:', LEVELS[who.home.level].name, () => { this.show(null); this.enter(plot, who); }, who.mine ? '' : who.nick);
    if (!mine) add('Kupi kolibu ovdje', `${nice(LEVELS[1].price)} € · ${LEVELS[1].note}`, () => say(this.buy(plot))); else if (mine.area !== plot.area) add('Preseli svoju ovamo', `${nice(MOVE)} € · sve što imaš seli s tobom`, () => say(this.move(plot)));
    $('homeRows').firstChild?.focus({ preventScroll: true });
  }
  showPub(plot) {
    const { pubs, enter, buy, move } = this.pub, { mine } = pubs, rows = $('homeRows'), say = (no) => { if (no) $('homeNote').textContent = no; else this.show(null); }; rows.replaceChildren(); $('homeNote').textContent = '';
    const add = (name, note, act, raw) => { const b = button('', act), t = el('b', ''), s = el('span', note); t.append(el('i', `${rows.children.length + 1} · `), el('span', name)); if (raw) { const nick = el('span', raw); nick.setAttribute('translate', 'no'); t.append(' ', nick); } b.append(t, s); rows.append(b); };
    $('homeTitle').textContent = `Birtija: ${plot.mountain}`; $('homeMoney').textContent = `Imaš ${nice(pubs.profile.money)} €`;
    for (const who of pubs.on(plot)) add(who.mine ? 'Uđi u svoju birtiju' : 'Uđi kod:', pubs.partyIn(who) ? 'Tulum traje!' : Pub.tidy(who.pub) ? Pub.LEVELS[who.pub.level].name : 'još se pospremaju', () => { this.show(null); enter(plot, who); }, who.mine ? '' : who.nick);
    if (!mine) add('Kupi birtiju ovdje', `${nice(Pub.LEVELS[1].price)} € · ${Pub.LEVELS[1].note}`, () => say(buy(plot))); else if (mine.area !== plot.area) add('Preseli svoju birtiju ovamo', `${nice(Pub.MOVE)} € · sve što imaš seli s tobom`, () => say(move(plot)));
    rows.firstChild?.focus({ preventScroll: true });
  }
}
