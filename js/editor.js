// Character editor in the menu. Changes show on the rider at once.
import { OPTIONS, TABS, cleanNick, randomLook } from './profile.js';
import { covered } from './economy.js';
const $ = (id) => document.getElementById(id), hex = (v) => '#' + v.toString(16).padStart(6, '0');

export class Editor {
  constructor(profile, onChange) {
    this.open = false; this.turn = 0; this.rows = []; this.tab = 'body'; this.profile = profile;
    const { look } = profile, set = (key, value) => { if (key === 'sex' && value !== look.sex) this.swap(look, value); look[key] = value; this.mark(); onChange(); };
    for (const [tab, name] of Object.entries(TABS)) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.dataset.tab = tab;
      b.addEventListener('click', () => { this.tab = tab; this.mark(); $('options').scrollTop = 0; }); $('editTabs').append(b);
    }
    for (const o of OPTIONS) {
      const row = document.createElement('div'), name = document.createElement('span'), list = document.createElement('div');
      row.className = 'opt'; name.textContent = o.label; list.setAttribute('role', 'group'); list.setAttribute('aria-label', o.label);
      const entries = o.colors ? [...o.colors.map((c) => [c, null]), ...(o.none ? [[null, 'Bez']] : [])] : Object.entries(o.choices);
      for (const [value, text] of entries) {
        const b = document.createElement('button');
        b.type = 'button'; b.value_ = value;
        if (text) b.textContent = text; else { b.className = 'swatch'; b.style.setProperty('--c', hex(value)); b.setAttribute('aria-label', `${o.label} ${hex(value)}`); }
        b.addEventListener('click', () => set(o.key, value)); list.append(b);
      }
      let free = null;
      if (o.free) {
        free = document.createElement('input'); free.type = 'color'; free.title = 'Bilo koja boja'; free.setAttribute('aria-label', `${o.label}, bilo koja boja`);
        free.addEventListener('input', () => set(o.key, parseInt(free.value.slice(1), 16))); list.append(free);
      }
      row.append(name, list); $('options').append(row); this.rows.push({ o, row, list, free });
    }
    $('nick').value = $('nick2').value = profile.nick;
    for (const id of ['nick', 'nick2']) $(id).addEventListener('input', () => {
      profile.nick = cleanNick($(id).value); $(id === 'nick' ? 'nick2' : 'nick').value = profile.nick; onChange();
    });
    $('dice').addEventListener('click', () => { Object.assign(look, randomLook()); this.mark(); onChange(); });
    $('turnL').addEventListener('click', () => { this.turn -= 0.6; });
    $('turnR').addEventListener('click', () => { this.turn += 0.6; });
    this.mark();
  }
  /** The other body comes with its own hair and figure; switching back brings the old ones. */
  swap(look, to) {
    const back = this.other?.sex === to ? this.other : to === 'woman' ? { figure: 'waist', hair: ['short', 'side', 'mohawk', 'bald'].includes(look.hair) ? 'long' : look.hair } : { figure: 'straight', hair: 'short' };
    this.other = { sex: look.sex, figure: look.figure, hair: look.hair };
    look.figure = back.figure; look.hair = back.hair;
  }
  /** Close-up of the head for its own pages. */
  get close() { return this.open && (this.tab === 'face' || this.tab === 'head'); }
  mark() {
    const { look } = this.profile, hidden = covered(this.profile), here = this.rows.filter((r) => r.o.tab === this.tab);
    $('covered').hidden = !here.some((r) => hidden.has(r.o.key));
    for (const b of $('editTabs').children) b.setAttribute('aria-pressed', String(b.dataset.tab === this.tab));
    for (const { o, row, list, free } of this.rows) {
      for (const b of list.children) if (b !== free) b.setAttribute('aria-pressed', String(b.value_ === look[o.key]));
      if (free) { free.value = hex(look[o.key] ?? 0); free.classList.toggle('on', look[o.key] !== null && !o.colors.includes(look[o.key])); }
      // Hide what would have no effect.
      row.hidden = o.tab !== this.tab || hidden.has(o.key) || (o.key === 'beard' && look.sex === 'woman') || (['lid', 'lid2'].includes(o.key) && look.head === 'hair' && !hidden.has('head')) || (o.key === 'scarf' && look.neck === 'none') || (o.key === 'packColor' && look.pack === 'none');
    }
  }
  show(open) { this.open = open; this.turn = 0; $('editor').hidden = !open; if (open) this.mark(); }
}
