const CACHE_VERSION = 'yekola-offline-v2';
const SHELL_ASSETS = [
  '/',
  '/manifest.webmanifest',
  '/icon.svg',
  '/apple-touch-icon.png',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/pwa-maskable-512x512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then(async (cache) => {
        for (const url of SHELL_ASSETS) {
          try {
            const req = new Request(url, { cache: 'reload' });
            const res = await fetch(req);
            if (res.ok) {
              await cache.put(url, res);
            }
          } catch {
            // Allow install to proceed even if an optional asset fails transiently
          }
        }
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => (k.startsWith('koboyo-') || k.startsWith('yekola-')) && k !== CACHE_VERSION)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  if (event.data && event.data.type === 'CACHE_URLS' && Array.isArray(event.data.urls)) {
    event.waitUntil(
      caches.open(CACHE_VERSION).then(async (cache) => {
        for (const rawUrl of event.data.urls) {
          try {
            const parsed = new URL(rawUrl, self.location.origin);
            if (parsed.origin !== self.location.origin) continue;
            // Do not precache volatile dev-mode query-busted assets
            if (parsed.searchParams.has('v')) continue;
            const existing = await cache.match(rawUrl);
            if (!existing) {
              const res = await fetch(rawUrl);
              if (res.ok) {
                await cache.put(rawUrl, res);
              }
            }
          } catch {
            // Ignore failed background precache entry
          }
        }
      })
    );
  }
});

function isHashedOrStaticAsset(url) {
  const path = url.pathname;
  if (url.searchParams.has('v')) return false;
  if (path.startsWith('/_next/static/')) {
    // Only treat content-hashed production Next.js chunks/media as immutable cache-first;
    // unhashed dev bundles (webpack.js, main-app.js, app/page.js) must stay network-first.
    return /[.-][0-9a-f]{8,}\./i.test(path) || path.startsWith('/_next/static/media/');
  }
  return (
    path.endsWith('.woff2') ||
    path.endsWith('.woff') ||
    path.endsWith('.png') ||
    path.endsWith('.svg') ||
    path.endsWith('.ico') ||
    path === '/manifest.webmanifest'
  );
}

function isNextDevAsset(url) {
  const path = url.pathname;
  return (
    path.startsWith('/_next/static/') ||
    path.startsWith('/_next/image') ||
    path.endsWith('.css') ||
    path.endsWith('.js')
  );
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Navigation requests: Network-first with guaranteed offline cache fallback
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((networkRes) => {
          if (networkRes && networkRes.ok) {
            const copy = networkRes.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put('/', copy));
          }
          return networkRes;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_VERSION);
          const cached = (await cache.match(req)) || (await cache.match('/'));
          return (
            cached ||
            new Response('<h1>Yekola Hors ligne</h1><p>Rechargez après reconnexion.</p>', {
              status: 503,
              headers: { 'Content-Type': 'text/html; charset=utf-8' },
            })
          );
        })
    );
    return;
  }

  // Immutable hashed production chunks, local fonts, and icons: Cache-first + background refresh
  if (isHashedOrStaticAsset(url)) {
    event.respondWith(
      caches.open(CACHE_VERSION).then(async (cache) => {
        const cached = await cache.match(req);
        const networkPromise = fetch(req)
          .then((res) => {
            if (res && res.ok) {
              cache.put(req, res.clone());
            }
            return res;
          })
          .catch(() => undefined);

        return cached || (await networkPromise) || new Response('', { status: 504 });
      })
    );
    return;
  }

  // Unhashed dev chunks (?v=..., webpack.js, main-app.js, etc.): Network-first to prevent stale mismatch
  if (isNextDevAsset(url)) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok && !url.searchParams.has('v')) {
            const copy = res.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_VERSION);
          const cached = await cache.match(req);
          return cached || new Response('', { status: 504 });
        })
    );
  }
});
