// Round map in the corner. Turns with the camera; the map itself is drawn once.
import { WORLD } from './world.js';
import { PX, mapPicture, places, drawIcon } from './map.js';

const SIZE = 176, R = SIZE / 2; // size on screen
/** Offset on the radar for something dx, dz metres away, with the camera looking along yaw. Right and down are positive. */
export function toRadar(dx, dz, yaw, scale) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return { x: (-dx * c + dz * s) * scale, y: -(dx * s + dz * c) * scale };
}

export class Radar {
  constructor(canvas) {
    const d = Math.min(2, devicePixelRatio || 1); canvas.width = canvas.height = SIZE * d;
    this.g = canvas.getContext('2d'); this.d = d; this.map = mapPicture(); this.wait = 0; this.range = 170;
    this.places = places;
  }
  /** friends: [{ x, z }], goal: next gate or null, guide: the way to the chosen place */
  update(dt, at, yaw, heading, speed, friends, goal, guide, marks = []) {
    this.range += ((speed > 14 ? 260 : 170) - this.range) * Math.min(1, dt * 1.2);
    if ((this.wait -= dt) > 0) return;
    this.wait = 0.045;
    const { g, d } = this, scale = R / this.range;
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, SIZE, SIZE);
    g.save(); g.beginPath(); g.arc(R, R, R - 4, 0, 7); g.clip();
    g.fillStyle = '#9fb4cf'; g.fillRect(0, 0, SIZE, SIZE);
    g.translate(R, R); g.rotate(yaw); g.scale(scale / PX, scale / PX);
    g.drawImage(this.map, -(WORLD.halfW - at.x) * PX, -(WORLD.maxZ - at.z) * PX); g.restore();
    const put = (o, stick, draw) => {
      const p = toRadar(o.x - at.x, o.z - at.z, yaw, scale), far = Math.hypot(p.x, p.y), rim = R - 11;
      if (far > rim) { if (!stick) return; p.x *= rim / far; p.y *= rim / far; }
      g.save(); g.translate(R + p.x, R + p.y); draw(); g.restore();
    };
    for (const p of this.places) if (!goal || !p.kind.startsWith('race') && p.kind !== 'mass') put(p, false, () => drawIcon(g, p.kind));
    if (guide?.goal && !goal) {
      if (guide.route) {
        g.strokeStyle = '#ffb300'; g.lineWidth = 4; g.lineJoin = 'round'; g.save(); g.beginPath(); g.arc(R, R, R - 4, 0, 7); g.clip(); g.beginPath();
        for (let i = guide.leg + 1, p = toRadar(0, 0, yaw, scale); ; i++) { g.lineTo(R + p.x, R + p.y); const q = guide.route.points[i]; if (!q || guide.route.points[i - 1].lift || i > guide.leg + 40) break; p = toRadar(q.x - at.x, q.z - at.z, yaw, scale); }
        g.stroke(); g.restore();
      }
      put(guide.goal, true, () => { g.fillStyle = '#ffb300'; g.strokeStyle = '#0c0e1d'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -8); g.lineTo(7, 0); g.lineTo(0, 8); g.lineTo(-7, 0); g.closePath(); g.fill(); g.stroke(); });
    }
    if (goal) put(goal, true, () => { g.fillStyle = '#ff2e88'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 6, 0, 7); g.fill(); g.stroke(); });
    for (const m of marks) put(m, true, () => { g.fillStyle = m.event ? '#7dff6b' : '#b06bff'; g.strokeStyle = '#0c0e1d'; g.lineWidth = 2; g.beginPath(); g.rect(-5, -5, 10, 10); g.fill(); g.stroke(); });
    for (const f of friends) put(f, true, () => { g.fillStyle = '#ffc531'; g.strokeStyle = '#0c0e1d'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 5, 0, 7); g.fill(); g.stroke(); });
    g.save(); g.translate(R, R); g.rotate(yaw - heading);
    g.fillStyle = '#fff'; g.strokeStyle = '#0c0e1d'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, -9); g.lineTo(6.5, 7); g.lineTo(0, 3.5); g.lineTo(-6.5, 7); g.closePath(); g.stroke(); g.fill(); g.restore();
    g.strokeStyle = '#0c0e1d'; g.lineWidth = 6; g.beginPath(); g.arc(R, R, R - 4, 0, 7); g.stroke();
  }
}
