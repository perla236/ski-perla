// Draws the app icons. Run with: node tools/icons.mjs
import fs from 'node:fs';
import zlib from 'node:zlib';
const hex = (h) => [h >> 16, (h >> 8) & 255, h & 255], mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const inside = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [d, e] = p[j]; if ((b > y) !== (e > y) && x < ((d - a) * (y - b)) / (e - b) + a) c = !c; } return c; };
const SKY = [[0, 0x2a1458], [0.45, 0xa3286f], [0.7, 0xff7a4d], [1, 0xffc06a]];
const sky = (y) => { let i = 0; while (i < SKY.length - 2 && y > SKY[i + 1][0]) i++; const [a, c] = SKY[i], [b, d] = SKY[i + 1]; return mix(hex(c), hex(d), Math.min(1, (y - a) / (b - a))); };
const SHAPES = [
  [0x5a2a7a, [[0, 0.75], [0.2, 0.46], [0.42, 0.75]]], [0x4a2270, [[0.58, 0.75], [0.84, 0.42], [1, 0.62], [1, 0.75]]],
  [0x1b1236, [[0.1, 0.8], [0.5, 0.2], [0.9, 0.8]]], [0xf4f4f4, [[0.5, 0.2], [0.685, 0.4775], [0.6, 0.44], [0.55, 0.52], [0.47, 0.43], [0.4, 0.5], [0.326, 0.461]]],
  [0xf4f4f4, [[0, 0.72], [0.3, 0.66], [0.62, 0.73], [1, 0.64], [1, 1], [0, 1]]],
  [0xff4f9a, [[0.6, 0.62], [0.66, 0.6], [0.44, 0.93], [0.36, 0.93]]], [0xffc531, [[0.72, 0.62], [0.78, 0.6], [0.6, 0.93], [0.52, 0.93]]],
];
function draw(n) {
  const S = 4, raw = Buffer.alloc((n * 3 + 1) * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const sum = [0, 0, 0];
    for (let k = 0; k < S * S; k++) {
      const u = (x + ((k % S) + 0.5) / S) / n, v = (y + (Math.floor(k / S) + 0.5) / S) / n;
      let c = sky(v / 0.75); for (const [h, p] of SHAPES) if (inside(p, u, v)) c = hex(h);
      for (let i = 0; i < 3; i++) sum[i] += c[i];
    }
    for (let i = 0; i < 3; i++) raw[y * (n * 3 + 1) + 1 + x * 3 + i] = Math.round(sum[i] / (S * S));
  }
  const chunk = (type, data) => { const b = Buffer.concat([Buffer.from(type), data]), l = Buffer.alloc(4), c = Buffer.alloc(4); l.writeUInt32BE(data.length); c.writeUInt32BE(zlib.crc32(b)); return Buffer.concat([l, b, c]); };
  const head = Buffer.alloc(13); head.writeUInt32BE(n, 0); head.writeUInt32BE(n, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
for (const n of [180, 192, 512]) fs.writeFileSync(new URL(`../icons/icon-${n}.png`, import.meta.url), draw(n));
