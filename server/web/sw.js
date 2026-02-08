const CACHE_NAME = 'claude-mobile-v4';
const APP_SHELL = [
  '/',
  '/index.html',
  '/css/main.css',
  '/js/app.js',
  '/js/api.js',
  '/js/terminal.js',
  '/js/reconnect.js',
  '/js/session-manager.js',
  '/js/directory-picker.js',
  '/js/special-keys.js',
  '/js/ui.js',
  '/vendor/xterm/xterm.js',
  '/vendor/xterm/xterm.css',
  '/vendor/xterm-addon-fit/xterm-addon-fit.js',
  '/vendor/xterm-addon-webgl/xterm-addon-webgl.js',
  '/manifest.json',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Network-only for API routes and WebSocket
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(fetch(event.request));
    return;
  }

  // Stale-while-revalidate for app shell
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(event.request);
      const fetching = fetch(event.request).then((response) => {
        if (response.ok) {
          cache.put(event.request, response.clone());
        }
        return response;
      }).catch(() => null);

      return cached || (await fetching) || new Response('Offline', { status: 503 });
    })
  );
});
