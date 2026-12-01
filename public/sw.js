const CACHE_VERSION = 'yekola-offline-v4';
const SHELL_ASSETS = [
  '/manifest.webmanifest',
  '/icon.svg',
  '/apple-touch-icon.png',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/pwa-maskable-512x512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then(async (cache) => {
      // The app shell is required: do not report a successful install without it.
      const shellResponse = await fetch(new Request('/', { cache: 'reload' }));
      if (!shellResponse.ok) {
        throw new Error(`Unable to precache Yekola app shell (${shellResponse.status})`);
      }
      await cache.put('/', shellResponse);

      // Icons and manifest are useful but must not prevent the app from installing.
      for (const url of SHELL_ASSETS) {
        try {
          const response = await fetch(new Request(url, { cache: 'reload' }));
          if (response.ok) await cache.put(url, response);
        } catch {
          // Optional shell resource; the application itself remains installable.
        }
      }
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => (key.startsWith('koboyo-') || key.startsWith('yekola-')) && key !== CACHE_VERSION)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }

  if (event.data?.type !== 'CACHE_URLS' || !Array.isArray(event.data.urls)) return;

  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_VERSION);
    let cachedCount = 0;
    let failedCount = 0;

    for (const rawUrl of event.data.urls) {
      try {
        const url = new URL(rawUrl, self.location.origin);
        if (url.origin !== self.location.origin || url.searchParams.has('v')) continue;
        if (!isCacheableAsset(url)) continue;

        const request = new Request(url.href);
        if (await cache.match(request)) {
          cachedCount += 1;
          continue;
        }

        const response = await fetch(request);
        if (!response.ok) {
          failedCount += 1;
          continue;
        }
        await cache.put(request, response);
        cachedCount += 1;
      } catch {
        failedCount += 1;
      }
    }

    event.source?.postMessage({
      type: 'CACHE_COMPLETE',
      cachedCount,
      failedCount,
      ready: failedCount === 0,
    });
  })());
});

function isCacheableAsset(url) {
  const path = url.pathname;
  if (path.startsWith('/_next/static/')) return true;
  return (
    path.endsWith('.css') ||
    path.endsWith('.js') ||
    path.endsWith('.woff2') ||
    path.endsWith('.woff') ||
    path.endsWith('.png') ||
    path.endsWith('.svg') ||
    path.endsWith('.ico') ||
    path === '/manifest.webmanifest'
  );
}

function isHashedOrStaticAsset(url) {
  const path = url.pathname;
  if (url.searchParams.has('v')) return false;
  if (path.startsWith('/_next/static/')) {
    return /[.-][0-9a-f]{8,}\\./i.test(path) || path.startsWith('/_next/static/media/');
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
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response?.ok) {
            const copy = response.clone();
            event.waitUntil(caches.open(CACHE_VERSION).then((cache) => cache.put('/', copy)));
          }
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_VERSION);
          const cached = (await cache.match(request)) || (await cache.match('/'));
          return cached || new Response(
            '<h1>Yekola Hors ligne</h1><p>Ouvre Yekola une première fois avec une connexion pour préparer son utilisation hors ligne.</p>',
            { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
          );
        })
    );
    return;
  }

  if (isHashedOrStaticAsset(url)) {
    event.respondWith(
      caches.open(CACHE_VERSION).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) {
          // Refresh in the background while keeping the cached asset available offline.
          void fetch(request).then((response) => {
            if (response?.ok) return cache.put(request, response.clone());
          }).catch(() => {});
          return cached;
        }
        try {
          const response = await fetch(request);
          if (response?.ok) await cache.put(request, response.clone());
          return response;
        } catch {
          return new Response('', { status: 504 });
        }
      })
    );
    return;
  }

  if (isNextDevAsset(url)) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response?.ok && !url.searchParams.has('v')) {
            const copy = response.clone();
            event.waitUntil(caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy)));
          }
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_VERSION);
          return (await cache.match(request)) || new Response('', { status: 504 });
        })
    );
  }
});
