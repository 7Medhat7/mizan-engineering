/* Mizan service worker: precache the whole app so it runs with no network.
   Bump CACHE_VERSION whenever any precached file changes. */
const CACHE_VERSION = 'mizan-v8';
const PRECACHE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/css/app.css',
  './assets/js/core/units.js',
  './assets/js/core/expr.js',
  './assets/js/core/solver.js',
  './assets/js/core/params.js',
  './assets/js/core/calc.js',
  './assets/js/core/i18n.js',
  './assets/js/core/store.js',
  './assets/js/core/search.js',
  './assets/js/ui/charts.js',
  './assets/js/ui/shell.js',
  './assets/js/ui/views-core.js',
  './assets/js/ui/views-lib.js',
  './assets/js/ui/views-data.js',
  './assets/js/ui/boot.js',
  './assets/js/ui/selftest.js',
  './data/bundle.js',
  './data/units.json',
  './data/equations.json',
  './data/parameters.json',
  './data/materials.json',
  './data/constants.json',
  './data/codes.json',
  './data/calculators.json',
  './data/disciplines.json',
  './vendor/katex/katex.min.js',
  './vendor/katex/katex.min.css',
  './assets/icons/icon.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/maskable-512.png',
  './assets/icons/apple-touch-icon.png',
  './assets/favicon.svg',
  './assets/favicon-32.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_VERSION);
    // addAll fails as a unit; add individually so one bad file cannot block install
    await Promise.all(PRECACHE.map(async (url) => {
      try { await cache.add(new Request(url, { cache: 'reload' })); } catch (e) { /* optional asset */ }
    }));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // The shell - the page, its CSS, its scripts and its data - goes to the network
  // first and falls back to the cache. Serving the shell cache-first meant a
  // returning visitor kept an old build until a second load, which is how a layout
  // bug that was already fixed still reached a phone. Images and fonts stay
  // cache-first: they never change without a new filename.
  const isShell = req.mode === 'navigate' ||
    req.destination === 'style' || req.destination === 'script' ||
    /\.(css|js|json|webmanifest)$/.test(url.pathname);

  function withTimeout(promise, ms) {
    return Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);
  }

  if (isShell) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_VERSION);
      try {
        const res = await withTimeout(fetch(req, { cache: 'no-cache' }), 4000);
        if (res && res.ok) { cache.put(req, res.clone()); return res; }
        throw new Error('bad response');
      } catch (e) {
        const hit = await caches.match(req, { ignoreSearch: true });
        if (hit) return hit;
        if (req.mode === 'navigate') {
          const shell = await caches.match('./index.html');
          if (shell) return shell;
        }
        return new Response('Offline and not cached yet.', { status: 503 });
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(req, { ignoreSearch: true });
    if (cached) return cached;
    try {
      const res = await fetch(req);
      if (res && res.ok) {
        const c = await caches.open(CACHE_VERSION);
        c.put(req, res.clone());
      }
      return res;
    } catch (e) {
      return new Response('', { status: 504 });
    }
  })());
});
