// The window of a snowpark: a plan on which pieces are moved, the shop for new ones, looks and best runs. Rules are in parksave.js.
import { EXTRAS, HALF, LENGTH, MOST, OPEN, PIECES, TINTS, TURN, addPiece, buyExtra, fits, movePiece, openPark, storePiece, stored, tintPark } from './parksave.js';
import { parkPicture } from './pictures.js';
import { nice } from './hud.js';
const $ = (id) => document.getElementById(id), hex = (c) => '#' + c.toString(16).padStart(6, '0');
const el = (tag, text = '', cls = '') => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };
const button = (text, act, cls = '') => { const b = el('button', text, cls); b.type = 'button'; b.addEventListener('click', act); return b; };
const raw = (e) => { e.setAttribute('translate', 'no'); return e; };
let tab = 'build', pick = -1, now = null;

/** Drawn into the Panel. panel.stop: { q: the strip, name } ; panel.ctx.parks: Parks; panel.ctx.built(): something changed. */
export function drawPark(panel) {
  const { profile, parks } = panel.ctx, { q } = panel.stop, rows = $('panelRows'), home = profile.home?.area === q.area ? profile.home : null, park = home?.park; now = panel;
  const done = (no, text) => { if (no) { panel.note(no); return false; } panel.ctx.save(); panel.ctx.sound(); panel.ctx.built(); panel.note(text); panel.draw(); return true; };
  const card = (name, picture, note, price, state, act) => { const c = button('', act, 'card'); c.style.setProperty('--rare', '#ff4f9a'); c.setAttribute('aria-pressed', String(state === 'odabrano' || state === 'kupljeno')); c.append(picture, el('b', name)); if (note) c.append(el('small', note)); c.append(el('em', state || nice(price) + ' €', state === 'odabrano' || state === 'kupljeno' ? 'on' : state ? 'have' : profile.money < price ? 'no' : '')); rows.append(c); return c; };
  const tabs = park ? [['build', 'Slaganje'], ['looks', 'Izgled'], ['tops', 'Rekordi']] : [['tops', 'Rekordi']]; if (!tabs.some(([id]) => id === tab)) tab = tabs[0][0];
  if (home && !park) {
    const c = button('', () => { tab = 'build'; pick = -1; done(openPark(profile), 'Park je otvoren! Povuci elemente po planu.'); }, 'card'); c.style.setProperty('--rare', '#ff4f9a'); c.append(parkPicture('table1'), el('b', 'Otvori svoj park'), el('small', 'u cijeni su mala skakaonica, box i rail'), el('em', nice(OPEN) + ' €', profile.money < OPEN ? 'no' : '')); rows.append(c); others(panel, rows, q); return;
  }
  if (!home) { rows.append(el('p', profile.home ? 'Tvoj park je uz tvoju kolibu, na drugoj planini. Preseli kolibu ovamo i park seli s njom.' : 'Ovdje park slaže onaj tko ima kolibu na ovoj planini. Svoju kolibu možeš kupiti, na karti je zelena kućica.', 'empty')); others(panel, rows, q); return; }
  for (const [id, label] of tabs) { const b = button(label, () => { tab = id; panel.note(''); panel.draw(); rows.scrollTop = 0; }); b.setAttribute('aria-pressed', String(id === tab)); $('panelTabs').append(b); }
  if (tab === 'tops') { others(panel, rows, q); return; }
  if (tab === 'looks') {
    for (const [id, t] of Object.entries(TINTS)) { const s = el('span', '', 'shot tone'); s.style.setProperty('--c', hex(t.color)); card(t.name, s, '', t.price, park.tint === id ? 'odabrano' : park.tints.includes(id) ? 'imaš' : '', () => done(tintPark(profile, id), 'Obojeno.')); }
    for (const [id, x] of Object.entries(EXTRAS)) { const c = card(x.name, parkPicture(id), x.note, x.price, park.extra.includes(id) ? 'kupljeno' : '', () => done(buyExtra(profile, id), 'Kupljeno i postavljeno.')); c.disabled = park.extra.includes(id); }
    return;
  }
  if (pick >= park.list.length) pick = -1;
  rows.append(plan(panel, park, done));
  for (const [id, it] of Object.entries(PIECES)) { const n = stored(park, id); card(it.name, parkPicture(id), it.note, it.price, n > 0 ? `u spremištu: ${n}` : '', () => { const no = addPiece(profile, id); if (!no) pick = park.list.length - 1; if (done(no, n > 0 ? 'Postavljeno. Povuci ga po planu gdje želiš.' : 'Kupljeno i postavljeno. Povuci ga po planu gdje želiš.')) rows.scrollTop = 0; }); }
  $('panelFoot').append(el('small', `${park.list.length} / ${MOST} elemenata`));
}
/** The strip from above, uphill on the left. Moving keeps to whole metres. */
function plan(panel, park, done) {
  const wrap = el('div', '', 'plan'), field = el('div', '', 'field'), start = el('span', 'START', 'from'), end = el('span', 'CILJ', 'to'); field.append(start, end); wrap.append(field);
  const X = (s) => (s / LENGTH) * 100, Y = (w) => ((HALF - w) / (HALF * 2)) * 100; // w grows to the left of the rider, which is up on the plan
  const bits = park.list.map((o, i) => {
    const { L, W, kind } = PIECES[o[0]], b = button('', () => {}, 'bit ' + (['rail', 'box', 'log'].includes(kind) ? 'thin' : '')); b.title = PIECES[o[0]].name; b.setAttribute('aria-label', PIECES[o[0]].name); b.setAttribute('aria-pressed', String(i === pick)); b.append(el('i'));
    const set = ([, s, w, t]) => { b.style.left = X(s) + '%'; b.style.top = Y(w) + '%'; b.style.width = X(L) + '%'; b.style.height = Math.max(4.5, (W / (HALF * 2)) * 100) + '%'; const box = field.getBoundingClientRect(), k = box.width ? (box.height / (HALF * 2)) / (box.width / LENGTH) : 2; b.style.transform = `translateY(-50%) rotate(${-Math.atan(Math.tan(t * TURN) * k)}rad)`; }; set(o); requestAnimationFrame(() => set(park.list[i] || o));
    b.style.setProperty('--c', hex(TINTS[park.tint].color)); field.append(b);
    b.addEventListener('pointerdown', (e) => {
      if (e.button) return; e.preventDefault(); b.setPointerCapture(e.pointerId); const box = field.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY, from = [...park.list[i]]; let to = from, moved = false;
      if (pick !== i) { pick = i; for (const q of bits) q.setAttribute('aria-pressed', String(q === b)); foot(panel, park, done, wrap); }
      const move = (m) => { const ds = Math.round(((m.clientX - x0) / box.width) * LENGTH), dw = -Math.round(((m.clientY - y0) / box.height) * HALF * 2); to = [from[0], from[1] + ds, from[2] + dw, from[3]]; moved ||= !!(ds || dw); set(to); b.classList.toggle('wrong', !fits(park.list, to, i)); };
      const up = (m) => { b.removeEventListener('pointermove', move); b.removeEventListener('pointerup', up); b.removeEventListener('pointercancel', up); if (!moved) return; const no = m.type === 'pointercancel' ? 'Vraćeno.' : movePiece(park, i, ...to.slice(1)); if (no) { b.classList.remove('wrong'); set(from); panel.note(no); } else done('', 'Pomaknuto.'); };
      b.addEventListener('pointermove', move); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    });
    b.addEventListener('focus', () => { if (pick !== i && b.matches(':focus-visible')) { pick = i; for (const q of bits) q.setAttribute('aria-pressed', String(q === b)); foot(panel, park, done, wrap); } });
    return b;
  });
  foot(panel, park, done, wrap); return wrap;
}
/** Buttons for the chosen piece, under the plan. */
function foot(panel, park, done, wrap) {
  wrap.querySelector('.tools')?.remove(); const bar = el('div', '', 'tools'), o = park.list[pick]; wrap.append(bar);
  if (!o) { bar.append(el('span', park.list.length ? 'Klikni element na planu i povuci ga.' : 'Park je prazan. Odaberi element ispod.')); return; }
  bar.append(el('b', PIECES[o[0]].name)); for (const [label, name, ds, dw, dt] of STEPS) { const b = button(label, () => nudge(ds, dw, dt)); b.title = name; b.setAttribute('aria-label', name); bar.append(b); }
  bar.append(button('U spremište', () => { storePiece(park, pick); pick = -1; done('', 'U spremištu je, vraćaš ga besplatno.'); }));
}
const STEPS = [['◄', 'uzbrdo', -1, 0, 0], ['►', 'nizbrdo', 1, 0, 0], ['▲', 'ulijevo', 0, 1, 0], ['▼', 'udesno', 0, -1, 0], ['↺', 'zakreni ulijevo', 0, 0, 1], ['↻', 'zakreni udesno', 0, 0, -1]];
function nudge(ds, dw, dt) {
  const panel = now, park = panel.ctx.profile.home?.park, o = park?.list[pick]; if (!o) return; const no = movePiece(park, pick, o[1] + ds, o[2] + dw, o[3] + dt); if (no) { panel.note(no); return; }
  panel.ctx.save(); panel.ctx.built(); panel.note(''); panel.draw();
}
addEventListener('keydown', (e) => {
  if (!now?.open || now.kind !== 'park' || tab !== 'build' || pick < 0) return; const s = { ArrowLeft: 0, ArrowRight: 1, ArrowUp: 2, ArrowDown: 3 }[e.code]; if (s === undefined) return; e.preventDefault(); e.stopImmediatePropagation(); nudge(...STEPS[s].slice(2));
}, true);

/** Which park stands here, and the best runs in it. */
function others(panel, rows, q) {
  const { parks } = panel.ctx, all = parks.on(q.area), up = parks.stands(q.area); if (!all.length) return;
  if (all.length > 1) { rows.append(el('p', 'Na planini stoji jedan park, isti za sve u sobi. Izaberi čiji:', 'empty')); const bar = el('div', '', 'whose'); for (const o of all) { const b = raw(button(o.nick, () => { parks.choose(q.area, o.id); panel.ctx.swapped(); panel.draw(); })); b.setAttribute('aria-pressed', String(o === up || o.id === up?.id)); bar.append(b); } rows.append(bar); }
  const box = el('div', '', 'tops'), head = el('h3', 'Najbolje vožnje:'); head.append(' ', raw(el('span', up.nick))); box.append(head); up.park.tops.forEach(([n, v], i) => { const r = el('p', '', ''); r.append(el('b', `${i + 1}.`), raw(el('span', n)), el('em', nice(v))); box.append(r); });
  if (!up.park.tops.length) box.append(el('small', 'Još nitko. Kreni od vrata parka do kraja bez pada, bodovi trikova se zbrajaju.')); rows.append(box);
}
export const forgetPick = () => { pick = -1; };
