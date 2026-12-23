// Ground floors of places one can enter: display windows with goods in them, awnings, a proper door and lamps.
import * as THREE from '../vendor/three.module.js';
import { hull, pillow } from './scenery.js';
import { pipe, soft } from './liftmodels.js';
import { CLOTH, METAL, PLASTER, SNOW, STONE, WOOD } from './surfaces.js';

const { PI, sin, cos, max, min, floor } = Math, STEEL = 0x8c97a8, DARK = 0x1d212b, GEAR = [0xd8202f, 0x19b5e8, 0xffd21f, 0x1c4fa8, 0x7ac943, 0xff4f9a, 0xf4f6fa, 0x7a3fd1];
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), cyl = (a, b, h, x, y, z, n = 12) => new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z), ball = (r, x, y, z, n = 12) => new THREE.SphereGeometry(r, n, 8).translate(x, y, z);
const tube = (pts, r, n = 8) => pipe(pts, r, n, 7);

function ski(p, x, y, z, i) {
  const c = GEAR[i % 8], c2 = GEAR[(i + 3) % 8], t = -0.1;
  const put = (g) => g.rotateX(t).translate(x, y, z);
  p.push([put(box(0.1, 1.5, 0.025, 0, 0.75, 0)), c, 0], [put(box(0.085, 0.16, 0.022).rotateX(0.45).translate(0, 1.56, 0.035)), c, 0], [put(box(0.05, 0.9, 0.03, 0, 0.72, 0.002)), c2, 0], [put(box(0.075, 0.16, 0.08, 0, 0.62, 0.04)), DARK, 0], [put(box(0.075, 0.1, 0.09, 0, 0.88, 0.04)), DARK, 0]);
}
function board(p, x, y, z, i) {
  const c = GEAR[(i + 1) % 8], c2 = GEAR[(i + 6) % 8], put = (g) => g.rotateX(-0.1).translate(x, y, z);
  p.push([put(new THREE.CapsuleGeometry(0.145, 1.22, 6, 14).scale(1, 1, 0.09).translate(0, 0.77, 0)), c, 0], [put(new THREE.CapsuleGeometry(0.07, 0.8, 4, 10).scale(1, 1, 0.2).translate(0, 0.77, 0.0)), c2, 0]);
  for (const y1 of [0.52, 1.02]) p.push([put(box(0.24, 0.12, 0.08, 0, y1, 0.05)), DARK, 0]);
}
/** A dummy in a jacket. */
function dummy(p, x, y, z, i) {
  const c = GEAR[i % 8], a = GEAR[(i + 2) % 8], up = (g) => g.rotateX(-PI / 2).translate(x, y, z);
  p.push([up(hull([[1.46, 0.085, -0.08, 0.08], [1.4, 0.2, -0.1, 0.1], [1.28, 0.225, -0.13, 0.13], [1.02, 0.19, -0.125, 0.125], [0.78, 0.2, -0.13, 0.13], [0.74, 0.19, -0.12, 0.12]], 18, 0.8)), c, CLOTH], [box(0.012, 0.62, 0.02, x, y + 1.08, z + 0.13), STEEL, METAL], [cyl(0.075, 0.09, 0.14, x, y + 1.5, z), a, CLOTH], [ball(0.115, x, y + 1.66, z, 14), 0xe6e1d8, 0], [ball(0.135, x, y + 1.7, z - 0.012, 16), a, 0]);
  p.push([box(0.23, 0.09, 0.05, x, y + 1.67, z + 0.105), DARK, 0]);
  for (const s of [-1, 1]) p.push([tube([[x + s * 0.2, y + 1.36, z], [x + s * 0.29, y + 1.1, z + 0.01], [x + s * 0.27, y + 0.84, z + 0.09]], 0.068), c, CLOTH], [tube([[x + s * 0.1, y + 0.78, z], [x + s * 0.11, y + 0.4, z + 0.02], [x + s * 0.11, y + 0.03, z]], 0.088), 0x20242e, CLOTH], [box(0.42, 0.05, 0.012, x, y + 1.12, z + 0.128), a, 0]);
}
const goods = {
  shop(p, x0, x1, y, z, n) {
    dummy(p, n > 0 ? x1 - 0.4 : x0 + 0.4, y, z - 0.03, n > 0 ? 1 : 4); if (x1 - x0 > 3.4) dummy(p, n > 0 ? x1 - 1.15 : x0 + 1.15, y, z - 0.03, n > 0 ? 7 : 0);
    const from = n > 0 ? x0 + 0.25 : x0 + (x1 - x0 > 3.4 ? 1.75 : 1.0), to = n > 0 ? x1 - (x1 - x0 > 3.4 ? 1.75 : 1.0) : x1 - 0.2; let i = n > 0 ? 0 : 3;
    for (let x = from; x < to; i++) { if (i % 4 === 3) { board(p, x + 0.1, y, z - 0.02, i); x += 0.38; } else { ski(p, x, y, z - 0.02, i); ski(p, x + 0.115, y, z - 0.02, i); x += 0.33; } }
  },
  bakery(p, x0, x1, y, z) {
    for (const h of [0.35, 0.92, 1.48]) { p.push([box(x1 - x0 - 0.2, 0.05, 0.36, (x0 + x1) / 2, y + h, z), 0xb97645, WOOD]); let i = 0; for (let x = x0 + 0.3; x < x1 - 0.25; x += 0.3, i++) p.push([(h < 0.5 ? new THREE.CapsuleGeometry(0.075, 0.2, 4, 10).rotateX(PI / 2) : i % 2 ? new THREE.TorusGeometry(0.085, 0.045, 7, 14).rotateX(PI / 2) : new THREE.SphereGeometry(0.115, 12, 8).scale(1, 0.72, 1)).translate(x, y + h + 0.09, z), [0xc98438, 0xd9a05a, 0xa8622c][i % 3], 0]); }
  },
  pub(p, x0, x1, y, z) {
    p.push([box(x1 - x0 - 0.2, 0.05, 0.34, (x0 + x1) / 2, y + 0.85, z), 0x7a4e2e, WOOD]); let i = 0;
    for (let x = x0 + 0.28; x < x1 - 0.2; x += 0.24, i++) { const c = [0x2f6b3a, 0x7a3a1c, 0xc98a2c, 0x8a1c2c][i % 4]; p.push([cyl(0.05, 0.05, 0.24, x, y + 1.0, z), c, 0], [cyl(0.018, 0.045, 0.1, x, y + 1.17, z), c, 0], [cyl(0.02, 0.02, 0.05, x, y + 1.24, z), 0xe4d08a, 0]); }
    for (let x = x0 + 0.45; x < x1 - 0.3; x += 0.75) p.push([new THREE.CylinderGeometry(0.27, 0.27, 0.34, 16).rotateX(PI / 2).translate(x, y + 0.31, z), 0x8a5a34, WOOD], ...[-0.12, 0.12].map((q) => [new THREE.CylinderGeometry(0.278, 0.278, 0.03, 16).rotateX(PI / 2).translate(x, y + 0.31, z + q), STEEL, METAL]));
  },
  clinic(p, x0, x1, y, z) {
    p.push([box(x1 - x0 - 0.1, 1.9, 0.03, (x0 + x1) / 2, y + 0.95, z - 0.1), 0xdfe8ea, PLASTER]); const x = (x0 + x1) / 2; p.push([box(0.22, 0.8, 0.05, x, y + 1.05, z - 0.06), 0xd8202f, 0], [box(0.8, 0.22, 0.05, x, y + 1.05, z - 0.06), 0xd8202f, 0]);
  },
};
export const shopKind = (sign) => (sign.includes('SHOP') ? 'shop' : sign === 'PEKARA' ? 'bakery' : ['AMBULANTA', 'HITNA', 'SKI POMOĆ'].includes(sign) ? 'clinic' : 'pub');

/** b: building with a sign. Front along local +z, door in the middle. */
export function shopfront(b) {
  const solid = [], glow = [], W = b.w / 2, D = b.d / 2, kind = shopKind(b.sign), frame = kind === 'shop' ? 0x242a36 : kind === 'clinic' ? 0xe9edf3 : 0x5c3a22, skin = kind === 'shop' || kind === 'clinic' ? 0 : WOOD, base = 0.9, y0 = 1.32, y1 = 3.3, deep = 0.5, awning = { shop: [0x1c4fa8, 0xf4f6fa], bakery: [0xd98a3a, 0xf6ecd8], clinic: [0xd8202f, 0xf4f6fa], pub: [0x8a1c2c, 0xf0e2c4] }[kind];
  for (const s of [-1, 1]) {
    const a = 1.85, e = min(W - 0.45, a + 5.6), x0 = s > 0 ? a : -e, x1 = s > 0 ? e : -a, w = x1 - x0, x = (x0 + x1) / 2, z = D + deep;
    // Sill of stone, a box of frames, light above the goods
    solid.push([box(w + 0.24, y0 - base + 1.4, deep + 0.14, x, (y0 + base - 1.4) / 2, D + deep / 2), 0x8b8f99, STONE], [box(w + 0.34, 0.1, deep + 0.26, x, y0, D + deep / 2 + 0.02), frame, skin], [box(w + 0.3, 0.2, deep + 0.16, x, y1 + 0.1, D + deep / 2), frame, skin], [box(w - 0.06, y1 - y0, 0.04, x, (y0 + y1) / 2, D + 0.04), kind === 'shop' ? 0xc9ced8 : 0xd9b98a, PLASTER]);
    for (const q of [x0, x1]) solid.push([box(0.12, y1 - y0, deep + 0.1, q, (y0 + y1) / 2, D + deep / 2), frame, skin]);
    const n = max(1, Math.round(w / 1.7)); for (let i = 1; i < n; i++) solid.push([box(0.06, y1 - y0, 0.07, x0 + (w * i) / n, (y0 + y1) / 2, z), frame, skin]);
    solid.push([box(w, 0.05, 0.07, x, y1 - 0.42, z), frame, skin]);
    glow.push([box(w - 0.3, 0.05, 0.12, x, y1 - 0.05, D + 0.3), kind === 'shop' ? 0xeaf4ff : 0xffd9a0, 1]);
    // Small panes on top catch the sky
    for (let i = 0; i < n; i++) glow.push([box(w / n - 0.08, 0.35, 0.03, x0 + (w * (i + 0.5)) / n, y1 - 0.2, z), 0xffd9a0, 0.8]);
    goods[kind](solid, x0 + 0.08, x1 - 0.08, y0 + 0.05, D + 0.26, s);
    // Striped awning with a wavy edge
    const strips = Math.round((w + 0.5) / 0.36), sw = (w + 0.5) / strips;
    for (let i = 0; i < strips; i++) { const c = awning[i % 2], ax = x0 - 0.25 + (i + 0.5) * sw; solid.push([new THREE.BoxGeometry(sw + 0.004, 0.035, 1.12).rotateX(0.44).translate(ax, 3.4, D + 0.98), c, CLOTH], [new THREE.CylinderGeometry(sw / 2, sw / 2, 0.02, 10, 1, false, PI / 2, PI).rotateX(-PI / 2).rotateZ(0).scale(1, 0.8, 1).translate(ax, 3.15, D + 1.49), c, CLOTH]); }
    solid.push([pillow(w + 0.3, 0.13, 0.86, x).rotateX(0.44).translate(x, 3.51, D + 0.9), 0xf6faff, SNOW]);
    for (const q of [x0 - 0.2, x1 + 0.2]) solid.push([tube([[q, 2.75, D + 0.02], [q, 2.95, D + 0.75], [q, 3.17, D + 1.46]], 0.022), DARK, METAL]);
    // Lantern by the door
    const lx = s * 1.36; solid.push([tube([[lx, 3.0, D + 0.03], [lx, 3.12, D + 0.16], [lx, 3.0, D + 0.28]], 0.02), DARK, METAL], [new THREE.ConeGeometry(0.17, 0.14, 6).translate(lx, 2.96, D + 0.28), DARK, METAL], [cyl(0.09, 0.075, 0.03, lx, 2.57, D + 0.28, 6), DARK, METAL], ...[0, 1, 2, 3, 4, 5].map((i) => [box(0.015, 0.32, 0.015, lx + sin((i / 6) * PI * 2) * 0.1, 2.74, D + 0.28 + cos((i / 6) * PI * 2) * 0.1), DARK, METAL]));
    glow.push([cyl(0.075, 0.06, 0.26, lx, 2.72, D + 0.28, 6), 0xffd98a, 1]);
    // Pots with little firs
    const px = s * 1.42; solid.push([cyl(0.24, 0.18, 0.42, px, base + 0.12, D + 1.12, 12), 0x7d5a4a, STONE]); for (let i = 0; i < 3; i++) solid.push([new THREE.ConeGeometry(0.27 - i * 0.07, 0.42, 9).translate(px, base + 0.52 + i * 0.24, D + 1.12), 0x24492f, 0]); solid.push([new THREE.ConeGeometry(0.1, 0.14, 8).translate(px, base + 1.16, D + 1.12), 0xf6faff, SNOW]);
  }
  // Door: frame, panels, glass with bars, handle, a mat and rails on the steps
  solid.push([box(2.16, 0.2, 0.3, 0, 3.5, D + 0.1), frame, skin]); for (const s of [-1, 1]) solid.push([box(0.16, 2.6, 0.26, s * 1.0, 2.2, D + 0.1), frame, skin], [box(0.05, 2.36, 0.05, s * 0.04, 2.1, D + 0.13), 0x241510, 0]);
  for (const s of [-1, 1]) {
    solid.push([soft(0.68, 0.78, 0.06, 0.025, s * 0.47, 1.42, D + 0.13), 0x4f301d, WOOD], [box(0.7, 0.05, 0.05, s * 0.47, 2.36, D + 0.15), 0x2f1c12, 0], [box(0.045, 1.12, 0.05, s * 0.47, 2.52, D + 0.15), 0x2f1c12, 0], [box(0.035, 0.5, 0.06, s * 0.13, 1.95, D + 0.2), 0xc9962f, METAL]);
    glow.push([box(0.66, 1.1, 0.03, s * 0.47, 2.52, D + 0.13), 0xffd98a, 0.9]);
    solid.push([tube([[s * 1.22, base - 0.1, D + 0.3], [s * 1.22, base + 0.86, D + 0.34], [s * 1.22, base + 0.86, D + 1.3], [s * 1.22, base + 0.45, D + 1.95], [s * 1.22, base - 0.5, D + 2.0]], 0.024, 22), DARK, METAL]);
  }
  solid.push([box(1.5, 0.02, 0.75, 0, 0.905, D + 0.85), 0x3a2a22, CLOTH]);
  // OPEN board outside
  const ax = W > 7.5 ? 2.5 : 2.2; for (const s of [-1, 1]) solid.push([new THREE.BoxGeometry(0.66, 0.95, 0.04).rotateX(s * 0.2).translate(ax, 0.62, D + 2.15 + s * -0.1), 0x5c3a22, WOOD], [new THREE.BoxGeometry(0.56, 0.78, 0.045).rotateX(s * 0.2).translate(ax, 0.64, D + 2.152 + s * -0.1), 0x232b2a, 0]);
  for (let i = 0; i < 4; i++) solid.push([new THREE.BoxGeometry([0.36, 0.42, 0.3, 0.38][i], 0.035, 0.05).rotateX(-0.2).translate(ax, 0.86 - i * 0.13, D + 2.29 + i * 0.026), [0xffd98a, 0xf4f6fa, 0xf4f6fa, 0x9fd8ff][i], 0]);
  return { solid, glow };
}
