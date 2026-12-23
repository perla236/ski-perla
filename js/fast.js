// Things that make a frame cheaper without changing the picture.
import * as THREE from '../vendor/three.module.js';

// ---- Shadows of what never moves
/** Houses, trees, rocks, ramps: their shadows are drawn once and kept. */
export const stills = new Set();
export const still = (mesh) => { mesh.castShadow = false; stills.add(mesh); return mesh; };
const shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };

/** Keeps the depth of everything still in a second map. Each frame starts from a copy of it and only adds riders, chairs and vehicles. */
export function keepShadows(renderer, sun) {
  const map = renderer.shadowMap, draw = map.render, gl = renderer.getContext(), { state, properties } = renderer; let kept = null, key = '', of = null;
  // Sixteen bits are plenty for three hundred metres and half the work.
  const make = (size) => { const t = new THREE.DepthTexture(size, size, THREE.UnsignedShortType); return new THREE.WebGLRenderTarget(size, size, { format: THREE.RedFormat, generateMipmaps: false, depthTexture: t }); };
  const frame = (t) => properties.get(t).__webglFramebuffer;
  const copy = (from, to) => { state.bindFramebuffer(gl.READ_FRAMEBUFFER, frame(from)); state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, frame(to)); gl.blitFramebuffer(0, 0, from.width, from.height, 0, 0, to.width, to.height, gl.DEPTH_BUFFER_BIT, gl.NEAREST); };
  const out = { drawn: 0, forget() { key = ''; } };
  map.render = function (lights, scene, camera) {
    if (!lights.includes(sun) || !map.enabled || !map.autoUpdate) { draw.call(map, lights, scene, camera); return; }
    const p = sun.target.position, q = sun.position, size = sun.shadow.mapSize.x; let n = 0, sum = 0;
    for (const m of stills) if (shown(m)) { n++; sum += m.id * 1.37 + (m.userData.mark || 0) * 0.013; }
    const now = `${p.x},${p.y},${p.z},${q.x},${q.y},${q.z},${size},${sun.shadow.camera.right},${n},${sum}`, clear = renderer.clear;
    if (!sun.shadow.map) { sun.shadow.map = make(size); const t = sun.shadow.map.depthTexture; t.name = 'sun.shadowMap'; t.compareFunction = THREE.LessEqualCompare; t.minFilter = t.magFilter = THREE.LinearFilter; sun.shadow.camera.updateProjectionMatrix(); }
    if (now !== key || of !== sun.shadow.map) {
      const movers = []; scene.traverseVisible((o) => { if (o.castShadow && o.isMesh) { movers.push(o); o.castShadow = false; } });
      for (const m of stills) m.castShadow = true;
      draw.call(map, lights, scene, camera);
      for (const m of stills) m.castShadow = false; for (const m of movers) m.castShadow = true;
      of = sun.shadow.map; key = now; out.drawn++;
      if (kept?.width !== of.width) { kept?.depthTexture.dispose(); kept?.dispose(); kept = make(of.width); renderer.initRenderTarget(kept); }
      copy(of, kept); renderer.clear = () => {};
    } else renderer.clear = () => { state.setScissorTest(false); copy(kept, of); state.bindFramebuffer(gl.FRAMEBUFFER, frame(of)); };
    map.autoUpdate = true;
    try { draw.call(map, lights, scene, camera); } finally { renderer.clear = clear; }
  };
  return out;
}

// ---- What moves every frame
/** Sends only the first n of a list to the graphics card. more: what was not sent yet, because nobody looked, stays wanted. */
export function sendFirst(a, n, more = false) { if (!more) a.clearUpdateRanges(); else for (const r of a.updateRanges) n = Math.max(n, r.count / a.itemSize); a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }

// ---- Places of things
const plain = THREE.Object3D.prototype.updateMatrixWorld;
function place(o, force) {
  if (o.matrixAutoUpdate) o.updateMatrix();
  if (o.matrixWorldNeedsUpdate || force) {
    if (o.matrixWorldAutoUpdate) { if (o.parent) o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix); else o.matrixWorld.copy(o.matrix); }
    o.matrixWorldNeedsUpdate = false; force = true;
  }
  for (const c of o.children) {
    if (!c.visible) { if (force) c.missed = true; continue; }
    const f = force || c.missed === true; if (f) c.missed = false;
    if (c.updateMatrixWorld === plain) place(c, f); else c.updateMatrixWorld(f);
  }
}
/** Hidden parts of the mountain are not worked out again every frame, only once they show. */
export function skipHidden(scene) { scene.updateMatrixWorld = (force) => { for (const j of joined) j.sync(); place(scene, !!force); }; }

// ---- One order to the graphics card instead of hundreds
const joined = [];
/** Joins still meshes with the same surface, each keeps its own on and off switch (mesh.visible). Call when the world stands, before anything that moves is added. */
export function join(scene) {
  const groups = new Map();
  for (const m of scene.children) {
    if (!m.isMesh || m.isInstancedMesh || m.children.length || Array.isArray(m.material) || m.material.transparent || m.renderOrder || !m.frustumCulled || m.userData.moves) continue;
    const g = m.geometry, k = [m.material.uuid, stills.has(m), m.receiveShadow, !!g.index, Object.keys(g.attributes).sort()].join(); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(m);
  }
  for (const list of groups.values()) {
    if (list.length < 4) continue;
    const sum = (f) => list.reduce((n, m) => n + f(m.geometry), 0), b = new THREE.BatchedMesh(list.length, sum((g) => g.attributes.position.count), sum((g) => g.index?.count || 0), list[0].material);
    b.sortObjects = false; b.frustumCulled = false; b.receiveShadow = list[0].receiveShadow; b.matrixAutoUpdate = false; b.name = 'joined'; b.userData.mark = 0;
    const seen = [];
    for (const m of list) { m.updateMatrix(); const id = b.addInstance(b.addGeometry(m.geometry)); b.setMatrixAt(id, m.matrix); seen[id] = true; m.geometry.dispose(); scene.remove(m); if (stills.delete(m)) stills.add(b); }
    joined.push({ sync() { let any = false; for (let i = 0; i < list.length; i++) { const v = list[i].visible; if (v !== seen[i]) { b.setVisibleAt(i, seen[i] = v); b.userData.mark++; } any ||= v; } b.visible = any; } });
    scene.add(b);
  }
}
