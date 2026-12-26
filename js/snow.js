// SkiSurfacePhysics: what kind of snow lies where, and what it does to a rider. No rendering.
// Groomed snow leaves the ride exactly as it is; every other kind is described as a change to it.
import { clamp, smoothstep, noise2, offPiste, nearestRun, lakeDist, treeline, featureAt } from './world.js';
import { TUNE } from './config.js';
import { freshAt } from './fresh.js';

export const KINDS = ['groomed', 'powder', 'moguls', 'ice', 'crust'];
export const SNOW_NAMES = { groomed: '', powder: 'PUDER', moguls: 'GRBE', ice: 'LED', crust: 'KORICA' };
/** grip, carve: share of the usual edge hold and turn; friction: added to PHYS.friction; brake: share; soft: how much more landing it forgives. */
const FEEL = {
  groomed: { grip: 1, carve: 1, friction: 0, brake: 1, soft: 0 },
  powder: { grip: 0.85, carve: 0.88, friction: 0.02, brake: 1.1, soft: 0.45 },
  moguls: { grip: 0.95, carve: 1.05, friction: 0.012, brake: 1, soft: 0.1 },
  ice: { grip: 0.5, carve: 0.82, friction: -0.018, brake: 0.55, soft: -0.08 },
  crust: { grip: 0.68, carve: 0.9, friction: 0.012, brake: 0.8, soft: 0 },
};

/** 0..1: scraped, shiny places on black runs, and the lake. The snow is coloured by the same numbers. */
export function iceAt(x, z, off = offPiste(x, z)) {
  if (off > -2) return lakeDist(x, z) < 0 ? 1 : 0;
  if (lakeDist(x, z) < 0) return 1;
  const { run, dist } = nearestRun(x, z);
  if (!run || run.level !== 'black' || dist > -3) return 0;
  return smoothstep(0.34, 0.5, noise2(x / 21, z / 34, 61)) * smoothstep(-3, -7, dist);
}
/** 0..1: old snow pressed hard by the wind, mostly above the trees. */
export const crustAt = (x, z) => smoothstep(0.12, 0.3, noise2(x / 70, z / 55, 62) - 0.25 * treeline(x, z));
/** Metres of loose snow, before anyone has ridden there. */
export const depthAt = (x, z, off = offPiste(x, z)) => (off <= 0 ? 0 : smoothstep(0, 12, off) * (0.3 + 0.17 * noise2(x / 24, z / 24, 63)));

// ---- Snow that has been ridden over is packed; it recovers as the tracks fill in.
const CELL = 1.6, packed = new Map(), key = (x, z) => Math.floor(x / CELL) * 65536 + Math.floor(z / CELL);
let fill = 0; // grows as snow and wind fill the tracks; one full unit makes a track disappear
export const snowClock = { get fill() { return fill; }, step(dt, storm, wind) { fill += dt * TUNE.fill * (0.0016 + 0.014 * storm + 0.004 * wind); } };
export function press(x, z, amount) {
  const k = key(x, z), o = packed.get(k), now = o ? Math.max(0, o.v - (fill - o.t)) : 0;
  packed.delete(k); packed.set(k, { v: Math.min(1, now + amount), t: fill });
  if (packed.size > 4000) packed.delete(packed.keys().next().value); // the oldest goes
}
export function packedAt(x, z) { const o = packed.get(key(x, z)); return o ? Math.max(0, o.v - (fill - o.t)) : 0; }

/** The snow under a point: kind, depth in metres and how it rides. Fills and returns `out`. */
export function snowAt(x, z, out = {}) {
  const off = offPiste(x, z);
  out.depth = 0; out.off = off;
  if (off <= 0) out.kind = iceAt(x, z, off) > 0.5 ? 'ice' : featureAt(x, z)?.kind === 'moguls' ? 'moguls' : 'groomed';
  else if (crustAt(x, z) > 0.5 && off > 6) { out.kind = 'crust'; out.depth = 0.06; }
  else { out.kind = 'powder'; out.depth = depthAt(x, z, off) * (1 - 0.75 * packedAt(x, z)) * TUNE.powder; }
  // Wherever a groomer has been the snow is firm, on the ice of a black run as well as in the woods.
  if (out.kind !== 'groomed' && out.kind !== 'moguls' && freshAt(x, z) && lakeDist(x, z) > 0) { out.kind = 'groomed'; out.depth = 0; }
  return Object.assign(out, FEEL[out.kind]);
}

/** How deep skis run: they float up with speed. Metres. */
export const sinkOf = (snow, speed) => snow.depth * (1 - 0.6 * smoothstep(3, 17, speed));

/** Changes over time for one rider. */
export class SkiSurfacePhysics {
  constructor() { this.now = snowAt(0, -1430); this.sink = 0; this.bury = 0; this.load = 0; }
  reset(x, z) { snowAt(x, z, this.now); this.x = x; this.z = z; this.sink = this.bury = this.load = 0; }
  /** Before moving: reads the snow. Returns what it does this step: { grip, carve, slow (m/s²), brake, push (m/s) }. */
  step(dt, p, input, speed, g) {
    // Read again only after a hand's breadth: snow does not change faster than that.
    const s = this.now, { x, z } = p.pos; if (!(Math.abs(x - this.x) + Math.abs(z - this.z) < 0.4)) { snowAt(x, z, s); this.x = x; this.z = z; }
    const out = this.out ??= {};
    this.sink = sinkOf(s, speed);
    // Leaning forward in deep snow drives the tips under; leaning back lets them come up.
    const deep = smoothstep(0.12, 0.3, s.depth), fast = smoothstep(9, 18, speed);
    this.bury = clamp(this.bury + dt * (p.tuck && deep > 0 ? deep * fast * 0.3 : input.back ? -1.6 : -0.7), 0, 1);
    // A turn held in soft snow presses it together; letting go gives some of that back.
    const pressing = Math.abs(p.yawRate) * speed > 7;
    out.push = 0;
    if (pressing) this.load = Math.min(1, this.load + dt * 1.4);
    else { if (this.load > 0.4 && Math.abs(p.steer) < 0.3 && s.kind === 'powder') out.push = 0.9 * this.load; this.load = pressing ? this.load : Math.max(0, this.load - dt * 5); if (out.push) this.load = 0; }
    out.grip = s.grip; out.brake = s.brake; out.carve = s.carve * (1 - 0.25 * Math.min(1, this.sink / 0.4));
    out.slow = (s.friction + 0.1 * this.sink) * g + 0.0045 * this.sink * speed * speed * 0.6 + this.bury * this.bury * 5;
    return out;
  }
}

/** Wind over the whole mountain: direction in radians it blows to, and strength 0..1. The same for a whole room. */
export function windAt(now, storm = 0) {
  const gust = 0.5 + 0.5 * noise2(now / 9, 3.3, 64), slow = 0.5 + 0.5 * noise2(now / 210, 8.1, 65);
  return { dir: 0.9 + 0.9 * noise2(now / 400, 1.7, 66), power: clamp(0.08 + 0.42 * slow * slow + 0.2 * gust * slow + 0.45 * storm * (0.7 + 0.3 * gust), 0, 1) };
}
