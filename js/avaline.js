// Where avalanches run: two steep slopes beside the runs of every mountain, from the top down. Numbers only; world.js keeps the trees away from them.
const LINES = [
  ['kronplatz', 'SJEVERNI KULOAR', [[-760, -580], [-775, -543], [-792, -506], [-808, -470], [-825, -434], [-840, -397], [-847, -358], [-846, -318], [-840, -278], [-831, -239], [-820, -201], [-807, -163], [-795, -125], [-783, -87]]],
  ['kronplatz', 'ISTOČNI KULOAR', [[720, -420], [722, -380], [723, -340], [724, -300], [725, -260], [728, -220], [733, -180], [738, -141], [743, -101], [746, -61], [748, -41]]],
  ['jahorina', 'VUČJI ŽLIJEB', [[-2840, 2380], [-2801, 2372], [-2761, 2366], [-2721, 2363], [-2682, 2368], [-2644, 2382], [-2612, 2406], [-2584, 2434], [-2555, 2461], [-2523, 2486], [-2515, 2491]]],
  ['jahorina', 'OGORJELI ŽLIJEB', [[-2480, 340], [-2440, 345], [-2401, 350], [-2361, 353], [-2321, 356], [-2281, 358], [-2241, 360], [-2201, 360], [-2161, 359], [-2121, 359], [-2081, 358], [-2041, 360], [-2001, 362], [-1961, 364]]],
  ['krvavec', 'KOZJI ŽLIJEB', [[2840, 900], [2806, 921], [2772, 942], [2737, 961], [2700, 976], [2660, 975], [2628, 952], [2605, 919], [2586, 884], [2576, 867]]],
  ['krvavec', 'ZVOHOV ŽLIJEB', [[1960, 580], [1920, 582], [1880, 585], [1840, 589], [1800, 593], [1761, 599], [1722, 607], [1684, 619], [1657, 632]]],
  ['vogel', 'ŠIJSKI KULOAR', [[160, 3020], [158, 2980], [156, 2940], [156, 2900], [156, 2860], [158, 2820], [160, 2780], [162, 2740], [165, 2700], [166, 2660], [166, 2620], [166, 2580], [165, 2540], [165, 2500]]],
  ['vogel', 'ORLOV KULOAR', [[-920, 3220], [-916, 3180], [-908, 3141], [-901, 3102], [-892, 3062], [-884, 3023], [-877, 2984], [-870, 2945], [-863, 2905], [-854, 2866], [-842, 2828], [-827, 2791], [-809, 2755], [-789, 2721]]],
  ['nassfeld', 'GARTNERSKI ŽLIJEB', [[-120, 5380], [-127, 5419], [-133, 5459], [-137, 5499], [-138, 5539], [-137, 5579], [-134, 5618], [-129, 5658], [-124, 5698], [-122, 5718]]],
  ['nassfeld', 'KARNIJSKI ŽLIJEB', [[-2000, 7260], [-2000, 7300], [-2001, 7340], [-2002, 7380], [-2004, 7420], [-2007, 7460], [-2012, 7500], [-2017, 7539], [-2023, 7579], [-2029, 7618], [-2032, 7658], [-2034, 7698], [-2032, 7738], [-2026, 7778]]],
  ['sillian', 'GOLA STRANA', [[600, 7180], [600, 7220], [599, 7260], [598, 7300], [594, 7340], [592, 7380], [595, 7420], [606, 7458], [619, 7496], [634, 7533], [648, 7571], [659, 7609], [668, 7648], [675, 7687]]],
  ['sillian', 'THURNSKI ŽLIJEB', [[1440, 7020], [1432, 7059], [1424, 7098], [1415, 7137], [1406, 7176], [1401, 7216], [1402, 7256], [1409, 7295], [1418, 7334], [1418, 7374], [1405, 7412], [1385, 7446], [1360, 7478], [1332, 7506]]],
];
const curve = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
/** Half the width s metres below the top: narrow where it begins, wide where it comes to rest. */
export const half = (p, s) => 21 + 11 * Math.max(0, Math.min(1, s / p.L));
/** x, z and yaw for every metre; L is the length. up: as far down as it can break loose. */
export const PATHS = LINES.map(([area, name, pts], n) => {
  const x = [], z = [], at = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 40; k++) { const q = [at(i - 1), at(i), at(i + 1), at(i + 2)], t = k / 40; x.push(curve(...q.map((o) => o[0]), t)); z.push(curve(...q.map((o) => o[1]), t)); }
  const X = [x[0]], Z = [z[0]]; let left = 1; // evenly spaced again
  for (let i = 1; i < x.length; i++) { let ax = x[i - 1], az = z[i - 1], d = Math.hypot(x[i] - ax, z[i] - az); while (d >= left) { const f = left / d; ax += (x[i] - ax) * f; az += (z[i] - az) * f; X.push(ax); Z.push(az); d -= left; left = 1; } left -= d; }
  const L = X.length - 1, yaw = X.map((_, i) => { const a = Math.max(0, i - 6), b = Math.min(L, i + 6); return Math.atan2(X[b] - X[a], Z[b] - Z[a]); });
  return { n, area, name, x: X, z: Z, yaw, L, up: L * 0.55, x0: Math.min(...X) - 60, x1: Math.max(...X) + 60, z0: Math.min(...Z) - 60, z1: Math.max(...Z) + 60 };
});
/** The nearest slope within 60 m: { p, s: metres down from the top, w: metres to its left, d: from its middle }, or null. */
export function nearPath(x, z, out = {}) {
  let best = 3600; out.p = null;
  for (const p of PATHS) {
    if (x < p.x0 || x > p.x1 || z < p.z0 || z > p.z1) continue; let at = -1;
    for (let i = 0; i <= p.L; i += 8) { const d = (p.x[i] - x) ** 2 + (p.z[i] - z) ** 2; if (d < best) { best = d; at = i; } } if (at < 0) continue;
    for (let i = Math.max(0, at - 8), e = Math.min(p.L, at + 8); i <= e; i++) { const d = (p.x[i] - x) ** 2 + (p.z[i] - z) ** 2; if (d < best) { best = d; at = i; } }
    const c = Math.cos(p.yaw[at]), s = Math.sin(p.yaw[at]), dx = x - p.x[at], dz = z - p.z[at]; out.p = p; out.w = dx * c - dz * s; out.s = at + dx * s + dz * c; out.d = Math.sqrt(best);
  }
  return out.p ? out : null;
}
/** The place s metres down and w metres to the side. */
export function spot(p, s, w = 0) { const i = Math.max(0, Math.min(p.L, Math.round(s))), yaw = p.yaw[i], c = Math.cos(yaw), q = Math.sin(yaw), d = s - i; return { x: p.x[i] + w * c + d * q, z: p.z[i] - w * q + d * c, yaw }; }
/** On the snow that can slide, or close beside it. */
export const onPath = (x, z, far = 0) => { const n = nearPath(x, z, NEAR); return !!n && n.s > -6 - far && n.s < n.p.L + 6 + far && Math.abs(n.w) < half(n.p, n.s) + far; };
const NEAR = {};
