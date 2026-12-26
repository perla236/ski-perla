// Language of everything on the screen. The game is written in Croatian; for English every text is
// swapped where it is shown, on the page and on boards in the world. Croatian costs nothing.
const KEY = 'skigame.lang', has = typeof document !== 'undefined';
export const lang = (() => { try { return localStorage.getItem(KEY) === 'en' ? 'en' : 'hr'; } catch { return 'hr'; } })();
export function setLang(to) { try { localStorage.setItem(KEY, to); } catch { /* only until the next visit */ } location.reload(); }

/** Makes a translator from the list in english.js. */
export function translator(list) {
  const exact = new Map(), shapes = [], done = new Map(), esc = (s) => s.replace(/[.*+?^$()|[\]\\/{}]/g, '\\$&');
  for (const line of list.split('\n')) {
    const cut = line.indexOf(' = '); if (cut < 0) continue; const from = line.slice(0, cut), to = line.slice(cut + 3);
    if (from.includes('{}')) shapes.push([new RegExp('^' + from.split('{}').map(esc).join('(.+?)') + '$'), to.split('{}'), from.length]); else exact.set(from, to);
  }
  shapes.sort((a, b) => b[2] - a[2]);
  const whole = (s) => {
    if (exact.has(s)) return exact.get(s);
    // Keys in front, lists, and words written in capitals.
    let m = /^([EGVQF3]: |[+−]|— )(.+)$/.exec(s); if (m && exact.has(m[2])) return m[1] + exact.get(m[2]);
    for (const [shape, to] of shapes) { const m = shape.exec(s); if (m) return to.reduce((out, t, i) => out + (i ? tr(m[i]) : '') + t, ''); }
    m = /^([EGVQF3]: )(.+)$/.exec(s); if (m) return m[1] + tr(m[2]);
    for (const by of ['\n', ' · ', ' — ', ', ', ': ']) if (s.includes(by)) return s.split(by).map(tr).join(by);
    const small = s.toLowerCase(); if (s !== small && s === s.toUpperCase()) { const t = exact.get(small) ?? exact.get(small[0].toUpperCase() + small.slice(1)); if (t) return t.toUpperCase(); }
    // A hint without its key starts with a capital.
    const low = s[0].toLowerCase() + s.slice(1); if (low !== s) { const t = exact.get(low); if (t) return t[0].toUpperCase() + t.slice(1); for (const [shape, to] of shapes) { const m = shape.exec(low); if (m) { const t = to.reduce((out, t, i) => out + (i ? tr(m[i]) : '') + t, ''); return t[0].toUpperCase() + t.slice(1); } } }
    return s;
  };
  function tr(text) {
    const s = String(text), kept = done.get(s); if (kept !== undefined) return kept;
    const inner = s.trim(), out = /[A-Za-zčćžšđČĆŽŠĐ]/.test(inner) ? s.replace(inner, () => whole(inner)) : s;
    if (done.size > 3000) done.clear(); done.set(s, out); return out;
  }
  return tr;
}

export let tr = (s) => s;
if (has && lang === 'en') {
  tr = translator((await import('./english.js')).EN); document.documentElement.lang = 'en';
  const NAMES = ['placeholder', 'aria-label', 'title', 'alt'], mine = new WeakMap(), raw = (n) => (n.nodeType === 1 ? n : n.parentElement)?.closest('[translate=no], script, style');
  const words = (n) => { if (mine.get(n) === n.data || raw(n)) return; const t = tr(n.data); mine.set(n, t); if (t !== n.data) n.data = t; };
  const marks = (e) => { if (raw(e)) return; for (const k of NAMES) if (e.hasAttribute(k)) { const v = e.getAttribute(k), t = tr(v); if (t !== v) e.setAttribute(k, t); } };
  const all = (n) => { if (n.nodeType === 3) { words(n); return; } if (n.nodeType !== 1) return; marks(n); const w = document.createTreeWalker(n, 5); for (let c = w.nextNode(); c; c = w.nextNode()) c.nodeType === 3 ? words(c) : marks(c); };
  all(document.documentElement);
  new MutationObserver((list) => { for (const m of list) if (m.type === 'childList') m.addedNodes.forEach(all); else if (m.type === 'characterData') words(m.target); else marks(m.target); }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: NAMES });
  // Boards, labels and the map are drawn on canvases. raw: what people wrote themselves.
  for (const k of ['fillText', 'strokeText', 'measureText']) { const real = CanvasRenderingContext2D.prototype[k]; CanvasRenderingContext2D.prototype[k] = function (s, ...rest) { return real.call(this, this.raw ? s : tr(s), ...rest); }; }
  for (const k of ['confirm', 'alert']) { const real = window[k].bind(window); window[k] = (s) => real(tr(s)); }
}
if (has) for (const b of document.querySelectorAll('[data-lang]')) { b.setAttribute('aria-pressed', String(b.dataset.lang === lang)); b.addEventListener('click', () => { if (b.dataset.lang !== lang) setLang(b.dataset.lang); }); }
