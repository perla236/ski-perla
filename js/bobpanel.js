// The window of the bob workshop: paint, number and parts of my own bob. Rules are in bobsave.js.
import { GROUPS, choose, looksOf, owns, setNumber } from './bobsave.js';
import { bobShot } from './pictures.js';
import { nice } from './hud.js';
import { TRACKS } from './bobtrack.js';
const $ = (id) => document.getElementById(id), hex = (c) => '#' + c.toString(16).padStart(6, '0'), el = (tag, text = '', cls = '') => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };
let tab = 'paint';
/** Drawn into the Panel. */
export function drawBob(panel) {
  const { profile } = panel.ctx, b = profile.bob, rows = $('panelRows'), list = GROUPS[tab].list, painted = ['paint', 'accent', 'design'].includes(tab);
  for (const [g, { label }] of Object.entries(GROUPS)) { const t = el('button', label); t.type = 'button'; t.setAttribute('aria-pressed', String(g === tab)); t.addEventListener('click', () => { tab = g; panel.note(''); panel.draw(); rows.scrollTop = 0; }); $('panelTabs').append(t); }
  for (const [id, it] of Object.entries(list)) {
    const mine = owns(b, tab, id), on = b[tab] === id, c = el('button', '', 'card'); c.type = 'button'; c.style.setProperty('--rare', '#c9962f'); c.setAttribute('aria-pressed', String(on));
    c.append(painted ? bobShot(looksOf({ ...b, [tab]: id }, 0xd8202f)) : el('span', { stock: '●', polished: '◆', sharp: '▲', race: '★', slim: '▶', light: '◇' }[id], 'shot sign'), el('b', it.name)); if (it.note) c.append(el('small', it.note)); c.append(el('em', on ? 'odabrano' : mine ? 'imaš' : nice(it.price) + ' €', on ? 'on' : mine ? 'have' : profile.money < it.price ? 'no' : ''));
    c.addEventListener('click', () => { const no = choose(profile, tab, id); if (no) { panel.note(no); return; } panel.ctx.save(); panel.ctx.sound(); panel.note(mine ? 'Namješteno.' : 'Kupljeno i ugrađeno.'); panel.draw(); }); rows.append(c);
  }
  const row = el('label', '', 'homeStart'), no = document.createElement('input'); no.type = 'number'; no.min = 1; no.max = 99; no.value = b.no; no.addEventListener('change', () => { no.value = setNumber(profile, no.value); panel.ctx.save(); panel.draw(); }); row.append(el('span', 'Broj na bobu'), no); $('panelFoot').append(row);
  const best = TRACKS.filter((t) => b.best[t.id]).map((t) => `${t.name} ${b.best[t.id][3].toFixed(2).replace('.', ',')} s`); $('panelFoot').append(el('small', best.length ? `Tvoji rekordi: ${best.join(' · ')}` : 'Tvoj bob vozi ekipa kad si ti vozač.'));
}
