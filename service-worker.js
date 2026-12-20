// Nool — offline-first service worker.
// Strategy: stale-while-revalidate for HTML/CSS/JS/JSON; cache-first for fonts/icons/mascot/audio; never caches design/.

// Bump CACHE_NAME whenever precached asset URLs change, you need to force-evict old caches, or break cache format.
const CACHE_NAME = 'nool-v16';

const PRECACHE_URLS = [
  './index.html',
  './manifest.webmanifest',
  './public/fonts/atkinson-hyperlegible-latin-400-normal.woff2',
  './public/fonts/atkinson-hyperlegible-latin-700-normal.woff2',
  './public/fonts/noto-sans-tamil-tamil-400-normal.woff2',
  './public/fonts/noto-sans-tamil-tamil-500-normal.woff2',
  './public/fonts/noto-sans-tamil-tamil-600-normal.woff2',
  './public/fonts/tiro-tamil-tamil-400-normal.woff2',
  './public/icons/icon-192.png',
  './public/icons/icon-512.png',
  './public/icons/icon-512-maskable.png',
  './public/icons/sprite.svg',
  './public/mascot/monkey-cheer.webp',
  './public/mascot/monkey-leaf.webp',
  './public/mascot/monkey-peek.webp',
  './public/mascot/monkey-think.webp',
  './public/mascot/monkey-wave.webp',
  './src/css/base.css',
  './src/css/components.css',
  './src/css/tokens.css',
  './src/data/unit1-vowels.json',
  './src/data/units.json',
  './src/js/app.js',
  './src/js/lesson.js',
  './src/js/path.js',
  './src/js/state.js',
  './src/js/transitions.js',
];

const PRECACHE_PATH_SET = new Set(
  PRECACHE_URLS.map((u) => new URL(u, self.registration.scope).pathname)
);

function isFreshCodeOrData(pathname) {
  return (
    pathname.endsWith('.html') ||
    pathname.endsWith('.css') ||
    pathname.endsWith('.js') ||
    pathname.endsWith('.json') ||
    pathname.endsWith('.webmanifest')
  );
}

function withNoBrowserHttpCache(response) {
  if (!response || !response.ok) return response;
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', 'no-cache');
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function staleWhileRevalidate(cacheKey, fetchUrl, event) {
  const networkFetch = caches.open(CACHE_NAME).then((cache) =>
    fetch(fetchUrl, { cache: 'no-store' })
      .then((response) => {
        if (response && response.ok) {
          const fresh = withNoBrowserHttpCache(response);
          return cache.put(cacheKey, fresh.clone()).then(() => fresh);
        }
        return response;
      })
      .catch(() => null)
  );

  if (event) {
    event.waitUntil(networkFetch);
  }

  return caches.open(CACHE_NAME).then((cache) =>
    cache.match(cacheKey).then((cached) => (cached ? withNoBrowserHttpCache(cached) : networkFetch))
  );
}

function cacheFirstAsset(request) {
  return caches.open(CACHE_NAME).then((cache) =>
    cache.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response && response.ok) {
          cache.put(request, response.clone());
        }
        return response;
      });
    })
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache or intercept the read-only design/ reference folder.
  if (url.pathname === '/design' || url.pathname.startsWith('/design/') || url.pathname.includes('/design/')) {
    return;
  }

  // HTML documents (root or index.html): stale-while-revalidate.
  if (
    event.request.mode === 'navigate' &&
    (url.pathname === '/' || url.pathname.endsWith('/index.html') || url.pathname.endsWith('/'))
  ) {
    event.respondWith(staleWhileRevalidate('./index.html', './index.html', event));
    return;
  }

  // CSS, JS, JSON, HTML, manifest: stale-while-revalidate.
  if (isFreshCodeOrData(url.pathname)) {
    event.respondWith(staleWhileRevalidate(event.request.url, event.request.url, event));
    return;
  }

  // Runtime cache-first on first use for audio files; missing audio never fails install or throws.
  if (url.pathname.includes('/public/audio/')) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(event.request).then((cached) => {
          if (cached) return cached;
          return fetch(event.request)
            .then((response) => {
              if (response && response.ok) {
                cache.put(event.request, response.clone());
              }
              return response;
            })
            .catch(() => new Response('', { status: 404, statusText: 'Audio unavailable offline' }));
        })
      )
    );
    return;
  }

  // Fonts, icons, mascot, and remaining precached static assets: cache-first.
  if (
    PRECACHE_PATH_SET.has(url.pathname) ||
    url.pathname.includes('/public/fonts/') ||
    url.pathname.includes('/public/icons/') ||
    url.pathname.includes('/public/mascot/')
  ) {
    event.respondWith(cacheFirstAsset(event.request));
  }
});
