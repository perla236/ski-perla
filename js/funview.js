// What fun.js and tag.js look like: balls in the air and in the hand, glasses, the ring of gestures, the sign over the hunter.
import * as THREE from '../vendor/three.module.js';
import { neonGate } from './races.js';
import { GESTURES } from './gesture.js';
import { REACH } from './tag.js';
import { surfaceHeight } from './world.js';

const $ = (id) => document.getElementById(id), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), MOST = 72;
/** A ball packed by hand is never round. */
function lump() {
  const g = new THREE.IcosahedronGeometry(0.075, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { P.fromBufferAttribute(p, i); const k = 1 + 0.07 * Math.sin(P.x * 70 + 1) * Math.sin(P.y * 62) + 0.05 * Math.sin(P.z * 95 + P.x * 40); p.setXYZ(i, P.x * k, P.y * k, P.z * k); }
  g.computeVertexNormals(); return g;
}
function mug() {
  const g = new THREE.Group(), glass = new THREE.MeshPhysicalMaterial({ color: 0xe6f0f4, roughness: 0.08, transparent: true, opacity: 0.18, depthWrite: false }), beer = new THREE.MeshStandardMaterial({ color: 0xe8a531, roughness: 0.25, emissive: 0x5a3400, emissiveIntensity: 0.4 }), foam = new THREE.MeshStandardMaterial({ color: 0xfff8ea, roughness: 0.95 });
  const add = (geo, mat, x = 0, y = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, 0); m.castShadow = mat !== glass; g.add(m); };
  add(new THREE.CylinderGeometry(0.046, 0.041, 0.125, 18), beer, 0, 0.075); add(new THREE.CylinderGeometry(0.049, 0.047, 0.028, 18), foam, 0, 0.15); for (const [x, y, r] of [[0.02, 0.163, 0.024], [-0.018, 0.165, 0.021], [0, 0.17, 0.02]]) add(new THREE.SphereGeometry(r, 10, 8), foam, x, y);
  add(new THREE.CylinderGeometry(0.054, 0.05, 0.17, 18, 1, true), glass, 0, 0.085); add(new THREE.CylinderGeometry(0.05, 0.05, 0.014, 18), glass, 0, 0.007); add(new THREE.TorusGeometry(0.042, 0.009, 8, 16, Math.PI).rotateZ(-Math.PI / 2), glass, 0.052, 0.09); return g;
}

export class FunView {
  constructor(scene) {
    this.scene = scene; this.balls = new THREE.InstancedMesh(lump(), new THREE.MeshStandardMaterial({ color: 0xf6faff, roughness: 0.92 }), MOST); this.balls.frustumCulled = false; this.balls.castShadow = true; this.balls.count = 0; this.balls.visible = false;
    this.mugs = Array.from({ length: 6 }, () => { const m = mug(); m.visible = false; scene.add(m); return m; });
    const shape = new THREE.ConeGeometry(0.3, 0.55, 4).rotateX(Math.PI).toNonIndexed(); shape.computeVertexNormals(); this.sign = new THREE.Group(); this.sign.add(new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color: 0xff3b6a, toneMapped: false }))); const rim = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.05, 8, 40).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff3b6a, transparent: true, opacity: 0.8, toneMapped: false })); this.rim = rim; this.sign.visible = rim.visible = false;
    this.gates = [neonGate(), neonGate()]; scene.add(this.balls, this.sign, rim, ...this.gates.map((g) => g.g)); this.time = 0;
  }
  /** holders: [{ rider, p }] of everybody whose hands may hold something; home: scene of the player. */
  update(dt, fun, tag, holders, inside) {
    this.time += dt; let n = 0; const put = (x, y, z, k = 1) => { if (n < MOST) this.balls.setMatrixAt(n++, M.compose(P.set(x, y, z), Q, S.copy(ONE).multiplyScalar(k))); };
    if (!inside) { for (const b of fun.balls.list) put(b.pos.x, b.pos.y, b.pos.z, b.by?.yeti ? 3 : 1.15); for (const { rider, p } of holders) if (p.aim && rider.root?.visible !== false) { const h = rider.joints.haR; put(h.x, h.y + 0.06, h.z, p.big || 1); } }
    this.balls.count = n; this.balls.visible = n > 0; if (n) this.balls.instanceMatrix.needsUpdate = true;
    let k = 0; for (const { rider, p } of holders) { if (!p.toast || k >= this.mugs.length) continue; const m = this.mugs[k++], h = rider.joints.haR, home = rider.root.parent || inside; if (home && m.parent !== home) home.add(m); m.visible = true; m.position.set(h.x, h.y - 0.05, h.z); m.rotation.set(0, p.yaw + Math.PI / 2, 0.12 * Math.sin(this.time * 2.3)); }
    for (; k < this.mugs.length; k++) this.mugs[k].visible = false;
    const m = tag.match, o = m && tag.bodies().find((o) => o.id === tag.it), show = !!o; this.sign.visible = show && o.id !== tag.id; this.rim.visible = show;
    if (show) { const { pos } = o.p; this.sign.position.set(pos.x, pos.y + 2.75 + 0.12 * Math.sin(this.time * 5), pos.z); this.sign.rotation.y = this.time * 2.5; this.rim.position.set(pos.x, surfaceHeight(pos.x, pos.z) + 0.25, pos.z); this.rim.material.opacity = tag.fresh ? 0.35 : 0.85; }
    this.gates.forEach((g, i) => { if (!m) { g.g.visible = false; return; } const v = tag.centre + (i ? -REACH : REACH), q = m.run.at(v); g.set({ ...q, half: m.run.half(v) }, i ? 0xff9d2e : 0x19e0ff, true); });
  }
}

/** The ring to choose a gesture from: with the mouse, a number or a finger. */
export class Wheel {
  /** pick(n): a gesture, 0 for tag */
  constructor(pick, toggled) {
    this.open = false; this.pick = pick; this.toggled = toggled; this.at = -1; this.x = this.y = 0; const box = $('wheel'), ring = [...GESTURES.slice(1), { name: 'Pas, traži!' }]; this.list = [];
    const add = (n, name, x, y) => { const b = document.createElement('button'), i = document.createElement('i'); b.type = 'button'; i.textContent = n || 'L'; b.append(i, document.createTextNode(name)); b.style.left = 50 + x + '%'; b.style.top = 50 + y + '%'; b.addEventListener('click', () => this.choose(n)); box.append(b); this.list.push({ b, n }); };
    ring.forEach((g, i) => { const a = (i / ring.length) * Math.PI * 2; add(i + 1, g.name, Math.sin(a) * 39, -Math.cos(a) * 39); }); add(0, 'Lovice', 0, 0); this.list.at(-1).b.className = 'go';
    box.addEventListener('pointerdown', (e) => { if (e.target === box) this.show(false); });
    addEventListener('keydown', (e) => { if (!this.open || e.repeat) return; const n = /^(Digit|Numpad)(\d)$/.exec(e.code)?.[2]; if (n && +n <= ring.length) this.choose(+n); else if (e.code === 'KeyL') this.choose(0); else if (e.code === 'Enter' && this.at >= 0) this.choose(this.list[this.at].n); else if (['Escape', 'KeyC'].includes(e.code)) this.show(false); else return; e.preventDefault(); e.stopImmediatePropagation(); }, true);
  }
  show(open) { if (open === this.open) return; this.open = open; this.x = this.y = 0; this.left = 6; $('wheel').hidden = !open; this.mark(-1); this.toggled?.(open); }
  choose(n) { this.show(false); this.pick(n); }
  /** The mouse points from the middle outwards. */
  move(dx, dy) { this.left = 6; this.x += dx; this.y += dy; const l = Math.hypot(this.x, this.y); if (l > 90) { this.x *= 90 / l; this.y *= 90 / l; } const n = this.list.length - 1; this.mark(l < 28 ? n : Math.round((Math.atan2(this.x, -this.y) / (Math.PI * 2)) * n + n) % n); }
  mark(i) { this.at = i; this.list.forEach(({ b }, k) => b.classList.toggle('on', k === i)); }
  /** A click with the mouse caught by the game. */
  click() { if (this.at < 0) this.show(false); else this.choose(this.list[this.at].n); }
  update(dt) { if (this.open && (this.left -= dt) < 0) this.show(false); }
}
/** The dot in the middle, how hard, and whether somebody is in line. */
export function showAim(fun) {
  const e = $('aim'); e.hidden = !fun.aiming; if (!fun.aiming) return; e.className = fun.target ? 'on' : ''; e.style.setProperty('--k', String(Math.round(fun.power * 100) / 100));
}
/** Snow in the face. */
export function splash() { const e = $('splat'); e.className = ''; void e.offsetWidth; e.style.setProperty('--r', Math.round(Math.random() * 360) + 'deg'); e.className = 'on'; }
