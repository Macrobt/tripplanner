// Offline: network first; when there is no connection the app opens from the cache.
// Map tiles (OpenFreeMap, other origin) are not cached: offline the app shows the diagram of the stops.
// Shared trips (shared/*.json) use network first: you always see the latest
// published version, and the saved copy only when offline.
const CACHE = 'tripplanner-v17';
const SHELL = [
  'index.html', 'css/app.css', 'icon.svg', 'manifest.webmanifest',
  'js/app.js', 'js/default-trip.js', 'js/trips.js', 'js/icons.js', 'js/time.js', 'js/map.js', 'js/mapstyle.js', 'js/docs.js', 'js/share.js', 'js/routes.js',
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

  // App files: network first, so after every update you see the new version right away;
  // the cache is used only offline (or if the network does not answer within 4 seconds).
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname;
    try {
      const res = await Promise.race([
        fetch(e.request, { cache: 'no-cache' }),
        new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 4000)),
      ]);
      if (res.ok) cache.put(key, res.clone());
      return res;
    } catch {
      return (await cache.match(key)) || (await cache.match(e.request, { ignoreSearch: true })) || Response.error();
    }
  })());
});
