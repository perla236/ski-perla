// Procedural sound: filtered noise for wind, short bursts for impacts. Skis on snow are in snowsound.js.
import { SkiSnowAudio } from './snowsound.js';
export class Sound {
  constructor() { this.muted = false; this.volume = 1; this.music = 1; }
  /** Loudness from the settings, 0..1 each. */
  level(sound, music) { this.volume = sound; this.music = music; if (this.ctx) { this.master.gain.value = this.muted ? 0 : 0.6; this.effects.gain.value = sound; this.radio.gain.value = music; } }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = this.ctx = new Ctx();
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.master = ctx.createGain(); this.master.gain.value = this.muted ? 0 : 0.6; this.master.connect(ctx.destination);
    this.effects = ctx.createGain(); this.effects.gain.value = this.volume; this.effects.connect(this.master); this.radio = ctx.createGain(); this.radio.gain.value = this.music; this.radio.connect(this.master);
    this.wind = this.loop('lowpass', 300); this.snow = new SkiSnowAudio((...a) => this.loop(...a));
  }

  /** Everything one hears, as a track for a video. Null before the first sound. */
  track() { if (!this.ctx) return null; if (!this.tap) { this.tap = this.ctx.createMediaStreamDestination(); this.master.connect(this.tap); } return this.tap.stream.getAudioTracks()[0]?.clone() || null; }

  /** The phone went into the pocket, or came back out. */
  rest(on) { if (this.ctx) (on ? this.ctx.suspend() : this.ctx.resume()).catch(() => {}); }

  loop(type, freq, q = 1) {
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noise; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0;
    s.connect(f).connect(g).connect(this.effects); s.start(0, Math.random());
    return { f, g };
  }

  toggle() { this.muted = !this.muted; if (this.ctx) this.master.gain.value = this.muted ? 0 : 0.6; return this.muted; }

  land(p, hard) { if (this.ctx) this.snow.land(p, hard, (...a) => this.hit(...a)); }
  /** air: 0..1, wind over the mountain */
  update(p, air = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, v = Math.min(1, p.speed / 38);
    this.wind.g.gain.setTargetAtTime((p.inside ? 0.015 : 0.03 + air * 0.24) + v * v * 0.75, t, 0.12); this.wind.f.frequency.setTargetAtTime(p.inside ? 130 : 200 + air * 260 + v * 1000, t, 0.12);
    this.snow.update(p, t, (...a) => this.hit(...a));
  }

  /** The loudest engine around: kind, power 0..1, volume 0..1. Null is silence. */
  engine(e) {
    if (!this.ctx || (!e && !this.motor)) return;
    const { ctx } = this, t = ctx.currentTime;
    if (!this.motor) {
      const saw = ctx.createOscillator(), low = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(); saw.type = 'sawtooth'; low.type = 'square'; f.type = 'lowpass'; f.Q.value = 2; g.gain.value = 0;
      saw.connect(f); low.connect(f); f.connect(g).connect(this.effects); saw.start(); low.start();
      const air = this.loop('lowpass', 420), beat = ctx.createOscillator(), depth = ctx.createGain(), chop = ctx.createGain(); beat.type = 'triangle'; beat.frequency.value = 11; depth.gain.value = 0; beat.connect(depth).connect(chop.gain); chop.gain.value = 0; beat.start();
      air.g.disconnect(); air.g.gain.value = 1; air.g.connect(chop).connect(this.effects);
      this.motor = { saw, low, f, g, beat, depth, chop };
    }
    const m = this.motor, cat = e?.kind === 'cat', sled = e?.kind === 'sled' || cat, v = e ? e.volume : 0, p = e ? e.power : 0, set = (a, x, k = 0.08) => a.setTargetAtTime(x, t, k);
    set(m.saw.frequency, cat ? 34 + p * 30 : sled ? 55 + p * 130 : 70 + p * 20); set(m.low.frequency, cat ? 17 + p * 15 : sled ? 27.5 + p * 65 : 140 + p * 45); set(m.f.frequency, cat ? 260 + p * 330 : sled ? 420 + p * 900 : 320);
    set(m.g.gain, v * (cat ? 0.09 + p * 0.09 : sled ? 0.05 + p * 0.07 : 0.03 * p));
    set(m.beat.frequency, 4 + p * 8); set(m.depth.gain, sled ? 0 : v * p * 0.42); set(m.chop.gain, sled ? 0 : v * p * 0.42);
  }

  /** A cowbell. high: a brighter one, for something found. */
  ring(strength, high = 0) {
    if (!this.ctx) return; const t = this.ctx.currentTime, base = high ? 880 : 620 + 30 * Math.random();
    for (const [k, v, long] of [[1, 0.5, 0.9], [1.51, 0.34, 0.6], [2.42, 0.2, 0.42], [3.77, 0.1, 0.22]]) {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = k === 1 ? 'triangle' : 'sine'; o.frequency.value = base * k; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(strength * v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + long * (high ? 1.7 : 1)); o.connect(g).connect(this.effects); o.start(t); o.stop(t + long * 1.8);
    }
  }
  /** A big dog: a deep, short bark, sometimes two. */
  bark(volume) {
    if (!this.ctx || this.ctx.state !== 'running') return; const n = Math.random() < 0.5 ? 2 : 1, base = 150 + 14 * Math.random();
    for (let i = 0; i < n; i++) { const t = this.ctx.currentTime + i * 0.27, f = this.ctx.createBiquadFilter(), g = this.ctx.createGain(); f.type = 'bandpass'; f.Q.value = 1.1; f.frequency.setValueAtTime(420, t); f.frequency.linearRampToValueAtTime(820, t + 0.05); f.frequency.exponentialRampToValueAtTime(330, t + 0.19); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(volume * 1.5, t + 0.014); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.21); f.connect(g).connect(this.effects);
      for (const [k, type, v] of [[1, 'sawtooth', 0.8], [1.02, 'square', 0.35], [0.5, 'sawtooth', 0.4]]) { const o = this.ctx.createOscillator(), q = this.ctx.createGain(); o.type = type; o.frequency.setValueAtTime(base * k * 0.9, t); o.frequency.linearRampToValueAtTime(base * k * 1.55, t + 0.045); o.frequency.exponentialRampToValueAtTime(base * k * 0.7, t + 0.2); q.gain.value = v; o.connect(q).connect(f); o.start(t); o.stop(t + 0.23); } this.hit(volume * 0.35, 520, 0.12, i * 0.27); }
  }
  /** The shutter of the camera: two dry clicks. */
  shutter() { this.hit(0.5, 2600, 0.035); this.hit(0.4, 1700, 0.05, 0.075); }
  /** Voices of wild animals. alarm: they have seen somebody and run. */
  voice(kind, volume, alarm) {
    if (!this.ctx || this.ctx.state !== 'running') return; const now = this.ctx.currentTime;
    const tone = (at, long, notes, { type = 'sawtooth', low = 900, q = 1, v = 1, shake = 0 } = {}) => {
      const t = now + at, o = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain(); o.type = type; f.type = type === 'sine' ? 'lowpass' : 'bandpass'; f.frequency.value = low; f.Q.value = q;
      notes.forEach((n, i) => (i ? o.frequency.linearRampToValueAtTime(n, t + long * i / (notes.length - 1)) : o.frequency.setValueAtTime(n, t))); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(volume * v, t + Math.min(0.12, long * 0.25)); g.gain.setValueAtTime(volume * v * 0.85, t + long * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + long);
      if (shake) { const w = this.ctx.createOscillator(), d = this.ctx.createGain(); w.frequency.value = shake; d.gain.value = notes[0] * 0.06; w.connect(d).connect(o.frequency); w.start(t); w.stop(t + long); } o.connect(f).connect(g).connect(this.effects); o.start(t); o.stop(t + long + 0.02);
    };
    if (kind === 'orao') for (const i of [0, 1, 2]) tone(i * 0.34, 0.3, [2300 - i * 90, 2650 - i * 120, 1750], { type: 'sine', low: 4000, v: 0.3 });
    else if (kind === 'sova') { tone(0, 0.3, [310, 325], { type: 'sine', low: 900, v: 0.8 }); if (!alarm) tone(0.46, 0.75, [330, 345, 285], { type: 'sine', low: 900, v: 0.9 }); }
    else if (kind === 'lisica') for (let i = 0; i < (alarm ? 1 : 3); i++) tone(i * 0.36, 0.2, [560, 980, 620], { low: 1500, q: 1.6, v: 0.7 });
    else if (kind === 'ris') tone(0, 1.1, [120, 210, 95], { low: 700, q: 0.8, v: 0.8, shake: 26 });
    else if (kind === 'jelen' || kind === 'bijeli') { if (alarm) tone(0, 0.24, [230, 170], { low: 620, v: 1.2 }); else { tone(0, 2.5, [105, 175, 190, 130, 80], { low: 520, q: 0.9, v: 1.5, shake: 17 }); tone(2.7, 0.6, [110, 85], { low: 430, v: 1.1, shake: 20 }); } }
    else if (kind === 'divokoza' || kind === 'kozorog') { if (alarm) tone(0, 0.5, [2700, 3100, 2500], { type: 'sine', low: 5000, v: 0.25 }); else this.hit(volume * 0.5, 900, 0.09); }
    else if (kind === 'srna' && alarm) for (const i of [0, 1]) tone(i * 0.42, 0.2, [420, 330], { low: 850, q: 1.4, v: 1 });
  }
  /** A rocket: the whistle on its way up, then, as late as sound takes, the bang. far: metres; wait: seconds until it bursts. */
  rocket(kind, far, wait) {
    if (!this.ctx || this.ctx.state !== 'running') return; const t = this.ctx.currentTime, v = Math.min(1, 150 / (far + 60));
    if (far < 320 && wait > 0.7) { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(620 + Math.random() * 300, t); o.frequency.exponentialRampToValueAtTime(1900 + Math.random() * 500, t + wait * 0.85); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05 * v, t + 0.1); g.gain.exponentialRampToValueAtTime(0.0001, t + wait * 0.95); o.connect(g).connect(this.effects); o.start(t); o.stop(t + wait); }
    if (far > 2600) return; const late = Math.max(0, wait) + far / 340; this.hit(0.95 * v, 62, 0.9 + Math.min(0.8, far / 900), late); this.hit(0.35 * v * v, 700, 0.12, late); if (kind === 6 && far < 700) for (let i = 0; i < 9; i++) this.hit(0.16 * v, 1800 + 900 * Math.random(), 0.05, late + 0.9 + Math.random() * 1.6);
  }
  /** Cloth that fills with air: a crack, a rush and some flutter. */
  canopy(size) { this.hit(0.9 * size, 130, 0.45, 0.05); this.hit(0.5, 900, 0.3); for (let i = 0; i < 6; i++) this.hit(0.3 - i * 0.04, 420 + 160 * Math.random(), 0.07, 0.12 + i * 0.075); }
  /** What belongs to the team games: the whistle, a shot, the stands. */
  game(what) {
    if (!this.ctx) return; if (what === 'shot') { this.hit(1.2, 1500, 0.09); this.hit(0.8, 240, 0.5, 0.01); this.hit(0.2, 500, 1.1, 0.12); return; }
    if (what === 'cheer') { for (let i = 0; i < 16; i++) this.hit(0.16 + 0.14 * Math.random(), 380 + 420 * Math.random(), 0.7 + 0.8 * Math.random(), i * 0.11 * Math.random() * 2); return; }
    const t = this.ctx.currentTime, g = this.ctx.createGain(), pea = this.ctx.createOscillator(), deep = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.03); g.gain.setValueAtTime(0.16, t + 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7); pea.frequency.value = 32; deep.gain.value = 190; pea.connect(deep); pea.start(t); pea.stop(t + 0.75);
    for (const f of [2350, 2780]) { const o = this.ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f; deep.connect(o.frequency); o.connect(g); o.start(t); o.stop(t + 0.75); } g.connect(this.effects);
  }
  /** Somebody whistles with two fingers: up, and down again. */
  tweet(volume) {
    if (!this.ctx || this.ctx.state !== 'running') return; const t = this.ctx.currentTime;
    for (const [at, a, b, c, long] of [[0, 1500, 2700, 2500, 0.26], [0.32, 1900, 3000, 1500, 0.5]]) { const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t + at); g.gain.linearRampToValueAtTime(volume * 0.3, t + at + 0.03); g.gain.setValueAtTime(volume * 0.3, t + at + long * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + at + long); g.connect(this.effects); for (const [k, v] of [[1, 1], [2.01, 0.08]]) { const o = this.ctx.createOscillator(), q = this.ctx.createGain(); q.gain.value = v; o.frequency.setValueAtTime(a * k, t + at); o.frequency.exponentialRampToValueAtTime(b * k, t + at + long * 0.4); o.frequency.exponentialRampToValueAtTime(c * k, t + at + long); o.connect(q).connect(g); o.start(t + at); o.stop(t + at + long + 0.02); } }
  }
  /** A bob on ice: a deep rumble, the hiss of the runners, scraping when it steers or brakes hard. speed: m/s, 0 is silence. */
  bob(speed, ice = 0) {
    if (!this.ctx || (!speed && !this.runners)) return; this.runners ??= [this.loop('lowpass', 90, 1.4), this.loop('bandpass', 1500, 0.8), this.loop('bandpass', 3200, 2.2)]; const t = this.ctx.currentTime, k = Math.min(1, speed / 34), [low, hiss, scrape] = this.runners, set = (a, x) => a.setTargetAtTime(x, t, 0.07);
    set(low.g.gain, k * 1.1); set(low.f.frequency, 60 + 120 * k); set(hiss.g.gain, k * k * 0.16); set(hiss.f.frequency, 900 + 1700 * k); set(scrape.g.gain, k * Math.min(1, ice) * 0.12);
  }
  /** An avalanche: a roar that grows as it comes. level: 0..1, 0 is silence. */
  slide(level) {
    if (!this.ctx || (!level && !this.snowRoar)) return; this.snowRoar ??= [this.loop('lowpass', 70, 1.1), this.loop('bandpass', 420, 0.5)]; const t = this.ctx.currentTime, [low, rush] = this.snowRoar, set = (a, x) => a.setTargetAtTime(x, t, 0.25);
    set(low.g.gain, level * 1.5); set(low.f.frequency, 55 + 110 * level); set(rush.g.gain, level * level * 0.4); set(rush.f.frequency, 260 + 500 * level);
  }
  /** An avalanche transceiver: the nearer, the higher. k: 0..1 */
  beep(k) {
    if (!this.ctx || this.ctx.state !== 'running') return; const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'square'; o.frequency.value = 1500 + 900 * k; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05 + 0.05 * k, t + 0.004); g.gain.setValueAtTime(0.05 + 0.05 * k, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.075); o.connect(g).connect(this.effects); o.start(t); o.stop(t + 0.09);
  }
  hit(strength, freq = 160, long = 0.35, late = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + late, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noise; f.type = 'lowpass'; f.frequency.setValueAtTime(freq * 6, t); f.frequency.exponentialRampToValueAtTime(freq, t + long * 0.7);
    g.gain.setValueAtTime(Math.min(1.4, strength), t); g.gain.exponentialRampToValueAtTime(0.001, t + long);
    s.connect(f).connect(g).connect(this.effects); s.start(t, Math.random()); s.stop(t + long + 0.05);
  }
}
