// Replay and photos: plays the tape back from film angles, slowly or with a camera of your own, and saves pictures and video.
import * as THREE from '../vendor/three.module.js';
import { SECONDS, autoSpeed } from './replay.js';
import { clamp, wrap } from './replaymath.js';
import { surfaceHeight, contact } from './world.js';
import { hourText } from './sky.js';

const $ = (id) => document.getElementById(id), SHOT = 3.4; // seconds of the ride one film angle lasts
const film = ['side', 'low', 'front', 'drone', 'side', 'orbit'];

export class Studio {
  /** ctx: { tape, scene, canvas, shoot(cam, size) -> canvas, sound, message(...), closed(), hour(h or null), now() -> hour, light: phone } */
  constructor(ctx) {
    Object.assign(this, ctx); this.open = false; this.playing = false; this.t = 0; this.cam = new THREE.PerspectiveCamera(50, 1, 0.15, 5000); this.mode = 'film'; this.speed = 0; this.zoom = 0.35; this.rate = 0;
    this.me = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), get speed() { return this.vel.length(); } }; this.aim = new THREE.Vector3(); this.held = new Set(); this.fingers = new Map(); this.spin = { yaw: 0, pitch: 0.2, far: 5 };
    $('studioPlay').addEventListener('click', () => this.play(!this.playing)); $('studioTime').addEventListener('input', () => { this.play(false); this.t = this.tape.start + $('studioTime').value * (this.tape.end - this.tape.start); this.snap = true; });
    for (const b of document.querySelectorAll('[data-cam]')) b.addEventListener('click', () => this.use(b.dataset.cam)); for (const b of document.querySelectorAll('[data-speed]')) b.addEventListener('click', () => { this.speed = +b.dataset.speed; this.marks(); });
    $('studioZoom').addEventListener('input', () => { this.zoom = +$('studioZoom').value; }); $('studioHour').addEventListener('input', () => { this.hour(+$('studioHour').value); $('studioHour').title = hourText(+$('studioHour').value); });
    $('studioPhoto').addEventListener('click', () => this.photo()); $('studioVideo').addEventListener('click', () => (this.recorder ? this.stop() : this.film())); $('studioHide').addEventListener('click', () => this.bare(true)); $('studioClose').addEventListener('click', () => this.close());
    addEventListener('keydown', (e) => this.key(e), true); addEventListener('keyup', (e) => this.held.delete(e.code)); addEventListener('blur', () => this.held.clear());
    const pad = $('studio'); pad.addEventListener('pointerdown', (e) => { if (e.target !== pad) return; if ($('studioBar').hidden && !this.recorder) { this.bare(false); return; } try { pad.setPointerCapture(e.pointerId); } catch { /* gone already */ } this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
    pad.addEventListener('pointermove', (e) => this.drag(e)); for (const k of ['pointerup', 'pointercancel']) pad.addEventListener(k, (e) => this.fingers.delete(e.pointerId));
    pad.addEventListener('wheel', (e) => { if (e.target === pad) this.nearer(Math.exp(e.deltaY * 0.001)); }, { passive: true });
  }
  show() {
    if (this.open || this.tape.count < 15) return false;
    this.open = true; this.held.clear(); this.fingers.clear(); this.moments = this.tape.moments(); this.t = this.tape.start; this.rate = 0; this.snap = true; $('studio').hidden = false; this.bare(false); $('studioZoom').value = this.zoom; $('studioHour').value = this.now(); this.note(''); this.use('film'); this.play(true);
    const can = this.canvas.captureStream && globalThis.MediaRecorder; $('studioVideo').hidden = !can; document.querySelector('[data-cam=free]').hidden = this.light(); return true;
  }
  close() { if (!this.open) return; if (this.recorder) this.stop(); this.open = false; this.held.clear(); $('studio').hidden = true; this.hour(null); this.closed(); }
  note(text) { $('studioNote').textContent = text; $('studioNote').hidden = !text; }
  bare(on) { $('studioBar').hidden = on; if (on && !this.recorder) { this.note(this.light() ? 'Dodir vraća gumbe.' : 'Klik ili H vraća gumbe.'); clearTimeout(this.fade); this.fade = setTimeout(() => this.note(''), 1800); } }
  play(on) { if (on && this.t >= this.tape.end - 0.05) { this.t = this.tape.start; this.snap = true; } this.playing = on; this.marks(); }
  marks() {
    $('studioPlay').textContent = this.playing ? 'Stani' : 'Pusti'; for (const b of document.querySelectorAll('[data-cam]')) b.setAttribute('aria-pressed', String(b.dataset.cam === this.mode)); for (const b of document.querySelectorAll('[data-speed]')) b.setAttribute('aria-pressed', String(+b.dataset.speed === this.speed));
  }
  use(mode) {
    if (mode !== 'film') { // carry on from the angle on screen
      const c = this.cam.position, t = this.aim, dx = c.x - t.x, dy = c.y - t.y, dz = c.z - t.z, far = Math.hypot(dx, dy, dz) || 5;
      if (mode === 'orbit') this.spin = { yaw: Math.atan2(dx, dz), pitch: Math.asin(clamp(dy / far, -1, 1)), far: clamp(far, 1.6, 22) }; else { const d = this.cam.getWorldDirection(new THREE.Vector3()); this.fly = { pos: c.clone(), yaw: Math.atan2(d.x, d.z), pitch: Math.asin(clamp(d.y, -1, 1)) }; }
    }
    this.mode = mode; this.snap = true; this.marks();
  }
  key(e) {
    if (!this.open) return; const { code } = e; if (e.ctrlKey || e.metaKey || e.altKey || code === 'Tab' || /^F\d/.test(code)) return; const slide = e.target?.type === 'range' && /^Arrow/.test(code); if (slide) return;
    e.stopImmediatePropagation(); if (/BUTTON/.test(e.target?.tagName) && (code === 'Space' || code === 'Enter')) return; e.preventDefault(); this.held.add(code); if (e.repeat) return;
    if (code === 'Escape' || code === 'KeyU') { if (this.recorder) this.stop(); else this.close(); } else if (this.recorder) return;
    else if (code === 'Space') this.play(!this.playing); else if (code === 'KeyH') this.bare(!$('studioBar').hidden); else if (code === 'KeyP' || code === 'Enter') this.photo(); else if (/^Digit[123]$/.test(code)) this.use(['film', 'orbit', 'free'][code[5] - 1]);
    else if (this.mode !== 'free' && /^Arrow(Left|Right)$/.test(code)) { this.play(false); this.t = clamp(this.t + (code === 'ArrowLeft' ? -0.1 : 0.1), this.tape.start, this.tape.end); }
  }
  drag(e) {
    const f = this.fingers.get(e.pointerId); if (!f) return; const dx = e.clientX - f.x, dy = e.clientY - f.y, two = [...this.fingers.values()];
    if (two.length === 2) { const o = two.find((q) => q !== f), was = Math.hypot(f.x - o.x, f.y - o.y), is = Math.hypot(e.clientX - o.x, e.clientY - o.y); if (was > 10 && is > 10) this.nearer(was / is); }
    else if (two.length === 1) { if (this.mode === 'film' && Math.hypot(dx, dy) > 2) this.use('orbit'); if (this.mode === 'orbit') { this.spin.yaw -= dx * 0.006; this.spin.pitch = clamp(this.spin.pitch + dy * 0.005, -0.5, 1.45); } else if (this.mode === 'free') { this.fly.yaw -= dx * 0.003; this.fly.pitch = clamp(this.fly.pitch - dy * 0.003, -1.5, 1.5); } }
    f.x = e.clientX; f.y = e.clientY;
  }
  nearer(k) { if (this.mode === 'film') this.use('orbit'); if (this.mode === 'orbit') this.spin.far = clamp(this.spin.far * k, 1.6, 22); else { this.zoom = clamp(this.zoom - Math.log(k) * 0.4, 0, 1); $('studioZoom').value = this.zoom; } }

  /** Moves time and the camera. Returns the slowed-down dt for everything that flies. */
  update(dt) {
    const { tape } = this, rate = !this.playing ? 0 : this.speed || autoSpeed(this.moments, this.t); this.rate = rate;
    if (this.playing) { this.t += dt * rate; if (this.t >= tape.end) { this.t = tape.end; this.play(false); if (this.recorder) this.stop(); } }
    this.at = tape.find(this.t); tape.me(this.at, this.me);
    const all = tape.end - tape.start; if (document.activeElement !== $('studioTime') || this.playing) $('studioTime').value = (this.t - tape.start) / all; const text = `${(this.t - tape.start).toFixed(1)} / ${all.toFixed(1)} s`; if (text !== this.said) $('studioClock').textContent = this.said = text;
    return dt * rate;
  }
  /** After the bodies are in place. body: where my hips are. */
  look(dt, body) {
    const { cam, aim, me } = this, hs = Math.hypot(me.vel.x, me.vel.z), wide = 74 - 54 * this.zoom; if (this.snap) this.head = hs > 1 ? Math.atan2(me.vel.x, me.vel.z) : me.yaw; else if (hs > 2) this.head += wrap(Math.atan2(me.vel.x, me.vel.z) - this.head) * (1 - Math.exp(-3 * dt));
    if (this.mode === 'free') {
      const f = this.fly, run = (this.held.has('ShiftLeft') ? 16 : 5) * dt, on = (a, b) => (this.held.has(a) ? 1 : 0) - (this.held.has(b) ? 1 : 0), w = on('KeyW', 'KeyS'), s = on('KeyA', 'KeyD'), u = on('KeyE', 'KeyQ'), c = Math.cos(f.pitch);
      f.pos.x += (Math.sin(f.yaw) * c * w + Math.cos(f.yaw) * s) * run; f.pos.z += (Math.cos(f.yaw) * c * w - Math.sin(f.yaw) * s) * run; f.pos.y += (Math.sin(f.pitch) * w + u) * run;
      const d = f.pos.clone().sub(body), far = 60; if (d.length() > far) f.pos.copy(body).add(d.setLength(far)); f.pos.y = Math.max(f.pos.y, surfaceHeight(f.pos.x, f.pos.z) + 0.25); cam.position.copy(f.pos); this.lens(wide); cam.lookAt(f.pos.x + Math.sin(f.yaw) * c, f.pos.y + Math.sin(f.pitch), f.pos.z + Math.cos(f.yaw) * c); aim.copy(body); this.snap = false; return;
    }
    aim.lerpVectors(aim, body, this.snap ? 1 : 1 - Math.exp(-14 * dt)); if (aim.distanceTo(body) > 6) aim.copy(body); const put = (x, y, z, low = 0.45) => cam.position.set(x, Math.max(y, surfaceHeight(x, z) + low), z);
    if (this.mode === 'orbit') { const { yaw, pitch, far } = this.spin; put(aim.x + Math.sin(yaw) * Math.cos(pitch) * far, aim.y + 0.25 + Math.sin(pitch) * far, aim.z + Math.cos(yaw) * Math.cos(pitch) * far, 0.25); this.lens(wide); cam.lookAt(aim.x, aim.y + 0.25, aim.z); this.snap = false; return; }
    // The film: another angle every few seconds; jumps and falls get their own.
    const big = this.moments.find(([a, b]) => this.t > a - 0.6 && this.t < Math.min(b, a + 4) + 0.5), n = big ? 100 + this.moments.indexOf(big) : Math.floor((this.t - this.tape.start) / SHOT), shot = big ? (big[2] === 'crash' ? 'orbit' : 'side') : film[n % film.length];
    if (n !== this.shot || this.snap) { this.shot = n; this.snap = true; aim.copy(body); if (shot === 'side') this.stand(big ? (big[0] + big[1]) / 2 : this.t + SHOT * 0.5, n); }
    const h = this.head, sx = Math.sin(h), sz = Math.cos(h), g = body.y, time = this.t; let fov = 50;
    if (shot === 'side') { cam.position.copy(this.post); fov = clamp((2 * Math.atan(2.6 / cam.position.distanceTo(aim)) * 180) / Math.PI, 12, 60); }
    else if (shot === 'low') { put(aim.x - sx * 3.1 + sz * 0.8, g - 0.35, aim.z - sz * 3.1 - sx * 0.8, 0.3); fov = 64; }
    else if (shot === 'front') { put(aim.x + sx * 5 - sz * 1.5, g + 0.35, aim.z + sz * 5 + sx * 1.5, 0.5); fov = 48; }
    else if (shot === 'drone') { const a = h + 2.6 + (time % 60) * 0.12; put(aim.x + Math.sin(a) * 11, g + 7.5, aim.z + Math.cos(a) * 11, 3); fov = 46; }
    else { const a = h + 1.3 + (time - this.tape.start) * 0.45; put(aim.x + Math.sin(a) * 5.2, g + 1.1, aim.z + Math.cos(a) * 5.2); fov = 50; }
    this.lens(fov, shot === 'side' && !this.snap ? dt : 0); cam.lookAt(aim.x, aim.y + 0.1, aim.z); this.snap = false;
  }
  lens(fov, dt = 0) { const { cam } = this; cam.fov = dt ? cam.fov + (fov - cam.fov) * (1 - Math.exp(-5 * dt)) : fov; cam.aspect = this.canvas.width / this.canvas.height; cam.updateProjectionMatrix(); }
  /** Somebody with a camera beside the slope, near where I pass at time t. */
  stand(t, n) {
    const spare = { pos: new THREE.Vector3(), vel: new THREE.Vector3() }, p = this.tape.me(this.tape.find(clamp(t, this.tape.start, this.tape.end)), spare), h = Math.hypot(p.vel.x, p.vel.z) > 1 ? Math.atan2(p.vel.x, p.vel.z) : this.head; this.post ??= new THREE.Vector3();
    for (const side of n % 2 ? [7, -7, 5, -5, 3] : [-7, 7, -5, 5, 3]) { const x = p.pos.x + Math.cos(h) * side + Math.sin(h) * 2, z = p.pos.z - Math.sin(h) * side + Math.cos(h) * 2, y = surfaceHeight(x, z) + 1.5; this.post.set(x, Math.max(y, p.pos.y - 4), z); if (!contact(x, y, z, 1.2)) return; }
  }

  // ---- Saving
  async give(blob, name) {
    const file = new File([blob], name, { type: blob.type });
    if (this.light() && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return 'Poslano.'; } catch (e) { if (e.name === 'AbortError') return ''; /* else saved below */ } }
    const a = document.createElement('a'), url = URL.createObjectURL(blob); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000); return 'Spremljeno u preuzimanja.';
  }
  name(end) { const d = new Date(), two = (n) => String(n).padStart(2, '0'); return `ski-game-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}.${end}`; }
  async photo() {
    if (this.recorder || this.taking) return; this.taking = true;
    try { const blob = await this.shoot(this.cam); this.sound(); if (!blob) throw new Error('empty'); this.note(await this.give(blob, this.name('jpg'))); } catch { this.note('Slika nije uspjela, probaj opet.'); }
    this.taking = false; clearTimeout(this.fade); this.fade = setTimeout(() => this.note(''), 3500);
  }
  /** Films from the moment on screen to the end, or until stopped. */
  film() {
    if (this.t >= this.tape.end - 0.3) { this.t = this.tape.start; this.snap = true; }
    const type = ['video/mp4;codecs=avc1.4d002a', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t)), bits = [];
    try { this.stream = this.canvas.captureStream(30); const heard = this.track(); if (heard) this.stream.addTrack(heard); this.recorder = new MediaRecorder(this.stream, { mimeType: type, videoBitsPerSecond: this.light() ? 5e6 : 1e7 }); } catch { this.recorder = null; this.note('Ovaj preglednik ne zna snimiti video.'); return; }
    this.recorder.ondataavailable = (e) => { if (e.data.size) bits.push(e.data); };
    this.recorder.onstop = async () => { const blob = new Blob(bits, { type: (type || 'video/webm').split(';')[0] }); this.video = blob; $('studioVideo').textContent = 'Snimi video'; this.note(blob.size ? await this.give(blob, this.name(/mp4/.test(blob.type) ? 'mp4' : 'webm')) : 'Video nije uspio, probaj opet.'); clearTimeout(this.fade); this.fade = setTimeout(() => this.note(''), 4000); };
    this.recorder.start(500); $('studioVideo').textContent = 'Prekini snimanje'; for (const b of $('studio').querySelectorAll('button, input')) if (b.id !== 'studioVideo') b.disabled = true; this.note('Snimam…'); this.play(true);
  }
  stop() { const r = this.recorder; this.recorder = null; for (const b of $('studio').querySelectorAll('button, input')) b.disabled = false; if (r && r.state !== 'inactive') setTimeout(() => { r.stop(); for (const t of this.stream.getTracks()) t.stop(); }, 120); }
}
export { SECONDS };
