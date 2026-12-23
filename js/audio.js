// Procedural sound: filtered noise for wind and edges, short bursts for impacts.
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
    this.wind = this.loop('lowpass', 300); this.glide = this.loop('bandpass', 900); this.carve = this.loop('highpass', 2600);
  }

  /** The phone went into the pocket, or came back out. */
  rest(on) { if (this.ctx) (on ? this.ctx.suspend() : this.ctx.resume()).catch(() => {}); }

  loop(type, freq) {
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noise; s.loop = true; f.type = type; f.frequency.value = freq; g.gain.value = 0;
    s.connect(f).connect(g).connect(this.effects); s.start(0, Math.random());
    return { f, g };
  }

  toggle() { this.muted = !this.muted; if (this.ctx) this.master.gain.value = this.muted ? 0 : 0.6; return this.muted; }

  /** storm: 0..1, wind of a snowfall */
  update(p, storm = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, v = Math.min(1, p.speed / 38), ground = p.mode === 'ground';
    this.wind.g.gain.setTargetAtTime(0.05 + storm * 0.16 + v * v * 0.75, t, 0.12); this.wind.f.frequency.setTargetAtTime(220 + v * 1100, t, 0.12);
    this.glide.g.gain.setTargetAtTime(ground ? v * 0.16 : 0, t, 0.04);
    const edge = Math.min(1, Math.abs(p.yawRate) * p.speed / 24) * 0.12 + Math.min(1, p.skid / 4) * 0.2 + (p.braking ? 0.2 : 0);
    this.carve.g.gain.setTargetAtTime(ground ? edge * Math.min(1, p.speed / 8) : 0, t, 0.05);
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

  hit(strength, freq = 160) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noise; f.type = 'lowpass'; f.frequency.setValueAtTime(freq * 6, t); f.frequency.exponentialRampToValueAtTime(freq, t + 0.25);
    g.gain.setValueAtTime(Math.min(1.4, strength), t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    s.connect(f).connect(g).connect(this.effects); s.start(t, Math.random()); s.stop(t + 0.4);
  }
}
