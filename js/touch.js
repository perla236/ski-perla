// Playing with thumbs: a stick wherever the left one lands, buttons under the right one, the rest of the screen turns the view.
import { GRABS } from './tricks.js';
const $ = (id) => document.getElementById(id);
const REACH = 54, DEAD = 0.16; // how far the thumb travels, in CSS pixels, and the slack in the middle

/** Thumb offset (-1..1, x to the right, y up) as riding keys. Steering is gradual, W and S are on or off. */
export function stickKeys(x, y) {
  const push = Math.min(1, Math.max(0, (Math.abs(x) - DEAD) / (0.86 - DEAD)));
  return { steer: push ? -Math.sign(x) * push : 0, fwd: y > 0.45, back: y < -0.45 };
}

export const phone = () => matchMedia('(hover: none) and (pointer: coarse)').matches;

export class Touch {
  /** ctx: { input, look(dx, dy), key(code), changed(on) } */
  constructor(ctx) {
    Object.assign(this, ctx); this.on = false; this.fingers = new Map(); this.shown = '';
    this.pad = [...document.querySelectorAll('#touchPad [data-hold]')].map((e) => ({ e, code: e.dataset.hold }));
    const layer = $('touch');
    layer.addEventListener('pointerdown', (e) => { e.preventDefault(); try { layer.setPointerCapture(e.pointerId); } catch { /* finger already gone */ } this.down(e); });
    layer.addEventListener('pointermove', (e) => this.move(e));
    for (const t of ['pointerup', 'pointercancel']) layer.addEventListener(t, (e) => this.up(e.pointerId));
    layer.addEventListener('contextmenu', (e) => e.preventDefault());
    for (const b of document.querySelectorAll('#touch [data-tap]')) {
      b.addEventListener('pointerdown', (e) => e.stopPropagation());
      b.addEventListener('click', () => this.key(b.dataset.tap));
    }
    // The first finger brings the buttons, the first riding key on a real keyboard takes them away.
    addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') this.set(true); }, true);
    addEventListener('keydown', (e) => { if (/^(Key[WASD]|Space|Arrow)/.test(e.code) && !/INPUT|BUTTON/.test(e.target.tagName)) this.set(false); }, true);
  }
  set(on) {
    if (on === this.on) return;
    this.on = on; document.body.classList.toggle('touch', on); this.release(); if (!on) { $('touch').hidden = true; this.shown = ''; } this.changed(on);
  }
  /** Lets go of everything, e.g. when a window opens. */
  release() {
    for (const id of [...this.fingers.keys()]) this.up(id);
    this.input.stick = null; $('stick').className = '';
  }
  /** Buttons under a finger. Between two grabs it holds both. */
  under(x, y, only) {
    return this.pad.filter(({ e, code }) => {
      if (e.hidden || (only && !only.includes(code))) return false;
      const r = e.getBoundingClientRect();
      return Math.hypot(x - r.left - r.width / 2, y - r.top - r.height / 2) < r.width / 2 + 9;
    }).map((b) => b.code);
  }
  down(e) {
    const x = e.clientX, y = e.clientY, codes = this.under(x, y);
    if (codes.length) { this.fingers.set(e.pointerId, { kind: 'pad', codes }); this.hold(); }
    else if (x < innerWidth * 0.45 && ![...this.fingers.values()].some((f) => f.kind === 'stick')) {
      this.fingers.set(e.pointerId, { kind: 'stick', x, y });
      $('stick').style.left = x + 'px'; $('stick').style.top = y + 'px'; $('stick').className = 'on'; this.lean(0, 0);
    } else this.fingers.set(e.pointerId, { kind: 'look', x, y });
  }
  move(e) {
    const f = this.fingers.get(e.pointerId);
    if (!f) return;
    if (f.kind === 'look') { this.look((e.clientX - f.x) * 2, (e.clientY - f.y) * 1.6); f.x = e.clientX; f.y = e.clientY; }
    else if (f.kind === 'stick') this.lean((e.clientX - f.x) / REACH, (f.y - e.clientY) / REACH);
    else if (f.codes.every((c) => GRAB_KEYS.includes(c))) { const now = this.under(e.clientX, e.clientY, GRAB_KEYS); if (now.length) { f.codes = now; this.hold(); } } // slide from grab to grab
  }
  lean(x, y) {
    const far = Math.hypot(x, y);
    if (far > 1) { x /= far; y /= far; }
    this.input.stick = stickKeys(x, y);
    $('knob').style.transform = `translate(${x * REACH}px, ${-y * REACH}px)`;
  }
  up(id) {
    const f = this.fingers.get(id);
    if (!f) return;
    this.fingers.delete(id);
    if (f.kind === 'stick') { this.input.stick = null; $('stick').className = ''; $('stick').style.left = $('stick').style.top = $('knob').style.transform = ''; }
    else if (f.kind === 'pad') this.hold();
  }
  hold() {
    const now = new Set([...this.fingers.values()].flatMap((f) => f.codes || []));
    for (const { e, code } of this.pad) { if (now.has(code)) this.input.held.add(code); else this.input.held.delete(code); e.classList.toggle('held', now.has(code)); }
  }

  /** Shows only the buttons that do something right now. live: the game is listening. */
  update(p, live, seated) {
    if (!this.on) return;
    const air = p.airborne && p.mode !== 'crash', c = p.craft, state = !live ? 'off' : p.mode === 'crash' ? 'crash' : c && !seated ? c.kind : seated || p.mode === 'lift' || c ? 'lift' : p.mode === 'fly' || p.mode === 'fall' ? p.mode : air ? 'air' : p.onFoot ? 'walk' : 'ride', slow = (state === 'walk' || state === 'ride') && p.speed < 2, eye = !!p.photo && (state === 'walk' || state === 'ride');
    const sport = p.sport || 0, key = `${sport} ${state} ${slow} ${p.style} ${!!p.inside} ${!!p.rockets} ${!!p.ripe} ${!!p.bail} ${!!p.sail} ${p.fly?.kind} ${p.task} ${!!p.under} ${eye} ${p.hiding || 0}`;
    if (key === this.shown) return;
    if (state === 'off') this.release();
    this.shown = key; $('touch').hidden = state === 'off';
    const show = (code, on, text) => { const b = this.pad.find((b) => b.code === code).e; b.hidden = !on; if (text) b.textContent = text; };
    show('Space', state === 'bob' ? !!p.task : state !== 'lift' && state !== 'sled' && !(state === 'fly' && p.fly.kind === 'chute'), state === 'fall' || p.ripe ? 'Otvori' : state === 'fly' ? 'Okret' : state === 'crash' ? (p.under ? 'Kopaj' : 'Ustani') : state === 'heli' ? 'Gore' : state === 'cat' ? 'Freza' : state === 'bob' ? p.task : 'Skok');
    show('ShiftLeft', state === 'ride' || state === 'walk' || state === 'heli', state === 'walk' ? 'Trči' : state === 'heli' ? 'Dolje' : 'Manual');
    show('Snow', state === 'ride' || state === 'walk', p.inside ? 'Živjeli' : 'Gruda'); $('gestTap').hidden = !(state === 'ride' || state === 'walk'); $('rocketTap').hidden = $('gestTap').hidden || !!p.inside || !p.rockets;
    GRAB_KEYS.forEach((c, i) => show(c, state === 'air', GRABS[p.style][i + 1]));
    $('wingTap').hidden = state !== 'ride' || !p.sail || !!p.inside;
    $('gearTap').hidden = !(p.bail || state === 'fly') && (!slow || !!p.inside); $('gearTap').textContent = p.bail ? 'Iskoči' : state === 'fly' ? 'Sklopi' : state === 'walk' ? 'Obuj' : 'Skini';
    $('photoTap').hidden = !eye && (!slow || !!p.inside); $('photoTap').textContent = eye ? 'Spusti' : 'Foto';
    if (eye) { show('Space', true, 'Slikaj'); show('ShiftLeft', true, 'Zum +'); show('Snow', true, 'Zum −'); for (const id of ['gestTap', 'rocketTap', 'wingTap', 'gearTap']) $(id).hidden = true; }
    if (sport && state !== 'off') { $('photoTap').hidden = true; show('Space', sport !== 2, sport === 1 ? 'Šut' : 'Pali'); show('ShiftLeft', sport < 3, 'Sprint'); show('Snow', sport === 1, 'Dodaj'); for (const id of ['gestTap', 'rocketTap', 'wingTap', 'gearTap']) $(id).hidden = true; }
    if (p.hiding && state !== 'off') { show('Snow', p.hiding > 1 && state === 'walk', 'Zviždi'); for (const id of ['photoTap', 'rocketTap', 'wingTap', 'gearTap']) $(id).hidden = true; }
    // A finger that waited for a button which just went away holds nothing any more.
    for (const f of this.fingers.values()) if (f.codes) f.codes = f.codes.filter((c) => !this.pad.find((b) => b.code === c).e.hidden);
    this.hold();
  }
}
const GRAB_KEYS = ['KeyQ', 'KeyE', 'KeyC'];

/** Whole screen, held sideways, and not falling asleep. Each part only where the phone allows it. */
let awake = null;
export async function takeScreen() {
  keepAwake();
  try { if (!document.fullscreenElement && !installed()) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch { /* iPhone has none */ }
  try { await screen.orientation.lock('landscape'); } catch { /* then the player turns it */ }
}
export async function keepAwake() { try { if (!awake || awake.released) awake = await navigator.wakeLock.request('screen'); } catch { /* saving battery */ } }
export const letSleep = () => { awake?.release?.().catch?.(() => {}); awake = null; };
export const buzz = (ms) => { try { navigator.vibrate?.(ms); } catch { /* no motor */ } };
export const installed = () => navigator.standalone === true || matchMedia('(display-mode: fullscreen) and (hover: none), (display-mode: standalone)').matches && !document.fullscreenElement;
