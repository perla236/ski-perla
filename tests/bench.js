// Browser only: what one picture really costs, in Full HD and full quality, at several places.
// In the console: (await import('/tests/bench.js')).bench()
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), mid = (v) => { v.sort((a, b) => a - b); return +v[v.length >> 1].toFixed(1); };
export const PLACES = [['kronplatz-vrh', 0, -1400, 0], ['kronplatz-suma', 100, -300, 0], ['selo', -120, 1400, 0], ['jahorina', -1500, 1300, 1.57], ['vogel', 60, 3600, 3.14], ['nassfeld', -1160, 5600, 0], ['sillian', 1430, 6100, 0]];
export async function bench(places = PLACES, { w = 1920, h = 1080, scale = 1 } = {}) {
  const G = window.skiGame, r = G.renderer, gl = r.getContext(), px = new Uint8Array(4), out = {}, ratio = r.getPixelRatio(), old = [innerWidth, innerHeight];
  const cost = (fn, n = 14) => { const all = [], cpu = []; for (let i = 0; i < n; i++) { const t = performance.now(); fn(); cpu.push(performance.now() - t); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); all.push(performance.now() - t); } return [mid(all), mid(cpu)]; };
  r.setAnimationLoop(null); G.setDetail(2); r.setPixelRatio(1); r.setSize(w, h, false); G.chase.cam.aspect = w / h; G.chase.cam.updateProjectionMatrix(); G.post.scale = scale;
  for (const [name, x, z, yaw] of places) {
    G.player.placeAt(x, z); G.player.yaw = yaw; G.player.vel.set(0, 0, 0); G.chase.snap(yaw);
    for (let i = 0; i < 40; i++) { G.frame(1 / 60); if (i % 10 === 9) await wait(30); }
    r.info.autoReset = false; r.info.reset(); G.frame(1 / 60); const { calls, triangles } = r.info.render; r.info.autoReset = true;
    const [total, cpu] = cost(() => G.frame(1 / 60)), [draw] = cost(() => G.post.render(G.scene, G.chase.cam));
    out[name] = { total, cpu, draw, calls, triangles }; await wait(20);
  }
  r.setPixelRatio(ratio); r.setSize(...old, false); G.chase.cam.aspect = old[0] / old[1]; G.chase.cam.updateProjectionMatrix();
  return out;
}

/** Milliseconds of the graphics card alone for fn, the middle of n pictures; null where the browser does not tell. */
export async function gpu(fn, n = 12) {
  const gl = window.skiGame.renderer.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), all = []; if (!ext) return null;
  for (let i = 0; i < n; i++) {
    const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); fn(); gl.endQuery(ext.TIME_ELAPSED_EXT); gl.flush();
    for (let k = 0; k < 200 && !gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE); k++) await wait(1);
    if (gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE) && !gl.getParameter(ext.GPU_DISJOINT_EXT)) all.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(q);
  }
  return all.length ? mid(all) : null;
}
/** Graphics card and processor apart, at every place: what decides how many pictures a second there can be. */
export async function bench2(places = PLACES, { w = 1920, h = 1080 } = {}) {
  const G = window.skiGame, r = G.renderer, out = {}, ratio = r.getPixelRatio(), old = [innerWidth, innerHeight];
  r.setAnimationLoop(null); G.setDetail(2); r.setPixelRatio(1); r.setSize(w, h, false); G.chase.cam.aspect = w / h; G.chase.cam.updateProjectionMatrix();
  for (const [name, x, z, yaw] of places) {
    G.player.placeAt(x, z); G.player.yaw = yaw; G.player.vel.set(0, 0, 0); G.chase.snap(yaw); for (let i = 0; i < 40; i++) { G.frame(1 / 60); if (i % 10 === 9) await wait(20); }
    const card = await gpu(() => G.frame(1 / 60)), cpu = []; for (let i = 0; i < 24; i++) { const t = performance.now(); G.frame(1 / 60); cpu.push(performance.now() - t); await wait(18); }
    r.info.autoReset = false; r.info.reset(); G.frame(1 / 60); out[name] = { card, cpu: mid(cpu), calls: r.info.render.calls, triangles: r.info.render.triangles }; r.info.autoReset = true;
  }
  r.setPixelRatio(ratio); r.setSize(...old, false); G.chase.cam.aspect = old[0] / old[1]; G.chase.cam.updateProjectionMatrix();
  return out;
}

/** What a ride feels like: everything the machine can give without waiting for the screen, in pictures a second. */
export async function race(places = PLACES, { w = 1920, h = 1080, secs = 2.5 } = {}) {
  const G = window.skiGame, r = G.renderer, gl = r.getContext(), out = {}, ratio = r.getPixelRatio(), old = [innerWidth, innerHeight], px = new Uint8Array(4);
  r.setAnimationLoop(null); G.setDetail(2); r.setPixelRatio(1); r.setSize(w, h, false); G.chase.cam.aspect = w / h; G.chase.cam.updateProjectionMatrix();
  for (const [name, x, z, yaw] of places) {
    G.player.placeAt(x, z); G.player.yaw = yaw; G.player.vel.set(0, 0, 0); G.chase.snap(yaw); for (let i = 0; i < 30; i++) G.frame(1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    // Two pictures under way at most, as in a browser.
    const t0 = performance.now(), fences = [], gaps = []; let n = 0, cpu = 0, before = t0; while (performance.now() - t0 < secs * 1000) { const t = performance.now(); G.frame(1 / 60); cpu += performance.now() - t; fences.push(gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)); gl.flush(); if (fences.length > 2) { const f = fences.shift(); while (gl.clientWaitSync(f, 0, 0) === gl.TIMEOUT_EXPIRED) await new Promise((k) => { const c = new MessageChannel(); c.port1.onmessage = k; c.port2.postMessage(0); }); gl.deleteSync(f); } n++; const now = performance.now(); gaps.push(now - before); before = now; } gaps.sort((a, b) => a - b);
    out[name] = { fps: Math.round(n / (performance.now() - t0) * 1000), usual: Math.round(1000 / gaps[gaps.length >> 1]), worst: +gaps[Math.floor(gaps.length * 0.98)].toFixed(0), cpu: +(cpu / n).toFixed(1) }; await wait(20);
  }
  r.setPixelRatio(ratio); r.setSize(...old, false); G.chase.cam.aspect = old[0] / old[1]; G.chase.cam.updateProjectionMatrix();
  return out;
}
