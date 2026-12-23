// SkiSnowAudio: layers of filtered noise for skis on snow. Which ones are heard follows from the
// kind of snow, the edge and the speed.
import { snowAt } from './snow.js';
const snow = {};
/** Loudness and pitch of each layer. Pure, so it can be tested. */
export function layersOf(kind, sink, speed, yawRate, skid, braking) {
  const v = Math.min(1, speed / 38), move = Math.min(1, speed / 8), edge = Math.min(1, Math.abs(yawRate) * speed / 24), slide = Math.min(1, skid / 4), hard = kind === 'ice', crust = kind === 'crust', soft = kind === 'powder', bite = (edge * 0.12 + slide * 0.2 + (braking ? 0.2 : 0)) * move;
  return {
    glide: { gain: soft ? 0 : v * (hard ? 0.09 : 0.16), freq: hard ? 1700 : 900 },
    carve: { gain: soft || hard ? 0 : bite * (crust ? 0.7 : 1), freq: 2300 + 900 * edge },
    hush: { gain: soft ? move * (0.05 + v * 0.22 + bite * 0.8) * (0.6 + Math.min(1, sink / 0.2)) : 0, freq: 380 + 700 * v },
    scrape: { gain: hard ? move * (0.05 + bite * 1.5) + v * 0.05 : crust ? move * (0.04 + bite) : 0, freq: (hard ? 3400 : 1900) + 1400 * v },
  };
}
export class SkiSnowAudio {
  /** loop(type, freq, q) makes a running layer: { f, g }. */
  constructor(loop) { this.on = { glide: loop('bandpass', 900), carve: loop('highpass', 2600), hush: loop('lowpass', 500), scrape: loop('bandpass', 3400, 2.4) }; this.time = 0; this.stride = 0; }
  update(p, t, hit) {
    const riding = p.mode === 'ground' && p.pos; if (riding) snowAt(p.pos.x, p.pos.z, snow);
    const l = riding ? layersOf(snow.kind, p.snow?.sink || 0, p.speed, p.yawRate, p.skid, p.braking) : null;
    for (const k in this.on) { const o = this.on[k]; o.g.gain.setTargetAtTime(l ? l[k].gain : 0, t, 0.05); if (l) o.f.frequency.setTargetAtTime(l[k].freq, t, 0.08); }
    // Cold snow squeaks under boots, a crust cracks under skis.
    const dt = Math.min(0.1, Math.max(0, t - this.time)); this.time = t;
    if (p.mode === 'walk' && !p.footAir && p.speed > 0.5) { this.stride += dt * p.speed / 0.85; if (this.stride > 1) { this.stride %= 1; hit(0.16, p.inside ? 90 : 520 + Math.random() * 260, p.inside ? 0.07 : 0.13); } }
    else if (l && snow.kind === 'crust' && p.speed > 2 && Math.random() < dt * p.speed * 0.9) hit(0.1 + Math.random() * 0.12, 900 + Math.random() * 900, 0.05);
  }
  /** A landing: a dull thump in powder, a clack on ice. */
  land(p, hard, hit) { snowAt(p.pos.x, p.pos.z, snow); const k = snow.kind; if (k === 'powder') { hit(0.25 + hard * 0.7, 70, 0.5); hit(0.12, 420, 0.4); } else if (k === 'ice') { hit(0.35 + hard * 0.8, 900, 0.12); hit(0.3 + hard * 0.5, 160); } else hit(0.3 + hard * 0.8); }
}
