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
    const m = this.motor, sled = e?.kind === 'sled', v = e ? e.volume : 0, p = e ? e.power : 0, set = (a, x, k = 0.08) => a.setTargetAtTime(x, t, k);
    set(m.saw.frequency, sled ? 55 + p * 130 : 70 + p * 20); set(m.low.frequency, sled ? 27.5 + p * 65 : 140 + p * 45); set(m.f.frequency, sled ? 420 + p * 900 : 320);
    set(m.g.gain, v * (sled ? 0.05 + p * 0.07 : 0.03 * p));
    set(m.beat.frequency, 4 + p * 8); set(m.depth.gain, sled ? 0 : v * p * 0.42); set(m.chop.gain, sled ? 0 : v * p * 0.42);
  }

  /** A cowbell. high: a brighter one, for something found. */
  ring(strength, high = 0) {
    if (!this.ctx) return; const t = this.ctx.currentTime, base = high ? 880 : 620 + 30 * Math.random();
    for (const [k, v, long] of [[1, 0.5, 0.9], [1.51, 0.34, 0.6], [2.42, 0.2, 0.42], [3.77, 0.1, 0.22]]) {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = k === 1 ? 'triangle' : 'sine'; o.frequency.value = base * k; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(strength * v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + long * (high ? 1.7 : 1)); o.connect(g).connect(this.effects); o.start(t); o.stop(t + long * 1.8);
    }
  }
  /** A rocket: the whistle on its way up, then, as late as sound takes, the bang. far: metres; wait: seconds until it bursts. */
  rocket(kind, far, wait) {
    if (!this.ctx || this.ctx.state !== 'running') return; const t = this.ctx.currentTime, v = Math.min(1, 150 / (far + 60));
    if (far < 320 && wait > 0.7) { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(620 + Math.random() * 300, t); o.frequency.exponentialRampToValueAtTime(1900 + Math.random() * 500, t + wait * 0.85); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05 * v, t + 0.1); g.gain.exponentialRampToValueAtTime(0.0001, t + wait * 0.95); o.connect(g).connect(this.effects); o.start(t); o.stop(t + wait); }
    if (far > 2600) return; const late = Math.max(0, wait) + far / 340; this.hit(0.95 * v, 62, 0.9 + Math.min(0.8, far / 900), late); this.hit(0.35 * v * v, 700, 0.12, late); if (kind === 6 && far < 700) for (let i = 0; i < 9; i++) this.hit(0.16 * v, 1800 + 900 * Math.random(), 0.05, late + 0.9 + Math.random() * 1.6);
  }
  hit(strength, freq = 160, long = 0.35, late = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + late, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noise; f.type = 'lowpass'; f.frequency.setValueAtTime(freq * 6, t); f.frequency.exponentialRampToValueAtTime(freq, t + long * 0.7);
    g.gain.setValueAtTime(Math.min(1.4, strength), t); g.gain.exponentialRampToValueAtTime(0.001, t + long);
    s.connect(f).connect(g).connect(this.effects); s.start(t, Math.random()); s.stop(t + long + 0.05);
  }
}
