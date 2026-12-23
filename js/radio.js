// Radio with music written by the program itself, note by note, from the shared clock.
import { mulberry32 } from './world.js';

export const STATIONS = [
  { name: 'KRONPLATZ FM', note: 'synthwave', bpm: 104 },
  { name: 'PARK RADIO', note: 'brzi punk za skokove', bpm: 168 },
  { name: 'APRÈS 98', note: 'polka i dobra volja', bpm: 126 },
  { name: 'NOĆNA VOŽNJA', note: 'mirno, za maglu i noć', bpm: 78 },
];
const MINOR = [0, 2, 3, 5, 7, 8, 10], MAJOR = [0, 2, 4, 5, 7, 9, 11], SONG = 48 * 16; // steps in a song: 48 bars
const CHORDS = [[[0, 5, 2, 6], [0, 3, 5, 6], [0, 6, 5, 6]], [[0, 4, 5, 3], [0, 3, 4, 4], [5, 3, 0, 4]], [[0, 0, 4, 0], [0, 3, 4, 0], [0, 4, 4, 0]], [[1, 4, 0, 5], [0, 5, 1, 4], [3, 2, 1, 0]]];
export const stepTime = (station) => 15 / STATIONS[station].bpm;
const hz = (note) => 440 * 2 ** ((note - 69) / 12);

/** Song number n of a station: key, chords, a two-bar tune and an answer to it. */
const songs = new Map();
export function songOf(station, n) {
  const id = station + ':' + n;
  if (songs.has(id)) return songs.get(id);
  const rnd = mulberry32((n * 131 + station * 9973) >>> 0), scale = station === 0 ? MINOR : MAJOR, tune = () => {
    const out = []; let deg = Math.floor(rnd() * 5);
    const every = [2, 2, 2, 4][station];
    for (let i = 0; i < 32; i += every) { if (rnd() < [0.62, 0.7, 0.85, 0.5][station]) out.push([i, deg, every * (rnd() < 0.3 ? 2 : 1)]); deg = Math.max(-2, Math.min(9, deg + Math.floor(rnd() * 5) - 2)); }
    return out;
  };
  const song = { root: 45 + Math.floor(rnd() * 8), scale, chords: CHORDS[station][Math.floor(rnd() * 3)], a: tune(), b: tune() };
  if (songs.size > 40) songs.clear();
  songs.set(id, song); return song;
}

/** Notes starting on a step: [instrument, frequency, seconds, loudness]. */
export function notesAt(station, step) {
  const song = songOf(station, Math.floor(step / SONG)), s = ((step % SONG) + SONG) % SONG, bar = Math.floor(s / 16), i = s % 16, T = stepTime(station), out = [];
  const pitch = (deg, up = 0) => hz(song.root + up + 12 * Math.floor(deg / 7) + song.scale[((deg % 7) + 7) % 7]);
  const part = Math.floor(bar / 8), root = song.chords[bar % 4], full = part > 0 && bar % 8 !== 7 && part !== 3, tuneOn = part === 1 || part === 2 || part >= 4;
  const add = (inst, f, len, loud) => out.push([inst, f, len * T, loud]), chord = (inst, len, loud, up = 12) => { for (const k of [0, 2, 4]) add(inst, pitch(root + k, up), len, loud); };
  if (station === 0) {
    if (i % 4 === 0) add('kick', 0, 1, 0.9); if (full && i % 8 === 4) add('snare', 0, 1, 0.5); if (i % 4 === 2) add('hat', 0, 1, 0.22);
    if (i % 2 === 0) add('bass', pitch(root, i % 4 ? 0 : -12), 1.8, 0.5); if (i === 0) chord('pad', 15, 0.13);
  } else if (station === 1) {
    if ([0, 6, 8, 10].includes(i)) add('kick', 0, 1, 0.9); if (i % 8 === 4) add('snare', 0, 1, 0.7); if (i % 2 === 0) add('hat', 0, 1, 0.2);
    if (i % 2 === 0) { add('guitar', pitch(root, 0), 1.7, 0.2); add('guitar', pitch(root + 4, 0), 1.7, 0.15); add('bass', pitch(root, -12), 1.7, 0.4); }
  } else if (station === 2) {
    if (i % 8 === 0) { add('kick', 0, 1, 0.7); add('bass', pitch(i ? root + 4 : root, -12), 3, 0.7); }
    if (i % 8 === 4) { add('snare', 0, 1, 0.3); chord('reed', 1.6, 0.11); } if (i % 4 === 0) add('hat', 0, 1, 0.12);
  } else {
    if (i === 0 || i === 10) add('kick', 0, 1, 0.6); if (i % 8 === 4) add('snare', 0, 1, 0.25); if (i % 4 === 2) add('hat', 0, 1, 0.12);
    if (i === 0) { chord('pad', 14, 0.17); add('pad', pitch(root + 6, 12), 14, 0.1); } if (i === 0 || i === 7) add('bass', pitch(root, -12), 5, 0.5);
  }
  if (tuneOn) for (const [at, deg, len] of (bar % 8 < 4 ? song.a : song.b)) if (at === (bar % 2) * 16 + i) add(['lead', 'lead', 'reed', 'bell'][station], pitch(deg, station === 1 ? 12 : 24), len * 0.95, [0.13, 0.12, 0.2, 0.2][station]);
  return out;
}

export class Radio {
  constructor(sound) { this.sound = sound; this.station = -1; this.done = 0; }
  /** Next station; after the last one the radio goes quiet. Returns the station or null. */
  next() { this.tune(this.station + 1 >= STATIONS.length ? -1 : this.station + 1); return STATIONS[this.station] || null; }
  tune(n) {
    this.station = n;
    if (this.out) { const old = this.out; old.gain.setTargetAtTime(0, this.sound.ctx.currentTime, 0.05); setTimeout(() => old.disconnect(), 600); this.out = null; }
  }
  /** Called every frame; writes the notes of the next moments. */
  update(now) {
    const { ctx, radio, noise } = this.sound;
    if (this.station < 0 || !ctx || ctx.state !== 'running') return;
    if (!this.out) { this.out = ctx.createGain(); this.out.gain.value = 0.48; this.out.connect(radio); this.noise = noise; this.done = 0; }
    const T = stepTime(this.station), last = Math.floor((now + 0.3) / T);
    let step = Math.max(this.done + 1, Math.ceil((now + 0.02) / T));
    if (this.done - last > 8) step = Math.ceil((now + 0.02) / T); // the clock was corrected backwards
    for (; step <= last; step++) for (const n of notesAt(this.station, step)) this.play(ctx, ctx.currentTime + step * T - now, ...n);
    this.done = last;
  }
  play(ctx, t, inst, f, len, loud) {
    const g = ctx.createGain(); g.connect(this.out);
    const fade = (attack, end) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(loud, t + attack); g.gain.exponentialRampToValueAtTime(0.001, t + end); };
    if (inst === 'snare' || inst === 'hat') {
      const s = ctx.createBufferSource(), q = ctx.createBiquadFilter(), end = inst === 'hat' ? 0.05 : 0.17;
      s.buffer = this.noise; q.type = 'highpass'; q.frequency.value = inst === 'hat' ? 7500 : 1400; fade(0.001, end); s.connect(q).connect(g); s.start(t, (t * 7) % 1.5); s.stop(t + end + 0.02); return;
    }
    const osc = (type, freq, cut) => {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq;
      if (cut) { const q = ctx.createBiquadFilter(); q.type = 'lowpass'; q.frequency.setValueAtTime(cut, t); q.frequency.exponentialRampToValueAtTime(cut * 0.4, t + len); o.connect(q).connect(g); } else o.connect(g);
      o.start(t); o.stop(t + len + 0.1); return o;
    };
    if (inst === 'kick') { len = 0.2; fade(0.002, 0.2); const o = osc('sine', 130); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.11); }
    else if (inst === 'bass') { fade(0.006, len); osc('sawtooth', f, 700); }
    else if (inst === 'guitar') { fade(0.004, len); osc('sawtooth', f * 0.997, 2600); osc('square', f * 1.004, 2200); }
    else if (inst === 'pad') { fade(0.15, len); osc('triangle', f); osc('sawtooth', f * 1.004, 900); }
    else if (inst === 'reed') { fade(0.012, len); osc('square', f * 0.998, 2400); osc('sawtooth', f * 1.004, 2400); }
    else if (inst === 'bell') { fade(0.004, len + 0.3); osc('sine', f); }
    else { fade(0.01, len); osc('square', f, 3200); }
  }
}
