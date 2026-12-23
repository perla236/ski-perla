// Small pictures of gear and dishes for the shops, taken of the real models on a stage of their own.
import * as THREE from '../vendor/three.module.js';
import { buildParts } from './figure.js';
import { byId, wear } from './economy.js';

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
  const P = buildParts(slot === 'board' ? 'board' : 'ski', look);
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
  return all(...({
    caj: () => [...mug(0xd8202f, 0xb5651d), box(0.1, 0.13, 0.02, 0xf4f4f4, -0.2, 0.02, 0.29), ...steam()],
    vino: () => [cyl(0.25, 0.2, 0.62, 0xd9e6ee), cyl(0.26, 0.215, 0.48, 0x7a1830, 0, -0.03), at(cyl(0.13, 0.13, 0.03, 0xff9d2e), 0.2, 0.33, 0.06, PI / 2, 0.4), cyl(0.025, 0.025, 0.5, 0x7a4a24, -0.06, 0.38, 0.05), ...steam()],
    grah: () => [cyl(0.55, 0.32, 0.36, 0xc7703a, 0, -0.14), cyl(0.5, 0.5, 0.02, 0x9c3f1c, 0, 0.04), ...seeds(22, 0.44, 0.07, 0xb5532a, 0.055), ...[-0.2, 0.02, 0.22].map((x, i) => at(cyl(0.085, 0.085, 0.1, 0xd0563c), x, 0.1, 0.12 - i * 0.14, 1.1, 0.4)), ...steam()],
    burger: () => [plate, cyl(0.42, 0.4, 0.13, 0xd89a4e, 0, -0.2), cyl(0.45, 0.45, 0.05, 0x7ac943, 0, -0.1), cyl(0.43, 0.43, 0.12, 0x5a3520, 0, -0.02), box(0.66, 0.03, 0.66, 0xffc531, 0, 0.055), cyl(0.4, 0.4, 0.05, 0xd8202f, 0, 0.09), (() => { const b = at(new THREE.Mesh(new THREE.SphereGeometry(0.43, 24, 10, 0, PI * 2, 0, PI / 2), m(0xe0a050)), 0, 0.12); b.scale.y = 0.72; return b; })(), ...Array.from({ length: 14 }, (_, i) => { const a = i * 2.4, r = 0.33 * Math.sqrt(i / 14); return ball(0.016, 0xfff0c8, Math.sin(a) * r, 0.12 + 0.31 * Math.sqrt(1 - (r / 0.43) ** 2), Math.cos(a) * r); })],
    energija: () => [cyl(0.24, 0.24, 0.72, 0x1c4fa8), cyl(0.19, 0.24, 0.06, 0xc9ccd4, 0, 0.39), cyl(0.24, 0.19, 0.06, 0xc9ccd4, 0, -0.39), cyl(0.243, 0.243, 0.2, 0xffd21f, 0, 0.02), box(0.1, 0.012, 0.05, 0x8c93a1, 0, 0.43, 0.04)],
    krafna: () => { const icing = ring(0.29, 0.185, 0xff7ab8, 0, 0.035, 0, PI / 2), COL = [0xffd21f, 0x19b5e8, 0xf4f4f4, 0x7ac943]; return [plate, ring(0.29, 0.19, 0xd89a4e, 0, -0.05, 0, PI / 2), icing, ...Array.from({ length: 26 }, (_, i) => { const a = i * 2.4, r = 0.29 + Math.sin(i * 5) * 0.1; return at(box(0.05, 0.016, 0.016, COL[i % 4]), Math.sin(a) * r, 0.215 - Math.abs(r - 0.29) * 0.35, Math.cos(a) * r, 0, i); })]; },
    pizza: () => [cyl(0.68, 0.66, 0.05, 0xd89a4e, 0, -0.1), cyl(0.6, 0.6, 0.03, 0xd0452c, 0, -0.07), cyl(0.57, 0.57, 0.03, 0xffd873, 0, -0.055), ring(0.63, 0.05, 0xc98438, 0, -0.07, 0, PI / 2), ...Array.from({ length: 9 }, (_, i) => cyl(0.1, 0.1, 0.02, 0xc0392b, Math.sin(i * 2.4) * 0.45 * Math.sqrt((i + 0.5) / 9), -0.03, Math.cos(i * 2.4) * 0.45 * Math.sqrt((i + 0.5) / 9), 14)), ...Array.from({ length: 8 }, (_, i) => box(0.07, 0.012, 0.03, 0x3f8a3a, Math.sin(i * 1.9 + 1) * 0.36, -0.025, Math.cos(i * 1.9 + 1) * 0.36))],
    pregled: () => [box(0.95, 0.62, 0.36, 0xf4f4f4, 0, -0.05), box(0.14, 0.4, 0.02, 0xd8202f, 0, -0.05, 0.19), box(0.4, 0.14, 0.02, 0xd8202f, 0, -0.05, 0.19), at(ring(0.16, 0.035, 0x20242e), 0, 0.27, 0), box(0.97, 0.03, 0.38, 0xc9ccd4, 0, 0.08)],
  }[id] || (() => [ball(0.3, 0xffffff)]))()).rotateX(id === 'pizza' ? 0.55 : 0.12);
}

function shoot(model, still) {
  const { renderer, scene, cam } = stage ??= open();
  scene.add(model); model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model, true), c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
  const far = Math.max(size.y, size.x / (W / H)) / 2 / Math.tan((12 * PI) / 180) * 1.03 + size.z / 2;
  cam.position.set(c.x, c.y + far * (still ? 0.42 : 0.1), c.z + far * (still ? 0.92 : 1)); cam.lookAt(c);
  renderer.render(scene, cam);
  const url = renderer.domElement.toDataURL('image/png');
  scene.remove(model); model.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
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
export const dishPicture = (id) => image('dish:' + id, () => dishModel(id), true);
