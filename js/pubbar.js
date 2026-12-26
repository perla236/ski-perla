// Standing behind the bar: what is on the screen, the keys and the view. The rules are in pubjob.js, the guests in pubroom.js.
import * as THREE from '../vendor/three.module.js';
import { FOOD } from './economy.js';
import { SLOTS, Shift, TIME, poured } from './pubjob.js';
import { rating } from './pubsave.js';
import { starText } from './pubpanel.js';
import { dishPicture } from './pictures.js';
const $ = (id) => document.getElementById(id), el = (tag, text = '', cls = '') => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; }, V = new THREE.Vector3();

export class Bar {
  /** ctx: { interior, pubs, sound(strength, freq), toggled(open), done(shift) } */
  constructor(ctx) {
    Object.assign(this, ctx); this.open = false; this.shift = null; this.cards = []; this.heads = SLOTS.map(() => { const e = el('div', '', 'want'), list = el('div'), bar = el('i'); bar.append(el('u')); e.append(list, bar); e.hidden = true; $('shiftWants').append(e); return e; });
    const digit = (e) => +(/^(?:Digit|Numpad)([1-8])$/.exec(e.code)?.[1] || 0) - 1;
    addEventListener('keydown', (e) => { if (!this.open) return; e.stopImmediatePropagation(); if (e.code === 'Tab' || digit(e) >= 0 || e.code === 'Space') e.preventDefault(); if (e.repeat) return; const n = digit(e); if (this.shift.over) { if (['Escape', 'KeyE', 'KeyX'].includes(e.code)) this.stop(); return; } if (n >= 0) this.shift.press(n); else if (['Escape', 'KeyX', 'KeyE'].includes(e.code)) this.stop(); }, true);
    addEventListener('keyup', (e) => { if (this.open && digit(e) >= 0) this.shift.release(); }, true); addEventListener('blur', () => this.shift?.release()); for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { if (this.open) this.shift.release(); }, true);
    $('shiftEnd').addEventListener('click', () => this.stop()); $('shiftMore').addEventListener('click', () => this.start()); $('shiftOut').addEventListener('click', () => this.stop());
  }
  start() {
    const b = this.pubs.mine; if (!b) return; if (this.shift) this.pay(); this.shift = new Shift({ menu: b.menu, rating: rating(b), pay: b.price }); const row = $('shiftCards'); row.replaceChildren();
    this.cards = b.menu.map((id, i) => { const c = el('button', '', 'pour'); c.type = 'button'; c.append(el('kbd', String(i + 1)), dishPicture(id), el('b', FOOD[id].name), el('small', poured(id) ? 'drži pa pusti' : 'klikni')); const fill = el('i'); fill.append(el('u')); c.append(fill); c.addEventListener('pointerdown', (e) => { e.preventDefault(); this.shift.press(i); if (c.hasPointerCapture(e.pointerId)) c.releasePointerCapture(e.pointerId); }); c.addEventListener('contextmenu', (e) => e.preventDefault()); row.append(c); return c; });
    $('shift').className = b.menu.length > 6 ? 'many' : ''; $('shiftDone').hidden = true; $('shiftNote').textContent = 'Pića natoči do crte: drži, pa pusti kad je puno. Hrana se grije sama.'; this.noteFor = 7; if (!this.open) { this.open = true; $('shift').hidden = false; this.interior.openBar(); this.toggled(true); }
  }
  /** Hands over what was earned, once. */
  pay() { const s = this.shift; this.shift = null; if (s && (s.money || s.lost)) this.done(s); }
  stop() { if (!this.open) return; this.pay(); this.open = false; $('shift').hidden = true; for (const h of this.heads) h.hidden = true; this.interior.closeBar(); this.toggled(false); }
  say(text) { $('shiftNote').textContent = text; this.noteFor = 1.6; }
  /** cam: moved behind the bar. */
  update(dt, cam) {
    const { shift: s, interior } = this, { room } = interior; if (!this.open || !s) return; if (!room?.bar) { this.stop(); return; } if (this.noteFor > 0 && (this.noteFor -= dt) <= 0) $('shiftNote').textContent = '';
    if (!s.over) s.update(dt); interior.drawBar(dt, s); const { bar } = room; cam.position.set(room.x + bar.x, room.y + 1.66, room.z + bar.z - 0.98); const fov = Math.max(50, Math.min(88, 2 * Math.atan(0.95 / cam.aspect) * 180 / Math.PI)); if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); } cam.lookAt(room.x + bar.x, room.y + (innerHeight < 480 ? 1.68 : 1.36), room.z + bar.z + 1.1); cam.updateMatrixWorld();
    for (const e of s.events.splice(0)) {
      if (e.k === 'served') { this.sound(0.45, e.good ? 1100 + 90 * Math.min(6, e.combo) : 600); this.say(e.good ? `+${e.got} €${e.combo > 1 ? ` · niz ${e.combo}` : ''}` : `+${e.got} € · nije do crte`); }
      else if (e.k === 'spill') { this.sound(0.5, 160); this.say('Prelilo se!'); } else if (e.k === 'lost') { this.sound(0.5, 120); this.say('Gost je otišao žedan.'); } else if (e.k === 'nobody') { this.sound(0.3, 200); this.say('To nitko nije naručio.'); } else if (e.k === 'start') this.sound(0.2, e.pour ? 1500 : 420);
      else if (e.k === 'end') { const { stars } = s; $('shiftStars').textContent = starText(stars); $('shiftSum').textContent = `Zarada: ${s.money} € · posluženo: ${s.served} · otišlo: ${s.lost} · najduži niz: ${s.best}`; $('shiftDone').hidden = false; $('shiftMore').focus({ preventScroll: true }); this.sound(0.8, 900); }
    }
    $('shiftTime').firstElementChild.style.width = s.left / TIME * 100 + '%'; const cash = `${s.money} €`; if ($('shiftCash').textContent !== cash) $('shiftCash').textContent = cash;
    this.cards.forEach((c, i) => { const on = s.cup?.id === s.menu[i]; c.classList.toggle('on', on); c.lastChild.firstChild.style.height = on ? Math.min(100, s.cup.fill * 85) + '%' : '0'; });
    this.heads.forEach((h, slot) => {
      const g = s.guests.find((g) => g.slot === slot && g.state === 'wait'); h.hidden = !g || s.over; if (!g) { h.key = ''; return; } const key = g.wants.join(); if (h.key !== key) { h.key = key; h.firstChild.replaceChildren(...g.wants.map((id) => { const e = el('span'); e.append(dishPicture(id), el('kbd', String(s.menu.indexOf(id) + 1))); return e; })); }
      V.set(room.x + bar.x + SLOTS[slot], room.y + 2.02, room.z + bar.z + 1.02).project(cam); const half = 44 * g.wants.length + 6; h.style.left = Math.max(half, Math.min(innerWidth - half, (V.x + 1) * innerWidth / 2)) + 'px'; h.style.top = Math.max((innerHeight < 480 ? 40 : 62) + h.offsetHeight, (1 - V.y) * innerHeight / 2) + 'px'; const k = g.left / g.most; h.lastChild.firstChild.style.width = k * 100 + '%'; h.classList.toggle('late', k < 0.35);
    });
  }
}
