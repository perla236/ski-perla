// Always the newest files while there is a network, the last kept ones when there is not.
const CACHE = 'skigame';
const put = async (req, res) => { if (res.ok && res.status === 200) await (await caches.open(CACHE)).put(req, res); };
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('message', (e) => {
  if (!Array.isArray(e.data?.keep)) return;
  e.waitUntil(Promise.all(e.data.keep.filter((u) => String(u).startsWith(self.registration.scope)).map(async (u) => { try { await put(u, await fetch(u, { cache: 'no-cache' })); } catch { /* next time */ } })));
});
self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    try {
      const res = await fetch(request.url, { cache: 'no-cache' }); // ask every time, so all friends play the same version
      e.waitUntil(put(request.url, res.clone()));
      return res;
    } catch (err) {
      const kept = await caches.match(request, { ignoreSearch: true });
      if (kept) return kept;
      throw err;
    }
  })());
});
