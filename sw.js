// Laat de app ook openen zonder internet: eerst het net, en anders de laatst bewaarde versie.
const STORE = 'studeerklas-1';
const FILES = ['./', 'style.css', 'manifest.webmanifest', 'icons/icon-180.png', ...['main', 'stage', 'rooms', 'avatar', 'furniture', 'kit', 'items', 'study', 'bots', 'net', 'config'].map((name) => `src/${name}.js`), ...['three.module.min', 'three.core.min', 'RoundedBoxGeometry'].map((name) => `vendor/${name}.js`)];
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(STORE).then((store) => store.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((names) => Promise.all(names.filter((name) => name.startsWith('studeerklas-') && name !== STORE).map((name) => caches.delete(name)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith((async () => {
    const store = await caches.open(STORE);
    if (request.url.includes('/vendor/')) { const kept = await store.match(request); if (kept) return kept; } // verandert nooit zonder nieuwe STORE
    try {
      const fresh = await fetch(request, { cache: 'no-cache' });
      if (fresh.ok) event.waitUntil(store.put(request, fresh.clone()));
      return fresh;
    } catch (error) {
      const kept = await store.match(request, { ignoreSearch: true });
      if (kept) return kept;
      throw error;
    }
  })());
});
