// SkiTrailDeformation: tracks as strips of real shape, a groove between two banks. All strips of all
// riders share one buffer that is written round and round, so the cost never grows.
import * as THREE from '../vendor/three.module.js';
import { surfaceHeight, surfaceNormal, clamp, smoothstep } from './world.js';
import { TUNE } from './config.js';
import { U, patch } from './surfaces.js';
import { snowAt, sinkOf, snowClock } from './snow.js';

const ROW = 7, n = new THREE.Vector3(), snow = {};
/** Shape of one groove. edge: angle of the edge in radians, + is a left turn; side of the rider: -1, 0, 1. */
export function grooveOf(snow, speed, yawRate, skid, braking, width) {
  const edge = Math.atan2(speed * yawRate, 11), tilt = Math.min(1, Math.abs(edge) / 0.9), slip = Math.min(1, skid / 5 + (braking ? 0.55 : 0)), sink = sinkOf(snow, speed);
  const hard = { groomed: 1, moguls: 1.2, ice: 0.15, crust: 0.7, powder: 1 }[snow.kind];
  return {
    half: width / 2 * (1 - 0.35 * tilt * (1 - slip)) + slip * 0.24 + sink * 0.1, // a clean carve is a thin line, a skid a wide one
    depth: (0.022 + 0.06 * tilt * (0.5 + speed / 40) + 0.03 * slip) * hard + sink * 0.85,
    // Snow goes to the outside of the turn.
    left: (0.01 + (edge < 0 ? 0.085 : 0.02) * tilt * (0.4 + speed / 30) + (edge < 0 ? 0.09 : 0.03) * slip) * hard + sink * 0.5,
    right: (0.01 + (edge > 0 ? 0.085 : 0.02) * tilt * (0.4 + speed / 30) + (edge > 0 ? 0.09 : 0.03) * slip) * hard + sink * 0.5,
    sharp: tilt * (1 - slip) * (snow.kind === 'powder' ? 0.2 : 1), inner: Math.sign(edge),
  };
}
/** Across a groove: [offset, height, slope across, shade]. Left is +. */
export function profileOf(g, out = []) {
  const b = (h) => 0.05 + h * 1.5, L = b(g.left), R = b(g.right), deep = Math.min(1, g.depth / 0.09), wall = (s) => 0.03 + 0.07 * (1 - (g.inner === s ? g.sharp : g.sharp * 0.4));
  const h = g.half, wl = Math.min(h * 0.8, wall(1)), wr = Math.min(h * 0.8, wall(-1)), dark = 1 - 0.3 * deep;
  out.length = 0;
  out.push([h + L * 1.6, 0, 0.1, 1, 0], [h + L * 0.6, g.left, -0.1, 1.03, 1], [h, g.left * 0.55, -0.9 - deep, 0.86, 1], [0, 0.006, 0, dark, 1], [-h, g.right * 0.55, 0.9 + deep, 0.86, 1], [-h - R * 0.6, g.right, 0.1, 1.03, 1], [-h - R * 1.6, 0, -0.1, 1, 0]);
  out[2][0] -= wl * 0.3; out[4][0] += wr * 0.3;
  return out;
}

export class SkiTrailDeformation {
  constructor(scene, max = 1500) {
    this.max = max; this.seq = 0; this.riders = new Map();
    const N = max * 2 * ROW, idx = [];
    for (let s = 0; s < max; s++) for (let i = 0; i < ROW - 1; i++) { const a = s * 2 * ROW + i, b = a + ROW; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry(); this.parts = {};
    for (const [k, size] of [['position', 3], ['normal', 3], ['cut', 4], ['born', 2]]) { this.parts[k] = new THREE.BufferAttribute(new Float32Array(N * size), size).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, this.parts[k]); }
    g.setIndex(idx); this.uniforms = { uFill: { value: 0 }, uSeq: { value: 0 }, uMax: { value: max } };
    // cut: lift, shade, opacity and the slope that is flattened again as the track fills.
    const m = patch(new THREE.MeshStandardMaterial({ color: 0xeef3fb, roughness: 0.8, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 'trail', {
      uniforms: this.uniforms,
      vertexTop: 'attribute vec4 cut; attribute vec2 born; uniform float uFill, uSeq, uMax; varying float vShade, vAlpha, vLeft; varying vec3 vW;',
      bend: 'float left = 1.0 - clamp((uFill - born.x), 0.0, 1.0), old = uSeq - born.y; transformed.y += cut.x * left; vShade = mix(1.0, cut.y, left); vLeft = left; vAlpha = cut.z * smoothstep(0.0, 0.35, left) * (1.0 - smoothstep(uMax * 0.8, uMax * 0.98, old)); vW = transformed;',
      top: 'varying float vShade, vAlpha, vLeft; varying vec3 vW;',
      color: `float far = length(vViewPosition); vec4 lump = texture2D(uDetail, vW.xz / 1.7); diffuseColor.rgb *= mix(vec3(0.8, 0.89, 1.0), vec3(1.0), smoothstep(0.45, 1.0, vShade)) * vShade * (0.93 + 0.12 * lump.b); diffuseColor.a = vAlpha * (1.0 - smoothstep(150.0, 330.0, far));`,
      normal: '#ifdef FINE\n normal = normalize(normal + (viewMatrix * vec4((lump.r - 0.5) * 0.26, 0.0, (lump.g - 0.5) * 0.26, 0.0)).xyz * vLeft * (1.0 - smoothstep(5.0, 30.0, far)));\n#endif',
    });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.renderOrder = 1; scene.add(this.mesh);
    this.dirty = null; this.craters(scene);
  }

  /** Dents where somebody landed or fell. */
  craters(scene) {
    const rings = [[0, 0.02, 0.42, 1], [0.45, 0.02, 0.5, 1], [0.72, 0.1, 0.82, 1], [0.9, 0.2, 1.05, 1], [1.12, 0.13, 1, 0.9], [1.5, 0, 1, 0]], S = 20, pos = [], nor = [], cut = [], idx = [];
    rings.forEach(([r, h, shade, a], k) => { for (let i = 0; i < S; i++) { const w = (i / S) * Math.PI * 2, rr = r * (1 + 0.1 * Math.sin(w * 3 + k) + 0.06 * Math.sin(w * 7)), slope = [0, -0.35, -0.9, 0, 0.6, 0.15][k]; pos.push(Math.sin(w) * rr, 0, Math.cos(w) * rr); const l = Math.hypot(slope, 1); nor.push(Math.sin(w) * slope / l, 1 / l, Math.cos(w) * slope / l); cut.push(h * (1 + 0.35 * Math.sin(w * 5 + 1)), shade, a, 0); } });
    for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < S; i++) { const j = (i + 1) % S, a = k * S + i, b = k * S + j; idx.push(a, a + S, b, b, a + S, b + S); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('cut', new THREE.Float32BufferAttribute(cut, 4)); g.setIndex(idx);
    this.dentBorn = new THREE.InstancedBufferAttribute(new Float32Array(48 * 2).fill(-1e6), 2); g.setAttribute('born', this.dentBorn);
    this.dents = new THREE.InstancedMesh(g, this.mesh.material, 48); this.dents.frustumCulled = false; this.dents.receiveShadow = true; this.dents.renderOrder = 1; this.dent = 0; this.dents.count = 0; scene.add(this.dents);
  }
  /** size about 1 for a jump of a few metres. */
  mark(at, yaw, size) {
    snowAt(at.x, at.z, snow); if (snow.kind === 'ice' || size < 0.15) return;
    surfaceNormal(at.x, at.z, n); const k = size * (snow.kind === 'powder' ? 1.25 : 0.7) * TUNE.trail, i = this.dent; this.dent = (i + 1) % 48;
    M.compose(P.set(at.x, surfaceHeight(at.x, at.z) + 0.02, at.z), Q.setFromUnitVectors(UP, n).multiply(Q2.setFromAxisAngle(UP, yaw)), P2.set(0.75 * k, k * (snow.kind === 'powder' ? 1.6 : 0.7), 1.3 * k));
    this.dents.setMatrixAt(i, M); this.dents.instanceMatrix.needsUpdate = true; this.dentBorn.setXY(i, snowClock.fill, 1e9); this.dentBorn.needsUpdate = true; this.dents.count = Math.max(this.dents.count, i + 1);
  }

  /** Follows a rider; call every frame. key: who it is. */
  follow(key, p, at, riding) {
    if (!riding) { this.riders.delete(key); return; }
    // The track starts where the tails end, otherwise it would lie over the skis.
    const v = p.vel ? Math.hypot(p.vel.x, p.vel.z) : 0, back = p.craft ? 1 : 0.68, fx = v > 1.5 ? p.vel.x / v : Math.sin(p.yaw), fz = v > 1.5 ? p.vel.z / v : Math.cos(p.yaw);
    at = { x: at.x - fx * back, z: at.z - fz * back };
    const last = this.riders.get(key), far = last ? Math.hypot(at.x - last.x, at.z - last.z) : 0;
    if (last && far < 0.55) return;
    if (last && far > 9) { this.riders.delete(key); return; }
    const sx = Math.cos(p.yaw), sz = -Math.sin(p.yaw), sled = !!p.craft, speed = p.vel ? Math.hypot(p.vel.x, p.vel.z) : p.speed;
    snowAt(at.x, at.z, snow);
    const g = grooveOf(snow, speed, sled ? 0 : p.yawRate || 0, sled ? 0 : p.skid || 0, p.braking, sled ? 0.18 : p.style === 'ski' ? 0.11 : 0.27), deep = TUNE.trail;
    g.depth *= deep; g.left *= deep; g.right *= deep;
    const lines = sled ? [-0.52, 0, 0.52] : p.style === 'ski' ? [-0.16 - g.half * 0.4, 0.16 + g.half * 0.4] : [0], rows = lines.map((c, i) => this.row(at, sx, sz, c, profileOf(sled && i === 1 ? { ...g, half: 0.26 } : g, [])));
    if (last && last.rows.length === rows.length) rows.forEach((r, i) => this.write(last.rows[i], r));
    this.riders.set(key, { x: at.x, z: at.z, rows });
  }
  row(at, sx, sz, c, profile) {
    const y = surfaceNormal(at.x, at.z, n), nx = y.x, ny = y.y, nz = y.z, row = [];
    for (const [w, h, slope, shade, a] of profile) {
      const x = at.x + sx * (c + w), z = at.z + sz * (c + w), k = -slope * 0.62, X = nx - sx * k, Z = nz - sz * k, l = Math.hypot(X, ny, Z);
      row.push([x, surfaceHeight(x, z) + 0.018, z, X / l, ny / l, Z / l, h, shade, a]);
    }
    return row;
  }
  write(a, b) {
    const s = this.seq % this.max, { position, normal, cut, born } = this.parts, fill = snowClock.fill;
    let v = s * 2 * ROW; const from = v;
    for (const r of [a, b]) for (const q of r) { position.setXYZ(v, q[0], q[1], q[2]); normal.setXYZ(v, q[3], q[4], q[5]); cut.setXYZW(v, q[6], q[7], q[8], 0); born.setXY(v, fill, this.seq); v++; }
    for (const p of [position, normal, cut, born]) { p.addUpdateRange(from * p.itemSize, 2 * ROW * p.itemSize); p.needsUpdate = true; }
    this.seq++;
  }
  update() { this.uniforms.uFill.value = snowClock.fill; this.uniforms.uSeq.value = this.seq; }
  /** After the picture was drawn: what was sent does not need sending again. */
  sent() { for (const p of Object.values(this.parts)) p.clearUpdateRanges(); }
  forget(key) { this.riders.delete(key); }
}
const M = new THREE.Matrix4(), P = new THREE.Vector3(), P2 = new THREE.Vector3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
