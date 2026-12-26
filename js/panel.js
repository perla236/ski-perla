// The window for shops, huts and the bag. Prices and rules are in economy.js.
import { BAUBLE, PACKS } from './wintersave.js';
import { BARE, CAP, CATALOG, FOOD, SLOTS, STATS, WING_STATS, byId, bonuses, buy, levelOf, menuOf, xpFor } from './economy.js';
import { AIRBAGS, RARITY } from './catalog.js';
import { dishPicture, gearPicture } from './pictures.js';
import { nice } from './hud.js';
import { ENOUGH, stageOf } from './drink.js';
import { drawBob } from './bobpanel.js';
import { drawHome, drawTrophies } from './homepanel.js';
import { drawPub } from './pubpanel.js';
import { PRICES } from './pubsave.js';
import { drawPark, forgetPick } from './parkpanel.js';
const $ = (id) => document.getElementById(id), hex = (c) => '#' + c.toString(16).padStart(6, '0');
const el = (tag, text = '', cls = '') => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };
const button = (text, act, cls = '') => { const b = el('button', text, cls); b.type = 'button'; b.addEventListener('click', act); return b; };
const signed = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v);
/** Coloured list of what a piece changes. */
function chips(stats) {
  const c = el('span', '', 'chips');
  for (const [k, v] of Object.entries(stats).sort((a, b) => b[1] - a[1])) c.append(el('i', `${STATS[k] || WING_STATS[k]} ${signed(v)}`, v > 0 ? 'up' : 'down'));
  return c;
}

export class Panel {
  /** ctx: { profile, body, dress(trial), ride(slot), save, toggled(open), ate(dish), sound, arranged(grew) } */
  constructor(ctx) {
    this.ctx = ctx; this.open = false; this.turn = 0; this.tab = 'ski'; this.pick = null;
    $('panelClose').addEventListener('click', () => this.hide());
    addEventListener('keydown', (e) => {
      if (!this.open || (e.target.matches?.('input[type=text]') && e.code !== 'Escape')) return;
      if (['Escape', 'KeyI', 'KeyE'].includes(e.code) && !e.repeat) { e.preventDefault(); e.stopImmediatePropagation(); this.hide(); }
      else if (e.code === 'KeyA' || e.code === 'ArrowLeft') this.turn -= 0.25; else if (e.code === 'KeyD' || e.code === 'ArrowRight') this.turn += 0.25;
    }, true);
  }
  /** The camera shows the rider from the front, as in the editor. */
  get showroom() { return this.open && ['shop', 'bag'].includes(this.kind); }

  show(kind, stop) {
    this.kind = kind; this.stop = stop; this.open = true; this.pick = null;
    if (['ski', 'board'].includes(this.tab)) this.tab = this.ctx.profile.style;
    $('panel').hidden = false; $('panel').className = kind === 'goods' ? 'food' : kind; $('panelTitle').textContent = kind === 'bag' ? 'Inventar' : kind === 'home' ? 'Uređenje kolibe' : kind === 'trophies' ? 'Trofeji' : kind === 'pub' ? 'Moja birtija' : kind === 'park' ? 'Snowpark' : kind === 'bob' ? 'Radionica boba' : stop.name; if (kind === 'park') forgetPick();
    this.turnTo(); this.note(''); this.ctx.toggled(true); this.draw(); $('panelRows').scrollTop = 0; $('panelClose').focus({ preventScroll: true });
  }
  hide() {
    if (!this.open) return;
    this.open = false; $('panel').hidden = true;
    this.pick = null; this.ctx.dress();
    this.ctx.toggled(false);
  }
  note(text) { $('panelNote').textContent = text; }
  /** Backpacks are worn on the back. */
  turnTo() { this.turn = this.tab === 'pack' && this.kind !== 'food' ? 2.6 : 0; }

  draw() {
    const { profile } = this.ctx, rows = $('panelRows'), top = rows.scrollTop, food = this.kind === 'food', level = levelOf(profile.xp);
    $('panelMoney').textContent = nice(profile.money) + ' €'; $('panelLevel').textContent = `razina ${level}`;
    rows.replaceChildren(); $('panelTabs').replaceChildren(); $('panelFoot').replaceChildren(); $('panelSets').replaceChildren();
    if (food) this.food(rows); else if (this.kind === 'goods') this.goods(rows); else if (this.kind === 'home') drawHome(this); else if (this.kind === 'trophies') drawTrophies(this); else if (this.kind === 'pub') drawPub(this); else if (this.kind === 'park') drawPark(this); else if (this.kind === 'bob') drawBob(this);
    else {
      for (const slot in SLOTS) {
        const b = button(SLOTS[slot], () => { this.tab = slot; this.pick = null; this.turnTo(); this.ctx.dress({ [slot]: profile.gear[slot] }); this.note(''); this.draw(); rows.scrollTop = 0; });
        b.setAttribute('aria-pressed', String(slot === this.tab)); if (byId[profile.gear[slot]]) b.style.setProperty('--rare', RARITY[byId[profile.gear[slot]].rarity].color); $('panelTabs').append(b);
      }
      if (this.kind === 'bag') this.outfits();
      this.cards(rows, level); this.foot(level);
    }
    rows.scrollTop = top;
    const tabs = $('panelTabs'), now = tabs.querySelector('[aria-pressed=true]'); if (now) tabs.scrollLeft = now.offsetLeft - tabs.offsetLeft - (tabs.clientWidth - now.offsetWidth) / 2; // on a phone they are one long row
  }

  /** Every piece as a card with its picture; a click tries it on. */
  cards(rows, level) {
    const { profile } = this.ctx, slot = this.tab, bag = this.kind === 'bag', now = profile.gear[slot];
    const list = bag ? ['own', ...(BARE.includes(slot) ? ['none'] : []), ...CATALOG.filter((i) => i.slot === slot && profile.owned.includes(i.id)).map((i) => i.id)] : CATALOG.filter((i) => i.slot === slot && (!i.prize || profile.owned.includes(i.id))).map((i) => i.id);
    for (const id of list) {
      const it = byId[id], mine = !it || profile.owned.includes(id), card = button('', () => this.choose(id), 'card');
      card.style.setProperty('--rare', it ? RARITY[it.rarity].color : '#6f7896'); card.setAttribute('aria-pressed', String((this.pick || now) === id));
      card.append(id === 'none' ? el('span', 'bez', 'shot none') : gearPicture(profile, slot, id));
      card.append(el('small', it ? it.brand : id === 'none' ? '' : 'Tvoje'), el('b', it ? it.model : id === 'none' ? 'Ništa' : slot === 'wing' ? 'Na posudbu' : 'Početno'));
      card.append(el('em', now === id ? 'na tebi' : bag ? '' : mine ? 'imaš' : level < it.level ? `razina ${it.level}` : nice(it.price) + ' €', now === id ? 'on' : mine ? 'have' : level < it.level || profile.money < it.price ? 'no' : ''));
      card.addEventListener('dblclick', () => { if (mine) this.equip(id); });
      rows.append(card);
    }
    if (bag && list.length < 3) rows.append(el('p', 'Još opreme kupiš u dućanu: krug s oznakom € na radaru.', 'empty'));
  }
  choose(id) {
    this.pick = id; const { slot } = byId[id] || { slot: this.tab };
    this.ctx.dress({ [slot]: id }); this.note(''); this.draw();
    // Keep the keyboard where it was: the cards were drawn again.
    $('panelRows').querySelector('.card[aria-pressed=true]')?.focus({ preventScroll: true });
  }
  equip(id) { const { club } = this.ctx.profile, off = this.tab === 'jacket' && club.on && club.crest; if (off) club.on = false; this.ctx.profile.gear[this.tab] = id; this.pick = null; this.ctx.ride(this.tab); this.ctx.dress(); this.ctx.save(); this.ctx.sound(); this.draw(); if (off) this.note('Klupski dres je skinut. Vrati ga u Izazovi, Klub.'); }

  /** What the picked piece is, what it changes, and the button to buy or wear it. */
  foot(level) {
    const { profile, body } = this.ctx, slot = this.tab, now = profile.gear[slot], id = this.pick || now, it = byId[id], mine = !it || profile.owned.includes(id), foot = $('panelFoot');
    const info = el('div', '', 'info'), title = el('b', it ? it.name : id === 'none' ? 'Bez' : 'Tvoje početno');
    if (it) { const r = el('span', RARITY[it.rarity].name, 'rare'); r.style.setProperty('--rare', RARITY[it.rarity].color); title.append(r); }
    if (AIRBAGS.includes(id)) title.append(el('span', 'zračni jastuk', 'rare air'));
    info.append(title, it ? chips(it.stats) : el('small', id === 'none' ? (slot === 'helmet' ? 'Bez kacige padovi jače bole.' : 'Bez bonusa.') : slot === 'wing' ? 'Na liticama krilo dobiješ na posudbu. Svoje otvaraš bilo gdje: 3 pa skok i Space.' : 'Bez bonusa. Boje i kroj biraš u izborniku, pod Lik.'));
    if (it) {
      const paints = el('div', '', 'paints');
      it.colors.forEach(([a, b], i) => {
        const p = button('', () => { profile.paint[id] = i; if (mine) this.ctx.save(); this.ctx.dress(this.pick && { [slot]: id }); this.draw(); });
        p.style.setProperty('--c', hex(a)); p.style.setProperty('--d', hex(b)); p.setAttribute('aria-label', `Boja ${i + 1}`); p.setAttribute('aria-pressed', String(i === (profile.paint[id] || 0))); paints.append(p);
      });
      info.append(paints);
    }
    const act = mine ? button(now === id ? 'Na tebi' : id === 'none' ? 'Skini' : 'Obuci', () => this.equip(id), 'go') : button(level < it.level ? `Od razine ${it.level}` : `Kupi ${nice(it.price)} €`, () => {
      const paint = profile.paint[id] || 0, wrong = buy(profile, id);
      if (wrong) { this.note(wrong); return; }
      profile.paint[id] = paint; this.pick = null; this.note(`Kupljeno i obučeno: ${it.name}`); this.ctx.ride(slot); this.ctx.dress(); this.ctx.save(); this.ctx.sound(); this.draw();
    }, 'go');
    act.disabled = mine ? now === id : level < it.level || profile.money < it.price;
    if (!mine && level >= it.level && profile.money < it.price) act.textContent = `Fali ${nice(it.price - profile.money)} €`;
    const buyBox = el('div', '', 'act'); buyBox.append(act);
    // Totals with the picked piece on, compared to what is worn now.
    const style = ['ski', 'board'].includes(slot) ? slot : profile.style, was = bonuses(profile, style, body.bonus?.stats), will = bonuses(profile, style, body.bonus?.stats, { ...profile.gear, [slot]: id }), bars = el('div', '', 'bars'), air = slot === 'wing'; if (air) for (const k in WING_STATS) { was[k] = byId[now]?.stats[k] || 0; will[k] = it?.stats[k] || 0; }
    for (const [k, name] of Object.entries(air ? WING_STATS : STATS)) {
      const row = el('div'), bar = el('i'), fill = el('u'), diff = will[k] - was[k], v = will[k];
      fill.style.left = 50 + Math.min(0, v) / CAP * 50 + '%'; fill.style.width = Math.min(50, Math.abs(v) / CAP * 50) + '%'; fill.className = v < 0 ? 'down' : 'up'; bar.append(fill);
      row.append(el('span', name), bar, el('b', signed(v) + ' %'), el('em', diff ? (diff > 0 ? '▲' : '▼') + Math.abs(diff) : '', diff > 0 ? 'up' : 'down')); bars.append(row);
    }
    foot.append(info, buyBox, bars);
  }

  outfits() {
    const { profile } = this.ctx, box = $('panelSets');
    box.append(el('span', 'Kompleti'));
    profile.sets.forEach((set, i) => {
      const same = set && Object.keys(SLOTS).every((s) => set[s] === profile.gear[s]), b = button(set ? `Komplet ${i + 1}` : `Prazno ${i + 1}`, () => { profile.gear = { ...set }; this.pick = null; this.ctx.dress(); this.ctx.save(); this.ctx.sound(); this.draw(); this.note(`Obučen komplet ${i + 1}.`); });
      b.disabled = !set; b.setAttribute('aria-pressed', String(!!same));
      const keep = button('Spremi', () => { profile.sets[i] = { ...profile.gear }; this.ctx.save(); this.draw(); this.note(`Ovo što nosiš spremljeno je kao komplet ${i + 1}.`); }, 'keep'); keep.setAttribute('aria-label', `Spremi u komplet ${i + 1}`);
      const pair = el('div'); pair.append(b, keep); box.append(pair);
    });
  }

  /** Rockets and baubles from the Christmas market. */
  goods(rows) {
    const { profile, winter } = this.ctx, w = winter(), offer = (pic, name, text, price, go) => { const card = button('', () => { const no = go(); if (no) { this.note(no); return; } this.ctx.sound(); this.draw(); }, 'card dish'); card.disabled = profile.money < price; card.style.setProperty('--rare', '#ff5a4a'); card.append(dishPicture(pic), el('b', name), el('small', text), el('em', price + ' €', card.disabled ? 'no' : '')); rows.append(card); };
    PACKS.forEach(([n, price], i) => offer(i ? 'rakete' : 'raketa', `${n} raketa`, 'vide ih svi · tipka Z ili gumb Raketa', price, () => w.buy(i)));
    offer('kuglica', 'Kuglica na bor', 'visi na boru da je vide svi · +15 XP', BAUBLE, () => w.hang());
    this.note(`U ruksaku imaš raketa: ${profile.winter.rockets}`);
  }

  food(rows) {
    const { profile, body } = this.ctx, have = `Zdravlje ${Math.ceil(body.hp)} / ${body.max.hp} · stamina ${Math.ceil(body.stamina)} / ${body.max.stamina}`;
    const { who, menu, price } = this.stop, mine = !!who?.mine; if (mine) { const work = button('', () => this.ctx.work(), 'card dish'); work.style.setProperty('--rare', '#ffb03a'); work.append(dishPicture('pivo'), el('b', 'Stani za šank'), el('small', 'poslužuj goste i zaradi'), el('em', 'posao')); rows.append(work); }
    for (const id of who && menu ? menu : menuOf(this.stop.name, this.ctx.area(this.stop))) {
      const d = who && menu ? { ...FOOD[id], id, price: mine ? 0 : Math.max(1, Math.round(FOOD[id].price * PRICES[price].pay)) } : FOOD[id], card = button('', () => {
        if (profile.money < d.price) { this.note('Nemaš dovoljno novca.'); return; }
        if (d.alc && body.drunk > ENOUGH) { this.note('Konobar: dosta ti je za danas. Uzmi mlijeko.'); return; }
        const was = body.drunk; profile.money -= d.price; body.eat(d); if (who && menu && d.price) this.ctx.paid(this.stop, d.price); this.ctx.sound(); this.ctx.ate(d, was); this.hide();
      }, 'card dish');
      card.disabled = profile.money < d.price; card.style.setProperty('--rare', '#ff9d2e');
      card.append(dishPicture(id), el('b', d.name), el('small', [d.hp && `zdravlje +${d.hp}`, d.stamina && `stamina +${d.stamina}`].filter(Boolean).join(' · ')));
      if (d.bonus) card.append(el('small', d.bonus.text, 'bonus'));
      if (d.alc) card.append(el('small', d.alc > 24 ? 'žestoko' : 'alkohol', 'alc')); else if (d.cure === true) card.append(el('small', 'odmah trijezni', 'bonus')); else if (d.cure >= 15) card.append(el('small', 'malo trijezni', 'bonus'));
      card.append(el('em', mine ? 'kuća časti' : d.price + ' €', card.disabled ? 'no' : '')); rows.append(card);
    }
    this.note(have + (body.drunk ? ' · ' + stageOf(body.drunk).toLowerCase() : '') + (body.bonus ? ' · novi bonus zamjenjuje stari' : ''));
  }
}
export const progress = (profile) => { const l = levelOf(profile.xp), a = xpFor(l), b = xpFor(l + 1); return { level: l, part: (profile.xp - a) / (b - a), left: b - profile.xp }; };
