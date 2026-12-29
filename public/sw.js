// Service Worker for Quizzy - Offline Support
// Template for scripts/buildSw.js: the build replaces the CACHE_NAME and
// PRECACHE_URLS lines below with the exported shell's content-hash version and
// precache list. This file is the template, not the shipped worker.
const CACHE_NAME = 'quizzy-__SW_VERSION__';
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- consumed by the install handler
const PRECACHE_URLS = /* __SW_PRECACHE__ */ [];

// Install event - precache the shell, then take control immediately
self.addEventListener('install', (event) => {
  console.log('[SW] Installing service worker v4...');
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

// Activate event - clean up old caches and claim clients
self.addEventListener('activate', (event) => {
  console.log('[SW] Activating service worker v4...');
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames
            .filter((cacheName) => cacheName !== CACHE_NAME)
            .map((cacheName) => {
              console.log('[SW] Deleting old cache:', cacheName);
              return caches.delete(cacheName);
            }),
        );
      })
      .then(() => {
        console.log('[SW] Claiming clients...');
        return self.clients.claim();
      }),
  );
});

// Helper: Check if request is for a static asset
const isStaticAsset = (url) => {
  const staticExtensions = [
    '.js',
    '.css',
    '.html',
    '.json',
    '.png',
    '.jpg',
    '.jpeg',
    '.gif',
    '.svg',
    '.webp',
    '.ico',
    '.woff',
    '.woff2',
    '.ttf',
    '.otf',
    '.eot',
    '.mp3',
    '.wav',
    '.ogg',
    '.mp4',
    '.webm',
  ];
  return staticExtensions.some((ext) => url.pathname.endsWith(ext));
};

// Helper: Check if request is a navigation request
const isNavigationRequest = (request) => {
  return (
    request.mode === 'navigate' ||
    (request.method === 'GET' &&
      request.headers.get('accept')?.includes('text/html'))
  );
};

// Helper: Build cache candidates for a navigation pathname, most specific first
const navigationCandidates = (pathname) => {
  const candidates = [pathname];
  const trimmed = pathname.replace(/\/+$/, '');
  if (trimmed && trimmed !== pathname) {
    candidates.push(trimmed);
  }
  if (trimmed && !trimmed.endsWith('.html')) {
    candidates.push(`${trimmed}.html`);
  }
  if (trimmed) {
    candidates.push(`${trimmed}/index.html`);
  }
  candidates.push('/');
  return candidates;
};

// Fetch event - Cache-first for assets and navigation, network fallback
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Only handle same-origin requests
  if (url.origin !== self.location.origin) {
    return;
  }

  // Only handle GET requests
  if (event.request.method !== 'GET') {
    return;
  }

  // Never cache the worker script itself
  if (url.pathname === '/sw.js') {
    return;
  }

  // Navigation requests (HTML pages) - cached shell first, network fallback
  if (isNavigationRequest(event.request)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const candidates = navigationCandidates(url.pathname);
        for (const candidate of candidates) {
          const cachedResponse = await cache.match(candidate);
          if (cachedResponse) {
            return cachedResponse;
          }
        }

        try {
          const response = await fetch(event.request);
          const responseUrl = new URL(
            response.url || event.request.url,
            self.location.origin,
          );
          if (response.ok && responseUrl.origin === self.location.origin) {
            const responseClone = response.clone();
            await cache.put(event.request, responseClone);
          }
          return response;
        } catch {
          return new Response('Offline', {
            status: 503,
            headers: { 'Content-Type': 'text/plain' },
          });
        }
      })(),
    );
    return;
  }

  // Static assets - Cache first, network fallback (stale-while-revalidate)
  if (isStaticAsset(url)) {
    // Start fetching from network in background, holding the event open until
    // the cache write settles so the warm is not dropped with the worker.
    const fetchPromise = fetch(event.request)
      .then((networkResponse) => {
        // Cache the new response
        if (networkResponse && networkResponse.status === 200) {
          const responseClone = networkResponse.clone();
          return caches
            .open(CACHE_NAME)
            .then((cache) => cache.put(event.request, responseClone))
            .then(() => networkResponse);
        }
        return networkResponse;
      })
      .catch(() => undefined);

    event.waitUntil(fetchPromise);

    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        // Return cached response immediately if available, otherwise wait for network
        return cachedResponse || fetchPromise;
      }),
    );
    return;
  }

  // All other requests - Network first with cache fallback
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.status === 200) {
          const responseClone = response.clone();
          event.waitUntil(
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put(event.request, responseClone))
              .catch(() => {}),
          );
        }
        return response;
      })
      .catch(() => {
        return caches.match(event.request);
      }),
  );
});

// Message event - handle messages from clients
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
