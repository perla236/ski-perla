import { promille, stageOf } from './drink.js';
import { STYLES, TUNE, TUNE_DEFS, saveTune } from './config.js';
import { SNOW_NAMES } from './snow.js';
const $ = (id) => document.getElementById(id);

/** 12345 as 12 345. */
export const nice = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ' ');

export class Hud {
  constructor() {
    this.timer = 0; this.shown = '';
    for (const [key, label, min, max] of TUNE_DEFS) {
      const row = document.createElement('label'), input = document.createElement('input'), val = document.createElement('b');
      row.append(label, input, val);
      Object.assign(input, { type: 'range', min, max, step: 0.05, value: TUNE[key] });
      const show = () => { val.textContent = Math.round(TUNE[key] * 100) + '%'; };
      input.addEventListener('input', () => { TUNE[key] = +input.value; show(); saveTune(); });
      input.addEventListener('change', () => input.blur()); // keep A/D for riding, not for the slider
      row.reset = () => { TUNE[key] = 1; input.value = 1; show(); };
      show(); $('sliders').append(row);
    }
    $('tuneClose').addEventListener('click', (e) => { $('tune').hidden = true; e.target.blur(); });
    $('tuneReset').addEventListener('click', (e) => { for (const r of $('sliders').children) r.reset(); saveTune(); e.target.blur(); });
  }

  toggleTune() { $('tune').hidden = !$('tune').hidden; return !$('tune').hidden; }

  zone(z) {
    $('zoneName').textContent = z.name; $('zoneNote').toggleAttribute('translate', false); if (z.nick) $('zoneNote').setAttribute('translate', 'no'); $('zoneNote').textContent = z.nick || z.note;
    $('zone').style.setProperty('--zone', z.color === 0x15161c ? '#ffffff' : '#' + z.color.toString(16).padStart(6, '0'));
    $('zone').className = 'on'; this.zoneTimer = 4;
  }

  /** Context hint such as "E: žičara". Empty hides it. */
  prompt(text) {
    if (this.thumbs) text = text.replace(/^([EGVQ34]): (.)/, (_, k, c) => { this.tap = (/\d/.test(k) ? 'Digit' : 'Key') + k; return c.toUpperCase(); }); // on a phone the hint itself is the button
    if (text === this.hint) return;
    this.hint = text; $('prompt').textContent = text; $('prompt').hidden = !text;
  }

  message(big, small = '', kind = '') {
    $('big').textContent = big; $('small').textContent = small;
    $('msg').className = 'on ' + kind; this.timer = 2.2;
  }

  /** Running combo, the balance bar and the points so far. */
  tricks(dt, t, p) {
    const live = t.active || t.hold, names = [...t.items.map((i) => i.name), ...(t.hold ? [t.hold.name] : [])];
    if (live) { this.show('comboNames', names.slice(-5).join(' + ')); this.show('comboPoints', `${nice(t.points)}${t.mult > 1 ? ' × ' + t.mult : ''}`); this.comboTime = 0; $('combo').className = 'on'; }
    else if (this.comboTime > 0 ? (this.comboTime -= dt) <= 0 : $('combo').className === 'on') $('combo').className = '';
    const wobble = p.manual || p.grinding;
    $('balance').hidden = !wobble;
    if (wobble) { $('needle').style.left = 50 - p.balance * 50 + '%'; $('balance').className = Math.abs(p.balance) > 0.65 ? 'bad' : ''; this.show('balanceHint', this.thumbs ? (p.grinding ? '◄ joystick ►' : '▲ joystick ▼') : p.grinding ? 'A / D' : 'W / S'); }
  }
  life(body, profile, level) {
    for (const k of ['hp', 'stamina']) { const n = Math.ceil((body[k] / body.max[k]) * 100); if (this[k] !== n) { this[k] = n; $(k + 'Bar').style.width = n + '%'; $(k + 'Bar').parentElement.classList.toggle('low', n < 25); } }
    this.show('money', nice(profile.money) + ' €'); this.show('level', `RAZINA ${level}`);
    this.show('bonus', [body.bonus && `${body.bonus.name} ${Math.ceil(body.bonus.left)} s`, body.cheer && `Živjeli ${Math.ceil(body.cheer.left)} s`, body.drunk > 0.5 && `${stageOf(body.drunk)} ${promille(body.drunk)} ‰`].filter(Boolean).join(' · '));
  }
  comboEnd(points, names, kind) { this.show('comboNames', names); this.show('comboPoints', points); $('combo').className = 'on ' + kind; this.comboTime = 1.8; }
  show(id, text) { if ((this.texts ??= {})[id] !== text) { this.texts[id] = text; $(id).textContent = text; } }

  /** ride: what to show instead of the skis, e.g. the vehicle */
  update(dt, p, ride) {
    const kmh = Math.round(p.speed * 3.6);
    if (kmh !== this.kmh) { this.kmh = kmh; $('speed').textContent = kmh; }
    const tag = ride || [p.onFoot ? 'PJEŠICE' : p.sport === 1 ? 'KLIZALJKE' : STYLES[p.style].name, p.fakie && !p.airborne && p.mode !== 'crash' ? 'SWITCH' : '', p.mode === 'ground' && !p.onFoot ? (p.snow?.bury > 0.45 ? 'NAGNI SE NATRAG' : SNOW_NAMES[p.snow?.now.kind] || '') : ''].filter(Boolean).join(' · ');
    if (tag !== this.shown) { this.shown = tag; $('gear').textContent = tag; }
    $('charge').style.transform = `scaleX(${p.charge})`;
    $('alt').textContent = Math.round((p.inside ? p.inside.stop.y : p.pos.y) + 1625) + ' m';
    if (this.zoneTimer > 0 && (this.zoneTimer -= dt) <= 0) $('zone').className = '';
    if (this.timer > 0 && (this.timer -= dt) <= 0) $('msg').classList.remove('on');
  }
}
