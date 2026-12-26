// Snow a groomer has just been over, in small squares: who rides there finds firm snow, and nobody is paid twice for it.
export const CELL = 1.2, LIFE = 1200, NEW = 1080; // metres; seconds until the trail is gone; seconds until it pays again
const cells = new Map(), W = 16384;
export const keyOf = (x, z) => Math.floor((x + 4000) / CELL) * W + Math.floor((z + 2500) / CELL);
export const middle = (k) => ({ x: (Math.floor(k / W) + 0.5) * CELL - 4000, z: (k % W + 0.5) * CELL - 2500 });
/** The clock of the page, not of the game: it only runs forwards. */
export const age = { now: () => (typeof performance === 'undefined' ? Date.now() : performance.now()) / 1000 };
/** True if the square was due. t: when it was groomed. */
export function comb(k, t = age.now()) { const o = cells.get(k), due = o === undefined || t - o > NEW; if (o === undefined || t > o) cells.set(k, t); return due; }
export const freshKey = (k, now = age.now()) => { const o = cells.get(k); return o !== undefined && now - o < LIFE; };
export const freshAt = (x, z) => cells.size > 0 && freshKey(keyOf(x, z));
export const due = (k, now = age.now()) => { const o = cells.get(k); return o === undefined || now - o > NEW; };
export function tidy(now = age.now()) { for (const [k, t] of cells) if (now - t > LIFE) cells.delete(k); }
export const wipe = () => cells.clear();
