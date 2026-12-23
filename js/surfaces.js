// What things are made of: snow, rock, wood, needles, cloth. All textures are computed here, nothing is downloaded.
import * as THREE from '../vendor/three.module.js';

/** Shared by all shaders. sun: direction to it; night 0..1; shadow: middle and size of the area with real shadows. */
export const U = {
  uDetail: { value: null }, uTime: { value: 0 }, uSun: { value: new THREE.Vector3(0.4, 0.8, 0.3) }, uSunLight: { value: 1 }, uNight: { value: 0 },
  uShadow: { value: new THREE.Vector4(0, 0, 0, 42) }, uWood: { value: 700 }, uHaze: { value: new THREE.Color(0xbcd3ea) }, uWind: { value: new THREE.Vector3(0.7, 0.7, 0.2) },
};
// Reflections come from the picture of the sky, but its diffuse light is left out: the hemisphere light already does that.
THREE.ShaderChunk.lights_fragment_maps = THREE.ShaderChunk.lights_fragment_maps.replace('irradiance += getIBLIrradiance( geometryNormal );', '');

/** Tiling noise. red, green: slope; blue: fine grain; alpha: large soft shapes. */
function detailTexture(N = 256) {
  let seed = 9; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const layer = (cells) => {
    const g = Float32Array.from({ length: cells * cells }, rnd), out = new Float32Array(N * N), s = (t) => t * t * (3 - 2 * t);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = (x / N) * cells, v = (y / N) * cells, i = Math.floor(u), j = Math.floor(v), a = s(u - i), b = s(v - j), at = (p, q) => g[(q % cells) * cells + (p % cells)];
      out[y * N + x] = (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
    }
    return out;
  };
  const sum = (list) => { const o = new Float32Array(N * N); let t = 0; for (const [cells, k] of list) { const l = layer(cells); t += k; for (let i = 0; i < o.length; i++) o[i] += l[i] * k; } for (let i = 0; i < o.length; i++) o[i] /= t; return o; };
  const h = sum([[8, 1], [16, 0.7], [32, 0.45], [64, 0.25]]), fine = sum([[64, 1], [128, 1]]), big = sum([[3, 1], [6, 0.6], [12, 0.35], [24, 0.2], [48, 0.12]]), data = new Uint8Array(N * N * 4), byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, dx = h[y * N + ((x + 1) % N)] - h[y * N + ((x + N - 1) % N)], dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
    data.set([byte(0.5 - dx * 4), byte(0.5 - dy * 4), byte((fine[i] - 0.5) * 1.5 + 0.5), byte((big[i] - 0.5) * 2 + 0.5)], i * 4);
  }
  const t = new THREE.DataTexture(data, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}
U.uDetail.value = detailTexture();

// ---- Fine or plain drawing of everything at once
const made = new Set(); let fine = true;
export function setFine(on) { if (on === fine) return; fine = on; for (const m of made) { set(m); m.needsUpdate = true; } }
const set = (m) => { m.defines ??= {}; if (fine) m.defines.FINE = ''; else delete m.defines.FINE; };
/** Adds our code to a three.js material. parts: { vertex, vertexTop, top, color, rough, normal, glow, end } */
export function patch(m, name, p) {
  set(m); made.add(m);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, p.uniforms);
    const shared = 'uniform sampler2D uDetail; uniform float uTime, uSunLight, uNight, uWood; uniform vec3 uSun, uHaze, uWind; uniform vec4 uShadow;\n';
    const v = (a, b) => { s.vertexShader = s.vertexShader.replace(a, b); }, f = (a, b) => { s.fragmentShader = s.fragmentShader.replace(a, b); };
    v('#include <common>', '#include <common>\n' + shared + (p.vertexTop || ''));
    if (p.bend) v('#include <begin_vertex>', '#include <begin_vertex>\n' + p.bend);
    v('#include <project_vertex>', (p.vertex || '') + '\n#include <project_vertex>');
    if (p.tint) v('#include <color_vertex>', p.tint);
    f('#include <common>', '#include <common>\n' + shared + (p.top || ''));
    if (p.color) f('#include <color_fragment>', '#include <color_fragment>\n' + p.color);
    if (p.rough) f('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + p.rough);
    if (p.normal) f('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + p.normal);
    if (p.glow) f('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + p.glow);
    if (p.end) f('#include <opaque_fragment>', p.end + '\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => name;
  return m;
}
const WORLD_POS = `
  vec4 wp = vec4(transformed, 1.0); vec3 wn = objectNormal;
  #ifdef USE_BATCHING
    wp = batchingMatrix * wp; wn = mat3(batchingMatrix) * wn;
  #endif
  #ifdef USE_INSTANCING
    wp = instanceMatrix * wp; mat3 turned = mat3(instanceMatrix); wn = turned * (wn / vec3(dot(turned[0], turned[0]), dot(turned[1], turned[1]), dot(turned[2], turned[2]))); // flattened things keep true slopes
  #endif
  vW = (modelMatrix * wp).xyz; vWN = mat3(modelMatrix) * wn;`;

// ---- Snow
/** plain: for ramps and lips, without groomed parts. heap: loose snow, however steep, never shows rock. */
export function snowMaterial(plain, extra = {}, heap = false) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: !plain, roughness: 0.82, ...extra });
  return patch(m, 'snow' + plain + heap, {
    vertexTop: 'attribute float groom; attribute float wood; varying float vGroom, vWood; varying vec2 vRun; varying vec3 vW, vWN;',
    vertex: WORLD_POS + (plain ? 'vGroom = 3.0; vWood = 0.0; vRun = vec2(0.0);' : 'vGroom = groom; vWood = wood; vRun = uv;'),
    top: `varying float vGroom, vWood; varying vec2 vRun; varying vec3 vW, vWN; float gGroomed, gIce, gRock, gNear;
      // The same as texture2D, for places only some points go to.
      vec4 detail(vec2 q, vec2 x, vec2 y) { return textureGrad(uDetail, q, x, y); }
      float hash3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }`,
    color: `
      float dist = length(vViewPosition); gNear = 1.0 - smoothstep(25.0, 150.0, dist);
      vec3 WN = normalize(vWN); if (WN.y < 0.0) WN = -WN;
      vec4 n2 = texture2D(uDetail, vW.zx / 21.0), n3 = texture2D(uDetail, vW.xz / 170.0);
      gGroomed = smoothstep(0.55, -0.55, vGroom + (n2.a - 0.5) * 1.6);
      gIce = smoothstep(0.24, 0.42, diffuseColor.b - diffuseColor.r);
      float steep = 1.0 - WN.y; gRock = 0.0;
      diffuseColor.rgb *= mix(0.9, 1.03, n3.a) * mix(0.965, 1.02, n2.a);
      #ifdef FINE
        vec3 wx = dFdx(vW), wy = dFdy(vW); vec4 rockA = vec4(0.5), rockB = vec4(0.5);
        // Too flat for rock, whatever the grain says: most of the mountain.
        if (${heap ? 'false' : 'steep + (n2.a - 0.5) * 0.34 > 0.1 && gGroomed < 1.0 && gIce < 1.0'}) {
        rockA = detail(vec2((vW.x + vW.z) / 17.0, vW.y / 6.0), vec2((wx.x + wx.z) / 17.0, wx.y / 6.0), vec2((wy.x + wy.z) / 17.0, wy.y / 6.0)); rockB = detail(vec2((vW.x - vW.z) / 3.7, vW.y / 1.3), vec2((wx.x - wx.z) / 3.7, wx.y / 1.3), vec2((wy.x - wy.z) / 3.7, wy.y / 1.3));
        gRock = smoothstep(0.27, 0.37, steep + (n2.a - 0.5) * 0.34 + (rockA.a - 0.5) * 0.24 + (rockB.b - 0.5) * 0.12 - 0.02) * (1.0 - gGroomed) * (1.0 - gIce)${heap ? ' * 0.0' : ''};
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.06, 0.062, 0.072), vec3(0.3, 0.285, 0.27), rockA.a * 0.55 + rockB.a * 0.45) * (0.45 + 1.1 * rockB.b) * (0.7 + 0.5 * smoothstep(0.3, 0.6, fract(vW.y / 2.6 + rockA.a * 1.4))), gRock); }
        // Ice: dark and clear, with white cracks
        vec2 iq = vW.xz + (n2.rg - 0.5) * 6.0, ix = dFdx(iq), iy = dFdy(iq); if (gIce > 0.0) { float crack = smoothstep(0.009, 0.0, abs(detail(iq / vec2(150.0, 34.0), ix / vec2(150.0, 34.0), iy / vec2(150.0, 34.0)).a - 0.5)) * 0.8 + smoothstep(0.007, 0.0, abs(detail(iq.yx / vec2(120.0, 27.0), ix.yx / vec2(120.0, 27.0), iy.yx / vec2(120.0, 27.0)).a - 0.47)) * 0.55 + smoothstep(0.02, 0.0, abs(detail(vW.xz / 19.0, wx.xz / 19.0, wy.xz / 19.0).a - 0.53)) * 0.14 * gNear;
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.16, 0.33, 0.45), vec3(0.75, 0.86, 0.92), clamp(crack + smoothstep(0.5, 0.75, n3.a) * 0.8, 0.0, 1.0)), gIce); }
      #endif
      // The machine leaves lanes about five metres wide.
      float lane = abs(fract(vRun.x / 5.2) - 0.5) * 2.0;
      diffuseColor.rgb *= 1.0 - gGroomed * (0.05 * smoothstep(0.95, 1.0, lane) + 0.018 * step(0.5, fract(vRun.x / 10.4)));
      // Woods too far away to be drawn tree by tree
      float firs = vWood * smoothstep(uWood * 0.86, uWood, dist);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.055, 0.1, 0.095) * (0.6 + n2.a), clamp(firs * 1.5 * smoothstep(0.25, 0.6, n2.b + vWood * 0.4), 0.0, 0.88));`,
    rough: 'roughnessFactor = mix(mix(0.86, 0.66, gGroomed), 0.09, gIce * 0.95); roughnessFactor = mix(roughnessFactor, 0.9, gRock);',
    normal: `
      { vec3 N = normalize(vWN) ${extra.side === THREE.DoubleSide ? '* faceDirection' : ''}; float loose = (1.0 - gGroomed) * (1.0 - gIce);
      #ifdef FINE
        vec2 a = vec2(0.0), b = texture2D(uDetail, vec2(vW.x / 11.0, vW.z / 4.3)).rg - 0.5, c = vec2(0.0);
        if (gNear > 0.0) a = detail(vW.xz / 3.1, wx.xz / 3.1, wy.xz / 3.1).rg - 0.5; if (dist < 22.0) c = detail(vW.zx / 0.83, wx.zx / 0.83, wy.zx / 0.83).rg - 0.5;
        N.xz += (a * 0.3 * gNear + b * 0.34 * (0.35 + 0.65 * gNear) + c * 0.22 * (1.0 - smoothstep(4.0, 22.0, dist))) * mix(0.16, 1.0, loose);
        N.xz += ((rockA.rg - 0.5) * 1.3 + (rockB.rg - 0.5) * 1.9 * gNear) * gRock;
        // Wind ripples in loose snow, and loose snow running over the ground when it blows
        vec2 lee = vec2(0.783, 0.622); float along = dot(vW.xz, lee), over = dot(vW.xz, vec2(-lee.y, lee.x)), rip = along / 0.62 + (n3.a - 0.5) * 9.0 + sin(over * 0.5) * 0.22 + (n2.a - 0.5) * 1.1, thin = loose * (1.0 - gRock) * smoothstep(0.42, 0.62, n3.a) * (1.0 - smoothstep(10.0, 46.0, dist));
        N.xz += lee * cos(rip * 6.2832) * 0.12 * thin; diffuseColor.rgb *= 1.0 - 0.05 * thin * (0.5 + 0.5 * sin(rip * 6.2832));
        float blow = smoothstep(0.3, 0.8, uWind.z) * (1.0 - smoothstep(30.0, 120.0, dist)); if (blow > 0.0) { vec2 q = vec2(dot(vW.xz, uWind.xy) * 0.045 - uTime * (0.25 + uWind.z * 0.5), dot(vW.xz, vec2(-uWind.y, uWind.x)) * 0.3); float veil = smoothstep(0.56, 0.8, texture2D(uDetail, q).a) * blow; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), veil * 0.5); N = normalize(mix(N, vec3(0.0, 1.0, 0.0), veil * 0.5)); }
        // Corduroy, seen only as far as the grooves are wider than a pixel
        float w = fwidth(vRun.x) / 0.21, k = gGroomed * (1.0 - smoothstep(0.12, 0.5, w));
        if (k > 0.0) {
          vec3 q0 = dFdx(vW), q1 = dFdy(vW); vec2 s0 = dFdx(vRun), s1 = dFdy(vRun); vec3 T = cross(q1, N) * s0.x + cross(N, q0) * s1.x; T /= max(length(T), 1e-6);
          float worn = 0.45 + 0.55 * smoothstep(0.35, 0.6, n2.a); N += T * cos(vRun.x / 0.21 * 6.2832) * 0.2 * k * worn; diffuseColor.rgb *= 1.0 - 0.05 * k * worn * (0.5 + 0.5 * sin(vRun.x / 0.21 * 6.2832));
        }
      #endif
      normal = normalize((viewMatrix * vec4(N, 0.0)).xyz); }`,
    end: `
      #ifdef FINE
      { // Crystals that flash as you move
        float px = max(fwidth(vW.x), fwidth(vW.z)), size = max(0.022, px * 1.6); vec3 cell = vec3(floor(vW.xz / size), floor(size * 200.0));
        float h = hash3(cell); vec3 V = normalize(cameraPosition - vW);
        float flash = step(0.985, h) * pow(max(0.0, sin(dot(V, vec3(h * 71.0, h * 113.0, h * 53.0)) * 9.0 + h * 40.0)), 24.0);
        outgoingLight += reflectedLight.directDiffuse * flash * 2.2 * (1.0 - smoothstep(8.0, 38.0, dist)) * (1.0 - gRock) * (1.0 - gIce) * uSunLight;
      }
      #endif`,
  });
}

/** Far mountains: rock where it is steep, snow elsewhere, paler with distance. */
export function peakMaterial() {
  return patch(new THREE.MeshStandardMaterial({ roughness: 0.95, fog: false, transparent: true }), 'peaks', {
    vertexTop: 'varying vec3 vP, vPN;', vertex: 'vP = position; vPN = normal;', top: 'varying vec3 vP, vPN;',
    color: `vec3 pn = normalize(vPN); vec4 a = texture2D(uDetail, vP.xz / 900.0), b = texture2D(uDetail, vec2((vP.x + vP.z) / 420.0, vP.y / 300.0)), e = texture2D(uDetail, vec2((vP.x - vP.z) / 130.0, vP.y / 90.0));
      float bare = smoothstep(0.3, 0.46, 1.0 - pn.y + (b.a - 0.5) * 0.34 + (e.a - 0.5) * 0.24 + (e.b - 0.5) * 0.1 - smoothstep(200.0, 900.0, vP.y) * 0.05);
      diffuseColor.rgb = mix(vec3(0.86, 0.9, 0.96), mix(vec3(0.085, 0.09, 0.11), vec3(0.25, 0.245, 0.25), b.a) * (0.65 + 0.7 * e.b), bare);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.045, 0.075, 0.075), smoothstep(-60.0, -190.0, vP.y + (a.a - 0.5) * 260.0) * 0.8);`,
    normal: 'normal = normalize(normal + (viewMatrix * vec4((b.x - 0.5) * 0.9 + (e.x - 0.5) * 0.6, (e.y - 0.5) * 0.5, (b.y - 0.5) * 0.9, 0.0)).xyz);',
    end: 'outgoingLight = mix(outgoingLight, uHaze, 0.24 + 0.72 * smoothstep(330.0, -330.0, vP.y));',
  });
}

// ---- Everything built or painted. The colour of a part tells what it is made of.
export const WOOD = 1, SNOW = 2, STONE = 3, METAL = 4, ROAD = 5, PLASTER = 6, ROCK = 7, CLOTH = 8;
const hsl = {}, tmp = new THREE.Color(), STONES = [0x8b8f99, 0x9a9ea8, 0xa8acb4, 0x7d5a4a], STEELS = [0x596078, 0x596b86, 0x8c97a8, 0x23283a, 0x2a2f45, 0x30343f, 0xb8862d, 0xc9962f];
export function kindOf(hex) {
  if (STONES.includes(hex)) return STONE;
  if (STEELS.includes(hex)) return METAL;
  tmp.setHex(hex, THREE.SRGBColorSpace).getHSL(hsl, THREE.SRGBColorSpace);
  if (hsl.l > 0.93) return SNOW;
  if (hsl.h > 0.03 && hsl.h < 0.115 && hsl.s > 0.2 && hsl.s < 0.68 && hsl.l < 0.66) return WOOD;
  return 0;
}
const paints = new Map();
/** flat: for things lying on the snow. */
export function painted(side = THREE.FrontSide, flat = false) {
  const key = side + (flat ? 'flat' : ''); if (paints.has(key)) return paints.get(key);
  const m = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side, polygonOffset: flat, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 'painted' + side, {
    vertexTop: 'attribute float kind; varying float vKind; varying vec3 vP, vPN, vW, vWN;', vertex: WORLD_POS + 'vKind = kind; vP = position; vPN = normal;',
    top: 'varying float vKind; varying vec3 vP, vPN, vW, vWN; bool is(float k) { return abs(vKind - k) < 0.5; } vec2 gBump = vec2(0.0); float gRough = 0.38;',
    color: `
      { vec3 an = abs(vPN); vec2 q = an.y > 0.6 ? vP.xz : (an.x > an.z ? vP.zy : vP.xy); float dist = length(vViewPosition), close = 1.0 - smoothstep(20.0, 90.0, dist); vec3 c = diffuseColor.rgb;
      #ifdef FINE
        vec4 d = texture2D(uDetail, q * 0.6), e = texture2D(uDetail, q * 0.09); float row = q.y / 0.19, id = floor(row); vec4 g = texture2D(uDetail, vec2(q.x * 0.12 + id * 0.37, q.y * 1.7));
        if (is(1.0)) { float edge = fract(row), gap = smoothstep(0.0, 0.08, edge) * smoothstep(1.0, 0.92, edge); c *= (0.62 + 0.62 * g.b) * (0.82 + 0.36 * fract(id * 0.618)) * mix(1.0, 0.4 + 0.6 * gap, close); gBump = (g.rg - 0.5) * 0.35; gRough = 0.85; }
        else if (is(2.0)) { c = vec3(0.9, 0.93, 0.98) * (0.94 + 0.1 * e.a); gBump = (d.rg - 0.5) * 0.35 * close; gRough = 0.85; }
        else if (is(3.0)) { vec2 b = q / vec2(0.75, 0.36); b.x += 0.5 * mod(floor(b.y), 2.0); vec2 f = abs(fract(b) - 0.5); float joint = smoothstep(0.5, 0.44, max(f.x, f.y)); c *= (0.55 + 0.55 * d.a + 0.25 * fract(dot(floor(b), vec2(0.37, 0.71)))) * mix(1.0, 0.55 + 0.45 * joint, close); gBump = (d.rg - 0.5) * 0.7; gRough = 0.92; }
        else if (is(4.0)) { c *= 0.85 + 0.25 * d.b; gRough = 0.42; }
        else if (is(5.0)) { vec4 r = texture2D(uDetail, vP.xz / 23.0), t = texture2D(uDetail, vec2(vP.x / 60.0, vP.z / 3.5)); float w = smoothstep(0.42, 0.66, r.a * 0.6 + t.a * 0.45); c = mix(vec3(0.075, 0.08, 0.09) * (0.75 + 0.5 * d.b), vec3(0.72, 0.77, 0.84), w); gRough = mix(0.5, 0.85, w); gBump = (d.rg - 0.5) * 0.3 * close; }
        else if (is(6.0)) { c *= 0.84 + 0.14 * e.a + 0.1 * d.b; gBump = (d.rg - 0.5) * 0.22 * close; gRough = 0.92; }
        else if (is(7.0)) { vec4 k = texture2D(uDetail, vec2(q.x * 0.5, q.y * 1.1)); float up = normalize(vWN).y; c *= 0.45 + 0.85 * k.a * (0.6 + 0.8 * k.b); float s = smoothstep(0.42, 0.62, up + (d.a - 0.5) * 0.5); c = mix(c, vec3(0.9, 0.93, 0.98), s); gBump = (k.rg - 0.5) * (1.3 - s); gRough = 0.9; }
        else { c *= 0.93 + 0.1 * d.b; if (dot(c, vec3(1.0)) < 0.12) gRough = 0.62; }
      #else
        if (is(5.0)) c = vec3(0.17, 0.18, 0.2);
        gRough = is(0.0) || is(4.0) ? 0.5 : 0.95;
      #endif
      diffuseColor.rgb = c; }`,
    rough: 'roughnessFactor = gRough;',
    normal: 'if (dot(gBump, gBump) > 0.0) { vec3 an = abs(vPN), o = an.y > 0.6 ? vec3(gBump.x, 0.0, gBump.y) : (an.x > an.z ? vec3(0.0, gBump.y, gBump.x) : vec3(gBump, 0.0)); normal = normalize(normal + (viewMatrix * vec4(o, 0.0)).xyz); }',
  });
  paints.set(key, m); return m;
}
/** Windows and lamps: dark glass by day, some of them lit at night. kind 1 always shines after dark, others by chance. */
export const glow = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12 }), 'glow', {
  vertexTop: 'attribute float kind; varying float vKind; varying vec3 vP;', vertex: 'vKind = kind; vP = position;', top: 'varying float vKind; varying vec3 vP; vec3 gLit;',
  color: 'gLit = diffuseColor.rgb; diffuseColor.rgb = vec3(0.045, 0.06, 0.08);',
  glow: 'float on = vKind > 0.99 ? 1.0 : step(0.38, vKind); totalEmissiveRadiance = gLit * on * uNight * (vKind > 0.99 ? 1.5 : 0.75 + 0.3 * fract(vKind * 17.0)) * (0.8 + 0.4 * texture2D(uDetail, vP.xy * 0.3).a) + gLit * 0.035;',
});

// ---- Trees
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
/** Left half: a branch from the trunk (bottom) to its tip. Right half: a skirt of branches for trees far away. A strip of bark on the far right. */
function firTexture() {
  let seed = 31; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, S = 512, [c, g] = canvas(S * 2, S);
  const GREEN = ['#1d3a2a', '#26493a', '#2f5a3e', '#18301f', '#3b6a48'], WHITE = ['#eef4fc', '#ffffff', '#d5e2f2'];
  const line = (x0, y0, x1, y1, w, color) => { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  const twig = (x, y, a, len, size, snow) => { // a: 0 is up
    const n = Math.round(len / 3.2); line(x, y, x + Math.sin(a) * len, y - Math.cos(a) * len, 2.4, '#3a2a1c');
    for (let i = 0; i <= n; i++) { const t = i / n, px = x + Math.sin(a) * len * t, py = y - Math.cos(a) * len * t, l = size * (1 - 0.55 * t) * (0.75 + rnd() * 0.5); for (const s of [-1, 1]) { const b = a + s * (0.75 + rnd() * 0.45); line(px, py, px + Math.sin(b) * l, py - Math.cos(b) * l, 2.1 + rnd(), GREEN[Math.floor(rnd() * 5)]); } }
    // Snow lies along the twig and catches on single needles.
    for (let i = 0; i < n * snow * 3; i++) { const t = 0.08 + rnd() * 0.9, px = x + Math.sin(a) * len * t, py = y - Math.cos(a) * len * t, l = size * (1 - 0.5 * t) * (0.25 + rnd() * 0.65), b = a + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.6); line(px, py, px + Math.sin(b) * l, py - Math.cos(b) * l, 1.6 + rnd() * 2.6, WHITE[Math.floor(rnd() * 3)]); }
  };
  g.lineCap = 'round'; for (let i = 0; i < 19; i++) { const t = i / 19, y = S - 14 - t * (S - 70), len = (1 - t) ** 0.75 * 235 * (0.85 + rnd() * 0.2) + 24; for (const s of [-1, 1]) twig(S / 2, y, s * (1.02 - t * 0.35), len, 22, 0.42); }
  twig(S / 2, S - 4, 0, S - 30, 24, 0.6);
  g.save(); g.beginPath(); g.rect(S + 2, 0, S - 34, S); g.clip();
  g.fillStyle = '#16291d'; g.fillRect(S, 0, S, S * 0.55);
  for (let r = 0; r < 5; r++) for (let i = 0; i < 24; i++) twig(S + (i + rnd() * 0.9) * (S / 23), r * 62 - 40, Math.PI + (rnd() - 0.5) * 0.7, 130 + rnd() * (r === 4 ? 120 : 60), 19, r === 4 ? 0.3 : 0.48);
  g.restore();
  g.fillStyle = '#4a3626'; g.fillRect(S * 2 - 30, 0, 30, S); for (let i = 0; i < 260; i++) { g.fillStyle = rnd() < 0.5 ? '#2c2018' : '#6b5442'; g.fillRect(S * 2 - 30 + rnd() * 28, rnd() * S, 1.5 + rnd() * 2, 8 + rnd() * 30); }
  // Colour under the transparent parts keeps light edges away.
  const img = g.getImageData(0, 0, S * 2, S), d = img.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 40) { d[i] = 44; d[i + 1] = 70; d[i + 2] = 58; if (!d[i + 3]) d[i + 3] = 1; } g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** Corners as [position, uv, normal, shade]. */
function sheet(quads) {
  const p = [], uv = [], n = [], c = [];
  for (const q of quads) for (const i of [0, 1, 2, 0, 2, 3]) { const [a, b, d, s] = q[i]; p.push(...a); uv.push(...b); n.push(...d); c.push(s, s, s); }
  const g = new THREE.BufferGeometry(), put = (k, v, s) => g.setAttribute(k, new THREE.Float32BufferAttribute(v, s)); put('position', p, 3); put('uv', uv, 2); put('normal', n, 3); put('color', c, 3);
  return g;
}
const norm = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
function trunk(quads, top, sides) {
  for (let i = 0; i < sides; i++) { const at = (j, y, r) => { const a = (j / sides) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a); return [[x * r, y, z * r], [0.973 + 0.024 * (j / sides), y / 5], [x, 0.1, z], 0.75]; }; quads.push([at(i, -0.5, 0.2), at(i + 1, -0.5, 0.2), at(i + 1, top, 0.03), at(i, top, 0.03)]); }
}
/** Seven and a half metres of fir, branch by branch. */
export function firNear() {
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, quads = []; trunk(quads, 6.6, 6);
  for (let w = 0; w < 17; w++) {
    const t = w / 16, y = 0.95 + t * 5.75, long = (1 - t) ** 0.85 * 2.0 + 0.34, n = Math.round(6 - t * 2.4), droop = 0.55 - t * 0.7;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + w * 1.7 + rnd() * 0.5, l = long * (0.74 + rnd() * 0.42), wide = l * 0.52 + 0.12, sx = Math.sin(a), cz = Math.cos(a), dy = -droop * l * (0.8 + rnd() * 0.4), yy = y + rnd() * 0.42;
      const at = (r, s, v) => { const x = sx * r * l + cz * s * wide, z = cz * r * l - sx * s * wide; return [[x, yy + dy * r * r - Math.abs(s) * wide * 0.42 + 0.12 * l * r, z], [0.25 + s * 0.24, v], norm(x * 0.8, 1.15, z * 0.8), (0.5 + 0.5 * r) * (0.78 + 0.22 * t)]; };
      quads.push([at(0, 0, 0.01), at(0, 1, 0.01), at(1, 1, 0.99), at(1, 0, 0.99)], [at(0, -1, 0.01), at(0, 0, 0.01), at(1, 0, 0.99), at(1, -1, 0.99)]);
    }
  }
  for (const a of [0, Math.PI / 2]) { const x = Math.sin(a) * 0.36, z = Math.cos(a) * 0.36, at = (s, y, v) => [[x * s, y, z * s], [0.25 + s * 0.2, v], norm(x * s, 0.8, z * s), 1]; quads.push([at(-1, 6.2, 0.2), at(1, 6.2, 0.2), at(1, 7.75, 0.99), at(-1, 7.75, 0.99)]); }
  return sheet(quads);
}
export function firFar() {
  const quads = [], N = 6;
  for (const [y0, y1, r, turn] of [[0.55, 3.5, 2.05, 0], [2.0, 4.9, 1.62, 0.5], [3.5, 6.3, 1.16, 0.2], [4.9, 7.7, 0.72, 0.7]]) for (let i = 0; i < N; i++) {
    const at = (j, top) => { const a = ((j + turn) / N) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a), k = top ? 0.02 : r; return [[x * k, top ? y1 : y0, z * k], [0.505 + 0.455 * (((j + turn * 3) % N) / N + (j === i + 1 && (i + 1 + turn * 3) % N < 1 ? 1 : 0)), top ? 0.98 : 0.01], norm(x, 0.75, z), top ? 0.72 : 1]; };
    quads.push([at(i, false), at(i + 1, false), at(i + 1, true), at(i, true)]);
  }
  return sheet(quads);
}
export function firMaterial() {
  return patch(new THREE.MeshLambertMaterial({ map: firTexture(), vertexColors: true, alphaTest: 0.4, alphaToCoverage: true, side: THREE.DoubleSide }), 'fir', {
    bend: `#ifdef FINE
      { vec3 o = vec3(instanceMatrix[3].x, 0.0, instanceMatrix[3].z); float a = position.y * position.y * 0.0011; transformed.x += a * sin(uTime * 1.3 + o.x * 0.13 + o.z * 0.07); transformed.z += a * cos(uTime * 1.05 + o.z * 0.11); }
      #endif`,
    color: 'float lod = max(0.0, log2(max(length(dFdx(vMapUv) * vec2(1024.0, 512.0)), length(dFdy(vMapUv) * vec2(1024.0, 512.0))))); diffuseColor.a *= 1.0 + lod * 0.32; diffuseColor.rgb *= 1.14;',
    normal: 'normal = normalize(vNormal); normal = normalize(normal + vec3(0.0, 0.0, 0.25));',
  });
}
/** Soft long shadows for trees outside the area with real ones, and a dark spot around every trunk. */
export function treeShade() {
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5,
    uniforms: { ...U, uFog: { value: 0.001 } },
    vertexShader: `attribute vec2 slope; uniform vec3 uSun; uniform vec4 uShadow; varying vec2 vQ; varying float vD, vIn;
      void main() { vec3 o = instanceMatrix[3].xyz; float s = length(instanceMatrix[0].xyz); vec2 d = -uSun.xz / max(length(uSun.xz), 0.001); float len = min(7.4 * length(uSun.xz) / max(uSun.y, 0.1), 19.0) * s;
        vec2 p = vec2(d.y, -d.x) * position.x * 2.3 * s + d * (position.y * (len + 2.0 * s) - 2.0 * s); vQ = vec2(position.x, position.y);
        vec4 w = vec4(o.x + p.x, o.y + 0.25 * s + dot(slope, p) + 0.16, o.z + p.y, 1.0); vIn = smoothstep(uShadow.w * 0.72, uShadow.w * 0.98, length(o - uShadow.xyz)); w = viewMatrix * w; vD = -w.z; gl_Position = vIn > 0.0 ? projectionMatrix * w : vec4(2.0, 2.0, 2.0, 1.0); /* where the real shadows are there is nothing to paint */ }`,
    fragmentShader: `uniform float uFog, uSunLight; varying vec2 vQ; varying float vD, vIn;
      void main() { float w = (1.0 - vQ.y) * 0.95 + 0.03, a = smoothstep(w, w * 0.45, abs(vQ.x)) * smoothstep(0.0, 0.12, vQ.y) * 0.5 * uSunLight + smoothstep(1.0, 0.0, length(vec2(vQ.x, (vQ.y - 0.16) * 6.0))) * 0.16; a *= vIn * exp(-uFog * uFog * vD * vD);
        if (a < 0.01) discard; gl_FragColor = vec4(0.035, 0.07, 0.16, a); }`,
  });
  return { geo, mat };
}

// ---- People: cloth, skin, hair, shells and lenses
/** `stuff` in the corners: how shiny, which part of the body (AREA in sculpt.js), and how far the piece lies along its limb.
 *  Creases, seams, zips, pockets and strands are heights computed here; their slope bends the light. */
export function bodyMaterial(name, extra = {}) {
  return patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), 'body' + name, {
    vertexTop: `attribute vec3 stuff; varying vec3 vStuff; varying vec3 vP, vPN; ${extra.vertexTop || ''}`, vertex: 'vStuff = stuff; vP = position; vPN = normal;', tint: extra.tint,
    top: `varying vec3 vStuff; varying vec3 vP, vPN; float gHigh = 0.0, gRough = -1.0, gMetal = 0.0;
      float mark(float d, float w) { return 1.0 - smoothstep(w * 0.4, w, abs(d)); }
      float slab(vec2 q, vec2 s) { vec2 d = abs(q) - s; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
      // Rows of soft creases that run into each other
      float creases(float a, float y, float n, float twist, float seed) { float w = sin(a * 2.0 + y * 13.0 + seed) + 0.6 * sin(a * 3.0 - y * 21.0 + seed * 2.0), s = 0.5 + 0.5 * sin(y * n + twist * sin(a + seed) + 1.5 * w); return s * s * (0.55 + 0.45 * sin(a * 2.0 - y * 17.0 + seed * 3.0)); }`,
    color: `
      int area = int(vStuff.y + 0.5); vec3 p = vec3(vP.x, vP.y + vStuff.z, vP.z); float far = length(vViewPosition);
      if (area == 10) { // eye: iris and pupil in the middle of the white
        float d = length(vec2(abs(p.x) - 0.0325, p.y - 0.017)); vec3 iris = diffuseColor.rgb * (0.75 + 0.9 * smoothstep(0.0022, 0.0052, d)); iris *= 1.0 - 0.75 * smoothstep(0.0046, 0.0057, d);
        vec3 ball = vec3(0.8, 0.79, 0.77) * (1.0 - 0.35 * smoothstep(0.006, 0.012, d)); diffuseColor.rgb = mix(iris, ball, smoothstep(0.0053, 0.0062, d)) * (1.0 - 0.97 * (1.0 - smoothstep(0.0019, 0.0026, d))); gRough = 0.12;
      }
      #ifdef FINE
      vec3 pn = abs(vPN); vec2 pq = pn.x > pn.z ? vP.zy : vP.xy; float soft = 1.0 - smoothstep(0.02, 0.2, vStuff.x), a = atan(p.x, p.z), close = 1.0 - smoothstep(5.0, 14.0, far), mid = 1.0 - smoothstep(18.0, 60.0, far); vec4 weave = texture2D(uDetail, pq * 9.0), fold = texture2D(uDetail, pq * vec2(0.9, 1.5) + 0.3); vec3 c = diffuseColor.rgb;
      if (area == 0) c *= 1.0 - soft * (0.1 * (1.0 - fold.a) + 0.08 * (weave.b - 0.5));
      else if (area == 1) { // jacket
        float f = creases(a, p.y, 46.0, 1.7, 1.0) * (0.35 + 0.65 * smoothstep(0.0, -0.17, p.y)) * smoothstep(-0.272, -0.25, p.y) + 0.8 * creases(a, p.y * 0.7 + 0.12 * abs(sin(a)), 60.0, 2.4, 4.0) * smoothstep(-0.02, 0.09, p.y) * smoothstep(0.21, 0.13, p.y); gHigh = f * 0.0085; c *= 0.74 + 0.36 * f;
        float s = abs(p.x), front = step(0.0, p.z), side = s * front + 1.0 - front;
        gHigh += 0.0028 * (1.0 - smoothstep(0.0135, 0.0165, side)) - 0.003 * (1.0 - smoothstep(0.0045, 0.0065, side)); // flap over the zip
        float teeth = step(0.45, fract(p.y * 190.0)), zip = 1.0 - smoothstep(0.0042, 0.0054, side); c = mix(c, vec3(0.5, 0.52, 0.56) * mix(0.62, 0.35 + 0.8 * teeth, close), zip); gMetal = zip * 0.6;
        c *= 1.0 - close * 0.4 * mark(side - 0.0115, 0.0011) * step(0.4, fract(p.y * 130.0));
        vec2 q = vec2(s - 0.1, p.y + 0.165); q = mat2(0.94, 0.34, -0.34, 0.94) * q; float d = slab(q, vec2(0.0085, 0.054)) + (1.0 - front); // hand pockets
        gHigh += 0.0032 * (1.0 - smoothstep(-0.001, 0.005, d)) - 0.0028 * mark(q.x, 0.0042) * step(d, 0.0); c *= 1.0 - 0.55 * mark(q.x, 0.0028) * step(d, 0.0) - 0.22 * mark(d - 0.001, 0.0022);
        q = vec2(p.x - 0.085, p.y - 0.082 - (p.x - 0.085) * 0.16); d = slab(q, vec2(0.036, 0.0062)) + (1.0 - front); gHigh += 0.0022 * (1.0 - smoothstep(0.0, 0.003, d)); c *= 1.0 - 0.5 * mark(q.y, 0.0024) * step(d, 0.0) - 0.18 * mark(d - 0.001, 0.002);
        float yoke = p.y - 0.142 + 0.05 * (1.0 - front) - s * 0.12, seam = max(mark(yoke, 0.004), mark(p.z - 0.004, 0.004) * step(0.12, s) * step(p.y, 0.13)); gHigh -= 0.0016 * seam; c *= 1.0 - 0.3 * seam; c *= 1.0 - close * 0.22 * mark(yoke - 0.0055, 0.0011) * step(0.4, fract(p.x * 130.0));
        float hem = 1.0 - smoothstep(-0.275, -0.268, p.y); gHigh += hem * 0.0011 * sin(a * 88.0) * mid; c *= 1.0 - 0.14 * hem - 0.3 * mark(p.y + 0.271, 0.004); gRough = 0.56;
      } else if (area == 2) { // sleeve
        float f = creases(a, p.y, 74.0, 1.9, 2.0) * (0.35 + 0.75 * exp(-p.y * p.y / 0.006) + 0.6 * smoothstep(-0.14, -0.22, p.y)) * smoothstep(-0.262, -0.24, p.y); gHigh = f * 0.0062; c *= 0.75 + 0.34 * f;
        float seam = mark(p.x * sign(p.z + 0.02) , 0.0024) * step(p.z, -0.02); gHigh -= 0.002 * seam; c *= 1.0 - 0.28 * seam;
        float cuff = 1.0 - smoothstep(-0.266, -0.262, p.y); gHigh += cuff * (0.002 - 0.003 * mark(p.y + 0.268, 0.003)); float d = slab(vec2(p.z, p.y + 0.288), vec2(0.04, 0.009)); gHigh += 0.002 * (1.0 - smoothstep(0.0, 0.002, d)); c *= 1.0 - cuff * 0.25 * mark(d, 0.002); gRough = 0.56;
      } else if (area == 4) { // seat
        float f = creases(a, p.y, 62.0, 1.4, 3.0) * smoothstep(0.06, 0.0, p.y), fly = mark(p.x - 0.004, 0.003) * step(0.0, p.z) * step(p.y, 0.074); gHigh = f * 0.005 - 0.002 * fly; c *= (0.82 + 0.24 * f) * (1.0 - 0.3 * fly); gRough = 0.74;
        float d = slab(vec2(abs(p.x) - 0.075, p.y + 0.02), vec2(0.036, 0.042)) + step(0.0, p.z); gHigh += 0.0022 * (1.0 - smoothstep(0.0, 0.003, d)); c *= 1.0 - 0.25 * mark(d, 0.0025);
        if (p.y > 0.076) { gHigh = 0.0; gRough = 0.45; }
      } else if (area == 5 || area == 6) { // trouser leg
        float f = creases(a, p.y, 60.0, 1.8, 5.0) * (0.3 + 0.7 * exp(-p.y * p.y / 0.012) + 0.7 * smoothstep(0.22, 0.38, p.y) + 0.8 * smoothstep(-0.2, -0.33, p.y)) * smoothstep(-0.4, -0.38, p.y); gHigh = f * 0.0075; c *= 0.74 + 0.35 * f;
        float outer = p.x * (area == 5 ? 1.0 : -1.0), seam = mark(p.z + 0.004, 0.0026) * step(0.02, abs(p.x)); gHigh -= 0.002 * seam; c *= 1.0 - 0.26 * seam; c *= 1.0 - close * 0.18 * mark(p.z + 0.01, 0.0011) * step(0.4, fract(p.y * 130.0));
        float d = slab(vec2(p.z - 0.016, p.y - 0.205), vec2(0.052, 0.066)) + step(outer, 0.03), lid = slab(vec2(p.z - 0.016, p.y - 0.262), vec2(0.056, 0.02)) + step(outer, 0.03); // big pocket with a lid
        gHigh += 0.0045 * (1.0 - smoothstep(-0.003, 0.003, d)) + 0.0032 * (1.0 - smoothstep(-0.001, 0.002, lid)); c *= 1.0 - 0.38 * mark(d, 0.0035) - 0.3 * mark(lid - 0.001, 0.0025); float knob = length(vec2(abs(p.z - 0.016) - 0.034, p.y - 0.2525)) + step(outer, 0.03); c = mix(c, vec3(0.35), 1.0 - smoothstep(0.003, 0.0042, knob));
        float knee = mark(abs(p.y + 0.002) - 0.095, 0.003) * step(0.0, p.z); gHigh -= 0.0022 * knee; c *= 1.0 - 0.28 * knee; gHigh += 0.0009 * sin(a * 60.0) * (1.0 - smoothstep(-0.388, -0.384, p.y)) * mid; gRough = 0.72;
      } else if (area == 7) { // skin
        vec4 g = texture2D(uDetail, pq * 5.0 + 0.2); c *= 0.93 + 0.13 * g.a + 0.07 * (weave.b - 0.5); c.r *= 1.0 + 0.05 * (g.b - 0.5); gHigh = 0.00016 * weave.b * close; gRough = 0.52;
      } else if (area == 8) { // hair: strands from the crown down
        float crown = smoothstep(0.5, 0.85, vPN.y) * step(0.05, p.y), along = p.y * 1.1; vec2 q = mix(vec2(a * 1.9 + 0.06 * sin(p.y * 40.0), along), vec2(p.x * 11.0 + p.z * 2.0, p.z * 0.9), step(0.5, crown)); float s = texture2D(uDetail, q).b * 0.6 + texture2D(uDetail, q * vec2(2.7, 1.3) + 0.4).b * 0.4;
        c *= mix(1.0, 0.45 + 1.1 * s, 0.35 + 0.65 * mid); gHigh = 0.0016 * s * mid; gRough = 0.46;
      } else if (area == 9) { gHigh = 0.0007 * fold.a + 0.0003 * weave.b * close; c *= 0.86 + 0.2 * fold.a; gRough = 0.5; } // leather
      else if (area == 11) { // knitted
        float row = p.y * 150.0, col = a * 34.0, k = abs(sin(col)) * (0.75 + 0.25 * sin(row * 6.2832 + sign(cos(col)) * 1.2)); k = mix(0.6, k, mid); gHigh = 0.0021 * k; c *= 0.66 + 0.46 * k; gRough = 0.95;
      } else if (area == 12) { float f = creases(a, p.y, 52.0, 1.5, 6.0); gHigh = 0.0036 * f; c *= 0.85 + 0.2 * f; gRough = 0.66; }
      if (area != 7 && area != 8 && area != 10) c *= 1.0 - soft * 0.09 * (weave.b - 0.5) * close;
      diffuseColor.rgb = c;
      #else
      if (area > 0 && area != 10) gRough = 0.7;
      #endif`,
    rough: 'roughnessFactor = gRough >= 0.0 ? gRough : mix(0.88, 0.1, vStuff.x); roughnessFactor = mix(roughnessFactor, 0.35, gMetal);',
    normal: `#ifdef FINE
      { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1) * faceDirection; vec2 dh = vec2(dFdx(gHigh), dFdy(gHigh));
        if (area > 0 && mid > 0.0 && abs(det) > 1e-14) normal = normalize(abs(det) * normal - sign(det) * mid * (dh.x * r1 + dh.y * r2));
        if (area == 0) { vec2 b = ((fold.rg - 0.5) * 0.75 + (weave.rg - 0.5) * 0.25) * soft; normal = normalize(normal + mat3(viewMatrix) * (pn.x > pn.z ? vec3(0.0, b.y, b.x) : vec3(b, 0.0))); } }
      #endif`,
    end: '{ float rim = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0); outgoingLight += diffuseColor.rgb * rim * 0.22 * (1.0 - uNight); }',
  });
}
export const GLOSS = { goggles: 0.97, lid: 0.62, lid2: 0.62, gear: 0.75, gear2: 0.7, boots: 0.5, poles: 0.7, eyes: 0.9, skin: 0.22 };
