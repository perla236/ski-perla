// The game as an app on the home screen: files kept for playing without a network, and the page that explains it.
import { installed, phone } from './touch.js';
const $ = (id) => document.getElementById(id);
let offer = null, refresh = () => {};
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e; refresh(); });
addEventListener('appinstalled', () => { offer = null; refresh(); });

export function setupInstall() {
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  refresh = () => {
    $('installToggle').hidden = installed() || !(offer || phone() || apple);
    $('installGo').hidden = !offer;
    $('installHow').textContent = offer ? 'Igra dobiva svoju ikonu i otvara se preko cijelog ekrana.'
      : apple ? 'U Safariju dodirni Dijeli (kvadrat sa strelicom), zatim "Dodaj na početni zaslon".'
      : 'U izborniku preglednika (tri točke) dodirni "Instaliraj aplikaciju" ili "Dodaj na početni zaslon".';
    $('installSave').hidden = !apple;
  };
  $('installGo').addEventListener('click', async () => { const o = offer; offer = null; await o?.prompt(); refresh(); });
  refresh();
  // Not on a developer's own computer, where a kept copy would only get in the way.
  const local = /^(localhost|127\.|\[::1\])/.test(location.hostname) && !new URLSearchParams(location.search).has('app');
  if (local || !('serviceWorker' in navigator) || !window.isSecureContext) return;
  navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then((r) => {
    const files = performance.getEntriesByType('resource').map((e) => e.name.split('#')[0]).filter((u) => u.startsWith(new URL('./', location.href).href));
    r.active.postMessage({ keep: [...new Set([location.href.split(/[?#]/)[0], ...files])] }); // what was loaded before it was in charge
  }).catch(() => { /* works without it, only not offline */ });
}
