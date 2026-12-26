// Draws the crest of a club: the shape, how it is divided, and the symbol. Used on jerseys, flags and in the menu.
import { readCrest } from './clubsave.js';

const css = (c, k = 1) => `rgb(${[c >> 16, (c >> 8) & 255, c & 255].map((v) => Math.round(Math.min(255, v * k))).join()})`, light = (c) => 0.3 * (c >> 16) + 0.59 * ((c >> 8) & 255) + 0.11 * (c & 255);
const poly = (...p) => 'M' + p.reduce((s, v, i) => s + (i ? (i % 2 ? ',' : 'L') : '') + v, '') + 'Z';
// Outlines in a square of 100 by 100.
const SHAPE = ['M50 4C64 11 78 14 92 14C94 52 82 80 50 97C18 80 6 52 8 14C22 14 36 11 50 4Z', 'M50 4A46 46 0 1 1 49.9 4Z', poly(50, 3, 91, 26, 91, 74, 50, 97, 9, 74, 9, 26), poly(50, 2, 95, 50, 50, 98, 5, 50), 'M20 8H80Q92 8 92 20V80Q92 92 80 92H20Q8 92 8 80V20Q8 8 20 8Z', poly(12, 5, 88, 5, 88, 96, 50, 76, 12, 96)];
const FIELD = ['', 'M50 0H100V100H50Z', 'M100 0V100H0Z', 'M0 36H100V64H0Z', poly(0, 78, 50, 34, 100, 78, 100, 100, 0, 100), 'M50 0H100V50H50ZM0 50H50V100H0Z'];
const spin = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * Math.PI * 2)).join(''), at = (a, r, x = 50, y = 50) => `${(x + Math.sin(a) * r).toFixed(2)} ${(y - Math.cos(a) * r).toFixed(2)}`;
const dot = (x, y, r, ry = r) => `M${x - r} ${y}a${r} ${ry} 0 1 0 ${2 * r} 0a${r} ${ry} 0 1 0 ${-2 * r} 0Z`;
/** A bar from one point to another. */
const bar = (x, y, X, Y, w) => { const l = Math.hypot(X - x, Y - y), a = (-(Y - y) / l) * w * 0.5, b = ((X - x) / l) * w * 0.5; return poly(x + a, y + b, X + a, Y + b, X - a, Y - b, x - a, y - b); };
const arm = (a) => { const p = (r, o = 0, s = 0) => { const q = a + s; return [50 + Math.sin(a) * r + Math.sin(q) * o, 50 - Math.cos(a) * r - Math.cos(q) * o]; }; return bar(50, 50, ...p(29), 4.6) + [13, 21].map((r) => bar(...p(r), ...p(r, 9, 0.9), 3.8) + bar(...p(r), ...p(r, 9, -0.9), 3.8)).join(''); };
const SYMBOL = [
  poly(17, 72, 38, 35, 48, 51, 60, 27, 84, 72) + 'M38 35L31 47L37 52L41 47L45 52L48 51ZM60 27L51 43L57 50L61 44L66 50L71 47Z',
  spin(6, arm),
  bar(27, 77, 70, 25, 7) + bar(73, 77, 30, 25, 7) + 'M70 25Q74 18 80 21L73 28ZM30 25Q26 18 20 21L27 28Z' + bar(43, 60, 34, 52, 4) + bar(57, 60, 66, 52, 4),
  'M' + Array.from({ length: 10 }, (_, i) => at((i / 10) * Math.PI * 2, i % 2 ? 13 : 31)).join('L') + 'Z',
  poly(57, 18, 30, 55, 47, 55, 41, 83, 71, 43, 53, 43),
  poly(22, 66, 18, 34, 35, 48, 50, 25, 65, 48, 82, 34, 78, 66) + 'M22 70H78V77H22Z',
  dot(50, 62, 15, 12) + dot(28, 47, 6.4, 8.6) + dot(41.5, 34, 6.6, 9) + dot(58.5, 34, 6.6, 9) + dot(72, 47, 6.4, 8.6),
  'M52 18C56 34 73 41 71 60C70 73 61 81 50 81C38 81 29 72 29 60C29 50 35 44 38 36C42 40 43 44 43 48C49 41 53 31 52 18ZM50 76C57 76 61 71 60 64C59 58 53 55 52 48C47 54 40 58 40 66C40 72 44 76 50 76Z',
  poly(50, 17, 63, 36, 57, 36, 69, 53, 62, 53, 76, 71, 54, 71, 54, 82, 46, 82, 46, 71, 24, 71, 38, 53, 31, 53, 43, 36, 37, 36),
  bar(16, 33, 84, 21, 4) + 'M47 27H53V41H47ZM33 40H67Q74 40 75 48L77 68Q77 77 69 77H31Q23 77 23 68L25 48Q26 40 33 40ZM31 47L29 61H47.500V47ZM52.5 47V61H71L69 47Z',
  'M50 20C68 20 77 32 77 46C77 55 73 60 67 63V74Q67 79 62 79H38Q33 79 33 74V63C27 60 23 55 23 46C23 32 32 20 50 20ZM39 42A7 7.5 0 1 0 39.1 42ZM61 42A7 7.5 0 1 0 61.1 42ZM50 58L46 66H54Z',
  'M50 79C30 65 21 54 21 42C21 32 28 26 36 26C43 26 48 30 50 35C52 30 57 26 64 26C72 26 79 32 79 42C79 54 70 65 50 79Z',
];

/** Fills a square canvas of the given size. */
export function drawCrest(g, code, size) {
  const c = readCrest(code); if (!c) return; const outline = new Path2D(SHAPE[c.shape]), sign = new Path2D(SYMBOL[c.symbol]), dark = '#14131f';
  g.save(); g.scale(size / 100, size / 100); g.lineJoin = 'round'; g.save(); g.clip(outline); g.fillStyle = css(c.a); g.fillRect(0, 0, 100, 100);
  if (c.field) { g.fillStyle = css(c.b); g.fill(new Path2D(FIELD[c.field])); g.strokeStyle = 'rgba(12,10,24,.35)'; g.lineWidth = 1; g.stroke(new Path2D(FIELD[c.field])); }
  const shine = g.createLinearGradient(0, 0, 60, 100); shine.addColorStop(0, 'rgba(255,255,255,.28)'); shine.addColorStop(0.45, 'rgba(255,255,255,0)'); shine.addColorStop(1, 'rgba(0,0,0,.28)'); g.fillStyle = shine; g.fillRect(0, 0, 100, 100);
  g.lineWidth = 13; g.strokeStyle = dark; g.stroke(outline); g.lineWidth = 9.5; g.strokeStyle = light(c.a) > 200 && light(c.b) > 200 ? '#b9bfcc' : css(light(c.b) > light(c.a) ? c.b : 0xf2f2f2); g.stroke(outline); g.lineWidth = 3; g.strokeStyle = dark; g.stroke(outline); g.restore();
  // The symbol sits a little higher in a shield, and is smaller where the corners are cut.
  const k = [0.8, 0.86, 0.84, 0.66, 0.92, 0.78][c.shape], y = [-2, 0, 0, 0, 0, -7][c.shape]; g.translate(50, 50 + y); g.scale(k, k); g.translate(-50, -50);
  g.lineWidth = 8; g.strokeStyle = dark; g.stroke(sign); g.fillStyle = '#ffffff'; g.fill(sign, 'evenodd'); if (![0, 7, 9, 10].includes(c.symbol)) g.fill(sign); g.restore();
}
/** A little picture for the page. */
export function crestPicture(code, size = 96) { const e = document.createElement('canvas'); e.width = e.height = size * 2; e.className = 'crest'; e.style.width = e.style.height = size + 'px'; e.setAttribute('aria-hidden', 'true'); drawCrest(e.getContext('2d'), code, size * 2); return e; }
