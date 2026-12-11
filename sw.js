/* Service Worker — Turnos EP (v8.18.40) */
const CACHE_NAME = 'turnos-ep-cache-v8-18-40';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './manifest.webmanifest?v=8.18.40',
  './css/app.css',
  './js/state.js?v=8.18.38',
  './js/shifts-engine.js?v=8.18.38',
  './js/auth-notifications.js?v=8.18.38',
  './js/drive-sync.js?v=8.18.38',
  './js/pdf-exports.js?v=8.18.38',
  './js/calendar-views.js?v=8.18.38',
  './js/modals-forms.js?v=8.18.38',
  './js/mini-calendars.js?v=8.18.38',
  './1000101809.png',
  './1000101809.png?v=8.18.40',
  './icon-512.png',
  './icon-512.png?v=8.18.40',
  './TurnosEP_LogoTransparente.png',
  './TurnosEP_Logo2.jpg'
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
