
const CACHE = 'sm-golfo-v0514-cache';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './engine.js',
  './docx.js',
  './legacy.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(key => key !== CACHE && key.startsWith('sm-golfo-'))
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.origin !== location.origin) return;

  event.respondWith(
    caches.open(CACHE).then(async cache => {
      const cached = await cache.match(event.request);
      if (cached) return cached;

      try {
        const response = await fetch(event.request);
        if (response.ok) {
          try {
            await cache.put(event.request, response.clone());
          } catch {
            // No sacrificar la respuesta de red si falla el almacenamiento de caché.
          }
        }
        return response;
      } catch {
        if (event.request.mode === 'navigate') {
          return (await cache.match('./index.html')) || new Response(
            'La aplicación no está disponible sin conexión.',
            { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }
          );
        }
        return new Response(
          'Recurso estático no disponible sin conexión.',
          { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }
        );
      }
    })
  );
});

