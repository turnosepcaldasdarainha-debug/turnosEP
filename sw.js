/* Service Worker — Turnos EP (v8.16.29) */
const CACHE_NAME = 'turnos-ep-cache-v8-16-29';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './js/state.js?v=8.16.29',
  './js/shifts-engine.js?v=8.16.29',
  './js/auth-notifications.js?v=8.16.29',
  './js/drive-sync.js?v=8.16.29',
  './js/pdf-exports.js?v=8.16.29',
  './js/calendar-views.js?v=8.16.29',
  './js/modals-forms.js?v=8.16.29',
  './js/mini-calendars.js?v=8.16.29',
  './1000101809.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        CORE_ASSETS.map((url) => cache.add(url).catch(() => null))
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Nunca interceptar pedidos para Google Apps Script / APIs externas
  if (url.origin !== self.location.origin) {
    return;
  }

  // Network-first para HTML e scripts locais, com fallback para cache offline
  event.respondWith(
    fetch(req)
      .then((networkRes) => {
        if (networkRes && networkRes.status === 200) {
          const clone = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        }
        return networkRes;
      })
      .catch(() => caches.match(req).then((cached) => cached || caches.match('./index.html')))
  );
});
