// Logos on gear from logos/, one colour each: black on light gear, white on dark. Brands without a picture get lettering.
import * as THREE from '../vendor/three.module.js';
import { drawCrest } from './crest.js';

// font, slant, weight, letter spacing in px at size 52, lower case
const S = (font, italic = false, weight = 400, gap = 0, lower = false) => ({ font, italic, weight, gap, lower });
const HEAVY = 'Impact, "Arial Narrow", sans-serif', WIDE = '"Arial Black", Arial, sans-serif', SANS = 'Arial, Helvetica, sans-serif', ROUND = '"Trebuchet MS", Verdana, sans-serif', SERIF = 'Georgia, "Times New Roman", serif';
export const STYLE = {
  ATOMIC: S(WIDE, true, 900), SALOMON: S(SANS, false, 700, 3), ROSSIGNOL: S(SANS, false, 700, 1), HEAD: S(WIDE, false, 900, 5), FISCHER: S(SANS, true, 700, 1), VOLKL: S(WIDE, false, 900, 2), NORDICA: S(SANS, true, 700, 2), K2: S(WIDE, true, 900), ELAN: S(SANS, false, 700, 6, true),
  BLIZZARD: S(HEAVY, true), DYNASTAR: S(SANS, true, 700), ARMADA: S(SANS, false, 700, 8), 'STÖCKLI': S(SERIF, false, 700), FACTION: S(SANS, false, 700, 6), LINE: S(HEAVY, false, 400, 6),
  BURTON: S(WIDE, false, 900, 1), 'LIB TECH': S(HEAVY, false, 400, 2), CAPITA: S(HEAVY, false, 400, 5), JONES: S(SANS, false, 700, 6), RIDE: S(WIDE, true, 900), NITRO: S(HEAVY, true, 400, 3), ARBOR: S(SERIF, false, 700, 4), GNU: S(ROUND, false, 700, 0, true), 'NEVER SUMMER': S(SERIF, true, 700),
  POC: S(WIDE, false, 900, 4), GIRO: S(SANS, true, 700, 4), SMITH: S(SANS, false, 700, 3), UVEX: S(WIDE, false, 900, 0, true), ANON: S(SANS, false, 700, 8, true), 'SWEET PROTECTION': S(SANS, false, 700), OAKLEY: S(WIDE, true, 900), DRAGON: S(HEAVY, true, 400, 2),
  'THE NORTH FACE': S(SANS, false, 700), SPYDER: S(HEAVY, true, 400, 4), ADIDAS: S(ROUND, false, 700, 0, true), COLUMBIA: S(SANS, false, 700, 1), MAMMUT: S(SANS, false, 700, 5), PATAGONIA: S(SERIF, false, 400, 0, true), 'HELLY HANSEN': S(SANS, false, 700), DESCENTE: S(SANS, true, 700, 2), OZONE: S(WIDE, false, 900, 1), GIN: S(HEAVY, true, 400, 3), 'LEVEL WINGS': S(HEAVY, false, 400, 3), 'LITTLE CLOUD': S(ROUND, false, 700), NIVIUK: S(SANS, true, 700, 4), SWING: S(WIDE, true, 900), NOVA: S(SANS, false, 700, 8), ADVANCE: S(SANS, false, 700, 3), DUDEK: S(HEAVY, false, 400, 2), 'AIR DESIGN': S(SANS, true, 700, 2), FLARE: S(WIDE, false, 900, 3), BGD: S(ROUND, true, 700, 2),
  KJUS: S(SANS, false, 400, 8), QUIKSILVER: S(ROUND, true, 700), VOLCOM: S(HEAVY, false, 400, 3), PICTURE: S(SANS, false, 700, 1), DC: S(WIDE, false, 900),
  LANGE: S(SANS, true, 700, 3), TECNICA: S(SANS, true, 700), DALBELLO: S(SANS, false, 700, 1), THIRTYTWO: S(SANS, false, 700, 1, true), HESTRA: S(SERIF, false, 700, 5), LEVEL: S(WIDE, true, 900), DAKINE: S(SANS, false, 700, 5), DEUTER: S(ROUND, false, 700, 0, true), OSPREY: S(SANS, false, 700, 5), EVOC: S(WIDE, false, 900, 0, true), ORTOVOX: S(SANS, false, 700, 2, true),
};
export const BRANDS = Object.keys(STYLE);
export const fileOf = (brand) => brand.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ /g, '-') + '.png';

const pictures = new Map(), waiting = [];
/** Loads the logos listed in logos/popis.json. */
export async function loadLogos() {
  let list = [];
  try { list = await (await fetch('logos/popis.json')).json(); } catch { return; }
  for (const brand of BRANDS) if (Array.isArray(list) && list.includes(fileOf(brand))) {
    const img = new Image();
    img.onload = () => { pictures.set(brand, img); for (const w of waiting) if (w.brand === brand) w.draw(); };
    img.src = 'logos/' + fileOf(brand);
  }
}

const inked = new Map();
/** The logo filled with one colour. */
function tinted(brand, img, ink) {
  const key = brand + ink;
  if (!inked.has(key)) { const c = document.createElement('canvas'), q = c.getContext('2d'); c.width = img.width; c.height = img.height; q.drawImage(img, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = ink; q.fillRect(0, 0, c.width, c.height); inked.set(key, c); }
  return inked.get(key);
}
/** Brand centred at 0, 0 inside a w by h box. */
function letter(g, brand, w, h, ink) {
  const img = pictures.get(brand);
  if (img) { const k = Math.min(w / img.width, h / img.height) * 0.96; g.drawImage(tinted(brand, img, ink), (-img.width * k) / 2, (-img.height * k) / 2, img.width * k, img.height * k); return; }
  const s = STYLE[brand], size = h * 0.82;
  g.font = `${s.italic ? 'italic ' : ''}${s.weight} ${size}px ${s.font}`; g.letterSpacing = (s.gap * size) / 52 + 'px';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink;
  g.fillText(s.lower ? brand.toLowerCase() : brand, 0, h * 0.04, w * 0.97);
}
const css = (c) => '#' + c.toString(16).padStart(6, '0');
const light = (c) => 0.3 * (c >> 16) + 0.59 * ((c >> 8) & 255) + 0.11 * (c & 255) > 135;
export const inkOn = (c) => (light(c) ? '#15161c' : '#ffffff');

const kept = new Map();
/** One shared material per picture. Shared ones are never disposed, so the number of kinds is limited by the catalogue. */
function material(key, w, h, brand, paint, extra) {
  if (!kept.has(key)) {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = w; c.height = h;
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    const draw = () => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); paint(g); map.needsUpdate = true; };
    draw(); if (brand) waiting.push({ brand, draw });
    kept.set(key, new THREE.MeshStandardMaterial({ map, roughness: extra ? 0.7 : 0.22, ...extra }));
  }
  return kept.get(key);
}
export const brandMaterial = (brand, ink) => material(brand + ink, 384, 96, brand, (g) => { g.translate(192, 48); letter(g, brand, 384, 96, ink); }, { transparent: true, depthWrite: false });

/** The crest of a club, sewn on. Clubs come and go, so only so many are kept. */
const crests = new Set();
export function crestMaterial(code) { if (!crests.has(code) && crests.size > 150) [code] = crests; crests.add(code); return material('crest' + code, 256, 256, null, (g) => drawCrest(g, code, 256), { transparent: true, depthWrite: false }); }

/** Cloth of a canopy: across the picture lies the span, from top to bottom the way round it: tail, top, nose, belly, tail. */
export function sailMaterial(a, b, art, brand) {
  const W = 1024, H = 512, N = 30, key = ['sail', a, b, art, brand].join(), fresh = !kept.has(key);
  const m = material(key, W, H, brand, (g) => {
    g.fillStyle = css(a); g.fillRect(0, 0, W, H); const poly = (...p) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i] * W, p[i + 1] * 256); g.fill(); };
    let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const belly of [0, 1]) { // both faces with the nose in the middle of the picture
      g.save(); g.beginPath(); g.rect(0, belly * 256, W, 256); g.clip(); if (belly) { g.translate(0, H); g.scale(1, -1); } g.fillStyle = g.strokeStyle = css(b);
      if (art === 'stripe') { g.fillRect(0, 196, W, 60); g.fillRect(0, 26, W, 26); } else if (art === 'split') poly(0, 0, 0.5, 0, 0.42, 1, 0, 1);
      else if (art === 'peaks') for (let i = 0; i < 9; i++) poly(i / 8 - 0.09, 0, i / 8, 0.45 + (i % 3) * 0.2, i / 8 + 0.09, 0);
      else if (art === 'splash') for (let i = 0; i < 60; i++) { g.beginPath(); g.arc(rnd() * W, rnd() * 256, 5 + rnd() ** 3 * 70, 0, 7); g.fill(); }
      else if (art === 'checker') { for (let y = 0; y < 8; y++) for (let x = 0; x < 32; x++) if ((x + y) % 2 && (x < 8 || x > 23)) g.fillRect(x * 32, y * 32, 32, 32); }
      else if (art === 'flames') for (let i = 0; i < 15; i++) { const x = (i + 0.5) / 15; poly(x - 0.05, 1, x + 0.01, 0.25 + rnd() * 0.4, x + 0.05, 1); }
      else if (art === 'rings') { g.lineWidth = 26; for (const x of [0.12, 0.5, 0.88]) for (const r of [46, 104]) { g.beginPath(); g.arc(x * W, 128, r, 0, 7); g.stroke(); } }
      else if (art === 'bolts') for (const x of [0.04, 0.22, 0.66, 0.84]) poly(x, 0, x + 0.09, 0.55, x + 0.05, 0.55, x + 0.11, 1, x - 0.01, 0.42, x + 0.035, 0.42);
      g.restore();
    }
    // Seams of the cells, the dark mouths under the nose and a hem along the tail
    for (let i = 0; i <= N; i++) { const x = (i / N) * W; g.fillStyle = '#0000002e'; g.fillRect(x - 1, 0, 2, H); g.fillStyle = '#ffffff1c'; g.fillRect(x + 1.5, 0, 3, H); if (i < N) { g.fillStyle = '#0b0d14d8'; g.beginPath(); g.ellipse(x + W / N / 2, 281, W / N / 2 - 4, 13, 0, 0, 7); g.fill(); } }
    g.fillStyle = '#0000003a'; g.fillRect(0, 0, W, 5); g.fillRect(0, H - 5, W, 5); if (!brand) return;
    for (const y of [132, 398]) { g.save(); g.translate(W / 2, y); g.rotate(Math.PI); g.fillStyle = css(a); g.fillRect(-250, -52, 500, 104); letter(g, brand, 470, 96, inkOn(a)); g.restore(); }
  }, { roughness: 0.78, side: THREE.DoubleSide });
  if (fresh) { m.emissive.set(0xffffff); m.emissiveMap = m.map; m.emissiveIntensity = 0.13; } return m; // thin cloth lets the sun through
}

export const ARTS = { stripe: 'Traka', split: 'Pola-pola', peaks: 'Vrhovi', splash: 'Mrlje', checker: 'Kocke', flames: 'Plamen', rings: 'Krugovi', bolts: 'Munje', clean: 'Čisto' };
/** Top sheet of a ski or a board. The long side of the picture runs from tail to tip. */
export function topMaterial(kind, a, b, art, brand) {
  const W = kind === 'ski' ? 64 : 256, H = 1024;
  return material([kind, a, b, art, brand].join(), W, H, brand, (g) => {
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    g.fillStyle = css(a); g.fillRect(0, 0, W, H); g.fillStyle = g.strokeStyle = css(b);
    const poly = (...p) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i] * W, p[i + 1] * H); g.fill(); };
    if (art === 'stripe') { g.fillRect(W * 0.12, 0, W * 0.12, H); g.fillRect(W * 0.76, 0, W * 0.12, H); }
    else if (art === 'split') poly(0, 0, 1, 0, 1, 0.42, 0, 0.58);
    else if (art === 'peaks') for (let i = 0; i < 9; i++) poly(i % 2 ? 0 : -0.3, i * 0.12 + 0.1, 0.35 + (i % 3) * 0.2, i * 0.12, i % 2 ? 1.3 : 1, i * 0.12 + 0.1);
    else if (art === 'splash') for (let i = 0; i < 46; i++) { g.beginPath(); g.arc(rnd() * W, rnd() * H, 4 + rnd() ** 3 * W * 0.45, 0, 7); g.fill(); }
    else if (art === 'checker') { const n = kind === 'ski' ? 2 : 6, q = W / n; for (let y = 0; y < H / q; y++) for (let x = 0; x < n; x++) if ((x + y) % 2 && (y * q < H * 0.24 || y * q > H * 0.76)) g.fillRect(x * q, y * q, q, q); }
    else if (art === 'flames') { for (let i = 0; i < 7; i++) { const x = (i + 0.5) / 7, t = 0.24 + rnd() * 0.24; poly(x - 0.12, 0, x, t, x + 0.12, 0); poly(x - 0.12, 1, x + 0.03, 1 - t, x + 0.12, 1); } }
    else if (art === 'rings') { g.lineWidth = W * 0.09; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(W * 0.5, H * (0.08 + i * 0.17), W * (0.3 + (i % 2) * 0.22), 0, 7); g.stroke(); } }
    else if (art === 'bolts') for (let i = 0; i < 4; i++) { const y = i * 0.26; poly(0.55, y, 0.1, y + 0.13, 0.45, y + 0.13, 0.3, y + 0.24, 0.9, y + 0.09, 0.55, y + 0.09); }
    if (!brand) return;
    const band = art === 'clean' ? 0 : W * 0.62;
    for (const [y, len] of kind === 'ski' ? [[0.24, 330], [0.79, 260]] : [[0.5, 620]]) {
      g.save(); g.translate(W / 2, y * H); g.rotate(-Math.PI / 2);
      if (band) { g.fillStyle = css(a); g.fillRect(-len / 2, -band / 2, len, band); }
      letter(g, brand, len * 0.94, W * (kind === 'ski' ? 0.62 : 0.5), inkOn(a)); g.restore();
    }
  });
}
