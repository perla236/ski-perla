// Browser only: where the processor's time goes in one picture, without waiting for the graphics card (a tiny picture).
// (await import('/tests/profile.js')).profile()
export async function profile(places = [['selo', -120, 1400, 0], ['jahorina', -1500, 1300, 1.57]], n = 200) {
  const G = window.skiGame, r = G.renderer, gl = r.getContext(), T = {}, N = {}, out = {}, undo = [];
  const wrap = (o, k, name) => { const f = o[k]; if (!f) return; const own = Object.hasOwn(o, k); o[k] = function (...a) { const t = performance.now(); try { return f.apply(this, a); } finally { T[name] = (T[name] || 0) + performance.now() - t; N[name] = (N[name] || 0) + 1; } }; undo.push(() => { if (own) o[k] = f; else delete o[k]; }); };
  r.setAnimationLoop(null); G.setDetail(2); r.setPixelRatio(1); r.setSize(192, 108, false);
  for (const [o, k] of [['crowd', 'update'], ['crowd', 'draw'], ['effects', 'update'], ['scenery', 'follow'], ['atmosphere', 'update'], ['rider', 'animate'], ['post', 'render'], ['radar', 'update'], ['sound', 'update'], ['hud', 'update'], ['events', 'update'], ['rescue', 'update'], ['vehicles', 'update'], ['places', 'update']]) if (G[o]) wrap(G[o], k, `${o}.${k}`);
  wrap(r.shadowMap, 'render', 'shadow'); wrap(G.scene, 'updateMatrixWorld', 'matrix'); for (const k of ['bufferSubData', 'bindVertexArray', 'texSubImage2D', 'uniformMatrix4fv', 'multiDrawElementsWEBGL']) wrap(gl, k, 'gl.' + k);
  for (const [name, x, z, yaw] of places) {
    G.player.placeAt(x, z); G.player.yaw = yaw; G.chase.snap(yaw); for (let i = 0; i < 60; i++) { G.frame(1 / 60); if (i % 10 === 9) await new Promise((k) => setTimeout(k, 20)); }
    for (const k in T) T[k] = N[k] = 0; const t = performance.now(); for (let i = 0; i < n; i++) G.frame(1 / 60);
    out[name] = { all: +((performance.now() - t) / n).toFixed(2), ...Object.fromEntries(Object.entries(T).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, +(v / n).toFixed(2) + ' ×' + Math.round(N[k] / n)])) };
  }
  undo.forEach((f) => f()); return out;
}
