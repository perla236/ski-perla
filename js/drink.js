// What alcohol does: the view sways and the legs do not quite obey. It wears off, coffee and food help, milk ends it.
import { clamp } from './world.js';

/** Points of alcohol lost each second: from full to sober in a little over eight minutes. */
export const WEAR = 0.2;
/** The bartender pours nothing more from here on. */
export const ENOUGH = 88;
const STAGES = [[70, 'Mrtav pijan'], [45, 'Pijan'], [20, 'Pripit'], [0, 'Veseo']];
export const stageOf = (drunk) => (drunk > 0 ? STAGES.find(([from]) => drunk > from || from === 0)[1] : '');
/** How much of it is felt, 0..1: little after one glass, everything near the top. */
export const swayOf = (drunk) => clamp(drunk / 95, 0, 1) ** 1.35;
/** e.g. 1,4 as on a breath test */
export const promille = (drunk) => (drunk / 40).toFixed(1).replace('.', ',');

/** Slow waves that never quite repeat, about -1..1. */
export const wave = (t, k = 0) => 0.55 * Math.sin(t * 0.83 + k) + 0.3 * Math.sin(t * 1.37 + k * 2.1) + 0.15 * Math.sin(t * 2.9 + k * 0.7);

/** Between the keys and the rider: pulls to a side and answers late. */
export class Legs {
  constructor() { this.t = 0; this.steer = 0; }
  /** keys: as from Input.read(); the same object comes back when sober. */
  read(dt, keys, drunk, moving) {
    this.t += dt; const k = swayOf(drunk);
    if (k < 0.01) { this.steer = keys.steer; return keys; }
    this.steer += (keys.steer - this.steer) * (1 - Math.exp(-dt / (0.02 + 0.3 * k)));
    const pull = moving || keys.fwd || keys.back || keys.steer ? wave(this.t, 1.3) * k * 0.75 : 0;
    return { ...keys, steer: Math.abs(this.steer + pull) < 0.02 ? 0 : clamp(this.steer + pull, -1, 1) };
  }
}
