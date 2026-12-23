// Time of day and weather. Everything follows from the shared clock, so a room sees the same sky.
import { clamp, smoothstep, mulberry32 } from './world.js';

export const DAY = 1440;          // real seconds in a game day: 18 minutes of light, 6 of night
const SLOT = 240, BLEND = 25;     // one kind of weather lasts four minutes
export const WEATHER = { sun: 'sunčano', fog: 'maglovito', snow: 'snježno' };

/** Clock on the mountain, 0..24. The night passes faster than the day. */
export function hourAt(now) {
  const t = (((now % DAY) + DAY) % DAY) / DAY;
  return t < 0.75 ? 6 + (t / 0.75) * 14 : (20 + ((t - 0.75) / 0.25) * 10) % 24;
}
/** Seconds to add to the clock to move it `hours` ahead. */
export function secondsTo(now, hours) {
  const want = (hourAt(now) + hours) % 24, t = want >= 6 && want < 20 ? ((want - 6) / 14) * 0.75 : 0.75 + ((((want - 20) + 24) % 24) / 10) * 0.25;
  return ((t * DAY - (now % DAY)) + DAY) % DAY;
}
export const weatherText = (kind, h) => (kind === 'sun' && (h < 6 || h >= 20) ? 'vedro' : WEATHER[kind]);
export const hourText = (h) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 6) * 10).padStart(2, '0')}`;

export function kindOf(slot) { const r = mulberry32(slot * 7919 + 13)(); return r < 0.58 ? 'sun' : r < 0.76 ? 'fog' : 'snow'; }
/** { kind, fog, snow } with 0..1 amounts that ease from one kind into the next. */
export function weatherAt(now, forced = null) {
  if (forced) return { kind: forced, fog: +(forced === 'fog'), snow: +(forced === 'snow') };
  const slot = Math.floor(now / SLOT), k = smoothstep(0, BLEND, now - slot * SLOT), a = kindOf(slot - 1), b = kindOf(slot);
  const mix = (w) => (a === w ? 1 - k : 0) + (b === w ? k : 0);
  return { kind: b, fog: mix('fog'), snow: mix('snow') };
}

// hour, sky top, middle, horizon (also the fog), light from above, its strength, sun colour, brightness of the snow
const NIGHT = [0x070b22, 0x111c48, 0x1e2f5e, 0x7a96e0, 0.8, 0xffffff, 0.24];
const NOON = [0x1c5fc4, 0x5a9ee8, 0xbcd3ea, 0xb4d4ff, 1.55, 0xfff0d0, 1];
const KEYS = [
  [0, ...NIGHT], [4.8, ...NIGHT],
  [6, 0x24407f, 0x8a6fa8, 0xf0a58a, 0xd0b4d0, 1.05, 0xffb58a, 0.6],
  [7.6, 0x2f74cf, 0x86b8ea, 0xd6dbe8, 0xc0d2f4, 1.4, 0xffe0b8, 0.9],
  [9, ...NOON], [16.3, ...NOON],
  [18, 0x2b4fa8, 0xcf90b0, 0xffb98a, 0xe0bcd0, 1.3, 0xffb870, 0.85],
  [19.2, 0x2a1f6a, 0xc2408a, 0xff7f55, 0xc690c4, 1.05, 0xff8a50, 0.6],
  [20.3, 0x10143c, 0x4a2a72, 0x7a4a80, 0x9484d0, 0.88, 0xff8a50, 0.36],
  [21.3, ...NIGHT], [24, ...NIGHT],
];
const rgb = (h) => [(h >> 16) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
export const mix = (a, b, k) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k);
const TABLE = KEYS.map((k) => k.map((v, i) => ([1, 2, 3, 4, 6].includes(i) ? rgb(v) : v)));

/** Colours and lights for an hour and weather. Colours are sRGB triples. */
export function skyAt(hour, w) {
  let i = 1; while (i < TABLE.length - 1 && TABLE[i][0] < hour) i++;
  const A = TABLE[i - 1], B = TABLE[i], k = clamp((hour - A[0]) / (B[0] - A[0]), 0, 1), v = (n) => mix(A[n], B[n], k);
  const cloud = Math.max(w.fog, w.snow * 0.85), level = v(7), grey = [0.8 * level, 0.84 * level, 0.9 * level];
  const horizon = mix(v(3), grey, cloud * 0.85);
  const a = Math.PI * ((hour - 5.7) / 14.6), up = Math.sin(a), day = hour > 5.7 && hour < 20.3;
  const night = 1 - smoothstep(0.3, 0.7, level), sun = day ? smoothstep(0, 0.22, up) : 0;
  return {
    top: mix(v(1), horizon, cloud * 0.92), middle: mix(v(2), horizon, cloud * 0.95), horizon, level, night, cloud,
    above: mix(v(4), grey, cloud * 0.5), aboveLight: v(5) * (1 + 0.12 * cloud),
    sunDir: [Math.cos(a) * 0.95, up, -0.42], sunUp: day && up > -0.02, sunColor: v(6), sunLight: 2.3 * sun * (1 - 0.8 * cloud),
    moonLight: (hour > 21 || hour < 4.8 ? 1 : hour >= 20.3 ? (hour - 20.3) / 0.7 : hour < 5.7 ? (5.7 - hour) / 0.9 : 0) * 0.85 * (1 - 0.6 * cloud),
    density: 0.0013 + 0.0062 * w.fog + 0.0026 * w.snow, lamps: Math.max(night, cloud * 0.35),
  };
}
