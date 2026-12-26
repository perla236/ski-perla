import { lang, setLang } from './lang.js';
// Settings, the list of controls, the pause menu and the list of players.
const $ = (id) => document.getElementById(id), KEY = 'skigame.settings';
const el = (tag, text = '', cls = '') => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };

// ---- Settings of this device, shared by everyone who plays on it
const DEFAULTS = { sound: 1, music: 0.7, mouse: 1, buzz: true, quality: 'auto', radar: true, names: true, events: true, snow: true, sway: true, ghost: 'best' };
export const settings = { ...DEFAULTS };
try {
  const s = JSON.parse(localStorage.getItem(KEY)) || {};
  for (const k of ['sound', 'music']) if (s[k] >= 0 && s[k] <= 1) settings[k] = s[k];
  if (s.mouse >= 0.3 && s.mouse <= 2.5) settings.mouse = s.mouse;
  if (['auto', 'high', 'low'].includes(s.quality)) settings.quality = s.quality;
  if (['best', 'next', 'own', 'off'].includes(s.ghost)) settings.ghost = s.ghost;
  for (const k of ['radar', 'names', 'buzz', 'events', 'snow', 'sway']) if (typeof s[k] === 'boolean') settings[k] = s[k];
} catch { /* first visit or blocked storage */ }

const FIELDS = [
  { key: 'sound', label: 'Zvuk', range: [0, 1] }, { key: 'music', label: 'Radio', range: [0, 1] }, { key: 'mouse', label: 'Brzina pogleda', range: [0.3, 2.5] },
  { key: 'quality', label: 'Slika', choices: { auto: 'Automatski', high: 'Najbolja', low: 'Najbrža' } },
  { key: 'radar', label: 'Radar', choices: { true: 'Da', false: 'Ne' } }, { key: 'names', label: 'Popis ekipe gore lijevo', choices: { true: 'Da', false: 'Ne' } },
  { key: 'ghost', label: 'Duh u utrci', choices: { best: 'Najbolji', next: 'Prvi ispred mene', own: 'Moj rekord', off: 'Bez duha' } },
  { key: 'events', label: 'Slučajni događaji', choices: { true: 'Da', false: 'Ne' } },
  { key: 'snow', label: 'Grudanje s drugima', choices: { true: 'Da', false: 'Ne' } },
  { key: 'sway', label: 'Ljuljanje nakon alkohola', choices: { true: 'Da', false: 'Ne' } },
  { key: 'buzz', label: 'Vibracija', choices: { true: 'Da', false: 'Ne' } },
];
export function buildSettings(changed, openRide) {
  const box = $('settings'), tongue = el('div', '', 'set'), pick = el('div', '', 'seg'); pick.translate = false; pick.setAttribute('role', 'group'); pick.setAttribute('aria-label', 'Jezik / Language');
  for (const [id, name] of [['hr', 'Hrvatski'], ['en', 'English']]) { const b = el('button', name); b.type = 'button'; b.setAttribute('aria-pressed', String(id === lang)); b.addEventListener('click', () => { if (id !== lang) setLang(id); }); pick.append(b); }
  tongue.append(el('span', 'Jezik'), pick); box.append(tongue);
  for (const f of FIELDS) {
    const row = el(f.range ? 'label' : 'div', '', 'set'); row.append(el('span', f.label));
    const done = () => { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* blocked storage */ } changed(); };
    if (f.range) {
      const input = el('input'), out = el('b'), show = () => { out.textContent = Math.round(settings[f.key] * 100) + ' %'; };
      Object.assign(input, { type: 'range', min: f.range[0], max: f.range[1], step: 0.05, value: settings[f.key] });
      input.addEventListener('input', () => { settings[f.key] = +input.value; show(); done(); }); show(); row.append(input, out);
    } else {
      const list = el('div', '', 'seg');
      const mark = () => { for (const b of list.children) b.setAttribute('aria-pressed', String(b.dataset.v === String(settings[f.key]))); };
      for (const [v, text] of Object.entries(f.choices)) { const b = el('button', text); b.type = 'button'; b.dataset.v = v; b.addEventListener('click', () => { settings[f.key] = v === 'true' ? true : v === 'false' ? false : v; mark(); done(); }); list.append(b); }
      list.setAttribute('role', 'group'); list.setAttribute('aria-label', f.label); mark(); row.append(list);
    }
    box.append(row);
  }
  const ride = el('button', 'Osjećaj vožnje', 'plain'); ride.type = 'button'; ride.addEventListener('click', openRide); box.append(ride);
}

// ---- Controls
const CONTROLS = {
  'Vožnja': [['A D', 'zavoj'], ['W', 'zalet i spust'], ['S', 'kočenje'], ['Space', 'drži pa pusti za skok'], ['Shift', 'manual, ravnoteža W S'], ['1 2', 'skije, snowboard'], ['B', 'natrag na stazu'], ['Enter', 'natrag na vrh']],
  'U zraku': [['A D', 'rotacija'], ['W S', 'frontflip, backflip'], ['Q E C', 'grab'], ['Q + E', 'dvostruki grab'], ['A D', 'ravnoteža na railu']],
  'Padobran i krilo': [['F', 'iskoči iz helića, u letu sklopi'], ['Space', 'otvori u zraku'], ['A D', 'skretanje'], ['W', 'obrušavanje'], ['S', 'kočenje i dizanje'], ['Space + A D', 'okret krilom'], ['3', 'krilo ili padobran na leđa']],
  'Planina': [['E', 'žičara, vučnica, utrka, dućan, koliba, ski pomoć'], ['F', 'skini ili stavi opremu'], ['Shift', 'trčanje pješice'], ['I', 'inventar'], ['K', 'karta i cilj'], ['V', 'heli taxi, u najmu produžetak'], ['G', 'uđi u utrku ili događaj'], ['X', 'odustani od utrke ili smjene'], ['L', 'izazovi, sponzori, dvoboji']],
  'Vozila': [['E', 'uđi ili siđi, i kod prijatelja'], ['W S', 'gas i kočnica, heli naprijed i nazad'], ['A D', 'skretanje'], ['Space', 'heli gore, ratrak freza'], ['Shift', 'heli dolje']],
  'Timske igre': [['W A S D', 'klizanje, u biatlonu odguravanje i skretanje'], ['Space', 'hokej: drži pa pusti za udarac, biatlon: pucaj'], ['Q', 'hokej: dodaj ili traži pak'], ['Shift', 'sprint'], ['G', 'druga momčad dok se čeka']],
  'Foto lov': [['4', 'podigni ili spusti fotoaparat'], ['W A S D', 'šuljanje s fotoaparatom'], ['Kotačić', 'zum, može i Shift i Q'], ['Space', 'slikaj, može i lijevi gumb miša'], ['Y', 'pas nanjuši životinje']],
  'Lavine': [['E', 'povuci zračni jastuk iz ruksaka'], ['Space', 'kopaj prema gore kad te zatrpa'], ['E', 'iskopaj onoga do koga te vodi uređaj'], ['K', 'na karti piše koliko je opasno']],
  'Bob': [['Space', 'guraj u ritmu, pa uskoči'], ['A D', 'vozač upravlja, posada se naginje u zavoj'], ['Space S', 'kočničar koči iza cilja'], ['G', 'drugo mjesto u bobu dok se čeka'], ['E', 'radionica: boje i dijelovi']],
  'Ekipa i ostalo': [['Q', 'drži pa pusti: gruda, u birtiji nazdravi'], ['Miš', 'lijevi gumb gruda, desni geste'], ['C', 'geste i lovice'], ['Y', 'pas: neka traži, ili natrag k tebi'], ['E', 'pomazi psa kad stojiš'], ['Z', 'raketa sa sajma'], ['Tab', 'igrači i ljestvica'], ['T', 'chat'], ['J', 'skoči do ekipe'], ['U', 'replay i foto'], ['R', 'radio'], ['M', 'zvuk'], ['Esc', 'pauza'], ['H', 'pokaži ili sakrij kontrole'], ['O N', 'proba: vrijeme, +3 sata']],
};
const THUMBS = {
  'Lijevi palac': [['◄ ►', 'zavoj, u zraku rotacija'], ['▲', 'zalet i spust, u zraku frontflip'], ['▼', 'kočenje, u zraku backflip'], ['◄ ►', 'ravnoteža na railu'], ['▲ ▼', 'ravnoteža u manualu']],
  'Desni palac': [['Skok', 'drži pa pusti'], ['Manual', 'drži u vožnji'], ['Trči', 'drži pješice'], ['Skini', 'oprema na leđa, u mjestu'], ['Pogled', 'povuci po praznom dijelu ekrana']],
  'Timske igre': [['Šut', 'drži pa pusti'], ['Dodaj', 'suigraču, ili traži pak'], ['Sprint', 'drži'], ['Pali', 'palcem ciljaj, pa pucaj']],
  'Foto lov': [['Foto', 'kad stojiš: podigni fotoaparat'], ['Zum', 'drži plus ili minus'], ['Slikaj', 'kad je životinja u kadru'], ['Joystick', 'šuljanje pješice']],
  'Lavine': [['Natpis', 'dodirni ga: zračni jastuk ili kopanje'], ['Kopaj', 'tapkaj kad te zatrpa'], ['Karta', 'na njoj piše koliko je opasno']],
  'Bob': [['Guraj', 'dodiruj u ritmu'], ['Uskoči', 'kad se gumb promijeni'], ['◄ ►', 'upravljaj ili se naginji'], ['Koči', 'kočničar iza cilja']],
  'U zraku': [['Grab', 'tri gumba, drži pa pusti prije doskoka'], ['Dvostruki', 'palac između prva dva']],
  'Vozila': [['Joystick', 'gas, kočnica i skretanje'], ['Gore Dolje', 'visina helikoptera'], ['Freza', 'na ratraku, digni ili spusti'], ['Natpis', 'ulazak, silazak i produženje najma'], ['Karta', 'odaberi cilj pa Heli taxi']],
  'Padobran i krilo': [['Iskoči', 'iz helića visoko iznad tla'], ['Otvori', 'u zraku, kad je nešto na leđima'], ['▲ ▼', 'obrušavanje, kočenje i dizanje'], ['Okret', 'drži uz skretanje'], ['Krilo', 'svoje krilo na leđa']],
  'Ekipa': [['Gruda', 'drži pa pusti, u birtiji Živjeli'], ['Geste', 'mahni, pleši, pokreni lovice ili pošalji psa'], ['Raketa', 'kad je imaš, sa sajma']],
  'Ostalo': [['Natpis', 'dodirni žičaru, utrku ili dućan kad se pojavi'], ['Karta', 'dodirni mjesto, strelice vode do njega'], ['Pauza', 'izazovi, replay i foto, inventar, igrači, ljestvica, povratak na stazu']],
};
/** thumbs: for a touch screen */
export function controlsList(thumbs) {
  const box = el('div', '', 'controls');
  for (const [name, rows] of Object.entries(thumbs ? THUMBS : CONTROLS)) {
    const part = el('section'), list = el('dl'); part.append(el('h3', name), list);
    for (const [keys, what] of rows) { const dt = el('dt'); for (const k of keys.split(' ')) dt.append(k === '+' ? '+' : el('kbd', k)); list.append(dt, el('dd', what)); }
    box.append(part);
  }
  return box;
}

/** rows: [{ nick, level, style, where, me, go }] */
export function playersTable(rows) {
  const table = el('table', '', 'people'), head = el('tr');
  for (const t of ['Igrač', 'Razina', 'Vozi', 'Gdje je']) head.append(el('th', t)); table.append(head);
  for (const r of rows) {
    const tr = el('tr', '', r.me ? 'me' : ''), last = el('td');
    if (r.go) { const b = el('button', 'Skoči do'); b.type = 'button'; b.addEventListener('click', r.go); last.append(b); }
    tr.append(el('td', r.nick), el('td', String(r.level)), el('td', r.style), el('td', r.where), last); table.append(tr);
  }
  return table;
}

/** A column of buttons beside one open page. Used by both the main menu and the pause menu. */
export class Pages {
  /** pages: { name: element }, opened(name or '') */
  constructor(nav, body, pages, opened = () => {}) {
    Object.assign(this, { nav, body, pages, opened }); this.now = '';
    for (const b of nav.querySelectorAll('[data-page]')) b.addEventListener('click', () => this.show(this.now === b.dataset.page ? '' : b.dataset.page));
  }
  show(name) {
    this.now = name;
    for (const [k, e] of Object.entries(this.pages)) { e.hidden = k !== name; if (k === name) this.body.append(e); } // settings and controls move between the two menus
    this.body.hidden = !name;
    for (const b of this.nav.querySelectorAll('[data-page]')) b.setAttribute('aria-expanded', String(b.dataset.page === name));
    this.opened(name);
  }
}
