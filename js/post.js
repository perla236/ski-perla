// Finishing the picture: soft shade in corners, glow around bright things, tone mapping. Skipped on weak machines.
import * as THREE from '../vendor/three.module.js';

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const pass = (fragmentShader, uniforms, extra) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: 'varying vec2 vUv;\n' + fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
const u = (value) => ({ value });

export class Post {
  constructor(renderer) {
    this.renderer = renderer; this.on = false; /* shade in corners and glow */ this.rich = true; this.shade = true; /* the mountain may be painted in fewer pixels and is sharpened on the way to the screen */ this.scale = 1; this.size = new THREE.Vector2(); this.card = 0; this.pause = 60; this.asked = null;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.corner = pass(`uniform sampler2D uDepth; uniform vec2 uNearFar, uLens, uPixel;
      float deep(vec2 p) { float d = textureLod(uDepth, p, 0.0).r; return uNearFar.x * uNearFar.y / (uNearFar.y - d * (uNearFar.y - uNearFar.x)); }
      vec3 at(vec2 p) { float z = deep(p); return vec3((p * 2.0 - 1.0) * uLens * z, -z); }
      void main() {
        vec3 o = at(vUv); float z = -o.z; if (z > 140.0) { gl_FragColor = vec4(1.0); return; }
        vec3 r = at(vUv + vec2(uPixel.x, 0.0)) - o, l = o - at(vUv - vec2(uPixel.x, 0.0)), t = at(vUv + vec2(0.0, uPixel.y)) - o, b = o - at(vUv - vec2(0.0, uPixel.y));
        vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(t.z) < abs(b.z) ? t : b));
        float turn = fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584)))) * 6.2832, sum = 0.0, size = 0.9 + z * 0.012;
        for (int i = 0; i < 10; i++) {
          float k = (float(i) + 0.5) / 10.0, a = turn + float(i) * 2.4; vec2 p = vUv + vec2(cos(a), sin(a)) * k * min(vec2(0.12), size * 0.5 / (uLens * z));
          vec3 d = at(p) - o; float e = length(d); sum += max(0.0, dot(d, n) / (e + 0.001) - 0.12) * smoothstep(size * 1.6, size * 0.4, e);
        }
        gl_FragColor = vec4(vec3(mix(clamp(1.0 - sum * 0.23, 0.0, 1.0), 1.0, smoothstep(70.0, 140.0, z))), 1.0);
      }`, { uDepth: u(null), uNearFar: u(new THREE.Vector2()), uLens: u(new THREE.Vector2()), uPixel: u(new THREE.Vector2()) });
    this.bright = pass('uniform sampler2D uImage; uniform vec2 uPixel; void main() { vec3 c = vec3(0.0); for (int x = -1; x <= 1; x += 2) for (int y = -1; y <= 1; y += 2) c += min(texture2D(uImage, vUv + vec2(x, y) * uPixel).rgb, vec3(6.0)); c *= 0.25; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(0.95, 1.7, l), 1.0); }', { uImage: u(null), uPixel: u(new THREE.Vector2()) });
    this.blur = pass('uniform sampler2D uImage; uniform vec2 uStep; void main() { vec3 c = texture2D(uImage, vUv).rgb * 0.227; c += (texture2D(uImage, vUv + uStep * 1.385).rgb + texture2D(uImage, vUv - uStep * 1.385).rgb) * 0.316; c += (texture2D(uImage, vUv + uStep * 3.231).rgb + texture2D(uImage, vUv - uStep * 3.231).rgb) * 0.0703; gl_FragColor = vec4(c, 1.0); }', { uImage: u(null), uStep: u(new THREE.Vector2()) });
    // The mean of 4 x 4 points of shade, read as 3 x 3 between them.
    this.soften = pass(`uniform sampler2D uImage; uniform vec2 uPixel; void main() {
      vec2 q = vUv / uPixel - 2.0, m = floor(q), f = q - m; float s = 0.0; vec2 o0 = m + 0.5 + 1.0 / (2.0 - f), o1 = m + 3.0, o2 = m + 4.5; vec3 X = vec3(o0.x, o1.x, o2.x) * uPixel.x, Y = vec3(o0.y, o1.y, o2.y) * uPixel.y, wx = vec3(2.0 - f.x, 2.0, f.x), wy = vec3(2.0 - f.y, 2.0, f.y);
      for (int x = 0; x < 3; x++) for (int y = 0; y < 3; y++) s += texture2D(uImage, vec2(X[x], Y[y])).r * wx[x] * wy[y];
      gl_FragColor = vec4(vec3(s / 16.0), 1.0); }`, { uImage: u(null), uPixel: u(new THREE.Vector2()) });
    this.last = pass(`uniform sampler2D uImage, uShade, uGlow, uGlow2; uniform vec2 uPixel; uniform float uCorners;
      #ifdef GROW
      // Smooth enlarging (Catmull-Rom), then the edges get back what they lost.
      vec3 image(vec2 uv) {
        vec2 size = vec2(textureSize(uImage, 0)), p = uv * size, m = floor(p - 0.5) + 0.5, f = p - m, w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f), w12 = w1 + w2;
        vec2 a = (m - 1.0) / size, b = (m + w2 / w12) / size, d = (m + 2.0) / size;
        vec3 n = texture2D(uImage, vec2(b.x, a.y)).rgb, l = texture2D(uImage, vec2(a.x, b.y)).rgb, o = texture2D(uImage, b).rgb, r = texture2D(uImage, vec2(d.x, b.y)).rgb, s = texture2D(uImage, vec2(b.x, d.y)).rgb;
        float wn = w12.x * w0.y, wl = w0.x * w12.y, wo = w12.x * w12.y, wr = w3.x * w12.y, ws = w12.x * w3.y;
        vec3 c = (n * wn + l * wl + o * wo + r * wr + s * ws) / (wn + wl + wo + wr + ws), low = min(o, min(min(n, s), min(l, r))), high = max(o, max(max(n, s), max(l, r)));
        return clamp(c + (c - (n + l + r + s) * 0.25) * 0.28, low, high);
      }
      #else
      vec3 image(vec2 uv) { return texture2D(uImage, uv).rgb; }
      #endif
      void main() {
        vec3 c = image(vUv);
        #ifdef RICH
        if (uCorners > 0.5) {
          float s = texture2D(uShade, vUv).r * 16.0;
          c *= mix(vec3(0.26, 0.33, 0.48), vec3(1.0), s / 16.0);
        }
        c += texture2D(uGlow, vUv).rgb * 0.22 + texture2D(uGlow2, vUv).rgb * 0.3;
        #endif
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, 1.06); vec2 v = vUv - 0.5; c *= 1.0 - dot(v, v) * 0.3;
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 170.0;
      }`, { uImage: u(null), uShade: u(null), uGlow: u(null), uGlow2: u(null), uPixel: u(new THREE.Vector2()), uCorners: u(1) }, { toneMapped: true });
  }
  make(w, h) {
    this.drop(); const T = (w, h, o) => new THREE.WebGLRenderTarget(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)), { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    this.image = T(w, h, { depthBuffer: true, samples: 4, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) }); this.shadeMap = T(w / 2, h / 2, { type: THREE.UnsignedByteType }); this.softMap = T(w / 2, h / 2, { type: THREE.UnsignedByteType }); this.first = true;
    this.glow = [4, 4, 12, 12].map((k) => T(w / k, h / k)); this.size.set(w, h);
  }
  drop() { for (const t of [this.image, this.shadeMap, this.softMap, ...(this.glow || [])]) { t?.depthTexture?.dispose(); t?.dispose(); } this.image = null; this.size.set(0, 0); }
  draw(mat, target) { this.quad.material = mat; this.renderer.setRenderTarget(target); this.renderer.render(this.quad, this.eye); }
  /** Lets the graphics card translate everything the scene will need, seen or not, before it is needed. */
  prepare(scene, cam) { const { renderer: r } = this; r.setRenderTarget(this.on ? this.image : null); r.compile(scene, cam); r.setRenderTarget(null); }
  /** Asks the graphics card now and then how long a picture took it: this.card, milliseconds, 0 where browsers do not tell. */
  timed(draw) {
    const gl = this.renderer.getContext(); this.timer ??= gl.getExtension('EXT_disjoint_timer_query_webgl2') || false; const t = this.timer; if (!t) { draw(); return; }
    if (this.asked) {
      if (gl.getQueryParameter(this.asked, gl.QUERY_RESULT_AVAILABLE)) { const ms = gl.getQueryParameter(this.asked, gl.QUERY_RESULT) / 1e6; if (!gl.getParameter(t.GPU_DISJOINT_EXT) && ms < 400) this.card += (ms - this.card) * (this.card ? 0.2 : 1); gl.deleteQuery(this.asked); this.asked = null; this.pause = 6; }
      draw(); return;
    }
    if (this.pause-- > 0) { draw(); return; }
    const q = gl.createQuery(); gl.beginQuery(t.TIME_ELAPSED_EXT, q); try { draw(); } finally { gl.endQuery(t.TIME_ELAPSED_EXT); this.asked = q; }
  }
  render(scene, cam) {
    const { renderer: r } = this;
    if (!this.on) { if (this.image) this.drop(); r.render(scene, cam); return; }
    const w = Math.max(1, Math.round(r.domElement.width * this.scale)), h = Math.max(1, Math.round(r.domElement.height * this.scale)); if (w !== this.size.x || h !== this.size.y) this.make(w, h);
    const { glow } = this; r.setRenderTarget(this.image); r.render(scene, cam);
    const shadows = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    const e = cam.projectionMatrix.elements;
    const l = this.last.uniforms, D = { ...(this.scale < 1 && { GROW: '' }), ...(this.rich && { RICH: '' }) }, tag = Object.keys(D).join(); if (tag !== this.tag) { this.tag = tag; this.last.defines = D; this.last.needsUpdate = true; }
    if (this.rich) {
    if (this.shade) { const c = this.corner.uniforms; c.uDepth.value = this.image.depthTexture; c.uNearFar.value.set(cam.near, cam.far); c.uLens.value.set(1 / e[0], 1 / e[5]); c.uPixel.value.set(1 / w, 1 / h); this.draw(this.corner, this.shadeMap); const k = this.soften.uniforms; k.uImage.value = this.shadeMap.texture; k.uPixel.value.set(2 / w, 2 / h); this.draw(this.soften, this.softMap); }
    const blur = (from, to, x, y) => { this.blur.uniforms.uImage.value = from.texture; this.blur.uniforms.uStep.value.set(x / from.width, y / from.height); this.draw(this.blur, to); };
    this.bright.uniforms.uImage.value = this.image.texture; this.bright.uniforms.uPixel.value.set(1 / w, 1 / h);
    // The narrow glow in one picture, the wide one in the next.
    const turn = (this.turn = !this.turn); if (turn || this.first) { this.draw(this.bright, glow[0]); blur(glow[0], glow[1], 1, 0); blur(glow[1], glow[0], 0, 1); }
    if (!turn || this.first) { blur(glow[0], glow[2], 2, 0); blur(glow[2], glow[3], 0, 1); blur(glow[3], glow[2], 2.4, 0); blur(glow[2], glow[3], 0, 2.4); } this.first = false;
    }
    l.uImage.value = this.image.texture; l.uShade.value = this.softMap.texture; l.uCorners.value = +this.shade; l.uGlow.value = glow[0].texture; l.uGlow2.value = glow[3].texture; l.uPixel.value.set(2 / w, 2 / h); this.draw(this.last, null);
    r.shadowMap.autoUpdate = shadows;
  }
}
