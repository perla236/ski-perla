// Small pictures of gear and dishes for the shops, taken of the real models on a stage of their own.
import * as THREE from '../vendor/three.module.js';
import { bobPicture } from './bobview.js';
import { dogPicture } from './dogview.js';
import { animalPicture } from './wildview.js';
import { buildParts, solid } from './figure.js';
import { byId, wear } from './economy.js';
import { Interior } from './interior.js';
import { homePicture } from './homeview.js';
import { pubPicture } from './pubview.js';
import { extraPicture, piecePicture } from './parkview.js';
import { PIECES } from './parksave.js';
import { GROUPS } from './homesave.js';
import { merge } from './scenery.js';
import { painted } from './surfaces.js';
import { wingPicture } from './flyview.js';

const W = 240, H = 180, made = new Map(), queue = [];
let stage = null, busy = false;
function open() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); renderer.setSize(W, H, false);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, W / H, 0.05, 30), key = new THREE.DirectionalLight(0xfff4e0, 2.6), rim = new THREE.DirectionalLight(0x9ab8ff, 1.4);
  key.position.set(2, 3, 4); rim.position.set(-3, 1, -2); scene.add(new THREE.HemisphereLight(0xffffff, 0x8890b8, 1.5), key, rim);
  return { renderer, scene, cam };
}
const at = (o, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
const all = (...c) => { const g = new THREE.Group(); g.add(...c); return g; };

/** The piece as it would lie in a shop window. */
function gearModel(slot, look) {
  if (slot === 'wing') return wingPicture(look);
  const P = buildParts(slot === 'board' ? 'board' : 'ski', look); for (const k in P) P[k] = solid(P[k]);
  if (slot === 'ski') return all(at(P.skiL, 0.09, 0, 0, PI / 2 - 0.12, 0, 0.12), at(P.skiR, -0.09, 0, -0.04, PI / 2 - 0.12, 0, -0.1)).rotateZ(-0.5);
  if (slot === 'board') return all(at(P.board, 0, 0, 0, PI / 2 - 0.1, 0, 0)).rotateZ(-0.6).rotateY(0.25);
  if (slot === 'boots') return all(at(P.boL, 0.1, 0, 0, 0, 0.75), at(P.boR, -0.1, 0, -0.06, 0, 0.75));
  if (slot === 'gloves') return all(at(P.haL, 0.07, 0, 0, PI + 0.2, 0.5, 0.2), at(P.haR, -0.07, 0, 0, PI + 0.2, 0.2, -0.2));
  if (slot === 'helmet' || slot === 'goggles') return all(at(P.head, 0, 0, 0, 0, 0.55));
  if (slot === 'pants') return all(P.pelvis, at(P.thL, 0.1, -0.26, 0, 0, 0, 0.05), at(P.thR, -0.1, -0.26, 0, 0, 0, -0.05), at(P.shL, 0.125, -0.68, 0, 0, 0, 0.05), at(P.shR, -0.125, -0.68, 0, 0, 0, -0.05)).rotateY(0.45);
  if (slot === 'pack') return all(P.torso).rotateY(PI - 0.5);
  return all(P.torso, at(P.upL, 0.235, 0.05, 0, 0, 0, 0.22), at(P.upR, -0.235, 0.05, 0, 0, 0, -0.22), at(P.foL, 0.29, -0.23, 0.02, -0.12, 0, 0.14), at(P.foR, -0.29, -0.23, 0.02, -0.12, 0, -0.14)).rotateY(0.35);
}
const PI = Math.PI;

function dishModel(id) {
  const m = (color) => new THREE.MeshLambertMaterial({ color }), cyl = (a, b, h, c, x = 0, y = 0, z = 0, n = 24) => at(new THREE.Mesh(new THREE.CylinderGeometry(a, b, h, n), m(c)), x, y, z), ball = (r, c, x = 0, y = 0, z = 0) => at(new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), m(c)), x, y, z), box = (w, h, d, c, x = 0, y = 0, z = 0) => at(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m(c)), x, y, z), ring = (r, t, c, x = 0, y = 0, z = 0, rx = 0) => at(new THREE.Mesh(new THREE.TorusGeometry(r, t, 10, 28), m(c)), x, y, z, rx);
  const steam = () => [-0.12, 0.05, 0.16].map((x, i) => { const s = ball(0.05, 0xffffff, x, 0.52 + i * 0.05, 0); s.scale.set(0.6, 2.2, 0.6); s.material.transparent = true; s.material.opacity = 0.45; return s; });
  const plate = cyl(0.62, 0.42, 0.07, 0xf2f2f2, 0, -0.32), mug = (c, drink) => [cyl(0.3, 0.26, 0.6, c), cyl(0.27, 0.27, 0.02, drink, 0, 0.3), ring(0.16, 0.045, c, 0.36, 0, 0)];
  const seeds = (n, r, y, c, size) => Array.from({ length: n }, (_, i) => ball(size, c, Math.sin(i * 2.4) * r * Math.sqrt(i / n), y, Math.cos(i * 2.4) * r * Math.sqrt(i / n)));
  const bowl = (c, soup) => [cyl(0.55, 0.32, 0.36, c, 0, -0.14), cyl(0.5, 0.5, 0.02, soup, 0, 0.04)];
  const glass = (r0, r1, h, y = 0) => { const g = cyl(r0, r1, h, 0xdfeaf2, 0, y); g.material.transparent = true; g.material.opacity = 0.32; g.renderOrder = 2; return g; };
  const goblet = (drink) => [cyl(0.24, 0.24, 0.03, 0xdfeaf2, 0, -0.42), cyl(0.03, 0.03, 0.34, 0xdfeaf2, 0, -0.24), cyl(0.29, 0.1, 0.36, drink, 0, 0.11), glass(0.29, 0.31, 0.2, 0.36), box(0.12, 0.12, 0.12, 0xf4fbff, -0.08, 0.28, 0.06), box(0.11, 0.11, 0.11, 0xf4fbff, 0.09, 0.27, -0.03)];
  const shot = (drink) => [glass(0.19, 0.15, 0.5, -0.12), cyl(0.172, 0.142, 0.36, drink, 0, -0.15)], clove = () => [at(cyl(0.03, 0.03, 0.5, 0x7a4a24), 0.36, -0.3, 0.1, 0, 0.6, PI / 2)];
  return all(...({
    caj: () => [...mug(0xd8202f, 0xb5651d), box(0.1, 0.13, 0.02, 0xf4f4f4, -0.2, 0.02, 0.29), ...steam()],
    fritule: () => [plate, ...Array.from({ length: 11 }, (_, i) => ball(0.145, i % 3 ? 0xc9803a : 0xb56f2e, i < 7 ? Math.sin(i * 0.9) * 0.3 : Math.sin(i * 1.57) * 0.15, i < 7 ? -0.18 : 0.02, i < 7 ? Math.cos(i * 0.9) * 0.26 : Math.cos(i * 1.57) * 0.13)), ...seeds(46, 0.4, 0.13, 0xffffff, 0.016)],
    medenjak: () => [cyl(0.24, 0.24, 0.1, 0x9a5524, 0, 0.02, 0).rotateX(PI / 2), ...[-1, 1].flatMap((s) => [at(cyl(0.1, 0.1, 0.38, 0x9a5524), s * 0.3, -0.16, 0, 0, 0, s * 1.15), at(cyl(0.11, 0.11, 0.36, 0x9a5524), s * 0.15, -0.5, 0, 0, 0, s * 0.3), ball(0.028, 0xffffff, s * 0.08, 0.36, 0.2)]), cyl(0.27, 0.22, 0.46, 0x9a5524, 0, -0.2), ball(0.25, 0x9a5524, 0, 0.32), ...[-0.08, -0.22].map((y) => ball(0.035, 0xd8202f, 0, y, 0.26)), at(ring(0.09, 0.014, 0xffffff, 0, 0.29, 0.23), 0, 0.29, 0.23), at(box(0.44, 0.07, 0.3, 0xd8202f), 0, 0.09, 0.05)],
    kobasica: () => [plate, at(new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.7, 6, 18), m(0xd89a4e)), 0, -0.14, 0, 0, 0, PI / 2), at(new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.92, 6, 16), m(0x8f3a1c)), 0, 0.02, 0.06, 0, 0, PI / 2), ...Array.from({ length: 15 }, (_, i) => ball(0.032, 0xffc531, -0.42 + i * 0.06, 0.135, 0.07 + 0.045 * Math.sin(i * 1.4)))],
    kesteni: () => [cyl(0.42, 0.1, 0.72, 0xe6d3ad, 0, -0.16), ...seeds(17, 0.3, 0.26, 0x5a2c14, 0.1), ...seeds(6, 0.2, 0.34, 0xd9a860, 0.075)],
    punc: () => [...mug(0x1c4fa8, 0xd8452a), at(cyl(0.13, 0.13, 0.03, 0xff9d2e), -0.18, 0.33, 0.06, PI / 2, 0.4), ball(0.05, 0xd8202f, 0.1, 0.33, 0.1), ...steam()],
    raketa: () => [0xd8202f, 0xf2b21c, 0x1c6fd1, 0x2f9a4c, 0xb06bff].flatMap((c, i) => { const x = (i - 2) * 0.2, y = 0.05 + 0.06 * (i % 2); return [cyl(0.075, 0.075, 0.42, c, x, y), at(new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.2, 20), m(0xf4ead6)), x, y + 0.31), cyl(0.078, 0.078, 0.07, 0xf4ead6, x, y - 0.05), cyl(0.014, 0.014, 0.6, 0xc9a26a, x + 0.05, y - 0.35, -0.05)]; }),
    rakete: () => [box(1.05, 0.46, 0.5, 0x5a2a7a, 0, -0.2), box(1.06, 0.09, 0.51, 0xffd21f, 0, -0.2), ...Array.from({ length: 14 }, (_, i) => { const x = -0.42 + (i % 7) * 0.14, z = i < 7 ? -0.12 : 0.1, c = [0xd8202f, 0xf2b21c, 0x1c6fd1, 0x2f9a4c][i % 4]; return [cyl(0.055, 0.055, 0.34, c, x, 0.16, z), at(new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.14, 16), m(0xf4ead6)), x, 0.4, z)]; }).flat()],
    kuglica: () => [ball(0.4, 0xd8202f, 0, -0.08), ring(0.4, 0.022, 0xffd86a, 0, -0.08).rotateX(PI / 2), cyl(0.09, 0.09, 0.1, 0xf2d06a, 0, 0.35), ring(0.06, 0.014, 0xf2d06a, 0, 0.45), ...seeds(12, 0.05, 0.2, 0xffffff, 0.012), ball(0.09, 0xff9aa0, -0.14, 0.06, 0.32)],
    vino: () => [cyl(0.25, 0.2, 0.62, 0xd9e6ee), cyl(0.26, 0.215, 0.48, 0x7a1830, 0, -0.03), at(cyl(0.13, 0.13, 0.03, 0xff9d2e), 0.2, 0.33, 0.06, PI / 2, 0.4), cyl(0.025, 0.025, 0.5, 0x7a4a24, -0.06, 0.38, 0.05), ...steam()],
    grah: () => [cyl(0.55, 0.32, 0.36, 0xc7703a, 0, -0.14), cyl(0.5, 0.5, 0.02, 0x9c3f1c, 0, 0.04), ...seeds(22, 0.44, 0.07, 0xb5532a, 0.055), ...[-0.2, 0.02, 0.22].map((x, i) => at(cyl(0.085, 0.085, 0.1, 0xd0563c), x, 0.1, 0.12 - i * 0.14, 1.1, 0.4)), ...steam()],
    burger: () => [plate, cyl(0.42, 0.4, 0.13, 0xd89a4e, 0, -0.2), cyl(0.45, 0.45, 0.05, 0x7ac943, 0, -0.1), cyl(0.43, 0.43, 0.12, 0x5a3520, 0, -0.02), box(0.66, 0.03, 0.66, 0xffc531, 0, 0.055), cyl(0.4, 0.4, 0.05, 0xd8202f, 0, 0.09), (() => { const b = at(new THREE.Mesh(new THREE.SphereGeometry(0.43, 24, 10, 0, PI * 2, 0, PI / 2), m(0xe0a050)), 0, 0.12); b.scale.y = 0.72; return b; })(), ...Array.from({ length: 14 }, (_, i) => { const a = i * 2.4, r = 0.33 * Math.sqrt(i / 14); return ball(0.016, 0xfff0c8, Math.sin(a) * r, 0.12 + 0.31 * Math.sqrt(1 - (r / 0.43) ** 2), Math.cos(a) * r); })],
    energija: () => [cyl(0.24, 0.24, 0.72, 0x1c4fa8), cyl(0.19, 0.24, 0.06, 0xc9ccd4, 0, 0.39), cyl(0.24, 0.19, 0.06, 0xc9ccd4, 0, -0.39), cyl(0.243, 0.243, 0.2, 0xffd21f, 0, 0.02), box(0.1, 0.012, 0.05, 0x8c93a1, 0, 0.43, 0.04)],
    krafna: () => { const icing = ring(0.29, 0.185, 0xff7ab8, 0, 0.035, 0, PI / 2), COL = [0xffd21f, 0x19b5e8, 0xf4f4f4, 0x7ac943]; return [plate, ring(0.29, 0.19, 0xd89a4e, 0, -0.05, 0, PI / 2), icing, ...Array.from({ length: 26 }, (_, i) => { const a = i * 2.4, r = 0.29 + Math.sin(i * 5) * 0.1; return at(box(0.05, 0.016, 0.016, COL[i % 4]), Math.sin(a) * r, 0.215 - Math.abs(r - 0.29) * 0.35, Math.cos(a) * r, 0, i); })]; },
    pizza: () => [cyl(0.68, 0.66, 0.05, 0xd89a4e, 0, -0.1), cyl(0.6, 0.6, 0.03, 0xd0452c, 0, -0.07), cyl(0.57, 0.57, 0.03, 0xffd873, 0, -0.055), ring(0.63, 0.05, 0xc98438, 0, -0.07, 0, PI / 2), ...Array.from({ length: 9 }, (_, i) => cyl(0.1, 0.1, 0.02, 0xc0392b, Math.sin(i * 2.4) * 0.45 * Math.sqrt((i + 0.5) / 9), -0.03, Math.cos(i * 2.4) * 0.45 * Math.sqrt((i + 0.5) / 9), 14)), ...Array.from({ length: 8 }, (_, i) => box(0.07, 0.012, 0.03, 0x3f8a3a, Math.sin(i * 1.9 + 1) * 0.36, -0.025, Math.cos(i * 1.9 + 1) * 0.36))],
    pregled: () => [box(0.95, 0.62, 0.36, 0xf4f4f4, 0, -0.05), box(0.14, 0.4, 0.02, 0xd8202f, 0, -0.05, 0.19), box(0.4, 0.14, 0.02, 0xd8202f, 0, -0.05, 0.19), at(ring(0.16, 0.035, 0x20242e), 0, 0.27, 0), box(0.97, 0.03, 0.38, 0xc9ccd4, 0, 0.08)],
    kakao: () => [...mug(0xf4f4f4, 0x5a3520), ball(0.13, 0xfffaf0, -0.05, 0.33, 0.02), ball(0.1, 0xfffaf0, 0.09, 0.33, 0.06), ...steam()],
    kava: () => [cyl(0.5, 0.36, 0.05, 0xf4f4f4, 0, -0.3), cyl(0.27, 0.17, 0.34, 0xf4f4f4, 0, -0.1), cyl(0.25, 0.25, 0.02, 0x3a2115, 0, 0.07), ring(0.1, 0.035, 0xf4f4f4, 0.29, -0.09), ...steam()],
    bkava: () => [cyl(0.62, 0.62, 0.04, 0xb8722c, 0, -0.3), cyl(0.12, 0.2, 0.36, 0xc9823a, -0.2, -0.1), cyl(0.15, 0.12, 0.05, 0xc9823a, -0.2, 0.1), at(cyl(0.02, 0.028, 0.5, 0x8a4f1c), -0.44, 0.14, 0, 0, 0, 1.2), cyl(0.14, 0.1, 0.17, 0xf4f4f4, 0.24, -0.19, 0.08), cyl(0.125, 0.125, 0.01, 0x2c170d, 0.24, -0.1, 0.08), box(0.12, 0.09, 0.12, 0xffc9d8, 0.12, -0.23, 0.36), ...steam().map((o) => (o.position.x += 0.2, o))],
    mlijeko: () => [glass(0.24, 0.2, 0.68), cyl(0.225, 0.19, 0.58, 0xfffdf6, 0, -0.03)],
    knedle: () => [...bowl(0xf4f4f4, 0xd8b56a), ball(0.21, 0xe0c08a, -0.2, 0.06, 0.05), ball(0.21, 0xdcb97f, 0.2, 0.06, 0.05), ball(0.2, 0xe0c08a, 0, 0.06, -0.22), ...seeds(20, 0.4, 0.17, 0xb5473a, 0.028), ...seeds(17, 0.42, 0.13, 0x5f9b3c, 0.022), ...steam()],
    schlutz: () => [plate, ...Array.from({ length: 6 }, (_, i) => { const h = cyl(0.2, 0.2, 0.07, i % 2 ? 0xe8cf8e : 0xdfc27a, Math.sin(i * 1.05) * 0.29, -0.24 + (i % 2) * 0.05, Math.cos(i * 1.05) * 0.26); h.scale.z = 0.62; h.rotation.y = i; return h; }), ...seeds(24, 0.42, -0.17, 0xfff3c4, 0.024), ...seeds(9, 0.4, -0.16, 0x5f9b3c, 0.022)],
    smarn: () => [plate, ...Array.from({ length: 17 }, (_, i) => at(box(0.19, 0.08, 0.16, i % 3 ? 0xe8b860 : 0xc98438), Math.sin(i * 2.4) * 0.09 * Math.sqrt(i), -0.24 + (17 - i) * 0.012, Math.cos(i * 2.4) * 0.09 * Math.sqrt(i), 0.3 * Math.sin(i), i, 0.3)), ...seeds(26, 0.4, -0.04, 0xffffff, 0.02), cyl(0.15, 0.12, 0.13, 0xf4f4f4, 0.42, -0.22, 0.22), cyl(0.135, 0.135, 0.01, 0x7a1830, 0.42, -0.15, 0.22)],
    strudla: () => [plate, ...[-0.16, 0.18].flatMap((x) => [box(0.27, 0.24, 0.42, 0xd89a4e, x, -0.17), box(0.2, 0.14, 0.43, 0xf0d9a0, x, -0.17, 0.005), ...[-0.05, 0.04].map((q) => ball(0.026, 0x4a2415, x + q, -0.17 + q, 0.22)), box(0.24, 0.02, 0.38, 0xfffaf0, x, -0.04)])],
    cevapi: () => [plate, cyl(0.47, 0.47, 0.09, 0xe0ac62, -0.03, -0.24), ...Array.from({ length: 7 }, (_, i) => at(new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.26, 4, 12), m(i % 2 ? 0x6b3a20 : 0x7a4526)), -0.32 + (i % 4) * 0.17 + (i > 3 ? 0.08 : 0), i > 3 ? -0.03 : -0.14, 0.05, PI / 2 - 0.1, 0, 0.12)), ...Array.from({ length: 14 }, (_, i) => box(0.06, 0.04, 0.05, 0xfffaf0, 0.4 + Math.sin(i * 2.4) * 0.09, -0.24 + (i % 3) * 0.035, 0.2 + Math.cos(i * 2.4) * 0.09))],
    corba: () => [...bowl(0xc7703a, 0xe0b04a), ...seeds(9, 0.38, 0.06, 0x8a5a3a, 0.055), ...seeds(12, 0.42, 0.06, 0xe8792c, 0.036), ...seeds(16, 0.44, 0.065, 0x5f9b3c, 0.02), ...steam()],
    ustipci: () => [plate, ...Array.from({ length: 7 }, (_, i) => { const b = ball(0.17, i % 2 ? 0xd89a4e : 0xc98438, i < 5 ? Math.sin(i * 1.26) * 0.27 : (i - 5.5) * 0.24, i < 5 ? -0.19 : 0.0, i < 5 ? Math.cos(i * 1.26) * 0.25 : 0); b.scale.y = 0.8; return b; }), ball(0.13, 0xfffaf0, 0.45, -0.22, 0.2)],
    ricet: () => [...bowl(0x7a5230, 0xc9a56a), ...seeds(48, 0.46, 0.05, 0xe6d3a0, 0.032), ...seeds(9, 0.4, 0.065, 0xe8792c, 0.045), ...seeds(8, 0.44, 0.07, 0xb5473a, 0.05), ...steam()],
    jota: () => [...bowl(0x7a5230, 0xb8863c), ...seeds(18, 0.44, 0.06, 0x8a3a24, 0.048), ...Array.from({ length: 15 }, (_, i) => at(box(0.19, 0.016, 0.03, 0xe8d8a0), Math.sin(i * 2.4) * 0.3, 0.075, Math.cos(i * 2.4) * 0.3, 0, i * 1.7, 0)), ...steam()],
    strukli: () => [plate, ...[-0.24, 0.02, 0.28].flatMap((x, i) => [at(cyl(0.17, 0.17, 0.2, 0xf0e2bc), x, -0.14, 0.02 - i * 0.03, PI / 2), at(ring(0.1, 0.022, 0xfffdf6), x, -0.14, 0.125 - i * 0.03), at(ring(0.045, 0.02, 0xfffdf6), x, -0.14, 0.125 - i * 0.03)]), ...seeds(22, 0.36, 0.035, 0xc98438, 0.024)],
    gulas: () => [plate, cyl(0.46, 0.42, 0.04, 0x8a2f14, 0, -0.27), ...seeds(9, 0.26, -0.2, 0x5a2a16, 0.085).map((o) => (o.position.x -= 0.14, o)), ...Array.from({ length: 13 }, (_, i) => ball(0.065, 0xf0cf6a, 0.27 + Math.sin(i * 2.4) * 0.13, -0.22 + (i % 3) * 0.05, Math.cos(i * 2.4) * 0.16)), ...steam()],
    kasnudln: () => [plate, ...Array.from({ length: 4 }, (_, i) => { const a = i * 1.57 + 0.4, h = cyl(0.21, 0.23, 0.13, i % 2 ? 0xf0dc9c : 0xe8d088, Math.sin(a) * 0.25, -0.2, Math.cos(a) * 0.24); h.scale.z = 0.72; h.rotation.y = a; return h; }), ...Array.from({ length: 28 }, (_, i) => { const k = Math.floor(i / 7) * 1.57 + 0.4, t = (i % 7) / 6 * 3.1 - 1.55; return ball(0.032, 0xf6e6b4, Math.sin(k) * 0.25 + Math.sin(k + t) * 0.2, -0.17, Math.cos(k) * 0.24 + Math.cos(k + t) * 0.17); }), ...seeds(22, 0.42, -0.11, 0xb8742c, 0.026), ...seeds(12, 0.4, -0.1, 0x4f9b3c, 0.026), ...steam()],
    frigga: () => [cyl(0.52, 0.46, 0.12, 0x23262d, 0, -0.24), ring(0.5, 0.03, 0x33373f, 0, -0.18).rotateX(PI / 2), box(0.5, 0.05, 0.1, 0x23262d, 0.72, -0.18), cyl(0.45, 0.45, 0.06, 0xf0b84a, 0, -0.18), ...seeds(16, 0.38, -0.14, 0xa8402c, 0.05), ...seeds(20, 0.42, -0.14, 0xc9832a, 0.04), ...seeds(12, 0.4, -0.12, 0x5f9b3c, 0.02), ...steam()],
    grostl: () => [cyl(0.52, 0.46, 0.12, 0x23262d, 0, -0.24), box(0.5, 0.05, 0.1, 0x23262d, 0.72, -0.18), ...Array.from({ length: 22 }, (_, i) => at(box(0.15, 0.06, 0.13, i % 3 ? 0xe0b04c : 0xc98a34), Math.sin(i * 2.4) * 0.085 * Math.sqrt(i), -0.15 + (i % 3) * 0.03, Math.cos(i * 2.4) * 0.085 * Math.sqrt(i), 0.3 * Math.sin(i), i, 0.2)), ...seeds(12, 0.38, -0.08, 0x9a4630, 0.045), ...seeds(12, 0.4, -0.07, 0x5f9b3c, 0.02), (() => { const w = ball(0.23, 0xfffdf6, 0, -0.03, 0); w.scale.y = 0.2; return w; })(), (() => { const y = ball(0.1, 0xffb21f, 0.02, 0.0, 0.02); y.scale.y = 0.6; return y; })()],
    zirben: () => [...shot(0xb8662c), ...Array.from({ length: 18 }, (_, i) => { const b = ball(0.05, i % 2 ? 0x6b4526 : 0x7d5230, 0.44 + Math.sin(i * 2.4) * 0.09 * (1 - i / 26), -0.3 + i * 0.014, 0.1 + Math.cos(i * 2.4) * 0.09 * (1 - i / 26)); b.scale.y = 0.6; return b; })],
    pivo: () => [cyl(0.27, 0.25, 0.58, 0xe8a531, 0, -0.06), glass(0.29, 0.27, 0.72), cyl(0.27, 0.27, 0.12, 0xfffaf0, 0, 0.28), ...seeds(9, 0.22, 0.35, 0xfffaf0, 0.08), ring(0.17, 0.04, 0xe4edf2, 0.38, -0.02)],
    hugo: () => [...goblet(0xdfeaa0), ...[0, 2.2, 4.3].map((a) => { const l = ball(0.075, 0x3f9b3c, Math.sin(a) * 0.1, 0.44, Math.cos(a) * 0.1); l.scale.set(1.2, 0.25, 0.8); l.rotation.set(0.4, a, 0.3); return l; }), at(cyl(0.13, 0.13, 0.025, 0xc8e05a), 0.24, 0.38, 0.05, PI / 2, 0.4)],
    bombardino: () => [glass(0.24, 0.2, 0.58), cyl(0.225, 0.19, 0.4, 0xf0b93a, 0, -0.08), ball(0.17, 0xffffff, 0, 0.2), ball(0.12, 0xffffff, 0.05, 0.31), ball(0.07, 0xffffff, 0.02, 0.4), ...seeds(8, 0.1, 0.35, 0x7a4a24, 0.016)],
    jager: () => [...mug(0x24583c, 0x8a3a14), at(cyl(0.13, 0.13, 0.03, 0xffd23f), 0.2, 0.33, 0.06, PI / 2, 0.4), ...steam()],
    kuhana: () => [...shot(0xe0a040), ...steam().map((o) => (o.position.y -= 0.16, o)), ...clove()],
    sljivovica: () => [...shot(0xe8cf7a), ball(0.13, 0x3a2358, 0.42, -0.26, 0.1), ball(0.13, 0x452a66, 0.3, -0.27, 0.32)],
    borovnicevec: () => [...shot(0x4a1a4e), ...[[0.38, 0.12], [0.5, 0.2], [0.4, 0.32], [0.52, 0.02]].map(([x, z]) => ball(0.07, 0x2b3568, x, -0.31, z))],
    medica: () => [...shot(0xf0b020), cyl(0.17, 0.15, 0.26, 0xe8a020, 0.44, -0.23, 0.05), cyl(0.18, 0.18, 0.06, 0xf4e6c0, 0.44, -0.08, 0.05)],
  }[id] || (() => [ball(0.3, 0xffffff)]))()).rotateX(id === 'pizza' ? 0.55 : ['knedle', 'schlutz', 'smarn', 'cevapi', 'ustipci', 'corba', 'ricet', 'jota', 'gulas', 'kasnudln', 'frigga', 'grostl', 'strudla', 'bkava'].includes(id) ? 0.3 : 0.12);
}

function shoot(model, still) {
  const { renderer, scene, cam } = stage ??= open();
  scene.add(model); model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model, true), c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
  const far = Math.max(size.y, size.x / (W / H)) / 2 / Math.tan((12 * PI) / 180) * 1.03 + size.z / 2 * (still > 1 ? 0 : 1);
  cam.position.set(c.x, c.y + far * (still ? 0.42 : 0.1), c.z + far * (still ? 0.92 : 1)); cam.lookAt(c);
  renderer.render(scene, cam);
  const url = renderer.domElement.toDataURL('image/png');
  scene.remove(model); model.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh) o.geometry.dispose(); });
  return url;
}
function next() {
  const job = queue.pop(); // the newest first: that is the page being looked at
  if (!job) { busy = false; return; }
  if (!made.has(job.key)) { try { made.set(job.key, shoot(job.model(), job.still)); } catch (e) { console.warn('picture', job.key, e); made.set(job.key, ''); } }
  job.done(made.get(job.key)); setTimeout(next, 0);
}
/** An <img> that fills in when its picture is ready. */
function image(key, model, still, alt = '') {
  const img = new Image(W, H); img.alt = alt; img.className = 'shot';
  if (made.has(key)) img.src = made.get(key);
  else { queue.push({ key, model, still, done: (url) => { if (url) img.src = url; } }); if (!busy) { busy = true; setTimeout(next, 0); } }
  return img;
}
export function gearPicture(profile, slot, id) {
  const it = byId[id], base = { ...profile.look, hood: 'down', cut: 'normal', neck: 'none' }, n = it ? profile.paint[id] || 0 : 0;
  if (slot === 'pack' && !it && base.pack === 'none') return image('bare', () => new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 })));
  const look = wear({ look: slot === 'helmet' ? { ...base, goggles: null, hair: 'bald', beard: 'none' } : slot === 'goggles' ? { ...base, head: 'hair', glasses: base.glasses === 'up' ? 'goggles' : base.glasses } : slot === 'pack' ? base : { ...base, pack: 'none' }, paint: { [id]: n } }, slot === 'board' ? 'board' : 'ski', { [slot]: id });
  return image(it ? `${id}:${n}` : `${slot}:${id}:${JSON.stringify(look)}`, () => gearModel(slot, look));
}
/** Furniture for the cabin, made by the same hands as in the room; level1..3 are the cabins themselves. */
export const furniturePicture = (type) => image('home:' + type, () => {
  if (/^(level|bulbs)/.test(type)) { const m = homePicture(type).rotateY(0.5); m.scale.setScalar(0.12); return all(m); }
  const it = new Interior(); Object.assign(it, { parts: [], shine: [], rnd: () => 0.5, group: new THREE.Group(), flames: [], bulbs: [], views: [] });
  const o = { x: 0, z: 0, yaw: 0, type }; it[type](o, { w: 9, d: 8, h: 3, stop: { who: {} }, items: [o], kind: 'home' }, { wood: 0x5c3a22, wall: 0x9a6a3c, cloth: GROUPS.cloth.list.red.color, floor: 0x7a4e2e, light: 0xffe0b8 }); if (type === 'table') for (const z of [-0.88, 0.88]) it.bench({ x: z, z: 0, yaw: 0 }, {}, { wood: 0x5c3a22, cloth: 0xb3202c });
  it.group.add(new THREE.Mesh(merge(it.parts), painted())); if (it.shine.length) it.group.add(new THREE.Mesh(merge(it.shine), new THREE.MeshBasicMaterial({ vertexColors: true }))); return it.group.rotateY(type === 'pool' ? 0.5 : 0.35);
}, true);
/** The pub itself (1..3), or something for it: 'bar:copper'. */
export const pubShot = (what) => image('pub:' + what, () => {
  if (typeof what === 'number') { const m = pubPicture(what).rotateY(-0.55); m.scale.setScalar(0.1); return all(m); }
  const [g, id] = what.split(':'), it = new Interior(), L = { wood: 0x5c3a22, wall: 0x9a6a3c, cloth: GROUPS.cloth.list.red.color, floor: 0x7a4e2e }; Object.assign(it, { parts: [], shine: [], rnd: () => 0.5, group: new THREE.Group(), flames: [], bulbs: [], views: [] }); const o = { x: 0, z: 0, yaw: 0 }, side = (type, r, turn) => { for (const s of [-1, 1]) it[type]({ x: turn ? 0 : s * r, z: turn ? s * r : 0, yaw: type === 'sofaback' ? -s * PI / 2 : 0 }, {}, L); };
  if (g === 'seats') { if (id === 'rounds') { it.round(o, {}, L); side('stool', 0.85, true); } else if (id === 'booths') { it.booth(o, {}, L); side('sofaback', 0.95); } else { it.table(o, {}, L); side('bench', 0.88); } }
  else if (g === 'bar') it.pubbar(o, { stop: { set: { bar: id } } }, L); else if (g === 'stage') it.podium({ ...o, band: id === 'band' });
  else if (id === 'disco') return all(new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 4), new THREE.MeshStandardMaterial({ color: 0xcfd6e6, roughness: 0.25, metalness: 0.4, flatShading: true })));
  else if (id === 'skis') for (const s of [-1, 1]) it.add(o, [new THREE.BoxGeometry(0.1, 1.9, 0.03).rotateZ(s * 0.9), s > 0 ? 0xb3202c : 0xc9962f, 0]);
  else if (id === 'antlers') { it.add(o, [new THREE.CylinderGeometry(0.17, 0.12, 0.08, 6).rotateX(PI / 2), 0x3a2417, 0]); for (const s of [-1, 1]) it.add(o, [new THREE.TorusGeometry(0.3, 0.028, 6, 12, 2).rotateZ(s > 0 ? -0.6 : 1.75).translate(s * 0.28, 0.3, 0.12), 0xe6d8b8, 0]); }
  else { it.add(o, [new THREE.BoxGeometry(1.5, 0.6, 0.03), 0x160d1c, 0]); it.lit(o, ...[[1.4, 0.03, 0, 0.27], [1.4, 0.03, 0, -0.27], [0.03, 0.55, -0.7, 0], [0.03, 0.55, 0.7, 0], [0.8, 0.07, 0, 0.05], [0.5, 0.05, 0, -0.1]].map(([w, h, x, y]) => [new THREE.BoxGeometry(w, h, 0.02).translate(x, y, 0.03), 0xff5ab0])); }
  if (it.parts.length) it.group.add(new THREE.Mesh(merge(it.parts), painted())); if (it.shine.length) it.group.add(new THREE.Mesh(merge(it.shine), new THREE.MeshBasicMaterial({ vertexColors: true }))); return it.group.rotateY(g === 'wallart' ? 0 : 0.35);
}, true);
/** My bob in other colours. */
export const bobShot = (o) => image('bob:' + [o.color, o.accent, o.design, o.no].join(), () => bobPicture(o).rotateY(0.95), 2);
/** My dog in something he could wear. */
export const dogShot = (dog) => image('dog:' + [dog.coat, dog.neck, dog.wear].join(), () => all(dogPicture(dog)), 2);
/** An animal for the album. */
export const animalShot = (kind) => image('wild:' + kind, () => all(animalPicture(kind)), 2);
/** Pieces for the snowpark, and what else can be bought for it. */
export const parkPicture = (id) => image('park:' + id, () => { const m = PIECES[id] ? piecePicture(id) : extraPicture(id); m.scale.setScalar(0.1); return all(m); }, true);
export const dishPicture = (id) => image('dish:' + id, () => dishModel(id), true);
