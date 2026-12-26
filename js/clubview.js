// The flag of last week's best club, flying in the village under every mountain.
import * as THREE from '../vendor/three.module.js';
import { surfaceHeight } from './world.js';
import { merge } from './scenery.js';
import { painted } from './surfaces.js';
import { drawCrest } from './crest.js';
import { readCrest } from './clubsave.js';

/** Beside a door in each village, out of everybody's way: x, z and where the house looks. */
export const POLES = [[-265, 1447.7, 0], [-915.7, 1614.6, 4.71], [915.7, 1634.6, 1.57], [113.8, 2169.7, 0], [-1745.4, 7904.3, 3.14], [1284.6, 7904.3, 3.14]];
const HIGH = 9.4, W = 3.6, H = 2.25, cyl = (r, R, h, y, n = 12) => new THREE.CylinderGeometry(r, R, h, n).translate(0, y + h / 2, 0), css = (c) => '#' + c.toString(16).padStart(6, '0');

export class ClubView {
  constructor(scene) {
    const spots = POLES.map(([x, z]) => new THREE.Matrix4().makeTranslation(x, surfaceHeight(x, z), z)), n = spots.length, parts = [
      [cyl(0.5, 0.56, 0.34, -0.12, 8), 0x8d9099], [cyl(0.32, 0.36, 0.26, 0.2, 8), 0xa7abb5], [cyl(0.5, 0.42, 0.07, 0.21, 8), 0xf4f8ff], [cyl(0.05, 0.085, HIGH - 0.4, 0.4), 0xdfe3ea], [cyl(0.105, 0.105, 0.09, 0.46), 0x7c808b], [new THREE.SphereGeometry(0.13, 16, 10).translate(0, HIGH + 0.08, 0), 0xf2b21c],
      [new THREE.BoxGeometry(0.03, 0.22, 0.03).translate(0.1, 1.25, 0), 0x55585f], [new THREE.BoxGeometry(0.11, 0.03, 0.03).translate(0.1, 1.34, 0), 0x55585f], [new THREE.BoxGeometry(0.11, 0.03, 0.03).translate(0.1, 1.16, 0), 0x55585f], [cyl(0.008, 0.008, HIGH - 1.6, 1.3, 5).translate(0.13, 0, 0), 0xf6f6f6], [new THREE.TorusGeometry(0.075, 0.012, 6, 14).rotateX(Math.PI / 2).translate(0, HIGH - 0.2, 0), 0x55585f], [new THREE.TorusGeometry(0.075, 0.012, 6, 14).rotateX(Math.PI / 2).translate(0, HIGH - H - 0.1, 0), 0x55585f]];
    this.poles = new THREE.InstancedMesh(merge(parts), painted(), n); this.poles.castShadow = this.poles.receiveShadow = true;
    this.canvas = document.createElement('canvas'); this.canvas.width = 1024; this.canvas.height = 640; this.map = new THREE.CanvasTexture(this.canvas); this.map.colorSpace = THREE.SRGBColorSpace; this.map.anisotropy = 8; this.time = { value: 0 };
    const m = new THREE.MeshStandardMaterial({ map: this.map, roughness: 0.75, side: THREE.DoubleSide });
    // Waves run from the pole outwards and grow; the light follows the folds.
    m.onBeforeCompile = (s) => {
      s.uniforms.uTime = this.time; s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', `float fu = position.x / ${W.toFixed(2)}, fp = position.x * 2.6 - uTime * 5.2 + position.y * 0.55, fq = position.x * 5.1 - uTime * 8.3 - position.y * 1.1;
        float fz = (sin(fp) * 0.2 + sin(fq) * 0.055) * sqrt(fu + 0.001), fd = (cos(fp) * 0.52 + cos(fq) * 0.28) * sqrt(fu + 0.001);\n        vec3 objectNormal = normalize(vec3(-fd, 0.0, 1.0));`)
        .replace('#include <begin_vertex>', 'vec3 transformed = vec3(position.x * 0.96, position.y - fu * fu * 0.28, position.z + fz);');
    };
    this.cloth = new THREE.InstancedMesh(new THREE.PlaneGeometry(W, H, 36, 10).translate(W / 2, 0, 0), m, n); this.cloth.visible = false; this.cloth.castShadow = true;
    spots.forEach((s, i) => { this.poles.setMatrixAt(i, s); this.cloth.setMatrixAt(i, s.clone().multiply(new THREE.Matrix4().makeRotationY(POLES[i][2] - 0.44)).multiply(new THREE.Matrix4().makeTranslation(0.09, HIGH - 0.15 - H / 2, 0))); });
    for (const o of [this.poles, this.cloth]) { o.computeBoundingSphere(); scene.add(o); }
  }
  /** club: { name, crest } or null */
  raise(club) {
    const key = club ? club.name + club.crest : ''; if (key === this.key) return; this.key = key; this.cloth.visible = !!club; if (!club) return;
    const g = this.canvas.getContext('2d'), c = readCrest(club.crest), w = 1024, h = 640; g.save(); g.fillStyle = css(c.a); g.fillRect(0, 0, w, h); g.fillStyle = css(c.b); g.fillRect(0, h * 0.79, w, h * 0.21); g.fillRect(0, 0, w, h * 0.05); g.fillStyle = 'rgba(12,10,24,.28)'; g.fillRect(0, h * 0.79 - 5, w, 5); g.fillRect(0, h * 0.05, w, 4);
    g.translate(w / 2 - 215, 44); drawCrest(g, club.crest, 430); g.restore(); g.save(); g.raw = true; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '104px Impact, sans-serif'; g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = '#14131f'; g.fillStyle = '#ffffff'; g.strokeText(club.name, w / 2, h * 0.9, w - 70); g.fillText(club.name, w / 2, h * 0.9, w - 70); g.raw = false; g.restore();
    g.fillStyle = 'rgba(30,26,40,.5)'; g.fillRect(0, 0, 14, h); this.map.needsUpdate = true;
  }
  update(dt) { this.time.value = (this.time.value + dt) % 7200; }
}
