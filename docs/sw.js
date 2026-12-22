// Newest version when online, saved copy when the network is missing or slow.
const CACHE = 'fosfrinho-1', FILES = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('fosfrinho-') && n !== CACHE).map(n => caches.delete(n)))).then(() => clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url); if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), saved = await cache.match(e.request, { ignoreSearch: true });
    const fresh = fetch(e.request).then(r => { if (r.ok && !url.search) cache.put(e.request, r.clone()); return r; });
    if (!saved) return fresh; fresh.catch(() => { });
    return Promise.race([fresh.catch(() => saved), new Promise(ok => setTimeout(() => ok(saved), 3000))]);
  })());
});
