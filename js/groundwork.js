// The numbers behind one square of snow. No drawing here, so it also runs beside the game in groundworker.js.
import { noise2, smoothstep, getTerrainHeight, combedDist, nearestRun, CHUNK, chunkCorner, lakeDist, forestDensity, treeline } from './world.js';
import { iceAt } from './snow.js';
import { STREET, PARKING } from './places.js';

const colour = (hex) => [16, 8, 0].map((s) => { const c = ((hex >> s) & 255) / 255; return c < 0.04045 ? c * 0.0773993808 : (c * 0.9478672986 + 0.0521327014) ** 2.4; });
const POWDER = colour(0xf6f8fc), BLUE = colour(0xe6eef9), RUN = colour(0xf1f5fb), ICE = colour(0x8fbfe6);
// Snow is cleared from the road and the car park, so the asphalt can lie at the height people ride on.
const CLEARED = [[STREET.x0, STREET.x1, STREET.z - STREET.half, STREET.z + STREET.half], [PARKING.x0, PARKING.x1, PARKING.z0, PARKING.z1], [PARKING.x0 + 36, PARKING.x0 + 46, PARKING.z1, STREET.z - STREET.half]];
export const groundAt = (x, z) => getTerrainHeight(x, z) - (CLEARED.some(([a, b, c, d]) => x >= a && x <= b && z >= c && z <= d) ? 0.14 : 0);

/** Snow of one map square, QUADS along each side. A generator, so the work can be spread over many frames; returns typed arrays. */
export function* snowNumbers(i0, j0, QUADS) {
  const { x: x0, z: z0 } = chunkCorner(i0, j0), STEP = CHUNK / QUADS, icy = lakeDist(x0 + CHUNK / 2, z0 + CHUNK / 2) < 160, color = [0, 0, 0];
  const mix = (to, k) => { for (let i = 0; i < 3; i++) color[i] += (to[i] - color[i]) * k; };
  const pos = [], nor = [], uv = [], col = [], groom = [], wood = [], idx = [], row = QUADS + 1, wide = QUADS + 3, H = new Float32Array(wide * wide);
  // One more row all around gives the slopes, so light runs smoothly across squares.
  for (let j = 0; j < wide; j++) { for (let i = 0; i < wide; i++) H[j * wide + i] = groundAt(x0 + (i - 1) * STEP, z0 + (j - 1) * STEP); if (j % 4 === 0) yield; }
  const add = (i, j, u, v) => {
    const k = (j + 1) * wide + i + 1, x = x0 + i * STEP, z = z0 + j * STEP, dx = (H[k - 1] - H[k + 1]) / (2 * STEP), dz = (H[k - wide] - H[k + wide]) / (2 * STEP), l = Math.hypot(dx, 1, dz);
    pos.push(x, H[k], z); nor.push(dx / l, 1 / l, dz / l); uv.push(u, v);
  };
  const paint = (x, z, c) => {
    for (let i = 0; i < 3; i++) color[i] = POWDER[i];
    mix(BLUE, noise2(x / 60, z / 60, 21) * 0.5 + 0.5); mix(RUN, smoothstep(1, -1, c));
    if (icy) mix(ICE, smoothstep(3, -5, lakeDist(x, z))); else if (c < -2) mix(ICE, 0.62 * iceAt(x, z, c));
    col.push(color[0], color[1], color[2]); groom.push(Math.max(-12, Math.min(12, c))); wood.push(c > 5 ? forestDensity(x, z) * treeline(x, z) : 0);
  };
  for (let j = 0; j <= QUADS; j++) {
    for (let i = 0; i <= QUADS; i++) { const x = x0 + i * STEP, z = z0 + j * STEP; add(i, j, x, z); paint(x, z, combedDist(x, z)); }
    if (j % 4 === 0) yield;
  }
  for (let j = 0; j < QUADS; j++) {
    for (let i = 0; i < QUADS; i++) {
      let ids = [j * row + i, j * row + i + 1, (j + 1) * row + i, (j + 1) * row + i + 1];
      if (ids.some((k) => groom[k] < 1.5)) {
        // Groomed quads get their own corners so the grooves can follow the run.
        const r = nearestRun(x0 + (i + 0.5) * STEP, z0 + (j + 0.5) * STEP).run;
        if (r) ids = ids.map((k, n) => {
          const x = pos[k * 3], z = pos[k * 3 + 2], v = r.v(x, z), at = pos.length / 3;
          add(i + (n & 1), j + (n >> 1), r.u(x, z) - r.x(v), v); for (let c = 0; c < 3; c++) col.push(col[k * 3 + c]); groom.push(groom[k]); wood.push(wood[k]);
          return at;
        });
      }
      const [a, b, c, d] = ids; idx.push(a, c, b, b, c, d);
    }
    if (j % 4 === 0) yield;
  }
  let low = Infinity, high = -Infinity; for (const h of H) { if (h < low) low = h; if (h > high) high = h; }
  const x = x0 + CHUNK / 2, y = (low + high) / 2, z = z0 + CHUNK / 2;
  return { position: new Float32Array(pos), normal: new Float32Array(nor), uv: new Float32Array(uv), color: new Float32Array(col), groom: new Float32Array(groom), wood: new Float32Array(wood), index: new Uint16Array(idx), ball: [x, y, z, Math.hypot(CHUNK / 2, (high - low) / 2, CHUNK / 2)] };
}
/** Several squares [i, j] in one piece, for the distance. */
export function* manyNumbers(list, quads) {
  if (list.length === 1) return yield* snowNumbers(...list[0], quads);
  const all = []; for (const [i, j] of list) all.push(yield* snowNumbers(i, j, quads));
  const out = {}, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const k of ['position', 'normal', 'uv', 'color', 'groom', 'wood', 'index']) { out[k] = new all[0][k].constructor(all.reduce((n, a) => n + a[k].length, 0)); let at = 0; for (const a of all) { out[k].set(a[k], at); at += a[k].length; } }
  let first = 0, at = 0; for (const a of all) { for (let i = 0; i < a.index.length; i++) out.index[at++] += first; first += a.position.length / 3; }
  yield;
  for (let i = 0; i < out.position.length; i++) { const v = out.position[i], a = i % 3; if (v < lo[a]) lo[a] = v; if (v > hi[a]) hi[a] = v; }
  out.ball = [...lo.map((v, a) => (v + hi[a]) / 2), Math.hypot(...lo.map((v, a) => (hi[a] - v) / 2))]; return out;
}
export function snowNow(list, quads) { const job = manyNumbers(list, quads); for (;;) { const s = job.next(); if (s.done) return s.value; } }
