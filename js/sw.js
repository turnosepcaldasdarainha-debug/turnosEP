/* Turnos EP — Service Worker PWA (v8.16.27) */
const CACHE_NAME = 'turnos-ep-pwa-v8-16-27';
const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './1000101809.png',
  './css/app.css',
  './js/state.js?v=7.15.26',
  './js/shifts-engine.js?v=7.15.26',
  './js/auth-notifications.js?v=7.15.26',
  './js/drive-sync.js?v=7.15.26',
  './js/pdf-exports.js?v=7.15.26',
  './js/calendar-views.js?v=7.15.26',
  './js/modals-forms.js?v=7.15.26',
  './js/mini-calendars.js?v=7.15.26'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        PRECACHE_URLS.map((url) => cache.add(url).catch(() => null))
      );
    })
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
  // Não interceptar chamadas ao Google Apps Script / APIs externas
  if (url.origin !== self.location.origin) {
    return;
  }

  event.respondWith(
    fetch(req)
      .then((networkRes) => {
        if (networkRes && networkRes.status === 200) {
          const copy = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return networkRes;
      })
      .catch(() => caches.match(req).then((cached) => cached || caches.match('./index.html')))
  );
});
