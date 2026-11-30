// Offline: the app shell is served from the cache, network in the background to update it.
// Map tiles (OpenFreeMap, other origin) are not cached: offline the app shows the diagram of the stops.
// Shared trips (shared/*.json) use network first: you always see the latest
// published version, and the saved copy only when offline.
const CACHE = 'tripplanner-v5';
const SHELL = [
  './', 'index.html', 'css/app.css', 'icon.svg', 'manifest.webmanifest',
  'js/app.js', 'js/sample.js', 'js/icons.js', 'js/time.js', 'js/map.js', 'js/mapstyle.js', 'js/docs.js', 'js/share.js',
  'vendor/maplibre/maplibre-gl.js', 'vendor/maplibre/maplibre-gl.css',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;

  if (url.pathname.includes('/shared/')) {
    e.respondWith(
      fetch(e.request, { cache: 'no-cache' }).then(async (res) => {
        if (res.ok) (await caches.open(CACHE)).put(url.pathname, res.clone());
        return res;
      }).catch(async () => (await caches.match(url.pathname)) || Response.error()),
    );
    return;
  }

  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(e.request, { ignoreSearch: url.pathname.endsWith('/') || url.pathname.endsWith('index.html') });
      const network = fetch(e.request).then((res) => {
        if (res.ok) cache.put(e.request, res.clone());
        return res;
      }).catch(() => cached);
      return cached || network;
    }),
  );
});
