// Text floating over heads: nicknames for real players, speech bubbles for the crowd.
import * as THREE from '../vendor/three.module.js';

export class Label {
  constructor(scene) {
    this.canvas = document.createElement('canvas'); this.canvas.width = 512; this.canvas.height = 96;
    this.map = new THREE.CanvasTexture(this.canvas); this.map.colorSpace = THREE.SRGBColorSpace;
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.map, transparent: true, depthWrite: false, fog: false }));
    this.sprite.visible = false; this.sprite.renderOrder = 5;
    scene.add(this.sprite);
  }
  set(text, kind = 'nick') {
    if (text === this.text) return;
    this.text = text;
    const g = this.canvas.getContext('2d');
    g.raw = kind === 'nick' || this.raw; g.clearRect(0, 0, 512, 96); g.textAlign = 'center'; g.textBaseline = 'middle';
    if (kind === 'nick') {
      g.font = '58px Impact, sans-serif'; g.lineJoin = 'round'; g.lineWidth = 12; g.strokeStyle = '#0c0e1d'; g.fillStyle = '#ffc531';
      g.strokeText(text, 256, 50, 480); g.fillText(text, 256, 50, 480);
    } else {
      g.font = 'bold 42px Verdana, sans-serif';
      const w = Math.min(500, g.measureText(text).width + 50);
      g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(256 - w / 2, 6, w, 70, 26); g.fill();
      g.beginPath(); g.moveTo(240, 74); g.lineTo(272, 74); g.lineTo(250, 95); g.fill();
      g.fillStyle = '#15161c'; g.fillText(text, 256, 43, 460);
    }
    this.map.needsUpdate = true;
  }
  /** Placed over a head; grows with distance so it stays readable. */
  at(x, y, z, cam, size = 1) {
    const s = 1.5 * size * Math.max(1, Math.hypot(x - cam.x, y - cam.y, z - cam.z) / 9);
    this.sprite.position.set(x, y + 0.24 * s, z); this.sprite.scale.set(s, s * 0.1875, 1); this.sprite.visible = true;
  }
  hide() { this.sprite.visible = false; }
  dispose() { this.sprite.removeFromParent(); this.map.dispose(); this.sprite.material.dispose(); }
}
