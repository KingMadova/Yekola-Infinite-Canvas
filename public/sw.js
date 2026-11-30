const CACHE_VERSION = 'koboyo-offline-v1';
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
  const isFirstInstall = !self.registration.active;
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
      .then(() => {
        if (isFirstInstall) {
          return self.skipWaiting();
        }
      })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('koboyo-') && k !== CACHE_VERSION)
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

function isCacheableStaticRequest(url) {
  const path = url.pathname;
  return (
    path.startsWith('/_next/static/') ||
    path.startsWith('/_next/image') ||
    path.endsWith('.woff2') ||
    path.endsWith('.woff') ||
    path.endsWith('.css') ||
    path.endsWith('.js') ||
    path.endsWith('.png') ||
    path.endsWith('.svg') ||
    path.endsWith('.ico') ||
    path === '/manifest.webmanifest'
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
            new Response('<h1>Koboyo Hors ligne</h1><p>Rechargez après reconnexion.</p>', {
              status: 503,
              headers: { 'Content-Type': 'text/html; charset=utf-8' },
            })
          );
        })
    );
    return;
  }

  // Static JS, CSS, local fonts, and icons: Cache-first + background network refresh
  if (isCacheableStaticRequest(url)) {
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
  }
});
